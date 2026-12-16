// Lane R of docs/specs/2026-12-16-game-review.md: the pure helpers of the review screen (key moments, reviewed, graph points, eval text, the price of 1...d5;
// spec test 4, and test 4 of docs/specs/2026-12-16-your-book.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { winW } from '../js/core.js';
import { labelGame, keyMoments, mistakePlies, reviewState, graphPoints, evShow, priceOfD5, TABLE, LABEL_SYM, LABEL_COLOR, LABELS } from '../js/review.js';

const cp = w => w <= 0 ? -1000 : w >= 100 ? 1000 : Math.round(2 / 0.00368208 * Math.atanh((w - 50) / 50) * 1e6) / 1e6;
function mk({ san, wps, color = 'w' }) {
  const c = new Chess(), uci = [];
  for (const s of san) { const m = c.move(s); uci.push(m.from + m.to + (m.promotion || '')); }
  const ev = wps.map((w, i) => w === null ? null : { b: 'a1a1', l: [{ t: 'c', v: cp(w), pv: ['a1a1'] }] }); // the engine's move is never the played one: only a loss under 1 counts as best
  return { id: 'x', color, san, uci, clk: [], tc: '600', result: 'loss', ev };
}
// 1.e4 e5 2.Qh5 Nc6 3.Bc4 Nf6 4.Qxf7#: white's win% 50, 50, 50, 50, 50, 50 then the mate; black (Or) blunders with 3...Nf6 (50 -> 100 for white)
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
