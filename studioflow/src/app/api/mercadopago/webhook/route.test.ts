// @vitest-environment node
import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const processEvent = vi.hoisted(() => vi.fn());
vi.mock("@/modules/mercadopago/service", () => ({ processEvent }));

const secret = "secreto-ficticio";
const payment = { type: "payment", data: { id: 123 }, live_mode: true };

function request(body: unknown = payment, query = "data.id=123&type=payment") {
  const url = new URL(`https://example.test/api/mercadopago/webhook?${query}`);
  const id = url.searchParams.get("data.id")?.toLowerCase();
  const ts = Date.now();
  const hash = createHmac("sha256", secret)
    .update(`id:${id};request-id:test-01;ts:${ts};`)
    .digest("hex");
  return new Request(url, {
    method: "POST",
    headers: { "x-request-id": "test-01", "x-signature": `ts=${ts},v1=${hash}` },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/mercadopago/webhook", () => {
  beforeEach(() => {
    processEvent.mockReset().mockResolvedValue(undefined);
    vi.stubEnv("MP_WEBHOOK_SECRET", ` ${secret} `);
  });

  afterEach(() => vi.unstubAllEnvs());

  it.each([undefined, "  "])("devuelve 503 sin secreto configurado (%j)", async (value) => {
    vi.stubEnv("MP_WEBHOOK_SECRET", value);
    const req = request();
    expect((await POST(req)).status).toBe(503);
    expect(req.bodyUsed).toBe(false);
    expect(processEvent).not.toHaveBeenCalled();
  });

  it("verifica la firma antes de intentar leer el cuerpo", async () => {
    const req = request("{");
    req.headers.set("x-request-id", "otra-solicitud");
    expect((await POST(req)).status).toBe(401);
    expect(req.bodyUsed).toBe(false);
    expect(processEvent).not.toHaveBeenCalled();
  });

  it("procesa un pago con un ID numérico seguro", async () => {
    expect((await POST(request())).status).toBe(200);
    expect(processEvent).toHaveBeenCalledExactlyOnceWith("payment", "123");
  });

  it.each(["subscription_preapproval", "subscription_authorized_payment"])(
    "acepta %s sin type en la URL y normaliza el ID firmado",
    async (type) => {
      const req = request({ type, data: { id: "SUB12" } }, "data.id=Sub12");
      expect((await POST(req)).status).toBe(200);
      expect(processEvent).toHaveBeenCalledExactlyOnceWith(type, "sub12");
    },
  );

  it.each([
    ["{", "data.id=123"],
    [null, "data.id=123"],
    [{ type: "payment" }, "data.id=123"],
    [{ data: payment.data }, "data.id=123"],
    [{ ...payment, data: { id: ["123"] } }, "data.id=123"],
    [{ ...payment, data: { id: 2 ** 53 } }, `data.id=${2 ** 53}`],
    [{ ...payment, data: { id: "a".repeat(101) } }, `data.id=${"a".repeat(101)}`],
    [{ ...payment, live_mode: "false" }, "data.id=123"],
    [payment, "data.id=456"],
    [payment, "data.id=123&type=subscription_preapproval"],
    [{ ...payment, type: "payment " }, "data.id=123&type=payment"],
    [payment, "data.id=123&type=payment&type=payment"],
  ] as const)("rechaza un cuerpo inválido o distinto de la URL (%#)", async (body, query) => {
    expect((await POST(request(body, query))).status).toBe(400);
    expect(processEvent).not.toHaveBeenCalled();
  });

  it.each([undefined, "1", "65537"])("limita el cuerpo con Content-Length %j", async (length) => {
    const req = request({ ...payment, padding: "ñ".repeat(32768) });
    if (length) req.headers.set("content-length", length);
    expect((await POST(req)).status).toBe(413);
    expect(processEvent).not.toHaveBeenCalled();
  });

  it.each([{ ...payment, live_mode: false }, { ...payment, type: "merchant_order" }])(
    "confirma sin procesar pruebas o eventos no admitidos (%#)",
    async (body) => {
      expect((await POST(request(body, "data.id=123"))).status).toBe(200);
      expect(processEvent).not.toHaveBeenCalled();
    },
  );

  it("espera al servicio y responde 503 sin exponer detalles si falla", async () => {
    processEvent.mockRejectedValueOnce(new Error(`${secret} ${JSON.stringify(payment)}`));
    const response = await POST(request());
    expect(response.status).toBe(503);
    expect(await response.text()).toBe("");
    expect(processEvent).toHaveBeenCalledTimes(1);
  });
});
