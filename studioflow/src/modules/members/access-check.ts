"use server";

import { z } from "zod";
import { FormFeedbackError } from "@/lib/form-action-state";
import { requireStaffContext } from "@/modules/auth/queries";
import { assertCanAddAccess, matchingProfile } from "@/services/members/portal-account";
import { portalEmailSchema } from "./schema";

export async function checkPortalAccess(target: "member" | "student", value: string) {
  const { profile } = await requireStaffContext();
  const area = z.enum(["member", "student"]).parse(target);
  assertCanAddAccess(profile, area);
  const email = portalEmailSchema.parse(value);
  try {
    const profileId = await matchingProfile(email, area);
    return { state: profileId ? "link" : "new" } as const;
  } catch (error) {
    if (error instanceof FormFeedbackError) return { state: "blocked", message: error.message } as const;
    throw error;
  }
}
