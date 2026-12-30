import Link from "next/link";
import { BookOpen, BriefcaseBusiness, ChevronLeft, ChevronRight, Presentation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { activities, dateLabel, portal, today, type Internship, type Lesson } from "./domain";
import { Empty, Row, Title, list, panel, small } from "./ui";

export function events(lessons: Lesson[], jobs: Internship[]) {
  return [
    ...lessons
      .filter((l) => l.available)
      .map((l) => ({
        date: l.available!,
        title: l.title,
        type: "Clase",
        href: portal + "/cursos/" + l.course_id + (l.unlocked ? "/" + l.id : ""),
      })),
    ...jobs
      .filter((j) => j.registered)
      .map((j) => ({
        date: j.start,
        title: j.title,
        type: j.kind === "masterclass" ? "Masterclass presencial" : "Pasantía",
        href: portal + activities[j.kind].path,
      })),
  ].sort((a, b) => a.date.localeCompare(b.date));
}
export function AgendaList({ items }: { items: ReturnType<typeof events> }) {
  return items.length ? (
    <div className={list}>
      {items.map((item) => (
        <Row
          key={item.href + item.date + item.title}
          href={item.href}
          title={item.title}
          detail={item.type + " · " + dateLabel(item.date)}
          icon={
            item.type === "Clase" ? (
              <BookOpen size={17} />
            ) : item.type === "Pasantía" ? (
              <BriefcaseBusiness size={17} />
            ) : (
              <Presentation size={17} />
            )
          }
        />
      ))}
    </div>
  ) : (
    <Empty title="No hay actividades agendadas">
      Las clases con fecha y las actividades confirmadas aparecerán acá.
    </Empty>
  );
}
export function Agenda({ items, month }: { items: ReturnType<typeof events>; month?: string }) {
  const current = today();
  const selected =
    typeof month === "string" && /^20\d\d-(0[1-9]|1[0-2])$/.test(month) ? month : current.slice(0, 7);
  const [year, m] = selected.split("-").map(Number);
  const baseMonth = new Date(Date.UTC(year, m - 1, 1));
  const offset = (baseMonth.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, m, 0)).getUTCDate();
  const move = (by: number) =>
    portal + "/agenda?mes=" + new Date(Date.UTC(year, m - 1 + by, 1)).toISOString().slice(0, 7);
  const monthTitle = baseMonth.toLocaleDateString("es-AR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const rows = items.filter((item) => item.date.startsWith(selected));
  return (
    <>
      <Title
        title="Agenda"
        subtitle="Clases programadas y actividades confirmadas. Horarios de Buenos Aires."
      />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(16rem,1fr)]">
        <section className={panel + " space-y-4"}>
          <div className="flex items-center justify-between gap-1">
            <h2 className="font-semibold first-letter:uppercase">{monthTitle}</h2>
            <div className="flex gap-1">
              <Button asChild variant="outline" size="icon-sm">
                <Link aria-label="Mes anterior" href={move(-1)}>
                  <ChevronLeft />
                </Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href={portal + "/agenda"}>Hoy</Link>
              </Button>
              <Button asChild variant="outline" size="icon-sm">
                <Link aria-label="Mes siguiente" href={move(1)}>
                  <ChevronRight />
                </Link>
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1">
            {["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"].map((day) => (
              <span key={day} className={small + " pb-2 text-center"}>
                {day}
              </span>
            ))}
            {Array.from({ length: offset }, (_, i) => (
              <span key={"pad" + i} />
            ))}
            {Array.from({ length: days }, (_, i) => {
              const date = selected + "-" + String(i + 1).padStart(2, "0");
              const dayRows = rows.filter((r) => r.date.startsWith(date));
              const styles = cn(
                "flex min-h-11 flex-col items-center justify-center rounded-lg text-sm sm:min-h-16",
                dayRows.length
                  ? "bg-primary/10 font-semibold text-primary hover:bg-primary/20"
                  : "bg-muted/40",
                date === current && "ring-2 ring-primary ring-inset",
              );
              return dayRows.length ? (
                <a
                  key={date}
                  className={styles}
                  href={"#dia-" + date}
                  aria-label={dateLabel(date) + ", ver actividades"}
                >
                  {i + 1}
                  <span className="flex gap-1">
                    {dayRows.slice(0, 3).map((r, k) => (
                      <span key={k} className="size-1.5 rounded-full bg-primary" />
                    ))}
                  </span>
                </a>
              ) : (
                <span key={date} className={styles}>
                  {i + 1}
                </span>
              );
            })}
          </div>
        </section>
        <section className="space-y-3">
          <h2 className="font-semibold">Actividades del mes</h2>
          {!rows.length && <AgendaList items={[]} />}
          {[...new Set(rows.map((r) => r.date.slice(0, 10)))].map((date) => (
            <div
              key={date}
              id={"dia-" + date}
              className="scroll-mt-4 rounded-xl target:ring-2 target:ring-primary"
            >
              <AgendaList items={rows.filter((r) => r.date.startsWith(date))} />
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
