import { z } from "zod";
import { requireMemberContext } from "@/modules/auth/queries";
import { activeFolder } from "@/modules/deliveries/queries";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ bookingId: string }> }) {
  const { profile } = await requireMemberContext();
  const { bookingId } = await params;
  if (!z.guid().safeParse(bookingId).success) return new Response(null, { status: 404 });
  const folder = await activeFolder(bookingId, profile.id);
  return new Response(null, {
    status: 303,
    headers: {
      Location: folder ?? new URL("/member/bookings/" + bookingId + "#entrega", request.url).href,
      "Cache-Control": "private, no-store, max-age=0",
      "Referrer-Policy": "no-referrer",
    },
  });
}
