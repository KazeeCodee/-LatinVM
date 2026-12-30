import { drizzle } from "drizzle-orm/pg-proxy";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { academyUser } from "@/modules/academy/queries";
import Home from "@/app/page";
import { cancelBookingAction, rescheduleBookingAction } from "@/modules/bookings/actions";
import { saveDelivery } from "@/modules/deliveries/actions";
import { getProfileByUserId, requireMemberContext, requireStaffContext } from "./queries";
import type { AppRole } from "./types";

const id = "0dd97c9f-254c-4ca3-bf4b-e1086d4c8f34";
const query = vi.fn();
const db = drizzle(query);
const signOut = vi.fn();
const { cancel, reschedule, delivery } = vi.hoisted(() => ({
  cancel: vi.fn(), reschedule: vi.fn(), delivery: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/services/bookings/cancel-booking", () => ({ cancelBooking: cancel }));
vi.mock("@/services/bookings/reschedule-booking", () => ({ rescheduleBooking: reschedule }));
vi.mock("@/modules/deliveries/manage", () => ({ changeDelivery: delivery }));
vi.mock("@/services/notifications/dispatcher", () => ({
  sendBookingCancelledNotifications: vi.fn(), sendBookingRescheduledNotifications: vi.fn(),
}));
vi.mock("@/lib/db", () => ({ getDb: () => db }));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: () => ({
    auth: { getUser: async () => ({ data: { user: { id } } }), signOut },
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => { throw new Error("redirect " + path); },
}));

function account(role: AppRole, member: boolean, student: boolean, options: {
  status?: string;
  expires?: Date | null;
} = {}) {
  query.mockResolvedValue({ rows: [[
    id, "test@example.com", "Ana", role, options.status ?? "active",
    options.expires !== undefined, options.expires?.toISOString() ?? null, null, member, student,
  ]] });
}

beforeEach(() => {
  query.mockReset();
  signOut.mockReset();
  cancel.mockReset();
  reschedule.mockReset();
  delivery.mockReset();
});

describe("Accesos del titular", () => {
  it.each(["member", "student"] as const)("permite usar las dos áreas con rol inicial %s", async (role) => {
    account(role, true, true);
    const originalHome = role === "member" ? "redirect /member" : "redirect /estudiante";
    await expect(Home()).rejects.toThrow(originalHome);
    await expect(requireMemberContext()).resolves.toMatchObject({ profile: { id, role: "member", dualAccess: true } });
    await expect(academyUser(false)).resolves.toMatchObject({ id, role: "student", dualAccess: true });
    await expect(getProfileByUserId(id)).resolves.toMatchObject({ id, role, dualAccess: true });
    await expect(requireStaffContext()).rejects.toThrow(originalHome);
    await expect(academyUser(true)).rejects.toThrow(originalHome);
    const statement = query.mock.calls[0][0];
    expect(statement).toContain('m.profile_id="profiles"."id" and m.status=\'active\'');
    expect(statement).toContain('s.id="profiles"."id" and s.status=\'active\'');
  });

  it.each(["member", "student"] as const)("retira solo el acceso que dejó de estar activo (%s)", async (role) => {
    account(role, false, true);
    const student = await academyUser(false);
    expect(student.role).toBe("student");
    expect(student.dualAccess).toBeFalsy();
    await expect(requireMemberContext()).rejects.toThrow("redirect /estudiante");
    account(role, true, false);
    const { profile } = await requireMemberContext();
    expect(profile.role).toBe("member");
    expect(profile.dualAccess).toBeFalsy();
    await expect(academyUser(false)).rejects.toThrow("redirect /member");
  });

  it.each(["super_admin", "admin", "collaborator", "operator"] as const)("no da acceso personal a %s", async (role) => {
    account(role, true, true);
    const { profile } = await requireStaffContext();
    expect(profile.role).toBe(role);
    expect(profile.dualAccess).toBeFalsy();
    await expect(requireMemberContext()).rejects.toThrow("redirect /admin");
    await expect(academyUser(false)).rejects.toThrow("redirect /admin");
  });

  it("bloquea ambas áreas si se suspende la cuenta o no hay una ficha habilitada", async () => {
    account("member", true, true, { status: "suspended" });
    await expect(academyUser(false)).rejects.toThrow("redirect /login?error=account_inactive");
    account("student", false, false);
    await expect(requireMemberContext()).rejects.toThrow("redirect /login?error=account_inactive");
    expect(signOut).toHaveBeenCalledTimes(2);
  });

  it.each([
    [86_400_000, "/reset-password?first=1"],
    [-1, "/forgot-password?expired=1"],
    [null, "/forgot-password?expired=1"],
  ] as const)("comprueba la contraseña provisional antes de conceder acceso (%s)", async (delta, route) => {
    account("student", true, true, { expires: delta === null ? null : new Date(Date.now() + delta) });
    await expect(Home()).rejects.toThrow("redirect " + route);
    await expect(requireMemberContext()).rejects.toThrow("redirect " + route);
    await expect(academyUser(false)).rejects.toThrow("redirect " + route);
  });

  it("reprograma, cancela y solicita acceso como titular de la reserva aunque se registró primero como estudiante", async () => {
    account("student", true, true);
    const bookingId = "6ea70bd8-85f9-4b8a-be87-a35134e8a897";
    const form = new FormData();
    form.set("bookingId", bookingId);
    form.set("startsAt", "2030-06-02T10:00");
    form.set("endsAt", "2030-06-02T12:00");
    form.set("intent", "request");
    const owner = expect.objectContaining({ id, role: "member" });
    cancel.mockResolvedValue({ bookingId });
    reschedule.mockResolvedValue({ bookingId });
    delivery.mockResolvedValue({ bookingId, intent: "request" });
    await expect(cancelBookingAction(form)).rejects.toThrow("redirect /member/bookings");
    await expect(rescheduleBookingAction(form)).rejects.toThrow("redirect /member/bookings");
    await saveDelivery(form);
    expect(cancel).toHaveBeenCalledWith(expect.objectContaining({ bookingId }), owner);
    expect(reschedule).toHaveBeenCalledWith(expect.objectContaining({ bookingId }), owner);
    expect(delivery).toHaveBeenCalledWith(form, owner);
  });

  it("un estudiante sin ficha de creador activa no puede cambiar reservas", async () => {
    account("student", false, true);
    await expect(cancelBookingAction(new FormData())).rejects.toThrow("redirect /admin/bookings");
    await expect(rescheduleBookingAction(new FormData())).rejects.toThrow("redirect /admin/bookings");
    expect(cancel).not.toHaveBeenCalled();
    expect(reschedule).not.toHaveBeenCalled();
  });
});
