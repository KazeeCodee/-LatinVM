import { setDefaultResultOrder } from "node:dns";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@/lib/db/schema";
import { getEnv } from "@/lib/env";
import { isLocalDevelopment } from "@/lib/local-development";
import { databaseTlsOptions } from "./tls.mjs";

// Next can reload server modules independently. Reuse the development
// pool across route bundles, but always bind Drizzle to the current schema.
const development = globalThis as typeof globalThis & {
  studioFlowPool?: { url: string; client: postgres.Sql };
};
let client: postgres.Sql | null = null;
let db: ReturnType<typeof drizzle<typeof schema>> | null = null;

// Prefer IPv4 when both address families are available.
setDefaultResultOrder("ipv4first");

export function getDatabasePoolMax() {
  const configuredMax = Number(process.env.DATABASE_POOL_MAX);

  if (Number.isSafeInteger(configuredMax) && configuredMax > 0) {
    return configuredMax;
  }

  return process.env.NODE_ENV === "production" ? 5 : 3;
}

function getClient() {
  if (client) {
    return client;
  }

  const { DATABASE_URL } = getEnv();
  const dev = process.env.NODE_ENV === "development";
  if (dev && development.studioFlowPool?.url === DATABASE_URL) {
    client = development.studioFlowPool.client;
    return client;
  }
  client = postgres(DATABASE_URL, {
    max: getDatabasePoolMax(),
    prepare: false,
    ...databaseTlsOptions(DATABASE_URL),
    ...(isLocalDevelopment() ? { connect_timeout: 5 } : {}),
  });

  if (dev) development.studioFlowPool = { url: DATABASE_URL, client };
  return client;
}

export function getDb() {
  if (db) {
    return db;
  }

  db = drizzle(getClient(), { schema });
  return db;
}

export { schema };
