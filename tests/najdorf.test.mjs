// The Open Sicilian, his White against 1...c5 (js/najdorf.js; it began on 2026-12-18 as a prep against a Najdorf player): legal lines, unique ids,
// consistent parents, a why for every move of his, complete Hebrew, the Stockfish check (tools/check.py --sf --depth 22 --ends, kept in
// tests/fixtures/najdorf-check.json) clean, and the card ids his progress is saved under kept (tests/fixtures/najdorf-ids.json).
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
const { HE_NAJDORF } = await import('../js/i18n-he-najdorf.js');
const { NPIECES, NORDER } = await import('../js/najdorf.js');
const { keepsPlaceholders } = await import('./he-ph.mjs');

const split = s => s.split(' ');
const byId = new Map(NPIECES.map(P => [P.id, P]));
const mine = i => i % 2 === 0; // White's moves

test('najdorf: every line is legal, every id is unique, and the order lists each piece once', () => {
  const ids = NPIECES.map(P => P.id);
  assert.equal(new Set(ids).size, ids.length, 'unique ids');
  assert.ok(ids.every(id => id.startsWith('nj-')), 'ids start with nj-');
  assert.deepEqual([...NORDER].sort(), [...ids].sort());
  for (const P of NPIECES) {
    const c = new Chess();
    for (const [i, m] of split(P.moves).entries()) assert.ok(c.move(m), `${P.id}: move ${i + 1} ${m} is legal`);
  }
});

const ROOTS = ['nj-trunk', 'nj-acc'];
test('najdorf: parents are consistent (each line goes through its parent up to where it starts teaching)', () => {
  for (const P of NPIECES) {
    const m = split(P.moves);
    assert.ok(Number.isInteger(P.from) && P.from >= 0 && P.from < m.length, `${P.id}: from in range`);
    // two roots: the Najdorf trunk (2...d6) and the Accelerated Dragon (2...Nc6)
    if (ROOTS.includes(P.id)) { assert.deepEqual(P.requires, []); assert.equal(P.from, 0); continue; }
    assert.ok(P.requires.length >= 1, `${P.id} has a parent`);
    for (const r of P.requires) assert.ok(byId.has(r), `${P.id}: parent ${r} exists`);
    const Q = byId.get(P.requires[0]), q = split(Q.moves);
    assert.ok(P.from <= q.length, `${P.id}: starts teaching inside or right after its parent`);
    assert.deepEqual(m.slice(0, P.from), q.slice(0, P.from), `${P.id}: the moves before it teaches are its parent's`);
    assert.notDeepEqual(m, q.slice(0, m.length), `${P.id}: adds moves to its parent`);
    // no cycles: the chain of first parents reaches the trunk
    let x = P, n = 0; while (x.requires.length && n < 20) { x = byId.get(x.requires[0]); n++; }
    assert.ok(ROOTS.includes(x.id), `${P.id}: its chain reaches a first line`);
  }
});

test('najdorf: every move of his has a one-line why, from move 1 through the parents', () => {
  const full = P => Object.assign({}, ...P.requires.map(r => full(byId.get(r))), P.why);
  for (const P of NPIECES) {
    const m = split(P.moves), taught = new Set(m.filter((x, i) => i >= P.from && mine(i)));
    assert.deepEqual(Object.keys(P.why).sort(), [...taught].sort(), `${P.id}: a why for each taught move, and only those`);
    const w = full(P);
    m.forEach((x, i) => { if (mine(i)) assert.ok(w[x], `${P.id}: a why for ${x} when the line is taught from move 1`); });
    for (const t of Object.values(P.why)) assert.ok(t.length > 20 && !t.includes('\n'), `${P.id}: one line: ${t}`);
    assert.ok(P.plan && P.plan.text.length > 60 && P.plan.options[P.plan.answer], `${P.id}: a plan text and its question`);
    const qi = m.findIndex((x, i) => i >= P.from && mine(i) && x === P.quiz.before);
    assert.ok(qi >= 0 && P.quiz.options[P.quiz.answer].san === P.quiz.before, `${P.id}: the quiz asks a taught move`);
    for (const o of P.quiz.options) { const c = new Chess(); for (const x of m.slice(0, qi)) c.move(x); assert.ok(c.move(o.san), `${P.id}: quiz option ${o.san} is legal`); }
  }
});

test('najdorf: the main branches reach about move 12 and the deviations are there', () => {
  const reach = id => Math.ceil(split(byId.get(id).moves).length / 2);
  for (const id of ['nj-e5-g4', 'nj-e6-h6', 'nj-ng4-ne5']) assert.ok(reach(id) >= 12, `${id} reaches move ${reach(id)}`);
  const starts = NPIECES.map(P => P.moves);
  for (const s of ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e6', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 Ng4'])
    assert.ok(starts.some(m => m.startsWith(s + ' ')), `a line through ${s}`);
  // a short piece for each of his other tries, so he is never lost: 2...Nc6, 2...e6, 3...Nf6, 4...e5, the Dragon, 6...Nbd7, 6...b5, 6...Qb6
  for (const s of ['e4 c5 Nf3 Nc6', 'e4 c5 Nf3 e6', 'e4 c5 Nf3 d6 d4 Nf6', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 e5', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6',
    'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 Nbd7', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 b5', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 Qb6'])
    assert.ok(NPIECES.some(P => P.moves.startsWith(s + ' ') && split(P.moves).length - split(s).length >= 2), `a short piece after ${s}`);
});

test('najdorf: every name, why, quiz and plan has Hebrew, with its moves kept and no ending glued to a move', () => {
  const strs = NPIECES.flatMap(p => [p.name, p.group, ...Object.values(p.why), p.quiz.q, ...p.quiz.options.flatMap(o => [o.t, o.why]), p.plan.text, p.plan.q, ...p.plan.options, p.trap?.text]).filter(Boolean);
  const missing = strs.map(s => mask(s.trim()).t).filter(t => /[A-Za-z]{2}/.test(t) && !HE[t]);
  assert.deepEqual(missing, []);
  for (const [k, v] of Object.entries(HE_NAJDORF)) {
    assert.ok(keepsPlaceholders(k, v), `placeholders: ${k}`);
    assert.match(v, /[֐-׿]/, k);
    assert.doesNotMatch(v, /⟧[א-ת]/, `a Hebrew ending on a placeholder: ${v}`);
    assert.doesNotMatch(v, /מהלך/, `"move" is מסע: ${v}`);
  }
  // the words Or asked for: castling long, line, move
  const all = Object.values(HE_NAJDORF).join(' ');
  for (const w of ['הצרחה ארוכה', 'וריאנט', 'מסע']) assert.ok(all.includes(w), `the Hebrew uses ${w}`);
  // spelling around moves and pieces, as the trees test checks it
  for (const s of strs) { const { t, keep } = mask(s.trim()); const he = unmaskHe(HE[t], keep); assert.doesNotMatch(he, /[א-ת]⁦/, `a Hebrew letter glued to a move: ${he}`); assert.doesNotMatch(he, /[א-ת]־(?:מלך|מלכה|צריח|רץ|פרש|רגלי)(?![א-ת])/, `a maqaf before a piece word: ${he}`); }
});

test('najdorf: the Stockfish check (depth 22, line ends) is clean for the lines as they are now', () => {
  const fx = JSON.parse(readFileSync(new URL('./fixtures/najdorf-check.json', import.meta.url), 'utf8'));
  assert.equal(fx.depth, 22); assert.equal(fx.ends, true);
  for (const P of NPIECES) {
    const r = fx.pieces[P.id];
    assert.ok(r, `${P.id} was checked (run tools/check.py js/najdorf.js NPIECES w --sf --depth 22 --ends --json tests/fixtures/najdorf-check.json)`);
    assert.equal(r.moves, P.moves, `${P.id}: checked with its current moves`);
    assert.deepEqual(r.errors, [], `${P.id}: no errors`);
    assert.ok(r.end > -1.0, `${P.id}: the line end is not bad for him (${r.end})`);
    assert.ok(r.ends && ['ok', 'told', 'skip'].includes(r.ends.verdict), `${P.id}: the line end is quiet or told: ${JSON.stringify(r.ends)}`);
  }
});

test('najdorf: tools/check.py passes on the tree (shape, legal moves, quiz answers)', { skip: !existsSync(homedir() + '/chess-trainer-tools/.venv/bin/python') && 'python-chess is not installed' }, () => {
  const r = spawnSync(homedir() + '/chess-trainer-tools/.venv/bin/python', ['tools/check.py', 'js/najdorf.js', 'NPIECES', 'w'], { cwd: new URL('..', import.meta.url).pathname, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /, 0 errors,/);
});

test('najdorf: its cards build, one per move of his in a position', () => {
  const reg = CD.buildRegistry({ key: 'najdorf', P: NPIECES, side: 'w' });
  for (const P of NPIECES) assert.ok(CD.pieceCardIds(reg, P).length >= 1, `${P.id} has cards`);
  assert.ok(reg.cards.size >= 30, `${reg.cards.size} cards`);
});

test('najdorf: the cards and lines he may have progress on keep their ids', () => {
  // a card's id is the tree key + its position + its move (js/cards.js): a changed move order or a renamed key would orphan saved progress
  const fx = JSON.parse(readFileSync(new URL('./fixtures/najdorf-ids.json', import.meta.url), 'utf8'));
  const reg = CD.buildRegistry({ key: 'najdorf', P: NPIECES, side: 'w' });
  assert.deepEqual(fx.cards.filter(id => !reg.cards.has(id)), [], 'every card of the first version is still built');
  // the four cards of the one line that left (2...Nc6 3.Bb5: against 2...Nc6 he now plays 3.d4); saved progress on them stays saved
  assert.deepEqual(fx.removed.filter(id => reg.cards.has(id)), []);
  assert.deepEqual(fx.pieces.filter(id => !byId.has(id)), [], 'and every line id (the learned marker S.deck["k-" + id] uses it)');
});

test('najdorf: the app knows the files (service worker shell, Hebrew merge, the tree as part of his White)', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), shell = sw.slice(sw.indexOf('const SHELL'), sw.indexOf('];', sw.indexOf('const SHELL')));
  assert.ok(shell.includes("'./js/najdorf.js'") && shell.includes("'./js/i18n-he-najdorf.js'"), 'both files are in SHELL');
  assert.match(readFileSync(new URL('../js/i18n-he.js', import.meta.url), 'utf8'), /HE_NAJDORF/);
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app, /najdorf: \{ key: 'najdorf', name: 'Open Sicilian', sub: 'Your answer to 1\.\.\.c5', P: NPIECES, side: 'w', route: 'najdorf', line: 'najline'.*slot: 'w'/);
  assert.match(app, /const PREP_KEYS = \[\];/, 'no prep tree today');
});
