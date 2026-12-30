"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isTier } from "@/modules/mercadopago/plans";
import { publicCheckout, refreshPublicCheckout } from "@/modules/mercadopago/service";
import { appRateLimitStore, consumeRateLimit } from "@/lib/rate-limit";
import { buildRateLimitKey, getTrustedClientIp, normalizeAccountIdentifier } from "@/lib/request-identity";

async function allowed(scope: string, value: string, limit: number) {
  const result = await consumeRateLimit({
    store: appRateLimitStore, failureMode: "closed", limit, windowMs: 15 * 60_000,
    key: buildRateLimitKey("academy:" + scope, [value]),
  });
  return result.allowed;
}

export async function beginEnrollment(form: FormData) {
  const tier = form.get("tier");
  const email = z.email().max(254).safeParse(normalizeAccountIdentifier(String(form.get("email") ?? "")));
  if (!isTier(tier) || !email.success || form.get("consent") !== "yes") redirect("/planes?notice=invalid");
  const start = "/planes?tier=" + tier + "&notice=";
  const ip = getTrustedClientIp(await headers(), !!(process.env.VERCEL || process.env.RAILWAY_ENVIRONMENT_ID));
  if (!(await allowed("address", email.data, 5)) ||
      !(await allowed("checkout", ip, ip === "unknown" ? 100 : 20))) redirect(start + "busy");
  const jar = await cookies();
  const reference = z.uuid().safeParse(jar.get("academy-checkout")?.value);
  const result = await publicCheckout(email.data, tier, reference.data)
    .catch(() => ({ notice: "unavailable" }));
  if ("reference" in result && result.reference) {
    jar.set("academy-checkout", result.reference, {
      path: "/planes", maxAge: 24 * 60 * 60, httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax",
    });
  }
  if ("notice" in result)
    redirect(start + (["existing", "unavailable"].includes(result.notice) ? result.notice : "error"));
  if (!result.reference) redirect(start + "error");
  redirect(result.url);
}

export async function checkEnrollment() {
  const value = (await cookies()).get("academy-checkout")?.value;
  const reference = z.uuid().safeParse(value);
  if (reference.success && await allowed("receipt", reference.data, 12)) {
    await refreshPublicCheckout(reference.data).catch(() => undefined);
  }
  redirect("/planes/resultado");
}
