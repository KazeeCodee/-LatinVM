import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthenticatedProfile } from "@/modules/auth/types";
import { canJoin, canStudy } from "./access";
import { manage } from "./manage";
import { participate } from "./participate";

const { execute, createUser } = vi.hoisted(() => ({ execute: vi.fn(), createUser: vi.fn() }));
vi.mock("@/lib/db", () => ({
  getDb: () => ({ transaction: (fn: (tx: unknown) => unknown) => fn({ execute }) }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({ auth: { admin: { createUser, deleteUser: vi.fn() } } }),
}));

const actor: AuthenticatedProfile = {
  id: "4bfb0001-2cec-4fb5-9a31-cc5cc6d757df",
  status: "active",
  role: "student",
  fullName: "Eva",
  email: "eva@example.com",
};
const admin = { ...actor, role: "admin" as const };
const key = "aa585667-a3da-412f-bdba-03a229e07e11";
const dialect = new PgDialect();
const query = (statement: SQL) => dialect.sqlToQuery(statement);
const form = (values: Record<string, string>) => {
  const result = new FormData();
  for (const [name, value] of Object.entries(values)) result.set(name, value);
  return result;
};
beforeEach(() => {
  execute.mockReset().mockResolvedValue([]);
  createUser.mockReset();
});

describe("Control de acceso del aula", () => {
  it("comprueba la suscripción vigente en cada consulta y cubre el inicio del encuentro", () => {
    const course = query(canStudy(actor.id)).sql;
    expect(course).toContain("p.role in ('student','member') and p.status='active' and s.status='active'");
    expect(course).toContain("s.paid_tier in ('base','full')");
    expect(course).toContain("s.paid_until>now()");
    expect(course).toContain("private.course_subscriptions");
    const activity = query(canJoin).sql;
    expect(activity).toContain("s.billing_mode='manual' and i.kind='internship'");
    expect(activity).toContain("s.paid_tier='full' and i.starts_at<s.paid_until");
  });

  it("impide que el titular de cuenta doble actúe como docente o administrador", async () => {
    await expect(manage("course", form({ title: "Edición" }), { ...actor, dualAccess: true }))
      .rejects.toThrow("No tenés acceso para administrar el aula.");
    expect(execute).not.toHaveBeenCalled();
  });

  it("revalida que el acceso de estudiante siga activo antes de modificar los datos del perfil", async () => {
    await expect(participate("profile", form({ name: "Eva", phone: "" }), actor)).rejects.toThrow("cuenta");
    expect(query(execute.mock.calls[0][0]).sql).toContain("s.status='active' for update of p,s");
    expect(execute).toHaveBeenCalledOnce();
  });

  it("rechaza una postulación fuera de plan aunque el formulario incluya un nivel de pago", async () => {
    execute.mockResolvedValueOnce([{ valid: true }]).mockResolvedValueOnce([]);
    await expect(participate("apply", form({ id: key, paid_tier: "full" }), actor)).rejects.toThrow(
      /actividad/,
    );
    expect(query(execute.mock.calls[1][0]).sql).toContain(query(canJoin).sql);
    expect(execute).toHaveBeenCalledTimes(2);
  });

  it("permite cancelar una masterclass propia tras el vencimiento y usa el tipo guardado", async () => {
    execute
      .mockResolvedValueOnce([{ valid: false }])
      .mockResolvedValueOnce([{ kind: "masterclass" }])
      .mockResolvedValueOnce([{ student_id: actor.id }]);
    await expect(participate("cancel", form({ id: key, kind: "internship" }), actor)).resolves.toBe(
      "/estudiante/masterclasses",
    );
    expect(query(execute.mock.calls[2][0]).params).toEqual([actor.id, key]);
    expect(query(execute.mock.calls[3][0]).params).toContain("academy.masterclass.cancelled");
  });

  it("crea una cuenta por suscripción sin aceptar vigencia ni pagos del formulario", async () => {
    createUser.mockResolvedValueOnce({ data: { user: { id: key } } });
    execute.mockResolvedValueOnce([{ id: actor.id }]);
    const input = form({
      billing_mode: "subscription",
      name: "Ana",
      email: "ana@example.com",
      password: "fixture-only",
      status: "active",
      paid_tier: "full",
      paid_until: "2099-01-01",
      end: "2099-01-01",
      plan: "Full",
      access: "selected",
      course: key,
    });
    await expect(manage("student", input, admin)).resolves.toBe("/admin/formacion/estudiantes/" + key);
    const created = execute.mock.calls.map(([statement]) => query(statement))
      .find(({ sql }) => sql.includes("insert into private.students"))!;
    expect(created.sql).not.toContain("paid_");
    expect(created.params).toEqual([key, "Suscripción", expect.any(String), null, true, "subscription", "active"]);
    expect(execute.mock.calls.some(([statement]) => query(statement).sql.includes("enrollments"))).toBe(
      false,
    );
  });

  it("exige que la modalidad al editar coincida con la guardada", async () => {
    execute.mockResolvedValueOnce([{ id: actor.id }]).mockResolvedValueOnce([]);
    const input = form({
      id: key,
      billing_mode: "manual",
      name: "Ana",
      status: "active",
      plan: "Plan",
      start: "2026-01-01",
      access: "all",
    });
    await expect(manage("student", input, admin)).rejects.toThrow(/modalidad/);
    expect(query(execute.mock.calls[1][0]).sql).toContain("and billing_mode=");
    expect(execute).toHaveBeenCalledTimes(2);
  });
});
