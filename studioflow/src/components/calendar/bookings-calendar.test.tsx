import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BookingsCalendar, type CalendarEvent, type View } from "./bookings-calendar";

const turn: CalendarEvent = {
  id: "1", title: "Reserva", start: "2026-04-01T02:00:00Z", end: "2026-04-01T03:00:00Z",
  extendedProps: { type: "booking", status: "pending", resourceLabel: "Estudio A", secondaryLabel: "Ana Pérez" },
};
const block: CalendarEvent = {
  id: "2", title: "Cierre", start: "2026-04-01T02:00:00Z", end: "2026-04-01T11:00:00Z",
  extendedProps: { type: "block", resourceLabel: "Estudio B", secondaryLabel: "Mantenimiento" },
};
function setup(view: View, date = "2026-03-31") {
  const navigate = vi.fn();
  render(<BookingsCalendar events={[turn, block]} date={date} today="2026-03-31" view={view} navigate={navigate} />);
  return { navigate, user: userEvent.setup() };
}

describe("Agenda", () => {
  it("comparte la grilla mensual y permite abrir un día con el teclado", async () => {
    const { user, navigate } = setup("month");
    const today = screen.getByRole("button", { name: /31\/03\/2026.*23:00.*Ana Pérez.*Pendiente.*Mantenimiento/ });
    expect(today).toHaveAttribute("aria-current", "date");
    today.focus();
    await user.keyboard("{ArrowUp}");
    expect(screen.getByRole("button", { name: /24\/03\/2026/ })).toHaveFocus();
    await user.keyboard("{ArrowDown}{Enter}");
    expect(navigate).toHaveBeenCalledWith("2026-03-31", "day");
    await user.click(screen.getByRole("button", { name: "Mes siguiente" }));
    expect(navigate).toHaveBeenCalledWith("2026-04-01", "month");
  });

  it("un turno que termina a medianoche no aparece al día siguiente, el bloqueo sí", () => {
    setup("day", "2026-04-01");
    expect(screen.getByText("Cierre · Mantenimiento")).toBeVisible();
    expect(screen.queryByText("Ana Pérez")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("abre la ficha desde la lista y deja los bloqueos sin enlace", () => {
    setup("list");
    expect(screen.getByRole("link", { name: /Estudio A.*Ana Pérez/ })).toHaveAttribute("href", "/admin/bookings/1");
    expect(screen.getByText("Cierre · Mantenimiento")).toBeVisible();
  });

  it("muestra la semana entre meses sin duplicar el total de bloqueos", async () => {
    const { user, navigate } = setup("week");
    expect(screen.getAllByText("Cierre · Mantenimiento")).toHaveLength(2);
    expect(screen.getByText("Bloqueo", { selector: "li" })).toHaveTextContent("Bloqueo 1");
    await user.click(screen.getByRole("button", { name: "Semana siguiente" }));
    expect(navigate).toHaveBeenCalledWith("2026-04-07", "week");
  });
});
