"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { academyUser } from "@/modules/academy/queries";
import { isTier } from "./plans";
import { checkout, manageSubscription } from "./service";

function finish(notice: string): never {
  revalidatePath("/estudiante", "layout");
  redirect("/estudiante/plan?notice=" + notice);
}

export async function startSubscription(form: FormData) {
  const actor = await academyUser(false);
  const tier = form.get("tier");
  if (!isTier(tier) || form.get("consent") !== "yes") finish("invalid");
  const result = await checkout(actor.id, tier).catch(() => ({ notice: "unavailable" }));
  if ("url" in result) redirect(result.url);
  finish(result.notice);
}

async function manage(form: FormData, cancel: boolean) {
  const actor = await academyUser(false);
  const id = z.uuid().safeParse(form.get("id"));
  if (!id.success) finish("invalid");
  const result = await manageSubscription(actor.id, id.data, cancel).catch(() => "error");
  finish(result);
}

export async function refreshSubscription(form: FormData) {
  return manage(form, false);
}

export async function cancelSubscription(form: FormData) {
  return manage(form, true);
}
