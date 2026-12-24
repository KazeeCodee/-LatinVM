import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import type { RateLimitStoreResult } from "./rate-limit";

// The upsert serializes concurrent requests for this key across all instances.
// Reclaim a bounded number of other expired windows without waiting on hot keys.
export async function consumePostgresLimit(key: string, windowMs: number): Promise<RateLimitStoreResult> {
  const [row] = await getDb().execute<{ hits: number; remaining_ms: number }>(sql`
    with cleanup as (
      delete from private.rate_limits
      where bucket in (
        select bucket from private.rate_limits
        where expires_at <= statement_timestamp() and bucket <> ${key}
        order by expires_at limit 8 for update skip locked
      )
    )
    insert into private.rate_limits as current_window (bucket, hits, expires_at)
    values (${key}, 1, statement_timestamp() + ${windowMs}::integer * interval '1 millisecond')
    on conflict (bucket) do update set
      hits = case when current_window.expires_at <= statement_timestamp()
        then 1 else current_window.hits + 1 end,
      expires_at = case when current_window.expires_at <= statement_timestamp()
        then excluded.expires_at else current_window.expires_at end
    returning hits, greatest(1, ceil(extract(epoch from (expires_at - clock_timestamp())) * 1000))::int as remaining_ms
  `);
  if (!row || !Number.isSafeInteger(row.hits) || !Number.isSafeInteger(row.remaining_ms)) {
    throw new Error("PostgreSQL devolvió un contador inválido.");
  }
  return { count: row.hits, ttlMs: row.remaining_ms };
}
