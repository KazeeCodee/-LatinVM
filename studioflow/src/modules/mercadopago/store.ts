import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { plans, type Tier } from "./plans";
import type { Agreement, Payment } from "./provider";
import type { Subscription } from "./queries";

export type Contract = {
  id: string;
  student_id: string | null;
  signup_email?: string | null;
  tier: Tier;
  status: Subscription["status"];
  amount: number;
  preapproval_id: string | null;
  email: string;
  age: number;
};

const contract = sql`select b.id,b.student_id,b.tier,b.status,b.amount,b.preapproval_id,b.signup_email,
  coalesce(b.signup_email,p.email) as email,
  extract(epoch from now()-b.created_at)::int as age
  from private.student_subscriptions b left join private.students s on s.id=b.student_id
  left join public.profiles p on p.id=s.id
  where (b.student_id is null or (s.billing_mode='subscription' and p.role in ('student','member')))`;

export async function ownedContract(student: string, id: string) {
  const [row] = await getDb().execute<Contract>(
    sql`${contract} and p.id=${student} and b.id=${id} and p.status='active' and s.status='active'`,
  );
  return row;
}

export async function linkedContract(remote: string) {
  const [row] = await getDb().execute<Contract>(sql`${contract} and b.preapproval_id=${remote}`);
  return row;
}

export async function reservePublic(email: string, tier: Tier, previous?: string) {
  return getDb().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${email}, 0))`);
    const [existing] = await tx.execute<Contract>(sql`${contract}
      and b.signup_email=${email} and b.status<>'cancelled'`);
    if (existing) {
      return existing.id === previous && existing.tier === tier && existing.amount === plans[tier].amount
        ? { row: existing, created: false } : null;
    }
    // Neither a suspended identity nor a staff address can be claimed by a public checkout.
    const [blocked] = await tx.execute(sql`select 1 where exists(
      select 1 from public.profiles p left join auth.users u on u.id=p.id
      where lower(btrim(p.email))=${email} and
        (p.role not in ('member','student') or p.status<>'active' or u.email_confirmed_at is null
          or u.deleted_at is not null or u.banned_until>now() or lower(u.email) is distinct from ${email})
      ) or exists(
        select 1 from auth.users u where lower(u.email)=${email} and not exists(
          select 1 from public.profiles p where p.id=u.id and lower(btrim(p.email))=${email})
      )`);
    if (blocked) return null;
    const [student] = await tx.execute<{id:string; eligible:boolean}>(sql`
      select s.id,(s.status='active' and s.billing_mode='subscription'
        and (s.paid_until is null or s.paid_until<=now())) as eligible
      from private.students s join public.profiles p on p.id=s.id
      where lower(btrim(p.email))=${email} for update of s,p`);
    if (student && !student.eligible) return null;
    const [inserted] = await tx.execute(sql`insert into private.student_subscriptions(student_id,signup_email,tier,amount)
      values(${student?.id ?? null},${email},${tier},${plans[tier].amount}) on conflict do nothing returning id`);
    if (!inserted) return null;
    const [row] = await tx.execute<Contract>(sql`${contract} and b.id=${inserted.id}`);
    return row ? { row, created: true } : null;
  });
}

export async function publicReceipt(id: string) {
  const [row] = await getDb().execute<{tier:Tier; status:string; paid:boolean; sent:boolean}>(sql`
    select b.tier,b.status,b.welcome_sent_at is not null as sent,
      exists(select 1 from private.student_charges c where c.subscription_id=b.id
        and c.status='approved' and c.paid_at<=now() and c.paid_until>now()) as paid
    from private.student_subscriptions b where b.id=${id} and b.signup_email is not null`);
  return row;
}

export async function publicContract(id: string) {
  const [row] = await getDb().execute<Contract>(sql`${contract}
    and b.id=${id} and b.signup_email is not null and b.welcome_sent_at is null`);
  return row;
}

// Commit a single local reference before calling the provider, including under double submits.
export async function reserve(student: string, tier: Tier) {
  return getDb().transaction(async (tx) => {
    const [owner] =
      await tx.execute(sql`select s.id from private.students s join public.profiles p on p.id=s.id
      where p.id=${student} and p.status='active' and p.role in ('member','student') and s.status='active' and s.billing_mode='subscription'
      and (s.paid_until is null or s.paid_until<=now()) for update of s,p`);
    if (!owner) return null;
    const [inserted] = await tx.execute(sql`insert into private.student_subscriptions(student_id,tier,amount)
      values(${student},${tier},${plans[tier].amount}) on conflict do nothing returning id`);
    const [row] = await tx.execute<Contract>(sql`${contract} and p.id=${student} and b.status<>'cancelled'`);
    return row && row.tier === tier && row.amount === plans[tier].amount
      ? { row, created: !!inserted }
      : null;
  });
}

export async function creationFailure(id: string, rejected: boolean) {
  await getDb()
    .execute(sql`update private.student_subscriptions set updated_at=now(),status=${rejected ? "cancelled" : "error"}
    where id=${id} and preapproval_id is null and status in ('creating','error')`);
}

export async function saveAgreement(item: Agreement) {
  const recurring = item.auto_recurring;
  if (recurring.frequency !== 1 || recurring.frequency_type !== "months" || recurring.currency_id !== "ARS")
    return null;
  const [saved] = await getDb().execute(sql`update private.student_subscriptions set
    preapproval_id=${item.id}, status=${item.status}, next_payment_at=${item.next_payment_date ?? null},
    provider_updated_at=${item.last_modified}, updated_at=now()
    where id::text=${item.external_reference} and amount=${recurring.transaction_amount}
    and (preapproval_id is null or preapproval_id=${item.id})
    and (status<>'cancelled' or ${item.status}='cancelled')
    and (provider_updated_at is null or provider_updated_at<=${item.last_modified}) returning id`);
  const row = await linkedContract(item.id);
  return row && row.id === item.external_reference && row.amount === recurring.transaction_amount
    ? { row, changed: !!saved }
    : null;
}

export async function recordedCharge(payment: string) {
  const [existing] = await getDb().execute<{ remote: string; invoice: string }>(sql`
    select b.preapproval_id as remote,c.invoice_id as invoice from private.student_charges c
    join private.student_subscriptions b on b.id=c.subscription_id where c.payment_id=${payment}`);
  return existing;
}

export async function recordCharge(row: Contract, invoice: string, payment: Payment) {
  const status =
    payment.status === "approved" && (payment.transaction_amount_refunded ?? 0) > 0
      ? "refunded"
      : payment.status;
  const paid = payment.date_approved ?? null;
  if (status === "approved" && !paid) throw new Error("Missing payment approval date");
  await getDb().transaction(async (tx) => {
    const [current] = await tx.execute<{student_id: string | null}>(sql`
      select student_id from private.student_subscriptions where id=${row.id} for update`);
    if (!current) throw new Error("Missing subscription");
    const owner = current.student_id;
    if (owner) await tx.execute(sql`select id from private.students where id=${owner} for update`);
    const [saved] = await tx.execute(sql`insert into private.student_charges as c
        (payment_id,subscription_id,invoice_id,amount,status,paid_at,paid_until,created_at,provider_updated_at)
      values(${payment.id},${row.id},${invoice},${row.amount},${status},${paid},
        ((${paid}::timestamptz at time zone 'America/Argentina/Buenos_Aires') + interval '1 month')
          at time zone 'America/Argentina/Buenos_Aires',${payment.date_created},${payment.date_last_updated})
      on conflict (payment_id) do update set
        status=excluded.status,paid_at=excluded.paid_at,paid_until=excluded.paid_until,
        provider_updated_at=excluded.provider_updated_at
      where c.subscription_id=excluded.subscription_id and c.invoice_id=excluded.invoice_id
        and (excluded.provider_updated_at>c.provider_updated_at or
          (excluded.provider_updated_at=c.provider_updated_at and
            (excluded.status in ('refunded','charged_back') or
              (c.status not in ('approved','refunded','charged_back') and excluded.status='approved'))))
      returning payment_id`);
    if (saved && owner) await updatePaidPeriod(tx, owner);
  });
}

// Recompute from settled charges, independent of notification order and renewal status.
export async function updatePaidPeriod(tx: Pick<ReturnType<typeof getDb>, "execute">, owner: string) {
  await tx.execute(sql`update private.students set (paid_tier,paid_until)=(
      select b.tier,c.paid_until from private.student_charges c
        join private.student_subscriptions b on b.id=c.subscription_id
        where b.student_id=${owner} and c.status='approved' and c.paid_at<=now()
        order by c.paid_until desc limit 1)
      where id=${owner} and billing_mode='subscription'`);
}

export function reconciliationQueue() {
  return getDb().execute<Contract>(sql`${contract}
    and (b.status<>'cancelled' or (s.paid_until>now() and b.created_at > now()-interval '2 months'))
    and b.created_at<now()-interval '90 seconds'
    order by b.updated_at limit 60`);
}
