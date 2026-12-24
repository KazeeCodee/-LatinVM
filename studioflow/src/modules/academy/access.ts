import { sql } from "drizzle-orm";

// All course queries alias private.courses as c. Recheck the plan in the
// database on reads and writes, even when the student already subscribed.
export const activePlan = sql`p.status='active' and
  (now() at time zone 'America/Argentina/Buenos_Aires')::date
  between s.starts_on and coalesce(s.ends_on,'infinity'::date)`;

export const inCatalog = (studentId: string) => sql`c.published and exists (
  select 1 from private.students s join public.profiles p on p.id=s.id
  where s.id=${studentId} and p.role='student' and ${activePlan}
    and (s.all_courses or exists (
      select 1 from private.enrollments e where e.student_id=s.id and e.course_id=c.id
    ))
)`;

export const subscribed = (studentId: string) => sql`exists (
  select 1 from private.course_subscriptions cs where cs.student_id=${studentId} and cs.course_id=c.id
)`;

export const canStudy = (studentId: string) => sql`${inCatalog(studentId)} and ${subscribed(studentId)}`;
