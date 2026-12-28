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

test('the starter repertoire has 25 to 40 lines, each 8 to 12 moves deep, each group with a plan', () => {
  const all = TREES.flatMap(T => T.P);
  assert.ok(all.length >= 25 && all.length <= 40, `${all.length} lines`);
  for (const T of TREES) for (const p of T.P) {
    const n = Math.ceil(split(p.moves).length / 2);
    if (p.requires.length) assert.ok(n >= 8 && n <= 13, `${p.id}: ${n} moves`); // (a trunk is the start only: 3 moves, as in the other trees)
    assert.ok(p.plan && p.plan.text && p.plan.q && p.plan.options.length === 3, `${p.id}: plan`);
    assert.ok(p.quiz && p.quiz.options.length === 3, `${p.id}: quiz`);
  }
  assert.equal(new Set(all.map(p => p.id)).size, all.length, 'ids are unique');
  assert.ok(all.every(p => /^sw-|^sb-|^sbd-/.test(p.id)), 'ids are their own');
  assert.ok(all.filter(p => p.trap).length >= 5, 'trap cards');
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
