import { describe, expect, it } from "vitest";
import { canManageDeliveries, deliveryEligible, deliverySummary } from "./domain";

const day = 86400000;
const start = Date.parse("2026-12-01T15:40:00Z");
const date = (days: number) => new Date(start + days * day);
const period = { publishedAt: date(0), expiresAt: date(30), requestedAt: null };

describe("acceso a grabaciones por reserva", () => {
  it("cuenta desde la publicación, avisa siete días antes y corta el acceso al instante de vencer", () => {
    expect(deliverySummary(period, date(0))).toMatchObject({
      state: "available",
      daysLeft: 30,
      recoveryUntil: date(60),
    });
    expect(deliverySummary(period, new Date(date(23).getTime() - 1)).state).toBe("available");
    expect(deliverySummary(period, date(23))).toMatchObject({ state: "expiring", daysLeft: 7 });
    expect(deliverySummary(period, new Date(date(30).getTime() - 1))).toMatchObject({
      state: "expiring",
      daysLeft: 1,
    });
    expect(deliverySummary(period, date(30))).toMatchObject({ state: "expired", daysLeft: 0 });
  });

  it("cierra el segundo plazo aunque exista una solicitud pendiente", () => {
    const pending = { ...period, requestedAt: date(31) };
    expect(deliverySummary(pending, date(59)).state).toBe("requested");
    expect(deliverySummary(pending, date(60)).state).toBe("unavailable");
    expect(deliverySummary(period, date(60)).state).toBe("unavailable");
  });

  it("solo ofrece entregas para sesiones iniciadas y confirmadas o completadas", () => {
    expect(deliveryEligible("confirmed", date(0), date(-1))).toBe(false);
    for (const status of ["cancelled_by_user", "cancelled_by_admin", "no_show", "pending"])
      expect(deliveryEligible(status, date(0), date(1))).toBe(false);
    for (const status of ["confirmed", "completed"])
      expect(deliveryEligible(status, date(0), date(0))).toBe(true);
  });

  it("reserva la gestión a administradores y superadministradores", () => {
    for (const role of ["student", "collaborator", "operator", "member"])
      expect(canManageDeliveries(role)).toBe(false);
    for (const role of ["admin", "super_admin"]) expect(canManageDeliveries(role)).toBe(true);
  });
});
