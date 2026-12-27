import { hourCount } from "@/lib/quota-label";
import { formatStudioDateTime, formatStudioDayMonth } from "@/lib/datetime";
import { BookingStatusBadge } from "@/components/ui/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireMemberContext } from "@/modules/auth/queries";
import { getMemberPortalSnapshot, listMemberPlanBookings } from "@/modules/member-portal/queries";

export const metadata = { title: "Mi plan" };

export default async function MemberPlanPage() {
  const { profile } = await requireMemberContext();
  const [snapshot, bookings] = await Promise.all([
    getMemberPortalSnapshot(profile.id),
    listMemberPlanBookings(profile.id),
  ]);

  const plan = snapshot?.activePlan;
  const expired = Boolean(plan && plan.endsAt <= new Date());

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Mi plan</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Estado de tu membresía</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          Acá podés ver tu vigencia, las horas disponibles y el historial reciente de consumo.
        </p>
      </div>

      <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <Card className="rounded-xl border-border shadow-sm">
          <CardHeader>
            <CardTitle>Resumen del plan</CardTitle>
            <CardDescription>Vigencia y condiciones de tu ciclo actual.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-2xl border border-border/70 bg-muted/30 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Plan</p>
              <p className="mt-2 text-2xl font-semibold">
                {plan?.planName ?? "Sin plan activo"}
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <article className="rounded-2xl border border-border/70 bg-background p-4">
                <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Horas disponibles</p>
                <p className="mt-2 text-3xl font-semibold">
                  {expired ? 0 : plan?.quotaRemaining ?? 0}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {expired ? "Ciclo finalizado" : `de ${hourCount(plan?.quotaTotal ?? 0)} del plan`}
                </p>
              </article>
              <article className="rounded-2xl border border-border/70 bg-background p-4">
                <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                  {expired ? "Venció el" : "Próximo pago"}
                </p>
                <p className="mt-2 text-3xl font-semibold">
                  {plan ? formatStudioDayMonth(expired ? plan.endsAt : plan.nextPaymentDueAt) : "--"}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">renovación manual por el equipo</p>
              </article>
            </div>
            {expired && (
              <p role="status" className="rounded-xl border p-4 text-sm font-medium">
                Tu plan venció. Consultá al equipo del estudio para renovar y volver a reservar.
              </p>
            )}
            <div className="rounded-2xl border border-border/70 bg-background p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                Política de cancelación
              </p>
              <p className="mt-2 text-base font-medium">
                {plan ? plan.cancellationPolicyHours + " h antes del inicio" : "Sin plan activo"}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-border shadow-sm">
          <CardHeader>
            <CardTitle>Consumo reciente</CardTitle>
            <CardDescription>
              Últimas reservas asociadas a tu plan para que puedas seguir el uso de tus horas.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table className="records">
              <TableHeader>
                <TableRow>
                  <TableHead>Espacio</TableHead>
                  <TableHead>Inicio</TableHead>
                  <TableHead>Duración</TableHead>
                  <TableHead>Horas del plan</TableHead>
                  <TableHead>Estado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bookings.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-muted-foreground">
                      Todavía no tenés reservas asociadas a este plan.
                    </TableCell>
                  </TableRow>
                ) : (
                  bookings.map((booking) => (
                    <TableRow key={booking.id}>
                      <TableCell data-label="Espacio">{booking.spaceName}</TableCell>
                      <TableCell data-label="Inicio">{formatStudioDateTime(booking.startsAt)}</TableCell>
                      <TableCell data-label="Duración">{booking.durationHours} h</TableCell>
                      <TableCell data-label="Horas del plan">{booking.quotaConsumed}</TableCell>
                      <TableCell data-label="Estado">
                        <BookingStatusBadge status={booking.status} />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
