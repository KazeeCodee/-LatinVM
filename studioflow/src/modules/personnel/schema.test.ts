import { describe, expect, it } from "vitest";
import { daySchema, createWorker, editWorker } from "./schema";
import { monthWindow, summarizeDays, weekWindow } from "./calendar";

const worker = {
  fullName: "Ana López", position: "Técnica", email: "ana@example.com",
  password: "ejemplo-unico", permissions: ["agenda", "create", "agenda"],
};
const form = {
  profileId: "12345678-1234-4123-8123-123456789012",
  kind: "scheduled", start: "2028-02-28", end: "2028-03-06",
  weekdays: ["0", "1", "2", "3", "4"], startsAt: "09:00", endsAt: "16:30",
};
const schema = daySchema("2028-03-01");

describe("Personal", () => {
  it("permite solo permisos operativos y no deriva el rol de los campos del formulario", () => {
    const result = createWorker.parse({ ...worker, role: "super_admin" });
    expect(result.permissions).toEqual(["agenda", "create"]);
    expect(result).not.toHaveProperty("role");
    for (const permission of ["personal", "users", "settings", "super_admin"]) {
      expect(createWorker.safeParse({ ...worker, permissions: [permission] }).success).toBe(false);
    }
    expect(createWorker.safeParse({ ...worker, permissions: [] }).success).toBe(true);
    expect(editWorker.safeParse({ ...worker, profileId: form.profileId }).success).toBe(false);
  });

  it("repite por día de la semana y cruza meses sin depender del huso del cliente", () => {
    expect(schema.parse(form).dates).toEqual([
      "2028-02-28", "2028-02-29", "2028-03-01", "2028-03-02", "2028-03-03", "2028-03-06",
    ]);
    expect(monthWindow("2028-02").count).toBe(29);
    expect(monthWindow("2027-12").end).toBe("2028-01-01");
    expect(monthWindow("2028-01").previous).toBe("2027-12");
    expect(weekWindow("2028-01-02")).toMatchObject({ start: "2027-12-27", end: "2028-01-03" });
  });

  it.each([
    { start: "2028-02-30" }, { end: "2028-02-27" }, { end: "2030-04-01" },
    { startsAt: "" }, { endsAt: "08:00" }, { endsAt: "09:00" }, { weekdays: [] },
    { kind: "worked" }, { kind: "absent" }, { kind: "unknown" },
  ])("rechaza registros incoherentes %j", (change) => {
    expect(schema.safeParse({ ...form, ...change }).success).toBe(false);
  });

  it("descarta horarios de vacaciones y solo suma horas de jornadas trabajadas", () => {
    expect(schema.parse({ ...form, kind: "vacation" })).toMatchObject({ startsAt: null, endsAt: null });
    const result = summarizeDays([
      { kind: "worked", startsAt: "09:30", endsAt: "16:45" },
      { kind: "scheduled", startsAt: "07:30", endsAt: "16:00" },
      { kind: "worked", startsAt: null, endsAt: null },
      { kind: "rest", startsAt: null, endsAt: null },
      { kind: "day_off", startsAt: null, endsAt: null },
    ]);
    expect(result).toMatchObject({ minutes: 435, withoutTime: 1, counts: { worked: 2, scheduled: 1, rest: 1, day_off: 1 } });
  });
});
