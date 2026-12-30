import { createHmac, timingSafeEqual } from "node:crypto";

const maxClockSkewMs = 5 * 60 * 1000;
const identifier = /^[A-Za-z0-9_-]+$/;

export function verifyMercadoPagoSignature(
  request: Request,
  secret: string,
  nowMs = Date.now(),
): boolean {
  const signature = request.headers.get("x-signature");
  const requestId = request.headers.get("x-request-id");
  if (!secret.trim() || !signature || !requestId || !identifier.test(requestId)) return false;

  const ids = new URL(request.url).searchParams.getAll("data.id");
  if (ids.length !== 1 || !identifier.test(ids[0])) return false;

  let ts: string | undefined;
  let v1: string | undefined;
  for (const part of signature.split(",")) {
    const [name, value, extra] = part.split("=").map((field) => field.trim());
    if (!value || extra !== undefined) return false;
    if (name === "ts" && !ts) ts = value;
    else if (name === "v1" && !v1) v1 = value;
    else return false;
  }
  if (!ts || !/^\d{10}(?:\d{3})?$/.test(ts) || !v1 || !/^[a-fA-F0-9]{64}$/.test(v1)) return false;

  // La unidad sólo cambia para comparar el reloj. La firma incluye el ts original.
  const sentMs = ts.length === 10 ? Number(ts) * 1000 : Number(ts);
  if (!Number.isFinite(nowMs) || Math.abs(nowMs - sentMs) > maxClockSkewMs) return false;

  const manifest = `id:${ids[0].toLowerCase()};request-id:${requestId};ts:${ts};`;
  const expected = createHmac("sha256", secret).update(manifest).digest();
  return timingSafeEqual(expected, Buffer.from(v1, "hex"));
}
