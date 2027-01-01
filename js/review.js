// Labels for every move, accuracy and counts (docs/specs/2026-12-16-game-review.md, lane 0). Pure: no DOM, no store.
// A label per ply from the stored analysis g.ev (ev[i] = the position before ply i), for both sides.
import { Chess } from '../lib/chess.js';
import { fensOf, winFor, seeGain, material } from './core.js';
import { posKey, fnv } from './cards.js';

// The version of the stored label counts (lab, labv on a game document): stored counts with another version are made again. Bump it with any rule change.
export const LABV = 5; // 5: a Miss leaves him no worse than before the opponent's slip and loses no material (missed()), else it is a Mistake or Blunder; 2: strict Brilliant and Great (a real sacrifice, the only good move, hard to find by the quick search; 2026-12-18); 3: "already winning" is the SECOND line's (what he has without finding the move), not the best move's; an exchange sacrifice won back within 2 plies is Great (2026-12-20); 4: a Brilliant whose stored second line is a gray 20-60% waits for the deep second line, ev.s2 (2026-12-20)
export const LABELS = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'forced', 'inaccuracy', 'mistake', 'miss', 'blunder'];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/* ---------- the book ---------- */
// A book answers has(posKey): true for a position on any line of his active trees (their registries' `known` sets) or of
// data/openings.json ({ h: "hash hash ..." }, hashes of fnv(posKey)). Both arguments are optional.
export function makeBook({ openings = null, regs = [] } = {}) {
  const hs = openings && openings.h ? new Set(openings.h.split(' ')) : null;
  return { has: key => { for (const r of regs) if (r.known.has(key)) return true; return !!hs && hs.has(fnv(key)); } };
}

/* ---------- labels ---------- */
// win% of the mover before and after a move, from the stored analysis of the position before (evB) and after (evA): evA null = game over
// (100 on mate, else 50), undefined or without lines = not analysed. -> { wb, wa } or null when the analysis is not there.
function winsOf(evB, evA, fenAfter, mover) {
  if (!evB || !evB.l.length) return null;
  let wa;
  if (evA && evA.l.length) wa = winFor(evA.l[0], mover);
  else if (evA === null) wa = new Chess(fenAfter).isCheckmate() ? 100 : 50;
  else return null;
  return { wb: winFor(evB.l[0], mover), wa };
}
// A real sacrifice (2026-12-18): along the opponent's best reply line after the move, his first reply leaves the mover down 2 or more points of
// material and the mover's next move in the line does not win it back (still down 1 or more after it; before LABV 3: 2 or more). The balance is counted against the position
// before the move, or before an exchange still going on when that was lower (`prev`: the 1 or 2 positions before it, most recent first), so
// a piece taken back late or left in an unfinished exchange is no sacrifice. (A piece offered and not taken was none either before LABV 3: see below.)
// `line` is the first line of the position after the move (null: the game is over). -> { sac: true | false | null (the line is under 2
// plies: not known until a longer line comes), deficits: [after the move, after reply 1, after his next move] }
// A piece offered and DECLINED is one too (LABV 3, `uci` given: Rh2+ with mate to follow, the king does not dare take the rook): the moved
// piece stands where the opponent wins it by capturing and would then be 2 points or more up on the balance before the move (static
// exchange, js/core.js seeGain, played with legal moves; a queen made by a promotion and taken at once is a pawn given, not a queen) and the
// engine's best reply does not take it. A piece protected by the exchange (nothing to win there) is no offer.
const balOf = (fen, me) => { const c = new Chess(fen); return material(c, me) - material(c, me === 'w' ? 'b' : 'w'); };
export function sacrifice(fen, fenAfter, line, prev = [], uci = null) {
  const me = fen.split(' ')[1], ref = Math.min(balOf(fen, me), ...prev.filter(Boolean).map(f => balOf(f, me))), c = new Chess(fenAfter);
  const deficits = [ref - (material(c, me) - material(c, me === 'w' ? 'b' : 'w'))];
  for (const u of ((line && line.pv) || []).slice(0, 2)) {
    try { c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch (e) { break; }
    deficits.push(ref - (material(c, me) - material(c, me === 'w' ? 'b' : 'w')));
    if (c.isGameOver()) break;
  }
  if (deficits.length < 3) return { sac: line && !c.isGameOver() ? null : false, deficits };
  if (deficits[1] >= 2 && deficits[2] >= 1) return { sac: true, deficits }; // (LABV 3: 1, was 2: Bxc4 dxc4 Rxf3, a bishop for two pawns, is a sacrifice; the exchange won back at once is not)
  return { sac: !!uci && deficits[1] < 2 && deficits[0] + seeGain(fenAfter, uci.slice(2, 4)) >= 2, deficits };
}
// A recapture: the move takes on the square the opponent just took on (the piece that made the capture stands there), or it takes something
// and so wins back what that capture took (the balance after it is no worse than before the opponent's capture; `prev` is the position
// before it).
export function recapture(fen, fenAfter, uci, prevCapTo, prev) {
  if (!prevCapTo) return false;
  if (uci.slice(2, 4) === prevCapTo) return true;
  const me = fen.split(' ')[1];
  return !!prev && balOf(fenAfter, me) > balOf(fen, me) && balOf(fenAfter, me) >= balOf(prev, me);
}
// Hard to find: the quick search does not choose the move. The quick search is "a glance": Stockfish 19 lite, one thread, its hash cleared,
// to QUICK_DEPTH plies (js/engine.js quickMove in the app, tools/quicklib.mjs for the seeds: the same build, so the same move). It is stored on
// the position before the move as ev.q (its move, uci) and the stored one wins; a move that needs it and has none waits for it (labelMove's `quick`).
export const QUICK_DEPTH = 4;
// Brilliant or Great (docs/specs/2026-12-16-game-review.md, labels of 2026-12-18). -> { kind: 'brilliant' (it still needs the quick search not
// to choose it), 'great' or null, great: whether it is Great when it is not Brilliant, line: true when it could be Brilliant but the line after
// it is too short to tell (retried when a longer line comes) }
//  Brilliant: the engine's move, losing under 1; the second line at least 10 worse; a real sacrifice; not decided WITHOUT the move (the second
//  line's win% <= 85: what he would have had if he had not found it; LABV 3, before it the best line's, which is the position after the sacrifice
//  itself and so ruled out every only-move sacrifice that wins or saves the game) and not lost by it (wa >= 40); and hard to find (labelMove:
//  ev.q, the quick search's move, is another move; waived when the second line is under LOSING (25%): the only move that does not lose). No second line stored (opponent moves, a short search), or one that is only a bound: no label.
//  Great (his own moves, greatOK): the only good move, well found and not obvious: the engine's move, losing under 2; the second line
//  GREAT_GAP (20) or more worse (the best line's own win% does not matter: a gap of 20 means the second line is under 80); not a check, not a
//  capture that wins material (the exchange on the square comes out ahead; en passant: the pawn that took is not lost back), not a recapture
//  (recapture()), not a check evasion with 2 legal moves or fewer. Also Great (LABV 3): an exchange sacrifice won back within 2 plies (down 2 or
//  more after the opponent's reply, level again after his next move: Rxb3 axb3 Qxa1) that is the engine's move, the second line 10 or more
//  worse and under 85: a real sacrifice for a moment, but not Brilliant, which needs the material to stay given. No quick search for Great:
//  measured on 471 games, the depth-4 test left 5.7 Greats per 100 games and depth 2 left 7.6; this rule gives 36.9.
export const GREAT_GAP = 20;
// "Hard to find" is waived when every other move loses (the second line under LOSING win%): the only move that does not lose, a sacrifice or not,
// is the find itself, even when a glance at depth 4 sees it too (Game B, 39...Bxc4: the next best is -6.0, the quick search plays Bxc4; LABV 3).
export const LOSING = 25;
// The second line, deep (LABV 3, 2026-12-20, Game B 39...Bxc4!!: Stockfish 20 plies has Bxc4 +1.7 and the next best -5.8, the stored second line of the
// quick pass said 35%). The quick pass's second line is a shallow guess, and "the only move that does not lose" rests on it, so a Brilliant whose
// stored second line is in the gray zone (S2_LO..S2_HI win%, where a deeper look can turn it either way) waits for ev.s2: the position searched
// again, deeply, its top 2 lines ({ b: the deep best move (uci), t: its first line, l: the second line }). Until it is there the move is Great or Best,
// never Brilliant (labelMove's `quick: 's2'`). A second line under S2_LO is trusted as it is.
export const S2_LO = 20, S2_HI = 60;
// ev.s2 from a search of the position with 2 lines (White's view): { b: the deep best move, t: its line, l: the second line }; null when the search
// was cancelled (no lines); throws when it had one line only.
export function s2Of(r) {
  if (!r || !r.l || !r.l.length) return null;
  if (r.l.length < 2) throw new Error('one line');
  const [a, b] = r.l;
  return { b: a.pv[0], t: { t: a.t, v: a.v }, l: { t: b.t, v: b.v, pv: b.pv.slice(0, 6) } };
}
function special({ fen, fenAfter, uci, ev, evNext, w, L, nLegal, prevCapTo, greatOK, prevFens, greatGap = GREAT_GAP }) {
  const mover = fen.split(' ')[1], top = ev.l[0], none = { kind: null, great: false, line: false };
  if (!(uci === ev.b || uci === top.pv[0]) || ev.l.length < 2 || ev.l[1].pv[0] === uci || ev.l[1].bnd || nLegal < 2) return none;
  const w2s = winFor(ev.l[1], mover), ok = () => notObvious(fen, fenAfter, uci, nLegal, prevCapTo, prevFens);
  const great = greatOK && L < 2 && w.wb - w2s >= greatGap && ok(); // (Great keeps the stored second line: the deep one is for Brilliant)
  const s2 = ev.s2 && ev.s2.l ? ev.s2 : null;
  const deepBest = !s2 || s2.b === uci; // the deep search has another move first: not the find
  const w2 = s2 && deepBest ? winFor(s2.l, mover) : w2s, gap = (s2 && deepBest && s2.t ? winFor(s2.t, mover) : w.wb) - w2; // w2: his chances without the move (the second line), the measure of "already winning"
  if (deepBest && L < 1 && gap >= 10 && w2 <= 85 && w.wa >= 40) {
    const r = sacrifice(fen, fenAfter, evNext && evNext.l.length ? evNext.l[0] : null, prevFens || [], uci), s = r.sac;
    if (s) return { kind: 'brilliant', great, line: false, free: w2 < LOSING && r.deficits[1] >= 2, ...(!s2 && w2 >= S2_LO && w2 <= S2_HI ? { wait2: true } : {}) }; // free: the quick search's test is waived (only for a sacrifice the opponent takes: a piece offered and declined, or a capture that wins material by a hair, is found by a glance and every other move losing makes it forced, not brilliant: 8.Nc3 with the deep second line at 17%); wait2: until the deep second line is there
    if (s === null) return { kind: null, great: false, line: true }; // could be Brilliant: Best until a longer line tells
    if (greatOK && r.deficits[1] >= 2 && ok()) return { kind: 'great', great: true, line: false }; // an exchange won back at once
  }
  return great ? { kind: 'great', great, line: false } : none;
}
// Not one of the obvious moves a Great leaves out: a check, a capture that wins material, a recapture, a check evasion with 2 legal moves or fewer.
function notObvious(fen, fenAfter, uci, nLegal, prevCapTo, prevFens) {
  const c = new Chess(fen);
  if (c.inCheck() && nLegal <= 2) return false;
  if (recapture(fen, fenAfter, uci, prevCapTo, prevFens && prevFens[0])) return false;
  let mv = null; try { mv = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); } catch (e) { return false; }
  if (/[+#]/.test(mv.san)) return false;
  if (mv.captured && (mv.flags.includes('e') ? seeGain(fenAfter, mv.to) < 1 : seeGain(fen, mv.to) > 0)) return false;
  return true;
}
// A Miss is a chance not taken: after the opponent's move lost 10 or more, his move gives 10 or more back and still leaves him about where he
// was before that move. A move that itself loses material (the reply's line: down after it and still down after his next move) or leaves him
// 10 or more worse than before the opponent's move is a Mistake or a Blunder, by its own loss (LABV 5).
function missed(fen, fenAfter, evNext, w, L, prevLoss) {
  if (!(L >= 10 && prevLoss != null && prevLoss >= 10) || w.wa <= w.wb - prevLoss - 10) return false;
  const d = sacrifice(fen, fenAfter, evNext && evNext.l.length ? evNext.l[0] : null).deficits;
  return !(d.length >= 3 && d[1] >= 1 && d[2] >= 1);
}
// The engine's own move: the one its search names, or the first move of its first line. It is never a Miss or worse, whatever the next position's
// search says (the two searches differ at the edges: 19.Qxf7 was the best move of one and "lost 12%" by the other). missed() is asked only for another move.
export const engineMove = (ev, uci) => !!ev && (uci === ev.b || (!!ev.l && !!ev.l[0] && uci === ev.l[0].pv[0]));
// The label of ONE move: the single rule set behind labelGame (every move of a game) and the analysis board (every move he plays there).
// { fen, fenAfter, uci } the position before, after and the move (e2e4, e7e8q); { ev, evNext } the engine's results for the position before and after
// ({ b, l: lines in White's view, q: the quick search's move } each; evNext null = game over); prevLoss = the loss of the move just before (null when there is none);
// prevCapTo = the square a piece was just taken on (null when the last move took nothing); prevFens = the 1 or 2 positions before `fen`, most recent
// first (for the sacrifice's balance); ply < 30 allows Book; greatOK = Great may be given (the games: his own moves only); greatGap = Great's
// only-move gap (GREAT_GAP). -> { label, loss, wb, wa, quick?, retry? }, or null when either position is not analysed. `quick` ('brilliant'):
// the move is Brilliant if the quick search does not choose it, and ev.q is not there yet; until it is, the move is Best. `retry: 'line'`: it may be
// Brilliant but the line after it is under 2 plies; it is Best now and is labelled again when a longer line comes (the repair of short lines).
export function labelMove({ fen, fenAfter, uci, ev, evNext, prevLoss = null, prevCapTo = null, prevFens = null, ply = 99, book = null, greatOK = false, greatGap = GREAT_GAP }) {
  const mover = fen.split(' ')[1], w = winsOf(ev, evNext, fenAfter, mover);
  if (!w) return null;
  const L = Math.max(0, w.wb - w.wa);
  const own = engineMove(ev, uci), isBest = own || L < 1;
  const c = new Chess(fen), nLegal = c.moves().length;
  let label = null, quick = null, retryLine = false;
  if (ply < 30 && L <= 5 && book && book.has(posKey(fen)) && book.has(posKey(fenAfter))) label = 'book';
  else if (nLegal === 1) label = 'forced';
  else {
    const sp = special({ fen, fenAfter, uci, ev, evNext, w, L, nLegal, prevCapTo, greatOK, prevFens, greatGap });
    // a Brilliant waits on the quick search and is Best until it comes (then Brilliant, or Great when a glance finds it and it is Great)
    if (sp.wait2) label = sp.great ? 'great' : null; // (the deep second line first: labelled again when it is there)
    else if (sp.kind === 'brilliant' && (ev.q || sp.free)) label = sp.free || ev.q !== uci ? 'brilliant' : sp.great ? 'great' : null;
    else if (sp.kind === 'great') label = 'great';
    if (!label) label = !own && missed(fen, fenAfter, evNext, w, L, prevLoss) ? 'miss' : isBest ? 'best'
      : L < 2 ? 'excellent' : L < 5 ? 'good' : L < 10 ? 'inaccuracy' : L < 20 ? 'mistake' : 'blunder';
    if (sp.wait2) quick = 's2';
    else if (sp.kind === 'brilliant' && !ev.q && !sp.free) quick = 'brilliant';
    if (sp.line) { retryLine = true; if (!ev.q) quick = 'brilliant'; }
  }
  return { label, loss: L, wb: w.wb, wa: w.wa, ...(quick ? { quick } : {}), ...(retryLine ? { retry: 'line' } : {}) };
}

// The labels' signature: the plies analysed, the deep entries and the quick searches (ev.d, ev.q). A deeper check of the game or a quick search
// changes it, so what was made from the labels is made again (js/roast.js keeps the labels by it; js/skills.js the skill facts).
export const sigOf = g => g.ev.length + ':' + g.ev.reduce((n, e) => n + (e && e.d ? 1 : 0), 0) + ':' + g.ev.reduce((n, e) => n + (e && e.q ? 1 : 0), 0) + (g.ev.some(e => e && e.s2) ? ':s' + g.ev.reduce((n, e) => n + (e && e.s2 ? 1 : 0), 0) : ''); // (the deep second lines, ev.s2: in it only when there are any, so a signature stored before them holds)
// -> one entry per ply: { ply, color, label, loss, wb, wa, san, uci } (label null when that ply is not analysed)
export function labelGame(g, opts) { const it = labelSteps(g, opts); for (;;) { const r = it.next(); if (r.done) return r.value; } }
// The same, a move at a time: pause() is awaited between moves (the background jobs; js/idle.js slicer). The same answer as labelGame.
export async function labelGameAsync(g, opts, pause) { const it = labelSteps(g, opts); for (;;) { const r = it.next(); if (r.done) return r.value; await pause(); } }
function* labelSteps(g, { book = null } = {}) {
  const fens = fensOf(g), N = g.san.length, out = [];
  for (let i = 0; i < N; i++) {
    if (i) yield;
    const mover = fens[i].split(' ')[1];
    const e = { ply: i, color: mover, label: null, loss: null, wb: null, wa: null, san: g.san[i], uci: g.uci[i] };
    out.push(e);
    const r = labelMove({ fen: fens[i], fenAfter: fens[i + 1], uci: g.uci[i], ev: g.ev[i], evNext: g.ev[i + 1], ply: i, book, greatOK: mover === g.color, prevFens: [fens[i - 1], fens[i - 2]],
      prevLoss: i > 0 ? out[i - 1].loss : null, prevCapTo: i > 0 && g.san[i - 1].includes('x') ? g.uci[i - 1].slice(2, 4) : null });
    if (r) { e.label = r.label; e.loss = r.loss; e.wb = r.wb; e.wa = r.wa; if (r.quick) e.quick = r.quick; if (r.retry) e.retry = r.retry; }
  }
  return out;
}
// The plies whose label waits on the quick search (labelMove's `quick`): the caller searches them (QUICK_DEPTH, a fresh hash), stores the move as
// g.ev[ply].q and labels the game again.
export const quickPlies = labels => labels.filter(e => e.quick).map(e => e.ply);

/* ---------- counts ---------- */
const zero = () => Object.fromEntries([...LABELS, 'blunders'].map(k => [k, 0]));
// Counts per label for his side, `opp` for the other side. `blunders` = Blunder plus Miss with a loss of 20 or more: the one number
// every screen shows as blunders. `labels` may be passed when labelGame has already run.
export function labelCounts(g, { book = null, labels = null } = {}) {
  const ls = labels || labelGame(g, { book }), me = zero(), opp = zero();
  for (const e of ls) {
    if (!e.label) continue;
    const t = e.color === g.color ? me : opp;
    t[e.label]++;
    if (e.label === 'blunder' || (e.label === 'miss' && e.loss >= 20)) t.blunders++;
  }
  return { ...me, opp };
}

/* ---------- accuracy (Lichess AccuracyPercent, modules/analyse/src/main/AccuracyPercent.scala, file last changed in lila commit 7245313a) ---------- */
// Kept after the 2026-12-18 test (tools/acc_eval.mjs on 737 of our games): a curve fitted to our games, leaving out recaptures and decided
// moves, and harsher move curves were each worse on one of: who won, the reference game, the spread of one player's accuracy.
// Lichess's fromWinPercents adds 1 to the fitted curve ("uncertainty bonus (due to imperfect analysis)") before clamping to 0..100: confirmed.
const accOf = (before, after) => after >= before ? 100 : clamp(103.1668100711649 * Math.exp(-0.04354415386753951 * (before - after)) - 3.166924740191411 + 1, 0, 100);
const stddev = xs => { const m = xs.reduce((a, b) => a + b, 0) / xs.length; return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length); };
// -> { w, b, me, opp } accuracy 0..100 per colour (null when a side has no analysed move); `labels` as for labelCounts
export function accuracy(g, { book = null, labels = null } = {}) {
  const fens = fensOf(g), N = g.san.length, ls = labels || labelGame(g, { book });
  if (!N) return { w: null, b: null, me: null, opp: null };
  const wp = [];
  for (let i = 0; i <= N; i++) {
    const e = g.ev[i];
    if (e && e.l.length) wp.push(winFor(e.l[0], 'w'));
    else if (e === null) wp.push(new Chess(fens[i]).isCheckmate() ? (fens[i].split(' ')[1] === 'w' ? 0 : 100) : 50);
    else wp.push(null);
  }
  const w = clamp(Math.floor(N / 10), 2, 8), wins = [];
  for (let k = 0; k < w - 2; k++) wins.push(wp.slice(0, w));
  for (let i = 0; i + w <= wp.length; i++) wins.push(wp.slice(i, i + w));
  const sum = { w: [0, 0, 0, 0], b: [0, 0, 0, 0] }; // weighted acc, weight, 1/acc, n
  for (let i = 0; i < N; i++) {
    const L = ls[i], win = wins[i];
    if (!L || !L.label || wp[i] == null || wp[i + 1] == null || !win || win.some(x => x == null)) continue;
    const wt = clamp(stddev(win), 0.5, 12), col = L.color;
    const a = L.label === 'book' || L.label === 'forced' ? 100 : col === 'w' ? accOf(wp[i], wp[i + 1]) : accOf(100 - wp[i], 100 - wp[i + 1]);
    const s = sum[col]; s[0] += a * wt; s[1] += wt; s[2] += 1 / Math.max(1, a); s[3]++;
  }
  const side = s => s[3] ? (s[0] / s[1] + s[3] / s[2]) / 2 : null;
  const r = { w: side(sum.w), b: side(sum.b) };
  return { ...r, me: g.color === 'w' ? r.w : r.b, opp: g.color === 'w' ? r.b : r.w };
}

/* ---------- only moves (the review summary, 2026-12-18) ---------- */
// His positions where the engine's best move was clearly better than its second (by KEY_GAP win% or more, from the stored lines; Book and Forced
// left out), and how many of them he found: the engine's move, or one that lost under 2. -> { found, of }
export const KEY_GAP = 10;
export function keyMovesFound(g, labels) {
  let of = 0, found = 0;
  for (const e of labels) {
    if (e.color !== g.color || !e.label || e.label === 'book' || e.label === 'forced') continue;
    const ev = g.ev[e.ply]; if (!ev || !ev.l || ev.l.length < 2) continue;
    if (winFor(ev.l[0], e.color) - winFor(ev.l[1], e.color) < KEY_GAP) continue;
    of++; if (g.uci[e.ply] === ev.b || g.uci[e.ply] === ev.l[0].pv[0] || e.loss < 2) found++;
  }
  return { found, of };
}

/* ---------- opening name ---------- */
// chess.com's slug ("Sicilian-Defense-Dragon-Variation-3...cxd4-4.Qxd4") made readable: the words before the first move number.
export function readableEco(eco) {
  if (!eco) return '';
  const words = String(eco).split(/[-\s]+/), out = [];
  for (const wd of words) { if (/^\d+\.{1,3}/.test(wd)) break; out.push(wd); }
  return out.join(' ').replace(/\s+/g, ' ').trim();
}
// g.eco readable, or Lichess's name of the opening (g.opening, "Sicilian Defense: Alapin Variation", written the same way: "Sicilian Defense Alapin
// Variation"); for a game without either, the last named position of data/openings.json the game passes through ('' when none).
export const readableLi = name => String(name || '').replace(/[:,]/g, ' ').replace(/\s+/g, ' ').trim();
export function openingName(g, openings = null) {
  const r = readableEco(g.eco) || readableLi(g.opening);
  if (r) return r;
  if (!openings || !openings.n) return '';
  let name = '';
  for (const f of fensOf(g).slice(0, 41)) { const n = openings.n[fnv(posKey(f))]; if (n) name = n.replace(/^[A-E]\d\d /, ''); }
  return name;
}

/* ---------- the review screen (lane R): pure helpers ---------- */
export const OWN_BAD = ['mistake', 'miss', 'blunder'];
// The labels shown in the summary table, in order, and how each looks (a glyph in a coloured circle; the app's CSS draws it).
export const TABLE = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder'];
export const LABEL_SYM = { brilliant: '!!', great: '!', best: '★', excellent: '✓', good: '+', book: 'B', forced: '→', inaccuracy: '?!', mistake: '?', miss: '×', blunder: '??' };
export const LABEL_COLOR = { brilliant: '#1baca6', great: '#5c8bb0', best: '#7aa33f', excellent: '#8bbf4f', good: '#98a58f', book: '#a88865', forced: '#98a58f', inaccuracy: '#e0b13a', mistake: '#e58f2a', miss: '#e06c4d', blunder: '#ca3431' };
// The lost band of the review (UX review 2026-12-17): under 30% winning chances (about -2.3 pawns) the game is lost in practice.
// A Miss there is the noise of a lost game, not a moment to fix: his chances before his move, or before the opponent's slip he missed
// (what his own move before had left him), were under it. Such a Miss is left out of the key moments, the mistakes to fix and what "reviewed" needs.
// Not when he stood at least level (CHANCE_W) just before his own move: the opponent's slip had handed him the game, and letting it go is the
// moment the game was decided, however bad things looked a move earlier.
export const LOST_W = 30, CHANCE_W = 50;
// The one rule for "nothing left to play for" (the key moments, the mistakes to fix, the slow puzzles): `w` is the win % of the side to move.
export const alreadyLost = w => w < LOST_W;
export function lostMiss(e, labels) {
  if (!e || e.label !== 'miss' || e.wb == null || e.wb >= CHANCE_W) return false;
  const prev = labels[e.ply - 1], pre = prev && prev.wb != null ? 100 - prev.wb : 100;
  return alreadyLost(Math.min(e.wb, pre));
}
// Where the review stops him by itself (Next mistake, Next key moment, "Retry a mistake", Fix my mistakes, what "reviewed" waits for): his
// Mistakes, Misses and Blunders, never an inaccuracy, and not where the game was already lost before his move (under STOP_LOST_W). The rest
// keeps its label and can be opened by hand.
export const STOP_LOST_W = 20;
export const stopsAt = e => !!e && OWN_BAD.includes(e.label) && !(e.wb < STOP_LOST_W);
const ownBad = (g, labels, e) => !!e.label && e.color === g.color && OWN_BAD.includes(e.label) && !lostMiss(e, labels);
// His key moments: his own Mistakes, Misses and Blunders (less the Misses of a lost game) plus his Great and Brilliant moves, in move order.
export const keyMoments = (g, labels) => labels.filter(e => e.label && e.color === g.color && (ownBad(g, labels, e) || e.label === 'great' || e.label === 'brilliant'));
// The plies of his own Mistakes, Misses and Blunders that matter (the Misses of a lost game left out).
export const mistakePlies = (g, labels) => labels.filter(e => ownBad(g, labels, e)).map(e => e.ply);
// Those of them the review takes him to by itself (his retry moments too: a Retry of an inaccuracy, or in a lost position, is his own tap).
export const stopPlies = (g, labels) => labels.filter(e => ownBad(g, labels, e) && stopsAt(e)).map(e => e.ply);
// The summary's order of the key moments: his `n` biggest drops first (the largest first), then the rest in move order. -> { top, rest }
export function keyOrder(g, labels, n = 3) {
  const km = keyMoments(g, labels), top = km.filter(e => OWN_BAD.includes(e.label)).sort((a, b) => b.loss - a.loss || a.ply - b.ply).slice(0, n);
  return { top, rest: km.filter(e => !top.includes(e)) };
}
// "Fix my mistakes" in a lost game: his 1 or 2 biggest drops, the largest first, retried before the step-through.
// Only a position with the engine's line counts (the arrow after his try needs it).
export const fixMoments = (g, labels, n = 2) => keyOrder(g, labels, Infinity).top.filter(e => stopsAt(e) && g.ev && g.ev[e.ply] && g.ev[e.ply].l && g.ev[e.ply].l.length).slice(0, n);
// Reviewed (R3): every one of the plies the review stops at (stopPlies) shown (rev.seen), or, for a game with none, the summary opened (rev.sum).
// -> { need: plies, seen: how many of them, done }. Checked again after a re-label, with the new labels.
export function reviewState(g, labels, rev) {
  const need = stopPlies(g, labels), seen = new Set((rev && rev.seen) || []);
  const k = need.filter(p => seen.has(p)).length;
  // km: the key moments were answered (js/keyrev.js); the earlier rule (every mistake seen, or the summary of a game with none) still counts
  return { need, seen: k, done: !!(rev && rev.km) || (need.length ? k === need.length : !!(rev && rev.sum)) };
}
// White's win% at every position 0..N (a position that is not analysed repeats the one before it; the start is 50).
export function graphPoints(g) {
  const fens = fensOf(g), N = g.san.length, out = [];
  for (let i = 0; i <= N; i++) {
    const e = g.ev[i];
    if (e && e.l.length) out.push(winFor(e.l[0], 'w'));
    else if (e === null) out.push(new Chess(fens[i]).isCheckmate() ? (fens[i].split(' ')[1] === 'w' ? 0 : 100) : 50);
    else out.push(i ? out[i - 1] : 50);
  }
  return out;
}
// The eval of the position after `i` plies, White's point of view: { text: '+1.4' | '-0.7' | 'M3' | '-M3' | '1-0', w: white win% }.
export function evShow(g, i) {
  const e = g.ev[i];
  if (e && e.l.length) {
    const l = e.l[0], w = winFor(l, 'w');
    return { w, text: l.t === 'm' ? `${l.v < 0 ? '-' : ''}M${Math.abs(l.v)}` : `${l.v > 0 ? '+' : ''}${(l.v / 100).toFixed(1)}` };
  }
  if (e === null) { const c = new Chess(fensOf(g)[i]); if (c.isCheckmate()) return c.turn() === 'w' ? { w: 0, text: '0-1' } : { w: 100, text: '1-0' }; return { w: 50, text: '0.0' }; }
  return null;
}
// "The price of 1...d5" (docs/specs/2026-12-16-your-book.md, part C): his Black games of the last `days` days, those that begin 1.e4 d5 against the others.
// `score(g)` is 1, 0.5 or 0. -> { n, p, n2, p2 } (percentages of points) or null under 10 games with 1.e4 d5 (or with no other Black game).
export function priceOfD5(games, score, now = Date.now(), days = 60) {
  const mine = games.filter(g => g.color === 'b' && now - g.end * 1000 < days * 86400000);
  const d5 = mine.filter(g => g.san[0] === 'e4' && g.san[1] === 'd5'), rest = mine.filter(g => !(g.san[0] === 'e4' && g.san[1] === 'd5'));
  if (d5.length < 10 || !rest.length) return null;
  const pct = xs => Math.round(100 * xs.reduce((a, g) => a + score(g), 0) / xs.length);
  return { n: d5.length, p: pct(d5), n2: rest.length, p2: pct(rest) };
}
