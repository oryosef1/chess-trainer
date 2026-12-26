// "Punish his mistake": a winning move is never refused, and a right answer is told what it does. Pure: no DOM, no store (the engine is given,
// to judgeWin). Used by js/conv.js (which moments are questions) and the drill's screen (js/app.js punAsk).
// The rule: a move outside the accepted set (js/conv.js judgeMove) still counts when he stays clearly winning after it (CLEAR_WIN or more) AND
// it mates or really wins material on the board, and it is not the move he played in the game.
import { Chess } from '../lib/chess.js';
import { fensOf, winFor, takenOf } from './core.js';
import { settledTrade, settle, wonWords } from './trade.js';
import { winsSurely, punSay, betterFact } from './facts.js';
import { gradeMove, sameMove } from './retry.js';
import { memo } from './memo.js';

export const CLEAR_WIN = 80;
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const SHOWS = 5;   // the win has to be there after his third move: what only comes later is not this move's doing
const SURE = 5;    // a line this long can show by itself what is won; a shorter one is proved by playing every answer (js/facts.js winsSurely)

const move = (c, u) => { try { return c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { return null; } };
const played = (fen, pv, max = 10) => { const c = new Chess(fen), line = []; for (const u of (pv || []).slice(0, max)) { if (!move(c, u)) break; line.push(u); } return line; };
export const matesNow = (fen, uci) => { const c = new Chess(fen); return !!move(c, uci) && c.isCheckmate(); };
const sanOf = (fen, uci) => { const m = move(new Chess(fen), uci); return m ? m.san : uci; };

// What the side to move at `fen` really wins along `pv`: the captures played out, after his third move and at the end of the line, the smaller
// of the two. `credit`: the piece the opponent took with the move just before (taking it back wins nothing). -> { n, trade, line } or null
export function realGain(fen, pv, credit = '') {
  const line = played(fen, pv); if (!line.length) return null;
  const him = fen.split(' ')[1] === 'w' ? 'b' : 'w';
  const soon = settledTrade(fen, line, him, Math.min(SHOWS, line.length), credit), end = settledTrade(fen, line, him, line.length, credit);
  const t = end.net < soon.net ? end : soon;
  if (t.net < 1) return null;
  if (line.length < SURE && !winsSurely(fen, line[0], t.net + (VAL[credit] || 0), line)) return null;
  return { n: t.net, trade: t, line };
}

// Does `uci` pass the rule's two tests? value: the engine's line value after it ({ t, v }), or win: his win chance after it; pv: the line from
// `fen`, its first move uci.
export function winsClearly(fen, uci, { win, mate = false, pv, credit = '' }) {
  if (matesNow(fen, uci)) return true;
  if (!(win >= CLEAR_WIN)) return false;
  return mate || !!realGain(fen, pv && pv.length ? pv : [uci], credit);
}

const creditAt = (g, fens, ply) => (ply > 0 ? takenOf(fens[ply - 1], g.uci[ply - 1]) : '') || '';
export const creditFor = (g, ply) => creditAt(g, fensOf(g), ply);
const own = memo((fen, uci, reply, t, v, me, credit) => {
  const value = t ? { t, v } : null, win = value ? winFor(value, me) : 0;
  return winsClearly(fen, uci, { win, mate: !!value && value.t === 'm', pv: [uci, ...(reply ? reply.split(' ') : [])], credit });
});
// Would the move he played in the game pass the rule itself? Then there is nothing to ask at this moment. From the stored line after it.
export function mineWinsToo(g, ply) {
  const fens = fensOf(g), a = g.ev[ply + 1] && g.ev[ply + 1].l && g.ev[ply + 1].l[0];
  return own(fens[ply], g.uci[ply], a && a.pv ? a.pv.join(' ') : '', a ? a.t : '', a ? a.v : 0, g.color, creditAt(g, fens, ply));
}

// Is it worth asking the engine about a move the stored lines do not accept? Not for the move of the game, and not when even the best move of
// the position is not clearly winning, or the lines already say this one is not.
export function mayWin(rec, fen, uci, mine) {
  if (sameMove(uci, mine)) return false;
  if (matesNow(fen, uci)) return true;
  if (!(rec.top >= CLEAR_WIN)) return false;
  const l = rec.lines.find(x => sameMove(x.uci, uci));
  return !l || l.win >= CLEAR_WIN;
}
// The rule on a move the player tried. -> { ok, win, gap, pv } ; gap: how much his chance is below the best move's, pv: a line from `fen` for the
// sentence about it. A stored move whose win is proved on the board needs no search. Else a quick search of it and the best move together, as
// the review's Retry grades (js/retry.js gradeMove); ok false when the rule fails; unchecked: the engine could not say (the screen asks again).
export async function judgeWin({ rec, fen, uci, me, mine, credit = '', search, ...depth }) {
  const no = { ok: false, win: null, gap: null, pv: null };
  if (!mayWin(rec, fen, uci, mine)) return no;
  if (matesNow(fen, uci)) return { ok: true, win: 100, gap: 0, pv: [uci] };
  const listed = rec.lines.find(x => sameMove(x.uci, uci));
  if (listed && winsClearly(fen, uci, { win: listed.win, pv: [uci], credit })) return { ok: true, win: listed.win, gap: rec.top - listed.win, pv: [uci] };
  const gr = await gradeMove({ fen, uci, me, lines: rec.lines.map(l => ({ pv: l.pv && l.pv.length ? l.pv : [l.uci] })), search, ...depth });
  if (gr.right == null) return { ...no, unchecked: true }; // (not a wrong move: nobody looked)
  if (!gr.after) return no;
  const win = listed ? listed.win : gr.tried, pv = [uci, ...(gr.after.pv || [])]; // (a listed move's stored value was searched far deeper)
  const ok = winsClearly(fen, uci, { win, mate: gr.after.t === 'm' && win >= CLEAR_WIN, pv, credit });
  return { ok, win, gap: listed ? rec.top - listed.win : gr.best - gr.tried, pv };
}

// What is won, when it can be named: { piece, square } for one piece taken for nothing, else { words }. null when nothing is proved.
const WORDS = new Set(['a queen', 'a rook', 'a piece', 'a pawn', 'two pawns', 'the exchange', 'a rook\'s worth of material', 'a queen\'s worth of material']);
export function wonFact(fen, pv, credit = '') {
  const g = realGain(fen, pv, credit); if (!g || g.trade.promo) return null;
  const { m, h } = settle(g.trade), count = s => Object.values(s).reduce((a, n) => a + n, 0);
  if (count(m) === 1 && !count(h)) {
    // follow his pieces from where they stand now to the capture: the sentence names the square the piece is on in this position
    const want = Object.keys(m).find(k => m[k]), c = new Chess(fen), me = c.turn(), from = {};
    let took = false;
    for (let i = 0; i < Math.min(SHOWS, g.line.length); i++) {
      const u = g.line[i], mv = move(c, u);
      if (mv.color !== me) { if (mv.captured) break; from[mv.to] = from[mv.from] || mv.from; delete from[mv.from]; continue; }
      if (!mv.captured) continue;
      took = mv.captured === want && !mv.flags.includes('e') ? from[mv.to] || mv.to : false;
      break;
    }
    const p = took && new Chess(fen).get(took);
    if (p && p.type === want && p.color !== me) return { piece: want, square: took };
  }
  const words = wonWords(g.trade).replace(/^the exchange \(.*\)$/, 'the exchange');
  return WORDS.has(words) ? { words } : null;
}

// The one sentence about a right answer: mate, what he left loose (`loose`: the item's, `looseSay`: its sentence), what the move wins, else
// what it does on the board (js/facts.js punSay). null when nothing can be proved. T: js/convtext.js T
export function rightFact(T, fen, uci, { pv = null, credit = '', loose = null, looseSay = '' } = {}) {
  const san = sanOf(fen, uci);
  if (matesNow(fen, uci)) return T.isMate(san);
  if (loose && sameMove(uci, loose.uci)) return looseSay;
  const line = pv && pv.length && sameMove(pv[0], uci) ? pv : [uci];
  const w = wonFact(fen, line, credit);
  if (w) return w.piece ? T.winsPiece(san, w.piece, w.square) : T.winsWhat(san, w.words);
  const P = punSay(T, fen, { loose: null }, line, null);
  return P.told ? P.lead : null;
}

// A right punishment with nothing for rightFact to say still says how: `W` (punSay of the stored best line, when `uci` is that move) ends
// in a line that wins or mates, else what the move does on the board. '' when neither can be shown: then only "X punishes it."
export const howSay = (fen, uci, W, isBest) => (isBest && W.how) || betterFact(fen, uci);
