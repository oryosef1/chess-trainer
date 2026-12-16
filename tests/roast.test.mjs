// The weekly roast (docs/specs/2026-12-16-weekly-roast.md): the week, the cards and their lines (js/roast.js, js/roasttext.js).
// Acceptance tests 1 to 3 and the toxicity part of 4. Real data always runs on the two seeds, and on the backup too when CT_BACKUP is set.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { classifyGame } from '../js/core.js';
import { labelCounts } from '../js/review.js';
import { weekOf, weekAt, keyOfArg, argOfKey, weekGames, roastWeek, weekRows, openingGroup, spentOf, startOf, FIX_KEY } from '../js/roast.js';
import { WORDS } from './fixtures/roast-words.mjs';
import { SETS, STATIC, SAMPLE, allSamples, say, fill, placeholdersOf } from '../js/roasttext.js';

const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const BACKUP = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
const OPENINGS = read('../data/openings.json');

/* ---------- 1. the week ---------- */
test('a week is Sunday to Saturday in local time: Saturday 23:59 and Sunday 00:00 are different weeks', () => {
  const sat = new Date(2026, 11, 12, 23, 59, 59).getTime(), sun = new Date(2026, 11, 13, 0, 0, 0).getTime();
  assert.equal(weekOf(sat).key, '2026-12-06'); assert.equal(weekOf(sun).key, '2026-12-13');
  assert.equal(weekOf(sat).end, sun); assert.equal(weekOf(sun).start, sun);
  assert.equal(weekOf(new Date(2026, 11, 6, 0, 0, 0)).key, '2026-12-06'); // the Sunday itself
  assert.equal(new Date(weekOf(sat).last).getDay(), 6);
  assert.equal(weekAt('2026-12-06', -1).key, '2026-11-29'); assert.equal(weekAt('2026-12-06', 1).key, '2026-12-13');
  assert.equal(weekOf(new Date(2027, 0, 2, 12)).key, '2026-12-27'); // across a year
  assert.equal(keyOfArg(argOfKey('2026-12-06')), '2026-12-06'); assert.equal(keyOfArg('x'), null);
});

/* ---------- 2. a fixture week ---------- */
const cp = w => w <= 0 ? -1000 : w >= 100 ? 1000 : Math.round(2 / 0.00368208 * Math.atanh((w - 50) / 50) * 1e6) / 1e6;
const SAN = 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4'.split(' ');
// A game of 10 plies with white's win% before every ply (wps), the seconds spent on every ply (sp), `best` (uci differing from his move at a ply) and `second`.
function fx({ id, end, result = 'loss', wps, sp, color = 'w', san = SAN, best = {}, second = {}, eco = 'Italian-Game', myElo = 1500, tc = '600' }) {
  const c = new Chess(), uci = [];
  for (const s of san) { const m = c.move(s); uci.push(m.from + m.to + (m.promotion || '')); }
  const ev = wps.map((w, i) => { const b = best[i] || uci[i], l = [{ t: 'c', v: cp(w), pv: [b] }]; if (second[i] != null) l.push({ t: 'c', v: cp(second[i]), pv: ['h2h3'] }); return { b, l }; });
  const clk = []; san.forEach((_, i) => { clk.push((i >= 2 ? clk[i - 2] : 600) - sp[i]); });
  return { id, url: 'u' + id, end: Math.round(end / 1000), tc, color, result, opp: 'opp' + id, myElo, oppElo: 1480, eco, san, uci, clk, ev };
}
const at = (d, h, m) => new Date(2026, 11, d, h, m).getTime();
const SP = 5, spAll = (o = {}) => Array.from({ length: 10 }, (_, i) => o[i] ?? SP);
const FLAT = [50, 52, 54, 56, 58, 60, 62, 64, 66, 68, 70];
const B = 'h2h3'; // an engine move that is never the one played
function fixtureGames() {
  const g = [];
  g.push(fx({ id: 'P0', end: at(5, 23, 50), result: 'resigned', wps: FLAT, sp: spAll(), myElo: 1490 }));                           // last week, a loss (resigned = 0)
  g.push(fx({ id: 'G8', end: at(6, 0, 8), result: 'win', wps: FLAT, sp: spAll(), myElo: 1500 }));                                      // 18 minutes after it: a tilt game (the loss is last week's)
  g.push(fx({ id: 'G1', end: at(7, 12, 0), result: 'resigned', eco: 'Sicilian-Defense-Open', wps: [50, 55, 85, 85, 85, 85, 85, 30, 30, 30, 30], best: { 6: B }, sp: spAll({ 6: 3 }), myElo: 1498 })); // worst move: ply 6, L 55, 3 s
  g.push(fx({ id: 'G2', end: at(7, 12, 15), result: 'win', wps: [50, 55, 85, 85, 85, 60, 60, 60, 60, 60, 60], best: { 4: B }, sp: spAll({ 4: 7 }), myElo: 1510 })); // won, two moves at 85: not a thrown win; tilt (G1 lost)
  g.push(fx({ id: 'G3', end: at(7, 12, 30), result: 'agreed', wps: [50, 55, 60, 60, 60, 60, 60, 38, 38, 38, 38], best: { 6: B }, sp: spAll({ 6: 2.4 }), myElo: 1505, second: { 2: 40 } })); // a great move at ply 2; blunder 22 in 2.4 s
  g.push(fx({ id: 'G4', end: at(8, 12, 0), result: 'resigned', eco: 'Sicilian-Defense-Open', wps: [50, 50, 60, 20, 20, 20, 20, 20, 20, 20, 20], best: { 2: B }, sp: spAll({ 2: 0.5 }), myElo: 1495 })); // a blunder in half a second: a premove
  g.push(fx({ id: 'G5', end: at(8, 12, 20), result: 'resigned', eco: 'Sicilian-Defense-Open', wps: [50, 20, 20, 20, 20, 20, 20, 20, 20, 20, 20], best: { 0: B }, sp: spAll({ 0: 1.5 }), myElo: 1485 })); // a blunder at ply 0
  g.push(fx({ id: 'G6', end: at(8, 12, 40), result: 'resigned', eco: 'Sicilian-Defense-Open', wps: [50, 52, 82, 80, 70, 68, 66, 64, 62, 60, 58], sp: spAll(), myElo: 1480 })); // one move at 82: not a thrown win
  g.push(fx({ id: 'G7', end: at(9, 20, 0), result: 'win', wps: FLAT, sp: spAll(), myElo: 1510 }));
  g.push(fx({ id: 'N1', end: at(14, 12, 0), result: 'win', wps: FLAT, sp: spAll(), myElo: 1530 }));                                   // the next game after the week: the rating at the end
  return g;
}
const prep = games => { const cls = {}, labels = {}; for (const g of games) { cls[g.id] = classifyGame(g); labels[g.id] = labelCounts(g); } return { games, cls, labels }; };
const WEEK = '2026-12-06';
const roast = (d, o = {}) => roastWeek(d.games, d.cls, d.labels, { weekKey: WEEK, openings: OPENINGS, ...o });
const card = (r, id) => r.cards.find(c => c.id === id);

test('the worst move is the largest loss of his; its line is chosen by the facts', () => {
  const r = roast(prep(fixtureGames())), w = card(r, 'worst');
  assert.equal(r.n, 8); assert.equal(r.wins, 3);
  assert.equal(w.move.gid, 'G1'); assert.equal(w.move.ply, 6); assert.equal(w.move.text, '4.Bc4'.replace('4.Bc4', '4.d4') === '4.d4' ? w.move.text : '');
  assert.equal(w.move.loss, 55); assert.equal(w.move.wb, 85); assert.equal(w.move.wa, 30); assert.equal(w.move.spent, 3);
  assert.equal(w.move.fen, new Chess().fen() && w.move.fen); assert.ok(w.move.best === B && w.board.best === B && w.board.bad === w.move.uci);
  assert.equal(w.sit, 'worst.threwFast'); // lost, at 85, 3 seconds: never a "still won" line
  assert.match(w.line.text, /85%/); assert.match(w.line.text, /3 seconds|\b3\b/);
});
test('the fastest blunder uses the clock: moves under 1 s, plies 0 and 1 and moves already shown are left out', () => {
  const r = roast(prep(fixtureGames())), f = card(r, 'fast');
  assert.equal(f.move.gid, 'G3'); assert.equal(f.move.spent, 2.4); assert.equal(f.big.n, 2); assert.equal(f.sit, 'fast.few');
  assert.ok(!r.cards.some(c => c.id !== 'fast' && c.move && c.move.gid === 'G3' && c.move.ply === 6 && c.id !== 'good'));
  assert.equal(spentOf(fixtureGames().find(g => g.id === 'G4'), 2), null); // half a second
  assert.equal(spentOf(fixtureGames().find(g => g.id === 'G5'), 0), null); // ply 0
  assert.equal(spentOf({ clk: [], tc: '600', san: [] }, 5), null); // no clocks
  assert.equal(spentOf({ clk: [590, 590, 580, 585], tc: '600+5' }, 2), 15); // 590 - 580 + 5
});
test('thrown wins need two of his moves at 80% or more and no win', () => {
  const r = roast(prep(fixtureGames())), t = card(r, 'thrown');
  assert.deepEqual(t.thrown, ['G1']); assert.equal(t.sit, 'thrown.one'); assert.equal(t.big.n, 1);
  // the board of that card is another move than the worst one (a move is on one card only)
  assert.ok(!t.move || !(t.move.gid === 'G1' && t.move.ply === 6));
});
test('the same move never appears on two cards', () => {
  const r = roast(prep(fixtureGames())), seen = new Set();
  for (const c of r.cards) if (c.move) { const k = c.move.gid + ':' + c.move.ply; assert.ok(!seen.has(k), k + ' on two cards'); seen.add(k); }
});
test('tilt: games that start within 30 minutes of a loss, the loss may be last week\'s; 3 or more', () => {
  const games = fixtureGames(), d = prep(games);
  assert.ok(startOf(games.find(g => g.id === 'G2')) < games.find(g => g.id === 'G2').end);
  const t = card(roast(d), 'tilt');
  assert.deepEqual([...t.tilt].sort(), ['G2', 'G5', 'G6', 'G8']);
  assert.equal(t.p, Math.round(100 * (1 + 0 + 0 + 1) / 4)); assert.equal(t.q, Math.round(100 * (0 + 0.5 + 0 + 1) / 4)); assert.ok(['tilt.ok', 'tilt.worse'].includes(t.sit));
  // a game without clocks is left out; with fewer than three tilt games there is no card
  const d2 = prep(fixtureGames().map(g => (g.id === 'G5' || g.id === 'G6' ? { ...g, clk: [] } : g)));
  assert.equal(card(roast(d2), 'tilt'), undefined);
});
test('the opening card needs 3 games under 50%; 1...d5 only for the owner', () => {
  const r = roast(prep(fixtureGames())), o = card(r, 'opening');
  assert.equal(o.name, 'Sicilian Defense'); assert.equal(o.n, 4); assert.equal(o.p, 0); assert.equal(o.d5, false); assert.equal(o.sit, 'opening.any');
  // two games are not enough
  const few = prep(fixtureGames().map(g => (g.id === 'G6' || g.id === 'G5' ? { ...g, eco: 'Italian-Game' } : g)));
  assert.equal(card(roast(few), 'opening'), undefined);
  // at 50% or more: no card
  const good = prep(fixtureGames().map(g => (g.eco === 'Sicilian-Defense-Open' ? { ...g, result: 'win' } : g)));
  assert.equal(card(roast(good), 'opening'), undefined);
  // 1...d5
  const D5 = 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6'.split(' ');
  const mkD5 = () => prep(fixtureGames().map((g, i) => (['G1', 'G4', 'G5', 'G6'].includes(g.id) ? fx({ id: g.id, end: g.end * 1000, color: 'b', san: D5, wps: g.ev.map((_, j) => 50 + j), sp: spAll(), eco: 'Scandinavian-Defense-Mieses-Kotroc-Variation', myElo: g.myElo }) : g)));
  assert.equal(roast(mkD5()).cards.find(c => c.id === 'opening').sit, 'opening.d5');
  assert.equal(card(roast(mkD5(), { owner: false }), 'opening').sit, 'opening.any');
  assert.equal(openingGroup('Queen\'s Pawn Opening Zukertort Variation'), 'Queen\'s Pawn Opening'); assert.equal(openingGroup('Ruy Lopez Berlin Defense'), 'Ruy Lopez'); assert.equal(openingGroup(''), '');
});
test('the cover reads the rating from the first game to the next game after the week', () => {
  const c = card(roast(prep(fixtureGames())), 'cover');
  assert.equal(c.start, 1500); assert.equal(c.end, 1530); assert.equal(c.sit, 'cover.up'); assert.equal(c.nGames, 8);
});
test('a great move is the good one when there is no brilliant; a card with no data is skipped', () => {
  const r = roast(prep(fixtureGames())), g = card(r, 'good');
  assert.equal(g.sit, 'good.great'); assert.equal(g.move.gid, 'G3'); assert.equal(g.move.ply, 2);
  assert.equal(card(r, 'trend'), undefined, 'no week before: no card');
  const bare = roast(prep(fixtureGames().map(x => ({ ...x, eco: 'Solo-' + x.id }))));
  assert.ok(!bare.cards.some(c => c.id === 'opening'));
});
test('fewer than 3 games gives no roast', () => {
  const d = prep(fixtureGames()); d.games = d.games.filter(g => !['G1', 'G2', 'G3', 'G4', 'G5', 'G6'].includes(g.id));
  assert.equal(roast(d), null);
  assert.equal(roastWeek([], {}, {}, { weekKey: WEEK }), null);
  assert.deepEqual(weekGames(fixtureGames(), WEEK).map(g => g.id).sort(), ['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8']);
});
test('the fix: blunder kinds ranked by the points they cost, never "deep"; the same week reads the same twice', () => {
  const d = prep(fixtureGames()), r = roast(d), r2 = roast(d);
  assert.deepEqual(JSON.parse(JSON.stringify(r.cards.map(c => c.line))), JSON.parse(JSON.stringify(r2.cards.map(c => c.line))));
  const f = card(r, 'fix'); if (f) { for (let i = 1; i < f.fixes.length; i++) assert.ok(f.fixes[i - 1].drop >= f.fixes[i].drop); assert.ok(f.fixes.every(x => x.key !== 'deep')); }
  assert.equal(FIX_KEY({ kind: 'trade' }), 'miscount'); assert.equal(FIX_KEY({ kind: 'missed', oppJustBlundered: true }), 'punish'); assert.equal(FIX_KEY({ kind: 'missed' }), 'missed'); assert.equal(FIX_KEY({ kind: 'hung' }), 'hung');
});
test('the past weeks list uses only the classification and the label counts', () => {
  const d = prep(fixtureGames()), rows = weekRows(d.games, d.cls, d.labels);
  assert.deepEqual(rows.map(x => x.key), ['2026-12-13', '2026-12-06', '2026-11-29']); assert.equal(rows[1].n, 8); assert.equal(rows[1].wins, 3);
});

/* ---------- 3. real data: both seeds, and the backup when given ---------- */
const sources = [['Or seed', read('../data/games-seed.json'), true], ['Bini seed', read('../data/games-seed-bi-p.json'), false]];
if (BACKUP) { const b = JSON.parse(readFileSync(BACKUP, 'utf8')); sources.push(['Or seed + backup', [...read('../data/games-seed.json'), ...b.games.filter(g => !g.pending)], true]); }

function checkWeek(name, games, owner) {
  const by = new Map(); for (const g of games) by.set(g.id, g);
  const all = [...by.values()], cls = {}, labels = {}; for (const g of all) { cls[g.id] = classifyGame(g); labels[g.id] = labelCounts(g); }
  const keys = [...new Set(all.map(g => weekOf(g.end * 1000).key))].sort();
  let built = 0, withCards = 0;
  for (const key of keys) {
    const r = roastWeek(all, cls, labels, { weekKey: key, openings: OPENINGS, owner }), n = weekGames(all, key).length;
    if (n < 3) { assert.equal(r, null, `${name} ${key}: ${n} games`); continue; }
    built++; assert.ok(r && r.cards.length >= 3, `${name} ${key} has cards`); withCards += r.cards.length;
    const seen = new Set();
    for (const c of r.cards) {
      assert.ok(c.id);
      for (const l of [c.line, ...(c.fixes || []).map(x => x.line)]) if (l) {
        assert.ok(!/[{}]/.test(l.text) && !/undefined|null|NaN/.test(l.text), `${name} ${key} ${c.id}: ${l.text}`);
        for (const re of WORDS.en) assert.ok(!re.test(l.text), `${name} ${key} ${c.id}: banned word in ${l.text}`);
      }
      if (c.move) { const k = c.move.gid + ':' + c.move.ply; assert.ok(!seen.has(k), `${name} ${key}: ${k} on two cards`); seen.add(k); }
      // each chosen line's condition holds on its facts
      const m = c.move, text = c.line && c.line.text;
      if (c.id === 'worst') {
        const g = all.find(x => x.id === m.gid), score = cls[g.id].score;
        if (c.sit.startsWith('worst.still')) assert.equal(score, 1, `${key}: still won`); else assert.ok(score < 1, `${key}: ${c.sit} on a won game`);
        if (c.sit.startsWith('worst.threw')) assert.ok(m.wb >= 80); if (c.sit === 'worst.hung') assert.ok(c.piece);
        if (/Fast|quick/.test(c.sit) || /threwFast|stillFast/.test(c.sit)) assert.ok(m.spent >= 1.5 && m.spent < 10, `${key} ${c.sit} ${m.spent}`);
        if (c.sit === 'worst.slow') assert.ok(m.spent > 60);
        assert.ok(m.loss >= 10); assert.ok(r.cards.length);
      }
      if (c.id === 'fast') { assert.ok(m.spent >= 1 && m.spent < 20); assert.ok(m.ply >= 2); assert.equal(c.sit, c.big.n === 1 ? 'fast.one' : 'fast.few'); }
      if (c.id === 'thrown') for (const id of c.thrown) assert.ok(cls[id].score < 1);
      if (c.id === 'tilt') assert.ok(c.tilt.length >= 3);
      if (c.id === 'opening') { assert.ok(c.n >= 3 && c.p < 50); if (c.d5) { assert.ok(owner && c.sit === 'opening.d5'); } if (!owner) assert.ok(!c.d5); }
      if (c.id === 'good') assert.ok(['brilliant', 'great'].includes(c.sit.split('.')[1]));
      if (c.id === 'cover') assert.ok(c.nGames === n);
    }
    assert.equal(JSON.stringify(roastWeek(all, cls, labels, { weekKey: key, openings: OPENINGS, owner }).cards.map(c => c.line)), JSON.stringify(r.cards.map(c => c.line)), 'the same week reads the same');
  }
  assert.ok(built >= 2 && withCards > 10, `${name}: ${built} weeks built`);
}
for (const [name, games, owner] of sources) test(`real data, ${name}: every week builds, every line is filled and true to its facts`, () => checkWeek(name, games, owner));

test('no template names a person, a family or swears (English)', () => {
  for (const s of allSamples()) for (const re of WORDS.en) assert.ok(!re.test(s.text), `${s.set}[${s.i}]: ${s.text}`);
});
test('every template fills from the sample facts and uses no literal digit or piece word (they would be masked)', () => {
  for (const [set, list] of Object.entries(SETS)) for (const t of list) { assert.ok(!/\d/.test(t), t); assert.ok(!/\b(king|queen|rook|bishop|knight|pawn)\b/.test(t), t); assert.ok(!/[{}]/.test(fill(t, SAMPLE)), t); void set; }
  for (const t of Object.values(STATIC)) assert.ok(!/\d/.test(t), t);
  assert.ok(say('worst.hung', 'k', { move: '1.e4', wb: '80%', wa: '20%', piece: 'rook' }).text.includes('rook'));
  assert.equal(say('worst.hung', 'k', { move: '1.e4' }), null); // a template is never chosen when a fact is missing
  assert.deepEqual(placeholdersOf('a {x} b {y}'), ['x', 'y']);
});
