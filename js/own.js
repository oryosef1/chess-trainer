// Your own openings, step 1 (docs/specs/2026-12-27-own-openings.md): one small document per opening, laid over its lines. The built-in and
// starter lines are never copied or rewritten: the lines he sees are worked out from them and the document. Pure: no DOM, no store.
// { id: 'own-<tree>[-s]', kind: 'own', last,
//   ans:   { <position>: { san, was, at, back, off } }        his move in one position, whatever move order reaches it
//   lines: { <hash of the moves>: { m, n, g, src, by, at, since, off, rm, i, imp, bare } } a line of his own (moves from move 1; by: the position of the
//     change it came with; bare: added while the app's lines were off; src 'pgn': from a file, i its place there, imp its import, js/ownimport.js)
//   acc:   { <position>: { san, too: { <move>: imp }, at, off } }  a file gave more than one move there: san is asked, those in `too` count as
//     right too and have no card. Written by the import, so that no order of lines or of devices changes which one is asked
//   keep:  { <move>: { at, yes, seen, off } }  his answer to "You often play 6.h3 here. Keep it?" (js/keepmove.js); off: taken back
//   base:  { on, at, ks, imp }  on false: the built-in lines are off in this tree while it has a line from a file (they are never deleted);
//     ks: asked whole beside the file's (fileAnswers). Worked out from `picks` (baseFrom)
//   picks: { <imp> | 'sw': { on, whole, plain, at, off } }  the choices about them: each import's Turn off or Keep, and the last tap
// An entry that is taken back stays, with `off`, so the later of two devices' writes can tell (mergeOwn).
import { walkPiece, isMine, fnv } from './cards.js';
import { mergeNotes, moveKey } from './learnown.js';
import { dress, namesVersion } from './ownname.js';
export { setOpenings } from './ownname.js';

export const ownId = key => 'own-' + key;
// the documents of his own openings: the changes and lines, the notes of his files and the moves the engine has looked at (js/learnown.js), and
// the opening fixer's checks and fixes (js/fixer.js). All are merged entry by entry and written as one text
const MAPS = { own: ['lines', 'ans', 'acc', 'keep', 'picks'], ownnote: [], ownseen: ['checks'], fixchk: ['checks'], fixlog: ['fixes', 'said'] };
export const isOwnDoc = d => !!d && Object.hasOwn(MAPS, d.kind);
export const emptyDoc = id => ({ id, kind: 'own', last: 0, lines: {}, ans: {} });
export const lineKey = m => `${fnv(m)}-${m.split(' ').length.toString(36)}`;
const num = x => (typeof x === 'number' && Number.isFinite(x) ? x : 0);
const entries = map => Object.entries(map || {}).filter(([, e]) => e && typeof e === 'object');
const live = map => entries(map).filter(([, e]) => !e.off);
export const isEmpty = doc => !doc || (!live(doc.lines).length && !live(doc.ans).length);
// a name from a file is someone else's text: nothing in it can be read as HTML, whatever draws it
const SWAP = { '<': '‹', '>': '›', '"': '”', "'": '’', '`': '’', '&': '+', '\\': '/' };
export const NAME_LEN = 140; // a line's name: a chapter's (60) and the moves that tell it apart
const clean = (s, max) => Array.from(String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, ' ').replace(/[<>"'`&\\]/g, c => SWAP[c]).replace(/\s+/g, ' ').trim()).slice(0, max).join('');
export const cleanName = s => clean(s, 60);
// (a second name, so that list.map(cleanName) never cuts by the index)
export const cleanLineName = s => clean(s, NAME_LEN);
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
// A "No, keep my line" later than a change wins over it, also over one made on another device: the answer and the change are different
// entries, so a merge keeps both, whatever the order. What he changes from the board after the no is later, and stands. Lines from a file
// are not touched; a line he added ends before the refused move. -> the document as it counts (the same one when no answer is a no)
export function heeded(doc) {
  const no = new Map(entries(doc && doc.keep).filter(([, k]) => !k.off && k.yes === false).map(([key, k]) => [key, num(k.at)]));
  if (!no.size) return doc;
  const beaten = (pos, san, at) => num(at) < (no.get(moveKey(pos, san)) || 0);
  const ans = { ...doc.ans }, lines = { ...doc.lines };
  for (const [pos, e] of live(doc.ans)) if (beaten(pos, e.san, e.at)) ans[pos] = e.back ? { ...e.back, back: null, at: e.at } : { ...e, off: true };
  for (const [h, e] of live(doc.lines)) {
    const P = e.src === 'add' && typeof e.m === 'string' && pieceOfMoves(e.m);
    if (!P) continue;
    const m = movesOf(P), at = m.findIndex((san, i) => beaten(walkPiece(P).pos[i], san, e.at));
    if (at < 0) continue;
    // (it ends on a move of his, two before the refused one; with no move of his left there is no line)
    if (at >= 2) lines[h] = { ...e, m: m.slice(0, at - 1).join(' ') };
    else lines[h] = { ...e, off: true };
  }
  return { ...doc, ans, lines };
}
// the answers in force: an answer no line plays any more (its line was removed) says nothing, and the built-in move is his again
function answersIn(doc, lines, side, skip) {
  const have = played(lines, side, skip);
  return new Map(live(doc.ans).filter(([pos, e]) => have.has(pos + ' ' + e.san)).map(([pos, e]) => [pos, e.san]));
}
// a line's place among the others, the latest first where two disagree: when it was written. One written again or put back by Undo keeps it
// (since), while its at says when that was done
const placed = e => num(e.since ?? e.at);
const liveLines = doc => live(doc.lines).map(([h, e]) => ({ h, e, P: typeof e.m === 'string' ? pieceOfMoves(e.m) : null })).filter(x => x.P)
  .sort((a, b) => placed(a.e) - placed(b.e) || num(a.e.i) - num(b.e.i) || (a.h < b.h ? -1 : a.h > b.h ? 1 : 0));

// What lines from a file answer, in the positions where he has changed nothing himself (`said`): a line he added by hand keeps its move, else
// the document's `acc` entry names it, else the first line's (in the file's order). That move is asked, also against the built-in one; another
// move the file has there counts as right. kept: positions where a change of his stays against the file.
// Lines of an import made with "Keep" (ks) stop nothing of the app's: where such a line has a move and the app's lines do too, the app's stay, and
// no one move is asked there (each line asks its own). The file's first move there goes on beside them, the app's or not; between the file's own
// moves the rule above holds (only a move of the app's is never stopped). Those positions are in `both`, never in `file`.
// -> { file: position -> the move asked, also: position -> Set of moves, both: position -> { a (the file's first), moves (a and the app's) }, kept }
function fileAnswers(doc, base, mine, said, side, skip, baseOn) {
  const file = new Map(), also = new Map(), kept = new Set(), theirs = mine.filter(x => x.e.src === 'pgn');
  if (!theirs.length) return { file, also, both: new Map(), kept: 0, agreed: new Set() };
  const held = new Map(said), count = (pos, san) => (also.get(pos) || also.set(pos, new Set()).get(pos)).add(san);
  const walk = (P, at) => { const m = movesOf(P), w = walkPiece(P); for (let i = first(side, skip); i < m.length; i += 2) if (!at(w.pos[i], m[i])) break; };
  // lines added by hand first, the latest first (as in build), as far as they agree with the built-in lines
  // (base.ks: the app's lines were asked for after the import, by the switch or by Keep on a file again: every line of a file is kept.
  // A line added by hand while theirs were off (bare, record) then still replaces theirs, as a change does: byHand. Only at a move of its
  // own: where the file plays the move too, the file's rule decides. One added while theirs were asked never stands against them)
  const all = baseOn && !!doc.base?.ks, byHand = new Map();
  const book = played(base, side, skip), inBook = new Set([...book].map(k => k.slice(0, k.lastIndexOf(' '))));
  const inFile = played(theirs.map(x => x.P), side, skip);
  for (const { e, P } of mine.filter(x => x.e.src !== 'pgn').reverse()) walk(P, (pos, san) => {
    const a = held.get(pos);
    if (a !== undefined) return a === san;
    if (inBook.has(pos) && !book.has(pos + ' ' + san)) {
      if (!all || !e.bare) return false;
      if (inFile.has(pos + ' ' + san)) return true;
      byHand.set(pos, san);
    }
    held.set(pos, san); return true;
  });
  const appAt = new Map(); // position -> the app's moves there
  for (const k of book) { const i = k.lastIndexOf(' '), pos = k.slice(0, i); (appAt.get(pos) || appAt.set(pos, new Set()).get(pos)).add(k.slice(i + 1)); }
  // positions where a kept import has a move (none while the app's lines are off)
  const keeps = new Set(baseOn ? [...played(theirs.filter(x => all || x.e.ks).map(x => x.P), side, skip)].map(k => k.slice(0, k.lastIndexOf(' '))) : []);
  const stays = pos => keeps.has(pos) && !said.has(pos) && !byHand.has(pos) && appAt.has(pos), theirsBeside = new Map(); // position -> the file's move beside the app's
  // where the app's lines in force have two moves themselves (they meet by another move order) and the file has only moves of theirs there,
  // the file says nothing against them: the position stays as the app has it, with no one move in force (so what the app saved stops
  // nothing when it comes back), and a line of the file is read on through it
  const agreed = new Set();
  if (baseOn) {
    const inPos = keys => { const m = new Map(); for (const k of keys) { const i = k.lastIndexOf(' '), pos = k.slice(0, i); (m.get(pos) || m.set(pos, []).get(pos)).push(k); } return m; };
    const theirsAt = inPos(book);
    for (const [pos, keys] of inPos(inFile)) if (!said.has(pos) && keys.length > 1 && theirsAt.get(pos)?.length > 1 && keys.every(k => book.has(k))) agreed.add(pos);
  }
  const appsOwn = []; // written down as the file's move and the app's too: it takes the place beside only when no other move of the file does
  for (const [pos, e] of live(doc.acc)) {
    const moves = [e.san, ...Object.keys(e.too || {})];
    let a;
    if (stays(pos)) {
      if (!inFile.has(pos + ' ' + e.san)) continue;
      a = e.san;
      if (book.has(pos + ' ' + a)) appsOwn.push([pos, a]); else theirsBeside.set(pos, a);
    } else {
      if (said.has(pos) || agreed.has(pos) || !inFile.has(pos + ' ' + e.san)) continue; // (a change of his replaces both)
      a = held.get(pos) ?? e.san;
      held.set(pos, a); file.set(pos, a);
    }
    for (const san of moves) if (san !== a) count(pos, san);
  }
  for (const { P } of theirs) walk(P, (pos, san) => {
    if (agreed.has(pos)) return true;
    const beside = stays(pos);
    if (beside && book.has(pos + ' ' + san)) return true; // (the app's move: its lines stay, and this one with them. It takes no place)
    const to = beside ? theirsBeside : held, a = to.get(pos);
    if (a === undefined) { to.set(pos, san); if (!beside) file.set(pos, san); return true; }
    if (a === san) return true;
    if (said.has(pos)) kept.add(pos); else { if (!beside) file.set(pos, a); count(pos, san); }
    return false; // what comes after is not reached by this line
  });
  for (const [pos, a] of appsOwn) if (!theirsBeside.has(pos)) theirsBeside.set(pos, a);
  for (const [pos, san] of byHand) file.set(pos, san);
  const both = new Map([...theirsBeside].map(([pos, a]) => [pos, { a, moves: new Set([a, ...appAt.get(pos)]) }]));
  return { file, also, both, kept: kept.size, agreed };
}

// how many moves of a line stay: all of them, or those before the first move of his that an answer replaces. It ends on his move.
function keptLength(P, m, ans, side, skip, cutAt = null) {
  const w = walkPiece(P);
  let n = m.length;
  for (let i = first(side, skip); i < m.length; i += 2) { const a = ans.get(w.pos[i]); if (a !== undefined && a !== m[i]) { n = i; if (cutAt) cutAt.add(w.pos[i]); break; } }
  if (n === m.length) return n;
  while (n > 0 && !isMine(side, n - 1)) n--;
  return n;
}
const teaches = (from, n, side, skip) => { for (let i = Math.max(from, first(side, skip)); i < n; i++) if (isMine(side, i)) return true; return false; };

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

// A tree's name ("Accelerated Dragon", "Caro-Kann") says how he answers. A line of his that answers otherwise, in one of his first four moves
// and in a position the app's lines have, makes the name untrue. -> true when there is one
export function otherAnswer(base, lines, side) {
  const early = P => movesOf(P).slice(0, 8).map((san, i) => [walkPiece(P).pos[i], san, i]).filter(x => isMine(side, x[2]));
  const book = new Map();
  for (const P of base) for (const [pos, san] of early(P)) (book.get(pos) || book.set(pos, new Set()).get(pos)).add(san);
  return lines.some(P => early(P).some(([pos, san]) => book.has(pos) && !book.get(pos).has(san)));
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
// -> null when the document changes nothing, else { P, order, own: [ids of his lines], cut: [ids that end early], gone: [ids with nothing left],
// ans: the answers in force (position -> move), also: position -> moves that count as right there too (or null), kept,
// both: position -> the file's move, where the app's stays beside it (fileAnswers), two: those where lines ask more than one move }
export function applyOwn(base, order, written, T) {
  const doc = heeded(written);
  if (isEmpty(doc)) return null;
  const sig = JSON.stringify([T.key, T.side, T.skip || 0, doc.ans, doc.lines, order || null, doc.base || null, doc.acc || null, T.name || '', namesVersion()]), hit = memo.get(base);
  if (hit && hit.sig === sig) return hit.res;
  const { side } = T, skip = T.skip || 0, mine = liveLines(doc);
  const said = answersIn(doc, [...base, ...mine.map(x => x.P)], side, skip);
  // (the app's lines: off while the document has a line from a file and says so)
  const wantOff = !!doc.base && doc.base.on === false && mine.some(x => x.e.src === 'pgn');
  const file = fileAnswers(doc, base, mine, said, side, skip, !wantOff);
  const ans = new Map([...file.file, ...said]);
  // the built-in lines off: while the document has a line from a file, and only if a line of his teaches, so a tree is never empty
  let off = wantOff;
  // an answer that ends lines while no line plays it (the line it came with ends before it) is not in force: worked out again without it
  const { agreed, both } = file;
  let r = build(base, order, mine, ans, T, off, agreed, both);
  if (off && !r.own.length) r = build(base, order, mine, ans, T, (off = false), agreed, both);
  for (;;) {
    const have = played(r.P, side, skip), idle = [...ans].filter(([pos, san]) => r.cutAt.has(pos) && !have.has(pos + ' ' + san));
    if (!idle.length) break;
    for (const [pos] of idle) ans.delete(pos);
    r = build(base, order, mine, ans, T, off, agreed, both);
  }
  const { cutAt, merged, ...rest } = r, have = played(rest.P, side, skip);
  const of = new Map(mine.map(x => [x.h, { title: x.e.n && cleanLineName(x.e.n), chapter: x.e.g && cleanName(x.e.g) }]));
  rest.P = dress(rest.P, { base, T, of, merged });
  for (const [pos, set] of file.also) { if (both.has(pos)) continue; const a = ans.get(pos); if (a === undefined || !have.has(pos + ' ' + a)) file.also.delete(pos); else set.delete(a); }
  // (where the app's move stays beside the file's, each is right whichever line is asked, learned or not: fairMove, js/app.js)
  const asked = new Map(), two = new Set();
  for (const [pos, { a, moves }] of both) {
    const on = [...moves].filter(m => have.has(pos + ' ' + m)), set = new Set(on.length ? [...on, ...(file.also.get(pos) || [])] : []);
    asked.set(pos, a);
    if (on.length > 1) two.add(pos);
    if (set.size > 1) file.also.set(pos, set); else file.also.delete(pos);
  }
  const res = { ...rest, ans, also: file.also.size ? file.also : null, both: asked, two, kept: file.kept };
  memo.set(base, { sig, res });
  return res;
}
// One position has one move of his. Two writes that never met (two devices, a removal taken back) can leave two of his lines with different moves
// there: a line of his ends before its first move that differs from a built-in line still in force or from a later line of his.
// off: without the built-in lines. agreed: positions where the app's two moves stand, both: where a kept file's move stands beside the app's
// (fileAnswers)
function build(base, order, mine, ans, T, off = false, agreed = new Set(), both = new Map()) {
  const { side } = T, skip = T.skip || 0;
  let out = [];
  const cut = [], gone = new Map(), own = [], cutAt = new Set();
  for (const P of base) {
    const m = movesOf(P), n = keptLength(P, m, ans, side, skip, cutAt);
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
  if (off) out = [];
  const held = new Map([...(off ? [] : both)].map(([pos, x]) => [pos, new Set(x.moves)])), hold = (P, n) => { const m = movesOf(P), w = walkPiece(P); for (let i = first(side, skip); i < n; i += 2) (held.get(w.pos[i]) || held.set(w.pos[i], new Set()).get(w.pos[i])).add(m[i]); };
  if (!off) for (const P of builtIn) hold(P, movesOf(P).length);
  const lengths = new Map();
  const sameMoves = (P, n) => {
    const m = movesOf(P), w = walkPiece(P);
    let through = false;
    for (let i = first(side, skip); i < n; i += 2) { if (!known.has(w.pos[i] + ' ' + m[i])) return false; through ||= agreed.has(w.pos[i]); }
    return through;
  };
  for (const { h, P } of mine.slice().reverse()) { // the latest first: it wins
    const m = movesOf(P), w = walkPiece(P);
    let n = keptLength(P, m, ans, side, skip);
    for (let i = first(side, skip); i < n; i += 2) { const s = held.get(w.pos[i]); if (s && !s.has(m[i])) { n = i; break; } }
    while (n > 0 && !isMine(side, n - 1)) n--;
    if (!teaches(0, n, side, skip)) continue;
    lengths.set(h, n); hold(P, n);
  }
  // a line cut short is listed only for what no other line plays: not when a line of the app or of his goes through all of it, and lines
  // cut at the same place are one. (Cards are by position, so none is lost, and Undo brings the line back.)
  const merged = new Set();
  if (!off && cut.length) {
    const uncut = out.filter(U => !U.cut).map(U => U.moves);
    const his = mine.filter(x => lengths.has(x.h)).map(x => movesOf(x.P).slice(0, lengths.get(x.h)).join(' '));
    const shown = [];
    for (const C of out.filter(U => U.cut).sort((a, b) => movesOf(b).length - movesOf(a).length)) {
      const goesOn = m => m.startsWith(C.moves + ' '), stands = shown.find(K => K.moves === C.moves || goesOn(K.moves));
      if (stands) merged.add(stands.id);
      else if (!uncut.some(m => m === C.moves || goesOn(m)) && !his.some(goesOn)) { shown.push(C); continue; }
      gone.set(C.id, C.requires); cut.splice(cut.indexOf(C.id), 1);
    }
    out = out.filter(U => !gone.has(U.id));
  }
  // (sets of starts of lines, not a search through all of them: a file brings up to 1,000)
  const heads = new Set(), full = new Set(), shorter = new Set(); // every start of a line in `out`; whole lines; starts that go on
  const starts = m => m.map((s, i) => m.slice(0, i + 1).join(' '));
  for (const U of out) { for (const s of starts(movesOf(U))) heads.add(s); full.add(U.moves); }
  const builtHeads = new Set(heads);
  for (const { h, P } of mine) if (lengths.has(h)) for (const s of starts(movesOf(P).slice(0, lengths.get(h))).slice(0, -1)) shorter.add(s);
  for (const { h, e, P } of mine) {
    const all = movesOf(P), n = lengths.get(h);
    if (!n) continue;
    const m = all.slice(0, n), moves = m.join(' ');
    // (a line from a file, or one a change cut short, that another line of his only continues is that line)
    if (builtHeads.has(moves) || full.has(moves) || ((e.src === 'pgn' || n < all.length) && shorter.has(moves))) continue;
    // (a line from a file that only takes the app's moves in another order, through such a position, is nothing new to learn)
    if (agreed.size && e.src === 'pgn' && sameMoves(P, n)) continue;
    const run = starts(m);
    let from = 0;
    while (from < n && heads.has(run[from])) from++;
    if (from >= n) from = n - 1;
    const w = walkPiece(P);
    const id = `own-${T.key}-${h}`;
    out.push({ id, own: h, name: lineName({ moves }, known, side, skip), group: 'Your lines', requires: [], moves, from, why: whyFor(m, w, book) }); // (name and group as shown: js/ownname.js)
    for (const s of run) heads.add(s);
    full.add(moves);
    own.push(id);
  }
  if (off) for (const U of builtIn) gone.set(U.id, U.requires);
  // a line that needed one that is gone needs what that one needed
  const need = (ids, seen = new Set()) => ids.flatMap(r => (!gone.has(r) ? [r] : seen.has(r) ? [] : need(gone.get(r), seen.add(r))));
  const P = out.map(U => (U.requires.some(r => gone.has(r)) ? { ...U, requires: [...new Set(need(U.requires))] } : U));
  const ids = new Set(P.map(U => U.id));
  return { P, order: order && [...order.filter(id => ids.has(id)), ...own], own, cut: off ? [] : cut, gone: [...gone.keys()], cutAt, merged };
}

// The first of the lines an import added that is not learned yet, in the file's order. trees: [{ P (its lines now), doc }]; learned(line)
export function addedToLearn(trees, imp, learned) {
  let none; // null: lines of it are there and every one is learned; undefined: none of it shows as a line of its own
  for (const { P, doc } of trees) {
    const entry = h => ((doc && doc.lines) || {})[h] || {};
    const added = P.filter(x => x.own && entry(x.own).imp === imp);
    const first = added.filter(x => !learned(x)).sort((a, b) => entry(a.own).i - entry(b.own).i)[0];
    if (first) return first;
    if (added.length) none = null;
  }
  return none;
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
// The first moves of a gambit (T.skip half-moves) are played by the lines of W. leadsTo: his moves among them are still what W's lines play
const lead = T => { const P = T.P[0], m = movesOf(P), w = walkPiece(P), out = []; for (let i = first(T.side); i < (T.skip || 0); i += 2) out.push([w.pos[i], m[i]]); return out; };
export const leadsTo = (W, T) => lead(T).every(([pos, san]) => { const s = answersOf(W).get(pos); return !s || s.has(san); });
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
  // The path was in this position before, with another move: a position has one move of his, so a line through both can hold neither
  // change nor new move (it would be cut at the first visit and nothing saved). The change is for the position: the way round is left out.
  for (let q = first(side); q < ply; q += 2) if (pos[q] === pos[ply]) return propose(trees, [...path.slice(0, q), ...path.slice(ply)], pref);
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

// The lines that really stop when p (propose) is written: in its opening, those with a move of his that no line of it plays any more (not only
// those through the replaced move: the new line also wins over an older line of his); and every line of an opening it turns off (applyRep,
// js/app.js: another first move than 1.e4, or a gambit White no longer leads to). trees: his openings that are on, with their lines as they are
// without his changes; docs: by tree key; now: the time it would be written at. -> ids
export function stops(trees, docs, p, now) {
  const T = trees.find(t => t.key === p.key), doc = t => docs[t.key] || emptyDoc(t.id);
  const lines = (t, d) => applyOwn(t.P, t.order, d, t)?.P || t.P;
  const before = lines(T, doc(T)), after = lines(T, record(doc(T), p, now));
  const have = played(after, T.side, T.skip);
  const out = before.filter(P => { const m = movesOf(P), w = walkPiece(P); for (let i = first(T.side, T.skip); i < m.length; i += 2) if (!have.has(w.pos[i] + ' ' + m[i])) return true; return false; });
  if (T.key === 'white') {
    const e4 = !after.length || movesOf(after[0])[0] === 'e4';
    for (const G of trees) if ((G.key === 'najdorf' || G.gambit) && (!e4 || (G.gambit && leadsTo(T, G) && !leadsTo({ ...T, P: after }, G)))) out.push(...lines(G, doc(G)));
  }
  return out.map(P => P.id);
}

/* ---------- writing the document ---------- */
const stamp = (old, now) => Math.max(num(now), num(old && old.at) + 1); // (the entry it replaces must lose on every device, whatever its clock said)
const next = doc => ({ ...doc, lines: { ...doc.lines }, ans: { ...doc.ans }, ...(doc.acc ? { acc: { ...doc.acc } } : {}), ...(doc.keep ? { keep: { ...doc.keep } } : {}), ...(doc.picks ? { picks: { ...doc.picks } } : {}) });
// the change or the new line of `p` (propose)
export function record(doc, p, now) {
  const out = next(doc), h = lineKey(p.m), was = out.ans[p.pos], held = (heeded(doc).ans || {})[p.pos];
  // (also after every "no" one of its moves has had, whatever that device's clock said: what he does now stands)
  const P = pieceOfMoves(p.m), noes = P ? movesOf(P).map((san, i) => (doc.keep || {})[moveKey(walkPiece(P).pos[i], san)]) : [];
  const at = Math.max(stamp(was, now), stamp(out.lines[h], now), ...noes.map(k => stamp(k, now)));
  if (p.kind === 'change') out.ans[p.pos] = { san: p.san, was: p.was, at, back: held && !held.off ? { san: held.san, was: held.was, since: held.since ?? held.at } : null }; // (since: when that move was first made, undoChange)
  // (a line that was here already stays whose it was: Undo of this change must not take it. by: only of a line the change brought.
  // bare: written while the app's lines were off, fileAnswers)
  const old = (heeded(doc).lines || {})[h]; // (as it counts: one a "no" refused is not here)
  if (old && !old.off && old.m === p.m) {
    if (old.src !== 'pgn') { const { by, ...rest } = old; out.lines[h] = { ...rest, ...(by !== undefined && by !== p.pos ? { by } : {}), since: placed(old), at }; }
  } else {
    const bare = doc.base?.on === false && live(doc.lines).some(([, e]) => e.src === 'pgn');
    out.lines[h] = { m: p.m, src: 'add', at, ...(p.kind === 'change' ? { by: p.pos } : {}), ...(bare ? { bare: true } : {}) };
  }
  out.last = Math.max(num(out.last), at);
  return out;
}
export function removeLine(doc, h, now) {
  const out = next(doc), e = out.lines[h];
  if (!e) return doc;
  const at = stamp(e, now);
  out.lines[h] = { ...e, m: heeded(doc).lines[h].m, off: true, rm: true, at }; out.last = Math.max(num(out.last), at);
  return out;
}
// Undo right after a write: what differs from `before` goes back to what was in force there (stamped now, so it wins everywhere: a move
// a later "no" had turned off must not come back by being written again)
export function revert(doc, before, now) {
  const out = next(doc), held = before && heeded(before);
  for (const f of ['lines', 'ans', 'acc', 'keep', 'picks']) for (const [k, e] of Object.entries(doc[f] || {})) {
    const old = before && (f === 'picks' ? picksOf(before) : before[f])?.[k];
    if (old && canon(old) === canon(e)) continue;
    const at = stamp(e, now);
    out[f][k] = old ? { ...(f === 'picks' ? old : held[f][k]), ...(f === 'lines' ? { since: placed(held[f][k]) } : {}), at } : { ...e, off: true, at };
    out.last = Math.max(num(out.last), at);
  }
  const was = before && before.base;
  if (doc.base && canon(doc.base) !== canon(was)) {
    const at = stamp(doc.base, now);
    out.base = out.picks ? baseFrom(out.picks) : was ? { ...was, at } : { on: true, at };
    out.last = Math.max(num(out.last), at);
  }
  return out;
}
/* ---------- the switch ---------- */
// ONE RULE: the switch is what the latest choice still standing chose (an import's Turn off or Keep, a tap on the switch; none: on).
// Undo of an import takes its own choice out, and what a later one chose stays. The app's lines are asked whole beside the file's (ks) after a
// tap on, a Keep on a file again (whole), or a Keep that came after a Turn off still standing; a later tap off ends it. Only the last tap is kept: a tap is never undone, so an earlier one can decide nothing
export function baseFrom(picks) {
  const all = entries(picks), sw = picks.sw, at = Math.max(0, ...all.map(([, p]) => num(p.at)));
  const stand = all.filter(([, p]) => !p.off).sort((a, b) => num(a[1].at) - num(b[1].at) || (a[0] < b[0] ? -1 : 1));
  const top = stand[stand.length - 1], on = !top || !!top[1].on, since = sw && !sw.on ? num(sw.at) : -1;
  const off = stand.findIndex(([, p]) => !p.on);
  const whole = stand.filter(([, p], i) => p.on && (p.whole || (off >= 0 && i > off && !p.plain)) && num(p.at) > since).map(x => x[0]);
  return { on, at, ...(whole.length ? { ks: whole.includes('sw') ? true : whole[whole.length - 1] } : {}), ...(!on && top[0] !== 'sw' ? { imp: top[0] } : {}) };
}
// The choices of a document; of one saved before they were listed, what its base and its lines say (also a base such a version wrote since)
export function picksOf(doc) {
  const picks = { ...doc.picks }, b = doc.base, old = !doc.picks;
  // (plain: "on" of a version that did not ask the app's lines whole after a Turn off; it stays so until he chooses again)
  const plain = !!b && !b.ks;
  const pick = (k, on, at, whole) => { picks[k] = { on, at, ...(whole ? { whole: true } : {}), ...(on && !whole && plain ? { plain: true } : {}) }; };
  if (old) {
    // the day of an import is the earliest of its lines: one removed, brought back or written again since is dated later. And while the
    // app's lines are on, every Turn off came before what turned them on
    const lines = entries(doc.lines).map(x => x[1]).filter(e => e.imp), day = new Map();
    for (const e of lines) day.set(e.imp, Math.min(placed(e), day.get(e.imp) ?? Infinity));
    const last = b && b.on !== false ? num(b.at) - 1 : Infinity;
    for (const e of lines.filter(e => !e.off || e.rm)) {
      if (e.so) pick(e.imp, false, Math.min(day.get(e.imp), last));
      else if (e.ks && b?.on !== false) pick(e.imp, true, day.get(e.imp));
    }
  }
  if (!b || num(b.at) <= Math.max(0, ...Object.values(doc.picks || {}).map(p => num(p.at)))) return picks;
  const at = num(b.at), id = k => (typeof k === 'string' ? k : 'sw');
  if (b.on === false) {
    const first = (old && b.imp && picks[b.imp] && Math.min(picks[b.imp].at, at)) || at;
    // (turned off by an import, with ks: the app's lines had been asked for before)
    if (old && b.imp && b.ks) pick(id(b.ks), true, first - 1, true);
    pick(b.imp || 'sw', false, first);
  } else if (typeof b.ks === 'string') { // (Keep on a file that was here: was, what it found)
    if (b.was?.on === false && !b.was.imp) pick('sw', false, at - 1);
    else if (b.was?.ks) pick(id(b.was.ks), true, at - 1, true);
    pick(b.ks, true, at, true);
  } else pick('sw', true, at, !!b.ks);
  return picks;
}
// a choice made now. -> { picks, base }
export function choose(doc, key, on, whole, now) {
  const picks = picksOf(doc), at = Math.max(stamp(doc.base, now), ...Object.values(picks).map(p => stamp(p, now)));
  picks[key] = { on: !!on, at, ...(on && whole ? { whole: true } : {}) };
  return { picks, base: baseFrom(picks) };
}
// an import's choice taken back. -> { picks, base }, or null when it made none
function unchoose(doc, key, now) {
  const picks = picksOf(doc);
  if (!picks[key] || picks[key].off) return null;
  picks[key] = { ...picks[key], off: true, at: Math.max(stamp(doc.base, now), ...Object.values(picks).map(p => stamp(p, now))) };
  return { picks, base: baseFrom(picks) };
}
// "Starter lines", on or off in this tree. On is asking for both: the app's lines whole beside the file's (ks, fileAnswers)
export function setBase(doc, on, now) {
  const made = choose(doc, 'sw', on, true, now);
  return { ...next(doc), ...made, last: Math.max(num(doc.last), made.base.at) };
}
// his own lines that are asked with the app's lines on and not with them off (one move in a position then): how many.
// Two trees are built for it, so once for what the document holds
const hidden = new WeakMap(); // base -> { sig, n }
export function offHides(doc, base, order, T) {
  const sig = JSON.stringify([T.key, T.side, T.skip || 0, doc.lines, doc.ans, doc.acc || null, doc.keep || null, order || null, namesVersion()]), hit = hidden.get(base);
  if (hit && hit.sig === sig) return hit.n;
  const copy = [...base]; // (the tree in force stays in applyOwn's memory)
  const own = on => { const r = applyOwn(copy, order, setBase(doc, on, num(doc.base?.at) + 1), T); return r ? r.P.filter(P => P.own) : []; };
  const off = own(false).map(P => P.moves + ' ');
  const n = own(true).filter(P => !off.some(m => m.startsWith(P.moves + ' '))).length;
  hidden.set(base, { sig, n });
  return n;
}
// Undo from the list (changes). ref: { t: 'ans' | 'line' | 'imp', k }. base: the tree's built-in lines.
export function undoChange(doc, ref, base, T, now) {
  const out = next(doc);
  if (ref.t === 'ans') {
    const e = (heeded(doc).ans || {})[ref.k]; // (the move the list shows)
    if (!e) return doc;
    const at = stamp(out.ans[ref.k], now);
    out.ans[ref.k] = e.back ? { ...e.back, back: null, at } : { ...e, off: true, at };
    // the line the change brought goes with it (by), and so do his lines added since that only that move held up, or the position would
    // have two moves. A line that was there before stays, and one he removed and brought back (rm false) is his own now
    const book = played(base, T.side, T.skip || 0), pair = ref.k + ' ' + e.san, made = num(e.since ?? e.at);
    const goes = l => l.src !== 'pgn' && l.rm !== false && (l.by === ref.k || (!book.has(pair) && placed(l) > made)); // (lines from a file stay: fileAnswers)
    const lines = liveLines(doc).map(x => ({ ...x, has: played([x.P], T.side, T.skip || 0) })), gone = lines.filter(x => goes(x.e) && x.has.has(pair));
    // another change of his may stand on such a line: it then stays up to before the move taken back
    const held = [...answersIn(doc, lines.map(x => x.P), T.side, T.skip || 0)].map(([pos, san]) => pos + ' ' + san).filter(k => k !== pair && !lines.some(x => !gone.includes(x) && x.has.has(k)));
    for (const { h, e: l, P, has } of gone) {
      const m = movesOf(P), w = walkPiece(P), cut = m.findIndex((san, i) => w.pos[i] === ref.k && san === e.san) - 1, stamped = stamp(l, at);
      if (cut > 0 && held.some(k => has.has(k) && played([pieceOfMoves(m.slice(0, cut).join(' '))], T.side, T.skip || 0).has(k))) {
        const { by, ...rest } = l; out.lines[h] = { ...rest, m: m.slice(0, cut).join(' '), at: stamped };
      } else out.lines[h] = { ...l, off: true, at: stamped };
    }
    out.last = Math.max(num(out.last), at);
  } else if (ref.t === 'imp') {
    const mine = live(out.lines).filter(([, e]) => e.imp === ref.k);
    // (Keep on a file that was here already wrote no line, only the choice)
    const gone = unchoose(out, ref.k, now);
    if (!mine.length && !gone) return doc;
    if (gone) { Object.assign(out, gone); out.last = Math.max(num(out.last), gone.base.at); }
    for (const [h, e] of mine) { const at = stamp(e, now); out.lines[h] = { ...e, off: true, at }; out.last = Math.max(num(out.last), at); }
    // no line of a file left: the switch leaves the page with them, and what was chosen on it: on again
    if (out.base?.on === false && !live(out.lines).some(([, e]) => e.src === 'pgn')) {
      const picks = picksOf(out), at = Math.max(stamp(out.base, now), ...Object.values(picks).map(p => stamp(p, now)));
      for (const [k, p] of entries(picks)) if (!p.off) picks[k] = { ...p, off: true, at };
      Object.assign(out, { picks, base: baseFrom(picks) }); out.last = Math.max(num(out.last), out.base.at);
    }
    // the moves it added as also right
    for (const [pos, e] of live(out.acc)) {
      const all = Object.entries(e.too || {}), too = all.filter(([, k]) => k !== ref.k);
      if (too.length === all.length) continue;
      const at = stamp(e, now);
      out.acc[pos] = { ...e, too: Object.fromEntries(too), off: !too.length, at }; out.last = Math.max(num(out.last), at);
    }
  } else {
    const e = out.lines[ref.k];
    if (!e) return doc;
    const at = stamp(e, now);
    const m = heeded(doc).lines[ref.k].m; // (as it counts: a refused move does not come back with it)
    out.lines[ref.k] = e.off ? { ...e, m, off: false, rm: false, at } : { ...e, m, off: true, at };
    out.last = Math.max(num(out.last), at);
  }
  return out;
}
// What the list "Your changes" shows, the latest first: moves changed, lines added by themselves, lines removed, and each import as one row.
// -> [{ t: 'ans', k, san, was, ply, at } | { t: 'line', k, m, name, at, removed } | { t: 'imp', k, n, at }]
export function changes(written, base, order, T) {
  if (!written) return [];
  const doc = heeded(written);
  const res = applyOwn(base, order, doc, T), shown = new Set(res ? res.P.filter(P => P.own).map(P => P.own) : []), out = [];
  const lines = liveLines(doc), ans = res ? res.ans : new Map();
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
    out.push({ t: 'line', k: h, m: e.m, name: there ? there.name : (e.n && cleanLineName(e.n)) || lineName(P, known, T.side, T.skip || 0), at: num(e.at), removed: !!e.off });
  }
  out.push(...imports.values());
  // a Keep on a file that was here already brought no line, only the app's lines back: its row, while taking it back would change that
  if (lines.some(x => x.e.src === 'pgn')) {
    const picks = picksOf(written), have = new Set(entries(doc.lines).map(x => x[1].imp)), said = b => `${b.on} ${!!b.ks}`;
    for (const [k, p] of entries(picks)) {
      if (k === 'sw' || p.off || !p.whole || have.has(k)) continue;
      if (said(baseFrom(picks)) !== said(baseFrom({ ...picks, [k]: { ...p, off: true } }))) out.push({ t: 'imp', k, n: 0, at: num(p.at), back: true });
    }
  }
  return out.sort((a, b) => b.at - a.at || (a.k < b.k ? -1 : 1));
}

/* ---------- two devices ---------- */
const sorted = x => (Array.isArray(x) ? x.map(sorted) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().filter(k => x[k] !== undefined).map(k => [k, sorted(x[k])])) : x);
function canon(x) { return JSON.stringify(sorted(x)); }
// the later of two writes of one entry; written at the same moment, the same one on both devices
const later = (x, y) => (!x ? y : !y ? x : num(x.at) !== num(y.at) ? (num(x.at) > num(y.at) ? x : y) : canon(x) >= canon(y) ? x : y);
// what a document says, apart from its write's number and the schema's (js/store.js)
const said = x => canon({ ...x, wt: undefined, v: undefined });
const CHECKS_CAP = 400; // the opening fixer's checks that are kept, the newest ones (js/fixer.js; also after two devices' are joined)
export function capChecks(checks, cap = CHECKS_CAP) {
  const e = Object.entries(checks);
  return e.length <= cap ? checks : Object.fromEntries(e.sort((a, b) => (b[1].at || 0) - (a[1].at || 0) || (a[0] < b[0] ? -1 : 1)).slice(0, cap));
}
// Entry by entry. -> `a` or `b` itself when that side already has everything, else a new document
export function mergeOwn(a, b) {
  if (!a) return b;
  if (!b) return a;
  const top = num(a.last) !== num(b.last) ? (num(a.last) > num(b.last) ? a : b) : said(a) >= said(b) ? a : b;
  const out = { ...(top === a ? b : a), ...top, last: Math.max(num(a.last), num(b.last)) };
  for (const f of MAPS[top.kind] || MAPS.own) {
    if ((f === 'acc' || f === 'keep' || f === 'picks') && !a[f] && !b[f]) continue;
    out[f] = {};
    for (const k of new Set([...Object.keys(a[f] || {}), ...Object.keys(b[f] || {})])) out[f][k] = later((a[f] || {})[k], (b[f] || {})[k]);
  }
  if (top.kind === 'fixchk') out.checks = capChecks(out.checks);
  if (top.kind === 'ownnote') { // (notes keep every import that brought them, and a size a database takes: js/learnown.js)
    const n = mergeNotes(a, b);
    out.notes = n.notes;
    if (a.gone || b.gone) out.gone = n.gone;
  }
  if (a.base || b.base) out.base = later(a.base, b.base);
  // (the choices of both say where the switch is, unless a version that lists none wrote it later)
  if (out.picks) { const base = baseFrom(out.picks); if (base.at >= num(out.base?.at)) out.base = base; }
  const all = said(out);
  return all === said(a) ? a : all === said(b) ? b : out;
}
