import { render, screen } from "@testing-library/react";
import { AdminDashboard } from "@/components/dashboard/admin-dashboard";

describe("AdminDashboard", () => {
  it("renderiza metricas, agenda y uso por espacio", () => {
    render(
      <AdminDashboard
        now={new Date("2026-03-31T13:00:00Z")}
        role="admin"
        recoveryRequests={2}
        data={{
          metrics: {
            bookingsToday: 7,
            bookedHoursThisWeek: 22,
            activeMembers: 14,
            availableSpaces: 1, availablePlans: 1, currentMemberships: 12,
            upcomingRenewals: 4,
            lowQuotaPlans: 2,
          },
          todayAgenda: [
            {
              id: "booking-1",
              startsAt: new Date("2026-03-31T13:00:00Z"),
              endsAt: new Date("2026-03-31T15:00:00Z"),
              status: "confirmed",
              memberName: "Ana Perez",
              spaceName: "Estudio A",
              quotaConsumed: 2,
            },
          ],
          spaceUsage: [
            {
              spaceId: "space-1",
              spaceName: "Estudio A",
              bookedHours: 10,
              quotaConsumed: 10,
              sharePercentage: 63,
            },
          ],
          recentCancellations: [
            {
              id: "booking-2",
              startsAt: new Date("2026-03-31T18:00:00Z"),
              status: "cancelled_by_user",
              memberName: "Nico Diaz",
              spaceName: "Sala Podcast",
            },
          ],
        }}
      />,
    );

    expect(screen.getByRole("link", { name: "Reservas hoy" })).toHaveAttribute("href", "/admin/calendar?view=day");
    expect(screen.getByRole("link", { name: "Horas esta semana" })).toHaveAttribute("href", "/admin/calendar?view=week");
    expect(screen.getByText("22 h")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Solicitudes de recuperación.*2 pendientes/i })).toHaveAttribute("href", "/admin/bookings?entregas=requests");
    expect(screen.getByText("Agenda de hoy")).toBeInTheDocument();
    expect(screen.getByText("Ana Perez")).toBeInTheDocument();
    expect(screen.getByText("Uso por espacio")).toBeInTheDocument();
    expect(screen.getByText("63% del total semanal")).toBeInTheDocument();
    expect(screen.getByText("Cancelaciones recientes")).toBeInTheDocument();
    expect(screen.getByText("Nico Diaz")).toBeInTheDocument();
  });
  it("no ofrece enlaces administrativos a operadores cuando faltan datos", () => {
    render(
      <AdminDashboard
        role="operator"
        recoveryRequests={3}
        now={new Date("2026-06-01T02:59:00Z")}
        data={{
          metrics: {
            bookingsToday: 0, bookedHoursThisWeek: 0, activeMembers: 0,
            availableSpaces: 0, availablePlans: 0, currentMemberships: 0, upcomingRenewals: 0, lowQuotaPlans: 0,
          },
          todayAgenda: [], spaceUsage: [], recentCancellations: [],
        }}
      />,
    );
    expect(screen.getByText(/domingo, 31 de mayo/i)).toBeVisible();
    expect(screen.queryByText("Solicitudes de recuperación")).not.toBeInTheDocument();
    for (const link of screen.getAllByRole("link")) {
      expect(link.getAttribute("href")).toMatch(/^\/admin\/(bookings|calendar)(\?view=(day|week))?$/);
    }
  });
});
