// Random round trip (js/ownpgn.js -> js/ownimport.js): random files and random moves kept by hand, then "Save as PGN" of each page and
// the file brought back. Seeded, so a failure is the same on every run; SEEDS=500 for a long one. The files here are made up.
import test from 'node:test';
import { walkPiece } from '../js/cards.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readPgnSync } from '../js/pgntree.js';
import { chaptersOf, planImport } from '../js/ownimport.js';
import { setOpenings, applyOwn, propose, record, emptyDoc } from '../js/own.js';
import { openingPgn } from '../js/ownpgn.js';
import { Chess } from '../lib/chess.js';
import { WPIECES, WORDER } from '../js/white.js';
import { NPIECES } from '../js/najdorf.js';
import { PIECES } from '../js/caro.js';
import { DPIECES, DORDER } from '../js/dtree.js';
import { EPIECES, EORDER } from '../js/evans.js';
import { VPIECES, VORDER } from '../js/vienna.js';

const tree = (key, name, side, P, order, more) => ({ key, id: `own-${key}-s`, name, side, skip: 0, P, order, ...more });
// (as the app has them: the Alapin lines are parked while the Open Sicilian is on)
const parked = id => /^w-al-/.test(id);
const TREES = [tree('white', 'White with 1.e4', 'w', WPIECES.filter(P => !parked(P.id)), WORDER.filter(id => !parked(id)), { slot: 'w' }), tree('najdorf', 'Open Sicilian', 'w', NPIECES, undefined, { slot: 'w' }),
  tree('caro', 'Caro-Kann', 'b', PIECES, undefined, { slot: 'e4' }), tree('d', 'Against 1.d4', 'b', DPIECES, DORDER, { slot: 'd' })];
const PAGES = [['white', 'najdorf'], ['caro'], ['d']];

const random = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const pick = (r, list) => list[Math.floor(r() * list.length)];
// a line of the app: cut somewhere and continued with any moves, or with two of one side's moves in the other order
function other(r, moves) {
  const c = new Chess(), out = [], m = moves.split(' ');
  if (r() < 0.2) {
    const i = Math.floor(r() * (m.length - 2));
    if (i >= 0) [m[i], m[i + 2]] = [m[i + 2], m[i]];
    for (const s of m) { try { out.push(c.move(s).san); } catch { break; } }
    return out;
  }
  for (const s of m.slice(0, 1 + Math.floor(r() * m.length))) { c.move(s); out.push(s); }
  for (let k = r() < 0.3 ? 0 : 1 + Math.floor(r() * 4); k > 0; k--) {
    const next = c.moves();
    if (!next.length) break;
    const s = pick(r, next);
    c.move(s); out.push(s);
  }
  return out;
}
const pgn = (m, tags) => Object.entries(tags).map(([k, v]) => `[${k} "${v}"]`).join('\n') + '\n\n' + m.map((s, i) => (i % 2 ? s : `${i / 2 + 1}. ${s}`)).join(' ') + ' *\n\n';
const POOL = { w: TREES.filter(T => T.side === 'w').flatMap(T => T.P), b: TREES.filter(T => T.side === 'b').flatMap(T => T.P) };
function file(r) {
  let text = '';
  for (let i = 1 + Math.floor(r() * 5); i > 0; i--) {
    const side = r() < 0.6 ? 'w' : 'b', tags = { Orientation: side === 'w' ? 'white' : 'black' };
    if (r() < 0.2) tags.ChapterName = 'My chapter ' + pick(r, ['A', 'B', "Bishop's {own} [1] 100%"]);
    text += pgn(other(r, pick(r, POOL[side]).moves), tags);
  }
  return text;
}
const read = (text, more) => planImport({ chapters: chaptersOf(readPgnSync(text).games), trees: TREES, ...more });
const now = docs => new Map(TREES.map(T => { const a = docs[T.key] && applyOwn(T.P, T.order, docs[T.key], T); return [T.key, { T, P: a ? a.P : T.P, a }]; }));
// docs after some files and some moves kept by hand
function history(r) {
  let docs = {}, at = 1000;
  for (let step = 0; step < 3; step++) {
    at += 1000;
    const state = now(docs);
    if (r() < 0.35) {
      const side = r() < 0.6 ? 'w' : 'b', m = other(r, pick(r, POOL[side]).moves), trees = TREES.filter(T => T.side === side).map(T => ({ ...T, P: state.get(T.key).P }));
      // (the tree a game with these moves belongs to, as the app gives it: as Black by White's first move, else the one that goes furthest)
      const far = T => Math.max(0, ...T.P.map(P => { const x = P.moves.split(' '); let k = 0; while (k < x.length && x[k] === m[k]) k++; return k; }));
      const p = propose(trees, m, side === 'b' ? (m[0] === 'e4' ? 'caro' : 'd') : [...trees].sort((a, b) => far(b) - far(a))[0].key);
      if (p) docs = { ...docs, [p.key]: record(docs[p.key] || emptyDoc(`own-${p.key}-s`), p, at) };
    } else {
      const p = read(file(r), { docs, startersOff: r() < 0.3, now: at, imp: 'i' + step });
      docs = { ...docs, ...p.writes };
    }
  }
  return docs;
}
// the line without a last move of the opponent's, which a file may leave out
const own = (side, m) => { const x = m.split(' '); return (x.length % 2 === (side === 'w' ? 1 : 0) ? x : x.slice(0, -1)).join(' '); };

test('Save as PGN and back: the same lines and names, but where the file has two moves in one position; over what is here, nothing new', () => {
  const openings = JSON.parse(readFileSync(new URL('../data/openings.json', import.meta.url)));
  const faults = [], seeds = Number(process.env.SEEDS) || 25;
  let checked = 0;
  setOpenings(openings);
  try {
    for (let seed = 1; seed <= seeds; seed++) {
      const r = random(seed), docs = history(r), state = now(docs), startersOff = seed % 2 === 0;
      // (with another first move than 1.e4 the Open Sicilian is off: the app has no page with it)
      const sicilian = state.get('white').P[0]?.moves.split(' ')[0] === 'e4';
      for (const page of PAGES.map(p => (sicilian ? p : p.filter(k => k !== 'najdorf')))) {
        if (!page.some(k => docs[k])) continue;
        const parts = page.map(k => state.get(k)).map(s => ({ name: s.T.name, side: s.T.side, P: s.P, ans: s.a && s.a.ans, also: s.a && s.a.also }));
        const text = openingPgn(parts, 5), back = now(read(text, { docs: {}, startersOff, now: 9000, imp: 'x' }).writes);
        // (of this page's colour, and as above: a White brought back with another first move has no Open Sicilian beside it)
        const side = parts[0].side, e4 = back.get('white').P[0]?.moves.split(' ')[0] === 'e4';
        const after = [...back].filter(([k, s]) => s.T.side === side && (e4 || k !== 'najdorf')).flatMap(([, s]) => s.P);
        // where the file itself has two moves of the side in one position (lines meet there by another move order), one of them is asked
        // and the other counts too: a line with that other move is not a line of its own (spec, "Two answers in one position?")
        const answers = list => { const m = new Map(); for (const P of list) { const mv = P.moves.split(' '), { pos } = walkPiece(P); for (let i = side === 'w' ? 0 : 1; i < mv.length; i += 2) (m.get(pos[i]) || m.set(pos[i], new Set()).get(pos[i])).add(mv[i]); } return m; };
        // (kept: in this page's own trees, as before is; a built-in line of the other page that transposes here was not brought by this file)
        const before = answers(parts.flatMap(x => x.P)), kept = answers([...back].filter(([k]) => page.includes(k) && (e4 || k !== 'najdorf')).flatMap(([, s]) => s.P));
        const twoInOne = P => { const mv = P.moves.split(' '), { pos } = walkPiece(P); return mv.some((san, i) => i % 2 === (side === 'w' ? 0 : 1) && before.get(pos[i]).size > 1 && !kept.get(pos[i])?.has(san)); };
        for (const P of parts.flatMap(x => x.P)) {
          const want = own(side, P.moves);
          checked++;
          const found = after.find(Q => Q.moves === P.moves) || after.find(Q => (Q.moves + ' ').startsWith(want + ' '));
          if (!found) {
            if (!twoInOne(P)) faults.push(`seed ${seed} ${page[0]}: lost ${P.moves}`);
          } else if (P.own && found.own && (found.moves === P.moves || found.moves === want) && found.name !== P.name && !(found.name.startsWith(P.name + ': ') && after.some(Q => Q.name === P.name))) faults.push(`seed ${seed} ${page[0]}: "${P.name}" came back as "${found.name}"`);
        }
        const again = read(text, { docs, startersOff: false, now: 9e4, imp: 'y' });
        if (again.lines || again.stops.n) faults.push(`seed ${seed} ${page[0]}: brought again over itself adds ${again.lines}, stops ${again.stops.n}`);
      }
    }
  } finally { setOpenings(null); }
  assert.ok(checked > 500, `${checked} lines checked`);
  assert.deepEqual(faults.slice(0, 12), [], `${faults.length} faults`);
});

// the two gambits, as the app has them: their first plies are White's own, and where they have another move than White's lines it is theirs
const GAMBITS = [tree('evans', 'Evans Gambit', 'w', EPIECES, EORDER, { slot: 'w', gambit: true, skip: 6 }), tree('vienna', 'Vienna Gambit', 'w', VPIECES, VORDER, { slot: 'w', gambit: true, skip: 2 })];
const page = (T, P = T.P, more) => openingPgn([{ key: T.key, name: T.name, side: T.side, P, ...more }], 5);
const bring = (text, trees, docs = {}) => planImport({ chapters: chaptersOf(readPgnSync(text).games), trees, docs, now: 9000, imp: 'x' });

test('Save as PGN of a gambit and back: nothing is added and nothing stops, on or off; a file\'s own word for the opening is checked', () => {
  const all = [...TREES, ...GAMBITS];
  for (const G of GAMBITS) {
    const text = page(G);
    for (const [how, trees] of [['on', all], ['off', [...TREES, ...GAMBITS.map(T => ({ ...T, off: true }))]]]) {
      const p = bring(text, trees);
      assert.deepEqual([p.lines, p.stops.n, Object.keys(p.writes), p.have > 0], [0, 0, [], true], `${G.key} ${how}`);
    }
    // a line of his added under the gambit's name goes into the gambit when it is on, and like any other line when it is off
    const c = new Chess(), moves = G.P[0].moves.split(' ').slice(0, G.skip + 1);
    for (const s of moves) c.move(s);
    const mine = [...moves, c.moves().find(s => !G.P.some(P => (P.moves + ' ').startsWith([...moves, s, ''].join(' '))))];
    c.move(mine.at(-1)); mine.push(c.moves()[0]);
    const more = page(G, [...G.P, { moves: mine.join(' ') }]);
    assert.deepEqual(Object.keys(bring(more, all).writes), [G.key], `${G.key}: a new line stays in it`);
    const off = bring(more, [...TREES, ...GAMBITS.map(T => ({ ...T, off: true }))]);
    assert.deepEqual([Object.keys(off.writes), off.lines], [['white'], 1], `${G.key} off: the new line alone goes to White`);
  }
  // a name the app does not know, one that is no gambit, and a line that does not start as the gambit does: read as without the header
  const header = (text, key) => text.replace(/\[CtOpening "[^"]*"\]\n/g, key === null ? '' : `[CtOpening "${key}"]\n`);
  const text = page(GAMBITS[0]), without = bring(header(text, null), all);
  for (const key of ['nothing', '__proto__', 'caro', 'najdorf']) assert.deepEqual(bring(header(text, key), all), without, key);
  const d4 = page(GAMBITS[0], [{ moves: 'd4 d5 c4' }]);
  assert.deepEqual(bring(d4, all), bring(header(d4, null), all));
});
