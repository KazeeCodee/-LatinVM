import { render, screen, within } from "@testing-library/react";
import { SidebarNav } from "@/components/layout/sidebar-nav";

const navigation = vi.hoisted(() => ({ path: "" }));
vi.mock("next/navigation", () => ({ usePathname: () => navigation.path }));

describe("SidebarNav", () => {
  it.each([
    ["member", "/member/bookings/new", "Reservar"],
    ["student", "/estudiante/cursos/primero", "Mis cursos"],
    ["member", "/member", "Inicio"],
    ["student", "/estudiante", "Inicio"],
  ] as const)("muestra un solo menú de acceso doble en %s %s", (role, path, label) => {
    navigation.path = path;
    const links = (container: HTMLElement) => within(container).getAllByRole("link")
      .map((item) => [item.textContent, item.getAttribute("href"), item.querySelector("svg")?.getAttribute("class")]);
    const { rerender } = render(<SidebarNav role="member" />);
    const creatorLinks = links(screen.getByRole("navigation"));
    rerender(<SidebarNav role="student" />);
    const studentLinks = links(screen.getByRole("navigation"));
    rerender(<SidebarNav role={role} dualAccess />);
    const nav = within(screen.getByRole("navigation", { name: "Principal" }));
    expect(links(nav.getByRole("group", { name: "Creador" }))).toEqual(creatorLinks);
    expect(links(nav.getByRole("group", { name: "Estudiante" }))).toEqual(studentLinks);
    expect(links(screen.getByRole("navigation"))).toEqual([...creatorLinks, ...studentLinks]);
    expect(nav.getByRole("link", { current: "page" })).toHaveAccessibleName(label);
    if (label === "Inicio") expect(nav.getByRole("link", { current: "page" })).toHaveAttribute("href", path);
  });

  it("no mezcla cuentas sencillas ni incluye usuarios internos en el panel compartido", () => {
    navigation.path = "/estudiante";
    const { rerender } = render(<SidebarNav role="student" />);
    expect(screen.getByRole("link", { name: "Inicio" })).toHaveAttribute("href", "/estudiante");
    expect(screen.queryByRole("link", { name: "Reservar" })).toBeNull();
    rerender(<SidebarNav role="member" />);
    expect(screen.getByRole("link", { name: "Inicio" })).toHaveAttribute("href", "/member");
    expect(screen.queryByRole("link", { name: "Mis cursos" })).toBeNull();
    rerender(<SidebarNav role="super_admin" dualAccess />);
    expect(screen.getByRole("link", { name: "Personal" })).toBeVisible();
    expect(screen.queryByRole("link", { name: "Mis cursos" })).toBeNull();
  });

  it.each([
    ["/member/bookings/new", "Reservar"],
    ["/member/bookings", "Mis reservas"],
    ["/member/bookings/reserva-1", "Mis reservas"],
  ])("marca solo la sección correspondiente en %s", (path, label) => {
    navigation.path = path;
    render(<SidebarNav role="member" />);
    expect(screen.getByRole("link", { current: "page" })).toHaveAccessibleName(label);
    expect(screen.getByRole("link", { name: "Reservar" })).toHaveAttribute("href", "/member/bookings/new");
    expect(screen.queryByRole("link", { name: "Espacios" })).not.toBeInTheDocument();
  });

  it("mantiene el catálogo de administración separado del aula virtual", () => {
    const { rerender } = render(<SidebarNav role="admin" />);
    expect(screen.getByRole("link", { name: "Espacios" })).toHaveAttribute("href", "/admin/spaces");
    rerender(<SidebarNav role="student" />);
    expect(screen.getByRole("link", { name: "Explorar cursos" })).toHaveAttribute("href", "/estudiante/explorar");
    expect(screen.queryByRole("link", { name: "Reservar" })).not.toBeInTheDocument();
  });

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
