// Drill A, "Is it safe?" (docs/specs/2026-12-16-calculation.md): pure item builder (no DOM, chess.js and core.js only).
// An item is one of his moves from a stored game. The position and the engine lines are always re-read from the game.
import { Chess } from '../lib/chess.js';
import { fensOf, winFor, seeGain, uciToSan, pvToSan, pvLoss, creditOf, takenOf } from './core.js';
import { tradeOf, wonWords, amountWords } from './trade.js';
import { forcingMoves } from './forcing.js';

export const BC_KINDS = ['hung', 'ignored', 'tactic']; // the kinds of blunder the drill can teach (not missed, slip, endgame, deep)
export const bcId = (gameId, ply) => `bc-${gameId}-${ply}`;
const legalUci = (fen, u) => { try { new Chess(fen).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); return true; } catch (e) { return false; } };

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
// It is never the engine's top reply (`skip`, from-to) and never a recapture on the square his move went to (`toSq`): those are not temptations.
export function temptingReply(fenAfter, { skip = null, toSq = null } = {}) {
  const all = forcingMoves(fenAfter).filter(m => m.from + m.to !== skip && !(m.capture && m.to === toSq));
  let best = null;
  for (const m of all) {
    const gain = m.capture ? seeGain(fenAfter, m.to) : 0;
    if (gain >= 2 && (!best || gain > best.gain)) best = { ...m, gain };
  }
  if (best) return best;
  const chk = all.find(m => m.check);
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
  const t = temptingReply(fens[ply + 1], { skip: r.uci.slice(0, 4), toSq: g.uci[ply].slice(2, 4) }); if (!t) return null;
  return { id: bcId(g.id, ply), kind: 'safe', gameId: g.id, ply, answer: null, label: replyLabel(fens[ply + 1], r.uci), tempt: t.uci, swing: 8, mine: g.uci[ply], san: g.san[ply] };
}

// Rebuild the item for a stored id (gameId + ply) from the game and its events. null if it no longer qualifies.
export function itemAt(g, events, ply) {
  const e = (events || []).find(x => x.ply === ply && x.sev === 'blunder');
  return e ? blunderItem(g, e) : safeItem(g, ply);
}

// The blunder items of these games (fast). `eventsOf(g)` -> the classified events of g.
export function blunderPool(games, eventsOf) {
  const out = [];
  for (const g of games) { if (!g.ev || !g.ev.length) continue; for (const e of eventsOf(g) || []) { const it = blunderItem(g, e); if (it) out.push(it); } }
  return out;
}
// His moves that may make a safe item (cheap test: the win chance stayed, and a stored line exists). Whether he had a real temptation
// is decided by safeItem, which is slower (it lists the opponent's moves), so a session tests candidates one by one.
export function safeCandidates(games, eventsOf) {
  const out = [];
  for (const g of games) {
    if (!g.ev || !g.ev.length) continue;
    const skip = new Set((eventsOf(g) || []).filter(e => e.sev).map(e => e.ply)), me = g.color;
    for (let ply = 8; ply < g.san.length; ply++) {
      if (skip.has(ply) || (ply % 2 === 0) !== (me === 'w') && !g.startFen) continue;
      const b = g.ev[ply], a = g.ev[ply + 1];
      if (!b || !a || !b.l.length || !a.l.length || !a.l[0].pv || !a.l[0].pv.length) continue;
      const wb = winFor(b.l[0], me), wa = winFor(a.l[0], me);
      if (wb - wa <= 5 && wb <= 97 && wa >= 20) out.push({ g, ply });
    }
  }
  return out;
}
// All items from these games, exact (tests and tools; the app uses the two functions above and tests safe candidates lazily).
export function bcPool(games, eventsOf) {
  return { blunders: blunderPool(games, eventsOf), safes: safeCandidates(games, eventsOf).map(c => safeItem(c.g, c.ply)).filter(Boolean) };
}

// Difficulty of an item as a rating, for the drill rating: a bigger swing is easier to see.
export const itemRating = it => it.kind === 'blunder' && Number.isFinite(it.swing) ? Math.round(1900 - Math.min(it.swing, 60) * 8) : 1500;

// What to say about an item. All facts come from the stored line; every sentence is one of a fixed set (js/i18n-he-calc.js).
export function bcFacts(g, it) {
  const fens = fensOf(g), fenAfter = fens[it.ply + 1], pv = g.ev[it.ply + 1].l[0].pv;
  const reply = pvToSan(fenAfter, pv, 6);
  const out = { reply, replySan: reply[0], label: it.label, bestSan: uciToSan(fens[it.ply], g.ev[it.ply].l[0].pv[0]), mineSan: g.san[it.ply] };
  if (it.kind === 'safe') { out.temptSan = uciToSan(fenAfter, it.tempt); out.temptLabel = replyLabel(fenAfter, it.tempt); }
  return out;
}

// Elo-style update of the drill rating; mult 1.5 for saying "safe" on a blunder (costs more than missing the reply).
export function drillRate(rating, games, itemR, ok, mult = 1) {
  const k = (games < 30 ? 40 : 20) * mult, exp = 1 / (1 + 10 ** ((itemR - rating) / 400));
  return Math.round(rating + k * ((ok ? 1 : 0) - exp));
}

// What the stored line says his best reply leads to, for a blunder item: { mate: true } | { loss: n (material in pawns, 1 or more), words } | null.
// Nothing is claimed when the line shows neither. `words` names a trade ("a knight for a pawn", js/trade.js), never a bare net count.
export function bcConsequence(g, it) {
  const fens = fensOf(g), line = g.ev[it.ply + 1].l[0], me = g.color;
  if (line.t === 'm' && (line.v < 0) === (me === 'w')) return { mate: true };
  const loss = pvLoss(fens[it.ply + 1], line.pv, me, 6, creditOf(fens[it.ply], g.uci[it.ply])).loss; // his own capture counted, as explain.js does
  return loss >= 1 ? { loss, words: wonWords(tradeOf(fens[it.ply + 1], line.pv, me, 6, takenOf(fens[it.ply], g.uci[it.ply]))) || amountWords(loss) } : null;
}
export { amountWords };

// Is the tempting reply clearly worse for him than his best (10 win-chance points or more) according to a stored line?
// -> { answer (uci), winAfter (my chances, 0-100) } or null (then the app asks the engine).
export function temptStored(g, it) {
  const ev = g.ev[it.ply + 1], me = g.color, best = winFor(ev.l[0], me);
  for (const l of ev.l.slice(1)) {
    if (!l.pv || l.pv.length < 2 || l.pv[0].slice(0, 4) !== it.tempt.slice(0, 4)) continue;
    const w = winFor(l, me);
    if (w - best >= 10) return { answer: l.pv[1], winAfter: w };
  }
  return null;
}

// A bc item the swap change retired (its event is now a miscount or a trade: drill C teaches it). No progress is copied.
export const bcActive = d => !(d && d.retired);
// The deck items of drill A to retire, once: those whose event is now miscount or trade. -> [item]. clsOf(gameId) -> the stored classification.
export function bcToRetire(deckItems, clsOf) {
  const out = [];
  for (const d of deckItems) {
    if (d.kind !== 'bc' || d.retired) continue;
    const c = clsOf(d.gameId), e = c && (c.events || []).find(x => x.ply === d.ply);
    if (e && (e.kind === 'miscount' || e.kind === 'trade')) out.push(d);
  }
  return out;
}
