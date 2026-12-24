"use client";

import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  availabilityRulesSchema,
  defaultAvailabilityRules,
  weekdayOptions,
} from "@/modules/spaces/schema";

export type AvailabilityRuleValue = {
  dayOfWeek: number;
  isActive: boolean;
  startTime: string;
  endTime: string;
};

type EditableAvailabilityRule = AvailabilityRuleValue & { key: string };

type WeeklyAvailabilityEditorProps = {
  initialRules?: AvailabilityRuleValue[];
};

function normalizeRules(initialRules: AvailabilityRuleValue[] | undefined) {
  const source = initialRules === undefined ? defaultAvailabilityRules : initialRules;

  return source
    .filter((rule) => rule.isActive)
    .map((rule, index) => ({
      ...rule,
      isActive: true,
      startTime: rule.startTime.slice(0, 5),
      endTime: rule.endTime.slice(0, 5),
      key: "availability-initial-" + index,
    }));
}

function minutesToTime(minutes: number) {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${hour.toString().padStart(2, "0")}:${minute.toString().padStart(2, "0")}`;
}

function timeToMinutes(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

function createAvailableRange(dayOfWeek: number, ranges: EditableAvailabilityRule[]) {
  let index = 0;
  while (ranges.some((rule) => rule.key === "availability-added-" + index)) index++;
  const occupied = ranges
    .filter((rule) => rule.dayOfWeek === dayOfWeek)
    .map((rule) => ({ start: timeToMinutes(rule.startTime), end: timeToMinutes(rule.endTime) }));
  const preferredHours = [
    ...Array.from({ length: 14 }, (_, index) => index + 9),
    ...Array.from({ length: 9 }, (_, index) => index),
  ];
  const availableHour = preferredHours.find((hour) => {
    const start = hour * 60;
    const end = start + 60;
    return end <= 23 * 60 && !occupied.some((range) => start < range.end && end > range.start);
  });
  const startMinutes = (availableHour ?? 9) * 60;

  return {
    key: "availability-added-" + index,
    dayOfWeek,
    isActive: true,
    startTime: minutesToTime(startMinutes),
    endTime: minutesToTime(startMinutes + 60),
  };
}

function createDefaultRange(dayOfWeek: number): EditableAvailabilityRule {
  return {
    key: "availability-default-" + dayOfWeek,
    dayOfWeek,
    isActive: true,
    startTime: "09:00",
    endTime: "18:00",
  };
}

export function WeeklyAvailabilityEditor({ initialRules }: WeeklyAvailabilityEditorProps) {
  const [rules, setRules] = useState<EditableAvailabilityRule[]>(() => normalizeRules(initialRules));
  const serializedRules = useMemo(
    () =>
      rules
        .filter((rule) => rule.isActive)
        .map((rule) => ({
          dayOfWeek: rule.dayOfWeek,
          isActive: rule.isActive,
          startTime: rule.startTime,
          endTime: rule.endTime,
        }))
        .sort(
          (first, second) =>
            first.dayOfWeek - second.dayOfWeek || first.startTime.localeCompare(second.startTime),
        ),
    [rules],
  );
  const validation = availabilityRulesSchema.safeParse(serializedRules);
  const errorMessages = validation.success
    ? []
    : [...new Set(validation.error.issues.map((issue) => issue.message))];

  function toggleDay(dayOfWeek: number, enabled: boolean) {
    setRules((current) => {
      if (enabled && !current.some((rule) => rule.dayOfWeek === dayOfWeek)) {
        return [...current, createDefaultRange(dayOfWeek)];
      }
      // Preserve all draft ranges until the user saves, even after toggling a day off.
      return current.map((rule) => rule.dayOfWeek === dayOfWeek ? { ...rule, isActive: enabled } : rule);
    });
  }

  function addRange(dayOfWeek: number) {
    setRules((current) => [...current, createAvailableRange(dayOfWeek, current)]);
  }

  function updateRange(key: string, field: "startTime" | "endTime", value: string) {
    setRules((current) =>
      current.map((rule) => (rule.key === key ? { ...rule, [field]: value } : rule)),
    );
  }

  function removeRange(key: string) {
    setRules((current) => current.filter((rule) => rule.key !== key));
  }

  return (
    <div className="space-y-4">
      <input
        data-testid="availability-rules-input"
        type="hidden"
        name="availabilityRules"
        value={JSON.stringify(serializedRules)}
      />
      <input
        data-testid="availability-validity"
        className="sr-only"
        aria-label="Validez de los horarios semanales"
        tabIndex={-1}
        required
        value={validation.success ? "valid" : ""}
        onChange={() => undefined}
      />

      {errorMessages.length > 0 ? (
        <div role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {errorMessages.join(" ")}
        </div>
      ) : null}

      <div className="@container divide-y overflow-hidden rounded-xl border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-muted/60 px-4 py-3 text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">Semana habitual</span>
          <span role="status" className="tabular-nums">
            {new Set(serializedRules.map((rule) => rule.dayOfWeek)).size} de 7 días abiertos
          </span>
        </div>
        {weekdayOptions.map((day) => {
          const dayRules = rules
            .filter((rule) => rule.dayOfWeek === day.value && rule.isActive)
            .sort((first, second) => first.startTime.localeCompare(second.startTime));
          const isOpen = dayRules.length > 0;

          return (
            <section key={day.value} aria-labelledby={`day-${day.value}`}
              className="grid items-start gap-3 p-3 @md:p-4 @2xl:grid-cols-[10rem_minmax(0,1fr)_auto]">
              <label className="flex min-h-10 cursor-pointer items-center gap-3 @2xl:mt-4">
                <Switch id={`day-${day.value}-enabled`} aria-label={`${day.label} abierto`}
                  checked={isOpen} onChange={(event) => toggleDay(day.value, event.target.checked)} />
                <span>
                  <span id={`day-${day.value}`} className="block text-sm font-semibold">{day.label}</span>
                  <span className="block text-xs text-muted-foreground">
                    {isOpen ? `${dayRules.length} horario${dayRules.length === 1 ? "" : "s"}` : "Cerrado"}
                  </span>
                </span>
              </label>
              {isOpen ? (
                <>
                  <div className="min-w-0 space-y-3">
                    {dayRules.map((rule, index) => (
                      <div key={rule.key} data-testid={`availability-range-${day.value}`}
                        className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-1.5 @sm:gap-3">
                        {(["startTime", "endTime"] as const).map((field) => {
                          const label = field === "startTime" ? "Desde" : "Hasta";
                          return (
                            <div key={field} className="min-w-0 space-y-1.5">
                              <Label htmlFor={rule.key + "-" + field} className="text-xs text-muted-foreground">{label}</Label>
                              <Input id={rule.key + "-" + field} type="time" step={3600} value={rule[field]}
                                className="px-1 text-sm tabular-nums @sm:px-3"
                                aria-label={`${day.label} horario ${index + 1} ${label.toLowerCase()}`}
                                onChange={(event) => updateRange(rule.key, field, event.target.value)} />
                            </div>
                          );
                        })}
                        <Button type="button" variant="ghost" size="icon"
                          onClick={() => removeRange(rule.key)}
                          aria-label={`Eliminar horario ${index + 1} de ${day.label}`}
                          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
                          <Trash2 />
                        </Button>
                      </div>
                    ))}
                  </div>
                  <Button type="button" variant="outline" size="sm"
                    onClick={() => addRange(day.value)} aria-label={`Agregar horario para ${day.label}`}
                    className="justify-self-start @2xl:mt-[22px]">
                    <Plus />Agregar horario
                  </Button>
                </>
              ) : (
                <p className="text-xs text-muted-foreground @2xl:col-span-2 @2xl:pt-7">
                  {day.label} está cerrado. Activalo para habilitar reservas.
                </p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
