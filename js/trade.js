// What changed hands along a line, named by piece (content review 2026-12-17, S1): "a bishop for a pawn", "the exchange (a rook for a knight)",
// "an even trade". A net count alone hides the trade (a bishop for a pawn read "two pawns", Or's own weak spot), so every sentence that says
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
// material": Or, 2026-12-17, "tough to understand" when the rook his line won was told that way); a trade names both sides ("a bishop for a
// pawn", "the exchange (a rook for a knight)"), or, when it is too mixed to say in a few words, says its value as a value ("material worth 2
// pawns"): never the value words of a clean win. '' when the line wins nothing.
export function wonWords(t) {
  if (!t || t.net < 1) return '';
  if (t.promo) return amountWords(t.net);
  const { m, h } = settle(t), gh = groups(h), gm = groups(m);
  if (!gh.length) return gm.length === 1 && gm[0][1] === 1 && 'nb'.includes(gm[0][0]) ? amountWords(t.net) : listWords(m) || amountWords(t.net);
  if (gm.length === 1 && gm[0][0] === 'r' && gm[0][1] === 1 && gh.length === 1 && gh[0][1] === 1 && 'nb'.includes(gh[0][0])) return `the exchange (a rook for a ${NAME[gh[0][0]]})`;
  const a = listWords(m), b = listWords(h);
  return a && b ? `${a} for ${b}` : worthWords(t.net);
}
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
