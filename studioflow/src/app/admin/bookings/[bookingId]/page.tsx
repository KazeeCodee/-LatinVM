import { DeliveryPanel } from "@/modules/deliveries/panel";
import { BackLink } from "@/components/layout/back-link";
import { BookingDetail } from "@/components/bookings/booking-detail";
import { hasAbility } from "@/lib/permissions/guards";
import { requireStaffContext } from "@/modules/auth/queries";
import { getBookingDetail } from "@/modules/bookings/queries";

type AdminBookingDetailPageProps = {
  params: Promise<{
    bookingId: string;
  }>;
};

export const metadata = { title: "Detalle de reserva" };

export default async function AdminBookingDetailPage({
  params,
}: AdminBookingDetailPageProps) {
  const { profile } = await requireStaffContext();

  const { bookingId } = await params;
  const booking = await getBookingDetail(bookingId, profile);

  return (
    <div className="space-y-6">
      <div>
        <BackLink href="/admin/bookings" label="Reservas" />
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">{booking.spaceName}</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          Revisá la información y el historial de la reserva.
        </p>
      </div>

      <BookingDetail
        role={profile.role}
        booking={booking}
        delivery={<DeliveryPanel booking={booking} profile={profile} />}
        allowCancel={hasAbility(profile, "cancel")}
        allowReschedule={hasAbility(profile, "reschedule")}
      />
    </div>
  );
}
