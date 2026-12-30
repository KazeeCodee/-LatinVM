import Link from "next/link";
import { cache } from "react";
import { ArrowRight, Check, ChevronRight, CircleAlert, Info, RefreshCw, Search } from "lucide-react";
import { ActionForm } from "@/components/forms/action-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatStudioDate, formatStudioDateTimeInputValue } from "@/lib/datetime";
import { base, dateLabel, portal, type Student } from "@/modules/academy/domain";
import {
  Empty,
  Row,
  Tag,
  Title,
  grid,
  list,
  pair,
  panel,
  periodLabel,
  planName,
  small,
} from "@/modules/academy/ui";
import { cancelSubscription, refreshSubscription, startSubscription } from "./actions";
import { formatAmount, plans, type Tier } from "./plans";
import { adminBilling, studentBilling, type Subscription } from "./queries";

const statusLabels = {
  creating: "En preparación",
  pending: "Autorización pendiente",
  authorized: "Autorizada",
  paused: "Pausada",
  cancelled: "Cancelada",
  error: "Requiere revisión",
};

const chargeLabels: Record<string, string> = {
  approved: "Aprobado",
  pending: "Pendiente",
  in_process: "En proceso",
  authorized: "Autorizado",
  rejected: "Rechazado",
  cancelled: "Cancelado",
  refunded: "Reintegrado",
  charged_back: "Contracargo",
  in_mediation: "En revisión",
};

const notices: Record<string, string> = {
  return: "Volviste de Mercado Pago. La confirmación del pago puede demorar unos minutos.",
  cancelled: "La suscripción se canceló. Conservás el acceso durante el período abonado.",
  error: "No pudimos completar la operación. Revisá el estado de tu suscripción antes de volver a intentar.",
  pending: "Estamos esperando la confirmación de Mercado Pago. Volvé a consultar en unos minutos.",
  unavailable: "Mercado Pago no está disponible en este momento. Volvé a intentar más tarde.",
  invalid: "Revisá el plan elegido y la autorización de cobro mensual.",
  existing: "Ya tenés una suscripción o un período abonado. Revisá el detalle de tu plan.",
  updated: "Actualizamos el estado de tu suscripción.",
};

const requestTime = cache(() => Date.now());
const pesos = (amount: number) => formatAmount(amount) + " ARS";
const date = (value: string) => formatStudioDate(new Date(value));
const paidThrough = (value: string) => dateLabel(formatStudioDateTimeInputValue(new Date(value)));
const chargeLabel = (status: string | null) =>
  status && Object.hasOwn(chargeLabels, status) ? chargeLabels[status] : status ? "En revisión" : "Sin pagos";

function BillingNotice({ notice }: { notice?: string }) {
  if (!notice || !Object.hasOwn(notices, notice)) return null;
  const error = ["error", "unavailable", "invalid"].includes(notice);
  const Icon = error ? CircleAlert : Info;
  return (
    <p
      role={error ? "alert" : "status"}
      className={
        "flex items-start gap-2 rounded-lg border p-3 text-sm " +
        (error
          ? "border-destructive/25 bg-destructive/5 text-destructive"
          : "border-primary/20 bg-primary/5 text-primary")
      }
    >
      <Icon className="mt-0.5 size-4 shrink-0" />
      {notices[notice]}
    </p>
  );
}

function Subscribe({ tier, resume = false }: { tier: Tier; resume?: boolean }) {
  const plan = plans[tier];
  return (
    <form action={startSubscription} className="mt-auto space-y-4 border-t pt-4">
      <input type="hidden" name="tier" value={tier} />
      <label className="flex cursor-pointer items-start gap-2 text-sm leading-relaxed">
        <input
          type="checkbox"
          name="consent"
          value="yes"
          required
          className="mt-1 size-4 shrink-0 accent-primary"
        />
        Autorizo el cobro automático de {pesos(plan.amount)} por mes a través de Mercado Pago hasta que cancele
        el plan {plan.name}.
      </label>
      <Button type="submit" className="w-full">
        {resume ? "Continuar en Mercado Pago" : "Elegir " + plan.name}
        <ArrowRight />
      </Button>
    </form>
  );
}

function PlanChoice({ tier }: { tier: Tier }) {
  const plan = plans[tier];
  const benefits =
    tier === "full"
      ? ["Cursos del aula virtual", "Postulación a pasantías en el estudio", "Masterclasses presenciales"]
      : ["Cursos del aula virtual"];
  return (
    <article className={panel + " flex flex-col gap-5"}>
      <div className="space-y-2">
        <h2 className="text-lg font-semibold">{plan.name}</h2>
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-2xl font-bold tracking-tight tabular-nums">{pesos(plan.amount)}</span>
          <span className={small}>por mes</span>
        </p>
      </div>
      <ul className="space-y-2 text-sm">
        {benefits.map((benefit) => (
          <li key={benefit} className="flex gap-2">
            <Check className="mt-0.5 size-4 shrink-0 text-primary" />
            {benefit}
          </li>
        ))}
      </ul>
      <Subscribe tier={tier} />
    </article>
  );
}

function SubscriptionSummary({ item, paidUntil }: { item: Subscription; paidUntil: string | null }) {
  const { id, status, tier, nextPayment } = item;
  const creating = status === "creating";
  const canRefresh =
    status !== "cancelled" && (!creating || Date.parse(item.createdAt) <= requestTime() - 60_000);
  const canCancel = status === "authorized" || status === "paused" || status === "pending";
  return (
    <section className={panel + " space-y-4"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Plan {plans[tier].name}</h2>
        <Tag active={status === "authorized"}>{statusLabels[status]}</Tag>
      </div>
      <div className="space-y-1">
        <p className="font-medium">{pesos(plans[tier].amount)} por mes</p>
        {paidUntil && <p>Acceso abonado hasta el {paidThrough(paidUntil)} (Buenos Aires)</p>}
        {status === "authorized" && nextPayment && (
          <p className={small}>Próximo cobro el {date(nextPayment)}</p>
        )}
        {status === "authorized" && !paidUntil && (
          <p className={small}>Tu autorización está registrada. El acceso requiere un pago aprobado.</p>
        )}
        {status === "cancelled" && (
          <p className={small}>
            {paidUntil ? "Tu plan no se renovará." : "Terminó el período de tu suscripción."}
          </p>
        )}
        {status === "paused" && <p className={small}>Los cobros están en pausa.</p>}
        {status === "pending" && (
          <p className={small}>Completá la autorización en Mercado Pago para iniciar tu plan.</p>
        )}
        {status === "error" && (
          <p className={small}>Actualizá el estado. Si el problema continúa, contactá al estudio.</p>
        )}
        {creating && (
          <p className={small}>
            {canRefresh
              ? "Actualizá el estado para verificar si se completó el alta."
              : "Estamos preparando tu suscripción. Volvé a consultar en un minuto."}
          </p>
        )}
      </div>
      {status === "pending" && (
        <div className="max-w-lg">
          <Subscribe tier={tier} resume />
        </div>
      )}
      {(canRefresh || canCancel) && (
        <div className="flex flex-wrap gap-2 border-t pt-4">
          {canRefresh && (
            <form action={refreshSubscription}>
              <input type="hidden" name="id" value={id} />
              <Button type="submit" variant="outline">
                <RefreshCw /> Actualizar estado
              </Button>
            </form>
          )}
          {canCancel && (
            <ActionForm
              action={cancelSubscription}
              confirmLabel="Confirmar cancelación"
              confirmation="¿Querés cancelar tu suscripción? Se detendrán los cobros futuros y conservarás el acceso durante el período abonado."
            >
              <input type="hidden" name="id" value={id} />
              <Button type="submit" variant="destructive">
                Cancelar suscripción
              </Button>
            </ActionForm>
          )}
        </div>
      )}
    </section>
  );
}

export async function StudentPlan({ person, notice }: { person: Student; notice?: string }) {
  const title = <Title title="Mi plan" back={[portal, "Volver al aula"]} />;
  if (person.billing_mode !== "subscription") {
    return (
      <>
        {title}
        <section className={panel + " space-y-2"}>
          <Tag active={person.active}>{person.active ? "Vigente" : "Sin vigencia"}</Tag>
          <h2 className="text-lg font-semibold">{planName(person)}</h2>
          <p className={small}>{periodLabel(person)}</p>
          <p className={small}>El estudio administra tu plan. Contactalo para cambiarlo o renovarlo.</p>
        </section>
      </>
    );
  }

  const { subscription, payments } = await studentBilling(person.id);
  const now = requestTime();
  const paidUntil =
    [person.paid_until, subscription?.paidUntil].find((end) => end && Date.parse(end) > now) ?? null;
  const canChoose = !paidUntil && (!subscription || subscription.status === "cancelled");

  return (
    <>
      {title}
      {(notice !== "cancelled" || subscription?.status === "cancelled") && <BillingNotice notice={notice} />}
      {subscription ? (
        <SubscriptionSummary item={subscription} paidUntil={paidUntil} />
      ) : (
        paidUntil && (
          <section className={panel + " space-y-2"}>
            <h2 className="font-semibold">{planName(person)}</h2>
            <p>{periodLabel(person)}</p>
          </section>
        )
      )}
      {canChoose && (
        <div className={pair}>
          <PlanChoice tier="base" />
          <PlanChoice tier="full" />
        </div>
      )}
      {(canChoose || subscription?.status === "pending" || subscription?.status === "authorized") && (
        <p className={small + " max-w-3xl leading-relaxed"}>
          El acceso se activa con el primer pago aprobado. Mercado Pago renueva el plan cada mes. Podés cancelar
          desde esta página y conservar el acceso hasta el final del período abonado.
        </p>
      )}
      <section className="space-y-3">
        <h2 className="font-semibold">Historial de pagos</h2>
        {payments.length ? (
          <div className={list}>
            {payments.map((payment) => (
              <Row
                key={payment.id}
                title={"Plan " + plans[payment.tier].name + " · " + pesos(payment.amount)}
                detail={date(payment.paidAt ?? payment.createdAt)}
                badge={<Tag active={payment.status === "approved"}>{chargeLabel(payment.status)}</Tag>}
              />
            ))}
          </div>
        ) : (
          <Empty title="Todavía no hay pagos registrados" />
        )}
      </section>
    </>
  );
}

export async function AdminSubscriptions({ query }: { query: string }) {
  const items = await adminBilling(query);
  const now = requestTime();
  const metrics = [
    ["Suscripciones autorizadas", items.filter((s) => s.status === "authorized").length],
    ["Períodos abonados vigentes", items.filter((s) => s.paidUntil && Date.parse(s.paidUntil) > now).length],
    ["Últimos pagos aprobados", items.filter((s) => s.lastPaymentStatus === "approved").length],
  ] as const;
  return (
    <>
      <Title title="Suscripciones" subtitle="Planes de estudiantes y cobros mensuales por Mercado Pago." />
      <form action={base + "/suscripciones"} className="flex max-w-2xl flex-wrap gap-2">
        <Input
          name="q"
          type="search"
          aria-label="Buscar estudiante"
          placeholder="Nombre o correo"
          className="min-w-40 flex-1"
          defaultValue={query}
        />
        <Button type="submit" variant="outline">
          <Search /> Buscar
        </Button>
        {query && (
          <Button asChild variant="ghost">
            <Link href={base + "/suscripciones"}>Limpiar</Link>
          </Button>
        )}
      </form>
      {items.length ? (
        <>
          <dl className={grid}>
            {metrics.map(([label, value]) => (
              <div key={label} className={panel + " space-y-1"}>
                <dt className={small}>{label}</dt>
                <dd className="text-2xl font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <div className={list}>
            {items.map((item) => (
              <div
                key={item.id}
                className="relative grid gap-3 px-4 py-4 text-sm hover:bg-accent/60 sm:grid-cols-2 sm:px-5 xl:grid-cols-[1.5fr_1fr_1fr_1fr_auto] xl:items-center"
              >
                <div className="min-w-0 [overflow-wrap:anywhere]">
                  {item.studentId ? (
                    <Link className="font-semibold after:absolute after:inset-0" href={base + "/estudiantes/" + item.studentId}>{item.name}</Link>
                  ) : <p className="font-semibold">{item.name}</p>}
                  <p className={small}>{item.email}</p>
                  {item.welcomePending && item.paidUntil && new Date(item.paidUntil).getTime() > now && (
                    <p className="font-medium text-amber-700 dark:text-amber-300">
                      {item.studentId ? "Correo de acceso pendiente" : "Alta pendiente"}
                    </p>
                  )}
                </div>
                <div>
                  <p className="font-medium">
                    {plans[item.tier].name} · {pesos(plans[item.tier].amount)}
                  </p>
                  <p className={small}>Desde el {date(item.createdAt)}</p>
                </div>
                <div>
                  <p>Último pago</p>
                  <p className={small}>{chargeLabel(item.lastPaymentStatus)}</p>
                </div>
                <div>
                  <p>
                    {item.paidUntil ? "Abonado hasta el " + paidThrough(item.paidUntil) : "Sin período abonado"}
                  </p>
                  {item.status === "authorized" && item.nextPayment && (
                    <p className={small}>Próximo cobro el {date(item.nextPayment)}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Tag active={item.status === "authorized"}>{statusLabels[item.status]}</Tag>
                  {item.studentId && <ChevronRight size={17} className="shrink-0 text-muted-foreground" />}
                </div>
              </div>
            ))}
          </div>
        </>
      ) : (
        <Empty
          title={query ? "No encontramos suscripciones para esa búsqueda" : "Todavía no hay suscripciones"}
        />
      )}
    </>
  );
}
