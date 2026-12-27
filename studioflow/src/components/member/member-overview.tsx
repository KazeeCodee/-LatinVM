import Link from "next/link";
import {
  CalendarDays,
  CreditCard,
  MapPinned,
  Sparkles,
  Compass,
  WalletCards,
  CalendarClock,
} from "lucide-react";
import { formatStudioDateTime, formatStudioDayMonth } from "@/lib/datetime";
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

type MemberOverviewProps = {
  data: MemberPortalSnapshot;
};

export function MemberOverview({ data }: MemberOverviewProps) {
  const plan = data.activePlan;
  const expired = Boolean(plan && plan.endsAt <= new Date());
  const canBook = Boolean(plan && !expired && plan.quotaRemaining > 0);
  const quotaUsed = plan?.quotaUsed ?? 0;
  const quotaTotal = plan?.quotaTotal ?? 0;

  return (
    <div className="space-y-6">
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
                  Todo lo importante para reservar sin perder visibilidad sobre tu plan.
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
                  <Link href="/member/bookings" className="text-primary underline">Consultá tus horarios y plazos de cancelación</Link>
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
                    : "Agotaste las horas de este ciclo. Consultá al equipo del estudio."}
                </p>
              </div>
            </article>

            <div className="grid gap-2.5 pt-1 sm:grid-cols-2">
              {canBook && (
                <Button asChild className="rounded-xl">
                  <Link href="/member/bookings/new">
                    <Sparkles className="mr-2 size-4" />
                    Reservar ahora
                  </Link>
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
