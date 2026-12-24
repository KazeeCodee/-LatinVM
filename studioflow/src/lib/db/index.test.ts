import { rootCertificates } from "node:tls";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getDatabasePoolMax, serverPoolOptions } from "@/lib/db";
import { databaseTlsOptions } from "./tls.mjs";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("databaseTlsOptions", () => {
  const database = "postgresql://postgres.example@aws-1-us-east-1.pooler.supabase.com:5432/postgres";

  it("verifica el certificado y el hostname del pooler sin incorporar el usuario", () => {
    const ca = rootCertificates[0];
    vi.stubEnv("SUPABASE_DB_CA_BASE64", Buffer.from(ca).toString("base64"));
    expect(databaseTlsOptions(database)).toEqual({
      ssl: { ca, rejectUnauthorized: true, servername: "aws-1-us-east-1.pooler.supabase.com" },
    });
  });

  it("rechaza un certificado mal configurado", () => {
    vi.stubEnv("SUPABASE_DB_CA_BASE64", "invalid");
    expect(() => databaseTlsOptions(database)).toThrow(/certificado/);
  });

  it("respeta las opciones de conexión cuando no se especifica una CA", () => {
    vi.stubEnv("SUPABASE_DB_CA_BASE64", "");
    expect(databaseTlsOptions(database)).toEqual({});
  });
});

describe("getDatabasePoolMax", () => {
  it("libera las sesiones inactivas del servidor de Vercel", () => {
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("DATABASE_POOL_MAX", "1");
    expect(getDatabasePoolMax()).toBe(1);
    expect(serverPoolOptions()).toEqual({ idle_timeout: 4, connect_timeout: 8, max_lifetime: 90 });
  });

  it("permite lecturas paralelas en desarrollo y descarta límites fraccionarios", () => {
    vi.stubEnv("NODE_ENV", "development");
    for (const value of ["", "1.5", "-1", "NaN"]) {
      vi.stubEnv("DATABASE_POOL_MAX", value);
      expect(getDatabasePoolMax()).toBe(3);
    }
  });

  it("usa cinco conexiones por defecto en produccion", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_POOL_MAX", "");

    expect(getDatabasePoolMax()).toBe(5);
  });

  it("respeta un limite positivo configurado", () => {
    vi.stubEnv("DATABASE_POOL_MAX", "3");

    expect(getDatabasePoolMax()).toBe(3);
  });
});
