"use client";

import { Button } from "@/components/ui/button";

export function WorkspaceError({ retry }: { retry: () => void }) {
  return (
    <section role="alert" className="space-y-3 rounded-xl border bg-card p-6">
      <h1 className="text-xl font-semibold">No pudimos cargar esta sección</h1>
      <p className="text-sm text-muted-foreground">
        Revisá tu conexión y volvé a intentarlo. También podés abrir otra sección desde el menú.
      </p>
      <Button onClick={() => retry()}>Volver a intentar</Button>
    </section>
  );
}
