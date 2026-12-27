import { PlanStatusBadge } from "@/components/ui/status-badge";
import { formatDuration } from "@/modules/plans/format-duration";
import { PageHeader } from "@/components/layout/page-header";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import { AdminResourceRow } from "@/components/admin/admin-resource-row";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { canManagePlans } from "@/lib/permissions/guards";
import { requireStaffContext } from "@/modules/auth/queries";
import { listPlans } from "@/modules/plans/queries";

export const metadata = { title: "Planes" };

export default async function PlansPage() {
  const { profile } = await requireStaffContext();

  if (!canManagePlans(profile)) {
    redirect("/admin");
  }

  const items = await listPlans();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Planes"
        actions={
          <Button asChild>
            <Link href="/admin/plans/new">
              <Plus aria-hidden />
              Nuevo plan
            </Link>
          </Button>
        }
      />

      <Card className="rounded-xl border-border">
        <CardHeader>
          <CardTitle>Listado actual</CardTitle>
        </CardHeader>
        <CardContent>
          <Table className="records">
            <TableHeader>
              <TableRow>
                <TableHead>Plan</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Vigencia</TableHead>
                <TableHead>Horas por ciclo</TableHead>
                <TableHead>Cancelación</TableHead>
                <TableHead className="text-right">Acción</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-muted-foreground">
                    Todavía no hay planes creados.
                  </TableCell>
                </TableRow>
              ) : (
                items.map((plan) => (
                  <AdminResourceRow
                    key={plan.id}
                    href={`/admin/plans/${plan.id}`}
                    label={plan.name}
                  >
                    <TableCell data-label="Plan">
                      <div>
                        <p className="font-medium">{plan.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {plan.description ?? "Sin descripción"}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell data-label="Estado"><PlanStatusBadge status={plan.status} /></TableCell>
                    <TableCell data-label="Vigencia">
                      {formatDuration(plan.durationType, plan.durationValue)}
                    </TableCell>
                    <TableCell data-label="Horas por ciclo">{plan.quotaAmount}</TableCell>
                    <TableCell data-label="Cancelación">{plan.cancellationPolicyHours}h</TableCell>
                  </AdminResourceRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
