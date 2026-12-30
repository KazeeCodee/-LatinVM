"use server";

import { revalidatePath } from "next/cache";
import { toFormActionError } from "@/lib/form-action-state";
import { requireAuthenticatedContext } from "@/modules/auth/queries";
import { changeDelivery } from "./manage";

export async function saveDelivery(form: FormData) {
  const { profile } = await requireAuthenticatedContext();
  let saved;
  try {
    saved = await changeDelivery(form, profile);
  } catch (error) {
    return toFormActionError(error, "No se pudo guardar la entrega. Volvé a intentarlo.");
  }
  for (const prefix of ["/admin", "/member"]) {
    revalidatePath(prefix);
    revalidatePath(prefix + "/bookings");
    revalidatePath(prefix + "/bookings/" + saved.bookingId);
  }
  revalidatePath("/member/profile");
  revalidatePath("/admin/grabaciones");
}
