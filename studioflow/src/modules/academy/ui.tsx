import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { ArrowLeft, CheckCircle2, ChevronRight, Inbox, Plus } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fieldClasses } from "@/components/ui/field-styles";
import { formatStudioDateTimeInputValue } from "@/lib/datetime";
import { cn } from "@/lib/utils";
import { plans } from "@/modules/mercadopago/plans";
import { dateLabel, type Student } from "./domain";

export const grid = "grid min-w-0 gap-4 md:grid-cols-2 xl:grid-cols-3";
export const pair = "grid min-w-0 gap-4 sm:grid-cols-2";
export const panel = "min-w-0 rounded-xl border bg-card p-4 shadow-xs sm:p-6";
export const split = "grid items-start gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(18rem,1fr)]";
export const small = "text-sm text-muted-foreground";
export const list = "min-w-0 divide-y overflow-hidden rounded-xl border bg-card shadow-xs";

export function planName(person: Student) {
  if (person.billing_mode === "manual") return person.plan;
  return person.paid_tier ? "Plan " + plans[person.paid_tier].name : "Suscripción por Mercado Pago";
}

export function periodLabel(person: Student) {
  if (person.billing_mode === "manual") {
    return (
      "Desde " +
      dateLabel(person.start) +
      (person.end ? " hasta " + dateLabel(person.end) : " · Sin vencimiento")
    );
  }
  if (!person.paid_until) return "El acceso se activa al confirmarse el primer pago.";
  const until = dateLabel(formatStudioDateTimeInputValue(new Date(person.paid_until)));
  return (person.active ? "Acceso hasta el " : "Último período hasta el ") + until + " (Buenos Aires)";
}

export function Title({
  title,
  subtitle,
  back,
  add,
  actions,
}: {
  title: string;
  subtitle?: string;
  back?: [string, string];
  add?: [string, string];
  actions?: ReactNode;
}) {
  return (
    <div className="space-y-3">
      {back && (
        <Link
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary"
          href={back[0]}
        >
          <ArrowLeft size={16} />
          {back[1]}
        </Link>
      )}
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={
          add ? (
            <>
              {actions}
              <Button asChild>
                <Link href={add[0]}>
                  <Plus />
                  {add[1]}
                </Link>
              </Button>
            </>
          ) : (
            actions
          )
        }
      />
    </div>
  );
}
export function Tag({ children, active = false }: { children: ReactNode; active?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
        active ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
      )}
    >
      {children}
    </span>
  );
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed bg-card/50 p-7 text-center">
      <Inbox size={24} className="mx-auto mb-3 text-muted-foreground" />
      <p className="font-semibold">{title}</p>
      {children && <div className={small + " mt-1"}>{children}</div>}
    </div>
  );
}
export function Field({
  label,
  optional = false,
  ...props
}: { label: string; optional?: boolean } & ComponentProps<"input">) {
  return (
    <label className="grid min-w-0 gap-2 text-sm font-medium">
      {label}
      <Input required={!optional} maxLength={140} {...props} />
    </label>
  );
}
export function Notes({
  label,
  value,
  name = "details",
  limit = 6000,
  required = false,
}: {
  label: string;
  value?: string;
  name?: string;
  limit?: number;
  required?: boolean;
}) {
  return (
    <label className="grid min-w-0 gap-2 text-sm font-medium">
      {label}
      <textarea
        name={name}
        className={cn(fieldClasses, "h-auto min-h-24 resize-y py-2")}
        defaultValue={value}
        maxLength={limit}
        required={required}
      />
    </label>
  );
}
export function Publish({ value, label }: { value?: boolean; label: string }) {
  return (
    <label className="flex items-center gap-2 py-1 text-sm font-medium">
      <input name="published" type="checkbox" defaultChecked={value} className="size-4 accent-primary" />
      {label}
    </label>
  );
}
export function Row({
  href,
  title,
  detail,
  badge,
  icon,
}: {
  href?: string;
  title: string;
  detail?: ReactNode;
  badge?: ReactNode;
  icon?: ReactNode;
}) {
  const body = (
    <>
      {icon && <span className="shrink-0 text-primary">{icon}</span>}
      <div className="min-w-0 grow space-y-1">
        <p className="text-sm font-semibold">{title}</p>
        {detail && <div className={small}>{detail}</div>}
      </div>
      {badge && <div className="max-w-[45%] text-right">{badge}</div>}
      {href && <ChevronRight size={17} className="shrink-0 text-muted-foreground" />}
    </>
  );
  const styles = "flex items-center gap-3 px-4 py-4 sm:px-5";
  return href ? (
    <Link href={href} className={styles + " hover:bg-accent/60"}>
      {body}
    </Link>
  ) : (
    <div className={styles}>{body}</div>
  );
}

const messages: Record<string, string> = {
  student: "Acceso y plan guardados.",
  course: "Curso guardado.",
  lesson: "Clase guardada.",
  internship: "Pasantía guardada.",
  masterclass: "Masterclass guardada.",
  grade: "La nota ya está disponible para el estudiante.",
  retry: "Nuevo intento habilitado.",
  submit: "Clase registrada.",
  subscribe: "¡Ya estás inscripto! Podés volver a este curso desde Mis cursos.",
  profile: "Datos actualizados.",
  apply: "Tu lugar está confirmado. Lo vas a ver en tu agenda.",
  cancel: "Cancelaste tu inscripción y liberaste el cupo.",
};
export function Notice({ ok }: { ok?: string }) {
  return ok && Object.hasOwn(messages, ok) ? (
    <p
      role="status"
      className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm font-medium text-primary"
    >
      <CheckCircle2 className="size-4 shrink-0" />
      {messages[ok]}
    </p>
  ) : null;
}
