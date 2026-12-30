import { sql, type SQL } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { canManageAcademy, getDefaultRouteForRole } from "@/lib/permissions/guards";
import { requireAuthenticatedContext } from "@/modules/auth/queries";
import { activePlan, activeStudent, canJoin, canStudy, inCatalog, subscribed } from "./access";
import {
  today,
  type ActivityKind,
  type Student,
  type Course,
  type CatalogCourse,
  type Lesson,
  type Submission,
  type Internship,
  type Placement,
} from "./domain";

export async function academyUser(admin: boolean) {
  const { profile } = await requireAuthenticatedContext(admin ? undefined : "student");
  if (admin ? !canManageAcademy(profile.role) : profile.role !== "student") {
    redirect(getDefaultRouteForRole(profile.role, profile.permissions));
  }
  return profile;
}

const localTime = (field: SQL) =>
  sql`to_char(${field} at time zone 'America/Argentina/Buenos_Aires','YYYY-MM-DD"T"HH24:MI')`;
const studentCols = sql`p.id,p.full_name as name,p.email,p.phone,
  case when p.status='active' then s.status else p.status end as status,s.plan,
  to_char(s.starts_on,'YYYY-MM-DD') as start,to_char(s.ends_on,'YYYY-MM-DD') as end,s.all_courses,
  s.billing_mode,s.paid_tier,to_char(s.paid_until at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as paid_until,
  (${activePlan}) as active`;

export async function students(id?: string) {
  return getDb().execute<Student>(sql`select ${studentCols} from private.students s
    join public.profiles p on p.id=s.id where p.role in ('student','member')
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
const scope = (person?: Student) => (person ? canStudy(person.id) : sql`true`);

export function catalogCourses(person: Student) {
  return getDb().execute<CatalogCourse>(sql`select c.id,c.title,c.summary,
    ${subscribed(person.id)} as subscribed,
    coalesce((select jsonb_agg(jsonb_build_object('title',l.title,
      'opens',case when l.available_at>now() then ${localTime(sql`l.available_at`)} end)
      order by l.position,l.created_at)
      from private.lessons l where l.course_id=c.id and l.published), '[]'::jsonb) as syllabus
    from private.courses c where ${inCatalog(person.id)}
    order by subscribed,c.created_at desc,c.id`);
}

export function subscriptions(studentId: string) {
  return getDb().execute<{ id: string; title: string; since: string; available: boolean }>(sql`
    select c.id,c.title,${localTime(sql`cs.subscribed_at`)} as since, (${inCatalog(studentId)}) as available
    from private.course_subscriptions cs join private.courses c on c.id=cs.course_id
    where cs.student_id=${studentId} order by cs.subscribed_at desc`);
}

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
export function internships(person?: Student, kind?: ActivityKind) {
  // Without a category the student agenda only needs confirmed places.
  // Existing registrations remain visible and cancellable after a plan change.
  return getDb().execute<Internship>(sql`select i.id,i.kind,i.title,i.client,i.location,i.details,
    ${localTime(sql`i.starts_at`)} as start,${localTime(sql`i.ends_at`)} as end,
    i.capacity,i.published,i.capacity-(select count(*)::int from private.placements where internship_id=i.id) as seats,
    ${person ? sql`r.student_id is not null` : sql`false`} as registered
    from private.internships i
    ${
      person
        ? sql`join private.students s on s.id=${person.id}
      join public.profiles p on p.id=s.id and ${activeStudent}
      left join private.placements r on r.student_id=s.id and r.internship_id=i.id`
        : sql``
    }
    where true ${kind ? sql`and i.kind=${kind}` : sql``}
    ${
      person
        ? sql`and (r.student_id is not null
      ${kind ? sql`or (i.published and i.starts_at>now() and ${canJoin})` : sql``})`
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
  if (person.billing_mode === "subscription") {
    if (person.active) return "Vigente";
    return person.paid_until ? "Vencido" : "Sin activar";
  }
  if (person.start > today()) return "Próximamente";
  return person.active ? "Vigente" : "Vencido";
}
