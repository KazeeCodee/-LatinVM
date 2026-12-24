import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

export function localStore(root) {
  const filename = join(root, 'catalog.json');
  let queue = Promise.resolve();
  async function read(path) {
    try { return await readFile(path); }
    catch (error) { if (error.code !== 'ENOENT') throw error; return null; }
  }
  return {
    async read() {
      const data = await read(filename);
      return data ? JSON.parse(data.toString()) : null;
    },
    async write(content, expected) {
      const commit = queue.then(async () => {
        if (((await this.read())?.revision ?? 'initial') !== expected) return null;
        await mkdir(root, { recursive: true });
        const next = { ...content, revision: randomUUID() };
        const temporary = filename + '.' + next.revision;
        await writeFile(temporary, JSON.stringify(next));
        await rename(temporary, filename);
        return next;
      });
      queue = commit.catch(() => {});
      return commit;
    },
    async readImage(name) { return read(join(root, name)); },
    async writeImage(name, bytes) {
      await mkdir(root, { recursive: true });
      await writeFile(join(root, name), bytes);
    },
  };
}
