// What changed hands along a line, named by piece (content review 2026-12-17, S1): "a bishop for a pawn", "the exchange (a rook for a knight)",
// "an even trade". A net count alone hides the trade (a bishop for a pawn read "two pawns", a weak spot of the reader's), so every sentence that says
// how much material a line wins goes through here: js/explain.js, js/convtext.js, js/bc.js and app.js (whyNotText).
// Pure (no DOM). Hebrew for every phrase: js/i18n-he-facts.js; tests/facts.test.mjs.
import { Chess } from '../lib/chess.js';

const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9 };
export const ORDER = ['q', 'r', 'b', 'n', 'p'];
const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen' };
// the counts a side's list may say in words; anything else is told by its value
export const PLURALS = { 'p,2': 'two pawns', 'p,3': 'three pawns', 'p,4': 'four pawns', 'n,2': 'two knights', 'b,2': 'two bishops', 'r,2': 'two rooks' };

// The words for a count of material in pawns, when no trade has to be named (a clean win).
export const amountWords = n => n >= 9 ? 'a queen\'s worth of material' : n >= 5 ? 'a rook\'s worth of material' : n >= 3 ? 'a piece' : n >= 2 ? 'two pawns' : n >= 1 ? 'a pawn' : '';

const count = (c, col) => { const k = { p: 0, n: 0, b: 0, r: 0, q: 0 }; for (const row of c.board()) for (const s of row) if (s && s.color === col && s.type !== 'k') k[s.type]++; return k; };

// The pieces each side loses along the first `plies` moves of `pv` from `fen` (the window pvLoss counts, to its last legal move).
// `me`: the side whose losses are `mine`. `credit`: the piece letter `me` took with the move just before `fen` (counted as his loss), or ''.
// -> { mine: {q,r,b,n,p}, his: {...}, net (value mine lost minus his, in pawns), promo (a pawn promoted on the way: told by value) }
export function tradeOf(fen, pv, me, plies = 6, credit = '') {
  const c = new Chess(fen), him = me === 'w' ? 'b' : 'w';
  const a0 = count(c, me), b0 = count(c, him);
  for (let i = 0; i < Math.min(plies, (pv || []).length); i++) {
    const u = pv[i];
    try { c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { break; }
  }
  const a1 = count(c, me), b1 = count(c, him), mine = {}, his = {};
  let net = 0, promo = false;
  for (const t of ORDER) {
    mine[t] = a0[t] - a1[t]; his[t] = b0[t] - b1[t] + (credit === t ? 1 : 0);
    net += VAL[t] * (mine[t] - his[t]);
    if (mine[t] < 0 || his[t] < 0) promo = true;
  }
  return { mine, his, net, promo };
}

// The same count once no capture is left hanging: after the first `plies` moves the captures are played out, either side free to stop. A count at a
// fixed ply reads an exchange cut in half as material won. -> the shape of tradeOf.
const balance = (c, col) => { const a = count(c, col), b = count(c, col === 'w' ? 'b' : 'w'); return ORDER.reduce((s, t) => s + VAL[t] * (a[t] - b[t]), 0); };
function playOut(c, alpha, beta, depth) { // -> { v: the balance of the side to move, at: the counts of the board it is reached on }
  let best = balance(c, c.turn()), at = { w: count(c, 'w'), b: count(c, 'b') };
  if (best >= beta || depth >= 8) return { v: best, at };
  alpha = Math.max(alpha, best);
  // (the board's own moves, as js/facts.js takes them: moves({ verbose }) writes SAN and two FENs for every move, and Today counts thousands)
  for (const m of c._moves({ legal: true }).filter(x => x.captured).sort((a, b) => VAL[b.captured] - VAL[a.captured] || (VAL[a.piece] || 10) - (VAL[b.piece] || 10))) {
    c._makeMove(m); const r = playOut(c, -beta, -alpha, depth + 1); c._undoMove();
    if (-r.v > best) { best = -r.v; at = r.at; }
    alpha = Math.max(alpha, best);
    if (alpha >= beta) break;
  }
  return { v: best, at };
}
export function settledTrade(fen, pv, me, plies = 6, credit = '') {
  const c = new Chess(fen), him = me === 'w' ? 'b' : 'w';
  const a0 = count(c, me), b0 = count(c, him);
  for (const u of (pv || []).slice(0, plies)) { try { c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { break; } }
  const { at } = playOut(c, -99, 99, 0), mine = {}, his = {};
  let net = 0, promo = false;
  for (const t of ORDER) {
    mine[t] = a0[t] - at[me][t]; his[t] = b0[t] - at[him][t] + (credit === t ? 1 : 0);
    net += VAL[t] * (mine[t] - his[t]);
    if (mine[t] < 0 || his[t] < 0) promo = true;
  }
  return { mine, his, net, promo };
}
// What `me` is down for certain along the line: the settled count after `plies` moves and four moves on, the smaller of the two.
export function heldTrade(fen, pv, me, plies = 6, credit = '') {
  const a = settledTrade(fen, pv, me, plies, credit);
  if ((pv || []).length < plies + 4) return a; // (the last moves of a short line are its least reliable)
  const b = settledTrade(fen, pv, me, plies + 4, credit);
  return b.net < a.net ? b : a;
}

// The count with the captures played out replaces the plain one when it says nothing is lost, or far less (a pawn more or less either way is
// not a false sentence, and the plain count follows the line itself).
export const lower = (net, held) => held < net && (held <= 0 || held <= net - 2);
export const surer = (t, held) => (t && held && lower(t.net, held.net) ? held : t);

// Pieces that went both ways cancel: the same kind, and a knight against a bishop.
export function settle(t) {
  const m = { ...t.mine }, h = { ...t.his };
  for (const k of ORDER) { const x = Math.min(m[k], h[k]); m[k] -= x; h[k] -= x; }
  for (const [a, b] of [['n', 'b'], ['b', 'n']]) { const x = Math.min(m[a], h[b]); m[a] -= x; h[b] -= x; }
  return { m, h };
}
const groups = s => ORDER.filter(k => s[k] > 0).map(k => [k, s[k]]);
// a side's pieces in words, or null when the words do not cover them (then the sentence says the value): one kind ("a rook", "two pawns",
// "three pawns", "two knights"), two kinds with one of the first ("a rook and a pawn", "a bishop and two pawns"), or three kinds with one of
// each of the first two ("a rook, a bishop and a pawn", "a rook, a knight and two pawns"). `your`: one kind only.
function listWords(s, your = false) {
  const gs = groups(s);
  if (!gs.length || gs.length > 3 || (your && gs.length > 1)) return null;
  const one = ([k, n]) => n === 1 ? `${your ? 'your' : 'a'} ${NAME[k]}` : PLURALS[k + ',' + n] ? `${your ? 'your ' : ''}${PLURALS[k + ',' + n]}` : null;
  if (gs.length === 1) return one(gs[0]);
  const last = gs[gs.length - 1], lead = gs.slice(0, -1);
  if (lead.some(g => g[1] !== 1) || !(last[1] === 1 || (last[0] === 'p' && last[1] === 2))) return null;
  return gs.length === 2 ? `${one(lead[0])} and ${one(last)}` : `${one(lead[0])}, ${one(lead[1])} and ${one(last)}`;
}

// What `me` loses along the line, for "he wins ___" or "the line wins him ___": a clean win names the pieces ("a rook", "a queen", "two pawns",
// "a rook and a pawn"; a lone knight or bishop is "a piece"), and only pieces too mixed to name keep the value words ("a rook's worth of
// material": 2026-12-17, a rook the line won, told that way, was hard to understand); a trade names both sides ("a bishop for a
// pawn", "the exchange (a rook for a knight)"), or, when it is too mixed to say in a few words, says its value as a value ("material worth 2
// pawns"): never the value words of a clean win. '' when the line wins nothing.
export function wonWords(t) {
  if (!t || t.net < 1) return '';
  if (t.promo) return worthWords(t.net); // (a promotion on the way: no piece names, and no value word that sounds like one)
  const { m, h } = settle(t), gh = groups(h), gm = groups(m);
  // (pieces too many to list keep the words of their value; under a rook those would name pieces that were not taken)
  if (!gh.length) return gm.length === 1 && gm[0][1] === 1 && 'nb'.includes(gm[0][0]) ? amountWords(t.net) : listWords(m) || (t.net >= 5 ? amountWords(t.net) : worthWords(t.net));
  if (gm.length === 1 && gm[0][0] === 'r' && gm[0][1] === 1 && gh.length === 1 && gh[0][1] === 1 && 'nb'.includes(gh[0][0])) return `the exchange (a rook for a ${NAME[gh[0][0]]})`;
  const a = listWords(m), b = listWords(h);
  return a && b ? `${a} for ${b}` : worthWords(t.net);
}
// Do the pieces of `t` stand captured after some move of the line itself? A count with the captures played out beyond it may name pieces no one
// sees taken there: then the sentence says "material".
export function inLine(t, fen, pv, me, credit = '') {
  const key = JSON.stringify(settle(t));
  for (let k = 1; k <= (pv || []).length; k++) if (JSON.stringify(settle(tradeOf(fen, pv, me, k, credit))) === key) return true;
  return false;
}
// wonWords for a sentence about that line
export const lineWords = (t, fen, pv, me, credit = '') => { const w = wonWords(t); return w && (t.promo || inLine(t, fen, pv, me, credit) ? w : 'material'); };
export const worthWords = n => n === 1 ? 'material worth a pawn' : `material worth ${n} pawns`;
// Material came out level (something was traded and nothing is won).
export const isEven = t => !!t && !t.promo && t.net === 0 && ORDER.some(k => t.mine[k] || t.his[k]);

// The last sentence of the story of a refutation (explain.js narrate, the blunder check): what he has won in the end.
// `mine`: the line started with my capture (the credit), so a trade is told from my side: "In the end you get only a pawn for your bishop."
export function endWords(t, mine = false) {
  const w = wonWords(t); if (!w) return '';
  if (mine && !t.promo) {
    const { m, h } = settle(t), gh = groups(h);
    const a = gh.length ? listWords(h) : null, b = gh.length ? listWords(m, true) : null;
    if (a && b) return `In the end you get only ${a} for ${b}.`;
  }
  return `In the end he wins ${w}.`;
}
