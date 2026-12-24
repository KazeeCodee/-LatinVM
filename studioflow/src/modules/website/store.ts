import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { auditLogs, profiles, webCatalog } from "@/lib/db/schema";
import { validateCatalog, type Catalog, type Published } from "./catalog.mjs";

export async function readPublication(): Promise<Published> {
  const [row] = await getDb().select({ revision: webCatalog.revision, payload: webCatalog.payload })
    .from(webCatalog).where(eq(webCatalog.id, 1));
  if (!row) throw new Error("Falta importar la publicación inicial de LatinVM.");
  return { ...validateCatalog(row.payload), revision: row.revision };
}

export async function publishCatalog(actorId: string, revision: string, payload: Catalog) {
  return getDb().transaction(async (tx) => {
    // Hold the current profile until commit so a revoked role cannot publish.
    const [actor] = await tx.select({ id: profiles.id }).from(profiles)
      .where(and(eq(profiles.id, actorId), eq(profiles.status, "active"), eq(profiles.role, "super_admin")))
      .for("share");
    if (!actor) return "forbidden";
    const [saved] = await tx.update(webCatalog)
      .set({ payload, revision: sql`gen_random_uuid()`, updatedBy: actorId, updatedAt: new Date() })
      .where(and(eq(webCatalog.id, 1), eq(webCatalog.revision, revision)))
      .returning({ revision: webCatalog.revision });
    if (!saved) return "conflict";
    await tx.insert(auditLogs).values({
      actorId, actorRole: "super_admin", entityType: "web_catalog", entityId: saved.revision,
      action: "website.published",
      metadata: { previousRevision: revision, photos: payload.photos.length, works: payload.works.length },
    });
    return { ...payload, revision: saved.revision };
  });
}
