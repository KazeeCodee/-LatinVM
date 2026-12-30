import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { WARNING_DAYS } from "@/modules/deliveries/domain";

export const DELIVERY_EXPIRY_EVENT = "booking_delivery_expiring";

type Delivery = {
  booking_id: string;
  starts_at: string;
  expires_at: string;
  space_name: string;
  member_name: string;
  member_email: string;
};

export async function listDeliveryExpiryReminders(now: Date) {
  // A missed cron can catch up until the moment the link expires. The email
  // always points to the signed-in booking page, never to the private folder.
  const cutoff = now.toISOString();
  const weekAhead = new Date(now.getTime() + WARNING_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const rows = await getDb().execute<Delivery>(sql`
    select d.booking_id, d.expires_at, b.starts_at, s.name as space_name,
           p.full_name as member_name, p.email as member_email
    from private.booking_deliveries d
    join public.bookings b on b.id = d.booking_id
    join public.members m on m.id = b.member_id
    join public.profiles p on p.id = m.profile_id
    join public.spaces s on s.id = b.space_id
    where d.expires_at > ${cutoff} and d.expires_at <= ${weekAhead}
      and d.published_at <= ${cutoff}
      and b.status in ('confirmed', 'completed') and b.starts_at <= ${cutoff}
      and m.status = 'active' and p.status = 'active' and p.role in ('member','student')
    order by d.expires_at, d.booking_id
  `);
  return rows.map((row) => {
    const expiresAt = new Date(row.expires_at);
    return {
      bookingId: row.booking_id,
      startsAt: new Date(row.starts_at),
      expiresAt,
      spaceName: row.space_name,
      memberName: row.member_name,
      memberEmail: row.member_email,
      dedupeKey: `delivery-expiry:${row.booking_id}:${expiresAt.toISOString()}`,
    };
  });
}
