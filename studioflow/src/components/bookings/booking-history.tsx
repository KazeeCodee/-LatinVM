import Link from "next/link";
import type { ComponentProps } from "react";
import { Clock3, FolderClosed, FolderPlus, Inbox, LockKeyhole } from "lucide-react";
import { BookingTimeCells } from "@/components/bookings/booking-time-cells";
import { ActionForm } from "@/components/forms/action-form";
import { ListPagination } from "@/components/layout/list-pagination";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BookingStatusBadge } from "@/components/ui/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatStudioDate, formatStudioTime } from "@/lib/datetime";
import { pageSize, type ListParams } from "@/lib/list-page";
import { cn } from "@/lib/utils";
import { cancelBookingAction } from "@/modules/bookings/actions";
import { deliveryEligible, type DeliveryFilter, type DeliverySummary } from "@/modules/deliveries/domain";

export type BookingListParams = ListParams & { entregas?: string | string[] };

type BookingRow = {
  id: string;
  startsAt: Date;
  endsAt: Date;
  status: ComponentProps<typeof BookingStatusBadge>["status"];
  quotaConsumed: number;
  spaceName: string;
  memberName?: string;
  driveDeletedAt?: Date | null;
  delivery: DeliverySummary | null;
};

type HistoryProps = {
  items: BookingRow[];
  audience: "member" | "manager" | "staff";
  canCancel: boolean;
  filter: DeliveryFilter;
  page: number;
  query: string;
};

function viewHref(path: string, filter: DeliveryFilter, query = "") {
  const params = new URLSearchParams();
  if (filter !== "all") params.set("entregas", filter);
  if (query) params.set("q", query);
  return params.size ? path + "?" + params : path;
}

function deliveryInfo(delivery: DeliverySummary, manager: boolean) {
  const date = formatStudioDate(delivery.expiresAt);
  switch (delivery.state) {
    case "available":
      return { icon: FolderClosed, title: manager ? "Gestionar" : "Ver archivos", note: "Hasta el " + date };
    case "expiring":
      return { icon: Clock3, title: manager ? "Gestionar" : "Ver archivos", note: "Vence el " + date };
    case "expired":
      return { icon: LockKeyhole, title: manager ? "Reactivar" : "Recuperar acceso", note: "Venció el " + date };
    case "requested":
      return { icon: Inbox, title: manager ? "Revisar solicitud" : "Solicitud enviada", note: "Venció el " + date };
    case "unavailable":
      return { icon: LockKeyhole, title: manager ? "Para borrar" : "Sin acceso", note: "Venció el " + date };
  }
}

function RecordingLink({ booking, href, manager }: { booking: BookingRow; href: string; manager: boolean }) {
  const { delivery, status, startsAt } = booking;
  if (!deliveryEligible(status, startsAt)) return <span className="text-muted-foreground">—</span>;
  if (!delivery && !manager) return <span className="text-muted-foreground">Sin publicar</span>;
  const { icon: Icon, title, note } = manager && booking.driveDeletedAt
    ? { icon: FolderClosed, title: "Borrada en Drive", note: "El " + formatStudioDate(booking.driveDeletedAt) }
    : delivery
    ? deliveryInfo(delivery, manager)
    : { icon: FolderPlus, title: "Agregar enlace", note: null };
  const attention = delivery?.state === "expiring" || (manager && delivery?.state === "requested");
  return (
    <Link
      href={href + "#entrega"}
      prefetch={false}
      className="inline-flex min-h-10 flex-col justify-center gap-1 rounded-md py-1 wrap-normal hover:underline focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className={cn("flex items-center gap-1.5 font-medium text-primary", attention && "text-amber-800 dark:text-amber-300")}>
        <Icon className="size-4 shrink-0" aria-hidden />
        {title}
      </span>
      {delivery && (
        <time
          className="text-xs text-muted-foreground"
          dateTime={(booking.driveDeletedAt ?? delivery.expiresAt).toISOString()}
          title={`${formatStudioDate(booking.driveDeletedAt ?? delivery.expiresAt)} · ${formatStudioTime(booking.driveDeletedAt ?? delivery.expiresAt)} (Buenos Aires)`}
        >
          {note}
        </time>
      )}
      <span className="sr-only">
        {booking.spaceName} · {formatStudioDate(startsAt)} · {formatStudioTime(startsAt)}
      </span>
    </Link>
  );
}

const views: { value: DeliveryFilter; label: string; empty: string }[] = [
  { value: "all", label: "Todas", empty: "Todavía no hay reservas." },
  { value: "recordings", label: "Con grabaciones", empty: "Todavía no hay grabaciones publicadas." },
  { value: "expired", label: "Vencidas", empty: "No hay entregas vencidas." },
  { value: "requests", label: "Solicitudes", empty: "No hay solicitudes de recuperación pendientes." },
];

export function BookingHistory({ items, audience, canCancel, query, page, filter }: HistoryProps) {
  const member = audience === "member";
  const manager = audience === "manager";
  const showRecordings = member || manager;
  const path = member ? "/member/bookings" : "/admin/bookings";
  const columns = 6 + Number(!member) + Number(showRecordings);
  return (
    <>
      {query && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="break-all">Resultados para “{query}”</span>
          <Link className="underline" href={viewHref(path, filter)}>Limpiar búsqueda</Link>
        </div>
      )}
      <Card className="rounded-xl border-border">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle>{member ? "Historial" : "Reservas cargadas"}</CardTitle>
            {showRecordings && (
              <nav aria-label="Filtrar reservas" className="flex flex-wrap gap-1 rounded-lg bg-muted/70 p-1">
                {views.map(({ value, label }) => (manager || value === "all" || value === "recordings") && (
                  <Link
                    key={value}
                    href={viewHref(path, value, query)}
                    aria-current={filter === value ? "page" : undefined}
                    className={cn(
                      "flex min-h-9 flex-auto items-center justify-center gap-2 rounded-md px-3 text-sm font-medium transition-colors",
                      filter === value ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {label}
                  </Link>
                ))}
              </nav>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {manager && filter === "expired" && (
            <p className="mb-4 text-sm text-muted-foreground">
              Las entregas más recientes aparecen primero. Consultá en{" "}
              <Link href="/admin/grabaciones?estado=pendientes" className="font-medium text-primary underline">Grabaciones</Link>{" "}
              cuáles conservar, cuáles borrar y el historial de borrados.
            </p>
          )}
          <Table className="records [&_time]:wrap-normal">
            <TableHeader>
              <TableRow>
                {!member && <TableHead>Miembro</TableHead>}
                <TableHead>Espacio</TableHead>
                <TableHead>Fecha</TableHead>
                <TableHead>Horario</TableHead>
                <TableHead className="whitespace-normal">Horas del plan</TableHead>
                <TableHead>Estado</TableHead>
                {showRecordings && <TableHead>Grabaciones</TableHead>}
                <TableHead><span className="sr-only">Acciones</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={columns} className="text-muted-foreground">
                    {query ? "No se encontraron reservas para esa búsqueda." : views.find((v) => v.value === filter)?.empty}
                  </TableCell>
                </TableRow>
              ) : items.slice(0, pageSize).map((booking) => {
                const href = path + "/" + booking.id;
                return (
                  <TableRow key={booking.id}>
                    {!member && <TableCell data-label="Miembro">{booking.memberName}</TableCell>}
                    <TableCell data-label="Espacio">{booking.spaceName}</TableCell>
                    <BookingTimeCells startsAt={booking.startsAt} endsAt={booking.endsAt} />
                    <TableCell data-label="Horas del plan">{booking.quotaConsumed}</TableCell>
                    <TableCell data-label="Estado">
                      <BookingStatusBadge status={booking.status} className="h-auto max-w-full text-center wrap-normal whitespace-normal" />
                    </TableCell>
                    {showRecordings && (
                      <TableCell data-label="Grabaciones">
                        <RecordingLink booking={booking} href={href} manager={manager} />
                      </TableCell>
                    )}
                    <TableCell className="text-right">
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button asChild variant="ghost">
                          <Link href={href}>Ver detalle</Link>
                        </Button>
                        {canCancel && booking.status === "confirmed" && booking.startsAt > new Date() && (
                          <ActionForm action={cancelBookingAction} confirmLabel="Cancelar reserva" confirmation="¿Cancelar esta reserva? Se aplicarán las condiciones de reintegro indicadas en la ficha.">
                            <input type="hidden" name="bookingId" value={booking.id} />
                            <input type="hidden" name="redirectTo" value={path} />
                            <Button type="submit" variant="outline">Cancelar</Button>
                          </ActionForm>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <ListPagination
        path={path}
        page={page}
        query={query}
        rows={items.length}
        params={filter === "all" ? undefined : { entregas: filter }}
      />
    </>
  );
}
