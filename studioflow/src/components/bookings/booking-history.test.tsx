import { render, screen } from "@testing-library/react";
import { deliverySummary } from "@/modules/deliveries/domain";
import { bookingFilter } from "./booking-filter";
import { BookingHistory } from "./booking-history";

vi.mock("@/modules/bookings/actions", () => ({ cancelBookingAction: vi.fn() }));

const startsAt = new Date("2025-03-02T16:00:00Z");
const dates = { publishedAt: startsAt, expiresAt: new Date("2025-04-01T16:00:00Z"), requestedAt: null };
const booking = {
  id: "b1", startsAt, endsAt: new Date("2025-03-02T17:00:00Z"),
  status: "completed" as const, memberName: "Juan", spaceName: "Sala", quotaConsumed: 1,
  delivery: deliverySummary(dates, new Date("2025-03-28T16:00:00Z")),
};

describe("Grabaciones de reservas", () => {
  it("permite ver las grabaciones, preserva la búsqueda y marca el vencimiento", () => {
    render(<BookingHistory items={[booking]} audience="member" canCancel page={1} query="voz +" filter="recordings" />);
    expect(screen.getByRole("link", { name: /Ver archivos/ })).toHaveAttribute("href", "/member/bookings/b1#entrega");
    expect(screen.getByText("Vence el 01/04/2025")).toBeVisible();
    expect(screen.getByRole("link", { name: "Limpiar búsqueda" })).toHaveAttribute("href", "/member/bookings?entregas=recordings");
    expect(screen.getByRole("link", { name: "Todas" })).toHaveAttribute("href", "/member/bookings?q=voz+%2B");
    expect(screen.queryByText("Solicitudes")).toBeNull();
  });

  it("ofrece publicar y tramitar reactivaciones solo al equipo administrador", () => {
    const expired = new Date("2025-04-10T16:00:00Z");
    const request = deliverySummary({ ...dates, requestedAt: expired }, expired);
    const items = [
      { ...booking, delivery: request }, { ...booking, id: "b2", delivery: null },
      { ...booking, id: "b3", status: "no_show" as const, delivery: null },
    ];
    const props = { items, canCancel: false, page: 1, query: "", filter: "all" as const };
    const { rerender } = render(<BookingHistory {...props} audience="manager" />);
    expect(screen.getByRole("link", { name: /Revisar solicitud/ })).toHaveAttribute("href", "/admin/bookings/b1#entrega");
    expect(screen.getByRole("link", { name: /Agregar enlace/ })).toHaveAttribute("href", "/admin/bookings/b2#entrega");
    expect(screen.getByRole("link", { name: "Solicitudes" })).toHaveAttribute("href", "/admin/bookings?entregas=requests");
    expect(screen.getByRole("link", { name: "Vencidas" })).toHaveAttribute("href", "/admin/bookings?entregas=expired");
    rerender(<BookingHistory {...props} audience="staff" />);
    expect(screen.queryByText("Solicitudes")).toBeNull();
    expect(screen.queryByText("Grabaciones")).toBeNull();
    expect(screen.queryByText("Revisar solicitud")).toBeNull();
    rerender(<BookingHistory {...props} audience="member" />);
    expect(screen.getByText("Solicitud enviada")).toBeVisible();
    expect(screen.getByText("Sin publicar")).toBeVisible();
    expect(screen.queryByText("Agregar enlace")).toBeNull();
    expect(screen.queryByText("Vencidas")).toBeNull();
  });

  it("distingue el acceso vencido y el fin del plazo de recuperación", () => {
    const items = [
      { ...booking, delivery: deliverySummary(dates, dates.expiresAt) },
      { ...booking, id: "b2", delivery: deliverySummary(dates, new Date("2025-05-01T16:00:00Z")) },
    ];
    render(<BookingHistory items={items} audience="member" canCancel page={1} query="" filter="all" />);
    expect(screen.getByRole("link", { name: /Recuperar acceso/ })).toHaveAttribute("href", "/member/bookings/b1#entrega");
    expect(screen.getByRole("link", { name: /Sin acceso/ })).toHaveAttribute("href", "/member/bookings/b2#entrega");
    expect(screen.queryByText("Ver archivos")).toBeNull();
  });

  it("valida cada filtro según el rol", () => {
    for (const role of ["admin", "super_admin"]) {
      expect(bookingFilter(role, "requests")).toBe("requests");
      expect(bookingFilter(role, "expired")).toBe("expired");
      expect(bookingFilter(role, "recordings")).toBe("recordings");
    }
    expect(bookingFilter("member", "recordings")).toBe("recordings");
    expect(bookingFilter("member", "requests")).toBe("all");
    expect(bookingFilter("member", "expired")).toBe("all");
    expect(bookingFilter("operator", "recordings")).toBe("all");
    expect(bookingFilter("admin", ["requests"])).toBe("all");
  });
});
