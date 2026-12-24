"use client";

import { useState } from "react";
import Image from "next/image";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { SidebarNav } from "@/components/layout/sidebar-nav";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { AppRole } from "@/modules/auth/types";

export function DesktopSidebar({ role, permissions }: { role: AppRole; permissions?: readonly string[] | null }) {
  const [compact, setCompact] = useState(false);
  const Toggle = compact ? PanelLeftOpen : PanelLeftClose;
  const label = compact ? "Expandir menú" : "Contraer menú";

  return (
    <aside
      className={cn(
        "hidden min-h-0 shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:flex",
        compact ? "w-[72px]" : "w-56 xl:w-60",
      )}
    >
      <div className="flex h-16 shrink-0 items-center justify-center gap-2 border-b px-3">
        {!compact && (
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <span className="text-lg font-bold tracking-tight">LatinVM</span>
          </div>
        )}
        <Button
          variant="ghost"
          size="icon"
          title={label}
          aria-label={label}
          aria-expanded={!compact}
          aria-controls="menu-escritorio"
          className="text-muted-foreground"
          onClick={() => setCompact(!compact)}
        >
          <Toggle aria-hidden />
        </Button>
      </div>
      <div id="menu-escritorio" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4">
        <SidebarNav role={role} permissions={permissions} compact={compact} />
      </div>
      <a
        href="https://kazecode.com.ar"
        target="_blank"
        rel="noreferrer"
        aria-label="Desarrollado por KazeCode"
        className="flex shrink-0 items-center justify-center gap-2 border-t py-4 text-xs text-muted-foreground hover:text-foreground"
      >
        <Image src="/branding/kazecode-logo-round.png" alt="" width={22} height={22} />
        {!compact && <span>Desarrollado por <strong>KazeCode</strong></span>}
      </a>
    </aside>
  );
}
