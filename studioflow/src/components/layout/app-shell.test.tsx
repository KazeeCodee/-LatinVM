import { fireEvent, render, screen } from "@testing-library/react";
import { AppShell } from "@/components/layout/app-shell";

describe("AppShell", () => {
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
