"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { addDays, format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { Check, ChevronLeft, ChevronRight, LoaderCircle, Minus, Plus } from "lucide-react";
import type { BookingSpace } from "@/components/bookings/booking-spaces";
import { ActionForm } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { maximumBookingHours, minimumBookingHours } from "@/lib/booking-duration";
import { formatStudioDateTimeInputValue, parseStudioDateTimeInput } from "@/lib/datetime";
import { availableQuota, hourCount } from "@/lib/quota-label";
import { createMemberBookingAction } from "@/modules/bookings/actions";
import { calculateBookingQuota } from "@/services/bookings/calculate-booking-quota";

export type BookingPlan = { firstDay: string; lastDay: string; quotaRemaining: number };

type BookingFormProps = {
  space: BookingSpace;
  plan: BookingPlan;
  saving: boolean;
  onSubmitting: () => void;
};

function bookingDays(space: BookingSpace, plan: BookingPlan, minimum: number) {
  const now = formatStudioDateTimeInputValue(new Date());
  const today = parseISO(now.slice(0, 10));
  return Array.from({ length: 30 }, (_, index) => {
    const day = addDays(today, index);
    const value = format(day, "yyyy-MM-dd");
    const enabled = space.availabilityRules.some((rule) => {
      if (!rule.isActive || rule.dayOfWeek !== day.getDay()) return false;
      // The server only offers sessions starting on the hour.
      const firstHour = Number(rule.startTime.slice(0, 2)) + Number(rule.startTime.slice(3, 5) !== "00");
      const earliest = index === 0 ? Math.max(firstHour, Number(now.slice(11, 13)) + 1) : firstHour;
      return earliest + minimum <= Number(rule.endTime.slice(0, 2));
    });
    return { day, value, enabled };
  }).filter(({ value }) => value >= plan.firstDay && value <= plan.lastDay);
}

export function SmartBookingForm({ space, plan, saving, onSubmitting }: BookingFormProps) {
  const minimum = minimumBookingHours(space.minBookingHours);
  const [days] = useState(() => bookingDays(space, plan, minimum));
  const [offset, setOffset] = useState(0);
  const [duration, setDuration] = useState(minimum);
  const [choice, setChoice] = useState("");
  const maximum = maximumBookingHours(space, plan.quotaRemaining);
  const week = days.slice(offset, offset + 7);
  const selected = week.find((day) => day.value === choice) ?? week.find((day) => day.enabled);

  function changeWeek(nextOffset: number) {
    setOffset(nextOffset);
    setChoice("");
  }

  if (space.maxBookingHours < minimum) {
    return <p role="status" className="text-sm">Este espacio no tiene turnos de {hourCount(minimum)} o más.</p>;
  }
  if (maximum < minimum) {
    const cost = calculateBookingQuota({ durationHours: minimum, hourlyQuotaCost: space.hourlyQuotaCost });
    return (
      <div className="space-y-3 text-sm">
        <p className="font-semibold">{availableQuota(plan.quotaRemaining)}</p>
        <p role="status">
          {cost === minimum
            ? `Necesitás al menos ${hourCount(minimum)} para reservar este espacio.`
            : `El turno mínimo de ${hourCount(minimum)} requiere ${hourCount(cost)} del plan.`}
        </p>
        <Button variant="outline" asChild><Link href="/member/plan">Ver mi plan</Link></Button>
      </div>
    );
  }
  if (!days.length || !days.some((day) => day.enabled)) {
    return <p role="status" className="text-sm">{!days.length ? "Tu plan no está vigente en los próximos 30 días." : "No hay días habilitados para este espacio dentro de la vigencia de tu plan."}</p>;
  }

  const firstDay = week[0].day;
  const lastDay = week[week.length - 1].day;
  const monthLabel = firstDay.getMonth() === lastDay.getMonth()
    ? format(firstDay, "MMMM yyyy", { locale: es })
    : `${format(firstDay, "MMM yyyy", { locale: es })} – ${format(lastDay, "MMM yyyy", { locale: es })}`;

  return (
    <div className="space-y-5">
      <fieldset className="min-w-0 space-y-4" disabled={saving}>
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold capitalize">{monthLabel}</h3>
            <div className="flex gap-1">
              <Button type="button" size="icon" variant="ghost" aria-label="Semana anterior" disabled={offset === 0}
                onClick={() => changeWeek(offset - 7)}><ChevronLeft /></Button>
              <Button type="button" size="icon" variant="ghost" aria-label="Siguiente semana" disabled={offset + 7 >= days.length}
                onClick={() => changeWeek(offset + 7)}><ChevronRight /></Button>
            </div>
          </div>
          <div role="group" aria-label="Día de la reserva" className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {week.map(({ day, value, enabled }) => (
              <button type="button" key={value} data-date={value} disabled={!enabled}
                aria-label={format(day, "EEEE d 'de' MMMM", { locale: es })}
                aria-pressed={value === selected?.value}
                onClick={() => setChoice(value)}
                className="flex min-h-15 flex-col items-center justify-center gap-0.5 rounded-lg border bg-field text-sm tabular-nums transition-colors enabled:hover:border-primary disabled:border-transparent disabled:bg-transparent disabled:opacity-40 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground">
                <span className="text-xs capitalize">{format(day, "EEE", { locale: es })}</span>
                <span className="text-base font-semibold">{format(day, "d")}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold">Duración</h3>
            {maximum < space.maxBookingHours && (
              <p className="text-xs text-muted-foreground">Tu saldo cubre hasta {hourCount(maximum)}</p>
            )}
          </div>
          <div className="flex items-center rounded-lg border bg-field">
            <Button type="button" variant="ghost" size="icon" aria-label="Restar una hora"
              disabled={duration <= minimum} onClick={() => setDuration(duration - 1)}><Minus /></Button>
            <span aria-live="polite" className="w-20 text-center text-sm font-semibold tabular-nums">{hourCount(duration)}</span>
            <Button type="button" variant="ghost" size="icon" aria-label="Sumar una hora"
              disabled={duration >= maximum} onClick={() => setDuration(duration + 1)}><Plus /></Button>
          </div>
        </div>
      </fieldset>

      {selected ? (
        <BookingTimes key={`${selected.value}-${duration}`} space={space} plan={plan} date={selected.value}
          duration={duration} onSubmitting={onSubmitting} />
      ) : (
        <p role="status" className="text-sm text-muted-foreground">No hay días habilitados esta semana.</p>
      )}
    </div>
  );
}

type Availability = { startTimes: string[]; reason?: string };

function BookingTimes({ space, plan, date, duration, onSubmitting }: Omit<BookingFormProps, "saving"> & {
  date: string;
  duration: number;
}) {
  const [startTime, setStartTime] = useState("");
  const confirmButton = useRef<HTMLButtonElement>(null);
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [failed, setFailed] = useState(false);
  const [request, setRequest] = useState(0);
  const cost = calculateBookingQuota({ durationHours: duration, hourlyQuotaCost: space.hourlyQuotaCost });
  const startsAt = startTime ? `${date}T${startTime}` : "";
  const endsAt = startsAt
    ? formatStudioDateTimeInputValue(new Date(parseStudioDateTimeInput(startsAt).getTime() + duration * 3_600_000))
    : "";

  useEffect(() => {
    if (startTime) confirmButton.current?.scrollIntoView?.({ block: "nearest" });
  }, [startTime]);

  function refreshTimes() {
    setStartTime("");
    setAvailability(null);
    setFailed(false);
    setRequest((current) => current + 1);
  }

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({ date, durationHours: String(duration) });
    void fetch(`/api/member/spaces/${space.id}/availability?${query}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("availability request failed");
        const body = await response.json() as Availability;
        if (!Array.isArray(body.startTimes) ||
          !body.startTimes.every((time) => typeof time === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time))) {
          throw new Error("invalid availability response");
        }
        if (!controller.signal.aborted) setAvailability(body);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [date, duration, space.id, request]);

  async function submitBooking(data: FormData) {
    if (!startsAt || !endsAt) return;
    onSubmitting();
    const result = await createMemberBookingAction(data);
    if (result?.status === "error") refreshTimes();
    return result;
  }

  return (
    <ActionForm action={submitBooking} className="space-y-5">
      <input type="hidden" name="spaceId" value={space.id} />
      <input type="hidden" name="startsAt" value={startsAt} />
      <input type="hidden" name="endsAt" value={endsAt} />

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-x-2">
          <h3 className="text-sm font-semibold">Hora de inicio</h3>
          <span className="text-xs text-muted-foreground">Hora de Buenos Aires</span>
        </div>
        <div aria-live="polite" className="text-sm">
          {failed ? (
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-destructive">No pudimos consultar los horarios disponibles.</p>
              <Button type="button" variant="outline" size="sm" onClick={refreshTimes}>Reintentar</Button>
            </div>
          ) : !availability ? (
            <p role="status" className="flex items-center gap-2 text-muted-foreground">
              <LoaderCircle aria-hidden className="size-4 motion-safe:animate-spin" /> Consultando horarios disponibles…
            </p>
          ) : availability.startTimes.length ? (
            <div role="group" aria-label="Horarios disponibles" className="grid grid-cols-4 gap-2">
              {availability.startTimes.map((time) => (
                <button type="button" key={time} aria-pressed={startTime === time}
                  onClick={() => setStartTime(time)}
                  className="min-h-10 rounded-lg border bg-field font-medium tabular-nums transition-colors hover:border-primary aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground">
                  {time}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground">
              {typeof availability.reason === "string" ? availability.reason : (duration > minimumBookingHours(space.minBookingHours)
                ? "No quedan horarios disponibles para esta duración. Probá otro día o un turno más corto."
                : "No quedan horarios disponibles para esta fecha. Probá otro día.")}
            </p>
          )}
        </div>
      </div>

      <div aria-live="polite" className="space-y-1.5 border-t pt-4 text-sm tabular-nums">
        <p className="mb-3 flex flex-wrap items-center gap-1.5 font-semibold text-primary">
          {startTime && <Check aria-hidden className="size-4" />}
          <span className="first-letter:uppercase">{format(parseISO(date), "EEEE d 'de' MMMM", { locale: es })}</span>
          {startTime && <span>· {startTime} – {endsAt.slice(11)}</span>}
        </p>
        <p className="flex justify-between gap-3 text-muted-foreground">
          Consumo del plan <span>{hourCount(cost)}</span>
        </p>
        <p className="flex justify-between gap-3 font-semibold">
          Saldo al confirmar <span>{hourCount(plan.quotaRemaining - cost)}</span>
        </p>
      </div>

      <Button ref={confirmButton} type="submit" size="lg" disabled={!startTime} className="w-full scroll-mb-4">Confirmar reserva</Button>
    </ActionForm>
  );
}
