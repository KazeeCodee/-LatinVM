import { hasAbility } from "@/lib/permissions/guards";
import { parseListParams, pageSize, type ListParams } from "@/lib/list-page";
import { ListPagination } from "@/components/layout/list-pagination";
import { PageHeader } from "@/components/layout/page-header";
import { BookingStatusBadge } from "@/components/ui/status-badge";
import { ActionForm } from "@/components/forms/action-form";
import { requireStaffContext } from "@/modules/auth/queries";
import Link from "next/link";
import { Plus } from "lucide-react";
import { BookingTimeCells } from "@/components/bookings/booking-time-cells";
import { cancelBookingAction } from "@/modules/bookings/actions";
import { listAdminBookings } from "@/modules/bookings/queries";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const metadata = { title: "Reservas" };

export default async function AdminBookingsPage({
  searchParams,
}: {
  searchParams: Promise<ListParams>;
}) {
  const { profile } = await requireStaffContext();
  const { query, page } = parseListParams(await searchParams);
  const items = await listAdminBookings(query, page);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reservas"
        actions={hasAbility(profile, "create") && (
          <Button asChild>
            <Link href="/admin/bookings/new">
              <Plus aria-hidden />
              Nueva reserva
            </Link>
          </Button>
        )}
      />

      {query ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="break-all">Resultados para “{query}”</span>
          <Link className="underline" href="/admin/bookings">Limpiar búsqueda</Link>
        </div>
      ) : null}

      <Card className="rounded-xl border-border">
        <CardHeader>
          <CardTitle>Reservas cargadas</CardTitle>
        </CardHeader>
        <CardContent>
          <Table className="records">
            <TableHeader>
              <TableRow>
                <TableHead>Miembro</TableHead>
                <TableHead>Espacio</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead>Horario</TableHead>
                <TableHead>Horas del plan</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead><span className="sr-only">Acciones</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-muted-foreground">
                    {query ? "No se encontraron reservas para esa búsqueda." : "Todavía no hay reservas."}
                  </TableCell>
                </TableRow>
              ) : (
                items.slice(0, pageSize).map((booking) => (
                  <TableRow key={booking.id}>
                    <TableCell data-label="Miembro">{booking.memberName}</TableCell>
                    <TableCell data-label="Espacio">{booking.spaceName}</TableCell>
                    <BookingTimeCells startsAt={booking.startsAt} endsAt={booking.endsAt} />
                    <TableCell data-label="Horas del plan">{booking.quotaConsumed}</TableCell>
                    <TableCell data-label="Estado"><BookingStatusBadge status={booking.status} /></TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button asChild variant="ghost">
                          <Link href={`/admin/bookings/${booking.id}`}>Ver detalle</Link>
                        </Button>
                        {hasAbility(profile, "cancel") && booking.status === "confirmed" && booking.startsAt > new Date() ? (
                          <ActionForm action={cancelBookingAction} confirmLabel="Cancelar reserva" confirmation="¿Cancelar esta reserva? El reintegro depende de la anticipación. Consultá el detalle si tenés dudas.">
                            <input type="hidden" name="bookingId" value={booking.id} />
                            <input type="hidden" name="redirectTo" value="/admin/bookings" />
                            <Button type="submit" variant="outline">
                              Cancelar
                            </Button>
                          </ActionForm>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <ListPagination path="/admin/bookings" page={page} query={query} rows={items.length} />
    </div>
  );
}
