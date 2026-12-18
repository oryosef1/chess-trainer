// Count the swap (docs/specs/2026-12-16-safe-captures.md): the exchange on one square, played with legal moves. Pure, chess.js only.
// At every step the side to move takes with its cheapest legal capturing piece (king last), so a pinned piece only takes along its pin
// line and an x-ray piece joins once the piece in front of it has taken. Then the sequence is settled backwards: either side may stop.
import { Chess } from '../lib/chess.js';
import { memo } from './memo.js';

export const SEE_VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }; // the king is worth 0 here: it is always the last capturer
const ORDER = { p: 1, n: 2, b: 3, r: 4, q: 5, k: 6 };
const byCheapest = (a, b) => ORDER[a.piece] - ORDER[b.piece] || (a.from < b.from ? -1 : a.from > b.from ? 1 : 0);
export const moveUci = m => m.from + m.to + (m.promotion || '');

// the legal moves of the side to move that take something on `sq`: the moves of the pieces that attack it (the same moves, in the same order,
// as every legal move filtered; chess.js makes a Move, with its SAN and FENs, only for those)
export const capturesOn = (c, sq) => { const out = []; for (const from of c.attackers(sq, c.turn())) for (const m of c.moves({ square: from, verbose: true })) if (m.to === sq && m.captured) out.push(m); return out; };

// Same position with the other side to move; null when that is not possible (the side to move is in check).
export function passFen(fen) {
  try { if (new Chess(fen).inCheck()) return null; } catch (e) { return null; }
  const p = fen.split(' '); p[1] = p[1] === 'w' ? 'b' : 'w'; p[3] = '-';
  const f = p.join(' ');
  try { return new Chess(f).inCheck() ? null : f; } catch (e) { return null; }
}

// Play the exchange on `sq` from the start move `first` (verbose, legal in c). Returns the raw run, or null when it has a promotion capture.
function run(c, first, sq, att0) {
  const seq = [], taken = [], pins = [], xrays = []; let played = 0, step = 0, move = first, caps = capturesOn(c, sq);
  const note = () => { // pins of the side to move: a piece that attacks the square but has no legal capture (not when in check: then the check is the reason)
    if (c.inCheck()) return;
    const legal = new Set(caps.map(m => m.from));
    for (const from of c.attackers(sq, c.turn())) {
      const p = c.get(from);
      if (p.type !== 'k' && !legal.has(from)) pins.push({ side: p.color, piece: p.type, from, step });
    }
  };
  if (first.promotion) return null;
  note();
  for (;;) {
    const mover = c.get(move.from), side = move.color;
    const mv = c.move({ from: move.from, to: move.to });
    played++;
    seq.push({ side, piece: mover.type, from: move.from, to: sq, takes: move.captured, san: mv.san, check: /[+#]/.test(mv.san) });
    taken.push(SEE_VAL[move.captured]);
    if (step >= 1 && !(att0[side] || []).includes(move.from)) xrays.push({ side, piece: mover.type, from: move.from, step });
    step++;
    caps = capturesOn(c, sq);
    note();
    if (!caps.length) break;
    if (caps.some(m => m.promotion)) { for (let i = 0; i < played; i++) c.undo(); return null; }
    move = caps.slice().sort(byCheapest)[0];
  }
  for (let i = 0; i < played; i++) c.undo();
  return { seq, taken, pins, xrays };
}
// Settle backwards, each side may stop: v[k] = max(0, taken[k] - v[k+1]). net is for the side that made the first capture.
function settle(taken) {
  const n = taken.length, v = new Array(n + 1).fill(0);
  for (let k = n - 1; k >= 1; k--) v[k] = Math.max(0, taken[k] - v[k + 1]);
  let stopAt = n; for (let k = 1; k < n; k++) if (v[k] === 0) { stopAt = k; break; }
  return { net: taken[0] - v[1], stopAt };
}
const attackersAt = (c, sq) => ({ w: c.attackers(sq, 'w'), b: c.attackers(sq, 'b') });

// Every legal first capture on `sq` for the side to move: [{ move, net }], plus whether one of them could not be valued.
function starts(c, sq, att0) {
  const out = []; let skipped = false;
  for (const m of capturesOn(c, sq).sort(byCheapest)) {
    if (m.promotion || m.flags.includes('e')) { skipped = true; continue; }
    const r = run(c, m, sq, att0); if (!r) { skipped = true; continue; }
    out.push({ move: m, uci: moveUci(m), run: r, ...settle(r.taken) });
  }
  return { list: out, skipped };
}

// swapOf(fen, uci): the exchange on the target square of his capture `uci`. null when it is not a capture, or when a case is skipped
// (a promotion, en passant, or a first capture that gives check).
function swapOf0(fen, uci) {
  let c; try { c = new Chess(fen); } catch (e) { return null; }
  const sq = uci.slice(2, 4);
  const first = c.moves({ square: uci.slice(0, 2), verbose: true }).find(m => m.from + m.to === uci.slice(0, 4) && (m.promotion || '') === (uci[4] || '') );
  if (!first || !first.captured || first.promotion || first.flags.includes('e') || /[+#]/.test(first.san)) return null;
  const att0 = attackersAt(c, sq), S = starts(c, sq, att0);
  const mine = S.list.find(s => s.uci === uci); if (!mine) return null;
  let best = S.list[0]; for (const s of S.list) if (s.net > best.net) best = s;
  const r = mine.run;
  return {
    seq: r.seq, net: mine.net, stopAt: mine.stopAt, naive: r.taken[0], taken: r.taken,
    bestStart: { uci: best.uci, net: best.net },
    flags: { xray: r.xrays.length > 0, pin: r.pins.length > 0, check: r.seq.some((s, i) => i > 0 && s.check) },
    detail: { xrays: r.xrays, pins: r.pins },
  };
}

// pure in (fen, uci): kept (js/memo.js), as Today, the drills' pools and the threat pass ask the same swaps again and again
export const swapOf = memo(swapOf0, { id: 'swapOf' });

// The best a side can win by starting a capture on `sq` (what seeGain in core.js asks): the attacker is the side that does not own the
// piece on `sq`. null when a case cannot be valued (the owner is in check and cannot pass, a promotion capture, a king on the square).
function seeGainSwap0(fen, sq) {
  let c; try { c = new Chess(fen); } catch (e) { return null; }
  const target = c.get(sq); if (!target) return 0;
  if (target.type === 'k') return null;
  const attacker = target.color === 'w' ? 'b' : 'w';
  if (c.turn() !== attacker) { const f = passFen(fen); if (!f) return null; c = new Chess(f); }
  const S = starts(c, sq, attackersAt(c, sq));
  if (S.skipped) return null;
  return S.list.reduce((a, s) => Math.max(a, s.net), 0);
}

export const seeGainSwap = memo(seeGainSwap0, { id: 'seeGainSwap' });

// The answer of the side to move (the app, in the play-out) after a capture on `sq`: its best start if that wins something,
// else it stops. -> { uci, san, net } to take, { stop: true } when taking again loses (or wins nothing), { none: true } when it has no capture.
export function replyOn(fen, sq) {
  let c; try { c = new Chess(fen); } catch (e) { return { none: true }; }
  const S = starts(c, sq, attackersAt(c, sq));
  if (!S.list.length) return { none: true };
  let best = S.list[0]; for (const s of S.list) if (s.net > best.net) best = s;
  return best.net > 0 ? { uci: best.uci, san: best.move.san, net: best.net } : { stop: true };
}
