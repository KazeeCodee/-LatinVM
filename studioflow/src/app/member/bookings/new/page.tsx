import { BackLink } from "@/components/layout/back-link";
import { requireMemberContext } from "@/modules/auth/queries";
import { formatStudioDateTimeInputValue } from "@/lib/datetime";
import { getMemberBookingPlan, listSmartBookingSpaceOptions } from "@/modules/bookings/queries";
import { SmartBookingForm } from "@/components/forms/smart-booking-form";

type PageProps = {
  searchParams: Promise<{ spaceId?: string }>;
};

export const metadata = { title: "Nueva reserva" };

export default async function NewMemberBookingPage({ searchParams }: PageProps) {
  const { profile } = await requireMemberContext();
  const [{ spaceId }, spaceOptions, plan] = await Promise.all([
    searchParams,
    listSmartBookingSpaceOptions(),
    getMemberBookingPlan(profile.id),
  ]);
  const now = new Date();

  return (
    <div className="space-y-6">
      <div>
        <BackLink href="/member/bookings" label="Mis reservas" />
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground">Nueva reserva</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Elegí un espacio y la fecha. El sistema valida automáticamente los horarios y el saldo de horas antes de confirmar.
        </p>
      </div>

      {!plan || plan.endsAt <= now ? (
        <p className="rounded-xl border bg-card p-5 text-sm">
          {plan ? "Tu plan venció." : "No tenés un plan activo."} Consultá al equipo del estudio para reservar.
        </p>
      ) : spaceOptions.length ? (
        <SmartBookingForm
          spaceOptions={spaceOptions}
          preselectedSpaceId={spaceId}
          plan={{
            firstDay: formatStudioDateTimeInputValue(plan.startsAt).slice(0, 10),
            lastDay: formatStudioDateTimeInputValue(plan.endsAt).slice(0, 10),
            quotaRemaining: plan.quotaRemaining,
          }}
        />
      ) : (
        <p className="rounded-xl border bg-card p-5 text-sm">
          Por ahora no hay espacios disponibles para reservar. Consultá al equipo del estudio.
        </p>
      )}
    </div>
  );
}
