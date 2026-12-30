import { notFound, render, routes } from '../src/render.mjs';

// Keep the public link and the redirect in the same configuration.
export function studioAccess({ local = false, url } = {}) {
  if (!local && !url) return { redirects: {} };
  const target = new URL(local ? 'http://localhost:4174/' : url);
  if ((!local && target.protocol !== 'https:') || target.href !== target.origin + '/') {
    throw new Error('LATINVM_GESTION_URL debe ser el origen HTTPS de la gestión, sin ruta, usuario ni parámetros.');
  }
  const options = { studioAccess: true };
  const pages = new Map(routes.map(route => [route.path + 'index.html', render(route, options)]));
  pages.set('/404.html', notFound(options));
  return {
    pages,
    home: pages.get('/index.html'),
    redirects: {
      '/gestion/': target.href,
      '/admin/': new URL('/admin/web', target).href,
      '/planes/': new URL('/planes', target).href,
    },
  };
}
