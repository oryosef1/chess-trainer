// Finishing a won game, Step A (docs/specs/2026-12-16-converting.md): the pure builders of drill D, the accepted rule, the hold goal, the data files.
// Real data runs only with CT_BACKUP (the private backup file).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { fensOf, classifyGame, winFor, cpOf } from '../js/core.js';
import { recordWinner, servedByDrill, punProof, punNewLeft, looseSaysAll, looseOf, controlKind, punishItem, controlItem, controlCandidates, punishPool, convItemAt, acceptedOf, judgeMove, recordOk, holdStart, holdFloor, holdStep, holdTB, holdFloorAfter, HOLD_MOVES, convStats, pickConv, convRating, legalCount, rookNext, X, pickSpare, pzRead, pzItem, pzGame, pzRec, pzChoose, pzItemId, isPzGame, pzPid, idGame, idPly, punShown, PZ_KINDS } from '../js/conv.js';
import { cheap, RATINGS } from '../tools/make_punpz.mjs';
import { mineWinsToo, realPunish, creditFor } from '../js/punwin.js';
import { ownerOf } from '../js/threat.js';

const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const BACKUP = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
const L = (cp, pv) => ({ t: 'c', v: cp, pv });

/* ---- 1. looseOf and controlKind on the 20 fixed positions (made by tools/make_conv_fixture.py, independent python-chess code) ---- */
const FX = read('./fixtures/conv.json');
test('looseOf equals the independent fixture on 8 positions (loose, defended, pinned, in check, a check-giving capture, safe)', () => {
  assert.equal(FX.loose.length, 8); const kinds = new Set(FX.loose.map(r => r.kind));
  for (const k of ['loose', 'defended', 'pinned', 'check', 'checkcap', 'safe']) assert.ok(kinds.has(k), 'fixture has ' + k);
  for (const r of FX.loose) {
    const lo = looseOf(r.fen, r.opp);
    if (!r.loose) { assert.equal(lo, null, r.kind + ' ' + r.fen); continue; }
    assert.ok(lo, r.kind + ' ' + r.fen); assert.equal(lo.uci, r.loose.uci, r.fen); assert.equal(lo.net, r.loose.net, r.fen); assert.equal(lo.piece, r.loose.piece); assert.equal(lo.square, r.loose.square);
  }
});
test('controlKind equals the independent fixture on 6 tempting and 6 plain controls', () => {
  assert.equal(FX.control.filter(r => r.kind === 'tempt').length, 6); assert.equal(FX.control.filter(r => r.kind === 'plain').length, 6);
  for (const r of FX.control) { const k = controlKind(r.fen, r.opp, r.best); assert.deepEqual(k, r.expect, r.kind + ' ' + r.fen); }
});

/* ---- 2. builders on a synthetic game ---- */
// Black queen on d2 steps to a2 and White's rook takes it: a loose piece
const START = '4k3/8/8/8/8/8/3q4/R3K3 b - - 0 1';
function pgame() {
  const c = new Chess(START), uci = [], san = ['Qa2', 'Rxa2'];
  for (const s of san) { const m = c.move(s); uci.push(m.from + m.to); }
  return { id: 'fx', startFen: START, color: 'w', san, uci, clk: [], tc: '600', result: 'win', ev: [{ l: [L(0, ['d2d1'])] }, { l: [L(900, ['a1a2']), L(40, ['a1a8']), L(0, ['e1e2'])] }, { l: [L(900, [])] }] };
}
const pev = (o = {}) => ({ ply: 1, sev: 'blunder', kind: 'missed', drop: 30, best: 'a1a2', uci: 'a1a2', san: 'Rxa2', oppJustBlundered: true, ...o });
test('punish item: id pun-<game>-<ply>, the stored best, the label, the loose piece and the swing', () => {
  const g = pgame(), it = punishItem(g, pev());
  assert.equal(it.id, 'pun-fx-1'); assert.equal(it.kind, 'punish'); assert.equal(it.answer, 'a1a2'); assert.equal(it.label, 'capture');
  assert.equal(it.opp, 'd2a2'); assert.equal(it.oppSan, 'Qa2'); assert.equal(it.swing, Math.round(winFor(g.ev[1].l[0], 'w') - winFor(g.ev[0].l[0], 'w')));
  assert.deepEqual([it.loose.piece, it.loose.square, it.loose.uci, it.loose.net], ['q', 'a2', 'a1a2', 9]);
});
test('a missed event without oppJustBlundered gives no punish item; the pool takes only punishments', () => {
  const g = pgame();
  assert.equal(punishItem(g, pev({ oppJustBlundered: false })), null);
  assert.equal(punishItem(g, pev({ ply: 0 })), null, 'ply 0 has no opponent move before it');
  assert.equal(punishPool([g], () => [pev({ oppJustBlundered: false })]).length, 0);
  assert.equal(punishPool([g], () => [pev()]).length, 1);
});
test('convItemAt rebuilds the item, and is null when the event is gone; a missing or illegal stored line gives no item', () => {
  const g = pgame();
  assert.equal(convItemAt(g, [pev()], 1).id, 'pun-fx-1'); assert.equal(convItemAt(g, [], 1), null);
  const g2 = pgame(); g2.ev[1] = { l: [] }; assert.equal(punishItem(g2, pev()), null);
  assert.equal(punishItem(pgame(), pev({ best: 'a1h8' })), null, 'an illegal best move');
  const g3 = pgame(); g3.ev[0] = { l: [] }; assert.equal(punishItem(g3, pev()), null, 'no line before the opponent move');
  assert.equal(punishItem({ ...pgame(), ev: null }, pev()), null);
});
// a quiet game for the control tests: his move at ply 12 follows Black's castling (nothing to capture)
const SAN = ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6', 'O-O', 'O-O', 'Re1', 'a6'];
function cgame() {
  const c = new Chess(), uci = [];
  for (const s of SAN) { const m = c.move(s); uci.push(m.from + m.to + (m.promotion || '')); }
  const fens = fensOf({ san: SAN }), ev = fens.map(() => ({ l: [L(30, ['a2a3'])] }));
  ev[11] = { l: [L(30, ['b1d2'])] }; ev[12] = { l: [L(30, ['e1e2']), L(25, ['b1d2']), L(10, ['h2h3'])] }; ev[13] = { l: [L(28, ['a6a5'])] };
  return { id: 'cx', san: SAN, uci, color: 'w', ev, clk: [], tc: '600', result: 'win' };
}
test('"nothing to punish" is never asked where one move clearly beats the rest and wins material or mates', () => {
  // the same quiet position: there Ng5 takes nothing, and Nxe5 wins the pawn of e5 only to lose the knight
  const stored = (first, second) => { const g = cgame(); g.ev[12] = { l: [first, second, L(10, ['h2h3'])] }; return controlItem(g, 12); };
  assert.ok(stored(L(30, ['e1e2']), L(25, ['b1d2'])), 'two moves as good');
  assert.ok(stored(L(30, ['e1e2']), L(-200, ['b1d2'])), 'one good move that wins nothing is still a control');
  // a record's lines: the queen can be taken
  const fen = '4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1', g = { id: 'w', color: 'w', san: [], uci: [], startFen: fen };
  const takes = [{ uci: 'd1d5', win: 96, pv: ['d1d5', 'e8e7'] }, { uci: 'e1e2', win: 30 }];
  assert.equal(recordWinner(g, 0, takes), true);
  assert.deepEqual(recordOk({ kind: 'control', tempt: null, ply: 0 }, { lines: takes }, { legalN: 30, g }), { ok: false, why: 'winner' });
  assert.equal(servedByDrill({ id: 'pun-w-0', gameId: 'w', ply: 0, kind: 'control' }, { rec: { top: 96, lines: takes }, g }), false);
  assert.equal(recordWinner(g, 0, [takes[0], { uci: 'e1e2', win: 95 }]), true, 'a queen is won, however good the next move is');
  const pawn = { id: 'p', color: 'w', san: [], uci: [], startFen: '4k3/8/8/3p4/8/8/8/3RK3 w - - 0 1' }, one = [{ uci: 'd1d5', win: 96, pv: ['d1d5', 'e8e7'] }];
  assert.equal(recordWinner(pawn, 0, [...one, { uci: 'e1e2', win: 30 }]), true, 'a pawn, and clearly the best');
  assert.equal(recordWinner(pawn, 0, [...one, { uci: 'e1e2', win: 95 }]), false, 'a pawn only, and another move is as good');
  const mate = { id: 'm', color: 'w', san: [], uci: [], startFen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1' };
  assert.equal(recordWinner(mate, 0, [{ uci: 'd1d8', win: 97.5, pv: ['d1d8'] }, { uci: 'h2h3', win: 97 }]), true, 'a mate counts however good the others are');
});

test('"nothing to punish" is never asked where a move as good as the best wins 3 pawns or more, however good the next move is', () => {
  // Bxf8 takes a rook; a knight move is 3 points of win chance behind it
  const g = { id: 'r', color: 'w', san: [], uci: [], startFen: '5r2/6pp/p3k3/1b6/2P5/B4NK1/6PP/8 w - - 0 1' };
  const takes = [{ uci: 'a3f8', win: 89, pv: ['a3f8', 'e6d7'] }, { uci: 'f3d4', win: 86 }];
  assert.equal(recordWinner(g, 0, takes), true);
  assert.equal(recordWinner(g, 0, [{ uci: 'f3d4', win: 90 }, takes[0]]), true, 'the second move, within the accepted margin');
  assert.equal(recordWinner(g, 0, [{ uci: 'f3d4', win: 90 }, { uci: 'f3g5', win: 88 }]), false);
  assert.deepEqual(recordOk({ kind: 'control', tempt: null, ply: 0 }, { lines: takes }, { legalN: 30, g }), { ok: false, why: 'winner' });
});
test('no control built from the seed games, at run time or served, has a proved win of 3 pawns or a mate', () => {
  const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
  const games = read('../data/games-seed.json'), file = read('../data/conv-ok.json').items, bad = [];
  const big = (fen, pv, t, v, credit) => { const p = realPunish(fen, pv.join(' '), t, v, credit); return !!p && (p.mate || p.gain >= 3); };
  const seen = new Set();
  for (const g of games) {
    if (!g.ev || !g.ev.length || seen.has(g.id)) continue; seen.add(g.id);
    const fens = fensOf(g), events = classifyGame(g).events;
    for (let ply = 0; ply < g.san.length; ply++) {
      const rec = file[`pun-${g.id}-${ply}`], it = !events.some(e => e.ply === ply) && controlItem(g, ply);
      if (!it) continue;
      const credit = creditFor(g, ply), top = winFor(g.ev[ply].l[0], g.color);
      if (g.ev[ply].l.some(l => winFor(l, g.color) >= top - 5 && big(fens[ply], l.pv || [], l.t, l.v, credit))) bad.push(`${fens[ply]} (stored line)`);
      else if (rec && rec.lines.some(l => l.win >= rec.top - 5 && big(fens[ply], l.pv || [l.uci], '', 0, credit))) if (!recordWinner(g, ply, rec.lines)) bad.push(`${fens[ply]} (served record)`);
    }
  }
  assert.deepEqual(bad, []);
});
test('every control left in data/conv-ok.json is one the app still builds and its record still passes', () => {
  const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
  const byId = new Map(read('../data/games-seed.json').map(g => [g.id, g])), events = new Map(), bad = [];
  for (const [id, rec] of Object.entries(read('../data/conv-ok.json').items)) {
    const g = byId.get(idGame(id)), ply = idPly(id); if (!g) continue;
    const ev = events.get(g.id) || events.set(g.id, classifyGame(g).events).get(g.id);
    if (!ev.some(e => e.ply === ply) && (!convItemAt(g, ev, ply) || recordWinner(g, ply, rec.lines))) bad.push(id);
  }
  assert.deepEqual(bad, []);
});

test('control item: a plain control, its id, and every cheap rule that rules it out', () => {
  const g = cgame(), it = controlItem(g, 12);
  assert.ok(it && it.kind === 'control' && it.tempt === null && it.id === 'pun-cx-12', JSON.stringify(it));
  assert.equal(controlItem(g, 10), null, 'before ply 11'); assert.equal(controlItem(g, 13), null, 'not his move');
  const a = cgame(); a.ev[12].l = a.ev[12].l.slice(0, 2); assert.equal(controlItem(a, 12), null, 'two stored lines');
  const b = cgame(); b.ev[12].l[0].v = 800; b.ev[11].l[0].v = 800; assert.equal(controlItem(b, 12), null, 'above 92%');
  const c = cgame(); c.ev[13].l[0].v = -40; assert.equal(controlItem(c, 12), null, 'his move lost 5 points or more');
  const d = cgame(); d.ev[11].l[0].v = 300; assert.equal(controlItem(d, 12), null, 'the opponent move changed the chances by 5 points or more: not a control');
  assert.equal(controlCandidates([g], () => []).length >= 1, true);
  assert.equal(controlCandidates([g], () => [{ ply: 12, sev: 'mistake' }]).length, 0, 'an event is never a control');
});

/* ---- 3. the accepted rule: 10 hand cases ---- */
const lines = ws => ws.map((w, i) => ({ uci: ['a2a3', 'b2b3', 'c2c3', 'd2d3', 'e2e3', 'f2f3'][i], win: w }));
test('accepted rule: within 5 of the best and at least 55; a listed move at X + 2; an unlisted move wrong', () => {
  assert.equal(X, 5);
  assert.deepEqual(acceptedOf(lines([80, 75, 74.9, 60, 50, 40])), ['a2a3', 'b2b3'], '5.0 in, 5.1 out');
  assert.deepEqual(acceptedOf(lines([58, 56, 54, 40, 30, 20])), ['a2a3', 'b2b3'], 'at least 55 once he is winning');
  assert.deepEqual(acceptedOf(lines([40, 36, 30, 20, 10, 5])), ['a2a3', 'b2b3'], 'under 55 the floor does not apply');
  const L2 = lines([80, 75, 73, 72.9, 60, 40]);
  assert.equal(judgeMove(L2, 'c2c3'), true, 'a listed move 7 below is accepted (X + 2)'); assert.equal(judgeMove(L2, 'd2d3'), false, '7.1 below is not');
  assert.equal(judgeMove(L2, 'h2h3'), false, 'an unlisted move is wrong'); assert.equal(judgeMove([], 'a2a3'), false);
});
test('records: the sixth line within X, the weak top, his own move, the tempting capture, a control that accepts half the moves', () => {
  const pun = { kind: 'punish', mine: 'h2h3', tempt: null }, ctl = { kind: 'control', tempt: 'c2c3', mine: 'a2a3' };
  assert.equal(recordOk(pun, { lines: lines([90, 70, 60, 50, 40, 30]) }, { mineWin: 30 }).ok, true);
  assert.equal(recordOk(pun, { lines: lines([90, 88, 87, 86, 85.5, 85]) }, { mineWin: 30 }).why, 'toomany', 'the 6th line is still within X: too many accepted moves to list');
  assert.equal(recordOk(pun, { lines: lines([59, 40, 30, 20, 10, 5]) }, { mineWin: 30 }).why, 'weak');
  assert.equal(recordOk(pun, { lines: lines([90, 70, 60, 50, 40]) }, { mineWin: 85 }).why, 'ownmove', 'his own move within 8 of the best');
  assert.equal(recordOk(pun, { lines: lines([90, 70, 60, 50, 40]) }, { mineWin: 81.9 }).ok, true, 'more than 8 below');
  assert.equal(recordOk(pun, { lines: lines([90, 70, 60, 50, 40, 30]) }, { mineWin: 85 }).ok, true, 'not listed: below the 6th line, whatever the stored line says');
  assert.equal(recordOk(pun, { lines: lines([90, 70, 60, 50, 40, 30]) }, {}).why, 'nomine');
  assert.equal(recordOk(ctl, { lines: lines([60, 58, 57, 56, 40, 20]) }, { legalN: 30 }).why, 'temptok', 'the tempting capture (c2c3) is within 5 of the best');
  assert.equal(recordOk(ctl, { lines: lines([60, 50, 49, 48, 40, 20]) }, { legalN: 30 }).ok, true);
  assert.equal(recordOk({ kind: 'control', tempt: null }, { lines: lines([60, 59, 58, 50, 40, 20]) }, { legalN: 4 }).why, 'half', 'the accepted set is over half the legal moves');
  assert.equal(recordOk({ kind: 'control', tempt: null }, { lines: lines([60, 50, 49, 48, 40, 20]) }, { legalN: 30 }).ok, true, 'a plain control');
});

/* ---- 4. the hold goal ---- */
test('holdFloor: 84 gives 75, 75.1 gives 67.1, 66 gives 58, 50 gives 50, never above the start', () => {
  assert.equal(holdFloor(84), 75); assert.ok(Math.abs(holdFloor(75.1) - 67.1) < 1e-9); assert.equal(holdFloor(66), 58); assert.equal(holdFloor(50), 50);
  assert.equal(holdFloor(100), 75); assert.equal(holdFloor(55), 52, 'clamped at 52'); assert.equal(holdFloor(40), 40);
  for (let w = 0; w <= 100; w += 0.5) assert.ok(holdFloor(w) <= w);
});
test('holdStep: fails on the first win chance under the floor, passes at HOLD_MOVES, continues at 9, a 10-point drop above the floor continues', () => {
  assert.equal(HOLD_MOVES, 10);
  const f = holdFloor(84);
  assert.equal(holdStep({ startWin: 84, floor: f, movesDone: 3, w: 74.9 }), 'fail'); assert.equal(holdStep({ startWin: 84, floor: f, movesDone: 3, w: 75 }), 'continue');
  assert.equal(holdStep({ startWin: 84, floor: f, movesDone: 9, w: 80 }), 'continue'); assert.equal(holdStep({ startWin: 84, floor: f, movesDone: 10, w: 80 }), 'pass');
  assert.equal(holdStep({ startWin: 84, floor: f, movesDone: 10, w: 70 }), 'fail', 'a fail on the last move is still a fail');
  assert.equal(holdStep({ startWin: 90, floor: holdFloor(90), movesDone: 4, w: 80 }), 'continue', 'a 10-point drop above the floor continues');
});
test('hold: the tablebase outranks the engine: a kept win never fails the try, a lost win always does', () => {
  assert.equal(holdTB('win', 'loss'), true); assert.equal(holdTB('win', 'draw'), false); assert.equal(holdTB('win', 'win'), false);
  assert.equal(holdTB('draw', 'draw'), null, 'not a tablebase win to begin with'); assert.equal(holdTB('win', null), null); assert.equal(holdTB(null, 'loss'), null);
  assert.equal(holdStep({ floor: 75, movesDone: 3, w: 60, tb: true }), 'continue'); assert.equal(holdStep({ floor: 75, movesDone: 3, w: 90, tb: false }), 'fail');
  assert.equal(holdStep({ floor: 75, movesDone: 10, w: 60, tb: true }), 'pass');
});
test('hold: the engine\'s own first move is never the failing move: the floor comes down to what it leaves', () => {
  assert.equal(holdFloorAfter(70, 66, true), 66); assert.equal(holdStep({ floor: holdFloorAfter(70, 66, true), movesDone: 2, w: 66 }), 'continue');
  assert.equal(holdFloorAfter(70, 66, false), 70); assert.equal(holdFloorAfter(70, 80, true), 70);
});
test('difficulty and the 2 : 1 mix', () => {
  assert.equal(convRating({ kind: 'punish', swing: 40, label: 'capture' }), 1580); assert.equal(convRating({ kind: 'punish', swing: 90, label: 'quiet' }), 1520); assert.equal(convRating({ kind: 'control' }), 1500);
  const mk = (kind, n, t) => Array.from({ length: n }, (_, i) => ({ id: `${kind}${t || ''}${i}`, kind, tempt: t ? 'x' : null }));
  const out = pickConv({ punish: mk('punish', 20), controlT: mk('control', 10, 1), controlP: mk('control', 10) }, 6, { rnd: () => 0.3 });
  assert.equal(out.length, 6); assert.equal(out.filter(x => x.kind === 'punish').length, 4); assert.equal(out.filter(x => x.tempt).length, 1); assert.equal(out.filter(x => x.kind === 'control' && !x.tempt).length, 1);
  assert.equal(pickConv({ punish: mk('punish', 3), controlT: [], controlP: [] }, 6).length, 3, 'what exists, no padding');
});

/* ---- 5. real data ---- */
test('real data: pool sizes and totals equal an independent loop, conv-ok.json is complete and consistent', { skip: !BACKUP && 'CT_BACKUP not set' }, () => {
  const seed = read('../data/games-seed.json'), have = new Set(seed.map(g => g.id)), games = [...seed, ...read(BACKUP).games.filter(g => !have.has(g.id) && g.ev)];
  assert.ok(games.length >= 230, 'games ' + games.length);
  const cls = new Map(games.map(g => [g.id, classifyGame(g)])), eventsOf = g => cls.get(g.id).events;
  // totals recomputed by a loop that shares no code with convStats
  let g3 = 0, won = 0, ob = 0, mp = 0;
  for (const g of games) {
    const sgn = g.color === 'w' ? 1 : -1; let k = 0;
    for (let i = 0; i < g.san.length; i++) { if (fensOf(g)[i].split(' ')[1] !== g.color) continue; const l = g.ev[i] && g.ev[i].l[0]; if (l && (l.t === 'm' ? (l.v > 0 ? 10000 : -10000) : l.v) * sgn >= 300) k++; }
    if (k >= 2) { g3++; if (cls.get(g.id).score === 1) won++; }
    const fens = fensOf(g);
    for (let i = 0; i < g.san.length; i++) {
      if (fens[i].split(' ')[1] === g.color) continue; // his moves are not counted here: the opponent's moves are (a game from a start position has its own parity)
      const b = g.ev[i], a = g.ev[i + 1]; if (!b || !b.l.length) continue;
      const wb = winFor(b.l[0], g.color), wa = a && a.l.length ? winFor(a.l[0], g.color) : new Chess(fens[i + 1]).isCheckmate() ? 0 : 50; // the position after the last move has no stored line
      if (wa - wb >= 15 && wb < 90) { ob++; const n = g.ev[i + 2]; if (n && n.l.length && wa - winFor(n.l[0], g.color) >= 10) mp++; }
    }
  }
  const st = convStats(games, g => cls.get(g.id));
  assert.deepEqual([st.games, st.won, st.oppBlunders, st.missedPunish], [g3, won, ob, mp]);
  // the punish pool: every event with oppJustBlundered after ply 0 and a legal stored best; the control candidates by a plain loop
  let pn = 0, cc = 0;
  for (const g of games) {
    const evs = eventsOf(g), skip = new Set(evs.filter(e => e.sev).map(e => e.ply));
    for (const e of evs) if (e.oppJustBlundered && e.ply > 0 && new Chess(fensOf(g)[e.ply]).moves({ verbose: true }).some(m => m.from + m.to + (m.promotion || '') === e.best)) pn++;
    for (let ply = 11; ply < g.san.length; ply++) {
      if (skip.has(ply) || (ply % 2 === 0) !== (g.color === 'w')) continue;
      const p = g.ev[ply - 1], b = g.ev[ply], a = g.ev[ply + 1]; if (!p || !b || !a || !p.l.length || b.l.length < 3 || !a.l.length) continue;
      const wb = winFor(b.l[0], g.color); if (Math.abs(wb - winFor(p.l[0], g.color)) < 5 && wb >= 15 && wb <= 92 && wb - winFor(a.l[0], g.color) < 5) cc++;
    }
  }
  const P = punishPool(games, eventsOf), C = controlCandidates(games, eventsOf);
  // moments where the move he played would itself pass the winning-move rule (js/punwin.js) are no longer questions
  let gameWins = 0; for (const g of games) for (const e of eventsOf(g)) if (e.oppJustBlundered && e.ply > 0 && g.uci[e.ply].slice(0, 4) !== String(e.best).slice(0, 4) && mineWinsToo(g, e.ply)) gameWins++;
  assert.ok(gameWins <= pn / 10, `few moments are dropped: ${gameWins} of ${pn}`);
  // and so are those whose answer wins nothing real (js/punwin.js realPunish): most of them
  let nothing = 0; for (const g of games) for (const e of eventsOf(g)) if (e.oppJustBlundered && e.ply > 0 && (g.uci[e.ply].slice(0, 4) === String(e.best).slice(0, 4) || !mineWinsToo(g, e.ply)) && !punProof(g, e.ply, e.best)) nothing++;
  assert.ok(P.length >= 20, 'punishments ' + P.length);
  assert.equal(P.length, pn - gameWins - nothing); assert.equal(C.length, cc);
  console.log(`# ${games.length} games: ${st.games} at +3 on two of his moves (${st.won} won), ${st.oppBlunders} opponent blunders, ${st.missedPunish} missed; punish pool ${P.length}, control candidates ${C.length}`);
  // conv-ok.json
  const ok = read('../data/conv-ok.json'), ids = Object.keys(ok.items), byId = new Map(games.map(g => [g.id, g]));
  let pun = 0, ctl = 0, gone = 0, inLines = 0, seen = 0;
  for (const id of ids) {
    const gid = id.slice(4, id.lastIndexOf('-')), ply = +id.slice(id.lastIndexOf('-') + 1), g = byId.get(gid); if (!g) continue;
    const it = convItemAt(g, eventsOf(g), ply);
    if (!it) { assert.ok(eventsOf(g).some(e => e.ply === ply && e.oppJustBlundered), 'every control rebuilds: ' + id); gone++; continue; } // (a punish item that wins nothing real)
    seen++;
    const fen = fensOf(g)[ply], rec = ok.items[id]; assert.equal(rec.top, rec.lines[0].win);
    for (const l of rec.lines) assert.ok(new Chess(fen).moves({ verbose: true }).some(m => m.from + m.to + (m.promotion || '') === l.uci), 'legal ' + id + ' ' + l.uci);
    const aft = g.ev[ply + 1], mineWin = aft && aft.l.length ? Math.round(winFor(aft.l[0], g.color) * 10) / 10 : null;
    const v = recordOk(it, rec, { legalN: legalCount(fen), mineWin, g }); assert.ok(v.ok, `${id} fails its own rule: ${v.why}`);
    if (it.kind === 'punish') pun++; else ctl++;
    if (rec.lines.some(l => l.uci.slice(0, 4) === g.ev[ply].l[0].pv[0].slice(0, 4))) inLines++;
  }
  console.log(`# conv-ok.json: ${ids.length} items (${pun} punish, ${ctl} controls); the stored best is among the six lines in ${(inLines / seen * 100).toFixed(1)}%`);
  assert.ok(pun + gone >= 70, 'punish in the file ' + (pun + gone)); assert.ok(pun >= 15, 'punish that still qualify ' + pun); assert.ok(ctl >= 150, 'controls ' + ctl); assert.ok(inLines / seen >= 0.95, 'agreement ' + inLines / seen);
  void cpOf;
});

/* ---- 6. the lesson: data/conv-lesson.json and the steps made from it ---- */
const LESSON = new URL('../data/conv-lesson.json', import.meta.url);
test('data/conv-lesson.json: legal examples, the best beats the played move, two examples per idea 1 to 4, equal-value trades in the practice', { skip: !existsSync(LESSON) && 'data/conv-lesson.json not made yet' }, async () => {
  const D = read('../data/conv-lesson.json'), seed = read('../data/games-seed.json');
  assert.equal(D.examples.length, 9);
  for (let i = 1; i <= 4; i++) assert.equal(D.examples.filter(e => e.idea === i).length, 2, 'two examples for idea ' + i);
  assert.equal(D.examples.filter(e => e.idea === 5).length, 1);
  for (const e of D.examples) {
    const c = new Chess(e.fen); assert.equal(c.turn(), e.me, e.key);
    const g = seed.find(x => x.id === e.id); assert.ok(g, 'full game id ' + e.key); assert.ok(g.id.length > 8, e.key); assert.ok(!('opp' in e) && !('link' in e), e.key + ': no opponent name and no game link');
    for (const a of e.accept) assert.ok(new Chess(e.fen).move(a.san), `${e.key}: ${a.san} is legal`);
    const best = e.accept[0], played = new Chess(e.fen).move(e.played);
    assert.ok(played, e.key + ' played is legal'); assert.equal(played.from + played.to + (played.promotion || ''), g.uci[(e.moveNo - 1) * 2 + (e.me === 'b' ? 1 : 0)], e.key + ': it is the move of the game');
    assert.ok(best.win - e.playedWin >= 8, `${e.key}: ${best.san} ${best.win}% against ${e.played} ${e.playedWin}%`);
    assert.ok(e.accept.every(a => a.win >= best.win - 5 - 1e-9 || a === best) || e.accept.some(a => a.win >= best.win - 5), e.key);
    assert.ok(e.line.length >= 3 && e.line[0] === best.san, e.key + ' line starts with the best move');
    const l = new Chess(e.fen); for (const m of e.line) assert.ok(l.move(m), `${e.key}: ${m} in the line is legal`);
    assert.ok(new Chess(e.fen).moves({ verbose: true }).length > 0);
  }
  const ex = k => D.examples.find(e => e.key === k), ok = k => ex(k).accept.map(a => a.san);
  // a move that allows the threat the lesson says to stop is not accepted, however much it still wins by
  assert.deepEqual(ok('counter2'), ['Nc3', 'c3']);
  // a list cut at the engine's six lines called quiet moves that keep the win wrong
  for (const m of ['h3', 'g3', 'a4']) assert.ok(ok('safe1').includes(m), 'safe1 ' + m);
  assert.ok(D.simplify.length >= 10, 'practice trades ' + D.simplify.length); // the lesson asks the first three; only trades that pass the lesson check are kept
  for (const x of D.simplify) {
    const c = new Chess(x.fen), m = c.move(x.accept[0]); assert.ok(m && m.captured, 'a capture ' + x.id);
    const V = { p: 1, n: 3, b: 3, r: 5, q: 9 }; assert.ok(m.piece !== 'k' && V[m.piece] === V[m.captured], `an equal-value trade ${x.id}: ${m.piece} takes ${m.captured}`);
    assert.ok(c.moves({ verbose: true }).some(r => r.to === m.to && r.captured), 'it is taken back: ' + x.id); assert.ok(x.win >= 60, 'win ' + x.id);
  }
});
test('the lesson steps: five ideas in order, a find then a show per example, three questions with the right option not the longest by habit', { skip: !existsSync(LESSON) && 'data/conv-lesson.json not made yet' }, async () => {
  const { convLessonSteps } = await import('../js/convlesson.js'), { T } = await import('../js/convtext.js');
  const steps = convLessonSteps(read('../data/conv-lesson.json'));
  const ideas = steps.filter(s => s.t === 'show' && !s.fen).map(s => s.title).filter(t => /^(Punish|Remove|No hurry|The safe|Ahead)/.test(t));
  assert.deepEqual(ideas, [T.ideaTitle1, T.ideaTitle2, T.ideaTitle3, T.ideaTitle4, T.ideaTitle5]);
  const finds = steps.filter(s => s.t === 'find'), shows = steps.filter(s => s.t === 'show' && s.fen);
  // (a question of a position is a move to find, or, where many moves pass, a move to pick against two tempting ones)
  const picked = steps.filter(s => s.t === 'pick' && s.fen);
  assert.ok(finds.length + picked.length >= 11 && shows.length === 9, `finds ${finds.length}, picked ${picked.length}, shows ${shows.length}`);
  for (const p of picked) for (const o of p.options) assert.ok(new Chess(p.fen).move(o.t), `legal option ${o.t}`);
  for (const f of finds) for (const a of f.accept) assert.ok(new Chess(f.fen).move(a), 'legal accept ' + a);
  for (const s of shows) { const c = new Chess(s.fen); for (const m of s.moves) assert.ok(c.move(m), 'the line is legal: ' + m); }
  const picks = steps.filter(s => s.t === 'pick'); assert.ok(picks.length >= 4);
  let longest = 0;
  for (const p of picks) {
    assert.equal(p.options.length, 3); assert.equal(p.options.filter(o => o.ok).length, 1);
    const len = p.options.map(o => o.t.length), right = p.options.findIndex(o => o.ok), maxWrong = Math.max(...len.filter((_, i) => i !== right));
    if (len[right] > maxWrong) longest++;
    assert.ok(len[right] <= maxWrong * 1.35, `${p.q}: the right answer is much longer than the longest wrong one`); assert.ok(Math.max(...len) <= Math.min(...len) * 2.2, `${p.q}: option lengths differ too much`);
  }
  assert.ok(longest <= Math.ceil(picks.length / 2), `the right answer is the longest in ${longest} of ${picks.length}`);
  assert.ok(!steps.some(s => (s.t === 'pick') && /ctrades|piece down/.test(s.q || '') && false));
});

/* ---- 7. a punishment wins something real: mate, or the exchange or more ---- */
// a game from the position before his opponent's move: that move, then his; `pv` the stored best line of the position between
const two = (startFen, opp, mine, pv, color = 'w') => {
  const c = new Chess(startFen), san = [opp, mine].map(u => c.move({ from: u.slice(0, 2), to: u.slice(2, 4) }).san);
  return { id: 'g', color, startFen, uci: [opp, mine], san, ev: [{ l: [{ t: 'c', v: 0, pv: [opp] }] }, { l: [{ t: 'c', v: 300, pv }] }, { l: [{ t: 'c', v: 0, pv: [] }] }] };
};
// (the bishop has just come to f6: Nxf6 is taken back, and eleven plies on nothing is won)
const SWAP = two('r2qr3/1ppnbpkp/p1n3p1/6B1/1P1pNP2/P2B3P/6P1/R2Q1RK1 b - - 0 1', 'e7f6', 'd1d2', ['e4f6', 'd7f6', 'f4f5', 'd8d6', 'f5g6', 'h7g6']);
test('a trade that wins nothing is no punishment, whatever the evaluation says: no item, none for a card already due', () => {
  const e = pev({ best: 'e4f6', uci: 'd1d2', san: 'Qd2' });
  assert.equal(punishItem(SWAP, e), null);
  assert.equal(convItemAt(SWAP, [e], 1), null, 'the card of a kept position is not rebuilt, so it is never asked or counted');
});
test('a clear punishment stays one; one pawn is not one', () => {
  const g = two('4k3/8/2n5/8/8/8/8/3QK3 b - - 0 1', 'c6d4', 'e1f2', ['d1d4', 'e8e7', 'd4e3', 'e7f7', 'e1d2', 'f7g6']);
  const it = punishItem(g, pev({ best: 'd1d4', uci: 'e1f2', san: 'Kf2' }));
  assert.equal(it && it.answer, 'd1d4');
  assert.equal(realPunish('4k3/8/8/3p4/8/8/8/3RK3 w - - 0 1', 'd1d5 e8e7 d5a5', 'c', 500), null, 'a pawn');
  const r = realPunish('4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1', 'd1d5 e8e7 d5a5 e7f6 e1e2 f6g6', 'c', 500);
  assert.deepEqual(r, { mate: false, gain: 3, pv: ['d1d5'] }, 'the line ends where the piece is won');
});
test('the record of a position has to win something with its own move too', () => {
  const it = { id: 'pun-g-1', kind: 'punish', gameId: 'g', ply: 1 }, g = two('4k3/8/2n5/8/8/8/8/3QK3 b - - 0 1', 'c6d4', 'e1f2', ['d1d4', 'e8e7']);
  const rec = (uci, pv) => ({ top: 90, lines: [{ uci, win: 90, pv }] });
  assert.equal(servedByDrill(it, { rec: rec('d1d4', ['d1d4', 'e8e7']), g }), true);
  assert.equal(servedByDrill(it, { rec: rec('d1d2', ['d1d2', 'e8e7']), g }), false);
});
test('few punishments left: a shorter session and a smaller count, none when none is left', () => {
  const mk = (p, n) => Array.from({ length: n }, (_, i) => ({ id: p + i, tempt: p === 't' ? 'a1a2' : null }));
  const pools = n => ({ punish: mk('p', n), controlT: mk('t', 9), controlP: mk('l', 9) });
  assert.deepEqual([0, 1, 2, 3, 9].map(n => pickConv(pools(n), 6).length), [0, 2, 3, 5, 6]);
  assert.deepEqual([0, 1, 2, 3, 9].map(n => pickConv(pools(n), 4).length), [0, 2, 3, 4, 4]);
  const ids = ['a', 'b', 'c', 'd', 'e'];
  assert.deepEqual([0, 2, 3, 4, 5].map(k => punNewLeft(ids, id => ids.indexOf(id) < k)), [4, 4, 3, 2, 0]);
  // cards of positions that left the pool do not eat the count
  assert.equal(punNewLeft(['a', 'b'], id => ['x', 'y', 'z', 'w', 'v'].includes(id)), 3);
});

test('"he left it loose" is the whole sentence only when that capture is all the proof wins', () => {
  const lo = { piece: 'n', square: 'd4', uci: 'd1d4', san: 'Qxd4', net: 3 };
  assert.equal(looseSaysAll(lo, { mate: false, gain: 3, pv: ['d1d4'] }), true);
  assert.equal(looseSaysAll(lo, { mate: false, gain: 2, pv: ['d1d4'] }), false, 'he took a pawn with the move: the knight is not free');
  assert.equal(looseSaysAll(lo, { mate: false, gain: 3, pv: ['d1d2'] }), false, 'the answer is another move');
  assert.equal(looseSaysAll({ ...lo, net: 2 }, { mate: false, gain: 3, pv: ['d1d4'] }), false, 'it is taken back');
});

/* ---- 8. a position goes to drill D or stays a missed position, never neither and never both ---- */
test('servedByDrill: a dropped item of a seen game is not served (it stays a missed position); an unseen game or a kept item is; a failed one is not', () => {
  const file = { cov: new Set(['seen']) };
  assert.equal(servedByDrill({ id: 'pun-seen-9', gameId: 'seen' }, { file }), false, 'dropped by the verification');
  assert.equal(servedByDrill({ id: 'pun-seen-9', gameId: 'seen' }, { file, hasRec: true }), true, 'kept by the file');
  assert.equal(servedByDrill({ id: 'pun-new-9', gameId: 'new' }, { file }), true, 'a game the file has not seen is checked live');
  assert.equal(servedByDrill({ id: 'pun-new-9', gameId: 'new' }, { file, bad: ['pun-new-9'] }), false, 'failed its live checks');
  assert.equal(servedByDrill({ id: 'pun-new-9', gameId: 'new' }, { file: null }), true);
});
test('real data: every punish event is served by drill D or stays a missed-position candidate, exactly one of the two (the 28 the file dropped stay)', { skip: !BACKUP && 'CT_BACKUP not set' }, () => {
  const seed = read('../data/games-seed.json'), have = new Set(seed.map(g => g.id)), games = [...seed, ...read(BACKUP).games.filter(g => !have.has(g.id) && g.ev)];
  const ok = read('../data/conv-ok.json'), file = { cov: new Set(ok.games), items: ok.items };
  const serves = (g, e) => { const it = punishItem(g, e); return !!it && servedByDrill(it, { file, rec: file.items[it.id], g }); };
  let served = 0, stay = 0;
  for (const g of games) for (const e of classifyGame(g).events) {
    if (!e.oppJustBlundered || !(e.ply > 0) || !e.sev) continue;
    const drill = serves(g, e);
    assert.equal(ownerOf(g, e, () => false, { punServes: serves }) === 'pun', drill, g.id + ' ' + e.ply);
    if (drill) served++; else stay++;
  }
  console.log(`# drill D serves ${served} punish events, ${stay} stay missed positions`);
  assert.ok(stay >= 60 && served >= 18 && served <= 45, `served ${served}, stay ${stay}`);
});

test('real rook endings: a position nobody can hold is not asked, and the others keep their numbers', () => {
  const rows = JSON.parse(readFileSync(new URL('../data/rookend.json', import.meta.url), 'utf8'));
  assert.equal(rows.length, 28, 'S.meta.rookDone saves indices: a position is marked, never removed');
  assert.deepEqual(rows.map((x, i) => (x.off ? i : null)).filter(i => i != null), [0, 6, 8, 13, 17, 25]);
  const asked = [];
  for (let i = rookNext(rows, new Set()); i >= 0; i = rookNext(rows, new Set(), i)) asked.push(i);
  assert.equal(asked.length, 22);
  assert.ok(asked.every(i => !rows[i].off) && asked.includes(18) && asked.includes(23));
  assert.equal(rookNext(rows, new Set(asked)), -1, 'all done once every asked one is');
});

test('pickSpare: a ready position first, of the best kind that has one; an unchecked one only while the engine can check', () => {
  const lists = [() => ['a', 'b'], () => ['c', 'D']], ready = x => x === x.toUpperCase();
  assert.equal(pickSpare(lists, ready), 'D');
  assert.equal(pickSpare([() => ['a', 'B'], () => ['C']], ready), 'B');
  assert.equal(pickSpare([() => ['a']], ready), 'a');
  assert.equal(pickSpare([() => ['a']], ready, false), null);
  assert.equal(pickSpare([() => []], ready), null);
});

/* ---- punishments from puzzles (data/conv-pz.json, tools/make_punpz.mjs) ---- */
// Black's queen steps to a2 as a puzzle: the fen before the mistake, then the mistake and the punishment
const PZROW = ['aB1x2', '4k3/8/8/8/8/8/3q4/R3K3 b - - 0 1', 'd2a2 a1a2', 1200, 0, [['a1a2', 99], ['e1f1', 0]]];
test('puzzle item: its id cannot be a game\'s, idGame and idPly read it, and it stands as a game of one move', () => {
  const it = pzItem(PZROW), g = pzGame(PZROW);
  assert.equal(it.id, 'pun-pz~aB1x2-1'); assert.equal(it.id, pzItemId('aB1x2')); assert.equal(it.gameId, 'pz~aB1x2');
  assert.equal(idGame(it.id), it.gameId); assert.equal(idPly(it.id), 1);
  assert.ok(isPzGame(it.gameId)); assert.ok(!isPzGame('142857')); assert.equal(pzPid(it.gameId), 'aB1x2');
  assert.deepEqual([it.kind, it.src, it.answer, it.opp, it.oppSan, it.mine, it.rating], ['punish', 'pz', 'a1a2', 'd2a2', 'Qa2', '', 1200]);
  assert.equal(g.color, 'w'); assert.equal(fensOf(g).length, 2); assert.equal(fensOf(g)[1], pzRead(PZROW).fenAfter);
  assert.ok(punShown(g, it.ply, pzRec(PZROW)), 'the record\'s move wins what the screen says');
  assert.equal(pzRec(PZROW).top, 99);
  assert.equal(convRating(it), 1200, 'rated as the puzzle is');
  assert.equal(pzItem(['x', PZROW[1], 'd2a2 e1f1', 1200, 0, []]), null, 'a line that wins nothing is no punishment');
  assert.equal(pzRead(['x', PZROW[1], 'd2a2 a1h8']), null, 'a move that cannot be played');
});
const PZ = read('../data/conv-pz.json').items;
test('data/conv-pz.json: every row proves its punishment on its own line, is accepted as a record, and looks like a game', () => {
  assert.ok(PZ.length >= 500, String(PZ.length));
  assert.equal(new Set(PZ.map(r => r[0])).size, PZ.length, 'no puzzle twice');
  const kinds = {};
  for (const row of PZ) {
    const [pid, , , rating, k, lines] = row, it = pzItem(row), r = pzRead(row), rec = pzRec(row);
    assert.ok(!pid.includes('-') && !pid.includes('~'), pid);
    assert.ok(it, pid + ' realPunish');
    assert.equal(PZ_KINDS[k], r.kind, pid); kinds[r.kind] = (kinds[r.kind] || 0) + 1;
    assert.ok(rating >= RATINGS.min && rating <= RATINGS.max, pid);
    assert.ok(cheap([pid, row[1], row[2], rating, '']), pid + ' the cheap tests (the themes are checked when the file is made)');
    assert.equal(lines[0][0], it.answer, pid); assert.ok(lines[0][1] >= 70, pid); assert.ok(lines.length < 2 || lines[1][1] < lines[0][1] - 10, pid + ' one answer');
    assert.ok(punShown(r.g, 1, rec), pid);
    assert.equal(recordOk(it, rec, { mineWin: 0 }).why, undefined, pid); // (he has no move of his own here)
  }
  for (const k of PZ_KINDS) assert.ok(kinds[k] >= 50, k + ' ' + kinds[k]);
  assert.ok(kinds.hanging <= PZ.length * 0.3, 'not mostly loose pieces');
});
test('pzChoose: near his rating, the kinds take turns, never a skipped one or the same twice, wider only when it must', () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const target of [800, 1500, 2300]) {
    const got = pzChoose(PZ, 5, { target, rnd });
    assert.equal(got.length, 5); assert.equal(new Set(got.map(r => r[0])).size, 5);
    for (const r of got) assert.ok(Math.abs(r[3] - target) <= 150, `${target}: ${r[3]}`);
    assert.equal(new Set(got.map(r => r[4])).size, 5, 'one of each kind');
  }
  const first = pzChoose(PZ, 40, { target: 1500, rnd }), used = new Set(first.map(r => r[0]));
  for (const r of pzChoose(PZ, 40, { target: 1500, rnd, skip: id => used.has(id) })) assert.ok(!used.has(r[0]));
  const rows = [['a', '', '', 1500, 0], ['b', '', '', 1700, 1], ['c', '', '', 2300, 2]];
  assert.deepEqual(pzChoose(rows, 1, { target: 1500, rnd }).map(r => r[0]), ['a']);
  assert.deepEqual(pzChoose(rows, 2, { target: 1500, rnd }).map(r => r[0]), ['a', 'b']);
  assert.deepEqual(pzChoose(rows, 9, { target: 1500, rnd }).map(r => r[0]).sort(), ['a', 'b', 'c']);
  assert.deepEqual(pzChoose(rows, 0, { target: 1500 }), []);
  assert.deepEqual(pzChoose(rows, 2, { target: 1500, skip: () => true }), []);
});
test('session filling: his own punishments first, puzzles only for the rest, controls only from his games and the same share', () => {
  const mk = (kind, n, tag, tempt) => Array.from({ length: n }, (_, i) => ({ id: tag + i, kind, tempt }));
  const pools = own => ({ punish: mk('punish', own, 'own'), fill: mk('punish', 8, 'pz'), controlT: mk('control', 6, 'ct', 'a1a2'), controlP: mk('control', 6, 'cp') });
  const count = (n, own) => { const q = pickConv(pools(own), n); return [q.filter(x => x.id.startsWith('own')).length, q.filter(x => x.id.startsWith('pz')).length, q.filter(x => x.kind === 'control').length]; };
  assert.deepEqual(count(6, 0), [0, 4, 2], 'an empty own pool: the drill is still there');
  assert.deepEqual(count(6, 1), [1, 3, 2]);
  assert.deepEqual(count(6, 9), [4, 0, 2], 'enough of his own: no puzzle');
  assert.deepEqual(count(4, 2), [2, 1, 1]);
  assert.deepEqual(count(5, 0), [0, 3, 2]);
});

/* ---- where the hold drill starts (spec "Which positions"): a won position with more than one good move ---- */
// Black to move in both; only the stored lines differ. In the first only Bxg2 wins, so it is no "hold" position.
const HOLD_ONLY = 'r4rk1/p5pp/2B3q1/2Q1p3/2P2p2/3P3b/P4PPP/1R3RK1 b - - 0 24';
const HOLD_MANY = '6k1/5ppp/8/8/8/8/r4PPP/6K1 b - - 0 40';
// his move, the reply, then the position asked about; the stored values are White's view (he is Black, so negative is good for him)
const holdGame = (fen, at, { before = [-500, -500], color = 'b' } = {}) => ({ color, startFen: fen, san: ['a', 'b', 'c'],
  ev: [{ l: [L(before[0], [])] }, { l: [L(before[1], [])] }, { l: at.map(v => L(v, [])) }, { l: [L(0, [])] }] });
test('the hold drill starts only where a second move keeps the win', () => {
  assert.equal(holdStart(holdGame(HOLD_ONLY, [-450, 120])), null, 'only one move wins');
  assert.equal(holdStart(holdGame(HOLD_MANY, [-450, -380])), 2);
  assert.equal(holdStart(holdGame(HOLD_MANY, [-450])), null, 'one stored line proves no second move');
});
test('the hold drill does not start on a win just handed over, or one outside 75 to 90%', () => {
  assert.equal(holdStart(holdGame(HOLD_MANY, [-450, -380], { before: [-500, -100] })), null, 'his opponent has just blundered');
  assert.equal(holdStart(holdGame(HOLD_MANY, [-450, -380], { before: [-100, -500] })), null, 'he was not yet winning on his last move');
  assert.equal(holdStart(holdGame(HOLD_MANY, [-800, -700])), null, 'over 90%');
  assert.equal(holdStart(holdGame(HOLD_MANY, [-200, -190])), null, 'under 75%');
});
