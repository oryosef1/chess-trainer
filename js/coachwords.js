// The coach's words after a move in Play the coach: at most two sentences, every one proved on the board (docs/specs/2026-12-29-coach-words.md).
// coachWhy: what is wrong with the move (never naming the better one: the retry is still open). coachBetter: what the better move does, shown
// only once the move is kept. Pure (no DOM). Hebrew: js/i18n-he-coach.js; tests/coachwords.test.mjs.
import { Chess } from '../lib/chess.js';
import { PIECE_NAME, takenOf, uciToSan, pvLoss, tacticOf, seeGain, attacksFrom, cpDropOf, winFor } from './core.js';
import { tradeOf, settledTrade, heldTrade, settle, wonWords, ORDER } from './trade.js';
import { shapeLine, winsSurely, trapsMine, missedFact } from './facts.js';
import { mateWords, explainBetter, stands, _answerLine, _missedText } from './explain.js';

const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const FILES = 'abcdefgh';
const other = col => (col === 'w' ? 'b' : 'w');
const relRank = (sq, col) => (col === 'w' ? +sq[1] : 9 - +sq[1]);
const fileNo = sq => FILES.indexOf(sq[0]);
const pieces = c => c.board().flat().filter(Boolean);
const play = (c, u) => { try { return c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { return null; } };
const material = (c, me) => pieces(c).reduce((s, p) => s + (p.color === me ? 1 : -1) * VAL[p.type], 0);

// the positions along a line: [{ fen, m }], index = half-moves from `fen`
function along(fen, ucis) {
  const c = new Chess(fen), out = [{ fen, m: null }];
  for (const u of ucis) { const m = play(c, u); if (!m) break; out.push({ fen: c.fen(), m }); }
  return out;
}

/* ---- positional facts: things a position has against `me`. Each -> [{ key, group, squares }] ---- */
const pawnsAt = (ps, col) => ps.filter(p => p.type === 'p' && p.color === col);
const onFile = (list, f) => list.filter(p => fileNo(p.square) === f);
function doubled(c, me) {
  const mine = pawnsAt(pieces(c), me);
  return [...FILES].map((_, f) => onFile(mine, f)).filter(l => l.length > 1)
    .map(l => ({ key: 'doubled:' + l[0].square[0], squares: l.map(p => p.square).sort((a, b) => relRank(a, me) - relRank(b, me)).slice(0, 2), n: l.length }));
}
const isolatedFile = (mine, f) => onFile(mine, f).length > 0 && !onFile(mine, f - 1).length && !onFile(mine, f + 1).length;
function isolated(c, me) {
  const mine = pawnsAt(pieces(c), me);
  return [...FILES].map((_, f) => (isolatedFile(mine, f) ? { key: 'isolated:' + FILES[f], squares: [onFile(mine, f)[0].square] } : null)).filter(Boolean);
}
// a pawn no pawn of mine can come up beside, its next square held by his pawn, nothing of his pawns ahead of it on the file
function backward(c, me) {
  const ps = pieces(c), mine = pawnsAt(ps, me), his = pawnsAt(ps, other(me)), out = [];
  for (const p of mine) {
    const f = fileNo(p.square), r = relRank(p.square, me);
    if (r > 4 || isolatedFile(mine, f)) continue;
    if ([f - 1, f + 1].some(g => onFile(mine, g).some(q => relRank(q.square, me) <= r))) continue;
    if (onFile(his, f).some(q => relRank(q.square, me) > r)) continue;
    const stop = relRank(p.square, me) + 1;
    if (![f - 1, f + 1].some(g => onFile(his, g).some(q => relRank(q.square, me) === stop + 1))) continue;
    out.push({ key: 'backward:' + p.square[0], squares: [p.square] });
  }
  return out;
}
function passed(c, me) {
  const him = other(me), ps = pieces(c), mine = pawnsAt(ps, me), out = [];
  for (const p of pawnsAt(ps, him)) {
    const f = fileNo(p.square), r = relRank(p.square, him);
    if ([f - 1, f, f + 1].some(g => onFile(mine, g).some(q => relRank(q.square, him) > r))) continue;
    out.push({ key: 'passed:' + p.square[0], squares: [p.square], quiet: r < 4 }); // (a passed pawn far back is counted, not spoken of)
  }
  return out;
}
// his knight in the middle, held by his pawn, where no pawn of mine can come to hit it, and I cannot win it
function outpost(c, me) {
  const him = other(me), ps = pieces(c), mine = pawnsAt(ps, me), out = [];
  for (const n of ps.filter(p => p.type === 'n' && p.color === him)) {
    const f = fileNo(n.square), r = relRank(n.square, me);
    if (f < 2 || f > 5 || r < 3 || r > 4) continue;
    if (!pawnsAt(ps, him).some(q => Math.abs(fileNo(q.square) - f) === 1 && relRank(q.square, me) === r + 1)) continue;
    if ([f - 1, f + 1].some(g => onFile(mine, g).some(q => relRank(q.square, me) < r))) continue;
    if (seeGain(c.fen(), n.square) >= 1) continue;
    out.push({ key: 'outpost:' + n.square, squares: [n.square] });
  }
  return out;
}
function rookIn(c, me) {
  const him = other(me), ps = pieces(c), out = [];
  for (const r of ps.filter(p => p.type === 'r' && p.color === him)) {
    if (seeGain(c.fen(), r.square) >= 1) continue;
    const f = fileNo(r.square);
    if (relRank(r.square, me) === 2) out.push({ key: 'seventh', group: 'seventh', squares: [r.square] });
    else if (ps.filter(p => p.type === 'p').length >= 8 && !ps.some(p => p.type === 'p' && fileNo(p.square) === f) // (with few pawns every file is open)
      && !ps.some(p => p.color === me && 'rq'.includes(p.type) && fileNo(p.square) === f))
      out.push({ key: 'openfile:' + r.square[0], group: 'openfile', squares: [r.square] });
  }
  return out;
}
const bishopColours = (ps, col) => new Set(ps.filter(p => p.type === 'b' && p.color === col).map(p => (fileNo(p.square) + +p.square[1]) % 2)).size;
function pair(c, me) {
  const ps = pieces(c);
  return bishopColours(ps, other(me)) === 2 && ps.filter(p => p.type === 'b' && p.color === me).length < 2 ? [{ key: 'pair', squares: [] }] : [];
}
const kingOf = (ps, col) => ps.find(p => p.type === 'k' && p.color === col).square;
// my king on a wing of its first rank, queens on: a file beside it with no pawn of mine at all. `from`: where that file's pawn stood.
function cover(c, me, before) {
  const ps = pieces(c), k = kingOf(ps, me), kf = fileNo(k), out = [];
  if (relRank(k, me) !== 1 || (kf > 2 && kf < 5) || ps.filter(p => p.type === 'q').length < 2) return out;
  const mine = pawnsAt(ps, me), was = pawnsAt(pieces(before), me);
  for (const f of [kf - 1, kf, kf + 1]) {
    if (f < 0 || f > 7 || onFile(mine, f).length) continue;
    const old = onFile(was, f).find(p => relRank(p.square, me) <= 3);
    if (old) out.push({ key: 'cover:' + FILES[f], squares: [old.square] });
  }
  return out;
}
// a developed knight or bishop with no move at all, and not because something attacks it (a pin is another story)
const HOME = { n: ['b', 'g'], b: ['c', 'f'] };
function stuck(at, me) {
  if (at.inCheck()) return [];
  let c = at;
  if (at.turn() !== me) { const f = at.fen().split(' '); f[1] = me; f[3] = '-'; c = new Chess(f.join(' ')); if (c.inCheck()) return []; } // (my moves, as if it were my turn)
  return pieces(c).filter(p => p.color === me && HOME[p.type] && !(relRank(p.square, me) === 1 && HOME[p.type].includes(p.square[0])))
    .filter(p => !c.moves({ square: p.square }).length && !c.attackers(p.square, other(me)).length).map(p => ({ key: 'stuck:' + p.type + p.square, group: 'stuck', piece: p.type, squares: [p.square] }));
}
const CENTRE = ['d4', 'e4', 'd5', 'e5'];
function centre(c, me) {
  const at = CENTRE.map(sq => ({ sq, p: c.get(sq) })).filter(x => x.p && x.p.type === 'p');
  const his = at.filter(x => x.p.color !== me);
  return his.length === 2 && !at.some(x => x.p.color === me) ? [{ key: 'centre', squares: his.map(x => x.sq) }] : [];
}
const rights = (fen, me) => (fen.split(' ')[2] || '').split('').some(x => x !== '-' && (x === x.toUpperCase()) === (me === 'w'));
const castled = m => !!m && /[kq]/.test(m.flags);
// gone: no right left and no castle played by me on the way there
const noCastle = (line, k, me) => !rights(line[k].fen, me) && !line.slice(1, k + 1).some(x => castled(x.m) && x.m.color === me);

const KINDS = [['outpost', outpost], ['cover', cover], ['stuck', stuck], ['isolated', isolated], ['backward', backward], ['doubled', doubled],
  ['pair', pair], ['seventh', rookIn], ['passed', passed], ['centre', centre]];

// kinds where only a higher count is news: an isolated b-pawn that becomes an isolated c-pawn is not
const COUNTED = ['isolated', 'backward', 'doubled', 'passed'];
// The words of one fact. `now`: my move itself made it (else it comes in the line after it).
function factWords(f, now, san) {
  const [a, b] = f.squares, lead = now ? `After ${san}, ` : `In the line after ${san}, `;
  switch (f.kind) {
    case 'castle': return now ? `After ${san} you can no longer castle.` : `In the line after ${san}, you lose the right to castle.`;
    case 'outpost': return `${lead}his knight stands on ${a}, and none of your pawns can chase it away.`;
    case 'cover': return `${lead}your king has lost the pawn from ${a} that covered it.`;
    case 'stuck': return `${lead}your ${PIECE_NAME[f.piece]} on ${a} is shut in: it has no square to move to.`;
    case 'isolated': return `${lead}your pawn on ${a} is left with no pawn beside it to protect it.`;
    case 'backward': return `${lead}your pawn on ${a} is left behind: no pawn of yours can help it forward.`;
    case 'doubled': return `${lead}your pawns are doubled, on ${a} and ${b}.`;
    case 'pair': return `${lead}he has both bishops and you do not.`;
    case 'seventh': return `${lead}his rook gets to your second rank, on ${a}.`;
    case 'openfile': return `${lead}his rook on ${a} holds an open file.`;
    case 'passed': return `${lead}he gets a passed pawn on ${a}.`;
    case 'centre': return `${lead}he has pawns on ${a} and ${b} and you have none in the centre.`;
    default: return '';
  }
}

// One true difference between the position after my move (with his best line) and after the best move (with its line). '' when none.
export function positionFact({ fenBefore, uci, me, reply, best }) {
  const bad = along(fenBefore, [uci, ...(reply.pv || []).slice(0, 7)]), good = along(fenBefore, (best.pv || []).slice(0, 8));
  if (bad.length < 3 || good.length < 2) return '';
  const san = bad[1].m.san;
  // where the line is looked at: my turn again, and not in the middle of an exchange
  let end = 0;
  for (let k = 2; k <= 8 && k < bad.length; k += 2) { const next = bad[k + 1]; if (!next || !next.m.captured) end = k; }
  if (!end) return '';
  const endC = new Chess(bad[end].fen), startC = new Chess(fenBefore);
  const goodAt = good.map((x, k) => (k ? k : null)).filter(k => k != null && k <= 6);
  const goodEnd = goodAt[goodAt.length - 1];
  // material must be level along both: else material is the point, and it is said elsewhere
  if (material(endC, me) < material(new Chess(good[goodEnd].fen), me)) return '';
  if (rights(fenBefore, me) && noCastle(bad, end, me) && !goodAt.some(k => noCastle(good, k, me)) && endC.board().flat().some(p => p && p.type === 'q' && p.color !== me))
    return factWords({ kind: 'castle', squares: [] }, noCastle(bad, 1, me), san);
  const goodC = goodAt.map(k => new Chess(good[k].fen));
  for (const [kind, find] of KINDS) {
    const before = find(startC, me, startC), atEnd = find(endC, me, startC);
    if (!atEnd.length) continue;
    const without = list => f => !list.some(g => g.key === f.key || (f.group && g.group === f.group));
    const good = goodC.map(c => find(c, me, startC));
    if (COUNTED.includes(kind) && [before, ...good].some(l => atEnd.length <= l.length)) continue;
    let left = atEnd.filter(f => !f.quiet && without(before)(f));
    for (const l of good) left = left.filter(without(l));
    for (const f of left) {
      const at = k => find(new Chess(bad[k].fen), me, startC).find(g => g.key === f.key);
      const has = k => !!at(k);
      // it starts early in the line (by his second move), and stays to the end
      let first = 1;
      while (first < end && !has(first)) first++;
      if (first > 4) continue;
      let stays = true;
      for (let k = first + 1; k <= end; k += 1) if (k % 2 === 0 && !has(k)) stays = false;
      if (!stays) continue;
      // ("After X, your pawn on h5": the squares as they are right after X, not where the line has taken them since)
      return factWords({ ...(first === 1 ? at(1) : f), kind: f.group || kind }, first === 1, san);
    }
  }
  return '';
}

// the move itself, against the principles that can be checked: a developed piece moved again while others wait, a queen trade while behind
export function habitFact({ fenBefore, uci, me, reply, best }) {
  const c = new Chess(fenBefore), m = play(c, uci), d = new Chess(fenBefore), top = play(d, best.pv[0]);
  if (!m || !top) return '';
  const move = +fenBefore.split(' ')[5];
  const home = col => ['b1', 'c1', 'f1', 'g1'].map(s => (col === 'w' ? s : s[0] + 8)).filter(s => { const p = c.get(s); return p && p.color === col && 'nb'.includes(p.type); });
  const start = new Chess(fenBefore);
  if (move <= 10 && 'nb'.includes(m.piece) && relRank(m.from, me) > 1 && !m.captured && !c.inCheck() && !start.inCheck() && seeGain(fenBefore, m.from) < 1
    && !start.attackers(m.from, other(me)).some(s => VAL[start.get(s).type] < VAL[m.piece]) && home(me).length >= 2
    && ((('nb'.includes(top.piece)) && relRank(top.from, me) === 1) || castled(top)))
    return `${m.san} moves your ${PIECE_NAME[m.piece]} again while ${home(me).length} of your knights and bishops have not moved yet.`;
  const queens = x => pieces(x).filter(p => p.type === 'q').length;
  if (material(start, me) <= -2 && queens(start) === 2 && (m.piece === 'q' || m.captured === 'q')) {
    const bad = along(fenBefore, [uci, ...(reply.pv || []).slice(0, 3)]), good = along(fenBefore, best.pv.slice(0, 4));
    if (bad.slice(1, 3).length && queens(new Chess(bad[bad.length - 1].fen)) === 0 && good.every(x => queens(new Chess(x.fen)) === 2))
      return `${m.san} trades queens while you are behind in material, and that helps him.`;
  }
  return '';
}

// does `u` in `fen` take a piece, and can it be taken back on that square without losing by it (Qxf3 into gxf3 is no recapture)
function capture(fen, u) {
  const c = new Chess(fen), was = c.get(u.slice(2, 4)), m = play(c, u);
  if (!m || !m.captured) return null;
  const sound = x => { if (x.to !== m.to) return false; const worth = VAL[c.get(m.to).type], d = new Chess(c.fen()); d.move(x); return worth - seeGain(d.fen(), m.to) >= 0; };
  return { sq: m.to, piece: m.captured, by: m.piece, was, san: m.san, back: c.moves({ verbose: true }).some(sound) };
}
// he takes a piece worth no more than the one he takes it with, and it can be taken back: a swap, nothing of mine is gone
const evenSwap = cap => !!cap && cap.back && VAL[cap.piece] <= VAL[cap.by];
// his capture only takes back on the square my move just took on, and no more than it took there: that is a trade, not what went wrong
const TAKING = /^He answers \S+, taking your \w+ on [a-h][1-8]( with check)?\.$/;
const takesBack = (cap, tookAt, credit) => !!cap && !!credit && cap.sq === tookAt && VAL[cap.piece] <= VAL[credit];
// a discovered attack on a defended piece worth no more than the one that looks at it: nothing to see there
function idle(fen, u, me, says) {
  const t = /by his (\w+) on [a-h][1-8] against your (\w+) on ([a-h][1-8]): a discovered attack\.$/.exec(says);
  if (!t) return false;
  const c = new Chess(fen), worth = n => VAL[Object.keys(PIECE_NAME).find(k => PIECE_NAME[k] === n)];
  return !!play(c, u) && worth(t[2]) <= worth(t[1]) && c.attackers(t[3], me).length > 0;
}
// what his first answer does that can be seen, as "He answers X, ...": '' when nothing. A check alone is not a reason, and neither is a
// capture that only starts an exchange (what it "attacks" from there is gone with the recapture).
export function replyDoes(fenAfter, reply, me, credit, tookAt = '') {
  if (!reply || !reply.pv || !reply.pv[0]) return '';
  const u = reply.pv[0], a = _answerLine(fenAfter, u, me, reply.pv, credit), cap = capture(fenAfter, u);
  const own = a && !/^His best answer is /.test(a) && !/^He answers \S+ with check\.$/.test(a) && !idle(fenAfter, u, me, a) && !unproven(fenAfter, reply.pv, me, a) ? a : '';
  const mere = (takesBack(cap, tookAt, credit) || evenSwap(cap)) && TAKING.test(own); // ('' then: the capture says nothing by itself)
  if (cap && cap.back) return /, (taking your|trapping|pinning) |a discovered attack|checkmate/.test(own) && !mere ? own : '';
  if (own && !mere) return own;
  // nothing takes back, and six moves on the material is still his
  if (cap && cap.was && cap.was.color === me && !takesBack(cap, tookAt, credit) && heldTrade(fenAfter, reply.pv, me, 6, credit).net >= 1) return `He answers ${cap.san.replace(/\+$/, '')}, taking your ${PIECE_NAME[cap.piece]} on ${cap.sq}${/\+$/.test(cap.san) ? ' with check' : ''}.`;
  const shape = shapeLine(fenAfter, u, me);
  if (shape) return shape;
  const c = new Chess(fenAfter), m = play(c, u);
  if (m && m.piece === 'p' && !m.captured && !m.promotion) {
    const hit = [-1, 1].map(x => FILES[fileNo(m.to) + x]).filter(Boolean).map(f => f + (+m.to[1] + (m.color === 'w' ? 1 : -1)))
      .find(sq => CENTRE.includes(sq) && c.get(sq) && c.get(sq).type === 'p' && c.get(sq).color === me);
    if (hit) return `He answers ${m.san}, challenging your pawn on ${hit}.`;
  }
  return '';
}
// the same answer is there after the better move: then it is not what this move did. The same move hitting the same kind of piece counts,
// wherever that piece stands by then (Bf5 hits the queen on g4, and on h3 too).
function doesAnyway(fenBefore, after, uci, me, reply, best) {
  const c = new Chess(fenBefore);
  if (!play(c, best.pv[0])) return false;
  const u = reply.pv[0], cap = capture(after, u);
  if (cap) { // he takes the same piece on the same square in the best line too
    const good = along(c.fen(), best.pv.slice(1, 6));
    return good.some((x, k) => k % 2 === 1 && x.m.captured === cap.piece && x.m.to === cap.sq);
  }
  const d = new Chess(c.fen()), m = play(d, u);
  if (!m || (best.pv[1] !== u && seeGain(d.fen(), m.to) >= 1)) return false; // (not there after the better move, or a blunder there)
  const strip = t => t.replace(/^He answers \S+?,? /, '').replace(/ on [a-h][1-8]/g, '');
  const said = strip(replyDoes(after, reply, me, takenOf(fenBefore, uci), uci.slice(2, 4)));
  if (strip(replyDoes(c.fen(), { pv: [u, ...best.pv.slice(2)] }, me, takenOf(fenBefore, best.pv[0]), best.pv[0].slice(2, 4))) === said) return true;
  // the piece it names is hit there too, though the words for it come out differently
  const hit = /^attacking your (\w+)\.$/.exec(said);
  return !!hit && attacksFrom(d, m.to).some(sq => { const p = d.get(sq); return p && p.color === me && PIECE_NAME[p.type] === hit[1]; });
}

const BANDS = ['winning', 'clearly better', 'a bit better', 'about equal', 'a bit worse', 'clearly worse', 'losing'];
const band = (line, me, fen) => { const s = stands(line, me, fen); return BANDS.find(b => s.startsWith(b)) || (s.startsWith('getting mated') ? 'losing' : ''); };
// how the game stands after it, and how it would have (no move named): { now, was } (was '' when the two read the same)
function standing(fenBefore, after, me, mine, reply) {
  const now = band(reply, me, after), was = band(mine, me, fenBefore);
  return { now, was: was && was !== now && BANDS.indexOf(was) < BANDS.indexOf(now) ? was : '' };
}

const vague = (words, net) => words.startsWith('material') && net < 2; // ("material worth a pawn" says nothing anyone can see)

/* ---- material: only what stands on the board at a quiet point of a line, and what the evaluation bears out ---- */
// The points of a line where nothing is pending: no check, no capture that wins anything for the side to move, no pawn about to queen, and
// the line's next move no capture or promotion. -> [{ k (half-moves from fen), t (js/trade.js shape: what `me` is down by then) }]
function quiet(fen, line, me) {
  const c = new Chess(fen), out = [];
  for (let k = 1; k <= line.length && k <= 14; k++) {
    if (!play(c, line[k - 1])) break;
    if (c.inCheck() || pieces(c).some(p => p.type === 'p' && relRank(p.square, p.color) === 7)) continue;
    const next = k < line.length ? play(c, line[k]) : null;
    if (next) { c.undo(); if (next.captured || next.promotion) continue; }
    if (settledTrade(c.fen(), [], me, 0).net === 0) out.push({ k, t: tradeOf(fen, line, me, k) });
  }
  return out;
}
// what the other line costs me anyway: what I am down where it stands (its last quiet point within the twelve half-moves a count is read in)
function worst(fen, line, me) {
  const q = quiet(fen, line, me).filter(x => x.k >= 2 && x.k <= 12).at(-1);
  return q ? q.t.net : settledTrade(fen, line, me, line.length).net;
}
// a piece, for nothing or for one pawn back
const clean = t => { const { h } = settle(t); return t.net >= 2 && !h.q && !h.r && !h.b && !h.n && h.p <= 1; };
// The count of `loser`'s material that may be named along `line`: what stands on the board at a quiet point (or once the captures at the end of a
// short line are played out), no smaller at any later one, more than the other line costs him anyway, and within about a pawn of what the
// evaluation lost (`drop`, in pawns). A piece for nothing may be under it (the evaluation puts a piece well above three). In a position
// already decided the evaluation no longer counts in pawns, so a rook or more stands as the board has it. The first such point is told.
// -> { words, loss (pawns), at (half-moves until it shows) } or null.
function claim(fen, line, other, loser, drop, decided) {
  const points = quiet(fen, line, loser), base = worst(fen, other, loser), fits = n => Math.abs(n - drop) <= 1.25;
  if (line.length <= 12 && points.at(-1)?.k !== line.length) points.push({ k: line.length, t: settledTrade(fen, line, loser, line.length) });
  for (const [i, p] of points.entries()) {
    if (p.k < 2 || p.k > 12 || p.t.promo || p.t.net < 1 || p.t.net - base < 1 || points.slice(i).some(q => q.t.net < p.t.net)) continue;
    const own = beyond(p.t, fen, line.slice(0, p.k), other, loser); // (without what the other line loses in the same way)
    const under = x => clean(x) && x.net <= drop + 1.25; // (the piece itself)
    const t = fits(p.t.net) || (decided && p.t.net >= 5) || (under(p.t) && p.t.net - base >= 2) ? p.t : own.net >= 1 && (fits(own.net) || under(own)) ? own : null;
    if (!t) continue;
    const words = wordsOf(t, fen, line.slice(0, p.k), loser);
    if (words && !vague(words, t.net)) return { words, loss: t.net, at: p.k - 1 };
  }
  return null;
}
const decided = e => e.t === 'm' || Math.abs(e.v) >= 300;
// The exchanges of a line: captures that follow each other on one square, as what each side loses in them (a knight and a bishop one kind).
// A pawn that just drops is told by the square it started on: losing the d4 pawn either way is the same loss, losing another pawn is not.
function exchanges(fen, line, me) {
  const c = new Chess(fen), from = {}, out = [];
  let last = '';
  for (const u of line) {
    const m = play(c, u); if (!m) break;
    const at = m.flags.includes('e') ? m.to[0] + m.from[1] : m.to, origin = from[at] || at;
    if (m.captured) delete from[at];
    from[m.to] = from[m.from] || m.from; delete from[m.from];
    if (/[kq]/.test(m.flags)) { const r = m.to[1], short = m.flags.includes('k'); from[(short ? 'f' : 'd') + r] = (short ? 'h' : 'a') + r; }
    if (!m.captured) { last = ''; continue; }
    if (m.to !== last) out.push({ mine: [], his: [], origin });
    out[out.length - 1][m.color === me ? 'his' : 'mine'].push(m.captured);
    last = m.to;
  }
  const kinds = list => list.map(t => (t === 'b' ? 'n' : t)).sort().join('');
  const sum = list => list.reduce((v, t) => v + VAL[t], 0);
  return out.map(x => ({ ...x, key: kinds(x.mine) === 'p' && !x.his.length ? 'p@' + x.origin : kinds(x.mine) + '/' + kinds(x.his), net: sum(x.mine) - sum(x.his) }));
}
// The count `t` of a line (js/trade.js shape, `me` the side whose losses are `mine`) without the exchanges that lose me the same in the other
// line: a queen that goes for a rook either way, the pawn that drops either way. A rook the other line sells for a knight is not the same loss.
export function beyond(t, fen, line, other, me) {
  const out = { mine: { ...t.mine }, his: { ...t.his }, net: t.net, promo: t.promo };
  const theirs = exchanges(fen, other.slice(0, 12), me).filter(x => x.net > 0);
  for (const x of exchanges(fen, line, me)) {
    const i = theirs.findIndex(y => y.key === x.key);
    if (i < 0 || !['mine', 'his'].every(side => x[side].every(k => out[side][k] >= x[side].filter(z => z === k).length))) continue;
    theirs.splice(i, 1);
    for (const k of x.mine) out.mine[k]--;
    for (const k of x.his) out.his[k]--;
    out.net -= x.net;
  }
  return out;
}
// the words for a count told of a line: the pieces only when the line shows each of them taken, else their value
function wordsOf(t, fen, line, me) {
  const c = new Chess(fen), taken = { mine: {}, his: {} };
  for (const u of line) { const m = play(c, u); if (!m) break; if (m.captured) { const side = m.color === me ? taken.his : taken.mine; side[m.captured] = (side[m.captured] || 0) + 1; } }
  const w = wonWords(t), { m, h } = settle(t), seen = ORDER.every(k => m[k] <= (taken.mine[k] || 0) && h[k] <= (taken.his[k] || 0));
  return !w || seen || t.promo ? w : wonWords({ ...t, promo: true }); // (`promo`: told by value)
}
// a count told as a value reads as a value: "leaves him about two pawns better", never "wins him material worth 2 pawns"
const NUMBER = ['', 'a', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
function ahead(words) {
  const v = /^material worth (a pawn|(\d+) pawns)$/.exec(words), n = v && (v[2] ? +v[2] : 1);
  return !v ? '' : n === 1 ? 'about a pawn better' : `about ${NUMBER[n] || n} pawns better`;
}
const wins = words => (ahead(words) ? `leaves him ${ahead(words)}` : `wins him ${words}`);

// His first or second answer queens a pawn, and after the better move he cannot queen that soon: the queening is the reason (never a count).
function queens(after, uci, fenBefore, pv, best) {
  const soon = (fen, line, from) => along(fen, line.slice(0, from + 3)).slice(1).findIndex((x, k) => (k === from || k === from + 2) && x.m.promotion === 'q');
  const k = soon(after, pv, 0);
  if (k < 0 || soon(fenBefore, best, 1) >= 0) return null;
  const line = along(after, pv.slice(0, k + 1));
  return k === 0 ? { first: line[1].m.san } : { first: line[1].m.san, then: line[k + 1].m.san };
}
// What his line wins off me that the best move would not have given him: { words, loss, at } or null.
function lossOf(fenBefore, uci, me, reply, mine) {
  const pv = reply.pv || [];
  return pv.length ? claim(fenBefore, [uci, ...pv], mine.pv, me, cpDropOf(mine, reply, me) / 100, decided(mine)) : null;
}
// What the best move would have won and mine does not: -> { text (the sentence, '' when no count can be named), hint (there was something), won }
function missedOf(fenBefore, uci, san, me, reply, mine) {
  const text = _missedText(fenBefore, uci, san, me, reply, mine), none = { text: '', hint: false, won: 0 };
  if (!text) return none;
  if (!/ misses a move that wins /.test(text)) return { text, hint: true, won: 9 };
  const him = other(me), line = [uci, ...(reply.pv || [])];
  if (mine.pv.some((u, i) => i % 2 === 0 && u[4] === 'q') && along(fenBefore, mine.pv).some(x => x.m && x.m.color === me && x.m.promotion)) return { text: `${san} misses a way to get a new queen.`, hint: true, won: 8 };
  const got = claim(fenBefore, mine.pv, line, him, cpDropOf(mine, reply, me) / 100, decided(mine));
  if (!got) return { text: '', hint: settledTrade(fenBefore, mine.pv, him, mine.pv.length).net - settledTrade(fenBefore, line, him, line.length).net >= 1, won: 1 };
  const says = ahead(got.words) ? `leaves you ${ahead(got.words)}` : `wins ${got.words}`;
  return { text: `${san} misses a move that ${says}.`, hint: true, won: got.loss };
}

// "winning a piece" says it better than a count a pawn away from the piece itself
const asPiece = (piece, loss) => !!piece && (!loss || (loss.loss !== VAL[piece.piece] && loss.loss <= VAL[piece.piece] + 1));
// his answer simply takes a piece of mine that cannot be won back
function takesOutright(after, uci, reply, loss) {
  const cap = capture(after, reply.pv[0]);
  if (!cap || !cap.was || cap.sq === uci.slice(2, 4)) return null;
  return seeGain(after, cap.sq) >= loss ? cap : null;
}
// ...a whole piece, and the board is still short of it when the dust settles: -> { sq, piece, words: 'a piece' | 'a rook' | 'a queen' } or null
function takesPiece(fenBefore, after, uci, me, reply, mine) {
  const cap = capture(after, reply.pv[0] || '');
  if (!cap || !cap.was || cap.was.color !== me || VAL[cap.piece] < 3 || seeGain(after, cap.sq) < Math.min(VAL[cap.piece], 3) || cpDropOf(mine, reply, me) < 200) return null;
  const line = [uci, ...reply.pv], left = quiet(fenBefore, line, me).filter(q => q.k >= 2), need = VAL[cap.piece];
  if (!left.length || left.some(q => q.t.net < need) || worst(fenBefore, mine.pv, me) >= need) return null;
  return { sq: cap.sq, piece: cap.piece, words: need === 3 ? 'a piece' : `a ${PIECE_NAME[cap.piece]}` };
}
// His fork or double attack, shown by the line: he takes one of the pieces it hits with one of his next two moves, and I stay two pawns down.
function proven(after, pv, me) {
  const t = pv[0] ? tacticOf(after, pv[0], me) : null;
  if (!t || !['knight fork', 'pawn fork', 'double attack'].includes(t.type)) return null;
  const line = along(after, pv.slice(0, 5)), hit = t.targets.filter(x => x.p.type !== 'k').map(x => x.sq);
  const k = [3, 5].find(i => line[i] && line[i].m.captured && hit.includes(line[i].m.to));
  if (!k || !downBy(after, pv, me, k, 2)) return null;
  const first = t.targets.find(x => x.sq === line[k].m.to), second = t.targets.filter(x => x !== first).sort((a, b) => (VAL[b.p.type] || 99) - (VAL[a.p.type] || 99))[0];
  return { type: t.type, targets: [first, second] };
}
// the first quiet point from half-move `from` on leaves me at least `n` down, and no later one has given it all back
function downBy(fen, pv, me, from, n) {
  const left = quiet(fen, pv, me).filter(q => q.k >= from);
  return left.length > 0 && left[0].t.net >= n && left.every(q => q.t.net >= 1);
}
// a discovered attack is named only when the line shows it winning the piece
function unproven(fen, pv, me, says) {
  const t = /against your \w+ on ([a-h][1-8]): a discovered attack\./.exec(says);
  if (!t || pv.length < 3) return false;
  const line = along(fen, pv.slice(0, 5)), k = [3, 5].find(i => line[i] && line[i].m.captured && line[i].m.to === t[1]);
  return !k || !downBy(fen, pv, me, k, 2);
}
const forkLine = (san, y, f) => `After ${san}, ${y} is a ${f.type}: it hits your ${f.targets.map(x => `${PIECE_NAME[x.p.type]} on ${x.sq}`).join(' and ')}.`;

// what the material loss looks like: the one or two sentences
function lossLines(fenBefore, after, uci, san, me, reply, mine, L) {
  const pv = reply.pv, credit = takenOf(fenBefore, uci), y = uciToSan(after, pv[0]), end = `The line ${wins(L.words)}.`;
  const taken = (sq, piece, then = `and the line ${wins(L.words)}`) => { // (the capture itself wins: not the first half of a trade)
    const c = new Chess(fenBefore), was = c.get(sq), stood = was && was.color === me && sq !== uci.slice(0, 2) && seeGain(fenBefore, sq) >= 1;
    return [stood ? `Your ${PIECE_NAME[piece]} on ${sq} was already under attack, and ${san} didn't deal with it.` : `After ${san}, your ${PIECE_NAME[piece]} on ${sq} can be taken.`,
      `He captures it with ${y}, ${then}.`];
  };
  const f = proven(after, pv, me);
  const trap = trapsMine(after, pv[0], credit);
  if (trap) return [trap.pinned ? `After ${san}, ${y} pins your ${PIECE_NAME[trap.piece]} on ${trap.square} to your king.` : `After ${san}, ${y} traps your ${PIECE_NAME[trap.piece]} on ${trap.square}.`, end];
  const out = takesOutright(after, uci, reply, L.loss);
  if (out && !(f && VAL[f.targets[0].p.type] > VAL[out.piece])) return taken(out.sq, out.piece); // (before any fork the capture makes on the way, unless the fork wins more)
  if (f) return [forkLine(san, y, f), end];
  const t = tacticOf(after, pv[0], me);
  if (['knight fork', 'pawn fork', 'double attack'].includes(t.type) && winsSurely(after, pv[0], 1))
    return [forkLine(san, y, { type: t.type, targets: t.targets.slice(0, 2) }), end];
  let does = replyDoes(after, reply, me, credit, uci.slice(2, 4));
  const took = /^He answers .+, taking your \w+ on ([a-h][1-8])/.exec(does), cap = capture(after, pv[0]);
  if (took && cap && seeGain(after, took[1]) >= 1) return taken(took[1], cap.piece);
  if (does && doesAnyway(fenBefore, after, uci, me, reply, mine)) does = '';
  if (does) return [does, end];
  if (cap && cap.was && cap.was.color === me && !takesBack(cap, uci.slice(2, 4), credit) && !evenSwap(cap)) return [`He answers ${y}, taking your ${PIECE_NAME[cap.piece]} on ${cap.sq}, and the line ${wins(L.words)}.`];
  return [`His best answer is ${y}, and the line that follows ${wins(L.words)}.`];
}

// what is wrong with the move, part by part
function diagnose({ fenBefore, uci, me, mine, reply }) {
  const c = new Chess(fenBefore), m = play(c, uci);
  if (!m || !mine || !mine.pv || !mine.pv.length || !reply || !reply.pv) return null;
  const after = c.fen(), san = m.san, d = { m, after, san };
  d.mate = mateWords({ fenBefore, fenAfter: after, uci, me, best: mine, reply });
  if (d.mate) return d;
  d.loss = lossOf(fenBefore, uci, me, reply, mine);
  const missed = missedOf(fenBefore, uci, san, me, reply, mine);
  d.missed = missed.text; d.hint = missed.hint; d.won = missed.won;
  if (reply.pv[0]) {
    d.queens = queens(after, uci, fenBefore, reply.pv, mine.pv);
    d.piece = takesPiece(fenBefore, after, uci, me, reply, mine);
    d.fork = proven(after, reply.pv, me);
  }
  const does = replyDoes(after, reply, me, takenOf(fenBefore, uci), uci.slice(2, 4));
  d.does = does && !doesAnyway(fenBefore, after, uci, me, reply, mine) ? does : '';
  d.why = positionFact({ fenBefore, uci, me, reply, best: mine }) || habitFact({ fenBefore, uci, me, reply, best: mine });
  return d;
}

// (the same word for how you stand before and after: say which way it moved, "you are winning" alone would not be a fault)
function sameBand(y, now) {
  const i = BANDS.indexOf(now);
  if (i < 3) return `His best answer is ${y}; you are still ${now}, but by less than before.`;
  if (i > 3) return `His best answer is ${y}; you are still ${now}, and now by more.`;
  return `His best answer is ${y}, and after it you are ${now}.`;
}

// what the retry box may say of a win that was missed: where to look, never what it wins
export const HINT = 'There was something to win here: look at the captures and checks first.';
const mayHint = (fenBefore, best) => { const m = play(new Chess(fenBefore), best); return !!m && (!!m.captured || /[+#]/.test(m.san)); };

// What is wrong with `uci` (played from `fenBefore`), at most two sentences; never the better move. mine: the best line before (white's view),
// reply: the best line after. -> { lines, plies (how many moves of his line the demo needs to show it) }
export function coachWhy({ fenBefore, uci, me, mine, reply }) {
  const d = diagnose({ fenBefore, uci, me, mine, reply }), out = { lines: [], plies: 4 };
  if (!d) return out;
  const { after, san, mate, loss, piece, fork, does, why } = d;
  const y = reply.pv[0] ? uciToSan(after, reply.pv[0]) : '';
  const forked = fork && (!loss || loss.loss < 2); // (the fork is the point; a smaller count beside it only confuses)
  // a missed win is only hinted here, and comes before what the move loses only when it is far the larger of the two
  const hint = d.hint && mayHint(fenBefore, mine.pv[0]) && !((loss || piece) && d.won < (loss ? loss.loss : 3) + 3) ? HINT : '';
  const s = standing(fenBefore, after, me, mine, reply), leaves = s.was ? [`That leaves you ${s.now}, instead of ${s.was}.`] : [];
  const end = new Chess(after);
  if (end.isStalemate()) out.lines = [`${san} is stalemate: the game is drawn.`];
  else if (end.isInsufficientMaterial()) out.lines = [`After ${san} neither side can mate: the game is drawn.`]; // (no line of his to tell)
  else if (mate) out.lines = [mate.allows || (mate.n === 1 ? `${san} misses a checkmate in one.` : `${san} misses a forced mate.`)];
  else if (d.queens) {
    out.lines = [d.queens.then ? `After ${san}, he gets a new queen: ${d.queens.first}, then ${d.queens.then}.` : `He answers ${y}, and his pawn becomes a queen.`, ...leaves];
  } else if (asPiece(piece, loss) && !hint) {
    const c = new Chess(fenBefore), was = c.get(piece.sq), stood = was && was.color === me && piece.sq !== uci.slice(0, 2) && seeGain(fenBefore, piece.sq) >= 1;
    out.lines = [stood ? `Your ${PIECE_NAME[piece.piece]} on ${piece.sq} was already under attack, and ${san} didn't deal with it.` : `After ${san}, your ${PIECE_NAME[piece.piece]} on ${piece.sq} can be taken.`,
      `He captures it with ${y}, winning ${piece.words}.`];
  } else if (forked && !hint) { out.lines = [forkLine(san, y, fork), ...leaves]; out.plies = 6; }
  else if (loss && !hint) {
    out.lines = lossLines(fenBefore, after, uci, san, me, reply, mine, loss);
    out.plies = Math.max(4, Math.min(12, loss.at + 2));
  } else if (hint) out.lines = [hint, ...(does ? [does] : [])];
  else if (fork) { out.lines = [forkLine(san, y, fork), ...leaves]; out.plies = 6; }
  else if (why) {
    out.lines = does ? [does, why] : [why];
    if (/^In the line /.test(why)) out.plies = 6;
  } else if (does) out.lines = [does, ...leaves];
  else {
    const fault = moveFault(fenBefore, uci, me, mine.pv[0]);
    if (fault) out.lines = [fault];
    else if (y && s.now) out.lines = [s.was ? `His best answer is ${y}, and after it you are ${s.now}, instead of ${s.was}.` : sameBand(y, s.now)];
  }
  return out;
}

/* ---- a fault of the move itself, seen right after it, that the better move does not have ---- */
// pieces and pawns of mine he can take for free right now
const loose = (c, me) => pieces(c).filter(p => p.color === me && p.type !== 'k' && c.attackers(p.square, other(me)).length && !c.attackers(p.square, me).length && seeGain(c.fen(), p.square) >= 1);
const HOMES = me => ['b', 'c', 'f', 'g'].map(f => f + (me === 'w' ? 1 : 8));
const atHome = (c, me) => HOMES(me).filter(s => { const p = c.get(s); return p && p.color === me && 'nb'.includes(p.type); });
const sides = (fen, me) => ['k', 'q'].filter(x => (fen.split(' ')[2] || '').includes(me === 'w' ? x.toUpperCase() : x));
// a pawn of the three in front of my king, on its wing, moved
function shield(c, m, me) {
  const k = kingOf(pieces(c), me);
  return m.piece === 'p' && relRank(k, me) === 1 && (fileNo(k) <= 2 || fileNo(k) >= 5) && relRank(m.from, me) === 2 && Math.abs(fileNo(m.from) - fileNo(k)) <= 1;
}
export function moveFault(fenBefore, uci, me, best) {
  const start = new Chess(fenBefore), c = new Chess(fenBefore), m = play(c, uci), d = new Chess(fenBefore), top = play(d, best);
  if (!m || !top || start.inCheck()) return '';
  const san = m.san, move = +fenBefore.split(' ')[5], queensOn = pieces(c).filter(p => p.type === 'q').length === 2;
  const was = new Set(loose(start, me).map(p => p.square)), bare = loose(c, me).filter(p => p.square === m.to || !was.has(p.square)).sort((a, b) => VAL[b.type] - VAL[a.type])[0];
  if (bare && !loose(d, me).some(p => VAL[p.type] >= VAL[bare.type]) && !(m.captured && VAL[m.captured] >= VAL[bare.type])) return `After ${san}, your ${PIECE_NAME[bare.type]} on ${bare.square} is attacked and nothing protects it.`;
  const had = sides(fenBefore, me), has = sides(c.fen(), me), kept = sides(d.fen(), me);
  if (move <= 30 && queensOn && !castled(m) && !castled(top) && has.length < had.length && kept.length > has.length)
    return !has.length ? `After ${san} you can no longer castle.` : `After ${san} you can no longer castle on the ${had.filter(x => !has.includes(x))[0] === 'k' ? "king's" : "queen's"} side.`;
  if (queensOn && move <= 30 && shield(start, m, me) && !shield(start, top, me)) return `${san} moves one of the pawns in front of your king.`;
  for (const [find, kind] of [[isolated, 'isolated'], [doubled, 'doubled']]) {
    const before = find(start, me), now = find(c, me);
    if (now.length <= before.length || find(d, me).length > before.length) continue;
    const f = now.find(x => !before.some(g => g.key === x.key));
    if (f) return factWords({ ...f, kind }, true, san);
  }
  const newly = find => { const now = find(c), before = find(start); return now.find(x => !before.some(g => g.key === x.key) && !find(d).some(g => g.key === x.key)); };
  const shut = newly(b => stuck(b, me, start));
  if (shut && move <= 30) return factWords({ ...shut, kind: 'stuck' }, true, san);
  const home = atHome(start, me);
  // (a knight, bishop or queen that is out already, not running from anything, and the better move does not do the same)
  const out = 'nb'.includes(m.piece) ? !HOMES(me).includes(m.from) : m.piece === 'q' && relRank(m.from, me) !== 1;
  if (move <= 12 && out && !m.captured && home.length && seeGain(fenBefore, m.from) < 1
    && !start.attackers(m.from, other(me)).some(s => VAL[start.get(s).type] < VAL[m.piece]) && !('nbq'.includes(top.piece) && !HOMES(me).includes(top.from) && !(top.piece === 'q' && m.piece !== 'q')))
    return home.length > 1 ? `${san} moves your ${PIECE_NAME[m.piece]} again while ${home.length} of your knights and bishops have not moved yet.`
      : `${san} moves your ${PIECE_NAME[m.piece]} again while your ${PIECE_NAME[start.get(home[0]).type]} on ${home[0]} has not moved yet.`;
  if (move <= 8 && m.piece === 'q' && relRank(m.from, me) === 1 && !m.captured && home.length >= 3 && top.piece !== 'q' && seeGain(fenBefore, m.from) < 1)
    return `${san} brings your queen out before your knights and bishops.`;
  // a pawn move on the side that hits nothing and frees no bishop, where the better move brings a piece out or castles
  const fianchetto = 'bg'.includes(m.from[0]) && start.get((m.from[0] === 'b' ? 'c' : 'f') + (me === 'w' ? 1 : 8))?.type === 'b';
  const hits = attacksFrom(c, m.to).some(sq => c.get(sq) && c.get(sq).color !== me);
  if (move <= 10 && m.piece === 'p' && !m.captured && 'abfgh'.includes(m.from[0]) && !fianchetto && !hits && home.length >= 2
    && (castled(top) || ('nb'.includes(top.piece) && HOMES(me).includes(top.from))))
    return `${san} brings out no knight or bishop, and ${home.length} of yours have not moved yet.`;
  return '';
}

// the better move keeps a piece that his answer simply takes: "Re5 defends your bishop on e6."
function defends(fenBefore, after, uci, best, me, reply, L) {
  const cap = takesOutright(after, uci, reply, L.loss), c = new Chess(fenBefore), top = play(c, best);
  if (!cap || !top || top.from === cap.sq) return '';
  const p = c.get(cap.sq);
  if (!p || p.color !== me || p.type !== cap.piece || seeGain(c.fen(), cap.sq) >= 1) return '';
  const what = `your ${PIECE_NAME[p.type]} on ${cap.sq}`;
  return c.attackers(cap.sq, other(me)).length && c.attackers(cap.sq, me).includes(top.to) ? `${top.san} defends ${what}.` : `${top.san} keeps ${what} safe.`;
}

// "Ng5 attacks his bishop on e4." says nothing when the move made attacks that bishop too: keep only what is new to the better move
function notShared(line, fenBefore, uci, best) {
  const t = /attacks his ((?:\w+ on [a-h][1-8])(?: and \w+ on [a-h][1-8])*)/.exec(line);
  if (!t || !line.startsWith(best + ' ')) return line;
  const was = new Chess(fenBefore), c = new Chess(fenBefore), m = play(c, uci), me = was.turn();
  const hit = sq => attacksFrom(c, m.to).includes(sq) || c.attackers(sq, me).length > was.attackers(sq, me).length;
  const left = t[1].split(' and ').filter(x => !hit(x.slice(-2)));
  const bits = line.slice(best.length + 1, -1).split(t[0]);
  const out = [bits[0].replace(/ and $/, ''), left.length ? `attacks his ${left.join(' and ')}` : '', bits[1].replace(/^ and /, '')].filter(Boolean).join(' and ');
  return out ? `${best} ${out}.` : '';
}
const sentences = s => s.split(/(?<=[.!?])\s+(?=[A-Z])/).length;

// What the better move does, at most two sentences (the move is kept by now): its mate or win, what it does on the board, then what was wrong
// with the move made, said of that move by name (the header above speaks of the better one). -> [sentences]
export function coachBetter({ fenBefore, uci, me, mine, reply }) {
  const x = diagnose({ fenBefore, uci, me, mine, reply });
  if (!x || mine.pv[0] === uci) return [];
  const d = new Chess(fenBefore), top = play(d, mine.pv[0]);
  if (!top) return [];
  const { m, after, san } = x, best = top.san;
  if (d.isCheckmate()) return [`${best} is checkmate.`];
  if (mine.t === 'm' && (mine.v > 0) === (me === 'w') && !(reply.t === 'm' && (reply.v > 0) === (me === 'w'))) return [`With ${best} you have a forced mate in ${Math.abs(mine.v)}.`];
  const all = explainBetter({ fenBefore, best: mine.pv[0], betterLine: mine.pv, betterEval: mine, me, afterBadLine: reply, punishFirst: reply.pv[0], punishSan: reply.pv[0] ? uciToSan(after, reply.pv[0]) : '', fenAfterBad: after, played: uci })
    .filter(s => !/^The line /.test(s)).map(s => notShared(s, fenBefore, uci, best)).filter(Boolean);
  // (both take on the same square: "it takes his knight" says nothing about why it is better)
  const same = m.captured && top.captured && m.to === top.to;
  // (a piece for the same piece, taken straight back, is a trade: "takes his queen" alone would read as a queen won)
  const swap = m && top.captured === top.piece && mine.pv[1] && mine.pv[1].slice(2, 4) === top.to;
  const facts = all.filter(s => !(same && s.startsWith(`${best} takes his `) && !/ and /.test(s)))
    .map(s => (swap && s.startsWith(`${best} takes his ${PIECE_NAME[top.piece]}`) ? `${best} trades ${PIECE_NAME[top.piece]}s.` : s))
    // (a check by itself is no reason, and no difference at all when the move made gave one too)
    .map(s => (/\+/.test(m.san) ? s.replace(' gives check and ', ' ').replace(' and gives check', '') : s))
    .filter(s => s !== `${best} gives check.` && !s.startsWith('It takes away '));
  if (all[0] && !all[0].startsWith('It ') && facts.length) facts.push(...all.filter(s => s.startsWith('It takes away ')));
  const lost = x.piece ? { loss: VAL[x.piece.piece] } : x.loss;
  const guard = lost && defends(fenBefore, after, uci, mine.pv[0], me, reply, lost);
  // (and nothing else about a piece the first sentence keeps: "keeps it safe" and "it is now safe" are one thing)
  const first = guard || facts[0], kept = /(?:keeps|defends) your \w+ on ([a-h][1-8])/.exec(first || '');
  if (kept) facts.splice(0, facts.length, first, ...facts.filter(s => s !== first && !(/your /i.test(s) && s.includes(` on ${kept[1]}`))));
  else if (guard) facts.unshift(guard);
  let wrong = '';
  if (x.mate) wrong = x.mate.allows || '';
  else if (x.queens) wrong = x.queens.then ? `After ${san}, he gets a new queen: ${x.queens.first}, then ${x.queens.then}.` : `After ${san}, he answers ${x.queens.first}, and his pawn becomes a queen.`;
  else if (asPiece(x.piece, x.loss) && !(x.missed && x.won > VAL[x.piece.piece])) wrong = `After ${san}, he answers ${uciToSan(after, reply.pv[0])}, winning ${x.piece.words}.`;
  else if (x.fork && (!x.loss || x.loss.loss < 2) && !x.missed) wrong = forkLine(san, uciToSan(after, reply.pv[0]), x.fork);
  else if (x.loss && !(x.missed && x.won > x.loss.loss)) wrong = `After ${san}, his line ${wins(x.loss.words)}.`; // (the larger thing)
  else if (x.missed) wrong = x.missed;
  else if (x.fork) wrong = forkLine(san, uciToSan(after, reply.pv[0]), x.fork);
  else if (x.why) wrong = x.why;
  else if (x.does) wrong = x.does.replace(/^He answers /, `After ${san}, he answers `);
  // two sentences in all (one item may hold two: "Your move allowed Qxd1+. Qh5 does not.")
  const lines = [];
  let room = 2;
  for (const s of [facts[0], wrong || facts.slice(1).find(t => sentences(t) === 1) || missedFact(fenBefore, uci, mine.pv[0], san)]) {
    if (s && sentences(s) <= room) { lines.push(s); room -= sentences(s); }
  }
  if (lines.length) return lines;
  const a = band(mine, me, fenBefore), b = band(reply, me, after);
  if (!a || !b) return [];
  const little = winFor(mine, me) - winFor(reply, me) < 8 ? 'a little ' : ''; // (not said of a mistake)
  return [a === b ? `Both moves leave you ${a}; ${best} is ${little}more accurate.` : `With ${best} you are ${a}; after ${san} you are ${b}.`];
}
