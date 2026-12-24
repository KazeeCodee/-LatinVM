import { BackLink } from "@/components/layout/back-link";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MemberForm } from "@/components/forms/member-form";
import { canManageMembers, canManagePlans } from "@/lib/permissions/guards";
import { requireStaffContext } from "@/modules/auth/queries";
import { listActivePlanOptions } from "@/modules/plans/queries";

export const metadata = { title: "Nuevo miembro" };

export default async function NewMemberPage() {
  const { profile } = await requireStaffContext();

  if (!canManageMembers(profile)) {
    redirect("/admin");
  }

  const planOptions = await listActivePlanOptions();

  return (
    <div className="space-y-6">
      <div>
        <BackLink href="/admin/members" label="Miembros" />
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Nuevo miembro</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Creá el acceso inicial del miembro, asignale su plan y dejá configurado su ciclo inicial de cupos.
        </p>
      </div>
      {planOptions.length ? <MemberForm planOptions={planOptions} /> : (
        <p>Para dar de alta un miembro necesitás un plan activo. {canManagePlans(profile) && <Link className="underline" href="/admin/plans">Gestionar planes</Link>}</p>
      )}
    </div>
  );
}
