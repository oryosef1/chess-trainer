// Skill ratings and insights (docs/specs/2026-12-18-skills.md), acceptance tests 1-8: js/skills.js (pure) and the windows of js/stats.js.
// Always: hand-made fixtures, and both seeds (data/games-seed.json, data/games-seed-bi-p.json) with the facts tools/reclassify_seeds.mjs keeps on
// them. With CT_BACKUP: the private save (the seed and his backup, deduplicated as stats.test does) replayed day by day.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { fensOf, isEndgame, classifyGame, resultScore } from '../js/core.js';
import { labelGame, sigOf } from '../js/review.js';
import { lineOk } from '../js/pv.js';
import { keyIndex, findSame, addKey } from '../js/sync.js';
import { plan, START_PACE } from '../js/plan.js';
import * as SK from '../js/skills.js';
import * as SX from '../js/stats.js';
import { insightText, insightKeys, SAMPLE } from '../js/skilltext.js';
import { V as VJS } from '../js/version.js'; // the one version (bumped at each release); tests compare to it, never to a literal

const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const OR = read('../data/games-seed.json'), BINI = read('../data/games-seed-bi-p.json');
// the seed as the spec read it on Dec 13: the rapid games up to its newest (the seed has since taken in blitz games and the days after: tests/seed-bini.test.mjs)
const BINI_D13 = BINI.filter(g => parseInt(g.tc, 10) >= 600 && g.end <= 1797170984);
const BACKUP = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
const DAY = 864e5, at = (m, d, h = 12) => new Date(2026, m, d, h).getTime();
const near = (x, y, e = 1e-9) => Math.abs(x - y) <= e;

/* ---------- a fixture game: its moves, its analysis from win% (White's view), clocks ---------- */
const cp = w => Math.round(Math.log(w / (100 - w)) / 0.00368208);
function fx({ san, wps, color = 'w', clk = null, result = 'win', term = '', tc = '600', startFen = null, extra = {} }) {
  const c = new Chess(startFen || undefined), uci = [];
  for (const s of san) { const m = c.move(s); uci.push(m.from + m.to + (m.promotion || '')); }
  const ev = wps.map(w => (w == null ? null : { b: 'h2h3', l: [{ t: 'c', v: cp(w), pv: ['h2h3', 'h7h6', 'g2g3', 'g7g6', 'f2f3', 'f7f6'] }] }));
  return { id: 'fx' + Math.random(), end: Math.round(at(11, 10) / 1000), tc, color, result, term, opp: 'x', myElo: 1500, oppElo: 1500, san, uci, clk: clk || san.map((_, i) => 600 - i), ev, ...(startFen ? { startFen } : {}), ...extra };
}
// a label entry as labelGame makes it (the lens rules read color, ply, loss, wb, wa, label)
const lab = (ply, color, loss, wb = 50, label = 'good') => ({ ply, color, label, loss, wb, wa: wb - loss });
const SAN26 = ['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nc3', 'Nc6'];
const ev0 = { events: [] };
const evt = (ply, kind, drop, o = {}) => ({ ply, kind, drop, wb: 60, wa: 60 - drop, sev: drop >= 15 ? 'blunder' : 'mistake', oppJustBlundered: false, ...o });

test('1. the lenses: each takes exactly its plies; decided positions are skipped; the costliest ply is the largest loss of the lens', () => {
  const g = fx({ san: SAN26, wps: Array(27).fill(50) });
  // his moves are the even plies (White); losses on his and the opponent's moves inside and outside the first 10 moves
  const L = SAN26.map((_, i) => lab(i, i % 2 ? 'b' : 'w', 0));
  L[4] = lab(4, 'w', 3); L[6] = lab(6, 'w', 6); L[18] = lab(18, 'w', 2); L[20] = lab(20, 'w', 30); L[5] = lab(5, 'b', 1.5);
  L[8] = lab(8, 'w', 40, 98); L[8].wa = 95;   // decided: won before and after (wb > 97, wa > 90)
  L[10] = lab(10, 'w', 4, 4);                // decided: lost already (wb < 5)
  const f = SK.skillFacts(g, L, ev0, ev0);
  assert.deepEqual(f.o, [11, 1.5, 6]);      // plies 0-19 only (not ply 20), the decided ones skipped; his costliest: ply 6
  // the event lenses: the sum of the drops of their kinds; 'missed' right after his blunder is no skill's
  const mine = { events: [evt(3, 'tactic', 12), evt(7, 'missed', 9), evt(9, 'missed', 20, { oppJustBlundered: true }), evt(11, 'hung', 16), evt(13, 'ignored', 10), evt(15, 'miscount', 8), evt(17, 'trade', 9), evt(19, 'deep', 11), evt(21, 'slip', 30), evt(23, 'endgame', 14)] };
  const opp = { events: [evt(4, 'tactic', 5), evt(6, 'deep', 25), evt(8, 'trade', 3)] };
  const h = SK.skillFacts(g, L, mine, opp);
  assert.deepEqual([h.t, h.h, h.c, h.p], [[21, 5, 3], [26, 0, 11], [17, 3, 17], [11, 25, 19]]);
  // the time lens: moves with under min(120, base/5) s after them; a loss on time counts 50
  const clk = SAN26.map((_, i) => (i >= 20 ? 100 : 500)), gt = fx({ san: SAN26, wps: Array(27).fill(50), clk, result: 'timeout', term: 'x won on time' });
  const Lt = SAN26.map((_, i) => lab(i, i % 2 ? 'b' : 'w', i === 20 ? 7 : i === 21 ? 2 : i === 4 ? 9 : 0));
  assert.deepEqual(SK.skillFacts(gt, Lt, ev0, ev0).m, [57, 2, 20]);
  assert.equal(SK.skillFacts({ ...gt, clk: SAN26.map(() => null) }, Lt, ev0, ev0).m, null); // no clocks, no Time lens
  // the endgame lens: endgame positions only, and 3 or more non-decided moves from each side
  const EG = '4k3/7r/8/8/8/8/R7/4K3 w - - 0 1', egSan = ['Ra3', 'Rh6', 'Ra4', 'Rh5', 'Ra5', 'Rh4', 'Ra6'];
  const ge = fx({ san: egSan, wps: Array(8).fill(50), startFen: EG });
  const Le = egSan.map((_, i) => lab(i, i % 2 ? 'b' : 'w', i === 2 ? 6 : i === 1 ? 2 : 1));
  assert.deepEqual(SK.skillFacts(ge, Le, ev0, ev0).e, [9, 4, 2]);
  assert.equal(SK.skillFacts(ge, Le.slice(0, 5), ev0, ev0).e, null); // his opponent made only 2 endgame moves
});

test('1. duels: the 2-point even band, and the 5 (openings, endgames) and 8 (event lenses, time) minimums', () => {
  const d = (lens, v) => SK.duelOf({ [lens]: v }, Object.keys(SK.SKILLS).find(k => SK.SKILLS[k].lens === lens));
  assert.equal(d('o', [4.9, 1, 0]), null); assert.equal(d('o', [5, 0, 0]).s, 0); assert.equal(d('e', [1, 4.9, 0]), null); assert.equal(d('e', [1, 5, 0]).s, 1);
  for (const lens of ['t', 'h', 'c', 'p', 'm']) { assert.equal(d(lens, [7.9, 0, 0]), null, lens); assert.equal(d(lens, [8, 0, 0]).s, 0, lens); }
  assert.equal(d('x', [0.5, 0.2, 0]).s, 0.5); // All moves: no minimum
  assert.equal(d('t', [10, 8, 0]).s, 0.5); assert.equal(d('t', [10, 12, 0]).s, 0.5); assert.equal(d('t', [10.1, 8, 0]).s, 0); assert.equal(d('t', [8, 10.1, 0]).s, 1);
  assert.equal(d('t', null), null);
});

/* ---------- both sides alike ---------- */
const other = c => (c === 'w' ? 'b' : 'w');
// the same game for his opponent: the other colour and the result the other way round (a loss on time stays one)
function flip(g) {
  const s = resultScore(g.result), timed = SK.lostOnTime(g, true) || SK.lostOnTime(g, false);
  const result = s === 0.5 ? g.result : s === 1 ? (timed ? 'timeout' : 'resigned') : 'win';
  return { ...g, color: other(g.color), result, term: timed ? 'won on time' : g.term, myElo: g.oppElo, oppElo: g.myElo };
}
const PAIRS = ['x', 'o', 't', 'h', 'c', 'p', 'e', 'm'];
test('2. both sides alike: on both seeds, the facts of the flipped game are the facts with every pair swapped', () => {
  let n = 0;
  for (const g of [...OR, ...BINI]) {
    if (!g.ev || !g.ev.length) continue;
    const f = g.skf, F = SK.factsOfGame(flip(g));
    for (const k of PAIRS) {
      if (f[k] == null) { assert.equal(F[k], null, `${g.id} ${k}`); continue; }
      assert.deepEqual([F[k][0], F[k][1]], [f[k][1], f[k][0]], `${g.id} ${k}`);
    }
    assert.deepEqual(F.w, [f.w[1], f.w[0], 1 - f.w[2]], g.id); assert.equal(F.ok, f.ok, g.id); n++;
  }
  assert.ok(n > 400, 'games ' + n);
});
test('2. both sides alike: a miss right after the other side\'s blunder (oppJustBlundered) is in no Tactics loss, his or, on the flipped game, the opponent\'s', () => {
  // a seed game where his opponent missed a win right after the player's own blunder: the opponent's Tactics loss leaves that event out
  const r1 = x => Math.round(x * 10) / 10, tac = e => e.kind === 'tactic' || (e.kind === 'missed' && !e.oppJustBlundered);
  const g = OR.find(x => classifyGame({ ...x, color: other(x.color) }).events.some(e => e.kind === 'missed' && e.oppJustBlundered && e.drop >= 8));
  assert.ok(g, 'a game with such a miss');
  const oev = classifyGame({ ...g, color: other(g.color) }).events, miss = oev.filter(e => e.kind === 'missed' && e.oppJustBlundered);
  assert.equal(g.skf.t[1], r1(oev.filter(tac).reduce((a, e) => a + e.drop, 0)));
  assert.notEqual(g.skf.t[1], r1(oev.filter(e => tac(e) || e.kind === 'missed').reduce((a, e) => a + e.drop, 0)));
  // flipped, the same moves are his: the same events, flagged the same, out of his Tactics loss
  const F = SK.factsOfGame(flip(g)), mine = classifyGame(flip(g)).events;
  for (const e of miss) assert.ok(mine.some(x => x.ply === e.ply && x.kind === 'missed' && x.oppJustBlundered), 'ply ' + e.ply);
  assert.equal(F.t[0], g.skf.t[1]); assert.equal(F.t[1], g.skf.t[0]);
});
test('2. R: on every game pvOk accepts, every lens event of both sides has a readable line after it; a short line after one side\'s event leaves the game out for both', () => {
  let n = 0, ev = 0;
  for (const g of [...OR, ...BINI]) {
    if (!g.ev || !g.skf || !g.skf.ok) continue;
    const fens = fensOf(g), both = [...classifyGame(g).events, ...classifyGame({ ...g, color: other(g.color) }).events].filter(SK.inLens);
    for (const e of both) { const a = g.ev[e.ply + 1]; assert.ok(a === null || lineOk(fens[e.ply + 1], a.l[0]), `${g.id} ${e.ply}`); ev++; }
    n++;
  }
  assert.ok(n > 400 && ev > 1000, `${n} games, ${ev} events`);
  // a game whose opponent's event (only) has a 2-ply line after it, the game not ending there: left out of every row, his and the opponent's
  const g = OR.find(x => { const o = classifyGame({ ...x, color: other(x.color) }).events.filter(SK.inLens); return x.skf.ok && o.length && classifyGame(x).events.filter(SK.inLens).length; });
  const oe = classifyGame({ ...g, color: other(g.color) }).events.find(SK.inLens), ev2 = g.ev.slice();
  ev2[oe.ply + 1] = { ...ev2[oe.ply + 1], l: [{ ...ev2[oe.ply + 1].l[0], pv: ev2[oe.ply + 1].l[0].pv.slice(0, 2) }, ...ev2[oe.ply + 1].l.slice(1)] };
  const short = { ...g, ev: ev2 }, fs = SK.factsOfGame(short);
  assert.equal(fs.ok, false);
  const t = g.end * 1000 + 1, w = SK.skillsAt([short], () => fs, { at: t, DAYS: 28 });
  assert.equal(w.recheck, 1); assert.equal(w.n, 0); for (const id of SK.TRACK) assert.equal(w.rows[id].n, 0, id); assert.equal(w.conv.n, 0);
  assert.equal(SK.skillsAt([g], () => g.skf, { at: t, DAYS: 28 }).n, 1);
});

test('3. endgameFen equals isEndgame on every ply of both seeds', () => {
  let n = 0;
  for (const g of [...OR, ...BINI]) for (const f of fensOf(g)) { assert.equal(SK.endgameFen(f), isEndgame(new Chess(f)), f); n++; }
  assert.ok(n > 20000, 'plies ' + n);
});

/* ---------- skillsAt on hand-worked fixtures ---------- */
// games with only an endgame duel: s 1 (he lost less), 0 (more), 0.5 (even); d = his rating minus his opponent's
const eg = (id, t, s, d = 0) => ({ g: { id, end: Math.round(t / 1000), ev: [1], myElo: 1500 + d, oppElo: 1500, color: 'w' }, f: { ok: true, sig: '', e: s === 1 ? [0, 10, 1] : s === 0 ? [10, 0, 1] : [5, 5, 1], w: [0, 0, 0.5] } });
const run = list => ({ games: list.map(x => x.g), fo: g => (list.find(x => x.g === g) || {}).f || null });
test('4. skillsAt: one 28-day window for every skill, the gap with its anchor, the words at z = ±2 with 15 duels, Converting a rate', () => {
  const T = at(11, 15, 13), list = [eg('in', T - 28 * DAY + 1000, 0), eg('edge', T - 28 * DAY, 0), eg('late', T, 0), eg('new', T - 1000, 1)];
  const { games, fo } = run(list), r = SK.skillsAt(games, fo, { at: T, DAYS: 28 });
  assert.equal(r.n, 2); assert.equal(r.rows.endgames.n, 2); assert.equal(r.rows.openings.n, 0); assert.deepEqual([r.rows.endgames.w, r.rows.endgames.l], [1, 1]);
  // the formula: p = (points + 1) / (n + 2), D = 400 log10(p / (1 - p)) - mean(myElo - oppElo), SE = 400 / (ln 10 sqrt(p(1 - p)n))
  const L = [...Array(12)].map((_, i) => ({ s: i < 3 ? 1 : i < 5 ? 0.5 : 0, d: 40 })), G = SK.gapOf(L), p = (3 + 1 + 1) / 14;
  assert.ok(near(G.D, 400 * Math.log10(p / (1 - p)) - 40)); assert.ok(near(G.se, 400 / (Math.LN10 * Math.sqrt(p * (1 - p) * 12)))); assert.ok(near(G.z, G.D / G.se));
  // the anchor: the same record against stronger opponents reads higher
  assert.ok(SK.gapOf(L.map(x => ({ ...x, d: -100 }))).D > SK.gapOf(L).D + 139);
  // the words: under 15 duels "few", else by z at -2 and +2
  for (let n = 10; n <= 40; n++) for (let k = 0; k <= n; k++) {
    const x = SK.gapOf([...Array(n)].map((_, i) => ({ s: i < k ? 1 : 0, d: 0 })));
    assert.equal(x.word, n < 15 ? 'few' : x.z <= -2 ? 'below' : x.z >= 2 ? 'above' : 'level', `${k}/${n}`);
  }
  const lo = SK.gapOf([...Array(20)].map((_, i) => ({ s: i < 4 ? 1 : 0, d: 0 }))), hi = SK.gapOf([...Array(20)].map((_, i) => ({ s: i < 5 ? 1 : 0, d: 0 })));
  assert.ok(lo.z <= -2 && lo.word === 'below' && hi.z > -2 && hi.word === 'level', `${lo.z} ${hi.z}`); // the switch between 4 and 5 wins of 20 (z -2.29, -1.95)
  assert.equal(SK.gapOf([...Array(14)].map(() => ({ s: 0, d: 0 }))).word, 'few');
  // a run of lost duels lowers D, a run of won ones raises it
  const base = [...Array(20)].map((_, i) => ({ s: i % 2, d: 0 })), D0 = SK.gapOf(base).D;
  assert.ok(SK.gapOf([...base, ...Array(6).fill({ s: 0, d: 0 })]).D < D0 && SK.gapOf([...base, ...Array(6).fill({ s: 1, d: 0 })]).D > D0);
  // Converting: a plain rate of his games at 80%+ twice, no gap
  const cv = [['a', 1], ['b', 0.5], ['c', 0], ['d', 1]].map(([id, s], i) => ({ g: { id, end: Math.round((T - (i + 1) * DAY) / 1000), ev: [1], myElo: 1500, oppElo: 1500 }, f: { ok: true, w: [1, 0, s], q: s < 1 ? ['tactic', 7] : null } }));
  const cr = SK.skillsAt(cv.map(x => x.g), g => cv.find(x => x.g === g).f, { at: T, DAYS: 28 });
  assert.deepEqual({ n: cr.conv.n, won: cr.conv.won, drew: cr.conv.drew, lost: cr.conv.lost, thrown: cr.conv.thrown.length }, { n: 4, won: 2, drew: 1, lost: 1, thrown: 2 });
  assert.equal(cr.rows.converting, undefined); assert.equal('D' in cr.conv, false);
  // voided (fair play): a game against a closed account is left out of Converting and of every duel
  assert.equal(SK.skillsAt(cv.map(x => x.g), g => cv.find(x => x.g === g).f, { at: T, DAYS: 28, voided: new Set(['a']) }).conv.won, 1);
  const vd = SK.skillsAt(games, fo, { at: T, DAYS: 28, voided: new Set(['new']) });
  assert.deepEqual([vd.n, vd.rows.endgames.n, vd.rows.endgames.w], [1, 1, 0]);
  const vs = SX.skillsNow({ games, skf: Object.fromEntries(list.map(x => [x.g.id, x.f])), voided: new Set(['new']), now: T });
  assert.deepEqual([vs.rows.endgames.n, vs.total], [1, 3]);
});

/* ---------- the weekly pick ---------- */
// a run of endgame duels in month m (10 November, 11 December), `per` games a day from day `from` to day `to`, lost when lose(day, k) says so
function days(m, from, to, per, lose) { const out = []; for (let d = from; d <= to; d++) for (let k = 0; k < per; k++) out.push(eg(`d${m}-${d}-${k}`, at(m, d, 8 + k), lose(d, k) ? 0 : 1)); return out; }
const pickWeek = (list, now, saved = null) => { const { games, fo } = run(list); return SX.skillWeek({ games, skf: Object.fromEntries(list.map(x => [x.g.id, x.f])), voided: new Set(), now }, saved); };
test('5. the weekly pick: only at the week change, with games up to the week end; z <= -2 then and <= -1.5 at the week end before', () => {
  // even until Nov 21 (one of two lost a day), then every one lost: z -1.8 at the Nov 29 week end, crossing -2 on Monday Nov 30
  const list = [...days(10, 1, 30, 2, (d, k) => (d < 22 ? k === 0 : true)), ...days(11, 1, 6, 2, () => true)];
  const zAt = t => { const { games, fo } = run(list); const r = SK.skillsAt(games, fo, { at: t, DAYS: 28 }).rows.endgames; return r.n >= 15 ? r.z : null; };
  const sun29 = new Date(2026, 10, 29).getTime(), sun22 = new Date(2026, 10, 22).getTime(), wed2 = new Date(2026, 11, 2, 12).getTime(), sun6 = new Date(2026, 11, 6).getTime();
  assert.ok(zAt(sun22) > -1.5, 'Nov 22: ' + zAt(sun22)); assert.ok(zAt(sun29) <= -1.5 && zAt(sun29) > -2, 'Nov 29: ' + zAt(sun29)); assert.ok(zAt(wed2) <= -2, 'Dec 2: ' + zAt(wed2));
  let saved = null; const seen = [];
  for (let t = new Date(2026, 10, 15, 9).getTime(); t <= new Date(2026, 11, 8, 9).getTime(); t += DAY) {
    const sw = pickWeek(list, t, saved), sunday = new Date(t).getDay() === 0;
    if (saved && !sunday) assert.equal(sw, saved, 'changed on ' + new Date(t).toDateString()); // nothing recomputes it mid-week
    saved = sw; seen.push([new Date(t).toDateString(), sw.pick]);
  }
  // z <= -2 on Wednesday Dec 2: not picked then; picked from Sunday Dec 6, as it was <= -1.5 at the week end before (Nov 29)
  assert.equal(seen.find(x => x[0] === new Date(wed2).toDateString())[1], null);
  assert.equal(seen.find(x => x[0] === new Date(sun6 + 9 * 3600e3).toDateString())[1], zAt(sun6) <= -2 ? 'endgames' : null);
  assert.ok(zAt(sun6) <= -2);
  // a steep fall in one week (even until Nov 28, then 3 lost a day): z <= -2 at Dec 6 but not <= -1.5 at Nov 29: not picked
  const steep = [...days(10, 1, 28, 2, (d, k) => k === 0), ...days(10, 29, 30, 3, () => true), ...days(11, 1, 5, 3, () => true)], { games, fo } = run(steep);
  const c = SK.skillsAt(games, fo, { at: sun6, DAYS: 28 }), p = SK.skillsAt(games, fo, { at: sun29, DAYS: 28 });
  assert.ok(c.rows.endgames.z <= -2 && p.rows.endgames.z > -1.5, `${c.rows.endgames.z} ${p.rows.endgames.z}`); assert.equal(SK.weeklyPick(c, p).pick, null);
  assert.equal(pickWeek(steep, sun6 + 9 * 3600e3).pick, null);
});

const realSave = withBackup => {
  const games = OR.map(g => ({ ...g })), idx = keyIndex(games);
  if (withBackup) for (const g of JSON.parse(readFileSync(BACKUP, 'utf8')).games) { if (g.pending || games.some(x => x.id === g.id) || findSame(idx, g)) continue; addKey(idx, g); games.push(g); }
  const skf = {}; for (const g of games) skf[g.id] = g.skf && SK.factsFresh(g.skf, g.skfv, g) ? g.skf : SK.factsOfGame(g);
  return { games: games.sort((a, b) => b.end - a.end), skf, voided: new Set() };
};
test('5. the weekly replay: the owner\'s games day by day from Nov 17 to Dec 15, the pick and the insights change only on Sundays; no pick', { skip: !BACKUP && 'CT_BACKUP not set' }, () => {
  const s = realSave(true); let saved = null, changes = 0;
  for (let t = new Date(2026, 10, 17, 21).getTime(); t <= new Date(2026, 11, 15, 21).getTime(); t += DAY) {
    const save = { ...s, games: s.games.filter(g => g.end * 1000 < t), now: t }, sw = SX.skillWeek(save, saved);
    if (sw !== saved) { assert.equal(new Date(t).getDay() === 0 || !saved, true, new Date(t).toDateString()); changes++; }
    assert.equal(sw.pick, null, new Date(t).toDateString()); saved = sw;
  }
  assert.equal(changes, 5); // the first day, then Nov 22, Nov 29, Dec 6, Dec 13
  assert.deepEqual(saved.insights.map(x => x.key), ['thrown.tac']); assert.equal(saved.week, '2026-12-13');
});
test('5. the second seed: the pick changes at most once a week; Openings from Nov 29, Positional play by Dec 13', () => {
  const games = BINI_D13.slice().sort((a, b) => b.end - a.end), skf = Object.fromEntries(games.map(g => [g.id, g.skf]));
  let saved = null; const by = {};
  for (let t = new Date(2026, 10, 1, 21).getTime(); t <= new Date(2026, 11, 15, 21).getTime(); t += DAY) {
    const sw = SX.skillWeek({ games: games.filter(g => g.end * 1000 < t), skf, voided: new Set(), now: t }, saved);
    if (saved && sw.week === saved.week) assert.equal(sw, saved);
    by[sw.week] = sw.pick; saved = sw;
  }
  assert.equal(by['2026-11-22'], null); assert.equal(by['2026-11-29'], 'openings'); assert.equal(by['2026-12-13'], 'positional');
  // the spec had Positional play from Dec 6; with CLSV 6 and the repaired lines Openings stays lower at the Dec 6 week end (z -3.6 against -3.5)
  assert.equal(by['2026-12-06'], 'openings');
});

/* ---------- the numbers the spec quotes (updated where the data changed since) ---------- */
test('the spec\'s numbers: owner (every row at his level, Time use lowest at -74 ±49) and second profile (All moves -100 ±38, Openings and Positional play below)', { skip: !BACKUP && 'CT_BACKUP not set' }, () => {
  const s = realSave(true), r = SX.skillsNow({ ...s, now: at(11, 15, 13) });
  for (const id of SK.TRACK) assert.equal(r.rows[id].word, 'level', id);
  const t = r.rows.time; assert.deepEqual([Math.round(t.D), Math.round(t.se), t.n], [-74, 49, 52]); // the spec: -74 ±49, 52 duels
  assert.ok(SK.TRACK.every(id => r.rows[id].z >= t.z), 'Time use is the lowest');
  // the spec read 80 of 100 (drew 4): 2 backup games are now left out by R (a short line after an event, not repaired yet)
  assert.deepEqual([r.conv.won, r.conv.n, r.conv.drew, r.recheck], [79, 99, 4, 2]);
  assert.equal(r.rating, 1710); assert.equal(Math.round(r.rating + t.D), 1636); // "plays like 1636"
  const all = r.rows.all; assert.ok(Math.abs(all.D + 11) <= 3 && Math.abs(all.se - 23) <= 1, `${all.D} ${all.se}`); // the spec: -11 ±23
});
test('the spec\'s numbers for the second seed (last 28 days)', () => {
  const games = BINI_D13.slice().sort((a, b) => b.end - a.end), skf = Object.fromEntries(games.map(g => [g.id, g.skf]));
  const r = SX.skillsNow({ games, skf, voided: new Set(), now: games[0].end * 1000 + 1 }), R = id => [Math.round(r.rows[id].D), +r.rows[id].z.toFixed(1)];
  assert.deepEqual(R('all'), [-100, -2.6]); assert.deepEqual(R('openings'), [-149, -3.8]);
  assert.deepEqual(R('positional'), [-149, -3.6]); // the spec: -154, z -3.7 (CLSV 6 and the repaired lines)
  for (const id of ['all', 'openings', 'positional']) assert.equal(r.rows[id].word, 'below', id);
});

test('the whole seed (his blitz as well, to the 18th) gives every row a number, with the same rules', () => {
  assert.equal(BINI_D13.length, 237);
  const games = BINI.slice().sort((a, b) => b.end - a.end), skf = Object.fromEntries(games.map(g => [g.id, g.skf]));
  const r = SX.skillsNow({ games, skf, voided: new Set(), now: games[0].end * 1000 + 1 });
  for (const id of ['all', 'openings', 'positional']) assert.ok(Number.isFinite(r.rows[id].D) && Number.isFinite(r.rows[id].z), id);
});

/* ---------- insights ---------- */
const T0 = new Date(2026, 11, 13).getTime(), P0 = new Date(2026, 11, 6).getTime();
const ins = (list, o = {}) => { const { games, fo } = run(list); return SK.insights({ games, factsOf: fo, at: T0, prevAt: P0, DAYS: 28, HALF: 14, pick: { pick: null }, ...o }); };
const G = (id, dayBack, f, o = {}) => ({ g: { id, end: Math.round((T0 - dayBack * DAY - 3600e3) / 1000), ev: [1], myElo: 1500, oppElo: 1500, color: 'w', tc: '600', ...o }, f: { ok: true, w: [0, 0, 1], ...f } });
test('6. thrown wins: 6 or more, one class 2/3 of them', () => {
  const th = (n, tac) => [...Array(n)].map((_, i) => G('t' + i, i + 1, { w: [1, 0, 0], q: [i < tac ? 'hung' : 'slip', 3] }));
  assert.deepEqual(ins(th(6, 4)).map(x => [x.key, x.params]), [['thrown.tac', { a: 4, n: 6, b: 2 }]]);
  assert.deepEqual(ins(th(6, 2)).map(x => [x.key, x.params]), [['thrown.quiet', { a: 4, n: 6, b: 2 }]]);
  assert.deepEqual(ins(th(6, 3)), []); assert.deepEqual(ins(th(5, 5)), []);
  assert.deepEqual(ins([...th(6, 4), G('won', 1, { w: [1, 0, 1], q: null })]).map(x => x.params.n), [6]); // a won game is no thrown win
});
test('6. the clock: 100+ low-clock moves, blunders from 4+ games, 2 at most from one, 1.5x the other moves\' rate', () => {
  // k = [low-clock moves, their blunders, other moves, their blunders]
  const ck = ks => ks.map((k, i) => G('c' + i, i + 1, { k }));
  const base = [[25, 2, 200, 4], [25, 2, 200, 4], [25, 2, 200, 4], [25, 2, 200, 4]]; // 8 of 100 against 16 of 800: 4x
  assert.deepEqual(ins(ck(base)).map(x => [x.key, x.params]), [['clock.min', { x: 4, n: 8, m: 100, k: 4, r: 2 }]]);
  assert.deepEqual(ins(ck([...base.slice(0, 3), [24, 2, 200, 4]])), []);                  // 99 moves
  assert.deepEqual(ins(ck([[25, 8, 200, 4], [25, 2, 200, 4], [25, 2, 200, 4], [25, 0, 200, 4]])), []); // blunders from 3 games
  // one game holds most of them: 8 there count 2 (capped rate 7 of 100 against 3.5 of 100: fires); 12 then 1, 1, 1 (capped 5): no
  assert.equal(ins(ck([[25, 8, 200, 4], [25, 2, 200, 4], [25, 2, 200, 4], [25, 1, 200, 4]])).length, 1);
  assert.deepEqual(ins(ck([[25, 12, 200, 7], [25, 1, 200, 7], [25, 1, 200, 7], [25, 1, 200, 7]])), []);
  // just under 1.5x: 6 of 100 against 32 of 800 (4 per 100); just at it: 6 of 100 against 4 per 100... 1.5x
  assert.deepEqual(ins(ck([[25, 2, 200, 10], [25, 2, 200, 10], [25, 1, 200, 10], [25, 1, 200, 11]])), []); // 6/100 vs 41/800: 1.17x
  assert.equal(ins(ck([[25, 2, 200, 8], [25, 2, 200, 8], [25, 1, 200, 8], [25, 1, 200, 8]]))[0].params.x, 1.5);
  // a blitz game in the window: "with little time"
  assert.equal(ins([...ck(base), G('bl', 2, { k: [0, 0, 1, 0] }, { tc: '180' })])[0].key, 'clock.low');
});
test('6. the book: 10+ games that met a learned card, he left first in 60%+; games that met none and trees switched on under 30 days ago are ignored', () => {
  const w = { from: T0 - 28 * DAY, to: T0, onBy: T0 - 30 * DAY }, gm = (n, left, met = true, back = 2) => [...Array(n)].map((_, i) => ({ end: Math.round((T0 - back * DAY) / 1000), met, left: i < left, move: 4 }));
  const tree = (games, on = T0 - 40 * DAY) => [{ key: 'dragon', on, games }];
  const b = trees => ins([], { book: SK.bookFacts(trees, w) });
  assert.deepEqual(b(tree(gm(10, 6))).map(x => [x.key, x.params]), [['book.dragon', { k: 6, n: 10, mv: 4 }]]);
  assert.deepEqual(b(tree(gm(10, 5))), []); assert.deepEqual(b(tree(gm(9, 9))), []);
  assert.deepEqual(b(tree([...gm(9, 9), ...gm(5, 0, false)])), []);          // games that met no learned card do not count
  assert.deepEqual(b(tree(gm(10, 6), T0 - 29 * DAY)), []);                     // switched on 29 days before the week end
  assert.deepEqual(b(tree([...gm(9, 9), ...gm(1, 1, true, 29)])), []);          // a game older than the 4 weeks
});
test('6. fell / rose, low / high, colour: their thresholds', () => {
  // colour: All moves as White against as Black, 100+ apart at z 2+
  const col = (wWin, bWin) => [...Array(20)].map((_, i) => G('w' + i, i + 1, { x: i < wWin ? [5, 10, 1] : [10, 5, 1] }, { color: 'w' })).concat([...Array(20)].map((_, i) => G('b' + i, i + 1, { x: i < bWin ? [5, 10, 1] : [10, 5, 1] }, { color: 'b' })));
  const c1 = ins(col(14, 5)).find(x => x.id === 'color'); assert.ok(c1 && c1.key === 'color.ba', JSON.stringify(c1)); // Black below, White above
  assert.equal(ins(col(11, 9)).find(x => x.id === 'color'), undefined);
  // low: the week's pick; high: z >= 2.5 at both week ends
  const rows = z => ({ rows: Object.fromEntries(SK.TRACK.map(id => [id, { n: 20, z: id === 'tactics' ? z : 0, D: z * 40, se: 40 }])) });
  assert.deepEqual(ins([], { pick: { pick: 'tactics' }, cur: rows(-2.2), prev: rows(-1.6) }).map(x => [x.key, x.params]), [['low.tactics', { d: 88, se: 40, n: 20 }]]);
  assert.deepEqual(ins([], { cur: rows(2.6), prev: rows(2.5) }).map(x => x.key), ['high.tactics']);
  assert.deepEqual(ins([], { cur: rows(2.6), prev: rows(2.4) }), []);
  // fell: the last 14 days against the 14 before, 100+ apart at z 2.5+, at this week end and the one before. Tactics duels 2 a day for 6 weeks:
  // `good` of 20 won before the last 3 weeks, `bad` of 20 in them
  const prof = (good, bad) => { const out = []; for (let d = 42; d >= 1; d--) for (let k = 0; k < 2; k++) { const i = d * 2 + k; out.push(G(`f${d}-${k}`, d - 0.5 + k * 0.1, { t: (i % 20) < (d <= 21 ? bad : good) ? [0, 10, 1] : [10, 0, 1] })); } return out; };
  assert.deepEqual(ins(prof(16, 3)).map(x => [x.key, x.params]), [['fell.tactics.ba', { a: 280, b: 23 }]]); // 280 below in the last 2 weeks, 23 above before
  assert.deepEqual(ins(prof(14, 4)), []);
  assert.deepEqual(ins(prof(3, 16)).map(x => x.key), ['rose.tactics.ab']);
});
test('6. every placeholder comes from its facts, and computing again gives the same sentence', () => {
  for (const key of insightKeys()) {
    const s = insightText({ key, params: SAMPLE });
    assert.ok(s.length > 20, key);
    const nums = (s.match(/\d+(?:\.\d+)?/g) || []).map(Number).filter(n => n !== 4 && n !== 2 && n !== 100 && n !== 1); // the windows (4 weeks, 2 weeks) and "per 100" are words of the rule
    for (const n of nums) assert.ok(Object.values(SAMPLE).includes(n) || /1\.e4|1\.d4/.test(s), `${key}: ${n}`);
  }
  const list = [...Array(8)].map((_, i) => G('t' + i, i + 1, { w: [1, 0, 0], q: ['tactic', 3] }));
  assert.deepEqual(ins(list).map(insightText), ins(list).map(insightText));
});

/* ---------- the plan's entry ---------- */
test('7. skillEntry: only a pick with material, first and never a must-do; none for a focus spot of the skill, All moves or Converting', () => {
  const e = SK.skillEntry('calculation', ['punish', 'slip'], { swap: true });
  assert.deepEqual(e, { id: 'skill', kind: 'swap', n: 5, first: true, act: 'skill', skill: 'calculation', task: 'swap', block: 'calc' }); assert.equal(e.must, undefined);
  assert.equal(SK.skillEntry('calculation', [], {}), null);                              // no material
  assert.equal(SK.skillEntry('calculation', [], { calc: true }).kind, 'calc');            // the second task of the column
  assert.equal(SK.skillEntry('calculation', ['miscount'], { swap: true }), null);         // a focus spot is that skill: tagged instead
  assert.equal(SK.skillEntry('openings', ['op:dragon:e4 c5'], { cards: true }), null);
  assert.equal(SK.skillEntry('threats', ['ignored'], { thrpos: true }), null);
  for (const id of ['all', 'converting', null, 'nope']) assert.equal(SK.skillEntry(id, [], { cards: true, tactic: true, rush: true }), null);
  // the pace kind is the one its task's screen starts (js/app.js: drill 'puzzle', focusMoments 'position', Is it safe? 'bc', Count the swap 'swap',
  // long lines 'calc', a lesson 'lesson', his endgames 'endgame', Puzzle Rush 'puzzle'), and the minutes at the starting pace are the spec's
  const want = { openings: ['card', 20, 7], tactics: ['puzzle', 10, 13], threats: ['position', 5, 8], calculation: ['swap', 5, 5], positional: ['lesson', 1, 25], endgames: ['endgame', 2, 30], time: ['puzzle', 3, 4] };
  for (const [id, [kind, n, min]] of Object.entries(want)) {
    const o = SK.ENTRY[id][0], p = plan({ hours: 5, queues: {}, skill: { ...SK.skillEntry(id, [], { [o.task]: true }), label: 'x' } }), b = p.blocks.find(x => x.id === o.block), en = b.entries.find(x => x.id === 'skill');
    assert.deepEqual([o.kind, o.n], [kind, n], id); assert.equal(Math.round(n * START_PACE[kind] / 60), min, id);
    assert.ok(en.planned >= 1 && en.first && !en.must, id); // (two of his endgames ask 30 minutes; the Endgames block holds 20, so one is planned)
  }
  assert.deepEqual([SK.ENTRY.threats[1].kind, SK.ENTRY.threats[1].n, SK.ENTRY.threats[2].kind, SK.ENTRY.threats[2].n, SK.ENTRY.calculation[1].kind, SK.ENTRY.calculation[1].n], ['rc', 5, 'bc', 10, 'calc', 2]); // (Check his reply sits after the focus moments and before Is it safe?)
  // in the plan: first in its block (after the review of the last loss), funded after the must-dos, never on the 30-minute day
  const skill = { ...SK.skillEntry('threats', [], { thrpos: true }), label: 'x' };
  const q = { games: [{ id: 'loss', kind: 'review', n: 1, first: true }, { id: 'games', kind: 'review', n: 12 }] };
  const p = plan({ hours: 1, queues: q, mustDos: [{ id: 'must:hung', block: 'games', kind: 'position', n: 5 }], skill });
  assert.deepEqual(p.blocks.find(b => b.id === 'games').entries.map(e => e.id), ['loss', 'skill', 'must:hung', 'games']);
  assert.ok(p.blocks.find(b => b.id === 'games').entries.find(e => e.id === 'must:hung').planned > 0);
  assert.equal(plan({ hours: 0.5, queues: {}, skill: { ...SK.skillEntry('openings', [], { cards: true }), label: 'x' } }).blocks.find(b => b.id === 'openings').entries.length, 0);
  assert.deepEqual(plan({ hours: 2, queues: q }), plan({ hours: 2, queues: q, skill: null }));
});

/* ---------- fresh facts ---------- */
test('8. facts are fresh: skfv or the labels\' signature changing makes them again; setLabels calls setSkill on every path; sw.js has the files', () => {
  const g = OR[0];
  assert.ok(SK.factsFresh(g.skf, g.skfv, g)); assert.equal(g.skfv, SK.SKFV); assert.equal(g.skf.sig, SK.factsSig(g)); assert.ok(g.skf.sig.startsWith(sigOf(g) + ':'));
  assert.equal(SK.factsFresh(g.skf, '0.6.2', g), false);
  const deeper = { ...g, ev: g.ev.map((e, i) => (i === 3 && e ? { ...e, d: 1 } : e)) }; assert.equal(SK.factsFresh(g.skf, g.skfv, deeper), false);
  // a line made longer (the repair of short lines: the counts stay the same) or a new quick search: not fresh either
  const i = g.ev.findIndex(e => e && e.l.length && e.l[0].pv.length >= 2 && !e.d);
  const longer = { ...g, ev: g.ev.map((e, k) => (k === i ? { ...e, l: [{ ...e.l[0], pv: [...e.l[0].pv, 'h2h3'] }, ...e.l.slice(1)] } : e)) };
  assert.equal(sigOf(longer), sigOf(g)); assert.equal(SK.factsFresh(g.skf, g.skfv, longer), false);
  const quick = { ...g, ev: g.ev.map((e, k) => (k === i ? { ...e, q: e.q === 'a2a3' ? 'a2a4' : 'a2a3' } : e)) }; assert.equal(SK.factsFresh(g.skf, g.skfv, quick), false);
});
test('8. every seed\'s stored facts are factsOfGame made now from its analysis (tools/seeds_all.mjs leaves none stale)', () => {
  let n = 0;
  for (const x of [...OR, ...BINI]) { if (!x.ev || !x.ev.length) continue; assert.equal(x.skfv, SK.SKFV, x.id); assert.deepEqual(x.skf, SK.factsOfGame(x), x.id); n++; }
  assert.equal(n, OR.length + BINI.length);
});
test('8. where module workers fail: the facts made a move at a time in slices are the worker\'s', async () => {
  let waits = 0; const pause = () => (++waits % 5 ? null : Promise.resolve());
  for (const x of [...OR.slice(20, 26), ...BINI.slice(20, 26)]) assert.deepEqual(await SK.factsOfGameAsync(x, pause), SK.factsOfGame(x), x.id);
  assert.ok(waits > 100);
});
test('8. the source: setLabels calls setSkill; the paths that make labels; the worker; sw.js; plan.js\'s one hook', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const body = name => { const i = app.indexOf(`function ${name}(`); return app.slice(i, app.indexOf('\n}', i)); };
  assert.match(body('setLabels'), /setSkill\(g\)/);
  assert.match(body('addGame'), /SX\.SK\.factsFresh\(g\.skf, g\.skfv, g\)/); assert.match(body('addGame'), /if \(!S\.skf\[g\.id\]\) setSkill\(g\)/);
  assert.match(app, /if \(g\.deep && !have\.deep\) \{[^\n]*setLabels\(have\)/);                  // the deep merge
  assert.match(body('relabelLater'), /setLabels\(g\)/); assert.match(body('addGame'), /else setLabels\(g\)/);
  assert.match(app, /\.\.\.\(S\.skf\[g\.id\] \? \{ skf: S\.skf\[g\.id\], skfv: SX\.SK\.SKFV \} : \{\}\)/); // kept with the game
  assert.match(app, /new Worker\(new URL\('\.\/skillwork\.js', import\.meta\.url\), \{ type: 'module' \}\)/);
  const work = readFileSync(new URL('../js/skillwork.js', import.meta.url), 'utf8'); assert.deepEqual([...work.matchAll(/^import .* from '([^']+)'/gm)].map(m => m[1]), ['./skills.js']);
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const f of ['./js/skills.js', './js/skilltext.js', './js/skillwork.js', './js/i18n-he-skills.js']) assert.ok(sw.includes(`'${f}'`), f);
  assert.equal((/const V = '([\w-]+)'/.exec(sw) || [])[1], VJS, 'sw.js V is js/version.js V'); assert.match(sw, /const ART = 'art-ct-4'/);
  // js/plan.js: one hook
  const pl = readFileSync(new URL('../js/plan.js', import.meta.url), 'utf8'); assert.equal((pl.match(/withSkill\(/g) || []).length, 1);
});
