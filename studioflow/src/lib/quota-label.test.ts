import { availableQuota, hourlyRate, quotaUnit } from "./quota-label";

it("distingue una hora de los saldos vacíos y plurales", () => {
  expect(quotaUnit(1)).toBe("hora");
  expect(quotaUnit(2)).toBe("horas");
  expect(availableQuota(1)).toBe("1 hora disponible");
  expect(availableQuota(0)).toBe("0 horas disponibles");
  expect(availableQuota(8)).toBe("8 horas disponibles");
  expect(hourlyRate(1)).toBe("1 hora del plan por hora reservada");
  expect(hourlyRate(2)).toBe("2 horas del plan por hora reservada");
});
