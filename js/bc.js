// Drill A, "Is it safe?" (docs/specs/2026-12-16-calculation.md): pure item builder (no DOM, chess.js and core.js only).
// An item is one of his moves from a stored game. The position and the engine lines are always re-read from the game.
import { Chess } from '../lib/chess.js';
import { fensOf, winFor, seeGain, uciToSan, pvToSan } from './core.js';
import { forcingMoves } from './forcing.js';

export const BC_KINDS = ['hung', 'ignored', 'tactic']; // the kinds of blunder the drill can teach (not missed, slip, endgame, deep)
export const bcId = (gameId, ply) => `bc-${gameId}-${ply}`;
const uciOf = m => m.from + m.to + (m.promotion || '');
const legalUci = (fen, u) => { try { return new Chess(fen).moves({ verbose: true }).some(m => uciOf(m) === u || (u.length === 4 && m.from + m.to === u && m.promotion === 'q')); } catch (e) { return false; } };

// What kind of move a reply is: 'check' (also mate), 'capture', or 'quiet'. null if the move is not legal there.
export function replyLabel(fen, uci) {
  try {
    const c = new Chess(fen), m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' });
    return /[+#]/.test(m.san) ? 'check' : m.captured ? 'capture' : 'quiet';
  } catch (e) { return null; }
}

// The stored reply of the opponent after his move at `ply`: { uci, pv, line } or null when the line is missing or not legal.
function storedReply(g, fens, ply) {
  const after = g.ev && g.ev[ply + 1];
  if (!after || !after.l || !after.l.length || !after.l[0].pv || !after.l[0].pv.length) return null;
  const pv = after.l[0].pv, u = pv[0];
  if (!fens[ply + 1] || !legalUci(fens[ply + 1], u)) return null;
  return { uci: u, pv, line: after.l[0] };
}

// A blunder item for event `e` of game `g`, or null. The answer is the first move of the stored line after his move.
export function blunderItem(g, e) {
  if (!e || e.sev !== 'blunder' || !BC_KINDS.includes(e.kind) || !g.ev) return null;
  const fens = fensOf(g), r = storedReply(g, fens, e.ply);
  if (!r) return null;
  const label = replyLabel(fens[e.ply + 1], r.uci);
  if (!label) return null;
  return { id: bcId(g.id, e.ply), kind: 'blunder', gameId: g.id, ply: e.ply, answer: r.uci, label, swing: e.drop, mine: e.uci, san: e.san };
}

// The reply that looks most dangerous after his move: the best-paying capture (seeGain 2 or more), else a check. null if he has neither.
export function temptingReply(fenAfter) {
  let best = null;
  for (const m of forcingMoves(fenAfter)) {
    const gain = m.capture ? seeGain(fenAfter, m.to) : 0;
    if (gain >= 2 && (!best || gain > best.gain)) best = { ...m, gain };
  }
  if (best) return best;
  const chk = forcingMoves(fenAfter).find(m => m.check);
  return chk ? { ...chk, gain: 0 } : null;
}

// A safe item for his move at `ply`: its win chance stayed within 5 points (as goodMoves judges) and the opponent had a check or a
// capture with seeGain 2 or more. Not in the first 8 plies (book moves), not in a decided game. null otherwise.
export function safeItem(g, ply) {
  if (!g.ev || ply < 8 || ply >= g.san.length || !g.ev[ply] || !g.ev[ply].l.length || !g.ev[ply + 1] || !g.ev[ply + 1].l.length) return null;
  const fens = fensOf(g), me = g.color;
  if (fens[ply].split(' ')[1] !== me) return null;
  const wb = winFor(g.ev[ply].l[0], me), wa = winFor(g.ev[ply + 1].l[0], me);
  if (wb - wa > 5 || wb > 97 || wa < 20) return null;
  const r = storedReply(g, fens, ply); if (!r) return null;
  const t = temptingReply(fens[ply + 1]); if (!t) return null;
  const c = new Chess(fens[ply + 1]); if (c.isGameOver()) return null;
  return { id: bcId(g.id, ply), kind: 'safe', gameId: g.id, ply, answer: null, label: replyLabel(fens[ply + 1], r.uci), tempt: t.uci, swing: 8, mine: g.uci[ply], san: g.san[ply] };
}

// Rebuild the item for a stored id (gameId + ply) from the game and its events. null if it no longer qualifies.
export function itemAt(g, events, ply) {
  const e = (events || []).find(x => x.ply === ply && x.sev === 'blunder');
  return e ? blunderItem(g, e) : safeItem(g, ply);
}

// All items from these games. `eventsOf(g)` -> the classified events of g. -> { blunders: [...], safes: [...] }
export function bcPool(games, eventsOf) {
  const blunders = [], safes = [];
  for (const g of games) {
    if (!g.ev || !g.ev.length) continue;
    const evs = eventsOf(g) || [], bl = new Set();
    for (const e of evs) { const it = blunderItem(g, e); if (it) { blunders.push(it); bl.add(e.ply); } else if (e.sev) bl.add(e.ply); }
    for (let p = 0; p < g.san.length; p++) { if (bl.has(p)) continue; const it = safeItem(g, p); if (it) safes.push(it); }
  }
  return { blunders, safes };
}

// Difficulty of an item as a rating, for the drill rating: a bigger swing is easier to see.
export const itemRating = it => it.kind === 'blunder' ? Math.round(1900 - Math.min(it.swing, 60) * 8) : 1500;

// What to say about an item. All facts come from the stored line; every sentence is one of a fixed set (js/i18n-he-calc.js).
export function bcFacts(g, it) {
  const fens = fensOf(g), fenAfter = fens[it.ply + 1], pv = g.ev[it.ply + 1].l[0].pv;
  const reply = pvToSan(fenAfter, pv, 6);
  const out = { reply, replySan: reply[0], label: it.label, bestSan: uciToSan(fens[it.ply], g.ev[it.ply].l[0].pv[0]), mineSan: g.san[it.ply] };
  if (it.kind === 'safe') { out.temptSan = uciToSan(fenAfter, it.tempt); out.temptLabel = replyLabel(fenAfter, it.tempt); }
  return out;
}
