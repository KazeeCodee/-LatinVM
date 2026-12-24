"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Plus, SlidersHorizontal } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { bookingConfig } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import { monthWindow, weekWindow, shiftDay } from "@/lib/calendar";
import { CalendarFilters, type CalendarFiltersProps } from "./calendar-filters";
import { BookingsCalendar, type CalendarEvent, type View } from "./bookings-calendar";

type Props = {
  events: CalendarEvent[];
  filters: CalendarFiltersProps;
  range: { date: string; start: string; end: string };
  view: View;
  today: string;
  canCreate: boolean;
};

export function CalendarWorkspace({ events, range, view, filters, today, canCreate }: Props) {
  const router = useRouter();
  const [position, setPosition] = useState({ date: range.date, view });
  const [pending, startTransition] = useTransition();
  const count = [filters.selectedSpaceId, filters.selectedMemberId, filters.selectedStatus].filter(Boolean).length;
  const [filterOpen, setFilterOpen] = useState(false);
  const createParams = new URLSearchParams();
  if (filters.selectedSpaceId) createParams.set("spaceId", filters.selectedSpaceId);
  if (filters.selectedMemberId) createParams.set("memberId", filters.selectedMemberId);
  if (position.view === "day") createParams.set("date", position.date);

  function navigate(date: string, mode: View) {
    if (pending) return;
    const params = new URLSearchParams(window.location.search);
    params.set("date", date);
    params.set("view", mode);
    const url = "/admin/calendar?" + params;
    const period = mode === "day" ? { start: date, end: shiftDay(date, 1) }
      : mode === "week" ? weekWindow(date) : monthWindow(date.slice(0, 7));
    if (range.start <= period.start && period.end <= range.end) {
      setPosition({ date, view: mode });
      window.history.replaceState(null, "", url);
    } else {
      startTransition(() => router.replace(url, { scroll: false }));
    }
  }

  return (
    <div className="space-y-5" aria-busy={pending}>
      <PageHeader title="Agenda" subtitle="Hora de Buenos Aires"
        actions={<>
          <Button variant="outline" aria-expanded={filterOpen} aria-controls="agenda-filters" onClick={() => setFilterOpen((open) => !open)}>
            <SlidersHorizontal />Filtros{count > 0 && " · " + count}
          </Button>
          {canCreate && <Button asChild>
            <Link href={{ pathname: "/admin/bookings/new", query: Object.fromEntries(createParams) }}><Plus />Nueva reserva</Link>
          </Button>}
        </>} />
      <div id="agenda-filters" hidden={!filterOpen}>
        <CalendarFilters {...filters} {...position} />
      </div>
      {count > 0 && !filterOpen && <div className="flex flex-wrap items-center gap-2 text-sm">
        {filters.spaceOptions.find((s) => s.id === filters.selectedSpaceId)?.name}{" "}
        {filters.memberOptions.find((m) => m.id === filters.selectedMemberId)?.fullName}{" "}
        {filters.selectedStatus && bookingConfig[filters.selectedStatus].label}
        <Button size="sm" variant="outline" asChild>
          <Link href={{ pathname: "/admin/calendar", query: position }}>Limpiar filtros</Link>
        </Button>
      </div>}
      {pending && <p role="status" className="text-sm text-muted-foreground">Actualizando agenda…</p>}
      <BookingsCalendar events={events} today={today} {...position} navigate={navigate} />
    </div>
  );
}
