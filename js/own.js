// Your own openings, step 1 (docs/specs/2026-12-27-own-openings.md): one small document per opening, laid over its lines. The built-in and
// starter lines are never copied or rewritten: the lines he sees are worked out from them and the document. Pure: no DOM, no store.
// { id: 'own-<tree>[-s]', kind: 'own', last,
//   ans:   { <position>: { san, was, at, back, off } }        his move in one position, whatever move order reaches it
//   lines: { <hash of the moves>: { m, n, g, src, by, at, off, rm, i, imp } } a line of his own (moves from move 1; by: the position of the change it
//     came with; src 'pgn': from a file, i its place in the file, imp the import it came with, js/ownimport.js)
//   base:  { on, at, imp }  false: the built-in lines are off in this tree while a line from a file teaches (they are never deleted)
// An entry that is taken back stays, with `off`, so the later of two devices' writes can tell (mergeOwn).
import { walkPiece, isMine, fnv } from './cards.js';

export const ownId = key => 'own-' + key;
export const emptyDoc = id => ({ id, kind: 'own', last: 0, lines: {}, ans: {} });
export const lineKey = m => `${fnv(m)}-${m.split(' ').length.toString(36)}`;
const num = x => (typeof x === 'number' && Number.isFinite(x) ? x : 0);
const entries = map => Object.entries(map || {}).filter(([, e]) => e && typeof e === 'object');
const live = map => entries(map).filter(([, e]) => !e.off);
export const isEmpty = doc => !doc || (!live(doc.lines).length && !live(doc.ans).length);
// a name from a file is someone else's text: nothing in it can be read as HTML, whatever draws it
const SWAP = { '<': '‹', '>': '›', '"': '”', "'": '’', '`': '’', '&': '+', '\\': '/' };
export const cleanName = s => Array.from(String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, ' ').replace(/[<>"'`&\\]/g, c => SWAP[c]).replace(/\s+/g, ' ').trim()).slice(0, 60).join('');
// "8.h3", "7...Nf6"
export const plyText = (i, san) => `${Math.floor(i / 2) + 1}${i % 2 ? '...' : '.'}${san}`;

// a line's moves as a piece, one object per text, so its positions are walked once (js/cards.js). null: not a game from the start
const made = new Map();
function pieceOfMoves(m) {
  if (!made.has(m)) { const P = { moves: m }; try { walkPiece(P); made.set(m, P); } catch (e) { made.set(m, null); } }
  return made.get(m);
}
const movesOf = P => P.moves.split(' ');
const first = (side, skip = 0) => { let i = side === 'w' ? 0 : 1; while (i < skip) i += 2; return i; };
// every "position move" of his in these lines
function played(pieces, side, skip) {
  const out = new Set();
  for (const P of pieces) { const m = movesOf(P), w = walkPiece(P); for (let i = first(side, skip); i < m.length; i += 2) out.add(w.pos[i] + ' ' + m[i]); }
  return out;
}
// the answers in force: an answer no line plays any more (its line was removed) says nothing, and the built-in move is his again
function answersIn(doc, lines, side, skip) {
  const have = played(lines, side, skip);
  return new Map(live(doc.ans).filter(([pos, e]) => have.has(pos + ' ' + e.san)).map(([pos, e]) => [pos, e.san]));
}
const liveLines = doc => live(doc.lines).map(([h, e]) => ({ h, e, P: typeof e.m === 'string' ? pieceOfMoves(e.m) : null })).filter(x => x.P)
  .sort((a, b) => num(a.e.at) - num(b.e.at) || num(a.e.i) - num(b.e.i) || (a.h < b.h ? -1 : a.h > b.h ? 1 : 0));

// What lines from a file answer: in a position without an answer of his, the first line's move is asked (also against the built-in move), and
// another line's move there counts as right (`also`: position -> Set of moves). kept: positions where an answer of his stays against the file's.
function fileAnswers(mine, said, side, skip) {
  const held = new Map(said), file = new Map(), also = new Map(), kept = new Set();
  if (mine.some(x => x.e.src === 'pgn')) for (const { e, P } of mine) {
    const m = movesOf(P), w = walkPiece(P), pgn = e.src === 'pgn';
    for (let i = first(side, skip); i < m.length; i += 2) {
      const pos = w.pos[i], a = held.get(pos);
      if (a === undefined) { held.set(pos, m[i]); if (pgn) file.set(pos, m[i]); continue; }
      if (a === m[i]) continue;
      if (pgn && said.has(pos)) kept.add(pos);
      else if (pgn) { file.set(pos, a); (also.get(pos) || also.set(pos, new Set()).get(pos)).add(m[i]); }
      break; // what comes after is not reached by this line
    }
  }
  return { file, also, kept: kept.size };
}

// how many moves of a line stay: all of them, or those before the first move of his that an answer replaces. It ends on his move.
function keptLength(P, m, ans, side, skip) {
  const w = walkPiece(P);
  let n = m.length;
  for (let i = first(side, skip); i < m.length; i += 2) { const a = ans.get(w.pos[i]); if (a !== undefined && a !== m[i]) { n = i; break; } }
  if (n === m.length) return n;
  while (n > 0 && !isMine(side, n - 1)) n--;
  return n;
}
const teaches = (from, n, side, skip) => { for (let i = Math.max(from, first(side, skip)); i < n; i++) if (isMine(side, i)) return true; return false; };
const common = (a, b) => { let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return i; };

// A built-in line that now ends early keeps the sentences of the moves it still plays, and nothing else written for it: its quiz, plan and trap
// were written with the replaced move in mind.
// A kept move's sentence that names a move the line no longer plays goes too ("It makes room for Bf4").
const SAN = /(?:O-O(?:-O)?|[KQRBN][a-h1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8]|\b[a-h][1-8]\b)(?:=[QRBN])?/g;
function cutPiece(P, kept) {
  const { quiz, plan, trap, wrong, why, ...rest } = P, has = new Set(kept), bare = m => m.replace(/[+#]/g, '');
  const still = new Set(kept.map(bare)), lost = new Set(movesOf(P).slice(kept.length).map(bare).filter(m => !still.has(m)));
  const fine = t => !(String(t).match(SAN) || []).some(m => lost.has(m));
  return { ...rest, moves: kept.join(' '), why: Object.fromEntries(Object.entries(why || {}).filter(([s, t]) => has.has(s) && fine(t))), cut: true };
}

// The built-in sentences for his own line: a move keeps one only when a built-in line says it for the same move in the same position (they are
// stored by the move alone, so a move written twice needs the same sentence both times).
function whyFor(m, w, book) {
  const out = {}, no = new Set();
  m.forEach((san, i) => {
    const t = book.get(w.pos[i] + ' ' + san);
    if (t === undefined || (out[san] !== undefined && out[san] !== t)) no.add(san); else out[san] = t;
  });
  for (const s of no) delete out[s];
  return out;
}

const memo = new WeakMap(); // by the base list: { sig, res }
// "With 8.h3": the first of his moves in a line that the lines in `known` do not have
function lineName(P, known, side, skip) {
  const m = movesOf(P), w = walkPiece(P);
  let at = m.findIndex((san, i) => i >= first(side, skip) && isMine(side, i) && !known.has(w.pos[i] + ' ' + san));
  if (at < 0) at = m.length - 1;
  return 'With ' + plyText(at, m[at]);
}
// base: the tree's own lines (never changed); order: its learning order or undefined; T: { key, side, skip }.
// -> null when the document changes nothing, else { P, order, own: [ids of his lines], cut: [ids that end early], gone: [ids with nothing left] }
export function applyOwn(base, order, doc, T) {
  if (isEmpty(doc)) return null;
  const sig = JSON.stringify([T.key, T.side, T.skip || 0, doc.ans, doc.lines, order || null, doc.base || null]), hit = memo.get(base);
  if (hit && hit.sig === sig) return hit.res;
  const { side } = T, skip = T.skip || 0, mine = liveLines(doc);
  const said = answersIn(doc, [...base, ...mine.map(x => x.P)], side, skip), file = fileAnswers(mine, said, side, skip);
  const ans = new Map([...file.file, ...said]);
  let out = [];
  const cut = [], gone = new Map(), own = [];
  for (const P of base) {
    const m = movesOf(P), n = keptLength(P, m, ans, side, skip);
    if (n === m.length) out.push(P);
    else if (!teaches(P.from || 0, n, side, skip)) gone.set(P.id, P.requires);
    else { out.push(cutPiece(P, m.slice(0, n))); cut.push(P.id); }
  }
  // the sentences of the built-in moves that are still played
  const book = new Map(), builtIn = out.slice();
  for (const P of builtIn) {
    const m = movesOf(P), w = walkPiece(P);
    m.forEach((san, i) => { const t = P.why && P.why[san]; if (t !== undefined && !book.has(w.pos[i] + ' ' + san)) book.set(w.pos[i] + ' ' + san, t); });
  }
  const known = played(builtIn, side, skip);
  const theirs = [];
  for (const { h, e, P } of mine) {
    const all = movesOf(P);
    let n = keptLength(P, all, ans, side, skip);
    while (n > 0 && !isMine(side, n - 1)) n--;
    if (!teaches(0, n, side, skip)) continue;
    const m = all.slice(0, n);
    theirs.push({ h, e, P, m, n, moves: m.join(' ') });
  }
  // the built-in lines off: only while a line from a file teaches, so a tree is never empty
  const off = !!doc.base && doc.base.on === false && theirs.some(x => x.e.src === 'pgn');
  if (off) out = [];
  const heads = new Set(), full = new Set(), shorter = new Set(); // every start of a line in `out`; whole lines; starts that go on
  const starts = m => m.map((s, i) => m.slice(0, i + 1).join(' '));
  for (const U of out) { for (const s of starts(movesOf(U))) heads.add(s); full.add(U.moves); }
  const builtHeads = new Set(heads);
  for (const x of theirs) for (const s of starts(x.m).slice(0, -1)) shorter.add(s);
  for (const { h, e, P, m, n, moves } of theirs) {
    if (builtHeads.has(moves) || full.has(moves) || (e.src === 'pgn' && shorter.has(moves))) continue;
    const run = starts(m);
    let from = 0;
    while (from < n && heads.has(run[from])) from++;
    if (from >= n) from = n - 1;
    const w = walkPiece(P);
    const id = `own-${T.key}-${h}`;
    out.push({ id, own: h, name: (e.n && cleanName(e.n)) || lineName({ moves }, known, side, skip), group: (e.g && cleanName(e.g)) || 'Your lines', requires: [], moves, from, why: whyFor(m, w, book) });
    for (const s of run) heads.add(s);
    full.add(moves);
    own.push(id);
  }
  if (off) for (const U of builtIn) gone.set(U.id, U.requires);
  // a line that needed one that is gone needs what that one needed
  const need = (ids, seen = new Set()) => ids.flatMap(r => (!gone.has(r) ? [r] : seen.has(r) ? [] : need(gone.get(r), seen.add(r))));
  const P = out.map(U => (U.requires.some(r => gone.has(r)) ? { ...U, requires: [...new Set(need(U.requires))] } : U));
  const ids = new Set(P.map(U => U.id));
  const res = { P, order: order && [...order.filter(id => ids.has(id)), ...own], own, cut: off ? [] : cut, gone: [...gone.keys()], also: file.also.size ? file.also : null, kept: file.kept };
  memo.set(base, { sig, res });
  return res;
}

/* ---------- a move on the board that is not yet his ---------- */
const answerMaps = new WeakMap(); // by line list: position -> Set of his moves there
function answersOf(T) {
  let map = answerMaps.get(T.P);
  if (!map) {
    map = new Map();
    for (const P of T.P) { const m = movesOf(P), w = walkPiece(P); for (let i = first(T.side, T.skip); i < m.length; i += 2) (map.get(w.pos[i]) || map.set(w.pos[i], new Set()).get(w.pos[i])).add(m[i]); }
    answerMaps.set(T.P, map);
  }
  return map;
}
// trees: [{ key, side, skip, gambit, P }] of the side he plays, as they are now; path: the SAN moves from the start; pref: the tree a game
// with these moves belongs to. -> null (the lines play all of it, or it has no move of his), or
// { kind: 'change' | 'add', key, ply, san, was (the move replaced), pos, m (the line to keep, from move 1), stop (ids of lines that end here) }
export function propose(trees, path, pref = null) {
  if (!trees.length || !path.length) return null;
  const side = trees[0].side, probe = pieceOfMoves(path.join(' '));
  if (!probe) return null;
  const pos = walkPiece(probe).pos;
  let ply = null, was = null, target = null, fresh = null;
  for (let i = first(side); i < path.length; i += 2) {
    const at = trees.map(T => ({ T, s: i >= (T.skip || 0) ? answersOf(T).get(pos[i]) : null })).filter(x => x.s);
    if (at.some(x => x.s.has(path[i]))) continue;
    if (!at.length) { if (fresh === null) fresh = i; continue; }
    const own = at.filter(x => !x.T.gambit), x = own.find(y => y.T.key === pref) || own[0] || at.find(y => y.T.key === pref) || at[0];
    ply = i; was = [...x.s][0]; target = x.T; break;
  }
  const kind = ply === null ? 'add' : 'change';
  if (kind === 'add') { if (fresh === null) return null; ply = fresh; target = trees.find(T => T.key === pref) || trees.find(T => !T.gambit) || trees[0]; }
  const san = path[ply], skip = target.skip || 0;
  const passes = P => { const m = movesOf(P), w = walkPiece(P); for (let i = first(side, skip); i < m.length; i += 2) if (w.pos[i] === pos[ply] && m[i] !== san) return true; return false; };
  const stop = kind === 'change' ? target.P.filter(passes) : [];
  // after the new move the line follows what he already plays: at the first position where his lines have another move it ends
  const rest = answersOf({ P: target.P.filter(P => !stop.includes(P)), side, skip });
  let n = path.length;
  for (let i = ply + 2; i < path.length; i += 2) { const s = rest.get(pos[i]); if (s && !s.has(path[i])) { n = i; break; } }
  while (n > 0 && !isMine(side, n - 1)) n--;
  if (n <= ply) return null;
  return { kind, key: target.key, ply, san, was, pos: pos[ply], m: path.slice(0, n).join(' '), stop: stop.map(P => P.id) };
}

/* ---------- writing the document ---------- */
const stamp = (old, now) => Math.max(num(now), num(old && old.at) + 1); // (the entry it replaces must lose on every device, whatever its clock said)
const next = doc => ({ ...doc, lines: { ...doc.lines }, ans: { ...doc.ans } });
// the change or the new line of `p` (propose)
export function record(doc, p, now) {
  const out = next(doc), h = lineKey(p.m), was = out.ans[p.pos], at = Math.max(stamp(was, now), stamp(out.lines[h], now));
  if (p.kind === 'change') out.ans[p.pos] = { san: p.san, was: p.was, at, back: was && !was.off ? { san: was.san, was: was.was } : null };
  out.lines[h] = { m: p.m, src: 'add', at, ...(p.kind === 'change' ? { by: p.pos } : {}) };
  out.last = Math.max(num(out.last), at);
  return out;
}
export function removeLine(doc, h, now) {
  const out = next(doc), e = out.lines[h];
  if (!e) return doc;
  const at = stamp(e, now);
  out.lines[h] = { ...e, off: true, rm: true, at }; out.last = Math.max(num(out.last), at);
  return out;
}
// Undo right after a write: what differs from `before` goes back to it (stamped now, so it wins everywhere)
export function revert(doc, before, now) {
  const out = next(doc);
  for (const f of ['lines', 'ans']) for (const [k, e] of Object.entries(doc[f] || {})) {
    const old = before && before[f] && before[f][k];
    if (old && canon(old) === canon(e)) continue;
    const at = stamp(e, now);
    out[f][k] = old ? { ...old, at } : { ...e, off: true, at };
    out.last = Math.max(num(out.last), at);
  }
  const was = before && before.base;
  if (doc.base && canon(doc.base) !== canon(was)) {
    const at = stamp(doc.base, now);
    out.base = was ? { ...was, at } : { on: true, at };
    out.last = Math.max(num(out.last), at);
  }
  return out;
}
// "Starter lines", on or off in this tree
export function setBase(doc, on, now) {
  const at = stamp(doc.base, now);
  return { ...next(doc), base: { on: !!on, at }, last: Math.max(num(doc.last), at) };
}
// Undo from the list (changes). ref: { t: 'ans' | 'line' | 'imp', k }. base: the tree's built-in lines.
export function undoChange(doc, ref, base, T, now) {
  const out = next(doc);
  if (ref.t === 'ans') {
    const e = out.ans[ref.k];
    if (!e) return doc;
    const at = stamp(e, now);
    out.ans[ref.k] = e.back ? { ...e.back, back: null, at } : { ...e, off: true, at };
    // his lines that only that move held up go with it, or the position would have two moves
    const book = played(base, T.side, T.skip || 0), pair = ref.k + ' ' + e.san;
    // (lines from a file stay: they answer the position by themselves, fileAnswers)
    if (!book.has(pair)) for (const { h, e: l, P } of liveLines(doc)) if (l.src !== 'pgn' && played([P], T.side, T.skip || 0).has(pair)) out.lines[h] = { ...l, off: true, at: stamp(l, at) };
    out.last = Math.max(num(out.last), at);
  } else if (ref.t === 'imp') {
    const mine = live(out.lines).filter(([, e]) => e.imp === ref.k);
    if (!mine.length) return doc;
    for (const [h, e] of mine) { const at = stamp(e, now); out.lines[h] = { ...e, off: true, at }; out.last = Math.max(num(out.last), at); }
    // the built-in lines it turned off come back when no line from a file is left
    if (out.base && out.base.on === false && !live(out.lines).some(([, e]) => e.src === 'pgn')) { out.base = setBase(out, true, now).base; out.last = Math.max(num(out.last), out.base.at); }
  } else {
    const e = out.lines[ref.k];
    if (!e) return doc;
    const at = stamp(e, now);
    out.lines[ref.k] = e.off ? { ...e, off: false, rm: false, at } : { ...e, off: true, at };
    out.last = Math.max(num(out.last), at);
  }
  return out;
}
// What the list "Your changes" shows, the latest first: moves changed, lines added by themselves, lines removed, and each import as one row.
// -> [{ t: 'ans', k, san, was, ply, at } | { t: 'line', k, m, name, at, removed } | { t: 'imp', k, n, at }]
export function changes(doc, base, order, T) {
  if (!doc) return [];
  const res = applyOwn(base, order, doc, T), shown = new Set(res ? res.P.filter(P => P.own).map(P => P.own) : []), out = [];
  const lines = liveLines(doc), ans = answersIn(doc, [...base, ...lines.map(x => x.P)], T.side, T.skip || 0);
  for (const [pos, e] of live(doc.ans)) {
    if (ans.get(pos) !== e.san) continue;
    let ply = null;
    for (const P of [...lines.map(x => x.P), ...base]) { const m = movesOf(P), w = walkPiece(P); const i = w.pos.findIndex((p, j) => p === pos && m[j] === e.san); if (i >= 0) { ply = i; break; } }
    out.push({ t: 'ans', k: pos, san: e.san, was: e.was, ply, at: num(e.at) });
  }
  const known = played(base, T.side, T.skip || 0);
  // (a line that came with a change still in force is that change, not one of its own)
  const withChange = (h, e) => e.by !== undefined && ans.has(e.by) && lines.some(x => x.h === h && played([x.P], T.side, T.skip || 0).has(e.by + ' ' + ans.get(e.by)));
  const imports = new Map();
  for (const [h, e] of entries(doc.lines)) {
    if (e.imp && !e.off) {
      const r = imports.get(e.imp) || imports.set(e.imp, { t: 'imp', k: e.imp, n: 0, at: 0 }).get(e.imp);
      if (shown.has(h)) r.n++;
      r.at = Math.max(r.at, num(e.at));
      continue;
    }
    if (e.off ? !e.rm : !shown.has(h) || withChange(h, e)) continue;
    const P = pieceOfMoves(e.m); if (!P) continue;
    const there = res && res.P.find(x => x.own === h); // (the name its page has, when it is there)
    out.push({ t: 'line', k: h, m: e.m, name: there ? there.name : (e.n && cleanName(e.n)) || lineName(P, known, T.side, T.skip || 0), at: num(e.at), removed: !!e.off });
  }
  out.push(...imports.values());
  return out.sort((a, b) => b.at - a.at || (a.k < b.k ? -1 : 1));
}

/* ---------- two devices ---------- */
const sorted = x => (Array.isArray(x) ? x.map(sorted) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().filter(k => x[k] !== undefined).map(k => [k, sorted(x[k])])) : x);
function canon(x) { return JSON.stringify(sorted(x)); }
// the later of two writes of one entry; written at the same moment, the same one on both devices
const later = (x, y) => (!x ? y : !y ? x : num(x.at) !== num(y.at) ? (num(x.at) > num(y.at) ? x : y) : canon(x) >= canon(y) ? x : y);
// what a document says, apart from its write's number and the schema's (js/store.js)
const said = x => canon({ ...x, wt: undefined, v: undefined });
// Entry by entry. -> `a` or `b` itself when that side already has everything, else a new document
export function mergeOwn(a, b) {
  if (!a) return b;
  if (!b) return a;
  const top = num(a.last) !== num(b.last) ? (num(a.last) > num(b.last) ? a : b) : said(a) >= said(b) ? a : b;
  const out = { ...(top === a ? b : a), ...top, last: Math.max(num(a.last), num(b.last)) };
  for (const f of ['lines', 'ans']) {
    out[f] = {};
    for (const k of new Set([...Object.keys(a[f] || {}), ...Object.keys(b[f] || {})])) out[f][k] = later((a[f] || {})[k], (b[f] || {})[k]);
  }
  if (a.base || b.base) out.base = later(a.base, b.base);
  const all = said(out);
  return all === said(a) ? a : all === said(b) ? b : out;
}
