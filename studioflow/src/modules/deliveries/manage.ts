import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { auditLogs } from "@/lib/db/schema";
import { FormFeedbackError } from "@/lib/form-action-state";
import type { AuthenticatedProfile } from "@/modules/auth/types";
import { canManageDeliveries, deliveryEligible, deliverySummary } from "./domain";
import { normalizeDriveFolder } from "./drive";
import { deliveries } from "./storage";

const inputSchema = z.object({
  bookingId: z.guid(),
  revision: z.union([z.guid(), z.literal("")]),
  intent: z.enum([
    "publish",
    "update",
    "withdraw",
    "request",
    "reactivate",
    "confirmDeletion",
    "undoDeletion",
  ]),
});

const events = {
  publish: "delivery.published",
  update: "delivery.updated",
  withdraw: "delivery.withdrawn",
  request: "delivery.requested",
  reactivate: "delivery.reactivated",
  confirmDeletion: "delivery.drive_deleted",
  undoDeletion: "delivery.drive_reopened",
} as const;

function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new FormFeedbackError(message);
}

export async function changeDelivery(form: FormData, actor: AuthenticatedProfile) {
  try {
    return await applyChange(form, actor);
  } catch (error) {
    const cause = error instanceof Error && error.cause ? error.cause : error;
    if (
      cause &&
      typeof cause === "object" &&
      "constraint_name" in cause &&
      cause.constraint_name === "booking_deliveries_one_folder"
    ) {
      throw new FormFeedbackError(
        "Esta carpeta ya corresponde a otra reserva. Usá una carpeta exclusiva para esta sesión.",
      );
    }
    throw error;
  }
}

async function applyChange(form: FormData, actor: AuthenticatedProfile) {
  const { bookingId, revision, intent } = inputSchema.parse(Object.fromEntries(form));
  const member = intent === "request";
  const cleanup = intent === "confirmDeletion" || intent === "undoDeletion";
  const denied = "No tenés acceso a esta entrega.";
  check(
    actor.status === "active" && (member ? actor.role === "member" : canManageDeliveries(actor.role)),
    denied,
  );
  const folder = normalizeDriveFolder(String(form.get("folderUrl") ?? ""));
  if (intent === "publish" || intent === "update") {
    check(
      folder,
      "Pegá el enlace de una carpeta de Google Drive. Los enlaces a archivos individuales no sirven.",
    );
  }
  if (intent === "reactivate") {
    check(form.get("payment") === "confirmed", "Primero confirmá que el estudio recibió el pago.");
  }

  return getDb().transaction(async (tx) => {
    // Lock the booking even on first publication, when there is no delivery to lock.
    const [booking] = await tx.execute<{
      status: string;
      starts_at: string;
      at: string;
      actor_name: string;
    }>(sql`
      select b.status,b.starts_at,now() as at,p.full_name as actor_name from public.bookings b
      join public.members m on m.id=b.member_id
      join public.profiles p on p.id=${actor.id}
      where b.id=${bookingId} and p.status='active'
        ${member
          ? sql`and p.role in ('member','student') and m.profile_id=p.id and m.status='active'`
          : sql`and p.role=${actor.role}`}
      for update of b for share of m,p`);
    check(booking, denied);
    const now = new Date(booking.at);
    check(
      cleanup || deliveryEligible(booking.status, new Date(booking.starts_at), now),
      "La reserva debe estar confirmada o completada y haber comenzado.",
    );
    if (intent === "publish" || intent === "update" || intent === "reactivate") {
      // The form identifies the displayed recipient only. Resolve ownership from the locked booking.
      const [owner] = await tx.execute<{ id: string; email: string }>(sql`
        select p.id, p.email from public.bookings b
        join public.members m on m.id=b.member_id
        join public.profiles p on p.id=m.profile_id
        where b.id=${bookingId} and m.status='active' and p.status='active' and p.role in ('member','student')
          and lower(trim(p.email))=lower(trim(m.email))
        for share of p`);
      check(
        owner,
        "Revisá la cuenta del cliente. Necesita un perfil de miembro activo con el mismo correo que la reserva.",
      );
      check(
        owner.id === form.get("recipientId") &&
          owner.email.trim().toLowerCase() ===
            String(form.get("recipientEmail") ?? "")
              .trim()
              .toLowerCase(),
        "Los datos del titular cambiaron. Actualizá la página y verificá a quién compartís la carpeta.",
      );
    }
    const [current] = await tx
      .select()
      .from(deliveries)
      .where(eq(deliveries.bookingId, bookingId))
      .for("update");
    check(
      (current?.revision ?? "") === revision,
      "La entrega cambió. Actualizá la página para ver el último estado.",
    );
    const rotate = { revision: sql`gen_random_uuid()` };
    if (intent === "publish") {
      check(!current && folder, "Esta reserva ya tiene una entrega.");
      await tx.insert(deliveries).values({ bookingId, folderUrl: folder });
    } else {
      check(current, "Esta entrega ya no existe.");
      const { state, recoveryUntil } = deliverySummary(current, now);
      const where = eq(deliveries.bookingId, bookingId);
      if (cleanup) {
        check(
          now >= recoveryUntil,
          "Todavía hay que conservar esta carpeta. Sigue vigente el plazo de acceso o recuperación.",
        );
        const confirm = intent === "confirmDeletion";
        check(
          confirm ? !current.driveDeletedAt : current.driveDeletedAt,
          "El estado de borrado cambió. Actualizá la página.",
        );
        await tx
          .update(deliveries)
          .set({
            driveDeletedAt: confirm ? sql`now()` : null,
            driveDeletedBy: confirm ? actor.id : null,
            driveDeletedByName: confirm ? booking.actor_name : null,
            ...rotate,
          })
          .where(where);
      } else if (intent === "withdraw") {
        check(
          state === "available" || state === "expiring",
          "Las entregas vencidas se conservan en el registro de grabaciones.",
        );
        await tx.delete(deliveries).where(where);
      } else if (intent === "update") {
        check(folder && (state === "available" || state === "expiring"), "El período de acceso terminó.");
        check(folder !== current.folderUrl, "Esta carpeta ya está publicada.");
        await tx
          .update(deliveries)
          .set({ folderUrl: folder, ...rotate })
          .where(where);
      } else if (intent === "request") {
        check(
          state === "expired",
          "La entrega ya tiene una solicitud o está fuera del plazo de recuperación.",
        );
        await tx
          .update(deliveries)
          .set({ requestedAt: sql`now()`, ...rotate })
          .where(where);
      } else {
        check(
          state === "requested" || state === "expired",
          "La entrega está fuera del plazo de recuperación.",
        );
        await tx
          .update(deliveries)
          .set({
            publishedAt: sql`now()`,
            expiresAt: sql`now() + interval '720 hours'`,
            requestedAt: null,
            ...rotate,
          })
          .where(where);
      }
    }
    await tx.insert(auditLogs).values({
      actorId: actor.id,
      actorRole: actor.role,
      action: events[intent],
      entityType: "booking",
      entityId: bookingId,
      metadata:
        cleanup && current
          ? {
              startsAt: booking.starts_at,
              expiresAt: current.expiresAt.toISOString(),
              recoveryUntil: deliverySummary(current, now).recoveryUntil.toISOString(),
            }
          : intent === "reactivate"
            ? { paymentConfirmedManually: true }
            : {},
    });
    return { bookingId, intent };
  });
}
