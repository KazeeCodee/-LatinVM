import { render, screen } from "@testing-library/react";
import { ListPagination } from "./list-pagination";

it("conserva la búsqueda y lleva al principio si la página ya no tiene filas", () => {
  const { rerender } = render(<ListPagination path="/admin/members" page={1} query="ana +" rows={31} />);
  expect(screen.getByText("Siguiente")).toHaveAttribute("href", "/admin/members?q=ana+%2B&page=2");
  rerender(<ListPagination path="/admin/members" page={10} query="ana +" rows={0} />);
  expect(screen.getByText("Volver al inicio")).toHaveAttribute("href", "/admin/members?q=ana+%2B");
  expect(screen.queryByText("Siguiente")).not.toBeInTheDocument();
});

it("mantiene el filtro de entregas y la búsqueda al avanzar y retroceder", () => {
  render(<ListPagination path="/admin/bookings" page={2} query="sala 1" rows={31} params={{ entregas: "requests" }} />);
  expect(screen.getByText("Anterior")).toHaveAttribute("href", "/admin/bookings?entregas=requests&q=sala+1");
  expect(screen.getByText("Siguiente")).toHaveAttribute("href", "/admin/bookings?entregas=requests&q=sala+1&page=3");
});
