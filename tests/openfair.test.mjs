// Fairness while learning an opening line (js/openfair.js): a good move from memory is not a miss; one missed move is asked again alone;
// a line he left is gone on with, for a day; a surprise's second best is not "wrong"; one count of lines per Openings row.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
import { alsoGood, transposes, nextRun, placeState, placeMidway, surVerdict, rowTrees, knownMoves, knownStart, moveKey, newPlies, letsTake, ALSO_MS } from '../js/openfair.js';
import { buildRegistry, learnPiece, walkPiece } from '../js/cards.js';
import { isolateMoves, movesName, oneName, heLine, unmaskHe } from '../js/i18n.js';
import { makeResume, contentId, TTL_MS } from '../js/resume.js';
import { WPIECES } from '../js/white.js';
import { EPIECES } from '../js/evans.js';
import { LiteWorker, haveLite } from '../tools/sfnode.mjs';

const store = new Map([['engineKind', 'lite']]);
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
globalThis.Worker = LiteWorker;
after(() => LiteWorker.killAll());

const line = (list, id) => list.find(P => P.id === id).moves.split(' ');
const lines = [...WPIECES, ...EPIECES].map(P => P.moves);
const maxLange = line(WPIECES, 'w-ml5-fxg7'), evans = line(EPIECES, 'ev-bc5'), ba5 = line(EPIECES, 'ev-ba5');

test('his moves in another order lead back into a line of his: at once, or a move later', () => {
  const own = ['Nf3 d5 g3 Nf6'];
  assert.equal(transposes({ lines: own, moves: ['g3', 'd5', 'Nf3', 'Nf6'], ply: 2, san: 'Nf3' }), 'now');
  const it = 'e4 e5 Nf3 Nc6 Bc4 Bc5';
  assert.equal(transposes({ lines: [it], moves: it.split(' '), ply: 2, san: 'Bc4' }), 'later');
  assert.equal(transposes({ lines: [it], moves: it.split(' '), ply: 2, san: 'h4' }), null);
});

test('without an engine: only a move that is at once a position of his lines; the line\'s own move and an illegal one never', async () => {
  const q = { lines: ['Nf3 d5 g3 Nf6'], side: 'w', moves: ['g3', 'd5', 'Nf3', 'Nf6'], ply: 2 };
  assert.equal(await alsoGood({ ...q, san: 'Nf3' }), false, 'the move asked itself');
  assert.equal(await alsoGood({ ...q, san: 'Ke2' }), false, 'illegal');
  assert.equal(await alsoGood({ lines, side: 'w', moves: maxLange, ply: 14, san: 'Bg5' }), null, 'no engine: not told, so not a miss');
});

test('an engine that does not answer in time, or fails: not told (null, never a miss), and not later than the limit', async () => {
  const t0 = Date.now();
  assert.equal(await alsoGood({ lines: [], side: 'w', moves: maxLange, ply: 14, san: 'Re1+', search: () => new Promise(() => {}), total: 300 }), null);
  assert.ok(Date.now() - t0 < 900, `${Date.now() - t0} ms`);
  assert.equal(await alsoGood({ lines: [], side: 'w', moves: maxLange, ply: 14, san: 'Re1+', search: async () => { throw new Error('gone'); } }), null);
  assert.equal(ALSO_MS, 1500);
});

test('a slow engine: its start is no part of the wait, a check of 2 s is waited for, a failed search runs once more on a fresh engine', async () => {
  const q = { lines: [], side: 'w', moves: ['e4', 'e5', 'Nf3'], ply: 2 };
  const answer = o => ({ l: o.only.map(u => ({ pv: [u], t: 'c', v: 30, dp: 16 })) });
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const slowStart = async (f, o) => answer(o);
  slowStart.up = () => wait(400);
  assert.equal(await alsoGood({ ...q, san: 'Nc3', search: slowStart, total: 200 }), true, 'the start is longer than the whole wait');
  const slow = async (f, o) => { await wait(2000); return answer(o); };
  assert.equal(await alsoGood({ ...q, san: 'd3', search: slow }), true, 'slower than the engine\'s thinking time');
  let n = 0;
  const once = async (f, o) => { if (!n++) throw new Error('died'); return answer(o); };
  once.restart = () => {};
  assert.equal(await alsoGood({ ...q, san: 'Bc4', search: once }), true, 'the second try answers');
  const dead = async () => { throw new Error('no engine'); };
  dead.up = async () => { throw new Error('Engine did not start'); };
  assert.equal(await alsoGood({ ...q, san: 'Be2', search: dead }), null, 'it never starts');
  // an engine that keeps crashing: one fresh start for the move asked, not one after another
  let asks = 0, restarts = 0;
  const crashing = async () => { asks++; throw new Error('crashed'); };
  crashing.up = async () => {}; crashing.restart = () => { restarts++; };
  assert.equal(await alsoGood({ ...q, san: 'h3', search: crashing }), null);
  assert.deepEqual([asks, restarts], [2, 1]);
});

test('the engine: a move as good as the line\'s is not a miss, a worse one is (Max Lange 8.fxg7, Evans 7.O-O)', { skip: !haveLite() && 'no engine' }, async () => {
  const engine = await import('../js/engine.js');
  await engine.search('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', { nodes: 20000 }); // loaded, as on a screen that asks
  const ask = (moves, ply, san) => alsoGood({ lines, side: 'w', moves, ply, san, search: (f, o) => engine.search(f, o), movetime: 30000, total: 30000 });
  const at = (moves, san) => moves.indexOf(san);
  assert.equal(maxLange[14], 'fxg7'); assert.equal(at(evans, 'O-O'), 12); assert.equal(at(ba5, 'O-O'), 12);
  assert.equal(await ask(maxLange, 14, 'Re1+'), true, '8.Re1+');
  assert.equal(await ask(evans, 12, 'cxd4'), true, '7.cxd4');
  assert.equal(await ask(maxLange, 14, 'Bg5'), false, '8.Bg5 gives a piece away');
  assert.equal(await ask(ba5, 12, 'Bd5'), false, '7.Bd5 in the 5...Ba5 line');
});

test('learning and review call a move good by the app\'s one rule (5 points), and a good verdict is not taken back', async () => {
  // the line's move at +0.40; his at 0.00 is under 4 points of winning chance below it, at -0.50 over 8
  const q = { lines: [], side: 'w', moves: ['e4', 'e5', 'Nf3'], ply: 2 };
  const search = his => async (fen, o) => ({ l: o.only.map((u, i) => ({ pv: [u], t: 'c', v: i ? his : 40, dp: 16 })) });
  assert.equal(await alsoGood({ ...q, san: 'Nc3', search: search(0) }), true);
  assert.equal(await alsoGood({ ...q, san: 'Nc3', search: search(-50) }), true, 'the same move, looked at again on a noisier search');
  assert.equal(await alsoGood({ ...q, san: 'd4', search: search(-50) }), false, 'a worse move stays a miss');
});

test('after a run from memory: what was missed comes again until it is right once without help; a clean run ends the lesson', () => {
  assert.deepEqual(nextRun({}), { do: 'plan' }, 'one clean run');
  assert.deepEqual(nextRun({ errors: 1, missed: [8] }), { do: 'redo', plies: [8] });
  assert.deepEqual(nextRun({ errors: 3, missed: [10, 8] }), { do: 'redo', plies: [8, 10] });
  assert.deepEqual(nextRun({ errors: 1, missed: [] }), { do: 'plan' });
  assert.deepEqual(nextRun({ knew: true }), { do: 'plan' }, '"I remember it": one clean run');
  assert.deepEqual(nextRun({ knew: true, errors: 1, missed: [8] }), { do: 'relearn' });
});

test('a line he left: gone on with the same day, at the same step and move; not after a day, a reset or a finished line', () => {
  let now = 1000;
  const mem = new Map(), AT = makeResume({ storage: () => ({ getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) }), now: () => now });
  const cid = reset => contentId([maxLange.join(' '), '9', String(reset)]);
  const state = { round: 'memory', errors: 1, weak: [14], redo: null, missedHere: true, slipped: true };
  AT.save('line:x', cid(0), 14, state);
  const n = maxLange.length, p = placeState(AT.load('line:x', cid(0)), n);
  assert.equal(p.step, 14); assert.equal(p.round, 'memory'); assert.deepEqual(p.weak, [14]); assert.equal(p.errors, 1); assert.ok(p.missedHere && p.slipped && !p.plan);
  assert.ok(placeMidway(p, 0));
  assert.ok(!placeMidway(placeState({ step: 0, round: 'guided' }, n), 0), 'at the start: nothing to start again');
  assert.ok(placeMidway(placeState({ step: 2, round: 'guided' }, n), 0));
  assert.ok(placeMidway(placeState({ step: 0, round: 'memory' }, n), 0));
  now += TTL_MS - 1; assert.ok(AT.load('line:x', cid(0)), 'still the same day');
  now += 2; assert.equal(placeState(AT.load('line:x', cid(0)), n), null, 'a day later');
  AT.save('line:x', cid(0), 14, state);
  assert.equal(AT.load('line:x', cid(123)), null, 'his openings were reset');
  AT.save('line:x', cid(0), 14, state); AT.clear('line:x');
  assert.equal(placeState(AT.load('line:x', cid(0)), n), null, 'finished');
  assert.equal(placeState({ step: n + 1, round: 'memory' }, n), null);
  assert.equal(placeState({ step: 3, round: 'x' }, n), null);
  assert.deepEqual(placeState({ step: 3, round: 'memory', redo: [99] }, n).redo, null);
});

test('a surprise: as good as the best is right; second best and still clearly better is good; else not', () => {
  assert.equal(surVerdict(80, 82), 'right');
  assert.equal(surVerdict(70, 85), 'good');
  assert.equal(surVerdict(60, 85), 'no');
  assert.equal(surVerdict(45, 55), 'no');
});

test('one count of lines per Openings row: White counts its Open Sicilian chapter, wherever it is said', () => {
  const white = { off: false }, najdorf = { off: false }, black = {};
  assert.deepEqual(rowTrees(white, { white, najdorf }), [white, najdorf]);
  assert.deepEqual(rowTrees(najdorf, { white, najdorf }), [white, najdorf]);
  assert.deepEqual(rowTrees(black, { white, najdorf }), [black]);
  const off = { off: true };
  assert.deepEqual(rowTrees(white, { white, najdorf: off }), [white]);
});

// The start of a line he already knows from another line of the same colour is not taught again.
const whiteTree = { key: 'white', side: 'w', P: WPIECES }, evTree = { key: 'evans', side: 'w', skip: 6, P: EPIECES };
const piece = (list, id) => list.find(P => P.id === id);
const chain = (list, P) => [...(P.requires || []).flatMap(r => chain(list, piece(list, r))), P];
// what learning these lines of a tree leaves: the learned lines and their cards
const learnt = (T, id, at = 1000) => {
  const reg = buildRegistry(T), cards = {}, lines = [...new Set(chain(T.P, piece(T.P, id)))];
  for (const P of lines) learnPiece({ reg, cards, P, today: '2026-01-01', now: at });
  return { reg, cards, lines, learnedAt: () => at };
};
const none = T => ({ reg: buildRegistry(T), cards: {}, lines: [] });
const start = (T, id, trees) => knownStart(piece(T.P, id), T.side === 'w' ? 0 : 1, knownMoves(trees, T.side === 'w' ? 0 : 1));

test('nothing learned anywhere: every move is taught, from move 1, a gambit\'s first moves too', () => {
  assert.equal(start(evTree, 'ev-trunk', [none(evTree)]), 0);
  assert.equal(start(evTree, 'ev-bc5', [none(evTree), none(whiteTree)]), 0);
});

test('moves of another line of the same colour count as known: an Evans line after a White line, and after the first Evans line', () => {
  // 1.e4, 2.Nf3, 3.Bc4 from a White line: the Evans trunk starts at 4.b4
  assert.equal(start(evTree, 'ev-trunk', [none(evTree), learnt(whiteTree, 'w-ml5-fxg7')]), 6);
  // the second Evans line: everything it shares with the first one is known (the first one's own first moves have no cards of their own)
  const n = start(evTree, 'ev-bc5', [learnt(evTree, 'ev-trunk'), none(whiteTree)]), P = piece(EPIECES, 'ev-bc5');
  assert.equal(n, P.from + P.from % 2);
  // and the other way round: a White line after an Evans line
  assert.equal(start(whiteTree, 'w-ml5-fxg7', [none(whiteTree), learnt(evTree, 'ev-trunk')]), 6);
});

test('a card alone makes its move known; the same position with another move does not', () => {
  const reg = buildRegistry(whiteTree), P = piece(WPIECES, 'w-ml5-fxg7'), { pos } = walkPiece(P), m = P.moves.split(' ');
  const card = [...reg.cards.values()].find(c => c.pos === pos[0] && c.san === m[0]);
  const known = knownMoves([{ reg, cards: { [card.id]: { learnedAt: 5 } } }], 0);
  assert.deepEqual([...known], [moveKey(pos[0], 'e4')]);
  assert.equal(knownStart(P, 0, known), 2);
  assert.equal(knownStart(P, 0, new Set([moveKey(pos[0], 'd4')])), 0);
});

test('learned before the opening was started over: not known', () => {
  const t = learnt(whiteTree, 'w-ml5-fxg7', 1000);
  assert.ok(start(whiteTree, 'w-ml5-fxg7', [t]) > 0);
  assert.equal(start(whiteTree, 'w-ml5-fxg7', [{ ...t, resetAt: 2000 }]), 0);
  assert.equal(start(evTree, 'ev-trunk', [{ ...t, resetAt: 2000 }]), 0);
  assert.equal(start(whiteTree, 'w-ml5-fxg7', [{ ...t, resetAt: 500 }]), start(whiteTree, 'w-ml5-fxg7', [t]), 'learned again after it');
});

test('a line known to its end still teaches its last move', () => {
  const P = piece(WPIECES, 'w-ml5-fxg7'), mine = P.moves.split(' ').length;
  assert.equal(start(whiteTree, 'w-ml5-fxg7', [learnt(whiteTree, 'w-ml5-fxg7')]), (mine - 1) - (mine - 1) % 2);
});

test('a name of moves only is one left-to-right unit in Hebrew; a name with words keeps each run of moves', () => {
  for (const id of ['ev-bc5-dxc3', 'ev-bc5-ke8', 'ev-bc5-kf8']) assert.ok(movesName(piece(EPIECES, id).name), id);
  assert.ok(!movesName(piece(EPIECES, 'ev-bc5').name));
  assert.equal(isolateMoves('\u20667...dxc3: 8.Bxf7+\u2069'), '\u20667...dxc3: 8.Bxf7+\u2069', 'left as one');
  // the top bar translates the title a second time when it fits it: the name already marked (whole, or as two runs) comes out as one
  for (const v of ['7...dxc3: 8.Bxf7+', '\u20667...dxc3: 8.Bxf7+\u2069', '\u20667...dxc3\u2069: \u20668.Bxf7+\u2069']) assert.equal(oneName(v), '\u20667...dxc3: 8.Bxf7+\u2069', JSON.stringify(v));
  assert.ok(movesName('\u20667...dxc3\u2069: \u20668.Bxf7+\u2069'));
});

test('a lesson asks only the moves he does not know, and always at least the last one', () => {
  const plies = (T, id, trees) => newPlies(piece(T.P, id), 0, knownMoves(trees, 0));
  assert.deepEqual(plies(evTree, 'ev-trunk', [none(evTree), learnt(whiteTree, 'w-trunk')]), [6, 8], 'after 1.e4 2.Nf3 3.Bc4: 4.b4 and 5.c3');
  assert.deepEqual(plies(whiteTree, 'w-trunk', [learnt(whiteTree, 'w-trunk')]), [4], 'all known: the last move still');
});

test('a move only the engine passes, after which he can take something, says what: 5.Bc4 lets him take on e4', async () => {
  // Najdorf move order: the line's 5.Nc3 guards e4; 5.Bc4 is level for the engine and lets the pawn go
  const q = { lines: [], side: 'w', moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3'.split(' '), ply: 8 };
  // the grade's search (White to move): the two moves level; after my move (Black to move): `first` is his best, `taking` the value of ...Nxe4
  const search = (first, taking = 30) => async (fen, o) => ({ l: fen.split(' ')[1] === 'w'
    ? o.only.map((u, i) => ({ pv: i ? [u, first] : [u], t: 'c', v: i ? 0 : 30, dp: 16 }))
    : o.only.map(u => ({ pv: [u], t: 'c', v: u === first ? 0 : taking, dp: 16 })) });
  assert.deepEqual(await alsoGood({ ...q, san: 'Bc4', search: search('e7e6') }), { takes: 'e4' }, 'taking is as good as his first choice');
  assert.deepEqual(await alsoGood({ ...q, san: 'Bc4', search: search('e7e6') }), { takes: 'e4' }, 'remembered');
  assert.deepEqual(await alsoGood({ ...q, san: 'Bb3', search: search('e7e6') }), false, 'illegal stays a miss');
  assert.equal(await alsoGood({ ...q, san: 'Qd3', search: search('e7e6') }), true, 'the queen guards e4: nothing to take');
  assert.equal(await alsoGood({ ...q, san: 'h3', search: search('e7e6', 400) }), true, 'taking is much worse for him than his best: not claimed');
  assert.deepEqual(await alsoGood({ ...q, san: 'g3', search: search('f6e4') }), { takes: 'e4' }, 'his best reply is the capture');
});

test('letsTake: only a capture that comes out ahead, and that the line\'s move does not allow', () => {
  const at = ms => { const c = new Chess(); for (const m of ms.split(' ')) c.move(m); return c.fen(); };
  const take = (ms, his, theirs) => { const fen = at(ms), m = s => new Chess(fen).move(s); return letsTake(fen, m(his), m(theirs)).map(x => x.uci); };
  const naj = 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6';
  assert.deepEqual(take(naj, 'Bc4', 'Nc3'), ['f6e4']);
  assert.deepEqual(take(naj, 'Nc3', 'Bc4'), [], 'the knight guards e4: taking it loses a piece');
  assert.deepEqual(take(naj, 'Bc4', 'Be2'), [], 'the line\'s move lets the same pawn go');
  assert.deepEqual(take('e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6', 'Nxc6', 'Nc3'), [], 'bxc6 only takes back');
});

test('Hebrew: every built-in line name keeps a run of consecutive moves, with numbers and marks, in one left-to-right unit', async () => {
  const names = new Set();
  for (const f of ['caro', 'white', 'dtree', 'dragon', 'grunfeld', 'najdorf', 'evans', 'vienna', 'rep_bini', 'starter-white', 'starter-black', 'starter-qg', 'starter-sic', 'starter-kid']) {
    for (const v of Object.values(await import(`../js/${f}.js`))) if (Array.isArray(v)) for (const p of v) if (p && typeof p.name === 'string') { names.add(p.name); if (p.group) names.add(p.group); }
  }
  assert.ok(names.size > 300, `${names.size} names`);
  const moves = t => t.match(/(?:\d+\.+|\.\.\.)?(?:O-O(?:-O)?|[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8]|\b[a-h][1-8])(?:=[QRBN])?[+#]?[?!]{0,2}/g) || [];
  for (const name of names) {
    // as the page shows it (from the Hebrew sentence), and as it is when the name stays in English
    for (const shown of [isolateMoves(heLine(name)), isolateMoves(name)]) {
      assert.doesNotMatch(shown, /\u2069[?!]*\s*\u2066/, `${name}: two units side by side in ${JSON.stringify(shown)}`);
      assert.doesNotMatch(shown.replace(/\u2066[^\u2069]*\u2069/g, '|'), /\|[?!]|\d\.\S*[a-h][1-8]/, `${name}: a mark or a move outside its unit in ${JSON.stringify(shown)}`);
      assert.deepEqual(moves(shown.replace(/[\u2066\u2069]/g, '')), moves(name), `${name}: the moves in order`);
    }
  }
  assert.ok(heLine('Petrov: 3...Nxe4? 4.Qe2').includes('\u20663...Nxe4? 4.Qe2\u2069'));
  assert.equal(unmaskHe('⟦0⟧?? ⟦1⟧', ['4...Nf6', '5.Nc6+']), '\u20664...Nf6?? 5.Nc6+\u2069', 'marks stay with their move');
  assert.equal(unmaskHe('⟦0⟧, ⟦1⟧', ['Nf3', 'Nc3']), '\u2066Nf3\u2069, \u2066Nc3\u2069', 'a list of moves stays a list');
  assert.equal(isolateMoves('\u20663...Bc5\u2069, \u20663...Nf6\u2069'), '\u20663...Bc5\u2069, \u20663...Nf6\u2069');
});
