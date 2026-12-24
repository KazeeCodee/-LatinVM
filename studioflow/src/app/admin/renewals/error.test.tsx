import { fireEvent, render, screen } from "@testing-library/react";
import RenewalsError from "./error";

it("permite solicitar otra lectura al fallar Renovaciones", () => {
  const retry = vi.fn();
  render(<RenewalsError retry={retry} />);
  fireEvent.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(retry).toHaveBeenCalledOnce();
});
