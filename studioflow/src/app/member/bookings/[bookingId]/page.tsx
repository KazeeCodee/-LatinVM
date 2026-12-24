import { BackLink } from "@/components/layout/back-link";
import { BookingDetail } from "@/components/bookings/booking-detail";
import { requireMemberContext } from "@/modules/auth/queries";
import { getBookingDetail } from "@/modules/bookings/queries";

type MemberBookingDetailPageProps = {
  params: Promise<{
    bookingId: string;
  }>;
};

export const metadata = { title: "Detalle de reserva" };

export default async function MemberBookingDetailPage({
  params,
}: MemberBookingDetailPageProps) {
  const { profile } = await requireMemberContext();
  const { bookingId } = await params;
  const booking = await getBookingDetail(bookingId, profile);

  return (
    <div className="space-y-6">
      <div>
        <BackLink href="/member/bookings" label="Mis reservas" />
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">{booking.spaceName}</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          Consultá el historial de tu reserva. Si sigue vigente, podés cancelarla o cambiar el horario según tu plan.
        </p>
      </div>

      <BookingDetail role="member" booking={booking} />
    </div>
  );
}
