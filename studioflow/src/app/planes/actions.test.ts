import { beforeEach, expect, it, vi } from "vitest";
import { beginEnrollment, checkEnrollment } from "./actions";

const mocks = vi.hoisted(() => ({
  get: vi.fn(), set: vi.fn(), limit: vi.fn(), checkout: vi.fn(), refresh: vi.fn(),
}));
vi.mock("next/navigation", () => ({ redirect(url: string) { throw new Error("goto " + url); } }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: mocks.get, set: mocks.set }),
  headers: async () => new Headers(),
}));
vi.mock("@/lib/rate-limit", () => ({ appRateLimitStore: {}, consumeRateLimit: mocks.limit }));
vi.mock("@/modules/mercadopago/service", () => ({
  publicCheckout: mocks.checkout, refreshPublicCheckout: mocks.refresh,
}));

const reference = "938303be-a0d2-4c56-9dfa-d551f41dc65b";
const url = "https://www.mercadopago.com.ar/subscriptions/checkout?preapproval_id=test";

function enrollment() {
  const form = new FormData();
  form.set("email", "  User@Example.invalid  ");
  form.set("tier", "base");
  form.set("consent", "yes");
  return form;
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.limit.mockResolvedValue({ allowed: true });
  mocks.checkout.mockResolvedValue({ url, reference });
  mocks.refresh.mockResolvedValue(undefined);
});

it.each([["consent", "no"], ["email", "bad"], ["tier", "admin"]])("valida %s antes de abrir el cobro", async (key, value) => {
  const form = enrollment();
  form.set(key, value);
  await expect(beginEnrollment(form)).rejects.toThrow("goto /planes?notice=invalid");
  expect(mocks.checkout).not.toHaveBeenCalled();
  expect(mocks.set).not.toHaveBeenCalled();
});

it("normaliza el correo y guarda solo la referencia del servidor", async () => {
  const form = enrollment();
  form.set("amount", "0");
  form.set("reference", reference);
  await expect(beginEnrollment(form)).rejects.toThrow("goto " + url);
  expect(mocks.checkout).toHaveBeenCalledWith("user@example.invalid", "base", undefined);
  expect(mocks.set).toHaveBeenCalledWith("academy-checkout", reference,
    expect.objectContaining({ path: "/planes", httpOnly: true, sameSite: "lax" }));
});

it("conserva la referencia para recuperar una solicitud que agotó el tiempo de espera", async () => {
  mocks.checkout.mockResolvedValue({ notice: "error", reference });
  await expect(beginEnrollment(enrollment())).rejects.toThrow("goto /planes?tier=base&notice=error");
  expect(mocks.set).toHaveBeenCalledWith("academy-checkout", reference, expect.objectContaining({ httpOnly: true }));
});

it("bloquea el cobro si se supera el límite", async () => {
  mocks.limit.mockResolvedValueOnce({ allowed: false });
  await expect(beginEnrollment(enrollment())).rejects.toThrow("goto /planes?tier=base&notice=busy");
  expect(mocks.checkout).not.toHaveBeenCalled();
});

it("usa el comprobante del navegador para retomar la inscripción y actualizar el estado", async () => {
  mocks.get.mockReturnValue({ value: reference });
  await expect(beginEnrollment(enrollment())).rejects.toThrow("goto " + url);
  expect(mocks.checkout).toHaveBeenCalledWith("user@example.invalid", "base", reference);
  await expect(checkEnrollment()).rejects.toThrow("goto /planes/resultado");
  expect(mocks.refresh).toHaveBeenCalledWith(reference);
});

it("no consulta un comprobante inválido", async () => {
  mocks.get.mockReturnValue({ value: "bad" });
  await expect(checkEnrollment()).rejects.toThrow("goto /planes/resultado");
  expect(mocks.refresh).not.toHaveBeenCalled();
});
