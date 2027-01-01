// The easy questions of "Count the swap", "His threats" and "Punish his mistake" (data/easy-*.json, tools/make_easy.mjs): every shipped row
// proved again from the board and its stored engine lines, and who gets them. No engine is needed here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { winFor, VAL } from '../js/core.js';
import { isLow, easyDrill, drillStart, EASY_DRILL_UNDER } from '../js/level.js';
import { swapOf } from '../js/see.js';
import { staticItem, swapRating, EASY_SWAP_FROM, swapChips } from '../js/swap.js';
import { pzItem, pzRead, pzRec, pzPid, judgeMove } from '../js/conv.js';
import { thrFacts, threatAt, easyThrGame, easyThrItem, isEasyGame } from '../js/threat.js';
import { typeSays } from '../js/thrtext.js';
import { SWAP_STEPS, swapShape, threatShape, threatJudge, PUNISH_KINDS, numberSwaps } from '../tools/make_easy.mjs';

const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const SWAP = read('../data/easy-swap.json').items, PUN = read('../data/easy-punish.json').items, THR = read('../data/easy-threats.json').items;
const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const uciMove = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
// at least 60 below 1000, spread: every hundred from 400 to 1000 has some
const spread = (levels, name) => {
  assert.ok(levels.filter(l => l < 1000).length >= 60, `${name}: ${levels.filter(l => l < 1000).length} below 1000`);
  assert.ok(levels.every(l => l >= 400 && l <= 1200), `${name}: levels ${Math.min(...levels)}..${Math.max(...levels)}`);
  for (const lo of [400, 600, 800]) assert.ok(levels.filter(l => l >= lo && l < lo + 200).length >= 8, `${name}: few at ${lo}`);
};

test('who gets the easy questions: a low level, until the drill rating reaches 1100', () => {
  assert.equal(easyDrill(450, 450), true);
  assert.equal(easyDrill(450, EASY_DRILL_UNDER - 1), true);
  assert.equal(easyDrill(450, EASY_DRILL_UNDER), false);
  for (const level of [1300, 1500, 2100, null, undefined]) for (const rating of [400, 900, 1400]) assert.equal(easyDrill(level, rating), false, `${level} ${rating}`);
  assert.equal(isLow(1300), false);
  // a drill with its own easy questions starts from the level, whatever the puzzle rating says; above LOW it starts where it always did
  for (const usual of [1200, 1400]) assert.equal(drillStart(1300, null, usual), usual);
});

test('above the low levels the app never loads or asks an easy one', () => {
  // each of the three files is read in one place, behind the gate (or a card saved while it was open)
  for (const f of ['easy-swap', 'easy-punish', 'easy-threats']) assert.equal(app.split(`data/${f}.json')`).length - 1, 1, f);
  for (const gate of ['const swapEasy = () => easyDrill(knownLevel(), swapState().rating);', 'const thrEasy = () => easyDrill(knownLevel(), thrState().rating);', 'const punEasy = () => easyDrill(knownLevel(), punState().rating);']) assert.ok(app.includes(gate), gate);
  assert.ok(app.includes("if (PUN_EASY || !(punEasy() || Object.values(S.deck).some(d => d.kind === 'pun' && d.ez))) return;"));
  assert.ok(app.includes("if (THR_EASY || !(thrEasy() || Object.values(S.deck).some(d => d.kind === 'thr' && isEasyGame(d.gameId)))) return;"));
  // and the usual pools hold none of them
  const usual = read('../data/conv-pz.json').items, easy = new Set(PUN.map(r => r[0]));
  assert.equal(usual.filter(r => easy.has(r[0])).length, 0);
  assert.ok(read('../data/swaps.json').items.every(r => r.n < EASY_SWAP_FROM && !r.level));
});

test('the files are in the offline shell and none is preloaded', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const f of ['easy-swap', 'easy-punish', 'easy-threats']) { assert.ok(sw.includes(`'./data/${f}.json'`), f); assert.ok(!html.includes(f), f); }
});

// A saved card names a swap row by its number, so a rebuilt file may never give a number to another position (e2e/easy.mjs: what the app does
// with the card of a dropped one)
test('Count the swap: an unchanged position keeps its number, a new one takes a number never used', () => {
  const row = (fen, more) => ({ fen, uci: 'a1a2', net: 1, level: 400, ...more }), ns = x => x.items.map(r => r.n);
  const first = numberSwaps({ items: [row('a', { n: 100000 }), row('b', { n: 100001 })] }, [row('c'), row('b', { level: 500 })]);
  assert.deepEqual([ns(first), first.next], [[200000, 100001], 200001]);
  const second = numberSwaps(first, [row('b')]); // c is dropped
  assert.deepEqual([ns(second), second.next], [[100001], 200001]);
  const third = numberSwaps(second, [row('b'), row('c'), row('b', { uci: 'a1a3' })]); // c comes back: not as the card it was
  assert.deepEqual([ns(third), third.next], [[100001, 200001, 200002], 200003]);
  const file = read('../data/easy-swap.json');
  assert.ok(file.items.every(r => r.n < file.next), 'next is above every number in use');
  assert.deepEqual(numberSwaps(file, file.items), { next: file.next, items: file.items });
});

test('Count the swap: every easy question is the exchange its level asks for, and the answer is the board\'s', () => {
  const seen = new Set(), ns = new Set();
  for (const row of SWAP) {
    const name = `${row.n} ${row.fen} ${row.uci}`, step = SWAP_STEPS.find(s => s.level === row.level);
    assert.ok(row.n >= EASY_SWAP_FROM && !ns.has(row.n) && step, name); ns.add(row.n);
    assert.ok(!seen.has(row.fen), `twice: ${name}`); seen.add(row.fen);
    const c = new Chess(row.fen), m = uciMove(c, row.uci); assert.ok(m.captured, name);
    const shape = swapShape(row.fen, row.uci); assert.ok(shape && step.ok(shape), name);
    assert.equal(swapOf(row.fen, row.uci).net, row.net, name);
    const it = staticItem(row);
    assert.equal(it.net, row.net, name); assert.equal(swapRating(it), row.level, name);
    assert.ok(swapChips(it).includes(row.net), name);
  }
  spread(SWAP.map(r => r.level), 'swap');
});

test('His threats: every easy question has the threat (or none) its lines prove', () => {
  const seen = new Set();
  for (const row of THR) {
    const name = `${row.id} ${row.k} ${row.fen} ${row.m}`;
    assert.ok(!seen.has(row.id), name); seen.add(row.id);
    const before = new Chess(row.fen), mover = before.turn(), me = mover === 'w' ? 'b' : 'w';
    const moved = before.moves({ verbose: true }).find(x => x.from + x.to + (x.promotion || '') === row.m); assert.ok(moved, name);
    const shape = threatShape(row.fen, moved).find(s => s.kind === row.k); assert.ok(shape, `the board: ${name}`);
    const g = easyThrGame(row), after = new Chess(row.fen); uciMove(after, row.m);
    assert.ok(isEasyGame(g.id) && g.color === me, name);
    const nm = g.thr.p[1].nm, wb = winFor(g.ev[1].l[0], me);
    assert.equal(threatJudge(shape, after.fen(), moved.to, nm, me, wb, row.w0), true, name);
    const it = easyThrItem(g, row); assert.ok(it, name);
    assert.equal(it.kind, row.k === 'none' ? 'none' : 'threat', name); assert.equal(it.step2, false, name); assert.equal(it.rating, row.level, name);
    // every move of the stored lines is legal where he passes, and the words about it can be worked out
    for (const l of nm) { const c = new Chess(after.fen().replace(/ [wb] (\S+) \S+ /, ` ${me === 'w' ? 'b' : 'w'} $1 - `)); uciMove(c, l.pv[0]); }
    const F = thrFacts(g, it); assert.ok(F.lastSan && F.threatSan, name);
  }
  spread(THR.map(r => r.level), 'threats');
  for (const k of ['loose', 'bigger', 'mate', 'none']) assert.ok(THR.filter(r => r.k === k).length >= 8, `few ${k}`);
});

test('His threats: a piece the threat takes is named first, before any fork', () => {
  for (const row of THR) {
    const g = easyThrGame(row), it = easyThrItem(g, row); if (it.kind === 'none') continue;
    const F = thrFacts(g, it), says = typeSays(F);
    const m = new Chess(F.nm).move(F.threatSan);
    if (m.captured && VAL[m.captured] >= 3 && (F.type === 'fork' || F.type === 'capture')) assert.match(says[0], / takes your (knight|bishop|rook|queen) on /, `${row.id}: ${says.join(' ')}`);
  }
  const row = THR.find(r => r.id === 'jyTDz'); if (!row) return;
  const g = easyThrGame(row);
  assert.deepEqual(typeSays(thrFacts(g, easyThrItem(g, row))), ['Qxe5 takes your queen on e5.', 'It also hits two pieces: your knight on c3 and your bishop on e1.']);
});

test('Punish his mistake: every easy one wins something real, and no other move comes near', () => {
  const seen = new Set();
  for (const row of PUN) {
    const name = `${row[0]} ${row[1]} ${row[2]}`;
    assert.ok(!seen.has(row[0]), name); seen.add(row[0]);
    const r = pzRead(row), it = pzItem(row); // (prove: true)
    assert.ok(r && it && r.proof, name);
    assert.equal(pzPid(it.gameId), row[0], name); assert.equal(it.rating, row[3], name);
    const rec = pzRec(row), mate = !!r.proof.mate, top = rec.lines[0].win;
    assert.ok(mate || r.proof.gain >= 1, `nothing won: ${name}`);
    assert.ok(top >= 80, `not winning: ${name}`);
    // the puzzle's move is accepted, and every listed move the drill would not accept is clearly worse (an unlisted one is worse than the last)
    assert.equal(judgeMove(rec.lines, r.answer), true, `the answer is not accepted: ${name}`);
    for (const l of rec.lines) if (!judgeMove(rec.lines, l.uci)) assert.ok(mate ? top - l.win >= 5 : l.win <= 60 || top - l.win >= 25, `another good move ${l.uci} ${l.win}: ${name}`);
    assert.ok(!judgeMove(rec.lines, rec.lines[rec.lines.length - 1].uci), `every listed move is accepted: ${name}`);
  }
  spread(PUN.map(r => r[3]), 'punish');
  assert.equal(PUNISH_KINDS.length, 4);
});

test('His threats: a second capture counts as the threat only when it works (not one that is mated, or that the search refutes)', () => {
  const acc = id => { const row = THR.find(r => r.id === id); return row && threatAt(easyThrGame(row), 1).accepted; };
  for (const [id, only] of [['6KEHn', 'e4e3'], ['B9in1', 'h6g5']]) { const a = acc(id); if (a) assert.deepEqual(a, [only], id); }
  assert.ok(THR.some(r => acc(r.id).length > 1), 'others keep their second answer');
});
