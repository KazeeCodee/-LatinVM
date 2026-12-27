import { BackLink } from "@/components/layout/back-link";
import { redirect } from "next/navigation";
import { PlanForm } from "@/components/forms/plan-form";
import { canManagePlans } from "@/lib/permissions/guards";
import { requireStaffContext } from "@/modules/auth/queries";

export const metadata = { title: "Nuevo plan" };

export default async function NewPlanPage() {
  const { profile } = await requireStaffContext();

  if (!canManagePlans(profile)) {
    redirect("/admin");
  }

  return (
    <div className="space-y-6">
      <div>
        <BackLink href="/admin/plans" label="Planes" />
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Nuevo plan</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Definí la vigencia, las horas incluidas y las reglas para asignar este plan a futuros miembros.
        </p>
      </div>
      <PlanForm />
    </div>
  );
}
