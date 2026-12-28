// The rook-endgame course (js/rookc.js, js/rookcdata.js, data/rookc-tb.json; Endgames > Rook endgames).
// 1. Every stored position's verdict equals its tablebase answer (7 pieces or fewer) or its Stockfish answer at depth 24+ (more), as kept in data/rookc-tb.json.
// 2. Every demo line is legal and keeps the lesson's verdict at each of the player's moves; every practice position can be played to its end
//    with the cached best moves alone (a queen or a mate; the held moves), and every losing first move is graded as losing.
// 3. The lessons have the shape the brief asks for (ten of them, short ideas, demos, three to six positions); the cards are real and checked.
// 4. The words have Hebrew; the new files are in sw.js and index.html; progress and the Today and Skills hooks work.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import * as R from '../js/rookc.js';
const { LESSONS, CARDS_LESSON, CARD_WHY } = await import('../js/rookcdata.js');
const { T, allTexts, SAMPLES } = await import('../js/rookctext.js');
const DB = JSON.parse(readFileSync(new URL('../data/rookc-tb.json', import.meta.url), 'utf8'));

const who = (fen, me) => (fen.split(' ')[1] === me ? 1 : -1);            // +1: the player is the side to move
const userCat = (c, fen, me) => (who(fen, me) === 1 ? c : R.flip(c));     // a result for the side to move -> for the player
const WORD = { w: 'win', d: 'draw', l: 'loss' };
const uci = m => m.from + m.to + (m.promotion || '');
const positions = () => LESSONS.flatMap(L => L.practice.map((P, i) => ({ L, P, i })));

test('there are ten lessons, each with an idea of three to six sentences, one to three demos and three to six positions', () => {
  assert.equal(LESSONS.length, 10);
  assert.deepEqual(LESSONS.map(L => L.id), ['cut', 'lucena', 'philidor', 'longside', 'vancura', 'tarrasch', 'active', 'fourthree', 'trade', CARDS_LESSON]);
  assert.equal(new Set(LESSONS.map(L => L.id)).size, 10);
  for (const L of LESSONS) {
    assert.ok(['essential', 'key', 'practical'].includes(L.level), L.id);
    assert.ok(L.idea.length >= 3 && L.idea.length <= 6, `${L.id}: ${L.idea.length} idea sentences`);
    for (const s of L.idea) assert.ok(s.length > 20 && s.length < 330 && /[.!?]$/.test(s), `${L.id}: ${s}`);
    assert.ok(L.hint && L.hint.length > 20, L.id);
    // said under a failed move, where the whole answer has 25 words: every lesson has one, short, but the cards (they are not played out)
    if (L.id !== CARDS_LESSON) assert.ok(L.rule && L.rule.split(' ').length <= 10, `${L.id}: a rule of at most ten words`);
    else assert.equal(L.rule, undefined, L.id);
    assert.ok(L.practice.length >= 3 && L.practice.length <= 6, `${L.id}: ${L.practice.length} positions`);
    assert.ok(L.demos.length >= 1 && L.demos.length <= 3, `${L.id}: ${L.demos.length} demos`);
  }
});

test('the course runs from the essentials to the practical: levels never go back', () => {
  const rank = { essential: 0, key: 1, practical: 2 }, ls = LESSONS.map(L => rank[L.level]);
  assert.deepEqual(ls, [...ls].sort((a, b) => a - b));
});

test('every position is legal, not over, with the player to move or the engine to move first, and a verdict and a goal', () => {
  for (const { L, P, i } of positions()) {
    const where = `${L.id} position ${i + 1}`, c = new Chess(P.fen);
    assert.ok(P.me === 'w' || P.me === 'b', where);
    assert.ok(!c.isGameOver(), `${where}: the game is over`);
    assert.ok(['win', 'draw'].includes(P.verdict) || P.card, where);
    if (!P.card) { const g = R.goalOf(P); assert.ok(['promote', 'hold', 'holdsf'].includes(g.type), where); assert.equal(g.type === 'promote', P.verdict === 'win', `${where}: goal and verdict`); }
  }
});

test('every stored verdict equals the tablebase answer (7 pieces or fewer) or the Stockfish answer at depth 24+ (more)', () => {
  let tb = 0, sf = 0;
  const check = (where, fen, me, verdict) => {
    const k = R.key4(fen), n = R.pieceCount(fen);
    if (n <= R.TB_MAX) {
      const node = DB.nodes[k]; assert.ok(node, `${where}: no tablebase node for ${fen}`);
      assert.equal(WORD[userCat(node.c, fen, me)], verdict, `${where}: the tablebase says ${WORD[userCat(node.c, fen, me)]} for the player, the lesson says ${verdict}: ${fen}`); tb++;
    } else {
      const e = DB.sf[k]; assert.ok(e, `${where}: no Stockfish entry for ${fen}`);
      assert.ok(e.depth >= R.SF_DEPTH, `${where}: depth ${e.depth}`);
      const cp = e.cp * who(fen, me);
      if (verdict === 'win') assert.ok(cp >= 250, `${where}: ${cp}`); else assert.ok(cp >= -70 && cp <= 120, `${where}: ${cp} is not a draw`);
      sf++;
    }
  };
  for (const L of LESSONS) {
    L.demos.forEach((D, i) => {
      check(`${L.id} demo ${i + 1}`, D.fen, D.me, D.verdict);
      const c = new Chess(D.fen);
      for (const u of D.moves.split(' ')) { assert.ok(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }), `${L.id} demo ${i + 1}: illegal ${u}`); }
      if (!D.src) check(`${L.id} demo ${i + 1} (end)`, c.fen(), D.me, D.verdict);
    });
    L.practice.forEach((P, i) => { if (!P.card) check(`${L.id} position ${i + 1}`, P.fen, P.me, P.verdict); });
  }
  assert.ok(tb > 30 && sf >= 4, `tb ${tb}, sf ${sf}`);
});

test('every demo keeps the verdict at each of the player\'s moves, and has a note for each move', () => {
  for (const L of LESSONS) L.demos.forEach((D, i) => {
    const where = `${L.id} demo ${i + 1}`, us = D.moves.split(' ');
    assert.equal(D.notes.length, us.length, `${where}: ${D.notes.length} notes for ${us.length} moves`);
    assert.ok(D.notes.filter(Boolean).length >= 2, `${where}: needs notes`);
    if (D.src) return;
    const c = new Chess(D.fen);
    for (const u of us) {
      const fen = c.fen();
      if (c.turn() === D.me) {
        const r = R.moveResult(DB, fen, u); assert.ok(r, `${where}: ${u} is not in the cache`);
        if (D.verdict === 'loss') assert.equal(r, 'l', `${where}: ${u} gives ${WORD[r]} in a lost position`);
        else assert.ok(D.verdict === 'win' ? r === 'w' : r === 'w' || r === 'd', `${where}: ${u} gives ${WORD[r]} in ${fen}`);
      }
      c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
    }
  });
});

test('the cache is sound: best moves are legal, the player\'s nodes grade every legal move', () => {
  let user = 0;
  for (const [k, n] of Object.entries(DB.nodes)) {
    assert.ok(['w', 'd', 'l'].includes(n.c), k);
    const c = new Chess(k + ' 0 1'), legal = c.moves({ verbose: true }).map(uci);
    if (n.b) assert.ok(legal.includes(n.b), `${k}: best ${n.b} is not legal`);
    if (n.m) {
      user++;
      const ms = n.m.split(' ').map(t => ({ u: t.slice(0, -1), c: t.slice(-1) }));
      assert.deepEqual(ms.map(m => m.u).sort(), [...legal].sort(), `${k}: the grades are not the legal moves`);
      for (const m of ms) assert.ok(['w', 'd', 'l'].includes(m.c), k);
      // the best result among the moves is the position's result (a position is as good as its best move)
      const best = ms.some(m => m.c === 'w') ? 'w' : ms.some(m => m.c === 'd') ? 'd' : 'l';
      assert.equal(best, n.c, `${k}: result ${n.c} but the best move gives ${best}`);
    }
  }
  assert.ok(user > 100, `user nodes ${user}`);
});

// play a position out with the cache alone: the player's best move, the cached reply, until the goal's end
function playOut(P) {
  const goal = R.goalOf(P), me = P.me; let fen = P.fen, moves = 0; const trail = [];
  for (let ply = 0; ply < 120; ply++) {
    const c = new Chess(fen);
    if (c.turn() === me) {
      const n = R.nodeOf(DB, fen); assert.ok(n && n.b, `no best move at ${fen}`);
      const j = R.judgeMove(DB, fen, n.b, P); assert.ok(j.ok, `the best move ${n.b} is graded ${j.v} at ${fen}`);
      const mv = c.move({ from: n.b.slice(0, 2), to: n.b.slice(2, 4), promotion: n.b[4] || 'q' }); moves++; trail.push(mv.san);
      fen = c.fen();
      const es = R.endState(fen, me, goal, { moves, promoted: !!mv.promotion });
      if (es === 'won') return { end: 'won', moves, trail };
      if (es === 'drawn') return { end: goal.type === 'promote' ? 'drawn!' : 'held', moves, trail };
      if (es === 'lost') return { end: 'lost', moves, trail };
      if (R.deadDraw(DB, fen, goal)) return { end: 'held', moves, trail };
      if (goal.type !== 'promote' && moves >= (goal.moves || R.HOLD_MOVES)) return { end: 'held', moves, trail };
    } else {
      const u = R.cachedReply(DB, fen); if (!u) return { end: 'no-reply', moves, trail, fen };
      c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); fen = c.fen();
      const es = R.endState(fen, me, goal, { moves });
      if (es) return { end: es, moves, trail };
    }
  }
  return { end: 'too long', moves, trail };
}

test('every tablebase practice position is won (a queen or a mate) or held with the cached best moves alone', () => {
  let n = 0;
  for (const { L, P, i } of positions()) {
    if (P.card || P.src === 'sf') continue;
    const r = playOut(P), want = P.verdict === 'win' ? 'won' : 'held';
    assert.equal(r.end, want, `${L.id} position ${i + 1}: ${r.end} after ${r.moves} moves (${r.trail.join(' ')}) ${r.fen || ''}`);
    if (P.verdict === 'win') assert.ok(r.moves <= (R.goalOf(P).max || R.WIN_MAX), `${L.id} position ${i + 1}: ${r.moves} moves`);
    n++;
  }
  assert.ok(n >= 25, `positions played ${n}`);
});

test('the first move of every tablebase position is graded: some good, and the losing ones lose', () => {
  for (const { L, P, i } of positions()) {
    if (P.card || P.src === 'sf') continue;
    const c = new Chess(P.fen); let fen = P.fen;
    if (c.turn() !== P.me) { const u = R.cachedReply(DB, P.fen); assert.ok(u, `${L.id} ${i + 1}: no first reply`); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); fen = c.fen(); }
    const ms = R.movesOf(DB, fen); assert.ok(ms.length, `${L.id} ${i + 1}: first node`);
    const good = ms.filter(m => R.judgeMove(DB, fen, m.uci, P).ok), bad = ms.filter(m => !R.judgeMove(DB, fen, m.uci, P).ok);
    assert.ok(good.length >= 1 && bad.length >= 1, `${L.id} ${i + 1}: good ${good.length}, bad ${bad.length}`);
    assert.ok(good.length <= (P.verdict === 'win' ? 14 : 12), `${L.id} ${i + 1}: ${good.length} good moves`);
  }
});

/* ---------- a lesson with `follow` promises that its hint, taken literally, keeps the result (tools/rookc_build.py has the same rule) ---------- */
// -> { ms: the moves the Philidor hint suggests to the side to move, free: the hint picks none, so at least one of them must hold }
function philidorMoves(fen) {
  const c = new Chess(fen), me = c.turn(), him = me === 'w' ? 'b' : 'w', all = c.moves({ verbose: true });
  const at = (type, color) => c.board().flat().find(p => p && p.type === type && p.color === color);
  const pawn = at('p', him), rook = at('r', me);
  if (!pawn || !rook || !at('r', him)) return { ms: [], free: false };
  if (c.inCheck()) return { ms: all, free: true };
  const rank = sq => (me === 'w' ? +sq[1] - 1 : 8 - +sq[1]);
  const after = m => { const d = new Chess(fen); d.move({ from: m.from, to: m.to }); return d; };
  const ms = all.filter(m => m.from === rook.square && !after(m).isAttacked(m.to, him));
  if (rank(pawn.square) > 2) {                                // the pawn has not stepped onto the third rank: stay on it, or get there
    const third = ms.filter(m => rank(m.to) === 2);
    return third.length || rank(rook.square) !== 2 ? { ms: third, free: false } : { ms: all.filter(m => m.from !== rook.square), free: true };
  }
  const king = at('k', him).square;
  const behind = ms.filter(m => m.to[0] === king[0] && rank(m.to) > rank(king) && after(m).inCheck());
  if (rank(rook.square) < 6) {                                // all the way back: the farthest safe square up the file
    const up = ms.filter(m => m.from[0] === m.to[0] && rank(m.to) > rank(rook.square));
    const far = Math.max(-1, ...up.map(m => rank(m.to)));
    return { ms: ms.filter(m => behind.includes(m) || (up.includes(m) && rank(m.to) === far)), free: false };
  }
  return { ms: behind.length ? behind : ms.filter(m => rank(m.to) === rank(rook.square)), free: false };
}

// the lessons' other rule, where the hint picks no move: the king stays in front of the pawn, so of the king moves only those nearest its queening square
function inFront(fen, ms) {
  const c = new Chess(fen), me = c.turn(), pawn = c.board().flat().find(p => p && p.type === 'p' && p.color !== me);
  const goal = pawn.square[0] + (me === 'w' ? '1' : '8');
  const far = sq => Math.max(Math.abs(sq.charCodeAt(0) - goal.charCodeAt(0)), Math.abs(sq[1] - goal[1]));
  const best = Math.min(...ms.filter(m => m.piece === 'k').map(m => far(m.to)));
  return ms.filter(m => m.piece !== 'k' || far(m.to) === best);
}

const play1 = (fen, u) => { const c = new Chess(fen); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); return c.fen(); };

test('the Philidor hint holds when it is followed literally: every move it suggests, against the reply the app plays, from every practice position', () => {
  const L = LESSONS.find(x => x.id === 'philidor');
  assert.equal(L.follow, 'philidor');
  for (const [i, P] of L.practice.entries()) {
    const where = `position ${i + 1}`;
    const start = P.fen.split(' ')[1] === P.me ? P.fen : play1(P.fen, R.cachedReply(DB, P.fen));
    const seen = new Map(), stack = [[start, 0]];
    while (stack.length) {
      const [at, k] = stack.pop(), c = new Chess(at), pieces = c.board().flat().filter(Boolean);
      if (c.isGameOver() || k >= R.HOLD_MOVES || !pieces.some(p => p.type === 'p') || pieces.filter(p => p.type === 'r').length < 2) continue;
      const key = R.key4(at);
      if ((seen.get(key) ?? R.HOLD_MOVES) <= k) continue;
      seen.set(key, k);
      assert.ok(R.movesOf(DB, at).length, `${where}: no node at ${at}`);
      let { ms, free } = philidorMoves(at);
      const good = m => R.judgeMove(DB, at, uci(m), P).ok;
      if (free) ms = inFront(at, ms.filter(good));
      else assert.deepEqual(ms.filter(m => !good(m)).map(uci), [], `${where}: a move of the hint does not hold at ${at}`);
      assert.ok(ms.length, `${where}: the hint has no move that holds at ${at}`);
      for (const m of ms) {
        const next = play1(at, uci(m));
        if (new Chess(next).isGameOver() || k + 1 >= R.HOLD_MOVES) continue;
        const r = R.cachedReply(DB, next);
        assert.ok(r, `${where}: no stored reply at ${next}`);
        stack.push([play1(next, r), k + 1]);
      }
    }
  }
});

test('judgeMove: a win needs a winning move, a draw may be held with a drawing or winning one', () => {
  const win = { verdict: 'win' }, draw = { verdict: 'draw' };
  const db = { nodes: { 'k w - -': { c: 'w', b: 'e2e4', m: 'e2e4w e2e5d e2e3l' } } };
  assert.deepEqual(R.judgeMove(db, 'k w - - 0 1', 'e2e4', win), { v: 'w', ok: true });
  assert.deepEqual(R.judgeMove(db, 'k w - - 0 1', 'e2e5', win), { v: 'd', ok: false });
  assert.deepEqual(R.judgeMove(db, 'k w - - 0 1', 'e2e5', draw), { v: 'd', ok: true });
  assert.deepEqual(R.judgeMove(db, 'k w - - 0 1', 'e2e3', draw), { v: 'l', ok: false });
  assert.deepEqual(R.judgeMove(db, 'k w - - 0 1', 'a1a2', draw), { v: null, ok: null });
});

test('endState: mate, a queen, a bare king, stalemate and the held moves', () => {
  const win = { type: 'promote' }, hold = { type: 'hold', moves: 12 };
  assert.equal(R.endState('k7/2Q5/1K6/8/8/8/8/8 b - - 0 1', 'w', win), 'drawn'); // stalemate
  assert.equal(R.endState('k7/1Q6/1K6/8/8/8/8/8 b - - 0 1', 'w', win), 'won');   // checkmate
  assert.equal(R.endState('8/1Q6/8/8/8/2k5/8/K7 b - - 0 1', 'w', win, { promoted: true }), 'won');
  assert.equal(R.endState('8/8/8/8/8/2k5/R7/K7 b - - 0 1', 'w', win), 'won');       // his king is alone
  assert.equal(R.endState('4k3/8/8/8/8/8/R7/4K3 w - - 0 1', 'b', hold, { moves: 11 }), null);
  assert.equal(R.endState('4k3/8/8/8/8/8/R7/4K3 w - - 0 1', 'b', hold, { moves: 12 }), 'drawn');
});

test('progress: a lesson is done when every position is solved; the next lesson is the first that is not', () => {
  const prog = {}, L0 = LESSONS[0];
  assert.equal(R.nextLesson(LESSONS, prog).id, 'cut'); assert.equal(R.doneCount(LESSONS, prog), 0);
  R.markSeen(prog, 'cut'); assert.ok(R.lessonState(prog, L0).seen && !R.lessonState(prog, L0).done);
  L0.practice.forEach((_, i) => R.markSolved(prog, 'cut', i, i === 0, 5));
  assert.ok(R.lessonState(prog, L0).done); assert.equal(R.lessonState(prog, L0).first, 1);
  assert.equal(R.nextLesson(LESSONS, prog).id, 'lucena'); assert.equal(R.doneCount(LESSONS, prog), 1); assert.equal(R.solvedCount(LESSONS, prog), L0.practice.length);
  R.markSolved(prog, 'cut', 0, true, 6); assert.equal(R.lessonState(prog, L0).ok, L0.practice.length);   // a repeat adds nothing
});

// what a Stockfish evaluation (for the side that moved) says the result is: the rule of tools/rookc_cards.py
const sfResult = cp => (cp >= 250 ? 'win' : cp <= -250 ? 'loss' : 'draw');

test('the cards (lesson mine) are checked: his move changed the result, and at most three moves keep it', () => {
  const L = LESSONS.find(x => x.id === CARDS_LESSON);
  for (const [i, C] of L.practice.entries()) {
    const where = `card ${i + 1}`;
    assert.ok(C.card && C.ok.length >= 1 && C.ok.length <= 3 && !C.ok.includes(C.played), where);
    assert.ok(C.loss >= 150, `${where}: lost ${C.loss}`);
    const c = new Chess(C.fen); const moves = c.moves({ verbose: true }).map(uci);
    for (const u of [...C.ok, C.played]) assert.ok(moves.includes(u), `${where}: ${u} is not legal`);
    assert.equal(c.turn(), C.me, where);
    if (C.src === 'tb') {
      const n = R.nodeOf(DB, C.fen); assert.ok(n && n.m, where);
      const keep = R.movesOf(DB, C.fen).filter(m => m.c === n.c).map(m => m.uci).sort();
      assert.deepEqual([...C.ok].sort(), keep, `${where}: the moves that keep the result`);
      assert.ok(R.moveResult(DB, C.fen, C.played) !== n.c, `${where}: his move keeps the result`);
    } else {
      assert.ok(DB.sf[R.key4(C.fen)] && DB.sf[R.key4(C.fen)].depth >= R.SF_DEPTH, `${where}: Stockfish depth`);
      assert.ok(Number.isFinite(C.after) && C.depth >= R.SF_DEPTH, `${where}: the move he played is not evaluated`);
      assert.ok(sfResult(C.after) !== sfResult(C.cp) && C.cp - C.after >= 150, `${where}: his move keeps the result (${C.cp} -> ${C.after})`);
    }
    assert.ok(!('opp' in C) && !('opponent' in C), 'no opponent names are shipped');
  }
});

test('every move of a card that keeps the result has its reason, and every lesson its takeaway', () => {
  for (const C of LESSONS.find(x => x.id === CARDS_LESSON).practice) assert.deepEqual(Object.keys(CARD_WHY[C.fen] || {}).sort(), [...C.ok].sort(), C.fen);
  for (const L of LESSONS) assert.match(L.take || '', /^In your games: .+[.!?]$/, L.id);
});

test('the words: every sentence of the lessons and the screens has Hebrew, with the same placeholders and no English word', async () => {
  globalThis.localStorage = { getItem: () => null, setItem: () => {} };
  const { mask } = await import('../js/i18n.js'), { HE } = await import('../js/i18n-he.js'), { HE_ROOKC } = await import('../js/i18n-he-rookc.js');
  const { keepsPlaceholders } = await import('./he-ph.mjs');
  const texts = new Set();
  const add = s => { if (typeof s === 'string' && s.trim()) texts.add(s.trim()); };
  for (const L of LESSONS) { add(L.name); add(L.bar); add(L.hint); if (L.rule) add(L.rule); add(L.take); L.idea.forEach(add); for (const D of L.demos) { add(D.title); D.notes.forEach(add); } }
  for (const x of allTexts()) add(x);
  for (const w of Object.values(CARD_WHY)) Object.values(w).forEach(add);
  const miss = [...texts].filter(s => { const t = mask(s).t; return /[A-Za-z]{2}/.test(t) && !HE[t]; });
  assert.deepEqual(miss.map(s => mask(s).t), []);
  for (const [k, v] of Object.entries(HE_ROOKC)) { assert.ok(keepsPlaceholders(k, v), `${k} -> ${v}`); assert.match(v, /[֐-׿]/, k); assert.ok(!/[A-Za-z]{3}/.test(v.replace(/Stockfish/g, '')), v); }
});

test('the glossary: no banned word in the course\'s Hebrew', async () => {
  const { HE_ROOKC } = await import('../js/i18n-he-rookc.js'), { BANNED, badPlural, bareImperatives, isSentenceKey } = await import('./he-glossary.mjs');
  for (const [k, v] of Object.entries(HE_ROOKC)) {
    for (const [re, why] of BANNED) assert.ok(!re.test(v), `${why}: ${k} -> ${v}`);
    assert.ok(!badPlural(v), `${k} -> ${v}`);
    if (isSentenceKey(k)) assert.deepEqual(bareImperatives(v, k), [], `a sentence uses the command form: ${k} -> ${v}`);
  }
});

test('the new files are in sw.js SHELL, js/app.js imports them, and index.html preloads them', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  for (const f of ['./js/rookc.js', './js/rookcui.js', './js/rookcdata.js', './js/rookccards.js', './js/rookctext.js', './js/i18n-he-rookc.js', './data/rookc-tb.json']) assert.ok(sw.includes(`'${f}'`), f);
  for (const f of ['js/rookcui.js', 'js/rookc.js', 'js/rookcdata.js', 'js/rookccards.js', 'js/rookctext.js']) assert.match(html, new RegExp(`<link rel="modulepreload" href="${f}\\?v=ct-v\\d+">`), f);
  assert.match(app, /from '\.\/rookcui\.js'/);
  assert.match(readFileSync(new URL('../js/i18n-he.js', import.meta.url), 'utf8'), /Object\.assign\(S, HE_ROOKC\)/);
});

test('Skills and Today: the course trains the Endgames skill, in the Endgames block, one lesson a day', async () => {
  const SK = await import('../js/skills.js'), PL = await import('../js/plan.js'), ST = await import('../js/skilltext.js');
  assert.equal(SK.KIND_SKILL.rookc, 'endgames'); assert.equal(SK.KIND_SKILL.rookend, 'endgames');
  assert.equal(PL.KIND_BLOCK.rookc, 'endgames'); assert.ok(PL.START_PACE.rookc > 0);
  assert.ok(SK.ENTRY.endgames.some(e => e.task === 'rookc' && e.block === 'endgames' && e.kind === 'rookc'));
  assert.ok(ST.TRAINERS.endgames.includes(T.trainer));
  const p = PL.plan({ hours: 2, queues: { endgames: [{ id: 'rookc', kind: 'rookc', n: 1, href: '#rookc-cut' }] }, pace: {}, mustDos: [], done: {} });
  const b = p.blocks.find(x => x.id === 'endgames'); assert.ok(b && b.entries.some(e => e.id === 'rookc' && e.planned > 0), JSON.stringify(b));
});

/* ---------- the lessons' own claims, checked on the board (the review of 2043ff9: false notes, repeated positions) ---------- */
// the position under colour swap (vertical flip) and left-right mirror: the smallest of the four spellings
const canon = fen => {
  const [pos, turn] = fen.split(' '), g = pos.split('/').map(r => r.replace(/\d/g, d => '.'.repeat(+d)));
  const flipH = x => x.map(r => [...r].reverse().join('')), swap = x => x.slice().reverse().map(r => [...r].map(ch => (ch === '.' ? '.' : ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase())).join(''));
  const key = (x, t) => x.join('/') + ' ' + t, o = turn === 'w' ? 'b' : 'w';
  return [key(g, turn), key(flipH(g), turn), key(swap(g), o), key(flipH(swap(g)), o)].sort()[0];
};

test('no position of a lesson is another one under colour swap or left-right mirror (one may be the demo\'s)', () => {
  for (const L of LESSONS) {
    const seen = new Map(), demos = new Set(L.demos.map(D => canon(D.fen)));
    let ofDemo = 0;
    for (const [i, P] of L.practice.entries()) {
      const k = canon(P.fen);
      assert.ok(!seen.has(k), `${L.id}: position ${i + 1} is position ${seen.get(k) + 1} again (mirrored or colour-swapped)`);
      seen.set(k, i);
      if (demos.has(k)) ofDemo++;
    }
    assert.ok(ofDemo <= 1, `${L.id}: ${ofDemo} positions are the demo's own`);
  }
});

const sqOf = s => ({ f: 'abcdefgh'.indexOf(s[0]), r: +s[1] - 1 });
// what each demo note says about its move, checked on the board: "check", "from the side", "from behind", "behind / in front of / next to the pawn"
test('the notes tell the truth about the board: checks, sides, behind, in front, next to', () => {
  for (const L of LESSONS) L.demos.forEach((D, di) => {
    const c = new Chess(D.fen), us = D.moves.split(' ');
    us.forEach((u, i) => {
      const where = `${L.id} demo ${di + 1} move ${i + 1} (${u}): "${D.notes[i]}"`, note = D.notes[i] || '';
      const mv = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }), check = /[+#]/.test(mv.san);
      const to = sqOf(mv.to), board = c.board(), pieces = [];
      board.forEach((row, ri) => row.forEach((p, fi) => { if (p) pieces.push({ ...p, f: fi, r: 7 - ri }); }));
      const kingChecked = pieces.find(p => p.type === 'k' && p.color === c.turn());   // the side to move now is the one checked
      const prefixed = note.startsWith(mv.san.replace(/[+#]/g, ''));              // the note speaks of this very move
      if (/\b(checks|checking|a check|with check|check from|check along)\b/i.test(note) && !/block|out of the check|steps? out|Another/i.test(note)) assert.ok(check, `${where}: says check, the move does not give one`);
      if (/from the side/.test(note) && check && mv.piece === 'r' && kingChecked) assert.equal(kingChecked.r, to.r, `${where}: "from the side" needs a check along a rank`);
      if (/from behind/.test(note) && check && mv.piece === 'r' && kingChecked) {
        assert.equal(kingChecked.f, to.f, `${where}: "from behind" needs a check along a file`);
        const pawn = pieces.find(p => p.type === 'p' && p.color === kingChecked.color);   // the pawn of the side that is checked: the rook stands behind it, farther from its queening rank
        if (pawn) assert.ok(kingChecked.color === 'w' ? to.r < kingChecked.r : to.r > kingChecked.r, `${where}: the rook is not behind`);
      }
      if (prefixed && mv.piece !== 'p') {
        const pawns = pieces.filter(p => p.type === 'p'), ahead = (p, y) => (p.color === 'w' ? y > p.r : y < p.r);
        if (/behind the pawn/.test(note)) assert.ok(pawns.some(p => p.f === to.f && !ahead(p, to.r) && to.r !== p.r), `${where}: not behind a pawn`);
        if (/in front of the pawn/.test(note)) assert.ok(pawns.some(p => p.f === to.f && ahead(p, to.r)), `${where}: not in front of a pawn`);
        if (/next to the pawn/.test(note)) assert.ok(pawns.some(p => Math.abs(p.f - to.f) <= 1 && Math.abs(p.r - to.r) <= 1), `${where}: not next to a pawn`);
      }
    });
  });
});
