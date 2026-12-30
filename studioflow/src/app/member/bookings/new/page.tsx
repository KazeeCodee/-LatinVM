import { BookingSpaces } from "@/components/bookings/booking-spaces";
import { formatStudioDateTimeInputValue } from "@/lib/datetime";
import { requireMemberContext } from "@/modules/auth/queries";
import { getMemberBookingPlan, listSmartBookingSpaceOptions } from "@/modules/bookings/queries";

type PageProps = {
  searchParams: Promise<{ spaceId?: string | string[] }>;
};

export const metadata = { title: "Reservá un espacio" };

export default async function NewMemberBookingPage({ searchParams }: PageProps) {
  const { profile } = await requireMemberContext();
  const [{ spaceId }, spaces, plan] = await Promise.all([
    searchParams,
    listSmartBookingSpaceOptions(),
    getMemberBookingPlan(profile.id),
  ]);
  const now = new Date();
  const preselectedSpaceId = typeof spaceId === "string" ? spaceId : undefined;

  return (
    <BookingSpaces
      key={preselectedSpaceId}
      spaces={spaces}
      preselectedSpaceId={preselectedSpaceId}
      plan={plan && plan.endsAt > now ? {
        firstDay: formatStudioDateTimeInputValue(plan.startsAt).slice(0, 10),
        lastDay: formatStudioDateTimeInputValue(plan.endsAt).slice(0, 10),
        quotaRemaining: plan.quotaRemaining,
      } : null}
      expired={Boolean(plan && plan.endsAt <= now)}
    />
  );
}
