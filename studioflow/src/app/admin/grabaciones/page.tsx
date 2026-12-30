import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Archive,
  ArrowUpRight,
  CalendarClock,
  CircleCheck,
  ExternalLink,
  FolderClock,
  FolderOpen,
  FolderPlus,
  Plus,
  X,
} from "lucide-react";
import { ListPagination } from "@/components/layout/list-pagination";
import { PageHeader } from "@/components/layout/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { formatStudioDate, formatStudioTime } from "@/lib/datetime";
import { pageSize, parseListParams, type ListParams } from "@/lib/list-page";
import { cn } from "@/lib/utils";
import { requireStaffContext } from "@/modules/auth/queries";
import { CleanupControls } from "@/modules/deliveries/cleanup-controls";
import { getRecordingRegistry } from "@/modules/deliveries/registry-queries";
import { DeliveryEditor } from "@/modules/deliveries/editor";
import {
  canManageDeliveries,
  recordingView,
  DELIVERY_DAYS,
  deliverySummary,
  type RecordingView,
} from "@/modules/deliveries/domain";

export const metadata = { title: "Grabaciones" };
const path = "/admin/grabaciones";
const views = {
  publicar: {
    title: "Para publicar",
    icon: FolderPlus,
    empty:
      "No hay sesiones pendientes de publicación. Las reservas confirmadas aparecen acá cuando empieza el turno.",
    detail:
      "Elegí la sesión y agregá su carpeta de Drive. El cliente tendrá acceso en Mis grabaciones durante " +
      DELIVERY_DAYS +
      " días desde la publicación.",
  },
  publicadas: {
    title: "Publicadas",
    icon: FolderOpen,
    empty: "No hay grabaciones con acceso vigente.",
    detail:
      "Consultá las carpetas disponibles para cada cliente. Podés corregir el enlace desde la reserva sin cambiar el vencimiento.",
  },
  recuperables: {
    title: "En recuperación",
    icon: CalendarClock,
    empty: "No hay carpetas en período de recuperación.",
    detail:
      "El acceso del cliente venció. Conservá los archivos hasta la fecha indicada por si solicita recuperarlos.",
  },
  pendientes: {
    title: "Para borrar",
    icon: FolderClock,
    empty: "Estás al día. No hay carpetas para borrar.",
    detail:
      "Ya terminó la recuperación. Abrí la carpeta, verificá la sesión y borrala en Drive. Después registrá el borrado acá.",
  },
  borradas: {
    title: "Borradas",
    icon: Archive,
    empty: "Todavía no se registraron borrados.",
    detail:
      "Historial de borrados confirmados por el equipo. Corregir un registro lo devuelve a la lista de pendientes.",
  },
};

function linkTo(view: RecordingView, query = "") {
  const params = new URLSearchParams({ estado: view });
  if (query) params.set("q", query);
  return path + "?" + params;
}

function stamp(date: Date) {
  return formatStudioDate(date) + " · " + formatStudioTime(date);
}

type Entry = Awaited<ReturnType<typeof getRecordingRegistry>>["items"][number];

function PublishRow({ item }: { item: Entry }) {
  return (
    <li className="min-w-0 py-4 first:pt-0 last:pb-0">
      <details name="publicar-grabacion" className="group min-w-0">
        <summary className="grid cursor-pointer list-none items-center gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[1fr_1fr_8.5rem] [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 space-y-1 wrap-anywhere">
            <span className="block text-sm font-semibold">{item.memberName}</span>
            <span className="block text-xs text-muted-foreground">{item.memberEmail}</span>
          </span>
          <span className="min-w-0 space-y-1 wrap-anywhere">
            <span className="block text-sm font-medium">{item.spaceName}</span>
            <span className="block text-xs text-muted-foreground">{stamp(item.startsAt)}</span>
          </span>
          <span className={cn(buttonVariants({ size: "sm" }), "w-fit group-open:hidden sm:justify-self-end")}>
            <Plus aria-hidden /> Agregar enlace
          </span>
          <span
            className={cn(
              buttonVariants({ size: "sm", variant: "outline" }),
              "hidden w-fit group-open:inline-flex sm:justify-self-end",
            )}
          >
            <X aria-hidden /> Cerrar
          </span>
        </summary>
        <div className="mt-4 space-y-3 rounded-xl border bg-muted/30 p-4">
          <DeliveryEditor
            fromRegistry
            bookingId={item.bookingId}
            memberProfileId={item.memberProfileId}
            email={item.memberEmail}
          />
          <Link
            href={"/admin/bookings/" + item.bookingId + "#entrega"}
            className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
          >
            Ver reserva <ArrowUpRight size={14} aria-hidden />
          </Link>
        </div>
      </details>
    </li>
  );
}

function EntryRow({ item, view }: { item: Entry; view: RecordingView }) {
  const delivery = item.delivery;
  if (!delivery) return view === "publicar" ? <PublishRow item={item} /> : null;
  const { recoveryUntil, state } = deliverySummary(delivery);
  const href = "/admin/bookings/" + item.bookingId + "#entrega";
  const keep = view === "recuperables";
  const deleted = delivery.driveDeletedAt;
  const available = view === "publicadas";
  return (
    <li
      id={"entrega-" + item.bookingId}
      className="grid min-w-0 scroll-mt-24 gap-4 py-5 first:pt-0 last:pb-0 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_minmax(0,auto)] xl:items-center"
    >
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
      {available ? (
        <div className="min-w-0 space-y-1 text-sm">
          <p className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
            <CircleCheck className="size-4 shrink-0" aria-hidden /> Grabaciones publicadas
          </p>
          <p className={cn(state === "expiring" && "font-medium text-amber-800 dark:text-amber-300")}>
            Acceso hasta el {stamp(delivery.expiresAt)}
          </p>
          <p className="text-xs text-muted-foreground">Publicadas el {stamp(delivery.publishedAt)}</p>
        </div>
      ) : (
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
              Por {delivery.driveDeletedByName} · Cierre del {stamp(recoveryUntil)}
            </p>
          )}
          {!deleted && (
            <p className="text-xs text-muted-foreground">Acceso vencido el {stamp(delivery.expiresAt)}</p>
          )}
          {delivery.requestedAt && !deleted && (
            <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
              {keep ? "Recuperación solicitada" : "Hubo una solicitud sin reactivar"} el{" "}
              {formatStudioDate(delivery.requestedAt)}
            </p>
          )}
          {deleted && (
            <details className="text-xs text-muted-foreground">
              <summary className="w-fit cursor-pointer hover:underline">Ver enlace registrado</summary>
              <span className="mt-1 block select-all break-all">{delivery.folderUrl}</span>
            </details>
          )}
        </div>
      )}
      <div className="min-w-0 sm:col-span-2 xl:col-span-1 xl:justify-self-end">
        {available ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild size="sm" variant="outline">
              <a target="_blank" rel="noopener noreferrer" href={delivery.folderUrl}>
                Abrir en Drive <ExternalLink />
              </a>
            </Button>
            <Button asChild size="sm" variant="ghost">
              <Link href={href}>
                Gestionar <ArrowUpRight />
              </Link>
            </Button>
          </div>
        ) : keep ? (
          <Button variant="outline" asChild size="sm">
            <Link href={href}>
              {delivery.requestedAt ? "Revisar solicitud" : "Ver reserva"} <ArrowUpRight />
            </Link>
          </Button>
        ) : (
          <CleanupControls
            bookingId={item.bookingId}
            revision={delivery.revision}
            description={item.memberName + " en " + item.spaceName + " del " + stamp(item.startsAt)}
            folderUrl={delivery.folderUrl}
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
  const view = recordingView(params.estado);
  const { counts, items } = await getRecordingRegistry(view, query, page);
  const info = views[view];
  return (
    <div className="space-y-6">
      <PageHeader
        title="Grabaciones"
        subtitle="Compartí las grabaciones de cada sesión y gestioná los vencimientos. Horarios de Buenos Aires."
        actions={
          <Button asChild variant="outline">
            <Link href="/admin/bookings">
              Ver reservas <ArrowUpRight />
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
            className="grid w-full min-w-0 grid-cols-2 gap-1 rounded-lg bg-muted/70 p-1 sm:flex sm:w-fit sm:max-w-full sm:flex-wrap"
          >
            {(Object.keys(views) as RecordingView[]).map((key) => {
              const { icon: Icon, title } = views[key];
              return (
                <Link
                  key={key}
                  href={linkTo(key, query)}
                  aria-current={key === view ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-10 flex-auto items-center justify-center gap-1.5 rounded-md px-1 py-1.5 text-center text-xs font-medium sm:px-3 sm:text-sm",
                    key === "recuperables" && "col-span-2",
                    key === view
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="hidden size-4 sm:block" aria-hidden /> {title}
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
                ? "No hay más sesiones en esta página."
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
