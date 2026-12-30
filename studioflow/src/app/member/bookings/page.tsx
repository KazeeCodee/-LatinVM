import { Plus } from "lucide-react";
import { bookingFilter } from "@/components/bookings/booking-filter";
import { BookingHistory, type BookingListParams } from "@/components/bookings/booking-history";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { parseListParams } from "@/lib/list-page";
import { requireMemberContext } from "@/modules/auth/queries";
import { listMemberBookings } from "@/modules/bookings/queries";
import { DELIVERY_DAYS } from "@/modules/deliveries/domain";

export const metadata = { title: "Mis reservas" };

export default async function MemberBookingsPage({
  searchParams,
}: {
  searchParams: Promise<BookingListParams>;
}) {
  const { profile } = await requireMemberContext();
  const params = await searchParams;
  const { query, page } = parseListParams(params);
  const filter = bookingFilter(profile.role, params.entregas);
  const items = await listMemberBookings(profile.id, query, page, filter);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mis reservas"
        subtitle={`Tenés ${DELIVERY_DAYS} días para descargar tus grabaciones desde que el estudio las publica.`}
        actions={
          <Button asChild>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Load the gallery's document-level image policy. */}
            <a href="/member/bookings/new">
              <Plus aria-hidden />
              Reservar
            </a>
          </Button>
        }
      />
      <BookingHistory audience="member" canCancel items={items} filter={filter} query={query} page={page} />
    </div>
  );
}
