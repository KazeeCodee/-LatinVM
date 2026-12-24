import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { publicCatalog } from "../server/studio-catalog.mjs";

test("el sitio conectado solo lee el catálogo y nunca reenvía credenciales o escrituras", async t => {
  const calls = [];
  const origin = async handler => {
    const server = createServer(handler).listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => server.close());
    return "http://127.0.0.1:" + server.address().port;
  };
  const data = { photos: [], works: [], revision: "test" };
  const management = await origin((req, res) => {
    calls.push([req.url, req.method, req.headers.cookie, req.headers.authorization]);
    res.end(JSON.stringify({ ...data, updated_by: "private" }));
  });
  const web = await origin(publicCatalog(management));
  const url = web + "/api/catalog";
  const response = await fetch(url, { headers: { Cookie: "site=session", Authorization: "Bearer test" } });
  assert.deepEqual(await response.json(), data);
  assert.equal((await fetch(url + "?action=edit")).status, 404);
  assert.equal((await fetch(url + "?action=publish", { method: "POST" })).status, 405);
  assert.deepEqual(calls, [["/api/catalog", "GET", undefined, undefined]]);
});
