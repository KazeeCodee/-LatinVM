import { beforeEach, describe, expect, it, vi } from "vitest";
import { abilityKeys } from "@/lib/permissions/collaborator";

const { auth, getDb, createUser, redirect } = vi.hoisted(() => ({
  auth: vi.fn(), getDb: vi.fn(), createUser: vi.fn(),
  redirect: vi.fn((path: string) => { throw new Error("redirect " + path); }),
}));
vi.mock("@/modules/auth/queries", () => ({
  requireStaffContext: auth, requireAuthenticatedContext: auth, requireMemberContext: auth,
}));
vi.mock("@/lib/db", () => ({ getDb }));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/services/staff-users/create-staff-user", () => ({ createStaffUser: createUser }));

import { saveDayAction, saveWorkerAction } from "./actions";
import { cancelBookingAction, createAdminBookingAction, rescheduleBookingAction } from "@/modules/bookings/actions";

describe("acciones protegidas", () => {
  beforeEach(() => vi.clearAllMocks());

  it.each(["admin", "operator", "collaborator"])("deniega cambios de personal a %s antes de procesar los datos", async (role) => {
    auth.mockResolvedValue({ profile: { role, permissions: abilityKeys } });
    await expect(saveWorkerAction(new FormData())).rejects.toThrow("redirect /admin");
    await expect(saveDayAction(new FormData())).rejects.toThrow("redirect /admin");
    expect(getDb).not.toHaveBeenCalled();
    expect(createUser).not.toHaveBeenCalled();
  });

  it("impide mutaciones de reservas con solo lectura incluso si se invoca directamente la acción", async () => {
    auth.mockResolvedValue({ profile: { role: "collaborator", permissions: [] } });
    for (const action of [cancelBookingAction, createAdminBookingAction, rescheduleBookingAction]) {
      await expect(action(new FormData())).rejects.toThrow("redirect /admin/bookings");
    }
    expect(getDb).not.toHaveBeenCalled();
  });
});
