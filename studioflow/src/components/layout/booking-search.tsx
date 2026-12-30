"use client";

import Form from "next/form";
import { usePathname, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { bookingFilter } from "@/components/bookings/booking-filter";
import { Input } from "@/components/ui/input";
import { canManageDeliveries, recordingView } from "@/modules/deliveries/domain";
import type { AppRole } from "@/modules/auth/types";

export function BookingSearch({ role }: { role: AppRole }) {
  const pathname = usePathname();
  const recordings = pathname === "/admin/grabaciones" && canManageDeliveries(role);
  const path = recordings ? "/admin/grabaciones" : role === "member" ? "/member/bookings" : "/admin/bookings";
  const params = useSearchParams();
  const query = pathname === path ? params?.get("q") ?? "" : "";
  const filter = bookingFilter(role, pathname === path && !recordings ? params?.get("entregas") : null);

  return (
    <Form role="search" action={path} className="relative min-w-0 flex-1 max-w-sm">
      {filter !== "all" && <input type="hidden" name="entregas" value={filter} />}
      {recordings && <input type="hidden" name="estado" value={recordingView(params?.get("estado"))} />}
      <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        key={pathname + query}
        aria-label={recordings ? "Buscar grabaciones" : "Buscar reservas"}
        name="q"
        type="search"
        defaultValue={query}
        maxLength={100}
        className="h-10 border-input/75 pl-9 focus:bg-card sm:h-9"
        placeholder={role === "member" && pathname === "/member/bookings/new" ? "Reservas" : "Buscar…"}
        title={recordings ? "Buscar por cliente, correo o espacio" : role === "member" ? "Buscar reservas por espacio" : "Buscar reservas"}
      />
    </Form>
  );
}
