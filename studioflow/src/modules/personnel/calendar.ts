export const dayTypes = {
  scheduled: { label: "Programado", short: "Turno", color: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200" },
  worked: { label: "Trabajado", short: "Trab.", color: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200" },
  rest: { label: "Descanso", short: "Desc.", color: "bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200" },
  day_off: { label: "Franco", short: "Libre", color: "bg-teal-100 text-teal-900 dark:bg-teal-950 dark:text-teal-200" },
  vacation: { label: "Vacaciones", short: "Vac.", color: "bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-200" },
  leave: { label: "Licencia", short: "Lic.", color: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200" },
  sick: { label: "Enfermedad", short: "Enf.", color: "bg-orange-100 text-orange-900 dark:bg-orange-950 dark:text-orange-200" },
  absent: { label: "Ausencia", short: "Falta", color: "bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-200" },
} as const;

export type DayKind = keyof typeof dayTypes;
export const kinds = Object.keys(dayTypes) as DayKind[];
export { monthWindow, weekWindow, weekdays } from "@/lib/calendar";

export function daysInRange(start: string, end: string, days: number[]) {
  const result: string[] = [];
  for (let t = Date.parse(start); t <= Date.parse(end); t += 86400000) {
    const date = new Date(t);
    if (days.includes((date.getUTCDay() + 6) % 7)) result.push(date.toISOString().slice(0, 10));
  }
  return result;
}

export function summarizeDays(days: Array<{ kind: DayKind; startsAt: string | null; endsAt: string | null }>) {
  const counts = Object.fromEntries(kinds.map((key) => [key, 0])) as Record<DayKind, number>;
  let minutes = 0;
  let withoutTime = 0;
  const toMinutes = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
  for (const row of days) {
    counts[row.kind]++;
    if (row.kind !== "worked") continue;
    if (row.startsAt && row.endsAt) minutes += toMinutes(row.endsAt) - toMinutes(row.startsAt);
    else withoutTime++;
  }
  return { counts, minutes, withoutTime };
}
