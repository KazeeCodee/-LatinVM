import Link from "next/link";
import { MIN_BOOKING_HOURS } from "@/lib/booking-duration";
import {
  CalendarDays,
  ChevronRight,
  Clock3,
  CreditCard,
  MapPinned,
  Sparkles,
  Compass,
  WalletCards,
  CalendarClock,
} from "lucide-react";
import { formatStudioDate, formatStudioDateTime, formatStudioDayMonth, formatStudioTime } from "@/lib/datetime";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { QuotaBar } from "@/components/ui/quota-bar";
import type { MemberPortalSnapshot } from "@/modules/member-portal/queries";
import type { listExpiringDeliveries } from "@/modules/deliveries/queries";

type MemberOverviewProps = {
  data: MemberPortalSnapshot;
  expiring?: Awaited<ReturnType<typeof listExpiringDeliveries>>;
};

export function MemberOverview({ data, expiring = [] }: MemberOverviewProps) {
  const plan = data.activePlan;
  const expired = Boolean(plan && plan.endsAt <= new Date());
  const canBook = Boolean(plan && !expired && plan.quotaRemaining >= MIN_BOOKING_HOURS);
  const quotaUsed = plan?.quotaUsed ?? 0;
  const quotaTotal = plan?.quotaTotal ?? 0;

  return (
    <div className="space-y-6">
      {expiring.length > 0 && (
        <section aria-labelledby="expiring-recordings" className="overflow-hidden rounded-xl border border-amber-300/70 bg-amber-50/70 dark:border-amber-500/40 dark:bg-amber-500/5">
          <div className="flex items-start gap-3 px-4 py-3">
            <Clock3 aria-hidden className="mt-0.5 size-5 shrink-0 text-amber-700 dark:text-amber-400" />
            <div>
              <h2 id="expiring-recordings" className="font-semibold">Grabaciones por vencer</h2>
              <p className="text-sm text-muted-foreground">
                Descargá tus archivos antes de que venza el acceso. Horarios de Buenos Aires.
              </p>
            </div>
          </div>
          <ul className="divide-y border-t bg-card">
            {expiring.map(({ bookingId, spaceName, startsAt, delivery }) => (
              <li key={bookingId}>
                <Link
                  href={`/member/bookings/${bookingId}#entrega`}
                  prefetch={false}
                  className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-muted/60"
                >
                  <div className="grid min-w-0 grow gap-1 [overflow-wrap:anywhere] sm:grid-cols-2 sm:items-center">
                    <div>
                      <p className="font-semibold">{spaceName}</p>
                      <p className="text-xs text-muted-foreground">
                        Sesión del {formatStudioDate(startsAt)} · {formatStudioTime(startsAt)}
                      </p>
                    </div>
                    <div className="sm:text-right">
                      <p className="font-medium text-amber-800 dark:text-amber-300">
                        {delivery.daysLeft <= 1 ? "Últimas 24 horas" : `Quedan ${delivery.daysLeft} días`}
                      </p>
                      <time dateTime={delivery.expiresAt.toISOString()} className="text-xs text-muted-foreground">
                        Hasta el {formatStudioDate(delivery.expiresAt)} · {formatStudioTime(delivery.expiresAt)}
                      </time>
                    </div>
                  </div>
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-primary" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        {/* ── Left column: hero + secondary metrics ──────────────────────── */}
        <div className="space-y-4">
          <StatCard
            label="Horas disponibles"
            value={expired ? 0 : plan?.quotaRemaining ?? 0}
            icon={Sparkles}
            tone="violet"
            size="hero"
            description={
              expired ? "Tu plan venció. Contactá al equipo para renovarlo."
              : plan
                ? "El consumo de horas depende del espacio"
                : "Sin plan activo. Contactá al equipo."
            }
            breakdown={
              plan && !expired ? (
                <QuotaBar used={quotaUsed} total={quotaTotal} />
              ) : undefined
            }
          />

          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:grid-cols-3 [&>*:last-child]:col-span-full sm:[&>*:last-child]:col-span-1">
            <StatCard
              label={expired ? "Plan vencido" : plan ? "Plan activo" : "Plan"}
              value={plan?.planName ?? "Sin plan"}
              icon={CreditCard}
              tone="violet"
            />
            <StatCard
              label={expired ? "Venció el" : "Próximo pago"}
              value={plan ? formatStudioDayMonth(expired ? plan.endsAt : plan.nextPaymentDueAt) : "--"}
              icon={CalendarClock}
              tone="amber"
              description={plan ? "Renovación manual" : undefined}
            />
            <StatCard
              label="Próxima reserva"
              value={data.nextBooking?.spaceName ?? "Sin reservas"}
              icon={MapPinned}
              tone="cyan"
              description={
                data.nextBooking
                  ? formatStudioDateTime(data.nextBooking.startsAt)
                  : "Aún no tenés reservas futuras"
              }
            />
          </div>
        </div>

        {/* ── Right column: next moves card ──────────────────────────────── */}
        <Card className="rounded-2xl border-border/60 shadow-sm transition-shadow hover:shadow-md">
          <CardHeader className="border-b border-border/60 pb-4">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary dark:bg-primary/20"
                aria-hidden="true"
              >
                <Compass className="h-4 w-4" />
              </span>
              <div>
                <CardTitle className="text-base font-semibold">
                  Próximos pasos
                </CardTitle>
                <CardDescription className="mt-0.5 text-sm">
                  Tus reservas y la vigencia del plan.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 pt-5">
            <article className="group flex items-start gap-3 rounded-xl border border-border/50 bg-muted/20 p-3.5 transition-colors hover:bg-muted/40">
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-cyan-500/10 text-cyan-600 dark:bg-cyan-500/20 dark:text-cyan-400"
                aria-hidden="true"
              >
                <CalendarDays className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="font-medium text-foreground">
                  {data.upcomingBookingsCount} {data.upcomingBookingsCount === 1 ? "reserva" : "reservas"} por delante
                </p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  <Link href="/member/bookings" className="text-primary underline">Ver historial y próximas reservas</Link>
                </p>
              </div>
            </article>

            <article className="group flex items-start gap-3 rounded-xl border border-border/50 bg-muted/20 p-3.5 transition-colors hover:bg-muted/40">
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400"
                aria-hidden="true"
              >
                <CreditCard className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="font-medium text-foreground">
                  {plan
                    ? `Fin del ciclo · ${formatStudioDayMonth(plan.endsAt)}`
                    : "Sin plan vigente"}
                </p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  El equipo del estudio confirma la renovación después del pago.
                </p>
              </div>
            </article>

            <article className="group flex items-start gap-3 rounded-xl border border-border/50 bg-muted/20 p-3.5 transition-colors hover:bg-muted/40">
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400"
                aria-hidden="true"
              >
                <WalletCards className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="font-medium text-foreground">
                  {canBook ? "Horarios disponibles" : "Reservas no disponibles"}
                </p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {canBook ? "Verificamos el horario y tu saldo de horas antes de confirmar."
                    : !plan || expired ? "Necesitás un plan vigente para reservar."
                    : plan.quotaRemaining > 0 ? `Te queda 1 hora. El mínimo por reserva es de ${MIN_BOOKING_HOURS} horas.`
                    : "Agotaste las horas de este ciclo. Consultá al equipo del estudio."}
                </p>
              </div>
            </article>

            <div className="grid gap-2.5 pt-1 sm:grid-cols-2">
              {canBook && (
                <Button asChild className="rounded-xl">
                  {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Load the gallery's document-level image policy. */}
                  <a href="/member/bookings/new">
                    <Sparkles className="mr-2 size-4" />
                    Reservar ahora
                  </a>
                </Button>
              )}
              <Button asChild variant="outline" className="rounded-xl">
                <Link href="/member/plan">Ver mi plan</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
