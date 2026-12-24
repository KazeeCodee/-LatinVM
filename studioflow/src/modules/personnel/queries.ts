import { and, asc, eq, gte, lt } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { collaborators, personnelDays, profiles } from "@/lib/db/schema";
import { monthWindow, weekWindow, type DayKind } from "./calendar";

export async function loadPersonnel(month: string, today: string, requested?: string, weekDate?: string) {
  const db = getDb();
  const window = monthWindow(month);
  const week = weekDate ? weekWindow(weekDate) : null;
  const range = week ?? window;
  const workers = await db.select({
    id: profiles.id, fullName: profiles.fullName, email: profiles.email, phone: profiles.phone,
    status: profiles.status, version: profiles.updatedAt,
    position: collaborators.position, description: collaborators.description, permissions: collaborators.permissions,
    todayKind: personnelDays.kind,
  }).from(collaborators)
    .innerJoin(profiles, eq(profiles.id, collaborators.profileId))
    .leftJoin(personnelDays, and(eq(personnelDays.profileId, profiles.id), eq(personnelDays.day, today)))
    .where(eq(profiles.role, "collaborator"))
    .orderBy(asc(profiles.fullName), asc(profiles.id));

  const selected = workers.find((w) => w.id === requested) ?? workers.find((w) => w.status === "active") ?? workers[0];
  const days = selected ? await db.select({
    profileId: personnelDays.profileId, day: personnelDays.day, kind: personnelDays.kind,
    startsAt: personnelDays.startsAt, endsAt: personnelDays.endsAt,
    note: personnelDays.note, version: personnelDays.updatedAt,
  }).from(personnelDays)
    .where(and(
      week ? undefined : eq(personnelDays.profileId, selected.id),
      gte(personnelDays.day, range.start), lt(personnelDays.day, range.end),
    ))
    .orderBy(asc(personnelDays.day)) : [];

  return {
    today, window, week, selectedId: selected?.id,
    workers: workers.map((w) => ({ ...w, version: w.version.toISOString(), todayKind: w.todayKind as DayKind | null })),
    days: days.map((d) => ({
      ...d, version: d.version.toISOString(), kind: d.kind as DayKind,
      startsAt: d.startsAt?.slice(0, 5) ?? null, endsAt: d.endsAt?.slice(0, 5) ?? null,
    })),
  };
}

export type PersonnelData = Awaited<ReturnType<typeof loadPersonnel>>;
export type Worker = PersonnelData["workers"][number];
export type WorkDay = PersonnelData["days"][number];
