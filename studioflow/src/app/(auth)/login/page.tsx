import { PasswordInput } from "@/components/ui/password-input";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, CalendarDays, Users } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { loginAction } from "@/app/(auth)/actions";
import { needsLocalSetup } from "@/lib/local-development";
import { localServiceWarning } from "@/lib/supabase/local-availability";

export const metadata: Metadata = {
  title: "Ingresar",
  description: "Acceso para gestionar reservas, membresías y operación diaria.",
};

const errorMessages: Record<string, { title: string; description: string }> = {
  invalid_credentials: {
    title: "Credenciales inválidas",
    description: "Revisá el email y la contraseña e intentá nuevamente.",
  },
  profile_not_found: {
    title: "Acceso incompleto",
    description:
      "Tu usuario existe pero todavía no tiene un perfil operativo asignado.",
  },
  missing_credentials: {
    title: "Faltan datos",
    description: "Necesitamos email y contraseña para iniciar sesión.",
  },
  account_inactive: {
    title: "Cuenta no disponible",
    description:
      "Tu cuenta está inactiva o suspendida. Contactá a un administrador.",
  },
  rate_limited: {
    title: "Demasiados intentos",
    description: "Esperá unos minutos antes de volver a intentar.",
  },
  temporarily_unavailable: {
    title: "Acceso temporalmente no disponible",
    description: "Probá nuevamente en unos minutos.",
  },
};

const statusMessages: Record<string, { title: string; description: string }> = {
  password_reset: {
    title: "Contraseña actualizada",
    description: "Ya podés ingresar con tu nueva contraseña.",
  },
};

type LoginPageProps = {
  searchParams: Promise<{
    error?: string;
    next?: string;
    status?: string;
  }>;
};

const features = [
  {
    icon: CalendarDays,
    title: "Agenda centralizada",
    desc: "Visualizá disponibilidad por espacio y horario antes de confirmar cada reserva.",
  },
  {
    icon: Users,
    title: "Membresías bajo control",
    desc: "Administrá planes, renovaciones y cupos disponibles sin planillas paralelas.",
  },
  {
    icon: CheckCircle2,
    title: "Operación más clara",
    desc: "Detectá vencimientos, ocupación y pendientes desde un solo panel.",
  },
];

function StudioLogo({ id }: { id: string }) {
  return (
    <svg viewBox="320 234 562 171" role="img" aria-label="LatinVM" className="w-36">
      <defs>
        <filter id={id} colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  2 0 0 0 -.85" />
        </filter>
      </defs>
      <image href="/branding/latinvm-logo.webp" width="1200" height="649" filter={`url(#${id})`} />
    </svg>
  );
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const setup = needsLocalSetup();
  const serviceWarning = setup ? null : await localServiceWarning();
  const alert = !setup && params.error ? errorMessages[params.error] : null;
  const statusAlert = !setup && params.status ? statusMessages[params.status] : null;

  return (
    <main className="relative flex min-h-dvh bg-background">
      <ThemeToggle className="absolute top-3 right-3 z-10 sm:top-5 sm:right-5" />
      <div className="relative hidden overflow-hidden lg:flex lg:w-[55%] xl:w-[60%]">
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(145deg, #353952 0%, #293045 45%, #222b3d 100%)",
          }}
        />

        <div
          className="pointer-events-none absolute -left-24 -top-24 h-[500px] w-[500px] rounded-full opacity-20"
          style={{
            background:
              "radial-gradient(circle, oklch(0.72 0.17 280) 0%, transparent 70%)",
          }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-32 right-0 h-[400px] w-[400px] rounded-full opacity-10"
          style={{
            background:
              "radial-gradient(circle, oklch(0.65 0.20 300) 0%, transparent 70%)",
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col justify-between gap-8 p-10 xl:p-14">
          <StudioLogo id="logo-desktop" />

          <div className="space-y-8">
            <div className="space-y-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-violet-200">
                Gestión del estudio
              </p>
              <h2 className="text-4xl font-bold leading-tight tracking-tight text-white xl:text-5xl">
                Tu agenda en LatinVM
              </h2>
              <p className="max-w-md text-base leading-relaxed text-slate-300">
                Consultá los horarios del estudio, tus reservas y los cupos de tu plan.
              </p>
            </div>

            <ul className="space-y-4" role="list">
              {features.map((feature) => {
                const Icon = feature.icon;
                return (
                  <li key={feature.title} className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-primary/20">
                      <Icon className="h-3.5 w-3.5 text-violet-200" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">{feature.title}</p>
                      <p className="mt-0.5 text-xs text-slate-300">{feature.desc}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <p className="text-sm text-slate-300">Reconquista 617 · Buenos Aires</p>
        </div>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center px-5 pt-20 pb-10 lg:px-12">
        <div className="mb-8 rounded-xl bg-[#293045] px-5 py-3 lg:hidden">
          <StudioLogo id="logo-mobile" />
        </div>

        <div className="w-full max-w-sm space-y-7">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Ingresá a tu cuenta
            </h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Usá el email y la contraseña de tu cuenta del estudio.
            </p>
          </div>

          {statusAlert && (
            <Alert className="border-emerald-200 bg-emerald-50 dark:border-emerald-500/30 dark:bg-emerald-500/10">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <AlertTitle className="text-emerald-800 dark:text-emerald-300">
                {statusAlert.title}
              </AlertTitle>
              <AlertDescription className="text-emerald-700 dark:text-emerald-400">
                {statusAlert.description}
              </AlertDescription>
            </Alert>
          )}

          {setup && (
            <Alert role="status">
              <AlertTitle>Vista previa local</AlertTitle>
              <AlertDescription>El ingreso se habilitará cuando se conecte la base de datos de LatinVM.</AlertDescription>
            </Alert>
          )}

          {serviceWarning && (
            <Alert variant="destructive">
              <AlertTitle>Acceso temporalmente no disponible</AlertTitle>
              <AlertDescription>
                {serviceWarning}
                <form method="get" action="/login" className="mt-3">
                  {params.next && <input type="hidden" name="next" value={params.next} />}
                  <Button type="submit" variant="outline" size="sm">Volver a comprobar</Button>
                </form>
              </AlertDescription>
            </Alert>
          )}

          {alert && !serviceWarning && (
            <Alert variant="destructive">
              <AlertTitle>{alert.title}</AlertTitle>
              <AlertDescription>{alert.description}</AlertDescription>
            </Alert>
          )}

          <form action={setup ? undefined : loginAction} className="space-y-5" hidden={Boolean(serviceWarning)}>
            <input type="hidden" name="next" value={params.next ?? ""} />

            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-sm font-medium">
                Email
              </Label>
              <Input
                id="email"
                disabled={setup}
                name="email"
                type="email"
                autoComplete="email"
                placeholder="nombre@tuestudio.com"
                required
                className="h-11"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-sm font-medium">
                  Contraseña
                </Label>
                {!setup && <Button
                  asChild
                  variant="link"
                  className="h-auto px-0 text-xs text-muted-foreground hover:text-foreground"
                >
                  <Link href="/forgot-password">Olvidé mi contraseña</Link>
                </Button>}
              </div>
              <PasswordInput
                id="password"
                disabled={setup}
                name="password"
                autoComplete="current-password"
                placeholder="••••••••"
                required
                className="h-11"
              />
            </div>

            <Button
              type="submit"
              disabled={setup}
              className="h-10 w-full rounded-xl text-sm font-semibold shadow-sm shadow-primary/20"
            >
              Ingresar a LatinVM
            </Button>
          </form>

          <a
            className="block text-center text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
            href={process.env.LATINVM_SITE_URL || "https://www.latinvm.com/"}
          >
            Volver a la web de LatinVM
          </a>
        </div>
      </div>
    </main>
  );
}
