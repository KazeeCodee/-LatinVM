import { setDefaultResultOrder } from "node:dns";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@/lib/db/schema";
import { getEnv } from "@/lib/env";
import { isLocalDevelopment } from "@/lib/local-development";
import { databaseTlsOptions } from "./tls.mjs";

// Share a small pool across route bundles in the same server process.
// Bind Drizzle to the current schema even when Next reloads a module.
const pools = globalThis as typeof globalThis & {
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

export function serverPoolOptions() {
  if (process.env.VERCEL === "1") {
    return { idle_timeout: 4, connect_timeout: 8, max_lifetime: 90 };
  }
  return isLocalDevelopment() ? { connect_timeout: 5 } : {};
}

function getClient() {
  if (client) {
    return client;
  }

  const { DATABASE_URL } = getEnv();
  const shared = process.env.NODE_ENV === "development" || process.env.VERCEL === "1";
  if (shared && pools.studioFlowPool?.url === DATABASE_URL) {
    client = pools.studioFlowPool.client;
    return client;
  }
  client = postgres(DATABASE_URL, {
    max: getDatabasePoolMax(),
    prepare: false,
    ...databaseTlsOptions(DATABASE_URL),
    ...serverPoolOptions(),
  });

  if (shared) pools.studioFlowPool = { url: DATABASE_URL, client };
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
