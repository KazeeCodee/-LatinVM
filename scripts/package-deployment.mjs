import { build } from 'esbuild';
import { mkdtemp, mkdir, readFile, writeFile, cp } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { redirects } from '../src/render.mjs';
import { studioAccess } from './studio-access.mjs';

// Build an allowlisted deployment outside the checkout. No local data, tests,
// credentials or working files are included.
const root = resolve(import.meta.dirname, '..');
const studio = studioAccess({ url: process.env.LATINVM_GESTION_URL });
const parent = resolve(process.argv[2] || join(root, '../output/deployments'));
await mkdir(parent, {recursive:true});
const stage = await mkdtemp(join(parent, 'latinvm-'));
await cp(join(root, 'dist'), join(stage,'public'), {
  recursive: true, filter: path => !studio.home || path !== join(root, 'dist', 'admin'),
});
for (const [path, html] of studio.pages ?? []) {
  await writeFile(join(stage, 'public', path), html);
}
await build({
  entryPoints:[join(root, studio.home ? 'api/studio-catalog.mjs' : 'api/catalog.mjs')], outfile:join(stage, 'api/catalog.mjs'),
  define: studio.home ? { 'process.env.LATINVM_GESTION_URL': JSON.stringify(studio.redirects['/gestion/']) } : {},
  format:'esm', platform:'node', packages:'external', target:'node22', bundle:true,
});
const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
delete pkg.scripts;
await writeFile(join(stage, 'package.json'), JSON.stringify(pkg, null, 2));
await cp(join(root, 'package-lock.json'), join(stage, 'package-lock.json'));
await writeFile(join(stage, 'vercel.json'), JSON.stringify({
  framework: null,
  outputDirectory:'public',
  redirects: Object.entries({ ...redirects, ...studio.redirects, ...(studio.home ? { '/admin/index.html/': studio.redirects['/admin/'] } : {}) }).flatMap(([path, destination]) =>
    [path, path.slice(0, -1)].map(source => ({
      source: encodeURI(source), destination: encodeURI(destination), permanent: false,
    }))),
  headers:['/admin/:path*', '/admin/'].map(source => ({
    source,
    headers:[
      { key:'Cache-Control', value:'private, no-store' },
      { key:'X-Robots-Tag', value:'noindex, nofollow' },
      { key:'X-Content-Type-Options', value:'nosniff' },
      { key:'Referrer-Policy', value:'no-referrer' },
      { key:'Content-Security-Policy', value:"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' https: blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'" },
    ],
  })),
}, null, 2));
console.log(stage);
