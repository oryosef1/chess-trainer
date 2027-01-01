// What a shared game's link carries beside the moves (docs/specs/2027-01-01-shared-analysis.md): made from a stored game's analysis, or from what
// the analysis board has searched. js/gamelink.js packs it; js/gamepage.js shows it. Pure: no DOM, no store. The app only (the shared page never
// loads it). Everything is taken by position: `res[i]` is the engine's result for the position before move i ({ l: [line] }, a line
// { t: 'c' | 'm', v, pv }), undefined or without lines where it was never searched; the last one is the final position.
import { Chess } from '../lib/chess.js';
import { labelGame, accuracy } from './review.js';
import { fensOf, sameMove } from './core.js';

const BAD = ['inaccuracy', 'mistake', 'miss', 'blunder']; // the moves whose punishment goes along
export const ACC_COVER = 0.9; // accuracy only when at least this share of the moves have a label and both positions (the review's number is of a whole game)

// how it ended, as a code of the link (js/gamelink.js LINK_ENDS): the site's words, or a typed game's
export function endCode(g) {
  const t = (g.term || '').toLowerCase(), r = g.otb ? '' : (g.result || '').toLowerCase(); // (a typed draw is not an agreed one)
  if (/checkmate/.test(t) || r === 'checkmated') return 'checkmate';
  if (/resign/.test(t) || r === 'resigned') return 'resigned';
  if (/time/.test(t) || r === 'timeout') return 'time';
  if (/abandon/.test(t) || r === 'abandoned') return 'abandoned';
  if (/stalemate/.test(t) || r === 'stalemate') return 'stalemate';
  if (/repetition/.test(t) || r === 'repetition') return 'repetition';
  if (/agreement/.test(t) || r === 'agreed') return 'agreed';
  if (/insufficient/.test(t) || r === 'insufficient') return 'material';
  return '';
}

const first = x => (x && x.l && x.l[0]) || null;
export const analysed = g => Array.isArray(g.ev) && g.ev.some(first);
const over = fen => { const c = new Chess(fen); return c.isCheckmate() || c.isStalemate() || c.isInsufficientMaterial(); };

// the evals, best lines, reply lines and accuracy of a line of play
function fromResults({ fens, san, uci, res, labels, color = 'w', startFen = null }) {
  const N = uci.length, ev = fens.map((f, i) => { const l = first(res[i]); return l ? { t: l.t, v: l.v } : null; });
  const best = uci.map((u, i) => { const l = first(res[i]); return l && l.pv && l.pv[0] && !sameMove(l.pv[0], u) ? l.pv.slice(0, 8) : null; });
  const reply = uci.map((u, i) => { const l = first(res[i + 1]); return BAD.includes(labels[i]) && l && l.pv && l.pv[0] ? l.pv.slice(0, 8) : null; });
  let acc = null;
  const g = { san, uci, color, startFen, ev: fens.map((f, i) => (first(res[i]) ? res[i] : over(f) ? null : undefined)) };
  Object.defineProperty(g, '_fens', { value: fens, enumerable: false });
  const covered = uci.filter((u, i) => labels[i] && g.ev[i] !== undefined && g.ev[i + 1] !== undefined).length;
  if (N && covered >= N * ACC_COVER) {
    const a = accuracy(g, { labels: uci.map((u, i) => ({ label: labels[i], color: fens[i].split(' ')[1] })) });
    if (a.w != null || a.b != null) acc = { w: a.w, b: a.b };
  }
  return { ev, best, reply, acc };
}

// the side lines of a screen ([{ at, moves: [{ uci, san, fen, lab? }] }]) with what is known of each move; resOf(fen): a search result or nothing
function sideLines(vars, resOf, plies) {
  return (vars || []).filter(v => v.moves.length && v.at <= plies).map(v => ({ at: v.at,
    moves: v.moves.map(m => ({ uci: m.uci, label: m.lab ? m.lab.label : null, ev: first(resOf(m.fen)) || first(m.lab && m.lab.after) })) }));
}

// A stored game with its analysis -> { labels, ana }, or null when it has none yet. LB: the review's labels (else made from the stored analysis),
// vars: the side lines of this session, resOf(fen): the engine's result for a position a side line reached
export function gameAna(g, { LB = null, book = null, vars = [], resOf = () => null } = {}) {
  if (!analysed(g)) return null;
  const ls = LB || labelGame(g, { book }), labels = ls.map(x => (x && x.label) || null);
  const a = fromResults({ fens: fensOf(g), san: g.san, uci: g.uci, res: g.ev, labels, color: g.color, startFen: g.startFen });
  if (a.acc) { const r = accuracy(g, { labels: ls }); a.acc = { w: r.w, b: r.b }; } // (the review's own number, from the review's own labels)
  return { labels, ana: { ...a, end: endCode(g), tc: g.tc || '', clk: Array.isArray(g.clk) ? g.san.map((_, i) => (typeof g.clk[i] === 'number' ? g.clk[i] : null)) : null, vars: sideLines(vars, resOf, g.san.length) } };
}

// The analysis board: start (FEN), main [{ san, uci, fen (after it), lab? }], vars, done (FEN -> search result), and `base` when the line starts
// with a game of his ({ g, LB }): its stored analysis is used for the moves the two share, and a game handed over whole is gameAna's.
// -> { labels, ana }, or null when there is nothing to say: no position after a move searched, no label and no variation
export function boardAna({ start, main, vars = [], done = {}, base = null, book = null }) {
  if (base) {
    const g = base.g;
    if (g.uci.length === main.length && g.uci.every((u, i) => u === main[i].uci)) {
      const whole = gameAna(g, { LB: base.LB, book, vars, resOf: f => done[f] });
      if (whole) return whole;
    }
  }
  const fens = [start, ...main.map(m => m.fen)], uci = main.map(m => m.uci), san = main.map(m => m.san);
  let k = 0; const g = base && analysed(base.g) && fensOf(base.g)[0] === start ? base.g : null;
  while (g && k < uci.length && g.uci[k] === uci[k]) k++;
  const LB = k ? base.LB || labelGame(g, { book }) : null;
  const res = fens.map((f, i) => {
    if (g && i <= k && first(g.ev[i])) return g.ev[i];
    return [done[f], i < main.length && main[i].lab && main[i].lab.before, i && main[i - 1].lab && main[i - 1].lab.after].find(first) || undefined;
  });
  const labels = main.map((m, i) => (i < k && LB[i] && LB[i].label) || (m.lab && m.lab.label) || null);
  const sides = sideLines(vars, f => done[f], main.length);
  if (!res.slice(1).some(first) && !labels.some(Boolean) && !sides.length) return null; // (an eval of the start alone says nothing about the moves)
  return { labels, ana: { ...fromResults({ fens, san, uci, res, labels, startFen: start }), end: '', tc: '', clk: null, vars: sides } };
}
