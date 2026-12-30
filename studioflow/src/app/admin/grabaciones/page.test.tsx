import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import RecordingsPage from "./page";

const mocks = vi.hoisted(() => ({ role: "admin", registry: vi.fn() }));
vi.mock("@/modules/auth/queries", () => ({
  requireStaffContext: async () => ({ profile: { role: mocks.role } }),
}));
vi.mock("@/modules/deliveries/cleanup-queries", () => ({ getCleanupRegistry: mocks.registry }));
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
    counts: { pendientes: 1, recuperables: 2, borradas: 3 },
    items: [{ ...session, ...row }],
  });
  render(await RecordingsPage({ searchParams: Promise.resolve({ estado, q: " Luna " }) }));
}

describe("Registro de grabaciones", () => {
  afterEach(() => {
    mocks.role = "admin";
    mocks.registry.mockReset();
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
    await display("invalido");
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
