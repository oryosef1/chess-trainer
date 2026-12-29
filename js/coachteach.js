// The coach teaches a line he does not know, in the game (docs/specs/2026-12-29-coach-teaches.md). Pure: a line is { id, moves: 'e4 e5 ...' }.
// A line is matched by the position, as the book is (js/spar.js treeIndex), so another move order comes to the same line.
// pos: a position key (js/cards.js posKey). mine: 0 when he is White, 1 when Black (the plies of his moves).
import { moveKey } from './openfair.js';
import { walkPiece } from './cards.js';

const movesOf = P => P.moves.split(' ');
// the line's move in this position, at the ply where the line has it (null: the line does not pass here, or ends here)
export const moveAt = (P, pos) => movesOf(P)[walkPiece(P).pos.indexOf(pos)] || null;
export const moveName = (ply, san) => `${Math.floor(ply / 2) + 1}${ply % 2 ? '...' : '.'}${san}`;

// Is no move of HIS left in the line from this position? Then it is finished for him, whatever the opponent still has to play.
export function lineDone(P, pos, mine) {
  const i = walkPiece(P).pos.lastIndexOf(pos);
  return i >= 0 && !movesOf(P).some((san, j) => j >= i && j % 2 === mine);
}

// His moves of the line that `has` (a moveKey test) does not hold, from ply `from` to the position `before` (without it: to the end) -> plies
export function unheld(P, mine, has, { from = 0, before = null } = {}) {
  const m = movesOf(P), { pos } = walkPiece(P), until = before === null ? m.length : pos.indexOf(before), out = [];
  for (let j = from; j < until; j++) if (j % 2 === mine && !has(moveKey(pos[j], m[j]))) out.push(j);
  return out;
}
// the moves he played in this game, as keys. poss[i]: the position before sans[i]
export const playedMoves = (poss, sans, mine) => new Set(sans.flatMap((san, i) => (i % 2 === mine ? [moveKey(poss[i], san)] : [])));

// Is his move here to be taught, when no line is being learned yet? Only when none of the right moves is one he knows.
export const allNew = (pos, books, known) => books.every(san => !known.has(moveKey(pos, san)));
export const isKnown = (pos, san, known) => known.has(moveKey(pos, san));

// The line to learn: of the lines not learned that have one of the right moves in this position. One with no move of his skipped on the way
// comes first (only such a line can be marked learned at its end), then one he met before and did not learn, then one whose earlier lines are
// learned, then one that teaches here (not only a lead-in), then the repertoire's own order.
// cands: [{ P, gap, met, open, own, order }]; books: the right moves here -> P | null
export function pickLine(cands, books, pos) {
  const fit = cands.filter(c => books.includes(moveAt(c.P, pos)));
  fit.sort((a, b) => (!!a.gap - !!b.gap) || (!!b.met - !!a.met) || (!!b.open - !!a.open) || (!!b.own - !!a.own) || a.order - b.order || movesOf(a.P).length - movesOf(b.P).length);
  return fit.length ? fit[0].P : null;
}

// The line to begin here, when none is being learned -> P | null (every right move must be new to him).
// lines: the book's lines not learned. known: the moveKeys he knows; has: the test for unheld. info(P) -> { skip, met, open, own, order }
export function lineHere({ pos, books, lines, known, has, mine, info }) {
  const cands = lines.filter(P => books.includes(moveAt(P, pos)));
  if (!cands.length || !allNew(pos, books, known)) return null;
  return pickLine(cands.map(P => { const { skip, ...rest } = info(P); return { ...rest, P, gap: unheld(P, mine, has, { from: skip, before: pos }).length > 0 }; }), books, pos);
}
// Of these lines, those that may be marked learned: no move of his in them is without a card
export const markable = (lines, mine, has, skip = 0) => lines.filter(P => !unheld(P, mine, has, { from: skip }).length);

// Of the opponent's book replies, those after which the game is still some line's own move order (all of them when none is)
export function inOrder(lines, sans, replies) {
  const fit = replies.filter(r => lines.some(P => (P.moves + ' ').startsWith([...sans, r].join(' ') + ' ')));
  return fit.length ? fit : replies;
}

// the shorter lines wholly contained in this one: played through on the way to its end, so learned with it
export const contained = (lines, P) => lines.filter(N => N.id !== P.id && (P.moves + ' ').startsWith(N.moves + ' '));
