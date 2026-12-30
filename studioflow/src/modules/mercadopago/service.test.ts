import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkout, publicCheckout, manageSubscription, processEvent } from "./service";
import * as store from "./store";
import { checkoutUrl } from "./provider";

vi.mock("./store", () => ({
  reserve: vi.fn(),
  reservePublic: vi.fn(),
  ownedContract: vi.fn(),
  saveAgreement: vi.fn(),
  linkedContract: vi.fn(),
  recordedCharge: vi.fn(),
  recordCharge: vi.fn(),
  creationFailure: vi.fn(),
}));

const row: store.Contract & { student_id: string } = {
  id: "0e339825-b84a-4ad1-8c0f-79d3e2adfacc",
  student_id: "student",
  tier: "base",
  status: "pending",
  email: "student@example.invalid",
  amount: 9900,
  age: 120,
  preapproval_id: "agreement",
};
const time = "2026-07-06T06:00:00Z";
const link = "https://www.mercadopago.com.ar/subscriptions/checkout?preapproval_id=agreement";
const agreement = {
  id: "agreement",
  external_reference: row.id,
  collector_id: "15",
  last_modified: time,
  init_point: link,
  status: "pending" as const,
  auto_recurring: { frequency: 1, frequency_type: "months", currency_id: "ARS", transaction_amount: 9900 },
};
const payment = {
  id: "111",
  collector_id: "15",
  live_mode: true,
  status: "approved",
  date_last_updated: time,
  date_created: time,
  date_approved: time,
  currency_id: "ARS",
  transaction_amount: 9900,
};
const invoice = {
  id: 45,
  preapproval_id: "agreement",
  currency_id: "ARS",
  transaction_amount: "9900.00",
  payment: { id: 111 },
};
const mockFetch = vi.fn();
function api(path: string, body?: unknown) {
  if (path === "/users/me") return { id: 15, site_id: "MLA" };
  if (path === "/preapproval" || path === "/preapproval/agreement") return { ...agreement, ...(body ?? {}) };
  if (path === "/authorized_payments/45") return invoice;
  if (path === "/v1/payments/111") return payment;
  if (path.startsWith("/authorized_payments/search?")) {
    expect(new URL(path, "https://example.test").searchParams.get("limit")).toBe("10");
    return { results: [invoice] };
  }
  throw Error("Unexpected call");
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", mockFetch);
  vi.stubEnv("MP_ACCESS_TOKEN", "fixture");
  vi.stubEnv("MP_WEBHOOK_SECRET", "signature");
  mockFetch.mockImplementation(async (url: string, options: RequestInit) => {
    expect(url.startsWith("https://api.mercadopago.com/")).toBe(true);
    expect(options.redirect).toBe("error");
    const { pathname, search } = new URL(url);
    return Response.json(api(pathname + search, options.body ? JSON.parse(String(options.body)) : undefined));
  });
  vi.mocked(store.reserve).mockResolvedValue({ row, created: true });
  vi.mocked(store.saveAgreement).mockImplementation(async (item) => ({
    row: { ...row, status: item.status },
    changed: true,
  }));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("monthly billing", () => {
  it("never opens enrollment if email delivery is off", async () => {
    vi.stubEnv("EMAIL_TRANSPORT_MODE", "log");
    expect(await publicCheckout("ana@example.invalid", "full")).toEqual({ notice: "unavailable" });
    expect(mockFetch).not.toHaveBeenCalled();
    expect(store.reservePublic).not.toHaveBeenCalled();
  });

  it.each([["base", 9900], ["full", 49900]] as const)("offers the public %s price before creating a student", async (tier, amount) => {
    vi.stubEnv("EMAIL_TRANSPORT_MODE", "resend");
    vi.stubEnv("RESEND_API_KEY", "stub");
    vi.stubEnv("EMAIL_FROM", "test@example.invalid");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test");
    vi.stubEnv("APP_URL", "https://example.invalid");
    const email = "ana@example.invalid";
    vi.mocked(store.reservePublic).mockResolvedValue({
      row: { ...row, email, signup_email: email, student_id: null, tier, amount }, created: true,
    });
    expect(await publicCheckout(email, tier)).toEqual({url: link, reference: row.id});
    expect(JSON.parse(mockFetch.mock.calls[1][1].body)).toMatchObject({
      status: "pending", payer_email: email, external_reference: row.id,
      back_url: "https://example.invalid/planes/resultado",
      auto_recurring: { currency_id: "ARS", transaction_amount: amount },
    });
    expect(store.recordCharge).not.toHaveBeenCalled();
  });
  it.each([
    ["base", 9900],
    ["full", 49900],
  ] as const)("only submits the monthly ARS price for %s", async (tier, amount) => {
    vi.mocked(store.reserve).mockResolvedValue({ row: { ...row, tier, amount }, created: true });
    expect(await checkout(row.student_id, tier)).toEqual({ url: link });
    const post = mockFetch.mock.calls[1][1];
    expect(post.method).toBe("POST");
    expect(post.headers["X-Idempotency-Key"]).toBe(row.id);
    expect(JSON.parse(post.body)).toMatchObject({
      auto_recurring: {
        frequency: 1,
        frequency_type: "months",
        currency_id: "ARS",
        transaction_amount: amount,
      },
      payer_email: row.email,
      external_reference: row.id,
      status: "pending",
      back_url: "https://latinvm-gestion.vercel.app/estudiante/plan?notice=return",
    });
    expect(store.recordCharge).not.toHaveBeenCalled();
  });
  it("resumes a pending checkout without creating a second one", async () => {
    vi.mocked(store.reserve).mockResolvedValue({ row, created: false });
    expect(await checkout(row.student_id, "base")).toEqual({ url: link });
    expect(mockFetch.mock.calls.every(([, req]) => req.method === "GET")).toBe(true);
  });
  it("does not create a new subscription over a paid period", async () => {
    vi.mocked(store.reserve).mockResolvedValue(null);
    expect(await checkout(row.student_id, "full")).toEqual({ notice: "existing" });
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
  it("does not silently retry ambiguous creations", async () => {
    mockFetch
      .mockResolvedValueOnce(Response.json({ id: 15, site_id: "MLA" }))
      .mockRejectedValueOnce(Error("timeout"));
    expect(await checkout(row.student_id, "base")).toEqual({ notice: "error" });
    expect(store.creationFailure).toHaveBeenCalledWith(row.id, false);
  });
  it.each([
    link.replace("https:", "http:"),
    link + "2",
    link.replace(".ar/", ".ar.example.com/"),
    link + "&preapproval_id=other",
  ])("blocks untrusted checkout URLs %s", (init_point) => {
    expect(checkoutUrl({ ...agreement, init_point })).toBeNull();
  });
  it("prevents cancellation by another student", async () => {
    expect(await manageSubscription("other", row.id, true)).toBe("invalid");
    expect(mockFetch).not.toHaveBeenCalled();
  });
  it("cancels only the verified agreement without changing payments", async () => {
    vi.mocked(store.ownedContract).mockResolvedValue(row);
    expect(await manageSubscription(row.student_id, row.id, true)).toBe("cancelled");
    expect(mockFetch.mock.calls[2][1].method).toBe("PUT");
    expect(store.recordCharge).not.toHaveBeenCalled();
  });
  it.each([
    ["payment", "111"],
    ["subscription_authorized_payment", "45"],
  ])("resolves the invoice and payment from %s", async (topic, id) => {
    await processEvent(topic, id);
    expect(store.recordCharge).toHaveBeenCalledWith(row, "45", payment);
  });
  it.each([{ collector_id: "9" }, { currency_id: "USD" }, { live_mode: false }, { transaction_amount: 1 }])(
    "ignores a mismatched payment %j",
    async (mismatch) => {
      mockFetch.mockImplementation(async (url: string) => {
        const { pathname, search } = new URL(url);
        return Response.json(
          pathname.startsWith("/v1/") ? { ...payment, ...mismatch } : api(pathname + search),
        );
      });
      await processEvent("payment", "111");
      expect(store.recordCharge).not.toHaveBeenCalled();
    },
  );
  it("ignores payments without an associated contract", async () => {
    vi.mocked(store.saveAgreement).mockResolvedValue(null);
    await processEvent("payment", "111");
    expect(store.recordCharge).not.toHaveBeenCalled();
  });
});
