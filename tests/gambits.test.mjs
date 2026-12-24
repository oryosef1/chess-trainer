// The two gambits to try (js/evans.js, js/vienna.js; docs/specs/2026-12-24-gambits.md): legal lines, unique ids, consistent parents, a why for
// every move of his, complete Hebrew, the Stockfish check (tools/check.py --sf --depth 22 --ends, kept in tests/fixtures/*-check.json) clean;
// starting one and putting it away, also across two devices; and the positions where a gambit and the White lines play different moves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { Chess } from '../lib/chess.js';
import * as CD from '../js/cards.js';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { mask, unmaskHe } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { HE_GAMBITS } = await import('../js/i18n-he-gambits.js');
const { EPIECES, EORDER, EABOUT } = await import('../js/evans.js');
const { VPIECES, VORDER, VABOUT } = await import('../js/vienna.js');
const { WPIECES } = await import('../js/white.js');
const RC = await import('../js/repcat.js');
const { mergeMeta } = await import('../js/merge.js');
const { cfgCopy, cfgRestore } = await import('../js/profile.js');
const { otherOpening } = await import('../js/truth.js');
const { leftAt, repAt } = await import('../js/opening.js');
const { unionIndex, ownMoves } = await import('../js/prep.js');
const { keepsPlaceholders } = await import('./he-ph.mjs');

const split = s => s.split(' ');
const mine = i => i % 2 === 0; // White's moves
const fenAfter = s => { const c = new Chess(); for (const x of split(s)) c.move(x); return c.fen(); };

const white = { key: 'white', side: 'w', P: WPIECES };
const evans = { key: 'evans', side: 'w', P: EPIECES, gambit: true, skip: 6, name: 'Evans Gambit' };
const vienna = { key: 'vienna', side: 'w', P: VPIECES, gambit: true, skip: 2, name: 'Vienna Gambit' };
const BOTH = [
  { T: evans, prefix: 'ev-', order: EORDER, about: EABOUT, start: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4', trunk: 'ev-trunk', fixture: 'evans-check', file: 'evans.js', name: 'EPIECES', max: 35, plies: 27 },
  { T: vienna, prefix: 'vi-', order: VORDER, about: VABOUT, start: 'e4 e5 Nc3', trunk: 'vi-trunk', fixture: 'vienna-check', file: 'vienna.js', name: 'VPIECES', max: 12, plies: 22 },
];
const python = homedir() + '/chess-trainer-tools/.venv/bin/python';

for (const G of BOTH) {
  const P_ = G.T.P, key = G.T.key, byId = new Map(P_.map(P => [P.id, P]));

  test(`${key}: at most ${G.max} lines, legal, unique ids, each through the gambit's own moves`, () => {
    const ids = P_.map(P => P.id);
    assert.ok(ids.length >= 8 && ids.length <= G.max, `${ids.length} lines`);
    assert.equal(new Set(ids).size, ids.length, 'unique ids');
    assert.ok(ids.every(id => id.startsWith(G.prefix)), `ids start with ${G.prefix}`);
    assert.deepEqual([...G.order].sort(), [...ids].sort());
    for (const P of P_) {
      const c = new Chess();
      for (const [i, m] of split(P.moves).entries()) assert.ok(c.move(m), `${P.id}: move ${i + 1} ${m} is legal`);
      assert.ok((P.moves + ' ').startsWith(G.start + ' '), `${P.id} is a ${key} line`);
      assert.ok(split(P.moves).length <= G.plies, `${P.id} stops by move ${Math.ceil(G.plies / 2)}`);
    }
  });

  test(`${key}: parents are consistent`, () => {
    for (const P of P_) {
      const m = split(P.moves);
      if (P.id === G.trunk) { assert.deepEqual(P.requires, []); assert.equal(P.from, G.T.skip, 'it teaches from the first move of its own'); continue; }
      assert.equal(P.requires.length, 1, `${P.id} has a parent`);
      const Q = byId.get(P.requires[0]); assert.ok(Q, `${P.id}: its parent exists`);
      const q = split(Q.moves);
      assert.ok(P.from >= G.T.skip && P.from <= q.length, `${P.id}: starts teaching inside or right after its parent`);
      assert.deepEqual(m.slice(0, P.from), q.slice(0, P.from), `${P.id}: the moves before it teaches are its parent's`);
      assert.notDeepEqual(m, q.slice(0, m.length), `${P.id}: adds moves to its parent`);
      let x = P, n = 0; while (x.requires.length && n++ < 20) x = byId.get(x.requires[0]);
      assert.equal(x.id, G.trunk, `${P.id}: its chain reaches the first line`);
    }
  });

  test(`${key}: a why for each move it teaches, a quiz, a plan and legal traps`, () => {
    for (const P of P_) {
      const m = split(P.moves), taught = new Set(m.filter((x, i) => i >= P.from && mine(i)));
      assert.deepEqual(Object.keys(P.why).sort(), [...taught].sort(), `${P.id}: a why for each taught move, and only those`);
      for (const t of Object.values(P.why)) assert.ok(t.length > 20 && !t.includes('\n'), `${P.id}: one line: ${t}`);
      assert.ok(P.plan && P.plan.text.length > 60 && P.plan.q && P.plan.options[P.plan.answer], `${P.id}: a plan text and its question`);
      const qi = m.findIndex((x, i) => i >= P.from && mine(i) && x === P.quiz.before);
      assert.ok(qi >= 0 && P.quiz.options[P.quiz.answer].san === P.quiz.before, `${P.id}: the quiz asks a taught move`);
      assert.equal(new Set(P.quiz.options.map(o => o.san)).size, P.quiz.options.length);
      for (const o of P.quiz.options) { const c = new Chess(); for (const x of m.slice(0, qi)) c.move(x); assert.ok(c.move(o.san), `${P.id}: quiz option ${o.san} is legal`); }
      if (P.trap) { const c = new Chess(); for (const x of split(P.trap.start)) c.move(x); for (const x of split(P.trap.moves)) assert.ok(c.move(x), `${P.id}: trap move ${x} is legal`); }
    }
  });

  test(`${key}: every name, why, quiz, plan and start-page sentence has Hebrew`, () => {
    const strs = [G.T.name, G.about.line, ...G.about.about, ...P_.flatMap(p => [p.name, p.group, ...Object.values(p.why), p.quiz.q, ...p.quiz.options.flatMap(o => [o.t, o.why]), p.plan.text, p.plan.q, ...p.plan.options, p.trap?.text])].filter(Boolean);
    const missing = strs.map(s => mask(s.trim()).t).filter(t => /[A-Za-z]{2}/.test(t) && !HE[t]);
    assert.deepEqual(missing, []);
    // spelling around moves and pieces, as the trees test checks it
    for (const s of strs) {
      const { t, keep } = mask(s.trim()); if (!HE[t]) continue;
      const he = unmaskHe(HE[t], keep);
      assert.doesNotMatch(he, /[א-ת]⁦/, `a Hebrew letter glued to a move: ${he}`);
      assert.doesNotMatch(he, /[א-ת]־(?:מלך|מלכה|צריח|רץ|פרש|רגלי)(?![א-ת])/, `a maqaf before a piece word: ${he}`);
    }
  });

  test(`${key}: the Stockfish check (depth 22, line ends) is clean for the lines as they are now`, () => {
    const fx = JSON.parse(readFileSync(new URL(`./fixtures/${G.fixture}.json`, import.meta.url), 'utf8'));
    assert.equal(fx.depth, 22); assert.equal(fx.ends, true);
    for (const P of P_) {
      const r = fx.pieces[P.id];
      assert.ok(r, `${P.id} was checked (run tools/check.py js/${G.file} ${G.name} w --sf --depth 22 --ends --json tests/fixtures/${G.fixture}.json)`);
      assert.equal(r.moves, P.moves, `${P.id}: checked with its current moves`);
      assert.deepEqual(r.errors, [], `${P.id}: no errors`);
      assert.ok(r.end > -0.4, `${P.id}: the line ends no worse than -0.4 for White (${r.end})`);
      assert.ok(r.ends && ['ok', 'told', 'skip'].includes(r.ends.verdict), `${P.id}: the line end is quiet or told: ${JSON.stringify(r.ends)}`);
    }
  });

  test(`${key}: tools/check.py passes on the tree (shape, legal moves, quiz answers)`, { skip: !existsSync(python) && 'python-chess is not installed' }, () => {
    const r = spawnSync(python, ['tools/check.py', `js/${G.file}`, G.name, 'w'], { cwd: new URL('..', import.meta.url).pathname, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /, 0 errors,/);
  });

  // people already have cards on the lines of ct-v59 (tests/fixtures/gambits-v59.json); a card is keyed by its position and move
  test(`${key}: the lines people already learned keep their ids, their moves and their progress`, () => {
    const old = JSON.parse(readFileSync(new URL('./fixtures/gambits-v59.json', import.meta.url), 'utf8'))[key];
    for (const P of old) {
      assert.ok(byId.has(P.id), `${P.id} is still there`);
      assert.equal(byId.get(P.id).from, P.from, `${P.id}: teaches from the same move`);
      assert.deepEqual(byId.get(P.id).requires, P.requires, `${P.id}: the same parent`);
      assert.ok((byId.get(P.id).moves + ' ').startsWith(P.moves + ' '), `${P.id}: its old moves are unchanged`);
    }
    // learn everything as it was, then open the tree as it is now
    const was = CD.buildRegistry({ ...G.T, P: old }), now = CD.buildRegistry(G.T), cards = {};
    for (const P of old) CD.learnPiece({ reg: was, cards, P, today: '2026-12-24', now: 1 });
    for (const id of Object.keys(cards)) cards[id] = { ...cards[id], S: 9, reps: 4, due: '2027-01-02' }; // progress
    const before = JSON.parse(JSON.stringify(cards)), store = { [key]: cards };
    const deck = Object.fromEntries(old.map(P => ['k-' + P.id, { learnedAt: 1 }]));
    const r = CD.ensureCards({ trees: [{ ...G.T, reg: now }], deck, cards: store, cardsV: 1, today: '2026-12-25', now: 2 });
    for (const [id, c] of Object.entries(before)) { assert.deepEqual(store[key][id], c, `${id}: progress kept`); assert.ok(now.cards.has(id), `${id}: still a card`); }
    // a line that got longer brings cards for its added moves only (learning cards, due at once), nothing else
    const added = new Set(old.flatMap(P => byId.get(P.id).moves.slice(P.moves.length).split(' ').filter(Boolean)));
    const fresh = Object.keys(store[key]).filter(id => !before[id]);
    assert.equal(r.created, fresh.length);
    for (const id of fresh) assert.ok(added.has(now.cards.get(id).san), `${id}: a new card only for an added move (${now.cards.get(id).san})`);
  });

  test(`${key}: its cards start at its own first move`, () => {
    const reg = CD.buildRegistry(G.T);
    for (const P of P_) assert.ok(CD.pieceCardIds(reg, P).length >= 1, `${P.id} has cards`);
    const early = [...reg.cards.values()].filter(c => c.ply < G.T.skip);
    assert.deepEqual(early, [], 'the moves shared with the White lines make no card here');
    assert.ok([...reg.cards.keys()].every(id => id.startsWith(key + ':') || id.includes(key)), 'ids carry the key');
  });
}

test('the Hebrew of the gambits keeps its placeholders and its words', () => {
  for (const [k, v] of Object.entries(HE_GAMBITS)) {
    if (k !== '⟦0⟧ short line') assert.ok(keepsPlaceholders(k, v), `placeholders: ${k}`); // (one is written as a word)
    assert.match(v, /[֐-׿]/, k);
    assert.doesNotMatch(v, /⟧[א-ת]/, `a Hebrew ending on a placeholder: ${v}`);
    assert.doesNotMatch(v, /מהלך/, `"move" is מסע: ${v}`);
  }
});

test('start and put away: one gambit without the other, and the progress kept is not touched', () => {
  const a = RC.setGambit(undefined, 'evans', true, 100);
  assert.ok(RC.gambitOn(a, 'evans') && !RC.gambitOn(a, 'vienna'));
  const b = RC.setGambit(a, 'vienna', true, 200), c = RC.setGambit(b, 'evans', false, 300);
  assert.deepEqual(c, { evans: { on: false, at: 300 }, vienna: { on: true, at: 200 } });
  assert.deepEqual(a, { evans: { on: true, at: 100 } }, 'the inputs are not changed');
  // a device whose clock is behind still switches after the switch it saw
  assert.equal(RC.setGambit(c, 'evans', true, 50).evans.at, 301);
  assert.equal(RC.gambitOn(undefined, 'evans'), false);
});

test('two devices: the later switch of each gambit wins, whichever side it is on', () => {
  const base = { gambits: { evans: { on: true, at: 100 } } };
  const away = { gambits: { evans: { on: false, at: 300 } } };
  const again = { gambits: { evans: { on: true, at: 200 }, vienna: { on: true, at: 250 } } };
  for (const [o, t] of [[away, again], [again, away]]) assert.deepEqual(mergeMeta(base, o, t).gambits, { evans: { on: false, at: 300 }, vienna: { on: true, at: 250 } });
  // started on two devices that never shared a gambit
  const m = mergeMeta({}, { gambits: { evans: { on: true, at: 1 } } }, { gambits: { vienna: { on: true, at: 2 } } });
  assert.deepEqual(Object.keys(m.gambits).sort(), ['evans', 'vienna']);
  // a side that did not change (an older version keeps the field as it found it) does not undo the other's switch
  assert.deepEqual(mergeMeta(base, away, base).gambits, away.gambits);
  assert.deepEqual(mergeMeta(base, base, away).gambits, away.gambits);
  assert.deepEqual(mergeMeta({}, { gambits: base.gambits }, {}).gambits, base.gambits);
});

test('the switch is part of the profile\'s config: kept on the device and put back when the saved data did not load', () => {
  const meta = { ccUser: 'someone', gambits: { evans: { on: true, at: 5 } } };
  assert.deepEqual(cfgCopy(meta).gambits, meta.gambits);
  assert.deepEqual(cfgRestore({}, cfgCopy(meta)).gambits, meta.gambits);
});

/* ---- the same position, two right moves ---- */
const E3 = 'e4 e5 Nf3 Nc6 Bc4 Bc5';

test('the move of my other opening is told apart from a miss, in both directions', () => {
  const trees = [white, evans, vienna];
  assert.equal(otherOpening(trees, white, fenAfter(E3), 'b4'), evans);
  assert.equal(otherOpening(trees, evans, fenAfter(E3), 'O-O'), white);
  assert.equal(otherOpening(trees, white, fenAfter('e4 e5'), 'Nc3'), vienna);
  assert.equal(otherOpening(trees, vienna, fenAfter('e4 e5'), 'Nf3'), white);
  assert.equal(otherOpening(trees, white, fenAfter(E3), 'h3'), null, 'a move of neither is a miss');
  assert.equal(otherOpening([white], white, fenAfter(E3), 'b4'), null, 'a gambit not started does not count');
});

test('a game that plays either opening is in book', () => {
  const trees = [white, evans, vienna], left = s => leftAt(trees, split(s), 'w');
  assert.equal(left(`${E3} b4 Bxb4 c3 Ba5 d4`), null);
  assert.equal(left(`${E3} O-O Nf6`), null);
  assert.equal(left('e4 e5 Nc3 Nf6 f4 d5'), null);
  const h = left(`${E3} h3`);
  assert.equal(h.ply, 6); assert.deepEqual(h.book.slice().sort(), ['O-O', 'b4'], 'both openings\' moves are the book there');
  const f = left('e4 e5 f4');
  assert.equal(f.ply, 2); assert.deepEqual(f.book.slice().sort(), ['Nc3', 'Nf3']);
  // without the gambit, its move is out of book as before
  assert.equal(leftAt([white], split(`${E3} b4`), 'w').ply, 6);
  // later in the gambit line, a slip is the gambit's
  const s = left(`${E3} b4 Bxb4 h3`);
  assert.equal(s.ply, 8); assert.equal(s.tree.key, 'evans'); assert.deepEqual(s.book, ['c3']);
});

test('the opening panel shows the White line\'s move and lists the gambit\'s beside it', () => {
  const r = repAt([white, evans, vienna], split(E3), null, 'w');
  assert.equal(r.tree.key, 'white'); assert.equal(r.ourMove, 'O-O');
  assert.deepEqual(r.also.map(a => [a.tree.key, a.ourMove]), [['evans', 'b4']]);
  assert.equal(repAt([white, evans], split(`${E3} b4 Bxb4`), null, 'w').tree.key, 'evans');
  assert.equal(repAt([white], split(E3), null, 'w').also, undefined);
});

test('the preparation against an opponent walks the White move where both answer, the gambit\'s where only it does', () => {
  const idx = unionIndex([white, evans, vienna]);
  const at = s => ownMoves(idx.get(CD.posKey(fenAfter(s)))).map(([m]) => m);
  assert.deepEqual(at(E3), ['O-O']);
  assert.deepEqual(at('e4 e5'), ['Nf3']);
  assert.deepEqual(at(`${E3} b4 Bxb4`), ['c3']);
});

test('a real game grades only the gambit\'s own moves in the gambit\'s cards', () => {
  const reg = CD.buildRegistry(evans), cards = {};
  for (const id of reg.cards.keys()) cards[id] = { S: 3, D: 5, due: '2026-12-24', reps: 1, lapses: 0, learnedAt: 1 };
  const g = s => CD.gradeGame({ reg, cards, san: split(s), end: 1e12, today: '2026-12-24', now: 1e12 });
  const played = g(`${E3} b4 Bxb4 c3`);
  assert.equal(played.left, null);
  assert.deepEqual(played.grades.map(x => reg.cards.get(x.id).san), ['b4', 'c3']);
  assert.deepEqual(g(`${E3} O-O Nf6`), { grades: [], left: null }, 'a game that castles instead is not a miss of the gambit\'s');
  const v = CD.buildRegistry(vienna), vc = {};
  for (const id of v.cards.keys()) vc[id] = { S: 3, D: 5, due: '2026-12-24', reps: 1, lapses: 0, learnedAt: 1 };
  assert.deepEqual(CD.gradeGame({ reg: v, cards: vc, san: split('e4 e5 Nf3 Nc6'), end: 1e12, today: '2026-12-24', now: 1e12 }), { grades: [], left: null });
  assert.equal(g(`${E3} b4 Bxb4 d4`).left.ply, 8, 'a slip after the gambit has begun is one');
});

test('the app knows the files and the two trees', () => {
  const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  const sw = read('sw.js'), shell = sw.slice(sw.indexOf('const SHELL'), sw.indexOf('];', sw.indexOf('const SHELL')));
  for (const f of ['evans', 'vienna', 'i18n-he-gambits']) assert.ok(shell.includes(`'./js/${f}.js'`), `${f} is in SHELL`);
  assert.match(read('js/i18n-he.js'), /HE_GAMBITS/);
  const app = read('js/app.js');
  assert.match(app, /evans: \{ key: 'evans'.*P: EPIECES.*off: true, gambit: true, skip: 6 \}/);
  assert.match(app, /vienna: \{ key: 'vienna'.*P: VPIECES.*off: true, gambit: true, skip: 2 \}/);
});
