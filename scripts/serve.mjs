import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, relative, resolve, sep } from 'node:path';
import { catalogHandler } from '../server/catalog.mjs';
import { localStore } from '../server/local-store.mjs';
import { redirects } from '../src/render.mjs';
import { studioAccess } from './studio-access.mjs';
import { publicCatalog } from '../server/studio-catalog.mjs';

const root = resolve(import.meta.dirname, '../dist');
const local = process.argv.includes('--gestion');
const studio = studioAccess({ local, url: process.env.LATINVM_GESTION_URL });
const destinations = { ...redirects, ...studio.redirects };
const catalog = studio.home ? publicCatalog(studio.redirects['/gestion/'])
  : catalogHandler(localStore(process.env.LATINVM_LOCAL_DATA || resolve(import.meta.dirname, '../.local-catalog')), { local: true });
const mime = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.mp4':'video/mp4','.ttf':'font/ttf','.woff2':'font/woff2','.json':'application/json'};
const server = createServer(async (req,res)=>{
  try {
    const requestUrl = new URL(req.url, 'http://127.0.0.1');
    const path = decodeURIComponent(requestUrl.pathname);
    if (path === '/api/catalog') return await catalog(req, res);
    if (studio.home && path.startsWith('/admin/')) return res.writeHead(303, { Location: studio.redirects['/admin/'] }).end();
    const key = path.endsWith('/') ? path : path + '/';
    const destination = destinations[key];
    if (key === '/planes/' && destination) {
      const selected = requestUrl.searchParams.get('tier');
      const target = new URL(destination);
      if (selected === 'base' || selected === 'full') target.searchParams.set('tier', selected);
      return res.writeHead(307, { Location: target.href }).end();
    }
    if (destination) return res.writeHead(307, { Location: encodeURI(destination) }).end();
    let file=resolve(root,`.${path}`);
    if(file!==root && !file.startsWith(root+sep)) {res.writeHead(403).end();return;}
    if((await stat(file)).isDirectory())file=join(file,'index.html');
    const page = studio.pages?.get('/' + relative(root, file).split(sep).join('/'));
    const buffer = page ? Buffer.from(page) : await readFile(file);
    const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    const headers={'Content-Type':mime[extname(file)] || 'application/octet-stream','Cache-Control':'no-store','Accept-Ranges':'bytes'};
    if(range){const start=Number(range[1]);const end=Math.min(buffer.length-1,range[2]?Number(range[2]):buffer.length-1);res.writeHead(206,{...headers,'Content-Range':`bytes ${start}-${end}/${buffer.length}`,'Content-Length':end-start+1});res.end(buffer.subarray(start,end+1));}
    else {res.writeHead(200,{...headers,'Content-Length':buffer.length});res.end(req.method==='HEAD'?undefined:buffer);}
  }catch {res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'}).end('No encontramos esta página.');}
}).listen(4173,'127.0.0.1',()=>{
  console.log('LatinVM local: http://127.0.0.1:4173/');
  if (!local) return;

  // The studio loads its own .env.local. Never pass it the catalog's secrets
  // or a database connection from another project in the parent shell.
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) =>
    !/^(LATINVM_|SUPABASE_|NEXT_PUBLIC_SUPABASE_|DATABASE_|REDIS_URL|CRON_SECRET|RESEND_|EMAIL_|APP_URL)/i.test(name)
  ));
  const child = spawn(process.execPath, ['scripts/dev-local.mjs'], {
    cwd: resolve(import.meta.dirname, '../studioflow'),
    stdio: 'inherit',
    env: { ...env, LATINVM_SITE_URL: 'http://127.0.0.1:4173/' },
  });
  child.once('exit', code => {
    process.exitCode = code ?? 1;
    server.close();
  });
  process.once('exit', () => child.kill());
  console.log('Gestión del estudio: http://127.0.0.1:4173/gestion/');
});
