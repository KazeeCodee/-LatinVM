"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { hourCount } from "@/lib/quota-label";
import { FormFeedbackError } from "@/lib/form-action-state";
import { getRescheduleQuotaDelta } from "@/services/bookings/booking-penalty";
import { validateBookingWindow } from "@/services/bookings/booking-validation";
import { calculateBookingQuota } from "@/services/bookings/calculate-booking-quota";

type BookingHoursProps = {
  start?: string;
  end?: string;
  rate?: number;
  remaining?: number | null;
  previous?: { cost: number; refundable: boolean };
  disabled?: boolean;
};

function preview(start: string, end: string, rate: number, remaining: number, previous: BookingHoursProps["previous"]) {
  let durationHours: number;
  try {
    durationHours = validateBookingWindow(start, end).durationHours;
  } catch (error) {
    return <p>{error instanceof FormFeedbackError ? error.message : "Revisá la fecha y el horario."}</p>;
  }

  const cost = calculateBookingQuota({ durationHours, hourlyQuotaCost: rate });
  const delta = previous ? getRescheduleQuotaDelta({
    newQuotaConsumed: cost,
    oldQuotaConsumed: previous.cost,
    shouldRefund: previous.refundable,
  }).quotaRemainingDelta : -cost;
  const balance = remaining + delta;

  return (
    <>
      <p>Duración del turno · {hourCount(durationHours)}</p>
      <p>Consumo del plan · {hourCount(cost)}</p>
      {previous?.refundable && <p>Reintegro del turno anterior · {hourCount(previous.cost)}</p>}
      {balance < 0 ? (
        <p className="font-semibold text-destructive">Saldo insuficiente. {balance === -1 ? "Falta" : "Faltan"} {hourCount(-balance)}.</p>
      ) : (
        <p className="font-semibold">Saldo al confirmar · {hourCount(balance)}</p>
      )}
    </>
  );
}

export function BookingHoursFields({ start = "", end = "", rate, remaining, previous, disabled }: BookingHoursProps) {
  const [startsAt, setStartsAt] = useState(start);
  const [endsAt, setEndsAt] = useState(end);

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="startsAt">{previous ? "Nuevo inicio" : "Inicio"}</Label>
        <Input id="startsAt" name="startsAt" type="datetime-local" required disabled={disabled}
          defaultValue={start} onChange={(event) => setStartsAt(event.currentTarget.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="endsAt">{previous ? "Nuevo fin" : "Fin"}</Label>
        <Input id="endsAt" name="endsAt" type="datetime-local" required disabled={disabled}
          defaultValue={end} onChange={(event) => setEndsAt(event.currentTarget.value)} />
      </div>
      {!disabled && rate != null && remaining != null && startsAt && endsAt && (
        <div aria-live="polite" className="space-y-1 rounded-lg border bg-muted/40 p-4 text-sm tabular-nums md:col-span-2">
          {preview(startsAt, endsAt, rate, remaining, previous)}
        </div>
      )}
    </>
  );
}
