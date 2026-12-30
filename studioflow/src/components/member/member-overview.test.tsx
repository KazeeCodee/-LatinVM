import { afterEach, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemberOverview } from "@/components/member/member-overview";
import { deliverySummary } from "@/modules/deliveries/domain";

describe("MemberOverview", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-04-01T12:00:00Z"));
  });
  afterEach(() => { vi.useRealTimers(); });

  it("destaca el vencimiento y permite volver a la reserva sin plan activo", () => {
    const delivery = deliverySummary({
      publishedAt: new Date("2026-03-09T12:00:00Z"),
      expiresAt: new Date("2026-04-08T12:00:00Z"),
      requestedAt: null,
    });
    render(<MemberOverview
      data={{ memberName: "Ana", activePlan: null, upcomingBookingsCount: 0, nextBooking: null }}
      expiring={[{ bookingId: "session-1", spaceName: "Sala A", startsAt: delivery.publishedAt, delivery }]}
    />);
    expect(screen.getByText("Grabaciones por vencer")).toBeVisible();
    expect(screen.getByText("Quedan 7 días")).toBeVisible();
    expect(screen.getByText("Hasta el 08/04/2026 · 09:00")).toBeVisible();
    expect(screen.getByRole("link", { name: /Sala A/ })).toHaveAttribute("href", "/member/bookings/session-1#entrega");
    expect(screen.getByRole("link", { name: /Ver historial/ })).toHaveAttribute("href", "/member/bookings");
  });

  it("deja de ofrecer reservas y saldo al vencer aunque el plan siga asignado", () => {
    const endsAt = new Date();
    render(<MemberOverview data={{
      memberName: "Ana",
      activePlan: {
        planName: "Estudio", quotaRemaining: 8, quotaTotal: 12, quotaUsed: 4,
        endsAt, nextPaymentDueAt: endsAt, cancellationPolicyHours: 24,
      },
      upcomingBookingsCount: 0,
      nextBooking: null,
    }} />);
    expect(screen.getByText("Plan vencido")).toBeInTheDocument();
    expect(screen.queryByText("8")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Reservar ahora" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver mi plan" })).toBeInTheDocument();
  });

  it("conserva la hora restante y explica por qué no alcanza para reservar", () => {
    const endsAt = new Date("2026-05-01T12:00:00Z");
    render(<MemberOverview data={{
      memberName: "Ana",
      activePlan: {
        planName: "Estudio", quotaRemaining: 1, quotaTotal: 12, quotaUsed: 11,
        endsAt, nextPaymentDueAt: endsAt, cancellationPolicyHours: 24,
      },
      upcomingBookingsCount: 0,
      nextBooking: null,
    }} />);
    expect(screen.getByText("Te queda 1 hora. El mínimo por reserva es de 2 horas.")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Reservar ahora" })).not.toBeInTheDocument();
  });

  it("muestra plan, horas y próxima reserva", () => {
    render(
      <MemberOverview
        data={{
          memberName: "Ana Perez",
          activePlan: {
            planName: "Plan Creator",
            quotaRemaining: 8,
            quotaTotal: 12,
            quotaUsed: 4,
            endsAt: new Date("2026-04-05T12:00:00Z"),
            nextPaymentDueAt: new Date("2026-04-05T12:00:00Z"),
            cancellationPolicyHours: 24,
          },
          upcomingBookingsCount: 3,
          nextBooking: {
            startsAt: new Date("2026-04-02T15:00:00Z"),
            spaceName: "Estudio A",
          },
        }}
      />,
    );

    expect(screen.getByText("Plan Creator")).toBeInTheDocument();
    expect(screen.getAllByText("8")).toHaveLength(2);
    expect(screen.getByText("3 reservas por delante")).toBeInTheDocument();
    expect(screen.getByText("Próxima reserva")).toBeInTheDocument();
    expect(screen.getByText(/Estudio A/)).toBeInTheDocument();
  });
});
