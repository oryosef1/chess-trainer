// The node budgets by the device's measured speed (js/engine.js budget): the first pass over a game ('first') takes the same time a
// position as a short look on a slow and a medium device, and stops at FIRST_CAP on a fast one (docs/notes/2026-12-26-first-pass.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyseQuick } from '../js/sync.js';

const store = new Map([['engineMarks', '2'], ['engineKind', 'lite']]);
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
const engine = await import('../js/engine.js');
const at = nps => { store.set('enps2:lite', String(nps)); return { first: engine.budget('first'), quick: engine.budget('quick') }; };

test('the first pass: a slow and a medium device as before, a fast one capped', () => {
  assert.deepEqual(at(100000), { first: 80000, quick: 80000 }); // a slow device keeps the floor
  assert.deepEqual(at(1000000), { first: 350000, quick: 350000 });
  assert.deepEqual(at(5000000), { first: engine.FIRST_CAP, quick: 1750000 }); // the other short looks keep their budget
  assert.equal(engine.FIRST_CAP, 500000);
  store.delete('enps2:lite'); // not measured yet
  assert.equal(engine.budget('first'), 105000);
});

test('analyseQuick asks for the first-pass budget', async () => {
  const jobs = new Set(), g = { id: 't', color: 'w', san: ['e4', 'e5'], uci: ['e2e4', 'e7e5'], ev: [] };
  await analyseQuick(g, { search: async () => ({ b: null, l: [] }), budget: j => { jobs.add(j); return 1000; } });
  assert.deepEqual([...jobs], ['first']);
});
