// A small, fast chess board for the explorer build (tools/explorer/build.mjs): it plays SAN moves one after another and gives each position's key,
// the same key as js/cards.js posKey (placement, side to move, castling; no en passant, no move counters).
// It is not a full chess library: the moves of a lichess game are legal, so it only has to find which piece moved. Only when two pieces of a kind
// can reach the square does it test which of them leaves its king safe. tools/explorer/verify-board.mjs plays games with this and with
// lib/chess.js and compares every position.
// Squares: 0 = a1 ... 7 = h1, 8 = a2 ... 63 = h8. Pieces: 1 P, 2 N, 3 B, 4 R, 5 Q, 6 K, white; +8 for black. 0 is empty.
const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
const KN = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const LETTER = ' PNBRQK';
const FENCH = ['', 'P', 'N', 'B', 'R', 'Q', 'K', '', '', 'p', 'n', 'b', 'r', 'q', 'k'];

// a seeded generator, so the hash tables are the same in every worker and every pass
let seed = 0x2545F491;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed >>> 0; };
const ZP = new Uint32Array(15 * 64); for (let i = 0; i < ZP.length; i++) ZP[i] = rnd();
const ZT = rnd(), ZC = new Uint32Array(16); for (let i = 0; i < 16; i++) ZC[i] = rnd();

export class Board {
  constructor() { this.b = new Int8Array(64); this.reset(); }
  reset() {
    this.b.fill(0);
    const back = [R, N, B, Q, K, B, N, R];
    for (let f = 0; f < 8; f++) { this.b[f] = back[f]; this.b[8 + f] = P; this.b[48 + f] = P | 8; this.b[56 + f] = back[f] | 8; }
    this.turn = 0; this.castle = 15; this.ep = -1; // castle bits: 1 K, 2 Q, 4 k, 8 q
  }
  // the 32-bit hash of the position as posKey sees it
  hash() {
    let h = this.turn ? ZT : 0; const b = this.b;
    for (let i = 0; i < 64; i++) { const p = b[i]; if (p) h ^= ZP[p * 64 + i]; }
    return (h ^ ZC[this.castle]) >>> 0;
  }
  key() {
    let s = '', e = 0; const b = this.b;
    for (let r = 7; r >= 0; r--) {
      for (let f = 0; f < 8; f++) { const p = b[r * 8 + f]; if (!p) e++; else { if (e) { s += e; e = 0; } s += FENCH[p]; } }
      if (e) { s += e; e = 0; } if (r) s += '/';
    }
    const c = this.castle;
    return s + (this.turn ? ' b ' : ' w ') + (c ? (c & 1 ? 'K' : '') + (c & 2 ? 'Q' : '') + (c & 4 ? 'k' : '') + (c & 8 ? 'q' : '') : '-');
  }
  // is `sq` attacked by a piece of colour `by` (0 white, 1 black)?
  attacked(sq, by) {
    const b = this.b, c = by << 3, f = sq & 7, r = sq >> 3;
    // pawns: a white pawn attacks up, so it stands one rank below the square
    const pr = by ? r + 1 : r - 1;
    if (pr >= 0 && pr < 8) { if (f > 0 && b[pr * 8 + f - 1] === (P | c)) return true; if (f < 7 && b[pr * 8 + f + 1] === (P | c)) return true; }
    for (const [df, dr] of KN) { const nf = f + df, nr = r + dr; if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8 && b[nr * 8 + nf] === (N | c)) return true; }
    for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) { if (!df && !dr) continue; const nf = f + df, nr = r + dr; if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8 && b[nr * 8 + nf] === (K | c)) return true; }
    for (const [df, dr] of DIAG) { let nf = f + df, nr = r + dr; while (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) { const p = b[nr * 8 + nf]; if (p) { if (p === (B | c) || p === (Q | c)) return true; break; } nf += df; nr += dr; } }
    for (const [df, dr] of ORTH) { let nf = f + df, nr = r + dr; while (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) { const p = b[nr * 8 + nf]; if (p) { if (p === (R | c) || p === (Q | c)) return true; break; } nf += df; nr += dr; } }
    return false;
  }
  kingSq(colour) { const k = K | (colour << 3); for (let i = 0; i < 64; i++) if (this.b[i] === k) return i; return -1; }
  // can the piece on `from` reach `to` by its own movement (a pawn only for the captures and pushes below)? Blocking is checked, pins are not.
  reaches(piece, from, to) {
    const type = piece & 7, df = (to & 7) - (from & 7), dr = (to >> 3) - (from >> 3), b = this.b;
    if (type === N) return (Math.abs(df) === 1 && Math.abs(dr) === 2) || (Math.abs(df) === 2 && Math.abs(dr) === 1);
    if (type === K) return Math.max(Math.abs(df), Math.abs(dr)) === 1;
    const diag = Math.abs(df) === Math.abs(dr), orth = df === 0 || dr === 0;
    if (type === B && !diag) return false; if (type === R && !orth) return false; if (type === Q && !diag && !orth) return false;
    if (!df && !dr) return false;
    const sf = Math.sign(df), sr = Math.sign(dr); let f = (from & 7) + sf, r = (from >> 3) + sr;
    while (f !== (to & 7) || r !== (to >> 3)) { if (b[r * 8 + f]) return false; f += sf; r += sr; }
    return true;
  }
  // plays the SAN move; returns the move code from | to << 6 | promotion << 12 (promotion piece type), or -1 when the SAN does not fit the board
  play(san) {
    const b = this.b, us = this.turn, c = us << 3;
    let from, to, promo = 0, piece;
    if (san.charCodeAt(0) === 79) { // O-O, O-O-O
      const long = san.length > 3 && san.charCodeAt(3) === 45, rank = us ? 56 : 0;
      from = rank + 4; to = rank + (long ? 2 : 6);
      if (b[from] !== (K | c)) return -1;
      b[to] = b[from]; b[from] = 0;
      const rf = rank + (long ? 0 : 7), rt = rank + (long ? 3 : 5); b[rt] = b[rf]; b[rf] = 0;
      this.castle &= us ? 3 : 12; this.ep = -1; this.turn = us ^ 1;
      return from | to << 6;
    }
    let i = 0, n = san.length; const first = san.charCodeAt(0);
    if (first >= 65 && first <= 90) { piece = LETTER.indexOf(san[0]); i = 1; if (piece < 0) return -1; } else piece = P;
    const pm = san.indexOf('=', i); if (pm > 0) { promo = LETTER.indexOf(san[pm + 1]); n = pm; }
    // the destination is the last two characters before "=" ; hints before it are a file and/or rank, and an "x"
    const to_f = san.charCodeAt(n - 2) - 97, to_r = san.charCodeAt(n - 1) - 49;
    if (to_f < 0 || to_f > 7 || to_r < 0 || to_r > 7) return -1;
    to = to_r * 8 + to_f;
    let hf = -1, hr = -1;
    for (let j = i; j < n - 2; j++) { const ch = san.charCodeAt(j); if (ch >= 97 && ch <= 104) hf = ch - 97; else if (ch >= 49 && ch <= 56) hr = ch - 49; }
    const want = piece | c; from = -1;
    if (piece === P) {
      const dir = us ? -1 : 1, capture = hf >= 0 && hf !== to_f;
      if (capture) { from = (to_r - dir) * 8 + hf; if (b[from] !== want) return -1; }
      else { from = (to_r - dir) * 8 + to_f; if (b[from] !== want) { from = (to_r - 2 * dir) * 8 + to_f; if (b[from] !== want || b[(to_r - dir) * 8 + to_f]) return -1; } }
      if (capture && !b[to]) b[(to_r - dir) * 8 + to_f] = 0; // en passant: the captured pawn stands beside the capturing pawn
      this.ep = (!capture && Math.abs(to - from) === 16) ? (from + to) >> 1 : -1;
    } else {
      let cand = -1, count = 0;
      for (let s = 0; s < 64; s++) {
        if (b[s] !== want || (hf >= 0 && (s & 7) !== hf) || (hr >= 0 && (s >> 3) !== hr) || !this.reaches(want, s, to)) continue;
        if (count++ === 0) cand = s;
      }
      if (count > 1) { // two pieces fit the SAN as given: the SAN left out a hint because one of them is pinned
        cand = -1; const ks = this.kingSq(us);
        for (let s = 0; s < 64; s++) {
          if (b[s] !== want || (hf >= 0 && (s & 7) !== hf) || (hr >= 0 && (s >> 3) !== hr) || !this.reaches(want, s, to)) continue;
          const keep = b[to]; b[to] = want; b[s] = 0; const bad = this.attacked(ks, us ^ 1); b[s] = want; b[to] = keep;
          if (!bad) { cand = s; break; }
        }
      }
      if (cand < 0) return -1;
      from = cand; this.ep = -1;
    }
    // the move itself, then the castling rights it changes
    const cap = b[to];
    b[to] = promo ? (promo | c) : want; b[from] = 0;
    if (piece === K) this.castle &= us ? 3 : 12;
    if (from === 0 || to === 0) this.castle &= ~2; if (from === 7 || to === 7) this.castle &= ~1;
    if (from === 56 || to === 56) this.castle &= ~8; if (from === 63 || to === 63) this.castle &= ~4;
    this.turn = us ^ 1;
    return from | to << 6 | promo << 12;
  }
}
export const SQ = s => String.fromCharCode(97 + (s & 7), 49 + (s >> 3));
export const uciOf = m => SQ(m & 63) + SQ((m >> 6) & 63) + ((m >> 12) ? 'nbrq'[(m >> 12) - 2] : '');
export { cyrb53 } from '../../js/explorer.js'; // the shard hash: the app's own function, so the build and the app cannot differ
