import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import nextEnv from "@next/env";

const require = createRequire(import.meta.url);
nextEnv.loadEnvConfig(process.cwd(), true);

function projectRef() {
  try {
    const auth = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL);
    const db = new URL(process.env.DATABASE_URL);
    const ref = /^([a-z0-9]{20})\.supabase\.co$/.exec(auth.hostname)?.[1];
    if (!ref || auth.protocol !== "https:" || auth.port || auth.username || auth.password) return;
    if (!["postgres:", "postgresql:"].includes(db.protocol) || !db.password) return;
    const direct = db.hostname === "db." + ref + ".supabase.co";
    const pooled = db.hostname.endsWith(".pooler.supabase.com") &&
      decodeURIComponent(db.username).endsWith("." + ref);
    if (direct || pooled) return ref;
  } catch {
    // Never print a connection string in a configuration error.
  }
}

const ref = projectRef();
const configured = ["NEXT_PUBLIC_SUPABASE_URL", "DATABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"]
  .some((key) => process.env[key]);
if (configured && (!ref || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)) {
  console.error("Revisá .env.local. Auth y PostgreSQL deben pertenecer al mismo proyecto de Supabase.");
  process.exit(1);
}

if (configured && !process.env.SUPABASE_SERVICE_ROLE_KEY) {
  console.warn("Falta la clave privada de Supabase para administrar cuentas y archivos del estudio.");
}

console.log(configured
  ? "LatinVM usa Supabase " + ref + ". Las operaciones afectan datos reales."
  : "Gestión de LatinVM sin configurar. El ingreso permanecerá deshabilitado.");
const server = spawn(process.execPath, [
  require.resolve("next/dist/bin/next"), "dev", "--hostname", "127.0.0.1", "--port", "4174",
], {
  stdio: "inherit",
  env: {
    ...process.env,
    APP_URL: "http://localhost:4174",
    STUDIOFLOW_LOCAL: "true",
    EMAIL_TRANSPORT_MODE: "log",
  },
});
server.on("exit", (code) => { process.exitCode = code ?? 1; });
