import { afterEach, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { BookingDetail } from "@/components/bookings/booking-detail";

describe("BookingDetail", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-04-01T12:00:00Z"));
  });
  afterEach(() => { vi.useRealTimers(); });

  it("prioriza las grabaciones y el historial cuando la sesión ya pasó", () => {
    render(<BookingDetail role="member" delivery={<div>Grabaciones de la sesión</div>} booking={{
      id: "old", status: "completed", memberPlanStatus: null,
      startsAt: new Date("2026-03-30T12:00:00Z"), endsAt: new Date("2026-03-30T14:00:00Z"),
      createdAt: new Date("2026-03-28T11:00:00Z"), updatedAt: new Date("2026-03-30T14:00:00Z"),
      lastRenewedAt: null, durationHours: 2, quotaConsumed: 2, cancellationReason: null,
      cancelledAt: null, currentHourlyCost: 1, remainingHours: null,
      memberName: "Ana", memberEmail: "ana@example.com", spaceName: "Sala",
      cancellationPolicyHours: 24, timeline: [],
    }} />);
    expect(screen.getByText("Grabaciones de la sesión")).toBeVisible();
    expect(screen.getByText("Historial de la reserva")).toBeVisible();
    expect(screen.queryByText("Reprogramar reserva")).toBeNull();
    expect(screen.queryByText("Cancelar reserva")).toBeNull();
  });

  it("avisa antes de cancelar o reprogramar una reserva del ciclo anterior", () => {
    render(<BookingDetail role="member" booking={{
      id: "test", status: "confirmed", memberPlanStatus: "active",
      startsAt: new Date("2026-04-05T12:00:00Z"), endsAt: new Date("2026-04-05T14:00:00Z"),
      createdAt: new Date("2026-03-30T11:00:00Z"), updatedAt: new Date("2026-03-30T11:00:00Z"),
      lastRenewedAt: new Date("2026-03-31T20:00:00Z"),
      durationHours: 2, quotaConsumed: 4, cancellationReason: null, cancelledAt: null,
      currentHourlyCost: 2, remainingHours: 6,
      memberName: "Ana", memberEmail: "ana@example.com", spaceName: "Sala",
      cancellationPolicyHours: 24, timeline: [],
    }} />);
    expect(screen.getByText(/cancelarla no suma horas/i)).toBeInTheDocument();
    expect(screen.getByText(/costo completo del nuevo horario/i)).toBeInTheDocument();
    expect(screen.getByText("Saldo al confirmar · 2 horas")).toBeVisible();
  });

  it("muestra resumen, historial y acciones de reprogramacion/cancelacion", () => {
    render(
      <BookingDetail
        role="admin"
        booking={{
          id: "booking-1",
          status: "confirmed",
          startsAt: new Date("2026-04-04T12:00:00Z"),
          endsAt: new Date("2026-04-04T14:00:00Z"),
          durationHours: 2,
          quotaConsumed: 4,
          currentHourlyCost: 1,
          remainingHours: 6,
          cancellationReason: null,
          cancelledAt: null,
          memberName: "Ana Perez",
          memberEmail: "ana@studioflow.com",
          spaceName: "Sala Podcast",
          createdAt: new Date("2026-04-01T12:00:00Z"),
          updatedAt: new Date("2026-04-01T12:00:00Z"),
          cancellationPolicyHours: 24,
          lastRenewedAt: null,
          memberPlanStatus: "active",
          timeline: [
            {
              id: "history-1",
              kind: "status",
              createdAt: new Date("2026-04-01T12:00:00Z"),
              actorName: "Walter Admin",
              label: "Reserva creada",
              description: "Estado confirmado",
            },
          ],
        }}
      />,
    );

    expect(screen.getByText("Reserva #booking-1")).toBeInTheDocument();
    expect(screen.getByText("4 horas del plan")).toBeVisible();
    expect(screen.getByText("Reintegro del turno anterior · 4 horas")).toBeVisible();
    expect(screen.getByText("Consumo del plan · 2 horas")).toBeVisible();
    expect(screen.getByText("Saldo al confirmar · 8 horas")).toBeVisible();
    expect(screen.getByText("Ana Perez")).toBeInTheDocument();
    expect(screen.getByText("Confirmada")).toBeInTheDocument();
    expect(screen.getByText("Sala Podcast")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /guardar reprogramación/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /cancelar reserva/i })).toBeInTheDocument();
    expect(screen.getByText("Reserva creada")).toBeInTheDocument();
    expect(screen.getByDisplayValue("2026-04-04T09:00")).toBeInTheDocument();
    expect(screen.getByDisplayValue("2026-04-04T11:00")).toBeInTheDocument();
    expect(
      screen.getAllByText(/las horas no se reintegran/i),
    ).toHaveLength(2);
  });
});
