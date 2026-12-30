import { sql, type SQL } from "drizzle-orm";
import { getDb } from "@/lib/db";
import type { Tier } from "./plans";

export type Subscription = {
  id: string;
  studentId: string | null;
  welcomePending?: boolean;
  name: string;
  email: string;
  tier: Tier;
  status: "creating" | "pending" | "authorized" | "paused" | "cancelled" | "error";
  createdAt: string;
  paidUntil: string | null;
  nextPayment: string | null;
  lastPaymentStatus: string | null;
};

export type Charge = {
  id: string;
  amount: number;
  status: string;
  paidAt: string | null;
  createdAt: string;
  tier: Tier;
};

const utc = (field: SQL) => sql`to_char(${field} at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`;

const details = sql`select b.id,b.student_id as "studentId",coalesce(p.full_name,'Inscripción web') as name,
    coalesce(p.email,b.signup_email) as email,b.tier,b.status,
    (b.signup_email is not null and b.welcome_sent_at is null) as "welcomePending",
    ${utc(sql`b.created_at`)} as "createdAt", ${utc(sql`b.next_payment_at`)} as "nextPayment",
    ${utc(sql`(select max(c.paid_until) from private.student_charges c
       where c.subscription_id=b.id and c.status='approved')`)} as "paidUntil",
    (select c.status from private.student_charges c where c.subscription_id=b.id
       order by c.created_at desc limit 1) as "lastPaymentStatus"
    from private.student_subscriptions b left join public.profiles p on p.id=b.student_id`;

export async function studentBilling(
  studentId: string,
): Promise<{ subscription: Subscription | null; payments: Charge[] }> {
  const db = getDb();
  const [[item], payments] = await Promise.all([
    db.execute<Subscription>(sql`${details} where b.student_id=${studentId}
      order by (b.status<>'cancelled') desc,b.created_at desc limit 1`),
    db.execute<Charge>(sql`select c.payment_id as id, c.amount,c.status,b.tier,
      ${utc(sql`c.paid_at`)} as "paidAt",${utc(sql`c.created_at`)} as "createdAt"
      from private.student_charges c join private.student_subscriptions b on b.id=c.subscription_id
      where b.student_id=${studentId} order by c.created_at desc`),
  ]);
  return { subscription: item ?? null, payments: Array.from(payments) };
}

export async function adminBilling(query: string): Promise<Subscription[]> {
  return getDb().execute<Subscription>(sql`${details}
    where strpos(lower(coalesce(p.full_name,'') || ' ' || coalesce(p.email,b.signup_email)),lower(${query.trim()}))>0
      and (b.student_id is not null or b.status in ('authorized','paused')
        or (b.signup_email=${query.trim().toLowerCase()} and b.status<>'cancelled')
        or exists(select 1 from private.student_charges c where c.subscription_id=b.id))
    order by b.created_at desc`);
}
