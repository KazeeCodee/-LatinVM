"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { ArrowRight, Check, GraduationCap, LoaderCircle, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatAmount, plans, type Tier } from "@/modules/mercadopago/plans";
import { beginEnrollment } from "./actions";

const courses = "Cursos del aula virtual";
const benefits: Record<Tier, string[]> = {
  base: [courses],
  full: [courses, "Postulación a pasantías en el estudio", "Masterclasses presenciales"],
};

type Props = { initialTier: Tier; message?: string };

function Choices({ initialTier, message }: Props) {
  const [tier, setTier] = useState(initialTier);
  const { pending } = useFormStatus();

  return (
    <fieldset
      disabled={pending}
      className="group grid min-w-0 items-center gap-6 md:grid-cols-[1.1fr_1fr] lg:gap-16"
    >
      <div className="min-w-0">
        <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-primary">
          <GraduationCap className="size-5" aria-hidden /> Aula virtual
        </p>
        <h1 className="mb-5 text-3xl font-bold tracking-tight sm:mb-7 lg:text-[2.5rem] lg:leading-tight">
          Elegí tu plan de estudio
        </h1>
        <fieldset className="grid min-w-0 gap-3">
          <legend className="sr-only">Planes mensuales</legend>
          {(["base", "full"] as const).map((key) => (
            <label
              key={key}
              className="cursor-pointer rounded-2xl border-2 border-border bg-card p-4 transition-colors hover:border-primary/50 has-checked:border-primary has-checked:bg-primary/5 has-focus-visible:ring-3 has-focus-visible:ring-ring/40 sm:p-5"
            >
              <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <span className="flex items-center gap-2.5 text-xl font-semibold">
                  <input
                    type="radio"
                    id={`tier-${key}`}
                    name="tier"
                    value={key}
                    checked={tier === key}
                    onChange={() => setTier(key)}
                    className="size-5 cursor-pointer accent-primary"
                    required
                  />
                  {plans[key].name}
                </span>
                <span className="flex items-baseline gap-1.5">
                  <strong className="text-xl font-bold tracking-tight tabular-nums sm:text-2xl">
                    {formatAmount(plans[key].amount)}
                  </strong>
                  <span className="text-xs font-medium text-muted-foreground">ARS / mes</span>
                </span>
              </span>
              <span className="mt-3 grid gap-1.5 text-sm">
                {benefits[key].map((benefit) => (
                  <span className="flex gap-2" key={benefit}>
                    <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden /> {benefit}
                  </span>
                ))}
              </span>
            </label>
          ))}
        </fieldset>
      </div>

      <section className="min-w-0 space-y-5 rounded-2xl border bg-card p-5 shadow-sm sm:p-7">
        <h2 className="text-2xl font-semibold tracking-tight">Tu inscripción</h2>
        {message && (
          <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            {message}
          </p>
        )}
        <div className="space-y-2">
          <label htmlFor="email" className="block text-sm font-medium">Correo electrónico</label>
          <Input
            type="email" name="email" id="email" placeholder="tu@correo.com" autoComplete="email"
            autoCapitalize="none" spellCheck={false} maxLength={254} required aria-describedby="email-hint"
            className="h-12 bg-background/40"
          />
          <p id="email-hint" className="text-sm leading-relaxed text-muted-foreground">
            Si ya sos creador, usá el mismo correo para sumar el aula a tu panel y conservar tu contraseña.
          </p>
        </div>
        <label className="flex cursor-pointer items-start gap-3 border-t pt-5 text-sm leading-relaxed">
          <input key={tier} type="checkbox" name="consent" value="yes" required className="mt-0.5 size-5 shrink-0 accent-primary" />
          <span>
            Autorizo el cobro automático de{" "}
            {/* Match the checked radio even before React hydrates the form. */}
            <strong className="group-has-[#tier-full:checked]:hidden">{formatAmount(plans.base.amount)}</strong>
            <strong className="hidden group-has-[#tier-full:checked]:inline">{formatAmount(plans.full.amount)}</strong>
            <strong> ARS por mes</strong> a través de Mercado Pago hasta que cancele la suscripción.
          </span>
        </label>
        <Button
          type="submit"
          size="lg"
          data-mp-subscription-cta="without-plan-pending"
          className="h-12 w-full gap-2 rounded-xl font-semibold"
          disabled={pending}
          aria-busy={pending}
        >
          {pending ? (
            <><LoaderCircle className="motion-safe:animate-spin" aria-hidden /> Abriendo Mercado Pago…</>
          ) : (
            <>Continuar a Mercado Pago <ArrowRight aria-hidden /></>
          )}
        </Button>
        <p className="flex gap-2.5 text-sm leading-relaxed text-muted-foreground">
          <Mail className="mt-1 size-4 shrink-0" aria-hidden />
          <span>
            Si es tu primera vez en LatinVM, te enviaremos una contraseña temporal por correo cuando se confirme el primer pago.
          </span>
        </p>
      </section>
    </fieldset>
  );
}

export function EnrollmentForm(props: Props) {
  return (
    <form action={beginEnrollment}>
      <Choices {...props} />
    </form>
  );
}
