import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthenticatedProfile } from "@/modules/auth/types";
import { withPortalAccount, creatorOwnsLogin } from "./portal-account";

const db = vi.hoisted(() => ({
  execute: vi.fn(),
  createUser: vi.fn(),
  deleteUser: vi.fn(),
  saved: vi.fn(),
}));
vi.mock("@/lib/db", () => ({
  getDb: () => ({
    transaction: (callback: (tx: unknown) => unknown) => callback({ execute: db.execute }),
    execute: db.saved,
  }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({ auth: { admin: db } }),
}));

const admin: AuthenticatedProfile = { id: "admin", fullName: "Ana", email: "ana@example.org", role: "admin", status: "active" };
const input = { email: "  EVA@EXAMPLE.ORG ", fullName: "Eva", status: "active" as const };
const customer = { id: "customer", status: "active", verified: true, role: "student", creator: null, student: "active" };
const attach = vi.fn();
const dialect = new PgDialect();
function existing(rows: unknown[], pending = false) {
  db.execute.mockImplementation((query: SQL) => {
    const { sql } = dialect.sqlToQuery(query);
    if (sql.includes("for share of p")) return [{ id: admin.id }];
    if (sql.includes("student_subscriptions")) return pending ? [{ id: "pending" }] : [];
    if (sql.includes("auth.users")) return rows;
    return [];
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  db.deleteUser.mockResolvedValue({ error: null });
  db.saved.mockResolvedValue([]);
  db.createUser.mockResolvedValue({ data: { user: { id: "new-user" } }, error: null });
});

describe("acceso manual al mismo panel", () => {
  it.each(["member", "student"] as const)("reutiliza la identidad para agregar %s sin cambiar credenciales", async (area) => {
    existing([area === "member" ? customer : { ...customer, creator: "active", role: "member", student: null }]);
    await withPortalAccount(admin, area, input, attach);
    expect(attach).toHaveBeenCalledWith(expect.anything(), customer.id, "eva@example.org", true);
    expect(db.createUser).not.toHaveBeenCalled();
    expect(db.deleteUser).not.toHaveBeenCalled();
    expect(db.execute.mock.calls.map(([q]) => dialect.sqlToQuery(q).sql)).toContainEqual(
      expect.stringContaining("pg_advisory_xact_lock"),
    );
  });

  it.each([
    [{ ...customer, verified: false }],
    [{ ...customer, status: "suspended" }],
    [{ ...customer, role: "admin" }],
    [{ ...customer, creator: "active" }],
    [{ ...customer, student: "inactive" }],
    [customer, customer],
  ])("rechaza accesos no verificables o repetidos", async (...rows) => {
    existing(rows);
    await expect(withPortalAccount(admin, "member", input, attach)).rejects.toThrow(/correo/);
    expect(attach).not.toHaveBeenCalled();
    expect(db.createUser).not.toHaveBeenCalled();
  });

  it("reserva el alta de Estudiante al pago pendiente sin bloquear el alta de Creador", async () => {
    existing([], true);
    const values = { ...input, password: "clave-de-prueba" };
    await expect(withPortalAccount(admin, "student", values, attach)).rejects.toThrow(/suscripción en curso/);
    await withPortalAccount(admin, "member", values, attach);
    expect(db.createUser).toHaveBeenCalledOnce();
    expect(attach).toHaveBeenCalledWith(expect.anything(), "new-user", "eva@example.org", false);
  });

  it("exige contraseña inicial para un correo nuevo", async () => {
    existing([]);
    await expect(withPortalAccount(admin, "student", input, attach)).rejects.toThrow(/contraseña/);
    expect(db.createUser).not.toHaveBeenCalled();
  });

  it("limpia solo una identidad nueva tras un error de guardado", async () => {
    const failing = vi.fn().mockRejectedValue(new Error("rollback"));
    const values = { ...input, password: "clave-de-prueba" };
    existing([customer]);
    await expect(withPortalAccount(admin, "member", values, failing)).rejects.toThrow("rollback");
    expect(db.deleteUser).not.toHaveBeenCalled();
    existing([]);
    await expect(withPortalAccount(admin, "member", values, failing)).rejects.toThrow("rollback");
    expect(db.deleteUser).toHaveBeenCalledWith("new-user");
    expect(db.deleteUser).toHaveBeenCalledOnce();
  });

  it("mantiene el acceso estudiantil al suspender o quitar un miembro", async () => {
    db.execute.mockResolvedValueOnce([{ role: "member" }]).mockResolvedValueOnce([{ id: customer.id }]);
    expect(await creatorOwnsLogin({ execute: db.execute }, customer.id)).toBe(false);
  });
});
