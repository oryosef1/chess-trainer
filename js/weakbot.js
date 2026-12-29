// A weak opponent of about 400 to 1100 (estimates; tools/coach_levels.mjs measures them). Pure but for `rnd`.
// It plays the way such players do: mostly a sensible move; now and then it leaves a piece to be taken, misses a one-move threat or
// takes a pawn that costs a piece; a piece left for free it takes most of the time. No move is picked evenly at random: a sensible move
// comes from the engine's near-best lines or from a short list of the most natural moves.
import { Chess } from '../lib/chess.js';
import { passFen, capturesOn, SEE_VAL } from './see.js';
import { captureNet } from './core.js';

// per level: hang = leaves something to be taken, miss = does not see the threat, free = takes a free piece, grab = takes a poisoned
// pawn, mate = sees a mate in one, own = a sensible move is his own natural one and not the engine's, window = how far (centipawns) an
// engine line may be from the best
const POINTS = [
  [400, { hang: 0.20, miss: 0.55, free: 0.68, grab: 0.45, mate: 0.60, own: 0.75, window: 320 }],
  [600, { hang: 0.12, miss: 0.38, free: 0.80, grab: 0.30, mate: 0.75, own: 0.55, window: 230 }],
  [900, { hang: 0.05, miss: 0.18, free: 0.92, grab: 0.14, mate: 0.92, own: 0.25, window: 130 }],
  [1100, { hang: 0.025, miss: 0.09, free: 0.96, grab: 0.07, mate: 0.98, own: 0.10, window: 80 }],
];
export function weakParams(level) {
  const i = POINTS.findIndex(([l]) => l >= level);
  if (i <= 0) return { ...POINTS[i < 0 ? POINTS.length - 1 : 0][1] };
  const [a, A] = POINTS[i - 1], [b, B] = POINTS[i], t = (level - a) / (b - a);
  return Object.fromEntries(Object.keys(A).map(k => [k, A[k] + (B[k] - A[k]) * t]));
}

export const uciOf = m => m.from + m.to + (m.promotion || '');
export const HUNG = 2; // points the other side wins with one capture (the retakes counted): a piece, or a piece for a pawn

// what the side to move can win by taking, best first: [{ uci, to, net }] with net >= HUNG. Only pieces are looked at (a pawn alone is
// never worth that much), and only the moves of the pieces that reach them: this runs for every move of a position, on a phone.
export function takes(c) {
  const fen = c.fen(), me = c.turn(), out = [];
  for (const row of c.board()) for (const p of row) {
    if (!p || p.color === me || p.type === 'k' || SEE_VAL[p.type] < HUNG || !c.isAttacked(p.square, me)) continue;
    for (const m of capturesOn(c, p.square)) {
      const uci = uciOf(m), net = captureNet(fen, uci);
      if (net >= HUNG) out.push({ uci, to: m.to, net });
    }
  }
  return out.sort((a, b) => b.net - a.net);
}
const mateIn1 = c => c.moves().some(s => s.endsWith('#'));

// what the side to move has at once: the pieces it can win by one capture, and a mate in one (a move, or null)
export function atOnce(fen) {
  const c = new Chess(fen);
  return { takes: takes(c), mate: c.moves({ verbose: true }).find(m => m.san.endsWith('#')) || null };
}

// every move that mates at once in this position (none for no position: the side to move is in check, js/core.js nullMoveFen)
export const matesInOne = fen => (fen ? new Chess(fen).moves({ verbose: true }).filter(m => m.san.endsWith('#')) : []);

// what move `m` of the position `fen` leaves to the other side: the most it can win by one capture, and whether it has a mate
export function leaves(fen, m) {
  const c = new Chess(fen); c.move({ from: m.from, to: m.to, promotion: m.promotion });
  const t = takes(c);
  return { loss: t.length ? t[0].net : 0, mated: mateIn1(c), stalemate: c.isStalemate() };
}

// how likely a beginner is to think of the move at all, before looking at what the other side does
function appeal(c, m, moveNo, rank) {
  let s = 0;
  if (m.captured) s += 0.6 + SEE_VAL[m.captured] * 0.35;
  if (/[+#]/.test(m.san)) s += 0.9;
  if (m.flags.includes('k') || m.flags.includes('q')) s += 1.6;
  if (m.promotion) s += m.promotion === 'q' ? 4 : -3;
  const back = m.color === 'w' ? '1' : '8';
  if ((m.piece === 'n' || m.piece === 'b') && m.from[1] === back) s += 1.3;
  if (m.piece === 'p' && 'de'.includes(m.from[0]) && '45'.includes(m.to[1])) s += 1.2;
  else if (m.piece === 'p' && moveNo <= 10) s += 'cf'.includes(m.from[0]) ? 0.1 : -0.5;
  if ((m.piece === 'n' || m.piece === 'b') && 'ah'.includes(m.to[0])) s -= 0.6;
  if (m.piece === 'k' && !m.flags.includes('k') && !m.flags.includes('q') && moveNo <= 20) s -= 1.5;
  if (m.piece === 'q' && moveNo <= 4) s -= 0.4;
  if (rank >= 0) s += 1.2 / (rank + 1);
  return s;
}

function pick(list, weight, rnd) {
  const w = list.map(weight), sum = w.reduce((a, b) => a + b, 0);
  let r = rnd() * sum;
  for (let i = 0; i < list.length; i++) { r -= w[i]; if (r <= 0) return list[i]; }
  return list[list.length - 1];
}

// the engine's lines, as values for the side to move (a mate counts above any score)
const lineValue = (l, white) => {
  const v = white ? l.v : -l.v;
  return l.t === 'm' ? (v > 0 ? 100000 - v : -100000 - v) : v;
};

// -> { uci, kind } or null when there is no move. lines: the engine's multipv lines for this position (may be empty).
// kind: 'mate' | 'take' | 'miss' | 'hang' | 'grab' | 'line' | 'own'
export function weakMove({ fen, level, lines = [], rnd = Math.random }) {
  const c = new Chess(fen), all = c.moves({ verbose: true });
  if (!all.length) return null;
  const P = weakParams(level), white = c.turn() === 'w', moveNo = c.moveNumber(), out = (m, kind) => ({ uci: uciOf(m), kind });
  if (all.length === 1) return out(all[0], 'own');
  let moves = all;
  const mates = all.filter(m => m.san.endsWith('#'));
  if (mates.length) {
    if (rnd() < P.mate || mates.length === all.length) return out(mates[0], 'mate');
    moves = all.filter(m => !m.san.endsWith('#'));
  }
  // a piece left for free: most of the time it is taken
  const free = takes(c).filter(t => t.net >= 3);
  if (free.length) {
    const taken = moves.find(m => uciOf(m) === free[0].uci);
    if (taken && rnd() < P.free) return out(taken, 'take');
    const rest = moves.filter(m => !free.some(t => t.uci === uciOf(m)));
    if (rest.length) moves = rest; // (not seen: none of them is played by chance either)
  }
  const ranked = lines.map(l => l.pv && l.pv[0]).filter(Boolean);
  const cache = new Map(), after = m => { let a = cache.get(m); if (!a) cache.set(m, a = leaves(fen, m)); return a; };
  const app = m => appeal(c, m, moveNo, ranked.indexOf(uciOf(m))) - (after(m).stalemate ? 3 : 0);
  // the four most natural of a set, the likelier the more natural
  const natural = list => {
    const top = list.map(m => [app(m), m]).sort((a, b) => b[0] - a[0]).slice(0, 4);
    return pick(top, ([s]) => Math.exp((s - top[0][0]) / 0.7), rnd)[1];
  };
  // is something of his threatened now? (with the other side to move)
  const passed = passFen(fen), p = passed ? new Chess(passed) : null;
  const threat = p ? Math.max(takes(p)[0]?.net || 0, mateIn1(p) ? 100 : 0) : 0;
  if (threat && rnd() < P.miss) { // he does not look at it: a natural move that leaves it standing
    const blind = moves.filter(m => !m.captured && (after(m).loss >= Math.min(threat, HUNG) || after(m).mated));
    if (blind.length) return out(natural(blind), 'miss');
  }
  if (rnd() < P.hang) { // a natural move that newly leaves something to be taken
    const hang = moves.filter(m => !after(m).mated && after(m).loss >= HUNG && after(m).loss > threat);
    if (hang.length) return out(natural(hang), 'hang');
  }
  if (rnd() < P.grab) {
    const bait = moves.filter(m => m.captured === 'p' && captureNet(fen, uciOf(m)) <= -HUNG);
    if (bait.length) return out(natural(bait), 'grab');
  }
  // a sensible move: the engine's near-best, or his own natural one that gives nothing away
  if (ranked.length && rnd() >= P.own) {
    const best = lineValue(lines[0], white);
    const near = lines.filter(l => best - lineValue(l, white) <= P.window && !(best > 50000 && lineValue(l, white) < 50000))
      .map(l => moves.find(m => uciOf(m) === l.pv[0])).filter(Boolean);
    if (near.length) return out(pick(near, m => 1 / (near.indexOf(m) + 1), rnd), 'line');
  }
  // (an overlooked threat is the 'miss' above: here he saw it, so a move that leaves it standing is not sensible)
  const sound = moves.filter(m => after(m).loss < HUNG && !after(m).mated);
  return out(natural(sound.length ? sound : moves.slice().sort((a, b) => after(a).loss - after(b).loss).slice(0, 4)), 'own');
}
