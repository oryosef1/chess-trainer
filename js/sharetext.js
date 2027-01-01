// What the shared game's page says about one move (docs/specs/2027-01-01-shared-analysis.md), in English and Hebrew. It is read by someone who is
// neither player: White and Black, never "you" or "he". Every claim is proved on the board by a line the page shows: what is won, by playing the
// line (js/facts.js winLine); a mate, by the mate at its end; a threat, by js/facts.js threatFact. Where nothing is proved, nothing is said.
// Pure: no DOM. A sentence is an array of parts, each a string or { m: 'a move' } (the page sets a move left to right inside Hebrew).
import { takenOf, pvToSan } from './core.js';
import { Chess } from '../lib/chess.js';
import { winLine, threatFact } from './facts.js';
import { tradeOf, settle, ORDER } from './trade.js';

export const BAD = ['inaccuracy', 'mistake', 'miss', 'blunder'];
const MAX = 8;


// what the line `pv` from `fen` shows for the side to move, `credit`: the piece taken from it just before (taking back wins nothing)
// -> { pv (the moves that show it), mate: 'now' | 'line' | null, trade: what the other side loses (js/trade.js) | null, gain }
function shows(fen, pv, credit) {
  const W = winLine(fen, pv, MAX, credit);
  if (W.mated) return { pv: W.pv, mate: W.pv.length === 1 ? 'now' : 'line', trade: null, gain: 99 };
  const him = fen.split(' ')[1] === 'w' ? 'b' : 'w', trade = W.words && W.gain >= 1 ? tradeOf(fen, W.pv, him, W.pv.length, credit) : null;
  return { pv: W.pv, mate: null, trade, gain: trade ? W.gain : 0 };
}

// g: { fens, uci, labels, best: [line | null], reply: [line | null] }, i: a ply. -> { mover: 'w' | 'b', label,
//   allows: { pv (from the position after the move), mate, trade, threat: { mate } | { piece, square } | null } | null,
//   better: { kind: 'better' | 'slight' | 'preferred', pv (from the position before it), mate, trade } | null }
export function moveFacts(g, i) {
  const fen = g.fens[i], uci = g.uci[i], label = (g.labels && g.labels[i]) || null;
  const out = { mover: fen.split(' ')[1], label, allows: null, better: null };
  const best = g.best && g.best[i], reply = g.reply && g.reply[i], prev = i ? takenOf(g.fens[i - 1], g.uci[i - 1]) : '';
  if (best && (!label || label === 'good')) out.better = { kind: label ? 'slight' : 'preferred', pv: best, mate: null, trade: null };
  if (!BAD.includes(label)) return out;
  if (reply) {
    const fenAfter = g.fens[i + 1], s = shows(fenAfter, reply, takenOf(fen, uci));
    const threat = !s.mate && !s.trade ? threatFact(fenAfter, reply[0], out.mover) : null;
    if (s.mate || s.trade) out.allows = { ...s, threat: null };
    else if (threat) out.allows = { pv: [reply[0]], mate: null, trade: null, threat };
  }
  if (best) {
    const s = shows(fen, best, prev);
    // "it wins" only when the better move wins more than the line of the move played does
    const played = s.trade ? winLine(fen, [uci, ...(reply || [])], MAX + 1, prev) : null;
    const wins = s.trade && !(played.words && played.gain >= s.gain);
    out.better = { kind: 'better', pv: s.mate || wins ? s.pv : best, mate: s.mate, trade: wins ? s.trade : null };
  }
  return out;
}

// the link's evals as js/review.js reads a game (evShow, graphPoints): { ev, san, uci } with the fens beside it; a position where the game is
// over is null (the review writes its result), one never searched is undefined
export function evsOf(g, ev) {
  const over = f => { const c = new Chess(f); return c.isCheckmate() || c.isStalemate() || c.isInsufficientMaterial(); };
  // (a draw by repetition or by the 50 moves is over only with the moves that led there: the last position alone)
  const drawn = () => { const c = new Chess(g.fens[0]); try { for (const san of g.san) c.move(san); } catch (e) { return false; } return c.isGameOver(); };
  const N = g.san.length, out = { ev: g.fens.map((f, i) => (ev && ev[i] ? { l: [ev[i]] } : over(f) || (i === N && N && drawn()) ? null : undefined)), san: g.san, uci: g.uci };
  Object.defineProperty(out, '_fens', { value: g.fens, enumerable: false });
  return out;
}

/* ---------- the words ---------- */
const NAMES = {
  en: { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', one: x => `a ${x}`, many: (k, n) => `${['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'][n]} ${NAMES.en[k]}s`,
    and: ' and ', for: ' for ', exchange: 'the exchange', material: 'material' },
  he: { p: 'רגלי', n: 'פרש', b: 'רץ', r: 'צריח', q: 'מלכה', one: x => x, many: (k, n) => (k === 'q' ? `${n === 2 ? 'שתי' : n} מלכות` : `${['', '', 'שני', 'שלושה', 'ארבעה', 'חמישה', 'שישה', 'שבעה', 'שמונה'][n]} ${NAMES.he.plural[k]}`),
    plural: { p: 'רגלים', n: 'פרשים', b: 'רצים', r: 'צריחים' }, the: x => `ה${x}`, and: ' ו', for: ' תמורת ', exchange: 'איכות', material: 'חומר' },
};
// what a line wins, by piece: "a knight", "two pawns", "the exchange", "a bishop for a pawn"; "material" when it is too mixed to name
export function wonText(lang, t) {
  const N = NAMES[lang];
  if (!t || t.promo || t.net < 1) return N.material;
  const { m, h } = settle(t), groups = s => ORDER.filter(k => s[k] > 0).map(k => [k, s[k]]), gm = groups(m), gh = groups(h);
  const list = gs => (gs.length && gs.length <= 2 ? gs.map(([k, n]) => (n === 1 ? N.one(N[k]) : N.many(k, n))).join(N.and) : null);
  if (gm.length === 1 && gm[0][0] === 'r' && gm[0][1] === 1 && gh.length === 1 && gh[0][1] === 1 && 'nb'.includes(gh[0][0])) return N.exchange;
  const a = list(gm), b = list(gh);
  return !a || (gh.length && !b) ? N.material : gh.length ? a + N.for + b : a;
}

// ⟦0⟧ in `text` is replaced by the parts given
const fill = (text, ...parts) => text.split(/⟦(\d)⟧/).map((s, i) => (i % 2 ? parts[+s] : s)).filter(x => x !== '');
const SIDE = { en: { w: 'White', b: 'Black' }, he: { w: 'ללבן', b: 'לשחור' } };
const S = {
  en: { mateNow: 'After ⟦0⟧, ⟦1⟧ has ⟦2⟧, checkmate.', mateLine: 'After ⟦0⟧, ⟦1⟧ has ⟦2⟧, and the line ends in mate.', wins: 'After ⟦0⟧, ⟦1⟧ has ⟦2⟧, and wins ⟦3⟧.',
    threatMate: 'After ⟦0⟧, ⟦1⟧ has ⟦2⟧, threatening mate.', hits: 'After ⟦0⟧, ⟦1⟧ has ⟦2⟧, attacking the ⟦3⟧ on ⟦4⟧.',
    betterMate: 'Better was ⟦0⟧, checkmate.', betterMateLine: 'Better was ⟦0⟧: the line ends in mate.', betterWins: 'Better was ⟦0⟧: it wins ⟦1⟧.', better: 'Better was ⟦0⟧.',
    slight: 'The engine slightly preferred ⟦0⟧.', preferred: 'The engine preferred ⟦0⟧.' },
  he: { mateNow: 'אחרי ⟦0⟧, ⟦1⟧ יש ⟦2⟧, מט.', mateLine: 'אחרי ⟦0⟧, ⟦1⟧ יש ⟦2⟧, וההמשך נגמר במט.', wins: 'אחרי ⟦0⟧, ⟦1⟧ יש ⟦2⟧, והוא מרוויח ⟦3⟧.',
    threatMate: 'אחרי ⟦0⟧, ⟦1⟧ יש ⟦2⟧, עם איום מט.', hits: 'אחרי ⟦0⟧, ⟦1⟧ יש ⟦2⟧, שתוקף את ⟦3⟧ ב־⟦4⟧.',
    betterMate: 'עדיף היה ⟦0⟧, מט.', betterMateLine: 'עדיף היה ⟦0⟧: ההמשך נגמר במט.', betterWins: 'עדיף היה ⟦0⟧: הוא מרוויח ⟦1⟧.', better: 'עדיף היה ⟦0⟧.',
    slight: 'המנוע העדיף מעט את ⟦0⟧.', preferred: 'המנוע העדיף את ⟦0⟧.' },
};

// "14...Qd6": a move with its number, from the position before it
export const numbered = (fen, san) => { const f = fen.split(' '); return `${parseInt(f[5], 10) || 1}${f[1] === 'w' ? '.' : '...'}${san}`; };

// the sentences about ply i of g (moveFacts) -> [{ kind: 'allows' | 'better', parts, line: { fen, pv } }]: the line that proves it, from `fen`
export function sentences(lang, g, i, facts = moveFacts(g, i)) {
  const T = S[lang], N = NAMES[lang], out = [], fen = g.fens[i];
  const a = facts.allows;
  if (a) {
    const fenAfter = g.fens[i + 1], mv = { m: numbered(fen, g.san[i]) }, who = SIDE[lang][facts.mover === 'w' ? 'b' : 'w'], y = { m: pvToSan(fenAfter, a.pv, 1)[0] };
    const parts = a.mate ? fill(a.mate === 'now' ? T.mateNow : T.mateLine, mv, who, y)
      : a.trade ? fill(T.wins, mv, who, y, wonText(lang, a.trade))
      : a.threat.mate ? fill(T.threatMate, mv, who, y)
      : fill(T.hits, mv, who, y, lang === 'he' ? N.the(N[a.threat.piece]) : N[a.threat.piece], { m: a.threat.square });
    out.push({ kind: 'allows', parts, line: { fen: fenAfter, pv: a.pv } });
  }
  const b = facts.better;
  if (b) {
    const x = { m: pvToSan(fen, b.pv, 1)[0] };
    const parts = b.kind !== 'better' ? fill(T[b.kind], x) : b.mate ? fill(b.mate === 'now' ? T.betterMate : T.betterMateLine, x)
      : b.trade ? fill(T.betterWins, x, wonText(lang, b.trade)) : fill(T.better, x);
    out.push({ kind: 'better', parts, line: { fen, pv: b.pv } });
  }
  return out;
}
export const plain = parts => parts.map(p => (typeof p === 'string' ? p : p.m)).join('');
