// Reading a PGN from a study or a course into trees of moves (docs/specs/2026-12-27-own-openings.md, step 2). Pure: no DOM, no store.
// The text is untrusted: nothing here throws on any text, and what is read is plain data (the screens escape it).
//   readPgn(text, { cancelled, onProgress }) -> { games, cut } | null (cancelled), read in slices so the page never freezes
//   cut: the text holds more than MAX_GAMES games and only those first ones were read
//   game: { tags, root, plies, bad: [{ ply, san, kind: 'bad' | 'null' | 'open' }], skip: null | 'setup' | 'variant' }   'open': a comment never closed
//   node: { san, kids: [node], note, q, line? }   line: the name a file of this app gives the line that ends here   q: the move's mark, 1 !  2 ?  3 !!  4 ??  5 !?  6 ?!  (0: none); root.san is null
// A move that cannot be played (or written so two pieces fit) ends its line there, with everything below it.
// A text with no header anywhere and more words than moves (outside comments) is prose or a web page that holds "1. e4": no games.
import { Chess } from '../lib/chess.js';

export const MAX_BYTES = 5 * 1024 * 1024;
export const MAX_PLIES = 200;         // the longest line kept
export const MAX_GAMES = 5000;
const MAX_NOTE = 2000, MAX_TAGS = 40, MAX_BAD = 20;
const STD = new Chess().fen().split(' ').slice(0, 4).join(' ');

// the bytes of a file as text: UTF-8 (or UTF-16 by its mark), else the Windows letters that old chess programs write
export function decodePgn(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); }
  catch (e) { return new TextDecoder('windows-1252').decode(b); }
}

const TAG = /\[[ \t]*([A-Za-z0-9_]{1,40})[ \t]*"((?:\\.|[^\\\n])*?)"[ \t]*\]/y;
const NUM = /(\d{1,4})[ \t]*([.…](?:[ \t]*[.…])*)/y;
const WORD = /[^\s{}()[\];$<>*]+/y;
// an engine's number outside a comment ("+0.35", "1.00", "0.35/12"): no move and no move number
const EVAL = /[+\-−±]?\d{1,3}\.\d{1,2}(?:\/\d{1,3})?(?![\w.\-–—])/y;
const PROMO = /\([ \t]*([QRBN])[ \t]*\)/y; // "bxa8(Q)"
// a blank line and then a header line: the next game, whatever is still open
const NEXT = /(?:\r\n|\n|\r(?!\n))[ \t]*(?:\r\n|\n|\r(?!\n))\s*(?=\[[A-Za-z0-9_]{1,40}[ \t]+")/;
const RESULT = /^(?:1[-–—]0|0[-–—]1|1\/2(?:[-–—]1\/2)?|½[-–—]½)$/;
const SHAPE = /^(?:O-O(?:-O)?|[KQRBN]?[a-h]?[1-8]?[x-]?[a-h][1-8](?:=?[QRBN])?|[KQRBN]?[a-h][1-8][x-]?[a-h][1-8](?:=?[QRBNqrbn])?)(?:\+{1,2}|#)?$/;
const NULL_MOVE = /^(?:--|Z0|0000)$/i;
const GLYPHS = /^(?:[!?+#=\-±∓⩲⩱∞□⇆→↑⌓⊕∆△▲–—/|~^&.,:;'"]+|N|TN|D|RR|e\.p\.|ep|\+\/?-|-\/?\+|=\/?[∞+-])$/;
const MARKS = { '!': 1, '?': 2, '!!': 3, '??': 4, '!?': 5, '?!': 6 };
const FIGURES = { '♔': 'K', '♕': 'Q', '♖': 'R', '♗': 'B', '♘': 'N', '♙': '', '♚': 'K', '♛': 'Q', '♜': 'R', '♝': 'B', '♞': 'N', '♟': '' };

// a word as a move would be written: its mark apart ({ w, q }), castling and figurines the usual way
function plain(word) {
  let w = word.replace(/[.,:;]+$/, ''), q = 0;
  const mark = /[!?]{1,6}/.exec(w);
  if (mark) { q = MARKS[mark[0]] || 0; w = w.slice(0, mark.index) + w.slice(mark.index + mark[0].length); }
  w = w.replace(/[♔-♟]/g, c => FIGURES[c]).replace(/[±∓⩲⩱∞□⇆→↑⌓⊕∆△▲†‡]+$/, '').replace(/e\.p\.$/, '').replace(/:/g, 'x').replace(/(?<=[2-7][+#]?)T?N$/, ''); // a novelty mark ("h5N"; "e8N" is a promotion)
  w = w.replace(/^[0o]([-–—−][0o]){1,2}/i, m => (m.length === 5 ? 'O-O-O' : 'O-O')).replace(/\+{2,}$/, '+');
  return { w, q };
}

// a comment as a note: without the clock, arrow and engine marks, one line
function noteText(s) {
  return s.slice(0, MAX_NOTE * 4).replace(/\[%[^[\]]*\]/g, ' ').replace(/@@[A-Za-z]{1,30}@@/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_NOTE);
}
function addNote(node, text) {
  if (!text || node.note.includes(text)) return;
  node.note = (node.note ? node.note + ' ' + text : text).slice(0, MAX_NOTE);
}

const square = i => 'abcdefgh'[i & 15] + (8 - (i >> 4));
// `word` played on the board -> { mv, san: written the one way the app writes it }, or null (not legal, or two moves fit)
function play(chess, word) {
  try {
    const mv = chess._moveFromSan(word, false, true);
    if (!mv) return null;
    const san = chess._moveToSan(mv, mv.piece === 'p' || mv.piece === 'k' ? [mv] : chess._moves({ legal: true, piece: mv.piece, dest: square(mv.to) }));
    chess._makeMove(mv);
    return { mv, san };
  } catch (e) { return null; }
}

function* reader(source) {
  const text = String(source ?? '').replace(/^\uFEFF/, ''), n = text.length;
  const games = [], chess = new Chess();
  let g, stack, moved; // moved: something other than a tag has been read for this game
  let tagged = false, moves = 0, junk = 0; // a header anywhere; the words written as moves, and the other words
  const fresh = () => {
    while (chess._undoMove()) { /* back to the start */ }
    g = { tags: Object.create(null), root: { san: null, kids: [], note: '', q: 0 }, plies: 0, bad: [], skip: null };
    stack = [{ cur: g.root, prev: null, mv: null, ply: 0, played: 0, undid: null, dead: false, justBad: false, last: false, pre: '' }];
    moved = false;
  };
  const hasTags = () => { for (const k in g.tags) return !!k; return false; };
  const finish = () => {
    if (g.plies || g.skip || hasTags()) games.push(g);
    fresh();
  };
  const bad = (f, san, kind) => {
    if (g.bad.length < MAX_BAD) g.bad.push({ ply: f.ply, san: san.slice(0, 12), kind });
    f.dead = true; f.justBad = true; f.last = false;
  };
  const setUp = () => {
    const fen = g.tags.FEN, variant = (g.tags.Variant || '').toLowerCase();
    if (variant && !/^(?:standard|chess|from position)$/.test(variant)) g.skip = 'variant';
    else if (fen && fen.trim().split(/\s+/).slice(0, 4).join(' ') !== STD) g.skip = 'setup';
  };
  const move = word => {
    moved = true;
    const long = word.length > 20, { w, q } = long ? { w: '', q: 0 } : plain(word), none = NULL_MOVE.test(word) || NULL_MOVE.test(w);
    if (none || SHAPE.test(w)) moves++; else junk++;
    if (g.skip) return;
    const f = stack[stack.length - 1];
    if (f.dead) { f.justBad = false; return; }
    if (none) return bad(f, '--', 'null');
    if (long) return bad(f, word, 'bad');
    if (f.ply >= MAX_PLIES) { f.dead = true; f.justBad = false; return; }
    const done = SHAPE.test(w) && play(chess, w);
    if (!done) return bad(f, word, 'bad');
    let node = f.cur.kids.find(k => k.san === done.san);
    if (!node) { f.cur.kids.push(node = { san: done.san, kids: [], note: '', q: 0 }); g.plies++; }
    if (q && !node.q) node.q = q;
    if (f.pre) { addNote(node, f.pre); f.pre = ''; }
    f.prev = f.cur; f.cur = node; f.mv = done.mv; f.ply++; f.played++; f.last = true; f.justBad = false;
  };
  const open = () => {
    moved = true;
    const f = stack[stack.length - 1];
    const next = { cur: f.cur, prev: f.prev, mv: f.mv, ply: f.ply, played: 0, undid: null, dead: false, justBad: false, last: false, pre: '' };
    if (f.dead) next.dead = !f.justBad; // another move instead of the one that could not be played: read from here
    else if (f.played) { chess._undoMove(); next.undid = f.mv; next.cur = f.prev; next.prev = null; next.mv = null; next.ply = f.ply - 1; }
    stack.push(next);
  };
  const close = () => {
    moved = true;
    if (stack.length < 2) return;
    const f = stack.pop();
    for (let i = 0; i < f.played; i++) chess._undoMove();
    if (f.undid) chess._makeMove(f.undid);
    stack[stack.length - 1].last = false;
  };
  const comment = s => {
    moved = true;
    const f = stack[stack.length - 1];
    if (g.skip || f.dead) return;
    const line = f.played && /\[%ctline ([^[\]]*)\]/.exec(s); // (the name of the line that ends here: a file this app saved, js/ownpgn.js)
    if (line) f.cur.line = line[1];
    const t = noteText(s);
    if (stack.length > 1 && !f.played) f.pre = f.pre ? (f.pre + ' ' + t).slice(0, MAX_NOTE) : t; // before a side line's first move: that move's
    else addNote(f.cur, t);
  };
  const nag = q => {
    const f = stack[stack.length - 1];
    if (!g.skip && !f.dead && f.last && q >= 1 && q <= 6 && !f.cur.q) f.cur.q = q;
  };

  // the comment opened at `at` -> where it ends (its closing brace), or -1 and where the next game begins
  let close1 = -1; // (the last "}" found: one search serves all the text before it)
  const commentEnd = at => {
    if (close1 <= at) { close1 = text.indexOf('}', at + 1); if (close1 < 0) close1 = n; }
    const inner = text.slice(at + 1, close1), brk = inner.search(NEXT);
    if (brk >= 0) return { end: -1, to: at + 1 + brk };
    if (close1 >= n) return { end: -1, to: n };
    // a comment inside a comment: a "}" with no "{" of its own since the last one belongs to this comment
    let end = close1;
    for (let inside = inner.split('{').length - 1; inside > 0; inside--) {
      const next = text.indexOf('}', end + 1); if (next < 0) break;
      const between = text.slice(end + 1, next);
      if (between.includes('{') || NEXT.test(between)) break;
      end = next;
    }
    return { end, to: end + 1 };
  };

  fresh();
  let i = 0, count = 0;
  while (i < n && games.length < MAX_GAMES) {
    if (!(++count & 63)) yield i / n;
    const c = text[i];
    if (c === ' ' || c === '\n' || c === '\r' || c === '\t') { i++; continue; }
    if (c === '%' && (i === 0 || text[i - 1] === '\n' || text[i - 1] === '\r')) { while (i < n && text[i] !== '\n') i++; continue; }
    if (c === '{') {
      const { end, to } = commentEnd(i);
      // never closed: what follows in this chapter is lost to it, so its lines stop here, and that is said
      if (end < 0) { moved = true; const f = stack[stack.length - 1]; if (!g.skip && g.bad.length < MAX_BAD) g.bad.push({ ply: f.ply, san: '', kind: 'open' }); }
      else comment(text.slice(i + 1, end));
      i = to; continue;
    }
    if (c === ';') { let end = text.indexOf('\n', i); if (end < 0) end = n; comment(text.slice(i + 1, end)); i = end; continue; }
    if (c === '(') { open(); i++; continue; }
    if (c === ')') { close(); i++; continue; }
    if (c === '[') {
      TAG.lastIndex = 0;
      const m = TAG.exec(text.slice(i, i + 2000));
      if (m) {
        tagged = true;
        if (moved) finish();
        if (Object.keys(g.tags).length < MAX_TAGS) g.tags[m[1]] = m[2].replace(/\\(["\\])/g, '$1').slice(0, 300);
        setUp();
        i += m[0].length;
      } else i++; // a stray bracket
      continue;
    }
    if (c === '$') { let j = i + 1; while (j < n && j < i + 5 && text[j] >= '0' && text[j] <= '9') j++; nag(+text.slice(i + 1, j)); i = j; continue; }
    if (c === '*') { moved = true; i++; continue; }
    if (c === '<') { // "<>" is a null move; other angle brackets are kept by the standard for later
      if (text[i + 1] === '>') { move('--'); i += 2; continue; }
      i++; continue;
    }
    EVAL.lastIndex = i;
    if (EVAL.test(text)) { i = EVAL.lastIndex; continue; }
    NUM.lastIndex = i;
    const num = NUM.exec(text);
    if (num) {
      const black = num[2].includes('…') || num[2].split('.').length > 2;
      const f = stack[0];
      // "1." again, outside any side line: the next game, in a text with no headers between them
      if (+num[1] === 1 && !black && stack.length === 1 && (g.plies > 0 || (f.dead && !hasTags()))) finish();
      i = NUM.lastIndex; continue;
    }
    WORD.lastIndex = i;
    const m = WORD.exec(text);
    if (!m) { i++; continue; }
    i = WORD.lastIndex;
    let word = m[0];
    if (text[i] === '(' && /^(?:[a-h]x?)?[a-h][18]$/.test(word)) {
      PROMO.lastIndex = i;
      const p = PROMO.exec(text);
      if (p) { word += '=' + p[1]; i = PROMO.lastIndex; }
    }
    if (RESULT.test(word)) { moved = true; continue; }
    if (/^\d+$/.test(word) && word !== '0000') continue; // a number without its dot
    if (word.length <= 8 && !NULL_MOVE.test(word) && GLYPHS.test(word)) { nag(MARKS[word] || 0); continue; }
    move(word);
  }
  const cut = i < n && !!text.slice(i).trim();
  if (!cut) finish(); // (else: the game begun past the limit is left)
  return !tagged && junk > moves ? { games: [], cut: false } : { games, cut };
}

export function readPgnSync(text) {
  const it = reader(text);
  let r = it.next();
  while (!r.done) r = it.next();
  return r.value;
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
export async function readPgn(text, { cancelled = () => false, onProgress = null, slice = 40, pause = () => new Promise(r => setTimeout(r, 0)) } = {}) {
  const it = reader(text);
  let from = now();
  for (;;) {
    if (cancelled()) return null;
    const r = it.next();
    if (r.done) return r.value;
    if (now() - from >= slice) {
      if (onProgress) onProgress(r.value);
      await pause();
      from = now();
    }
  }
}
