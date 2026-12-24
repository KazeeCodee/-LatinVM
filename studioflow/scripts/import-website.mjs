import assert from "node:assert/strict";
import postgres from "postgres";
import { z } from "zod";
import { databaseTlsOptions } from "../src/lib/db/tls.mjs";
import { imagePath, validateCatalog } from "../src/modules/website/catalog.mjs";

const { LATINVM_SITE_URL, DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL } = process.env;
const source = new URL("/api/catalog", LATINVM_SITE_URL);
assert.equal(source.protocol, "https:");
const database = new URL(DATABASE_URL);
const ref = /^([a-z0-9]{20})\.supabase\.co$/.exec(new URL(NEXT_PUBLIC_SUPABASE_URL).hostname)?.[1];
assert(ref && (database.hostname === "db." + ref + ".supabase.co" ||
  (database.hostname.endsWith(".pooler.supabase.com") && database.username.endsWith("." + ref))),
  "Revisá que la conexión corresponda al mismo proyecto de Supabase.");
const response = await fetch(source, { redirect: "error", signal: AbortSignal.timeout(15000) });
assert(response.ok, "No se pudo leer la publicación anterior.");
const input = await response.json();
const payload = validateCatalog(input);
const revision = input.revision === "initial" ? crypto.randomUUID() : z.uuid().parse(input.revision);
for (const row of [...payload.photos, ...payload.works]) {
  assert(!imagePath.test(row.image), "Hay imágenes que todavía dependen de la API del catálogo anterior.");
}
const sql = postgres(DATABASE_URL, { max: 1, prepare: false, ...databaseTlsOptions(DATABASE_URL) });
try {
  const rows = await sql`insert into public.web_catalog(revision, payload)
    values (${revision}, ${sql.json(payload)}) on conflict (id) do nothing returning revision`;
  assert(rows.length === 1, "El catálogo ya existe. No se sobrescribió ningún dato.");
  console.log("Importación terminada", { photos: payload.photos.length, works: payload.works.length, revision });
} finally {
  await sql.end();
}
