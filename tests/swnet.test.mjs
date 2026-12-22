// sw.js networkFirst: the page and the code come from the network, but a copy kept here beats a server error.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
function worker({ status, kept }) {
  const put = [];
  const cache = { put: r => put.push(r), match: async () => kept };
  const net = status ? async () => ({ status, ok: status < 400, clone() { return this; } }) : async () => { throw new Error('offline'); };
  const self = { addEventListener() {} };
  const run = new Function('self', 'caches', 'fetch', 'location', `${src}\nreturn networkFirst;`)(self, { open: async () => cache }, net, { origin: '' });
  return { run, put };
}

test('a good answer is used and kept', async () => {
  const w = worker({ status: 200, kept: 'old' });
  assert.equal((await w.run('js/app.js')).status, 200);
  assert.equal(w.put.length, 1);
});

test('a server error gives way to the kept copy, and is never kept', async () => {
  for (const status of [500, 503, 429]) {
    const w = worker({ status, kept: 'old' });
    assert.equal(await w.run('js/app.js'), 'old');
    assert.equal(w.put.length, 0);
  }
  assert.equal((await worker({ status: 503 }).run('js/app.js')).status, 503); // nothing kept: the page sees the error
  assert.equal((await worker({ status: 404, kept: 'old' }).run('js/gone.js')).status, 404); // a file that is gone is gone
});

test('no network: the kept copy', async () => {
  assert.equal(await worker({ kept: 'old' }).run('js/app.js'), 'old');
});
