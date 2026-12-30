"use client";

import { useId, useOptimistic, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUpRight, CalendarDays, CircleCheck, Clock3, Search, Users, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { SmartBookingForm, type BookingPlan } from "@/components/forms/smart-booking-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { maximumBookingHours, minimumBookingHours } from "@/lib/booking-duration";
import { availableQuota, hourCount, hourlyRate } from "@/lib/quota-label";
import type { listSmartBookingSpaceOptions } from "@/modules/bookings/queries";
import { weekdayOptions } from "@/modules/spaces/schema";
import { SpaceCover, SpaceGallery } from "./booking-space-media";

export type BookingSpace = Awaited<ReturnType<typeof listSmartBookingSpaceOptions>>[number];

const includedService = "Incluye técnica y operador";

type BookingSpacesProps = {
  spaces: BookingSpace[];
  preselectedSpaceId?: string;
  plan: BookingPlan | null;
  expired: boolean;
};

function spaceDuration(space: BookingSpace) {
  const minimum = minimumBookingHours(space.minBookingHours);
  return minimum >= space.maxBookingHours
    ? hourCount(minimum)
    : `${minimum} a ${space.maxBookingHours} h`;
}

function capacityLabel(capacity: number) {
  return `${capacity} ${capacity === 1 ? "persona" : "personas"}`;
}

function Capacity({ space }: { space: BookingSpace }) {
  return space.capacity ? (
    <span className="inline-flex items-center gap-1.5">
      <Users aria-hidden className="size-4" />
      {capacityLabel(space.capacity)}
    </span>
  ) : null;
}

function SpaceName({ name }: { name: string }) {
  const [location, ...formats] = name.split(" - ");
  const format = formats.join(" - ").trim();
  return (
    <span className="block wrap-anywhere">
      {format && (
        <span className="mb-1 block text-[11px] leading-tight font-semibold tracking-[0.14em] text-white/85 uppercase">
          {location}
        </span>
      )}
      <span className="block text-[22px] leading-tight font-semibold tracking-tight text-balance">
        {format || name}
      </span>
    </span>
  );
}

function OpeningHours({ space }: { space: BookingSpace }) {
  const groups: { first: string; last: string; hours: string }[] = [];
  for (const day of [...weekdayOptions.slice(1), weekdayOptions[0]]) {
    const hours = space.availabilityRules
      .filter((rule) => rule.isActive && rule.dayOfWeek === day.value)
      .map((rule) => `${rule.startTime.slice(0, 5)} – ${rule.endTime.slice(0, 5)}`)
      .join(" / ");
    const previous = groups.at(-1);
    if (previous?.hours === hours) previous.last = day.label;
    else groups.push({ first: day.label, last: day.label, hours });
  }

  return (
    <dl className="space-y-1 text-sm tabular-nums">
      {groups.filter((group) => group.hours).map(({ first, last, hours }) => (
        <div className="flex flex-wrap justify-between gap-x-3" key={first}>
          <dt className="text-muted-foreground">{first === last ? first : `${first} a ${last.toLowerCase()}`}</dt>
          <dd className="font-medium">{hours}</dd>
        </div>
      ))}
    </dl>
  );
}

function SpaceCard({ space, plan, planMessage, open, onOpenChange }: {
  space: BookingSpace;
  plan: BookingPlan | null;
  planMessage: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const bookingPanel = useRef<HTMLDivElement>(null);
  const detailsId = useId();
  // ActionForm runs the submission in a transition. Lock the whole dialog for its lifetime.
  const [saving, setSaving] = useOptimistic(false);
  const hasSchedule = space.availabilityRules.some((rule) => rule.isActive);
  const details = [
    includedService,
    space.capacity && capacityLabel(space.capacity),
    !hasSchedule && "Sin horarios",
  ].filter(Boolean).join(". ");

  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!saving) onOpenChange(next); }}>
      <Dialog.Trigger asChild>
        <button type="button" aria-label={`Ver espacio ${space.name}`} aria-describedby={detailsId}
          className="group relative isolate grid min-w-0 grid-cols-1 overflow-hidden rounded-2xl bg-slate-900 text-left text-white shadow-sm transition-shadow before:col-start-1 before:row-start-1 before:aspect-[5/4] before:w-full hover:shadow-lg focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background">
          <SpaceCover space={space} />
          <span id={detailsId} className="sr-only">{details}.</span>
          <span className="relative col-start-1 row-start-1 mt-16 self-end bg-linear-to-b from-transparent via-slate-950/60 via-[4rem] to-slate-950/95 px-5 pt-16 pb-4">
            <SpaceName name={space.name} />
            <span className="mt-2 flex items-center justify-between gap-2">
              <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-[13px] leading-snug font-medium text-white/95">
                <span className="inline-flex items-center gap-1.5 text-balance">
                  <CircleCheck aria-hidden className="size-4 shrink-0" /> {includedService}
                </span>
                <Capacity space={space} />
                {!hasSchedule && <span>Sin horarios</span>}
              </span>
              <span className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-white/30 bg-white/10 px-3 text-[13px] font-semibold backdrop-blur-md transition-colors group-hover:bg-white group-hover:text-slate-950 group-focus-visible:bg-white group-focus-visible:text-slate-950">
                Ver espacio <ArrowUpRight aria-hidden className="size-4" />
              </span>
            </span>
          </span>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-[3px]" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[96dvh] w-full max-w-[62rem] flex-col overflow-hidden rounded-t-2xl bg-popover text-popover-foreground shadow-xl sm:inset-auto sm:top-1/2 sm:left-1/2 sm:max-h-[92dvh] sm:w-[94vw] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl">
          <div className="flex items-center justify-between gap-3 border-b px-4 py-3 sm:px-6">
            <Dialog.Title className="text-lg leading-tight font-semibold tracking-tight wrap-anywhere sm:text-xl">
              {space.name}
            </Dialog.Title>
            <Dialog.Description className="sr-only">Detalles del espacio y reserva de turnos</Dialog.Description>
            <Dialog.Close asChild>
              <Button type="button" size="icon" variant="ghost" aria-label="Cerrar" disabled={saving}><X /></Button>
            </Dialog.Close>
          </div>
          <div className="min-h-0 overflow-y-auto overscroll-contain">
            <div className="grid md:grid-cols-[minmax(0,1fr)_minmax(23rem,1fr)]">
              <div className="min-w-0 space-y-4 p-4 sm:p-6">
                <SpaceGallery space={space} />
                <div className="space-y-1.5 text-sm">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-medium">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock3 aria-hidden className="size-4" /> Turnos de {spaceDuration(space)}
                    </span>
                    <Capacity space={space} />
                    {plan && hasSchedule && maximumBookingHours(space, plan.quotaRemaining) >= minimumBookingHours(space.minBookingHours) && (
                      <button type="button" className="ml-auto flex min-h-8 items-center gap-1 font-semibold text-primary md:hidden"
                        onClick={() => {
                          bookingPanel.current?.focus({ preventScroll: true });
                          bookingPanel.current?.scrollIntoView({ block: "start" });
                        }}>
                        Ver turnos <ArrowDown aria-hidden className="size-4" />
                      </button>
                    )}
                  </div>
                  <p className="text-muted-foreground">{includedService}</p>
                  {space.hourlyQuotaCost > 1 && (
                    <p className="text-muted-foreground">{hourlyRate(space.hourlyQuotaCost)}</p>
                  )}
                </div>
                {space.description && (
                  <p className="text-sm leading-relaxed wrap-anywhere whitespace-pre-line">{space.description}</p>
                )}
                {hasSchedule && (
                  <div className="space-y-2 border-t pt-4">
                    <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                      <CalendarDays aria-hidden className="size-4" /> Horarios del espacio
                    </h3>
                    <OpeningHours space={space} />
                  </div>
                )}
              </div>
              <div ref={bookingPanel} tabIndex={-1} className="min-w-0 border-t bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] outline-none sm:p-6 md:border-t-0 md:border-l">
                {plan && hasSchedule ? (
                  <SmartBookingForm space={space} plan={plan} saving={saving} onSubmitting={() => setSaving(true)} />
                ) : (
                  <div className="space-y-3 text-sm">
                    <p role="status">{!hasSchedule ? "Este espacio todavía no tiene horarios habilitados." : planMessage}</p>
                    {!plan && <Button variant="outline" asChild><Link href="/member/plan">Ver mi plan</Link></Button>}
                  </div>
                )}
              </div>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function searchText(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

export function BookingSpaces({ spaces, preselectedSpaceId, plan, expired }: BookingSpacesProps) {
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState(preselectedSpaceId);
  const term = searchText(query);
  const results = spaces.filter((space) => searchText(`${space.name} ${space.description ?? ""}`).includes(term));
  const planMessage = `${expired ? "Tu plan venció." : "No tenés un plan activo."} Podés explorar los espacios y consultar al estudio para reservar.`;

  function showSpace(id?: string) {
    setOpenId(id);
    if (!id && preselectedSpaceId) {
      const url = new URL(window.location.href);
      url.searchParams.delete("spaceId");
      window.history.replaceState(null, "", url);
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight sm:text-[26px]">Reservá un espacio</h1>
          {plan ? (
            <Link href="/member/plan" className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground hover:underline">
              <span className="inline-flex items-center gap-1.5 font-medium text-primary">
                <Clock3 className="size-4" aria-hidden />{availableQuota(plan.quotaRemaining)}
              </span>
              <span>Hasta el {plan.lastDay.split("-").reverse().join("/")}</span>
            </Link>
          ) : (
            <p className="max-w-xl text-sm text-muted-foreground">
              {planMessage} <Link className="font-medium text-primary hover:underline" href="/member/plan">Ver mi plan</Link>
            </p>
          )}
        </div>
        {spaces.length > 1 && (
          <div className="relative w-full sm:w-72">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input type="search" value={query} onChange={(event) => setQuery(event.target.value)}
              aria-label="Buscar espacios" placeholder={`Buscar entre ${spaces.length} espacios`} className="bg-card pl-9" />
          </div>
        )}
      </header>

      {preselectedSpaceId && !spaces.some((space) => space.id === preselectedSpaceId) && (
        <p role="status" className="text-sm">El espacio del enlace ya no está disponible.</p>
      )}
      {results.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 xl:gap-5">
          {results.map((space) => (
            <SpaceCard key={space.id} space={space} plan={plan} planMessage={planMessage}
              open={openId === space.id} onOpenChange={(open) => showSpace(open ? space.id : undefined)} />
          ))}
        </div>
      ) : (
        <div className="space-y-3 rounded-xl border bg-card p-8 text-center text-sm">
          <p role="status">{spaces.length ? "No encontramos espacios con esa búsqueda." : "Por ahora no hay espacios disponibles para reservar."}</p>
          {spaces.length > 0 && <Button variant="outline" onClick={() => setQuery("")}>Mostrar todos</Button>}
        </div>
      )}
    </div>
  );
}
