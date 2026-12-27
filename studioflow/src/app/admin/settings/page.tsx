import { hourCount } from "@/lib/quota-label";
import { AccessLink, StaffAccess } from "@/components/staff/staff-access";
import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatStudioDateTime } from "@/lib/datetime";
import { getEnv } from "@/lib/env";
import { canManageSettings } from "@/lib/permissions/guards";
import { requireStaffContext } from "@/modules/auth/queries";
import { listRecentNotificationDeliveries } from "@/modules/notifications/queries";
import {
  runDailyNotificationsNowAction,
  sendTestNotificationAction,
  updateOperationalSettingsAction,
} from "@/modules/settings/actions";
import { getOperationalSettings } from "@/modules/settings/queries";

type SettingsPageProps = {
  searchParams: Promise<{
    accesos?: string;
    notificationAction?: string;
    notificationStatus?: string;
    notificationDetail?: string;
    attempted?: string;
    sent?: string;
    skipped?: string;
    failed?: string;
  }>;
};

function getDeliveryBadgeVariant(status: string) {
  switch (status) {
    case "sent":
      return "default";
    case "failed":
      return "destructive";
    default:
      return "outline";
  }
}

function buildNotificationFeedback(params: Awaited<SettingsPageProps["searchParams"]>) {
  if (params.notificationAction === "test_email") {
    if (params.notificationStatus === "sent") {
      return "Correo de prueba enviado correctamente.";
    }

    if (params.notificationStatus === "skipped") {
      return `El correo de prueba no se envio: ${params.notificationDetail ?? "salio como skipped."}`;
    }

    if (params.notificationStatus === "failed") {
      return `El correo de prueba fallo: ${params.notificationDetail ?? "error desconocido."}`;
    }
  }

  if (params.notificationAction === "daily_run") {
    return `Ejecucion diaria completada. Intentados: ${params.attempted ?? "0"}, enviados: ${params.sent ?? "0"}, omitidos: ${params.skipped ?? "0"}, fallidos: ${params.failed ?? "0"}.`;
  }

  return null;
}

export const metadata = { title: "Configuración" };

export default async function SettingsPage({ searchParams }: SettingsPageProps) {
  const { profile } = await requireStaffContext();

  if (!canManageSettings(profile.role)) {
    redirect("/admin");
  }

  const params = await searchParams;
  const feedback = buildNotificationFeedback(params);
  const env = getEnv();
  const [settings, deliveries] = await Promise.all([
    getOperationalSettings(),
    listRecentNotificationDeliveries(12),
  ]);
  const transportMode = env.EMAIL_TRANSPORT_MODE ?? "log";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">
            Configuración
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight">
            Parámetros operativos
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-muted-foreground">
            Ajustá las reglas de reserva y probá el envío de notificaciones.
          </p>
        </div>
        {profile.role === "admin" && <AccessLink path="/admin/settings" open={params.accesos === "1"} />}
      </div>
      {profile.role === "admin" && params.accesos === "1" && <StaffAccess profile={profile} open />}

      {feedback ? (
        <Card size="sm" className="rounded-xl border-border shadow-sm">
          <CardContent className="pt-4 text-sm text-muted-foreground">{feedback}</CardContent>
        </Card>
      ) : null}

      <Card size="sm" className="rounded-xl border-border shadow-sm">
        <CardHeader className="gap-0.5">
          <CardTitle>Reglas globales</CardTitle>
          <CardDescription className="text-xs">
            Alertas, dashboard y reservas.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            action={updateOperationalSettingsAction}
            className="grid gap-4 lg:grid-cols-3"
          >
            <div className="space-y-1.5">
              <Label htmlFor="renewalWindowDays">Ventana de renovaciones</Label>
              <Input
                id="renewalWindowDays"
                name="renewalWindowDays"
                type="number"
                min={1}
                max={30}
                defaultValue={settings.renewalWindowDays}
              />
              <p className="text-xs text-muted-foreground">
                Días de anticipación para avisar de un vencimiento.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lowQuotaThreshold">Alerta de saldo bajo (horas)</Label>
              <Input
                id="lowQuotaThreshold"
                name="lowQuotaThreshold"
                type="number"
                min={0}
                max={100}
                defaultValue={settings.lowQuotaThreshold}
              />
              <p className="text-xs text-muted-foreground">
                Mostrá una alerta cuando queden estas horas o menos.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bookingBufferHours">Margen entre reservas</Label>
              <Input
                id="bookingBufferHours"
                name="bookingBufferHours"
                type="number"
                min={0}
                max={12}
                defaultValue={settings.bookingBufferHours}
              />
              <p className="text-xs text-muted-foreground">
                Horas bloqueadas antes y después de cada reserva.
              </p>
            </div>

            <div className="flex justify-end lg:col-span-3">
              <Button type="submit" size="sm">Guardar configuración</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <Card size="sm" className="rounded-xl border-border shadow-sm">
          <CardHeader className="gap-0.5">
            <CardTitle>Notificaciones y cron</CardTitle>
            <CardDescription>
              Revisá el servicio de correo antes de enviar una prueba.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-border/70 bg-background p-4">
                <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                  Transporte
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <p className="font-semibold">{transportMode}</p>
                  <Badge variant={transportMode === "resend" ? "default" : "outline"}>
                    {transportMode === "resend" ? "Real" : "Log"}
                  </Badge>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  Remitente: {env.EMAIL_FROM ?? "sin configurar"}
                </p>
              </div>

              <div className="rounded-2xl border border-border/70 bg-background p-4">
                <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                  Secretos
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  Resend API key: {env.RESEND_API_KEY ? "configurada" : "faltante"}
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  Cron secret: {env.CRON_SECRET ? "configurado" : "faltante"}
                </p>
              </div>
            </div>

            <form action={sendTestNotificationAction} className="space-y-2.5 rounded-2xl border border-border/70 bg-background p-4">
              <div className="space-y-1.5">
                <Label htmlFor="recipientEmail">Correo de prueba</Label>
                <Input
                  id="recipientEmail"
                  name="recipientEmail"
                  type="email"
                  defaultValue={profile.email}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  Enviá una prueba a la dirección indicada y revisá el resultado en el historial.
                </p>
              </div>
              <div className="flex justify-end">
                <Button type="submit" variant="outline" size="sm">
                  Enviar prueba
                </Button>
              </div>
            </form>

            <form action={runDailyNotificationsNowAction} className="space-y-2.5 rounded-2xl border border-border/70 bg-background p-4">
              <p className="text-sm text-muted-foreground">
                Ejecutá el envío diario ahora. Se omiten los avisos que ya se enviaron hoy.
              </p>
              <div className="flex justify-end">
                <Button type="submit" size="sm">Ejecutar cron ahora</Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card size="sm" className="rounded-xl border-border shadow-sm">
          <CardHeader className="gap-0.5">
            <CardTitle>Estado actual</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            <p>
              Cada plan define su plazo de cancelación.
            </p>
            <p>Las alertas de renovación usan una ventana de {settings.renewalWindowDays} días.</p>
            <p>Avisar cuando el saldo sea de {hourCount(settings.lowQuotaThreshold)} o menos.</p>
            <p>Margen de {settings.bookingBufferHours} {settings.bookingBufferHours === 1 ? "hora" : "horas"} entre reservas.</p>
            <p>APP_URL actual: {env.APP_URL ?? "sin configurar"}.</p>
          </CardContent>
        </Card>
      </div>

      <Card size="sm" className="rounded-xl border-border shadow-sm">
        <CardHeader className="gap-0.5">
          <CardTitle>Últimas entregas</CardTitle>
          <CardDescription>
            Revisá los envíos recientes y los errores del servicio de correo.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table className="records">
            <TableHeader>
              <TableRow>
                <TableHead>Evento</TableHead>
                <TableHead>Destinatario</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Creado</TableHead>
                <TableHead>Último detalle</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {deliveries.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-muted-foreground">
                    Todavía no hay entregas registradas.
                  </TableCell>
                </TableRow>
              ) : (
                deliveries.map((delivery) => (
                  <TableRow key={delivery.id}>
                    <TableCell data-label="Evento">
                      <div className="space-y-1">
                        <p className="font-medium">{delivery.eventType}</p>
                        <p className="text-xs text-muted-foreground">{delivery.subject}</p>
                      </div>
                    </TableCell>
                    <TableCell data-label="Destinatario">{delivery.recipientEmail}</TableCell>
                    <TableCell data-label="Estado">
                      <Badge variant={getDeliveryBadgeVariant(delivery.status)}>
                        {{ pending: "Pendiente", sent: "Enviado", failed: "Fallido", skipped: "Omitido" }[delivery.status]}
                      </Badge>
                    </TableCell>
                    <TableCell data-label="Creado">{formatStudioDateTime(delivery.createdAt)}</TableCell>
                    <TableCell data-label="Último detalle" className="text-sm text-muted-foreground">
                      {delivery.errorMessage ??
                        delivery.providerMessageId ??
                        (delivery.sentAt ? `Enviado ${formatStudioDateTime(delivery.sentAt)}` : "-")}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
