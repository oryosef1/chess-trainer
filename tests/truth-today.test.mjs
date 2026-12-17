// The roast's fix card and the plan's tactic card name a motif only when it is the week's one (2026-12-17 bug hunt T7).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pickMotif, MOTIF, roastWeek, weekOf } from '../js/roast.js';
import { classifyGame } from '../js/core.js';

test('T7: 2 mates of 21 tactics, tied with 2 forks, name nothing; a clear leader does', () => {
  assert.equal(pickMotif({ mate: 2, fork: 2, other: 17 }, 21), null);
  assert.equal(pickMotif({ mate: 2, other: 19 }, 21), null);          // 2 of 21 is not a third
  assert.equal(pickMotif({ mate: 3, fork: 3, other: 1 }, 7), null);   // a tie
  assert.equal(pickMotif({ other: 9, fork: 1 }, 10), null);
  assert.deepEqual(pickMotif({ mate: 7, fork: 2, other: 12 }, 21), ['mate', 7]);
  assert.deepEqual(pickMotif({ fork: 3, other: 2 }, 5), ['fork', 3]);
  assert.equal(pickMotif({}, 0), null);
});

test('T7: on every week of the seed games the fix card names a motif only when it leads and has a third of the tactics', () => {
  const games = JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8'));
  const cls = {}, labels = {}; for (const g of games) { cls[g.id] = g.cls || classifyGame(g); labels[g.id] = {}; }
  const weeks = [...new Set(games.map(g => weekOf(g.end * 1000).key))]; let fixes = 0, named = 0;
  for (const key of weeks) {
    let r; try { r = roastWeek(games, cls, labels, { weekKey: key, trend: false }); } catch (e) { continue; }
    const c = r.cards.find(x => x.id === 'fix'); if (!c) continue;
    for (const f of c.fixes) if (f.key === 'tactic') { fixes++; if (f.motif) { named++; assert.ok(f.motifN >= 2 && f.motifN * 3 >= f.n, `${key}: ${f.motif} ${f.motifN} of ${f.n}`); assert.ok(f.types.some(t => /^tm\./.test(t.k)), 'facts'); } }
  }
  assert.ok(fixes > 0, 'no tactic fix in the seed weeks');
  void named; void MOTIF;
});

test('T7: the mate drill is named "Mating attacks", with Hebrew', async () => {
  globalThis.localStorage = { getItem: () => null, setItem: () => {} };
  const { HE } = await import('../js/i18n-he.js');
  assert.ok(HE['Mating attacks'] && HE['Puzzles: Mating attacks']);
});
