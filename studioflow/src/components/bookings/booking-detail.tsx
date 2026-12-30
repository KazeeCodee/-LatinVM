import { getBookingPenaltyOutcome } from "@/services/bookings/booking-penalty";
import { ActionForm } from "@/components/forms/action-form";
import { formatStudioDateTime, formatStudioDateTimeInputValue } from "@/lib/datetime";
import type { AppRole } from "@/modules/auth/types";
import { cancelBookingAction, rescheduleBookingAction } from "@/modules/bookings/actions";
import { BookingStatusBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BookingHoursFields } from "./booking-hours-fields";
import { hourCount } from "@/lib/quota-label";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type BookingTimelineEntry = {
  id: string;
  kind: "status" | "audit";
  createdAt: Date;
  actorName: string | null;
  label: string;
  description: string | null;
};

type BookingDetailData = {
  id: string;
  status: React.ComponentProps<typeof BookingStatusBadge>["status"];
  startsAt: Date;
  endsAt: Date;
  durationHours: number;
  quotaConsumed: number;
  currentHourlyCost: number;
  remainingHours: number | null;
  cancellationReason: string | null;
  cancelledAt: Date | null;
  memberName: string;
  memberEmail: string;
  spaceName: string;
  createdAt: Date;
  updatedAt: Date;
  cancellationPolicyHours: number | null;
  lastRenewedAt: Date | null;
  memberPlanStatus: string | null;
  timeline: BookingTimelineEntry[];
};

type BookingDetailProps = {
  delivery?: React.ReactNode;
  role: AppRole;
  allowCancel?: boolean;
  allowReschedule?: boolean;
  booking: BookingDetailData;
  cancelAction?: React.ComponentProps<typeof ActionForm>["action"];
  rescheduleAction?: React.ComponentProps<typeof ActionForm>["action"];
};

export function BookingDetail({
  role,
  booking,
  delivery,
  allowCancel = role !== "collaborator",
  allowReschedule = role !== "collaborator",
  cancelAction = cancelBookingAction,
  rescheduleAction = rescheduleBookingAction,
}: BookingDetailProps) {
  const redirectTo = role === "member" ? `/member/bookings/${booking.id}` : `/admin/bookings/${booking.id}`;
  const isFuture = booking.startsAt > new Date();
  const activePlan = booking.memberPlanStatus === "active";
  const showReschedule = allowReschedule && isFuture && booking.status === "confirmed";
  const canReschedule = showReschedule && activePlan;
  const canCancel = allowCancel && isFuture && (booking.status === "pending" || booking.status === "confirmed");
  const showActions = showReschedule || canCancel;
  const policyHours = booking.cancellationPolicyHours ?? 24;
  const notice = hourCount(policyHours);
  const previousCycle = !activePlan || (booking.lastRenewedAt && booking.updatedAt < booking.lastRenewedAt);
  const inTime = getBookingPenaltyOutcome({ startsAt: booking.startsAt, policyHours }).shouldRefund;
  const penaltyCopy = policyHours === 0
    ? "Podés recuperar las horas del ciclo vigente si cancelás o reprogramás antes del inicio."
    : `Para recuperar las horas del ciclo vigente, cancelá o reprogramá con al menos ${notice} de anticipación. Después de ese límite, las horas no se reintegran.`;

  return (
    <div className="space-y-6">
      <Card className="rounded-xl border-border">
        <CardHeader>
          <CardTitle className="break-all text-sm font-medium text-muted-foreground select-all">{`Reserva #${booking.id}`}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-border/70 bg-background p-4">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Miembro</p>
            <p className="mt-2 font-semibold">{booking.memberName}</p>
            <p className="text-sm text-muted-foreground">{booking.memberEmail}</p>
          </div>
          <div className="rounded-2xl border border-border/70 bg-background p-4">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Espacio</p>
            <p className="mt-2 font-semibold">{booking.spaceName}</p>
            <BookingStatusBadge status={booking.status} className="mt-1" />
          </div>
          <div className="rounded-2xl border border-border/70 bg-background p-4">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Horario</p>
            <p className="mt-2 font-semibold">{formatStudioDateTime(booking.startsAt)}</p>
            <p className="text-sm text-muted-foreground">{formatStudioDateTime(booking.endsAt)}</p>
          </div>
          <div className="rounded-2xl border border-border/70 bg-background p-4">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Costo del turno</p>
            <p className="mt-2 font-semibold">{hourCount(booking.quotaConsumed)} del plan</p>
            <p className="text-sm text-muted-foreground">Duración · {hourCount(booking.durationHours)}</p>
          </div>
        </CardContent>
      </Card>

      {delivery}
      <div className={showActions ? "grid gap-6 xl:grid-cols-[1.1fr_0.9fr]" : "space-y-6"}>
        <Card className="rounded-xl border-border">
          <CardHeader>
            <CardTitle>{role === "member" ? "Historial de la reserva" : "Historial y auditoría"}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {booking.timeline.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Todavía no hay movimientos registrados para esta reserva.
              </p>
            ) : (
              booking.timeline.map((entry) => (
                <div key={entry.id} className="rounded-2xl border border-border/70 bg-background p-4">
                  <div className="flex items-center justify-between gap-4">
                    <p className="font-medium">{entry.label}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatStudioDateTime(entry.createdAt)}
                    </p>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {entry.actorName ?? "Sistema"}
                  </p>
                  {entry.description ? (
                    <p className="mt-2 text-sm text-muted-foreground">{entry.description}</p>
                  ) : null}
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {showActions && <div className="space-y-6">
          {showReschedule && <Card className="rounded-xl border-border">
            <CardHeader>
            <CardTitle>Reprogramar reserva</CardTitle>
          </CardHeader>
          <CardContent>
            <ActionForm action={rescheduleAction} className="space-y-4">
                <input type="hidden" name="bookingId" value={booking.id} />
                <input type="hidden" name="redirectTo" value={redirectTo} />

                <BookingHoursFields
                  key={booking.updatedAt.toISOString()}
                  start={formatStudioDateTimeInputValue(booking.startsAt)}
                  end={formatStudioDateTimeInputValue(booking.endsAt)}
                  rate={booking.currentHourlyCost}
                  remaining={booking.remainingHours}
                  previous={{ cost: booking.quotaConsumed, refundable: !previousCycle && inTime }}
                  disabled={!canReschedule}
                />
                <div className="space-y-2">
                  <Label htmlFor="reason">Motivo</Label>
                  <Textarea
                    id="reason"
                    name="reason"
                    placeholder="Cambio operativo o solicitud del miembro..."
                    disabled={!canReschedule}
                  />
                </div>
                <p className="text-sm text-muted-foreground">
                  {!activePlan ? "El plan de la reserva ya no está activo."
                    : previousCycle || !inTime ? "Se descontará el costo completo del nuevo horario. Las horas anteriores no se reintegran."
                    : penaltyCopy}
                </p>

                <Button type="submit" disabled={!canReschedule}>
                  Guardar reprogramación
                </Button>
              </ActionForm>
            </CardContent>
          </Card>}

          {canCancel && <Card className="rounded-xl border-border">
            <CardHeader>
              <CardTitle>Cancelar reserva</CardTitle>
            </CardHeader>
            <CardContent>
              <ActionForm action={cancelAction} confirmLabel="Cancelar reserva" confirmation="¿Cancelar esta reserva? Se aplicarán las condiciones de reintegro indicadas en la ficha." className="space-y-4">
                <input type="hidden" name="bookingId" value={booking.id} />
                <input type="hidden" name="redirectTo" value={redirectTo} />

                <div className="space-y-2">
                  <Label htmlFor="cancel-reason">Motivo</Label>
                  <Textarea
                    id="cancel-reason"
                    name="reason"
                    placeholder="Dejá un motivo para auditoría y seguimiento..."
                  />
                </div>
                <p className="text-sm text-muted-foreground">
                  {previousCycle ? "Esta reserva corresponde a un ciclo anterior. Cancelarla no suma horas al plan actual."
                    : !inTime ? `Faltan menos de ${notice}. La cancelación ya no devuelve horas.`
                    : penaltyCopy}
                </p>

                <Button type="submit" variant="destructive">
                  Cancelar reserva
                </Button>
              </ActionForm>
            </CardContent>
          </Card>}
        </div>}
      </div>
    </div>
  );
}
