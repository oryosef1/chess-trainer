// What the coach says about a move tried on the analysis board (or in a line of the game review) and about the threat after it.
// Pure: engine lines in, sentences out (no DOM, no engine). Mate goes before everything else; what cannot be shown on the board is left unsaid.
import { Chess } from '../lib/chess.js';
import { classifyGame, uciToSan, nullMoveFen, winFor, captureNet, pvLoss, sameMove } from './core.js';
import { explain, explainBetter, mateWords } from './explain.js';
import { winningWords } from './truth.js';
import { looseOf, looseFree } from './conv.js';
import { T as CT } from './convtext.js';
import { T as RT } from './reviewtext.js';

const GOOD = ['best', 'excellent', 'good'], SET = { brilliant: () => RT.brilliantLine, great: () => RT.greatLine, book: () => RT.bookLine, forced: () => RT.forcedLine };

// The coach's lines under "<san> is a <label>". `before`, `after`: the searches of the positions before and after the move (after: null when the
// game is over); label, loss, wb, wa, best: js/review.js labelMove's. `mine`: the mover is the side the board is seen from; the other side's
// move is never told as "you". `top`: say so when the move was the engine's first. -> { lines (a line may be a list of sentences), warn }
export function moveWords({ fenBefore, fenAfter, uci, san, before, after, label, loss, wb, wa, best, mine = true, top = false }) {
  const mover = fenBefore.split(' ')[1], bestSan = uciToSan(fenBefore, best), differs = !sameMove(best, uci);
  const bad = !GOOD.includes(label) && !SET[label], over = new Chess(fenAfter).isGameOver();
  const mate = mateWords({ fenBefore, fenAfter, uci, me: mover, best: before.l[0], reply: after && after.l[0], bad });
  let lines = [], warn = bad && label !== 'inaccuracy';
  if (mate) {
    lines = [mate.allows || mate.misses];
    // ("Best was Qxf7#." under "misses checkmate: Qxf7#." would say it twice)
    if (differs && (mate.allows || mate.n > 1)) lines.push(RT.bestWas(bestSan));
  } else if (SET[label]) lines = [SET[label]()];
  else if (!bad) lines = differs ? [RT.altLine(label, bestSan)] : top ? [RT.topLine] : [];
  else {
    if (differs) lines = [RT.bestWas(bestSan)];
    if (after && loss >= 8 && !(wb > 97 && wa > 90)) {
      if (!mine) { // as the game review tells the other side's move: a piece it left loose, else your answer
        const ans = after.l[0].pv[0], lo = ans && label !== 'inaccuracy' ? looseOf(fenAfter, uci, ans) : null;
        if (lo) lines.push((looseFree(lo) ? CT.looseLine : CT.looseLineHalf)(lo.piece, lo.square, lo.san, lo.net));
        else if (ans && label !== 'inaccuracy') lines.push(RT.yourBest(uciToSan(fenAfter, ans)));
      } else {
        const mini = { startFen: fenBefore, color: mover, san: [san], uci: [uci], clk: [], tc: '0', ev: [before, { b: after.l[0].pv[0], l: [after.l[0]] }] };
        const ev = classifyGame(mini).events[0], x = ev ? explain(mini, ev) : null;
        if (x) {
          // (three lines fit here: of a swap, the moves and how it ends, never its first half)
          const ls = []; x.lines.forEach((l, i) => { if (/not counted against you/.test(l) || (x.swap && /^(You win \d+ points? of material|He wins \d+ points? back|He takes nothing back)\b/.test(l))) return; if (x.storyAt != null && i >= x.storyAt && i < x.storyAt + x.storyLen) { if (i === x.storyAt) ls.push(x.lines.slice(i, i + x.storyLen)); } else ls.push(l); });
          const named = ls.slice(0, 2).some(l => [].concat(l).some(t => t.includes(bestSan)));
          lines = named ? ls : [...lines, ...ls];
        } else if (differs) {
          const bw = explainBetter({ fenBefore, best, betterLine: before.l[0].pv, betterEval: before.l[0], me: mover, afterBadLine: after.l[0], punishFirst: after.l[0].pv[0], punishSan: uciToSan(fenAfter, after.l[0].pv[0]), fenAfterBad: fenAfter });
          if (bw.length) lines.push(bw);
        }
      }
    }
  }
  lines = lines.slice(0, 3);
  if (over) lines.push(new Chess(fenAfter).isCheckmate() ? RT.mateLine : RT.drawLine);
  return { lines, warn };
}

// Does the quiet move just made in `c` threaten something on the board? Left unanswered, the next move mates or takes material it could not take
// before (`nf`: the position before it); a check must leave that after every way out. A move that only improves a position is no threat.
const winners = (fen) => { const c = new Chess(fen); return c.moves({ verbose: true }).filter(x => x.san.endsWith('#') || ((x.captured || x.promotion === 'q') && captureNet(fen, x.from + x.to + (x.promotion || '')) >= 1)); };
function bites(c, nf) {
  if (c.inCheck()) return c.moves().every(e => { const d = new Chess(c.fen()); d.move(e); return winners(d.fen()).length > 0; });
  const next = nullMoveFen(c.fen()); if (!next) return false;
  const had = new Set(winners(nf).map(x => x.from + x.to));
  return winners(next).some(x => !had.has(x.from + x.to));
}

// What the side that just moved (`mover`) now threatens, or ''. `after`: the search of the position; `line`: the first line of the same position
// with the turn passed back (core.js nullMoveFen). Nothing is said when the side to move mates or wins more at once, or when the threat wins
// nothing on the board.
export function threatWords({ fenAfter, mover, after, line }) {
  const c = new Chess(fenAfter), reply = after && after.l[0], other = mover === 'w' ? 'b' : 'w';
  if (!reply || !line || !line.pv || !line.pv[0] || c.isGameOver()) return '';
  if (c.moves().some(m => m.endsWith('#')) || (reply.t === 'm' && reply.v !== 0 && (reply.v > 0) === (other === 'w'))) return '';
  const nf = nullMoveFen(fenAfter), t = line.pv[0];
  if (!nf || winFor(line, mover) - winFor(reply, mover) < 12) return '';
  const then = new Chess(nf);
  let m = null; try { m = then.move({ from: t.slice(0, 2), to: t.slice(2, 4), promotion: t[4] || 'q' }); } catch (e) { return ''; }
  const mating = m.san.endsWith('#'), mateComes = line.t === 'm' && (line.v > 0) === (mover === 'w');
  if (!mating && !mateComes) {
    const worth = m.captured ? captureNet(nf, t) : m.promotion ? 8 : pvLoss(nf, line.pv, other, 4).loss; // (a quiet threat must pay by the move after it)
    if (worth < 1 || (!m.captured && !m.promotion && (worth < 2 || !bites(then, nf)))) return '';
    const now = reply.pv[0] ? Math.max(captureNet(fenAfter, reply.pv[0]), pvLoss(fenAfter, reply.pv, mover).loss) : 0; // what the side to move wins at once
    if (now >= 3 && now >= worth) return '';
    if (now >= 1 && reply.pv[0].slice(2, 4) === t.slice(0, 2)) return ''; // (the piece that would carry it out is taken first)
  }
  const tail = mating ? '' : mateComes ? ', with mate coming' : m.captured ? winningWords(nf, t) : '';
  return `Threat: ${mover === 'w' ? 'White' : 'Black'} now threatens ${m.san}${tail}.`;
}
