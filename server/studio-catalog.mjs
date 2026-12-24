import { validateCatalog } from '../src/catalog.mjs';

// Deliberately forward neither cookies nor parameters. Writes are accepted
// only by the authenticated application on its own origin.
export function publicCatalog(origin) {
  const source = new URL('/api/catalog', origin);
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.setHeader('Allow', 'GET, HEAD');
      return res.writeHead(405).end();
    }
    if (new URL(req.url, 'http://localhost').search) return res.writeHead(404).end();
    try {
      const response = await fetch(source, { redirect: 'error', signal: AbortSignal.timeout(9000) });
      if (!response.ok) throw new Error('Catalog unavailable');
      const data = await response.json();
      const result = { ...validateCatalog(data), revision: data.revision };
      res.writeHead(200).end(req.method === 'HEAD' ? undefined : JSON.stringify(result));
    } catch {
      res.writeHead(503).end(JSON.stringify({ error: 'Catálogo no disponible.' }));
    }
  };
}
