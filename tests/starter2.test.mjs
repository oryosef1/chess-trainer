// The three opening sets of docs/specs/2026-12-28-more-openings.md: the Queen's Gambit for White, the Sicilian and the King's Indian set-up for Black.
// Like tests/starter.test.mjs: well-formed, legal, Hebrew for every string, the files in SHELL, the engine check kept as a fixture. And what is new here:
// the first lines of a set are short and answer the opponent's common replies, before any line goes deep.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { mask, unmaskHe } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { SQ_PIECES, SQ_ORDER } = await import('../js/starter-qg.js');
const { SS_PIECES, SS_ORDER } = await import('../js/starter-sic.js');
const { SK_PIECES, SK_ORDER } = await import('../js/starter-kid.js');

// early: replies of the opponent (as moves from the start) that the short lines answer; limit: how bad a line's end may be for its side
// (the King's Indian gives White the centre by nature, so its limit is -0.8: see the spec)
const SETS = [
  { name: 'Queen\'s Gambit', P: SQ_PIECES, order: SQ_ORDER, side: 'w', ids: /^sq-/, limit: -0.3, early: ['d4 d5 c4 e6', 'd4 d5 c4 dxc4', 'd4 Nf6', 'd4 e6', 'd4 e5', 'd4 c5'] },
  { name: 'Sicilian', P: SS_PIECES, order: SS_ORDER, side: 'b', ids: /^ss-/, limit: -0.3, early: ['e4 c5 Nf3', 'e4 c5 Bc4', 'e4 c5 Nc3', 'e4 c5 d4', 'e4 c5 Qh5', 'e4 c5 Qf3'] },
  { name: 'King\'s Indian set-up', P: SK_PIECES, order: SK_ORDER, side: 'b', ids: /^sk-/, limit: -0.8, early: ['d4 Nf6 Nf3', 'd4 Nf6 Bf4', 'd4 Nf6 e3', 'd4 Nf6 e4', 'd4 Nf6 Nc3', 'd4 Nf6 c4'] },
];
const SHORT = 6; // lines at the start of each set
// The later one-idea answers to a reply a learner meets (the spec, "The common replies"): 4 to 7 moves, wherever they stand in the order
const REPLIES = ['sq-1nc6', 'ss-qh5nf3', 'ss-c4', 'sk-1e3', 'sk-nf3nc3', 'sk-bf4nc3', 'sk-c4nf3', 'sk-1g3', 'sk-1f4', 'sk-1nc3', 'sk-1d3'];
const split = s => String(s).trim().split(/\s+/).filter(Boolean);
const mine = (side, ply) => (side === 'w' ? ply % 2 === 0 : ply % 2 === 1);
const full = p => Math.ceil(split(p.moves).length / 2);
const place = c => c.fen().split(' ').slice(0, 4).join(' ');

for (const T of SETS) {
  const byId = new Map(T.P.map(p => [p.id, p]));

  test(`${T.name}: the first ${SHORT} lines are short and answer the common replies; the deeper lines come after`, () => {
    assert.deepEqual([...T.order].sort(), T.P.map(p => p.id).sort(), 'the order lists every piece once');
    assert.equal(byId.get(T.order[0]).requires.length, 0, 'the first line is the start');
    const first = T.order.slice(0, SHORT).map(id => byId.get(id));
    // (the start may have a seventh move, so that it ends with a castled king)
    for (const p of first) assert.ok(full(p) >= 4 && full(p) <= (p === first[0] ? 7 : 6), `${p.id}: ${full(p)} moves`);
    for (const e of T.early) assert.ok(first.some(p => p.moves.startsWith(e + ' ')), `no short line answers ${e}`);
    // a deep line is 8 to 12 moves; a short answer to one reply is 4 to 7
    for (const id of T.order.slice(SHORT)) {
      const [min, max] = REPLIES.includes(id) ? [4, 7] : [8, 12];
      assert.ok(full(byId.get(id)) >= min && full(byId.get(id)) <= max, `${id}: ${full(byId.get(id))} moves`);
    }
    // what a line requires comes before it
    T.order.forEach((id, i) => { for (const r of byId.get(id).requires) assert.ok(T.order.indexOf(r) >= 0 && T.order.indexOf(r) < i, `${id} needs ${r} first`); });
  });

  test(`${T.name}: structure and legality`, () => {
    const problems = [];
    assert.equal(byId.size, T.P.length, 'ids are unique');
    for (const p of T.P) {
      const w = p.id;
      if (!T.ids.test(w)) problems.push(`${w}: not an id of this set`);
      if (!(p.plan && p.plan.text && p.plan.q && p.plan.options.length === 3)) problems.push(`${w}: plan`);
      if (!(p.quiz && p.quiz.options.length === 3)) { problems.push(`${w}: quiz`); continue; }
      const moves = split(p.moves), c = new Chess(), fens = [c.fen()];
      try { for (const san of moves) { c.move(san); fens.push(c.fen()); } } catch (e) { problems.push(`${w}: illegal move ${fens.length}`); continue; }
      if (!(Number.isInteger(p.from) && p.from >= 0 && p.from < moves.length)) problems.push(`${w}: from out of range`);
      if (!mine(T.side, moves.length - 1)) problems.push(`${w}: ends with the opponent's move`);
      const taught = new Set(moves.filter((m, i) => i >= p.from && mine(T.side, i))), why = Object.keys(p.why || {});
      const missing = [...taught].filter(m => !why.includes(m)), extra = why.filter(m => !taught.has(m));
      if (missing.length || extra.length) problems.push(`${w}: no why for: ${missing.join(' ') || '-'}; why for untaught: ${extra.join(' ') || '-'}`);
      const q = p.quiz;
      if (!taught.has(q.before)) problems.push(`${w}: quiz.before ${q.before} is not a taught move`);
      if (q.options[q.answer].san !== q.before) problems.push(`${w}: the quiz answer is not ${q.before}`);
      if (new Set(q.options.map(o => o.san)).size !== 3) problems.push(`${w}: two quiz options are the same move`);
      const at = moves.findIndex((m, i) => i >= p.from && mine(T.side, i) && m === q.before);
      if (at >= 0) for (const o of q.options) { try { new Chess(fens[at]).move(o.san); } catch (e) { problems.push(`${w}: quiz option ${o.san} is illegal`); } }
      for (const sq of q.mark || []) if (!/^[a-h][1-8]$/.test(sq)) problems.push(`${w}: mark ${sq}`);
      if (p.trap) { const cc = new Chess(); try { for (const m of [...split(p.trap.start), ...split(p.trap.moves)]) cc.move(m); } catch (e) { problems.push(`${w}: trap is illegal (${e.message})`); } }
    }
    assert.deepEqual(problems, []);
  });

  test(`${T.name}: one answer of the player in each position, and every move before "from" is taught by a line learned earlier`, () => {
    const answer = new Map(), problems = [];
    for (const p of T.P) {
      const moves = split(p.moves), c = new Chess();
      const need = new Set(), walk = id => { for (const r of byId.get(id).requires) if (!need.has(r)) { need.add(r); walk(r); } };
      walk(p.id);
      moves.forEach((san, i) => {
        if (mine(T.side, i)) {
          const k = place(c), a = answer.get(k);
          if (a && a.san !== san) problems.push(`${p.id}: ${san} where ${a.id} plays ${a.san} (move ${Math.floor(i / 2) + 1})`); else if (!a) answer.set(k, { san, id: p.id });
          if (i < p.from) {
            const pre = moves.slice(0, i + 1).join(' ');
            if (![...need].some(r => { const rp = byId.get(r); return rp.from <= i && split(rp.moves).slice(0, i + 1).join(' ') === pre; })) problems.push(`${p.id}: ${san} (move ${Math.floor(i / 2) + 1}) is taught by none of its earlier lines`);
          }
        }
        c.move(san);
      });
    }
    assert.deepEqual(problems, []);
  });

  test(`${T.name}: every English string has Hebrew, and it keeps its spelling around moves, squares and pieces`, () => {
    const strs = T.P.flatMap(p => [p.name, p.group, ...Object.values(p.why || {}), p.quiz.q, ...p.quiz.options.flatMap(o => [o.t, o.why]), p.plan.text, p.plan.q, ...p.plan.options, p.trap && p.trap.text]);
    const none = new Set(), bad = new Set();
    const BAD = [[/[א-ת]־(?:מלך|מלכה|צריח|רץ|פרש|רגלי)(?![א-ת])/, 'a maqaf before a piece word'], [/[א-ת]⁦/, 'a Hebrew letter glued to a move or a square']];
    for (const s of strs) {
      if (typeof s !== 'string' || !s.trim()) continue;
      const { t, keep } = mask(s.trim());
      if (!/[A-Za-z]{2}/.test(t)) { if (/^[A-Z] ⟦\d+⟧$/.test(t)) none.add(s); continue; } // moves alone need no Hebrew; "A rook" would stay English
      if (!HE[t]) { none.add(t); continue; }
      const he = unmaskHe(HE[t], keep);
      for (const [re, what] of BAD) if (re.test(he)) bad.add(`${what}: ${he.replace(/[⁦⁩]/g, '')}`);
      const en = new Set(t.match(/⟦\d+⟧/g) || []), hb = new Set(HE[t].match(/⟦\d+⟧/g) || []);
      for (const x of hb) if (!en.has(x)) bad.add(`placeholder ${x} not in the English: ${t.slice(0, 60)}`);
      for (const x of en) if (!hb.has(x)) bad.add(`${keep[+x.slice(1, -1)]} is missing in the Hebrew: ${t.slice(0, 60)}`);
    }
    assert.equal(none.size, 0, `${none.size} strings have no Hebrew; first: ${[...none].slice(0, 3).join(' | ')} (list: node tools/he_missing.mjs)`);
    assert.deepEqual([...bad], []);
  });

  test(`${T.name}: the Stockfish check (tools/check.py --sf --depth 18 --ends, kept in tests/fixtures/starter2-check.json) is clean and every line ends at ${T.limit} or better for its side`, () => {
    const fx = JSON.parse(readFileSync(new URL('./fixtures/starter2-check.json', import.meta.url), 'utf8'));
    assert.equal(fx.depth, 18); assert.equal(fx.ends, true);
    for (const p of T.P) {
      const r = fx.pieces[p.id];
      assert.ok(r, `${p.id} was checked`);
      assert.equal(r.moves, p.moves, `${p.id}: checked with its current moves`);
      assert.deepEqual(r.errors, [], `${p.id}: no errors`);
      assert.ok(r.end >= T.limit, `${p.id}: the line ends at ${r.end} for its side`);
    }
  });
}

test('ids are unique over the three sets, and each set has trap cards', () => {
  const all = SETS.flatMap(T => T.P.map(p => p.id));
  assert.equal(new Set(all).size, all.length);
  for (const T of SETS) assert.ok(T.P.some(p => p.trap), T.name);
});

test('the new files are in the service worker\'s SHELL (offline)', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), shell = sw.slice(sw.indexOf('const SHELL'), sw.indexOf('];', sw.indexOf('const SHELL')));
  for (const f of ['starter-qg.js', 'starter-sic.js', 'starter-kid.js', 'i18n-he-openings2.js']) assert.ok(shell.includes(`'./js/${f}'`), f);
});
