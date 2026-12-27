import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { formatStudioDateTimeInputValue } from "@/lib/datetime";
import { createMemberBookingAction } from "@/modules/bookings/actions";
import { SmartBookingForm } from "@/components/forms/smart-booking-form";

vi.mock("@/modules/bookings/actions", () => ({
  createMemberBookingAction: vi.fn(),
}));

const fetchMock = vi.fn();

const plan = { firstDay: "2020-01-01", lastDay: "2099-01-01", quotaRemaining: 12 };

const spaceOptions = [
  {
    id: "space-1",
    name: "Sala Podcast",
    hourlyQuotaCost: 2,
    minBookingHours: 1,
    maxBookingHours: 4,
    imageUrl: null,
    availabilityRules: Array.from({ length: 7 }, (_, dayOfWeek) => ({
      dayOfWeek,
      startTime: "08:00:00",
      endTime: "22:00:00",
      isActive: true,
    })),
  },
];

function jsonResponse(body: unknown, init?: ResponseInit) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
    ...init,
  });
}

async function selectSpaceDateAndDuration(user: ReturnType<typeof userEvent.setup>) {
  await user.selectOptions(screen.getByLabelText(/que espacio|qué espacio/i), "space-1");
  const dateSelect = screen.getByLabelText(/que dia|qué día/i) as HTMLSelectElement;
  const availableDate = within(dateSelect)
    .getAllByRole("option")
    .find((option) => (option as HTMLOptionElement).value && !(option as HTMLOptionElement).disabled);
  if (!availableDate) throw new Error("No available date in fixture");
  await user.selectOptions(dateSelect, (availableDate as HTMLOptionElement).value);
  await user.selectOptions(screen.getByLabelText(/duracion|duración/i), "2");
  return (availableDate as HTMLOptionElement).value;
}

describe("SmartBookingForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(jsonResponse({ startTimes: ["08:00", "14:00"] }));
  });

  it("consulta horarios despues de elegir duracion y los muestra", async () => {
    const user = userEvent.setup();
    render(<SmartBookingForm plan={plan} spaceOptions={spaceOptions} />);

    const selectedDate = await selectSpaceDateAndDuration(user);

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(fetchMock.mock.calls[0][0]).toContain(
      `/api/member/spaces/space-1/availability?date=${selectedDate}&durationHours=2`,
    );
    expect(await screen.findByRole("option", { name: "14:00" })).toBeInTheDocument();

    const duration = screen.getByLabelText(/duracion|duración/i);
    const startTime = screen.getByLabelText(/horario de inicio/i);
    expect(duration.compareDocumentPosition(startTime) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it.each([
    { rate: 1, remaining: 3, debit: "2 horas", balance: "1 hora" },
    { rate: 2, remaining: 4, debit: "4 horas", balance: "0 horas" },
  ])("anticipa el descuento con una tarifa de $rate y bloquea duraciones sin saldo", async ({ rate, remaining, debit, balance }) => {
    const user = userEvent.setup();
    render(<SmartBookingForm plan={{ ...plan, quotaRemaining: remaining }}
      spaceOptions={[{ ...spaceOptions[0], hourlyQuotaCost: rate }]} />);
    await selectSpaceDateAndDuration(user);
    expect(screen.getByText("Duración del turno")).toHaveTextContent("2 horas");
    expect(screen.getByText("Consumo del plan")).toHaveTextContent(debit);
    expect(screen.getByText("Saldo al confirmar")).toHaveTextContent(balance);
    expect(screen.getByRole("option", { name: /4 horas.*insuficientes/i })).toBeDisabled();
    expect(await screen.findByRole("option", { name: "14:00" })).toBeVisible();
  });

  it("construye inicio y fin a partir del horario real seleccionado", async () => {
    const user = userEvent.setup();
    const { container } = render(<SmartBookingForm plan={plan} spaceOptions={spaceOptions} />);
    const selectedDate = await selectSpaceDateAndDuration(user);

    await user.selectOptions(await screen.findByLabelText(/horario de inicio/i), "14:00");

    expect(container.querySelector<HTMLInputElement>('input[name="startsAt"]')?.value).toBe(
      `${selectedDate}T14:00`,
    );
    expect(container.querySelector<HTMLInputElement>('input[name="endsAt"]')?.value).toBe(
      `${selectedDate}T16:00`,
    );
    expect(screen.getByRole("button", { name: /confirmar esta reserva/i })).toBeEnabled();
  });

  it("descarta una selección que perdió el horario y vuelve a consultar sin borrar el día", async () => {
    const user = userEvent.setup();
    vi.mocked(createMemberBookingAction).mockResolvedValueOnce({ status: "error", message: "Horario ocupado" });
    const { container } = render(<SmartBookingForm plan={plan} spaceOptions={spaceOptions} />);
    const date = await selectSpaceDateAndDuration(user);
    await user.selectOptions(screen.getByLabelText(/horario de inicio/i), "14:00");
    fetchMock.mockResolvedValueOnce(jsonResponse({ startTimes: ["08:00"] }));
    await user.click(screen.getByRole("button", { name: /confirmar esta reserva/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Horario ocupado");
    expect(await screen.findByRole("option", { name: "08:00" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(screen.getByLabelText(/qué día/i)).toHaveValue(date);
    expect(screen.queryByRole("option", { name: "14:00" })).toBeNull();
    expect(container.querySelector('input[name="startsAt"]')).toHaveValue("");
    expect(container.querySelector('input[name="endsAt"]')).toHaveValue("");
    expect(screen.queryByRole("button", { name: /confirmar esta reserva/i })).toBeNull();
  });

  it("limita días y duración al saldo y muestra el motivo del límite diario", async () => {
    const user = userEvent.setup();
    const tomorrow = formatStudioDateTimeInputValue(new Date(Date.now() + 86400000)).slice(0, 10);
    const reason = "Se alcanzó el límite diario de reservas del plan.";
    fetchMock.mockResolvedValueOnce(jsonResponse({ startTimes: [], reason }));
    render(<SmartBookingForm
      plan={{ firstDay: tomorrow, lastDay: tomorrow, quotaRemaining: 4 }}
      spaceOptions={spaceOptions}
    />);
    expect(await selectSpaceDateAndDuration(user)).toBe(tomorrow);
    expect(within(screen.getByLabelText(/qué día/i)).getAllByRole("option")).toHaveLength(2);
    expect(screen.getByRole("option", { name: /3 horas/ })).toBeDisabled();
    expect(await screen.findByText(reason)).toBeInTheDocument();
  });

  it("explica cuando no alcanza para la duración mínima", () => {
    render(<SmartBookingForm plan={{ ...plan, quotaRemaining: 1 }} spaceOptions={spaceOptions} />);
    expect(screen.getByRole("option", { name: /Sala Podcast/ })).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent(/horas suficientes/i);
  });

  it("muestra carga y luego un estado vacio", async () => {
    let resolveFetch!: (response: Response) => void;
    fetchMock.mockReturnValue(new Promise<Response>((resolve) => { resolveFetch = resolve; }));
    const user = userEvent.setup();
    render(<SmartBookingForm plan={plan} spaceOptions={spaceOptions} />);

    await selectSpaceDateAndDuration(user);

    expect(screen.getByText("Consultando horarios disponibles...")).toBeInTheDocument();
    expect(screen.getByLabelText(/horario de inicio/i)).toBeDisabled();

    resolveFetch(jsonResponse({ startTimes: [] }));
    expect(await screen.findByText(/no quedan horarios disponibles/i)).toBeInTheDocument();
  });

  it("muestra un error recuperable si falla la consulta", async () => {
    fetchMock.mockRejectedValue(new Error("network down"));
    const user = userEvent.setup();
    render(<SmartBookingForm plan={plan} spaceOptions={spaceOptions} />);

    await selectSpaceDateAndDuration(user);

    expect(await screen.findByText(/no pudimos consultar los horarios/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /reintentar/i })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /confirmar esta reserva/i })).not.toBeInTheDocument();
  });
});
