// "Check his reply" (docs/specs/2026-12-21-check-his-reply.md): the habit before every move, trained on his own games. Pure: no DOM, no store.
// The position is the one BEFORE his move, his played move is a ghost arrow, and he has to find the opponent's punishing reply (or say
// it is safe). An item is one of his moves where the engine's best reply to it was forcing (a check, a capture, or a quiet move that
// threatens one) and the evaluation fell by 1.5 pawns or more. The position, the lines and the reply are always read from the stored game.
// Not "Find his reply" (the position after his move, no ghost, no ladder), not "Is it safe?" (it picks from classified blunders and asks a single
// question), and not "His threats" (js/threat.js: the position after HIS move, a threat that was already on the board; those moments are left to it).
import { Chess } from '../lib/chess.js';
import { fensOf, cpFor, winFor, uciToSan, pvLoss, VAL, tacticOf, captureNet, sameMove } from './core.js';
import { passFen } from './see.js';
import { tradeOf, wonWords } from './trade.js';
import { temptingReply } from './bc.js';

export const RC_V = 2;                // the rules of an item: the pool size kept in the profile is counted again when they change
export const RC_DROP = 150;           // centipawns: 1.5 pawns
export const RC_COST = 12;            // and 12 points of winning chance: 1.5 pawns while a queen up is no blunder
export const RC_SAFE_WIN = 40;        // Safe or not? offers its safe move only from a position that is not already bad for him
export const RC_MIN_PLY = 6;          // book moves are not asked
export const RC_DAY = 5;              // positions a day (Today)
export const rcId = (gameId, ply) => `rc-${gameId}-${ply}`;
const other = c => (c === 'w' ? 'b' : 'w');
const mv = (c, u) => { try { return c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { return null; } };
const legal = (fen, u) => !!mv(new Chess(fen), u);

// What kind of forcing move a reply is: 'check' (also mate), 'capture', 'threat' (a quiet move whose follow-up in the engine's line is a capture or a check
// after his best answer), or null (a quiet reply with no forcing follow-up: the position is just worse, not a missed check).
export function replyKind(fenAfter, pv) {
  const c = new Chess(fenAfter), r = mv(c, pv[0]); if (!r) return null;
  if (/[+#]/.test(r.san)) return 'check';
  if (r.captured) return 'capture';
  if (pv.length >= 3 && mv(c, pv[1])) { const f = mv(c, pv[2]); if (f && (f.captured || /[+#]/.test(f.san))) return 'threat'; }
  return null;
}

// The item for his move at `ply` of game `g`, or null. `e`: its classified event if any (a missed threat belongs to His threats).
export function rcItem(g, ply, e = null) {
  if (!g || !g.ev || ply < RC_MIN_PLY || ply >= g.san.length || !g.ev[ply] || !g.ev[ply + 1]) return null;
  const before = g.ev[ply].l && g.ev[ply].l[0], after = g.ev[ply + 1].l && g.ev[ply + 1].l[0];
  if (!before || !after || !before.pv || !before.pv.length || !after.pv || !after.pv.length) return null;
  const me = g.color, fens = fensOf(g);
  if (!fens[ply + 1] || fens[ply].split(' ')[1] !== me) return null;
  if (e && e.thr === 'missed') return null;
  const drop = cpFor(before, me) - cpFor(after, me);
  if (!(drop >= RC_DROP)) return null;
  const wb = winFor(before, me), wa = winFor(after, me);
  if (wb <= 25 || wa >= 60 || wb - wa < RC_COST) return null; // lost already, still clearly better after it, or it cost him little
  const played = g.uci[ply]; if (sameMove(before.pv[0], played)) return null;
  const reply = after.pv[0]; if (!legal(fens[ply + 1], reply)) return null;
  const label = replyKind(fens[ply + 1], after.pv); if (!label) return null;
  const best = before.pv[0]; if (!legal(fens[ply], best)) return null;
  return { id: rcId(g.id, ply), kind: 'rc', gameId: g.id, ply, uci: played, san: g.san[ply], reply, replySan: uciToSan(fens[ply + 1], reply), label,
    best, bestSan: uciToSan(fens[ply], best), drop: Math.round(drop), mate: after.t === 'm', cost: Math.round(wb - wa) };
}
export const rcItemAt = (g, ply, events = null) => rcItem(g, ply, (events || []).find(x => x.ply === ply) || null);

// The pool: every item of these games. eventsOf(g) -> its events (optional). Sorted worst first.
export function rcPool(games, eventsOf = () => []) {
  const out = [];
  for (const g of games) {
    if (!g.ev || !g.ev.length) continue;
    const evs = eventsOf(g) || [];
    for (let ply = RC_MIN_PLY; ply < g.san.length; ply++) { if (!g.ev[ply] || !g.ev[ply + 1]) continue; const it = rcItem(g, ply, evs.find(x => x.ply === ply)); if (it) out.push(it); }
  }
  return out.sort((a, b) => b.cost - a.cost || (a.id < b.id ? -1 : 1));
}

// The safe alternative for the Safe-or-not mode: the engine's best move in the same position, when it has a tempting forcing reply that does not work.
// -> { uci, san, tempt: { uci, san } } or null
export function safeAlt(g, it) {
  const l = g.ev[it.ply] && g.ev[it.ply].l && g.ev[it.ply].l[0]; if (!l || winFor(l, g.color) < RC_SAFE_WIN) return null;
  const fens = fensOf(g), c = new Chess(fens[it.ply]), m = mv(c, it.best); if (!m) return null;
  const t = temptingReply(c.fen(), { toSq: it.best.slice(2, 4) }); if (!t) return null;
  return { uci: it.best, san: it.bestSan, tempt: { uci: t.uci, san: t.san } };
}

// Which mode an item is asked in: 'name' (find his reply) or 'safe' (Safe or not?). About half each: a hash of the id and the repetitions, so a
// repeat of the same position is asked the other way round. `safe` says whether the item has a safe alternative.
export function modeOf(it, reps = 0, safe = true) {
  if (!safe) return 'name';
  let h = reps; for (const ch of it.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % 2 ? 'safe' : 'name';
}
// Whether Safe or not? shows the safe move ('alt') or his blunder: a coin per question (rnd), never a pattern he can count along with.
export const candOf = (rnd = Math.random) => (rnd() < 0.5 ? 'alt' : 'blunder');
// A session list: modes balanced to half and half (the first item's mode by the hash, then alternating where an item allows it).
export function sessionModes(items, repsOf = () => 0, safeOf = () => true) {
  const ms = items.map(it => modeOf(it, repsOf(it), safeOf(it)));
  const want = Math.floor(items.length / 2); let safe = ms.filter(m => m === 'safe').length;
  for (let i = 0; i < ms.length && safe < want; i++) if (ms[i] === 'name' && safeOf(items[i])) { ms[i] = 'safe'; safe++; }
  for (let i = ms.length - 1; i >= 0 && safe > Math.ceil(items.length / 2); i--) if (ms[i] === 'safe') { ms[i] = 'name'; safe--; }
  return ms;
}

// Is the answer he gave a right one? uci: his reply (from-to-promotion). The engine's reply, any other line the game kept within 5 points for the
// opponent, or a move that mates. -> true | false | null (not decided: the caller may ask the engine)
export function rcAccepts(g, it, uci) {
  const fens = fensOf(g), fen = fens[it.ply + 1], him = other(g.color);
  if (sameMove(it.reply, uci)) return true;
  const c = new Chess(fen), m = mv(c, uci); if (!m) return false;
  if (c.isCheckmate()) return true;
  const lines = (g.ev[it.ply + 1] && g.ev[it.ply + 1].l) || [], top = lines[0] ? winFor(lines[0], him) : null;
  const hit = lines.find(l => l.pv && sameMove(l.pv[0], uci));
  if (hit && top != null && winFor(hit, him) >= top - 5) return true;
  // the stored lines settle it only when they already reach below 5 points: a move under the last of them is worse still
  return lines.length > 1 && winFor(lines[lines.length - 1], him) < top - 5 ? false : null;
}

/* ---------- why it was a mistake: one motif ---------- */
const SLIDER = { r: [[1, 0], [-1, 0], [0, 1], [0, -1]], b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], q: [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] };
const sqAt = (f, r) => (f >= 0 && f < 8 && r >= 0 && r < 8 ? String.fromCharCode(97 + f) + (r + 1) : null);
// The pieces of `color` pinned to their king (absolute pins) -> [{ sq, piece, by (square), byPiece }]
export function pinsOn(fen, color) {
  const c = new Chess(fen); let k = null;
  for (const row of c.board()) for (const p of row) if (p && p.type === 'k' && p.color === color) k = p.square;
  if (!k) return [];
  const out = [], f0 = k.charCodeAt(0) - 97, r0 = +k[1] - 1;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    if (!a && !b) continue;
    let f = f0 + a, r = r0 + b, mine = null;
    while (sqAt(f, r)) {
      const s = sqAt(f, r), p = c.get(s);
      if (p) {
        if (!mine) { if (p.color !== color) break; mine = { sq: s, piece: p.type }; } else {
          if (p.color !== color && SLIDER[p.type] && SLIDER[p.type].some(d => d[0] === a && d[1] === b)) out.push({ ...mine, by: s, byPiece: p.type });
          break;
        }
      }
      f += a; r += b;
    }
  }
  return out;
}
// "and nothing guards it": after the capture no man of mine even sees the square. A guard that may not take back just now (the capture gave
// check, or the guard is pinned) is still a guard on the board, so then the sentence only says what was taken. fen: before the reply.
const takenFree = (fen, reply, me) => { const c = new Chess(fen), m = mv(c, reply); return !!m && !!m.captured && !m.flags.includes('e') && !c.attackers(m.to, me).length; };

// What his quiet reply really threatens, read on the board: the position after it with him to move again (passFen). The third move of the engine's
// line is named only when he can play it right now and it mates, checks or wins material there: in the line it is played after my answer, and
// often takes the very piece that answer moved. Otherwise a mate in one, or a winning capture the reply itself made possible; otherwise nothing.
// -> { mate, follow, piece, sq } or null
export function replyThreat(fenAfter, pv) {
  const c = new Chess(fenAfter); if (!mv(c, pv[0])) return null;
  const pass = passFen(c.fen()); if (!pass) return null;
  const moves = new Chess(pass).moves({ verbose: true });
  const at = m => { const d = new Chess(pass); d.move({ from: m.from, to: m.to, promotion: m.promotion }); return d; };
  const wins = m => !!m.captured && captureNet(pass, m.from + m.to + (m.promotion || '')) >= 1;
  const out = m => ({ mate: at(m).isCheckmate(), follow: m.san, piece: wins(m) ? m.captured : null, sq: m.to });
  const line = pv.length >= 3 && moves.find(m => m.from + m.to === pv[2].slice(0, 4) && (m.promotion || 'q') === (pv[2][4] || 'q'));
  if (line && (at(line).isCheckmate() || wins(line) || (!line.captured && /\+/.test(line.san)))) return out(line);
  const mate = moves.find(m => /#/.test(m.san)); if (mate) return out(mate);
  const before = new Set(new Chess(fenAfter).moves({ verbose: true }).filter(m => m.captured && captureNet(fenAfter, m.from + m.to + (m.promotion || '')) >= 1).map(m => m.to));
  const fresh = moves.filter(m => wins(m) && !before.has(m.to)).sort((a, b) => VAL[b.captured] - VAL[a.captured])[0];
  return fresh ? out(fresh) : null;
}

// The motif of the punishing reply: { type, san, ... }. fenAfter: the position after his move (the opponent to move), pv: the engine's line for it.
// type: 'mate' | 'mateThreat' | 'fork' | 'pin' | 'discovered' | 'hanging' | 'capture' | 'check' | 'threat'. `win` is what the line wins him in words ('' when it is not clear).
export function replyMotif(fenAfter, pv, me, credit = '') {
  const T = tacticOf(fenAfter, pv[0], me), san = uciToSan(fenAfter, pv[0]);
  const loss = pvLoss(fenAfter, pv, me, 6, VAL[credit] || 0).loss;
  const win = loss >= 1 ? wonWords(tradeOf(fenAfter, pv, me, 6, credit)) || 'material' : ''; // (the pieces, js/trade.js; never the count told as pawns)
  if (T.type === 'mate' || T.type === 'back-rank mate') return { type: 'mate', san, back: T.type === 'back-rank mate' };
  if (T.type === 'knight fork' || T.type === 'pawn fork' || T.type === 'double attack') {
    const t = T.targets.slice(0, 2); if (t.length === 2) return { type: 'fork', san, p1: t[0].p.type, s1: t[0].sq, p2: t[1].p.type, s2: t[1].sq, win };
  }
  const c = new Chess(fenAfter), r = mv(c, pv[0]);
  if (r) {
    const was = pinsOn(fenAfter, me).map(p => p.sq), now = pinsOn(c.fen(), me).filter(p => !was.includes(p.sq) && p.by === r.to);
    if (now.length && !r.captured) return { type: 'pin', san, piece: now[0].piece, sq: now[0].sq, byPiece: now[0].byPiece, win };
    const sq = r.flags.includes('e') ? r.to[0] + r.from[1] : r.to, check = /[+#]/.test(r.san); // (en passant: the pawn stood beside)
    if (r.captured && takenFree(fenAfter, pv[0], me)) return { type: 'hanging', san, piece: r.captured, sq, win };
    if (r.captured && check) return { type: 'capture', san, piece: r.captured, sq, check, win };
    if (T.type === 'discovered attack') return { type: 'discovered', san, win };
    if (r.captured) return { type: 'capture', san, piece: r.captured, sq, win };
    if (/[+#]/.test(r.san)) return { type: 'check', san, win, promo: r.promotion || null }; // (a promotion is named, not told as a bare check)
  }
  const t = replyThreat(fenAfter, pv);
  if (t && t.mate) return { type: 'mateThreat', san, follow: t.follow };
  if (t) return { type: 'threat', san, follow: t.follow, piece: t.piece, sq: t.sq, win };
  return { type: 'threat', san, follow: null, piece: null, sq: null, win };
}

/* ---------- the queue of a day ---------- */
// today's row: up to RC_DAY a day while the pool has something (due items first, then new ones in the room left)
export function rcQueue({ due = 0, poolNew = 0, doneToday = 0 }) {
  const left = Math.max(0, RC_DAY - doneToday), d = Math.min(due, left);
  return { due: d, new: Math.min(poolNew, left - d) };
}
// n new items for a session: the ones he lost most by, one per game first so a session does not ask four positions of one game
export function rcPickNew(pool, n, taken = new Set()) {
  const fresh = pool.filter(x => !taken.has(x.id)), seen = new Set(), first = [], rest = [];
  for (const it of fresh) (seen.has(it.gameId) ? rest : first).push(it), seen.add(it.gameId);
  return [...first, ...rest].slice(0, Math.max(0, n));
}
