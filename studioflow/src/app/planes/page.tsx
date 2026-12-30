import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { isTier } from "@/modules/mercadopago/plans";
import { EnrollmentForm } from "./enrollment-form";

export const metadata: Metadata = {
  title: "Planes del aula virtual",
  description: "Elegí tu suscripción mensual Base o Full para estudiar en LatinVM.",
};

const notices = {
  invalid: "Revisá tu correo, el plan elegido y la autorización de cobro mensual.",
  busy: "Esperá unos minutos antes de volver a intentar la inscripción.",
  unavailable: "El pago no está disponible en este momento. Volvé a intentarlo más tarde.",
  error: "No pudimos abrir Mercado Pago. Si todavía no pagaste, volvé a intentar en unos minutos con el mismo correo y plan.",
  existing: "No pudimos iniciar otra suscripción. Si ya tenés cuenta, ingresá y revisá tu plan. Si dejaste un pago pendiente, retomalo desde el navegador original o contactá al estudio.",
};

type Props = {
  searchParams: Promise<{ tier?: string | string[]; notice?: string | string[] }>;
};

export default async function PlansPage({ searchParams }: Props) {
  const { tier, notice } = await searchParams;
  const message = typeof notice === "string" && Object.hasOwn(notices, notice)
    ? notices[notice as keyof typeof notices]
    : undefined;

  return (
    <div className="flex min-h-dvh flex-col" data-mp-subscriptions-page="without-plan-pending">
      <header className="bg-[#27243e] text-white">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-8">
          <a href={process.env.LATINVM_SITE_URL || "https://www.latinvm.com/"} aria-label="LatinVM, ir al sitio">
            <svg viewBox="320 234 562 171" aria-hidden className="w-27 sm:w-36">
              <defs>
                <filter id="plans-logo" colorInterpolationFilters="sRGB">
                  <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  2 0 0 0 -.85" />
                </filter>
              </defs>
              <image href="/branding/latinvm-logo.webp" width="1200" height="649" filter="url(#plans-logo)" />
            </svg>
          </a>
          <div className="flex items-center gap-3 sm:gap-6">
            <ThemeToggle />
            <Link href="/login" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium hover:underline">
              Ingresar <ArrowUpRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto my-auto w-full max-w-6xl px-4 py-7 sm:px-8 sm:py-14">
        <EnrollmentForm initialTier={isTier(tier) ? tier : "base"} message={message} />
      </main>
    </div>
  );
}
