import { render, screen } from "@testing-library/react";
import AdminLayout from "@/app/admin/layout";

const { mockRequireStaffContext } = vi.hoisted(() => ({
  mockRequireStaffContext: vi.fn(),
}));

vi.mock("@/modules/auth/queries", () => ({
  requireStaffContext: mockRequireStaffContext,
}));

describe("AdminLayout", () => {
  beforeEach(() => {
    mockRequireStaffContext.mockResolvedValue({
      profile: {
        role: "admin",
        fullName: "Ada Lovelace",
        email: "ada@studioflow.com",
      },
    });
  });

  afterEach(() => {
    mockRequireStaffContext.mockReset();
  });

  it("deja un único título a cargo de cada pantalla", async () => {
    render(await AdminLayout({ children: <h1>Reservas</h1> }));

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("main")).toHaveTextContent("Reservas");
    expect(screen.queryByText("Turno activo")).not.toBeInTheDocument();
  });
});
