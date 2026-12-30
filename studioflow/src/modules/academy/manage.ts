import { sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  activities,
  check,
  AcademyError,
  base,
  quizSchema,
  review,
  timeValue,
  today,
  videoId,
  type Answer,
} from "./domain";
import { audit, lockActor, type Transaction } from "./transactions";
import type { AuthenticatedProfile } from "@/modules/auth/types";

const id = z.uuid();
const title = z.string().trim().min(1).max(140);
const details = z.string().trim().max(6000);
const date = z.iso.date();
const optionalId = (value: string) => (value ? id.parse(value) : crypto.randomUUID());

async function saveStudent(form: FormData, actor: AuthenticatedProfile) {
  const read = (name: string) => String(form.get(name) ?? "").trim();
  const creating = !read("id");
  const name = title.parse(read("name"));
  const phone = z.string().max(40).parse(read("phone"));
  const mode = z.enum(["manual", "subscription"]).parse(read("billing_mode"));
  const manual = mode === "manual";
  const plan = manual ? title.parse(read("plan")) : "Suscripción";
  const start = manual ? date.parse(read("start")) : today();
  const end = manual && read("end") ? date.parse(read("end")) : null;
  check(!end || start <= end, "El vencimiento debe ser posterior al inicio del plan.");
  const all = !manual || read("access") === "all";
  const courses = all ? [] : [...new Set(z.array(id).max(500).parse(form.getAll("course")))];
  check(all || courses.length, "Elegí al menos un curso para este plan.");
  const status = z.enum(["active", "suspended"]).parse(read("status"));
  let studentId: string;
  let email = "";
  if (creating) {
    email = z.email().max(254).parse(read("email").toLowerCase());
    const password = z.string().min(8).max(128).parse(read("password"));
    const result = await createSupabaseAdminClient().auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: name },
    });
    check(
      result.data.user && !result.error,
      "No se pudo crear el acceso. Verificá el correo y la contraseña o si la cuenta ya existe.",
    );
    studentId = result.data.user.id;
  } else studentId = id.parse(read("id"));
  try {
    await getDb().transaction(async (tx) => {
      await lockActor(tx, actor);
      if (creating) {
        await tx.execute(sql`insert into public.profiles(id,full_name,email,phone,role,status)
          values(${studentId},${name},${email},${phone || null},'student',${status})`);
        await tx.execute(sql`insert into private.students(id,plan,starts_on,ends_on,all_courses,billing_mode)
          values(${studentId},${plan},${start},${end},${all},${mode})`);
      } else {
        // A profile edit may never change the billing mode or grant paid access.
        const [updated] =
          await tx.execute(sql`update public.profiles set full_name=${name},phone=${phone || null},status=${status},updated_at=now()
          where id=${studentId} and role='student'
          and exists(select 1 from private.students where id=${studentId} and billing_mode=${mode})
          returning id`);
        check(updated, "No encontramos al estudiante con esa modalidad de acceso.");
        if (manual) {
          await tx.execute(sql`update private.students set plan=${plan},starts_on=${start},ends_on=${end},all_courses=${all}
            where id=${studentId} and billing_mode='manual'`);
          await tx.execute(sql`delete from private.enrollments where student_id=${studentId}`);
        }
      }
      if (!all)
        await tx.execute(sql`insert into private.enrollments(student_id,course_id) values
        ${sql.join(
          courses.map((course) => sql`(${studentId},${course})`),
          sql`,`,
        )}`);
      await audit(tx, actor, creating ? "student.created" : "student.updated", studentId);
    });
  } catch (error) {
    if (creating) await createSupabaseAdminClient().auth.admin.deleteUser(studentId);
    throw error;
  }
  return base + "/estudiantes/" + studentId;
}

async function grade(
  tx: Transaction,
  form: FormData,
  actor: AuthenticatedProfile,
  attempt: string,
  retry: boolean,
) {
  const [submission] = await tx.execute<{
    answers: Answer[];
    score: number | null;
    retry: boolean;
  }>(sql`select answers,score,retry from private.submissions
    where id=${attempt} for update`);
  check(submission && !submission.retry, "La entrega ya está cerrada.");
  if (retry) {
    check(submission.score !== null, "Primero corregí las respuestas pendientes.");
    await tx.execute(sql`update private.submissions set retry=true where id=${attempt}`);
  } else {
    check(submission.score === null, "Esta entrega ya tiene una nota final.");
    const values = submission.answers.map((_, i) => String(form.get("points" + i) ?? ""));
    const result = review(submission.answers, values);
    const feedback = z
      .string()
      .trim()
      .max(2000)
      .parse(form.get("feedback") ?? "");
    await tx.execute(sql`update private.submissions set score=${result.score},answers=${JSON.stringify(result.answers)}::jsonb,
      feedback=${feedback},reviewed_at=now(),reviewed_by=${actor.id} where id=${attempt}`);
  }
  await audit(tx, actor, retry ? "submission.reopened" : "submission.graded", attempt);
  return base + "/correcciones/" + attempt;
}

export async function manage(action: string, form: FormData, actor: AuthenticatedProfile) {
  if (action === "student") return saveStudent(form, actor);
  const read = (name: string) => String(form.get(name) ?? "").trim();
  const key = optionalId(read("id"));
  const editing = !!read("id");
  const published = form.has("published");
  return getDb().transaction(async (tx) => {
    await lockActor(tx, actor);
    if (action === "grade" || action === "retry") return grade(tx, form, actor, key, action === "retry");
    const name = title.parse(read("title"));
    const description = details.parse(read("details"));
    let destination: string;
    if (action === "course") {
      const [course] = await tx.execute(
        editing
          ? sql`update private.courses set title=${name},summary=${description},published=${published} where id=${key} returning id`
          : sql`insert into private.courses(id,title,summary,published) values(${key},${name},${description},${published}) returning id`,
      );
      check(course, "No encontramos el curso.");
      destination = base + "/cursos/" + key;
    } else if (action === "lesson") {
      const parent = id.parse(read("courseId"));
      const position = z.coerce.number().int().min(1).max(9999).parse(read("position"));
      const video = videoId(read("video"));
      check(video, "Ingresá el enlace a un video de YouTube válido.");
      const available = read("available") ? timeValue(read("available")) : null;
      const quiz = quizSchema.safeParse(JSON.parse(read("quiz") || "[]"));
      check(
        quiz.success,
        "Revisá las preguntas. Cada opción debe ser distinta y una debe estar marcada como correcta.",
      );
      const raw = JSON.stringify(quiz.data);
      const [lesson] = await tx.execute(
        editing
          ? sql`update private.lessons set title=${name},details=${description},position=${position},video=${video},
            available_at=${available},published=${published},questions=${raw}::jsonb,revision=gen_random_uuid()
            where id=${key} and course_id=${parent} and revision=${id.parse(read("revision"))} returning id`
          : sql`insert into private.lessons(id,course_id,title,details,position,video,available_at,published,questions)
            values(${key},${parent},${name},${description},${position},${video},${available},${published},${raw}::jsonb) returning id`,
      );
      check(lesson, "La clase cambió. Recargá la página antes de guardar.");
      destination = base + "/cursos/" + parent;
    } else if (action === "internship" || action === "masterclass") {
      const location = title.parse(read("location"));
      const client = z.string().max(140).parse(read("client"));
      const start = timeValue(read("start")),
        end = timeValue(read("end"));
      check(end > start, "El horario de fin debe ser posterior al inicio.");
      const capacity = z.coerce.number().int().min(1).max(1000).parse(read("capacity"));
      if (editing) {
        const [current] = await tx.execute<{
          same: boolean;
        }>(sql`select (starts_at=${start} and ends_at=${end}) as same
          from private.internships where id=${key} and kind=${action} for update`);
        check(current, "No encontramos la " + activities[action].singular + ".");
        const [used] = await tx.execute<{ n: number }>(
          sql`select count(*)::int as n from private.placements where internship_id=${key}`,
        );
        check(used.n <= capacity, "Ya hay más inscriptos que el nuevo cupo.");
        check(
          !used.n || current.same,
          "Ya hay inscriptos. Conservá los horarios para evitar superposiciones.",
        );
        await tx.execute(sql`update private.internships set title=${name},client=${client},location=${location},details=${description},
          starts_at=${start},ends_at=${end},capacity=${capacity},published=${published} where id=${key}`);
      } else {
        await tx.execute(sql`insert into private.internships(id,kind,title,client,location,details,starts_at,ends_at,capacity,published)
          values(${key},${action},${name},${client},${location},${description},${start},${end},${capacity},${published})`);
      }
      destination = base + activities[action].path + "/" + key;
    } else throw new AcademyError("Acción desconocida.");
    await audit(tx, actor, action + (editing ? ".updated" : ".created"), key);
    return destination;
  });
}
