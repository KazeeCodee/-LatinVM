import { afterEach, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemberOverview } from "@/components/member/member-overview";

describe("MemberOverview", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-04-01T12:00:00Z"));
  });
  afterEach(() => { vi.useRealTimers(); });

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

  it("muestra plan, cupos y proxima reserva", () => {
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
