import Link from "next/link";
import { ArrowRight, CalendarDays, Clock3, Users, CircleAlert, CalendarCheck2, FolderClock, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { BookingStatusBadge } from "@/components/ui/status-badge";
import { formatStudioDate, formatStudioDayMonth, formatStudioTime } from "@/lib/datetime";
import { hasAbility, canManageMembers, canManagePlans, canManageSpaces, canRenewPlans } from "@/lib/permissions/guards";
import type { AppRole } from "@/modules/auth/types";
import type { AdminDashboardData } from "@/modules/dashboard/queries";
import { canManageDeliveries } from "@/modules/deliveries/domain";

type DashboardProps = {
  data: AdminDashboardData;
  role: AppRole;
  permissions?: readonly string[] | null;
  now: Date;
  recoveryRequests?: number;
  pendingDriveCleanups?: number;
};

export function AdminDashboard({ data, role, permissions, now, recoveryRequests = 0, pendingDriveCleanups = 0 }: DashboardProps) {
  const access = { role, permissions };
  const { metrics, todayAgenda, recentCancellations, spaceUsage } = data;
  const date = formatStudioDate(now, { weekday: "long", day: "numeric", month: "long" });
  const ready = metrics.availableSpaces > 0 && metrics.currentMemberships > 0;
  const setup = [
    {
      done: metrics.availableSpaces > 0,
      visible: canManageSpaces(access),
      label: "Activar un espacio",
      href: "/admin/spaces",
    },
    {
      done: metrics.availablePlans > 0 || metrics.currentMemberships > 0,
      visible: canManagePlans(access),
      label: "Crear o activar un plan",
      href: "/admin/plans",
    },
    {
      done: metrics.currentMemberships > 0,
      visible: canManageMembers(access),
      label: metrics.activeMembers ? "Revisar planes de los miembros" : "Dar de alta un miembro",
      href: metrics.activeMembers ? "/admin/members" : "/admin/members/new",
    },
  ].filter((item) => !item.done && item.visible);
  const action = ready && hasAbility(access, "create")
    ? { href: "/admin/bookings/new", label: "Nueva reserva" }
    : !metrics.availableSpaces && canManageSpaces(access)
      ? { href: "/admin/spaces/new", label: "Nuevo espacio" }
      : setup[0];

  const canViewAgenda = hasAbility(access, "agenda");
  const deliveryAlerts = [
    { label: "Solicitudes de recuperación", count: recoveryRequests, icon: FolderClock, href: "/admin/bookings?entregas=requests" },
    { label: "Carpetas de Drive para borrar", count: pendingDriveCleanups, icon: Trash2, href: "/admin/grabaciones?estado=pendientes" },
  ].filter(({ count }) => count > 0);
  const stats = [
    { label: "Reservas hoy", value: metrics.bookingsToday, icon: CalendarDays, href: canViewAgenda ? "/admin/calendar?view=day" : "/admin/bookings" },
    { label: "Horas esta semana", value: metrics.bookedHoursThisWeek + " h", icon: Clock3, href: canViewAgenda && "/admin/calendar?view=week" },
    { label: "Miembros activos", value: metrics.activeMembers, icon: Users, href: canManageMembers(access) && "/admin/members" },
    { label: "Renovaciones pendientes", value: metrics.upcomingRenewals, icon: CalendarCheck2, href: canRenewPlans(access) && "/admin/renewals" },
    { label: "Planes con pocas horas", value: metrics.lowQuotaPlans, icon: CircleAlert, href: canRenewPlans(access) && "/admin/renewals?view=all" },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Resumen del estudio"
        subtitle={date[0].toUpperCase() + date.slice(1)}
        actions={
          <>
            {hasAbility(access, "agenda") && <Button asChild variant="outline">
              <Link href="/admin/calendar"><CalendarDays />Ver agenda</Link>
            </Button>}
            {action && (
              <Button asChild>
                <Link href={action.href}><Plus />{action.label}</Link>
              </Button>
            )}
          </>
        }
      />

      {canManageDeliveries(role) && deliveryAlerts.length > 0 && (
        <section
          aria-label="Grabaciones pendientes de revisión"
          className="divide-y divide-amber-300/70 rounded-xl border border-amber-300/70 bg-amber-50/70 dark:divide-amber-500/40 dark:border-amber-500/40 dark:bg-amber-500/5"
        >
          {deliveryAlerts.map(({ label, count, icon: Icon, href }) => (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-3 px-4 py-3 text-sm first:rounded-t-xl last:rounded-b-xl hover:bg-amber-100 dark:hover:bg-amber-500/10"
            >
              <Icon aria-hidden className="size-5 shrink-0 text-amber-700 dark:text-amber-400" />
              <div className="flex min-w-0 grow flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-semibold">{label}</span>
                <span className="tabular-nums text-amber-800 dark:text-amber-300">
                  {count} {count === 1 ? "pendiente" : "pendientes"}
                </span>
              </div>
              <span className="hidden font-medium sm:inline">Revisar</span>
              <ArrowRight aria-hidden className="size-4 shrink-0" />
            </Link>
          ))}
        </section>
      )}

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-3 xl:grid-cols-5">
        {stats.map(({ label, value, href, icon: Icon }, index) => (
          <div key={label} className={`relative flex flex-col justify-between gap-2 bg-card p-4 transition-colors has-[a:hover]:bg-accent/50 has-[a:focus-visible]:bg-accent/50 ${index === 0 ? "col-span-2 xl:col-span-1" : ""}`}>
            <dt className="flex items-center gap-2 text-[13px] font-medium text-muted-foreground">
              <Icon className="size-4 shrink-0 text-primary" aria-hidden />
              {href ? <Link href={href} className="after:absolute after:inset-0 hover:text-primary">{label}</Link> : label}
            </dt>
            <dd className="text-2xl font-semibold tracking-tight tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <section className="min-w-0 rounded-xl border bg-card">
          <div className="flex items-center justify-between gap-2 border-b px-5 py-4">
            <h2 className="font-semibold">Agenda de hoy</h2>
            <Link href="/admin/bookings" className="flex items-center gap-1 text-sm font-medium text-primary hover:underline">
              Reservas <ArrowRight className="size-4" />
            </Link>
          </div>
          {todayAgenda.length === 0 && (
            <div className="flex flex-col items-center gap-2 px-5 py-9 text-center">
              <CalendarDays aria-hidden className="mb-1 size-7 text-primary" />
              <p className="font-medium">No hay reservas para hoy</p>
              <p className="max-w-sm text-sm text-muted-foreground">
                {ready ? "Podés consultar otros días en la agenda." : "Para reservar necesitás un espacio activo y un miembro con un plan vigente."}
              </p>
            </div>
          )}
          <ul className="divide-y">
            {todayAgenda.map((item) => (
              <li key={item.id}>
                <Link href={`/admin/bookings/${item.id}`} className="flex flex-wrap items-center gap-3 px-5 py-4 text-sm hover:bg-muted/50">
                  <div className="border-l-2 border-primary pl-3 font-medium tabular-nums">
                    {formatStudioTime(item.startsAt)}
                    <p className="font-normal text-muted-foreground">{formatStudioTime(item.endsAt)}</p>
                  </div>
                  <div className="min-w-32 flex-1 wrap-anywhere">
                    <p className="font-medium">{item.spaceName}</p>
                    <p className="text-muted-foreground">{item.memberName}</p>
                  </div>
                  <BookingStatusBadge status={item.status} withDot />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <div className="min-w-0 space-y-5">
          {setup.length > 0 && (
            <section className="rounded-xl border bg-card p-5">
              <h2 className="mb-3 font-semibold">Para empezar a reservar</h2>
              <ol className="divide-y">
                {setup.map(({ label, href }, index) => (
                  <li key={href}>
                    <Link href={href} className="flex items-center gap-3 py-3 text-sm font-medium hover:text-primary">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs text-primary">{index + 1}</span>
                      {label}
                      <ArrowRight className="ml-auto size-4 shrink-0 text-muted-foreground" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          )}
          <section className="space-y-4 rounded-xl border bg-card p-5">
            <h2 className="font-semibold">Uso por espacio</h2>
            {!spaceUsage.length && <p className="text-sm text-muted-foreground">Sin horas reservadas esta semana.</p>}
            {spaceUsage.map((item) => (
              <div key={item.spaceId} className="space-y-1 text-sm">
                <div className="flex justify-between gap-2 font-medium">
                  <span className="wrap-anywhere">{item.spaceName}</span>
                  <span className="shrink-0">{item.bookedHours} h</span>
                </div>
                <progress className="usage-meter block h-2 w-full overflow-hidden rounded-full" aria-label={item.spaceName} value={item.sharePercentage} max={100} />
                <p className="text-xs text-muted-foreground">{item.sharePercentage}% del total semanal</p>
              </div>
            ))}
          </section>
          <section className="space-y-4 rounded-xl border bg-card p-5">
            <h2 className="font-semibold">Cancelaciones recientes</h2>
            {!recentCancellations.length && <p className="text-sm text-muted-foreground">No hay cancelaciones registradas.</p>}
            {recentCancellations.map((item) => (
              <Link key={item.id} href={`/admin/bookings/${item.id}`} className="flex flex-wrap items-center justify-between gap-2 text-sm hover:text-primary">
                <div className="min-w-0 wrap-anywhere">
                  <p className="font-medium">{item.memberName}</p>
                  <p className="text-muted-foreground">{item.spaceName} · {formatStudioDayMonth(item.startsAt)}</p>
                </div>
                <BookingStatusBadge status={item.status} />
              </Link>
            ))}
          </section>
        </div>
      </div>
    </div>
  );
}
