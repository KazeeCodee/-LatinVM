import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import RecordingsPage from "./page";

const mocks = vi.hoisted(() => ({ role: "admin", registry: vi.fn() }));
vi.mock("@/modules/auth/queries", () => ({
  requireStaffContext: async () => ({ profile: { role: mocks.role } }),
}));
vi.mock("@/modules/deliveries/registry-queries", () => ({ getRecordingRegistry: mocks.registry }));
vi.mock("@/modules/deliveries/actions", () => ({ saveDelivery: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw Error(path);
  },
}));

const session = {
  bookingId: "session",
  revision: "version",
  memberName: "Luna",
  spaceName: "Estudio 2",
  startsAt: new Date("2026-01-01T12:00:00Z"),
  publishedAt: new Date("2026-01-01T15:35:00Z"),
  expiresAt: new Date("2026-01-31T15:35:00Z"),
  requestedAt: null,
  folderUrl: "https://drive.google.com/drive/folders/FolderTest01",
  driveDeletedByName: null,
  driveDeletedAt: null,
};

async function display(estado: string, row: Record<string, unknown> = {}) {
  mocks.registry.mockResolvedValue({
    counts: { publicar: 2, publicadas: 1, pendientes: 1, recuperables: 2, borradas: 3 },
    items: [
      {
        ...session,
        memberProfileId: "owner",
        memberEmail: "luna@example.com",
        delivery: { ...session, ...row },
      },
    ],
  });
  render(await RecordingsPage({ searchParams: Promise.resolve({ estado, q: " Luna " }) }));
}

describe("Registro de grabaciones", () => {
  afterEach(() => {
    mocks.role = "admin";
    mocks.registry.mockReset();
  });
  it("abre por defecto las sesiones sin entrega y vincula el enlace al titular de la fila", async () => {
    const rows = ["luna", "sol"].map((name) => ({
      bookingId: name,
      memberName: name,
      memberProfileId: "owner-" + name,
      memberEmail: name + "@example.com",
      spaceName: session.spaceName,
      startsAt: session.startsAt,
      delivery: null,
    }));
    mocks.registry.mockResolvedValue({
      counts: { publicar: 2, publicadas: 0, recuperables: 0, pendientes: 1, borradas: 0 },
      items: rows,
    });
    render(await RecordingsPage({ searchParams: Promise.resolve({}) }));
    expect(mocks.registry).toHaveBeenCalledWith("publicar", "", 1);
    expect(screen.getByRole("link", { name: /Para publicar/ })).toHaveAttribute("aria-current", "page");
    fireEvent.click(screen.getAllByText("Agregar enlace")[1]);
    const inputs = screen.getAllByLabelText("Carpeta de Google Drive");
    expect(inputs[0].id).not.toEqual(inputs[1].id);
    const form = inputs[1].closest("form")!;
    const submit = form.querySelector("button")!;
    expect(submit).toBeDisabled();
    fireEvent.change(inputs[1], { target: { value: "https://drive.google.com/file/d/FolderTest01" } });
    expect(submit).toBeDisabled();
    fireEvent.change(inputs[1], { target: { value: session.folderUrl } });
    expect(submit).toBeEnabled();
    expect(Object.fromEntries(new FormData(form))).toMatchObject({
      intent: "publish",
      bookingId: "sol",
      recipientId: "owner-sol",
      recipientEmail: "sol@example.com",
      revision: "",
      origin: "registry",
      folderUrl: session.folderUrl,
    });
  });
  it("muestra el destino y el vencimiento de las publicadas sin volver a ofrecer el alta", async () => {
    await display("publicadas");
    expect(screen.getByText("Grabaciones publicadas")).toBeVisible();
    expect(screen.getByText(/Acceso hasta el 31\/01\/2026/)).toBeVisible();
    expect(screen.getByRole("link", { name: "Abrir en Drive" })).toHaveAttribute("href", session.folderUrl);
    expect(screen.getByRole("link", { name: "Gestionar" })).toHaveAttribute(
      "href",
      "/admin/bookings/session#entrega",
    );
    expect(screen.queryByText("Agregar enlace")).toBeNull();
    expect(screen.queryByText("Marcar como borrada")).toBeNull();
  });
  it("distingue los plazos y conserva la búsqueda entre estados", async () => {
    await display("recuperables", { requestedAt: new Date("2026-02-15T10:00:00Z") });
    expect(screen.getByText("Conservar hasta")).toBeVisible();
    expect(screen.getByText("02/03/2026 · 12:35")).toBeVisible();
    expect(screen.getByRole("link", { name: /Revisar solicitud/ })).toHaveAttribute(
      "href",
      "/admin/bookings/session#entrega",
    );
    expect(screen.getByRole("link", { name: /Borradas/ })).toHaveAttribute(
      "href",
      "/admin/grabaciones?estado=borradas&q=Luna",
    );
    expect(screen.queryByRole("button", { name: /borrada/i })).toBeNull();
    expect(document.body.innerHTML).not.toContain(session.folderUrl);
  });
  it("permite registrar el borrado con confirmación para la sesión correcta", async () => {
    await display("pendientes");
    expect(mocks.registry).toHaveBeenCalledWith("pendientes", "Luna", 1);
    expect(screen.getByRole("link", { name: "Abrir en Drive" })).toHaveAttribute("href", session.folderUrl);
    const button = screen.getByRole("button", { name: "Marcar como borrada" });
    const fields = Object.fromEntries(new FormData(button.closest("form")!));
    expect(fields).toEqual({ bookingId: "session", revision: "version", intent: "confirmDeletion" });
    fireEvent.click(button);
    expect(screen.getByRole("alertdialog")).toHaveTextContent(/Luna en Estudio 2/);
  });
  it("registra quién confirmó y admite corregir un error sin reactivar la entrega", async () => {
    mocks.role = "super_admin";
    await display("borradas", {
      driveDeletedAt: new Date("2026-03-04T15:35:00Z"),
      driveDeletedByName: "Clara",
    });
    expect(screen.getByText(/Por Clara/)).toBeVisible();
    expect(screen.getByText("04/03/2026 · 12:35")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Abrir en Drive" })).toBeNull();
    const form = screen.getByRole("button", { name: "Corregir registro" }).closest("form")!;
    expect(new FormData(form).get("intent")).toBe("undoDeletion");
    expect(screen.queryByText(/Reactivar/)).toBeNull();
  });
  it.each(["operator", "collaborator", "member", "student"])("no consulta carpetas para %s", async (role) => {
    mocks.role = role;
    await expect(display("borradas")).rejects.toThrow("/admin/bookings");
    expect(mocks.registry).not.toHaveBeenCalled();
  });
});
