import { NativeSelect } from "@/components/ui/native-select";
import { quotaUnit } from "@/lib/quota-label";
import { ActionForm } from "@/components/forms/action-form";
import { MemberStatusBadge } from "@/components/ui/status-badge";
import { formatStudioDate, formatStudioDateTime } from "@/lib/datetime";
import {
  adjustMemberQuotaAction,
  changeMemberPlanAction,
  deleteMemberAction,
  updateMemberProfileAction,
  updateMemberStatusAction,
} from "@/modules/members/actions";
import type { getMemberDetail } from "@/modules/members/queries";
import type { listActivePlanOptions } from "@/modules/plans/queries";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";

type MemberDetail = Awaited<ReturnType<typeof getMemberDetail>>;
type PlanOption = Awaited<ReturnType<typeof listActivePlanOptions>>[number];

type AdminMemberDetailProps = {
  member: MemberDetail;
  planOptions: PlanOption[];
};

export function AdminMemberDetail({
  member,
  planOptions,
}: AdminMemberDetailProps) {
  const availablePlanOptions = planOptions.filter((plan) => plan.id !== member.activePlan?.planId);

  return (
    <div className="space-y-6">
      <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <Card className="rounded-xl border-border">
          <CardHeader>
            <CardTitle>Resumen operativo</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-border/70 bg-background p-4">
              <p className="text-xs font-medium text-muted-foreground">Estado</p>
              <p className="mt-2 text-xl font-semibold"><MemberStatusBadge status={member.status} /></p>
            </div>
            <div className="rounded-2xl border border-border/70 bg-background p-4">
              <p className="text-xs font-medium text-muted-foreground">Plan asignado</p>
              <p className="mt-2 text-xl font-semibold">
                {member.activePlan?.planName ?? "Sin plan activo"}
              </p>
            </div>
            <div className="rounded-2xl border border-border/70 bg-background p-4">
              <p className="text-xs font-medium text-muted-foreground">Cupos restantes</p>
              <p className="mt-2 text-xl font-semibold">{member.activePlan?.quotaRemaining ?? "-"}</p>
            </div>
            <div className="rounded-2xl border border-border/70 bg-background p-4">
              <p className="text-xs font-medium text-muted-foreground">Fin del ciclo</p>
              <p className="mt-2 text-xl font-semibold">
                {member.activePlan ? formatStudioDate(member.activePlan.endsAt) : "-"}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-border">
          <CardHeader>
            <CardTitle>Ficha base</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div>
              <p className="text-muted-foreground">Email</p>
              <p className="font-medium">{member.email}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Teléfono</p>
              <p className="font-medium">{member.phone ?? "Sin teléfono"}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Notas</p>
              <p className="font-medium">{member.notes ?? "Sin notas internas"}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Alta</p>
              <p className="font-medium">{formatStudioDateTime(member.createdAt)}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card className="rounded-xl border-border">
          <CardHeader>
            <CardTitle>Editar ficha</CardTitle>
          </CardHeader>
          <CardContent>
            <ActionForm action={updateMemberProfileAction} className="grid gap-5">
              <input type="hidden" name="memberId" value={member.id} />

              <div className="space-y-2">
                <Label htmlFor="fullName">Nombre y apellido</Label>
                <Input id="fullName" name="fullName" defaultValue={member.fullName} required />
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">Teléfono</Label>
                <Input id="phone" name="phone" defaultValue={member.phone ?? ""} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes">Notas internas</Label>
                <Textarea id="notes" name="notes" defaultValue={member.notes ?? ""} />
              </div>

              <Button type="submit">Guardar cambios</Button>
            </ActionForm>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-border">
          <CardHeader>
            <CardTitle>Cambiar estado</CardTitle>
          </CardHeader>
          <CardContent>
            <ActionForm action={updateMemberStatusAction} key={member.status} className="grid gap-5">
              <input type="hidden" name="memberId" value={member.id} />

              <div className="space-y-2">
                <Label htmlFor="status">Estado</Label>
                <NativeSelect
                  id="status"
                  name="status"
                  defaultValue={member.status}
                >
                  <option value="active">Activo</option>
                  <option value="inactive">Inactivo</option>
                  <option value="suspended">Suspendido</option>
                </NativeSelect>
              </div>

              <div className="space-y-2">
                <Label htmlFor="reason">Nota operativa</Label>
                <Textarea id="reason" name="reason" placeholder="Motivo del cambio de estado..." />
              </div>

              <Button type="submit" variant="outline">Actualizar estado</Button>
            </ActionForm>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-border">
          <CardHeader>
            <CardTitle>Ajuste manual de cupos</CardTitle>
          </CardHeader>
          <CardContent>
            <ActionForm action={adjustMemberQuotaAction} key={member.activePlan?.quotaTotal} className="grid gap-5">
              <input type="hidden" name="memberId" value={member.id} />

              <div className="space-y-2">
                <Label htmlFor="delta">Cupos a sumar o restar</Label>
                <Input id="delta" name="delta" type="number" placeholder="-2 o 3" required />
              </div>

              <div className="space-y-2">
                <Label htmlFor="quota-reason">Motivo</Label>
                <Textarea
                  id="quota-reason"
                  name="reason"
                  placeholder="Corrección por carga manual"
                  required
                />
              </div>

              <Button type="submit" variant="outline" disabled={!member.activePlan}>
                Aplicar ajuste
              </Button>
            </ActionForm>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-border">
          <CardHeader>
            <CardTitle>Cambiar plan</CardTitle>
          </CardHeader>
          <CardContent>
            <ActionForm action={changeMemberPlanAction} key={member.activePlan?.planId} className="grid gap-5">
              <input type="hidden" name="memberId" value={member.id} />

              <div className="space-y-2">
                <Label htmlFor="planId">Nuevo plan</Label>
                <NativeSelect
                  id="planId"
                  name="planId"
                  disabled={!availablePlanOptions.length}
                  defaultValue=""
                  required
                >
                  <option value="" disabled>
                    Seleccionar plan
                  </option>
                  {availablePlanOptions.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {plan.name} · {plan.quotaAmount} {quotaUnit(plan.quotaAmount)}
                    </option>
                  ))}
                </NativeSelect>
              </div>

              <div className="space-y-2">
                <Label htmlFor="plan-reason">Nota operativa</Label>
                <Textarea id="plan-reason" name="reason" placeholder="Contexto del cambio de plan..." />
              </div>

              {!availablePlanOptions.length && (
                <p className="text-sm text-muted-foreground">No hay otro plan activo para asignar.</p>
              )}
              <Button type="submit" disabled={!availablePlanOptions.length}>Asignar plan</Button>
            </ActionForm>
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-xl border-border">
        <CardHeader>
          <CardTitle>Historial reciente de planes</CardTitle>
        </CardHeader>
        <CardContent>
          <Table className="records">
            <TableHeader>
              <TableRow>
                <TableHead>Plan</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Desde</TableHead>
                <TableHead>Hasta</TableHead>
                <TableHead>Cupos restantes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {member.planHistory.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-muted-foreground">
                    Todavia no hay historial de planes para este miembro.
                  </TableCell>
                </TableRow>
              ) : (
                member.planHistory.map((plan) => (
                  <TableRow key={plan.id}>
                    <TableCell data-label="Plan">{plan.planName}</TableCell>
                    <TableCell data-label="Estado">{{ active: "Activo", pending_payment: "Pago pendiente", expired: "Vencido", cancelled: "Cancelado" }[plan.status]}</TableCell>
                    <TableCell data-label="Desde">{formatStudioDate(plan.startsAt)}</TableCell>
                    <TableCell data-label="Hasta">{formatStudioDate(plan.endsAt)}</TableCell>
                    <TableCell data-label="Cupos restantes">{plan.quotaRemaining}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card className="rounded-xl border-border">
        <CardHeader>
          <CardTitle>Zona de acciones</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Ocultá el miembro para sacarlo de la operación diaria. La eliminación total solo se
            habilita si no conserva historial operativo.
          </p>

          <div className="flex flex-wrap gap-3">
            <ActionForm action={updateMemberStatusAction} confirmLabel="Ocultar miembro" confirmation="¿Ocultar a este miembro y desactivar su acceso al portal?">
              <input type="hidden" name="memberId" value={member.id} />
              <input type="hidden" name="status" value="inactive" />
              <input type="hidden" name="reason" value="Ocultado desde la zona de acciones." />
              <Button type="submit" variant="outline" disabled={member.status === "inactive"}>
                Ocultar miembro
              </Button>
            </ActionForm>

            {member.deleteSummary.canDelete ? (
              <ActionForm action={deleteMemberAction} confirmLabel="Eliminar miembro" confirmation="¿Eliminar este miembro y su cuenta de acceso de forma permanente?">
                <input type="hidden" name="memberId" value={member.id} />
                <Button type="submit" variant="destructive">
                  Eliminar miembro
                </Button>
              </ActionForm>
            ) : (
              <Alert variant="destructive" className="max-w-xl">
                <AlertTitle>Eliminación bloqueada</AlertTitle>
                <AlertDescription>
                  No se puede eliminar mientras conserve historial operativo.
                  {` Reservas: ${member.deleteSummary.bookingCount}.`}
                  {` Planes: ${member.deleteSummary.planCount}.`}
                  {` Renovaciones: ${member.deleteSummary.renewalCount}.`}
                </AlertDescription>
              </Alert>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
