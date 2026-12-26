// Structure, legality and Hebrew coverage of the five opening trees.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { mask } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { PIECES } = await import('../js/caro.js');
const { WPIECES } = await import('../js/white.js');
const { DPIECES } = await import('../js/dtree.js');
const { DRPIECES, BINI_DRPIECES } = await import('../js/dragon.js');
const { GPIECES } = await import('../js/grunfeld.js');
const { NPIECES } = await import('../js/najdorf.js');

const TREES = [
  { name: 'caro', P: PIECES, side: 'b' }, { name: 'dragon', P: DRPIECES, side: 'b' }, { name: 'dragon (second profile, 2...g6)', P: BINI_DRPIECES, side: 'b' }, { name: 'dtree', P: DPIECES, side: 'b' },
  { name: 'grunfeld', P: GPIECES, side: 'b' }, { name: 'white', P: WPIECES, side: 'w' }, { name: 'najdorf (open sicilian)', P: NPIECES, side: 'w' },
];

// plays a SAN list from the start; returns the positions (fen before each move) or throws naming the bad move
function play(moves, where) {
  const c = new Chess(), fens = [c.fen()];
  moves.forEach((san, i) => {
    let m = null; try { m = c.move(san); } catch (e) { /* illegal */ }
    if (!m) throw new Error(`${where}: illegal move ${i + 1}: ${san} after ${moves.slice(0, i).join(' ')}`);
    fens.push(c.fen());
  });
  return fens;
}
const split = s => String(s).trim().split(/\s+/).filter(Boolean);
// the ply index (0-based) of a move is the learner's when ply%2 matches the side
const mine = (side, ply) => (side === 'w' ? ply % 2 === 0 : ply % 2 === 1);

for (const T of TREES) {
  test(`${T.name}: structure and legality`, () => {
    const problems = [], ids = new Set();
    const byId = new Map(T.P.map(p => [p.id, p]));
    for (const p of T.P) {
      const w = `${T.name}/${p.id}`;
      if (ids.has(p.id)) problems.push(`${w}: duplicate id`); ids.add(p.id);
      for (const r of p.requires || []) if (!byId.has(r)) problems.push(`${w}: requires unknown id ${r}`);
      let moves = split(p.moves), fens;
      try { fens = play(moves, w); } catch (e) { problems.push(e.message); continue; }
      if (!(Number.isInteger(p.from) && p.from >= 0 && p.from < moves.length)) problems.push(`${w}: from ${p.from} out of range 0..${moves.length - 1}`);
      // taught moves: the learner's moves from `from` on
      const taught = new Set(); moves.forEach((m, i) => { if (i >= p.from && mine(T.side, i)) taught.add(m); });
      const why = Object.keys(p.why || {});
      const missing = [...taught].filter(m => !why.includes(m)), extra = why.filter(m => !taught.has(m));
      if (missing.length || extra.length) problems.push(`${w}: why keys != taught moves (no why for: ${missing.join(' ') || '-'}; why for untaught: ${extra.join(' ') || '-'})`);
      const q = p.quiz;
      if (q) {
        if (!taught.has(q.before)) problems.push(`${w}: quiz.before ${q.before} is not a taught move`);
        if (!q.options?.[q.answer] || q.options[q.answer].san !== q.before) problems.push(`${w}: quiz.options[answer] is ${q.options?.[q.answer]?.san}, not ${q.before}`);
        // the position where the quiz is asked: before the (first) taught occurrence of quiz.before
        const idx = moves.findIndex((m, i) => i >= p.from && mine(T.side, i) && m === q.before);
        if (idx >= 0) for (const o of q.options || []) { const c = new Chess(fens[idx]); let ok = false; try { ok = !!c.move(o.san); } catch (e) { /* illegal */ } if (!ok) problems.push(`${w}: quiz option ${o.san} is illegal at ply ${idx + 1}`); }
      }
      if (p.plan && p.plan.options && !(Number.isInteger(p.plan.answer) && p.plan.answer >= 0 && p.plan.answer < p.plan.options.length)) problems.push(`${w}: plan.answer ${p.plan.answer} out of range`);
      if (p.trap && p.trap.moves) { try { play([...split(p.trap.start || ''), ...split(p.trap.moves)], w + ' trap'); } catch (e) { problems.push(e.message); } }
    }
    assert.equal(problems.length, 0, `${problems.length} problems:\n  ` + problems.join('\n  '));
  });

  test(`${T.name}: every English string has Hebrew`, () => {
    const out = new Set();
    const add = s => { if (typeof s !== 'string' || !s.trim()) return; const t = mask(s.trim()).t; if (/[A-Za-z]{2}/.test(t) && !HE[t]) out.add(t); };
    for (const p of T.P) {
      add(p.name); add(p.group);
      for (const w of Object.values(p.why || {})) add(w);
      if (p.quiz) { add(p.quiz.q); for (const o of p.quiz.options || []) { add(o.t); add(o.why); } }
      if (p.plan) { add(p.plan.text); add(p.plan.q); for (const o of p.plan.options || []) add(o); }
      if (p.trap) add(p.trap.text);
    }
    assert.equal(out.size, 0, `${out.size} strings have no Hebrew in ${T.name}; first: ${[...out].slice(0, 3).map(s => JSON.stringify(s.slice(0, 90))).join(', ')} (full list: node tools/he_missing.mjs)`);
  });
}

// Hebrew review 2 (2026-12-17): every sentence of the trees, the lessons, the courses and the endgames, with its moves, squares and pieces put back,
// keeps Hebrew spelling around them: a prefix takes a maqaf before a move or a square ("ב־d4", not "בd4" or "הd4 רגלי") and none before a piece word ("ברץ", not "ב־רץ").
const { unmaskHe } = await import('../js/i18n.js');
const BAD = [[/[א-ת]־(?:מלך|מלכה|צריח|רץ|פרש|רגלי)(?![א-ת])/, 'a maqaf before a piece word'], [/[א-ת]⁦/, 'a Hebrew letter glued to a move or a square']];
const heProblems = strs => {
  const out = new Set();
  for (const s of strs) {
    if (typeof s !== 'string' || !s.trim()) continue;
    const { t, keep } = mask(s.trim()); if (!HE[t]) continue;
    const he = unmaskHe(HE[t], keep);
    for (const [re, what] of BAD) if (re.test(he)) out.add(`${what}: ${he.replace(/[⁦⁩]/g, '')}   (${s.slice(0, 60)})`);
  }
  return [...out];
};
const treeStrings = P => P.flatMap(p => [p.name, p.group, ...Object.values(p.why || {}), p.quiz?.q, ...(p.quiz?.options || []).flatMap(o => [o.t, o.why]), p.plan?.text, p.plan?.q, ...(p.plan?.options || []), p.trap?.text]);
for (const T of TREES) test(`${T.name}: the Hebrew keeps its spelling around moves, squares and pieces`, () => assert.deepEqual(heProblems(treeStrings(T.P)), []));
test('lessons, courses and endgames: the Hebrew keeps its spelling around moves, squares and pieces', async () => {
  const strs = [], seen = new Set();
  const walk = o => { if (typeof o === 'string') return strs.push(o); if (!o || typeof o !== 'object' || seen.has(o)) return; seen.add(o); for (const v of Object.values(o)) walk(v); };
  for (const f of ['lessons.js', 'courses.js', 'endgames.js']) walk(await import(`../js/${f}`));
  assert.ok(strs.length > 300, `only ${strs.length} strings`);
  assert.deepEqual(heProblems(strs), []);
});
