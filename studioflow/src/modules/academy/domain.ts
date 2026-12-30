import { z } from "zod";
import { formatStudioDateTimeInputValue, parseStudioDateTimeInput } from "@/lib/datetime";
import type { Tier } from "@/modules/mercadopago/plans";

export const base = "/admin/formacion";
export const portal = "/estudiante";
export const nowLocal = () => formatStudioDateTimeInputValue(new Date());
export const today = () => nowLocal().slice(0, 10);

export class AcademyError extends Error {}
export function check(value: unknown, message: string): asserts value {
  if (!value) throw new AcademyError(message);
}
export function timeValue(value: string) {
  try {
    return parseStudioDateTimeInput(value).toISOString();
  } catch {
    throw new AcademyError("Revisá la fecha y la hora de Buenos Aires.");
  }
}
export function dateLabel(local: string) {
  const [day, time] = local.split("T");
  return day.split("-").reverse().join("/") + (time ? " · " + time : "");
}
export function videoId(raw: string) {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password || url.port) return null;
  const host = url.hostname.replace(/^(www|m)\./, "");
  const [, kind, id] = url.pathname.split("/");
  const code =
    host === "youtu.be"
      ? kind
      : host === "youtube.com" && kind === "watch"
        ? url.searchParams.get("v")
        : (host === "youtube.com" || host === "youtube-nocookie.com") &&
            ["embed", "shorts", "live"].includes(kind)
          ? id
          : "";
  return code && /^[\w-]{11}$/.test(code) ? code : null;
}
const common = { prompt: z.string().trim().min(1).max(800), points: z.number().int().min(1).max(100) };
export const quizSchema = z
  .array(
    z.discriminatedUnion("kind", [
      z.object({ ...common, kind: z.literal("text") }),
      z.object({
        ...common,
        kind: z.literal("choice"),
        options: z.array(z.string().trim().min(1).max(300)).min(2).max(8),
        correct: z.number().int().min(0),
      }),
    ]),
  )
  .max(40)
  .refine((items) =>
    items.every(
      (q) =>
        q.kind === "text" ||
        (q.correct < q.options.length &&
          new Set(q.options.map((item) => item.toLowerCase())).size === q.options.length),
    ),
  );
export type Question = z.infer<typeof quizSchema>[number];
export type Answer = Question & { response: string; earned: number | null };
export function mark(questions: Question[], values: string[]) {
  const answers: Answer[] = questions.map((q, i) => {
    const value = values[i]?.trim();
    check(value && value.length <= 4000, "Respondé todas las preguntas antes de entregar.");
    if (q.kind === "text") return { ...q, response: value, earned: null };
    check(/^[0-7]$/.test(value) && Number(value) < q.options.length, "Elegí una respuesta válida.");
    return { ...q, response: q.options[Number(value)], earned: Number(value) === q.correct ? q.points : 0 };
  });
  return {
    answers,
    maximum: answers.reduce((s, q) => s + q.points, 0),
    score: answers.some((q) => q.earned === null) ? null : answers.reduce((s, q) => s + (q.earned ?? 0), 0),
  };
}
export function review(answers: Answer[], values: string[]) {
  const updated = answers.map((a, i) => {
    if (a.kind === "choice") return a;
    check(
      /^\d{1,3}$/.test(values[i]) && Number(values[i]) <= a.points,
      "Completá cada puntaje dentro del máximo indicado.",
    );
    return { ...a, earned: Number(values[i]) };
  });
  return { answers: updated, score: updated.reduce((s, a) => s + (a.earned ?? 0), 0) };
}

export type Student = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  status: string;
  plan: string;
  start: string;
  end: string | null;
  active: boolean;
  all_courses: boolean;
  billing_mode: "manual" | "subscription";
  paid_tier: Tier | null;
  paid_until: string | null;
};
export type Course = { id: string; title: string; summary: string; published: boolean };
export type CatalogCourse = Pick<Course, "id" | "title" | "summary"> & {
  subscribed: boolean;
  syllabus: { title: string; opens: string | null }[];
};
export type Lesson = {
  id: string;
  course_id: string;
  title: string;
  details: string;
  position: number;
  video: string;
  available: string | null;
  published: boolean;
  questions: Question[];
  revision: string;
  unlocked: boolean;
};
export type Submission = {
  id: string;
  lesson_id: string;
  student_id: string;
  title: string;
  course: string;
  name: string;
  submitted: string;
  answers: Answer[];
  maximum: number;
  score: number | null;
  feedback: string;
  retry: boolean;
};
export const activities = {
  internship: { path: "/pasantias", singular: "pasantía", title: "Pasantías" },
  masterclass: { path: "/masterclasses", singular: "masterclass", title: "Masterclasses presenciales" },
};
export type ActivityKind = keyof typeof activities;

export function includesActivity(person: Student, kind: ActivityKind) {
  return (
    person.active && (person.billing_mode === "manual" ? kind === "internship" : person.paid_tier === "full")
  );
}

export type Internship = {
  id: string;
  kind: ActivityKind;
  title: string;
  client: string;
  location: string;
  details: string;
  start: string;
  end: string;
  capacity: number;
  published: boolean;
  seats: number;
  registered: boolean;
};
export type Placement = { id: string; name: string; email: string; phone: string | null; registered: string };
export const resultLabel = (s: Submission) =>
  !s.maximum ? "Completada" : s.score === null ? "Por corregir" : s.score + " / " + s.maximum + " pts";
