"use client";

import Form from "next/form";
import { usePathname, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import type { AppRole } from "@/modules/auth/types";

export function BookingSearch({ role }: { role: AppRole }) {
  const path = role === "member" ? "/member/bookings" : "/admin/bookings";
  const pathname = usePathname();
  const params = useSearchParams();
  const query = pathname === path ? params?.get("q") ?? "" : "";

  return (
    <Form role="search" action={path} className="relative min-w-0 flex-1 max-w-sm">
      <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        key={pathname + query}
        aria-label="Buscar reservas"
        name="q"
        type="search"
        defaultValue={query}
        maxLength={100}
        className="h-10 border-input/75 pl-9 focus:bg-card sm:h-9"
        placeholder="Buscar…" title={role === "member" ? "Buscar reservas por espacio" : "Buscar reservas"}
      />
    </Form>
  );
}
