"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function RenewalsError({ retry }: { retry: () => void }) {
  return (
    <div className="rounded-xl border bg-card px-6 py-12 text-center">
      <AlertTriangle className="mx-auto size-6 text-destructive" aria-hidden="true" />
      <h1 className="mt-3 text-lg font-semibold">No pudimos cargar las renovaciones</h1>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">Reintentá la consulta para ver el estado actualizado.</p>
      <Button type="button" variant="outline" className="mt-5" onClick={() => retry()}>Reintentar</Button>
    </div>
  );
}
