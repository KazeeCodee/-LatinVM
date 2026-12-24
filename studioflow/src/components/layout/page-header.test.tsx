import { render, screen } from "@testing-library/react";
import { PageHeader } from "./page-header";

it("muestra el título y las acciones de la pantalla sin un estado ficticio", () => {
  render(<PageHeader title="Agenda" actions={<button>Reservar</button>} />);
  expect(screen.getByRole("heading", { level: 1, name: "Agenda" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Reservar" })).toBeVisible();
  expect(screen.queryByText("Turno activo")).toBeNull();
});
