import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { isLocalDevelopment } from "@/lib/local-development";

export async function localServiceWarning() {
  if (!isLocalDevelopment()) return null;

  try {
    const env = getEnv();
    const settings = await fetch(new URL("/auth/v1/settings", env.NEXT_PUBLIC_SUPABASE_URL), {
      headers: { apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(4500),
    });
    if (!settings.ok) return "No se pudo verificar el acceso al servicio de autenticación.";
    if ((await settings.json()).external?.email !== true) {
      return "El ingreso por correo está deshabilitado en Supabase.";
    }
  } catch {
    return "No hay conexión con el servicio de autenticación de Supabase.";
  }

  try {
    // Verify the application schema without reading a single customer record.
    await getDb().execute(sql`select id, role, status from public.profiles limit 0`);
  } catch {
    return "El servicio de autenticación responde, pero no se pudo consultar la base de LatinVM.";
  }
  return null;
}
