"use server";

import { ZodError } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { academyUser } from "./queries";
import { AcademyError, portal, base } from "./domain";
import { manage } from "./manage";
import { participate } from "./participate";

export async function saveAcademy(form: FormData) {
  const action = String(form.get("action"));
  const admin = !["apply", "cancel", "submit", "profile", "subscribe"].includes(action);
  const actor = await academyUser(admin);
  let path;
  try {
    path = await (admin ? manage : participate)(action, form, actor);
  } catch (e) {
    if (e instanceof AcademyError) return { error: e.message };
    if (e instanceof ZodError || e instanceof SyntaxError)
      return { error: "Revisá los campos obligatorios, las fechas y los valores ingresados." };
    console.error("academy_write_failed", e instanceof Error ? e.name : "unknown");
    return { error: "No se pudo guardar. Recargá la página y volvé a intentar." };
  }
  revalidatePath(base, "layout");
  revalidatePath(portal, "layout");
  redirect(path + "?ok=" + action);
}
