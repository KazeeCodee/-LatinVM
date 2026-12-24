import { describe, expect, it } from "vitest";
import { abilityKeys, presets } from "./collaborator";
import {
  canAssignStaffRole, canManageMembers, canManagePersonnel, canManageSettings, canManageStaffUsers,
  canRenewPlans, canViewAdmin, canViewMemberPortal, getDefaultRouteForRole, hasAbility,
} from "./guards";

describe("permisos de colaboradores", () => {
  it("limita el acceso por defecto a la consulta de reservas", () => {
    expect(canViewAdmin("collaborator")).toBe(true);
    expect(getDefaultRouteForRole("collaborator")).toBe("/admin/bookings");
    expect(getDefaultRouteForRole("collaborator", ["dashboard"])).toBe("/admin");
    expect(canViewMemberPortal("collaborator")).toBe(false);
    for (const ability of abilityKeys) {
      expect(hasAbility("collaborator", ability)).toBe(false);
      expect(hasAbility({ role: "collaborator", permissions: null }, ability)).toBe(false);
      expect(hasAbility({ role: "member", permissions: abilityKeys }, ability)).toBe(false);
    }
  });

  it("no concede permisos administrativos al elegir acceso total", () => {
    const user = { role: "collaborator" as const, permissions: presets.full.permissions };
    expect(abilityKeys.every((ability) => hasAbility(user, ability))).toBe(true);
    expect(canManageSettings(user.role)).toBe(false);
    expect(canManageStaffUsers(user.role)).toBe(false);
    expect(canAssignStaffRole(user.role, "operator")).toBe(false);
    for (const role of ["collaborator", "operator", "member", "admin"] as const) {
      expect(canManagePersonnel(role)).toBe(false);
    }
    expect(canManagePersonnel("super_admin")).toBe(true);
  });

  it("permite crear sin cancelar y gestionar miembros sin cobrar", () => {
    const user = { role: "collaborator" as const, permissions: ["members", "create"] };
    expect(canManageMembers(user)).toBe(true);
    expect(canRenewPlans(user)).toBe(false);
    expect(hasAbility(user, "create")).toBe(true);
    expect(hasAbility(user, "cancel")).toBe(false);
  });
});
