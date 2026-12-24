import { calendarRange } from "./calendar-range";

it("cubre la grilla mensual y los eventos que cruzan año en Buenos Aires", () => {
  const { from, until, window } = calendarRange("2026-01-14");
  expect(from.toISOString()).toBe("2025-12-25T03:00:00.000Z");
  expect(until.toISOString()).toBe("2026-02-12T03:00:00.000Z");
  expect(window.date).toBe("2026-01-14");
});

it("descarta fechas inválidas y usa el día del estudio", () => {
  const now = new Date("2026-02-01T01:00:00Z");
  expect(calendarRange("2026-02-30", now).window.date).toBe("2026-01-31");
  expect(calendarRange(["2026-02-02"], now).window.date).toBe("2026-01-31");
});
