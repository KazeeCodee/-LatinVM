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
  intent: z.enum(["publish", "update", "withdraw", "request", "reactivate"]),
});

const events = {
  publish: "delivery.published",
  update: "delivery.updated",
  withdraw: "delivery.withdrawn",
  request: "delivery.requested",
  reactivate: "delivery.reactivated",
} as const;

function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new FormFeedbackError(message);
}

export async function changeDelivery(form: FormData, actor: AuthenticatedProfile) {
  const { bookingId, revision, intent } = inputSchema.parse(Object.fromEntries(form));
  const member = intent === "request";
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
    const [booking] = await tx.execute<{ status: string; starts_at: string; at: string }>(sql`
      select b.status,b.starts_at,now() as at from public.bookings b
      join public.members m on m.id=b.member_id
      join public.profiles p on p.id=${actor.id}
      where b.id=${bookingId} and p.role=${actor.role} and p.status='active'
        ${member ? sql`and m.profile_id=p.id and m.status='active'` : sql``}
      for update of b for share of m,p`);
    check(booking, denied);
    const now = new Date(booking.at);
    check(
      deliveryEligible(booking.status, new Date(booking.starts_at), now),
      "La reserva debe estar confirmada o completada y haber comenzado.",
    );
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
      const { state } = deliverySummary(current, now);
      const where = eq(deliveries.bookingId, bookingId);
      if (intent === "withdraw") {
        await tx.delete(deliveries).where(where);
      } else if (intent === "update") {
        check(folder && (state === "available" || state === "expiring"), "El período de acceso terminó.");
        check(folder !== current.folderUrl, "Esta carpeta ya está publicada.");
        await tx
          .update(deliveries)
          .set({ folderUrl: folder, ...rotate })
          .where(where);
      } else if (intent === "request") {
        check(state === "expired", "La entrega ya tiene una solicitud o está fuera del plazo de recuperación.");
        await tx
          .update(deliveries)
          .set({ requestedAt: sql`now()`, ...rotate })
          .where(where);
      } else {
        check(state === "requested" || state === "expired", "La entrega está fuera del plazo de recuperación.");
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
      metadata: intent === "reactivate" ? { paymentConfirmedManually: true } : {},
    });
    return { bookingId, intent };
  });
}
