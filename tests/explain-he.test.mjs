// Hebrew for what js/explain.js says (fixes B6): no sentence it can make is missing, and every Hebrew string keeps its placeholders.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { HE } = await import('../js/i18n-he.js');
const { HE_EXPLAIN } = await import('../js/i18n-he-explain.js');
const { mask } = await import('../js/i18n.js');
const { HE_FIXB } = await import('../js/i18n-he-fixb.js');
const { collect, loadGames, missing } = await import('../tools/explain_cover.mjs');
const { narrate, lessBest, pinLeft, explain } = await import('../js/explain.js');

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

test('a pin that my move gave up is told, and only then', () => {
  // a bishop on h5 pins the f7 pawn to the king on e8; after Bg4 the pawn takes the queen on e6
  const before = 'r3kr2/pp2bp1p/2n1Q3/3p3B/7q/8/P1P2PPP/3RR1K1 w q - 0 19', after = 'r3kr2/pp2bp1p/2n1Q3/3p4/6Bq/8/P1P2PPP/3RR1K1 b q - 1 19';
  assert.deepEqual(pinLeft(before, 'h5g4', after, 'f7e6'), { piece: 'b', from: 'h5', his: 'p', sq: 'f7', reply: 'fxe6' });
  assert.equal(pinLeft(before, 'h5g4', after, 'h4g4'), null);                       // the queen was never pinned
  const q = before.replace('3p3B', '3p1Q1B').replace('2n1Q3', '2n5');               // the bishop stays: another piece moved
  assert.equal(pinLeft(q, 'f5f6', q, 'f7f6'), null);
  // a pinned rook that moves along the pin line could always do it
  assert.equal(pinLeft('4k3/8/8/4r3/8/8/8/4R1K1 w - - 0 1', 'e1d1', '4k3/8/8/4r3/8/8/8/3R2K1 b - - 1 1', 'e5e4'), null);
  assert.equal(pinLeft('4k3/8/8/4r3/8/8/8/4R1K1 w - - 0 1', 'e1d1', '4k3/8/8/4r3/8/8/8/3R2K1 b - - 1 1', 'e5d5')?.sq, 'e5');
  const g = { startFen: before, color: 'w', san: ['Bg4'], uci: ['h5g4'], clk: [], tc: '0', ev: [{ l: [{ t: 'c', v: 533, pv: ['d1d5', 'a8d8'] }] }, { b: 'f7e6', l: [{ t: 'c', v: -1000, pv: ['f7e6', 'f2f3', 'f8f6', 'g4e6'] }] }] };
  const x = explain(g, { ply: 0, san: 'Bg4', uci: 'h5g4', best: 'd1d5', drop: 85, kind: 'hung' });
  assert.ok(x.lines.includes('Your bishop on h5 was pinning his pawn on f7 to his king.') && x.lines.includes('After Bg4 the pin is gone, so he can play fxe6.'), x.lines.join(' | '));
  for (const l of x.lines.filter(l => /\bpin/.test(l))) assert.ok(HE_EXPLAIN[mask(l).t], `no Hebrew for: ${mask(l).t}`); // the app's own lookup key
});
