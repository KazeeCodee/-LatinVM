import { and, asc, count, eq, gt, inArray, lte, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { bookings, members, profiles, spaces } from "@/lib/db/schema";
import type { AuthenticatedProfile } from "@/modules/auth/types";
import { canManageDeliveries, deliverySummary } from "./domain";
import { normalizeDriveFolder } from "./drive";
import { deliveries, deliveryCondition, deliveryDates, deliveryJoin } from "./storage";

function ownedBy(profileId: string) {
  return and(
    eq(members.profileId, profileId),
    eq(members.status, "active"),
    eq(profiles.status, "active"),
    inArray(profiles.role, ["member", "student"]),
  );
}

export async function listExpiringDeliveries(profileId: string) {
  const rows = await getDb()
    .select({
      bookingId: bookings.id,
      spaceName: spaces.name,
      startsAt: bookings.startsAt,
      delivery: deliveryDates,
    })
    .from(bookings)
    .innerJoin(members, eq(members.id, bookings.memberId))
    .innerJoin(profiles, eq(profiles.id, members.profileId))
    .innerJoin(spaces, eq(spaces.id, bookings.spaceId))
    .innerJoin(deliveries, deliveryJoin)
    .where(
      and(
        ownedBy(profileId),
        gt(deliveries.expiresAt, sql`now()`),
        lte(deliveries.expiresAt, sql`now() + interval '168 hours'`),
      ),
    )
    .orderBy(asc(deliveries.expiresAt));
  return rows.map((row) => ({ ...row, delivery: deliverySummary(row.delivery) }));
}

export async function countRecoveryRequests() {
  const [result] = await getDb()
    .select({ n: count() })
    .from(bookings)
    .innerJoin(deliveries, deliveryJoin)
    .where(deliveryCondition("requests"));
  return result.n;
}

export async function bookingDelivery(bookingId: string, viewer: AuthenticatedProfile) {
  if (viewer.status !== "active") return null;
  const manager = canManageDeliveries(viewer.role);
  if (!manager && viewer.role !== "member") return null;
  const [row] = await getDb()
    .select({
      ...deliveryDates,
      revision: deliveries.revision,
      // Never include the Drive URL in HTML or RSC props sent to members.
      folderUrl: manager ? deliveries.folderUrl : sql<null>`null`,
      driveDeletedAt: manager ? deliveries.driveDeletedAt : sql<null>`null`,
      driveDeletedByName: manager ? deliveries.driveDeletedByName : sql<null>`null`,
    })
    .from(bookings)
    .innerJoin(deliveries, deliveryJoin)
    .innerJoin(members, eq(members.id, bookings.memberId))
    .innerJoin(profiles, eq(profiles.id, manager ? viewer.id : members.profileId))
    .where(
      and(
        eq(bookings.id, bookingId),
        manager ? and(eq(profiles.status, "active"), eq(profiles.role, viewer.role)) : ownedBy(viewer.id),
      ),
    );
  if (!row) return null;
  return {
    ...deliverySummary(row),
    revision: row.revision,
    folderUrl: row.folderUrl,
    driveDeletedAt: row.driveDeletedAt,
    driveDeletedByName: row.driveDeletedByName,
  };
}

// This query runs on each click, including clicks from a tab left open overnight.
export async function activeFolder(bookingId: string, profileId: string) {
  const [row] = await getDb()
    .select({ folderUrl: deliveries.folderUrl })
    .from(bookings)
    .innerJoin(deliveries, deliveryJoin)
    .innerJoin(members, eq(members.id, bookings.memberId))
    .innerJoin(profiles, eq(profiles.id, members.profileId))
    .where(and(eq(bookings.id, bookingId), ownedBy(profileId), gt(deliveries.expiresAt, sql`now()`)));
  return row ? normalizeDriveFolder(row.folderUrl) : null;
}
