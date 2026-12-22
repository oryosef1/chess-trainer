// The "+6 XP · why" toast has Hebrew for every reason addXP() is called with.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
globalThis.localStorage ||= { getItem: () => null, setItem: () => {} };
const { hasHebrew } = await import('../js/i18n.js');

test('every XP reason has Hebrew', () => {
  const dir = new URL('../js/', import.meta.url), why = new Set();
  for (const f of readdirSync(dir)) {
    if (f.startsWith('i18n') || !f.endsWith('.js')) continue;
    for (const m of readFileSync(new URL(f, dir), 'utf8').matchAll(/addXP\([^;]*?,\s*(.{0,120})/g))
      for (const q of m[1].split(');')[0].matchAll(/'([^']+)'|"([^"]+)"/g)) why.add(q[1] || q[2]);
  }
  assert.ok(why.size >= 15, `only ${why.size} reasons found`);
  assert.deepEqual([...why].filter(w => !hasHebrew(`+6 XP · ${w}`)), []);
});
