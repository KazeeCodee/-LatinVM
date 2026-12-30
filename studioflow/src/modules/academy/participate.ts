import { sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import type { AuthenticatedProfile } from "@/modules/auth/types";
import { activities, check, mark, portal, type ActivityKind, type Question } from "./domain";
import { audit, type Transaction } from "./transactions";
import { activePlan, canJoin, canStudy, inCatalog } from "./access";

async function reserve(tx: Transaction, student: string, key: string, cancel: boolean) {
  // Order student and vacancy locks consistently. Check counts after waiting for the lock.
  const [place] = await tx.execute<{
    kind: ActivityKind;
    capacity: number;
  }>(sql`
    select i.kind,i.capacity
    from private.internships i join private.students s on s.id=${student}
    join public.profiles p on p.id=s.id
    where i.id=${key} and i.starts_at>now()
      ${
        cancel
          ? sql`and exists(select 1 from private.placements r where r.student_id=s.id and r.internship_id=i.id)`
          : sql`and i.published and ${canJoin}`
      }
    for update of i`);
  check(
    place,
    cancel
      ? "Ya no podés cancelar esta inscripción."
      : "Esta actividad no está disponible para tu plan o ya comenzó.",
  );
  if (cancel) {
    const [removed] = await tx.execute(
      sql`delete from private.placements where student_id=${student} and internship_id=${key} returning student_id`,
    );
    check(removed, "La inscripción ya se canceló.");
    return place.kind;
  }
  const [used] = await tx.execute<{ count: number }>(
    sql`select count(*)::int as count from private.placements where internship_id=${key}`,
  );
  check(used.count < place.capacity, "Se ocupó el último lugar. Elegí otra actividad.");
  const [overlap] = await tx.execute(sql`select r.internship_id from private.placements r
    join private.internships a on r.internship_id=a.id join private.internships b on b.id=${key}
    where r.student_id=${student} and a.starts_at<b.ends_at and b.starts_at<a.ends_at limit 1`);
  check(!overlap, "Ya tenés una actividad confirmada en ese horario.");
  await tx.execute(sql`insert into private.placements(internship_id,student_id) values(${key},${student})`);
  return place.kind;
}

export async function participate(action: string, form: FormData, actor: AuthenticatedProfile) {
  const student = actor.id;
  return getDb().transaction(async (tx) => {
    const [person] = await tx.execute<{ valid: boolean }>(sql`select
      (${activePlan}) as valid
      from private.students s join public.profiles p on s.id=p.id
      where s.id=${student} and p.role='student' and p.status='active' for update of p,s`);
    check(person, "Tu cuenta no está disponible.");
    if (action === "profile") {
      const phone = z.string().trim().max(40).parse(form.get("phone"));
      const name = z.string().trim().min(2).max(140).parse(form.get("name"));
      await tx.execute(
        sql`update public.profiles set phone=${phone || null},full_name=${name},updated_at=now() where id=${student}`,
      );
      await audit(tx, actor, "student.profile", student);
      return portal + "/perfil";
    }
    check(person.valid || action === "cancel", "Necesitás un plan vigente.");
    const key = z.uuid().parse(form.get("id"));
    if (action === "subscribe") {
      const [course] = await tx.execute(sql`select c.id from private.courses c
        where c.id=${key} and ${inCatalog(student)} for share of c`);
      check(course, "Este curso ya no está disponible en tu plan.");
      const [created] = await tx.execute(sql`insert into private.course_subscriptions(student_id,course_id)
        values(${student},${key}) on conflict do nothing returning course_id`);
      if (created) await audit(tx, actor, "course.subscribed", key);
      return portal + "/cursos/" + key;
    }
    if (action === "apply" || action === "cancel") {
      const kind = await reserve(tx, student, key, action === "cancel");
      await audit(tx, actor, kind + (action === "apply" ? ".joined" : ".cancelled"), key);
      return portal + activities[kind].path;
    }
    check(action === "submit", "Acción no disponible.");
    const [lesson] = await tx.execute<{ questions: Question[]; course_id: string; revision: string }>(sql`
      select l.questions,l.course_id,l.revision from private.lessons l join private.courses c on c.id=l.course_id
      where l.id=${key} and l.published and ${canStudy(student)}
      and (l.available_at is null or l.available_at<=now())
      for share of l,c`);
    check(lesson, "Esta clase no está disponible para tu cuenta.");
    check(lesson.revision === form.get("revision"), "La clase cambió. Recargá antes de entregar.");
    const result = mark(
      lesson.questions,
      lesson.questions.map((_, i) => String(form.get("answer" + i) ?? "")),
    );
    const [created] = await tx.execute<{
      id: string;
    }>(sql`insert into private.submissions(student_id,lesson_id,answers,score,maximum)
      values(${student},${key},${JSON.stringify(result.answers)}::jsonb,${result.score},${result.maximum})
      on conflict do nothing returning id`);
    check(created, "Ya entregaste esta clase. Actualizá para ver el resultado.");
    await audit(tx, actor, "submission.sent", created.id);
    return portal + "/cursos/" + lesson.course_id + "/" + key;
  });
}
