import { mkdir, writeFile, readFile, cp, rm } from 'node:fs/promises';
import { resolve, join, sep } from 'node:path';
import { build, transform } from 'esbuild';
import { routes, render, notFound } from '../src/render.mjs';
const root = resolve(import.meta.dirname, '..');
const dist = join(root, 'dist');
if (!dist.startsWith(root + sep) || dist !== join(root, 'dist')) throw new Error('Invalid output directory');
await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(join(root, 'assets'), join(dist, 'assets'), { recursive: true });
await mkdir(join(dist, 'admin'), { recursive: true });
await cp(join(root, 'src/admin/index.html'), join(dist, 'admin/index.html'));
await cp(join(root, 'src/admin/panel.css'), join(dist, 'admin/panel.css'));
await build({
  entryPoints: [join(root, 'src/admin/panel.mjs')],
  outfile: join(dist, 'admin/panel.js'),
  bundle: true, format: 'esm', target: 'es2022', minify: true,
});
for (const route of routes) {
  const directory = join(dist, route.path);
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, 'index.html'), render(route));
}
const sheets = [
  'home-door', 'home-brands', 'home-tour-portfolio', 'home-tour-gallery',
  'home-tour-end', 'home-tour-learning', 'home-tour-plans', 'home-tour-boards', 'home-tour-entry',
  'home-tour-services', 'reading',
];
const css = await Promise.all(sheets.map(sheet => readFile(join(root, 'src', sheet + '.css'), 'utf8')));
const doorCSS = await transform(css.join('\n'), { loader: 'css', minify: true, target: 'es2022' });
await writeFile(join(dist, 'home-door.css'), doorCSS.code);
await build({
  entryPoints: [join(root, 'src/home-door-client.mjs')],
  outfile: join(dist, 'home-door.js'),
  bundle: true,
  format: 'esm',
  target: 'es2022',
  minify: true,
});
await writeFile(join(dist,'robots.txt'),'User-agent: *\nDisallow: /\n');
await writeFile(join(dist, '404.html'), notFound());
console.log('LatinVM rebuilt:', routes.length, 'pages + admin.');
