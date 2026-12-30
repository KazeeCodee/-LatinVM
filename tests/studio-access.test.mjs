import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { studioAccess } from '../scripts/studio-access.mjs';
import { renderHomeDoor } from '../src/home-door.mjs';
import { contact } from '../src/content.mjs';
import { redirects, routes, render } from '../src/render.mjs';

test('la web sin gestión conserva sus reservas y no anuncia un portal sin configurar', () => {
  const studio = studioAccess();
  assert.deepEqual(studio.redirects, {});
  assert.equal(studio.home, undefined);
  for (const route of routes) assert.doesNotMatch(render(route), /href="\/gestion\//);
  assert.ok(renderHomeDoor().includes('href="' + contact.reserve + '"'));
});

test('Ingresar abre el portal desde el menú de todas las páginas públicas', () => {
  const { pages } = studioAccess({ url: 'https://gestion.example.org' });
  for (const path of [...routes.map(route => route.path + 'index.html'), '/404.html']) {
    const header = pages.get(path).match(/<nav id="door-nav"[^>]*>([\s\S]*?)<\/nav>/)[1];
    const links = [...header.matchAll(/<a\b[^>]*href="\/gestion\/"[^>]*>(.*?)<\/a>/g)];
    assert.equal(links.length, 1, path);
    assert.equal(links[0][1].replace(/<[^>]+>/g, ''), 'Ingresar', path);
  }
});

test('el Club y la dirección del editor llevan a la misma gestión con permisos distintos', async () => {
  const studio = studioAccess({ url: 'https://gestion.example.org' });
  assert.deepEqual(studio.redirects, {
    '/gestion/': 'https://gestion.example.org/',
    '/admin/': 'https://gestion.example.org/admin/web',
    '/planes/': 'https://gestion.example.org/planes',
  });
  assert.equal(redirects['/admin/'], undefined);
  const club = studio.home.match(/<section id="club"[\s\S]*?<\/section>/)[0];
  assert.match(club, /href="\/gestion\/">Acceso de miembros/);
  assert.ok(club.includes('href="' + contact.reserve + '"'));
  assert.doesNotMatch(studio.home, /href="\/admin/);
  const panel = await readFile(new URL('../src/admin/index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(panel, /\/gestion\/|studioflow/i);
});

test('solo el arranque conjunto puede apuntar a un servidor HTTP local', () => {
  const local = studioAccess({ local: true, url: 'https://example.org' });
  assert.equal(local.redirects['/gestion/'], 'http://localhost:4174/');
  for (const url of ['http://localhost:4174', 'javascript:alert(1)', 'https://user:pass@example.org',
    'https://example.org/admin', 'https://example.org/?token=test', 'https://example.org/#test']) {
    assert.throws(() => studioAccess({ url }));
  }
});
