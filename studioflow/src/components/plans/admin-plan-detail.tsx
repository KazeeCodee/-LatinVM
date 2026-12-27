import { NativeSelect } from "@/components/ui/native-select";
import { ActionForm } from "@/components/forms/action-form";
import { PlanStatusBadge } from "@/components/ui/status-badge";
import { formatDuration } from "@/modules/plans/format-duration";
import { formatStudioDateTime } from "@/lib/datetime";
import { deletePlanAction, updatePlanAction, updatePlanStatusAction } from "@/modules/plans/actions";
import type { getPlanDetail } from "@/modules/plans/queries";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { PlanForm } from "@/components/forms/plan-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

type PlanDetail = Awaited<ReturnType<typeof getPlanDetail>>;

type AdminPlanDetailProps = {
  plan: PlanDetail;
};

export function AdminPlanDetail({ plan }: AdminPlanDetailProps) {
  return (
    <div className="space-y-6">
      <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <Card className="rounded-xl border-border">
          <CardHeader>
            <CardTitle>Resumen del plan</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-border/70 bg-background p-4">
              <p className="text-xs font-medium text-muted-foreground">Estado</p>
              <p className="mt-2 text-xl font-semibold"><PlanStatusBadge status={plan.status} /></p>
            </div>
            <div className="rounded-2xl border border-border/70 bg-background p-4">
              <p className="text-xs font-medium text-muted-foreground">Horas por ciclo</p>
              <p className="mt-2 text-xl font-semibold">{plan.quotaAmount}</p>
            </div>
            <div className="rounded-2xl border border-border/70 bg-background p-4">
              <p className="text-xs font-medium text-muted-foreground">Vigencia</p>
              <p className="mt-2 text-xl font-semibold">
                {formatDuration(plan.durationType, plan.durationValue)}
              </p>
            </div>
            <div className="rounded-2xl border border-border/70 bg-background p-4">
              <p className="text-xs font-medium text-muted-foreground">Cancelación</p>
              <p className="mt-2 text-xl font-semibold">{plan.cancellationPolicyHours}h</p>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-border">
          <CardHeader>
            <CardTitle>Metadatos</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div>
              <p className="text-muted-foreground">Precio</p>
              <p className="font-medium">{plan.price ?? "Sin precio de referencia"}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Creado</p>
              <p className="font-medium">{formatStudioDateTime(plan.createdAt)}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Actualizado</p>
              <p className="font-medium">{formatStudioDateTime(plan.updatedAt)}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <PlanForm
          action={updatePlanAction}
          title="Editar reglas del plan"
          submitLabel="Guardar reglas"
          defaultValues={{
            name: plan.name,
            description: plan.description,
            status: plan.status,
            durationType: plan.durationType,
            durationValue: plan.durationValue,
            quotaAmount: plan.quotaAmount,
            price: plan.price,
            cancellationPolicyHours: plan.cancellationPolicyHours,
            maxBookingsPerDay: plan.maxBookingsPerDay,
            maxBookingsPerWeek: plan.maxBookingsPerWeek,
          }}
          showStatusField={false}
        >
          <input type="hidden" name="planId" value={plan.id} />
          <input type="hidden" name="status" value={plan.status} />
        </PlanForm>

        <Card className="rounded-xl border-border">
          <CardHeader>
            <CardTitle>Estado del plan</CardTitle>
          </CardHeader>
          <CardContent>
            <form action={updatePlanStatusAction} className="grid gap-5">
              <input type="hidden" name="planId" value={plan.id} />

              <div className="space-y-2">
                <Label htmlFor="status">Estado</Label>
                <NativeSelect
                  id="status"
                  name="status"
                  defaultValue={plan.status}
                >
                  <option value="draft">Borrador</option>
                  <option value="active">Activo</option>
                  <option value="inactive">Inactivo</option>
                  <option value="archived">Archivado</option>
                </NativeSelect>
              </div>

              <div className="space-y-2">
                <Label htmlFor="reason">Nota operativa</Label>
                <Textarea id="reason" name="reason" placeholder="Motivo del cambio de estado..." />
              </div>

              <Button type="submit" variant="outline">Actualizar estado</Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-xl border-border">
        <CardHeader>
          <CardTitle>Zona de acciones</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Archivá el plan para ocultarlo del alta operativa. La eliminación total solo se
            habilita cuando no tiene asignaciones históricas.
          </p>

          <div className="flex flex-wrap gap-3">
            <ActionForm action={updatePlanStatusAction} confirmLabel="Ocultar plan" confirmation="¿Ocultar este plan para que deje de estar disponible?">
              <input type="hidden" name="planId" value={plan.id} />
              <input type="hidden" name="status" value="archived" />
              <input type="hidden" name="reason" value="Archivado desde la zona de acciones." />
              <Button type="submit" variant="outline" disabled={plan.status === "archived"}>
                Ocultar plan
              </Button>
            </ActionForm>

            {plan.deleteSummary.canDelete ? (
              <ActionForm action={deletePlanAction} confirmLabel="Eliminar plan" confirmation="¿Eliminar este plan de forma permanente?">
                <input type="hidden" name="planId" value={plan.id} />
                <Button type="submit" variant="destructive">
                  Eliminar plan
                </Button>
              </ActionForm>
            ) : (
              <Alert variant="destructive" className="max-w-xl">
                <AlertTitle>Eliminación bloqueada</AlertTitle>
                <AlertDescription>
                  No se puede eliminar mientras esté asignado a miembros.
                  {` Asignaciones encontradas: ${plan.deleteSummary.memberPlanCount}.`}
                </AlertDescription>
              </Alert>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
