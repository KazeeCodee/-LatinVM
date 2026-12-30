import { cookies } from "next/headers";
import Link from "next/link";
import { z } from "zod";
import { Mail, Clock3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { publicReceipt } from "@/modules/mercadopago/store";
import { plans } from "@/modules/mercadopago/plans";
import { checkEnrollment } from "../actions";

export const metadata = { title: "Estado de tu inscripción" };

export default async function Receipt() {
  const ref = z.uuid().safeParse((await cookies()).get("academy-checkout")?.value);
  const row = ref.success ? await publicReceipt(ref.data) : null;
  const ready = row?.paid && row.sent;
  const cancelled = !row?.paid && row?.status === "cancelled";
  return (
    <main className="flex min-h-dvh items-center justify-center bg-muted/40 px-5">
      <section className="w-full max-w-md space-y-5 rounded-2xl border bg-card p-7 shadow-sm">
        {ready ? <Mail className="text-primary" /> : <Clock3 className="text-primary" />}
        <p className="text-sm text-muted-foreground">LatinVM · {row ? "Plan " + plans[row.tier].name : "Aula virtual"}</p>
        <h1 className="text-2xl font-bold">{ready ? "Tu plan está activo" : cancelled ? "Suscripción cancelada" :
          row?.paid ? "Pago aprobado" : row ? "Esperando el primer pago" : "Tu inscripción"}</h1>
        <p className="text-sm leading-6 text-muted-foreground">{ready ?
          "Revisá tu correo. Si ya tenías una cuenta, seguí usando tu contraseña. Si es tu primer ingreso, seguí las instrucciones del mensaje." :
          cancelled ? "No hay una suscripción activa para esta inscripción." :
          row?.paid ? "Estamos preparando el acceso. Te vamos a avisar por correo." :
          "Cuando Mercado Pago confirme el primer cobro, vas a recibir las instrucciones por correo. Si ya autorizaste el pago, no hace falta volver a pagar."}</p>
        {row && !ready && !cancelled && <form action={checkEnrollment}><Button className="w-full">Actualizar estado</Button></form>}
        <Button asChild className="w-full" variant={ready ? "default" : "outline"}>
          <Link href={cancelled ? "/planes" : "/login"}>{cancelled ? "Ver planes" : "Ingresar a LatinVM"}</Link>
        </Button>
      </section>
    </main>
  );
}
