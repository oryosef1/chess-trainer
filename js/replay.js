// A game's positions from its UCI moves, on a plain 64-square board (core.js fensOf). It writes the FEN lib/chess.js writes, move for move
// (tests/replay.test.mjs compares them), some 7 to 10 times faster than playing the moves there: a start that works out every game's positions
// (a new release, a big account) is mostly this. It plays only legal moves; at the first thing it does not know (a move that is not legal
// here, a promotion with no piece named) it answers null and the caller plays the whole game with lib/chess.js, as before. Pure.
const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const KING = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
// is square (file f, row r; row 0 is the 8th rank) attacked by the side `white`?
function attacked(b, f, r, white) {
  const is = (x, y, p) => x >= 0 && x < 8 && y >= 0 && y < 8 && b[y * 8 + x] === p;
  const N = white ? 'N' : 'n', K = white ? 'K' : 'k', P = white ? 'P' : 'p', Q = white ? 'Q' : 'q', R = white ? 'R' : 'r', B = white ? 'B' : 'b';
  const pr = white ? r + 1 : r - 1;
  if (is(f - 1, pr, P) || is(f + 1, pr, P)) return true;
  for (let i = 0; i < 8; i++) if (is(f + KNIGHT[i][0], r + KNIGHT[i][1], N) || is(f + KING[i][0], r + KING[i][1], K)) return true;
  for (let i = 0; i < 8; i++) {
    const dx = KING[i][0], dy = KING[i][1], line = dx && dy ? B : R;
    for (let x = f + dx, y = r + dy; x >= 0 && x < 8 && y >= 0 && y < 8; x += dx, y += dy) {
      const p = b[y * 8 + x];
      if (p) { if (p === Q || p === line) return true; break; }
    }
  }
  return false;
}
const kingSafe = (b, white) => { const k = b.indexOf(white ? 'K' : 'k'); return k < 0 || !attacked(b, k % 8, (k / 8) | 0, !white); };
const clear = (b, from, to, step) => { for (let i = from + step; i !== to; i += step) if (b[i]) return false; return true; };
const square = (s, at) => { const f = s.charCodeAt(at) - 97, n = s.charCodeAt(at + 1) - 49; return f >= 0 && f < 8 && n >= 0 && n < 8 ? (7 - n) * 8 + f : -1; };
const sqName = i => String.fromCharCode(97 + (i % 8)) + (8 - ((i / 8) | 0));
function placement(b) {
  let out = '';
  for (let r = 0; r < 8; r++) {
    let empty = 0;
    for (let f = 0; f < 8; f++) {
      const p = b[r * 8 + f];
      if (!p) { empty++; continue; }
      if (empty) { out += empty; empty = 0; }
      out += p;
    }
    if (empty) out += empty;
    if (r < 7) out += '/';
  }
  return out;
}
// a castling right goes when its rook's corner is left or captured on
const CORNER = { 63: 'K', 56: 'Q', 7: 'k', 0: 'q' };

// Is square `sq` (e4) attacked by side `by` ('w' | 'b') in this FEN? The answer of lib/chess.js isAttacked, without loading the position.
export function attackedIn(fen, sq, by) {
  const b = boardOf(String(fen).split(' ')[0]), at = square(sq, 0);
  return !!b && at >= 0 && attacked(b, at % 8, (at / 8) | 0, by === 'w');
}
// the placement field as 64 squares, a8 first; null when it is not one
function boardOf(place) {
  const b = [];
  for (const ch of place || '') { if (ch === '/') continue; if (ch >= '1' && ch <= '8') for (let i = 0; i < +ch; i++) b.push(''); else b.push(ch); }
  return b.length === 64 ? b : null;
}

// start: a FEN as lib/chess.js writes it; uci: the moves -> [start, ...the FEN after each move], or null
export function replayFens(start, uci) {
  const [place, turn, castle, ep0, half0, full0] = String(start).split(' ');
  const b = boardOf(place);
  if (!b) return null;
  let white = turn === 'w', rights = castle === '-' ? '' : castle, ep = ep0 === '-' ? -1 : square(ep0, 0), half = +half0, full = +full0;
  const fens = [start];
  for (const m of uci) {
    if (typeof m !== 'string' || m.length < 4) return null;
    const from = square(m, 0), to = square(m, 2);
    if (from < 0 || to < 0 || from === to) return null;
    const p = b[from], t = b[to];
    if (!p || (p < 'a') !== white || (t && ((t < 'a') === white || t === 'k' || t === 'K'))) return null;
    const ff = from % 8, fr = (from / 8) | 0, tf = to % 8, tr = (to / 8) | 0, dx = tf - ff, dy = tr - fr, ax = Math.abs(dx), ay = Math.abs(dy), kind = p.toLowerCase();
    let put = p, taken = -1, rookFrom = -1, rookTo = -1, passed = -1;
    if (kind === 'p') {
      const up = white ? -1 : 1;
      if (dx === 0 && dy === up && !t) {}
      else if (dx === 0 && dy === 2 * up && fr === (white ? 6 : 1) && !t && !b[from + 8 * up]) passed = from + 8 * up;
      else if (ax === 1 && dy === up && (t || to === ep)) { if (!t) taken = to - 8 * up; }
      else return null;
      if (tr === (white ? 0 : 7)) {
        const q = m[4];
        if (q !== 'q' && q !== 'r' && q !== 'b' && q !== 'n') return null;
        put = white ? q.toUpperCase() : q;
      }
    } else if (kind === 'n') { if (!((ax === 1 && ay === 2) || (ax === 2 && ay === 1))) return null; }
    else if (kind === 'k') {
      if (ax > 1 || ay > 1) {
        const home = white ? 60 : 4, short = dx === 2;
        if (ay || ax !== 2 || from !== home || !rights.includes(short ? (white ? 'K' : 'k') : (white ? 'Q' : 'q'))) return null;
        rookFrom = short ? home + 3 : home - 4; rookTo = short ? home + 1 : home - 1;
        if (b[rookFrom] !== (white ? 'R' : 'r') || !clear(b, home, rookFrom, short ? 1 : -1)) return null;
        for (const f of [ff, ff + dx / 2, tf]) if (attacked(b, f, fr, !white)) return null;
      }
    } else {
      const straight = !dx || !dy, diagonal = ax === ay;
      if (kind === 'r' ? !straight : kind === 'b' ? !diagonal : !(straight || diagonal)) return null;
      if (!clear(b, from, to, Math.sign(dy) * 8 + Math.sign(dx))) return null;
    }
    b[to] = put; b[from] = '';
    if (taken >= 0) b[taken] = '';
    if (rookFrom >= 0) { b[rookTo] = b[rookFrom]; b[rookFrom] = ''; }
    if (!kingSafe(b, white)) return null;
    if (rights) {
      if (kind === 'k') rights = rights.replace(white ? /[KQ]/g : /[kq]/g, '');
      if (CORNER[from]) rights = rights.replace(CORNER[from], '');
      if (CORNER[to]) rights = rights.replace(CORNER[to], '');
    }
    half = kind === 'p' || t ? 0 : half + 1;
    if (!white) full++;
    white = !white;
    // the en passant square is written only when a pawn can legally take there
    ep = passed;
    let shown = '-';
    if (passed >= 0) {
      const mine = white ? 'P' : 'p', y = (to / 8) | 0;
      for (const x of [tf + 1, tf - 1]) {
        const i = y * 8 + x;
        if (x < 0 || x > 7 || b[i] !== mine) continue;
        const pawn = b[to];
        b[to] = ''; b[i] = ''; b[passed] = mine;
        const ok = kingSafe(b, white);
        b[to] = pawn; b[i] = mine; b[passed] = '';
        if (ok) { shown = sqName(passed); break; }
      }
    }
    fens.push(placement(b) + (white ? ' w ' : ' b ') + (rights || '-') + ' ' + shown + ' ' + half + ' ' + full);
  }
  return fens;
}
