import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';

test('only the entrance has a hinged door and its link still works without scripts', async () => {
  const { renderHomeDoor } = await import('../src/home-door.mjs');
  const html = renderHomeDoor();
  const [entrance, rest] = html.split('<section id="servicios"');
  assert.ok(rest);
  assert.match(entrance, /class="door-leaves" aria-hidden="true"/);
  assert.equal((entrance.match(/class="door-leaf door-leaf-(left|right)"/g) || []).length, 2);
  assert.match(entrance, /class="tour-entry-action" href="#servicios"/);
  assert.doesNotMatch(rest, /door-leaf|door-leaves/);
});

test('the main navigation follows the vertical section order', async () => {
  const { renderHomeDoor } = await import('../src/home-door.mjs');
  const html = renderHomeDoor();
  const nav = html.match(/<nav id="door-nav"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
  const destinations = Array.from(nav.matchAll(/href="#([^"]+)"/g), match => match[1]);
  assert.deepEqual(destinations.slice(0, 5), ['servicios', 'trabajos', 'galeria', 'cursos', 'inversion']);
  const sections = Array.from(html.matchAll(/<section id="([^"]+)"/g), match => match[1]);
  assert.deepEqual(sections.filter(id => destinations.slice(0, 5).includes(id)), destinations.slice(0, 5));
});

test('one services carousel has four ordered services and three original images per service', async () => {
  const { renderHomeDoor } = await import('../src/home-door.mjs');
  const html = renderHomeDoor();
  const section = html.match(/<section id="servicios"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(section, 'a single services section');
  assert.match(section, /data-service-track/);

  const slides = Array.from(section.matchAll(/<article id="([^"]+)"[^>]* data-service-slide\b[^>]*>([\s\S]*?)<\/article>/g));
  assert.deepEqual(slides.map(slide => slide[1]), ['podcast', 'estudio-4', 'fotografia', 'estudio-5']);
  for (const [, id, content] of slides) {
    const images = Array.from(content.matchAll(/data-photo-src="(\/assets\/[^"]+)"/g), match => match[1]);
    assert.equal(new Set(images).size, 3, id);
    assert.ok(images.every(path => !path.startsWith('/assets/studio-preview/')), id);
  }
  assert.match(slides[0][2], /Te entregamos el material en 4K y si lo necesitás, también editamos\./);
  assert.doesNotMatch(section, /\/assets\/home-brand\/claqueta\.webp/);
});

test('the home scrolls normally through the work ribbon and other sections', async () => {
  const { renderHomeDoor } = await import('../src/home-door.mjs');
  const html = renderHomeDoor();
  assert.equal(/data-tour-stage|data-tour-stop|tour-phone-device/.test(html), false);
  assert.match(html, /<ul\b[^>]*data-works-track\b/);
  assert.match(html, /<h2 id="tour-heading-club"[^>]*>Club de Creadores<\/h2>/);
});

test('Portfolio completo stays on the new site, mirrors the ribbon and never sends visitors to the previous portfolio', async () => {
  const { routes, render } = await import('../src/render.mjs');
  const { initialWorks } = await import('../src/home-tour-portfolio.mjs');
  const page = path => render(routes.find(route => route.path === path));
  const home = page('/');
  assert.ok(home.includes('href="/trabajos/">Portfolio completo'));
  const portfolio = page('/trabajos/');
  assert.ok(portfolio.includes('href="/#trabajos"'));
  const cards = html => [...html.matchAll(/class="tour-work-card" href="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(cards(portfolio), initialWorks().map(work => work.href));
  assert.deepEqual(cards(portfolio), cards(home));
  for (const route of routes.filter(r => r.path.startsWith('/trabajos/'))) {
    const html = render(route);
    assert.ok(html.includes('data-door-header'), route.path);
    assert.doesNotMatch(html, /https?:\/\/(?:www\.)?latinvm\.com\/trabajos\b/);
    if (route.path !== '/trabajos/') assert.ok(html.includes('href="/trabajos/"'), route.path);
  }
});

test('the investment link opens the single closing scene with studio and investment contacts', async () => {
  const { renderHomeDoor } = await import('../src/home-door.mjs');
  const { contact } = await import('../src/content.mjs');
  const html = renderHomeDoor();
  const ids = Array.from(html.matchAll(/<section id="([^"]+)"/g), match => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(ids.slice(-2), ['contacto', 'inversion']);
  assert.ok(!ids.includes('cierre'));
  const nav = html.match(/<nav\b[^>]*>[\s\S]*?<\/nav>/)?.[0] || '';
  assert.match(nav, /href="#inversion"/);

  const closing = html.match(/<section id="inversion"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(closing);
  assert.match(closing, /\bid="cierre"/, 'old bookmarks also reach the closing scene without JavaScript');
  const text = closing.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
  assert.match(text, /Estudio LatinVM/i);
  assert.match(text, /Invertí en LatinVM/i);
  assert.match(text, /Invertí en nuestro crecimiento con las siguientes modalidades:/);
  const modes = Array.from(closing.matchAll(/<li>([^<]+)<\/li>/g), match => match[1]);
  assert.deepEqual(modes, ['RENTA FIJA', 'RENTA MIXTA', 'CONCESIÓN']);
  assert.match(text, /Reconquista 617/);
  const urls = Array.from(closing.matchAll(/<a\b[^>]*\shref="(https?:[^"]+)"/g), match => new URL(match[1]));
  assert.ok(urls.some(url => url.href === contact.reserve), 'studio reservation');
  const map = urls.find(url => url.hostname === 'www.google.com' && url.pathname.startsWith('/maps/'));
  assert.match(map?.searchParams.get('query') || '', /Reconquista 617/);
  const inquiry = urls.find(url => url.origin + url.pathname === contact.wa);
  assert.match(inquiry?.searchParams.get('text') || '', /inver/i);
});

test('all generated internal destinations exist and local assets resolve', async () => {
  const { routes, render } = await import('../src/render.mjs');
  const known = new Set(routes.map(r => r.path));
  for (const route of routes) {
    const html = render(route);
    assert.equal((html.match(/<h1[ >]/g) || []).length, 1, route.path);
    assert.match(html, /name="robots" content="noindex,nofollow"/);
    for (const [, href] of html.matchAll(/<a[^>]*href="(\/[^"#?]*)(?:[?#][^"]*)?"/g)) {
      if (href.startsWith('/assets/')) continue;
      assert.ok(known.has(href), `${route.path} links to missing ${href}`);
    }
    for (const [, src] of html.matchAll(/(?:src|poster)="(\/assets\/[^"?]+)"/g)) {
      assert.ok((await stat(new URL(`../dist${src}`, import.meta.url))).isFile(), src);
    }
  }
});

test('every published page uses the current LatinVM layout and old bundles are absent', async () => {
  const { routes } = await import('../src/render.mjs');
  const dir = new URL('../dist/', import.meta.url);
  for (const page of [...routes.map(route => route.path.slice(1) + 'index.html'), '404.html']) {
    const html = await readFile(new URL(page, dir), 'utf8');
    assert.match(html, /data-door-header/, page);
    assert.match(html, /href="\/home-door\.css"/, page);
    assert.doesNotMatch(html, /site-header|home-experience|href="\/site\.css"/, page);
  }
  const files = await readdir(dir);
  assert.deepEqual(files.filter(file => /\.(css|js)$/.test(file)).sort(), ['home-door.css', 'home-door.js']);
  assert.ok(!files.includes('propuesta-3'));
});

test('old links resolve to existing pages and sections', async () => {
  const { routes, redirects, render } = await import('../src/render.mjs');
  const current = new Map(routes.map(route => [route.path, render(route)]));
  for (const [from, to] of Object.entries(redirects)) {
    assert.ok(!current.has(from), from);
    const [path, id] = to.split('#');
    assert.ok(current.has(path), to);
    if (id) assert.ok(current.get(path).includes('id="' + id + '"'), to);
  }
});

test('existing editorial source and noindex output are retained', async () => {
  const { services, courses, guides, projects } = await import('../src/content.mjs');
  assert.equal(services.length, 4);
  assert.equal(courses.length, 7);
  assert.equal(guides.length, 6);
  assert.equal(projects.length, 8);
  assert.match(await readFile(new URL('../dist/robots.txt', import.meta.url), 'utf8'), /Disallow: \//);
});
