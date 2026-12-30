import { fireEvent, render, screen, within } from "@testing-library/react";
import { AppShell } from "@/components/layout/app-shell";

describe("AppShell", () => {
  it("conserva ambos grupos al abrir el menú móvil y al contraer el de escritorio", async () => {
    render(
      <AppShell role="student" dualAccess user={{ name: "Ana", email: "ana@example.com" }}>
        <div>Panel</div>
      </AppShell>,
    );
    expect(screen.getByText("Creador y estudiante")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Contraer menú" }));
    expect(screen.getByTitle("Creador · Inicio")).toHaveAttribute("href", "/member");
    expect(screen.getByTitle("Estudiante · Inicio")).toHaveAttribute("href", "/estudiante");
    fireEvent.click(screen.getByRole("button", { name: "Abrir menú" }));
    const menu = within(await screen.findByRole("dialog"));
    expect(menu.getAllByRole("link", { name: "Inicio" }).map((link) => link.getAttribute("href")))
      .toEqual(["/member", "/estudiante"]);
    expect(menu.getByRole("link", { name: "Reservar" })).toHaveAttribute("href", "/member/bookings/new");
    expect(menu.getByRole("link", { name: "Mis cursos" })).toHaveAttribute("href", "/estudiante/cursos");
  });

  it("renderiza navegación y contenido", () => {
    render(
      <AppShell
        role="admin"
        user={{
          name: "Ada Lovelace",
          email: "ada@studioflow.com",
        }}
      >
        <div>Contenido</div>
      </AppShell>,
    );

    expect(screen.getByText("Contenido")).toBeInTheDocument();
    const main = screen.getByRole("main");
    expect(main).toHaveClass("overflow-y-auto", "min-h-0");
    expect(main.closest(".h-dvh")).toHaveClass("overflow-hidden");
    expect(screen.getByRole("banner").closest("main")).toBeNull();
    expect(screen.getByRole("complementary").closest("main")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Contraer menú" }));
    expect(screen.getByRole("link", { name: "Miembros" })).toHaveAttribute("title", "Miembros");
    fireEvent.click(screen.getByRole("button", { name: "Expandir menú" }));
    expect(screen.getByRole("navigation", { name: "Principal" })).toBeInTheDocument();
    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.getByText("KazeCode")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Desarrollado por KazeCode/i })).toHaveAttribute(
      "href",
      "https://kazecode.com.ar",
    );
  });
});
