"use client";

import { useMemo } from "react";
import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { BookingStatusBadge, bookingConfig } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import { monthWindow, shiftDay, weekWindow, weekdays } from "@/lib/calendar";
import { formatStudioDateTimeInputValue } from "@/lib/datetime";
import { cn } from "@/lib/utils";
import { MonthGrid } from "./month-grid";

export type CalendarEvent = {
  id: string;
  title: string;
  start: string;
  end: string;
  extendedProps: {
    type: "booking" | "block";
    status?: keyof typeof bookingConfig;
    resourceLabel: string;
    secondaryLabel?: string;
  };
};

const views = { month: "Mes", week: "Semana", day: "Día", list: "Lista" } as const;
export type View = keyof typeof views;

const block = {
  label: "Bloqueo", dot: "bg-violet-500",
  badge: "border-violet-200 bg-violet-50 text-violet-800 dark:border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300",
};

function toEntry({ id, title, start, end, extendedProps: props }: CalendarEvent) {
  const from = formatStudioDateTimeInputValue(new Date(start));
  const to = formatStudioDateTimeInputValue(new Date(end));
  // The end instant is exclusive, including midnight in Buenos Aires.
  const last = formatStudioDateTimeInputValue(new Date(Date.parse(end) - 1)).slice(0, 10);
  const first = from.slice(0, 10);
  const at = from.slice(11);
  const until = to.slice(11);
  const time = first === to.slice(0, 10) ? at + "–" + until
    : displayDate(first).slice(0, 5) + "\u00a0" + at + " – " + displayDate(to.slice(0, 10)).slice(0, 5) + "\u00a0" + until;
  const style = props.type === "block" ? block : bookingConfig[props.status ?? "confirmed"];
  const secondaryLabel = props.type === "block" && title !== props.secondaryLabel
    ? [title, props.secondaryLabel].filter(Boolean).join(" · ") : props.secondaryLabel;
  return { ...props, id, first, last, at, time, style, secondaryLabel };
}

type Entry = ReturnType<typeof toEntry>;

function displayDate(date: string) {
  return date.split("-").reverse().join("/");
}

function readableDate(date: string) {
  return new Date(date).toLocaleDateString("es-AR", {
    timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric",
  });
}

function EventRow({ entry }: { entry: Entry }) {
  const { resourceLabel, secondaryLabel, time, type, status, id } = entry;
  const body = <>
    <span className="shrink-0 text-sm font-semibold tabular-nums @xl:w-36">{time}</span>
    <span className="min-w-0 flex-1 break-words">
      <span className="block text-sm font-semibold">{resourceLabel}</span>
      <span className="block text-sm text-muted-foreground">{secondaryLabel}</span>
    </span>
    <span className="flex items-center gap-2">
      {type === "booking" && status ? <BookingStatusBadge status={status} /> :
        <span className={cn("rounded-full border px-2.5 py-0.5 text-xs font-medium", entry.style.badge)}>{entry.style.label}</span>}
      {type === "booking" && <ChevronRight className="size-4 text-muted-foreground" />}
    </span>
  </>;
  const row = "flex flex-col gap-1.5 rounded-lg p-3 @xl:flex-row @xl:items-center @xl:gap-4";
  return <li>
    {type === "booking" ? (
      <Link href={"/admin/bookings/" + id} className={cn(row, "hover:bg-muted/60 focus-visible:ring-2")}>{body}</Link>
    ) : <div className={row}>{body}</div>}
  </li>;
}

function DayPreview({ entries, day }: { entries: Entry[]; day: string }) {
  const visible = entries.slice(0, 2);
  if (!entries.length) return null;
  return <>
    <span className="flex flex-col items-center gap-1 @2xl:hidden">
      <span className="font-medium tabular-nums">{entries.length}</span>
      <span className="flex gap-0.5">
        {Array.from(new Set(entries.map((e) => e.style.dot))).slice(0, 3).map((dot) =>
          <span key={dot} className={cn("size-1.5 rounded-full", dot)} />)}
      </span>
    </span>
    <span className="hidden w-full space-y-1 text-left @2xl:block">
      {visible.map((item) => (
        <span key={item.id} className={cn("block truncate rounded border px-1 py-0.5 text-[11px] tabular-nums", item.style.badge)}>
          <b className="font-semibold">{item.first === day ? item.at : "Continúa"}</b> {item.resourceLabel}
        </span>
      ))}
      {entries.length > visible.length && <span className="text-xs text-muted-foreground">+{entries.length - visible.length} más</span>}
    </span>
  </>;
}

type Props = {
  events: CalendarEvent[];
  date: string;
  today: string;
  view: View;
  navigate: (date: string, view: View) => void;
};

export function BookingsCalendar({ events, date, today, view, navigate }: Props) {
  const month = monthWindow(date.slice(0, 7));
  const week = weekWindow(date);
  const isWeek = view === "week";
  const isDay = view === "day";
  const title = isWeek ? week.label : isDay ? readableDate(date) : month.label;
  const period = isWeek ? week : isDay ? { start: date, end: shiftDay(date, 1) } : month;
  const entries = useMemo(() => events.map(toEntry), [events]);
  const shown = entries.filter((e) => e.first < period.end && e.last >= period.start);
  const onDay = (day: string) => shown.filter((e) => e.first <= day && e.last >= day);
  const dates = view === "month" ? [] : isWeek ? week.dates : isDay ? [date]
    : Array.from({ length: month.count }, (_, i) => shiftDay(month.start, i));
  const groups = dates.map((day) => ({ day, rows: onDay(day) })).filter((g) => g.rows.length);
  const legend = Array.from(new Set(shown.map((e) => e.style)));
  const unit = isWeek ? "Semana" : isDay ? "Día" : "Mes";
  const move = (step: number) => navigate(isDay || isWeek ? shiftDay(date, step * (isWeek ? 7 : 1))
    : step < 0 ? month.previous + "-01" : month.end, view);

  return (
    <section aria-label="Calendario de reservas" className="@container flex min-w-0 flex-col gap-4 rounded-xl border bg-card p-3 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 aria-live="polite" className="text-lg font-semibold first-letter:uppercase">{title}</h2>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon-sm" aria-label={unit + " anterior"} onClick={() => move(-1)}><ChevronLeft /></Button>
          <Button variant="outline" size="sm" onClick={() => navigate(today, view)}>Hoy</Button>
          <Button variant="outline" size="icon-sm" aria-label={unit + " siguiente"} onClick={() => move(1)}><ChevronRight /></Button>
        </div>
        <div role="group" aria-label="Vista de agenda" className="grid w-full grid-cols-4 rounded-lg bg-muted p-1 @lg:w-auto">
          {(Object.keys(views) as View[]).map((mode) => (
            <button type="button" key={mode} aria-pressed={mode === view}
              onClick={() => navigate(date, mode)}
              className="cursor-pointer rounded-md px-1 py-2 text-sm font-medium hover:text-primary aria-pressed:bg-card aria-pressed:text-primary aria-pressed:shadow-sm @lg:px-3">
              {views[mode]}
            </button>
          ))}
        </div>
      </div>
      {legend.length > 0 && <ul className="order-last flex flex-wrap gap-x-4 @lg:order-none gap-y-2 rounded-lg bg-muted/50 p-3 text-xs">
        {legend.map((style) => (
          <li key={style.label} className="flex items-center gap-1.5">
            <span className={cn("size-2 rounded-full", style.dot)} />
            {style.label} <b className="tabular-nums">{shown.filter((e) => e.style === style).length}</b>
          </li>
        ))}
      </ul>}
      {view === "month" ? (
        <>
          <MonthGrid month={month} today={today} onSelect={(day) => navigate(day, "day")}
            renderDay={(day) => {
              const items = onDay(day);
              return {
                label: displayDate(day) + " · " + (items.length ? items.map((e) =>
                  [e.time, e.resourceLabel, e.secondaryLabel, e.style.label].join(" · ")).join(", ") : "Sin actividad"),
                className: "@2xl:min-h-[4.75rem] @2xl:px-1.5 @2xl:py-1",
                content: <DayPreview entries={items} day={day} />,
              };
            }} />
          <p className="text-xs text-muted-foreground">{!shown.length && "Sin actividad este mes. "}Elegí un día para ver sus reservas y bloqueos.</p>
        </>
      ) : (
        <>
          {isWeek && <div className="grid grid-cols-7 gap-1">
            {week.dates.map((day, i) => (
              <button key={day} type="button" aria-current={day === today ? "date" : undefined}
                aria-label={"Ver " + readableDate(day)} onClick={() => navigate(day, "day")}
                className="cursor-pointer rounded-lg border py-2 text-center text-xs hover:border-primary aria-[current=date]:ring-2 aria-[current=date]:ring-primary">
                {weekdays[i]} <b className="block text-sm">{Number(day.slice(-2))}</b>
                <span className="text-primary">{onDay(day).length || "–"}</span>
              </button>
            ))}
          </div>}
          {!groups.length && <div className="rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">
            <CalendarDays className="mx-auto mb-2 size-6" />Sin reservas ni bloqueos para este período.
          </div>}
          {groups.map(({ day, rows }) => (
            <div key={day}>
              {!isDay && <h3 className="rounded-lg bg-muted/60 px-3 py-2 text-sm font-semibold first-letter:uppercase">{readableDate(day)}</h3>}
              <ul className="divide-y">{rows.map((entry) => <EventRow key={entry.id} entry={entry} />)}</ul>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
