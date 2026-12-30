import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { notFound } from "next/navigation";
import { getDb } from "@/lib/db";
import { minimumBookingHours } from "@/lib/booking-duration";
import { bookings, spaceAvailabilityRules, spaceBlocks, spaces } from "@/lib/db/schema";

export async function listSpaces() {
  const db = getDb();

  const rows = await db
    .select({
      id: spaces.id,
      name: spaces.name,
      slug: spaces.slug,
      description: spaces.description,
      status: spaces.status,
      imageUrl: spaces.imageUrl,
      galleryUrls: spaces.galleryUrls,
      videoLinks: spaces.videoLinks,
      hourlyQuotaCost: spaces.hourlyQuotaCost,
      minBookingHours: spaces.minBookingHours,
      maxBookingHours: spaces.maxBookingHours,
      capacity: spaces.capacity,
      createdAt: spaces.createdAt,
    })
    .from(spaces)
    .orderBy(desc(spaces.createdAt));

  return rows.map((space) => ({ ...space, minBookingHours: minimumBookingHours(space.minBookingHours) }));
}

export async function getSpaceDetail(spaceId: string) {
  if (!z.guid().safeParse(spaceId).success) notFound();
  const db = getDb();

  const [space] = await db
    .select({
      id: spaces.id,
      name: spaces.name,
      slug: spaces.slug,
      description: spaces.description,
      imageUrl: spaces.imageUrl,
      galleryUrls: spaces.galleryUrls,
      videoLinks: spaces.videoLinks,
      capacity: spaces.capacity,
      status: spaces.status,
      hourlyQuotaCost: spaces.hourlyQuotaCost,
      minBookingHours: spaces.minBookingHours,
      maxBookingHours: spaces.maxBookingHours,
      createdAt: spaces.createdAt,
      updatedAt: spaces.updatedAt,
      bookingCount: db.$count(bookings, eq(bookings.spaceId, spaceId)),
    })
    .from(spaces)
    .where(eq(spaces.id, spaceId))
    .limit(1);

  if (!space) {
    notFound();
  }

  const [availability, blocks] = await Promise.all([
    db
      .select({
        id: spaceAvailabilityRules.id,
        dayOfWeek: spaceAvailabilityRules.dayOfWeek,
        startTime: spaceAvailabilityRules.startTime,
        endTime: spaceAvailabilityRules.endTime,
        isActive: spaceAvailabilityRules.isActive,
      })
      .from(spaceAvailabilityRules)
      .where(eq(spaceAvailabilityRules.spaceId, space.id))
      .orderBy(asc(spaceAvailabilityRules.dayOfWeek)),
    db
      .select({
        id: spaceBlocks.id,
        title: spaceBlocks.title,
        reason: spaceBlocks.reason,
        startsAt: spaceBlocks.startsAt,
        endsAt: spaceBlocks.endsAt,
        createdAt: spaceBlocks.createdAt,
      })
      .from(spaceBlocks)
      .where(eq(spaceBlocks.spaceId, space.id))
      .orderBy(desc(spaceBlocks.startsAt)),
  ]);

  const { bookingCount, ...detail } = space;

  return {
    ...detail,
    minBookingHours: minimumBookingHours(detail.minBookingHours),
    deleteSummary: {
      canDelete: bookingCount === 0,
      bookingCount,
    },
    availability,
    blocks,
  };
}

export async function getSpaceBySlug(slug: string) {
  const db = getDb();

  const [space] = await db
    .select({
      id: spaces.id,
      name: spaces.name,
    })
    .from(spaces)
    .where(eq(spaces.slug, slug))
    .limit(1);

  return space ?? null;
}

export async function hasSpaceSlugConflict(slug: string, currentSpaceId?: string) {
  const db = getDb();
  const [space] = await db
    .select({ id: spaces.id })
    .from(spaces)
    .where(
      currentSpaceId
        ? and(eq(spaces.slug, slug), eq(spaces.id, currentSpaceId))
        : eq(spaces.slug, slug),
    )
    .limit(1);

  return Boolean(space);
}
