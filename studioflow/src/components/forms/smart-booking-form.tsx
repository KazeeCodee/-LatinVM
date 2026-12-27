"use client";

import { NativeSelect } from "@/components/ui/native-select";
import { availableQuota, hourCount, hourlyRate } from "@/lib/quota-label";
import { calculateBookingQuota } from "@/services/bookings/calculate-booking-quota";
import { ActionForm } from "@/components/forms/action-form";
import { useEffect, useState } from "react";
import { formatStudioDateTimeInputValue, parseStudioDateTimeInput } from "@/lib/datetime";
import { addDays, format, getDay, parse } from "date-fns";
import { es } from "date-fns/locale";
import { CalendarIcon, Clock, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { createMemberBookingAction } from "@/modules/bookings/actions";

type AvailabilityRule = {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  isActive: boolean;
};

type SmartSpaceOption = {
  id: string;
  name: string;
  hourlyQuotaCost: number;
  minBookingHours: number;
  maxBookingHours: number;
  imageUrl: string | null;
  availabilityRules: AvailabilityRule[];
};

type SmartBookingFormProps = {
  spaceOptions: SmartSpaceOption[];
  preselectedSpaceId?: string;
  plan: { firstDay: string; lastDay: string; quotaRemaining: number };
};

function parseSelectedDate(dateStr: string) {
  return parse(dateStr, "yyyy-MM-dd", new Date());
}

export function SmartBookingForm({ spaceOptions, preselectedSpaceId, plan }: SmartBookingFormProps) {
  const [selectedSpaceId, setSelectedSpaceId] = useState<string>(preselectedSpaceId || "");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedStartTime, setSelectedStartTime] = useState<string>("");
  const [durationHours, setDurationHours] = useState<number>(0);
  const [startTimeOptions, setStartTimeOptions] = useState<string[]>([]);
  const [isLoadingTimes, setIsLoadingTimes] = useState(false);
  const [timesError, setTimesError] = useState<string | null>(null);
  const [availabilityRequestKey, setAvailabilityRequestKey] = useState(0);

  const [unavailableReason, setUnavailableReason] = useState<string | null>(null);
  const selectedSpace = spaceOptions.find((space) => space.id === selectedSpaceId);
  const canAfford = (space: SmartSpaceOption) =>
    calculateBookingQuota({ durationHours: space.minBookingHours, hourlyQuotaCost: space.hourlyQuotaCost }) <= plan.quotaRemaining;

  function refreshTimes() {
    setSelectedStartTime("");
    setStartTimeOptions([]);
    setTimesError(null);
    setIsLoadingTimes(true);
    setAvailabilityRequestKey((current) => current + 1);
  }

  async function submitBooking(data: FormData) {
    const result = await createMemberBookingAction(data);
    if (result?.status === "error") refreshTimes();
    return result;
  }

  function isDateAvailable(dateStr: string, rules: AvailabilityRule[]) {
    if (!dateStr) {
      return false;
    }

    const dayOfWeek = getDay(parseSelectedDate(dateStr));
    return rules.some((rule) => rule.isActive && rule.dayOfWeek === dayOfWeek);
  }

  const today = parseSelectedDate(formatStudioDateTimeInputValue(new Date()).slice(0, 10));
  const dateOptions = Array.from({ length: 30 }, (_, index) => addDays(today, index))
    .filter((date) => {
      const day = format(date, "yyyy-MM-dd");
      return day >= plan.firstDay && day <= plan.lastDay;
    });

  useEffect(() => {
    if (!selectedSpaceId || !selectedDate || !durationHours) {
      return;
    }

    const controller = new AbortController();
    const query = new URLSearchParams({
      date: selectedDate,
      durationHours: String(durationHours),
    });

    void fetch(`/api/member/spaces/${selectedSpaceId}/availability?${query}`, {
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("availability request failed");
        }

        const body = (await response.json()) as { startTimes?: unknown; reason?: unknown };
        if (!Array.isArray(body.startTimes) || !body.startTimes.every((time) => typeof time === "string")) {
          throw new Error("invalid availability response");
        }

        if (!controller.signal.aborted) {
          setUnavailableReason(typeof body.reason === "string" ? body.reason : null);
          setStartTimeOptions(body.startTimes);
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || (error instanceof DOMException && error.name === "AbortError")) {
          return;
        }

        setTimesError("No pudimos consultar los horarios disponibles.");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingTimes(false);
        }
      });

    return () => controller.abort();
  }, [availabilityRequestKey, durationHours, selectedDate, selectedSpaceId]);

  const quotaCost = selectedSpace
    ? calculateBookingQuota({ durationHours, hourlyQuotaCost: selectedSpace.hourlyQuotaCost })
    : 0;

  let startsAtStr = "";
  let endsAtStr = "";

  if (selectedDate && selectedStartTime && durationHours) {
    startsAtStr = selectedDate + "T" + selectedStartTime;
    const start = parseStudioDateTimeInput(startsAtStr);
    endsAtStr = formatStudioDateTimeInputValue(new Date(start.getTime() + durationHours * 3_600_000));
  }

  return (
    <Card className="overflow-hidden rounded-xl border-border/70 shadow-sm">
      <div className="grid md:grid-cols-[1fr_320px]">
        <div className="space-y-8 p-6 md:p-8">
          <div>
            <h3 className="text-xl font-semibold tracking-tight">Detalles de tu reserva</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Elegí el espacio, la fecha y la duración. Los horarios son de Buenos Aires.
            </p>
          </div>

          <p className="text-sm font-medium">
            {availableQuota(plan.quotaRemaining)} · Plan hasta el {plan.lastDay.split("-").reverse().join("/")}
          </p>

          <ActionForm action={submitBooking} className="space-y-6">
            <input type="hidden" name="startsAt" value={startsAtStr} />
            <input type="hidden" name="endsAt" value={endsAtStr} />

            <div className="space-y-3">
              <Label htmlFor="spaceId" className="text-sm font-semibold">
                1. ¿Qué espacio buscás?
              </Label>
              <div className="relative">
                <NativeSelect
                  id="spaceId"
                  name="spaceId"
                  value={selectedSpaceId}
                  onChange={(event) => {
                    setSelectedSpaceId(event.target.value);
                    setSelectedDate("");
                    setSelectedStartTime("");
                    setDurationHours(0);
                    setStartTimeOptions([]);
                    setTimesError(null);
                    setIsLoadingTimes(false);
                  }}
                  required
                >
                  <option value="" disabled>
                    Seleccioná un espacio...
                  </option>
                  {spaceOptions.map((space) => (
                    <option key={space.id} value={space.id} disabled={!canAfford(space)}>
                      {space.name} · {hourlyRate(space.hourlyQuotaCost)}{!canAfford(space) ? " · Horas insuficientes" : ""}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </div>

            {!dateOptions.length ? (
              <p role="status">Tu plan no está vigente en los próximos 30 días.</p>
            ) : !spaceOptions.some(canAfford) || (selectedSpace && !canAfford(selectedSpace)) ? (
              <p role="status">No tenés horas suficientes para la duración mínima. Consultá al equipo del estudio.</p>
            ) : selectedSpace && (
              <div className="animate-in space-y-3 fade-in slide-in-from-top-2">
                <Label htmlFor="date" className="text-sm font-semibold">
                  2. ¿Qué día querés ir?
                </Label>
                <div className="relative">
                  <NativeSelect
                    id="date"
                    value={selectedDate}
                    onChange={(event) => {
                      setSelectedDate(event.target.value);
                      setSelectedStartTime("");
                      setStartTimeOptions([]);
                      setTimesError(null);
                      setIsLoadingTimes(durationHours > 0);
                    }}
                    required
                  >
                    <option value="" disabled>
                      Elegí una fecha habilitada...
                    </option>
                    {dateOptions.map((date) => {
                      const dateStr = format(date, "yyyy-MM-dd");
                      const isAvail = isDateAvailable(dateStr, selectedSpace.availabilityRules);
                      const displayStr = capitalize(format(date, "EEEE d 'de' MMMM", { locale: es }));

                      return (
                        <option
                          key={dateStr}
                          value={dateStr}
                          disabled={!isAvail}
                          className={
                            isAvail
                              ? "py-1 font-medium text-foreground"
                              : "hidden text-muted-foreground/50 lg:block"
                          }
                        >
                          {displayStr} {isAvail ? "" : "(No disponible)"}
                        </option>
                      );
                    })}
                  </NativeSelect>
                </div>
              </div>
            )}

            {selectedSpace && selectedDate && (
              <div className="animate-in grid gap-5 fade-in slide-in-from-top-2 sm:grid-cols-2">
                <div className="space-y-3">
                  <Label htmlFor="duration" className="text-sm font-semibold">
                    3. Duración (horas)
                  </Label>
                  <NativeSelect
                    id="duration"
                    value={durationHours || ""}
                    onChange={(event) => {
                      const nextDuration = parseInt(event.target.value, 10);
                      setDurationHours(nextDuration);
                      setSelectedStartTime("");
                      setStartTimeOptions([]);
                      setTimesError(null);
                      setIsLoadingTimes(true);
                    }}
                    required
                  >
                    <option value="" disabled>
                      Seleccionar duración
                    </option>
                    {Array.from({
                      length: selectedSpace.maxBookingHours - selectedSpace.minBookingHours + 1,
                    }).map((_, index) => {
                      const hours = selectedSpace.minBookingHours + index;
                      const cost = calculateBookingQuota({ durationHours: hours, hourlyQuotaCost: selectedSpace.hourlyQuotaCost });
                      const insufficient = cost > plan.quotaRemaining;
                      return (
                        <option key={hours} value={hours} disabled={insufficient}>
                          {hourCount(hours)}
                          {cost !== hours ? " · " + hourCount(cost) + " del plan" : ""}
                          {insufficient ? " · Horas insuficientes" : ""}
                        </option>
                      );
                    })}
                  </NativeSelect>
                </div>

                <div className="space-y-3">
                  <Label htmlFor="startTime" className="text-sm font-semibold">
                    4. Horario de inicio
                  </Label>
                  <NativeSelect
                    id="startTime"
                    value={selectedStartTime}
                    onChange={(event) => setSelectedStartTime(event.target.value)}
                    disabled={!durationHours || isLoadingTimes || Boolean(timesError) || startTimeOptions.length === 0}
                    required
                  >
                    <option value="" disabled>
                      {isLoadingTimes ? "Consultando horarios..." : "Seleccionar hora"}
                    </option>
                    {startTimeOptions.map((time) => (
                      <option key={time} value={time}>
                        {time}
                      </option>
                    ))}
                  </NativeSelect>

                  <div aria-live="polite" className="min-h-5 text-xs text-muted-foreground">
                    {isLoadingTimes ? <p>Consultando horarios disponibles...</p> : null}
                    {!isLoadingTimes && durationHours > 0 && !timesError && startTimeOptions.length === 0 ? (
                      <p>{unavailableReason ?? "No quedan horarios disponibles para esta fecha y duración."}</p>
                    ) : null}
                    {timesError ? (
                      <div className="flex flex-wrap items-center gap-2 text-destructive">
                        <p>{timesError}</p>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={refreshTimes}
                        >
                          Reintentar
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            )}

            {durationHours > 0 && (
              <div aria-live="polite" className="space-y-2 rounded-xl border bg-muted/40 p-4 text-sm tabular-nums">
                <p className="flex justify-between gap-3">
                  Duración del turno <span>{hourCount(durationHours)}</span>
                </p>
                <p className="flex justify-between gap-3">
                  Consumo del plan <span>{hourCount(quotaCost)}</span>
                </p>
                <p className="flex justify-between gap-3 border-t pt-2 font-semibold">
                  Saldo al confirmar <span>{hourCount(plan.quotaRemaining - quotaCost)}</span>
                </p>
              </div>
            )}

            {startsAtStr && endsAtStr && (
              <div className="animate-in pt-4 fade-in zoom-in-95">
                <Button
                  type="submit"
                  size="lg"
                  className="h-12 w-full rounded-xl px-8 text-base sm:w-auto"
                >
                  Confirmar esta reserva
                </Button>
                <p className="mt-3 flex items-center text-xs text-muted-foreground">
                  <Clock className="mr-1.5 h-3.5 w-3.5" />
                  Este horario está disponible ahora y se validará nuevamente al confirmar.
                </p>
              </div>
            )}
          </ActionForm>
        </div>

        <div className="flex flex-col items-center justify-center border-t border-border/60 bg-muted/30 p-6 text-center md:border-l md:border-t-0 md:p-8">
          {selectedSpace ? (
            <div className="animate-in w-full max-w-[240px] space-y-4 fade-in">
              <div className="aspect-video w-full overflow-hidden rounded-2xl border border-border/60 bg-muted">
                {selectedSpace.imageUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={selectedSpace.imageUrl}
                    alt={selectedSpace.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center">
                    <Users className="h-8 w-8 text-muted-foreground/30" />
                  </div>
                )}
              </div>
              <div>
                <h4 className="text-lg font-semibold text-foreground">{selectedSpace.name}</h4>
                <div className="mt-2 flex items-center justify-center gap-2">
                  <div className="rounded-md bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">
                    {hourlyRate(selectedSpace.hourlyQuotaCost)}
                  </div>
                </div>
              </div>

            </div>
          ) : (
            <div className="w-full max-w-[200px] text-center opacity-60">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
                <CalendarIcon className="h-6 w-6 text-muted-foreground" />
              </div>
              <p className="text-sm font-medium text-foreground">
                {spaceOptions.some(canAfford) ? "Seleccioná un espacio en el formulario para empezar" : "Consultá tu saldo en Mi plan"}
              </p>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}
