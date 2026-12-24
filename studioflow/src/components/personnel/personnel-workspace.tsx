"use client";

import { MonthGrid } from "@/components/calendar/month-grid";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type ReactNode, type FormEvent } from "react";
import { CalendarPlus, CheckCircle2, ChevronLeft, ChevronRight, Pencil, Plus, Search, Trash2, Users } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EditorDialog } from "@/components/ui/editor-dialog";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { saveDayAction, saveWorkerAction } from "@/modules/personnel/actions";
import { dayTypes, kinds, summarizeDays } from "@/modules/personnel/calendar";
import type { PersonnelData, WorkDay, Worker } from "@/modules/personnel/queries";
import { WorkerFields } from "./worker-fields";
import { TeamWeek } from "./team-week";
import { DayFields } from "./day-fields";

type Editor = { type: "worker"; worker?: Worker } | { type: "day"; day: string; worker: Worker; record?: WorkDay };

const statusLabel = { active: "Activo", inactive: "Inactivo", suspended: "Suspendido" };

function href(id: string, month: string) {
  return "/admin/personal?persona=" + id + "&mes=" + month;
}

function PersonnelEditor({ editor, today, close, complete }: {
  editor: Editor;
  today: string;
  close: () => void;
  complete: (notice: string, worker: string, month?: string) => void;
}) {
  const [pending, start] = useTransition();
  const [removal, setRemoval] = useState<FormData>();
  const [error, setError] = useState("");
  const alert = useRef<HTMLParagraphElement>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
    if (data.has("remove")) return setRemoval(data);
    save(data);
  }

  function save(data: FormData) {
    setError("");
    start(async () => {
      const result = editor.type === "worker" ? await saveWorkerAction(data) : await saveDayAction(data);
      if (result.status === "error") {
        setError(result.message);
        requestAnimationFrame(() => alert.current?.focus());
        return;
      }
      const workerId = "id" in result ? result.id : editor.worker?.id;
      if (workerId) complete(result.message, workerId, "month" in result ? result.month : undefined);
    });
  }

  return (
    <EditorDialog close={close} pending={pending}
      title={editor.type === "worker" ? editor.worker ? "Editar colaborador" : "Nuevo colaborador"
        : editor.record ? "Editar jornada" : "Registrar jornadas"}
      description={editor.type === "worker" ? "Datos de contacto y acceso al estudio." : editor.worker.fullName + " · Horario de Buenos Aires"}>
      <form onSubmit={submit} className="flex min-h-0 flex-col" aria-busy={pending}>
        <div className="min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6">
          <fieldset className="min-w-0 space-y-5" disabled={pending}>
            {editor.type === "worker" ? <WorkerFields worker={editor.worker} /> :
              <DayFields profileId={editor.worker.id} record={editor.record} day={editor.day} today={today} />}
          </fieldset>
        </div>
        <div className="shrink-0 space-y-3 border-t bg-card p-4 sm:px-6">
          {error && <p ref={alert} role="alert" tabIndex={-1} className="text-sm font-medium text-destructive">{error}</p>}
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button type="button" variant="ghost" disabled={pending} onClick={close}>Cancelar</Button>
            <Button type="submit" disabled={pending}>{pending ? "Guardando…" :
              editor.type === "day" ? "Guardar jornada" : editor.worker ? "Guardar cambios" : "Crear colaborador"}</Button>
            {editor.type === "day" && editor.record && (
              <Button type="submit" name="remove" value="yes" formNoValidate disabled={pending}
                className="order-first mr-auto" variant="destructive" aria-label="Eliminar registro">
                <Trash2 /><span className="hidden sm:inline">Eliminar registro</span>
              </Button>
            )}
          </div>
        </div>
      </form>
      {removal && <ConfirmDialog message="¿Eliminar el registro de este día? No se puede recuperar." label="Eliminar registro"
        cancel={() => setRemoval(undefined)} confirm={() => save(removal)} />}
    </EditorDialog>
  );
}

function Calendar({ data, worker, edit }: { data: PersonnelData; worker: Worker; edit: (e: Editor) => void }) {
  const { days, window: month, today } = data;
  const records = new Map(days.map((d) => [d.day, d]));
  const { counts, minutes, withoutTime } = summarizeDays(days);
  const hours = Math.floor(minutes / 60) + " h" + (minutes % 60 ? " " + (minutes % 60) + " min" : "");
  const firstDay = month.month === today.slice(0, 7) ? today : month.start;
  const stats = [
    ["Trabajados", counts.worked], ["Horas registradas", hours], ["Programados", counts.scheduled],
    ["Días libres", counts.rest + counts.day_off], ["Vacaciones", counts.vacation],
    ["Licencias y faltas", counts.leave + counts.sick + counts.absent],
  ];
  return (
    <section className="@container min-w-0 overflow-hidden rounded-xl border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4 sm:p-5">
        <div className="min-w-0 space-y-1">
          <h2 className="text-lg font-semibold break-words">{worker.fullName}</h2>
          <p className="text-sm break-words text-muted-foreground">{worker.position} · {statusLabel[worker.status]}</p>
          <p className="text-xs break-all text-muted-foreground">{worker.email}{worker.phone && " · " + worker.phone}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => edit({ type: "worker", worker })}><Pencil />Editar ficha</Button>
          <Button size="sm" onClick={() => edit({ type: "day", day: firstDay, worker })}><CalendarPlus />Registrar días</Button>
        </div>
      </div>
      <div className="space-y-4 p-3 @lg:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold first-letter:uppercase">{month.label}</h3>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon-sm" asChild>
              <Link href={href(worker.id, month.previous)} aria-label="Mes anterior"><ChevronLeft /></Link>
            </Button>
            <Button variant="outline" size="sm" asChild><Link href={href(worker.id, today.slice(0, 7))}>Hoy</Link></Button>
            <Button variant="outline" size="icon-sm" asChild>
              <Link href={href(worker.id, month.next)} aria-label="Mes siguiente"><ChevronRight /></Link>
            </Button>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-x-1 @xs:grid-cols-3 gap-y-3 rounded-xl bg-muted/50 p-3 @2xl:grid-cols-6">
          {stats.map(([label, value]) => (
            <div key={label} className="flex flex-col-reverse justify-end gap-0.5">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="text-sm font-semibold tabular-nums @md:text-lg">{value}</dd>
            </div>
          ))}
        </dl>
        {withoutTime > 0 && <p className="text-xs text-muted-foreground">Jornadas trabajadas sin horario que no suman horas · {withoutTime}</p>}
        <MonthGrid month={month} today={today}
          onSelect={(day) => edit({ type: "day", day, record: records.get(day), worker })}
          renderDay={(day) => {
            const record = records.get(day);
            const kind = record && dayTypes[record.kind];
            return {
              label: [day.split("-").reverse().join("/"), kind?.label ?? "Sin registro",
                record?.startsAt && record.startsAt + "–" + record.endsAt, record?.note].filter(Boolean).join(" · "),
              className: kind?.color,
              content: (
                <>
                  {!record && <Plus className="hidden size-3 opacity-0 group-hover:opacity-100 @lg:block" aria-hidden />}
                  {kind && <span className="max-w-full truncate text-[10px] font-medium @lg:text-xs">
                    <span className="@[46rem]:hidden">{kind.short}</span><span className="hidden @[46rem]:inline">{kind.label}</span>
                  </span>}
                  {record?.startsAt && <span className="hidden text-[10px] tabular-nums @[40rem]:block">{record.startsAt}–{record.endsAt}</span>}
                  {record?.note && <span className="absolute top-2 right-1.5 size-1 rounded-full bg-current" />}
                </>
              ),
            };
          }} />
        <ul className="flex flex-wrap gap-x-3 gap-y-2 text-xs">
          {kinds.map((key) => <li key={key} className={cn("rounded-md px-2 py-1", dayTypes[key].color)}>
            {dayTypes[key].label} · {counts[key]}
          </li>)}
        </ul>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Elegí un día para ver o editar el registro. Los turnos programados cuentan como trabajo solo al marcarlos como trabajados.
        </p>
      </div>
    </section>
  );
}

export function PersonnelWorkspace({ data, accessLink, accounts }: { data: PersonnelData; accessLink?: ReactNode; accounts?: ReactNode }) {
  const router = useRouter();
  const [editor, setEditor] = useState<Editor>();
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const { workers, selectedId, window: month } = data;
  const worker = workers.find((p) => p.id === selectedId);
  const visible = workers.filter((p) => [p.fullName, p.email, p.position].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  function edit(e: Editor) {
    setNotice("");
    setEditor(e);
  }
  function complete(message: string, id: string, targetMonth = month.month) {
    setNotice(message);
    setEditor(undefined);
    setQuery("");
    if (data.week && editor?.type === "day") return;
    if (data.week || id !== selectedId || month.month !== targetMonth) router.push(href(id, targetMonth));
  }
  return (
    <div className="space-y-5">
      <PageHeader title="Personal" subtitle="Organizá el trabajo del equipo y administrá los accesos de cada colaborador."
        actions={<>{accessLink}<Button onClick={() => edit({ type: "worker" })}><Plus />Nuevo colaborador</Button></>} />
      {accounts}
      {notice && <p role="status" className="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="size-4" />{notice}</p>}
      {worker && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Vista de personal" className="flex rounded-lg bg-muted p-1">
            <Link href={href(worker.id, month.month)} onClick={() => { setNotice(""); setQuery(""); }}
              aria-current={data.week ? undefined : "page"}
              className="rounded-md px-3 py-2 text-sm font-medium aria-[current=page]:bg-card aria-[current=page]:text-primary aria-[current=page]:shadow-sm">Ficha mensual</Link>
            <Link href={`/admin/personal?semana=${data.today}&persona=${worker.id}&mes=${month.month}`}
              onClick={() => { setNotice(""); setQuery(""); }}
              aria-current={data.week ? "page" : undefined}
              className="rounded-md px-3 py-2 text-sm font-medium aria-[current=page]:bg-card aria-[current=page]:text-primary aria-[current=page]:shadow-sm">Semana del equipo</Link>
          </nav>
          {data.week && <Input type="search" aria-label="Buscar colaboradores" placeholder="Filtrar por nombre o puesto"
            value={query} onChange={(e) => setQuery(e.target.value)} className="max-w-64" />}
        </div>
      )}
      {worker && data.week ? (
        <TeamWeek week={data.week} today={data.today} workers={visible} days={data.days}
          open={(worker, day, record) => edit({ type: "day", worker, day, record })} />
      ) : worker ? (
        <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[18rem_minmax(0,1fr)]">
          <aside className="min-w-0 overflow-hidden rounded-xl border bg-card">
            <div className="space-y-3 border-b p-4">
              <h2 className="flex items-center justify-between text-sm font-semibold">Colaboradores <span className="text-muted-foreground">{workers.length}</span></h2>
              <div className="relative">
                <Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" />
                <Input type="search" aria-label="Buscar colaboradores" placeholder="Nombre o puesto" value={query} onChange={(e) => setQuery(e.target.value)} className="pl-9" />
              </div>
            </div>
            <div className="flex max-h-[62dvh] gap-1 overflow-auto p-2 lg:flex-col">
              {visible.map((p) => (
                <Link key={p.id} href={href(p.id, month.month)} aria-current={p.id === selectedId ? "true" : undefined}
                  onClick={() => setNotice("")}
                  className={cn("min-w-40 space-y-1 rounded-lg border border-transparent p-3 text-sm hover:bg-muted lg:min-w-0",
                    selectedId === p.id && "border-primary/15 bg-primary/5")}>
                  <p className="truncate font-semibold">{p.fullName}</p>
                  <p className="truncate text-xs text-muted-foreground">{p.position}</p>
                  <span className={cn("inline-block rounded px-1.5 py-0.5 text-xs",
                    p.status !== "active" ? "bg-destructive/10 text-destructive" :
                      p.todayKind ? dayTypes[p.todayKind].color : "bg-muted text-muted-foreground")}>
                    {p.status !== "active" ? statusLabel[p.status] : "Hoy · " + (p.todayKind ? dayTypes[p.todayKind].label : "Sin registro")}
                  </span>
                </Link>
              ))}
              {!visible.length && <p className="p-3 text-sm text-muted-foreground">No hay coincidencias.</p>}
            </div>
          </aside>
          <Calendar worker={worker} data={data} edit={edit} />
        </div>
      ) : (
        <div className="flex flex-col items-center rounded-xl border bg-card px-6 py-16 text-center">
          <Users className="mb-4 size-8 text-primary" />
          <h2 className="text-lg font-semibold">Sumá al primer colaborador</h2>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">Creá su ficha para asignar permisos, programar turnos y registrar días trabajados, francos y vacaciones.</p>
          <Button variant="outline" className="mt-5" onClick={() => edit({ type: "worker" })}>Crear primera ficha</Button>
        </div>
      )}
      {editor && <PersonnelEditor editor={editor} today={data.today} close={() => setEditor(undefined)} complete={complete} />}
    </div>
  );
}
