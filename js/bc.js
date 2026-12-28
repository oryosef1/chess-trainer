// Drill A, "Is it safe?" (docs/specs/2026-12-16-calculation.md): pure item builder (no DOM, no store).
// An item is one of his moves from a stored game (the position and the engine lines are always re-read from the game),
// or the first move of a Lichess puzzle (an unsafe item, `puzzleItem` below: the puzzle row holds the position and the refutation).
// What the drill and the lesson say after his reply (bcRows) is told by js/explain.js (narrate, visibleLoss) in the sentences of js/bctext.js.
import { Chess } from '../lib/chess.js';
import { fensOf, winFor, seeGain, uciToSan, pvToSan, pvLoss, creditOf, takenOf, sameMove, goodMoves } from './core.js';
import { tradeOf, wonWords, amountWords } from './trade.js';
import { forcingMoves } from './forcing.js';
import { memo } from './memo.js';
import { tellLoss, visibleLoss, cpDropOf, giveBackLines } from './explain.js';
import { T } from './bctext.js';

export const BC_KINDS = ['hung', 'ignored', 'tactic']; // the kinds of blunder the drill can teach (not missed, slip, endgame, deep)
export const bcId = (gameId, ply) => `bc-${gameId}-${ply}`;
const legalUci = memo((fen, u) => { try { new Chess(fen).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); return true; } catch (e) { return false; } }, { id: 'legalUci' }); // (kept: js/memo.js)

// What kind of move a reply is: 'check' (also mate), 'capture', or 'quiet'. null if the move is not legal there.
export const replyLabel = memo((fen, uci) => { // (kept: js/memo.js; pure in fen, uci)
  try {
    const c = new Chess(fen), m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' });
    return /[+#]/.test(m.san) ? 'check' : m.captured ? 'capture' : 'quiet';
  } catch (e) { return null; }
}, { id: 'replyLabel' });

// The stored reply of the opponent after his move at `ply`: { uci, pv, line } or null when the line is missing or not legal.
function storedReply(g, fens, ply) {
  const after = g.ev && g.ev[ply + 1];
  if (!after || !after.l || !after.l.length || !after.l[0].pv || !after.l[0].pv.length) return null;
  const pv = after.l[0].pv, u = pv[0];
  if (!fens[ply + 1] || !legalUci(fens[ply + 1], u)) return null;
  return { uci: u, pv, line: after.l[0] };
}

// An unsafe item is a question only where he still had something to lose: under UNSAFE_FROM before his move the drill does not offer it
// (blunderItem itself still builds it: who owns the moment, and what the review says of it, do not change).
export const UNSAFE_FROM = 30;
const offered = e => !(e.wb < UNSAFE_FROM);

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

// A safe item for his move at `ply`: its win chance stayed within 5 points (as goodMoves judges) and the opponent had a capture that
// looks tempting (seeGain 2 or more, or a capture that checks; a check that takes nothing is no temptation). Not in the first 8 plies (book moves), not in a decided game. null otherwise.
export function safeItem(g, ply) {
  if (!g.ev || ply < 8 || ply >= g.san.length || !g.ev[ply] || !g.ev[ply].l.length || !g.ev[ply + 1] || !g.ev[ply + 1].l.length) return null;
  const fens = fensOf(g), me = g.color;
  if (fens[ply].split(' ')[1] !== me) return null;
  const wb = winFor(g.ev[ply].l[0], me), wa = winFor(g.ev[ply + 1].l[0], me);
  if (wb - wa > 5 || wb > 97 || wa < 20) return null;
  const r = storedReply(g, fens, ply); if (!r) return null;
  const t = temptingReply(fens[ply + 1], { skip: r.uci.slice(0, 4), toSq: g.uci[ply].slice(2, 4) }); if (!t || !t.capture) return null;
  return { id: bcId(g.id, ply), kind: 'safe', gameId: g.id, ply, answer: null, label: replyLabel(fens[ply + 1], r.uci), tempt: t.uci, swing: 8, mine: g.uci[ply], san: g.san[ply] };
}

// What a safe item says to a reply he played. "Safe" means his move cost nothing against the best one, not that no reply takes
// anything: in a bad position replies still hurt, so the sentence says only what the two evaluations show.
export function safeWrongText(g, it) {
  const before = winFor(g.ev[it.ply].l[0], g.color), after = winFor(g.ev[it.ply + 1].l[0], g.color);
  return before <= 35 && after <= 40 ? T.safeWorse : T.safeWrong;
}

// Rebuild the item for a stored id (gameId + ply) from the game and its events. null if it no longer qualifies.
export function itemAt(g, events, ply) {
  const e = (events || []).find(x => x.ply === ply && x.sev === 'blunder');
  return e ? (offered(e) ? blunderItem(g, e) : null) : safeItem(g, ply);
}

// The blunder items of these games (fast). `eventsOf(g)` -> the classified events of g.
export function blunderPool(games, eventsOf) {
  const out = [];
  for (const g of games) { if (!g.ev || !g.ev.length) continue; for (const e of eventsOf(g) || []) { const it = offered(e) && blunderItem(g, e); if (it) out.push(it); } }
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
export const itemRating = it => it.src === 'pz' && Number.isFinite(it.rating) ? it.rating : it.kind === 'blunder' && Number.isFinite(it.swing) ? Math.round(1900 - Math.min(it.swing, 60) * 8) : 1500;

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
// Nothing is claimed when the line shows neither. `words` names the pieces ("a rook", "a knight for a pawn", js/trade.js), never a bare net
// count. A loss he sees at the end of the captures counts even when the line gives it back later (explain.js visibleLoss), as the coach says.
export function bcConsequence(g, it) {
  const fens = fensOf(g), line = g.ev[it.ply + 1].l[0], me = g.color, cr = takenOf(fens[it.ply], g.uci[it.ply]), fen = fens[it.ply + 1];
  if (line.t === 'm' && (line.v < 0) === (me === 'w')) return { mate: true };
  const loss6 = pvLoss(fen, line.pv, me, 6, creditOf(fens[it.ply], g.uci[it.ply])).loss; // his own capture counted, as explain.js does
  const vis = visibleLoss(fen, line.pv, me, cr, bcDrop(g, it), loss6);
  // "In the end he wins ___": the end of the line, so a visible loss he gives some of back later is told by what stays (explain.js giveBackLines)
  if (vis && vis.final < vis.loss) { const w = wonWords(vis.full); return w ? { loss: vis.final, words: w } : null; }
  const loss = vis ? vis.loss : loss6;
  return loss >= 1 ? { loss, words: wonWords(vis ? vis.trade : tradeOf(fen, line.pv, me, 6, cr)) || 'material' } : null;
}
export { amountWords };
// What his move cost in the evaluation, in centipawns (the confirmation of a loss he can see at once): null for a puzzle item.
const bcDrop = (g, it) => (g && g.ev[it.ply] && g.ev[it.ply + 1] ? cpDropOf(g.ev[it.ply].l[0], g.ev[it.ply + 1].l[0], g.color) : null);

// The refutation in words (js/explain.js narrate through tellLoss): each capture named, a capture he gets back at once told as the trade it is,
// and the closing words naming what he wins over the real line ("In the end he wins a rook and a pawn."); after a mate the "he wins" line
// is left out. -> { lines, end (the last ply told) }
export function bcStory(fenAfter, pv, me, credit = '', cpDrop = null) {
  const N = tellLoss(fenAfter, pv, me, credit, cpDrop), mated = N.lines.some(l => /is checkmate\.$/.test(l));
  // a visible loss he gives some of back later: what he gives back and where the line ends (explain.js giveBackLines)
  return { lines: [...N.lines.filter(l => !(mated && /^In the end (he wins|you get only)/.test(l))), ...(mated ? [] : giveBackLines(N.vis))], end: N.end };
}
// What drill A and the lesson say once his best reply is known (a game item with its game `g`, or a puzzle item with g null): the kind of
// reply, the story of the refutation (bcStory), what it wins when the story did not say it (the consequence), and the line as moves
// (2026-12-17: "His reply Qxc5 is a capture. In the end he wins a rook's worth of material." was hard to understand).
// -> { rows, end, moves (the line's moves the board steps through), mate (the reply leads to a forced mate) }
export function bcRows(g, it) {
  const pz = !g, fens = pz ? null : fensOf(g), me = pz ? it.color : g.color, fenAfter = pz ? it.fenAfter : fens[it.ply + 1];
  const pv = pz ? it.line : g.ev[it.ply + 1].l[0].pv, credit = pz ? takenOf(it.fen, it.mine) : takenOf(fens[it.ply], g.uci[it.ply]);
  const F = pz ? pzFacts(it) : bcFacts(g, it), S = bcStory(fenAfter, pv, me, credit, bcDrop(g, it)), c = pz ? pzConsequence(it) : bcConsequence(g, it);
  // a line that ends in mate says so, never what material falls on the way (28.Rff7 c1=R+ Rf1 Rxf1#)
  const lines = c && c.mate ? S.lines.filter(l => !/^In the end (he wins|you get only)/.test(l)) : S.lines, rows = [T.replyIs(F.replySan, F.label), ...lines];
  if (c && !lines.some(l => /checkmate\.$|^In the end (he wins|you get only)/.test(l))) rows.push(c.mate ? T.leadsMate : T.wins(c.words));
  const moves = lineMoves(fenAfter, pv);
  if (moves.length > 1) rows.push(T.lineIs(moves.join(' ')));
  return { rows, end: S.end, moves, mate: !!(c && c.mate) };
}
// The rows of drill A's answer, under a sentence that already names his reply (`san`): the row that names it again is left out when the story's
// step tells the capture or the check itself, else only its kind is said.
export function bcUnder(rows, san, label) {
  const told = label !== 'quiet' && rows.some((t, i) => i && t.startsWith(`${san} `) && /takes your|gives check|is checkmate/.test(t));
  return told ? rows.slice(1) : [T.itIs(label), ...rows.slice(1)];
}
// The one sentence said before "Show me" after a missed unsafe move: it is about the move that was asked about. The story's first step that
// points at the board (`says`) is that sentence when it is his reply's own step. When the point only shows later in the line, the moves
// before it are said first ("After c3 Kd4 c2:", "c1=Q+ gives check." alone read as a claim about c3); past 5 moves, or for a bare check,
// the closing words are said instead. A forced mate is named, never the check or capture on the way to it. -> the sentence in parts (each is translated on its own), [] for none. `R`: bcRows.
export function bcLead(R, says) {
  const body = R.rows.slice(1, R.moves.length > 1 ? -1 : undefined), t = body.find(says);
  if (R.mate && R.moves.length > 1) return [T.leadsMate];
  if (!t) return [];
  const here = body.indexOf('Here is what happens:'), k = body.indexOf(t) - here - 1;
  if (here < 0 || !R.moves[k] || !t.startsWith(`${R.moves[k]} `)) return [t];
  const closing = body.find(x => /^In the end he wins/.test(x) && says(x));
  if (closing && t === `${R.moves[k]} gives check.`) return [closing]; // (a bare check says nothing the move's "+" does not)
  if (k === 0) return [t];
  if (k > 5) return closing ? [closing] : [];
  return [T.after(R.moves.slice(0, k).join(' ')), t];
}
// The line's moves (SAN) up to its last capture or promotion in the first 16 plies, 6 at least: the moves the closing words count, so the
// line he steps through on the board ends where "In the end he wins ..." is true.
function lineMoves(fen, pv) {
  const c = new Chess(fen); let last = -1;
  for (let i = 0; i < Math.min(16, pv.length); i++) {
    let m; try { m = c.move({ from: pv[i].slice(0, 2), to: pv[i].slice(2, 4), promotion: pv[i][4] || 'q' }); } catch (e) { break; }
    if (m.captured || m.promotion) last = i;
  }
  return pvToSan(fen, pv, Math.max(6, last + 1));
}

// The line stepped on the board under a card is the one the card tells. A safe move with a tempting reply tells that reply and the answer to
// it, so those two are stepped; every other card tells his best reply, so his best line is (`R`: bcRows, whose words count its moves).
export const bcShownLine = (it, tv, pv, R) => (it.kind === 'safe' && tv ? [it.tempt, tv.answer] : pv.slice(0, R ? R.moves.length : 6));

// Is the tempting reply clearly worse for him than his best (10 win-chance points or more) according to a stored line?
// -> { answer (uci), winAfter (my chances, 0-100) } or null (then the app asks the engine).
export function temptStored(g, it) {
  const ev = g.ev[it.ply + 1], me = g.color, best = winFor(ev.l[0], me);
  for (const l of ev.l.slice(1)) {
    if (!l.pv || l.pv.length < 2 || !sameMove(l.pv[0], it.tempt)) continue;
    const w = winFor(l, me);
    if (w - best >= 10) return { answer: l.pv[1], winAfter: w };
  }
  return null;
}

/* ---- Drill A items from Lichess puzzles (data/puzzles*.json, CC0; learning review 2026-12-17) ----
   A puzzle's FEN is the position before the opponent's move moves[0]; moves[0] is a mistake that the solver punishes with moves[1].
   So moves[0] is an "unsafe" item from the side that plays it: "Is it safe to play moves[0]?", and moves[1] is the refutation.
   His own games keep the safe items (and some of the unsafe ones), so the answer is not always "unsafe". */
export const PZ_EASY = 400; // for a beginner (js/level.js) the window opens down to here: `min` below
export const PZ_BC = { min: 1300, max: 2000 };   // natural-looking mistakes at his level (the puzzle rating is how hard the refutation is to see)
export const pzBcId = pid => `bc-pz-${pid}`;
export const isPzBc = d => !!d && (!!d.pid || /^bc-pz-/.test(d.id || ''));
const rowOf = p => Array.isArray(p) ? { id: p[0], fen: p[1], moves: String(p[2]).split(' '), rating: p[3], themes: String(p[4] || '').split(' ') } : p;
// Why a puzzle gives no drill A item: 'rating' (outside 1300-2000), 'long' (veryLong: a refutation of 7 plies or more is not a blunder
// check), 'forced' (fewer than 3 legal moves: no real choice), 'bad' (illegal or missing moves). null = it qualifies.
// Kept on purpose: mates in one ("does my move allow a mate?" is the first question of the blunder check, and at 1300+ solvers missed
// the mate often), answers to a check with 3 or more legal moves, and recaptures (the automatic recapture is what the check should stop;
// Lichess makes a puzzle only where moves[0] turned a position that was not lost into a lost one, so something else was playable).
export function pzSkip(p, min = PZ_BC.min) {
  const r = rowOf(p);
  if (!r || !Array.isArray(r.moves) || r.moves.length < 2) return 'bad';
  if (!(r.rating >= min && r.rating <= PZ_BC.max)) return 'rating';
  if ((r.themes || []).includes('veryLong')) return 'long';
  let c; try { c = new Chess(r.fen); } catch (e) { return 'bad'; }
  const legal = c.moves({ verbose: true }); if (legal.length < 3) return 'forced';
  const u = r.moves[0], m = legal.find(x => x.from + x.to === u.slice(0, 4) && (!x.promotion || x.promotion === (u[4] || 'q')));
  if (!m) return 'bad';
  c.move({ from: m.from, to: m.to, promotion: m.promotion });
  if (!replyLabel(c.fen(), r.moves[1])) return 'bad';
  return null;
}
// The drill A item of a puzzle (a row of data/puzzles*.json or a loaded puzzle { id, fen, moves, rating, themes }), or null (see pzSkip).
// It is always unsafe: kind 'blunder', src 'pz'; `color` is the side that plays moves[0] (the side he plays here).
export function puzzleItem(p, min) {
  if (pzSkip(p, min)) return null;
  const r = rowOf(p), c = new Chess(r.fen), u = r.moves[0];
  const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }), fenAfter = c.fen();
  return { id: pzBcId(r.id), kind: 'blunder', src: 'pz', pid: r.id, rating: r.rating, fen: r.fen, fenAfter, color: m.color, mine: m.from + m.to + (m.promotion || ''), san: m.san,
    answer: r.moves[1], label: replyLabel(fenAfter, r.moves[1]), line: r.moves.slice(1), mate: (r.themes || []).includes('mate') };
}
// Is `uci` (his reply, played for the opponent) right? The puzzle's move, or any move that mates at once (Lichess accepts every mate in one).
export function pzAccepts(it, uci) {
  if (!uci) return false;
  if (sameMove(uci, it.answer)) return true;
  try { const c = new Chess(it.fenAfter); c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); return c.isCheckmate(); } catch (e) { return false; }
}
// The moves a position's lines call good for `color`, as SAN, the best first. A promotion is its own move: c1=Q is never c1=N.
export const goodSans = (fen, ev, color) => goodMoves(ev, color).map(u => uciToSan(fen, u));
// The facts drill A says about a puzzle item (as bcFacts does for a game item).
export function pzFacts(it) {
  const reply = pvToSan(it.fenAfter, it.line, 6);
  return { reply, replySan: reply[0], label: it.label, mineSan: it.san };
}
// What the refutation leads to: { mate: true } | { loss, words } | null (as bcConsequence; his own capture counted).
export function pzConsequence(it) {
  if (it.mate) return { mate: true };
  const loss = pvLoss(it.fenAfter, it.line, it.color, 6, creditOf(it.fen, it.mine)).loss;
  return loss >= 1 ? { loss, words: wonWords(tradeOf(it.fenAfter, it.line, it.color, 6, takenOf(it.fen, it.mine))) || 'material' } : null;
}
// n puzzle items for a new session: unseen puzzles (`skip(id)` true for seen ones and those in the deck) near `target` (his drill rating),
// widening the band until n are found. `pool` is the loaded puzzle list; `rnd` makes the order testable.
export function pzPick(pool, n, { target = 1500, skip = () => false, rnd = Math.random, min = PZ_BC.min } = {}) {
  const inWin = pool.filter(p => p.rating >= min && p.rating <= PZ_BC.max && !skip(p.id));
  const t = Math.max(min, Math.min(PZ_BC.max, target)), out = [], used = new Set();
  for (const band of [150, 300, 700]) {
    if (out.length >= n) break;
    const c = inWin.filter(p => !used.has(p.id) && Math.abs(p.rating - t) <= band);
    for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; }
    for (const p of c) { if (out.length >= n) break; used.add(p.id); const it = puzzleItem(p, min); if (it) out.push(it); }
  }
  return out;
}
// The unsafe half of a new session: at most `ownMax` of his own blunders (his games come first, but there are few of them), the rest
// from puzzles; with too few puzzles (not loaded) his own blunders fill it. No padding: fewer items when both run short. -> { own, pz }
export function unsafeSplit(half, ownLeft, pzLeft, ownMax = 2) {
  let own = Math.min(ownLeft, ownMax, half);
  const pz = Math.min(pzLeft, half - own);
  own = Math.min(ownLeft, half - pz);
  return { own, pz };
}
// A puzzle item leaves the drill after its first right answer (fresh positions train the habit; the pool has thousands);
// a missed one stays on the ladder until he gets it right on a later day. His own positions keep the whole ladder.
export const pzRetires = (it, ok) => isPzBc(it) && ok;

/* ---- reply blunders: his blunders where his move allowed the opponent's winning reply (the leak drill A trains) ----
   classifyGame's kinds for "the reply after his move wins material or mates": hung, ignored, tactic, miscount, trade
   (missed is his own missed win; slip, endgame and deep are not about the reply). On the games measured: 153 of 290 counted blunders with CLSV 6
   (150 of 288 with CLSV 5, 129 of 278 before the engine lines were repaired to 6+ plies; 2026-12-17: tests/bc.test.mjs). */
export const REPLY_KINDS = ['hung', 'ignored', 'tactic', 'miscount', 'trade'];
export const replyBlunders = events => (events || []).filter(e => e.sev === 'blunder' && REPLY_KINDS.includes(e.kind)).length;
// Per game over his last n analysed games (newest first) and the n before: { rate, n, prev, prevN } (prev null when fewer than 5 games before).
export function replyRate(games, eventsOf, n = 20) {
  const gs = games.filter(g => g.ev && g.ev.length), a = gs.slice(0, n), b = gs.slice(n, 2 * n);
  const per = xs => xs.reduce((s, g) => s + replyBlunders(eventsOf(g)), 0) / xs.length;
  return a.length ? { rate: per(a), n: a.length, prev: b.length >= 5 ? per(b) : null, prevN: b.length } : null;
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
