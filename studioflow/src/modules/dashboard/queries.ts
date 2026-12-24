import { and, asc, desc, eq, gt, gte, inArray, lt, lte, sql, sum } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { bookings, memberPlans, members, plans, spaces } from "@/lib/db/schema";
import { getStudioDateTimeParts, getStudioMidnight } from "@/lib/datetime";
import { getRenewalQueueBoundaries } from "@/modules/renewals/status";
import { getOperationalSettings } from "@/modules/settings/queries";
import {
  summarizeSpaceUsage,
  type SpaceUsageSummary,
} from "@/services/dashboard/summarize-space-usage";

const nonCancelledStatuses = [
  "pending",
  "confirmed",
  "completed",
  "no_show",
] as const;

const cancelledStatuses = [
  "cancelled_by_user",
  "cancelled_by_admin",
] as const;

type DashboardMetricSnapshot = {
  bookingsToday: number;
  bookedHoursThisWeek: number;
  activeMembers: number;
  upcomingRenewals: number;
  lowQuotaPlans: number;
  availableSpaces: number;
  availablePlans: number;
  currentMemberships: number;
};

type DashboardAgendaItem = {
  id: string;
  startsAt: Date;
  endsAt: Date;
  status: (typeof nonCancelledStatuses)[number];
  memberName: string;
  spaceName: string;
  quotaConsumed: number;
};

type DashboardCancellationItem = {
  id: string;
  startsAt: Date;
  status: (typeof cancelledStatuses)[number];
  memberName: string;
  spaceName: string;
};

export type AdminDashboardData = {
  metrics: DashboardMetricSnapshot;
  todayAgenda: DashboardAgendaItem[];
  spaceUsage: SpaceUsageSummary[];
  recentCancellations: DashboardCancellationItem[];
};

export function getDashboardRange(now: Date) {
  const { dayOfWeek } = getStudioDateTimeParts(now);
  const monday = 1 - (dayOfWeek || 7);
  return {
    dayStart: getStudioMidnight(now),
    nextDayStart: getStudioMidnight(now, 1),
    weekStart: getStudioMidnight(now, monday),
    nextWeekStart: getStudioMidnight(now, monday + 7),
  };
}

async function getDashboardCounts(now: Date) {
  const db = getDb();
  const { renewalWindowDays, lowQuotaThreshold } = await getOperationalSettings();
  const { pendingEndExclusive } = getRenewalQueueBoundaries(now, renewalWindowDays);
  const [counts] = await db
    .select({
      activeMembers: db.$count(members, eq(members.status, "active")),
      availableSpaces: db.$count(spaces, eq(spaces.status, "active")),
      availablePlans: db.$count(plans, eq(plans.status, "active")),
      currentMemberships: sql`count(*) filter (where ${gt(memberPlans.endsAt, now)})`.mapWith(Number),
      // Match the pending queue, including overdue plans and the entire last day.
      upcomingRenewals: sql`count(*) filter (where ${lt(memberPlans.nextPaymentDueAt, pendingEndExclusive)})`.mapWith(Number),
      lowQuotaPlans: sql`count(*) filter (where ${lte(memberPlans.quotaRemaining, lowQuotaThreshold)})`.mapWith(Number),
    })
    .from(memberPlans)
    .innerJoin(members, eq(members.id, memberPlans.memberId))
    .where(and(eq(memberPlans.status, "active"), eq(members.status, "active")));
  return counts;
}

export async function getAdminDashboardData(
  now: Date = new Date(),
): Promise<AdminDashboardData> {
  const db = getDb();
  const { dayStart, nextDayStart, weekStart, nextWeekStart } = getDashboardRange(now);

  const [counts, todayAgenda, weeklyUsageRows, recentCancellations] =
    await Promise.all([
      getDashboardCounts(now),
      db
        .select({
          id: bookings.id,
          startsAt: bookings.startsAt,
          endsAt: bookings.endsAt,
          status: bookings.status,
          memberName: members.fullName,
          spaceName: spaces.name,
          quotaConsumed: bookings.quotaConsumed,
        })
        .from(bookings)
        .innerJoin(members, eq(members.id, bookings.memberId))
        .innerJoin(spaces, eq(spaces.id, bookings.spaceId))
        .where(
          and(
            gte(bookings.startsAt, dayStart),
            lt(bookings.startsAt, nextDayStart),
            inArray(bookings.status, [...nonCancelledStatuses]),
          ),
        )
        .orderBy(asc(bookings.startsAt)),
      db
        .select({
          spaceId: spaces.id,
          spaceName: spaces.name,
          durationHours: sum(bookings.durationHours).mapWith(Number),
          quotaConsumed: sum(bookings.quotaConsumed).mapWith(Number),
        })
        .from(bookings)
        .innerJoin(spaces, eq(spaces.id, bookings.spaceId))
        .where(
          and(
            gte(bookings.startsAt, weekStart),
            lt(bookings.startsAt, nextWeekStart),
            inArray(bookings.status, [...nonCancelledStatuses]),
          ),
        )
        .groupBy(spaces.id, spaces.name),
      db
        .select({
          id: bookings.id,
          startsAt: bookings.startsAt,
          status: bookings.status,
          memberName: members.fullName,
          spaceName: spaces.name,
        })
        .from(bookings)
        .innerJoin(members, eq(members.id, bookings.memberId))
        .innerJoin(spaces, eq(spaces.id, bookings.spaceId))
        .where(inArray(bookings.status, [...cancelledStatuses]))
        .orderBy(desc(bookings.cancelledAt), desc(bookings.startsAt))
        .limit(5),
    ]);

  return {
    metrics: {
      bookingsToday: todayAgenda.length,
      bookedHoursThisWeek: weeklyUsageRows.reduce(
        (sum, booking) => sum + booking.durationHours,
        0,
      ),
      ...counts,
    },
    todayAgenda: todayAgenda.map((item) => ({
      ...item,
      status: item.status as DashboardAgendaItem["status"],
    })),
    spaceUsage: summarizeSpaceUsage(weeklyUsageRows).slice(0, 5),
    recentCancellations: recentCancellations.map((item) => ({
      ...item,
      status: item.status as DashboardCancellationItem["status"],
    })),
  };
}
