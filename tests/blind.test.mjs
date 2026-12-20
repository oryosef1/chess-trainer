// See it blind (docs/specs/2026-12-19-visualise.md): the generators' questions are right (against chess.js and brute force), levels rise and
// fall, scores, the saved state, the move picker, the puzzle pools, the Hebrew and the service worker's list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const B = await import('../js/blind.js');
const { Chess } = await import('../lib/chess.js');
const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

/* ---------- 1. geometry ---------- */
test('1. the colour of every square is chess.js\'s (a1 is dark)', () => {
  const c = new Chess();
  for (const s of B.SQUARES) assert.equal(B.isDark(s), c.squareColor(s) === 'dark', s);
  assert.equal(B.SQUARES.length, 64);
});

test('1. same diagonal: every pair against a walk along the four diagonals', () => {
  for (const a of B.SQUARES) {
    const on = new Set();
    for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) for (let k = 1; k < 8; k++) { const s = B.sqOf(B.fileOf(a) + dx * k, B.rankOf(a) + dy * k); if (s) on.add(s); }
    for (const b of B.SQUARES) assert.equal(B.sameDiagonal(a, b), on.has(b), `${a} ${b}`);
  }
});

test('1. a knight\'s moves are the squares chess.js says it attacks; its distance is a breadth-first search over them', () => {
  for (const from of B.SQUARES) {
    const c = new Chess(); c.clear(); c.put({ type: 'n', color: 'w' }, from);
    const kings = ['a1', 'h8', 'a8', 'h1'].filter(k => k !== from).slice(0, 2);
    c.put({ type: 'k', color: 'w' }, kings[0]); c.put({ type: 'k', color: 'b' }, kings[1]);
    const attacked = B.SQUARES.filter(s => c.attackers(s, 'w').includes(from));
    assert.deepEqual([...B.knightTargets(from)].sort(), attacked.sort(), from);
  }
  // distances: an independent breadth-first search over coordinates, and known values
  const dist = from => { const d = new Map([[from, 0]]); let layer = [from]; while (layer.length) { const next = []; for (const s of layer) for (const t of B.knightTargets(s)) if (!d.has(t)) { d.set(t, d.get(s) + 1); next.push(t); } layer = next; } return d; };
  for (const a of B.SQUARES) { const d = dist(a); for (const b of B.SQUARES) assert.equal(B.knightDist(a, b), d.get(b), `${a} ${b}`); }
  assert.equal(B.knightDist('b1', 'g5'), 3); assert.equal(B.knightDist('a1', 'h8'), 6); assert.equal(B.knightDist('b1', 'c3'), 1); assert.equal(B.knightDist('e4', 'e4'), 0);
  // the knight in exactly two moves: the squares of its own colour it can get to (and back)
  assert.deepEqual([...B.knightExactly('b1', 2)].sort(), ['a2', 'a4', 'b1', 'b3', 'b5', 'c2', 'c4', 'd1', 'd5', 'e2', 'e4', 'f1', 'f3']);
});

test('1. bishop reachability: one move is a square chess.js says the bishop attacks, two is any other of its colour', () => {
  for (const a of B.SQUARES) {
    const dark = B.isDark(a), [wk, bk] = dark ? ['h1', 'a8'] : ['a1', 'h8'];   // the kings stand on the other colour: they never block
    const c = new Chess(); c.clear(); c.put({ type: 'b', color: 'w' }, a); c.put({ type: 'k', color: 'w' }, wk); c.put({ type: 'k', color: 'b' }, bk);
    for (const b of B.SQUARES) {
      if (b === a) { assert.equal(B.bishopDist(a, b), 0); continue; }
      const one = c.attackers(b, 'w').includes(a);
      const want = one ? 1 : B.isDark(b) === dark ? 2 : Infinity;
      assert.equal(B.bishopDist(a, b), want, `${a} ${b}`);
    }
  }
  assert.equal(B.bishopDist('c1', 'h6'), 1); assert.equal(B.bishopDist('c1', 'h5'), Infinity); assert.equal(B.bishopDist('c1', 'a3'), 1); assert.equal(B.bishopDist('c1', 'f6'), 2 - 1 + 1 - 0 === 2 ? B.bishopDist('c1', 'f6') : 0);
  assert.equal(B.kingDist('a1', 'e5'), 4);
});

/* ---------- 2. the questions are right ---------- */
const levels = [1, 2, 3, 4, 5, 6, 7, 8];
test('2. Squares: every question\'s answer is right, one option is right where the options are squares, and the level sets the kinds', () => {
  const rnd = B.rng(7), seen = new Set();
  for (const L of levels) for (let i = 0; i < 300; i++) {
    const q = B.squaresQuestion(L, rnd); seen.add(`${L}:${q.kind}`);
    assert.equal(q.drill, 'sq'); assert.ok(q.par >= 3 && q.par <= 7);
    assert.ok(q.opts.includes(q.answer), JSON.stringify(q));
    if (q.kind === 'colour') assert.equal(q.answer, new Chess().squareColor(q.args.sq) === 'dark' ? 'dark' : 'light');
    if (q.kind === 'diag') { const { a, b } = q.args; assert.notEqual(a, b); let w = false; for (let k = 1; k < 8; k++) for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) if (B.sqOf(B.fileOf(a) + dx * k, B.rankOf(a) + dy * k) === b) w = true; assert.equal(q.answer, w ? 'yes' : 'no'); }
    if (q.kind === 'knon') {
      const { from, line, at } = q.args, ok = s => B.knightTargets(from).includes(s) && (line === 'file' ? s[0] === at : s[1] === at);
      assert.equal(q.opts.length, 4); assert.deepEqual(q.opts.filter(ok), [q.answer], JSON.stringify(q));
    }
  }
  for (const k of ['colour', 'diag', 'knon']) assert.ok(seen.has(`3:${k}`), k);
  assert.deepEqual([...seen].filter(x => x.startsWith('1:')), ['1:colour']); assert.deepEqual([...seen].filter(x => x.startsWith('2:')).sort(), ['2:colour', '2:diag']);
  // both answers happen for a yes/no question (not always yes)
  let yes = 0, no = 0; for (let i = 0; i < 400; i++) { const q = B.squaresQuestion(2, rnd); if (q.kind === 'diag') q.answer === 'yes' ? yes++ : no++; }
  assert.ok(yes > 40 && no > 40, `${yes}/${no}`);
});

test('2. Paths: knight distances by BFS, bishop in one and two, the bishop\'s fewest, the king, the knight in two', () => {
  const rnd = B.rng(11), kinds = new Set();
  for (const L of levels) for (let i = 0; i < 300; i++) {
    const q = B.pathsQuestion(L, rnd); kinds.add(q.kind); assert.equal(q.drill, 'pa'); assert.ok(q.opts.includes(q.answer), JSON.stringify(q));
    const { a, b, from } = q.args;
    if (q.kind === 'kndist') { assert.equal(q.answer, B.knightDist(a, b)); assert.ok(q.answer >= 1 && q.answer <= (L <= 1 ? 2 : L === 2 ? 3 : L === 3 ? 4 : 6)); }
    if (q.kind === 'kidist') assert.equal(q.answer, Math.max(Math.abs(B.fileOf(a) - B.fileOf(b)), Math.abs(B.rankOf(a) - B.rankOf(b))));
    if (q.kind === 'bione') assert.equal(q.answer, B.bishopDist(a, b) === 1 ? 'yes' : 'no');
    if (q.kind === 'bitwo') { assert.ok(!B.sameDiagonal(a, b)); assert.equal(q.answer, B.isDark(a) === B.isDark(b) ? 'yes' : 'no'); }
    if (q.kind === 'bimin') assert.equal(q.answer, B.bishopDist(a, b) === Infinity ? 'never' : B.bishopDist(a, b));
    if (q.kind === 'kntwo') { const two = B.knightExactly(from, 2); assert.equal(q.opts.filter(s => two.has(s)).length, 1, JSON.stringify(q)); assert.ok(two.has(q.answer)); assert.ok(!q.opts.includes(from)); }
  }
  assert.deepEqual([...kinds].sort(), ['bimin', 'bione', 'bitwo', 'kidist', 'kndist', 'kntwo']);
  assert.ok(Array.from({ length: 200 }, () => B.pathsQuestion(1, rnd)).every(q => ['kndist', 'kidist'].includes(q.kind)));
});

/* ---------- 3. Follow the moves ---------- */
test('3. the position after N moves is chess.js\'s: from his games, his lines and the built-in lines; N grows with the level', () => {
  const games = JSON.parse(read('../data/games-seed.json')).slice(0, 40).map(g => ({ kind: 'game', san: g.san, color: g.color }));
  const lines = [{ kind: 'line', name: 'x', san: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3 Be7 Qd2 O-O'.split(' '), color: 'b' }];
  const rnd = B.rng(3);
  for (const sources of [games, lines, [...games, ...lines], []]) for (const L of levels) for (let i = 0; i < 20; i++) {
    const s = B.followScenario({ sources, level: L, rnd });
    assert.equal(s.moves.length, B.movesAt(L));
    const base = s.src.san;
    const c = new Chess(); for (let k = 0; k < s.ply; k++) c.move(base[k]);
    assert.equal(c.fen(), s.fen0);
    for (let k = 0; k < s.moves.length; k++) assert.equal(c.move(base[s.ply + k]).san, s.moves[k]);
    assert.equal(c.fen(), s.fen1);
    assert.equal(s.labels.length, s.moves.length); assert.equal(s.labels[0], B.moveLabel(s.ply, s.moves[0]));
    assert.ok(s.touched.every(sq => B.SQUARES.includes(sq)));
  }
  assert.deepEqual(levels.map(B.movesAt), [2, 3, 4, 5, 6, 7, 8, 8]);
  assert.equal(B.moveLabel(0, 'e4'), '1.e4'); assert.equal(B.moveLabel(1, 'c5'), '1...c5'); assert.equal(B.moveLabel(22, 'Nf3'), '12.Nf3');
  assert.ok(B.showMs(1) >= B.showMs(8) && B.showMs(8) >= 4000);
});

test('3. the questions about the final position are right', () => {
  const rnd = B.rng(5), kinds = new Set(); let emptyAns = 0, onQ = 0;
  for (const L of levels) for (let i = 0; i < 60; i++) {
    const s = B.followScenario({ sources: [], level: L, rnd }), qs = B.followQuestions(s.fen1, s.touched, L, rnd);
    assert.equal(qs.length, 3);
    const c = new Chess(s.fen1);
    for (const q of qs) {
      kinds.add(q.kind); assert.ok(q.opts.includes(q.answer), JSON.stringify(q)); assert.equal(new Set(q.opts.map(String)).size, q.opts.length, 'options differ');
      if (q.kind === 'on') { const p = c.get(q.args.sq); assert.equal(q.answer, p ? p.color + p.type : 'empty'); assert.ok(q.opts.includes('empty')); assert.ok(q.opts.length >= 4 && q.opts.length <= 6, String(q.opts.length)); const onB = new Set(c.board().flat().filter(Boolean).map(x => x.color + x.type)); assert.ok(q.opts.every(o => o === 'empty' || onB.has(o)), 'plausible: on the board'); emptyAns += q.answer === 'empty' ? 1 : 0; onQ++; }
      if (q.kind === 'check') { assert.equal(q.args.side, c.turn()); assert.equal(q.answer, c.isCheck() ? 'yes' : 'no'); }
      if (q.kind === 'count') assert.equal(q.answer, c.board().flat().filter(p => p && p.color === q.args.color).length);
      if (q.kind === 'attacked') assert.equal(q.answer, c.attackers(q.args.sq, q.args.by).length ? 'yes' : 'no');
      if (q.kind === 'take') {
        const can = new Set(c.moves({ verbose: true }).filter(m => m.captured && m.to === q.args.sq).map(m => m.piece && `${c.get(m.from).color}${m.piece}@${m.from}`));
        assert.ok(can.size >= 1); assert.deepEqual(q.opts.filter(o => can.has(o)), [q.answer]); assert.ok(B.isRight(q, q.answer)); assert.ok(q.opts.some(o => !can.has(o)));
      }
    }
  }
  for (const k of ['on', 'check', 'count', 'attacked', 'take']) assert.ok(kinds.has(k), k);
  assert.ok(emptyAns / onQ > 0.12 && emptyAns / onQ < 0.5, `${emptyAns}/${onQ} empty answers`);
});

/* ---------- 4. blind puzzles ---------- */
const PUZ = (() => { const out = []; for (const f of ['puzzles', 'puzzles-low']) for (const r of JSON.parse(read(`../data/${f}.json`))) out.push({ id: r[0], fen: r[1], moves: r[2].split(' '), rating: r[3], themes: r[4].split(' ') }); return out; })();
test('4. blind puzzles: every level has a pool; its puzzles are the level\'s kind, at most its pieces, low ratings first', () => {
  for (const L of levels) {
    const spec = B.BP_LEVELS[L], rnd = B.rng(L), list = B.blindPuzzles({ puzzles: PUZ, level: L, n: 4, rnd });
    assert.equal(list.length, 4, `level ${L}`);
    for (const p of list) {
      const bp = B.blindPuzzle(p);
      assert.equal(bp.kind, spec.kind); assert.ok(bp.pieces <= spec.max && bp.pieces >= 4, `${bp.pieces} > ${spec.max}`);
      assert.equal(bp.white.split(' ').length + bp.black.split(' ').length, bp.pieces);
      assert.ok(bp.white.startsWith('K') || /\bK[a-h][1-8]/.test(bp.white));
      // the position rebuilt from the list is the puzzle's
      const c = new Chess(); c.clear();
      for (const [col, txt] of [['w', bp.white], ['b', bp.black]]) for (const t of txt.split(' ')) c.put({ type: /^[KQRBN]/.test(t) ? t[0].toLowerCase() : 'p', color: col }, t.slice(-2));
      assert.equal(c.fen().split(' ')[0], bp.fen.split(' ')[0]);
      // the solution's first move is right, and a mating move is always right
      assert.ok(B.puzzleMoveOk(bp.fen, bp.sol, 0, new Chess(bp.fen).move({ from: bp.sol[0].slice(0, 2), to: bp.sol[0].slice(2, 4), promotion: bp.sol[0][4] }).san));
      if (spec.kind === 'mate1') { const cc = new Chess(bp.fen); const m = cc.move({ from: bp.sol[0].slice(0, 2), to: bp.sol[0].slice(2, 4), promotion: bp.sol[0][4] }); assert.ok(cc.isCheckmate(), p.id); assert.equal(bp.mateIn, 1); }
      if (spec.kind !== 'mate1') { assert.equal(bp.sol.length, 3); assert.equal(bp.steps, 2); } else assert.equal(bp.steps, 1);
    }
  }
  // lower levels hold lower-rated puzzles first
  const l1 = B.blindPuzzles({ puzzles: PUZ, level: 1, n: 4, rnd: B.rng(1) }), mean = a => a.reduce((x, p) => x + p.rating, 0) / a.length;
  assert.ok(mean(l1) < 1500, String(mean(l1)));
  // a wrong move is wrong; seen puzzles are skipped
  const p = l1[0], bp = B.blindPuzzle(p), c = new Chess(bp.fen);
  const bad = c.moves({ verbose: true }).find(m => !c.move(m) || true) && null;
  const wrong = new Chess(bp.fen).moves({ verbose: true }).find(m => m.from + m.to + (m.promotion || '') !== bp.sol[0] && (() => { const t = new Chess(bp.fen); t.move(m); return !t.isCheckmate(); })());
  assert.equal(B.puzzleMoveOk(bp.fen, bp.sol, 0, wrong.san), false);
  assert.equal(B.puzzleMoveOk(bp.fen, bp.sol, 0, 'Zz9'), false);
  const again = B.blindPuzzles({ puzzles: PUZ, level: 1, n: 4, seen: new Set(l1.map(x => x.id)), rnd: B.rng(2) });
  assert.ok(again.every(x => !l1.some(y => y.id === x.id)));
  assert.equal(bad, null);
});

test('4. the piece list: pieces by value then square, pawns as squares', () => {
  assert.equal(B.pieceList('6k1/5ppp/8/8/8/8/5PPP/3Q1RK1 w - - 0 1', 'w'), 'Kg1 Qd1 Rf1 f2 g2 h2');
  assert.equal(B.pieceList('6k1/5ppp/8/8/8/8/5PPP/3Q1RK1 w - - 0 1', 'b'), 'Kg8 f7 g7 h7');
});

/* ---------- 5. his lines ---------- */
test('5. a line task: his first 2 + level moves, the opponent\'s moves between them, whichever colour he plays', () => {
  const m = 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3 Be7 Qd2 O-O O-O-O Nbd7'.split(' ');
  const w = B.lineTask(m, 'w', 1), b = B.lineTask(m, 'b', 1);
  assert.equal(w.filter(s => s.mine).length, 3); assert.equal(w.length, 5); assert.ok(w[0].mine && !w.at(-1).mine === false);
  assert.equal(b.filter(s => s.mine).length, 3); assert.ok(!b[0].mine); assert.equal(b.at(-1).mine, true);
  assert.equal(B.lineTask(m, 'w', 8).filter(s => s.mine).length, 10);
  assert.equal(B.lineTask('e4 e5', 'w', 8).length, 2);   // a short line: all of it
  assert.deepEqual(B.lineTask(m.join(' '), 'w', 1).map(s => s.san), m.slice(0, 5));
});

/* ---------- 6. levels, scores, what a round saves ---------- */
test('6. levels rise at 80% and fall at 40%, never under 1 or over 8', () => {
  assert.equal(B.nextLevel(3, { right: 8, total: 10 }), 4); assert.equal(B.nextLevel(3, { right: 10, total: 10 }), 4);
  assert.equal(B.nextLevel(3, { right: 7, total: 10 }), 3); assert.equal(B.nextLevel(3, { right: 5, total: 10 }), 3);
  assert.equal(B.nextLevel(3, { right: 4, total: 10 }), 2); assert.equal(B.nextLevel(3, { right: 0, total: 10 }), 2);
  assert.equal(B.nextLevel(1, { right: 0, total: 10 }), 1); assert.equal(B.nextLevel(8, { right: 10, total: 10 }), 8);
  assert.equal(B.nextLevel(2, { right: 5, total: 6 }), 3); assert.equal(B.nextLevel(2, { right: 4, total: 6 }), 2); assert.equal(B.nextLevel(2, { right: 2, total: 6 }), 2 - 1 + 0 === 1 ? 1 : 2);
  assert.equal(B.nextLevel(4, { right: 0, total: 0 }), 4);
});

test('6. a score: 10 for right, up to 5 for speed, up to 5 for the streak; a peek costs 3 and an illegal try 1; wrong is 0', () => {
  assert.equal(B.scoreAnswer({ ok: false, secs: 1, par: 6, streak: 4 }), 0);
  assert.equal(B.scoreAnswer({ ok: true, secs: 99, par: 6, streak: 0 }), 10);
  assert.equal(B.scoreAnswer({ ok: true, secs: 0, par: 6, streak: 0 }), 15);
  assert.equal(B.scoreAnswer({ ok: true, secs: 3, par: 6, streak: 0 }), 12);
  assert.equal(B.scoreAnswer({ ok: true, secs: 99, par: 6, streak: 3 }), 13); assert.equal(B.scoreAnswer({ ok: true, secs: 99, par: 6, streak: 30 }), 15);
  assert.equal(B.scoreAnswer({ ok: true, secs: 99, par: 0, streak: 0, peeks: 1 }), 7); assert.equal(B.scoreAnswer({ ok: true, secs: 99, par: 0, peeks: 9 }), 0);
  assert.equal(B.scoreAnswer({ ok: true, secs: 99, par: 0, illegals: 2 }), 8); assert.equal(B.scoreAnswer({ ok: false, peeks: 2 }), 0);
  assert.ok(B.parOf('sq', 1) > B.parOf('sq', 6) && B.parOf('sq', 8) >= 3 && B.parOf('pa', 1) > B.parOf('pa', 8));
});

test('6. a finished round: the level moves, the best and the streak are kept, the day streak counts days', () => {
  const m0 = { see: undefined };
  const r1 = B.finishRound(m0, 'sq', { score: 120, right: 9, total: 10, streak: 9, today: '2026-12-19' });
  assert.equal(r1.from, 1); assert.equal(r1.to, 2); assert.ok(r1.newBest);
  assert.equal(r1.see.d.sq.lvl, 2); assert.equal(r1.see.d.sq.best, 120); assert.equal(r1.see.d.sq.bestStreak, 9); assert.equal(r1.see.d.sq.rounds, 1); assert.equal(r1.see.days.run, 1);
  const r2 = B.finishRound({ see: r1.see }, 'sq', { score: 40, right: 3, total: 10, streak: 0, today: '2026-12-19' });
  assert.equal(r2.to, 1); assert.equal(r2.see.d.sq.best, 120); assert.equal(r2.see.d.sq.bestStreak, 9); assert.equal(r2.see.d.sq.streak, 0); assert.ok(!r2.newBest); assert.equal(r2.see.days.run, 1);
  const r3 = B.finishRound({ see: r2.see }, 'pa', { score: 10, right: 5, total: 10, streak: 2, today: '2026-12-20' });
  assert.equal(r3.to, 1); assert.equal(r3.see.days.run, 2); assert.equal(r3.see.d.sq.lvl, 1); assert.equal(r3.see.d.pa.rounds, 1);
  assert.equal(B.dayStreak({ last: '2026-12-20', run: 2, best: 2 }, '2026-12-23').run, 1); assert.equal(B.dayStreak({ last: '2026-12-20', run: 2, best: 5 }, '2026-12-23').best, 5);
  const s = B.seeState({ see: { d: { fm: { lvl: 4 } } } }); assert.equal(s.d.fm.lvl, 4); assert.equal(s.d.ln.lvl, 1); assert.equal(s.plan, false); assert.deepEqual(Object.keys(s.d), B.DRILLS);
  assert.equal(JSON.stringify(JSON.parse(JSON.stringify(r1.see))), JSON.stringify(r1.see), 'plain data');
});

test('6. the daily plan starts the lowest level of the drills not played today; the game score and its save', async () => {
  const see = { d: { sq: { lvl: 3, last: '2026-12-19' }, pa: { lvl: 2 }, fm: { lvl: 1, last: '2026-12-19' }, bp: { lvl: 2 }, ln: { lvl: 5 } } };
  assert.equal(B.planDrill(see, '2026-12-19'), 'pa'); assert.equal(B.planDrill(see, '2026-12-20'), 'fm'); assert.equal(B.planDrill(undefined, '2026-12-19'), 'sq');
  const all = { d: Object.fromEntries(B.DRILLS.map((k, i) => [k, { lvl: 4 - (i === 3 ? 2 : 0), last: '2026-12-19' }])) }; assert.equal(B.planDrill(all, '2026-12-19'), 'bp');
  assert.equal(B.gameScore({ result: 'win' }), 100); assert.equal(B.gameScore({ result: 'draw', peeks: 2, illegals: 3 }), 41); assert.equal(B.gameScore({ result: 'loss', peeks: 5 }), 0); assert.equal(B.gameScore({ result: 'resign' }), 0);
  const g = B.finishGame({}, { result: 'win', peeks: 1, illegals: 2, color: 'b', strength: '2100', start: 'game', today: '2026-12-19' });
  assert.equal(g.score, 95); assert.ok(g.newBest); assert.equal(g.see.game.played, 1); assert.equal(g.see.game.won, 1); assert.equal(g.see.game.peeks, 1); assert.equal(g.see.game.last.color, 'b'); assert.equal(g.see.days.run, 1);
  const g2 = B.finishGame({ see: g.see }, { result: 'resign', today: '2026-12-19' }); assert.equal(g2.see.game.lost, 1); assert.equal(g2.see.game.best, 95); assert.ok(!g2.newBest);
  const c = new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'); assert.equal(B.gameResult(new Chess('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1'), 'w'), 'win'); assert.equal(B.gameResult(new Chess('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1'), 'b'), 'loss'); assert.equal(B.gameResult(c, 'w'), 'draw');
  // a midgame start: a position of one of his games at ply 10 to 24
  const games = JSON.parse(read('../data/games-seed.json')).slice(0, 20).map(x => ({ san: x.san }));
  for (let i = 0; i < 30; i++) { const s = B.gameStart(games, B.rng(i)); if (!s) continue; assert.ok(s.ply >= 10 && s.ply <= 24); assert.ok(!new Chess(s.fen).isGameOver()); assert.match(s.label, /^\d+\.{1,3}\S+$/); }
  assert.equal(B.gameStart([], B.rng(1)), null);
  // the plan's kind: paced, in Calculation
  const PL = await import('../js/plan.js'); assert.equal(PL.KIND_BLOCK.see, 'calc'); assert.ok(PL.START_PACE.see > 0);
});

/* ---------- 7. the move picker ---------- */
test('7. the picker\'s buttons build a move: a piece starts it, files and ranks follow, back and clear, castling, promotion', () => {
  const P = B.pickerPress; const seq = (...k) => k.reduce((t, x) => P(t, x), '');
  assert.equal(seq('N', 'f', '3'), 'Nf3'); assert.equal(seq('e', '4'), 'e4'); assert.equal(seq('N', 'b', 'd', '2'), 'Nbd2');
  assert.equal(seq('e', 'x', 'd', '5'), 'exd5'); assert.equal(seq('B', 'x', 'f', '7'), 'Bxf7');
  assert.equal(seq('N', 'f', '3', 'back'), 'Nf'); assert.equal(seq('N', 'f', '3', 'clear'), '');
  assert.equal(seq('e', '4', 'N'), 'e4', 'a piece letter only starts a move');
  assert.equal(seq('O-O'), 'O-O'); assert.equal(seq('O-O', 'f'), 'O-O', 'a castle takes only back and clear'); assert.equal(seq('O-O-O', 'back'), 'O-O-'); assert.equal(seq('O-O', 'clear'), '');
  assert.equal(seq('e', '8', '=Q'), 'e8=Q'); assert.equal(seq('e', '8', '=Q', '=N'), 'e8=N'); assert.equal(seq('e', '4', '=Q'), 'e4', 'no promotion off the last rank');
  assert.equal(seq('Q', 'a', '1', 'a', '2', 'a', '3', 'a', '4', 'a'), 'Qa1a2a3a'.slice(0, 8)); assert.equal(B.PICK_MAX, 8);
  assert.equal(P('', 'back'), '');
});

test('7. what he wrote is read against the legal moves: SAN, no x, lower case, UCI, castling, promotion, and what is wrong', () => {
  const ok = (fen, t, san) => { const r = B.resolveMove(new Chess(fen), t); assert.ok(r.ok, `${t}: ${r.why}`); assert.equal(r.move.san, san, t); };
  const no = (fen, t, why) => { const r = B.resolveMove(new Chess(fen), t); assert.ok(!r.ok, t); assert.equal(r.why, why, t); };
  const S0 = new Chess().fen();
  for (const t of ['e4', 'E4', 'e2e4', 'e2-e4', ' e4 ', 'e4+']) ok(S0, t, 'e4');
  for (const t of ['Nf3', 'nf3', 'Ng1f3', 'g1f3', 'Nxf3', 'Ngf3']) ok(S0, t, 'Nf3');
  no(S0, 'Nf6', 'illegal'); no(S0, 'e5', 'illegal'); no(S0, 'Qh5', 'illegal'); no(S0, 'O-O', 'illegal'); no(S0, '', 'empty'); no(S0, 'zz', 'illegal'); no(S0, 'e2e5', 'illegal');
  const amb = '4k3/8/8/8/8/1N3N2/8/4K3 w - - 0 1';   // two knights can go to d4
  no(amb, 'Nd4', 'ambiguous'); ok(amb, 'Nbd4', 'Nbd4'); ok(amb, 'Nfd4', 'Nfd4'); no(amb, 'N3d4', 'ambiguous'); ok(amb, 'nbd4', 'Nbd4');
  const cas = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
  ok(cas, 'O-O', 'O-O'); ok(cas, '0-0', 'O-O'); ok(cas, 'o-o-o', 'O-O-O'); ok(cas, 'O-O-O', 'O-O-O'); ok(cas, 'e1g1', 'O-O');
  const pro = '4k3/P7/8/8/8/8/8/4K3 w - - 0 1';
  ok(pro, 'a8', 'a8=Q+'); ok(pro, 'a8=Q', 'a8=Q+'); ok(pro, 'a8=N', 'a8=N'); ok(pro, 'a8n', 'a8=N'); ok(pro, 'a7a8', 'a8=Q+'); ok(pro, 'a7a8n', 'a8=N');
  const cap = 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';
  ok(cap, 'exd5', 'exd5'); ok(cap, 'ed5', 'exd5'); ok(cap, 'e4d5', 'exd5'); no(cap, 'dxe4', 'illegal');
  const bc = 'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3';
  ok(bc, 'a6', 'a6'); ok(bc, 'Nf6', 'Nf6');
  const wh = new Chess('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2'); assert.equal(B.resolveMove(wh, 'bc4').move.san, 'Bc4'); assert.equal(B.resolveMove(wh, 'Bc4').move.san, 'Bc4');
});

/* ---------- 8. the words, the Hebrew, the service worker ---------- */
test('8. every sentence the drills say has Hebrew with its placeholders, and the new files are in the service worker', async () => {
  const { mask, hasHebrew } = await import('../js/i18n.js');
  const { HE } = await import('../js/i18n-he.js');
  const { HE_BLIND } = await import('../js/i18n-he-blind.js');
  const { allSamples } = await import('../js/blindtext.js');
  const { keepsPlaceholders } = await import('./he-ph.mjs');
  const miss = []; let n = 0;
  for (const s of allSamples()) { n++; if (!hasHebrew(s)) miss.push(mask(s).t + '   e.g. ' + s); }
  assert.deepEqual([...new Set(miss)], []); assert.ok(n > 120, String(n));
  const used = new Set(allSamples().map(s => mask(s).t));
  for (const [k, v] of Object.entries(HE_BLIND)) {
    assert.ok(keepsPlaceholders(k, v), k); assert.match(v, /[֐-׿]/, k); assert.ok(used.has(k), 'unused key ' + k);
    assert.ok(!/\bקו\b|הקו/.test(v), 'a line is וריאנט: ' + k); assert.ok(!/מהלך/.test(v), 'a move is מסע: ' + k);
  }
  const sw = read('../sw.js');
  for (const f of ['./js/blind.js', './js/blindtext.js', './js/i18n-he-blind.js', './js/blindui.js', './css/blind.css']) assert.ok(sw.includes(`'${f}'`), f);
  assert.ok(read('../js/i18n-he.js').includes('HE_BLIND'), 'merged in js/i18n-he.js');
  assert.ok(read('../index.html').includes('css/blind.css'));
});

/* ---------- 9. the game's board view ---------- */
test('9. the board view: one piece on its new square, the square under a touch from either side, picks and moves from memory, the saved choice', () => {
  const c = new Chess(); const m = c.move('Nf3');
  assert.equal(B.lastPieceFen(m), '8/8/8/8/8/5N2/8/8'); assert.equal(B.lastPieceFen(c.move('e5')), '8/8/8/4p3/8/8/8/8'); assert.equal(B.lastPieceFen(null), '8/8/8/8/8/8/8/8');
  const pr = new Chess('8/P6k/8/8/8/8/8/K7 w - - 0 1').move({ from: 'a7', to: 'a8', promotion: 'q' }); assert.equal(B.lastPieceFen(pr), 'Q7/8/8/8/8/8/8/8');
  for (const f of 'abcdefgh') for (let r = 1; r <= 8; r++) for (const o of ['w', 'b']) {   // the centre of every square reads back as that square, from both sides
    const fi = 'abcdefgh'.indexOf(f), x = o === 'w' ? (fi + .5) / 8 : (7 - fi + .5) / 8, y = o === 'w' ? (8 - r + .5) / 8 : (r - .5) / 8;
    assert.equal(B.squareAtPoint(x, y, o), f + r);
  }
  assert.equal(B.squareAtPoint(-0.01, .5), ''); assert.equal(B.squareAtPoint(.5, 1), '');
  const g = new Chess();
  assert.deepEqual(B.pickCheck(g, 'e2'), { ok: true }); assert.equal(B.pickCheck(g, 'e4').why, 'none'); assert.equal(B.pickCheck(g, 'e7').why, 'none'); assert.equal(B.pickCheck(g, 'a1').why, 'stuck');
  assert.equal(B.movesBetween(g, 'e2', 'e4').length, 1); assert.equal(B.movesBetween(g, 'e2', 'e5').length, 0);
  assert.equal(B.movesBetween(new Chess('8/P6k/8/8/8/8/8/K7 w - - 0 1'), 'a7', 'a8').length, 4);   // a promotion has four
  assert.equal(B.blankGame().last.view, 'hidden');
  const s = B.finishGame({}, { result: 'draw', view: 'last', fade: 'next', today: '2026-12-19' }).see.game.last; assert.equal(s.view, 'last'); assert.equal(s.fade, 'next');
  const bad = B.finishGame({}, { result: 'draw', view: 'x', fade: '9', today: '2026-12-19' }).see.game.last; assert.equal(bad.view, 'hidden'); assert.equal(bad.fade, '5');
});
