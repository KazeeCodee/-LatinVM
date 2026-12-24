import { render, screen } from "@testing-library/react";
import { BookingTimeCells } from "./booking-time-cells";

it("muestra una fecha por turno salvo que termine otro día en Buenos Aires", () => {
  const schedule = (end: string) => (
    <table><tbody><tr>
      <BookingTimeCells startsAt={new Date("2026-03-31T23:00:00Z")} endsAt={new Date(end)} />
    </tr></tbody></table>
  );
  const { rerender } = render(schedule("2026-04-01T01:00:00Z"));
  expect(screen.getAllByRole("cell")[0]).toHaveTextContent("31/03/2026");
  expect(screen.getAllByRole("cell")[1]).toHaveTextContent("20:00 – 22:00");
  rerender(schedule("2026-04-01T03:00:00Z"));
  expect(screen.getAllByRole("cell")[1]).toHaveTextContent("20:00 – 01/04/2026 00:00");
});
