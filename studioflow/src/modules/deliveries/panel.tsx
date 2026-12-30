import Link from "next/link";
import {
  CircleCheck,
  Clock3,
  ExternalLink,
  FolderOpen,
  LockKeyhole,
  Mail,
  Pencil,
  Trash2,
} from "lucide-react";
import { ActionForm } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatStudioDate } from "@/lib/datetime";
import { cn } from "@/lib/utils";
import type { AuthenticatedProfile } from "@/modules/auth/types";
import { saveDelivery } from "./actions";
import { CleanupControls } from "./cleanup-controls";
import { canManageDeliveries, deliveryEligible, DELIVERY_DAYS, type DeliverySummary } from "./domain";
import { DeliveryEditor } from "./editor";
import { bookingDelivery } from "./queries";

type Booking = {
  id: string;
  status: string;
  startsAt: Date;
  memberEmail: string;
  memberName: string;
  memberProfileId: string | null;
};
type Delivery = DeliverySummary & {
  revision: string;
  folderUrl: string | null;
  driveDeletedAt: Date | null;
  driveDeletedByName: string | null;
};

function when(date: Date) {
  return formatStudioDate(date, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}

function Intent({
  bookingId,
  delivery,
  action,
}: {
  bookingId: string;
  delivery: Delivery;
  action: "request" | "reactivate" | "withdraw";
}) {
  return (
    <>
      <input type="hidden" name="bookingId" value={bookingId} />
      <input type="hidden" name="revision" value={delivery.revision} />
      <input type="hidden" name="intent" value={action} />
    </>
  );
}

function ActiveDelivery({
  booking,
  delivery,
  manager,
}: {
  booking: Booking;
  delivery: Delivery;
  manager: boolean;
}) {
  const urgent = delivery.state === "expiring";
  const deadline =
    delivery.daysLeft === 1 ? "Vence en 24 horas o menos" : "Quedan " + delivery.daysLeft + " días";
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <p
            className={cn(
              "flex items-center gap-2 font-semibold",
              urgent ? "text-amber-800 dark:text-amber-300" : "text-primary",
            )}
          >
            {urgent ? <Clock3 size={17} /> : <CircleCheck size={17} />}
            {urgent ? deadline : "Carpeta disponible"}
          </p>
          <p className="text-sm">
            Acceso hasta el <strong>{when(delivery.expiresAt)}</strong> (Buenos Aires).
          </p>
          <p className="text-sm text-muted-foreground">
            {manager
              ? "Publicada el " + when(delivery.publishedAt) + ". Retirá el permiso en Drive al vencer."
              : "Descargá tus archivos antes de esa fecha para conservarlos."}
          </p>
        </div>
        <Button asChild>
          <a
            href={manager ? delivery.folderUrl! : "/member/bookings/" + booking.id + "/grabaciones"}
            target="_blank"
            rel="noopener noreferrer"
          >
            Abrir en Drive <ExternalLink />
          </a>
        </Button>
      </div>
      {manager && delivery.folderUrl && (
        <details className="border-t pt-3">
          <summary className="w-fit cursor-pointer text-sm font-medium hover:text-primary">
            <Pencil size={14} className="mx-1 inline" />
            Corregir enlace
          </summary>
          <p className="my-3 text-sm text-muted-foreground">
            La corrección conserva la fecha de vencimiento.
          </p>
          <DeliveryEditor
            bookingId={booking.id}
            revision={delivery.revision}
            current={delivery.folderUrl}
            email={booking.memberEmail}
            memberProfileId={booking.memberProfileId}
          />
        </details>
      )}
    </>
  );
}

function Recovery({
  booking,
  delivery,
  manager,
}: {
  booking: Booking;
  delivery: Delivery;
  manager: boolean;
}) {
  const requested = delivery.state === "requested";
  const closed = delivery.state === "unavailable";
  if (manager && closed && delivery.folderUrl) {
    const recorded = Boolean(delivery.driveDeletedAt);
    return (
      <div className="space-y-3">
        <p className="font-semibold">{recorded ? "Borrada en Drive" : "Carpeta lista para borrar"}</p>
        <p className="text-sm text-muted-foreground">
          La recuperación terminó el {when(delivery.recoveryUntil)}.{" "}
          {delivery.driveDeletedAt
            ? "Borrado confirmado por " +
              delivery.driveDeletedByName +
              " el " +
              when(delivery.driveDeletedAt) +
              "."
            : "Borrá la carpeta en Drive y después registralo acá."}
        </p>
        {!recorded && delivery.requestedAt && (
          <p className="text-sm">Hubo una solicitud sin reactivar el {when(delivery.requestedAt)}.</p>
        )}
        <CleanupControls
          bookingId={booking.id}
          description={booking.memberName + " del " + when(booking.startsAt)}
          folderUrl={delivery.folderUrl}
          revision={delivery.revision}
          recorded={recorded}
        />
        <Link
          href={recorded ? "/admin/grabaciones?estado=borradas" : "/admin/grabaciones?estado=pendientes"}
          className="inline-block text-sm font-medium text-primary hover:underline"
        >
          Ir al registro de grabaciones
        </Link>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <p className="flex items-center gap-2 font-semibold">
          <LockKeyhole size={17} />
          {closed
            ? "Grabaciones no disponibles"
            : requested
              ? manager
                ? "Solicitud de recuperación pendiente"
                : "Solicitud enviada"
              : "El acceso venció"}
        </p>
        <p className="text-sm text-muted-foreground">
          El enlace venció el {when(delivery.expiresAt)}.
          {closed
            ? " También terminó el plazo de recuperación."
            : " La recuperación con costo está disponible hasta el " +
              when(delivery.recoveryUntil) +
              " (Buenos Aires)."}
        </p>
      </div>
      {manager && delivery.folderUrl && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <p>Retirá el permiso del cliente en Drive si todavía lo tiene.</p>
          <a
            href={delivery.folderUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
          >
            Revisar en Drive <ExternalLink size={14} />
          </a>
        </div>
      )}
      {!closed &&
        (manager ? (
          <>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {requested && delivery.requestedAt && <span>Pedido el {when(delivery.requestedAt)}.</span>}
              <a
                className="inline-flex min-w-0 items-center gap-1.5 text-primary underline-offset-4 hover:underline"
                href={"mailto:" + booking.memberEmail}
              >
                <Mail size={15} className="shrink-0" />
                <span className="break-all">{booking.memberEmail}</span>
              </a>
            </div>
            <ActionForm action={saveDelivery} className="space-y-3 rounded-lg border bg-muted/30 p-4">
              <Intent bookingId={booking.id} delivery={delivery} action="reactivate" />
              <input type="hidden" name="recipientId" value={booking.memberProfileId ?? ""} />
              <input type="hidden" name="recipientEmail" value={booking.memberEmail} />
              <p className="text-sm">
                Acordá el importe con {booking.memberName}. Cuando recibas el pago, compartí de nuevo la
                carpeta con el cliente en Drive y reactivá el acceso acá.
              </p>
              <label className="flex items-start gap-2 text-sm font-medium">
                <input
                  className="mt-0.5 size-4 shrink-0 accent-primary"
                  type="checkbox"
                  required
                  name="payment"
                  value="confirmed"
                />
                Confirmo que el estudio recibió el pago de la recuperación.
              </label>
              <Button type="submit">Reactivar por {DELIVERY_DAYS} días</Button>
            </ActionForm>
          </>
        ) : requested ? (
          <p className="text-sm">
            El estudio recibió tu solicitud. Cuando confirme el pago, vas a poder abrir la carpeta acá durante
            otros {DELIVERY_DAYS} días.
          </p>
        ) : (
          <ActionForm action={saveDelivery} className="space-y-3">
            <Intent bookingId={booking.id} delivery={delivery} action="request" />
            <p className="text-sm">
              Pedí al estudio el importe y la forma de pago. La solicitud no genera un cobro. Una vez
              confirmado el pago, tendrás otros {DELIVERY_DAYS} días de acceso.
            </p>
            <Button type="submit" variant="outline">
              Solicitar recuperación
            </Button>
          </ActionForm>
        ))}
    </div>
  );
}

export async function DeliveryPanel({
  booking,
  profile,
}: {
  booking: Booking;
  profile: AuthenticatedProfile;
}) {
  const manager = canManageDeliveries(profile.role);
  if ((!manager && profile.role !== "member") || !deliveryEligible(booking.status, booking.startsAt))
    return null;
  const delivery = await bookingDelivery(booking.id, profile);
  return (
    <Card id="entrega" key={delivery?.revision ?? "empty"} className="scroll-mt-24 rounded-xl border-border">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FolderOpen size={20} className="text-primary" />
          Grabaciones de la sesión
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {!delivery ? (
          manager ? (
            <>
              <p className="text-sm">
                Al publicar, {booking.memberName} tendrá acceso desde esta reserva durante {DELIVERY_DAYS}{" "}
                días.
              </p>
              <DeliveryEditor
                bookingId={booking.id}
                email={booking.memberEmail}
                memberProfileId={booking.memberProfileId}
              />
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              Cuando el estudio publique la carpeta, vas a encontrar tus archivos acá.
            </p>
          )
        ) : delivery.state === "available" || delivery.state === "expiring" ? (
          <ActiveDelivery booking={booking} delivery={delivery} manager={manager} />
        ) : (
          <Recovery booking={booking} delivery={delivery} manager={manager} />
        )}
        {manager && delivery && (delivery.state === "available" || delivery.state === "expiring") && (
          <ActionForm
            action={saveDelivery}
            className="border-t pt-3"
            confirmLabel="Retirar entrega"
            confirmation="El cliente perderá el acceso desde esta reserva. La carpeta y los permisos de Drive seguirán intactos."
          >
            <Intent bookingId={booking.id} delivery={delivery} action="withdraw" />
            <Button type="submit" size="sm" variant="ghost" className="text-destructive">
              <Trash2 />
              Retirar entrega
            </Button>
          </ActionForm>
        )}
      </CardContent>
    </Card>
  );
}
