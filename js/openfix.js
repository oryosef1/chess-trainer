// The opening fixer (docs/specs/2027-01-02-opening-fixer.md), pure: every position with him to move in the first 15 moves of his games, joined
// by position (so move orders meet), what his moves there cost (only after a check from that same position, js/openfixcheck.js), and which of
// them are faults worth teaching. No DOM, no app state, no engine.
import { winFor } from './core.js';
import { replayFens } from './replay.js';
import { posKey, walkPiece, isMine, fnv } from './cards.js';
import { Chess, DEFAULT_POSITION } from '../lib/chess.js';

export const PLIES = 30;          // his first 15 moves
export const COSTLY = 7;          // points of winning chances
export const SMALLER = 4;         // a smaller loss, a fault only when it keeps coming back
export const SMALL_N = 5;
export const KNOWN = 1.5;         // a visit shows the move is known only when it lost less than this (a near miss is no proof)
export const SLIP_VISITS = 4;    // one wrong move in this many visits or more is a slip
export const LAST_N = 10;         // a way not chosen in this many last games is one they stopped playing
export const NEAR_CP = 30;        // a move he already plays is preferred when within this of the best
export const MIN_DEPTH = 14;
export const CAP_COST = 12;       // one game counts for at most this much in a fault's rank
export const EARLY = 6;           // his first 3 moves (plies 0-5): a loss under COSTLY there is a choice of opening, not a mistake
export const CHOICE_WIN = 20, CHOICE_MIN = 15, CHOICE_SHARE = 0.3; // kind c
const DAY = 86400000;
export const HALF_LIFE = 21;      // days: recent games weigh strongly (openings change within weeks)
export const weightOf = (end, now) => Math.max(0.02, 0.5 ** (Math.max(0, now - end * 1000) / DAY / HALF_LIFE));
export const posHash = pos => fnv(pos);
export const winCp = cp => winFor({ t: 'c', v: cp }, 'w');

/* ---------- one game ---------- */
const uciFrom = (fen, san) => { try { const m = new Chess(fen).move(san); return m.from + m.to + (m.promotion || ''); } catch (e) { return null; } };
const storedLoss = (g, p) => {
  const a = g.ev && g.ev[p], b = g.ev && g.ev[p + 1];
  return a && a.l && a.l[0] && b && b.l && b.l[0] ? Math.max(0, winFor(a.l[0], g.color) - winFor(b.l[0], g.color)) : null;
};
const WALK = new WeakMap();
// the positions of one game with him to move, in his first 15 moves: [{ p, pos, fen, san, uci, next (the reply's uci) }]; [] when the game
// does not start at the usual position or cannot be replayed
export function visitsOf(g) {
  let had = WALK.get(g);
  if (had) return had;
  had = [];
  WALK.set(g, had);
  if (!g.san || !g.san.length || (g.startFen && posKey(g.startFen) !== posKey(DEFAULT_POSITION))) return had;
  const n = Math.min(PLIES + 1, g.san.length);
  let uci = Array.isArray(g.uci) && g.uci.length === g.san.length ? g.uci.slice(0, n) : null;
  let fens = uci && replayFens(DEFAULT_POSITION, uci);
  if (!fens) {
    const c = new Chess(); uci = []; fens = [c.fen()];
    for (const san of g.san.slice(0, n)) { let m; try { m = c.move(san); } catch (e) { break; } if (!m) break; uci.push(m.from + m.to + (m.promotion || '')); fens.push(c.fen()); }
  }
  for (let p = g.color === 'w' ? 0 : 1; p < Math.min(PLIES, uci.length); p += 2) had.push({ p, pos: posKey(fens[p]), fen: fens[p], san: g.san[p], uci: uci[p], next: uci[p + 1] || null });
  return had;
}

/* ---------- all games ---------- */
// -> Map(pos -> { pos, key, fen, color, visits: [{ g, p, san, uci, next, end, loss (by the stored evaluations, or null) }] newest first })
export function collect(games) { const it = collectSteps(games); for (;;) { const r = it.next(); if (r.done) return r.value; } }
export async function collectAsync(games, pause) { const it = collectSteps(games); for (;;) { const r = it.next(); if (r.done) return r.value; await pause(); } }
function* collectSteps(games) {
  const by = new Map();
  for (const g of games) {
    const seen = new Set();
    for (const v of visitsOf(g)) {
      if (seen.has(v.pos)) continue; // (a position reached twice in one game counts once)
      seen.add(v.pos);
      let x = by.get(v.pos);
      if (!x) by.set(v.pos, x = { pos: v.pos, key: posHash(v.pos), fen: v.fen, color: g.color, visits: [] });
      x.visits.push({ g, p: v.p, san: v.san, uci: v.uci, next: v.next, end: g.end || 0, loss: storedLoss(g, v.p) });
    }
    yield;
  }
  for (const x of by.values()) x.visits.sort((a, b) => b.end - a.end);
  return by;
}

/* ---------- his lines ---------- */
// trees: [{ key, side, P }] (the openings that are on). moves: "w|b pos" -> Map(san -> [{ tree, id, ply }]); known: every position of a line;
// sans: "w|b ply san" (a move he plays, wherever)
export function bookOf(trees) {
  const moves = new Map(), known = new Set(), sans = new Set();
  for (const T of trees) for (const P of T.P || []) {
    const m = P.moves.split(' '); let w; try { w = walkPiece(P); } catch (e) { continue; }
    for (let i = 0; i <= m.length; i++) known.add(w.pos[i]);
    for (let i = 0; i < m.length; i++) {
      if (!isMine(T.side, i)) continue;
      const k = `${T.side} ${w.pos[i]}`;
      let x = moves.get(k); if (!x) moves.set(k, x = new Map());
      (x.get(m[i]) || x.set(m[i], []).get(m[i])).push({ tree: T.key, id: P.id, ply: i });
      sans.add(`${T.side} ${i} ${m[i]}`);
    }
  }
  return { moves, known, sans };
}
export const lineMoves = (book, color, pos) => (book && book.moves.get(`${color} ${pos}`)) || null;

/* ---------- the check of one position (kept by position) ---------- */
// record: { at, d (depth reached), b (the best move, uci), w: { uci: centipawns for him }, pv: { uci: 'uci uci ..' (the engine's line after
// that move) }, mt: { uci: mate in n, minus when it is against him }, ln (a line to learn: 'uci uci ..') }. A record without lines (`pv`) is
// not a check: it is made again.
export const checkOf = (checks, pos, key = posHash(pos)) => { const r = checks && checks[key]; return r && r.d >= MIN_DEPTH && r.w && r.pv ? r : null; };
// one checked move as the review reads lines (White's view): { mine: the line that starts with it, reply: the line after it } or null
export function lineOf(rec, color, uci) {
  if (!rec || rec.w[uci] === undefined || typeof rec.pv[uci] !== 'string') return null;
  const sign = color === 'w' ? 1 : -1, mate = rec.mt && rec.mt[uci], after = rec.pv[uci] ? rec.pv[uci].split(' ') : [];
  const t = mate ? 'm' : 'c', v = (mate || rec.w[uci]) * sign;
  return { mine: { t, v, pv: [uci, ...after] }, reply: { t, v, pv: after } };
}
// a loss of `cost` points at ply `p` counts as a wrong move
export const isWrong = (cost, p) => cost >= (p < EARLY ? COSTLY : SMALLER);
const uniq = list => [...new Set(list)];
// the moves to ask about in a position: what his lines play there and what he played (the most often first, five at most)
export function movesToCheck(x, book, cap = 5) {
  const lines = lineMoves(book, x.color, x.pos), out = [];
  if (lines) for (const san of lines.keys()) { const u = uciFrom(x.fen, san); if (u) out.push(u); }
  const n = new Map(); for (const v of x.visits) n.set(v.uci, (n.get(v.uci) || 0) + 1);
  return uniq([...out, ...[...n].sort((a, b) => b[1] - a[1]).map(e => e[0])]).slice(0, cap + out.length);
}

// how much a move loses against the yardstick (his line's move where there is one, else the best), in points; null: not checked
const lossOf = (rec, yard, uci) => (rec.w[uci] === undefined ? null : Math.max(0, winCp(yard) - winCp(rec.w[uci])));
const playedHere = (x, uci) => x.visits.filter(v => v.uci === uci).length;
const familiar = (book, x, ply, uci) => {
  let c, m; try { c = new Chess(x.fen); m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); } catch (e) { return false; }
  return book.known.has(posKey(c.fen())) || [ply - 2, ply, ply + 2].some(i => i >= 0 && book.sans.has(`${x.color} ${i} ${m.san}`));
};
// the move to learn in a position: -> { uci, san, yard (cp), line: the entry of his lines or null } or null (not enough checked)
export function rightMove(x, rec, book) {
  const lines = lineMoves(book, x.color, x.pos);
  if (lines) {
    let top = null;
    for (const [san, at] of lines) { const uci = uciFrom(x.fen, san); if (uci && rec.w[uci] !== undefined && (!top || rec.w[uci] > top.yard)) top = { uci, san, yard: rec.w[uci], line: at[0] }; }
    return top;
  }
  const best = rec.w[rec.b];
  if (best === undefined) return null;
  const ply = x.visits[0].p;
  const near = Object.keys(rec.w).filter(u => best - rec.w[u] <= NEAR_CP);
  const score = u => [playedHere(x, u) && winCp(best) - winCp(rec.w[u]) < SMALLER ? playedHere(x, u) : 0, book && familiar(book, x, ply, u) ? 1 : 0, u === rec.b ? 1 : 0, rec.w[u]];
  const order = (a, b) => { const p = score(a), q = score(b); for (let i = 0; i < p.length; i++) if (p[i] !== q[i]) return q[i] - p[i]; return a < b ? -1 : 1; };
  const uci = near.sort(order)[0] || rec.b;
  let san; try { san = new Chess(x.fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }).san; } catch (e) { return null; }
  return { uci, san, yard: best, line: null };
}

// every visit with its loss after the check: a move of his lines is never a mistake
const judged = (x, rec, book, right) => {
  const lines = lineMoves(book, x.color, x.pos);
  return x.visits.map(v => {
    const cost = lines && lines.has(v.san) ? 0 : lossOf(rec, right.yard, v.uci);
    return { ...v, cost: cost !== null && cost >= SMALLER && !isWrong(cost, v.p) ? 0 : cost };
  });
};
const movesBefore = v => v.g.san.slice(0, v.p);

// a way he has stopped playing: at an earlier point on the road there, his last LAST_N games never chose that road
export function abandoned(x, positions) {
  const last = x.visits[0];
  if (!positions || !last) return false;
  return visitsOf(last.g).some(e => {
    if (e.p >= last.p) return false;
    const s = positions.get(e.pos);
    return !!s && s.visits.length >= LAST_N && !s.visits.slice(0, LAST_N).some(v => v.san === e.san);
  });
}

// one position -> its fault, or null
export function faultOf(x, { book, checks, now, positions }) {
  if (abandoned(x, positions)) return null;
  const rec = checkOf(checks, x.pos, x.key); if (!rec) return null;
  const right = rightMove(x, rec, book); if (!right) return null;
  const all = judged(x, rec, book, right);
  const big = all.filter(v => v.cost >= COSTLY), small = all.filter(v => v.cost >= SMALLER);
  const lines = !!lineMoves(book, x.color, x.pos);
  if (!(big.length >= 2 || (lines && big.length >= 1) || small.length >= SMALL_N)) return null;
  // not worth teaching: the two newest visits were right, or it is one slip in SLIP_VISITS or more
  const right2 = all.length >= 2 && all.slice(0, 2).every(v => v.cost !== null && v.cost < KNOWN);
  if (right2 || (small.length === 1 && all.length >= SLIP_VISITS)) return null;
  const moves = new Map();
  for (const v of all) { const m = moves.get(v.uci) || moves.set(v.uci, { uci: v.uci, san: v.san, n: 0, cost: v.cost }).get(v.uci); m.n++; m.cost = Math.max(m.cost, v.cost); }
  const newest = small[0], played = [...moves.values()].sort((a, b) => b.n - a.n);
  const usual = played.filter(m => m.cost >= SMALLER).sort((a, b) => b.n - a.n || b.cost - a.cost)[0] || null; // (the wrong move he plays most)
  return {
    key: x.key, pos: x.pos, fen: x.fen, color: x.color, ply: newest.p, path: movesBefore(newest), right: { uci: right.uci, san: right.san },
    kind: lines ? 'a' : 'b', line: right.line, n: all.length, bad: small.length, distinct: moves.size, played, usual,
    score: small.reduce((a, v) => a + Math.min(v.cost, CAP_COST) * weightOf(v.end, now), 0), last: newest.end, ln: rec.ln && rec.ln.split(' ')[0] === right.uci ? rec.ln.split(' ') : null,
    wrongGames: small.map(v => v.g.id), visits: all,
  };
}
// -> the faults: the ones gone wrong in 2 or more games before the single ones, then the dearest (recent games weigh most)
export function faults(positions, opts) {
  const out = [];
  for (const x of positions.values()) { const f = faultOf(x, { ...opts, positions }); if (f) out.push(f); }
  return out.sort((a, b) => (b.bad >= 2) - (a.bad >= 2) || b.score - a.score || b.n - a.n || a.ply - b.ply || (a.key < b.key ? -1 : 1));
}

/* ---------- what to check next ---------- */
// The positions worth a search, the likeliest first: by the stored evaluations (which only point, they never judge), his lines and how often.
// A position already checked comes again only for a move not checked yet, or (no line of his there) a line to learn not made yet.
// -> [{ pos, fen, color, key, moves: [uci] to ask about (the missing ones when rec), lines: bool, wantLine: bool, score }]
export function candidates(positions, { book, checks, now }) {
  const out = [];
  for (const x of positions.values()) {
    const lines = lineMoves(book, x.color, x.pos);
    const off = x.visits.filter(v => !(lines && lines.has(v.san)));
    if (!off.length || abandoned(x, positions)) continue;
    const high = off.filter(v => v.loss !== null && v.loss >= SMALLER), some = off.filter(v => v.loss !== null && v.loss >= 2), none = off.filter(v => v.loss === null);
    const suspect = high.length >= 2 || (lines && high.length >= 1) || some.length >= SMALL_N || none.length >= 3;
    if (!suspect || !off.slice(0, LAST_N).some(v => v.loss === null || v.loss >= 2)) continue;
    const key = x.key, rec = checkOf(checks, x.pos, key);
    let moves = movesToCheck(x, book), wantLine = false;
    if (rec) {
      moves = moves.filter(u => rec.w[u] === undefined);
      const f = !moves.length && !lines && faultOf(x, { book, checks, now, positions });
      wantLine = !!f && !f.ln;
      if (!moves.length && !wantLine) continue;
    }
    const score = off.reduce((a, v) => { const l = v.loss === null ? 3 : v.loss; return l >= 2 ? a + l * weightOf(v.end, now) : a; }, 0);
    out.push({ pos: x.pos, fen: x.fen, color: x.color, key, moves, lines: !!lines, wantLine, score, x });
  }
  return out.sort((a, b) => b.score - a.score || (a.key < b.key ? -1 : 1));
}

/* ---------- the first choice (kind c) ---------- */
// learned: (color, pos) -> { sans: Set of the moves of an opening he has learned there, name } or null. -> [{ key, color, first ('e4'; null
// for White), name, n (other), of }]
export function choices(games, { book, learned, scoreOf, isVoid = () => false }) {
  const spots = new Map();
  for (const g of games) {
    const v = visitsOf(g)[0];
    if (!v || (g.color === 'b' && v.p !== 1)) continue;
    const k = `${g.color} ${v.pos}`;
    (spots.get(k) || spots.set(k, []).get(k)).push({ g, v });
  }
  const out = [];
  for (const [k, list] of spots) {
    const color = k[0], pos = k.slice(2), mine = learned(color, pos);
    if (!mine || !mine.sans.size) continue;
    const win = list.sort((a, b) => (b.g.end || 0) - (a.g.end || 0)).slice(0, CHOICE_WIN);
    if (win.length < CHOICE_MIN) continue;
    const lines = lineMoves(book, color, pos), other = win.filter(x => !mine.sans.has(x.v.san) && !(lines && lines.has(x.v.san)));
    if (other.length < Math.ceil(win.length * CHOICE_SHARE)) continue;
    const counted = other.filter(x => !isVoid(x.g));
    if (!counted.length || counted.reduce((a, x) => a + scoreOf(x.g), 0) / counted.length >= 0.5) continue;
    out.push({ key: `c-${color}-${color === 'b' ? win[0].g.san[0] : 'start'}`, color, first: color === 'b' ? win[0].g.san[0] : null, name: mine.name, n: other.length, of: win.length });
  }
  return out.sort((a, b) => b.n / b.of - a.n / a.of);
}

/* ---------- did it help ---------- */
// fix: { at, uci, san, m (the moves that lead there) }. Games that ended after it and reached the position: right (his move, a line's move, or
// one that loses less than 4 points), wrong, or not checked yet (counted neither way). -> { total, right, lastWrong (the newest counted one
// was wrong), wrong: [{ g, p }] }
export function since(fix, x, { book, checks }) {
  const out = { total: 0, right: 0, lastWrong: false, wrong: [] };
  if (!x) return out;
  const rec = checkOf(checks, x.pos), lines = lineMoves(book, x.color, x.pos);
  const yard = rec ? rec.w[fix.uci] ?? rec.w[rec.b] ?? 0 : 0;
  for (const v of x.visits) { // newest first
    if (v.end * 1000 <= fix.at) continue;
    let ok = null;
    if (v.san === fix.san || (lines && lines.has(v.san))) ok = true;
    else if (rec) { const c = lossOf(rec, yard, v.uci); if (c !== null) ok = !isWrong(c, v.p); }
    if (ok === null) continue;
    if (!out.total) out.lastWrong = !ok;
    out.total++;
    if (ok) out.right++; else out.wrong.push({ g: v.g, p: v.p });
  }
  return out;
}
export const isDone = (fix, s) => !!fix && !s.lastWrong;

// "the 3rd time in this position": how many games with a bad move there up to and with this one; 0 when this game's move was not one
export function timesHere(fault, gameId) {
  const bad = fault.visits.filter(v => v.cost >= SMALLER).slice().reverse(), i = bad.findIndex(v => v.g.id === gameId);
  return i + 1;
}
