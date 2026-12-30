import { NextRequest, NextResponse } from "next/server";
import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const updateSession = vi.fn(
  async (_request: NextRequest, requestHeaders?: Headers) =>
    NextResponse.next({ request: { headers: requestHeaders } }),
);

vi.mock("@/lib/supabase/proxy", () => ({ updateSession }));

const baselineHeaders = {
  "content-security-policy": "default-src 'self'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
  "x-frame-options": "DENY",
};

function expectSecurityHeaders(response: Response) {
  for (const [name, value] of Object.entries(baselineHeaders)) {
    expect(response.headers.get(name)).toContain(value);
  }
}

describe("proxy security headers", () => {
  afterEach(() => vi.unstubAllEnvs());

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://studioflow.supabase.co";
    delete process.env.CSP_REPORT_ONLY;
  });

  it("mantiene el panel y el portal cerrados sin Supabase, incluso con cookies previas", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("CI", "");
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("STUDIOFLOW_LOCAL", "true");
    vi.stubEnv("APP_URL", "http://localhost:4174");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    const { proxy } = await import("@/proxy");
    for (const path of ["/", "/admin/bookings", "/member"]) {
      const response = await proxy(new NextRequest("http://localhost:4174" + path, {
        headers: { cookie: "sb-project-auth-token=session" },
      }));
      expect(response.headers.get("location")).toBe("http://localhost:4174/login");
      expectSecurityHeaders(response);
    }
    expect(updateSession).not.toHaveBeenCalled();
    vi.stubEnv("NODE_ENV", "production");
    await expect(proxy(new NextRequest("https://example.com/login"))).rejects.toThrow("NEXT_PUBLIC_SUPABASE_URL");
  });

  it("aplica headers a una pagina publica y pasa el CSP al render", async () => {
    const { proxy } = await import("@/proxy");
    const response = await proxy(new NextRequest("https://studioflow.test/login"));

    expectSecurityHeaders(response);
    expect(
      response.headers.get("x-middleware-request-content-security-policy"),
    ).toContain("nonce-");
  });

  it("admite imágenes HTTPS de la galería en Reservar y conserva las restricciones en los demás portales", async () => {
    const { proxy } = await import("@/proxy");
    for (const path of ["/member/bookings/new", "/member/spaces/abc", "/member/bookings", "/estudiante", "/login"]) {
      const response = await proxy(new NextRequest("https://studioflow.test" + path, {
        headers: { cookie: "sb-project-auth-token=session" },
      }));
      const policy = response.headers.get("content-security-policy")!;
      const images = policy.split(";").find((value) => value.trim().startsWith("img-src"))!;
      expect(images.split(" ").includes("https:")).toBe(path === "/member/bookings/new" || path === "/member/spaces/abc");
      expect(policy).toContain("frame-src https://www.youtube.com;");
    }
  });

  it("aplica headers al redirect de una ruta admin sin sesion", async () => {
    const { proxy } = await import("@/proxy");
    const response = await proxy(new NextRequest("https://studioflow.test/admin"));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "https://studioflow.test/login?next=%2Fadmin",
    );
    expectSecurityHeaders(response);
  });

  it.each(["/admin", "/member"])(
    "aplica headers y revalida la sesion en %s",
    async (pathname) => {
      const { proxy } = await import("@/proxy");
      const request = new NextRequest(`https://studioflow.test${pathname}`, {
        headers: { cookie: "sb-project-auth-token=session" },
      });

      const response = await proxy(request);

      expect(updateSession).toHaveBeenCalled();
      expectSecurityHeaders(response);
      expect(
        response.headers.get("x-middleware-request-content-security-policy"),
      ).toContain("nonce-");
    },
  );

  it("cubre paginas y excluye assets y prefetch", async () => {
    const { config } = await import("@/proxy");

    expect(
      unstable_doesMiddlewareMatch({ config, nextConfig: {}, url: "/login" }),
    ).toBe(true);
    expect(
      unstable_doesMiddlewareMatch({ config, nextConfig: {}, url: "/admin" }),
    ).toBe(true);

    for (const url of [
      "/_next/static/chunk.js",
      "/_next/image?url=%2Flogo.png",
      "/favicon.ico",
    ]) {
      expect(unstable_doesMiddlewareMatch({ config, nextConfig: {}, url })).toBe(false);
    }

    expect(
      unstable_doesMiddlewareMatch({
        config,
        nextConfig: {},
        url: "/member",
        headers: { "next-router-prefetch": "1" },
      }),
    ).toBe(false);
  });
});
