import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isLocalDevelopment, needsLocalSetup } from "@/lib/local-development";

describe("modo local de StudioFlow", () => {
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("STUDIOFLOW_LOCAL", "true");
    vi.stubEnv("APP_URL", "http://localhost:4174");
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("CI", "");
  });
  afterEach(() => { vi.unstubAllEnvs(); });

  it("solo permite abrir el ingreso sin Supabase en la copia local de LatinVM", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    expect(needsLocalSetup()).toBe(true);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    expect(needsLocalSetup()).toBe(false);
  });

  it("requiere el inicio local explícito", () => {
    expect(isLocalDevelopment()).toBe(true);
    vi.stubEnv("STUDIOFLOW_LOCAL", "");
    expect(isLocalDevelopment()).toBe(false);
  });

  it.each([
    ["NODE_ENV", "production"],
    ["VERCEL", "1"],
    ["CI", "true"],
    ["APP_URL", "http://127.0.0.1:3000"],
    ["APP_URL", "https://app.example.com"],
  ])("no relaja la configuración cuando %s vale %s", (name, value) => {
    vi.stubEnv(name, value);
    expect(isLocalDevelopment()).toBe(false);
  });
});
