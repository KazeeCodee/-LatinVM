import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { validateCatalog } from '../src/catalog.mjs';
import { initialPhotos } from '../src/home-tour-gallery.mjs';
import { initialWorks } from '../src/home-tour-portfolio.mjs';
import { adminAuth } from './auth.mjs';

const maxBytes = 3 * 1024 * 1024;
const defaults = { photos: initialPhotos(), works: initialWorks(), revision: 'initial' };

async function body(req, limit) {
  if (Number(req.headers['content-length']) > limit) throw new RangeError();
  if (req.body !== undefined) {
    const raw = req.body;
    const data = Buffer.isBuffer(raw) ? raw : Buffer.from(typeof raw === 'string' ? raw : JSON.stringify(raw));
    if (data.length > limit) throw new RangeError();
    return data;
  }
  const parts = [];
  let length = 0;
  for await (const chunk of req) {
    length += chunk.length;
    if (length > limit) throw new RangeError();
    parts.push(chunk);
  }
  return Buffer.concat(parts);
}

async function optimize(buffer) {
  const input = sharp(buffer, { failOn: 'warning', limitInputPixels: 32_000_000 });
  const info = await input.metadata();
  if (!['jpeg', 'png', 'webp'].includes(info.format) || (info.pages || 1) !== 1) throw new Error();
  for (const [size, quality] of [[1920, 86], [1440, 79], [960, 74]]) {
    const resized = await input.clone().rotate().resize({ width: size, height: size, fit: 'inside', withoutEnlargement: true })
      .webp({ quality }).toBuffer();
    if (resized.length <= 1_400_000) return resized;
  }
  throw new RangeError();
}

export function catalogHandler(store, { local = false, secret = process.env.LATINVM_ADMIN_SECRET } = {}) {
  return async function handler(req, res) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    const reply = (status, result) => {
      res.statusCode = status;
      res.end(JSON.stringify(typeof result === 'string' ? { error: result } : result));
    };
    try {
      const query = new URL(req.url, 'https://latinvm.local').searchParams;
      const action = query.get('action');
      const auth = adminAuth(req, res, secret, local);
      if (req.method === 'GET') {
        if (query.has('image')) {
          const name = query.get('image');
          if (!/^[0-9a-f]{64}\.webp$/.test(name)) return reply(404, 'Foto inválida.');
          const image = await store.readImage(name);
          if (!image) return reply(404, 'Foto no encontrada.');
          res.setHeader('Content-Type', 'image/webp');
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          res.end(image);
          return;
        }
        if (action && (action !== 'edit' || !auth?.valid())) return reply(401, 'Ingresá al panel.');
        const current = await store.read();
        return reply(200, current ?? defaults);
      }

      if (req.method !== 'POST') return reply(405, 'Método no permitido.');
      const origin = (local ? 'http://' : 'https://') + req.headers.host;
      if (req.headers.origin !== origin || req.headers['x-latinvm-editor'] !== '1') return reply(403, 'Origen inválido.');
      if (!auth) return reply(503, 'El acceso todavía no está configurado.');
      if (action === 'logout') {
        auth.logout();
        return reply(200, { ok: true });
      }
      if (action !== 'login' && !auth.valid()) return reply(401, 'Tu sesión venció. Volvé a ingresar.');
      if (action === 'upload') {
        const raw = await body(req, maxBytes);
        let bytes;
        try { bytes = await optimize(raw); }
        catch { return reply(400, 'Elegí una imagen JPG, PNG o WebP válida.'); }
        const name = createHash('sha256').update(bytes).digest('hex') + '.webp';
        await store.writeImage(name, bytes);
        return reply(201, { image: '/api/catalog?image=' + name });
      }
      const raw = await body(req, action === 'login' ? 2048 : 512 * 1024);
      let data;
      try { data = JSON.parse(raw.toString()); } catch { return reply(400, 'Solicitud inválida.'); }
      if (action === 'login') {
        const status = await auth.login(data?.password);
        if (status === 429) return reply(status, 'Demasiados intentos. Esperá cinco minutos.');
        return reply(status, status === 200 ? { ok: true } : 'Contraseña incorrecta.');
      }
      if (action !== 'publish') return reply(400, 'Acción inválida.');
      let catalog;
      try { catalog = validateCatalog(data); }
      catch (error) { return reply(400, error.message); }
      const previous = await store.read() ?? defaults;
      const conflict = 'El contenido cambió en otro dispositivo. Recargá la página antes de publicar.';
      if (data.revision !== previous.revision) return reply(409, conflict);
      const updated = await store.write(catalog, previous.revision);
      if (!updated) return reply(409, conflict);
      return reply(200, updated);
    } catch (error) {
      if (error instanceof RangeError) return reply(413, 'El archivo es demasiado grande.');
      if (error.statusCode === 422) return reply(422, 'Falta una foto en el almacenamiento. Volvé a subirla.');
      console.error('LatinVM catalog:', error.name, error.code || error.statusCode || '');
      return reply(503, 'No pudimos acceder al contenido. Volvé a intentar en un momento.');
    }
  };
}
