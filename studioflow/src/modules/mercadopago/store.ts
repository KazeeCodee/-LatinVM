import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { plans, type Tier } from "./plans";
import type { Agreement, Payment } from "./provider";
import type { Subscription } from "./queries";

export type Contract = {
  id: string;
  student_id: string;
  tier: Tier;
  status: Subscription["status"];
  amount: number;
  preapproval_id: string | null;
  email: string;
  age: number;
};

const contract = sql`select b.id,b.student_id,b.tier,b.status,b.amount,b.preapproval_id,p.email,
  extract(epoch from now()-b.created_at)::int as age
  from private.student_subscriptions b join private.students s on s.id=b.student_id
  join public.profiles p on p.id=s.id where s.billing_mode='subscription' and p.role='student'`;

export async function ownedContract(student: string, id: string) {
  const [row] = await getDb().execute<Contract>(
    sql`${contract} and p.id=${student} and b.id=${id} and p.status='active'`,
  );
  return row;
}

export async function linkedContract(remote: string) {
  const [row] = await getDb().execute<Contract>(sql`${contract} and b.preapproval_id=${remote}`);
  return row;
}

// Commit a single local reference before calling the provider, including under double submits.
export async function reserve(student: string, tier: Tier) {
  return getDb().transaction(async (tx) => {
    const [owner] =
      await tx.execute(sql`select s.id from private.students s join public.profiles p on p.id=s.id
      where p.id=${student} and p.status='active' and p.role='student' and s.billing_mode='subscription'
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
    await tx.execute(sql`select id from private.students where id=${row.student_id} for update`);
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
    if (!saved) return;
    // Recompute from settled charges, independent of notification order and renewal status.
    await tx.execute(sql`update private.students set (paid_tier,paid_until)=(
      select b.tier,c.paid_until from private.student_charges c
        join private.student_subscriptions b on b.id=c.subscription_id
        where b.student_id=${row.student_id} and c.status='approved' and c.paid_at<=now()
        order by c.paid_until desc limit 1)
      where id=${row.student_id} and billing_mode='subscription'`);
  });
}

export function reconciliationQueue() {
  return getDb().execute<Contract>(sql`${contract}
    and (b.status<>'cancelled' or (s.paid_until>now() and b.created_at > now()-interval '2 months'))
    and b.created_at<now()-interval '90 seconds'
    order by b.updated_at limit 60`);
}
