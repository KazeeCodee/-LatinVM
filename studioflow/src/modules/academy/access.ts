import { sql, type SQL } from "drizzle-orm";

// Both queries and mutations check entitlements against the current student
// row. Manual periods include the final local day, paid periods end at an instant.
const manualPeriod = (instant: SQL) =>
  sql`(${instant} at time zone 'America/Argentina/Buenos_Aires')::date
    between s.starts_on and coalesce(s.ends_on,'infinity'::date)`;

export const activeStudent = sql`p.role in ('student','member') and p.status='active' and s.status='active'`;

export const activePlan = sql`${activeStudent} and (
  (s.billing_mode='manual' and ${manualPeriod(sql`now()`)}) or
  (s.billing_mode='subscription' and s.paid_tier in ('base','full') and s.paid_until>now()) is true
)`;

export const canJoin = sql`(${activePlan}) and (
  (s.billing_mode='manual' and i.kind='internship' and ${manualPeriod(sql`i.starts_at`)}) or
  (s.billing_mode='subscription' and s.paid_tier='full' and i.starts_at<s.paid_until)
)`;

export const inCatalog = (studentId: string) => sql`c.published and exists (
  select 1 from private.students s join public.profiles p on p.id=s.id
  where s.id=${studentId} and ${activePlan}
    and (s.billing_mode='subscription' or s.all_courses or exists (
      select 1 from private.enrollments e where e.student_id=s.id and e.course_id=c.id
    ))
)`;

export const subscribed = (studentId: string) => sql`exists (
  select 1 from private.course_subscriptions cs where cs.student_id=${studentId} and cs.course_id=c.id
)`;

export const canStudy = (studentId: string) => sql`${inCatalog(studentId)} and ${subscribed(studentId)}`;
