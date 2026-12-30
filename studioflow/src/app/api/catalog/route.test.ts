import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "./route";

const mocks = vi.hoisted(() => ({
  context: vi.fn(), read: vi.fn(), publish: vi.fn(), upload: vi.fn(),
}));
vi.mock("@/lib/env", () => ({ getEnv: () => ({ APP_URL: "https://panel.test" }) }));
vi.mock("@/modules/auth/queries", () => ({ getCurrentAuthContext: mocks.context }));
vi.mock("@/modules/website/store", () => ({ readPublication: mocks.read, publishCatalog: mocks.publish }));
vi.mock("@/modules/website/upload", () => ({ uploadWebImage: mocks.upload }));

const content = { photos: [], works: [], revision: "6f974858-8d55-4d9f-bbd7-af3519e2b19e" };
const request = (action = "publish", data: unknown = content, origin = "https://panel.test") =>
  new Request("https://panel.test/api/catalog?action=" + action, {
    method: "POST", headers: { origin, "x-latinvm-editor": "1" }, body: JSON.stringify(data),
  });

describe("web de LatinVM", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.context.mockResolvedValue({ profile: { id: "test", role: "super_admin", status: "active" } });
  });
  it("lee la publicación sin sesión y sin cachear la respuesta", async () => {
    mocks.read.mockResolvedValue(content);
    const response = await GET();
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual(content);
    expect(mocks.context).not.toHaveBeenCalled();
  });
  it.each(["admin", "member", "collaborator", "operator", "super_admin"])("rechaza un perfil sin permiso o suspendido (%s)", async role => {
    mocks.context.mockResolvedValue({ profile: { role, status: role === "super_admin" ? "suspended" : "active" } });
    for (const action of ["publish", "upload"]) expect((await POST(request(action))).status).toBe(403);
    expect(mocks.publish).not.toHaveBeenCalled();
    expect(mocks.upload).not.toHaveBeenCalled();
  });
  it("rechaza publicar con una contraseña que aún requiere reemplazo", async () => {
    mocks.context.mockResolvedValue({ profile: { role: "super_admin", status: "active", mustChangePassword: true } });
    expect((await POST(request())).status).toBe(403);
    expect(mocks.publish).not.toHaveBeenCalled();
  });
  it("rechaza peticiones sin sesión o de otro origen", async () => {
    mocks.context.mockResolvedValue(null);
    expect((await POST(request())).status).toBe(401);
    expect((await POST(request("upload", {}, "https://example.org"))).status).toBe(403);
    expect(mocks.publish).not.toHaveBeenCalled();
  });
  it("valida el contenido y detecta ediciones simultáneas", async () => {
    expect((await POST(request("publish", { ...content, photos: [{ title: "x", image: "javascript:1" }] }))).status).toBe(400);
    expect(mocks.publish).not.toHaveBeenCalled();
    mocks.publish.mockResolvedValueOnce("conflict").mockResolvedValueOnce(content);
    expect((await POST(request())).status).toBe(409);
    expect((await POST(request())).status).toBe(200);
    expect(mocks.publish).toHaveBeenCalledWith("test", content.revision, { photos: [], works: [] });
  });
  it("acepta imágenes solo con sesión de superadministración", async () => {
    mocks.upload.mockResolvedValueOnce(null).mockResolvedValueOnce("https://example.org/test.webp");
    expect((await POST(request("upload"))).status).toBe(400);
    expect((await POST(request("upload"))).status).toBe(201);
  });
});
