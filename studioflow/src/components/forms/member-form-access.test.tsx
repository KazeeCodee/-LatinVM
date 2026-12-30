import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { checkPortalAccess } from "@/modules/members/access-check";
import { PortalAccessFields } from "./member-form-access";

vi.mock("@/modules/members/access-check", () => ({ checkPortalAccess: vi.fn() }));
const check = vi.mocked(checkPortalAccess);
beforeEach(() => { check.mockReset(); });

it.each(["member", "student"] as const)("oculta la contraseña inicial cuando agrega %s a una cuenta existente", async (area) => {
  check.mockResolvedValue({ state: "link" });
  const { container } = render(<form><PortalAccessFields area={area} /></form>);
  const password = screen.getByLabelText("Contraseña inicial");
  fireEvent.change(password, { target: { value: "contraseña-no-utilizada" } });
  fireEvent.change(screen.getByLabelText(area === "member" ? "Email" : "Correo electrónico"), {
    target: { value: "EVA@Example.org" },
  });
  expect(await screen.findByText(/conserva su contraseña/)).toBeVisible();
  expect(check).toHaveBeenCalledWith(area, "eva@example.org");
  expect(screen.queryByLabelText("Contraseña inicial")).toBeNull();
  expect(new FormData(container.querySelector("form")!).has("password")).toBe(false);
});

it("no aplica una respuesta anterior después de corregir el correo", async () => {
  const first = Promise.withResolvers<Awaited<ReturnType<typeof checkPortalAccess>>>();
  check.mockReturnValueOnce(first.promise).mockResolvedValueOnce({ state: "new" });
  render(<PortalAccessFields area="member" />);
  const email = screen.getByLabelText("Email");
  fireEvent.change(email, { target: { value: "eva@example.org" } });
  await waitFor(() => expect(check).toHaveBeenCalledOnce());
  fireEvent.change(email, { target: { value: "eva.nueva@example.org" } });
  await waitFor(() => expect(screen.getByLabelText("Contraseña inicial")).toBeRequired());
  first.resolve({ state: "link" });
  await first.promise;
  expect(screen.getByLabelText("Contraseña inicial")).toBeRequired();
  expect(screen.queryByText(/conserva su contraseña/)).toBeNull();
});
