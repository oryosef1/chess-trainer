// Hebrew for what js/explain.js says (fixes B6): no sentence it can make is missing, and every Hebrew string keeps its placeholders.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { HE } = await import('../js/i18n-he.js');
const { HE_EXPLAIN } = await import('../js/i18n-he-explain.js');
const { HE_FIXB } = await import('../js/i18n-he-fixb.js');
const { collect, loadGames, missing } = await import('../tools/explain_cover.mjs');
const { narrate, lessBest } = await import('../js/explain.js');

const { keepsPlaceholders, phHe, ph } = await import('./he-ph.mjs');

test('every Hebrew string has the same placeholders as its key', () => {
  for (const [name, M] of [['i18n-he-explain', HE_EXPLAIN], ['i18n-he-fixb', HE_FIXB]]) {
    const bad = Object.entries(M).filter(([k, v]) => !keepsPlaceholders(k, v)).map(([k, v]) => `${k} (${phHe(k)} vs ${ph(v)})`);
    assert.deepEqual(bad, [], `${name}: placeholders differ in ${bad.slice(0, 3).join(' | ')}`);
    for (const v of Object.values(M)) assert.ok(/[א-ת]/.test(v), `${name}: no Hebrew in ${v}`);
  }
});

test('every sentence explain.js makes on real games has Hebrew', () => {
  const games = loadGames(null).filter((_, i) => i % 14 === 0);   // about 30 games, every kind of mistake and every move 5th
  const map = collect(games, { step: 5 });
  assert.ok(map.size > 150, `only ${map.size} sentences found: is the test reading the games?`);
  const miss = missing(map).map(([k, ex]) => `${k}   e.g. ${ex}`);
  assert.deepEqual(miss, [], `${miss.length} sentences without Hebrew`);
});

test('the story of a refutation is one short sentence per step', () => {
  // 1.e4 e5 2.Qh5 Nc6 3.Bc4 Nf6?? 4.Qxf7#: after 3...Nf6, his queen takes f7 with mate
  const fen = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4';
  const N = narrate(fen, ['h5f7'], 'b');
  assert.ok(N.lines[0] === 'Here is what happens:' && N.lines.length >= 2 && N.lines.every(l => l.length < 90), N.lines.join(' | '));
});

test('a hint that hides the better move drops the whole story or none of it', () => {
  const x = { lines: ['A.', 'Here is what happens:', 'Qxf7 takes your pawn.', 'You play Kxf7.', 'In the end he wins a pawn.'], storyAt: 1, storyLen: 3 };
  assert.deepEqual(lessBest(x, 'Kxf7'), ['A.', 'In the end he wins a pawn.']);
  assert.deepEqual(lessBest(x, 'Nf3'), x.lines);
});
