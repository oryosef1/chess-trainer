// The game review's Retry: is the move he tried good enough? No DOM; the engine is given (gradeMove's `search`).
// Right when his move is within 5 win % of the best line, the same rule as goodMoves (js/core.js) (MARGIN more from a search of this grading),
// with both values from one search:
// the stored lines when they hold his move, else one search of his move and the best one together to the same depth (js/engine.js
// retryDepth()). A move that mates is right; a stalemate counts as a draw (50 %). A failed search is "couldn't check", never wrong.
import { winFor, sameMove } from './core.js';

export const TOL = 5;
// Every search of one grading ends this long after it began, with the engine up. A slow engine is not an error: a shorter limit (3 and 4 s until
// 2026-12-27) refused good tries on a busy computer. Past a few seconds the screen offers to show the move (js/bscreen.js slowCheck).
export const LIMIT = 15000;
// A grade from a search here gets 2 more (stored lines, searched far deeper, do not): a wrong "Not this" on a good move is worse than letting a
// slightly weak one pass. Measured 2026-12-24 on every legal move of 47 review moments (30 games of the backup; 834 searched moves: 98 good,
// within 5 of the best by native Stockfish depth 18, 590 real mistakes, 10 or more below), good moves refused / real mistakes accepted:
//   margin          +0       +2       +3       +4       +5       +7
//   full d16      14 / 0    0 / 0    0 / 2    0 / 7   0 / 16   0 / 57
//   small d14     17 / 3   4 / 16   3 / 19   3 / 30   1 / 49   0 / 94
//   small d16     17 / 0    3 / 4    2 / 9   0 / 21   0 / 38   0 / 88
// So 2, and the small engine searches to 16 (js/engine.js retryDepth). A second, deeper look at the border cases only did worse (3-4 / 6).
export const MARGIN = 2;
export { sameMove };

// A move not good enough that is still clearly better than the one he played in the game is not called wrong and costs no try ("Better than e5, but
// there is a stronger move.": the full review's Retry and the key moments, one rule). Clearly: by more than TOL + MARGIN win %, what a search can
// be off. The game move's value is the higher of its stored line's and the best line's after it (next), so the sentence holds by either.
export function closer({ right, tried }, { uci, played, me, lines = [], next = null }) {
  if (right !== false || tried == null || !played || sameMove(uci, played)) return false;
  const had = hadOf({ played, me, lines, next });
  return had != null && tried - had > TOL + MARGIN;
}

// A move that REPAIRS the mistake is right too: it loses under REPAIR_LOSS win % against the best and wins back at least REPAIR_SHARE of what
// the move of the game lost (+3.3 where he played -0.8 and +4.5 was there is the move found, not "a stronger move"). The loss of the tried move
// is taken inside the grade's own search (best - tried), the game move's loss inside the stored analysis (the best line minus its value, as
// closer() takes it). Two exceptions stay "Closer": on an only move (the second stored line has a worse result than the best, or there is no
// second line) a tried move whose result is worse too (win to draw, draw to loss); and a forced mate given up where the position is not clearly
// winning without it, which REPAIR_LOSS already covers (a mate counts 97 %, so what is within 10 of it is winning).
export const REPAIR_LOSS = 10, REPAIR_SHARE = 0.7;
export const WON_AT = 70, LOST_AT = 30; // a result by win %: won (2), drawn (1), lost (0)
export const resultOf = w => (w >= WON_AT ? 2 : w <= LOST_AT ? 0 : 1);
// What a puzzle says to a move that is not bad by itself (`tried`, its win %, 40 or more) and not the solution's (`best`). A move that
// gives a won game away is told so; neither sentence names the solution.
export function notBestSay(san, best, tried) {
  if (best >= 75 && tried < 60) return `With ${san} the win is gone: after it the game is about level.`;
  return best - tried >= 15 ? `${san} is not bad, but there is something much stronger.` : `${san} is not bad, but there is a stronger move.`;
}
// the game move's value: the higher of its stored line's and the best line's after it (next); null when neither is stored
function hadOf({ played, me, lines = [], next = null }) {
  const had = [lines.find(l => l && l.pv && sameMove(l.pv[0], played)), next].filter(Boolean);
  return had.length ? Math.max(...had.map(l => winFor(l, me))) : null;
}
export function repairs({ tried, best }, { uci, played, me, lines = [], next = null }) {
  if (tried == null || best == null || !played || sameMove(uci, played) || !lines[0]) return false;
  const had = hadOf({ played, me, lines, next }); if (had == null) return false;
  const top = winFor(lines[0], me), loss = Math.max(0, best - tried), was = top - had;
  if (!(loss < REPAIR_LOSS && was > 0 && loss <= (1 - REPAIR_SHARE) * was + 1e-9)) return false;
  const only = !lines[1] || resultOf(winFor(lines[1], me)) < resultOf(top);
  return !(only && resultOf(tried) < resultOf(best));
}

// A move clearly better than the one of the game (closer) that also KEEPS what the best move keeps is right too, and the stronger one is named
// ("Good. Nh5 is stronger."). The result by the win % the app counts one with (WON_AT / LOST_AT, repairs' only-move rule): where the best wins,
// his move still wins (+3.2 where +5.1 was there); where the best is level, his is not lost and under REPAIR_LOSS from it. A win given back to
// level, or level to lost, is not kept. Nor is a move KEEP_LOSS or more under the best, winning or not: a forced mate (97) traded for a win of
// 74 % is not "Good"; a slower mate, or a move still completely winning, is under it.
export const KEEP_LOSS = 15;
export function keeps({ tried, best }) {
  if (tried == null || best == null) return false;
  const was = resultOf(best);
  return was === 2 ? resultOf(tried) === 2 && best - tried < KEEP_LOSS : was === 1 && resultOf(tried) >= 1 && best - tried < REPAIR_LOSS;
}
// right although it is not within TOL of the best: it repairs the mistake, or it is clearly better than it and keeps the result
export const goodEnough = (r, judged) => repairs(r, judged) || (keeps(r) && closer(r, judged));

// -> { right: true | false | null (not known: search, or the search failed), tried, best, after, from }
// Both values of a comparison always come from one search, so they are at the same depth (the Retry review, 2026-12-18):
// lines: the stored lines of the position (one search, best first): his move's value when they hold it, and both lines reach `floor`
// (their depth, dp; a line without one counts as 0); pair: the lines of the search of his move and the best one together (multipv 2,
// searchmoves, one depth); end: 'mate' | 'draw' | null after his move.
// after: the line after his move (its first move is his opponent's best reply), for the board's arrow and the sentence why.
export function gradeTry({ uci, me, lines = [], pair = null, end = null, floor = 0, tol = TOL }) {
  let tried = null, best = null, after = null, from = null;
  const s = lines.find(l => l && l.pv && sameMove(l.pv[0], uci)), deep = l => !!l && (l.dp || 0) >= floor; // (a stored value counts at the floor or deeper)
  if (end === 'mate') { tried = 100; best = 100; from = 'end'; }
  else if (end === 'draw') { if (deep(lines[0])) { tried = 50; best = Math.max(50, winFor(lines[0], me)); from = 'end'; } } // (else: searched)
  else if (s && deep(lines[0]) && deep(s)) { tried = winFor(s, me); best = winFor(lines[0], me); after = { ...s, pv: s.pv.slice(1) }; from = 'stored'; }
  else if (pair && pair.length) {
    const t = pair.find(l => l && l.pv && sameMove(l.pv[0], uci)), b = pair.find(l => l && l.pv && !sameMove(l.pv[0], uci));
    if (t && b) { tried = winFor(t, me); best = winFor(b, me); after = { ...t, pv: t.pv.slice(1) }; from = 'search'; }
  }
  if (tried == null) return { right: null, tried: null, best: null, after: null, from: null };
  return { right: Math.max(best, tried) - tried <= tol, tried, best: Math.max(best, tried), after, from };
}

// The whole grading: the stored lines when they hold his move at the floor or deeper, else one search of his move and the best one together
// (the stored best; or, when nothing is stored or the stored best is his move itself, the best of a first search of the position), to
// `depth` within `movetime` ms, and again to `floor` when that came back shallower. A result still shallower than `floor` is no grade.
// Every search ends by `total` ms after `start` (his tap): past it, "couldn't check". search(fen, opts) is the engine's (js/engine.js
// search). A search that fails, comes back empty or too shallow, or not in time gives right: null ("couldn't check"), never "wrong".
// The app's own search (js/engine.js grading) has up() and restart(): with up() the time counts from when the engine is up (its start is not
// part of the check), and a search that failed (threw, or answered with no lines) is checked once more on an engine started afresh.
export async function gradeMove({ fen, uci, me, lines = [], end = null, search, depth = 14, floor = 12, movetime = 1500, total = LIMIT, start = null, played = null, tol: rule = null }) {
  // a grade from this search allows MARGIN on top of the rule; never for the move he played in the game (it is asked about because it was weak).
  // rule: the caller's own tolerance, taken as it is (an opening move from memory, js/openfair.js)
  const tol = rule != null ? rule : TOL + (played && sameMove(uci, played) ? 0 : MARGIN);
  const g0 = gradeTry({ uci, me, lines, end, floor });
  if (g0.right != null) return { ...g0, depth: Math.min(...[lines[0], ...lines.filter(l => l.pv && sameMove(l.pv[0], uci))].filter(Boolean).map(l => l.dp || 0)) };
  let deadline = 0; const left = () => deadline - Date.now();
  const no = (why, d = 0) => ({ right: null, tried: null, best: null, after: null, from: null, depth: d, error: why });
  let failed = false; // the engine itself: worth one more try (a slow or shallow search is not)
  const lost = r => { failed = !r.gone; return r.gone ? 'dropped' : 'no lines'; }; // (gone: the screen dropped the check)
  const dOf = x => (x && x.l && x.l.length ? Math.min(...x.l.map(l => l.dp || 0)) : 0);
  // one search, answered by the deadline (null when not): the engine's own search may go on, within the movetime it was given
  const timed = p => new Promise((res, rej) => { const t = setTimeout(() => res(null), Math.max(0, left())); p.then(v => { clearTimeout(t); res(v); }, e => { clearTimeout(t); rej(e); }); });
  // to `depth` (at most movetime), again to `floor` with the time left when shallower; n lines needed. -> the result, or a reason
  const deepRun = async (o, n) => {
    if (left() < 50) return 'no time left';
    let r = await timed(search(fen, { ...o, depth, movetime: Math.round(Math.min(movetime, left())) }));
    if (!r) return 'no time left'; if (!r.l || r.l.length < n) return lost(r);
    if (dOf(r) < floor) {
      if (left() < 50) return `depth ${dOf(r)} below ${floor}, no time left`;
      r = await timed(search(fen, { ...o, depth: floor, movetime: Math.round(left()) }));
      if (!r) return 'no time left'; if (!r.l || r.l.length < n) return lost(r);
      if (dOf(r) < floor) return `depth ${dOf(r)} below ${floor}`;
    }
    return r;
  };
  const look = async () => {
    let best = lines.length && lines[0].pv && lines[0].pv[0] ? lines[0].pv[0] : null;
    if (!best || sameMove(best, uci)) { // the best move first (nothing stored, or his move is the stored best, too shallow), then his move against it
      const r0 = await deepRun({ multipv: 3 }, 1);
      if (typeof r0 === 'string') return no(r0);
      const g1 = gradeTry({ uci, me, lines: r0.l, end, floor, tol }); if (g1.right != null) return { ...g1, from: 'search', depth: dOf(r0) };
      best = r0.l[0].pv[0];
      if (sameMove(best, uci)) return no('his move is the best, too shallow', dOf(r0));
    }
    const r = await deepRun({ multipv: 2, only: [best, uci] }, 2);
    if (typeof r === 'string') return no(r);
    const gr = gradeTry({ uci, me, pair: r.l, tol });
    return gr.right == null ? no('his move not in the search', dOf(r)) : { ...gr, depth: dOf(r) };
  };
  const once = async () => {
    failed = false;
    try {
      if (search.up) await search.up();
      deadline = (search.up || start == null ? Date.now() : start) + total;
      return await look();
    } catch (e) { failed = !(e && (e.gone || e.silent)); return no(String(e && e.message || e)); } // (silent: js/engine.js has run it again on a fresh engine already)
  };
  const out = await once();
  if (out.right != null || !failed || !search.restart) return out;
  search.restart();
  return once();
}

// A move about to be called right although it is not the best and loses nearly as much as the rule allows is looked at once more, deeper:
// the first search (depth 16) can be too generous there (measured 2026-12-26, README "A narrow yes": the deeper pair took back 5 of the 11
// it was asked about; 3 to 6 s of waiting). The rule is the same
// one with the deeper values; a deeper search that fails, is late or stays shallow changes nothing.
export const CONFIRM_LOSS = TOL, CONFIRM = { depth: 22, floor: 18, movetime: 6000, spare: 4000 };
export const doubtful = (r, { uci, lines = [] }) => !!r && r.tried != null && r.best != null && r.best - r.tried > CONFIRM_LOSS
  && !!(lines[0] && lines[0].pv && lines[0].pv[0]) && !sameMove(lines[0].pv[0], uci);
// r: a grade of gradeTry / gradeMove; judged: { uci, played, me, lines, next }. -> r, or the same as wrong with the deeper values
export async function confirmRight(r, { fen, search, end = null, ...judged }) {
  const right = !!r && (r.right === true || (r.right === false && goodEnough(r, judged)));
  if (!right || end === 'mate' || !doubtful(r, judged)) return r;
  const { uci, me, lines, played } = judged, { depth, floor, movetime, spare } = CONFIRM;
  let x = null, late = null;
  try {
    x = await Promise.race([search(fen, { multipv: 2, only: [lines[0].pv[0], uci], depth, movetime, front: true }),
      new Promise(res => { late = setTimeout(() => res(null), movetime + spare); })]);
  } catch (e) { x = null; } finally { clearTimeout(late); }
  if (!x || !x.l || x.l.length < 2 || Math.min(...x.l.map(l => l.dp || 0)) < floor) return r;
  const deeper = gradeTry({ uci, me, pair: x.l, tol: TOL + (played && sameMove(uci, played) ? 0 : MARGIN) });
  if (deeper.right !== false || goodEnough(deeper, judged)) return r;
  return { ...r, right: false, better: false, tried: deeper.tried, best: deeper.best, after: deeper.after, from: 'search', confirmed: true };
}

// his retry moments (js/review.js stopPlies): the next one after ply p (null at the end)
export const nextPly = (plies, p) => { const n = plies.find(x => x > p); return n == null ? null : n; };
// the one to go to from the move shown (cur moves played): the first at or after it, else the last before it
export const nearestPly = (plies, cur) => { const at = plies.find(x => x >= cur - 1); return at != null ? at : plies.length ? plies[plies.length - 1] : null; };
