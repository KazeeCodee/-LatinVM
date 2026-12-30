"use client";

import { useState } from "react";
import { Dialog } from "radix-ui";
import { Menu, X } from "lucide-react";
import { SidebarNav, type NavAccess } from "@/components/layout/sidebar-nav";
import { Button } from "@/components/ui/button";

export function MobileNav(access: NavAccess) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button variant="ghost" size="icon" className="shrink-0 lg:hidden" aria-label="Abrir menú">
          <Menu />
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-950/40 backdrop-blur-[2px]" />
        <Dialog.Content
          className="fixed inset-y-0 left-0 z-50 w-[min(86vw,20rem)] flex h-dvh flex-col bg-sidebar px-4 shadow-xl"
          aria-describedby={undefined}
        >
          <div className="flex shrink-0 items-center justify-between border-b py-3">
            <Dialog.Title className="font-bold">LatinVM</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Cerrar menú"><X /></Button>
            </Dialog.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-4">
            <SidebarNav {...access} onNavigate={() => setOpen(false)} />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
