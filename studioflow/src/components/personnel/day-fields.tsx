"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { daysInRange, dayTypes, kinds, weekdays, type DayKind } from "@/modules/personnel/calendar";
import type { WorkDay } from "@/modules/personnel/queries";
import { cn } from "@/lib/utils";

export function DayFields({ profileId, day, record, today }: {
  profileId: string; day: string; record?: WorkDay; today: string;
}) {
  const [start, setStart] = useState(day);
  const [end, setEnd] = useState(day);
  const [kind, setKind] = useState<DayKind>(record?.kind ?? (day > today ? "scheduled" : "worked"));
  const [selected, setSelected] = useState(weekdays.map((_, i) => i));
  const range = end > start;
  const validRange = range && Date.parse(end) - Date.parse(start) <= 365 * 86400000;
  const days = validRange ? daysInRange(start, end, selected).length : 0;
  return (
    <>
      <input type="hidden" name="profileId" value={profileId} />
      <input type="hidden" name="version" value={record?.version ?? ""} />
      <div className="grid gap-4 text-sm font-medium sm:grid-cols-2 [&_input]:mt-1.5">
        <label>Desde
          <Input type="date" name="start" required value={start} readOnly={!!record}
            onChange={(e) => {
              const value = e.target.value;
              setStart(value);
              if (end === start || end < value) setEnd(value);
              if (value > today && (kind === "worked" || kind === "absent")) setKind("scheduled");
            }} />
        </label>
        <label>Hasta inclusive
          <Input type="date" name="end" required value={end} min={start} readOnly={!!record} onChange={(e) => setEnd(e.target.value)} />
        </label>
        {range ? (
          <fieldset className="sm:col-span-2">
            <legend>Repetir en estos días</legend>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {weekdays.map((label, i) => (
                <label key={label} className="relative">
                  <input type="checkbox" name="weekdays" value={i} checked={selected.includes(i)} className="peer sr-only"
                    onChange={(e) => setSelected(e.target.checked ? [...selected, i] : selected.filter((n) => n !== i))} />
                  <span className="flex size-9 cursor-pointer items-center justify-center rounded-lg border peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:ring-2">{label}</span>
                </label>
              ))}
            </div>
            <p className="mt-2 text-sm font-normal text-muted-foreground" aria-live="polite">
              {validRange ? `${days} días seleccionados` : "Seleccioná un período de hasta 366 días."}
            </p>
          </fieldset>
        ) : weekdays.map((day, i) => <input type="hidden" name="weekdays" value={i} key={day} />)}
        <fieldset className="sm:col-span-2">
          <legend>Tipo de jornada</legend>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {kinds.map((key) => (
              <label key={key} className="relative">
                <input type="radio" name="kind" value={key} checked={kind === key} onChange={() => setKind(key)}
                  className="peer sr-only" />
                <span className={cn("flex h-10 cursor-pointer items-center justify-center rounded-lg border text-xs peer-focus-visible:ring-2", kind === key && "border-primary " + dayTypes[key].color)}>
                  {dayTypes[key].label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {(kind === "scheduled" || kind === "worked") && (
          <>
            <label>Entrada (opcional)<Input type="time" name="startsAt" defaultValue={record?.startsAt ?? ""} /></label>
            <label>Salida (opcional)<Input type="time" name="endsAt" defaultValue={record?.endsAt ?? ""} /></label>
          </>
        )}
        <label className="sm:col-span-2">Nota interna (opcional)
          <Textarea name="note" maxLength={500} className="mt-1.5" defaultValue={record?.note} placeholder="Detalles de la jornada" />
        </label>
        {!record && (
          <label className="flex items-center gap-2 text-sm font-normal sm:col-span-2">
            <input type="checkbox" name="replace" value="yes" className="size-4 accent-primary" />
            Reemplazar los registros existentes en las fechas elegidas
          </label>
        )}
      </div>
    </>
  );
}
