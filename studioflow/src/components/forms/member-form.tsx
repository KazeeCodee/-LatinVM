"use client";

import { PasswordInput } from "@/components/ui/password-input";
import { NativeSelect } from "@/components/ui/native-select";
import { quotaUnit } from "@/lib/quota-label";
import { ResourceForm } from "./resource-form";
import { createMemberAction } from "@/modules/members/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="fullName">Nombre y apellido</Label>
            <Input id="fullName" name="fullName" placeholder="Ana Pérez" required />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" placeholder="ana@correo.com" required />
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone">Teléfono</Label>
            <Input id="phone" name="phone" type="tel" placeholder="+54 11 ..." />
          </div>

          <h3 className="border-t pt-4 font-semibold md:col-span-2">Acceso y membresía</h3>
          <div className="space-y-2">
            <Label htmlFor="password">Contraseña inicial</Label>
            <PasswordInput id="password" name="password" minLength={8} placeholder="Mínimo 8 caracteres" required />
          </div>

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
