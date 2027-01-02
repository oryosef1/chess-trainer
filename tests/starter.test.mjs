// The starter repertoire (docs/specs/2026-12-22-starter-repertoire.md): its three trees are well-formed and legal, every English string has Hebrew
// that keeps its spelling around moves, squares and pieces; a profile without trees of its own gets them, the two legacy profiles keep theirs, and the
// switch (S.meta.repMode) changes the trees without touching the profile's own picks. The engine check of the lines is
// tools/check.py js/starter-white.js SW_PIECES w --sf --depth 18 --ends (and SB_E4PIECES / SB_DPIECES with b).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { mask, unmaskHe } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { SW_PIECES, SW_ORDER } = await import('../js/starter-white.js');
const { SB_E4PIECES, SB_E4ORDER, SB_DPIECES, SB_DORDER } = await import('../js/starter-black.js');
const ST = await import('../js/starter.js');
const RC = await import('../js/repcat.js');
const PF = await import('../js/profile.js');
const LEG = await import('../js/legacy.js');

const TREES = [
  { name: 'starter White', P: SW_PIECES, order: SW_ORDER, side: 'w' },
  { name: 'starter Black vs 1.e4', P: SB_E4PIECES, order: SB_E4ORDER, side: 'b' },
  { name: 'starter Black vs 1.d4', P: SB_DPIECES, order: SB_DORDER, side: 'b' },
];
const split = s => String(s).trim().split(/\s+/).filter(Boolean);
const mine = (side, ply) => (side === 'w' ? ply % 2 === 0 : ply % 2 === 1);

// The short lines (docs/specs/2026-12-22-starter-repertoire.md, "Breadth before depth"): one answer to a common reply, 5 to 7 moves
const SHORT = ['sw-al-nc6', 'sw-tk-bc5', 'sw-phil-nxd4', 'sw-sc-qd8', 'sw-fr-c5', 'sw-gp-d4', 'sw-it-h6', 'sw-sc-check', 'sw-al-d6', 'sw-ck-bf5', 'sw-d6-nf6', 'sw-nc6-nf6', 'sw-nf6-nd5', 'sw-phil-bg4', 'sw-g6', 'sw-qf6', 'sw-bc5', 'sw-f6', 'sw-d5', 'sw-qe7-nc3', 'sw-bb4', 'sbd-e3', 'sbd-nc3'];
// The 21 lines of the first release: [id, from, requires, moves]. A player's progress hangs on them ('k-<id>' in the deck, the cards of their moves), so they never change.
const FIRST = [
  ['sw-trunk', 0, '', 'e4 e5 Nf3 Nc6 Bc4'],
  ['sw-gp', 5, 'sw-trunk', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Bxd2+ Nbxd2 d5'],
  ['sw-gp-bd2', 15, 'sw-gp', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Bxd2+ Nbxd2 d5 exd5 Nxd5 Qb3 Nce7 O-O O-O Rfe1'],
  ['sw-gp-nxe4', 13, 'sw-gp', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Nxe4 Bxb4 Nxb4 Bxf7+ Kxf7 Qb3+ d5 Ne5+ Kf6 f3'],
  ['sw-gp-d6', 7, 'sw-gp', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 d6 d4 exd4 cxd4 Bb6 Nc3 Nf6 h3 O-O O-O'],
  ['sw-it-d6', 5, 'sw-trunk', 'e4 e5 Nf3 Nc6 Bc4 d6 Nc3 Bg4 h3 Bh5 Nxe5 Nxe5 Qxh5 Nxc4 Qb5+ c6 Qxc4'],
  ['sw-it-nd4', 5, 'sw-trunk', 'e4 e5 Nf3 Nc6 Bc4 Nd4 Nxd4 exd4 O-O Nf6 Re1 d6 c3 dxc3 Nxc3 Be7 d4 O-O'],
  ['sw-tk-d3', 5, 'sw-trunk', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 c3 d6 O-O O-O Re1 a6 Bb3 Ba7 Nbd2'],
  ['sw-tk-d5', 7, 'sw-tk-d3', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 d5 exd5 Nxd5 O-O Be7 Re1 O-O Nxe5 Nxe5 Rxe5 Nb6 Bb3'],
  ['sw-petrov', 3, 'sw-trunk', 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Nc6 O-O Be7 c4 Nb4'],
  ['sw-petrov-nc6', 15, 'sw-petrov', 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Nc6 O-O Be7 c4 Nb4 Be2 O-O Nc3 Bf5 a3'],
  ['sw-petrov-nxe4', 5, 'sw-petrov', 'e4 e5 Nf3 Nf6 Nxe5 Nxe4 Qe2 Qe7 Qxe4 d6 d4 dxe5 dxe5 Nc6 Bb5 Bd7 Nc3'],
  ['sw-phil', 3, 'sw-trunk', 'e4 e5 Nf3 d6 d4 Nf6 Nc3 Nbd7 Bc4 Be7 O-O O-O a4 c6 Re1 a5 h3'],
  ['sw-phil-exd4', 5, 'sw-phil', 'e4 e5 Nf3 d6 d4 exd4 Nxd4 Nf6 Nc3 Be7 Be2 O-O O-O Re8 f4 Bf8 Bf3 c6 Re1'],
  ['sw-al-d5', 1, 'sw-trunk', 'e4 c5 c3 d5 exd5 Qxd5 d4 Nf6 Nf3 Bg4 Be2 e6 O-O Nc6 Be3 cxd4 cxd4 Be7 Nc3 Qd6 h3'],
  ['sw-al-nf6', 3, 'sw-al-d5', 'e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 Nc6 cxd4 d6 Bc4 Nb6 Bb5 dxe5 Nxe5 Bd7'],
  ['sw-fr', 1, 'sw-trunk', 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 c4 Nbd2 Na5 Be2 Bd7 O-O'],
  ['sw-fr-bd7', 9, 'sw-fr', 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Bd7 Be2 Nge7 Na3 cxd4 cxd4 Nf5 Nc2 Be7 O-O O-O Bd3'],
  ['sw-ck', 1, 'sw-trunk', 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 Ne7 O-O Nd7 c4 h6 Nc3 dxc4 Bxc4 Ng6'],
  ['sw-sc', 1, 'sw-trunk', 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 Bf5 Bd2 c6 Bc4 e6 Qe2 Bb4 O-O-O'],
  ['sw-sc-nf6', 3, 'sw-sc', 'e4 d5 exd5 Nf6 d4 Nxd5 c4 Nb6 Nf3 g6 Nc3 Bg7 Be3 O-O Be2 Nc6 h3'],
];

test('the starter repertoire: 61 lines, each 8 to 12 moves deep (the short ones 5 to 7), each with a plan', () => {
  const all = TREES.flatMap(T => T.P);
  assert.deepEqual(TREES.map(T => T.P.length), [42, 11, 8], 'lines per tree');
  for (const T of TREES) for (const p of T.P) {
    const n = Math.ceil(split(p.moves).length / 2);
    if (SHORT.includes(p.id)) assert.ok(n >= 5 && n <= 7, `${p.id}: ${n} moves, a short line`);
    else if (p.requires.length) assert.ok(n >= 8 && n <= 13, `${p.id}: ${n} moves`); // (a trunk is the start only: 3 moves, as in the other trees)
    assert.ok(p.plan && p.plan.text && p.plan.q && p.plan.options.length === 3, `${p.id}: plan`);
    assert.ok(p.quiz && p.quiz.options.length === 3, `${p.id}: quiz`);
  }
  assert.equal(new Set(all.map(p => p.id)).size, all.length, 'ids are unique');
  assert.ok(all.every(p => /^sw-|^sb-|^sbd-/.test(p.id)), 'ids are their own');
  assert.ok(all.filter(p => p.trap).length >= 5, 'trap cards');
});

test('White: breadth before depth, a short line against every common reply comes before any deep line', () => {
  const by = new Map(SW_PIECES.map(p => [p.id, p])), len = id => Math.ceil(split(by.get(id).moves).length / 2);
  const firstDeep = SW_ORDER.findIndex(id => len(id) >= 8), early = SW_ORDER.slice(0, firstDeep);
  assert.ok(firstDeep >= 14, `the first deep line is number ${firstDeep + 1}`);
  const seen = early.map(id => by.get(id).moves), covers = (ids, start) => ids.some(m => m === start || m.startsWith(start + ' '));
  // the first five: the start (1...e5), the Sicilian, 3...Nf6, 2...d6 and the Scandinavian, the replies met most often; then everything else that is common
  for (const s of ['e4 e5', 'e4 c5', 'e4 d5', 'e4 e5 Nf3 d6', 'e4 e5 Nf3 Nc6 Bc4 Nf6']) assert.ok(covers(seen.slice(0, 5), s), `${s} is in the first five lines`);
  for (const s of ['e4 e6', 'e4 c6', 'e4 d6', 'e4 Nc6', 'e4 Nf6', 'e4 e5 Nf3 Nc6 Bc4 Bc5', 'e4 e5 Nf3 Nc6 Bc4 h6', 'e4 c5 c3 d6', 'e4 d5 exd5 Qxd5 Nc3 Qe6+']) assert.ok(covers(seen, s), `${s} has a line before the deep ones`);
  // a line never comes before a line it requires
  for (const [i, id] of SW_ORDER.entries()) for (const r of by.get(id).requires) assert.ok(SW_ORDER.indexOf(r) < i, `${id} comes after ${r}`);
});

test('White: a player who learned some of the first 21 lines loses nothing', () => {
  const by = new Map(SW_PIECES.map(p => [p.id, p]));
  assert.equal(FIRST.length, 21);
  for (const [id, from, req, moves] of FIRST) {
    const p = by.get(id); assert.ok(p, `${id} is still there`);
    // the same moves from the same place: his line, its name in the deck and all its move cards; the same requires: nothing he opened is locked again
    assert.deepEqual([p.from, p.requires.join(' '), p.moves], [from, req, moves], id);
  }
  // one answer in each position over old and new lines: a new line never asks for a move that a card he has contradicts
  const ans = new Map(), two = [];
  for (const p of SW_PIECES) { const c = new Chess(); split(p.moves).forEach((san, i) => { const k = c.fen().split(' ').slice(0, 4).join(' '); if (i % 2 === 0) { if (ans.has(k) && ans.get(k) !== san) two.push(`${p.id}: ${san} or ${ans.get(k)}`); ans.set(k, san); } c.move(san); }); }
  assert.deepEqual(two, []);
});

for (const T of TREES) {
  test(`${T.name}: structure, legality and the order`, () => {
    const problems = [], byId = new Map(T.P.map(p => [p.id, p]));
    assert.deepEqual([...T.order].sort(), T.P.map(p => p.id).sort(), 'the order lists every piece once');
    for (const p of T.P) {
      const w = p.id;
      for (const r of p.requires) if (!byId.has(r)) problems.push(`${w}: requires unknown ${r}`);
      const moves = split(p.moves), c = new Chess(), fens = [c.fen()];
      let ok = true;
      moves.forEach((san, i) => { if (!ok) return; let m = null; try { m = c.move(san); } catch (e) { /* illegal */ } if (!m) { problems.push(`${w}: illegal move ${i + 1}: ${san}`); ok = false; } else fens.push(c.fen()); });
      if (!ok) continue;
      if (!(Number.isInteger(p.from) && p.from >= 0 && p.from < moves.length)) problems.push(`${w}: from out of range`);
      const taught = new Set(); moves.forEach((m, i) => { if (i >= p.from && mine(T.side, i)) taught.add(m); });
      const why = Object.keys(p.why || {});
      const missing = [...taught].filter(m => !why.includes(m)), extra = why.filter(m => !taught.has(m));
      if (missing.length || extra.length) problems.push(`${w}: why keys != taught moves (no why for: ${missing.join(' ') || '-'}; why for untaught: ${extra.join(' ') || '-'})`);
      const q = p.quiz;
      if (!taught.has(q.before)) problems.push(`${w}: quiz.before ${q.before} is not a taught move`);
      if (q.options[q.answer].san !== q.before) problems.push(`${w}: quiz answer is not ${q.before}`);
      const idx = moves.findIndex((m, i) => i >= p.from && mine(T.side, i) && m === q.before);
      if (idx >= 0) for (const o of q.options) { const cc = new Chess(fens[idx]); let g = false; try { g = !!cc.move(o.san); } catch (e) { /* illegal */ } if (!g) problems.push(`${w}: quiz option ${o.san} is illegal at ply ${idx + 1}`); }
      for (const sq of q.mark || []) if (!/^[a-h][1-8]$/.test(sq)) problems.push(`${w}: mark ${sq}`);
      if (p.trap) { const cc = new Chess(); try { for (const m of [...split(p.trap.start), ...split(p.trap.moves)]) cc.move(m); } catch (e) { problems.push(`${w}: trap is illegal (${e.message})`); } }
      // the pieces of a tree learned in turn: a piece's line starts with the line of the piece it requires, or branches from the trunk
      for (const r of p.requires) { const rp = byId.get(r); if (rp && rp.requires.length === 0 && split(rp.moves).length > moves.length) problems.push(`${w}: shorter than ${r}`); }
    }
    assert.equal(problems.length, 0, `${problems.length} problems:\n  ` + problems.join('\n  '));
  });

  test(`${T.name}: every English string has Hebrew, and it keeps its spelling around moves, squares and pieces`, () => {
    const strs = T.P.flatMap(p => [p.name, p.group, ...Object.values(p.why || {}), p.quiz.q, ...p.quiz.options.flatMap(o => [o.t, o.why]), p.plan.text, p.plan.q, ...p.plan.options, p.trap && p.trap.text]);
    const none = new Set(), bad = new Set();
    const BAD = [[/[א-ת]־(?:מלך|מלכה|צריח|רץ|פרש|רגלי)(?![א-ת])/, 'a maqaf before a piece word'], [/[א-ת]⁦/, 'a Hebrew letter glued to a move or a square']];
    for (const s of strs) {
      if (typeof s !== 'string' || !s.trim()) continue;
      const { t, keep } = mask(s.trim());
      if (!/[A-Za-z]{2}/.test(t)) continue;
      if (!HE[t]) { none.add(t); continue; }
      const he = unmaskHe(HE[t], keep);
      for (const [re, what] of BAD) if (re.test(he)) bad.add(`${what}: ${he.replace(/[⁦⁩]/g, '')}`);
      // every placeholder of the Hebrew is one of the English's, and a move of the English is written in the Hebrew
      const en = new Set(t.match(/⟦\d+⟧/g) || []);
      for (const x of HE[t].match(/⟦\d+⟧/g) || []) if (!en.has(x)) bad.add(`placeholder ${x} not in the English: ${t.slice(0, 60)}`);
    }
    assert.equal(none.size, 0, `${none.size} strings have no Hebrew; first: ${[...none].slice(0, 3).join(' | ')} (list: node tools/he_missing.mjs)`);
    assert.deepEqual([...bad], []);
  });
}

test('the trees\' names, subs and the Openings switch have Hebrew', () => {
  for (const id of ['starter-w', 'starter-e4', 'starter-d']) {
    const L = RC.REPCAT[id].lines();
    for (const s of [L.name, L.sub]) { const { t } = mask(s); assert.ok(HE[t], `no Hebrew for ${t}`); }
  }
  for (const s of ['Your repertoire', 'Starter', 'Simple, solid lines, from your first games up to about 1400', 'My own', 'The trees made for you', 'None yet',
    'The starter repertoire: a few simple openings, every move checked by the engine. Your own trees and their progress are kept when you switch.',
    'Your own trees. Switch to the starter repertoire any time: your progress stays.']) { const { t } = mask(s); assert.ok(HE[t], `no Hebrew for ${t}`); }
});

test('the switch does not tell a player below 800 that the starter openings are not for him', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.ok(app.includes("'Simple, solid lines, from your first games up to about 1400'"));
  assert.doesNotMatch(app, /800 to 1400/);
});

test('a profile without trees of its own has the starter ones; the legacy profiles keep theirs', () => {
  assert.equal(ST.hasOwn({}), false);
  assert.equal(ST.useStarter({}), true, 'a fresh profile');
  assert.equal(ST.useStarter({ rep: {} }), true, 'a stranger with the defaults');
  assert.deepEqual(ST.effRep({ rep: {} }), { w: 'starter-w', e4: 'starter-e4', d: 'starter-d', prep: [], kept: [] });
  assert.equal(RC.hasRep(ST.effRep({})), true);
  const or = { ccUser: 'oryosef2030' }; LEG.migrate(or, or.ccUser);
  const bini = { ccUser: 'bi-p' }; LEG.migrate(bini, bini.ccUser);
  for (const m of [or, bini]) { assert.equal(ST.useStarter(m), false); assert.equal(ST.effRep(m), m.rep, 'their own rep, as it is'); }
  // a stranger's config (profile.js) writes no trees: the starter ones come from the rule, not from the saved data
  const s = { ccUser: 'bob_tester123' }; PF.configure(s, 'bob_tester123', {}); assert.deepEqual(s.rep, {}); assert.equal(ST.useStarter(s), true);
});

test('the switch: starter or own, the own picks kept, the trees filled with the right lines', () => {
  const or = { ccUser: 'oryosef2030' }; LEG.migrate(or, or.ccUser);
  const own = JSON.parse(JSON.stringify(or.rep));
  const sw = { ...or, repMode: 'starter' };
  assert.equal(ST.useStarter(sw), true);
  const rep = ST.effRep(sw);
  assert.deepEqual({ w: rep.w, e4: rep.e4, d: rep.d }, { w: 'starter-w', e4: 'starter-e4', d: 'starter-d' });
  assert.deepEqual(rep.prep, ['najdorf'], 'what his saved rep lists is passed on');
  assert.ok(['white', 'dragon', 'gr'].every(id => rep.kept.includes(id)), 'his own picks are kept, switched off');
  assert.deepEqual(or.rep, own, 'the switch does not change his own picks');
  const T = RC.repTrees(rep);
  assert.equal(T.white.on, true); assert.equal(T.white.lines.P, SW_PIECES);
  assert.equal(T.caro.on, true); assert.equal(T.caro.lines.P, SB_E4PIECES);
  assert.equal(T.d.on, true); assert.equal(T.d.lines.P, SB_DPIECES);
  assert.equal(T.dragon.on, false, 'his Dragon is off but kept');
  assert.equal(T.najdorf.on, false, 'the Open Sicilian goes with his own White, so it is off with it (its progress stays saved)');
  assert.ok([T.white, T.caro, T.d].every(x => x.lines.starter === true));
  // back to his own: 'own' wins over the default, whatever he has
  assert.equal(ST.useStarter({ ...or, repMode: 'own' }), false);
  // a stranger can choose 'own' too, but he has nothing: the app disables that button
  assert.equal(RC.hasRep(ST.effRep({ rep: {}, repMode: 'own' })), false);
});

test('the names are "Starter repertoire — White" and "— Black ..."', () => {
  assert.equal(RC.REPCAT['starter-w'].lines().name, 'Starter repertoire — White');
  assert.match(RC.REPCAT['starter-e4'].lines().name, /^Starter repertoire — Black/);
  assert.match(RC.REPCAT['starter-d'].lines().name, /^Starter repertoire — Black/);
});

test('beside the Queen\'s Gambit set the Italian one is named by its opening', () => {
  assert.equal(RC.repTrees({ w: 'starter-w' }).white.lines.name, 'Starter repertoire — White');
  assert.equal(RC.repTrees({ w: 'starter-w', also: ['starter-qg'] }).white.lines.name, 'Starter repertoire — Italian');
  assert.equal(RC.repTrees({ w: 'starter-qg', kept: ['starter-w'] }).white.lines.name, 'Starter repertoire — Italian');
  assert.equal(RC.REPCAT['starter-w'].lines().name, 'Starter repertoire — White');
});

test('the new files are in the service worker\'s SHELL (offline)', async () => {
  const { readFileSync } = await import('node:fs');
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), shell = sw.slice(sw.indexOf('const SHELL'), sw.indexOf('];', sw.indexOf('const SHELL')));
  for (const f of ['starter.js', 'starter-make.js', 'starter-white.js', 'starter-black.js', 'i18n-he-starter.js']) assert.ok(shell.includes(`'./js/${f}'`), f);
});

test('the Stockfish check (tools/check.py --sf --depth 18 --ends, kept in tests/fixtures/starter-check.json) is clean and every line ends at -0.3 or better for its side', async () => {
  const { readFileSync } = await import('node:fs');
  const fx = JSON.parse(readFileSync(new URL('./fixtures/starter-check.json', import.meta.url), 'utf8'));
  assert.equal(fx.depth, 18); assert.equal(fx.ends, true);
  for (const T of TREES) for (const P of T.P) {
    const r = fx.pieces[P.id];
    assert.ok(r, `${P.id} was checked (tools/check.py js/starter-white.js SW_PIECES w --sf --depth 18 --ends --json ...; SB_E4PIECES and SB_DPIECES with b)`);
    assert.equal(r.moves, P.moves, `${P.id}: checked with its current moves`);
    assert.deepEqual(r.errors, [], `${P.id}: no errors`);
    assert.ok(r.end >= -0.3, `${P.id}: the line ends at ${r.end} for its side`);
  }
});
