// Lane R of docs/specs/2026-12-16-game-review.md: the pure helpers of the review screen (key moments, reviewed, graph points, eval text, the price of 1...d5;
// spec test 4, and test 4 of docs/specs/2026-12-16-your-book.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { winW } from '../js/core.js';
import { labelGame, keyMoments, mistakePlies, reviewState, graphPoints, evShow, priceOfD5, TABLE, LABEL_SYM, LABEL_COLOR, LABELS } from '../js/review.js';
import * as R from '../js/review.js';

const cp = w => w <= 0 ? -1000 : w >= 100 ? 1000 : Math.round(2 / 0.00368208 * Math.atanh((w - 50) / 50) * 1e6) / 1e6;
function mk({ san, wps, color = 'w' }) {
  const c = new Chess(), uci = [];
  for (const s of san) { const m = c.move(s); uci.push(m.from + m.to + (m.promotion || '')); }
  const ev = wps.map((w, i) => w === null ? null : { b: 'a1a1', l: [{ t: 'c', v: cp(w), pv: ['a1a1'] }] }); // the engine's move is never the played one: only a loss under 1 counts as best
  return { id: 'x', color, san, uci, clk: [], tc: '600', result: 'loss', ev };
}
// 1.e4 e5 2.Qh5 Nc6 3.Bc4 Nf6 4.Qxf7#: white's win% 50, 50, 50, 50, 50, 50 then the mate; black (the player) blunders with 3...Nf6 (50 -> 100 for white)
const G = (color = 'b') => mk({ san: ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7#'], wps: [50, 50, 50, 50, 50, 50, 99.9, null], color });

test('key moments and mistake plies are his own, in move order', () => {
  const g = G(), L = labelGame(g);
  const own = L.filter(e => e.color === 'b' && e.label), mp = mistakePlies(g, L);
  assert.ok(mp.every(p => p % 2 === 1), 'only Black plies');
  assert.deepEqual(keyMoments(g, L).map(e => e.ply), keyMoments(g, L).map(e => e.ply).slice().sort((a, b) => a - b));
  assert.ok(own.length >= 3 && mp.includes(5), 'the blunder 3...Nf6 is a mistake ply: ' + JSON.stringify(mp));
});

test('reviewed: only after every own Mistake, Miss and Blunder was shown; a game with none after the summary', () => {
  const g = G(), L = labelGame(g), mp = mistakePlies(g, L);
  assert.ok(mp.length >= 1);
  assert.equal(reviewState(g, L, {}).done, false);
  assert.equal(reviewState(g, L, { sum: true }).done, false, 'the summary alone does not count when there are mistakes');
  const part = { seen: mp.slice(0, mp.length - 1) };
  assert.equal(reviewState(g, L, part).done, false, 'one short is not reviewed');
  assert.equal(reviewState(g, L, { seen: mp }).done, true);
  assert.equal(reviewState(g, L, { seen: [...mp, 1, 3] }).done, true, 'other plies do not matter');
  // a clean game: the summary is enough
  const clean = mk({ san: ['e4', 'e5', 'Nf3', 'Nc6'], wps: [50, 50, 50, 50, 50], color: 'w' }), LC = labelGame(clean);
  assert.deepEqual(mistakePlies(clean, LC), []);
  assert.equal(reviewState(clean, LC, {}).done, false); assert.equal(reviewState(clean, LC, { sum: true }).done, true);
});

test('reviewed is checked again after a re-label', () => {
  const g = G(), before = labelGame(g), seen = mistakePlies(g, before);
  assert.equal(reviewState(g, before, { seen }).done, true);
  // a deeper check finds one more mistake of his (ply 3: Nc6 drops to 20% for him): the shown plies no longer cover it
  const g2 = mk({ san: ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7#'], wps: [50, 50, 50, 20, 50, 50, 99.9, null], color: 'b' });
  const after = labelGame(g2), need = mistakePlies(g2, after);
  assert.ok(need.length > seen.length, JSON.stringify([seen, need]));
  assert.equal(reviewState(g2, after, { seen }).done, false);
  assert.equal(reviewState(g2, after, { seen: need }).done, true);
});

// labels made by hand (he is White): { ply, color, label, loss, wb, wa }, wb and wa the mover's chances before and after
const lab = (ply, label, wb, wa) => ({ ply, color: ply % 2 ? 'b' : 'w', label, loss: Math.max(0, wb - wa), wb, wa });
const HAND = [
  lab(0, 'best', 50, 50), lab(1, 'best', 50, 50),
  lab(2, 'great', 55, 56), lab(3, 'mistake', 44, 30),
  lab(4, 'miss', 70, 55),      // he had 56 before the slip, 70 before his move: kept (loss 15)
  lab(5, 'blunder', 45, 10),
  lab(6, 'blunder', 90, 40),   // loss 50
  lab(7, 'mistake', 60, 45),
  lab(8, 'mistake', 55, 35),   // loss 20
  lab(9, 'mistake', 65, 50),
  lab(10, 'miss', 50, 38),     // 35 before the slip: not lost (loss 12)
  lab(11, 'miss', 62, 60),
  lab(12, 'miss', 40, 26),     // 38 before the slip, 40 before his move: not lost
  lab(13, 'miss', 74, 62),
  lab(14, 'miss', 38, 20),     // 26 before the slip (what 12 left him): lost, left out
  lab(15, 'miss', 80, 70),
  lab(16, 'miss', 29, 12),     // 29 before his own move: lost, left out
];
const lined = (ls, skip = -1) => ({ color: 'w', ev: ls.map((x, i) => ({ l: i === skip ? [] : [{ t: 'c', v: 0, pv: ['a2a3'] }] })) });
test('a Miss in a game he had already lost (under the lost band before his move or before the slip) is left out', () => {
  const g = lined(HAND);
  assert.equal(R.LOST_W, 30);
  assert.deepEqual(HAND.filter(e => R.lostMiss(e, HAND)).map(e => e.ply), [14, 16]);
  assert.equal(R.lostMiss(HAND[6], HAND), false, 'only a Miss is ever left out');
  assert.deepEqual(keyMoments(g, HAND).map(e => e.ply), [2, 4, 6, 8, 10, 12], 'in move order, the Great move kept, the lost Misses gone');
  assert.deepEqual(mistakePlies(g, HAND), [4, 6, 8, 10, 12]);
  assert.equal(reviewState(g, HAND, { seen: [4, 6, 8, 10, 12] }).done, true, 'reviewed without the lost Misses');
});
test('a won game thrown away is asked about, however lost it looked before the slip that handed it to him', () => {
  // made up: 12% before the opponent's slip, 87% before his move, 17% after it; with three smaller mistakes of his own
  const L = [lab(0, 'blunder', 60, 40), lab(1, 'good', 60, 62), lab(2, 'mistake', 55, 40), lab(3, 'good', 60, 62), lab(4, 'mistake', 45, 32),
    lab(5, 'blunder', 88, 13), lab(6, 'miss', 87, 17), lab(7, 'good', 83, 83)].map((e, i) => ({ ...e, color: i % 2 ? 'b' : 'w' }));
  const g = lined(L);
  assert.equal(R.lostMiss(L[6], L), false, 'he stood clearly better just before his move');
  assert.ok(R.mistakePlies(g, L).includes(6));
  assert.equal(R.keyOrder(g, L).top[0].ply, 6, 'the biggest drop comes first');
  assert.equal(R.keyOrder(g, L).top.length, 3, 'still three');
  // under level before his move and lost before the slip: left out as before
  const low = [{ ply: 0, color: 'b', label: 'good', wb: 90, wa: 90 }, { ...lab(1, 'miss', 49, 20), color: 'w' }];
  assert.equal(R.lostMiss(low[1], low), true);
});
test('key moments: the 3 biggest drops first, then the rest in move order; Fix my mistakes retries the 1 or 2 biggest', () => {
  const g = lined(HAND), o = R.keyOrder(g, HAND);
  assert.deepEqual(o.top.map(e => e.ply), [6, 8, 4], 'the 3 biggest drops, largest first');
  assert.deepEqual(o.rest.map(e => e.ply), [2, 10, 12], 'then the rest in move order');
  assert.deepEqual(R.fixMoments(g, HAND).map(e => e.ply), [6, 8], 'the 2 biggest');
  assert.deepEqual(R.fixMoments(lined(HAND, 6), HAND).map(e => e.ply), [8, 4], "a position without the engine's line is not retried");
  const one = HAND.slice(0, 7).map(e => e.ply === 4 ? { ...e, label: 'best' } : e);
  assert.deepEqual(R.fixMoments(lined(one), one).map(e => e.ply), [6], 'one mistake: one retry');
  assert.deepEqual(R.fixMoments(lined(HAND.slice(0, 3)), HAND.slice(0, 3)), [], 'none: nothing to retry');
});

test('the graph has a point for every position, and the eval text says +, M and the result', () => {
  const g = G(), wp = graphPoints(g);
  assert.equal(wp.length, g.san.length + 1);
  assert.ok(Math.abs(wp[0] - 50) < 0.01 && wp[6] > 95);
  assert.equal(wp[7], 100, 'checkmate for White at the end');
  assert.equal(evShow(g, 7).text, '1-0'); assert.equal(evShow(g, 7).w, 100);
  assert.match(evShow(g, 6).text, /^\+\d+\.\d$/);
  const m = { ev: [{ l: [{ t: 'm', v: -3, pv: ['a2a3'] }] }], san: [], uci: [] };
  assert.equal(evShow(m, 0).text, '-M3'); assert.equal(evShow(m, 0).w, winW(-10000));
  assert.equal(evShow({ ev: [undefined], san: [], uci: [] }, 0), null);
});

test('the table rows, symbols and colours are complete', () => {
  assert.equal(TABLE.length, 10);
  for (const l of LABELS) { assert.ok(LABEL_SYM[l] && LABEL_COLOR[l], l); }
});

test('the price of 1...d5: percentages of points, 60 days, hidden under 10 games', () => {
  const now = Date.UTC(2026, 11, 16), day = 86400;
  const g = (i, san, color, score, ago = 3) => ({ id: 'g' + i, color, san, end: now / 1000 - ago * day, score });
  const games = [];
  for (let i = 0; i < 12; i++) games.push(g(i, ['e4', 'd5'], 'b', i < 4 ? 1 : i < 6 ? 0.5 : 0));        // 4 wins, 2 draws, 6 losses
  for (let i = 0; i < 8; i++) games.push(g(100 + i, ['e4', 'c6'], 'b', i < 5 ? 1 : 0));                    // 5 of 8
  games.push(g(200, ['e4', 'd5'], 'b', 1, 90));                                                           // too old
  games.push(g(300, ['e4', 'd5'], 'w', 1));                                                               // White: not counted
  const r = priceOfD5(games, x => x.score, now);
  assert.deepEqual(r, { n: 12, p: Math.round(100 * 5 / 12), n2: 8, p2: Math.round(100 * 5 / 8) });
  assert.equal(priceOfD5(games.slice(4), x => x.score, now), null, 'under 10 games with 1.e4 d5: hidden');
  assert.equal(priceOfD5(games.filter(x => x.san[1] === 'd5'), x => x.score, now), null, 'no other Black game: hidden');
});

const BACKUP = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
test('real data: the price line equals an independent recount', { skip: !BACKUP && 'CT_BACKUP not set' }, async () => {
  const j = JSON.parse(readFileSync(BACKUP, 'utf8')), games = (j.games || j.data?.games || []).filter(x => x.san && x.end);
  const { classifyGame } = await import('../js/core.js');
  const sc = x => classifyGame(x).score, now = Date.now();
  const mine = games.filter(x => x.color === 'b' && now - x.end * 1000 < 60 * 86400000);
  const d5 = mine.filter(x => x.san[0] === 'e4' && x.san[1] === 'd5'), rest = mine.filter(x => !(x.san[0] === 'e4' && x.san[1] === 'd5'));
  const r = priceOfD5(games, sc, now);
  if (d5.length < 10) return assert.equal(r, null);
  const pts = xs => Math.round(100 * xs.map(sc).reduce((a, b) => a + b, 0) / xs.length);
  assert.deepEqual(r, { n: d5.length, p: pts(d5), n2: rest.length, p2: pts(rest) });
});

// (the rule changed: the retry moments were his inaccuracies and worse, whatever the position)
test('the review takes him to his mistakes, misses and blunders, not to an inaccuracy or one from a lost position, and does not wait for those', () => {
  const L = [lab(0, 'mistake', 45, 30), lab(1, 'mistake', 70, 55), lab(2, 'blunder', 19, 2), lab(3, 'best', 98, 98), lab(4, 'inaccuracy', 60, 52),
    lab(5, 'best', 48, 48), lab(6, 'blunder', 20, 1)];
  const g = lined(L);
  assert.deepEqual(R.stopPlies(g, L), [0, 6], 'his own only; 20% is not yet lost, 19% is; no inaccuracy');
  assert.deepEqual(R.fixMoments(g, L).map(e => e.ply), [6, 0]);
  assert.deepEqual(keyMoments(g, L).map(e => e.ply), [0, 2, 6], 'the lost blunder stays in the list, to open by hand');
  assert.equal(reviewState(g, L, { seen: [0, 6] }).done, true);
  assert.equal(reviewState(g, L, { seen: [0] }).done, false);
});
