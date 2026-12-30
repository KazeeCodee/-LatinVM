import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Student } from "@/modules/academy/domain";
import { cancelSubscription, refreshSubscription, startSubscription } from "./actions";
import { adminBilling, studentBilling, type Subscription } from "./queries";
import { AdminSubscriptions, StudentPlan } from "./views";

vi.mock("./queries", () => ({ adminBilling: vi.fn(), studentBilling: vi.fn() }));
vi.mock("./actions", () => ({
  startSubscription: vi.fn(),
  refreshSubscription: vi.fn(),
  cancelSubscription: vi.fn(),
}));

const person: Student = {
  id: "student-1",
  name: "Ana Luna",
  email: "ana@example.test",
  phone: null,
  status: "active",
  plan: "Plan del estudio",
  start: "2026-01-01",
  end: null,
  active: false,
  all_courses: true,
  billing_mode: "subscription",
  paid_tier: null,
  paid_until: null,
};

const subscription: Subscription = {
  id: "0a558bc8-8ebc-4381-9c5b-68db5b834144",
  studentId: person.id,
  name: person.name,
  email: person.email,
  status: "authorized",
  tier: "full",
  createdAt: "2026-02-01T01:10:00Z",
  paidUntil: null,
  nextPayment: null,
  lastPaymentStatus: null,
};

const future = "2099-04-25T01:00:00Z";

async function renderPlan(item: Subscription | null, notice?: string) {
  vi.mocked(studentBilling).mockResolvedValueOnce({ subscription: item, payments: [] });
  render(await StudentPlan({ person, notice }));
}

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

describe("Mi plan", () => {
  it("conserva las cuentas manuales sin opciones de cobro ni consulta a Mercado Pago", async () => {
    render(await StudentPlan({ person: { ...person, billing_mode: "manual", active: true } }));
    expect(screen.getByRole("heading", { name: person.plan })).toBeVisible();
    expect(screen.getByRole("link", { name: "Volver al aula" })).toHaveAttribute("href", "/estudiante");
    expect(screen.queryByRole("button")).toBeNull();
    expect(studentBilling).not.toHaveBeenCalled();
  });

  it.each([
    { tier: "base", name: "Base", price: "$ 9.900 ARS" },
    { tier: "full", name: "Full", price: "$ 49.900 ARS" },
  ])("exige autorización mensual independiente antes de elegir $name", async ({ tier, name, price }) => {
    const user = userEvent.setup();
    await renderPlan(null);
    expect(studentBilling).toHaveBeenCalledWith(person.id);
    expect(screen.getAllByRole("article")).toHaveLength(2);
    expect(screen.getByText(/primer pago aprobado/)).toBeVisible();
    const card = within(screen.getByRole("heading", { name }).closest("article")!);
    expect(card.getByText(price)).toBeVisible();
    expect(card.getByText("Cursos del aula virtual")).toBeVisible();
    expect(Boolean(card.queryByText(/pasantías/))).toBe(tier === "full");
    expect(Boolean(card.queryByText("Masterclasses presenciales"))).toBe(tier === "full");
    const consent = card.getByRole("checkbox", { name: /cobro automático/ });
    expect(consent).toBeRequired();
    expect(consent).not.toBeChecked();
    expect(consent.closest("label")).toHaveTextContent(price + " por mes");
    const button = card.getByRole("button", { name: "Elegir " + name });
    await user.click(button);
    expect(startSubscription).not.toHaveBeenCalled();
    await user.click(consent);
    await user.click(button);
    await waitFor(() => expect(startSubscription).toHaveBeenCalledTimes(1));
    expect(Object.fromEntries(vi.mocked(startSubscription).mock.calls[0][0])).toEqual({ tier, consent: "yes" });
  });

  it("continúa el alta pendiente en el mismo plan y cancela solo con confirmación", async () => {
    const user = userEvent.setup();
    await renderPlan({ ...subscription, status: "pending" }, "return");
    expect(screen.getByRole("status")).toHaveTextContent("Volviste de Mercado Pago");
    expect(screen.queryByRole("button", { name: /Elegir/ })).toBeNull();
    const consent = screen.getByRole("checkbox", { name: /plan Full/ });
    expect(consent).toBeRequired();
    const resume = screen.getByRole("button", { name: "Continuar en Mercado Pago" });
    expect(new FormData(resume.closest("form")!).get("tier")).toBe("full");
    await user.click(screen.getByRole("button", { name: "Cancelar suscripción" }));
    expect(cancelSubscription).not.toHaveBeenCalled();
    const dialog = within(screen.getByRole("alertdialog"));
    await user.click(dialog.getByRole("button", { name: "Confirmar cancelación" }));
    await waitFor(() => expect(cancelSubscription).toHaveBeenCalledTimes(1));
    expect(vi.mocked(cancelSubscription).mock.calls[0][0].get("id")).toBe(subscription.id);
  });

  it.each(["authorized", "paused", "error", "creating"] as const)(
    "actualiza la suscripción %s sin iniciar otra",
    async (status) => {
      await renderPlan({ ...subscription, status, createdAt: new Date(Date.now() - 61_000).toISOString() });
      expect(screen.queryByRole("checkbox")).toBeNull();
      expect(Boolean(screen.queryByRole("button", { name: "Cancelar suscripción" }))).toBe(
        status === "authorized" || status === "paused",
      );
      fireEvent.click(screen.getByRole("button", { name: "Actualizar estado" }));
      await waitFor(() => expect(refreshSubscription).toHaveBeenCalledTimes(1));
      expect(vi.mocked(refreshSubscription).mock.calls[0][0].get("id")).toBe(subscription.id);
    },
  );

  it("no permite repetir o actualizar un alta durante su primer minuto", async () => {
    await renderPlan({ ...subscription, status: "creating", createdAt: new Date().toISOString() });
    expect(screen.getByText("En preparación")).toBeVisible();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("muestra la fecha del próximo cobro y evita anunciar una cancelación que no consta", async () => {
    await renderPlan({ ...subscription, nextPayment: future }, "cancelled");
    expect(screen.getByText("Próximo cobro el 24/04/2099")).toBeVisible();
    expect(screen.getByText(/requiere un pago aprobado/)).toBeVisible();
    expect(screen.queryByText(/La suscripción se canceló/)).toBeNull();
  });

  it("respeta el acceso ya abonado del alumno si no hay una suscripción vigente", async () => {
    vi.mocked(studentBilling).mockResolvedValueOnce({ subscription: null, payments: [] });
    render(await StudentPlan({ person: { ...person, active: true, paid_tier: "base", paid_until: future } }));
    expect(screen.getByRole("heading", { name: "Plan Base" })).toBeVisible();
    expect(screen.getByText(/Acceso hasta el 24\/04\/2099/)).toBeVisible();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("conserva el período abonado de una cancelación y muestra los pagos en hora argentina", async () => {
    vi.mocked(studentBilling).mockResolvedValueOnce({
      subscription: { ...subscription, status: "cancelled", paidUntil: future },
      payments: [
        {
          id: "charge-1",
          tier: "full",
          amount: 49900,
          status: "approved",
          paidAt: "2026-03-15T01:45:00Z",
          createdAt: subscription.createdAt,
        },
      ],
    });
    render(await StudentPlan({ person, notice: "cancelled" }));
    expect(screen.getByText("Acceso abonado hasta el 24/04/2099 · 22:00 (Buenos Aires)")).toBeVisible();
    expect(screen.getByText("14/03/2026")).toBeVisible();
    expect(screen.getByText("Aprobado")).toBeVisible();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("permite elegir nuevamente al vencer y nunca imprime avisos arbitrarios", async () => {
    await renderPlan(
      { ...subscription, status: "cancelled", paidUntil: "2024-07-15T00:00:00Z" },
      "texto ajeno",
    );
    expect(screen.getByRole("button", { name: "Elegir Base" })).toBeVisible();
    expect(screen.queryByText("texto ajeno")).toBeNull();
  });
});

describe("Suscripciones de estudiantes", () => {
  it("muestra pagos en espera de alta sin enlazar a un perfil inexistente", async () => {
    vi.mocked(adminBilling).mockResolvedValueOnce([
      { ...subscription, studentId: null, name: "Inscripción web", welcomePending: true, paidUntil: future },
    ]);
    render(await AdminSubscriptions({ query: "" }));
    expect(screen.getByText("Alta pendiente")).toBeVisible();
    expect(screen.queryByRole("link", {name: "Inscripción web"})).toBeNull();
  });
  it("consulta por el término indicado y distingue la autorización del período pago", async () => {
    vi.mocked(adminBilling).mockResolvedValueOnce([
      { ...subscription, lastPaymentStatus: "rejected" },
      { ...subscription, id: "other", status: "cancelled", paidUntil: future, lastPaymentStatus: "approved" },
    ]);
    render(await AdminSubscriptions({ query: "ana" }));
    expect(adminBilling).toHaveBeenCalledWith("ana");
    const search = screen.getByRole("searchbox", { name: "Buscar estudiante" });
    expect(search).toHaveValue("ana");
    expect(search).toHaveAttribute("name", "q");
    expect(search.closest("form")).toHaveAttribute("action", "/admin/formacion/suscripciones");
    expect(screen.getByText("Suscripciones autorizadas").nextElementSibling).toHaveTextContent("1");
    expect(screen.getByText("Períodos abonados vigentes").nextElementSibling).toHaveTextContent("1");
    expect(screen.getByText("Últimos pagos aprobados").nextElementSibling).toHaveTextContent("1");
    expect(screen.getByText("Rechazado")).toBeVisible();
    expect(screen.getAllByRole("link", { name: /Ana Luna/ })[0]).toHaveAttribute(
      "href",
      "/admin/formacion/estudiantes/student-1",
    );
  });

  it("ofrece limpiar una búsqueda vacía", async () => {
    vi.mocked(adminBilling).mockResolvedValueOnce([]);
    render(await AdminSubscriptions({ query: "filtro" }));
    expect(screen.getByText(/No encontramos suscripciones/)).toBeVisible();
    expect(screen.getByRole("link", { name: "Limpiar" })).toHaveAttribute(
      "href",
      "/admin/formacion/suscripciones",
    );
  });
});
