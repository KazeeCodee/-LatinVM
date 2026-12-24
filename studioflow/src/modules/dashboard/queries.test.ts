import { getDashboardRange } from "./queries";

describe("getDashboardRange", () => {
  it("mantiene el domingo del estudio aunque ya sea lunes en UTC", () => {
    expect(getDashboardRange(new Date("2026-06-01T02:59:00Z"))).toEqual({
      dayStart: new Date("2026-05-31T03:00:00Z"),
      nextDayStart: new Date("2026-06-01T03:00:00Z"),
      weekStart: new Date("2026-05-25T03:00:00Z"),
      nextWeekStart: new Date("2026-06-01T03:00:00Z"),
    });
  });

  it("inicia una semana nueva a medianoche del lunes en Buenos Aires", () => {
    const range = getDashboardRange(new Date("2026-06-01T03:00:00Z"));
    expect(range.dayStart).toEqual(range.weekStart);
    expect(range.nextWeekStart).toEqual(new Date("2026-06-08T03:00:00Z"));
  });
});
