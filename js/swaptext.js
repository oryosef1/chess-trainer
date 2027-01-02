// Every sentence of "Count the swap" (docs/specs/2026-12-16-safe-captures.md): a finite set, each with Hebrew in js/i18n-he-swap.js.
// Sentences state facts that js/see.js computed on the board (the legal exchange); numbers are material points (pawn 1, minor 3, rook 5, queen 9).
// tests/swap-he.test.mjs checks that every sentence of allSamples() has Hebrew.
import { Chess } from '../lib/chess.js';
import { PIECE_NAME } from './core.js';

const up = (n, one, many) => n === 1 ? one : many(n);
// "You end 2 points up." (n is the result for you: positive up, negative down, 0 even)
const ends = (n, who = 'You end') => n === 0 ? `${who} even.` : n > 0 ? up(n, `${who} 1 point up.`, k => `${who} ${k} points up.`) : up(-n, `${who} 1 point down.`, k => `${who} ${k} points down.`);
const total = n => n === 0 ? 'Total: even.' : n > 0 ? `Total: ${n} up.` : `Total: ${-n} down.`;
const name = p => PIECE_NAME[p] || 'piece';

export const T = {
  // drill C
  drillC: 'Count the swap', drillCsub: 'What a trade really costs, before you take', drillCnew: n => `Count the swap: ${n} new`, drillCdue: n => `Count the swap: ${n} due`,
  rating: r => `Drill rating ${r}`,
  want: san => `You want to play ${san}. Count the swap.`,
  ask: 'Tap your result in points when both sides play it out. Pawn 1, minor piece 3, rook 5, queen 9. Either side may stop.',
  askShort: 'In points. Either side may stop.',
  wantEasy: sq => `If you take on ${sq}, how many points do you win or lose?`,
  values: 'Pawn 1, knight 3, bishop 3, rook 5, queen 9.',
  rightCount: 'Yes, that is the count.', wrongCount: 'Not this count.',
  end: n => ends(n),
  takeKeepQ: 'Take it or keep the pieces?', takeBtn: 'Take it', keepBtn: 'Keep the pieces',
  takeKeepRight: 'Right.', takeKeepWrong: 'Not this time.',
  keepEven: (a, b) => `Material is even, but your chances fall from ${a}% to ${b}%.`,
  keepAhead: (a, b) => `You come out ahead on material, but your chances fall from ${a}% to ${b}%.`,
  takeFine: (a, b) => `Taking is fine: your chances stay about the same, ${a}% before and ${b}% after.`,
  engineKeeps: san => `The engine prefers ${san}.`,
  free: sq => `Nothing can take back on ${sq}.`,
  comesBack: 'This one comes back at the end of the session, to play out.',
  nothingYet: 'Nothing to practise yet', needGames: 'Import your games first: this drill uses positions from your own games.',
  noneLeft: 'Nothing is due right now. New positions come back on their own schedule.',
  rightOf: (r, n) => `${r} of ${n} right`, ratingMove: (r, d) => `Drill rating ${r} (${d >= 0 ? '+' : '-'}${Math.abs(d)}).`,
  askEvery: 'Before you take, count the swap: the cheapest piece first, and either side may stop.',
  done: 'Done', another: n => `Another ${n}`, next: 'Next',
  // the swap, step by step (one sentence a step; m is the numbered move, "1. Rxc5")
  stepMine: (m, piece, v, t) => `${m} takes his ${name(piece)}: you win ${v}. ${total(t)}`,
  stepHis: (m, piece, v, t) => `${m} takes your ${name(piece)}: you lose ${v}. ${total(t)}`,
  noMore: 'Nothing more can be taken there, so the swap ends.',
  stopMine: (san, a, b) => `You stop: ${san} would win ${a} but lose ${b} back.`,
  stopHis: (san, a, b) => `He stops: ${san} would win ${a} but lose ${b} back.`,
  betterStart: (san, n) => n === 0 ? `Starting with ${san} would end even.` : n > 0 ? up(n, `Starting with ${san} would end 1 point up.`, k => `Starting with ${san} would end ${k} points up.`) : up(-n, `Starting with ${san} would end 1 point down.`, k => `Starting with ${san} would end ${k} points down.`),
  cheapFirst: 'The cheaper piece goes first.',
  xrayMine: (piece, sq) => `Your ${name(piece)} on ${sq} was behind another piece on the line. It joins once that piece has gone.`,
  xrayHis: (piece, sq) => `His ${name(piece)} on ${sq} was behind another piece on the line. It joins once that piece has gone.`,
  pinMine: (piece, sq) => `Your ${name(piece)} on ${sq} is pinned to your king, so it cannot take.`,
  pinHis: (piece, sq) => `His ${name(piece)} on ${sq} is pinned to his king, so it cannot take.`,
  checkNote: san => `${san} gives check, so it has to be answered first.`,
  // the play-out
  playIntro: sq => `Play the swap yourself. Take on ${sq} with any piece you like, or tap Stop.`,
  stopBtn: 'Stop', hisTake: san => `He takes back: ${san}.`,
  hisStop: 'He stops: taking again would not win him anything.',
  noCapture: 'Nothing more can be taken there.',
  playRight: 'Right: that is the best result you could get.',
  playWrong: 'Not the best result.',
  best: n => ends(n, 'The best was'),
  // the game review
  missHead: (san, n) => up(n, `Miscounted capture: ${san} loses 1 point.`, k => `Miscounted capture: ${san} loses ${k} points.`),
  tradeHeadEdge: 'An even trade, but it gave up your edge.', tradeHead: 'An even trade, but it made your position worse.',
  swapIs: sans => `The swap: ${sans}.`,
  youTake: n => (n === 1 ? 'You win 1 point of material.' : `You win ${n} points of material.`), heTakes: n => (n === 1 ? 'He wins 1 point back.' : `He wins ${n} points back.`), heNothing: 'He takes nothing back.',
  chances: (a, b) => `Your chances went from ${a}% to ${b}%.`,
  edgeAdvice: 'With an edge, trade only if it keeps it.',
  finds: 'The "Count the swap" drill trains this.', practise: 'Practise: Count the swap',
  // the lesson
  lesson: 'Count the swap', lessonSub: 'Count a trade before you make it', lessonTrack: 'Calculation', lessonRow: 'Lesson: Count the swap',
  newRow: n => `Count the swap: ${n} new`, dueRow: n => `Count the swap: ${n} due`,
  weak: 'You miscount trades',
  weakWhy: (n, g) => `${n} times in your last ${g} games a capture or a trade cost you material or your edge.`,
  weakLabel: 'Count the swap: your own trades', weakUnit: 'positions from your games',
  ideaTitle1: 'Count the swap',
  idea1a: 'Before you take, list the captures on that square in order, and what each one wins.',
  idea1b: 'Start with your cheapest piece, and answer with your cheapest. At every step either side may stop.',
  idea1c: 'The result is what each side can force, not the number of attackers.',
  idea1d: 'In the next position the count is on the board. Step through it with the arrows.',
  ideaTitle2: 'The piece behind joins',
  idea2a: 'A rook, bishop or queen behind another piece on the same line joins the swap when the piece in front has taken.',
  idea2b: 'Count it as an attacker, even if it does not attack the square yet.',
  ideaTitle3: 'A pinned defender does not defend',
  idea3a: 'A piece pinned to its king cannot take, unless it takes along the pin line.',
  idea3b: 'A piece pinned to a bigger piece can take, but it may lose more than it wins.',
  ideaTitle4: 'Remove the defender',
  idea4a: 'Take, drive off or block the piece that guards the square first. Taking the guard is a swap too: count it.',
  ideaTitle5: 'An even trade is not free',
  idea5a: 'The material stays even, but ask what the trade gives him. If you were better, trade only when it keeps your edge.',
  exTitle: (i, n) => `Example ${i} of ${n}`,
  exFrom: 'From your games.', exFromSet: 'From a set of positions.',
  exAsk: san => `You want to play ${san}. What is your result in points?`,
  exRight: 'Yes. Step through the swap to see why.', exHint: 'List the captures in order, cheapest piece first.',
  exTradeAsk: 'Material is even after the swap. Does the trade keep your edge?',
  exTradeKeep: 'No, it gives the edge away', exTradeTake: 'Yes, it keeps the edge',
  exTradeWhy: (a, b) => `Material is even, but your chances went from ${a}% to ${b}%.`,
  exFind: sq => `Take on ${sq} the best way. Find the first capture.`,
  defGuard: (san, sq) => `${san} takes the piece that guards ${sq}.`, defThen: san => `Then ${san} takes what it guarded.`,
  q1: 'You count a swap. Which piece takes first?', q1a: 'My cheapest attacker', q1b: 'The piece I like best', q1c: 'My most valuable piece',
  q1a_why: 'Yes. The cheapest piece risks the least, and the other side answers with its cheapest too.', q1b_why: 'Liking a piece does not change its value. Start with the cheapest.', q1c_why: 'A valuable piece first gives the other side the best trade.',
  q2: 'Your rook stands behind your queen on the same file. How many attackers do you count?', q2a: 'Both of them', q2b: 'Only the queen', q2c: 'Only the rook',
  q2a_why: 'Yes. When the queen has taken, the rook behind it joins.', q2b_why: 'The rook behind joins once the queen has taken, so it counts.', q2c_why: 'The queen is in front and joins too.',
  q3: 'His knight guards the square but is pinned to his king. Does it defend?', q3a: 'No, it cannot take', q3b: 'Yes, a piece always defends', q3c: 'Only if I take with a pawn',
  q3a_why: 'Yes. A knight pinned to its king cannot move, so it does not defend.', q3b_why: 'Not when it is pinned to its king: taking would expose the king.', q3c_why: 'A pinned knight cannot take, whatever you take with.',
  sum1: 'Count the captures on the square in order, cheapest piece first, and let either side stop.',
  sum2: 'A piece behind another on the line joins. A piece pinned to its king cannot take, unless it takes along the pin line.',
  sum3: 'An even trade is not free: ask what it gives him.',
  sum4: 'Practise it in "Count the swap" in Calculation.',
  practice: 'Practise: Count the swap',
};

// one sample of every sentence, for the Hebrew coverage test
export function allSamples() {
  const out = [], N = [3, 1, 0, -1, -3];
  const add = (...a) => out.push(...a);
  for (const [k, v] of Object.entries(T)) {
    if (typeof v === 'string') { add(v); continue; }
    switch (k) {
      case 'end': for (const n of N) add(v(n)); break;
      case 'best': for (const n of N) add(v(n)); break;
      case 'betterStart': for (const n of N) add(v('Bxc5', n)); break;
      case 'missHead': add(v('Rxc5', 1), v('Rxc5', 3)); break;
      case 'stepMine': case 'stepHis': for (const t of [2, 0, -2]) add(v('1. Rxc5', 'b', 3, t)); break;
      case 'xrayMine': case 'xrayHis': case 'pinMine': case 'pinHis': add(v('r', 'c5')); break;
      case 'stopMine': case 'stopHis': add(v('Bxc5', 1, 3)); break;
      case 'rating': add(v(1400)); break;
      case 'ratingMove': add(v(1412, 12), v(1388, -12)); break;
      case 'rightOf': add(v(3, 10)); break;
      case 'another': case 'drillCnew': case 'drillCdue': case 'newRow': case 'dueRow': add(v(6)); break;
      case 'want': case 'exAsk': case 'hisTake': case 'engineKeeps': case 'checkNote': add(v('Rxc5')); break;
      case 'free': case 'playIntro': case 'exFind': case 'wantEasy': add(v('c5')); break;
      case 'defGuard': add(v('Nxd5', 'e7')); break;
      case 'defThen': add(v('Qxe7')); break;
      case 'swapIs': add(v('Rxc5 dxc5 Bxc5')); break;
      case 'youTake': case 'heTakes': add(v(4), v(1)); break;
      case 'keepEven': case 'keepAhead': case 'takeFine': case 'chances': case 'exTradeWhy': add(v(78, 61)); break;
      case 'exTitle': add(v(1, 3)); break;
      case 'weakWhy': add(v(5, 40)); break;
      default: throw new Error('allSamples: no sample for ' + k);
    }
  }
  return out;
}

// ---- what a swap says, from swapOf's facts (js/see.js). Used by the wrong-answer story, the lesson and the game review. ----
const VALP = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
function startSan(fen, uci) {
  try { const c = new Chess(fen), m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); return { san: m.san, val: VALP[m.piece] }; } catch (e) { return null; }
}
// what the side that makes capture k wins at most from there on, with the right to stop: v[k] = max(0, taken[k] - v[k+1])
const valueFrom = (taken, k) => { let v = 0; for (let j = taken.length - 1; j >= k; j--) v = Math.max(0, taken[j] - v); return v; };

// The played captures of the swap, one sentence a step (what the board stepper shows), for the side `me`: [{ uci, san, total, text }].
export function swapSteps(S, me) {
  const out = []; let t = 0;
  for (let i = 0; i < S.stopAt; i++) {
    const s = S.seq[i], v = S.taken[i], mine = s.side === me, m = `${i + 1}. ${s.san}`;
    t += mine ? v : -v;
    out.push({ uci: s.from + s.to, san: s.san, total: t, text: mine ? T.stepMine(m, s.takes, v, t) : T.stepHis(m, s.takes, v, t) });
  }
  return out;
}
// Where the swap stops and why, the better start, then one sentence per flag, for the side `me`. fen: the position before the capture.
export function swapExplain(S, me, { fen = null } = {}) {
  const out = [], n = S.seq.length, k = S.stopAt;
  if (k >= n) out.push(T.noMore);
  else { // the side that would take next stops: taking wins a, but the other side then wins b back, and b is at least a
    const s = S.seq[k], a = S.taken[k], b = valueFrom(S.taken, k + 1);
    out.push(s.side === me ? T.stopMine(s.san, a, b) : T.stopHis(s.san, a, b));
  }
  if (S.bestStart.net > S.net && fen) {
    const mv = startSan(fen, S.bestStart.uci);
    if (mv) { out.push(T.betterStart(mv.san, S.bestStart.net)); if (mv.val < VALP[S.seq[0].piece]) out.push(T.cheapFirst); }
  }
  for (const x of S.detail.xrays) out.push(x.side === me ? T.xrayMine(x.piece, x.from) : T.xrayHis(x.piece, x.from));
  for (const p of S.detail.pins) out.push(p.side === me ? T.pinMine(p.piece, p.from) : T.pinHis(p.piece, p.from));
  S.seq.forEach((s, i) => { if (i > 0 && i < k && s.check) out.push(T.checkNote(s.san)); });
  return out;
}

// The review sentences of a capture in a game: { head, lines } for the kinds miscount and trade (and a tactic that is a capture with a long swap).
// S = swapOf(fenBefore, e.uci); wb, wa = his chances before and after, in percent.
export function swapReview(S, e, me, { fen = null, wb = null, wa = null } = {}) {
  const played = S.seq.slice(0, S.stopAt), sum = f => played.filter(f).reduce((a, s) => a + VALP[s.takes], 0);
  const mine = sum(s => s.side === me), his = sum(s => s.side !== me), lines = [];
  lines.push(T.swapIs(played.map(s => s.san).join(' ')), T.youTake(mine), his ? T.heTakes(his) : T.heNothing, T.end(S.net));
  if (S.bestStart.net > S.net && fen) { const mv = startSan(fen, S.bestStart.uci); if (mv) lines.push(T.betterStart(mv.san, S.bestStart.net)); }
  let head;
  if (e.kind === 'miscount') head = T.missHead(e.san, Math.max(1, -S.net));
  else {
    head = wb != null && wb >= 55 ? T.tradeHeadEdge : T.tradeHead;
    if (wb != null && wa != null) { lines.push(T.chances(Math.round(wb), Math.round(wa))); if (wb >= 55) lines.push(T.edgeAdvice); }
  }
  return { head, lines };
}
