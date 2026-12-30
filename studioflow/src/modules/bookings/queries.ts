import { hourCount } from "@/lib/quota-label";
import { minimumBookingHours } from "@/lib/booking-duration";
import { calculateBookingQuota } from "@/services/bookings/calculate-booking-quota";
import { pageSize, searchPattern } from "@/lib/list-page";
import { and, desc, eq, gt, ilike, inArray, lt, ne, or, sql } from "drizzle-orm";
import type { DeliveryFilter } from "@/modules/deliveries/domain";
import { deliveries, deliveryCondition, deliveryDates, deliveryJoin, withDelivery } from "@/modules/deliveries/storage";
import { notFound } from "next/navigation";
import { z } from "zod";
import { isStaffRole } from "@/lib/permissions/roles";
import type { AuthenticatedProfile } from "@/modules/auth/types";
import { formatStudioDateTime, parseStudioDateTimeInput } from "@/lib/datetime";
import { getDb } from "@/lib/db";
import {
  auditLogs,
  bookingStatusHistory,
  bookings,
  memberPlans,
  members,
  plans,
  profiles,
  spaceAvailabilityRules,
  spaceBlocks,
  spaces,
} from "@/lib/db/schema";
import { getOperationalSettings } from "@/modules/settings/queries";
import { getBookingLimitMessage } from "@/services/bookings/plan-eligibility";
import { generateAvailableStartTimes } from "@/services/bookings/generate-available-start-times";

const activeBookingStatuses = ["pending", "confirmed"] as const;
type BookingQueryExecutor = Pick<ReturnType<typeof getDb>, "select">;

export class BookingAvailabilityNotFoundError extends Error {}

function formatStatusLabel(status: string) {
  switch (status) {
    case "pending":
      return "Reserva pendiente";
    case "confirmed":
      return "Reserva confirmada";
    case "cancelled_by_user":
      return "Reserva cancelada por el miembro";
    case "cancelled_by_admin":
      return "Reserva cancelada por el equipo";
    case "completed":
      return "Reserva completada";
    case "no_show":
      return "Ausencia registrada";
    default:
      return `Estado ${status}`;
  }
}

function formatAuditLabel(action: string) {
  switch (action) {
    case "delivery.published":
      return "Grabaciones publicadas";
    case "delivery.updated":
      return "Carpeta corregida sin cambiar el vencimiento";
    case "delivery.withdrawn":
      return "Entrega retirada";
    case "delivery.requested":
      return "El miembro solicitó recuperar sus grabaciones";
    case "delivery.reactivated":
      return "Pago confirmado y entrega reactivada";
    case "delivery.drive_deleted":
      return "Se confirmó el borrado de la carpeta en Drive";
    case "delivery.drive_reopened":
      return "Se corrigió la confirmación de borrado en Drive";
    case "booking.created":
      return "Reserva creada";
    case "booking.cancelled":
      return "Reserva cancelada";
    case "booking.rescheduled":
      return "Reserva reprogramada";
    default:
      return action;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function asDate(value: unknown) {
  if (value instanceof Date) {
    return value;
  }

  if (typeof value === "string" || typeof value === "number") {
    const parsed = new Date(value);

    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }

  return null;
}

function buildAuditDescription(action: string, metadata: unknown) {
  if (!isRecord(metadata)) {
    return null;
  }

  if (action === "booking.rescheduled") {
    const previousStartsAt = asDate(metadata.previousStartsAt);
    const nextStartsAt = asDate(metadata.nextStartsAt);
    const refundedQuota = metadata.refundedQuota === true;

    if (previousStartsAt && nextStartsAt) {
      return `${formatStudioDateTime(previousStartsAt)} -> ${formatStudioDateTime(nextStartsAt)}${refundedQuota ? " con reintegro de horas." : " sin reintegro de horas."}`;
    }
  }

  if (action === "booking.cancelled") {
    if (metadata.refundedQuota === true) {
      return "La cancelación devolvió las horas consumidas según la política del plan.";
    }

    if (metadata.refundedQuota === false) {
      return "La cancelación se registró sin reintegro de horas.";
    }
  }

  if (action === "booking.created" && typeof metadata.quotaConsumed === "number") {
    return `La reserva consumió ${hourCount(metadata.quotaConsumed)}.`;
  }

  if (typeof metadata.reason === "string" && metadata.reason.trim().length > 0) {
    return metadata.reason;
  }

  return null;
}

export async function listBookingSpaceOptions() {
  const db = getDb();

  return db
    .select({
      id: spaces.id,
      name: spaces.name,
      hourlyQuotaCost: spaces.hourlyQuotaCost,
    })
    .from(spaces)
    .where(eq(spaces.status, "active"))
    .orderBy(spaces.name);
}

export async function listSmartBookingSpaceOptions() {
  const db = getDb();

  const [spacesList, rules] = await Promise.all([
    db.select({
      id: spaces.id,
      name: spaces.name,
      description: spaces.description,
      capacity: spaces.capacity,
      hourlyQuotaCost: spaces.hourlyQuotaCost,
      minBookingHours: spaces.minBookingHours,
      maxBookingHours: spaces.maxBookingHours,
      imageUrl: spaces.imageUrl,
      galleryUrls: spaces.galleryUrls,
      videoLinks: spaces.videoLinks,
    })
      .from(spaces)
      .where(eq(spaces.status, "active"))
      .orderBy(spaces.name),
    db.select({
      spaceId: spaceAvailabilityRules.spaceId,
      dayOfWeek: spaceAvailabilityRules.dayOfWeek,
      startTime: spaceAvailabilityRules.startTime,
      endTime: spaceAvailabilityRules.endTime,
      isActive: spaceAvailabilityRules.isActive,
    })
      .from(spaceAvailabilityRules)
      .innerJoin(spaces, eq(spaces.id, spaceAvailabilityRules.spaceId))
      .where(and(eq(spaces.status, "active"), eq(spaceAvailabilityRules.isActive, true)))
      .orderBy(spaceAvailabilityRules.dayOfWeek, spaceAvailabilityRules.startTime),
  ]);

  const rulesBySpace = Map.groupBy(rules, (rule) => rule.spaceId);
  return spacesList.map((space) => ({
    ...space,
    minBookingHours: minimumBookingHours(space.minBookingHours),
    availabilityRules: rulesBySpace.get(space.id) ?? [],
  }));
}

export async function listBookingMemberOptions() {
  const db = getDb();

  return db
    .select({
      id: members.id,
      fullName: members.fullName,
      quotaRemaining: memberPlans.quotaRemaining,
      planName: plans.name,
    })
    .from(members)
    .innerJoin(
      memberPlans,
      and(eq(memberPlans.memberId, members.id), eq(memberPlans.status, "active")),
    )
    .innerJoin(plans, eq(plans.id, memberPlans.planId))
    .where(and(eq(members.status, "active"), gt(memberPlans.endsAt, new Date())))
    .orderBy(members.fullName);
}

export async function getMemberByProfileId(
  profileId: string,
  executor: BookingQueryExecutor = getDb(),
) {
  const [member] = await executor
    .select({
      id: members.id,
      fullName: members.fullName,
      email: members.email,
      status: members.status,
      profileId: members.profileId,
    })
    .from(members)
    .where(eq(members.profileId, profileId))
    .limit(1);

  return member ?? null;
}

export async function getActiveMemberPlan(
  memberId: string,
  executor: BookingQueryExecutor = getDb(),
) {
  const [memberPlan] = await executor
    .select({
      id: memberPlans.id,
      memberId: memberPlans.memberId,
      status: memberPlans.status,
      startsAt: memberPlans.startsAt,
      endsAt: memberPlans.endsAt,
      maxBookingsPerDay: plans.maxBookingsPerDay,
      maxBookingsPerWeek: plans.maxBookingsPerWeek,
      quotaTotal: memberPlans.quotaTotal,
      quotaUsed: memberPlans.quotaUsed,
      quotaRemaining: memberPlans.quotaRemaining,
      cancellationPolicyHours: plans.cancellationPolicyHours,
      planName: plans.name,
    })
    .from(memberPlans)
    .innerJoin(plans, eq(plans.id, memberPlans.planId))
    .innerJoin(members, eq(members.id, memberPlans.memberId))
    .where(and(eq(memberPlans.memberId, memberId), eq(memberPlans.status, "active"), eq(members.status, "active")))
    .limit(1);

  return memberPlan ?? null;
}

export async function getSpaceBookingContext(
  spaceId: string,
  executor: BookingQueryExecutor = getDb(),
) {
  const [space] = await executor
    .select({
      id: spaces.id,
      name: spaces.name,
      status: spaces.status,
      description: spaces.description,
      imageUrl: spaces.imageUrl,
      galleryUrls: spaces.galleryUrls,
      videoLinks: spaces.videoLinks,
      hourlyQuotaCost: spaces.hourlyQuotaCost,
      minBookingHours: spaces.minBookingHours,
      maxBookingHours: spaces.maxBookingHours,
    })
    .from(spaces)
    .where(eq(spaces.id, spaceId))
    .limit(1);

  if (!space) {
    return null;
  }

  const availabilityRules = await executor
    .select({
      id: spaceAvailabilityRules.id,
      dayOfWeek: spaceAvailabilityRules.dayOfWeek,
      startTime: spaceAvailabilityRules.startTime,
      endTime: spaceAvailabilityRules.endTime,
      isActive: spaceAvailabilityRules.isActive,
    })
    .from(spaceAvailabilityRules)
    .where(eq(spaceAvailabilityRules.spaceId, space.id));

  return {
    ...space,
    minBookingHours: minimumBookingHours(space.minBookingHours),
    availabilityRules,
  };
}

function getNextCalendarDate(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  const nextDate = new Date(Date.UTC(year, month - 1, day + 1));
  return nextDate.toISOString().slice(0, 10);
}

export async function getMemberBookingPlan(profileId: string) {
  const [plan] = await getDb()
    .select({
      memberId: members.id,
      startsAt: memberPlans.startsAt,
      endsAt: memberPlans.endsAt,
      quotaRemaining: memberPlans.quotaRemaining,
      maxBookingsPerDay: plans.maxBookingsPerDay,
      maxBookingsPerWeek: plans.maxBookingsPerWeek,
    })
    .from(members)
    .innerJoin(memberPlans, eq(memberPlans.memberId, members.id))
    .innerJoin(plans, eq(plans.id, memberPlans.planId))
    .where(and(
      eq(members.profileId, profileId),
      eq(members.status, "active"),
      eq(memberPlans.status, "active"),
    ))
    .limit(1);
  return plan ?? null;
}

export async function getAvailableStartTimesForSpace({
  profileId,
  spaceId,
  date,
  durationHours,
}: {
  profileId: string;
  spaceId: string;
  date: string;
  durationHours: number;
}) {
  const [space, settings, plan] = await Promise.all([
    getSpaceBookingContext(spaceId),
    getOperationalSettings(),
    getMemberBookingPlan(profileId),
  ]);

  if (!space || space.status !== "active") {
    throw new BookingAvailabilityNotFoundError("El espacio no esta disponible para reservas.");
  }

  if (!plan || calculateBookingQuota({ durationHours, hourlyQuotaCost: space.hourlyQuotaCost }) > plan.quotaRemaining ||
      durationHours < space.minBookingHours || durationHours > space.maxBookingHours) {
    return { startTimes: [] };
  }

  const dayStartsAt = parseStudioDateTimeInput(`${date}T00:00`);
  const nextDayStartsAt = parseStudioDateTimeInput(`${getNextCalendarDate(date)}T00:00`);
  const bufferMilliseconds = settings.bookingBufferHours * 3_600_000;
  const bookingSearchStartsAt = new Date(dayStartsAt.getTime() - bufferMilliseconds);
  const bookingSearchEndsAt = new Date(nextDayStartsAt.getTime() + bufferMilliseconds);
  const [limitMessage, blocks, activeBookings] = await Promise.all([
    getBookingLimitMessage(getDb(), plan, plan.memberId, dayStartsAt),
    getOverlappingSpaceBlocks(spaceId, dayStartsAt, nextDayStartsAt),
    getOverlappingBookings(spaceId, bookingSearchStartsAt, bookingSearchEndsAt),
  ]);

  if (limitMessage) return { startTimes: [], reason: limitMessage };
  const now = Date.now();
  const startTimes = generateAvailableStartTimes({
    date,
    durationHours,
    availabilityRules: space.availabilityRules,
    blocks,
    bookings: activeBookings,
    bookingBufferHours: settings.bookingBufferHours,
  }).filter((time) => {
    const start = parseStudioDateTimeInput(date + "T" + time).getTime();
    return start > now && start >= plan.startsAt.getTime() &&
      start + durationHours * 3_600_000 <= plan.endsAt.getTime();
  });
  return { startTimes };
}

export async function getOverlappingSpaceBlocks(
  spaceId: string,
  startsAt: Date,
  endsAt: Date,
  executor: BookingQueryExecutor = getDb(),
) {
  return executor
    .select({
      id: spaceBlocks.id,
      startsAt: spaceBlocks.startsAt,
      endsAt: spaceBlocks.endsAt,
      title: spaceBlocks.title,
    })
    .from(spaceBlocks)
    .where(
      and(
        eq(spaceBlocks.spaceId, spaceId),
        lt(spaceBlocks.startsAt, endsAt),
        gt(spaceBlocks.endsAt, startsAt),
      ),
    );
}

export async function getOverlappingBookings(
  spaceId: string,
  startsAt: Date,
  endsAt: Date,
  executor: BookingQueryExecutor = getDb(),
) {
  return executor
    .select({
      id: bookings.id,
      startsAt: bookings.startsAt,
      endsAt: bookings.endsAt,
      status: bookings.status,
    })
    .from(bookings)
    .where(
      and(
        eq(bookings.spaceId, spaceId),
        inArray(bookings.status, [...activeBookingStatuses]),
        lt(bookings.startsAt, endsAt),
        gt(bookings.endsAt, startsAt),
      ),
    );
}

export async function getOverlappingBookingsExcludingCurrent(
  {
    endsAt,
    spaceId,
    startsAt,
    bookingId,
  }: {
    bookingId: string;
    spaceId: string;
    startsAt: Date;
    endsAt: Date;
  },
  executor: BookingQueryExecutor = getDb(),
) {
  return executor
    .select({
      id: bookings.id,
      startsAt: bookings.startsAt,
      endsAt: bookings.endsAt,
      status: bookings.status,
    })
    .from(bookings)
    .where(
      and(
        eq(bookings.spaceId, spaceId),
        inArray(bookings.status, [...activeBookingStatuses]),
        lt(bookings.startsAt, endsAt),
        gt(bookings.endsAt, startsAt),
        ne(bookings.id, bookingId),
      ),
    );
}

export async function listAdminBookings(query = "", page = 1, filter: DeliveryFilter = "all", includeDeliveries = false) {
  const db = getDb();

  const rows = await db
    .select({
      id: bookings.id,
      startsAt: bookings.startsAt,
      endsAt: bookings.endsAt,
      status: bookings.status,
      quotaConsumed: bookings.quotaConsumed,
      memberName: members.fullName,
      spaceName: spaces.name,
      memberId: members.id,
      delivery: deliveryDates,
      driveDeletedAt: deliveries.driveDeletedAt,
    })
    .from(bookings)
    .innerJoin(members, eq(members.id, bookings.memberId))
    .innerJoin(spaces, eq(spaces.id, bookings.spaceId))
    .leftJoin(deliveries, includeDeliveries ? deliveryJoin : sql`false`)
    .where(and(
      includeDeliveries ? deliveryCondition(filter) : undefined,
      query ? or(
        ilike(members.fullName, searchPattern(query)),
        ilike(spaces.name, searchPattern(query)),
      ) : undefined,
    ))
    .orderBy(
      includeDeliveries && filter === "expired" ? desc(deliveries.expiresAt) : desc(bookings.startsAt),
      desc(bookings.id),
    )
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize);
  return rows.map(withDelivery);
}

export async function listCalendarEntries({
  from,
  until,
  memberId,
  spaceId,
  status,
}: {
  from: Date;
  until: Date;
  memberId?: string;
  spaceId?: string;
  status?: typeof bookings.$inferSelect.status;
}) {
  const db = getDb();
  const bookingConditions = [
    lt(bookings.startsAt, until),
    gt(bookings.endsAt, from),
    memberId ? eq(bookings.memberId, memberId) : undefined,
    spaceId ? eq(bookings.spaceId, spaceId) : undefined,
    status ? eq(bookings.status, status) : undefined,
  ].filter(Boolean);

  const blockConditions = [
    lt(spaceBlocks.startsAt, until),
    gt(spaceBlocks.endsAt, from),
    spaceId ? eq(spaceBlocks.spaceId, spaceId) : undefined,
  ];

  const [bookingItems, blockItems] = await Promise.all([
    db
      .select({
        id: bookings.id,
        title: spaces.name,
        start: bookings.startsAt,
        end: bookings.endsAt,
        status: bookings.status,
        memberName: members.fullName,
        resourceLabel: spaces.name,
      })
      .from(bookings)
      .innerJoin(members, eq(members.id, bookings.memberId))
      .innerJoin(spaces, eq(spaces.id, bookings.spaceId))
      .where(and(...bookingConditions))
      .orderBy(bookings.startsAt),
    db
      .select({
        id: spaceBlocks.id,
        title: spaceBlocks.title,
        start: spaceBlocks.startsAt,
        end: spaceBlocks.endsAt,
        reason: spaceBlocks.reason,
        resourceLabel: spaces.name,
      })
      .from(spaceBlocks)
      .innerJoin(spaces, eq(spaces.id, spaceBlocks.spaceId))
      .where(and(...blockConditions))
      .orderBy(spaceBlocks.startsAt),
  ]);

  return [
    ...bookingItems.map((item) => ({
      id: item.id,
      title: item.title,
      start: item.start.toISOString(),
      end: item.end.toISOString(),
      extendedProps: {
        type: "booking" as const,
        status: item.status,
        resourceLabel: item.resourceLabel,
        secondaryLabel: item.memberName,
      },
    })),
    ...blockItems.map((item) => ({
      id: item.id,
      title: item.title,
      start: item.start.toISOString(),
      end: item.end.toISOString(),
      extendedProps: {
        type: "block" as const,
        resourceLabel: item.resourceLabel,
        secondaryLabel: item.reason ?? "Bloqueo operativo",
      },
    })),
  ].sort((a, b) => a.start.localeCompare(b.start));
}

export async function listMemberBookings(profileId: string, query = "", page = 1, filter: DeliveryFilter = "all") {
  const db = getDb();
  const rows = await db
    .select({
      id: bookings.id,
      startsAt: bookings.startsAt,
      endsAt: bookings.endsAt,
      status: bookings.status,
      quotaConsumed: bookings.quotaConsumed,
      spaceName: spaces.name,
      delivery: deliveryDates,
    })
    .from(bookings)
    .innerJoin(spaces, eq(spaces.id, bookings.spaceId))
    .innerJoin(members, eq(members.id, bookings.memberId))
    .leftJoin(deliveries, and(deliveryJoin, eq(members.status, "active")))
    .where(and(
      eq(members.profileId, profileId),
      deliveryCondition(filter === "recordings" ? filter : "all"),
      query ? ilike(spaces.name, searchPattern(query)) : undefined,
    ))
    .orderBy(desc(bookings.startsAt), desc(bookings.id))
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize);
  return rows.map(withDelivery);
}

export async function getBookingForCancellation(
  bookingId: string,
  executor: BookingQueryExecutor = getDb(),
) {
  const [booking] = await executor
    .select({
      id: bookings.id,
      memberId: bookings.memberId,
      memberPlanId: bookings.memberPlanId,
      startsAt: bookings.startsAt,
      endsAt: bookings.endsAt,
      status: bookings.status,
      quotaConsumed: bookings.quotaConsumed,
      cancellationReason: bookings.cancellationReason,
      memberProfileId: members.profileId,
      cancellationPolicyHours: plans.cancellationPolicyHours,
      updatedAt: bookings.updatedAt,
      lastRenewedAt: memberPlans.lastRenewedAt,
      memberPlanStatus: memberPlans.status,
    })
    .from(bookings)
    .innerJoin(members, eq(members.id, bookings.memberId))
    .leftJoin(memberPlans, eq(memberPlans.id, bookings.memberPlanId))
    .leftJoin(plans, eq(plans.id, memberPlans.planId))
    .where(eq(bookings.id, bookingId))
    .limit(1);

  return booking ?? null;
}

export async function getBookingForReschedule(
  bookingId: string,
  executor: BookingQueryExecutor = getDb(),
) {
  const [booking] = await executor
    .select({
      id: bookings.id,
      memberId: bookings.memberId,
      memberPlanId: bookings.memberPlanId,
      memberProfileId: members.profileId,
      spaceId: bookings.spaceId,
      startsAt: bookings.startsAt,
      endsAt: bookings.endsAt,
      durationHours: bookings.durationHours,
      status: bookings.status,
      quotaConsumed: bookings.quotaConsumed,
      updatedAt: bookings.updatedAt,
      lastRenewedAt: memberPlans.lastRenewedAt,
      memberPlanStatus: memberPlans.status,
      memberStatus: members.status,
      planStartsAt: memberPlans.startsAt,
      planEndsAt: memberPlans.endsAt,
      maxBookingsPerDay: plans.maxBookingsPerDay,
      maxBookingsPerWeek: plans.maxBookingsPerWeek,
      memberPlanQuotaRemaining: memberPlans.quotaRemaining,
      memberPlanQuotaUsed: memberPlans.quotaUsed,
      cancellationPolicyHours: plans.cancellationPolicyHours,
    })
    .from(bookings)
    .innerJoin(members, eq(members.id, bookings.memberId))
    .leftJoin(memberPlans, eq(memberPlans.id, bookings.memberPlanId))
    .leftJoin(plans, eq(plans.id, memberPlans.planId))
    .where(eq(bookings.id, bookingId))
    .limit(1);

  return booking ?? null;
}

export async function getBookingDetail(bookingId: string, viewer: AuthenticatedProfile) {
  if (!z.guid().safeParse(bookingId).success || viewer.status !== "active") notFound();
  const staff = isStaffRole(viewer.role);
  const db = getDb();

  const [booking] = await db
    .select({
      id: bookings.id,
      memberId: bookings.memberId,
      memberProfileId: members.profileId,
      status: bookings.status,
      startsAt: bookings.startsAt,
      endsAt: bookings.endsAt,
      durationHours: bookings.durationHours,
      quotaConsumed: bookings.quotaConsumed,
      cancellationReason: bookings.cancellationReason,
      cancelledAt: bookings.cancelledAt,
      memberName: members.fullName,
      memberEmail: members.email,
      spaceName: spaces.name,
      currentHourlyCost: spaces.hourlyQuotaCost,
      remainingHours: memberPlans.quotaRemaining,
      createdAt: bookings.createdAt,
      updatedAt: bookings.updatedAt,
      cancellationPolicyHours: plans.cancellationPolicyHours,
      lastRenewedAt: memberPlans.lastRenewedAt,
      memberPlanStatus: memberPlans.status,
    })
    .from(bookings)
    .innerJoin(members, eq(members.id, bookings.memberId))
    .innerJoin(spaces, eq(spaces.id, bookings.spaceId))
    .leftJoin(memberPlans, eq(memberPlans.id, bookings.memberPlanId))
    .leftJoin(plans, eq(plans.id, memberPlans.planId))
    .where(and(eq(bookings.id, bookingId), staff ? undefined : eq(members.profileId, viewer.id)))
    .limit(1);

  if (!booking) {
    notFound();
  }

  const [statusEntries, auditEntries] = await Promise.all([
    db
      .select({
        id: bookingStatusHistory.id,
        createdAt: bookingStatusHistory.changedAt,
        actorName: profiles.fullName,
        oldStatus: bookingStatusHistory.oldStatus,
        newStatus: bookingStatusHistory.newStatus,
        note: bookingStatusHistory.note,
      })
      .from(bookingStatusHistory)
      .leftJoin(profiles, eq(profiles.id, bookingStatusHistory.changedBy))
      .where(eq(bookingStatusHistory.bookingId, booking.id))
      .orderBy(desc(bookingStatusHistory.changedAt)),
    !staff ? [] : db
      .select({
        id: auditLogs.id,
        createdAt: auditLogs.createdAt,
        actorName: profiles.fullName,
        action: auditLogs.action,
        metadata: auditLogs.metadata,
      })
      .from(auditLogs)
      .leftJoin(profiles, eq(profiles.id, auditLogs.actorId))
      .where(and(eq(auditLogs.entityType, "booking"), eq(auditLogs.entityId, booking.id)))
      .orderBy(desc(auditLogs.createdAt)),
  ]);

  const timeline = [
    ...statusEntries.map((entry) => ({
      id: entry.id,
      kind: "status" as const,
      createdAt: entry.createdAt,
      actorName: entry.actorName,
      label: entry.note?.trim() || formatStatusLabel(entry.newStatus),
      description:
        entry.oldStatus && entry.oldStatus !== entry.newStatus
          ? `${formatStatusLabel(entry.oldStatus)} -> ${formatStatusLabel(entry.newStatus)}`
          : null,
    })),
    ...auditEntries.map((entry) => ({
      id: entry.id,
      kind: "audit" as const,
      createdAt: entry.createdAt,
      actorName: entry.actorName,
      label: formatAuditLabel(entry.action),
      description: buildAuditDescription(entry.action, entry.metadata),
    })),
  ].sort((first, second) => second.createdAt.getTime() - first.createdAt.getTime());

  return {
    ...booking,
    timeline,
  };
}
