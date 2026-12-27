import { calendarRange } from "@/modules/bookings/calendar-range";
import { redirect } from "next/navigation";
import { hasAbility } from "@/lib/permissions/guards";
import { BackLink } from "@/components/layout/back-link";
import Link from "next/link";
import { canManageMembers, canManageSpaces } from "@/lib/permissions/guards";
import { requireStaffContext } from "@/modules/auth/queries";
import { BookingForm } from "@/components/forms/booking-form";
import { listBookingMemberOptions, listBookingSpaceOptions } from "@/modules/bookings/queries";

export const metadata = { title: "Nueva reserva" };

export default async function NewAdminBookingPage({ searchParams }: { searchParams: Promise<{ date?: string; spaceId?: string; memberId?: string }> }) {
  const { profile } = await requireStaffContext();
  if (!hasAbility(profile, "create")) redirect("/admin/bookings");
  const [spaceOptions, memberOptions] = await Promise.all([
    listBookingSpaceOptions(),
    listBookingMemberOptions(),
  ]);

  const { date, spaceId, memberId } = await searchParams;
  const selectedDay = date && calendarRange(date).window.date === date ? date : undefined;

  return (
    <div className="space-y-6">
      <div>
        <BackLink href="/admin/bookings" label="Reservas" />
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Nueva reserva</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Seleccioná el miembro, el espacio y el horario. El sistema valida el saldo de horas, los bloqueos y los horarios antes de confirmar.
        </p>
      </div>

      {spaceOptions.length && memberOptions.length ? (
        <BookingForm initial={{ date: selectedDay, spaceId, memberId }} role="admin" spaceOptions={spaceOptions} memberOptions={memberOptions} />
      ) : (
        <section className="space-y-3 rounded-xl border bg-card p-5 text-sm">
          <h2 className="text-base font-semibold">Antes de reservar</h2>
          {!spaceOptions.length && (
            <p>
              Hace falta un espacio activo.{" "}
              {canManageSpaces(profile) && <Link className="text-primary underline" href="/admin/spaces">Gestionar espacios</Link>}
            </p>
          )}
          {!memberOptions.length && (
            <p>
              Hace falta un miembro activo con un plan vigente.{" "}
              {canManageMembers(profile) && <Link className="text-primary underline" href="/admin/members">Gestionar miembros</Link>}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
