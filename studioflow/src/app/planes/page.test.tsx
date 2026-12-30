import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { formatAmount, plans } from "@/modules/mercadopago/plans";
import PlansPage from "./page";

const beginEnrollment = vi.hoisted(() => vi.fn<(form: FormData) => Promise<void>>());
vi.mock("./actions", () => ({ beginEnrollment }));

afterEach(() => { vi.resetAllMocks(); });

it("presenta ambos planes y pide una nueva autorización al cambiar el importe", async () => {
  const user = userEvent.setup();
  render(await PlansPage({ searchParams: Promise.resolve({}) }));
  const base = screen.getByRole("radio", { name: /^Base/ });
  const full = screen.getByRole("radio", { name: /^Full/ });
  expect(base).toBeChecked();
  expect(base).toHaveAccessibleName(/Cursos del aula virtual/);
  expect(base).not.toHaveAccessibleName(/pasantías|masterclasses/i);
  expect(full).toHaveAccessibleName(/pasantías.*Masterclasses/);
  await user.click(screen.getByRole("checkbox"));
  await user.click(full);
  const consent = screen.getByRole("checkbox");
  expect(consent).not.toBeChecked();
  expect(full).toBeChecked();
  expect(full.closest("label")).toHaveTextContent(formatAmount(plans.full.amount).replace(/\s/g, " "));
  await user.type(screen.getByLabelText("Correo electrónico"), "alumna@example.com");
  await user.click(screen.getByRole("button", { name: /Continuar a Mercado Pago/ }));
  expect(beginEnrollment).not.toHaveBeenCalled();
});

it("envía solo correo, elección y consentimiento y bloquea otro envío hasta la respuesta", async () => {
  const user = userEvent.setup();
  const request = Promise.withResolvers<void>();
  beginEnrollment.mockReturnValueOnce(request.promise);
  render(await PlansPage({ searchParams: Promise.resolve({ tier: "full" }) }));
  await user.type(screen.getByLabelText("Correo electrónico"), "creadora@example.com");
  await user.click(screen.getByRole("checkbox"));
  await user.click(screen.getByRole("button", { name: /Continuar a Mercado Pago/ }));
  expect(screen.getByRole("button", { name: /Abriendo Mercado Pago/ })).toBeDisabled();
  expect(beginEnrollment).toHaveBeenCalledOnce();
  expect(Object.fromEntries(beginEnrollment.mock.calls[0][0])).toEqual({
    tier: "full", consent: "yes", email: "creadora@example.com",
  });
  await act(async () => request.resolve());
});

it("informa los errores de inscripción y descarta planes ajenos al catálogo", async () => {
  render(await PlansPage({ searchParams: Promise.resolve({ tier: "otro", notice: "unavailable" }) }));
  expect(screen.getByRole("alert")).toHaveTextContent("El pago no está disponible");
  expect(screen.getByRole("radio", { name: /^Base/ })).toBeChecked();
  expect(screen.getByRole("link", { name: "Ingresar" })).toHaveAttribute("href", "/login");
});
