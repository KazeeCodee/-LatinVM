import { z } from "zod";
import { plans, type Tier } from "./plans";

const providerId = z
  .union([z.number().int().positive(), z.string().regex(/^[\w-]{1,100}$/)])
  .transform(String);
const timestamp = z.string().refine((value) => Number.isFinite(Date.parse(value)));
const agreement = z.object({
  id: providerId,
  external_reference: z.string(),
  collector_id: providerId,
  status: z.enum(["pending", "authorized", "paused", "cancelled", "canceled"])
    .transform((value) => value === "canceled" ? "cancelled" as const : value),
  next_payment_date: timestamp.nullish(),
  last_modified: timestamp,
  init_point: z.string().nullish(),
  auto_recurring: z.object({
    frequency: z.coerce.number(),
    frequency_type: z.string(),
    transaction_amount: z.coerce.number(),
    currency_id: z.string(),
  }),
});
export type Agreement = z.infer<typeof agreement>;

const invoice = z.object({
  id: providerId,
  preapproval_id: providerId,
  payment: z.object({ id: providerId.nullish() }).nullish(),
  payment_id: providerId.nullish(),
  transaction_amount: z.coerce.number(),
  currency_id: z.string(),
});
export type Invoice = z.infer<typeof invoice>;
export const paymentId = (item: Invoice) => item.payment?.id ?? item.payment_id;

const payment = z.object({
  id: providerId,
  collector_id: providerId,
  live_mode: z.boolean(),
  transaction_amount: z.coerce.number(),
  transaction_amount_refunded: z.coerce.number().nullish(),
  currency_id: z.string(),
  status: z.string().min(1).max(60),
  date_created: timestamp,
  date_approved: timestamp.nullish(),
  date_last_updated: timestamp,
});
export type Payment = z.infer<typeof payment>;

export class ProviderError extends Error {
  constructor(readonly code: number) {
    super("Mercado Pago HTTP " + code);
  }
}

async function request(path: string, data?: object, creationId?: string): Promise<unknown> {
  const token = process.env.MP_ACCESS_TOKEN?.trim();
  if (!token) throw new ProviderError(503);
  const res = await fetch("https://api.mercadopago.com" + path, {
    method: creationId ? "POST" : data ? "PUT" : "GET",
    headers: {
      Authorization: "Bearer " + token,
      ...(data ? { "Content-Type": "application/json" } : {}),
      ...(creationId ? { "X-Idempotency-Key": creationId } : {}),
    },
    body: data ? JSON.stringify(data) : undefined,
    redirect: "error",
    signal: AbortSignal.timeout(7000),
    cache: "no-store",
  });
  if (!res.ok) throw new ProviderError(res.status);
  return res.json();
}

export async function sellerId() {
  const me = z.object({ id: providerId, site_id: z.literal("MLA") }).parse(await request("/users/me"));
  return me.id;
}

export async function createAgreement(id: string, email: string, tier: Tier, signup = false) {
  const plan = plans[tier];
  return agreement.parse(
    await request(
      "/preapproval",
      {
        reason: "LatinVM - Plan " + plan.name,
        external_reference: id,
        payer_email: email,
        auto_recurring: {
          frequency: 1,
          frequency_type: "months",
          transaction_amount: plan.amount,
          currency_id: "ARS",
        },
        back_url: signup
          ? new URL("/planes/resultado", process.env.APP_URL).href
          : "https://latinvm-gestion.vercel.app/estudiante/plan?notice=return",
        status: "pending",
      },
      id,
    ),
  );
}

export function checkoutUrl(item: Agreement) {
  if (item.status !== "pending" || !item.init_point) return null;
  const link = new URL(item.init_point);
  if (
    link.origin !== "https://www.mercadopago.com.ar" ||
    link.username ||
    link.password ||
    link.pathname !== "/subscriptions/checkout" ||
    link.searchParams.get("preapproval_id") !== item.id ||
    link.searchParams.getAll("preapproval_id").length !== 1
  )
    return null;
  return link.href;
}

export async function fetchAgreement(id: string, cancel = false) {
  const value = agreement.parse(
    await request("/preapproval/" + providerId.parse(id), cancel ? { status: "cancelled" } : undefined),
  );
  if (value.id !== id) throw new ProviderError(502);
  return value;
}

// A timed-out POST may already have succeeded. Match our private UUID, never the payer alone.
export async function recoverAgreement(id: string, email: string) {
  const result = z
    .object({
      results: z.array(z.looseObject({ id: providerId, external_reference: z.unknown().optional() })),
    })
    .parse(await request("/preapproval/search?payer_email=" + encodeURIComponent(email) + "&limit=50"));
  const found = result.results.find((row) => row.external_reference === id);
  return found ? fetchAgreement(found.id) : null;
}

export async function fetchInvoice(id: string) {
  const value = invoice.parse(await request("/authorized_payments/" + providerId.parse(id)));
  if (value.id !== id) throw new ProviderError(502);
  return value;
}

export async function findInvoices(key: "preapproval_id" | "payment_id", id: string) {
  // Invoice search has a smaller page limit than preapproval search.
  const size = 10;
  const path = "/authorized_payments/search?" + key + "=" + providerId.parse(id) + "&limit=" + size;
  const page = z.object({
    results: z.array(invoice),
    paging: z.object({ total: z.number().int().nonnegative() }).optional(),
  });
  const { results, paging } = page.parse(await request(path));
  // Check both ends of long histories so refresh can find recent payments in either sort order.
  if (key === "preapproval_id" && paging && paging.total > size) {
    const last = page.parse(await request(path + "&offset=" + Math.max(size, paging.total - size)));
    results.push(...last.results);
  }
  return results.filter((row) => (key === "payment_id" ? paymentId(row) : row.preapproval_id) === id);
}

export async function fetchPayment(id: string) {
  const value = payment.parse(await request("/v1/payments/" + providerId.parse(id)));
  if (value.id !== id) throw new ProviderError(502);
  return value;
}
