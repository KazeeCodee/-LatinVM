import { render, screen } from "@testing-library/react";
import { SidebarNav } from "@/components/layout/sidebar-nav";

describe("SidebarNav", () => {
  it("reserva el acceso a Grabaciones a administradores y superadministradores", () => {
    const { rerender } = render(<SidebarNav role="admin" />);
    expect(screen.getByRole("link", { name: "Grabaciones" })).toHaveAttribute("href", "/admin/grabaciones");
    rerender(<SidebarNav role="super_admin" compact />);
    expect(screen.getByRole("link", { name: "Grabaciones" })).toHaveAttribute("title", "Grabaciones");
    for (const role of ["operator", "collaborator", "student", "member"] as const) {
      rerender(<SidebarNav role={role} permissions={["dashboard", "agenda"]} />);
      expect(screen.queryByRole("link", { name: "Grabaciones" })).toBeNull();
    }
  });

  it("solo muestra la edición web a superadministración", () => {
    const { rerender } = render(<SidebarNav role="super_admin" />);
    expect(screen.getByRole("link", { name: "Página web" })).toHaveAttribute("href", "/admin/web");
    for (const role of ["admin", "collaborator", "operator", "member"] as const) {
      rerender(<SidebarNav role={role} />);
      expect(screen.queryByRole("link", { name: "Página web" })).toBeNull();
    }
  });

  it("muestra únicamente los enlaces otorgados a cada colaborador", () => {
    const { rerender } = render(<SidebarNav role="collaborator" />);
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Reservas" })).toBeInTheDocument();
    rerender(<SidebarNav role="collaborator" permissions={["agenda", "renewals"]} />);
    expect(screen.getAllByRole("link")).toHaveLength(3);
    expect(screen.getByRole("link", { name: "Agenda" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Renovaciones" })).toBeInTheDocument();
    rerender(<SidebarNav role="admin" />);
    expect(screen.queryByRole("link", { name: "Personal" })).not.toBeInTheDocument();
    rerender(<SidebarNav role="super_admin" />);
    expect(screen.getByRole("link", { name: "Personal" })).toHaveAttribute("href", "/admin/personal");
  });

  it("oculta secciones administrativas sensibles para operator", () => {
    render(<SidebarNav role="operator" />);

    expect(screen.getByRole("link", { name: /dashboard/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /reservas/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /agenda/i })).toBeInTheDocument();

    expect(screen.queryByRole("link", { name: /miembros/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /planes/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /espacios/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /renovaciones/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /configuraci/i })).not.toBeInTheDocument();
  });
});
