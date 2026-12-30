import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { FormFeedbackError } from "@/lib/form-action-state";
import { logger } from "@/lib/logger";
import { canManageAcademy, canManageMembers } from "@/lib/permissions/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { AuthenticatedProfile } from "@/modules/auth/types";
import { portalEmailSchema } from "@/modules/members/schema";

type Transaction = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];
type Area = "student" | "member";
type Candidate = {
  id: string;
  role: string;
  status: string;
  verified: boolean;
  creator: string | null;
  student: string | null;
};
type Account = {
  fullName: string;
  phone?: string;
  email: string;
  password?: string;
  status: "active" | "inactive" | "suspended";
};

const unavailable = "No se puede vincular este correo. Revisá la cuenta y su estado.";

export function assertCanAddAccess(actor: AuthenticatedProfile, area: Area) {
  const allowed = area === "member" ? canManageMembers(actor) : canManageAcademy(actor.role);
  if (!allowed || actor.status !== "active") throw new FormFeedbackError("No tenés permiso para dar este acceso.");
}

export async function creatorOwnsLogin(tx: Pick<Transaction, "execute">, profileId: string) {
  const [profile] = await tx.execute<{ role: string }>(sql`select role from public.profiles
    where id=${profileId} and role in ('member','student') for update`);
  if (!profile) throw new FormFeedbackError("Revisá la cuenta vinculada al miembro.");
  const [student] = await tx.execute(sql`select 1 from private.students where id=${profileId}`);
  return profile.role === "member" && !student;
}

// The form only receives the result of the check. The actual save repeats it
// under the same per-email lock that protects public student signups.
export async function matchingProfile(
  email: string,
  area: Area,
  tx?: Transaction,
): Promise<string | null> {
  const db = tx ?? getDb();
  if (tx) await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${email}, 0))`);
  if (area === "student") {
    const [pending] = await db.execute(sql`select 1 from private.student_subscriptions
      where signup_email=${email} and student_id is null and status<>'cancelled' limit 1`);
    if (pending) throw new FormFeedbackError("Este correo tiene una suscripción en curso. Revisá Suscripciones.");
  }
  const rows = await db.execute<Candidate>(sql`select p.id,p.role,p.status,
    (u.email_confirmed_at is not null and lower(btrim(u.email))=${email}
      and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())) as verified,
    m.status as creator, s.status as student
    from public.profiles p
    left join auth.users u on u.id=p.id
    left join public.members m on m.profile_id=p.id
    left join private.students s on s.id=p.id
    where lower(btrim(p.email))=${email}
    limit 2 ${tx ? sql`for update of p` : sql``}`);
  if (!rows.length) return null;
  const [row] = rows;
  if (rows.length !== 1 || !row.verified || row.status !== "active" || !["member", "student"].includes(row.role))
    throw new FormFeedbackError(unavailable);
  if (area === "member" ? row.creator : row.student) {
    throw new FormFeedbackError(`Este correo ya tiene acceso de ${area === "member" ? "Creador" : "Estudiante"}.`);
  }
  if (area === "member" ? row.student !== "active" : row.creator !== "active")
    throw new FormFeedbackError(unavailable);
  return row.id;
}

export async function withPortalAccount<T>(
  actor: AuthenticatedProfile,
  area: Area,
  input: Account,
  attach: (tx: Transaction, profileId: string, email: string, linked: boolean) => Promise<T>,
): Promise<T> {
  assertCanAddAccess(actor, area);
  const email = portalEmailSchema.parse(input.email);
  const db = getDb();
  let newAuthId: string | undefined;
  try {
    return await db.transaction(async (tx) => {
      const [current] = await tx.execute(sql`select p.id from public.profiles p
        left join public.collaborators c on c.profile_id=p.id
        where p.id=${actor.id} and p.role=${actor.role} and p.status='active'
        and (p.role<>'collaborator' or 'members'=any(c.permissions)) for share of p`);
      if (!current) throw new FormFeedbackError("Tu acceso cambió. Volvé a ingresar.");

      const existing = await matchingProfile(email, area, tx);
      if (existing) return attach(tx, existing, email, true);

      if (input.fullName.trim().length < 2) throw new FormFeedbackError("Ingresá el nombre completo.");
      if (!input.password || input.password.length < 8 || input.password.length > 128)
        throw new FormFeedbackError("Para una cuenta nueva, ingresá una contraseña de 8 a 128 caracteres.");

      const { data, error } = await createSupabaseAdminClient().auth.admin.createUser({
        email,
        password: input.password,
        email_confirm: true,
        user_metadata: { full_name: input.fullName },
      });
      if (error || !data.user) {
        throw new FormFeedbackError(error?.code === "email_exists"
          ? unavailable
          : "No se pudo crear el acceso. Revisá el correo y la contraseña.");
      }
      newAuthId = data.user.id;
      await tx.execute(sql`insert into public.profiles(id,full_name,email,phone,role,status)
        values(${newAuthId},${input.fullName},${email},${input.phone || null},${area},${input.status})`);
      return attach(tx, newAuthId, email, false);
    });
  } catch (error) {
    // Never delete a linked identity or an account whose commit actually succeeded.
    if (newAuthId) {
      try {
        const [saved] = await db.execute(sql`select 1 from public.profiles where id=${newAuthId}`);
        if (!saved) {
          const cleanup = await createSupabaseAdminClient().auth.admin.deleteUser(newAuthId);
          if (cleanup.error) throw cleanup.error;
        }
      } catch {
        logger.error("portal_account_cleanup_failed", { profileId: newAuthId });
      }
    }
    throw error;
  }
}
