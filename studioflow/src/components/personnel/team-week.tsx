import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { dayTypes, weekdays, type weekWindow } from "@/modules/personnel/calendar";
import type { WorkDay, Worker } from "@/modules/personnel/queries";

type Props = {
  week: ReturnType<typeof weekWindow>;
  today: string;
  workers: Worker[];
  days: WorkDay[];
  open: (worker: Worker, day: string, record?: WorkDay) => void;
};

export function TeamWeek({ week, today, workers, days, open }: Props) {
  const records = new Map(days.map((row) => [row.profileId + row.day, row]));
  const dateLabel = (day: string) => day.slice(5).split("-").reverse().join("/");
  const url = (date: string) => "/admin/personal?semana=" + date;
  return (
    <section className="@container min-w-0 overflow-hidden rounded-xl border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b p-4">
        <h2 className="font-semibold">{week.label}</h2>
        <div className="flex items-center gap-1">
          <Button size="icon-sm" variant="outline" asChild>
            <Link href={url(week.previous)} aria-label="Semana anterior"><ChevronLeft /></Link>
          </Button>
          <Button size="sm" variant="outline" asChild><Link href={url(today)}>Esta semana</Link></Button>
          <Button size="icon-sm" variant="outline" asChild>
            <Link href={url(week.end)} aria-label="Semana siguiente"><ChevronRight /></Link>
          </Button>
        </div>
      </div>
      <div className="divide-y px-2 @md:px-4">
        <div className="grid gap-2 py-3 @4xl:grid-cols-[12rem_minmax(0,1fr)]">
          <p className="self-center text-xs text-muted-foreground">{workers.length ? "Con turno o jornada trabajada" : "Sin colaboradores"}</p>
          <div className="grid grid-cols-7 gap-1 text-center">
            {week.dates.map((day, i) => {
              const count = workers.filter((w) => {
                const kind = records.get(w.id + day)?.kind;
                return kind === "worked" || kind === "scheduled";
              }).length;
              return (
                <div key={day} className={cn("rounded-lg py-1 text-xs", day === today && "bg-primary/10 font-medium text-primary")}>
                  <div>{weekdays[i]} <span className="block text-[10px] @md:inline @md:text-xs">{dateLabel(day)}</span></div>
                  <strong className="mt-1 block text-base tabular-nums">{count}</strong>
                </div>
              );
            })}
          </div>
        </div>
        {workers.map((worker) => (
          <div key={worker.id} className="grid items-center gap-2 py-3 @4xl:grid-cols-[12rem_minmax(0,1fr)]">
            <Link className="min-w-0 hover:text-primary" href={`/admin/personal?persona=${worker.id}&mes=${week.dates[3].slice(0, 7)}`}>
              <span className="block truncate text-sm font-semibold">{worker.fullName}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {worker.position}{worker.status !== "active" && " · Sin acceso"}
              </span>
            </Link>
            <div className="grid grid-cols-7 gap-1">
              {week.dates.map((day) => {
                const entry = records.get(worker.id + day);
                const kind = entry && dayTypes[entry.kind];
                const label = [worker.fullName, dateLabel(day), kind?.label ?? "Sin registro",
                  entry?.startsAt && entry.startsAt + "–" + entry.endsAt, entry?.note].filter(Boolean).join(" · ");
                return (
                  <button type="button" key={day} title={label} aria-label={label}
                    onClick={() => open(worker, day, entry)}
                    className={cn("flex min-h-14 min-w-0 flex-col items-center justify-center rounded-lg border text-[10px] font-medium transition-colors hover:border-primary @xl:min-h-16 @xl:text-xs",
                      kind?.color ?? "bg-muted/20 text-muted-foreground", day === today && "border-primary/60")}>
                    {kind ? <>
                      <span className="@[56rem]:hidden">{kind.short}</span><span className="hidden @[56rem]:block">{kind.label}</span>
                      {entry.startsAt && <span className="text-[10px] tabular-nums">
                        {entry.startsAt}<span className="block @3xl:inline"><span className="hidden @3xl:inline">–</span>{entry.endsAt}</span>
                      </span>}
                    </> : <Plus className="size-3.5" />}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        {!workers.length && <p className="py-8 text-center text-sm text-muted-foreground">No hay coincidencias.</p>}
      </div>
      <p className="border-t p-4 text-xs text-muted-foreground">Elegí una celda para registrar la jornada o el nombre para abrir la ficha mensual.</p>
    </section>
  );
}
