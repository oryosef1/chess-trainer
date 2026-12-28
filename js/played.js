// One rule for every exercise that judges a move he played. No DOM; the engine is given (`search`, js/engine.js search).
// Right when the move is a stored answer or mates; else it is searched together with the stored best, to one depth, as the game review's
// Retry grades it (js/retry.js gradeMove: within TOL + MARGIN); a move under that still counts when he stays clearly winning after it
// (js/punwin.js winsClearly). Wrong is said only by such a search, and only its own line may say why. A search that fails or is not done
// within WAIT (the engine's start apart) is "couldn't check", never wrong.
import { Chess } from '../lib/chess.js';
import { winFor } from './core.js';
import { gradeMove, sameMove, LIMIT } from './retry.js';
import { winsClearly, matesNow, CLEAR_WIN } from './punwin.js';
import { wrongWhy } from './explain.js';

export const WAIT = LIMIT; // ms a check may take once the engine is up, at most

const moveOf = (fen, u) => { try { return new Chess(fen).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { return null; } };
export const uciOf = (fen, san) => { try { const m = new Chess(fen).move(san); return m.from + m.to + (m.promotion || ''); } catch (e) { return ''; } };

// -> { ok: true | false | null, fen, uci, named, after, bestLine, tried, best }
// accept: the stored answers (uci, the first one the best); played: the move of his game, which gets no margin and no second rule.
// named: his move is one of the stored answers. after: the line after his move (his opponent's best reply first) and bestLine: the line of
// the move it was compared with, both from the search that judged it (null when none was needed).
export async function judgePlayed({ fen, uci, accept = [], played = null, credit = '', search, depth, floor, movetime, total = WAIT }) {
  const me = fen.split(' ')[1], out = (ok, o = {}) => ({ ok, fen, uci, named: false, after: null, bestLine: null, tried: null, best: null, ...o });
  if (accept.some(a => sameMove(a, uci))) return out(true, { named: true });
  if (!moveOf(fen, uci)) return out(null);
  if (matesNow(fen, uci)) return out(true, { tried: 100, best: 100 });
  let lines = [];
  const seen = async (f, o) => { const r = await search(f, o); if (r && r.l) lines = r.l; return r; };
  seen.up = search && search.up; seen.restart = search && search.restart;
  const opt = { total: Math.min(total, WAIT) };
  if (depth) opt.depth = depth; if (floor) opt.floor = floor; if (movetime) opt.movetime = movetime;
  const g = await gradeMove({ fen, uci, me, lines: accept.length ? [{ pv: [accept[0]] }] : [], played, search: seen, ...opt });
  if (g.right == null) return out(null);
  const bestLine = lines.filter(l => l.pv && l.pv.length && !sameMove(l.pv[0], uci)).sort((a, b) => winFor(b, me) - winFor(a, me))[0] || null;
  const res = { after: g.after, bestLine, tried: g.tried, best: g.best };
  if (g.right) return out(true, res);
  const own = !!played && sameMove(played, uci), pv = [uci, ...((g.after && g.after.pv) || [])];
  const won = !own && winsClearly(fen, uci, { win: g.tried, mate: !!g.after && g.after.t === 'm' && g.tried >= CLEAR_WIN, pv, credit });
  return out(won, res);
}

// Why a move judgePlayed called wrong is wrong, in one sentence, from the search that judged it ('' for any other verdict: nothing is proved).
export function provenWhy(j) {
  if (!j || j.ok !== false || !j.after || !j.after.pv || !j.after.pv.length) return '';
  const c = new Chess(j.fen), me = c.turn(), m = c.move({ from: j.uci.slice(0, 2), to: j.uci.slice(2, 4), promotion: j.uci[4] || 'q' });
  if (c.isGameOver()) return '';
  const b = j.bestLine;
  return wrongWhy({ before: j.fen, uci: j.uci, me, san: m.san, after: c.fen(), reply: j.after, mine: b ? { b: b.pv[0], l: [b] } : null });
}

// The sentences of a good move that is not the stored one. `mine` and `theirs` are SAN.
export const PLAYED_TEXT = {
  also: (mine, theirs) => `${mine} is good too. Another good move here is ${theirs}.`,
  askLesson: mine => `${mine} is good too. Now find the move this lesson is about.`,
  askPlan: mine => `${mine} is good too. Now find the move of the plan.`,
  lessonMove: (mine, theirs) => `${mine} is good too. The move of this lesson is ${theirs}.`,
  planMove: (mine, theirs) => `${mine} is good too. The move of the plan is ${theirs}.`,
  askMate: mine => `${mine} is good too, but there is a mate here. Find it.`,
  nearWins: (mine, theirs) => `${mine} keeps a winning position. ${theirs} was even stronger.`, // (a beginner: js/level.js nearEnough)
  nearFine: (mine, theirs) => `${mine} is nearly as good. ${theirs} was a little better.`,
  unsure: "Couldn't check that move.",
};
