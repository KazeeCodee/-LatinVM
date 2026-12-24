import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { listStaffUsers } from "@/modules/staff-users/queries";
import { StaffAccess } from "./staff-access";

vi.mock("@/modules/staff-users/queries", () => ({ listStaffUsers: vi.fn() }));
vi.mock("@/modules/staff-users/actions", () => ({ createStaffUserAction: vi.fn(), updateStaffUserAction: vi.fn() }));

const accounts = (["operator", "admin", "super_admin"] as const).map((role) => ({
  id: role, role, fullName: role, email: role + "@example.test", phone: null,
  status: "active" as const, createdAt: new Date(), updatedAt: new Date(),
}));

describe("Accesos internos", () => {
  beforeEach(() => { vi.mocked(listStaffUsers).mockReset().mockResolvedValue(accounts); });

  it("no consulta cuentas si el panel está cerrado o el perfil no tiene permiso", async () => {
    expect(await StaffAccess({ open: false, profile: { id: "admin", role: "admin" } })).toBeNull();
    for (const role of ["operator", "collaborator", "member"] as const) {
      expect(await StaffAccess({ open: true, profile: { id: role, role } })).toBeNull();
    }
    expect(listStaffUsers).not.toHaveBeenCalled();
  });

  it("limita administración a su propia ficha y operadores antes de enviar datos al cliente", async () => {
    const user = userEvent.setup();
    const panel = await StaffAccess({ open: true, profile: { id: "admin", role: "admin" } });
    expect(panel?.props.users.map((u: { id: string }) => u.id)).toEqual(["operator", "admin"]);
    render(panel);
    await user.click(screen.getByRole("button", { name: "Nueva cuenta" }));
    expect(screen.getByLabelText("Rol").children).toHaveLength(1);
    expect(screen.getByLabelText("Rol")).toHaveValue("operator");
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Editar cuenta de admin" }));
    expect(screen.queryByLabelText("Estado")).toBeNull();
    expect(screen.queryByLabelText("Rol")).toBeNull();
  });

  it("desde Personal se ofrecen los tres roles internos, los colaboradores tienen su propia ficha", async () => {
    const user = userEvent.setup();
    render(await StaffAccess({ open: true, profile: { id: "super_admin", role: "super_admin" } }));
    await user.click(screen.getByRole("button", { name: "Nueva cuenta" }));
    expect(Array.from(screen.getByLabelText("Rol").children, (o) => o.textContent))
      .toEqual(["Operador", "Administrador", "Superadministrador"]);
  });
});
