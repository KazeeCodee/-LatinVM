import { reconcileSubscriptions } from "@/modules/mercadopago/service";

export const maxDuration = 240;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== "Bearer " + secret) {
    return Response.json({ ok: false }, { status: 401 });
  }
  try {
    const result = await reconcileSubscriptions();
    return Response.json(result, { status: result.failed ? 503 : 200 });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
