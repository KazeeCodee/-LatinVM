// Private storage API for the LatinVM function. Configure the SHA-256 digest
// of LATINVM_CATALOG_KEY in CATALOG_KEY_HASH, and bind the project's D1 as DB.
const follow = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' };
const result = (status, body = null) => new Response(body, { status, headers: follow });

async function allowed(request, expected) {
  const value = request.headers.get('Authorization') || '';
  if (!expected || !/^Bearer [A-Za-z0-9_-]{43}$/.test(value)) return false;
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value.slice(7)));
  const hex = Array.from(new Uint8Array(hash), num => num.toString(16).padStart(2, '0')).join('');
  return hex === expected;
}

async function save(request, db) {
  const expected = request.headers.get('If-Match');
  const revision = crypto.randomUUID();
  const payload = await request.text();
  if (payload.length > 524288) return result(413);
  const { photos, works } = JSON.parse(payload);
  const names = [...new Set([...photos, ...works].filter(item => item.image.startsWith('/api/catalog?image='))
    .map(item => item.image.slice('/api/catalog?image='.length)))];
  if (names.length) {
    const count = await db.prepare('SELECT count(*) FROM images WHERE name IN (SELECT value FROM json_each(?))')
      .bind(JSON.stringify(names)).first('count(*)');
    if (count !== names.length) return result(422);
  }
  const update = expected === 'initial'
    ? db.prepare('INSERT OR IGNORE INTO catalog(id, payload, revision) VALUES (1, ?, ?)').bind(payload, revision)
    : db.prepare('UPDATE catalog SET payload = ?, revision = ? WHERE id = 1 AND revision = ?').bind(payload, revision, expected);
  // Keep recently removed photos for recovery. Always protect the current
  // selection, even if two editors try to publish at the same time.
  const [saved] = await db.batch([
    update,
    db.prepare('UPDATE images SET last_used = unixepoch() WHERE name IN (SELECT value FROM json_each(?))')
      .bind(JSON.stringify(names)),
    db.prepare("DELETE FROM images WHERE last_used < unixepoch('-30 days') AND instr((SELECT payload FROM catalog WHERE id = 1), name) = 0"),
  ]);
  return saved.meta.changes ? result(200, revision) : result(409);
}

export default {
  async fetch(request, env) {
    if (!await allowed(request, env.CATALOG_KEY_HASH)) return result(403);
    const { pathname } = new URL(request.url);
    const db = env.DB;
    if (pathname === '/catalog') {
      if (request.method === 'GET') {
        const row = await db.prepare('SELECT payload, revision FROM catalog WHERE id = 1').first();
        return row ? result(200, JSON.stringify(row)) : result(204);
      }
      if (request.method === 'PUT') return save(request, db);
    }
    if (/^\/images\/[a-f0-9]{64}\.webp$/.test(pathname)) {
      const name = pathname.slice(8);
      if (request.method === 'GET') {
        const data = await db.prepare('SELECT encoded FROM images WHERE name = ?').bind(name).first('encoded');
        return data ? result(200, data) : result(404);
      }
      if (request.method === 'PUT') {
        const text = await request.text();
        if (!text || text.length > 1900000) return result(413);
        await db.prepare('INSERT INTO images (name, encoded) VALUES (?, ?) ON CONFLICT(name) DO UPDATE SET last_used = unixepoch()')
          .bind(name, text).run();
        return result(201);
      }
    }
    return result(404);
  },
};
