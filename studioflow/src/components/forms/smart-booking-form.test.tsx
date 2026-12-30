import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BookingSpace } from "@/components/bookings/booking-spaces";
import { SmartBookingForm, type BookingPlan } from "@/components/forms/smart-booking-form";
import { createMemberBookingAction } from "@/modules/bookings/actions";

vi.mock("@/modules/bookings/actions", () => ({
  createMemberBookingAction: vi.fn(),
}));

const fetchMock = vi.fn();
const plan: BookingPlan = { firstDay: "2026-06-01", lastDay: "2026-06-30", quotaRemaining: 12 };
const space: BookingSpace = {
  id: "space-1",
  name: "Sala Podcast",
  description: null,
  capacity: null,
  hourlyQuotaCost: 2,
  minBookingHours: 1,
  maxBookingHours: 4,
  imageUrl: null,
  galleryUrls: [],
  videoLinks: [],
  availabilityRules: Array.from({ length: 7 }, (_, dayOfWeek) => ({
    spaceId: "space-1",
    dayOfWeek,
    startTime: "08:00:00",
    endTime: "22:00:00",
    isActive: true,
  })),
};

function renderForm(options: { plan?: Partial<BookingPlan>; space?: Partial<BookingSpace> } = {}) {
  const user = userEvent.setup();
  const onSubmitting = vi.fn();
  const { container } = render(
    <SmartBookingForm
      plan={{ ...plan, ...options.plan }}
      space={{ ...space, ...options.space }}
      saving={false}
      onSubmitting={onSubmitting}
    />,
  );
  const values = () => Object.fromEntries(new FormData(container.querySelector("form")!));
  return { user, onSubmitting, values };
}

const button = (name: string) => screen.getByRole("button", { name });
const days = () => within(screen.getByRole("group", { name: "Día de la reserva" })).getAllByRole("button");
const confirm = () => button("Confirmar reserva");

describe("SmartBookingForm", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-06-01T07:30:00-03:00"));
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset().mockImplementation(async () => Response.json({ startTimes: ["08:00", "14:00"] }));
    vi.mocked(createMemberBookingAction).mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("consulta el primer día habilitado con la duración mínima y muestra las horas después de la duración", async () => {
    renderForm({ space: { minBookingHours: 1, availabilityRules: [space.availabilityRules[2]] } });

    expect(button("lunes 1 de junio")).toBeDisabled();
    expect(button("martes 2 de junio")).toHaveAttribute("aria-pressed", "true");
    expect(button("Restar una hora")).toBeDisabled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/member/spaces/space-1/availability?date=2026-06-02&durationHours=2");
    const time = await screen.findByRole("button", { name: "14:00" });
    expect(button("Sumar una hora").compareDocumentPosition(time) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(confirm()).toBeDisabled();
  });

  it.each([
    { rate: 1, remaining: 3, debit: "2 horas", balance: "1 hora" },
    { rate: 2, remaining: 4, debit: "4 horas", balance: "0 horas" },
  ])("anticipa el descuento con tarifa $rate y limita la duración al saldo", async ({ rate, remaining, debit, balance }) => {
    const { user } = renderForm({ plan: { quotaRemaining: remaining }, space: { hourlyQuotaCost: rate } });
    expect(screen.getByText("Consumo del plan")).toHaveTextContent(debit);
    expect(screen.getByText("Saldo al confirmar")).toHaveTextContent(balance);
    if (remaining === 3) await user.click(button("Sumar una hora"));
    expect(button("Sumar una hora")).toBeDisabled();
    expect(await screen.findByRole("button", { name: "14:00" })).toBeVisible();
  });

  it("envía el espacio y el intervalo elegidos y respeta el máximo de la sala", async () => {
    const { user, onSubmitting } = renderForm({ space: { maxBookingHours: 3 } });
    await user.click(button("Sumar una hora"));
    expect(button("Sumar una hora")).toBeDisabled();
    await user.click(await screen.findByRole("button", { name: "14:00" }));
    expect(confirm()).toBeEnabled();
    await user.click(confirm());

    expect(createMemberBookingAction).toHaveBeenCalledTimes(1);
    expect(Object.fromEntries(vi.mocked(createMemberBookingAction).mock.calls[0][0])).toEqual({
      spaceId: space.id,
      startsAt: "2026-06-01T14:00",
      endsAt: "2026-06-01T17:00",
    });
    expect(onSubmitting).toHaveBeenCalledOnce();
  });

  it("vuelve a consultar sin borrar el día si el turno se ocupó antes de confirmar", async () => {
    vi.mocked(createMemberBookingAction).mockResolvedValueOnce({ status: "error", message: "Horario ocupado" });
    const { user, values } = renderForm();
    await user.click(await screen.findByRole("button", { name: "14:00" }));
    fetchMock.mockResolvedValueOnce(Response.json({ startTimes: ["08:00"] }));
    await user.click(confirm());

    expect(await screen.findByRole("alert")).toHaveTextContent("Horario ocupado");
    expect(await screen.findByRole("button", { name: "08:00" })).toBeVisible();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe(fetchMock.mock.calls[0][0]);
    expect(button("lunes 1 de junio")).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("button", { name: "14:00" })).toBeNull();
    expect(values()).toMatchObject({ startsAt: "", endsAt: "" });
    expect(confirm()).toBeDisabled();
  });

  it.each([
    { change: "fecha", first: "martes 2 de junio", next: "miércoles 3 de junio", query: "date=2026-06-03&durationHours=2" },
    { change: "duración", first: "Sumar una hora", next: "Sumar una hora", query: "date=2026-06-01&durationHours=4" },
  ])("al cambiar de $change limpia el turno y descarta la respuesta anterior aunque llegue tarde", async ({ first, next, query }) => {
    const { user, values } = renderForm();
    await user.click(await screen.findByRole("button", { name: "14:00" }));
    expect(confirm()).toBeEnabled();

    const delayed = Promise.withResolvers<Response>();
    fetchMock.mockReturnValueOnce(delayed.promise);
    await user.click(button(first));
    expect(values()).toMatchObject({ startsAt: "", endsAt: "" });
    expect(confirm()).toBeDisabled();
    const signal = fetchMock.mock.calls[1][1].signal;

    fetchMock.mockResolvedValueOnce(Response.json({ startTimes: ["10:00"] }));
    await user.click(button(next));
    expect(signal.aborted).toBe(true);
    expect(fetchMock.mock.calls[2][0]).toContain(query);
    await user.click(await screen.findByRole("button", { name: "10:00" }));
    await act(async () => delayed.resolve(Response.json({ startTimes: ["18:00"] })));
    expect(screen.queryByRole("button", { name: "18:00" })).toBeNull();
    expect(button("10:00")).toHaveAttribute("aria-pressed", "true");
    expect(confirm()).toBeEnabled();
  });

  it.each(["diario", "semanal"])("muestra el límite %s informado por el servidor en un plan de un solo día", async (limit) => {
    const reason = `Se alcanzó el límite ${limit} de reservas del plan.`;
    fetchMock.mockResolvedValueOnce(Response.json({ startTimes: [], reason }));
    renderForm({ plan: { firstDay: "2026-06-02", lastDay: "2026-06-02" } });
    expect(await screen.findByText(reason)).toBeVisible();
    expect(days()).toHaveLength(1);
    expect(button("martes 2 de junio")).toHaveAttribute("aria-pressed", "true");
    expect(button("Semana anterior")).toBeDisabled();
    expect(button("Siguiente semana")).toBeDisabled();
    expect(confirm()).toBeDisabled();
  });

  it("incluye los extremos de vigencia y recorta la última semana al vencimiento", async () => {
    const { user } = renderForm({ plan: { firstDay: "2026-06-03", lastDay: "2026-06-11" } });
    expect(days()).toHaveLength(7);
    expect(days()[0]).toHaveAttribute("data-date", "2026-06-03");
    expect(button("Semana anterior")).toBeDisabled();
    await user.click(button("Siguiente semana"));
    expect(days().map((day) => day.dataset.date)).toEqual(["2026-06-10", "2026-06-11"]);
    expect(button("Siguiente semana")).toBeDisabled();
    await user.click(button("jueves 11 de junio"));
    expect(fetchMock.mock.calls.at(-1)?.[0]).toContain("date=2026-06-11");
    await user.click(button("Semana anterior"));
    expect(button("miércoles 3 de junio")).toHaveAttribute("aria-pressed", "true");
  });

  it("usa el día de Buenos Aires y omite hoy cuando ya no cabe el turno mínimo", async () => {
    vi.setSystemTime(new Date("2026-06-01T23:30:00Z")); // Lunes 1 a las 20:30, solo queda de 21 a 22.
    renderForm({ plan: { firstDay: "2026-05-01" } });
    expect(button("lunes 1 de junio")).toBeDisabled();
    expect(button("martes 2 de junio")).toHaveAttribute("aria-pressed", "true");
    expect(await screen.findByRole("button", { name: "08:00" })).toBeVisible();
  });

  it.each([
    { firstDay: "2026-05-01", lastDay: "2026-05-31" },
    { firstDay: "2026-07-01", lastDay: "2026-07-31" },
  ])("evita consultas si el plan del $firstDay al $lastDay está fuera de los próximos 30 días", (window) => {
    renderForm({ plan: window });
    expect(screen.getByRole("status")).toHaveTextContent(/plan no está vigente/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("evita consultar si la sala no abre durante la vigencia del plan", () => {
    renderForm({ plan: { lastDay: plan.firstDay }, space: { availabilityRules: [space.availabilityRules[3]] } });
    expect(screen.getByRole("status")).toHaveTextContent(/no hay días habilitados/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([1, 2])("explica cuando no alcanza para la duración mínima con tarifa %i", (hourlyQuotaCost) => {
    renderForm({ plan: { quotaRemaining: 1 }, space: { hourlyQuotaCost } });
    expect(screen.getByRole("status")).toHaveTextContent(hourlyQuotaCost === 1
      ? "Necesitás al menos 2 horas para reservar este espacio."
      : "El turno mínimo de 2 horas requiere 4 horas del plan.");
    expect(screen.getByRole("link", { name: "Ver mi plan" })).toHaveAttribute("href", "/member/plan");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("muestra la carga y luego un estado vacío", async () => {
    const request = Promise.withResolvers<Response>();
    fetchMock.mockReturnValueOnce(request.promise);
    renderForm();
    expect(screen.getByRole("status")).toHaveTextContent(/consultando horarios disponibles/i);
    expect(confirm()).toBeDisabled();

    request.resolve(Response.json({ startTimes: [] }));
    expect(await screen.findByText(/no quedan horarios disponibles/i)).toBeVisible();
    expect(screen.queryByText(/un turno más corto/i)).toBeNull();
    expect(confirm()).toBeDisabled();
  });

  it("permite reintentar una consulta fallida sin confirmar un horario inválido", async () => {
    fetchMock.mockRejectedValueOnce(new Error("network down"));
    const { user } = renderForm();
    expect(await screen.findByText(/no pudimos consultar los horarios/i)).toBeVisible();
    expect(confirm()).toBeDisabled();
    await user.click(button("Reintentar"));
    expect(await screen.findByRole("button", { name: "14:00" })).toBeVisible();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(confirm()).toBeDisabled();
  });
});
