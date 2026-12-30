import { createHmac, randomUUID } from "node:crypto";
import postgres from "postgres";
import { afterAll, afterEach, beforeEach, expect, it, vi } from "vitest";
import { completeEnrollment, pendingEnrollments } from "@/modules/mercadopago/enrollment";
import { recordCharge, reservePublic, publicReceipt, type Contract } from "@/modules/mercadopago/store";
import { getProfileByUserId } from "@/modules/auth/queries";
import { student } from "@/modules/academy/queries";
import { includesActivity } from "@/modules/academy/domain";
import { publicCheckout } from "@/modules/mercadopago/service";
import { POST as notify } from "@/app/api/mercadopago/webhook/route";

const url = process.env.INTEGRATION_DATABASE_URL!;
if (!url || !["localhost", "127.0.0.1"].includes(new URL(url).hostname)) {
  throw new Error("Run enrollment tests only on disposable local PostgreSQL");
}
process.env.DATABASE_URL = url;
const db = postgres(url, { max: 2 });
const mocks = vi.hoisted(() => ({ createUser: vi.fn(), sendEmail: vi.fn(), generateLink: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({ auth: { admin: mocks } }),
}));
vi.mock("@/lib/email/transport", () => ({ sendEmail: mocks.sendEmail }));
let id: string;
let email: string;

async function identity(metadata = {}) {
  await db`insert into auth.users (id,email,email_confirmed_at,raw_app_meta_data)
    values (${id},${email},now(),${db.json(metadata)})`;
}

beforeEach(() => {
  vi.resetAllMocks();
  id = randomUUID();
  email = id + "@example.invalid";
  vi.stubEnv("APP_URL", "https://portal.example.invalid");
  mocks.createUser.mockImplementation(async (input) => {
    await identity(input.app_metadata);
    return { data: { user: { id, email } } };
  });
  mocks.sendEmail.mockResolvedValue({status:"sent"});
  mocks.generateLink.mockResolvedValue({ data: { user: { id }, properties: { hashed_token: "local_token" } } });
});

afterEach(async () => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  await db`delete from private.student_charges where subscription_id in
    (select id from private.student_subscriptions where signup_email=${email})`;
  await db`delete from private.student_subscriptions where signup_email=${email}`;
  await db`delete from public.audit_logs where entity_id=${id}`;
  await db`delete from public.members where profile_id=${id}`;
  await db`delete from public.profiles where id=${id}`;
  await db`delete from auth.users where id=${id}`;
});
afterAll(async () => { await db.end(); });

async function charge(row: Contract, status="approved", refund=0) {
  const now = new Date().toISOString();
  await recordCharge(row, row.id, { id:row.id, status, date_created:now, date_approved:now,
    date_last_updated:now, live_mode:true, collector_id:"test", currency_id:"ARS",
    transaction_amount:row.amount, transaction_amount_refunded:refund });
}

it.each(["base","full"] as const)("creates one account after a settled %s payment and revokes access on refund", async tier=>{
  const [a,b] = await Promise.all([reservePublic(email,tier),reservePublic(email,tier)]);
  expect([a,b].filter(Boolean)).toHaveLength(1);
  const row=(a||b)!.row;
  expect(row.student_id).toBeNull();
  await charge(row,"pending");
  await completeEnrollment(row.id);
  expect(mocks.createUser).not.toHaveBeenCalled();
  await charge(row);
  await Promise.all([completeEnrollment(row.id),completeEnrollment(row.id)]);
  expect(mocks.createUser).toHaveBeenCalledOnce();
  expect(mocks.sendEmail).toHaveBeenCalledOnce();
  const [input]=mocks.createUser.mock.calls[0];
  expect(mocks.sendEmail.mock.calls[0][0].text).toContain(input.password);
  expect(await getProfileByUserId(id)).toMatchObject({ role:"student", mustChangePassword:true, status:"active" });
  const person=await student(id);
  expect(person).toMatchObject({paid_tier:tier,active:true});
  expect(includesActivity(person,"masterclass")).toBe(tier==="full");
  expect(await publicReceipt(row.id)).toMatchObject({paid:true,sent:true});
  await charge(row, "approved", row.amount);
  expect((await student(id)).active).toBe(false);
  await completeEnrollment(row.id);
  expect(mocks.sendEmail).toHaveBeenCalledOnce();
});

it("links a creator to a paid course plan and preserves their credentials", async()=>{
  await identity();
  await db`insert into profiles(id,email,full_name,role) values(${id},${email},'Prueba','member')`;
  await db`insert into members(profile_id,email,full_name) values(${id},${email},'Prueba')`;
  const {row}=(await reservePublic(email,"full"))!;
  await charge(row);
  await completeEnrollment(row.id);
  expect(mocks.createUser).not.toHaveBeenCalled();
  expect(mocks.sendEmail.mock.calls[0][0].text).toContain("contraseña habitual");
  expect(await getProfileByUserId(id)).toMatchObject({role:"member", dualAccess:true,mustChangePassword:false});
  expect((await student(id)).active).toBe(true);
  expect(await reservePublic(email,"base")).toBeNull();
});

it("retries a failed delivery without another identity, charge or plaintext password", async()=>{
  const {row}=(await reservePublic(email,"base"))!;
  await charge(row);
  mocks.sendEmail.mockRejectedValueOnce(new Error("Mail outage"));
  await expect(completeEnrollment(row.id)).rejects.toThrow("Mail outage");
  expect(Array.from(await pendingEnrollments())).toContainEqual({id:row.id});
  await completeEnrollment(row.id);
  expect(mocks.createUser).toHaveBeenCalledOnce();
  expect(mocks.generateLink).toHaveBeenCalledOnce();
  expect(mocks.sendEmail.mock.calls[1][0].text).not.toContain(mocks.createUser.mock.calls[0][0].password);
  expect(await publicReceipt(row.id)).toMatchObject({paid:true,sent:true});
});

it("refuses an internal identity before payment", async()=>{
  await identity();
  await db`insert into profiles(id,email,full_name,role) values(${id},${email},'Prueba','super_admin')`;
  expect(await reservePublic(email,"base")).toBeNull();
  expect(mocks.createUser).not.toHaveBeenCalled();
});

it.each([false, true])("activates once across a signed payment and a repeated notification (timeout %s)", async (timeout) => {
  vi.stubEnv("EMAIL_TRANSPORT_MODE", "resend");
  vi.stubEnv("RESEND_API_KEY", "fixture");
  vi.stubEnv("EMAIL_FROM", "test@example.invalid");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "fixture");
  vi.stubEnv("MP_WEBHOOK_SECRET", "test-secret");
  vi.stubEnv("MP_ACCESS_TOKEN", "fixture");
  const checkout = "https://www.mercadopago.com.ar/subscriptions/checkout?preapproval_id=sub";
  const now = new Date().toISOString();
  const amount = { transaction_amount: 9900, currency_id: "ARS" };
  const agreement = { id: "sub", collector_id: 15, last_modified: now, init_point: checkout };
  let order: Record<string, unknown> = {};
  let purchases = 0;
  vi.stubGlobal("fetch", async (input: string, options: RequestInit) => {
    const { pathname, search } = new URL(input);
    switch (pathname + search) {
      case "/users/me": return Response.json({ id: 15, site_id: "MLA" });
      case "/preapproval": {
        purchases++;
        order = JSON.parse(String(options.body));
        if (timeout) throw new Error("Lost checkout response");
        return Response.json({ ...order, ...agreement });
      }
      case "/preapproval/search?payer_email=" + encodeURIComponent(email) + "&limit=50":
        return Response.json({ results: [{ id: "sub", external_reference: order.external_reference }] });
      case "/preapproval/sub": return Response.json({ ...order, ...agreement });
      case "/authorized_payments/search?preapproval_id=sub&limit=10": return Response.json({ results: [] });
      case "/authorized_payments/search?payment_id=111&limit=10":
        return Response.json({ results: [{ ...amount, id: 45, preapproval_id: "sub", payment: { id: 111 } }] });
      case "/v1/payments/111":
        return Response.json({ ...amount, id: 111, collector_id: 15, live_mode: true, status: "approved",
          date_created: now, date_approved: now, date_last_updated: now });
      default: throw new Error("Unexpected network request");
    }
  });
  let result = await publicCheckout(email, "base");
  if (timeout) {
    if (!("reference" in result) || !result.reference) throw new Error("No recovery receipt");
    expect(result).toMatchObject({ notice: "error" });
    await db`update private.student_subscriptions set created_at=now()-interval '2 minutes' where id=${result.reference}`;
    result = await publicCheckout(email, "base", result.reference);
  }
  if (!("url" in result) || !result.reference) throw new Error("No checkout");
  expect(result.url).toBe(checkout);
  expect(order).toMatchObject({ external_reference: result.reference, payer_email: email, status: "pending",
    auto_recurring: amount, back_url: "https://portal.example.invalid/planes/resultado" });
  expect(await publicCheckout(email, "base")).toEqual({ notice: "existing" });
  expect(purchases).toBe(1);
  expect(mocks.createUser).not.toHaveBeenCalled();
  expect(await publicReceipt(result.reference)).toMatchObject({ paid: false, sent: false });
  order.status = "authorized";
  const ts = Date.now();
  const signature = createHmac("sha256", "test-secret")
    .update("id:111;request-id:abc;ts:" + ts + ";").digest("hex");
  function request() {
    return new Request("https://portal.example.invalid/api/mercadopago/webhook?data.id=111&type=payment", {
      method: "POST", headers: { "x-request-id": "abc", "x-signature": "ts=" + ts + ",v1=" + signature },
      body: JSON.stringify({ type: "payment", data: { id: 111 }, live_mode: true }),
    });
  }
  expect((await notify(request())).status).toBe(200);
  expect((await notify(request())).status).toBe(200);
  expect(await publicReceipt(result.reference)).toMatchObject({ paid: true, sent: true });
  expect(mocks.createUser).toHaveBeenCalledOnce();
  expect(mocks.sendEmail).toHaveBeenCalledOnce();
  expect(await student(id)).toMatchObject({ active: true, paid_tier: "base" });
});
