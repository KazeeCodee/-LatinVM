import { render, screen } from "@testing-library/react";
import { BookingSearch } from "./booking-search";

const navigation = vi.hoisted(() => ({ path: "/admin/bookings", query: "entregas=requests&q=Ana&page=3" }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.path,
  useSearchParams: () => new URLSearchParams(navigation.query),
}));

it("busca dentro de la vista de entregas actual y vuelve a la primera página", () => {
  const { rerender } = render(<BookingSearch role="admin" />);
  const fields = () => Object.fromEntries(new FormData(screen.getByRole<HTMLFormElement>("search")));
  expect(fields()).toEqual({ q: "Ana", entregas: "requests" });
  rerender(<BookingSearch role="operator" />);
  expect(fields()).toEqual({ q: "Ana" });
  navigation.path = "/member/bookings";
  navigation.query = "entregas=recordings";
  rerender(<BookingSearch role="member" />);
  expect(fields()).toEqual({ q: "", entregas: "recordings" });
  navigation.path = "/member";
  rerender(<BookingSearch role="member" />);
  expect(fields()).toEqual({ q: "" });
  navigation.path = "/admin/grabaciones";
  navigation.query = "estado=borradas&q=Sala&page=4";
  rerender(<BookingSearch role="admin" />);
  expect(screen.getByRole("search")).toHaveAttribute("action", "/admin/grabaciones");
  expect(fields()).toEqual({ estado: "borradas", q: "Sala" });
  navigation.query = "";
  rerender(<BookingSearch role="admin" />);
  expect(fields()).toEqual({ estado: "publicar", q: "" });
  navigation.query = "estado=publicadas&q=Camila";
  rerender(<BookingSearch role="super_admin" />);
  expect(fields()).toEqual({ estado: "publicadas", q: "Camila" });
});
