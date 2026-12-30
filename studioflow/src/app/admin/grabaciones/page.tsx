import Link from "next/link";
import { redirect } from "next/navigation";
import { Archive, ArrowUpRight, CalendarClock, CircleCheck, FolderClock } from "lucide-react";
import { ListPagination } from "@/components/layout/list-pagination";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { formatStudioDate, formatStudioTime } from "@/lib/datetime";
import { pageSize, parseListParams, type ListParams } from "@/lib/list-page";
import { cn } from "@/lib/utils";
import { requireStaffContext } from "@/modules/auth/queries";
import { CleanupControls } from "@/modules/deliveries/cleanup-controls";
import { getCleanupRegistry } from "@/modules/deliveries/cleanup-queries";
import {
  canManageDeliveries,
  cleanupView,
  deliverySummary,
  type CleanupView,
} from "@/modules/deliveries/domain";

export const metadata = { title: "Grabaciones" };
const path = "/admin/grabaciones";
const views = {
  pendientes: {
    title: "Para borrar",
    icon: FolderClock,
    empty: "Estás al día. No hay carpetas para borrar.",
    detail:
      "Ya terminó la recuperación. Abrí la carpeta, verificá la sesión y borrala en Drive. Después registrá el borrado acá.",
  },
  recuperables: {
    title: "En recuperación",
    icon: CalendarClock,
    empty: "No hay carpetas en período de recuperación.",
    detail:
      "El acceso del cliente venció. Conservá los archivos hasta la fecha indicada por si solicita recuperarlos.",
  },
  borradas: {
    title: "Borradas",
    icon: Archive,
    empty: "Todavía no se registraron borrados.",
    detail:
      "Historial de borrados confirmados por el equipo. Corregir un registro lo devuelve a la lista de pendientes.",
  },
};

function linkTo(view: CleanupView, query = "") {
  const params = new URLSearchParams({ estado: view });
  if (query) params.set("q", query);
  return path + "?" + params;
}

function stamp(date: Date) {
  return formatStudioDate(date) + " · " + formatStudioTime(date);
}

type Entry = Awaited<ReturnType<typeof getCleanupRegistry>>["items"][number];

function EntryRow({ item, view }: { item: Entry; view: CleanupView }) {
  const { recoveryUntil } = deliverySummary(item);
  const href = "/admin/bookings/" + item.bookingId + "#entrega";
  const keep = view === "recuperables";
  const deleted = item.driveDeletedAt;
  return (
    <li className="grid min-w-0 gap-4 py-5 first:pt-0 last:pb-0 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_minmax(0,auto)] xl:items-center">
      <div className="min-w-0 space-y-1 wrap-anywhere">
        <Link
          href={href}
          className="inline-flex max-w-full items-center gap-1 text-sm font-semibold hover:text-primary hover:underline"
        >
          {item.memberName}
          <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </Link>
        <p className="text-sm">{item.spaceName}</p>
        <p className="text-xs text-muted-foreground">Sesión del {stamp(item.startsAt)}</p>
      </div>
      <div className="min-w-0 space-y-1 text-sm wrap-anywhere">
        <p
          className={cn(
            "flex items-center gap-1.5 font-medium",
            keep && "text-amber-800 dark:text-amber-300",
          )}
        >
          {deleted ? (
            <CircleCheck className="size-4 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden />
          ) : null}
          {deleted ? "Borrado confirmado" : keep ? "Conservar hasta" : "Se puede borrar desde"}
        </p>
        <p>{stamp(deleted ?? recoveryUntil)}</p>
        {deleted && (
          <p className="text-xs text-muted-foreground">
            Por {item.driveDeletedByName} · Cierre del {stamp(recoveryUntil)}
          </p>
        )}
        {!deleted && (
          <p className="text-xs text-muted-foreground">Acceso vencido el {stamp(item.expiresAt)}</p>
        )}
        {item.requestedAt && !deleted && (
          <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
            {keep ? "Recuperación solicitada" : "Hubo una solicitud sin reactivar"} el{" "}
            {formatStudioDate(item.requestedAt)}
          </p>
        )}
        {deleted && (
          <details className="text-xs text-muted-foreground">
            <summary className="w-fit cursor-pointer hover:underline">Ver enlace registrado</summary>
            <span className="mt-1 block select-all break-all">{item.folderUrl}</span>
          </details>
        )}
      </div>
      <div className="min-w-0 sm:col-span-2 xl:col-span-1 xl:justify-self-end">
        {keep ? (
          <Button variant="outline" asChild size="sm">
            <Link href={href}>
              {item.requestedAt ? "Revisar solicitud" : "Ver reserva"} <ArrowUpRight />
            </Link>
          </Button>
        ) : (
          <CleanupControls
            bookingId={item.bookingId}
            revision={item.revision}
            description={item.memberName + " en " + item.spaceName + " del " + stamp(item.startsAt)}
            folderUrl={item.folderUrl}
            recorded={Boolean(deleted)}
          />
        )}
      </div>
    </li>
  );
}

export default async function RecordingsPage({
  searchParams,
}: {
  searchParams: Promise<ListParams & { estado?: string | string[] }>;
}) {
  const { profile } = await requireStaffContext();
  if (!canManageDeliveries(profile.role)) redirect("/admin/bookings");
  const params = await searchParams;
  const { query, page } = parseListParams(params);
  const view = cleanupView(params.estado);
  const { counts, items } = await getCleanupRegistry(view, query, page);
  const info = views[view];
  return (
    <div className="space-y-6">
      <PageHeader
        title="Grabaciones"
        subtitle="Control de las carpetas de Drive una vez vencido el acceso del cliente. Horarios de Buenos Aires."
        actions={
          <Button asChild variant="outline">
            <Link href="/admin/bookings?entregas=recordings">
              Ver todas las entregas <ArrowUpRight />
            </Link>
          </Button>
        }
      />
      {query && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="break-all">Resultados para “{query}”</span>
          <Link className="underline" href={linkTo(view)}>
            Limpiar búsqueda
          </Link>
        </div>
      )}
      <Card className="min-w-0 rounded-xl border-border">
        <CardHeader className="gap-4">
          <nav
            aria-label="Estado de las carpetas"
            className="flex w-fit max-w-full flex-wrap gap-1 rounded-lg bg-muted/70 p-1"
          >
            {(Object.keys(views) as CleanupView[]).map((key) => {
              const { icon: Icon, title } = views[key];
              return (
                <Link
                  key={key}
                  href={linkTo(key, query)}
                  aria-current={key === view ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-10 flex-auto items-center justify-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium",
                    key === view
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="size-4" aria-hidden /> {title}
                  <span
                    className={cn(
                      "rounded-full px-2 text-xs leading-5 tabular-nums",
                      key === "pendientes" && counts[key]
                        ? "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {counts[key]}
                  </span>
                </Link>
              );
            })}
          </nav>
          <p className="text-sm leading-relaxed text-muted-foreground">{info.detail}</p>
        </CardHeader>
        <CardContent className="min-w-0">
          {items.length ? (
            <ul className="divide-y border-t pt-5">
              {items.slice(0, pageSize).map((item) => (
                <EntryRow key={item.bookingId} view={view} item={item} />
              ))}
            </ul>
          ) : (
            <p role="status" className="rounded-lg bg-muted/50 p-5 text-sm font-medium">
              {page > 1
                ? "No hay más carpetas en esta página."
                : query
                  ? "No hay coincidencias en este estado."
                  : info.empty}
            </p>
          )}
        </CardContent>
      </Card>
      <ListPagination path={path} query={query} page={page} rows={items.length} params={{ estado: view }} />
    </div>
  );
}
