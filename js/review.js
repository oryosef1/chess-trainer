// Labels for every move, accuracy and counts (docs/specs/2026-12-16-game-review.md, lane 0). Pure: no DOM, no store.
// A label per ply from the stored analysis g.ev (ev[i] = the position before ply i), for both sides.
import { Chess } from '../lib/chess.js';
import { fensOf, winFor, seeGain, VAL } from './core.js';
import { posKey, fnv } from './cards.js';

// The version of the stored label counts (lab, labv on a game document): stored counts with another version are made again. Bump it with any rule change.
export const LABV = 1;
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
// Could the opponent win material by capturing on `sq`? A cheap test before the exact count (seeGain): it needs an attacker, and either
// the piece has fewer than two defenders or the cheapest attacker is worth no more than the piece.
function hangs(a, sq, owner, opp) {
  const att = a.attackers(sq, opp); if (!att.length) return false;
  if (a.attackers(sq, owner).length < 2) return true; // one defender may be pinned: leave that to seeGain
  const V = VAL[a.get(sq).type];
  return att.some(s => (a.get(s).type === 'k' ? 99 : VAL[a.get(s).type]) <= V);
}
// What the move gives away: the moved piece (what the opponent wins on its square, minus what it took) or any other piece of the mover that
// became more exposed. The king is left out.
function gives(fenBefore, fenAfter, mv) {
  let best = 0;
  const b = new Chess(fenBefore), a = new Chess(fenAfter), opp = mv.color === 'w' ? 'b' : 'w';
  if (mv.piece !== 'k' && VAL[mv.piece] - (VAL[mv.captured] || 0) >= 2 && hangs(a, mv.to, mv.color, opp)) best = seeGain(fenAfter, mv.to) - (VAL[mv.captured] || 0);
  for (const row of a.board()) for (const p of row) {
    if (!p || p.color !== mv.color || p.type === 'k' || p.type === 'p' || p.square === mv.to) continue; // a pawn is worth 1: it can never give 2
    const q = b.get(p.square);
    if (!q || q.type !== p.type || q.color !== p.color || !hangs(a, p.square, mv.color, opp)) continue; // only an attacked piece can be given away
    const ga = seeGain(fenAfter, p.square);
    if (ga >= 2) best = Math.max(best, ga - seeGain(fenBefore, p.square));
  }
  return best;
}

// The label of ONE move: the single rule set behind labelGame (every move of a game) and the analysis board (every move he plays there).
// { fen, fenAfter, uci } the position before, after and the move (e2e4, e7e8q); { ev, evNext } the engine's results for the position before and after
// ({ b, l: lines in White's view } each; evNext null = game over); prevLoss = the loss of the move just before (null when there is none);
// prevCapTo = the square a piece was just taken on (null when the last move took nothing); ply < 30 allows Book; greatOK = Great may be given
// (the games: his own moves only). -> { label, loss, wb, wa }, or null when either position is not analysed.
export function labelMove({ fen, fenAfter, uci, ev, evNext, prevLoss = null, prevCapTo = null, ply = 99, book = null, greatOK = false }) {
  const mover = fen.split(' ')[1], w = winsOf(ev, evNext, fenAfter, mover);
  if (!w) return null;
  const L = Math.max(0, w.wb - w.wa);
  const isBest = uci === ev.b || uci === ev.l[0].pv[0] || L < 1;
  const c = new Chess(fen), nLegal = c.moves().length;
  let label;
  if (ply < 30 && L <= 5 && book && book.has(posKey(fen)) && book.has(posKey(fenAfter))) label = 'book';
  else if (nLegal === 1) label = 'forced';
  else {
    let mv = null;
    if (isBest && w.wb <= 85 && w.wa >= 50) try { mv = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); } catch (e) { mv = null; }
    if (mv && !mv.promotion && gives(fen, fenAfter, mv) >= 2) label = 'brilliant';
    else if (greatOK && isBest && L < 2 && ev.l.length >= 2 && w.wb - winFor(ev.l[1], mover) >= 15 && w.wb < 95 && nLegal > 2 && !(prevCapTo && uci.slice(2, 4) === prevCapTo)) label = 'great';
    else if (L >= 10 && prevLoss != null && prevLoss >= 10) label = 'miss';
    else if (isBest) label = 'best';
    else label = L < 2 ? 'excellent' : L < 5 ? 'good' : L < 10 ? 'inaccuracy' : L < 20 ? 'mistake' : 'blunder';
  }
  return { label, loss: L, wb: w.wb, wa: w.wa };
}

// -> one entry per ply: { ply, color, label, loss, wb, wa, san, uci } (label null when that ply is not analysed)
export function labelGame(g, { book = null } = {}) {
  const fens = fensOf(g), N = g.san.length, out = [];
  for (let i = 0; i < N; i++) {
    const mover = fens[i].split(' ')[1];
    const e = { ply: i, color: mover, label: null, loss: null, wb: null, wa: null, san: g.san[i], uci: g.uci[i] };
    out.push(e);
    const r = labelMove({ fen: fens[i], fenAfter: fens[i + 1], uci: g.uci[i], ev: g.ev[i], evNext: g.ev[i + 1], ply: i, book, greatOK: mover === g.color,
      prevLoss: i > 0 ? out[i - 1].loss : null, prevCapTo: i > 0 && g.san[i - 1].includes('x') ? g.uci[i - 1].slice(2, 4) : null });
    if (r) { e.label = r.label; e.loss = r.loss; e.wb = r.wb; e.wa = r.wa; }
  }
  return out;
}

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

/* ---------- opening name ---------- */
// chess.com's slug ("Sicilian-Defense-Dragon-Variation-3...cxd4-4.Qxd4") made readable: the words before the first move number.
export function readableEco(eco) {
  if (!eco) return '';
  const words = String(eco).split(/[-\s]+/), out = [];
  for (const wd of words) { if (/^\d+\.{1,3}/.test(wd)) break; out.push(wd); }
  return out.join(' ').replace(/\s+/g, ' ').trim();
}
// g.eco readable; for a game without it, the last named position of data/openings.json the game passes through ('' when none).
export function openingName(g, openings = null) {
  const r = readableEco(g.eco);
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
export const LOST_W = 30;
export function lostMiss(e, labels) {
  if (!e || e.label !== 'miss' || e.wb == null) return false;
  const prev = labels[e.ply - 1], pre = prev && prev.wb != null ? 100 - prev.wb : 100;
  return Math.min(e.wb, pre) < LOST_W;
}
const ownBad = (g, labels, e) => !!e.label && e.color === g.color && OWN_BAD.includes(e.label) && !lostMiss(e, labels);
// His key moments: his own Mistakes, Misses and Blunders (less the Misses of a lost game) plus his Great and Brilliant moves, in move order.
export const keyMoments = (g, labels) => labels.filter(e => e.label && e.color === g.color && (ownBad(g, labels, e) || e.label === 'great' || e.label === 'brilliant'));
// The plies of his own Mistakes, Misses and Blunders that matter (the Misses of a lost game left out).
export const mistakePlies = (g, labels) => labels.filter(e => ownBad(g, labels, e)).map(e => e.ply);
// The summary's order of the key moments: his `n` biggest drops first (the largest first), then the rest in move order. -> { top, rest }
export function keyOrder(g, labels, n = 3) {
  const km = keyMoments(g, labels), top = km.filter(e => OWN_BAD.includes(e.label)).sort((a, b) => b.loss - a.loss || a.ply - b.ply).slice(0, n);
  return { top, rest: km.filter(e => !top.includes(e)) };
}
// "Fix my mistakes" in a lost game: his 1 or 2 biggest drops, the largest first, retried before the step-through.
// Only a position with the engine's line counts (the arrow after his try needs it).
export const fixMoments = (g, labels, n = 2) => keyOrder(g, labels, Infinity).top.filter(e => g.ev && g.ev[e.ply] && g.ev[e.ply].l && g.ev[e.ply].l.length).slice(0, n);
// Reviewed (R3): every one of his own Mistake, Miss and Blunder plies shown (rev.seen), or, for a game with none, the summary opened (rev.sum).
// -> { need: plies, seen: how many of them, done }. Checked again after a re-label, with the new labels.
export function reviewState(g, labels, rev) {
  const need = mistakePlies(g, labels), seen = new Set((rev && rev.seen) || []);
  const k = need.filter(p => seen.has(p)).length;
  return { need, seen: k, done: need.length ? k === need.length : !!(rev && rev.sum) };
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
