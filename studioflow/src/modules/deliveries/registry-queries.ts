import { and, asc, count, desc, eq, gt, ilike, inArray, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { bookings, members, profiles, spaces } from "@/lib/db/schema";
import { pageSize, searchPattern } from "@/lib/list-page";
import { type RecordingView, RECOVERY_DAYS } from "./domain";
import { deliveries, deliveryDates } from "./storage";

// Use the database clock for the dashboard, the registry and the mutation.
// Reactivating a booking replaces expires_at and starts a new access period.
const cutoff = sql`now() - ${RECOVERY_DAYS * 24}::int * interval '1 hour'`;
const started = and(inArray(bookings.status, ["confirmed", "completed"]), lte(bookings.startsAt, sql`now()`));
const filters = {
  publicar: and(
    started,
    isNull(deliveries.bookingId),
    eq(members.status, "active"),
    inArray(profiles.role, ["member", "student"]),
    eq(profiles.status, "active"),
    sql`lower(trim(${profiles.email})) = lower(trim(${members.email}))`,
  ),
  publicadas: and(started, lte(deliveries.publishedAt, sql`now()`), gt(deliveries.expiresAt, sql`now()`)),
  pendientes: and(isNull(deliveries.driveDeletedAt), lte(deliveries.expiresAt, cutoff)),
  recuperables: and(
    isNull(deliveries.driveDeletedAt),
    gt(deliveries.expiresAt, cutoff),
    lte(deliveries.expiresAt, sql`now()`),
  ),
  borradas: isNotNull(deliveries.driveDeletedAt),
};

export async function countPendingDriveCleanups() {
  const [result] = await getDb().select({ n: count() }).from(deliveries).where(filters.pendientes);
  return result.n;
}

export async function getRecordingRegistry(view: RecordingView, query: string, page: number) {
  const db = getDb();
  const pattern = searchPattern(query);
  const search = query
    ? or(ilike(members.fullName, pattern), ilike(spaces.name, pattern), ilike(members.email, pattern))
    : undefined;
  const order =
    view === "publicar"
      ? desc(bookings.startsAt)
      : view === "publicadas"
        ? desc(deliveries.publishedAt)
        : view === "borradas"
          ? desc(deliveries.driveDeletedAt)
          : asc(deliveries.expiresAt);
  const [[counts], items] = await Promise.all([
    db
      .select({
        publicar: sql<number>`count(*) filter (where ${filters.publicar})`.mapWith(Number),
        publicadas: sql<number>`count(*) filter (where ${filters.publicadas})`.mapWith(Number),
        pendientes: sql<number>`count(*) filter (where ${filters.pendientes})`.mapWith(Number),
        recuperables: sql<number>`count(*) filter (where ${filters.recuperables})`.mapWith(Number),
        borradas: sql<number>`count(*) filter (where ${filters.borradas})`.mapWith(Number),
      })
      .from(bookings)
      .leftJoin(deliveries, eq(deliveries.bookingId, bookings.id))
      .innerJoin(members, eq(bookings.memberId, members.id))
      .leftJoin(profiles, eq(members.profileId, profiles.id))
      .innerJoin(spaces, eq(bookings.spaceId, spaces.id))
      .where(search),
    db
      .select({
        bookingId: bookings.id,
        startsAt: bookings.startsAt,
        memberName: members.fullName,
        memberProfileId: members.profileId,
        memberEmail: members.email,
        spaceName: spaces.name,
        delivery: {
          ...deliveryDates,
          revision: deliveries.revision,
          folderUrl: deliveries.folderUrl,
          driveDeletedAt: deliveries.driveDeletedAt,
          driveDeletedByName: deliveries.driveDeletedByName,
        },
      })
      .from(bookings)
      .leftJoin(deliveries, eq(deliveries.bookingId, bookings.id))
      .innerJoin(members, eq(bookings.memberId, members.id))
      .leftJoin(profiles, eq(members.profileId, profiles.id))
      .innerJoin(spaces, eq(bookings.spaceId, spaces.id))
      .where(and(filters[view], search))
      .orderBy(order, asc(bookings.id))
      .limit(pageSize + 1)
      .offset((page - 1) * pageSize),
  ]);
  return { counts, items };
}
