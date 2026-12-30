import Link from "next/link";
import { Plus } from "lucide-react";
import { bookingFilter } from "@/components/bookings/booking-filter";
import { BookingHistory, type BookingListParams } from "@/components/bookings/booking-history";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { parseListParams } from "@/lib/list-page";
import { hasAbility } from "@/lib/permissions/guards";
import { requireStaffContext } from "@/modules/auth/queries";
import { listAdminBookings } from "@/modules/bookings/queries";
import { canManageDeliveries } from "@/modules/deliveries/domain";

export const metadata = { title: "Reservas" };

export default async function AdminBookingsPage({
  searchParams,
}: {
  searchParams: Promise<BookingListParams>;
}) {
  const { profile } = await requireStaffContext();
  const manager = canManageDeliveries(profile.role);
  const params = await searchParams;
  const { query, page } = parseListParams(params);
  const filter = bookingFilter(profile.role, params.entregas);
  const items = await listAdminBookings(query, page, filter, manager);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reservas"
        subtitle={manager ? "Compartí las grabaciones de cada sesión y revisá las solicitudes de recuperación." : undefined}
        actions={hasAbility(profile, "create") && (
          <Button asChild>
            <Link href="/admin/bookings/new">
              <Plus aria-hidden />
              Nueva reserva
            </Link>
          </Button>
        )}
      />
      <BookingHistory
        audience={manager ? "manager" : "staff"}
        canCancel={hasAbility(profile, "cancel")}
        items={items}
        filter={filter}
        query={query}
        page={page}
      />
    </div>
  );
}
