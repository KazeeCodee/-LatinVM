"use client";

import { NativeSelect } from "@/components/ui/native-select";
import { ResourceForm } from "./resource-form";
import { useState } from "react";
import { createPlanAction } from "@/modules/plans/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type PlanFormValues = {
  name?: string;
  description?: string | null;
  status?: "draft" | "active" | "inactive" | "archived";
  durationType?: "weekly" | "monthly" | "custom";
  durationValue?: number;
  quotaAmount?: number;
  price?: string | null;
  cancellationPolicyHours?: number;
  maxBookingsPerDay?: number | null;
  maxBookingsPerWeek?: number | null;
};

type PlanFormProps = {
  action?: (formData: FormData) => void | Promise<void>;
  title?: string;
  submitLabel?: string;
  defaultValues?: PlanFormValues;
  showStatusField?: boolean;
  children?: React.ReactNode;
};

export function PlanForm({
  action,
  title = "Crear plan",
  submitLabel = "Guardar plan",
  defaultValues,
  showStatusField = true,
  children,
}: PlanFormProps) {
  const [duration, setDuration] = useState(defaultValues?.durationType ?? "monthly");
  const unit = { monthly: "meses", weekly: "semanas", custom: "días" }[duration];

  return (
    <Card className="rounded-xl border-border">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ResourceForm create={createPlanAction} update={action} submitLabel={submitLabel} className="grid gap-5 md:grid-cols-2">
          {children}

          <div className={showStatusField ? "space-y-2" : "space-y-2 md:col-span-2"}>
            <Label htmlFor="name">Nombre</Label>
            <Input
              id="name"
              name="name"
              placeholder="Plan Producción"
              defaultValue={defaultValues?.name ?? ""}
              required
            />
          </div>

          {showStatusField ? (
            <div className="space-y-2">
              <Label htmlFor="status">Estado</Label>
              <NativeSelect
                id="status"
                name="status"
                defaultValue={defaultValues?.status ?? "draft"}
              >
                <option value="draft">Borrador</option>
                <option value="active">Activo</option>
                <option value="inactive">Inactivo</option>
                <option value="archived">Archivado</option>
              </NativeSelect>
            </div>
          ) : null}

          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="description">Descripción</Label>
            <Textarea
              id="description"
              name="description"
              placeholder="Incluye horas mensuales y prioridad de agenda."
              defaultValue={defaultValues?.description ?? ""}
            />
          </div>

          <h3 className="border-t pt-4 font-semibold md:col-span-2">Vigencia y horas</h3>
          <div className="space-y-2">
            <Label htmlFor="durationType">Tipo de vigencia</Label>
            <NativeSelect
              id="durationType"
              name="durationType"
              value={duration}
              onChange={(event) => setDuration(event.target.value as typeof duration)}
            >
              <option value="monthly">Mensual</option>
              <option value="weekly">Semanal</option>
              <option value="custom">Personalizada (días)</option>
            </NativeSelect>
          </div>

          <div className="space-y-2">
            <Label htmlFor="durationValue">Duración en {unit}</Label>
            <Input
              id="durationValue"
              name="durationValue"
              type="number"
              min={1}
              defaultValue={defaultValues?.durationValue ?? 1}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="quotaAmount">Horas incluidas por ciclo</Label>
            <Input
              id="quotaAmount"
              name="quotaAmount"
              type="number"
              min={1}
              step={1}
              aria-describedby="plan-hours-help"
              defaultValue={defaultValues?.quotaAmount ?? 12}
              required
            />
            <p id="plan-hours-help" className="text-xs text-muted-foreground">
              Es el saldo de horas que recibe el miembro al activar o renovar el plan.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="price">Precio de referencia</Label>
            <Input
              id="price"
              name="price"
              type="number"
              min={0}
              step="0.01"
              placeholder="0.00"
              defaultValue={defaultValues?.price ?? ""}
            />
          </div>

          <h3 className="border-t pt-4 font-semibold md:col-span-2">Reglas de reserva</h3>
          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="cancellationPolicyHours">Anticipación para cancelar (horas)</Label>
            <Input
              id="cancellationPolicyHours"
              name="cancellationPolicyHours"
              type="number"
              min={0}
              defaultValue={defaultValues?.cancellationPolicyHours ?? 24}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="maxBookingsPerDay">Límite por día</Label>
            <Input
              id="maxBookingsPerDay"
              name="maxBookingsPerDay"
              type="number"
              min={1}
              placeholder="Opcional"
              defaultValue={defaultValues?.maxBookingsPerDay ?? ""}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="maxBookingsPerWeek">Límite por semana</Label>
            <Input
              id="maxBookingsPerWeek"
              name="maxBookingsPerWeek"
              type="number"
              min={1}
              placeholder="Opcional"
              defaultValue={defaultValues?.maxBookingsPerWeek ?? ""}
            />
          </div>
        </ResourceForm>
      </CardContent>
    </Card>
  );
}
