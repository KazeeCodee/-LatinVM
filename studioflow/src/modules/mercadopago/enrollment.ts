import { randomBytes } from "node:crypto";
import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { sendEmail } from "@/lib/email/transport";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { plans, type Tier } from "./plans";
import { updatePaidPeriod } from "./store";

export function enrollmentReady() {
  return process.env.EMAIL_TRANSPORT_MODE === "resend" &&
    !!process.env.RESEND_API_KEY?.trim() && !!process.env.EMAIL_FROM?.trim() &&
    !!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() &&
    !!process.env.APP_URL?.startsWith("https://");
}

const confirmed = sql`b.signup_email is not null and b.welcome_sent_at is null
  and exists (select 1 from private.student_charges c where c.subscription_id=b.id
    and c.amount=b.amount and c.status='approved' and c.paid_at<=now() and c.paid_until>now())`;

export async function pendingEnrollments() {
  return getDb().execute<{id: string}>(sql`select b.id from private.student_subscriptions b
    where ${confirmed} order by b.updated_at limit 20`);
}

type Enrollment = {
  id: string;
  student_id: string | null;
  email: string;
  tier: Tier;
  welcome_kind: "new" | "existing" | null;
};

const enrollment = (id: string) => sql`select b.id,b.student_id,b.signup_email as email,b.tier,b.welcome_kind
  from private.student_subscriptions b where b.id=${id} and ${confirmed} for update`;

// Only invoked after recording an authoritative charge. Recheck it under the same lock
// as refunds. Never use a checkout return, user metadata or a payer name as identity.
async function provision(id: string) {
  return getDb().transaction(async (tx) => {
    const [row] = await tx.execute<Enrollment>(enrollment(id));
    if (!row || row.welcome_kind) return;
    const email = row.email;
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${email},0))`);
    const matches = await tx.execute<{ id:string; eligible:boolean; enrolled:boolean }>(sql`
      select p.id, (p.status='active' and p.role in ('member','student')
        and lower(u.email)=${email} and u.email_confirmed_at is not null
        and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
        and (s.id is null or (s.billing_mode='subscription' and s.status='active'))) as eligible,
        s.id is not null as enrolled
      from public.profiles p left join auth.users u on u.id=p.id
      left join private.students s on s.id=p.id where lower(btrim(p.email))=${email} for update of p`);
    const existing = matches[0];
    if (matches.length > 1 || (existing && !existing.eligible) ||
      (row.student_id && row.student_id !== existing?.id) ||
      (existing?.enrolled && !row.student_id))
      throw new Error("Account not eligible for enrollment");

    let userId = existing?.id;
    let temporary: string | undefined;
    if (!existing) {
      // Recover a createUser that succeeded before the database commit failed.
      // Only app_metadata set by the server may associate that orphan with this checkout.
      const [orphan] = await tx.execute<{id:string}>(sql`select id from auth.users
        where lower(email)=${email} and raw_app_meta_data->>'latinvm_signup'=${id}
        and email_confirmed_at is not null and deleted_at is null
        and (banned_until is null or banned_until<=now())`);
      const name = email.split("@")[0].replace(/[._+-]+/g, " ").trim().slice(0, 80) || "Estudiante";
      if (orphan) {
        userId = orphan.id;
      } else {
        temporary = randomBytes(15).toString("base64url") + "aA7!";
        const { data, error } = await createSupabaseAdminClient().auth.admin.createUser({
          email, email_confirm: true, password: temporary,
          user_metadata: { full_name: name }, app_metadata: { latinvm_signup: id },
        });
        if (error || !data.user || data.user.email?.toLowerCase() !== email)
          throw new Error("Student account provisioning failed");
        userId = data.user.id;
      }
      await tx.execute(sql`insert into public.profiles
        (id,full_name,email,role,status,must_change_password,password_expires_at)
        values(${userId},${name},${email},'student','active',true,now()+interval '24 hours')`);
    }
    if (!existing?.enrolled) {
      await tx.execute(sql`insert into private.students(id,plan,starts_on,billing_mode)
        values(${userId},${"Plan " + plans[row.tier].name},
          (now() at time zone 'America/Argentina/Buenos_Aires')::date,'subscription')`);
    }
    await tx.execute(sql`update private.student_subscriptions set student_id=${userId},
      welcome_kind=${existing ? "existing" : "new"},updated_at=now() where id=${id}`);
    await updatePaidPeriod(tx, userId);
    await tx.execute(sql`insert into public.audit_logs(action,entity_type,entity_id,metadata)
      values('academy.subscription_activated','student',${userId},
        jsonb_build_object('subscription',${id}::text,'tier',${row.tier}::text,'existing',${!!existing}::boolean))`);
    return temporary;
  });
}

async function welcome(row: Enrollment, temporary?: string) {
  const title = "Tu plan " + plans[row.tier].name + " de LatinVM está activo";
  const url = new URL("/login", process.env.APP_URL);
  let instruction = "Ingresá con tu correo y tu contraseña habitual. Encontrarás el aula en Estudiante.";
  if (row.welcome_kind === "new") {
    if (temporary) {
      instruction = "Tu contraseña provisoria es " + temporary +
        ". Ingresá con este correo y elegí tu contraseña definitiva dentro de las próximas 24 horas.";
    } else {
      // No password is stored or reset on a delivery retry.
      const {data, error} = await createSupabaseAdminClient().auth.admin.generateLink({
        type: "recovery", email: row.email,
      });
      if (error || !data.properties?.hashed_token || data.user.id !== row.student_id)
        throw new Error("Could not issue activation link");
      url.pathname = "/auth/callback";
      url.search = new URLSearchParams({
        token_hash: data.properties.hashed_token, type: "recovery", next: "/reset-password?first=1",
      }).toString();
      instruction = "Usá este enlace personal para definir tu contraseña y entrar al aula.";
    }
  }
  const link = url.href.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
  const delivered = await sendEmail({
    to: row.email, subject: title,
    text: title + "\n\n" + instruction + "\n\n" + url.href + "\n\nNo compartas estos datos.",
    html: `<h1>${title}</h1><p>${instruction}</p><p><a href="${link}">Entrar a LatinVM</a></p><p>No compartas estos datos.</p>`,
    idempotencyKey: "student-welcome-" + row.id + (temporary ? "-first" : row.welcome_kind === "existing" ? "" : "-" + randomBytes(8).toString("hex")),
  });
  if (delivered.status !== "sent") throw new Error("Welcome email not sent");
}

export async function completeEnrollment(id: string) {
  const temporary = await provision(id);
  // Serialize webhook retries and the daily reconciliation. Never email a customer
  // until both their subscription and their profile have committed.
  await getDb().transaction(async tx => {
    const [row] = await tx.execute<Enrollment>(enrollment(id));
    if (!row?.student_id || !row.welcome_kind) return;
    const [active] = await tx.execute(sql`select 1 from public.profiles p
      join private.students s on s.id=p.id where p.id=${row.student_id} and lower(p.email)=${row.email}
      and p.status='active' and p.role in ('member','student') and s.status='active'
      and s.billing_mode='subscription' and s.paid_until>now()`);
    if (!active) return;
    await welcome(row, temporary);
    await tx.execute(sql`update private.student_subscriptions set welcome_sent_at=now() where id=${id}`);
  });
}
