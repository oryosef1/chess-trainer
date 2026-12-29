// "This is one of your usual mistakes" in Play the coach (js/usual.js, docs/specs/2026-12-29-coach-words.md). Always: the choice on small fixtures.
// With CT_BACKUP: the coach's kind against the review's kind on every costly move of the two seeds and the backup, from the stored evaluations.
// With CT_USUAL_LIVE=1 as well: the same from searches as small as the coach's own (about 3 minutes; the lite engine).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { classifyGame, fensOf, winFor, CLSV } from '../js/core.js';
import { keyIndex, findSame, addKey } from '../js/sync.js';
import { pickLines } from '../js/pv.js';
import * as SX from '../js/stats.js';
import * as U from '../js/usual.js';

globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const { mask } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { keepsPlaceholders } = await import('./he-ph.mjs');

const ev = (kind, sev = 'blunder') => ({ kind, sev });
// n games; the first `times[kind]` of them hold one costly move of that kind
function save(n, times) {
  const games = Array.from({ length: n }, (_, i) => ({ id: 'g' + i })), cls = {};
  games.forEach((g, i) => { cls[g.id] = { events: Object.entries(times).filter(([, t]) => i < t).map(([k]) => ev(k)) }; });
  return { games, cls };
}
const spots = (...keys) => keys.map(key => ({ key }));

test('usual: one of the three spots Profile shows, 5 times or more in the last 40 games; fewer than 10 games: nothing', () => {
  const s = save(50, { hung: 7, ignored: 5, miscount: 4 });
  assert.deepEqual(U.usualKinds(spots('hung', 'ignored', 'miscount'), s.games, s.cls), { n: 40, times: { hung: 7, ignored: 5 } });
  assert.deepEqual(U.usualKinds(spots('ignored'), s.games.slice(0, 12), s.cls), { n: 12, times: { ignored: 5 } }, 'fewer than 40 games: their real number');
  assert.deepEqual(U.usualKinds(spots('punish', 'fast', 'op:x', 'hung'), s.games, s.cls).times, {}, 'a fourth spot is not one of them');
  const few = save(9, { hung: 9 });
  assert.deepEqual(U.usualKinds(spots('hung'), few.games, few.cls), { n: 9, times: {} });
  assert.deepEqual(U.usualKinds(spots('hung'), save(10, { hung: 5 }).games, save(10, { hung: 5 }).cls), { n: 10, times: { hung: 5 } });
  // only costly moves (blunders) are counted, as Profile counts them; a game older than the 40 is not
  const old = save(45, {}); old.cls.g44 = { events: Array(9).fill(ev('hung')) };
  assert.deepEqual(U.usualKinds(spots('hung'), old.games, old.cls).times, {});
  // a kind the coach cannot tell well enough is never said, however often it is his
  const t = save(20, { miscount: 9, tactic: 9, punish: 9, missed: 9, slip: 9, endgame: 9 });
  for (const k of ['miscount', 'tactic', 'punish', 'missed', 'slip', 'endgame']) assert.deepEqual(U.usualKinds(spots(k), t.games, t.cls).times, {}, k);
});

const cp = (v, ...pv) => ({ l: [{ t: 'cp', v, pv }] });
const kindOf = (fen, san, uci, mine, reply) => U.coachKind({ color: 'w', fen, san, uci, mine, reply });
test('the kind of the coach\'s mistake is the review\'s: hung, ignored; a miscounted trade is not told; a piece that was not safe before is not called hung', () => {
  assert.equal(kindOf('4k3/8/8/1p6/8/8/1N6/6K1 w - - 0 1', 'Na4', 'b2a4', cp(150, 'b2d3'), cp(-300, 'b5a4', 'g1f2')), 'hung');
  assert.equal(kindOf('4k3/8/8/1p6/2B5/8/8/6K1 w - - 0 1', 'Kf2', 'g1f2', cp(250, 'c4b5'), cp(-100, 'b5c4', 'f2e3')), 'ignored');
  assert.equal(kindOf('4k3/8/4p3/3n4/8/8/8/3RK3 w - - 0 1', 'Rxd5', 'd1d5', cp(100, 'd1d2'), cp(-200, 'e6d5', 'e1e2')), null);
  // his bishop could already be taken: hanging the knight may be the review's ignored threat, so nothing is said
  const fen = '4k3/8/8/1p6/2B5/8/1N6/6K1 w - - 0 1', args = { color: 'w', fen, san: 'Na4', uci: 'b2a4', mine: cp(150, 'c4b5'), reply: cp(-300, 'b5a4', 'g1f2') };
  assert.equal(classifyGame({ startFen: fen, color: 'w', san: ['Na4'], uci: ['b2a4'], clk: [], tc: '0', ev: [args.mine, { b: 'b5a4', ...args.reply }] }).events[0].kind, 'hung');
  assert.equal(U.coachKind(args), null);
  // a small loss, the engine's own move, a missed win (never said: its name gives the win away), no lines
  assert.equal(kindOf('4k3/8/8/1p6/8/8/1N6/6K1 w - - 0 1', 'Nd3', 'b2d3', cp(150, 'b2a4'), cp(120, 'e8e7')), null);
  assert.equal(kindOf('4k3/8/8/1p6/8/8/1N6/6K1 w - - 0 1', 'Na4', 'b2a4', cp(150, 'b2a4'), cp(-300, 'b5a4')), null);
  assert.equal(kindOf('4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1', 'Kf2', 'e1f2', cp(600, 'd1d5'), cp(0, 'd5e6', 'f2e3')), null);
  assert.equal(U.coachKind({ color: 'w', fen: '4k3/8/8/8/8/8/8/4K3 w - - 0 1', san: 'Kd2', uci: 'e1d2', mine: { l: [] }, reply: { l: [] } }), null);
});

test('in one game: said once a kind, a kind that gives the move away waits for the answer, a retried move counts once', () => {
  const usual = { n: 40, times: { hung: 14, missed: 6 } }, st = U.gameState(undefined);
  assert.ok(U.emptyState(st));
  // noted before his weak spots are counted; a kind that is no usual one is never said or shown
  U.note(st, 4, 'ignored'); assert.ok(!U.emptyState(st));
  assert.equal(U.sentence(st, 'ignored', usual), null); assert.equal(U.endRow(st, usual), null);
  U.note(st, 8, 'hung'); U.note(st, 8, 'miscount'); U.note(st, 12, 'hung');
  assert.deepEqual(st.at, { 4: 'ignored', 8: 'hung', 12: 'hung' }, 'a retried ply counts once');
  assert.equal(U.sentence(st, 'hung', usual, { open: true }), 'This is one of your usual mistakes: Hanging pieces, 14 times in your last 40 games.');
  assert.equal(U.sentence(st, 'hung', usual), null, 'once a game');
  assert.equal(U.sentence(st, 'missed', usual, { open: true }), null, 'its name tells there was a win: not while the retry is open');
  assert.equal(U.sentence(st, 'missed', usual, { open: false }), 'This is one of your usual mistakes: Missed wins, 6 times in your last 40 games.');
  assert.deepEqual(U.endRow(st, usual), { kind: 'hung', text: 'Hanging pieces: 2 times in this game' });
  // kept with the unfinished game and read back: not said again; an older record has none
  const back = U.gameState(JSON.parse(JSON.stringify(st)));
  assert.deepEqual(back, st); assert.equal(U.sentence(back, 'hung', usual), null);
  assert.equal(U.endRow(U.gameState(undefined), usual), null);
  const one = U.gameState(undefined); U.note(one, 4, 'missed');
  assert.deepEqual(U.endRow(one, usual), { kind: 'missed', text: 'Missed wins: 1 time in this game' });
  assert.equal(U.endRow(one, { n: 40, times: {} }), null, 'no longer a usual one');
});

test('every sentence and row has its Hebrew', () => {
  for (const k of SX.KINDS) for (const [times, row] of [[5, 1], [14, 3]]) {
    const usual = { n: 40, times: { [k]: times } }, st = U.gameState(undefined);
    for (let ply = 0; ply < row; ply++) U.note(st, ply * 2, k);
    for (const s of [U.sentence(st, k, usual), U.endRow(st, usual).text]) {
      const key = mask(s).t;
      assert.ok(HE[key], key); assert.ok(keepsPlaceholders(key, HE[key]), key);
    }
  }
});

/* ---------- agreement with the review, on his games ---------- */
const BACKUP = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
// every costly move of the two shipped seeds and the backup, with the kind the review gives it
function costly() {
  const games = [...read('../data/games-seed.json'), ...read('../data/games-seed-bi-p.json')], idx = keyIndex(games), bk = JSON.parse(readFileSync(BACKUP, 'utf8')), out = [];
  for (const g of bk.games) { if (games.some(x => x.id === g.id) || findSame(idx, g)) continue; addKey(idx, g); games.push(g); }
  for (const g of games) {
    const fens = fensOf(g), cls = bk.cls && bk.cls[g.id] && bk.clsv === CLSV ? bk.cls[g.id] : classifyGame(g);
    for (const e of cls.events) { const review = SX.kindOf(e); if (review) out.push({ g, i: e.ply, fen: fens[e.ply], after: fens[e.ply + 1], review }); }
  }
  return out;
}
function agreement(rows, label) {
  const by = Object.fromEntries(U.SAID.map(k => [k, [0, 0]]));
  for (const r of rows) if (r.coach) { by[r.coach][1]++; if (r.coach === r.review) by[r.coach][0]++; }
  console.log(`${label}: ${rows.length} costly moves;`, U.SAID.map(k => `${k} ${by[k][0]}/${by[k][1]}`).join(', '));
  for (const [k, [right, said]] of Object.entries(by)) assert.ok(said >= 5 && right / said >= 0.95, `${k}: ${right} of ${said}`);
}

test('agreement with the review on 200 costly moves or more, from the stored evaluations', { skip: !BACKUP }, () => {
  const rows = costly();
  assert.ok(rows.length >= 200, String(rows.length));
  for (const r of rows) r.coach = U.coachKind({ color: r.g.color, fen: r.fen, san: r.g.san[r.i], uci: r.g.uci[r.i], mine: r.g.ev[r.i], reply: r.g.ev[r.i + 1] });
  agreement(rows, 'stored evaluations');
});

test('agreement with the review on 200 costly moves or more, from searches as small as the coach\'s', { skip: !(BACKUP && process.env.CT_USUAL_LIVE), timeout: 900000 }, async () => {
  const { uci, haveLite } = await import('../tools/sfnode.mjs');
  assert.ok(haveLite());
  const E = await uci('lite', { hash: 64 });
  // (js/app.js coachGame: myTurn searches the position with 150000 nodes and 2 lines, commit the move with 120000 and 5)
  const search = async (fen, nodes, multipv) => { const r = await E.go(fen, nodes, multipv), l = pickLines(r.infos, fen, multipv); return { b: l[0]?.pv[0] || r.bestmove, l }; };
  const rows = costly();
  for (const r of rows) {
    const mine = await search(r.fen, 150000, 2), reply = await search(r.after, 120000, 5), color = r.g.color;
    const coached = mine.l.length && reply.l.length && winFor(mine.l[0], color) - winFor(reply.l[0], color) >= 15; // (the coach stops at a blunder only)
    r.coach = coached ? U.coachKind({ color, fen: r.fen, san: r.g.san[r.i], uci: r.g.uci[r.i], mine, reply }) : null;
  }
  E.quit();
  assert.ok(rows.length >= 200, String(rows.length));
  agreement(rows, 'coach searches');
});
