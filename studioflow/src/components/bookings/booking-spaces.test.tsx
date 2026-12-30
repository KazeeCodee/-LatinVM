import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BookingSpaces, type BookingSpace } from "./booking-spaces";
import { createMemberBookingAction } from "@/modules/bookings/actions";

vi.mock("@/modules/bookings/actions", () => ({ createMemberBookingAction: vi.fn() }));

const room: BookingSpace = {
  id: "sala",
  name: "Sala acústica",
  description: "Incluye dos micrófonos y un piano.",
  capacity: 4,
  minBookingHours: 2,
  maxBookingHours: 5,
  hourlyQuotaCost: 2,
  imageUrl: "https://example.org/portada.jpg",
  galleryUrls: ["https://example.org/portada.jpg", "https://example.org/piano.jpg"],
  videoLinks: ["https://youtu.be/abcdefghijk", "https://youtube.com/watch?v=abcdefghijk"],
  availabilityRules: [1, 2, 3].map((dayOfWeek) => ({
    spaceId: "sala", dayOfWeek, startTime: "10:00:00", endTime: "22:10:00", isActive: true,
  })),
};
const other = { ...room, id: "dos", name: "Ciclorama", description: null, imageUrl: null, availabilityRules: [] };
const plan = { firstDay: "2021-01-01", lastDay: "2099-01-01", quotaRemaining: 9 };
const fetchTimes = vi.fn();

describe("Reservar un espacio", () => {
  beforeEach(() => {
    fetchTimes.mockReset().mockImplementation(async () => Response.json({ startTimes: ["16:00"] }));
    vi.stubGlobal("fetch", fetchTimes);
  });

  afterEach(() => { vi.unstubAllGlobals(); });

  it("distingue el formato en la tarjeta y conserva el nombre completo al abrirla con teclado", async () => {
    const user = userEvent.setup();
    const name = "Estudio Norte - Entrevista - Mesa alta";
    render(<BookingSpaces spaces={[{ ...room, name }, other]} plan={null} expired={false} />);
    const card = screen.getByRole("button", { name: `Ver espacio ${name}` });
    expect(within(card).getByText("Estudio Norte")).toBeVisible();
    expect(within(card).getByText("Entrevista - Mesa alta")).toBeVisible();
    expect(within(card).getByText("Incluye técnica y operador")).toBeVisible();
    expect(card).toHaveAccessibleDescription("Incluye técnica y operador. 4 personas.");
    expect(card).not.toHaveTextContent(/2 a 5 h|del plan por hora/);
    expect(screen.getByRole("button", { name: "Ver espacio Ciclorama" })).toHaveAccessibleDescription(/Sin horarios/);
    card.focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("dialog", { name })).toBeVisible();
    await user.keyboard("{Escape}");
    expect(card).toHaveFocus();
  });

  it("abre la ficha administrada, permite recorrer fotos y video sin perder el turno elegido", async () => {
    const user = userEvent.setup();
    render(<BookingSpaces spaces={[{ ...room, minBookingHours: 1 }, other]} plan={plan} expired={false} />);
    expect(fetchTimes).not.toHaveBeenCalled();
    const trigger = screen.getByRole("button", { name: "Ver espacio Sala acústica" });
    await user.click(trigger);
    const dialog = within(screen.getByRole("dialog", { name: room.name }));
    expect(dialog.getByText(room.description!)).toBeVisible();
    expect(dialog.getByText("4 personas")).toBeVisible();
    expect(dialog.getByText("Turnos de 2 a 5 h")).toBeVisible();
    expect(dialog.getByText("Incluye técnica y operador")).toBeVisible();
    expect(dialog.getByText("Lunes a miércoles")).toBeVisible();
    expect(dialog.getByText("10:00 – 22:10")).toBeVisible();
    expect(dialog.getByText("2 horas del plan por hora reservada")).toBeVisible();
    expect(dialog.getAllByRole("button", { name: /Ver (foto|video)/ })).toHaveLength(3);
    await user.click(await dialog.findByRole("button", { name: "16:00" }));
    await user.click(dialog.getByRole("button", { name: "Ver foto 2" }));
    expect(dialog.getByRole("img", { name: "Foto 2 de Sala acústica" })).toHaveAttribute("src", room.galleryUrls[1]);
    await user.click(dialog.getByRole("button", { name: "Ampliar foto" }));
    await user.click(screen.getByRole("button", { name: "Cerrar foto" }));
    await user.click(dialog.getByRole("button", { name: "Ver video 1" }));
    expect(dialog.getByTitle("Video 1 de Sala acústica")).toHaveAttribute("src", "https://www.youtube.com/embed/abcdefghijk?rel=0");
    expect(dialog.getByRole("button", { name: "Confirmar reserva" })).toBeEnabled();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(trigger).toHaveFocus();
    await user.click(trigger);
    expect(await screen.findByRole("button", { name: "Confirmar reserva" })).toBeDisabled();
  });

  it("impide cambiar o cerrar el turno mientras se confirma y se recupera si el servidor lo rechaza", async () => {
    const user = userEvent.setup();
    const request = Promise.withResolvers<{ status: "error"; message: string }>();
    vi.mocked(createMemberBookingAction).mockReturnValueOnce(request.promise);
    render(<BookingSpaces spaces={[room]} preselectedSpaceId={room.id} plan={plan} expired={false} />);
    await user.click(await screen.findByRole("button", { name: "16:00" }));
    await user.click(screen.getByRole("button", { name: "Confirmar reserva" }));
    expect(screen.getByRole("button", { name: "Sumar una hora" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cerrar" })).toBeDisabled();
    await user.keyboard("{Escape}");
    expect(screen.getByRole("dialog")).toBeVisible();
    await act(async () => request.resolve({ status: "error", message: "Turno ocupado" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Turno ocupado");
    expect(screen.getByRole("button", { name: "Sumar una hora" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Cerrar" })).toBeEnabled();
  });

  it("abre el enlace una sola vez y permite buscar sin tildes por nombre o descripción", async () => {
    const user = userEvent.setup();
    render(<BookingSpaces spaces={[room, other]} preselectedSpaceId={room.id} plan={null} expired={false} />);
    expect(screen.getByRole("dialog", { name: room.name })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Cerrar" }));
    const search = screen.getByRole("searchbox");
    await user.type(search, "ciclo");
    expect(screen.getAllByRole("button", { name: /Ver espacio/ })).toHaveLength(1);
    await user.clear(search);
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.type(search, "microfonos");
    expect(screen.getByRole("button", { name: "Ver espacio Sala acústica" })).toBeVisible();
    expect(screen.queryByRole("button", { name: /Ciclorama/ })).toBeNull();
    await user.type(search, "abc");
    expect(screen.getByText(/No encontramos espacios/)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Mostrar todos" }));
    expect(screen.getAllByRole("button", { name: /Ver espacio/ })).toHaveLength(2);
  });

  it.each([true, false])("permite explorar sin plan vigente, con vencimiento %s", async (expired) => {
    const user = userEvent.setup();
    render(<BookingSpaces spaces={[room]} plan={null} expired={expired} />);
    await user.click(screen.getByRole("button", { name: /Ver espacio/ }));
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByText(room.description!)).toBeVisible();
    expect(dialog.getByRole("status")).toHaveTextContent(expired ? /plan venció/ : /plan activo/);
    expect(dialog.getByRole("link", { name: "Ver mi plan" })).toHaveAttribute("href", "/member/plan");
    expect(dialog.queryByRole("button", { name: /Confirmar/ })).toBeNull();
    expect(fetchTimes).not.toHaveBeenCalled();
  });

  it("permite explorar sin ofrecer turnos si el saldo no alcanza para dos horas", () => {
    render(<BookingSpaces spaces={[room]} preselectedSpaceId={room.id} plan={{ ...plan, quotaRemaining: 3 }} expired={false} />);
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByRole("status")).toHaveTextContent("El turno mínimo de 2 horas requiere 4 horas del plan.");
    expect(dialog.queryByText("Ver turnos")).toBeNull();
    expect(dialog.queryByRole("button", { name: "Confirmar reserva" })).toBeNull();
    expect(fetchTimes).not.toHaveBeenCalled();
  });

  it("usa la galería si falta la portada e informa si no hay horarios", async () => {
    const user = userEvent.setup();
    render(<BookingSpaces spaces={[other]} plan={plan} expired={false} />);
    const card = screen.getByRole("button", { name: /Ciclorama/ });
    expect(card.querySelector("img")).toHaveAttribute("src", room.galleryUrls[0]);
    await user.click(card);
    expect(screen.getByRole("status")).toHaveTextContent(/no tiene horarios/);
    expect(fetchTimes).not.toHaveBeenCalled();
  });

  it("no abre un espacio inactivo o inexistente y contempla el catálogo vacío", () => {
    render(<BookingSpaces spaces={[]} preselectedSpaceId="inactivo" plan={plan} expired={false} />);
    expect(screen.getByText(/espacio del enlace/)).toBeVisible();
    expect(screen.getByText(/no hay espacios disponibles/)).toBeVisible();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(fetchTimes).not.toHaveBeenCalled();
  });
});
