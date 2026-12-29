// The coach's words after a move in Play the coach: at most two sentences, every one proved on the board (docs/specs/2026-12-29-coach-words.md).
// coachWhy: what is wrong with the move (never naming the better one: the retry is still open). coachBetter: what the better move does, shown
// only once the move is kept. The order of the reasons: mate or a draw, a pawn that queens, material (what the line does, then what it wins),
// a fact about the pawns, the king or the pieces that lasts to the end of the line, a quiet reason, his best answer and how you stand.
// Pure (no DOM). Hebrew: js/i18n-he-coach.js; tests/coachwords.test.mjs, and tests/coachcheck.mjs: a second reader that proves every sentence.
import { Chess } from '../lib/chess.js';
import { PIECE_NAME, takenOf, seeGain, attacksFrom, cpDropOf, winFor } from './core.js';
import { tradeOf, settledTrade, settle, wonWords, ORDER } from './trade.js';
import { threatLine, shapeLine, trapsMine, betterFact, missedFact } from './facts.js';
import { mateWords, stands, _answerLine } from './explain.js';
import { cause } from './cause.js';

const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const FILES = 'abcdefgh';
const other = col => (col === 'w' ? 'b' : 'w');
const relRank = (sq, col) => (col === 'w' ? +sq[1] : 9 - +sq[1]);
const fileNo = sq => FILES.indexOf(sq[0]);
const pieces = c => c.board().flat().filter(Boolean);
const play = (c, u) => { try { return c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { return null; } };
const isPiece = (p, type, col) => !!p && p.type === type && p.color === col;

/* ---- a line of moves, and what it comes to ---- */
const LONG = 14; // half-moves of a line that are read, the move itself among them: further on an engine's line is a guess
// -> [{ fen, m }], index = half-moves from `fen`. (An exchange that is under way there is read to its end, four half-moves more at the most.)
function along(fen, ucis) {
  const c = new Chess(fen), out = [{ fen, m: null }];
  for (const [i, u] of ucis.slice(0, LONG + 4).entries()) { const m = play(c, u); if (!m || (i >= LONG && !m.captured)) break; out.push({ fen: c.fen(), m }); }
  return out;
}
// a pawn that walks in with the next move: nothing in front of it, and nothing of the other side can take the queen
const runsIn = (c, p) => { const to = p.square[0] + (p.color === 'w' ? 8 : 1); return p.type === 'p' && relRank(p.square, p.color) === 7 && !c.get(to) && !c.attackers(to, other(p.color)).length; };
const passTurn = fen => { const f = fen.split(' '); f[1] = other(f[1]); f[3] = '-'; return f.join(' '); };
// the most the side to move can win from here by captures and new queens, free to stop at any point
function toWin(fen) {
  const c = new Chess(fen), worth = m => (VAL[m.captured] || 0) + (m.promotion ? VAL.q - 1 : 0);
  const best = (deep, need) => { // (need: more than this changes nothing for the caller)
    let top = 0;
    for (const m of deep > 7 ? [] : c._moves({ legal: true }).filter(z => z.captured || z.promotion === 'q').sort((a, b) => worth(b) - worth(a) || VAL[a.piece] - VAL[b.piece])) {
      if (worth(m) <= top) break; // (sorted: none of the rest can bring more)
      c._makeMove(m); const v = worth(m) - best(deep + 1, worth(m) - top); c._undoMove();
      if (v > top) top = v; if (top >= need) break;
    }
    return top;
  };
  return best(0, 99);
}
// nothing is pending: no check, no capture that wins anything for either side, whoever is to move, no pawn about to queen
function quiet(fen) {
  const c = new Chess(fen);
  return !c.isCheck() && !pieces(c).some(p => runsIn(c, p)) && !toWin(fen) && !toWin(passTurn(fen));
}
// Where the line ends for the count: its last quiet point, not more than four half-moves before its last move (else it was cut in the middle of
// something, and no count can be named). `who` gains by the line: with him to move and more to take, what he has is his already and the count is the
// least of it, as long as the other side could win nothing back if it were to move, and wins nothing back in the moves that are left.
// Never more than what is there at the very end (with him to move there, what he can still take counts). -> { k, t (js/trade.js shape: what `me` is down there) } or null
function endOf(line, ucis, me, who) {
  const last = line.length - 1, end = new Chess(line[last].fen), his = end.turn() === who ? settledTrade(line[last].fen, [], me, 0).net : 0, past = ucis[last] && play(new Chess(line[last].fen), ucis[last]);
  const back = past && past.color !== who && past.captured ? Math.max(0, seeGain(line[last].fen, past.to)) : 0; // (the move just past the last one read takes something back)
  const sum = k => tradeOf(line[0].fen, ucis, me, k), good = k => sum(k).net * (who === me ? -1 : 1), final = good(last) + his * (who === me ? -1 : 1) - back;
  // a piece of his that took something and stands there to be taken by the next move: the line stops in the middle of a trade (a pawn that way does not undo a piece)
  const loose = end.turn() === who ? 0 : Math.max(0, ...line.map((x, i) => (x.m && x.m.captured && x.m.color === who && !line.slice(i + 1).some(z => z.m.from === x.m.to || z.m.to === x.m.to) ? seeGain(line[last].fen, x.m.to) : 0)));
  const holds = v => v <= Math.max(end.turn() === who ? final : Math.min(final, good(last) - loose), 0) || (loose < 2 && v >= 3 && v <= final);
  const has = (fen, k) => { const c = new Chess(fen); return c.turn() === who && !c.isCheck() && !pieces(c).some(p => p.color !== who && runsIn(c, p)) && !toWin(passTurn(fen))
    && !line.some((x, j) => j > k && good(j) < good(k)); };
  // the line stops on a fresh capture of his, no answer shown: a piece taken so leaves no count at all, a pawn is left out of it
  const m = line[last].m, before = line.slice(1, last).reverse().find(z => z.m.to === m.to || z.m.from === m.to), fresh = !past && m.captured && m.color === who && !(before && before.m.captured && before.m.to === m.to); // (not when it takes what had taken there)
  if (fresh && VAL[m.captured] >= 3) return null;
  for (const done of [quiet, has]) for (let k = fresh ? last - 1 : last; k >= 1 && k >= line.length - 5; k--) if (done(line[k].fen, k) && holds(good(k))) return { k, t: sum(k) };
  return null;
}

// a line with no quiet end: the most `me` can be down there, over its last two moves, once the captures still open are played out
const atWorst = (line, ucis, me) => Math.max(...[line.length - 1, line.length - 2].filter(k => k > 0).map(k => settledTrade(line[k].fen, [], me, 0).net + tradeOf(line[0].fen, ucis, me, k).net));

/* ---- a count in words ---- */
// the pieces by name, when the line shows each of them taken: "a rook for a knight"; else '' (and no count is said)
function amount(line, k, t, me) {
  const taken = { mine: {}, his: {} };
  for (const x of line.slice(1, k + 1)) if (x.m.captured) { const side = x.m.color === me ? taken.his : taken.mine; side[x.m.captured] = (side[x.m.captured] || 0) + 1; }
  const { m, h } = settle(t), queened = line.slice(1, k + 1).some(x => x.m.promotion), seen = !queened && !t.promo && ORDER.every(p => m[p] <= (taken.mine[p] || 0) && h[p] <= (taken.his[p] || 0));
  const w = seen ? wonWords(t) : '';
  return /worth/.test(w) ? '' : w;
}

/* ---- positional facts: things a position has against `me`. Each -> [{ key, squares }] ---- */
const pawnsAt = (ps, col) => ps.filter(p => p.type === 'p' && p.color === col);
const onFile = (list, f) => list.filter(p => fileNo(p.square) === f);
function doubled(c, me) {
  const mine = pawnsAt(pieces(c), me);
  return [...FILES].map((_, f) => onFile(mine, f)).filter(l => l.length > 1)
    .map(l => ({ key: 'doubled:' + l[0].square[0], squares: l.map(p => p.square).sort((a, b) => relRank(a, me) - relRank(b, me)).slice(0, 2) }));
}
function isolated(c, me) {
  const mine = pawnsAt(pieces(c), me);
  return [...FILES].map((_, f) => (onFile(mine, f).length && !onFile(mine, f - 1).length && !onFile(mine, f + 1).length ? { key: 'isolated:' + FILES[f], squares: [onFile(mine, f)[0].square] } : null)).filter(Boolean);
}
function passed(c, me) {
  const him = other(me), ps = pieces(c), mine = pawnsAt(ps, me);
  return pawnsAt(ps, him).filter(p => ![-1, 0, 1].some(d => onFile(mine, fileNo(p.square) + d).some(q => relRank(q.square, him) > relRank(p.square, him))))
    .map(p => ({ key: 'passed:' + p.square[0], squares: [p.square], quiet: relRank(p.square, him) < 4 })); // (one far back is counted, not spoken of)
}
// his knight in the middle, held by his pawn, where no pawn of mine can come to hit it, and I cannot win it
function outpost(c, me) {
  const him = other(me), ps = pieces(c), mine = pawnsAt(ps, me);
  return ps.filter(n => {
    const f = fileNo(n.square), r = relRank(n.square, me);
    return n.type === 'n' && n.color === him && f >= 2 && f <= 5 && r >= 3 && r <= 4 && pawnsAt(ps, him).some(q => Math.abs(fileNo(q.square) - f) === 1 && relRank(q.square, me) === r + 1)
      && ![f - 1, f + 1].some(g => onFile(mine, g).some(q => relRank(q.square, me) < r)) && seeGain(c.fen(), n.square) < 1;
  }).map(n => ({ key: 'outpost:' + n.square, squares: [n.square] }));
}
const seventh = (c, me) => pieces(c).filter(r => r.type === 'r' && r.color !== me && relRank(r.square, me) === 2 && seeGain(c.fen(), r.square) < 1).slice(0, 1).map(r => ({ key: 'seventh', squares: [r.square] }));
const bishops = (ps, col) => new Set(ps.filter(p => p.type === 'b' && p.color === col).map(p => (fileNo(p.square) + +p.square[1]) % 2)).size;
const pair = (c, me) => { const ps = pieces(c); return bishops(ps, other(me)) === 2 && ps.filter(p => p.type === 'b' && p.color === me).length < 2 ? [{ key: 'pair', squares: [] }] : []; };
// my king on a wing of its first rank, queens on: a file beside it with no pawn of mine at all (the square: where that file's pawn stood)
function cover(c, me, before) {
  const ps = pieces(c), k = ps.find(p => p.type === 'k' && p.color === me).square, kf = fileNo(k);
  if (relRank(k, me) !== 1 || (kf > 2 && kf < 5) || !ps.some(p => p.type === 'q' && p.color !== me)) return [];
  const mine = pawnsAt(ps, me), was = pawnsAt(pieces(before), me);
  return [kf - 1, kf, kf + 1].filter(f => f >= 0 && f <= 7 && !onFile(mine, f).length).map(f => onFile(was, f).find(p => relRank(p.square, me) <= 3)).filter(Boolean)
    .map(p => ({ key: 'cover:' + p.square[0], squares: [p.square] }));
}
const rights = (fen, me) => (fen.split(' ')[2] || '').split('').some(x => x !== '-' && (x === x.toUpperCase()) === (me === 'w'));
const castled = m => !!m && /[kq]/.test(m.flags);
// gone: no right left and no castle played by me on the way there
const noCastle = (line, k, me) => !rights(line[k].fen, me) && !line.slice(1, k + 1).some(x => castled(x.m) && x.m.color === me);

const KINDS = { outpost, cover, seventh, passed, doubled, isolated, pair };
// `now`: my move itself made it (else it comes in the line after it)
function factWords(kind, [a, b], now, san) {
  const lead = now ? `After ${san}, ` : `In the line after ${san}, `;
  return kind === 'castle' ? (now ? `After ${san} you can no longer castle.` : `In the line after ${san}, you lose the right to castle.`)
    : lead + { outpost: `his knight stands on ${a}, and none of your pawns can chase it away.`, cover: `your king has lost the pawn from ${a} that covered it.`,
      seventh: `his rook gets to your second rank, on ${a}.`, passed: `he gets a passed pawn on ${a}.`, doubled: `your pawns are doubled, on ${a} and ${b}.`,
      isolated: `your pawn on ${a} is left with no pawn beside it to protect it.`, pair: 'he has both bishops and you do not.' }[kind];
}
// One lasting difference between the line after my move and the best line: there by his second answer, there at every turn of mine from then on
// and at the end, and at no point of the best line. The caller has made sure that no material is lost. -> the sentence, or ''.
export function positionFact({ fenBefore, uci, me, reply, best }) {
  const bad = along(fenBefore, [uci, ...reply.pv]), good = along(fenBefore, best.pv);
  if (bad.length < 5 || good.length < 4) return '';
  const start = new Chess(fenBefore), san = bad[1].m.san, last = bad.length - 1;
  const boards = line => line.map(x => new Chess(x.fen)), badC = boards(bad), goodC = boards(good).slice(1);
  if (rights(fenBefore, me) && noCastle(bad, Math.min(4, last), me) && !good.some((x, k) => k && noCastle(good, k, me)) && pieces(badC[last]).some(p => p.type === 'q' && p.color !== me))
    return factWords('castle', [], noCastle(bad, 1, me), san);
  const hard = !!bad[2].m.captured && /[+#]/.test(bad[2].m.san); // (a capture with check is the point of his answer, not the pawn it leaves alone)
  for (const [kind, find] of Object.entries(KINDS)) {
    if (kind === 'isolated' && hard) continue;
    const at = badC.map(c => find(c, me, start)), was = at[0].length, most = Math.max(was, ...goodC.map(c => find(c, me, start).length));
    // (only a higher count is news: an isolated b-pawn that becomes an isolated c-pawn is not)
    for (const f of at[last]) {
      if (f.quiet || at[0].some(g => g.key === f.key)) continue;
      if (goodC.some(c => find(c, me, start).some(g => g.key === f.key))) continue;
      const has = k => at[k].length > most && at[k].some(g => g.key === f.key);
      let first = 1; while (first < last && !has(first)) first++;
      if (first > 4 || badC.some((c, k) => k > first && (c.turn() === me || k === last) && !has(k))) continue;
      // ("After X, your pawn on h5": the squares as they are right after X, not where the line has taken them since)
      return factWords(kind, (first === 1 ? at[1].find(g => g.key === f.key) : f).squares, first === 1, san);
    }
  }
  return '';
}

/* ---- what the line that wins material does ---- */
// a pawn that is less than half of what the move cost is not the reason: it is not named as what he takes
const SMALL = drop => drop > 2;
const TAKES_PAWN = /tak(?:es|ing) your pawn on/;
const FORKS = { n: 'knight fork', p: 'pawn fork' };
// his move `k` of the line hits two pieces of mine and he takes one of them there with one of his next two moves. -> { type, san, targets } or null
function forkAt(line, k, me) {
  const c = new Chess(line[k].fen), m = line[k].m;
  if (m.promotion) return null;
  const hit = attacksFrom(c, m.to).map(sq => ({ sq, p: c.get(sq) })).filter(x => x.p && x.p.color === me && (x.p.type === 'k' || VAL[x.p.type] >= 3 || (m.piece !== 'p' && !c.attackers(x.sq, me).length)));
  const got = [k + 2, k + 4].map(i => line[i]).find((x, i) => x && x.m.captured && hit.some(h => h.sq === x.m.to && h.p.type === x.m.captured)
    && !line.slice(k + 1, k + 2 + 2 * i).some(y => y.m.from === x.m.to || y.m.to === x.m.to)); // (the piece it hit, still standing there)
  if (!got || hit.length < 2) return null;
  const first = hit.find(h => h.sq === got.m.to), rest = hit.filter(h => h !== first && (h.p.type === 'k' || seeGain(c.fen(), h.sq) >= 1)).sort((a, b) => (VAL[b.p.type] || 99) - (VAL[a.p.type] || 99));
  if (!rest.length || rest[0].p.type === 'p') return null; // (two pawns, or a piece and a pawn: not what the word fork is for)
  if (seeGain(line[k].fen, m.to) >= 1) return null;
  return { type: FORKS[m.piece] || 'double attack', san: m.san, targets: [first, rest[0]] };
}
// the same by the look of the board alone: a piece of his that nobody can take hits two of mine (not pawns), and could win either
function twoHit(line, k, me) {
  const c = new Chess(line[k].fen), m = line[k].m, hit = attacksFrom(c, m.to).map(sq => ({ sq, p: c.get(sq) })).filter(x => x.p && x.p.color === me && VAL[x.p.type] >= 3 && seeGain(c.fen(), x.sq) >= 1);
  return c.isCheck() || hit.length < 2 || m.piece === 'k' ? null : { type: FORKS[m.piece] || 'double attack', san: m.san, targets: hit.sort((a, b) => VAL[b.p.type] - VAL[a.p.type]).slice(0, 2) };
}
const forkWords = f => `is a ${f.type}: it hits your ${f.targets.map(x => `${PIECE_NAME[x.p.type]} on ${x.sq}`).join(' and ')}.`;
// the piece that stood on `sq` after my move, taken there by one of his next moves before it could leave
const fallsAt = (line, sq) => { const k = line.findIndex((x, i) => i >= 4 && i <= 8 && i % 2 === 0 && x.m.captured && x.m.to === sq); return k > 0 && !line.slice(3, k).some(x => x.m.from === sq || x.m.to === sq); };
// his capture that the loss comes from: the most valuable piece of the count, the first time it is taken
function fallOf(line, k, t) {
  const { m } = settle(t), kind = x => ('nb'.includes(x) ? 'n' : x), want = new Set(ORDER.filter(p => m[p] > 0).map(kind));
  // (a capture that is taken back at once for as much, or that only takes back what was just taken there, is half of a trade, not what he wins)
  const half = (a, b) => !!(a && b && a.captured && b.captured && b.to === a.to), swap = i => { const a = line[i].m, b = line[i + 1] && line[i + 1].m, z = line[i - 1].m; return (half(a, b) && VAL[b.captured] >= VAL[a.captured]) || (half(z, a) && VAL[z.captured] >= VAL[a.captured]); };
  const takes = line.slice(0, k + 1).map((x, i) => ({ i, m: x.m })).filter(x => x.i >= 2 && x.i % 2 === 0 && x.m.captured && !swap(x.i));
  const of = list => list.sort((a, b) => VAL[b.m.captured] - VAL[a.m.captured] || a.i - b.i)[0];
  return of(takes.filter(x => want.has(kind(x.m.captured)))) || null;
}
// -> { lines (one or two sentences), plies (moves of his the demo needs) }
function lossLines(x, leaves) {
  const { fenBefore, uci, me, bad, san, reply, loss } = x, after = bad[1].fen, y = bad[2].m, end = loss.words ? [`The line wins him ${loss.words}.`] : leaves;
  const fall = fallOf(bad, loss.k, loss.t), out = (first, k = 2) => ({ lines: [first, ...end], plies: Math.max(k + 1, fall ? fall.i : 0) }), keep = first => ({ ...out(first), keep: true }); // (keep: no cause takes its place)
  const trap = trapsMine(after, reply.pv[0], takenOf(fenBefore, uci));
  const dear = trap && !trap.pinned && bad[4] && bad[3].m.from === trap.square && bad[3].m.captured && bad[4].m.captured && bad[4].m.to === bad[3].m.to; // (caught, it sells itself for what it can get)
  if (trap && (dear || fallsAt(bad, trap.square))) return keep(trap.pinned ? `After ${san}, ${y.san} pins your ${PIECE_NAME[trap.piece]} on ${trap.square} to your king.` : `After ${san}, ${y.san} traps your ${PIECE_NAME[trap.piece]} on ${trap.square}.`);
  // not when he takes it in the better line as well, and not when he only takes back what my move took
  const both = x.good.some((z, i) => i && i % 2 === 0 && z.m.captured && VAL[z.m.captured] >= VAL[y.captured] && z.m.to === y.to && !(x.good[i - 1].m.captured && x.good[i - 1].m.to === y.to)), back = bad[1].m.captured && VAL[bad[1].m.captured] >= VAL[y.captured];
  const first = fall && ((fall.i === 2 && seeGain(after, y.to) >= 1) || ((VAL[y.captured] > VAL[fall.m.captured] || (loss.words && VAL[y.captured] >= 3 && VAL[y.captured] >= loss.net)) && seeGain(after, y.to) >= loss.net - 1 && seeGain(after, y.to) >= 1));
  if (first && !both && !back && !y.flags.includes('e') && (loss.words || VAL[y.captured] >= loss.net - 1)) return { lines: [canTake(x, y), ...(loss.words ? [`He captures it with ${y.san}, and the line wins him ${loss.words}.`] : leaves)], plies: 3 };
  const forks = [2, 4, 6].map(k => (bad[k] ? { k, f: forkAt(bad, k, me) } : {})).find(v => v.f && v.k < loss.k);
  if (forks && forks.k === 2) return out(`After ${san}, ${forks.f.san} ${forkWords(forks.f)}`);
  const answer = _answerLine(after, reply.pv[0], me, reply.pv, takenOf(fenBefore, uci)), disc = /against your \w+ on ([a-h][1-8]): a discovered attack\./.exec(answer);
  if (disc && fallsAt(bad, disc[1])) return keep(answer.replace(/(a discovered attack\.).*$/, '$1'));
  const pin = shapeLine(after, reply.pv[0], me), pinned = /pinning your \w+ on ([a-h][1-8]) /.exec(pin);
  if (pinned && fallsAt(bad, pinned[1])) return keep(pin);
  const threat = threatLine(after, reply.pv[0], me), hit = /attacking your \w+ on ([a-h][1-8])\.$/.exec(threat);
  if (threat && seeGain(bad[2].fen, y.to) < 1 && (!hit || fallsAt(bad, hit[1]))) return out(tookFirst(x, threat));
  if (forks && (!fall || forks.k < fall.i)) return out(`In the line after ${san}, ${forks.f.san} ${forkWords(forks.f)}`, forks.k + 2);
  if (fall && fall.i > 2) return out(`He answers ${y.san}, and ${fall.i === 4 ? 'then' : 'later'} ${fall.m.san} takes your ${PIECE_NAME[fall.m.captured]} on ${fall.m.flags.includes('e') ? fall.m.to[0] + fall.m.from[1] : fall.m.to}.`);
  return { lines: loss.words ? [`His best answer is ${y.san}, and the line that follows wins him ${loss.words}.`] : [], plies: loss.k };
}

// he simply takes something the move left to be won, and the better move does not, but the line has no count that can be named. -> a sentence or ''
function hangOf({ fenBefore, uci, me, bad, good, san, swing }, drop) {
  const y = bad[2].m, sq = y.to, won = seeGain(bad[1].fen, sq), p = new Chess(good[1].fen).get(sq);
  if (!y.captured || y.flags.includes('e') || won < 1 || won > drop * 1.5 + 2 || drop < 0.6 || (swing !== null && swing < (won >= 2 ? 0 : 1) && !(won >= 2 && drop >= won))) return ''; // (the evaluation bears it out, whatever the better line gives up for something else)
  if (bad[1].m.captured && VAL[bad[1].m.captured] >= won) return ''; // (he takes back what the move took)
  if (good.some((z, i) => i && i % 2 === 0 && z.m.captured && z.m.to === sq) || (p && p.color === me && seeGain(good[1].fen, sq) >= 1)) return '';
  return canTake({ fenBefore, uci, me, san }, y);
}
function canTake({ fenBefore, uci, me, san }, y) {
  const stood = isPiece(new Chess(fenBefore).get(y.to), y.captured, me) && y.to !== uci.slice(0, 2) && seeGain(fenBefore, y.to) >= 1;
  return stood ? `Your ${PIECE_NAME[y.captured]} on ${y.to} was already under attack, and ${san} didn't deal with it.` : `After ${san}, your ${PIECE_NAME[y.captured]} on ${y.to} can be taken.`;
}

// his answer captures and also attacks: what it takes is said before what it attacks (not when the capture only takes back). -> a sentence
function tookFirst({ bad, drop, loss }, said) {
  const y = bad[2].m, t = /attacking your (\w+) on ([a-h][1-8])\.$/.exec(said), back = bad[1].m.captured && y.captured && VAL[bad[1].m.captured] >= VAL[y.captured];
  if (!t || !y.captured || back || y.flags.includes('e') || (y.captured === 'p' && SMALL(drop) && !(loss && loss.net > 1))) return said;
  return `He answers ${y.san}, taking your ${PIECE_NAME[y.captured]} on ${y.to} and attacking your ${t[1]} on ${t[2]}.`;
}

// what his best answer threatens, when nothing is lost yet: a piece it newly attacks and can win, and not after the better move as well
function attackOf(x) {
  const { fenBefore, uci, me, bad, reply, mine } = x;
  const c = new Chess(fenBefore), queen = /^(.* his \w+ on ([a-h][1-8]) against your queen on ([a-h][1-8]): a discovered attack\.)/.exec(_answerLine(bad[1].fen, reply.pv[0], me, reply.pv, takenOf(fenBefore, uci)));
  if (!play(c, mine.pv[0])) return '';
  const same = fen => { const d = new Chess(fen); return !!play(d, reply.pv[0]) && isPiece(d.get(queen[3]), 'q', me) && d.attackers(queen[3], other(me)).includes(queen[2]); };
  if (queen && !new Chess(bad[2].fen).isCheck() && seeGain(bad[2].fen, bad[2].m.to) < 1 && seeGain(bad[2].fen, queen[3]) >= 3 && !same(c.fen())) return queen[1]; // (a queen for a queen is no threat)
  const said = threatLine(bad[1].fen, reply.pv[0], me), t = /attacking your (\w+) on ([a-h][1-8])\.$/.exec(said);
  if (!said || seeGain(bad[2].fen, bad[2].m.to) >= 1 || (bad[2].m.captured && bad[2].m.captured !== 'p') || (t && t[1] === 'pawn' && /\+/.test(bad[2].m.san))) return ''; // (a piece that can simply be taken threatens nothing; and what he took, or the check, is the point then)
  const there = threatLine(c.fen(), reply.pv[0], me), d = new Chess(c.fen()), m = play(d, reply.pv[0]), say = tookFirst(x, said);
  if (!t || !m) return /threatening mate/.test(there) ? '' : say;
  if (seeGain(d.fen(), m.to) >= 1) return say; // (after the better move he cannot even go there)
  return new RegExp(`attacking your ${t[1]}|threatening mate`).test(there) || attacksFrom(d, m.to).some(sq => { const p = d.get(sq); return p && p.color === me && PIECE_NAME[p.type] === t[1]; }) ? '' : say;
}

// The last thing to say before the bare verdict: what his best answer does, told and not blamed on the move (the better move may allow it too, but
// the best line does not show it): it takes something for good, or hits something it can win. -> a sentence or ''
function answerDoes(x) {
  const { me, bad, good, reply, swing, down } = x;
  const y = bad[2].m, sq = y.to, his = good.map((z, i) => ({ i, m: z.m })).filter(z => z.i && z.i % 2 === 0 && z.m.to === sq);
  const back = bad[1].m.captured && y.captured && VAL[bad[1].m.captured] >= VAL[y.captured], safe = seeGain(bad[2].fen, sq) < 1;
  const f = safe && !y.promotion && (forkAt(bad, 2, me) || twoHit(bad, 2, me)), g = z => { const o = twoHit(good, z.i, me); return o && f.targets.every(t => o.targets.some(u => u.sq === t.sq)); };
  if (f && !his.some(g)) return `After ${bad[1].m.san}, ${f.san} ${forkWords(f)}`;
  if (y.captured && !back) return y.flags.includes('e') || (y.captured === 'p' && SMALL(x.drop)) || (swing !== null && (swing < 0 || down < 1)) || seeGain(bad[1].fen, sq) < VAL[y.captured] || his.some(z => z.m.captured) ? '' : `He answers ${y.san}, taking your ${PIECE_NAME[y.captured]} on ${sq}.`;
  return !safe || his.some(z => (z.i === 2 || !standing(x).was) && z.m.piece === y.piece) ? '' : threatLine(bad[1].fen, reply.pv[0], me);
}

/* ---- the quiet reasons: said only where nothing above finds one ---- */
// what the retry box may say of an idea that was missed: its kind, never the move, and only when it does not point at a single move
export const QUIET_WIN = 'There was something to win here, and it starts with a quiet move, not with a capture or a check.';
export const QUIET_HIT = 'There was something to win here, and no capture or check starts it: look for a move that attacks one of his pieces.';
export const TEMPO = 'There was a move here that gains time: it attacks one of his pieces, and he has to spend a move on it.';
const RANK_WORD = { 6: 'sixth', 7: 'seventh' };
const freePawns = (c, col) => passed(c, other(col)).map(p => p.squares[0]).sort((a, b) => relRank(b, col) - relRank(a, col)); // (furthest first)
const furthest = (c, col) => { const [sq] = freePawns(c, col); return sq ? relRank(sq, col) : 1; };
// the pieces of his that this quiet move newly hits, and could win if he did nothing
function kicks(fen, m) {
  if (m.captured || m.promotion) return [];
  const before = new Chess(fen), after = play(new Chess(fen), m.from + m.to).after, c = new Chess(after);
  const hit = c.isCheck() ? [] : attacksFrom(c, m.to).filter(sq => { const p = c.get(sq); return p && p.color !== m.color && VAL[p.type] >= 3 && !before.attackers(sq, m.color).includes(m.from); });
  return hit.length && seeGain(after, m.to) < 1 ? hit.filter(sq => seeGain(passTurn(after), sq) >= 1) : [];
}
// (a hint that fits one move only would give it away)
const manyKick = fen => new Chess(fen).moves({ verbose: true }).filter(o => kicks(fen, o).length).length > 1;
function gainsTime({ fenBefore, bad, good }) {
  const m = good[1].m, z = good[2] && good[2].m;
  if (!z || z.captured || /[+#]/.test(z.san) || !kicks(fenBefore, m).includes(z.from) || good.slice(3).some(g => g.m.color === z.color && g.m.to === z.from) || kicks(fenBefore, bad[1].m).length) return false;
  if (m.piece === 'k' || bad.slice(2).some(b => b.m.color === m.color && b.m.piece === m.piece && b.m.to === m.to)) return false; // (the same move comes a little later: no time lost)
  return manyKick(fenBefore);
}
// what the line after my move has against me that the best line has at no point. -> { text, plies } or null
function quietFact({ me, bad, good, san, swing, goodEnds, drop }) {
  if (swing !== null && swing >= 1) return null;
  const him = other(me), A = bad.map(z => new Chess(z.fen)), B = good.map(z => new Chess(z.fen)), last = A.length - 1, end = A[last], lead = `In the line after ${san}, `;
  if (swing !== null && goodEnds) {
    const [sq] = freePawns(end, him), was = sq && A[0].get(sq);
    if (sq && relRank(sq, him) >= 6 && !isPiece(was, 'p', him) && seeGain(end.turn() === me ? bad[last].fen : passTurn(bad[last].fen), sq) < 1 && B.slice(1).every(c => furthest(c, him) <= relRank(sq, him) - 2 && !isPiece(c.get(sq), 'p', him)))
      return { text: `${lead}his passed pawn gets as far as ${sq}.`, plies: last };
  }
  const n = Math.min(A.length, B.length), checks = line => line.map((z, i) => (i && i < n && z.m.color === him && /[+#]/.test(z.m.san) ? i : 0)).filter(Boolean), k = checks(bad);
  if (drop >= 2 && k.length > 1 && !checks(good).length && k.slice(0, 2).every(i => !(bad[i + 1] && bad[i + 1].m.to === bad[i].m.to) && pieces(A[Math.min(i + 1, last)]).some(p => isPiece(p, 'q', him))))
    return { text: `${lead}your king comes under fire: he gives check with ${bad[k[0]].m.san} and ${k[1] === k[0] + 2 ? 'then' : 'later'} with ${bad[k[1]].m.san}.`, plies: k[1] };
  return null;
}
// the best line wins something by its eighth half-move and keeps it: a piece that is taken back at once does not count, nor does a trade he has started
const soonWon = ({ me, good, gain }) => {
  const sum = good.slice(0, gain.k + 1).map(z => pieces(new Chess(z.fen)).reduce((n, p) => n + (p.color === me ? 1 : -1) * VAL[p.type], 0));
  return sum.every((v, i) => { const next = sum[i + 1] ?? v; return i < 8 || (good[i].m.color === me ? Math.min(v, next) : good[i].m.captured ? Math.max(v, next) : v) >= sum[0] + 1; });
};
// the pawn that ends on `sq` has already moved within the first four half-moves of the line
function movesSoon(line, sq, me) {
  let at = sq, first = 0;
  for (let i = line.length - 1; i > 0; i--) { const m = line[i].m; if (m.color === me && m.to === at) { at = m.from; first = i; } }
  return first > 0 && first <= 4;
}
// an idea of mine that the best line has. -> a sentence or ''
function quietHint(x) {
  const { fenBefore, me, bad, good, gain, down, swing, goodEnds, drop } = x, m = good[1].m;
  const took = bad[1].m.captured, same = took && good.some(z => z.m && z.m.color === me && z.m.captured === took && z.m.to === bad[1].m.to); // (the move played won it too)
  if (gain && !same && x.after > -0.5 && soonWon(x) && !m.captured && !/[+#]/.test(m.san) && gain.net >= down && (gain.net >= 3 || (drop <= gain.net + 2.5 && x.sound))) return kicks(fenBefore, m).length && manyKick(fenBefore) ? QUIET_HIT : QUIET_WIN;
  if (swing !== null && swing >= 1) return '';
  if (gainsTime(x)) return TEMPO;
  if (swing === null || !goodEnds) return '';
  const end = new Chess(good[good.length - 1].fen), [sq] = freePawns(end, me), r = sq ? relRank(sq, me) : 0, start = freePawns(new Chess(fenBefore), me);
  if (!RANK_WORD[r] || seeGain(end.turn() === me ? passTurn(end.fen()) : end.fen(), sq) >= 1 || (start.length < 2 && start.includes(m.from)) || !movesSoon(good, sq, me)) return '';
  return bad.slice(1).every(z => furthest(new Chess(z.fen), me) <= r - 2) ? `There was a chance here to get a passed pawn going: in the best line it reaches your ${RANK_WORD[r]} rank.` : '';
}

/* ---- how you stand ---- */
const BANDS = ['winning', 'clearly better', 'a bit better', 'about equal', 'a bit worse', 'clearly worse', 'losing'];
const band = (line, me, fen) => { const s = stands(line, me, fen); return BANDS.find(b => s.startsWith(b)) || (s.startsWith('getting mated') ? 'losing' : ''); };
function standing({ fenBefore, bad, me, mine, reply }) {
  const now = band(reply, me, bad[1].fen), was = band(mine, me, fenBefore);
  return { now, was: BANDS.indexOf(was) < BANDS.indexOf(now) ? was : '' };
}
// (the same word before and after: say which way it moved, "you are winning" alone would not be a fault)
// `bare`: the verdict stands alone, so no single reason was found and it says so (the line is then the explanation). False where a sentence
// about the move stands before it.
function verdict(y, { now, was }, bare = true) {
  const i = BANDS.indexOf(now);
  const head = bare ? `I found no single clear reason. Best for him is ${y}: you are` : `His best answer is ${y}`;
  const after = bare ? head : `${head}, and after it you are`, still = bare ? head : `${head}; you are`;
  if (was) return `${after} ${now}, instead of ${was}.`;
  if (i < 3) return `${still} still ${now}, but by less than before.`;
  if (i > 3) return `${still} still ${now}, and now by more.`;
  return `${after} ${now}.`;
}

/* ---- the move, taken apart ---- */
// A count is named when the line that has it ends quiet, the other line is at least a pawn better or worse on the board, and the evaluation
// bears it out: a count much above what the move cost in the evaluation belongs to a line that was cut, or to a sacrifice.
function diagnose({ fenBefore, uci, me, mine, reply }) {
  if (!mine || !mine.pv || !mine.pv.length || !reply || !reply.pv) return null;
  const badU = [uci, ...reply.pv], bad = along(fenBefore, badU), good = along(fenBefore, mine.pv);
  if (bad.length < 2 || good.length < 2) return null;
  const x = { fenBefore, uci, me, mine, reply, bad, good, san: bad[1].m.san, loss: null, gain: null, queens: null, fact: '', attack: '' };
  x.mate = mateWords({ fenBefore, fenAfter: bad[1].fen, uci, me, best: mine, reply });
  const his = l => l.t === 'm' && l.v !== 0 && (l.v > 0) !== (me === 'w');
  if (!x.mate && his(reply) && !his(mine) && bad[2]) x.mate = { allows: `${x.san} allows mate in ${Math.abs(reply.v)}: ${bad[2].m.san} starts it.` }; // (however far: nothing else is worth saying then)
  if (x.mate || bad.length < 3) return x;
  const a = endOf(bad, badU, me, other(me)), b = endOf(good, mine.pv, me, me), drop = cpDropOf(mine, reply, me) / 100, far = mine.t === 'm' || reply.t === 'm' || Math.abs(mine.v) >= 500 || (me === 'w' ? reply.v : -reply.v) <= -300;
  x.swing = a ? a.t.net - (b ? b.t.net : atWorst(good, mine.pv, me)) : null; // (what is on the board after my move's line, against the best line's: pawns lost)
  x.down = a ? a.t.net : 0; x.goodEnds = !!b; x.drop = drop; x.after = (me === 'w' ? 1 : -1) * (reply.t === 'm' ? Math.sign(reply.v) * 99 : reply.v / 100);
  const told = x.swing !== null && x.swing >= 1 && drop >= 0.4 && (far || x.swing <= drop * 1.5 + 2);
  if (told && a.t.net >= 1) x.loss = { k: a.k, t: a.t, net: a.t.net, words: amount(bad, a.k, a.t, me) };
  const ahead = b && pieces(new Chess(good[b.k].fen)).reduce((n, p) => n + (p.color === me ? 1 : -1) * VAL[p.type], 0), worth = (me === 'w' ? 1 : -1) * mine.v / 100;
  x.sound = ahead - worth <= 1.25;
  if (told && b && b.t.net <= -1 && (b.t.net <= -3 || mine.t === 'm' || x.sound)) { // (a pawn or two on the board that the evaluation does not see are won back)
    const t = { mine: b.t.his, his: b.t.mine, net: -b.t.net, promo: b.t.promo }; x.gain = { k: b.k, net: t.net, words: amount(good, b.k, t, other(me)) }; }
  // the better move takes something that was simply there to be taken, and it is still won at the end of the line, whatever the count says
  const m = good[1].m;
  x.free = m.captured && !m.promotion && !m.flags.includes('e') && uci.slice(2, 4) !== m.to && seeGain(fenBefore, m.to) >= VAL[m.captured] && tradeOf(fenBefore, mine.pv, me, good.length - 1).net <= -1 ? VAL[m.captured] : 0;
  const queen = line => line.findIndex(z => z.m && z.m.color !== me && z.m.promotion === 'q'), q = queen(bad);
  if (q > 0 && (queen(good) < 0 || queen(good) >= q + 4) && (!a || a.t.net >= (b ? b.t.net : 0) + 1)) x.queens = { k: q, san: bad[q].m.san };
  // (a fact about pawns or pieces is a reason only while the board is level between the two lines and the move cost no more than a pawn and a half)
  if (x.swing !== null && x.swing < 1 && drop <= 1.5 && !x.queens) x.fact = positionFact({ fenBefore, uci, me, reply, best: mine });
  if (!x.loss && !x.queens) {
    const k = (x.swing === null || x.swing >= 1) && drop >= 0.6 ? [2, 4, 6].find(i => bad[i] && forkAt(bad, i, me)) : 0, f = k && forkAt(bad, k, me);
    x.attack = (f && k > 2 && hangOf(x, drop)) || (f ? `${k > 2 ? 'In the line after' : 'After'} ${x.san}, ${f.san} ${forkWords(f)}` : hangOf(x, drop) || attackOf(x));
  }
  return x;
}
const queenWords = (x, y) => (x.queens.k === 2 ? `He answers ${y}, and his pawn becomes a queen.` : x.queens.k === 4 ? `After ${x.san}, he gets a new queen: ${y}, then ${x.queens.san}.` : `In the line after ${x.san}, his pawn gets through and becomes a queen: ${x.queens.san}.`);

/* ---- a cause looked for only where nothing else gives a reason: the box would be the bare verdict ---- */
const bareSo = x => !x.mate && !x.loss && !x.gain && !x.free && !x.queens && !x.fact && !x.attack && x.bad.length > 3;
// a pawn of his gets through later in his line, where the line was cut for the count before it did (so x.queens does not have it): only a queen
// that stays on the board, none of mine beside it, and none of his in the best line. -> { line, plies } or null
function queensLater(x) {
  const { bad, good, me, drop } = x;
  if (!bareSo(x) || drop < 1.5 || good.some(z => z.m && z.m.color !== me && z.m.promotion) || bad.some(z => z.m && z.m.color === me && z.m.promotion)) return null;
  const q = bad.findIndex(z => z.m && z.m.color !== me && z.m.promotion === 'q'), after = bad[q + 1];
  if (q < 4 || (after && after.m.captured && after.m.to === bad[q].m.to)) return null;
  return { line: queenWords({ ...x, queens: { k: q, san: bad[q].m.san } }, bad[2].m.san), plies: q };
}

const POINT = /taken\.$|deal with it\.$|: it hits your/; // sentences that name what he wins, not only what he threatens
// what the retry box may say of a win that was missed: where to look, never what it wins
export const HINT = 'There was something to win here: look at the captures and checks first.';
// (with one capture or check to look at, "look at them first" is the move itself)
export const PLAIN = 'There was something to win here.';
const oneLook = ({ fenBefore, uci }) => new Set(new Chess(fenBefore).moves({ verbose: true }).filter(m => m.captured || /[+#]/.test(m.san)).map(m => m.from + m.to).filter(u => u !== uci.slice(0, 4))).size < 2;
const look = x => (oneLook(x) ? PLAIN : HINT);
// the men of his that I take in a line, each by the square it stands on at the start, in the order taken. -> [{ id, v }]
function taken(line, me) {
  const at = new Map(), got = [], id = sq => (at.has(sq) ? at.get(sq) : sq);
  for (const { m } of line.slice(1, 9)) {
    if (m.captured && m.color === me) got.push({ id: id(m.flags.includes('e') ? m.to[0] + m.from[1] : m.to), v: VAL[m.captured] });
    at.set(m.to, id(m.from));
  }
  return got;
}
// A win that is small beside what the move cost, that the move made gets as much of, or whose man is taken in the line of the move made as well
// (the first he loses in the best line, or the biggest of the first three) is not what went wrong.
function notMissed({ fenBefore, me, bad, good, drop }, net) {
  if (drop > net + 1.5) return true;
  const count = fen => pieces(new Chess(fen)).reduce((n, p) => n + (p.color === me ? 1 : -1) * VAL[p.type], 0), has = count(bad[Math.min(bad.length, 9) - 1].fen) - count(fenBefore);
  if (has >= 1 && has >= net - 1) return true;
  const want = taken(good, me);
  if (!want.length) return false;
  const big = want.slice(0, 3).reduce((a, b) => (b.v > a.v ? b : a)), also = new Set(taken(bad, me).map(t => t.id));
  return also.has(want[0].id) || also.has(big.id);
}

/* ---- the cause in the box (js/cause.js): what the move changed or left alone first, the price second ---- */
const HITS = /: it hits your/;
// how he takes the man that was guarded, with what the line wins him when there are words for it
function taking(c, words) {
  if (c.first) return `Now he can take it: ${c.first} first, then ${c.san}.`;
  if (!words) return `Now ${c.san} takes it.`;
  const got = words.replace(/^the exchange \(/, '').split(' for ')[0]; // (only the man itself may be said to fall to that one move)
  return new RegExp(`^(a|two|\\d+) ${c.man}s?$`).test(got) ? `Now ${c.san} wins ${words}.` : `He captures it with ${c.san}, and the line wins him ${words}.`;
}
// The better move wins material soon and his answer to the move made wins nothing: what was wrong is what was left on the board.
// -> { open (the retry box: where to look, never the move), does (what the better move does, once the move made is kept) } or null
function missedWin(x) {
  const { fenBefore, uci, me, bad, good, gain, loss, free, san, mate, queens, attack, drop } = x, m = good[1].m, net = gain ? gain.net : free;
  if (!net || loss || mate || queens || !bad[2] || /mate/.test(attack) || (m.captured && m.to === uci.slice(2, 4)) || notMissed(x, net)) return null;
  const end = new Chess(bad[1].fen);
  if (end.isStalemate() || end.isInsufficientMaterial()) return null;
  const count = fen => pieces(new Chess(fen)).reduce((n, p) => n + (p.color === me ? 1 : -1) * VAL[p.type], 0), from = count(fenBefore), l = bad.slice(0, 9);
  // (the move made took something: what is in hand after his recapture must stay in hand, or he did win something back)
  const hand = count(bad[1].m.captured ? l[bad[2].m.to === uci.slice(2, 4) ? 2 : 1].fen : fenBefore);
  // (nothing is lost by the move made: not at once, and never after a move of mine in his line)
  if (toWin(bad[1].fen) > count(bad[1].fen) - from || l.some((z, i) => i % 2 === 1 && count(z.fen) < from) || count(l[l.length - 1].fen) < Math.max(from, hand) || l.some((z, i) => i > 2 && i % 2 === 1 && count(z.fen) < hand)) return null;
  const up = good.slice(1, 9).map(z => count(z.fen) - from), k = up.findIndex((_, i) => up.slice(i).every(v => v >= 1));
  if (k < 0 || k > 4) return null; // (the win comes by my third move and stays)
  const does = gain && gain.words && !(m.captured && gain.net === VAL[m.captured] && !m.promotion) ? `wins ${gain.words}` : m.captured && seeGain(fenBefore, m.to) >= VAL[m.captured] ? `takes his ${PIECE_NAME[m.captured]}` : '';
  if (!does) return null;
  const lead = `${san} loses no material, but there was something to win here`;
  return { does, open: m.captured || /[+#]/.test(m.san) ? (oneLook(x) ? `${lead}.` : `${lead}: look at the captures and checks first.`) : `${lead}, and it starts with a quiet move.` };
}
// `lines` (the box without a cause) with the cause put first. -> [lines, the cause in one sentence], or null when the box stays as it is
function withCause(x, lines, leaves) {
  if ([HINT, PLAIN, QUIET_WIN, QUIET_HIT].includes(lines[0])) return null;
  const c = cause(x);
  if (!c) return null;
  if (c.kind === 'missed') { // where to look, only where the win is proven; else the box stays as it is
    const m = x.good[1].m, net = x.gain ? x.gain.net : x.free, hint = m.captured || /\+/.test(m.san) ? (net && !notMissed(x, net) ? look(x) : '') : quietHint(x);
    return [HINT, PLAIN, QUIET_WIN, QUIET_HIT].includes(hint) ? [[hint, ...lines.filter(l => /^He answers .* attacking your /.test(l))], ''] : null; // (what he does stays beside it)
  }
  const helped = c.kind === 'trade' || c.kind === 'chase';
  const left = c.kind === 'guard' || c.kind === 'opened' || c.kind === 'square';
  if ((helped || left) && lines.some(s => /mate|pins your|discovered/.test(s))) return null; // (there is more to his answer than this)
  if (c.kind === 'already' && lines.some(s => /was already under attack|threatening mate|and attacking your/.test(s))) return null; // (said already, and well; or there is more to it)
  if (c.kind === 'skewer') return x.loss && x.loss.words ? [[c.text[0], `The line wins him ${x.loss.words}.`], c.alone] : null;
  const fork = lines.find(s => HITS.test(s)); // a fork keeps its sentence, after the cause
  if (fork) {
    const targets = [...fork.slice(fork.indexOf('it hits your')).matchAll(/ on ([a-h][1-8])/g)].map(m => m[1]), his = x.bad[2].m.san;
    if (c.old && !targets.every(sq => c.old.includes(sq))) return null; // (it was not a fork before your move: then it was not already there)
    if (c.kind === 'guard' && !targets.includes(c.sq)) return null; // (the man it guarded is no part of the fork)
    if ((c.kind === 'square' || c.kind === 'opened') && !fork.startsWith(`After ${x.san}, ${his} is a`)) return null; // (a later fork: the square it left is not how it is given)
    if (c.namesMove && !fork.startsWith(`After ${x.san}, ${his} is a`)) return null;
    return [[c.lead || c.alone, c.namesMove ? fork.replace(`After ${x.san}, ${his} is a`, 'It is a') : fork], c.alone];
  }
  const worse = c.man === 'pawn' ? /knight|bishop|rook|queen|piece|exchange/ : c.man === 'knight' || c.man === 'bishop' ? /rook|queen/ : c.man === 'rook' ? /queen/ : null;
  if (worse && x.loss && x.loss.words && worse.test(x.loss.words.replace(/^the exchange.*/, 'exchange').split(' for ')[0])) return null; // (the line wins more than the man it guarded: that is not the reason)
  if (c.stake === 1 && SMALL(x.drop) && !(x.loss && x.loss.net > (c.kind === 'pinned' ? 0 : 1))) return null; // (a lone pawn is not the reason for so large a mistake, unless the line takes it for good)
  const won = x.loss && x.loss.words ? `The line wins him ${x.loss.words}.` : '';
  // (the line wins something else: the man the cause names is not the one that falls)
  if (c.lost === false && (c.kind === 'already' ? won : helped && lines.some(s => / takes your /.test(s)))) return null; // (what the line wins is not the man this names)
  if (c.kind === 'pinned') return [c.text, c.alone];
  // (the price where the line wins him a piece's worth, or where there is nothing else to say of his move)
  if (c.kind === 'opened' || c.kind === 'square') return [[c.text[0], x.loss && x.loss.words && (c.kind === 'opened' || !c.hit || x.loss.net >= 2) ? `Now he can play ${c.san}, and the line wins him ${x.loss.words}.` : c.text[1]], c.alone];
  if (c.kind === 'guard') return [[c.text[0], taking(c, x.loss && x.loss.words)], c.alone];
  const price = (won && !(x.loss.net <= 1 && SMALL(x.drop)) ? won : '') || (c.filler || helped ? leaves[0] || c.filler : c.text[1]);
  return [price ? [c.text[0], price] : [c.text[0]], c.alone];
}
// what the retry box says of the move taken apart: its lines, the plies the demo needs, and `cause`, the cause it gave (or '')
function retry(x) {
  const out = { lines: [], plies: 4, cause: '' };
  if (!x) return out;
  const { fenBefore, uci, me, mine, reply } = x;
  let free = true; // (false: no cause takes the place of what is said: a draw, a mate, a new queen, a piece trapped, pinned or discovered on)
  const miss = missedWin(x), { san, mate, loss, gain, bad } = x, end = new Chess(bad[1].fen), y = bad[2] ? bad[2].m.san : '', s = standing(x);
  const leaves = s.was ? [`That leaves you ${s.now}, instead of ${s.was}.`] : [], first = x.good[1].m, win = gain ? gain.net : cpDropOf(mine, reply, me) >= 100 && ((loss && loss.words) || (x.swing === null ? !bad.some((z, k) => k && quiet(z.fen, k) && tradeOf(bad[0].fen, [uci, ...reply.pv], me, k).net >= x.free) : !(x.down >= 1 && x.swing >= 1))) ? x.free : 0; // (not beside a loss as large that has no words)
  if (end.isStalemate()) { out.lines = [`${san} is stalemate: the game is drawn.`]; free = false; }
  else if (end.isInsufficientMaterial()) { out.lines = [`After ${san} neither side can mate: the game is drawn.`]; free = false; } // (no line of his to tell)
  else if (mate) { out.lines = [mate.allows || (mate.n === 1 ? `${san} misses a checkmate in one.` : `${san} misses a forced mate.`)]; free = false; }
  else if (!y) return out;
  else if (x.queens) { out.lines = [queenWords(x, y), ...leaves]; out.plies = x.queens.k; free = false; }
  // (what he hits next is still worth saying beside the miss)
  else if (miss) { out.lines = [miss.open, ...[x.attack || answerDoes(x) || ''].filter(l => /^He answers .* attacking your /.test(l))]; out.cause = miss.open; free = false; }
  // a missed win comes first only when it is the larger thing by far; the loss is still said beside it
  // (nor when the move took the same piece with another one: then it is not the capture he overlooked)
  else if (win && !(first.captured && first.to === uci.slice(2, 4)) && (first.captured || /\+/.test(first.san)) && (!loss || win >= loss.net + 2) && !(x.attack && win < 2)) out.lines = [look(x), ...(loss && loss.words ? [`After ${san}, his line wins him ${loss.words}.`] : [x.attack].filter(Boolean))];
  else if (loss) {
    const lost = lossLines(x, leaves);
    out.lines = lost.lines; out.plies = lost.plies; free = !lost.keep;
    const small = loss.net <= 1 && SMALL(x.drop) && TAKES_PAWN.test(out.lines[0] || '');
    if (small || out.lines.length < (loss.words ? 1 : 2)) { // (what he hits, and no word of how much it costs, is too little)
      const hint = quietHint(x); // (no single reason is claimed beside a line that takes something for good: what it wins him is said)
      out.lines = hint ? [hint] : loss.words ? [verdict(y, s, false), `The line wins him ${loss.words}.`] : [verdict(y, s)];
    }
  }
  else if (x.fact && !POINT.test(x.attack)) { out.lines = x.attack ? [x.attack, x.fact] : [x.fact, ...leaves]; out.plies = 6; }
  else if (x.attack) out.lines = [x.attack, ...(leaves.length ? leaves : POINT.test(x.attack) && s.now ? [verdict(y, s, false)] : [])];
  else if (s.now) { const does = answerDoes(x), fact = does ? null : quietFact(x), said = does || (fact ? fact.text : quietHint(x)); out.lines = said ? [said, ...leaves] : [verdict(y, s)]; if (fact) out.plies = fact.plies; }
  const said = free && withCause(x, out.lines, leaves);
  if (said) [out.lines, out.cause] = said;
  else if (y && s.now && out.lines[0] === verdict(y, s)) {
    const last = queensLater(x);
    if (last) { out.lines = [last.line, ...leaves]; out.cause = last.line; out.plies = last.plies; }
  }
  out.plies = Math.max(4, Math.min(LONG - 1, out.plies));
  return out;
}
// What is wrong with `uci` (played from `fenBefore`), at most two sentences; never the better move. mine: the best line before (white's view),
// reply: the best line after. -> { lines, plies (how many moves of his line the demo needs to show it) }
export function coachWhy({ fenBefore, uci, me, mine, reply }) {
  const { lines, plies } = retry(diagnose({ fenBefore, uci, me, mine, reply }));
  return { lines, plies };
}

/* ---- the same reason in the game review (js/explain.js) ---- */
// The retry box only hints where there was something better; a review may name it, with the kept box's sentences.
const HINTS = /^There was (a (move|chance) here|something to win here)|there was something to win here/;
// -> { lines (the reason and the price, as the coach says them), hidden (the same without the better move, when `lines` names it),
//    cause (the reason is one proved on the board by cause.js or a last resort, not a count or an answer) }, or null where the coach has none
export function reviewReason(a) {
  const x = a.reply && diagnose(a);
  if (!x) return null;
  const r = retry(x), y = x.bad[2] ? x.bad[2].m.san : '', s = standing(x);
  if (!r.lines.length || (y && s.now && (r.lines[0] === verdict(y, s) || (r.lines.length === 1 && r.lines[0] === verdict(y, s, false))))) return null;
  if (!HINTS.test(r.lines[0])) return { lines: r.lines, hidden: null, cause: !!r.cause };
  const kept = coachBetter(a);
  return kept.length ? { lines: kept, hidden: r.lines, cause: false } : null;
}

/* ---- what the better move does ---- */
// facts of js/facts.js betterFact that are worth a sentence here, each proved there against the move made
const WORTH = / (threatens mate|traps his |pins his |keeps your |moves your \w+ out of danger|takes your king out|attacks his |pushes your passed|brings out your |adds a defender|puts your rook on (the seventh|an open)|brings your king towards)/;
function betterDoes(x) {
  const { fenBefore, uci, me, mine, bad, gain, loss } = x, m = x.good[1].m, best = m.san, after = x.good[1].fen;
  if (gain && m.captured && uci.slice(2, 4) === m.to) return '';
  if (x.free && !(gain && gain.words)) return `${best} takes his ${PIECE_NAME[m.captured]}.`;
  if (gain && !gain.words && m.captured && /\+/.test(best)) return `${best} takes his ${PIECE_NAME[m.captured]} with check.`;
  if (gain && (gain.words || m.captured)) return m.captured && gain.net === VAL[m.captured] && !m.promotion ? `${best} takes his ${PIECE_NAME[m.captured]}.` : gain.words ? `${best} wins ${gain.words}.` : '';
  // the piece he takes after the move made is safe after this one
  const fall = loss && fallOf(bad, loss.k, loss.t), sq = fall && fall.i <= 4 ? fall.m.to : '', p = sq && isPiece(new Chess(after).get(sq), fall.m.captured, me) && new Chess(fenBefore).get(sq); // (castling moves the rook away)
  if (p && !/\+/.test(best) && isPiece(p, fall.m.captured, me) && m.from !== sq && seeGain(after, sq) < 1 && seeGain(bad[1].fen, sq) >= 1 && !x.good.some((z, i) => i % 2 === 0 && i && z.m.captured && z.m.to === sq)) return `${best} keeps your ${PIECE_NAME[p.type]} on ${sq} safe.`;
  if (m.captured && x.good[2] && x.good[2].m.to === m.to && VAL[m.captured] === VAL[m.piece])
    return m.piece === 'p' ? '' : m.captured === m.piece ? `${best} trades ${PIECE_NAME[m.piece]}s.` : `${best} trades your ${PIECE_NAME[m.piece]} for his ${PIECE_NAME[m.captured]}.`;
  const fact = betterFact(fenBefore, mine.pv[0], uci), kept = / on ([a-h][1-8]) (safe|defended)\.$/.exec(fact);
  if (kept && x.good.some((z, i) => i && i % 2 === 0 && z.m.captured && z.m.to === kept[1])) return ''; // (he takes it in the better line as well)
  if (kept && /\+/.test(best)) return ''; // (a check: he has no time to take it now, it may hang all the same; so above)
  if (m.captured && /adds a defender/.test(fact)) return ''; // (it takes something: not the point of it)
  return WORTH.test(fact) && !(/attacks his /.test(fact) && /\+/.test(best)) ? fact : '';
}
// his answer was there before the move already, it costs a piece or more, and after the better move he cannot play it. -> a sentence or ''
function stops({ fenBefore, bad, good, reply, me, loss, swing, mate }) {
  const y = bad[2] && bad[2].m, start = new Chess(fenBefore), can = fen => { const c = new Chess(fen); return !!play(c, reply.pv[0]); };
  if (!y || !(y.captured || /\+/.test(y.san)) || !((loss && loss.net >= 3 && swing >= 3) || (mate && mate.allows)) || start.isCheck() || new Chess(good[1].fen).isCheck()) return '';
  return can(passTurn(fenBefore)) && !can(good[1].fen) ? `It takes away his idea: ${y.san} is no longer possible.` : '';
}
// at most two sentences, three where the cause takes two (the move is kept by now): what the better move does or wins, then what was wrong with the move made, said of that
// move by name (the header above speaks of the better one). -> [sentences]
export function coachBetter({ fenBefore, uci, me, mine, reply }) {
  const x = diagnose({ fenBefore, uci, me, mine, reply });
  if (!x || mine.pv[0] === uci) return [];
  const { san, loss, good, bad } = x, best = good[1].m.san, y = bad[2] ? bad[2].m.san : '';
  const a = band(mine, me, fenBefore), b = band(reply, me, bad[1].fen), price = a && b && a !== b ? `With ${best} you are ${a}; after ${san} you are ${b}.` : '';
  const miss = missedWin(x);
  if (miss) return [`You missed ${best}: it ${miss.does}.`, price || `${san} itself loses no material.`];
  const mates = l => l.t === 'm' && l.v !== 0 && (l.v > 0) === (me === 'w');
  const lasting = t => (/no longer castle/.test(t) && noCastle(good, good.length - 1, me) ? '' : t); // (the better line gives the castle up as well)
  if (new Chess(good[1].fen).isCheckmate()) return [`${best} is checkmate.`];
  if (mates(mine) && !mates(reply)) return [`With ${best} you have a forced mate in ${Math.abs(mine.v)}.`];
  const air = x.mate && x.mate.allows ? betterFact(fenBefore, mine.pv[0], uci) : '';
  const does = x.mate ? (/ an escape square\.$/.test(air) ? air : '') || stops(x) : (x.gain && x.gain.net < 3 && stops(x)) || betterDoes(x) || stops(x); // (a pawn won is not the point when his threat costs a piece)
  // (the retry box's cause, said again here. The whole retry box is built only where there is a cause to take from it: it is the slow part, cause()
  // is not. Where the cause is a job left, its first sentence is only what was there: the second, what he does now, comes with it)
  const c = !x.mate && !x.queens && cause(x), r = (c || (!x.mate && queensLater(x))) && retry(x), said = r && r.cause ? [r.cause, ...(c && /^(guard|square|opened)$/.test(c.kind) ? r.lines.slice(1) : [])] : [];
  const wrong = said.length ? said : [x.mate ? x.mate.allows : x.queens ? queenWords(x, y).replace(/^He answers /, `After ${san}, he answers `) : loss && loss.words && !(loss.net <= 1 && SMALL(x.drop) && TAKES_PAWN.test(lossLines(x, []).lines[0] || '')) ? `After ${san}, his line wins him ${loss.words}.`
    : x.fact || x.attack.replace(/^He answers /, `After ${san}, he answers `) || lasting(missedFact(fenBefore, uci, mine.pv[0], san)) || (quietFact(x) || {}).text];
  const lines = [does, ...wrong].filter(Boolean);
  if (lines.length >= 2 || !a || !b || (x.mate && lines.length)) return lines;
  if (price) return [...lines, price];
  if (lines.length) return lines;
  const little = winFor(mine, me) - winFor(reply, me) < 8 ? 'a little ' : ''; // (not said of a mistake)
  return [`Both moves leave you ${a}; ${best} is ${little}more accurate.`];
}
