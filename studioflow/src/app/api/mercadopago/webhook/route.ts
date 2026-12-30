import { z } from "zod";
import { processEvent } from "@/modules/mercadopago/service";
import { verifyMercadoPagoSignature } from "@/modules/mercadopago/signature";

const maxBodyBytes = 64 * 1024;
const topics = new Set(["subscription_preapproval", "subscription_authorized_payment", "payment"]);
const notification = z.object({
  data: z.object({ id: z.union([z.string().regex(/^[A-Za-z0-9_-]{1,100}$/), z.int()]) }),
  type: z.string().min(1),
  live_mode: z.boolean().optional(),
});

// También limita solicitudes sin Content-Length o con una longitud declarada incorrecta.
async function readBody(request: Request) {
  if (Number(request.headers.get("content-length")) > maxBodyBytes) return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBodyBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    return new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks));
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const secret = process.env.MP_WEBHOOK_SECRET?.trim() || "";
  if (!secret) return new Response(null, { status: 503 });
  if (!verifyMercadoPagoSignature(request, secret)) return new Response(null, { status: 401 });

  let event: z.infer<typeof notification>;
  try {
    const body = await readBody(request);
    if (body === null) return new Response(null, { status: 413 });
    event = notification.parse(JSON.parse(body));
  } catch {
    return new Response(null, { status: 400 });
  }

  const query = new URL(request.url).searchParams;
  const types = query.getAll("type");
  const id = String(event.data.id).toLowerCase();
  if (id !== query.get("data.id")?.toLowerCase() ||
      types.length > 1 || (types.length === 1 && types[0] !== event.type)) {
    return new Response(null, { status: 400 });
  }

  if (event.live_mode === false || !topics.has(event.type)) return new Response(null);
  try {
    await processEvent(event.type, id);
    return new Response(null);
  } catch {
    return new Response(null, { status: 503 });
  }
}
