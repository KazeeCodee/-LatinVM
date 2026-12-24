import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PasswordInput } from "./password-input";
import { WorkerFields } from "@/components/personnel/worker-fields";
import { abilityKeys } from "@/lib/permissions/collaborator";

it("muestra y vuelve a ocultar una clave sin cambiar el valor ni enviar el formulario", async () => {
  const user = userEvent.setup();
  const submit = vi.fn();
  render(<form onSubmit={submit}>
    <label htmlFor="pwd">Clave</label>
    <PasswordInput id="pwd" name="password" autoComplete="current-password" />
  </form>);
  const input = screen.getByLabelText("Clave");
  expect(input).toHaveAttribute("type", "password");
  await user.type(input, "dato de prueba");
  await user.click(screen.getByRole("button", { name: "Mostrar contraseña" }));
  expect(input).toHaveAttribute("type", "text");
  await user.click(screen.getByRole("button", { name: "Ocultar contraseña" }));
  expect(input).toHaveAttribute("type", "password");
  expect(input).toHaveAttribute("autocomplete", "current-password");
  expect(input).toHaveValue("dato de prueba");
  expect(submit).not.toHaveBeenCalled();
});

it("envía solo permisos activos, al cambiar el perfil o usar el teclado", async () => {
  const user = userEvent.setup();
  const { container } = render(<form><WorkerFields /></form>);
  const permissions = () => new FormData(container.querySelector("form")!).getAll("permissions");
  expect(permissions()).toEqual([]);
  await user.click(screen.getByRole("button", { name: "Acceso total" }));
  expect(permissions()).toEqual(abilityKeys);
  const agenda = screen.getByRole("switch", { name: "Ver agenda" });
  agenda.focus();
  await user.keyboard("[Space]");
  expect(agenda).not.toBeChecked();
  expect(permissions()).toEqual(abilityKeys.filter((key) => key !== "agenda"));
  await user.click(screen.getByRole("button", { name: "Solo reservas" }));
  expect(permissions()).toEqual([]);
});
