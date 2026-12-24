import AdminUsersPage from "./page";
import { requireStaffContext } from "@/modules/auth/queries";

vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw Error(path); } }));
vi.mock("@/modules/auth/queries", () => ({ requireStaffContext: vi.fn() }));

describe("Enlaces anteriores de Equipo", () => {
  it.each([
    ["super_admin", "/admin/personal?accesos=1"],
    ["admin", "/admin/settings?accesos=1"],
    ["operator", "/admin"],
    ["collaborator", "/admin"],
  ])("redirige a %s según sus permisos", async (role, expected) => {
    vi.mocked(requireStaffContext).mockResolvedValue({ profile: { role } } as Awaited<ReturnType<typeof requireStaffContext>>);
    await expect(AdminUsersPage()).rejects.toEqual(Error(expected));
  });
});
