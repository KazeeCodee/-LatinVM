import { BackLink } from "@/components/layout/back-link";
import { redirect } from "next/navigation";
import { SpaceForm } from "@/components/forms/space-form";
import { canManageSpaces } from "@/lib/permissions/guards";
import { requireStaffContext } from "@/modules/auth/queries";

export const metadata = { title: "Nuevo espacio" };

export default async function NewSpacePage() {
  const { profile } = await requireStaffContext();

  if (!canManageSpaces(profile)) {
    redirect("/admin");
  }

  return (
    <div className="space-y-6">
      <div>
        <BackLink href="/admin/spaces" label="Espacios" />
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Nuevo espacio</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Configurá disponibilidad semanal, horas que se descuentan del plan y límites de reserva.
        </p>
      </div>
      <SpaceForm />
    </div>
  );
}
