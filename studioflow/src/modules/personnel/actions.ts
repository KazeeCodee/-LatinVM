"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { auditLogs, collaborators, personnelDays, profiles } from "@/lib/db/schema";
import { formatStudioDateTimeInputValue } from "@/lib/datetime";
import { FormFeedbackError, toFormActionError } from "@/lib/form-action-state";
import { logger } from "@/lib/logger";
import { canManagePersonnel } from "@/lib/permissions/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireStaffContext } from "@/modules/auth/queries";
import { createStaffUser } from "@/services/staff-users/create-staff-user";
import { createWorker, daySchema, editWorker, removeDay } from "./schema";

async function supervisor() {
  const { profile } = await requireStaffContext();
  if (!canManagePersonnel(profile.role)) redirect("/admin");
  return profile;
}

type Transaction = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

async function lockWorker(tx: Transaction, actorId: string, profileId: string) {
  const [actor] = await tx.select({ id: profiles.id }).from(profiles)
    .where(and(eq(profiles.id, actorId), eq(profiles.role, "super_admin"), eq(profiles.status, "active")))
    .for("share");
  if (!actor) throw new FormFeedbackError("Ya no tenés acceso a Personal.");
  // Serialize day edits per collaborator, including inserts into previously empty dates.
  const [worker] = await tx.select({ updatedAt: profiles.updatedAt, permissions: collaborators.permissions })
    .from(profiles).innerJoin(collaborators, eq(collaborators.profileId, profiles.id))
    .where(and(eq(profiles.id, profileId), eq(profiles.role, "collaborator")))
    .for("update", { of: profiles });
  if (!worker) throw new FormFeedbackError("No se encontró al colaborador.");
  return worker;
}

function stale() {
  throw new FormFeedbackError("El registro cambió en otra sesión. Actualizá la página antes de editarlo.");
}

function failure(error: unknown) {
  if (error instanceof Error && !(error instanceof FormFeedbackError) && error.name !== "ZodError") {
    logger.error("personnel_write_failed", { errorType: error.name });
  }
  const { message } = toFormActionError(error, "No se pudieron guardar los cambios. Revisá los datos y volvé a intentar.");
  return { status: "error" as const, message };
}

export async function saveWorkerAction(data: FormData) {
  const actor = await supervisor();
  let id: string;
  try {
    const raw = { ...Object.fromEntries(data), permissions: data.getAll("permissions") };
    if (!data.has("profileId")) {
      const input = createWorker.parse(raw);
      const created = await createStaffUser({ ...input, status: "active", role: "collaborator" }, actor);
      id = created.id;
    } else {
      const input = editWorker.parse(raw);
      id = input.profileId;
      await getDb().transaction(async (tx) => {
        const current = await lockWorker(tx, actor.id, input.profileId);
        if (current.updatedAt.toISOString() !== input.version) stale();
        await tx.update(profiles).set({
          fullName: input.fullName, phone: input.phone ?? null, status: input.status, updatedAt: new Date(),
        }).where(eq(profiles.id, input.profileId));
        await tx.update(collaborators).set({
          position: input.position, description: input.description, permissions: input.permissions,
        }).where(eq(collaborators.profileId, input.profileId));
        await tx.insert(auditLogs).values({
          actorId: actor.id, actorRole: actor.role, action: "collaborator.updated",
          entityType: "profile", entityId: input.profileId,
          metadata: { status: input.status, previousPermissions: current.permissions, permissions: input.permissions,
            passwordChanged: Boolean(input.password) },
        });
        if (input.password) {
          const { error } = await createSupabaseAdminClient().auth.admin.updateUserById(input.profileId, {
            password: input.password,
          });
          if (error) throw new FormFeedbackError("No se pudo actualizar la contraseña. Probá con otra clave.");
        }
      });
    }
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/admin/personal");
  return { status: "idle" as const, message: data.has("profileId") ? "Ficha actualizada." : "Colaborador creado.", id };
}

export async function saveDayAction(data: FormData) {
  const actor = await supervisor();
  const remove = data.get("remove") === "yes";
  let message: string;
  let month: string;
  try {
    const raw = Object.fromEntries(data);
    const input = remove ? { remove: true as const, ...removeDay.parse(raw) } : daySchema(formatStudioDateTimeInputValue(new Date()).slice(0, 10))
      .parse({ ...raw, weekdays: data.getAll("weekdays") });
    month = input.start.slice(0, 7);
    const dates = "dates" in input ? input.dates : [input.start];
    const now = new Date();
    await getDb().transaction(async (tx) => {
      await lockWorker(tx, actor.id, input.profileId);
      const condition = and(eq(personnelDays.profileId, input.profileId), inArray(personnelDays.day, dates));
      const previous = await tx.select({
        day: personnelDays.day, kind: personnelDays.kind, updatedAt: personnelDays.updatedAt,
      }).from(personnelDays).where(condition);
      if (input.version && !previous.some((d) => d.day === input.start && d.updatedAt.toISOString() === input.version)) stale();
      if ("dates" in input) {
        const overlaps = previous.filter((d) => d.day !== input.start || !input.version);
        if (overlaps.length && !input.replace) {
          const conflict = overlaps.length === 1 ? "Ya hay un registro para ese día." : `Ya hay registros en ${overlaps.length} días.`;
          throw new FormFeedbackError(conflict + " Ajustá el rango o autorizá el reemplazo.");
        }
        const values = {
          kind: input.kind, startsAt: input.startsAt, endsAt: input.endsAt,
          note: input.note, updatedAt: now, updatedBy: actor.id,
        };
        await tx.insert(personnelDays).values(dates.map((day) => ({ profileId: input.profileId, day, ...values })))
          .onConflictDoUpdate({ target: [personnelDays.profileId, personnelDays.day], set: values });
      } else {
        await tx.delete(personnelDays).where(condition);
      }
      await tx.insert(auditLogs).values({
        actorId: actor.id, actorRole: actor.role, entityType: "profile", entityId: input.profileId,
        action: remove ? "personnel.day_removed" : "personnel.days_saved",
        metadata: { dates, kind: "kind" in input ? input.kind : null, previous: previous.map(({ day, kind }) => ({ day, kind })) },
      });
    });
    message = remove ? "Registro eliminado." : dates.length === 1 ? "Jornada guardada." : `${dates.length} días guardados.`;
  } catch (error) {
    return failure(error);
  }
  revalidatePath("/admin/personal");
  return { status: "idle" as const, message, month };
}
