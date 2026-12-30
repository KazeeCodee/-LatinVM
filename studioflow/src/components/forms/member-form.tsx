"use client";

import { PortalAccessFields } from "./member-form-access";
import { NativeSelect } from "@/components/ui/native-select";
import { quotaUnit } from "@/lib/quota-label";
import { ResourceForm } from "./resource-form";
import { createMemberAction } from "@/modules/members/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { listActivePlanOptions } from "@/modules/plans/queries";

type PlanOption = Awaited<ReturnType<typeof listActivePlanOptions>>[number];

type MemberFormProps = {
  planOptions: PlanOption[];
};

export function MemberForm({ planOptions }: MemberFormProps) {
  return (
    <Card className="rounded-xl border-border">
      <CardHeader>
        <CardTitle>Datos del miembro</CardTitle>
      </CardHeader>
      <CardContent>
        <ResourceForm create={createMemberAction} submitLabel="Crear miembro" className="grid gap-5 md:grid-cols-2">
          <PortalAccessFields area="member" />
          <h3 className="border-t pt-4 font-semibold md:col-span-2">Acceso de Creador y membresía</h3>
          <div className="space-y-2">
            <Label htmlFor="status">Estado</Label>
            <NativeSelect
              id="status"
              name="status"
              defaultValue="active"
            >
              <option value="active">Activo</option>
              <option value="inactive">Inactivo</option>
              <option value="suspended">Suspendido</option>
            </NativeSelect>
          </div>

          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="planId">Plan asignado</Label>
            <NativeSelect
              id="planId"
              name="planId"
              required
              defaultValue=""
            >
              <option value="" disabled>
                Seleccionar plan
              </option>
              {planOptions.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.name} · {plan.quotaAmount} {quotaUnit(plan.quotaAmount)}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="notes">Notas internas</Label>
            <Textarea id="notes" name="notes" placeholder="Observaciones del equipo" />
          </div>
        </ResourceForm>
      </CardContent>
    </Card>
  );
}
