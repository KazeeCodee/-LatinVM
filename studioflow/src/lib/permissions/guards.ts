import type { Ability } from "./collaborator";
import type { AppRole, AuthenticatedProfile } from "@/modules/auth/types";
import {
  canAccessAdmin,
  canAccessMemberPortal,
  configManagerRoles,
  internalRoles,
  getDefaultRouteForRole,
} from "@/lib/permissions/roles";

export type StaffAccess = Pick<AuthenticatedProfile, "role" | "permissions">;
type Principal = AppRole | StaffAccess;

export function hasAbility(user: Principal, ability: Ability): boolean {
  const profile = typeof user === "string" ? { role: user } : user;
  if (profile.role === "collaborator") return profile.permissions?.includes(ability) ?? false;
  if (profile.role === "operator") {
    return ["dashboard", "agenda", "create", "reschedule", "cancel"].includes(ability);
  }
  return configManagerRoles.includes(profile.role);
}

export function canManagePersonnel(role: AppRole) {
  return role === "super_admin";
}

export function canManageWebsite(role: AppRole) {
  return role === "super_admin";
}

export function canManageAcademy(role: AppRole) {
  return configManagerRoles.includes(role);
}

export function canManagePlans(user: Principal) {
  return hasAbility(user, "plans");
}

export function canManageMembers(user: Principal) {
  return hasAbility(user, "members");
}

export function canManageSpaces(user: Principal) {
  return hasAbility(user, "spaces");
}

export function canManageBookings(user: Principal) {
  return hasAbility(user, "create") && hasAbility(user, "reschedule") && hasAbility(user, "cancel");
}

export function canManageSettings(role: AppRole) {
  return configManagerRoles.includes(role);
}

export function canManageStaffUsers(role: AppRole) {
  return configManagerRoles.includes(role);
}

export function canAssignStaffRole(actor: AppRole, role: AppRole) {
  return internalRoles.includes(role) && (actor === "super_admin" || (actor === "admin" && role === "operator"));
}

export function canRenewPlans(user: Principal) {
  return hasAbility(user, "renewals");
}

export function canViewAdmin(role: AppRole) {
  return canAccessAdmin(role);
}

export function canViewMemberPortal(role: AppRole) {
  return canAccessMemberPortal(role);
}

export { getDefaultRouteForRole };
