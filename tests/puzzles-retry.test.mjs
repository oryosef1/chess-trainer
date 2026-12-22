// A puzzle file which did not come is asked again by the next screen: one failed request must not leave every puzzle page empty until a reload.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('a failed load of the puzzles is tried again', async () => {
  const PZ = await import('../js/puzzles.js');
  const real = globalThis.fetch;
  let asked = 0;
  globalThis.fetch = async () => {
    if (++asked === 1) throw new TypeError('Failed to fetch');
    if (asked === 2) return { ok: false, status: 503, text: async () => '' };
    return { ok: true, text: async () => readFileSync(new URL('../data/puzzles.json', import.meta.url), 'utf8') };
  };
  try {
    await assert.rejects(PZ.load(), /Failed to fetch/);
    await assert.rejects(PZ.load(), /503/);
    assert.ok((await PZ.load()).length > 1000);
    assert.equal(asked, 3);
  } finally { globalThis.fetch = real; }
});

test('the page which cannot load the puzzles says so, in Hebrew too', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const line = 'Could not load the puzzles. Check the connection and try again.';
  assert.ok(app.includes(line));
  assert.ok(readFileSync(new URL('../js/i18n-he-sync.js', import.meta.url), 'utf8').includes(`'${line}': '`));
});
