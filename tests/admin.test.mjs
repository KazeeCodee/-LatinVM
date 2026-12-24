import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { localStore } from '../server/local-store.mjs';
import { catalogHandler } from '../server/catalog.mjs';
import { makeSecret } from '../server/auth.mjs';
import { validLocation, validateCatalog } from '../src/catalog.mjs';
import { renderBoardPhotos } from '../src/home-tour-boards.mjs';
import { renderWorkCards } from '../src/home-tour-portfolio.mjs';

test('Public renderers escape editor text, enforce safe links and retain the 11-photo board', () => {
  for (const input of ['javascript:alert(1)', '//evil.test', '/\\evil.test', 'https://x@y.org', 'data:image/png,AA']) {
    assert.equal(validLocation(input), false);
    assert.equal(validLocation(input, true), false);
  }
  assert.throws(() => validateCatalog({ photos: [], works: [{title:'a',image:'/assets/x.jpg',href:'',category:''}] }));
  const photo = { title: 'A "test" <script>', image: '/assets/one.webp', href: 'https://latinvm.com/?test=1&color=2' };
  const few = renderBoardPhotos([photo]);
  assert.doesNotMatch(few, /tour-board-more|<script>/);
  const many = renderBoardPhotos(Array(15).fill(photo));
  assert.equal(many.match(/<img /g).length, 11);
  assert.match(many, /data-gallery-open="11"/);
  assert.match(many, /&quot;test&quot; &lt;script&gt;/);
  assert.doesNotMatch(renderWorkCards([{...photo,category:'<bad>'}]), /<bad>|<script>/);
});

test('Access, same-origin editing, image upload, publication and simultaneous edits', async t => {
  const folder = await mkdtemp(join(tmpdir(), 'latinvm-test-'));
  const secret = await makeSecret('test-local-password');
  const server = createServer(catalogHandler(localStore(folder), { local: true, secret }));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await rm(folder, { recursive: true, force: true });
  });
  const origin = 'http://127.0.0.1:' + server.address().port;
  const api = origin + '/api/catalog';
  const initial = await (await fetch(api)).json();
  assert.equal(initial.photos.length, 25);
  assert.equal(initial.works.length, 10);
  validateCatalog(initial);
  let cookie = '';
  const post = (action, content, headers = {}) => fetch(api + '?action=' + action, {
    method:'POST', headers:{ cookie, origin, 'X-LatinVM-Editor':'1', ...headers },
    body: Buffer.isBuffer(content) ? content : JSON.stringify(content),
  });
  assert.equal((await fetch(api + '?action=edit')).status, 401);
  assert.equal((await post('publish', initial)).status, 401);
  assert.equal((await post('upload', {})).status, 401);
  assert.equal((await post('login', {password:'wrong'})).status, 401);
  const login = await post('login', {password:'test-local-password'});
  assert.equal(login.status, 200);
  assert.match(login.headers.get('set-cookie'), /HttpOnly; SameSite=Strict/);
  cookie = login.headers.get('set-cookie').split(';')[0];
  assert.equal((await post('publish', initial, {cookie:cookie + 'tamper'})).status, 401);
  assert.equal((await post('publish', initial, {origin:'https://example.org'})).status, 403);
  assert.equal((await post('publish', initial, {'X-LatinVM-Editor':''})).status, 403);
  assert.equal((await post('publish', {...initial, photos:[{title:'Bad',image:'javascript:alert()'}]})).status, 400);
  assert.equal((await post('upload', Buffer.from('<html>'))).status, 400);
  const upload = await post('upload', await readFile('assets/social-sin-pauta.jpg'));
  assert.equal(upload.status, 201);
  const file = await upload.json();
  assert.match(file.image, /^\/api\/catalog\?image=[a-f0-9]{64}\.webp$/);
  const response = await fetch(origin + file.image);
  assert.equal(response.headers.get('content-type'), 'image/webp');
  assert.equal(Buffer.from(await response.arrayBuffer()).toString('ascii', 8, 12), 'WEBP');
  const content = { ...initial, photos:[{...file, title:'Photo', href:'https://latinvm.com/'}], works: initial.works.slice().reverse() };
  const saving = await Promise.all([post('publish', content),post('publish', content)]);
  assert.deepEqual(saving.map(r => r.status).sort(), [200,409]);
  const current = await (await fetch(api)).json();
  assert.deepEqual(current, await localStore(folder).read());
  assert.deepEqual(current.photos, content.photos);
  assert.deepEqual(current.works, content.works);
  assert.equal((await post('publish', initial)).status, 409);
  assert.equal((await post('publish', {...initial,revision:current.revision})).status, 200);
  assert.match((await post('logout', {})).headers.get('set-cookie'), /Max-Age=0/);
});
