import { formatStudioDateTimeInputValue } from "@/lib/datetime";
import { redirect } from "next/navigation";
import { hasAbility } from "@/lib/permissions/guards";
import { z } from "zod";
import { bookingStatusEnum } from "@/lib/db/schema";
import { requireStaffContext } from "@/modules/auth/queries";
import { CalendarWorkspace } from "@/components/calendar/calendar-workspace";
import { calendarRange } from "@/modules/bookings/calendar-range";
import {
  listBookingMemberOptions,
  listBookingSpaceOptions,
  listCalendarEntries,
} from "@/modules/bookings/queries";

type CalendarPageProps = {
  searchParams: Promise<{
    memberId?: string;
    spaceId?: string;
    status?: string;
    date?: string;
    view?: string;
  }>;
};

export const metadata = { title: "Agenda" };

export default async function CalendarPage({ searchParams }: CalendarPageProps) {
  const { profile } = await requireStaffContext();
  if (!hasAbility(profile, "agenda")) redirect("/admin/bookings");
  const raw = await searchParams;
  const range = calendarRange(raw.date);
  const mode = z.enum(["month", "week", "day", "list"]).safeParse(raw.view).data;
  const view = mode ?? (raw.view === "timeGridWeek" ? "week" : raw.view === "timeGridDay" ? "day" : "month");
  const params = {
    memberId: z.uuid().safeParse(raw.memberId).data,
    spaceId: z.uuid().safeParse(raw.spaceId).data,
    status: z.enum(bookingStatusEnum.enumValues).safeParse(raw.status).data,
  };
  const [spaceOptions, memberOptions, events] = await Promise.all([
    listBookingSpaceOptions(),
    listBookingMemberOptions(),
    listCalendarEntries({
      from: range.from,
      until: range.until,
      memberId: params.memberId || undefined,
      spaceId: params.spaceId || undefined,
      status: params.status || undefined,
    }),
  ]);

  return (
    <CalendarWorkspace
      canCreate={hasAbility(profile, "create")}
      today={formatStudioDateTimeInputValue(new Date()).slice(0, 10)}
      key={JSON.stringify([params, range.window.date, view])}
      events={events}
      range={range.window}
      view={view}
      filters={{
        spaceOptions: spaceOptions.map(({ id, name }) => ({ id, name })),
        memberOptions: memberOptions.map(({ id, fullName }) => ({ id, fullName })),
        selectedMemberId: params.memberId,
        selectedSpaceId: params.spaceId,
        selectedStatus: params.status,
      }}
    />
  );
}
