import { sql, type SQL } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { canManageAcademy, getDefaultRouteForRole } from "@/lib/permissions/guards";
import { requireAuthenticatedContext } from "@/modules/auth/queries";
import {
  today,
  type Student,
  type Course,
  type Lesson,
  type Submission,
  type Internship,
  type Placement,
} from "./domain";

export async function academyUser(admin: boolean) {
  const { profile } = await requireAuthenticatedContext();
  if (admin ? !canManageAcademy(profile.role) : profile.role !== "student") {
    redirect(getDefaultRouteForRole(profile.role, profile.permissions));
  }
  return profile;
}

const localTime = (field: SQL) =>
  sql`to_char(${field} at time zone 'America/Argentina/Buenos_Aires','YYYY-MM-DD"T"HH24:MI')`;
const studentCols = sql`p.id,p.full_name as name,p.email,p.phone,p.status,s.plan,
  to_char(s.starts_on,'YYYY-MM-DD') as start,to_char(s.ends_on,'YYYY-MM-DD') as end,s.all_courses,
  (p.status='active' and (now() at time zone 'America/Argentina/Buenos_Aires')::date
    between s.starts_on and coalesce(s.ends_on,'infinity'::date)) as active`;

export async function students(id?: string) {
  return getDb().execute<Student>(sql`select ${studentCols} from private.students s
    join public.profiles p on p.id=s.id where p.role='student'
    ${id ? sql`and s.id=${id}` : sql``} order by lower(p.full_name)`);
}
export async function student(id: string) {
  const [person] = await students(id);
  if (!person) notFound();
  return person;
}
export async function assignments(id: string) {
  const rows = await getDb().execute<{ course_id: string }>(
    sql`select course_id from private.enrollments where student_id=${id}`,
  );
  return rows.map((r) => r.course_id);
}
const scope = (person?: Student) =>
  !person
    ? sql`true`
    : sql`c.published and ${person.active}::boolean and
  (${person.all_courses}::boolean or exists (select 1 from private.enrollments e where e.student_id=${person.id} and e.course_id=c.id))`;

export function courses(person?: Student) {
  return getDb().execute<Course>(sql`select c.id,c.title,c.summary,c.published from private.courses c
    where ${scope(person)} order by c.created_at desc`);
}
export function lessons(person?: Student, courseId?: string) {
  return getDb().execute<Lesson>(sql`select l.id,l.course_id,l.title,l.details,l.position,l.video,
    ${localTime(sql`l.available_at`)} as available,l.published,l.questions,l.revision,
    (l.available_at is null or l.available_at<=now()) as unlocked
    from private.lessons l join private.courses c on c.id=l.course_id
    where ${scope(person)} ${person ? sql`and l.published` : sql``}
    ${courseId ? sql`and c.id=${courseId}` : sql``} order by l.position,l.created_at`);
}
export function submissions(studentId?: string, submissionId?: string, lessonId?: string) {
  return getDb()
    .execute<Submission>(sql`select a.id,a.lesson_id,a.student_id,l.title,c.title as course,p.full_name as name,
    ${localTime(sql`a.submitted_at`)} as submitted,
    ${submissionId ? sql`a.answers` : lessonId ? sql`case when a.lesson_id=${lessonId} and not a.retry then a.answers else '[]'::jsonb end` : sql`'[]'::jsonb`} as answers,
    a.maximum,a.score,a.feedback,a.retry
    from private.submissions a join private.lessons l on a.lesson_id=l.id join private.courses c on l.course_id=c.id
    join public.profiles p on p.id=a.student_id
    where true ${studentId ? sql`and a.student_id=${studentId}` : sql``}
    ${submissionId ? sql`and a.id=${submissionId}` : sql``}
    order by (a.score is null) desc,a.submitted_at desc`);
}
export function internships(person?: Student) {
  return getDb().execute<Internship>(sql`select i.id,i.title,i.client,i.location,i.details,
    ${localTime(sql`i.starts_at`)} as start,${localTime(sql`i.ends_at`)} as end,
    i.capacity,i.published,i.capacity-(select count(*)::int from private.placements where internship_id=i.id) as seats,
    ${person ? sql`exists(select 1 from private.placements r where r.student_id=${person.id} and r.internship_id=i.id)` : sql`false`} as registered
    from private.internships i
    ${
      person
        ? sql`where (i.published and i.starts_at>now() and ${person.active}::boolean
      and (i.starts_at at time zone 'America/Argentina/Buenos_Aires')::date between ${person.start}::date and coalesce(${person.end}::date,'infinity'::date))
      or exists(select 1 from private.placements r where r.student_id=${person.id} and r.internship_id=i.id)`
        : sql``
    }
    order by i.starts_at<now(), i.starts_at`);
}
export function placements(id: string) {
  return getDb()
    .execute<Placement>(sql`select p.id,p.full_name as name,p.email,p.phone,${localTime(sql`a.registered_at`)} as registered
    from private.placements a join public.profiles p on p.id=a.student_id
    where a.internship_id=${id} order by a.registered_at`);
}
export function planLabel(person: Student) {
  if (person.status !== "active") return "Suspendido";
  if (person.start > today()) return "Próximamente";
  return person.active ? "Vigente" : "Vencido";
}
