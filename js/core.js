// Pure chess logic shared by the app and the build scripts (no DOM).
import { Chess, DEFAULT_POSITION } from '../lib/chess.js';
import { replayFens } from './replay.js';
import { seeGainSwap, swapOf } from './see.js';
import { memo } from './memo.js';
import { tradeOf } from './trade.js';

// The version of classifyGame's output: stored results with another version are classified again. 2: kinds miscount and trade.
export const CLSV = 6; // 3: "back-rank mate" only for a rook or queen mating along the king's first rank (2026-12-17); 4: no event when he played the engine's move, "hung" only when his capture really wins (T1, T5); 5: the fields thr and prep (His threats, docs/specs/2026-12-18-his-threats.md); 6: a loss he sees at once counts (visibleLoss: the end of the capture sequence, given back later in the line)

export const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const PIECE_NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

/* ---------- a drill session's counter ---------- */
// The first round counts to its own end; the missed ones then come once more and are counted by themselves, so the total he started with does
// not grow while he works. q: the session, [{ replay }]; i: the one on screen. -> { again, at, of }
export function askedAt(q, i) {
  const again = !!q[i].replay, same = x => !!x.replay === again;
  return { again, at: q.slice(0, i + 1).filter(same).length, of: q.filter(same).length };
}

/* ---------- which games come in ---------- */
// The one filter for import and sync. tc is the PGN TimeControl ("600", "180+2", "1/86400"); mode 'rapid' keeps a base of 600 s and more,
// 'blitz' also keeps 180 s and more. Bullet and daily games never come in.
export function wantGame(tc, mode = 'rapid') {
  const base = parseInt(tc, 10);
  if (!(base >= 180) || /\//.test(String(tc))) return false;
  return base >= 600 || mode === 'blitz';
}

/* ---------- evaluations ---------- */
// A line is {t:'c'|'m', v: number (white POV), pv: [uci...]}.
export function cpOf(line) {
  if (!line) return null;
  if (line.t === 'm') return line.v > 0 ? 10000 : -10000;
  return line.v;
}
export function winW(cp) { // white win chance 0..100 (Lichess formula)
  const c = Math.max(-1000, Math.min(1000, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1);
}
export function winFor(line, color) {
  const w = winW(cpOf(line));
  return color === 'w' ? w : 100 - w;
}
export function evalText(line, color) {
  if (!line) return '';
  if (line.t === 'm') {
    const mine = (line.v > 0) === (color === 'w');
    return (mine ? 'You mate in ' : 'He mates in ') + Math.abs(line.v);
  }
  const v = (color === 'w' ? line.v : -line.v) / 100;
  return (v > 0 ? '+' : '') + v.toFixed(1);
}

/* ---------- positions ---------- */
// A position's identity for repetition: the board, side to move, castling and en passant (not the move counters).
const fenKey = fen => String(fen).split(' ').slice(0, 4).join(' ');
// The same move: its squares, and its promotion (a queen when none is named). A move is never compared by its squares alone:
// c1=N is not c1=Q.
export const sameMove = (a, b) => !!a && !!b && a.slice(0, 4) === b.slice(0, 4) && (a[4] || 'q') === (b[4] || 'q');
// True when the last of `fens` (a game's positions, in order) has now occurred three times. The coach game keeps its own list: the board's
// chess.js forgets its history every time the board is set (Take it back, Continue, Keep my move).
export const threefold = fens => { const k = fenKey(fens[fens.length - 1]); return fens.filter(f => fenKey(f) === k).length >= 3; };
// where the positions of a game may already be known (the app's derived-data cache, js/dcache.js: only for the same moves) -> fens or null
let fensFrom = null;
export const setFensFrom = f => { fensFrom = f; };
export function fensOf(game) {
  if (game._fens) return game._fens;
  if (fensFrom) { const f = fensFrom(game); if (f) { Object.defineProperty(game, '_fens', { value: f, enumerable: false }); return f; } }
  const uci = Array.isArray(game.uci) && game.uci.length === game.san.length ? game.uci : null;
  // by its UCI moves on a plain board (js/replay.js); a game it cannot play is played by lib/chess.js
  const fens = (uci && replayFens(game.startFen ? new Chess(game.startFen).fen() : DEFAULT_POSITION, uci)) || playedFens(game, uci);
  Object.defineProperty(game, '_fens', { value: fens, enumerable: false });
  return fens;
}
// each move by its UCI when the game has them (playUci, lib/chess.js: no Move object made), else (or when that is not legal) by its SAN
export function playedFens(game, uci) {
  const c = new Chess(game.startFen || undefined), fens = [c.fen()];
  for (let i = 0; i < game.san.length; i++) { if (!uci || !c.playUci(uci[i])) c.move(game.san[i]); fens.push(c.fen()); }
  return fens;
}
export function material(chess, color) {
  let s = 0;
  for (const row of chess.board()) for (const sq of row) if (sq && sq.color === color) s += VAL[sq.type];
  return s;
}
function balance(chess, me) { return material(chess, me) - material(chess, me === 'w' ? 'b' : 'w'); }

export function isEndgame(chess) {
  let nonpawn = 0, queens = 0;
  for (const row of chess.board()) for (const sq of row) if (sq && sq.type !== 'p' && sq.type !== 'k') {
    nonpawn += VAL[sq.type]; if (sq.type === 'q') queens++;
  }
  return nonpawn <= 13 || (queens === 0 && nonpawn <= 20);
}

function moveFromUci(chess, u) {
  try { return chess.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); }
  catch (e) { return null; }
}
// the same move played without its Move object (lib/chess.js playUci): for the loops that only ask whether it was legal -> true | false
const playUci = (chess, u) => { try { return chess.playUci(u, 'q'); } catch (e) { return false; } };

// Material I lose along a PV (positive = I lose), settled at the end of the window, counted after my
// replies. `at` is the first ply from which the loss stays at 2 or more (at `atMin` or more).
// `credit`: the value of the piece my own move just took (the position `fen` is after that move), so a capture and its retake are not counted as a plain loss.
export function pvLoss(fen, pv, me, plies = 6, credit = 0, atMin = 2) {
  const c = new Chess(fen); const start = balance(c, me) - credit;
  const cps = []; const n = Math.min(plies, pv.length); let played = 0;
  for (let i = 0; i < n; i++) {
    if (!playUci(c, pv[i])) break;
    played = i + 1;
    if (i % 2 === 1) cps.push({ i, d: start - balance(c, me) });
  }
  if (played % 2 === 1) cps.push({ i: played - 1, d: start - balance(c, me) });
  const final = cps.length ? cps[cps.length - 1].d : 0;
  let at = -1;
  if (final >= atMin) { at = cps[cps.length - 1].i; for (let j = cps.length - 1; j >= 0 && cps[j].d >= atMin; j--) at = cps[j].i; }
  return { loss: Math.max(0, final), at };
}
// How many moves of `pv` (from `fen`, the position after his move) the immediate capture sequence takes: the reply always, then every
// capture (or promotion), and a check answered by a capture (both moves); the first other move ends it. What a player sees at once,
// before the engine line goes on (explain.js visibleLoss). 0 for an empty or illegal line.
export function capturePlies(fen, pv) {
  const c = new Chess(fen); let n = 0;
  for (let i = 0; i < (pv || []).length; i++) {
    const m = moveFromUci(c, pv[i]); if (!m) break;
    if (i === 0 || m.captured || m.promotion) { n = i + 1; continue; }
    if (c.inCheck() && i + 1 < pv.length) { const r = moveFromUci(c, pv[i + 1]); if (r && r.captured) { n = i + 2; i++; continue; } }
    break;
  }
  return n;
}
// Centipawns for `me` (a mate is 10000), and what his move cost in the evaluation (the best line before it minus the line after it, for `me`).
export const cpFor = (l, me) => { const c = cpOf(l); return c == null ? null : me === 'w' ? c : -c; };
export const cpDropOf = (beforeLine, afterLine, me) => (beforeLine && afterLine ? cpFor(beforeLine, me) - cpFor(afterLine, me) : null);
// The loss he can see (2026-12-17): what `me` is down at the end of the immediate capture sequence (capturePlies: the reply, then captures,
// and checks answered by captures; a quiet move ends it), with `credit` (the piece letter his own move took). A window summed over the whole
// engine line hides a loss when he gives material back later: 4204c2d6 7.Bxf7+ Kxf7 8.d5 Nxf2 9.Kxf2 is a bishop for a pawn after one move,
// the knight comes back three moves later, and the 6-ply sum read "even". It counts when it is more than the window's own loss (`windowLoss`) and
// - the evaluation confirms it: the drop (`cpDrop`, centipawns for `me`) is at least 50 per pawn of the visible loss plus the window's, and
//   in the size band of the claim: 100 per pawn less one pawn (a rook needs 4 pawns of drop, a piece 2), and 100 at least;
// - he gives it back, it is not won back by force: where the loss falls under it for good (counted after each of my moves, a capture of mine
//   after his retake of it, and not on the last move, where the line stops inside an exchange), his move was a capture and mine took back on
//   that square (8...Nxf2 9.Kxf2). A capture of mine after a quiet move of his wins it back (e5eded9b 7.Bxf7+ Kxf7 8.Ng5+ Kg8 9.Qxg4: no
//   loss; also only -0.97 in the evaluation);
// - unless `more` is allowed, the line does not take more later (then the later loss is the story: 49479c14 9...Bh5 Nxe5 ... Bxh5).
// `floor`: the loss counts as won back only under this many pawns (default: under the visible loss itself; 1 asks only whether any of it stays).
// -> { plies (moves of the sequence), loss (pawns), trade (js/trade.js tradeOf over the sequence), more (the line takes more later), final (what
//    `me` is down at the end of the line, as far as it is settled), back (tradeOf of the rest of the line with HIS losses as `mine`: what he
//    gives back), full (tradeOf of the whole settled line) } or null. Used by the coach (explain.js), drill A (bc.js) and classifyGame.
export function visibleLoss(fen, pv, me, credit, cpDrop, windowLoss = 0, { more: allowMore = false, floor = null } = {}) {
  if (!pv || !pv.length || cpDrop == null) return null;
  const n = capturePlies(fen, pv); if (!n) return null;
  const cr = VAL[credit] || 0, loss = pvLoss(fen, pv, me, n, cr).loss;
  if (loss < 1 || loss <= windowLoss || cpDrop < Math.max(100, 50 * (loss + Math.min(windowLoss, loss)), 100 * loss - 100)) return null;
  // the rest of the line, as far as narrate tells it: what I am down after each of my moves
  const c = new Chess(fen), moves = [], cps = [];
  let d = -cr, fenSeq = n === 0 ? fen : null;
  for (let i = 0; i < Math.min(pv.length, 16); i++) {
    const m = moveFromUci(c, pv[i]); if (!m) break;
    if (m.captured) d += (m.color === me ? -1 : 1) * VAL[m.captured];
    if (m.promotion) d += (m.color === me ? -1 : 1) * (VAL[m.promotion] - 1);
    moves.push({ m, d });
    if (i === n - 1) fenSeq = c.fen();
  }
  // settled after each of my moves: a capture of mine he takes back at once counts after his retake, and one on the last move is not counted
  // (the line stops inside that exchange)
  moves.forEach(({ m, d }, i) => {
    if (i < n || m.color !== me) return;
    const nx = moves[i + 1];
    if (m.captured && !nx) { if (i - 1 >= n) cps.push({ i: i - 1, d: moves[i - 1].d }); return; } // (counted before it: 53deeb6c 37.Ne6 ...Rxh2 Rxg6)
    const back = m.captured && nx.m.captured && nx.m.to === m.to;
    cps.push({ i: back ? i + 1 : i, d: back ? nx.d : d });
  });
  const more = cps.some(x => x.d > loss), under = floor == null ? loss : Math.min(floor, loss);
  let k = cps.length; while (k > 0 && cps[k - 1].d < under) k--;
  if (k < cps.length) { // from cps[k] on the loss stays under the visible one: how did it come back?
    const i = cps[k].i, j = moves[i].m.color === me ? i : i - 1, mine = moves[j] && moves[j].m, his = moves[j - 1] && moves[j - 1].m;
    if (!mine) return null;
    if (!(mine.captured && his && his.captured && his.to === mine.to)) return null; // won back by force: not a loss he has to see
  }
  if (more && !allowMore) return null;
  const end = cps.length ? cps[cps.length - 1].i + 1 : n, final = cps.length ? cps[cps.length - 1].d : loss;
  return { plies: n, loss, trade: tradeOf(fen, pv, me, n, credit), more, final,
    back: fenSeq && end > n ? tradeOf(fenSeq, pv.slice(n, end), me === 'w' ? 'b' : 'w', end - n) : null, full: tradeOf(fen, pv, me, end, credit) };
}
// The value of the piece taken by `uci` in `fenBefore` (0 when it takes nothing): the `credit` of pvLoss for the position after it.
export function creditOf(fenBefore, uci) {
  try { const m = moveFromUci(new Chess(fenBefore), uci); return m && m.captured ? VAL[m.captured] : 0; } catch (e) { return 0; }
}
// The piece (p, n, b, r, q) taken by `uci` in `fenBefore`, '' when it takes nothing: the credit as a piece, so a trade can be named (js/trade.js).
export function takenOf(fenBefore, uci) {
  try { const m = moveFromUci(new Chess(fenBefore), uci); return m && m.captured ? m.captured : ''; } catch (e) { return ''; }
}
// Material for `me` after the first `plies` moves of `pv` (from `fen`) minus before, signed and not clamped (pvLoss clamps at 0).
export function pvNet(fen, pv, me, plies = 7) {
  const c = new Chess(fen), start = balance(c, me);
  for (let i = 0; i < Math.min(plies, pv.length); i++) if (!playUci(c, pv[i])) break;
  return balance(c, me) - start;
}
// Material I gain along a PV where I move first, settled at the end of the window.
export function pvGain(fen, pv, me, plies = 8) {
  const c = new Chess(fen); const start = balance(c, me);
  const cps = []; const n = Math.min(plies, pv.length); let played = 0;
  for (let i = 0; i < n; i++) {
    if (!playUci(c, pv[i])) break;
    played = i + 1;
    if (i % 2 === 1) cps.push({ i, g: balance(c, me) - start });
  }
  if (played % 2 === 1) cps.push({ i: played - 1, g: balance(c, me) - start });
  const final = cps.length ? cps[cps.length - 1].g : 0;
  let at = -1;
  if (final >= 2) { at = cps[cps.length - 1].i; for (let j = cps.length - 1; j >= 0 && cps[j].g >= 2; j--) at = cps[j].i; }
  return { gain: Math.max(0, final), at };
}

// Same position with the other side to move (a "null move"); null when that side would be in check.
export function nullMoveFen(fen) {
  try { if (new Chess(fen).inCheck()) return null; } catch (e) { return null; } // passing while in check is illegal
  const p = fen.split(' ');
  p[1] = p[1] === 'w' ? 'b' : 'w'; p[3] = '-';
  const f = p.join(' ');
  try { const c = new Chess(f); return c.inCheck() ? null : f; } catch (e) { return null; }
}

// What the capture `uci` nets for the side that makes it, once the retake is counted (the swap on that square, played with legal moves).
// A capture that gives check cannot be swapped (swapOf is null): then its retake is looked for by hand.
export function captureNet(fen, uci) {
  let s = null; try { s = swapOf(fen, uci); } catch (e) { s = null; }
  if (s) return s.net;
  try {
    const c = new Chess(fen), m = moveFromUci(c, uci); if (!m || !m.captured) return 0;
    const got = VAL[m.captured];
    const back = c.moves({ verbose: true }).filter(x => x.captured && x.to === m.to);
    return back.length ? got - VAL[m.piece] : got;
  } catch (e) { return 0; }
}
// Does his capture `uci` win at least two points on its square once the retake is counted?
export const replyWins = (fen, uci) => captureNet(fen, uci) >= 2;
// What the opponent's reply does, after my move (board_after has opponent to move).
export function tacticOf(fenAfter, reply, me) {
  const c = new Chess(fenAfter);
  const target = c.get(reply.slice(2, 4));
  const mv = moveFromUci(c, reply);
  if (!mv) return { type: 'other' };
  if (c.isCheckmate()) {
    // a back-rank mate: the king on its first rank, mated by a rook or queen along that rank (Qxf7# against a king on e8 is not one)
    const k = kingSquare(c, me);
    const back = k && (k[1] === '1' || k[1] === '8') && 'rq'.includes(mv.piece) && mv.to[1] === k[1];
    return { type: back ? 'back-rank mate' : 'mate', move: mv.san };
  }
  const attacked = [];
  for (const sq of attacksFrom(c, mv.to)) {
    const p = c.get(sq);
    if (p && p.color === me && (p.type === 'k' || VAL[p.type] >= 3)) attacked.push({ sq, p });
  }
  const forkerSafe = mv.piece === 'p' || !attackedBy(c, mv.to, me) || c.inCheck() && mv.piece === 'n';
  if (attacked.length >= 2 && forkerSafe) {
    const kind = mv.piece === 'n' ? 'knight fork' : mv.piece === 'p' ? 'pawn fork' : 'double attack';
    return { type: kind, move: mv.san, piece: mv.piece, targets: attacked };
  }
  if (c.inCheck()) {
    const discovered = !attacksFrom(c, mv.to).includes(kingSquare(c, me));
    return { type: discovered ? 'discovered attack' : 'check that wins material', move: mv.san };
  }
  if (mv.captured) return { type: 'capture', move: mv.san, captured: mv.captured, square: mv.to, target };
  return { type: 'quiet', move: mv.san };
}
function kingSquare(c, color) {
  for (const row of c.board()) for (const sq of row) if (sq && sq.type === 'k' && sq.color === color) return sq.square;
  return null;
}
// Squares attacked by the piece on `sq` (pseudo-legal, ignores pins).
export function attacksFrom(c, sq) {
  const p = c.get(sq); if (!p) return [];
  const f = sq.charCodeAt(0) - 97, r = +sq[1] - 1, out = [];
  const add = (df, dr) => { const x = f + df, y = r + dr; if (x >= 0 && x < 8 && y >= 0 && y < 8) out.push(String.fromCharCode(97 + x) + (y + 1)); };
  const ray = (df, dr) => { let x = f + df, y = r + dr; while (x >= 0 && x < 8 && y >= 0 && y < 8) { const s = String.fromCharCode(97 + x) + (y + 1); out.push(s); if (c.get(s)) break; x += df; y += dr; } };
  if (p.type === 'p') { const d = p.color === 'w' ? 1 : -1; add(-1, d); add(1, d); }
  if (p.type === 'n') for (const [a, b] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) add(a, b);
  if (p.type === 'k') for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (a || b) add(a, b);
  if (p.type === 'b' || p.type === 'q') for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) ray(a, b);
  if (p.type === 'r' || p.type === 'q') for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) ray(a, b);
  return out;
}


// Static exchange on one square: material the side NOT owning the piece wins by capturing there first (best start, never below 0).
// Played with legal moves (js/see.js); the old pseudo-legal count below is the fallback when a case cannot be played.
export function seeGain(fen, sq) {
  let r = null; try { r = seeGainSwap(fen, sq); } catch (e) { r = null; }
  return r == null ? seeGainPseudo(fen, sq) : r;
}
export function seeGainPseudo(fen, sq) {
  const c = new Chess(fen);
  const target = c.get(sq); if (!target) return 0;
  const them = target.color === 'w' ? 'b' : 'w';
  const attackers = [], defenders = [];
  for (const row of c.board()) for (const p of row) {
    if (!p || p.square === sq) continue;
    if (attacksFrom(c, p.square).includes(sq)) (p.color === them ? attackers : defenders).push(VAL[p.type] || 100);
  }
  if (!attackers.length) return 0;
  attackers.sort((a, b) => a - b); defenders.sort((a, b) => a - b);
  const gains = [VAL[target.type]]; let onSq = attackers.shift(), side = 0;
  const lists = [defenders, attackers];
  while (lists[side].length) { gains.push(onSq - gains[gains.length - 1]); onSq = lists[side].shift(); side ^= 1; }
  for (let i = gains.length - 1; i > 0; i--) gains[i - 1] = -Math.max(-gains[i - 1], gains[i]);
  return gains[0];
}
function attackedBy(c, sq, color) {
  for (const row of c.board()) for (const p of row) if (p && p.color === color && p.square !== sq && attacksFrom(c, p.square).includes(sq)) return true;
  return false;
}

export function uciToSan(fen, uci) {
  const c = new Chess(fen); const m = moveFromUci(c, uci); return m ? m.san : uci;
}
export function pvToSan(fen, pv, n = 6) {
  const c = new Chess(fen); const out = [];
  for (const u of pv.slice(0, n)) { const m = moveFromUci(c, u); if (!m) break; out.push(m.san); }
  return out;
}

/* ---------- his threats (docs/specs/2026-12-18-his-threats.md) ---------- */
// A threat is what the opponent would play if the player passed: the stored search of the null-move position.
const isMateFor = (line, side) => !!line && line.t === 'm' && line.v !== 0 && ((line.v > 0) === (side === 'w'));
const CASTLES = new Set(['e1g1', 'e1c1', 'e8g8', 'e8c8']);
// Play up to `n` moves of `line` from `fen` while they are legal. -> { n played, loss for `me` (pvLoss of the played part), mate: `me` is mated at the end }
export function replayLine(fen, line, me, n = 6) {
  let c; try { c = new Chess(fen); } catch (e) { return { n: 0, loss: 0, mate: false }; }
  const ok = []; for (const u of (line || []).slice(0, n)) { if (!moveFromUci(c, u)) break; ok.push(u); }
  return { n: ok.length, loss: ok.length ? pvLoss(fen, ok, me, n).loss : 0, mate: c.isCheckmate() && c.turn() === me };
}
// The first of `me`'s pieces his side takes along `pv` (his moves are the even plies, from `fen` with him to move), within 6 plies: { sq, piece } | null.
function firstTaken(fen, pv, me) {
  let c; try { c = new Chess(fen); } catch (e) { return null; }
  for (let k = 0; k < Math.min(6, pv.length); k++) { const m = moveFromUci(c, pv[k]); if (!m) break; if (k % 2 === 0 && m.captured && m.color !== me) return { sq: m.to, piece: m.captured }; }
  return null;
}
// The rules of a real threat for one line of the null-move position `nm`. -> { real, why, loss, at, mate, cost, type }
function threatRules(nm, line, me, wb) {
  const opp = me === 'w' ? 'b' : 'w', pv = line.pv || [], move = pv[0];
  const mate = isMateFor(line, opp), L = pvLoss(nm, pv, me, 6), cost = wb - winFor(line, me);
  let type = 'other'; try { type = tacticOf(nm, move, me).type; } catch (e) { type = 'other'; }
  const out = { real: false, why: 'none', loss: L.loss, at: L.at, mate, cost, type };
  if (!((mate || L.loss >= 2) && cost >= 10)) return out;
  let castle = false; try { const p = new Chess(nm).get(move.slice(0, 2)); castle = CASTLES.has(move.slice(0, 4)) && !!p && p.type === 'k'; } catch (e) { castle = false; }
  if (castle) return { ...out, why: 'castle' };
  if (!mate && L.at > 3) return { ...out, why: 'late' };
  if (type === 'quiet' && !mate) {
    // a quiet threat attacks the piece it wins: the first piece of the player's taken in the line stands on a square the moved piece attacks after the move
    const c = new Chess(nm); moveFromUci(c, move);
    const t = firstTaken(nm, pv, me);
    if (!t || !attacksFrom(c, move.slice(2, 4)).includes(t.sq)) return { ...out, why: 'quiet-far' };
  }
  return { ...out, real: true, why: null };
}
// after `uci` in `fen` the other side has mate in one
function matesAtOnce(fen, uci) {
  const c = new Chess(fen); moveFromUci(c, uci);
  return c.moves({ verbose: true }).some(m => m.san.endsWith('#'));
}
// threatOf(fen, lines, me, wb): `fen` has the player (`me`) to move, `lines` the stored search of nullMoveFen(fen) (MultiPV 3, white POV), `wb` his win chance in `fen`.
// -> null (he is in check, or no lines) | { nm, real, why, move, pv, loss, at, mate, cost, type, accepted }. `accepted`: the uci of every answer that names
// the threat (the lines within 5 points of the top for the opponent that are real threats themselves, and his captures in nm of the same piece on the
// same square with captureNet >= 2, unless the search or a mate in one refutes them).
function threatOf0(fen, lines, me, wb) {
  const nm = nullMoveFen(fen);
  if (!nm || !Array.isArray(lines) || !lines.length || !lines[0].pv || !lines[0].pv.length) return null;
  const top = lines[0], move = top.pv[0], opp = me === 'w' ? 'b' : 'w';
  const R = threatRules(nm, top, me, wb);
  const accepted = [];
  if (R.real) {
    accepted.push(move);
    const topW = winFor(top, opp);
    for (const l of lines.slice(1)) {
      if (!l.pv || !l.pv.length || topW - winFor(l, opp) > 5) continue;
      if (threatRules(nm, l, me, wb).real && !accepted.some(a => sameMove(a, l.pv[0]))) accepted.push(l.pv[0]);
    }
    const t = firstTaken(nm, top.pv, me);
    if (t) {
      let ms = []; try { ms = new Chess(nm).moves({ verbose: true }); } catch (e) { ms = []; }
      for (const m of ms) {
        const u = m.from + m.to + (m.promotion || '');
        if (m.to !== t.sq || m.captured !== t.piece || accepted.some(a => sameMove(a, u)) || captureNet(nm, u) < 2) continue;
        const own = lines.find(l => l.pv && sameMove(l.pv[0], u)); // the count looks at one square: a capture the search puts far below, or that lets him mate at once, is no threat
        if ((own && topW - winFor(own, opp) > 15) || matesAtOnce(nm, u)) continue;
        accepted.push(u);
      }
    }
  }
  return { nm, real: R.real, why: R.why, move, pv: top.pv, loss: R.loss, at: R.at, mate: R.mate, cost: R.cost, type: R.type, accepted };
}
// pure in its arguments: kept (js/memo.js) by the position, the lines (as JSON), the side and the win chance
export const threatOf = memo(threatOf0, { id: 'threatOf', key: (fen, lines, me, wb) => `${fen}\u0001${JSON.stringify(lines)}\u0001${me}\u0001${wb}` });
// A no-threat position: the top line of the null-move search wins under 1 point, does not mate, and passing costs under 5 points
// (the band from 5 to 10 is never asked). -> true | false | null (no search, or in check)
export function quietOf(fen, lines, me, wb) {
  const nm = nullMoveFen(fen);
  if (!nm || !Array.isArray(lines) || !lines.length || !lines[0].pv) return null;
  const top = lines[0], opp = me === 'w' ? 'b' : 'w';
  return !isMateFor(top, opp) && pvLoss(nm, top.pv, me, 6).loss < 1 && wb - winFor(top, me) < 5;
}
// The weak-spot key of an event: a missed threat counts under 'ignored' whatever its kind, so every event counts under exactly one key.
export const spotKey = e => (e.thr === 'missed' ? 'ignored' : e.kind);
// Did the opponent's last move make the refutation of his move possible? Take that move back, let him play the same move, replay the refutation.
// -> true (it needs the last move) | false (it worked before it too, or it cannot be told)
function prepared(g, fens, i, me, refPv) {
  if (i < 1 || !refPv || !refPv.length) return false;
  const nmPrev = nullMoveFen(fens[i - 1]); if (!nmPrev) return false;
  const c = new Chess(nmPrev); if (!moveFromUci(c, g.uci[i])) return false;
  const r = replayLine(c.fen(), refPv, me);
  return r.n === 0 || !(r.loss >= 2 || r.mate);
}

// Said on screen as "His last move set this up: before it, Y did not work" (e.prep only says the line won little without his move, and it was
// wrong in about 1 of 14). True on the board: before his move no man of the same kind could play Y there, or Y took nothing it could win then
// and does now. fens: the game's positions, i: my move, reply: his best answer (uci). -> true | false (also when it cannot be told)
export function setUpClaim(g, fens, i, reply) {
  if (i < 1 || !reply) return false;
  const nm = nullMoveFen(fens[i - 1]); if (!nm) return false;
  const then = new Chess(nm); if (!moveFromUci(then, g.uci[i])) return false;
  const now = new Chess(fens[i + 1]), y = moveFromUci(now, reply); if (!y) return false;
  const same = then.moves({ verbose: true }).filter(m => m.piece === y.piece && m.to === y.to && (m.promotion || '') === (y.promotion || ''));
  if (!same.length) return true;
  const before = then.fen();
  return !!y.captured && captureNet(fens[i + 1], reply) >= 1 && same.every(m => captureNet(before, m.from + m.to + (m.promotion || '')) < 1);
}

/* ---------- classification ---------- */
export const KINDS = {
  hung: 'Hung a piece',
  miscount: 'Miscounted capture',
  trade: 'Even trade, edge gone',
  ignored: 'Ignored a threat',
  tactic: 'Walked into a tactic',
  missed: 'Missed a win',
  slip: 'Let a winning position slip',
  endgame: 'Endgame technique',
  deep: 'Deep or positional',
};

// "You missed a win here" is said only when the best move really stood to win (its win chance MISSED_WIN or more): a classified
// 'missed' event under that is told as a plain mistake, and is no position of the "missed wins" drill.
export const MISSED_WIN = 65;
export const missedWin = e => !!e && e.kind === 'missed' && e.wb >= MISSED_WIN;

// The positions of one game that "Replay your own endgames" offers: his counted endgame mistakes where he still stood between EG_FROM
// ("about equal, hold the draw") and EG_TO, one of those that lie within EG_APART plies (the first, or one already done: the same
// ending a few moves on is no new exercise). events: in ply order.
export const EG_FROM = 45, EG_TO = 88, EG_APART = 6;
export function endgameEvents(events, isDone = () => false) {
  const out = [];
  for (const e of events) {
    if (!e.endgame || e.kind === 'deep' || e.wb < EG_FROM || e.wb > EG_TO) continue;
    const near = out[out.length - 1];
    if (!near || e.ply - near.first > EG_APART) out.push({ first: e.ply, e });
    else if (isDone(e) && !isDone(near.e)) near.e = e;
  }
  return out.map(x => x.e);
}

export function resultScore(r) {
  if (r === 'win') return 1;
  if (['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'].includes(r)) return 0.5;
  return 0;
}

// Classify one analyzed game. Returns key moments for the player's moves, trophies and stats.
export function classifyGame(g) { const it = classifySteps(g); for (;;) { const r = it.next(); if (r.done) return r.value; } }
// The same, a move at a time (the background jobs, docs/notes/2026-12-18-perf.md): pause() is awaited between moves (js/idle.js slicer: it gives
// the page back once its slice of time is used), so a long game never holds the page. The same answer as classifyGame.
export async function classifyGameAsync(g, pause) { const it = classifySteps(g); for (;;) { const r = it.next(); if (r.done) return r.value; await pause(); } }
function* classifySteps(g) {
  const me = g.color, opp = me === 'w' ? 'b' : 'w';
  const fens = fensOf(g);
  const events = [], trophies = [];
  let oppBlunders = 0, missedPunish = 0, peak = 0;
  const inc = +(String(g.tc).split('+')[1] || 0);
  for (let i = 0; i < g.san.length; i++) {
    if (i) yield;
    const before = g.ev[i]; if (!before || !before.l.length) continue;
    const myTurn = fens[i].split(' ')[1] === me;
    const after = g.ev[i + 1];
    const wb = winFor(before.l[0], me);
    let wa;
    if (after && after.l.length) wa = winFor(after.l[0], me);
    else { // game over after this move
      const c = new Chess(fens[i + 1]);
      wa = c.isCheckmate() ? (myTurn ? 100 : 0) : 50;
    }
    if (!myTurn) {
      if (wa - wb >= 15 && wb < 90) {
        oppBlunders++;
        const next = g.ev[i + 2];
        if (next && next.l.length && wa - winFor(next.l[0], me) >= 10) missedPunish++;
      }
      continue;
    }
    peak = Math.max(peak, wb);
    const drop = wb - wa;
    const clk = g.clk[i] ?? null;
    const prevClk = i >= 2 ? g.clk[i - 2] : null;
    const spent = clk != null && prevClk != null ? Math.max(0, Math.round((prevClk - clk + inc) * 10) / 10) : null;
    // trophies: a hard, only good move he found
    if (before.l.length >= 2 && g.uci[i] === before.l[0].pv[0]) {
      const gap = wb - winFor(before.l[1], me);
      const prevCapture = i > 0 && g.san[i - 1].includes('x') && g.uci[i].slice(2, 4) === g.uci[i - 1].slice(2, 4);
      const forced = new Chess(fens[i]).moves().length <= 2;
      if (gap >= 20 && wb >= 20 && wb <= 97 && !prevCapture && !forced)
        trophies.push({ ply: i, san: g.san[i], gap: Math.round(gap), fen: fens[i] });
    }
    const decided = (wb > 97 && wa > 90) || wb < 5;
    if (drop < 8 || decided) continue;
    // T5: he played the engine's own move (or one the drill accepts): the drop is two quick evaluations disagreeing, not a mistake
    if (g.uci[i] === before.l[0].pv[0] || goodMoves(before, me).includes(g.uci[i])) continue;
    const sev = drop >= 15 ? 'blunder' : 'mistake';
    const fenAfter = fens[i + 1];
    const reply = after && after.b;
    const lossInfo = after && after.l.length ? pvLoss(fenAfter, after.l[0].pv, me) : { loss: 0, at: -1 }; // not credited with his own capture: the swap test below needs the plain loss
    const gainInfo = pvGain(fens[i], before.l[0].pv, me);
    const mateAgainst = after && after.l.length && after.l[0].t === 'm' && ((after.l[0].v < 0) === (me === 'w'));
    const oppJustBlundered = i > 0 && g.ev[i - 1] && g.ev[i - 1].l.length &&
      (wb - winFor(g.ev[i - 1].l[0], me)) >= 15;
    let preExisting = false;
    const nm = nullMoveFen(fens[i]);
    if (nm && reply) {
      const c = new Chess(nm);
      const mv = moveFromUci(c, reply);
      preExisting = !!(mv && mv.captured);
    }
    const board = new Chess(fens[i]);
    // CLSV 6: a loss he sees at once (visibleLoss, the coach's own rule: the end of the capture sequence, confirmed by the evaluation, not won
    // back by force) counts like any material loss, even when the engine line gives it back later (4204c2d6 7.Bxf7+ Kxf7: a bishop for a pawn)
    const taken = takenOf(fens[i], g.uci[i]);
    const vis = !mateAgainst && after && after.l.length ? visibleLoss(fenAfter, after.l[0].pv, me, taken, cpDropOf(before.l[0], after.l[0], me), pvLoss(fenAfter, after.l[0].pv, me, 6, VAL[taken] || 0).loss) : null;
    const visMat = !!vis && vis.loss >= 2;
    let kind, tactic = null;
    if (mateAgainst || lossInfo.loss >= 2 || visMat) {
      tactic = reply ? tacticOf(fenAfter, reply, me) : { type: 'other' };
      if (mateAgainst && tactic.type !== 'mate' && tactic.type !== 'back-rank mate') tactic = { ...tactic, type: 'mating attack' };
      // his own capture and the retake on the same square: count the swap (the window starts before his move, so his capture is in it);
      // with a visible loss, at the end of the capture sequence (what he gives back later is not part of the swap)
      let swapNet = null;
      if (!mateAgainst && g.san[i].includes('x') && after.l[0].pv.length && after.l[0].pv[0].slice(2, 4) === g.uci[i].slice(2, 4)) swapNet = vis ? -vis.loss : pvNet(fens[i], [g.uci[i], ...after.l[0].pv], me, 7);
      if (swapNet !== null && swapNet <= 0) kind = swapNet < 0 ? 'miscount' : 'trade';
      // T1: "hung" only when his actual capture wins material on that square (his retake counted) and my own capture, if any, did not come out ahead
      else if (tactic.type === 'capture' && replyWins(fenAfter, reply) && !(swapNet !== null && swapNet > 0)) kind = preExisting ? 'ignored' : 'hung';
      else { kind = 'tactic'; if (tactic.type === 'capture') tactic = { ...tactic, type: 'combination' }; }
    } else if (gainInfo.gain >= 2 || oppJustBlundered) {
      kind = 'missed';
    } else if (isEndgame(board)) {
      kind = 'endgame';
    } else if (wb >= 70) {
      kind = 'slip';
    } else {
      kind = 'deep';
    }
    // visible = the refutation or the missed win shows within 3 plies
    const visible = kind === 'missed' ? (gainInfo.at >= 0 && gainInfo.at <= 3) || oppJustBlundered
      : (mateAgainst ? Math.abs(after.l[0].v) <= 2 : (lossInfo.at >= 0 && lossInfo.at <= 3) || visMat);
    const ev = {
      ply: i, moveNo: Math.floor(i / 2) + 1, san: g.san[i], uci: g.uci[i], best: before.l[0].pv[0],
      drop: Math.round(drop * 10) / 10, wb: Math.round(wb), wa: Math.round(wa), sev, kind,
      tactic: tactic && tactic.type, visible, endgame: isEndgame(board), clk, spent,
      oppJustBlundered,
    };
    // His threats (CLSV 5): was a real threat on the board before his move, and did he lose to it? (only where g.thr holds a search of this ply)
    const matEv = !!(mateAgainst || lossInfo.loss >= 2 || visMat), refPv = after && after.l.length ? after.l[0].pv || [] : [];
    const thrL = g.thr && g.thr.p && g.thr.p[i] && g.thr.p[i].nm;
    const T = thrL ? threatOf(fens[i], thrL, me, wb) : null;
    if (T) {
      let missed = false;
      if (T.real && matEv && refPv.length) {
        const r0 = refPv[0], tgt = r0.slice(2, 4) === T.move.slice(2, 4) && (() => { const p = new Chess(T.nm).get(T.move.slice(2, 4)); return !!p && p.color === me; })();
        const rb = replayLine(T.nm, refPv, me);
        missed = sameMove(r0, T.move) || tgt || (rb.n >= 1 && (rb.loss >= 2 || rb.mate)) || (T.mate && !!mateAgainst);
      }
      if (missed) ev.thr = 'missed';
      else if (!T.real) ev.thr = 'none';
      else { const r = replayLine(fens[i + 1], T.pv, me); ev.thr = r.n >= 1 && (r.loss >= 2 || r.mate) ? 'open' : 'parried'; }
    }
    if (matEv && prepared(g, fens, i, me, refPv)) ev.prep = true;
    events.push(ev);
  }
  const blunders = events.filter(e => e.sev === 'blunder');
  return {
    events, trophies, peak: Math.round(peak), oppBlunders, missedPunish,
    blunders: blunders.length, counted: blunders.filter(e => e.kind !== 'deep').length,
    score: resultScore(g.result),
  };
}

// Moves accepted as "better" in a position: within 5% winning chance of the best line.
export function goodMoves(ev, color) {
  if (!ev || !ev.l.length) return [];
  const top = winFor(ev.l[0], color);
  return ev.l.filter(l => top - winFor(l, color) <= 5).map(l => l.pv[0]);
}

/* ---------- deeper re-check ---------- */
// The first pass is quick (about 13-15 plies) and can be wrong exactly where it matters.
// These are the positions whose evaluation decides a key moment: around each of your moves that
// lost 6%+ winning chances, and around each of his moves that lost 10%+ for him (a possible missed win; both ends, so a quick
// evaluation never sits next to a deep one in a label). Rule 3 (g.deep.r 3, every game checked from now on): also his moves that the
// rule for yours would take (6%+ lost for the side that moved, not decided for it), both ends, so both sides' key moments are judged from
// the same deep search; at most RECHECK_EXTRA such positions per game (rounds included), the biggest drops first, a move only whole.
// Measured on 40 recent games before the cap: 0-14 extra positions per game (mean 4.5); a phone's deep search is about 4 s.
export const RECHECK_RULE = 3, RECHECK_EXTRA = 4;
export function recheckPlies(g) {
  const me = g.color, fens = fensOf(g), out = new Set(), extra = [];
  // 10 for a game not checked yet or checked with rule 2 or later (g.deep.r); a game checked before keeps 12, so opening an old game does not deepen it all again
  const gain = !g.deep || g.deep.r >= 2 ? 10 : 12, same = !g.deep || g.deep.r >= 3;
  const lost = (b, a) => b - a >= 6 && !(b > 97 && a > 90) && b >= 5; // the mover's win% before and after its move
  for (let i = 0; i < g.san.length; i++) {
    const b = g.ev[i], a = g.ev[i + 1];
    if (!b || !b.l.length || !a || !a.l.length) continue;
    const myTurn = fens[i].split(' ')[1] === me;
    const wb = winFor(b.l[0], me), wa = winFor(a.l[0], me);
    if (myTurn ? lost(wb, wa) : wa - wb >= gain && wb < 90) { out.add(i); out.add(i + 1); if (!myTurn && g.ev[i + 2]) out.add(i + 2); }
    else if (!myTurn && same && lost(100 - wb, 100 - wa)) extra.push({ drop: wa - wb, plies: [i, i + 1] });
  }
  // rule 3's own positions: those already checked deep count against the cap (an earlier round), then the biggest drops that still fit
  extra.sort((x, y) => y.drop - x.drop);
  const own = new Set(extra.flatMap(x => x.plies).filter(i => !out.has(i)));
  let spent = [...own].filter(i => g.ev[i] && g.ev[i].d).length;
  for (const x of extra) {
    const add = x.plies.filter(i => !out.has(i) && g.ev[i] && !g.ev[i].d);
    if (!add.length || spent + add.length > RECHECK_EXTRA) continue;
    for (const i of add) out.add(i);
    spent += add.length;
  }
  return [...out].filter(i => g.ev[i] && !g.ev[i].d).sort((x, y) => x - y);
}
