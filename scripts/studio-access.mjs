import { renderHomeDoor } from '../src/home-door.mjs';

// Keep the public link and the redirect in the same configuration.
export function studioAccess({ local = false, url } = {}) {
  if (!local && !url) return { redirects: {} };
  const target = new URL(local ? 'http://localhost:4174/' : url);
  if ((!local && target.protocol !== 'https:') || target.href !== target.origin + '/') {
    throw new Error('LATINVM_GESTION_URL debe ser el origen HTTPS de la gestión, sin ruta, usuario ni parámetros.');
  }
  return {
    home: renderHomeDoor({ studioAccess: true }),
    redirects: { '/gestion/': target.href, '/admin/': new URL('/admin/web', target).href },
  };
}
