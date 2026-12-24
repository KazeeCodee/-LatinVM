import { availableQuota, quotaUnit } from "./quota-label";

it("distingue un cupo de los saldos vacíos y plurales", () => {
  expect(quotaUnit(1)).toBe("cupo");
  expect(quotaUnit(2)).toBe("cupos");
  expect(availableQuota(1)).toBe("1 cupo disponible");
  expect(availableQuota(0)).toBe("0 cupos disponibles");
  expect(availableQuota(8)).toBe("8 cupos disponibles");
});
