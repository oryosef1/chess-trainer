// Why the move he keeps playing is wrong, and why the right one is better, for the opening fixer's lesson
// (docs/specs/2027-01-02-opening-fixer.md). The reasons are the review's own, proved on the board (js/coachwords.js); where none can be
// proved the line is shown and the sentence only says how the game stands after it. Pure: no DOM, no engine.
import { Chess } from '../lib/chess.js';
import { coachWhy, coachBetter } from './coachwords.js';
import { explainBetter, stands, wrongWhy } from './explain.js';
import { closeLine, settled } from './stepnotes.js';
import { tradeOf } from './trade.js';
import { seeGain, VAL, PIECE_NAME } from './core.js';
import { lineOf } from './openfix.js';

export const ANSWER_MIN = 2, ANSWER_MAX = 5; // moves of the answer that are stepped through
export const ANSWER_LONG = 7; // when the fifth leaves a trade half made
// the review's lines that give no reason of their own: only how much worse it got, or only a hint that something was there
const BARE = /^(I found no single|His best answer is |That leaves you )/;
const HINT = /^There was (a (move|chance) here|something to win here)|there was something to win here/;
const CONCRETE = /\bwins\b|\btraps?\b|\btrapping\b|\bpins?\b|\bpinning\b|mate/, VAGUE = /chances|not the best|clearly weaker|even trade/;
const PRICED = /\bwins\b|\bdown\b|\blost\b|mate/;
const PRICE = /\bwins him\b|\btakes it\b|captures it|takes your|Now he can |Now \S+ (takes|wins) /;
const play = (c, u) => { try { return c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { return null; } };
const BANDS = ['winning', 'clearly better', 'a bit better', 'about equal', 'a bit worse', 'clearly worse', 'losing', 'getting mated'];
const bandOf = s => BANDS.findIndex(b => s.startsWith(b));
const fenAfter = (fen, ucis) => { const c = new Chess(fen); for (const u of ucis) if (!play(c, u)) break; return c.fen(); };

export const STANDING = {
  missed: 'The material stays even, but there was something to win here.',
  gone: 'The material stays even, but your advantage is gone.',
  less: 'The material stays even, but much of your advantage is gone.',
  theirs: 'The material stays even, but your opponent comes out with the better game.',
  more: 'The material stays even, but your opponent gets further ahead.',
  falls: 'After these moves your opponent has the better game.',
  smaller: 'After these moves much of your advantage is gone.',
  lost: 'After these moves your advantage is gone.',
};

// how the game stands after the shown moves, in plain words, against how it stood with the right move
function standing(f, mine, reply, moves, hinted) {
  const net = tradeOf(f.fen, moves, f.color, moves.length).net, after = fenAfter(f.fen, moves), equal = BANDS.indexOf('about equal');
  const was = bandOf(stands(mine, f.color, f.fen)), now = bandOf(stands(reply, f.color, after));
  if (net) return now < equal ? STANDING.smaller : now === equal && was < equal ? STANDING.lost : STANDING.falls;
  if (hinted) return STANDING.missed;
  if (now < equal) return STANDING.less;
  if (now === equal) return was < equal ? STANDING.gone : STANDING.falls;
  return was > equal ? STANDING.more : STANDING.theirs;
}

// how many moves of the answer to step through: as many as the reason needs, ending where no trade is half made
function length(start, pv, want) {
  const ok = n => settled(fenAfter(start, pv.slice(0, n))), n = Math.max(ANSWER_MIN, Math.min(ANSWER_MAX, want, pv.length));
  for (let k = n; k <= Math.min(ANSWER_LONG, pv.length); k++) if (ok(k)) return k;
  for (let k = n - 1; k >= ANSWER_MIN; k--) if (ok(k)) return k;
  return n;
}

// the wrong move `uci` from the fault's position: -> { moves: [the move, then the answer that punishes it], says: [sentences], proved } or
// null when the check kept no line for it. `proved`: the sentences name a reason; else they say how the game stands after the moves
export function whyWrong(f, rec, uci) {
  const his = lineOf(rec, f.color, uci), right = lineOf(rec, f.color, f.right.uci);
  if (!his || !right || !his.reply.pv.length) return null;
  const c = new Chess(f.fen); if (!play(c, uci)) return null;
  const why = coachWhy({ fenBefore: f.fen, uci, me: f.color, mine: right.mine, reply: his.reply });
  const named = why.lines.filter(l => !BARE.test(l) && !HINT.test(l)), pv = his.reply.pv;
  let said = named.slice(0, named[1] && PRICE.test(named[1]) ? 2 : 1);
  if (!said.length) { // the review's other proofs: what his answer wins, or the win that was missed
    const one = wrongWhy({ before: f.fen, uci, me: f.color, san: c.history().pop(), after: c.fen(), reply: his.reply, mine: { l: [right.mine] } });
    if (one && CONCRETE.test(one) && !VAGUE.test(one)) said = [one];
  }
  const moves = [uci, ...pv.slice(0, length(c.fen(), pv, said.length ? Math.max(why.plies, 4) : 4))];
  // what is gone at the end of the shown moves, where the reason does not say it itself (closeLine: '' when a trade is half made)
  const price = tradeOf(f.fen, moves, f.color, moves.length).net > 0 && !said.some(l => PRICED.test(l)) ? closeLine(f.fen, moves, f.color, '', said) : '';
  const says = [...said, ...(price ? [price] : [])];
  return { moves, says: says.length ? says : [standing(f, right.mine, his.reply, moves, why.lines.some(l => HINT.test(l)))], proved: !!says.length };
}

export const stopsText = (san, answer) => `${san} stops ${answer}.`;
export const keepsText = (san, piece) => `${san} keeps your ${piece}.`;
const ORDER = ['q', 'r', 'b', 'n', 'p'];
// the piece the wrong move's line takes for good is still his after the move to learn -> the sentence or ''
function keeps(f, right, his) {
  const pv = his.reply.pv, bad = his.mine.pv.slice(0, 1 + length(fenAfter(f.fen, [his.mine.pv[0]]), pv, ANSWER_MAX)), good = right.mine.pv.slice(0, bad.length + 1);
  if (tradeOf(f.fen, bad, f.color, bad.length).net <= 0 || tradeOf(f.fen, good, f.color, good.length).net > 0) return '';
  const taken = moves => { const c = new Chess(f.fen); return moves.map(u => play(c, u)).filter(m => m && m.captured && m.color !== f.color).map(m => m.captured); };
  const also = taken(good), worst = taken(bad).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b))[0], san = new Chess(f.fen);
  return worst && !also.includes(worst) ? keepsText(play(san, f.right.uci).san, PIECE_NAME[worst]) : '';
}
// the move to learn stops the very answer that punishes the wrong one: a capture or a check that cannot be made after it, or that then takes
// nothing, or loses more than it takes; a quiet answer only when it cannot be made at all. Not the taking of the piece the wrong move put
// there (any other move "stops" that), and not when the move to learn gives check (for one move anything stops). -> the sentence or ''
function stops(f, wrong, answer) {
  const bad = new Chess(f.fen), w = play(bad, wrong), a = w && play(bad, answer);
  const good = new Chess(f.fen), r = play(good, f.right.uci);
  if (!a || !r || good.inCheck() || (a.captured && a.to === w.to)) return '';
  const forcing = !!a.captured || bad.inCheck(), then = play(good, answer);
  if (!then) return stopsText(r.san, a.san);
  if (!forcing) return '';
  if (then.captured) return a.captured && seeGain(good.fen(), then.to) > VAL[then.captured] ? stopsText(r.san, a.san) : '';
  return good.inCheck() ? '' : stopsText(r.san, a.san);
}

// one sentence why the move to learn is better, best of all tied to the wrong one (`wrong`: its uci, or null). `authored`: the words his line
// has for it. '' when nothing can be said
export function whyRight(f, rec, wrong, authored = '') {
  const right = lineOf(rec, f.color, f.right.uci), his = wrong && lineOf(rec, f.color, wrong), answer = his && his.reply.pv[0];
  const stop = answer ? stops(f, wrong, answer) : '';
  if (stop) return stop;
  if (authored.split(/\s+/).length >= 3) return authored; // (a word or two, "Develop.", says nothing)
  const kept = his && right && answer ? keeps(f, right, his) : '';
  if (kept) return kept;
  if (!right) return '';
  const own = t => t.startsWith(f.right.san + ' ') && !/ itself loses | are /.test(t);
  const does = his && coachBetter({ fenBefore: f.fen, uci: wrong, me: f.color, mine: right.mine, reply: his.reply }).find(own);
  if (does) return does;
  return explainBetter({ fenBefore: f.fen, best: f.right.uci, betterLine: right.mine.pv, betterEval: right.mine, me: f.color, played: wrong }).find(own) || '';
}
