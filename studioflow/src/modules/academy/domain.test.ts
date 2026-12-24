import { describe, expect, it } from "vitest";
import {
  canManageAcademy,
  canViewAdmin,
  canViewMemberPortal,
  getDefaultRouteForRole,
  hasAbility,
} from "@/lib/permissions/guards";
import { getSafeInternalPath } from "@/lib/safe-redirect";
import { mark, quizSchema, review, timeValue, videoId, type Question } from "./domain";

describe("student isolation", () => {
  it("keeps studio and classroom access separate", () => {
    expect(getDefaultRouteForRole("student")).toBe("/estudiante");
    expect(getSafeInternalPath("/estudiante/cursos", "/")).toBe("/estudiante/cursos");
    expect(canViewAdmin("student")).toBe(false);
    expect(canViewMemberPortal("student")).toBe(false);
    expect(hasAbility("student", "agenda")).toBe(false);
    for (const role of ["member", "collaborator", "student", "operator"] as const)
      expect(canManageAcademy(role)).toBe(false);
    expect(canManageAcademy("admin")).toBe(true);
    expect(canManageAcademy("super_admin")).toBe(true);
  });
});
describe("clases y evaluaciones", () => {
  const choice: Question = { kind: "choice", prompt: "Elegí", points: 3, options: ["A", "B"], correct: 1 };
  const open: Question = { kind: "text", prompt: "Explicá", points: 5 };
  it("normaliza enlaces de YouTube y descarta orígenes externos", () => {
    for (const link of [
      "https://youtu.be/M7lc1UVf-VE?t=18",
      "https://www.youtube.com/watch?v=M7lc1UVf-VE&list=123",
      "https://youtube.com/shorts/M7lc1UVf-VE",
    ])
      expect(videoId(link)).toBe("M7lc1UVf-VE");
    for (const bad of [
      "https://youtube.com.example.org/embed/M7lc1UVf-VE",
      "javascript:alert(1)",
      "https://youtu.be/short",
      "https://evil.org@youtube.com/watch?v=M7lc1UVf-VE",
    ])
      expect(videoId(bad)).toBeNull();
  });
  it("rechaza opciones repetidas o sin respuesta correcta", () => {
    expect(quizSchema.safeParse([{ ...choice, correct: 2 }]).success).toBe(false);
    expect(quizSchema.safeParse([{ ...choice, options: ["Sí", "sí "] }]).success).toBe(false);
  });
  it("califica con los puntos del servidor y admite clases sin preguntas", () => {
    expect(mark([choice], ["0"])).toMatchObject({ score: 0, maximum: 3 });
    expect(mark([choice], ["1"])).toMatchObject({ score: 3, maximum: 3 });
    expect(mark([], [])).toEqual({ score: 0, maximum: 0, answers: [] });
    for (const value of ["", "2", "-1", "1.0", "100"]) expect(() => mark([choice], [value])).toThrow();
  });
  it("la corrección manual solo puede puntuar la parte a desarrollar", () => {
    const pending = mark([choice, open], ["0", "  explicación "]);
    expect(pending).toMatchObject({ score: null, maximum: 8 });
    expect(review(pending.answers, ["3", "4"]).score).toBe(4);
    for (const value of ["", "-2", "6", "1.2"]) expect(() => review(pending.answers, ["0", value])).toThrow();
    expect(() => mark([open], ["  "])).toThrow();
  });
  it("valida fecha y hora de Buenos Aires", () => {
    expect(timeValue("2027-01-04T10:15")).toBe("2027-01-04T13:15:00.000Z");
    expect(() => timeValue("2027-02-30T10:00")).toThrow();
  });
});
