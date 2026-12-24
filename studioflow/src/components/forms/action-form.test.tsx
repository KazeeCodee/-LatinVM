import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ActionForm } from "./action-form";

it("retiene el valor y anuncia un error recuperable", async () => {
  const user = userEvent.setup();
  const action = vi.fn(async () => ({ status: "error" as const, message: "Sin cupos." }));
  render(
    <ActionForm action={action}>
      <input name="nombre" aria-label="Nombre" />
      <button type="submit">Guardar</button>
    </ActionForm>,
  );
  await user.type(screen.getByLabelText("Nombre"), "Prueba");
  await user.click(screen.getByRole("button"));
  expect(await screen.findByRole("alert")).toHaveTextContent("Sin cupos.");
  expect(screen.getByLabelText("Nombre")).toHaveValue("Prueba");
});

it("mantiene el foco, permite volver y solo envía al confirmar la acción", async () => {
  const user = userEvent.setup();
  const action = vi.fn<(data: FormData) => void>();
  render(
    <ActionForm action={action} confirmation="¿Quitar el registro?" confirmLabel="Eliminar">
      <input name="id" type="hidden" value="42" />
      <button type="submit">Quitar</button>
    </ActionForm>,
  );
  const trigger = screen.getByRole("button", { name: "Quitar" });
  await user.click(trigger);
  expect(await screen.findByRole("alertdialog")).toHaveAccessibleName("Eliminar");
  expect(screen.getByRole("button", { name: "Volver" })).toHaveFocus();
  await user.keyboard("{Escape}");
  expect(action).not.toHaveBeenCalled();
  await vi.waitFor(() => expect(trigger).toHaveFocus());
  await user.click(trigger);
  await user.click(screen.getByRole("button", { name: "Eliminar" }));
  expect(action).toHaveBeenCalledOnce();
  expect(action.mock.calls[0][0].get("id")).toBe("42");
});
