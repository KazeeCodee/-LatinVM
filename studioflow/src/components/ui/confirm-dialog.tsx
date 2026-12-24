"use client";

import { useRef } from "react";
import { AlertDialog } from "radix-ui";
import { Button } from "./button";

export function ConfirmDialog({ message, label, cancel, confirm }: {
  message: string; label: string; cancel: () => void; confirm: () => void;
}) {
  const trigger = useRef<HTMLElement | null>(null);
  return (
    <AlertDialog.Root open onOpenChange={(open) => { if (!open) cancel(); }}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-[60] bg-slate-950/40 backdrop-blur-[2px]" />
        <AlertDialog.Content
          onOpenAutoFocus={() => { trigger.current = document.activeElement as HTMLElement; }}
          onCloseAutoFocus={(event) => { event.preventDefault(); trigger.current?.focus(); }}
          className="fixed top-1/2 left-1/2 z-[60] max-h-[94dvh] w-[min(92vw,26rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border bg-popover p-5 shadow-xl">
          <AlertDialog.Title className="text-lg font-semibold">{label}</AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-sm leading-relaxed text-muted-foreground">{message}</AlertDialog.Description>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <AlertDialog.Cancel asChild><Button type="button" variant="outline">Volver</Button></AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <Button type="button" variant="destructive" onClick={confirm}>{label}</Button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
