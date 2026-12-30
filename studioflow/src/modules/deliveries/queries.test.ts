import { drizzle } from "drizzle-orm/pg-proxy";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { activeFolder, bookingDelivery } from "./queries";
import { getRecordingRegistry } from "./registry-queries";

const query = vi.fn();
const db = drizzle(query);
vi.mock("@/lib/db", () => ({ getDb: () => db }));

describe("Grabaciones de cuentas con dos áreas", () => {
  const booking = "d3da6ecf-f28e-4c98-9b1a-6590dcc36e08";
  const creator = {
    id: "f1a71f95-e6e4-4a7c-b5c4-ecdac464b24a", fullName: "Ana", email: "ana@example.com",
    role: "member" as const, status: "active" as const, dualAccess: true,
  };
  beforeEach(() => { query.mockReset().mockResolvedValue({ rows: [] }); });

  it("exige la ficha de creador activa del titular para cada lectura, cualquiera sea su rol original", async () => {
    await bookingDelivery(booking, creator);
    await activeFolder(booking, creator.id);
    expect(query).toHaveBeenCalledTimes(2);
    for (const [statement, params] of query.mock.calls) {
      expect(statement).toContain('"members"."profile_id" = $');
      expect(statement).toContain('"members"."status" = $');
      expect(statement).toContain('"profiles"."status" = $');
      expect(statement).toContain('"profiles"."role" in (');
      expect(params).toEqual(expect.arrayContaining([booking, creator.id, "active", "member", "student"]));
    }
    expect(query.mock.calls[0][0]).not.toContain("folder_url");
  });

  it("no otorga acceso de grabaciones a una sesión solo de estudiante", async () => {
    expect(await bookingDelivery(booking, { ...creator, role: "student", dualAccess: false })).toBeNull();
    expect(query).not.toHaveBeenCalled();
  });

  it("incluye las cuentas dobles al validar al destinatario antes de publicar", async () => {
    await getRecordingRegistry("publicar", "", 1);
    for (const [statement, params] of query.mock.calls) {
      expect(statement).toContain('"members"."status" = $');
      expect(statement).toContain('lower(trim("profiles"."email")) = lower(trim("members"."email"))');
      expect(params).toEqual(expect.arrayContaining(["active", "member", "student"]));
    }
  });
});
