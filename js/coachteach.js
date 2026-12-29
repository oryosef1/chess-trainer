// The coach teaches a line he does not know, in the game (docs/specs/2026-12-29-coach-teaches.md). Pure: a line is { id, moves: 'e4 e5 ...' },
// sans the game's moves so far, known the moves he knows (js/openfair.js knownMoves).
import { moveKey } from './openfair.js';

const movesOf = P => P.moves.split(' ');
// has the game followed this line, with moves of it still to come?
export const onLine = (P, sans) => { const m = movesOf(P); return sans.length < m.length && sans.every((s, i) => m[i] === s); };
// is the whole line on the board (the game may have gone on past it)?
export const lineDone = (P, sans) => movesOf(P).every((s, i) => sans[i] === s);
export const nextMove = (P, sans) => movesOf(P)[sans.length];
export const moveName = (ply, san) => `${Math.floor(ply / 2) + 1}${ply % 2 ? '...' : '.'}${san}`;

// Is his move here to be taught, when no line is being learned yet? Only when none of the right moves is one he knows.
export const allNew = (pos, books, known) => books.every(san => !known.has(moveKey(pos, san)));
export const isKnown = (pos, san, known) => known.has(moveKey(pos, san));

// The line to learn: of the lines not learned that teach one of the right moves here and that the game has followed so far. One he met before and
// did not learn comes first, then one whose earlier lines are learned, then the repertoire's own order.
// cands: [{ P, met, open, order }]; books: the right moves here -> P | null
export function pickLine(cands, books, sans) {
  const fit = cands.filter(c => onLine(c.P, sans) && books.includes(nextMove(c.P, sans)));
  fit.sort((a, b) => (!!b.met - !!a.met) || (!!b.open - !!a.open) || a.order - b.order || movesOf(a.P).length - movesOf(b.P).length);
  return fit.length ? fit[0].P : null;
}

// the shorter lines wholly contained in this one: played through on the way to its end, so learned with it
export const contained = (lines, P) => lines.filter(N => N.id !== P.id && (P.moves + ' ').startsWith(N.moves + ' '));
