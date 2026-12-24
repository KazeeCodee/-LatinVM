import Link from "next/link";
import { Button } from "@/components/ui/button";

export function WorkspaceNotFound({ home }: { home: string }) {
  return (
    <section className="space-y-3 rounded-xl border bg-card p-6">
      <h1 className="text-xl font-semibold">No encontramos esta página</h1>
      <p className="text-sm text-muted-foreground">
        Revisá el enlace o abrí la sección desde el menú.
      </p>
      <Button asChild><Link href={home}>Volver al inicio</Link></Button>
    </section>
  );
}
