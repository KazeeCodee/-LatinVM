import { catalogHandler } from '../server/catalog.mjs';
import { validateCatalog } from '../src/catalog.mjs';

async function storage(path, body, headers = {}) {
  const token = process.env.LATINVM_CATALOG_KEY?.trim();
  if (!token) throw new Error('Missing catalog key');
  const response = await fetch('https://latinvm-contenido.pages.dev/' + path, {
    method: body ? 'PUT' : 'GET',
    headers: { Authorization: 'Bearer ' + token, ...headers },
    body, redirect: 'error', signal: AbortSignal.timeout(9000),
  });
  if (!response.ok && ![404, 409, 422].includes(response.status)) {
    throw Object.assign(new Error('Catalog unavailable'), { statusCode: response.status });
  }
  return response;
}

const store = {
  async read() {
    const response = await storage('catalog');
    if (response.status === 204) return null;
    const { payload, revision } = await response.json();
    return { ...validateCatalog(JSON.parse(payload)), revision };
  },
  async write(data, revision) {
    const response = await storage('catalog', JSON.stringify(data), { 'If-Match': revision });
    if (response.status === 409) return null;
    if (!response.ok) throw Object.assign(new Error('Publication failed'), { statusCode: response.status });
    return { ...data, revision: await response.text() };
  },
  async readImage(name) {
    const response = await storage('images/' + name);
    if (response.status === 404) return null;
    if (!response.ok) throw new Error('Photo unavailable');
    return Buffer.from(await response.text(), 'base64');
  },
  async writeImage(name, bytes) {
    const response = await storage('images/' + name, bytes.toString('base64'));
    if (!response.ok) throw new Error('Upload failed');
  },
};

export default catalogHandler(store);
