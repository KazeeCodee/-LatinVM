import { z } from "zod";

const memberStatusSchema = z.enum(["active", "inactive", "suspended"]);
export const portalEmailSchema = z.string().trim().toLowerCase().max(254).email("Ingresá un email válido.");

export const memberSchema = z.object({
  fullName: z.string().trim().min(2, "El nombre es obligatorio."),
  email: portalEmailSchema,
  phone: z.string().trim().optional(),
  // A password is required only when there is no verified account to link.
  password: z.string().optional(),
  status: memberStatusSchema.default("active"),
  planId: z.string().uuid("Seleccioná un plan válido."),
  notes: z.string().trim().optional(),
});

export const memberUpdateSchema = z.object({
  fullName: z.string().trim().min(2, "El nombre es obligatorio."),
  phone: z.string().trim().optional(),
  notes: z.string().trim().optional(),
});

export const memberStatusUpdateSchema = z.object({
  status: memberStatusSchema,
  reason: z.string().trim().optional(),
});

export const memberQuotaAdjustmentSchema = z.object({
  delta: z.coerce.number().int().refine((value) => value !== 0, {
    message: "El ajuste no puede ser cero.",
  }),
  reason: z.string().trim().min(2, "Dejá una nota para el ajuste."),
});

export const memberPlanChangeSchema = z.object({
  planId: z.string().uuid("Seleccioná un plan válido."),
  reason: z.string().trim().optional(),
});

export type MemberInput = z.infer<typeof memberSchema>;
export type MemberUpdateInput = z.infer<typeof memberUpdateSchema>;
export type MemberStatusUpdateInput = z.infer<typeof memberStatusUpdateSchema>;
export type MemberQuotaAdjustmentInput = z.infer<typeof memberQuotaAdjustmentSchema>;
export type MemberPlanChangeInput = z.infer<typeof memberPlanChangeSchema>;
