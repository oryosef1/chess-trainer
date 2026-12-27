// Learning a large import well (docs/specs/2026-12-27-own-openings.md, step 3): which of his lines comes next, the chapter it is in, the
// notes of his file, and the engine's check of his own moves. No DOM here.
import { Chess } from '../lib/chess.js';
import { walkPiece, isMine, fnv, posKey } from './cards.js';
import { isStart } from './pgn.js';

// a move in a position (the position: the first three FEN fields), as the short name his notes and checked moves are kept under
export const moveKey = (pos, san) => `${fnv(`${pos} ${san}`)}.${fnv(`${san} ${pos}`)}`;

/* ---------- which line comes next ---------- */
// how often each move of the other side on the way was met: the games that reached the position it leads to (reach: position -> games)
function met(P, side, skip, reach) {
  const { pos } = walkPiece(P), out = [];
  for (let i = skip; i + 1 < pos.length; i++) if (!isMine(side, i)) out.push(reach.get(pos[i + 1]) || 0);
  return out;
}
// the lines he will meet most first: by the first move of the other side on which they differ in number; no games, or a tie: as given
export function byMeet(lines, side, skip, reach) {
  const v = new Map(lines.map(P => [P, met(P, side, skip || 0, reach)]));
  return [...lines].sort((a, b) => {
    const x = v.get(a), y = v.get(b);
    for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (y[i] || 0) - (x[i] || 0); if (d) return d; }
    return 0;
  });
}
// the chapter of his line P among `lines`: -> { name, n (learned), total }, or null (not his, or a chapter of one line). A chapter of more
// than PART_OVER lines is counted in parts of PART, by how many he has learned (not a limit: after the 10th the next part is there): part.
// A line left over alone joins the part before it (11 lines): a count is never "of 1"
const PART_OVER = 20, PART = 10;
export function chapterGoal(P, lines, learned, from = () => '') {
  // the chapter of the file (P.ch), else the group the line is listed in: one of the app's is counted whole, as the page shows it
  const app = !!(P && !P.ch && P.appGroup), name = P && (P.ch || P.group);
  if (!P || !P.own || !name) return null;
  const all = lines.filter(app ? x => x.group === name : x => x.own && (x.ch || x.group) === name && from(x) === from(P));
  if (all.length < 2) return null;
  const n = all.filter(learned).length, goal = app ? { name, app } : { name };
  if (all.length <= PART_OVER) return { ...goal, n, total: all.length };
  const parts = Math.floor(all.length / PART) + (all.length % PART > 1 ? 1 : 0), i = Math.min(Math.floor(n / PART), parts - 1);
  return { ...goal, part: i + 1, n: n - i * PART, total: i < parts - 1 ? PART : all.length - i * PART };
}
/* ---------- his games, by position ---------- */
export const START4 = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -'; // (four FEN fields: en passant is needed to go on)
const steps = new Map(); // '<four fields> <move>' -> the four fields after it, or null (a game's moves are walked once)
export function stepFrom(at, san) {
  const k = `${at} ${san}`;
  let to = steps.get(k);
  if (to === undefined) {
    try { const c = new Chess(`${at} 0 1`); c.playSan(san); to = c.fen().split(' ').slice(0, 4).join(' '); } catch (e) { to = null; }
    if (steps.size >= 100000) steps.clear();
    steps.set(k, to);
  }
  return to;
}
// his games of one colour that started from the start (games: the imported and analysed ones; those against the app are not among them)
export const hisGames = (games, side) => games.filter(g => g && g.color === side && g.san && isStart(g.startFen));
// the position (first three fields) after the first n moves, or null
function after(moves, n) {
  let at = START4;
  for (let i = 0; at && i < n; i++) at = stepFrom(at, moves[i]);
  return at && posKey(at);
}
// how many of his games came to the position before move `n` of `moves` in as many moves, by any order, and played that move there
export function playedUpTo(games, side, moves, n) {
  const want = after(moves, n - 1);
  if (!want) return 0;
  return hisGames(games, side).filter(g => g.san.length >= n && g.san[n - 1] === moves[n - 1] && after(g.san, n - 1) === want).length;
}

/* ---------- his notes ---------- */
// documents `<id of the opening's changes>-c1`, -c2 ...: { id, kind: 'ownnote', v, last, notes: { <move>.<words>: { t, at, by: [import] } },
// gone: { <import>: { at } } }. Words are kept once, with every import that brought them (by): undoing one leaves them for the others.
// gone: the imports that were undone; what only they had is deleted, and the mark keeps another device's older copy from bringing it back
export const NOTE_DOC = 300 * 1024, NOTES_MAX = 900 * 1024;
export const NOTE_LEN = 2000;
// plain text: no control characters, none that turn the writing direction round, no half of an emoji where it was cut
export const plainNote = s => String(s || '').replace(/[\u0000-\u001f\u007f-\u009f؜​‎‏‪-‮⁦-⁩﻿]+/g, ' ').replace(/ {2,}/g, ' ').trim()
  .slice(0, NOTE_LEN).replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '');
// words added to a move's note, up to the length that is kept
const joined = (had, t) => (!had ? t : had.length >= NOTE_LEN || had.includes(t) ? had : plainNote(`${had} ${t}`));

// the notes of the chosen chapters that stand on a move these lines play: Map(move -> text)
export function notesFor(chapters, pieces) {
  const next = new Map(), out = new Map();
  for (const P of pieces) { const m = P.moves.split(' '), { pos } = walkPiece(P); m.forEach((san, i) => next.set(`${pos[i]} ${san}`, pos[i + 1])); }
  if (!pieces.length) return out;
  const start = walkPiece(pieces[0]).pos[0];
  for (const ch of chapters) {
    if (ch.skip || !ch.on || !ch.root) continue;
    const stack = [[ch.root, start]];
    while (stack.length) {
      const [node, pos] = stack.pop();
      for (const k of node.kids) {
        const to = next.get(`${pos} ${k.san}`);
        if (to === undefined) continue;
        const key = moveKey(pos, k.san), had = out.get(key), t = had && had.length >= NOTE_LEN ? '' : plainNote(k.note);
        if (t) out.set(key, joined(had, t));
        stack.push([k, to]);
      }
    }
  }
  return out;
}
const size = v => new TextEncoder().encode(JSON.stringify(v)).length;
const goneIn = docs => new Set(docs.flatMap(d => Object.keys(d.gone || {})));
// the entries without the imports that were undone; one that no import has any more is dropped
function without(notes, gone) {
  return Object.fromEntries(Object.entries(notes || {}).flatMap(([k, e]) => {
    if (!e || typeof e.t !== 'string' || !Array.isArray(e.by)) return [];
    const by = e.by.filter(i => !gone.has(i));
    return by.length ? [[k, by.length === e.by.length ? e : { ...e, by }]] : [];
  }));
}
// the entries that count: [`<move>.<words>`, entry]
const liveNotes = docs => { const gone = goneIn(docs); return docs.flatMap(d => Object.entries(without(d.notes, gone))); };
const moveOf = k => k.slice(0, k.lastIndexOf('.'));
// the imports these documents still hold notes of: -> [{ imp, n: the moves with one, at }] ("Your changes" lists those that added no line here)
export function noteImports(docs) {
  const by = new Map();
  for (const [k, e] of liveNotes(docs)) for (const imp of e.by) {
    const r = by.get(imp) || by.set(imp, { imp, moves: new Set(), at: 0 }).get(imp);
    r.moves.add(moveOf(k)); r.at = Math.max(r.at, e.at || 0);
  }
  return [...by.values()].map(r => ({ imp: r.imp, n: r.moves.size, at: r.at }));
}
// of these notes, those whose words no document has on that move
export function freshNotes(docs, notes) {
  const said = new Map();
  for (const [k, e] of liveNotes(docs)) (said.get(moveOf(k)) || said.set(moveOf(k), []).get(moveOf(k))).push(e.t);
  return new Map([...notes].filter(([key, t]) => !(said.get(key) || []).some(x => x.includes(t))));
}
// puts them into the opening's note documents (docs: those it has; id: the opening's changes) -> { writes: the changed ones; added: the moves
// that got words which were not here; left: how many could not be written down for this import (no room), so nothing is lost in silence }
export function addNotes(docs, id, notes, imp, now) {
  const undone = goneIn(docs);
  const out = docs.map(d => ({ ...d, notes: without(d.notes, undone) })).sort((a, b) => docNo(a.id) - docNo(b.id));
  const sizes = out.map(d => size(d)), changed = new Set(), fresh = freshNotes(docs, notes);
  const added = [];
  let total = sizes.reduce((a, b) => a + b, 0), left = 0;
  for (const [key, t] of notes) {
    const k = `${key}.${fnv(t)}`;
    let i = out.findIndex(d => d.notes[k]);
    const had = i < 0 ? null : out[i].notes[k];
    if (had && had.by.includes(imp)) continue;
    const e = had ? { ...had, by: [...had.by, imp].sort() } : { t, at: now, by: [imp] };
    const n = had ? size(imp) + 1 : size({ [k]: e });
    if (total + n > NOTES_MAX) { left++; continue; }
    if (i < 0) i = sizes.findIndex(s => s + n <= NOTE_DOC);
    if (i < 0) {
      const no = out.reduce((a, d) => Math.max(a, docNo(d.id)), 0) + 1;
      i = out.push({ id: `${id}-c${no}`, kind: 'ownnote', last: now, notes: {} }) - 1; sizes.push(100);
    }
    out[i].notes[k] = e; out[i].last = Math.max(out[i].last || 0, now); sizes[i] += n; total += n; changed.add(out[i]);
    if (!had && fresh.has(key)) added.push(key);
  }
  return { writes: [...changed], added, left };
}
// two copies of one note document -> { notes, gone }: every import of both, without the undone ones; and no more than NOTES_MAX (a database
// document holds 1 MiB): then the newest notes are left out, the same ones whichever device merges
export function mergeNotes(a, b) {
  const gone = { ...a.gone };
  for (const [imp, m] of Object.entries(b.gone || {})) if (!gone[imp] || (m.at || 0) > (gone[imp].at || 0)) gone[imp] = m;
  const all = new Map();
  for (const d of [a, b]) for (const [k, e] of Object.entries(without(d.notes, new Set(Object.keys(gone))))) {
    const had = all.get(k);
    all.set(k, { t: had && had.t > e.t ? had.t : e.t, at: had ? Math.min(had.at || 0, e.at || 0) : e.at, by: [...new Set([...(had ? had.by : []), ...e.by])].sort() });
  }
  const notes = {};
  let used = size(gone);
  for (const [k, e] of [...all].sort((x, y) => (x[1].at || 0) - (y[1].at || 0) || (x[0] < y[0] ? -1 : 1))) {
    used += size({ [k]: e });
    if (used > NOTES_MAX) break;
    notes[k] = e;
  }
  return { notes, gone };
}
const docNo = id => +(/-c(\d+)$/.exec(id) || [0, 0])[1];
export const isNoteDocOf = id => d => !!d && d.kind === 'ownnote' && d.id.startsWith(`${id}-c`) && /^\d+$/.test(d.id.slice(id.length + 2));
// an import undone: what only it had is deleted and every document says so (another device's copy of any of them may hold some). With no
// document here (they have not arrived from the other device yet) the first one is made for the mark -> the changed ones
export function dropNotes(docs, imp, now, id) {
  const list = docs.length ? docs : [{ id: `${id}-c1`, kind: 'ownnote', last: 0, notes: {} }];
  return list.filter(d => !(d.gone || {})[imp]).map(d => ({ ...d, notes: without(d.notes, new Set([imp])),
    gone: { ...d.gone, [imp]: { at: now } }, last: Math.max(now, (d.last || 0) + 1) }));
}
// what these documents say: Map(move -> text), the notes of several imports one after the other
export function noteMap(docs) {
  const all = liveNotes(docs).sort((a, b) => (a[1].at || 0) - (b[1].at || 0) || (a[0] < b[0] ? -1 : 1));
  const out = new Map();
  for (const [k, e] of all) {
    const key = moveOf(k), t = plainNote(e.t), had = out.get(key);
    if (t && !had) out.set(key, t); else if (t && !had.includes(t)) out.set(key, `${had} ${t}`);
  }
  return out;
}

/* ---------- the engine's check of his moves ---------- */
// a document `<id of the opening's changes>-w`: { id, kind: 'ownseen', v, last, checks: { <move>: { at, b?, x?, y? } } } (b: the engine's
// move, x and y: the winning chances with it and with his; no b: nothing to say)
export const seenId = id => `${id}-w`;

// one move: the engine's own against his, 10 points of winning chances or more -> { b, x, y }; fine -> {}; no answer -> null
// h: { search(fen, opts) -> { l: [{ pv }] }, uciToSan, winFor }
export async function checkMove(h, fens, moves, i, side, opts) {
  const best = ((await h.search(fens[i], opts)) || { l: [] }).l[0];
  if (!best || !best.pv || !best.pv[0]) return null;
  const b = h.uciToSan(fens[i], best.pv[0]);
  if (!b) return null;
  if (b === moves[i] || b.replace(/[+#]$/, '') === moves[i].replace(/[+#]$/, '')) return {};
  const after = ((await h.search(fens[i + 1], opts)) || { l: [] }).l[0];
  if (!after) return null;
  const x = Math.round(h.winFor(best, side)), y = Math.round(h.winFor(after, side));
  return x - y >= 10 ? { b, x, y } : {};
}
// the moves of his line to check: his own, past the gambit's first moves, not one the app's lines play, not looked at before.
// book: Set(move) of the app's lines; seen: the checks done -> [{ ply, key }]
export function toCheck(P, side, skip, book, seen) {
  const m = P.moves.split(' '), { pos } = walkPiece(P), out = [];
  for (let i = skip || 0; i < m.length; i++) {
    if (!isMine(side, i)) continue;
    const key = moveKey(pos[i], m[i]);
    if (!book.has(key) && !seen[key]) out.push({ ply: i, key });
  }
  return out;
}
// the warning to say at a lesson's end (the engine answered after its move was taught): the first of the moves this lesson asked that has one
// and has not said it, or -1. A move he already knew was warned when it was taught: said again, it would hide this lesson's own
export const lateWarn = (asked, warned, warn) => [...asked].sort((a, b) => a - b).find(i => !warned.has(i) && warn(i)) ?? -1;
// looks at these moves (toCheck) one after the other. checking: Map(move -> the look going on now), shared by every run: no move is claimed
// ahead, so a lesson left and opened again waits for the one being looked at and goes on with the rest; a look with no answer leaves it free
export async function checkEach(list, checking, { alive, seen, check, keep }) {
  for (const x of list) {
    while (checking.has(x.key)) await checking.get(x.key);
    if (!alive()) return;
    if (seen(x.key)) continue;
    const job = check(x).catch(() => null);
    checking.set(x.key, job);
    const r = await job;
    checking.delete(x.key);
    if (r) keep(x.key, r);
  }
}
export function movesOfLines(pieces) {
  const out = new Set();
  for (const P of pieces) { const m = P.moves.split(' '), { pos } = walkPiece(P); m.forEach((san, i) => out.add(moveKey(pos[i], san))); }
  return out;
}
