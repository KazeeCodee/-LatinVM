import { z } from "zod";
import { abilityKeys } from "@/lib/permissions/collaborator";
import { staffUserSchema } from "@/modules/auth/schema";
import { daysInRange, kinds } from "./calendar";

export const workerDetails = staffUserSchema.pick({ fullName: true, phone: true, status: true }).extend({
  position: z.string().trim().min(2, "Ingresá el puesto del colaborador.").max(100),
  description: z.string().trim().max(1000).default(""),
  permissions: z.array(z.enum(abilityKeys)).transform((items) => Array.from(new Set(items))),
});

export const createWorker = workerDetails.extend({
  email: staffUserSchema.shape.email.toLowerCase(),
  password: staffUserSchema.shape.password,
});

export const editWorker = workerDetails.extend({
  profileId: z.uuid(),
  version: z.iso.datetime(),
  password: z.string().trim().refine((s) => !s || s.length >= 8, "Usá al menos 8 caracteres para la contraseña nueva.").optional(),
});

export type NewWorker = z.infer<typeof createWorker>;
export type WorkerChange = z.infer<typeof editWorker>;

export const monthSchema = z.string().regex(/^(19|20|21)\d{2}-(0[1-9]|1[0-2])$/);
export const isoDay = z.iso.date({ error: "Elegí una fecha válida." }).refine((v) => monthSchema.safeParse(v.slice(0, 7)).success);
const hour = z.union([z.literal(""), z.iso.time({ precision: -1 })]).optional();

export function daySchema(today: string) {
  return z.object({
    profileId: z.uuid(),
    start: isoDay,
    end: isoDay,
    weekdays: z.array(z.coerce.number().int().min(0).max(6)).min(1, "Seleccioná al menos un día de la semana."),
    kind: z.enum(kinds),
    startsAt: hour,
    endsAt: hour,
    note: z.string().trim().max(500).default(""),
    version: z.union([z.iso.datetime(), z.literal("")]).default(""),
    replace: z.literal("yes").optional(),
  }).transform((input, ctx) => {
    function fail(message: string): never {
      ctx.addIssue({ code: "custom", message });
      return z.NEVER;
    }
    const span = (Date.parse(input.end) - Date.parse(input.start)) / 86400000;
    if (span < 0 || span > 365) return fail("Elegí un período ordenado de hasta 366 días.");
    const hasTime = input.kind === "scheduled" || input.kind === "worked";
    if (hasTime && (input.startsAt || input.endsAt) &&
      (!input.startsAt || !input.endsAt || input.endsAt <= input.startsAt)) {
      return fail("Completá ambos horarios. La salida debe ser posterior a la entrada del mismo día.");
    }
    const dates = daysInRange(input.start, input.end, input.weekdays);
    if (!dates.length) return fail("El período no incluye los días elegidos.");
    if ((input.kind === "worked" || input.kind === "absent") && dates.some((d) => d > today)) {
      return fail("No se puede confirmar trabajo o ausencia en fechas futuras. Usá Programado.");
    }
    return {
      ...input, dates,
      startsAt: hasTime && input.startsAt ? input.startsAt : null,
      endsAt: hasTime && input.endsAt ? input.endsAt : null,
    };
  });
}

export const removeDay = z.object({ profileId: z.uuid(), start: isoDay, version: z.iso.datetime() });
