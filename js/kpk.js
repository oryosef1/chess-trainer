// King and pawn against king, solved exactly (no engine): is the position a draw, or does the side with the pawn win? And from it, has a
// defender who holds the draw been tested enough (the endgame lesson "Holding the draw")? Built once, on first use (~200k positions).
import { Chess } from '../lib/chess.js';
import { threefold } from './core.js';

// squares 0..63, a1 = 0. The table has White with the pawn, on files a to d (e to h are its mirror), ranks 2 to 7.
const WIN = 1, DRAW = 2, BAD = 3, OPEN = 0; // BAD: not a position (kings touching, a king on the pawn, the king of the side not to move in check)
const file = s => s & 7, rank = s => s >> 3, near = (a, b) => Math.abs(file(a) - file(b)) <= 1 && Math.abs(rank(a) - rank(b)) <= 1;
const KING = Array.from({ length: 64 }, (_, s) => Array.from({ length: 64 }, (_, t) => t).filter(t => t !== s && near(s, t)));
const hits = (p, s) => rank(s) === rank(p) + 1 && Math.abs(file(s) - file(p)) === 1; // the pawn attacks s
const index = (turn, wk, bk, p) => turn + 2 * (wk + 64 * (bk + 64 * (file(p) + 4 * (rank(p) - 1))));

let table = null;
function build() {
  const t = new Uint8Array(2 * 64 * 64 * 24), todo = [];
  for (let p = 8; p < 56; p++) {
    if (file(p) > 3) continue;
    for (let wk = 0; wk < 64; wk++) for (let bk = 0; bk < 64; bk++) for (let turn = 0; turn < 2; turn++) { // turn 0: the pawn's side
      const i = index(turn, wk, bk, p);
      if (wk === p || bk === p || near(wk, bk) || (turn === 0 && hits(p, bk))) t[i] = BAD; else todo.push([i, turn, wk, bk, p]);
    }
  }
  const at = (turn, wk, bk, p) => t[index(turn, wk, bk, p)];
  // one position from those after it. OPEN: not known yet
  const solve = (turn, wk, bk, p) => {
    let open = false, legal = false;
    if (turn === 0) { // the side with the pawn: one winning move is enough
      for (const s of KING[wk]) {
        if (s === p || near(s, bk)) continue;
        const r = at(1, s, bk, p); legal = true; if (r === WIN) return WIN; if (r === OPEN) open = true;
      }
      const one = p + 8;
      if (one !== wk && one !== bk) {
        legal = true;
        if (rank(p) === 6) { if (!near(bk, one) || near(wk, one)) return WIN; } // a queen that stays on the board
        else {
          const r = at(1, wk, bk, one); if (r === WIN) return WIN; if (r === OPEN) open = true;
          const two = p + 16;
          if (rank(p) === 1 && two !== wk && two !== bk) { const r2 = at(1, wk, bk, two); if (r2 === WIN) return WIN; if (r2 === OPEN) open = true; }
        }
      }
      return open ? OPEN : DRAW; // no move that wins (or none at all)
    }
    for (const s of KING[bk]) { // the lone king: one drawing move is enough
      if (near(s, wk) || hits(p, s)) continue;
      legal = true;
      if (s === p) return DRAW; // the pawn is taken
      const r = at(0, wk, s, p); if (r === DRAW) return DRAW; if (r === OPEN) open = true;
    }
    if (!legal) return hits(p, bk) ? WIN : DRAW; // mate, or stalemate
    return open ? OPEN : WIN;
  };
  for (let changed = true; changed;) {
    changed = false;
    for (const [i, turn, wk, bk, p] of todo) if (t[i] === OPEN) { const r = solve(turn, wk, bk, p); if (r !== OPEN) { t[i] = r; changed = true; } }
  }
  for (const [i] of todo) if (t[i] === OPEN) t[i] = DRAW; // nobody can force anything
  return t;
}

// -> 'draw' | 'win' (for the side with the pawn) | null (not king and pawn against king)
export function kpk(fen) {
  const [rows, turn] = fen.split(' '), pieces = [];
  rows.split('/').forEach((row, i) => { let f = 0; for (const c of row) { if (+c) f += +c; else pieces.push([c, (7 - i) * 8 + f++]); } });
  const pawn = pieces.find(([c]) => c === 'P' || c === 'p');
  if (pieces.length !== 3 || !pawn || pieces.filter(([c]) => c === 'K' || c === 'k').length !== 2) return null;
  const white = pawn[0] === 'P', kingOf = w => pieces.find(([c]) => c === (w ? 'K' : 'k'))[1];
  // flip the ranks for a black pawn, the files for a pawn on e to h
  let p = pawn[1], k = kingOf(white), o = kingOf(!white);
  if (!white) { p ^= 56; k ^= 56; o ^= 56; }
  if (file(p) > 3) { p ^= 7; k ^= 7; o ^= 7; }
  table ||= build();
  return table[index((turn === 'w') === white ? 0 : 1, k, o, p)] === WIN ? 'win' : 'draw';
}

// The tests a defender has passed: the different positions of the game where it was his turn, the draw was there, and at least one of his legal
// moves would have lost it, and he kept it. fens: every position of the game, in order. color: his.
export function drawTests(fens, color) {
  const seen = new Set();
  for (let i = 0; i + 1 < fens.length; i++) {
    const fen = fens[i];
    if (fen.split(' ')[1] !== color || kpk(fen) !== 'draw' || kpk(fens[i + 1]) === 'win') continue; // (taking the pawn leaves no table: held)
    const c = new Chess(fen);
    if (c.moves({ verbose: true }).some(m => { c.move(m); const r = kpk(c.fen()); c.undo(); return r === 'win'; })) seen.add(fen.split(' ').slice(0, 2).join(' '));
  }
  return seen.size;
}

// Is the draw shown, so that the lesson can stop before its last move? 'tests': a wrong move would have lost `need` times and he kept the draw
// each time. 'repeat': the same position came three times, a draw by the rules (the other side has nothing new). null: play on.
export function drawHeld(fens, color, need) {
  const now = kpk(fens[fens.length - 1]);
  if (now !== 'draw') return null;
  if (drawTests(fens, color) >= need) return 'tests';
  return threefold(fens) ? 'repeat' : null;
}
