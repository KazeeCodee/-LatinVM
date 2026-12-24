import { describe, expect, it } from "vitest";
import { envSchema } from "@/lib/env";

describe("envSchema", () => {
  const minimumEnv = {
    NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
    SUPABASE_SERVICE_ROLE_KEY: "service-role-key",
    DATABASE_URL: "postgres://user:pass@localhost:5432/db",
  };

  it("acepta las variables minimas requeridas", () => {
    const result = envSchema.parse(minimumEnv);

    expect(result.NEXT_PUBLIC_SUPABASE_URL).toContain("supabase.co");
  });

  it("admite la edición con sesión en local y exige la clave de administración en producción", () => {
    const local = { ...minimumEnv, NODE_ENV: "development", SUPABASE_SERVICE_ROLE_KEY: undefined };
    expect(envSchema.safeParse(local).success).toBe(true);
    const production = envSchema.safeParse({
      ...local, NODE_ENV: "production", APP_URL: "https://example.org",
      CRON_SECRET: "test", REDIS_URL: "redis://localhost:6379", EMAIL_TRANSPORT_MODE: "log",
    });
    expect(production.success).toBe(false);
    if (!production.success) expect(production.error.issues[0].path).toEqual(["SUPABASE_SERVICE_ROLE_KEY"]);
  });

  it("permite omitir Redis en producción solo al elegir el contador compartido de Postgres", () => {
    const env = {
      ...minimumEnv, NODE_ENV: "production", APP_URL: "https://example.org",
      CRON_SECRET: "test", EMAIL_TRANSPORT_MODE: "log",
    };
    expect(envSchema.safeParse({ ...env, RATE_LIMIT_STORE: "postgres" }).success).toBe(true);
    for (const RATE_LIMIT_STORE of [undefined, "memory", "redis"]) {
      expect(envSchema.safeParse({ ...env, RATE_LIMIT_STORE }).success).toBe(false);
    }
  });

  it("exige origen HTTPS y secretos operativos en produccion", () => {
    const result = envSchema.safeParse({
      ...minimumEnv,
      NODE_ENV: "production",
      APP_URL: "http://studioflow.example",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.map((issue) => issue.path[0])).toEqual(
        expect.arrayContaining(["APP_URL", "CRON_SECRET", "REDIS_URL"]),
      );
    }
  });

  it("exige remitente y API key cuando Resend esta habilitado", () => {
    const result = envSchema.safeParse({
      ...minimumEnv,
      NODE_ENV: "production",
      APP_URL: "https://studioflow.example",
      CRON_SECRET: "cron-secret",
      REDIS_URL: "rediss://default:password@redis.example:6379",
      EMAIL_TRANSPORT_MODE: "resend",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.map((issue) => issue.path[0])).toEqual(
        expect.arrayContaining(["EMAIL_FROM", "RESEND_API_KEY"]),
      );
    }
  });

  it("exige elegir explicitamente el transporte de email en produccion", () => {
    const result = envSchema.safeParse({
      ...minimumEnv,
      NODE_ENV: "production",
      APP_URL: "https://studioflow.example",
      CRON_SECRET: "cron-secret",
      REDIS_URL: "rediss://default:password@redis.example:6379",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.map((issue) => issue.path[0])).toContain(
        "EMAIL_TRANSPORT_MODE",
      );
    }
  });

  it("permite HTTP solamente para desarrollo local", () => {
    expect(
      envSchema.safeParse({
        ...minimumEnv,
        NODE_ENV: "development",
        APP_URL: "http://localhost:3000",
      }).success,
    ).toBe(true);
    expect(
      envSchema.safeParse({
        ...minimumEnv,
        NODE_ENV: "development",
        APP_URL: "http://studioflow.example",
      }).success,
    ).toBe(false);
  });
});
