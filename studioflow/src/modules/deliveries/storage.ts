import { and, eq, gt, inArray, isNotNull, lte, sql } from "drizzle-orm";
import { pgSchema, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { bookings } from "@/lib/db/schema";
import { deliverySummary, type DeliveryDates, type DeliveryFilter } from "./domain";

export const deliveries = pgSchema("private").table("booking_deliveries", {
  bookingId: uuid("booking_id")
    .primaryKey()
    .references(() => bookings.id, { onDelete: "cascade" }),
  folderUrl: text("folder_url").notNull(),
  publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true })
    .notNull()
    .default(sql`now() + interval '720 hours'`),
  requestedAt: timestamp("recovery_requested_at", { withTimezone: true }),
  driveDeletedAt: timestamp("drive_deleted_at", { withTimezone: true }),
  driveDeletedBy: uuid("drive_deleted_by"),
  driveDeletedByName: text("drive_deleted_by_name"),
  revision: uuid("revision").notNull().defaultRandom(),
});

// Only these three fields may be attached to history and dashboard queries.
export const deliveryDates = {
  publishedAt: deliveries.publishedAt,
  expiresAt: deliveries.expiresAt,
  requestedAt: deliveries.requestedAt,
};

export const deliveryJoin = and(
  eq(deliveries.bookingId, bookings.id),
  inArray(bookings.status, ["confirmed", "completed"]),
  lte(bookings.startsAt, sql`now()`),
  lte(deliveries.publishedAt, sql`now()`),
);

export function deliveryCondition(filter: DeliveryFilter) {
  if (filter === "requests")
    return and(
      isNotNull(deliveries.requestedAt),
      lte(deliveries.expiresAt, sql`now()`),
      gt(deliveries.expiresAt, sql`now() - interval '720 hours'`),
    );
  if (filter === "recordings") return isNotNull(deliveries.bookingId);
  if (filter === "expired") return lte(deliveries.expiresAt, sql`now()`);
}

export function withDelivery<T extends { delivery: DeliveryDates | null }>(row: T) {
  const { delivery, ...rest } = row;
  return { ...rest, delivery: delivery ? deliverySummary(delivery) : null };
}
