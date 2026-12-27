// A move he keeps playing becomes his line (docs/specs/2026-12-27-own-openings.md, step 4): which of his moves, in which position, how often,
// and what his answer to "Keep it?" leaves behind. No DOM, no store.
import { walkPiece, isMine, posKey } from './cards.js';
import { moveKey, stepFrom, hisGames, START4 } from './learnown.js';

export const MIN_GAMES = 5;
export const WAIT = 7 * 24 * 60 * 60 * 1000; // after an answer, the next row of that opening
export const MAX_LOOKS = 6; // new positions the engine is asked about in one go
const OFF_BOOK = 6; // a game that has been outside his lines this many half-moves is not looked at further
const num = x => (typeof x === 'number' && Number.isFinite(x) ? x : 0);

// what these lines know, by position: his moves, the positions where the other side is to move, and the shortest way to each
function bookOf(trees) {
  const answers = new Map(), theirs = new Set(), way = new Map();
  let depth = 0;
  for (const T of trees) for (const P of T.P) {
    const m = P.moves.split(' '), { pos } = walkPiece(P);
    depth = Math.max(depth, m.length);
    for (let i = 0; i <= m.length; i++) {
      const had = way.get(pos[i]);
      if (!had || had.length > i) way.set(pos[i], m.slice(0, i));
      if (!isMine(T.side, i)) theirs.add(pos[i]);
      else if (i < m.length) (answers.get(pos[i]) || answers.set(pos[i], new Set()).get(pos[i])).add(m[i]);
    }
  }
  return { answers, theirs, way, depth };
}

// The moves of his own that his lines do not play, in `min` games or more, counted by position (any order of moves): in a position where the
// lines have another move, or one they have no answer to (the other side left them from a position they know). trees: the openings of one
// colour as they are now. -> [{ pos, san, n, path: the moves to it by the lines, then his }], the most played first
export function repeated(games, side, trees, min = MIN_GAMES) {
  const walk = counting(games, side, trees, min);
  for (;;) { const x = walk.next(); if (x.done) return x.value; }
}
// the same, a stretch of games at a time: the first look at thousands of games takes a phone a second or two, and the page stays his
function* counting(games, side, trees, min) {
  const book = bookOf(trees), found = new Map();
  let done = 0;
  for (const g of hisGames(games, side)) {
    if (++done % 200 === 0) yield;
    const counted = new Set();
    let at = START4, from = null, out = 0;
    for (let i = 0; at && i < g.san.length && i <= book.depth + 1; i++) {
      const pos = posKey(at), san = g.san[i], mine = isMine(side, i), has = mine ? book.answers.get(pos) : null, known = mine ? !!has : book.theirs.has(pos);
      if (mine && (has ? !has.has(san) : from)) {
        const k = `${pos} ${san}`;
        if (!counted.has(k)) {
          counted.add(k);
          const x = found.get(k) || found.set(k, { pos, san, n: 0, path: has ? [...book.way.get(pos), san] : [...book.way.get(from.pos), from.san, san] }).get(k);
          x.n++;
        }
      }
      out = known ? 0 : out + 1;
      if (out >= OFF_BOOK) break;
      from = !mine && known ? { pos, san } : null;
      at = stepFrom(at, san);
    }
  }
  return [...found.values()].filter(x => x.n >= min).sort((a, b) => b.n - a.n || a.path.length - b.path.length || (a.pos + a.san < b.pos + b.san ? -1 : 1));
}

function plays(m, c) {
  let at = START4;
  for (const san of String(m).split(' ')) {
    if (!at) return false;
    if (san === c.san && posKey(at) === c.pos) return true;
    at = stepFrom(at, san);
  }
  return false;
}
// he has said what he wants with this move: an answer to the row, or he made the change and took it back, or removed the line with it
// (T.also: moves a file of his has there as right too)
export function decided(doc, T, c) {
  const also = T && T.also && T.also.get(c.pos);
  if (also && also.has(c.san)) return true;
  if (!doc) return false;
  const k = (doc.keep || {})[moveKey(c.pos, c.san)];
  if (k) return !k.off; // (an answer taken back with Undo: asked again)
  const a = (doc.ans || {})[c.pos];
  if (a && (a.san === c.san || (!a.off && a.was === c.san))) return true;
  return Object.values(doc.lines || {}).some(e => e && e.off && (e.rm || e.src === 'add') && plays(e.m, c));
}
// an answer of the last week in one of these documents (seen: he only went to look at his line, that is no answer)
export const waiting = (docs, now) => docs.some(d => Object.values((d && d.keep) || {}).some(k => k && !k.off && !k.seen && now - num(k.at) < WAIT));
// how: { yes } or { seen: true }
export function answer(doc, c, how, now) {
  const key = moveKey(c.pos, c.san), at = Math.max(num(now), num(((doc.keep || {})[key] || {}).at) + 1);
  return { ...doc, keep: { ...doc.keep, [key]: { at, ...how } }, last: Math.max(num(doc.last), at) };
}

// The one row of an opening's page, or null. side, trees: the openings of the colour; page: the keys of those the page shows.
// h: { breathe() (between stretches of the counting), offer(path) -> what js/own.js propose says of these moves, tree(key), doc(key) -> his changes there or undefined,
//      seen(key, move) -> the engine's word kept on it, or undefined, look(path) -> { b, x, y } (10 points of winning chances or more
//      weaker than the engine's move) | {} (fine) | null (no answer), keep(key, move, word) }
// -> { kind: 'keep', c, p } | { kind: 'better', c, p } (his move is weak: the line's move p.was is fine) | null
export async function pickRow({ games, side, trees, page, now }, h) {
  if (waiting(page.map(k => h.doc(k)), now)) return null;
  let looks = 0;
  const word = async (p, path, isLine) => {
    const key = moveKey(p.pos, path[path.length - 1]), had = h.seen(p.key, key);
    if (had) return had;
    if (looks++ >= MAX_LOOKS) return null;
    const r = await h.look(path);
    // (a weak move of a line is not kept: the lesson would warn him about a move he was not asked to change)
    if (r && !(isLine && r.b)) h.keep(p.key, key, r);
    return r;
  };
  const walk = counting(games, side, trees, MIN_GAMES);
  let step = walk.next();
  for (; !step.done; step = walk.next()) if (h.breathe) await h.breathe();
  for (const c of step.value) {
    const p = h.offer(c.path);
    if (!p || p.ply !== c.path.length - 1 || p.san !== c.san || p.pos !== c.pos || !page.includes(p.key)) continue;
    const T = h.tree(p.key);
    if (decided(h.doc(p.key), T, c)) continue;
    // a change that ends every line of the opening is another opening, not a move of this one: not offered
    if (p.kind === 'change' && T.P.every(P => p.stop.includes(P.id))) continue;
    const r = await word(p, c.path, false);
    if (!r) return null;
    if (!r.b) return { kind: 'keep', c, p };
    if (p.kind !== 'change') continue;
    const line = await word(p, [...c.path.slice(0, -1), p.was], true);
    if (!line) return null;
    if (!line.b) return { kind: 'better', c, p };
  }
  return null;
}
