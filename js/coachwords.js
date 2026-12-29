// The coach's words after a move in Play the coach: at most two sentences, every one proved on the board (docs/specs/2026-12-29-coach-words.md).
// coachWhy: what is wrong with the move (never naming the better one: the retry is still open). coachBetter: what the better move does, shown
// only once the move is kept. Pure (no DOM). Hebrew: js/i18n-he-coach.js; tests/coachwords.test.mjs.
import { Chess } from '../lib/chess.js';
import { PIECE_NAME, takenOf, uciToSan, pvLoss, tacticOf, seeGain, attacksFrom, cpDropOf, winFor } from './core.js';
import { heldTrade, settledTrade, settle, wonWords, ORDER } from './trade.js';
import { shapeLine, winsSurely, trapsMine, missedFact } from './facts.js';
import { replyCount, mateWords, explainBetter, stands, narrate, tellLoss, _answerLine, _missedText } from './explain.js';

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
      const has = k => find(new Chess(bad[k].fen), me, startC).some(g => g.key === f.key);
      // it starts early in the line (by his second move), and stays to the end
      let first = 1;
      while (first < end && !has(first)) first++;
      if (first > 4) continue;
      let stays = true;
      for (let k = first + 1; k <= end; k += 1) if (k % 2 === 0 && !has(k)) stays = false;
      if (!stays) continue;
      return factWords({ ...f, kind: f.group || kind }, first === 1, san);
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
  const own = a && !/^His best answer is /.test(a) && !/^He answers \S+ with check\.$/.test(a) && !idle(fenAfter, u, me, a) ? a : '';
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
// What his line wins that the best move would not have given him: { words, at (half-moves of his line until it shows) } or null.
// The short count first; a loss that shows only late in the line is told when the evaluation agrees it is there.
function counted(fen, pv, me, credit, cpDrop) {
  const n = replyCount(fen, pv, me, credit, cpDrop);
  if (n.loss >= 1 && n.words) return vague(n.words, n.loss) ? null : { loss: n.loss, words: n.words, at: pvLoss(fen, pv, me, 16, VAL[credit] || 0).at };
  const N = tellLoss(fen, pv, me, credit, cpDrop);
  if (!(N.loss >= 1) || !N.words || vague(N.words, N.loss) || (N.vis && N.vis.final < N.vis.loss) || cpDrop < 100 * N.loss - 50) return null;
  return { loss: N.loss, words: N.words, at: N.end };
}
// The gain must be there to see: his line is ahead from its ninth half-move at the latest, and stays ahead (three half-moves, or to its end).
// A pawn that falls a dozen moves deep proves nothing anyone can follow.
function shows(fen, pv, credit) {
  const c = new Chess(fen);
  let net = -(VAL[credit] || 0), run = 0, n = 0;
  for (; n < pv.length && n < 11 && run < 3; n++) {
    const m = play(c, pv[n]); if (!m) break;
    net += (n % 2 ? -1 : 1) * ((VAL[m.captured] || 0) + (m.promotion ? VAL[m.promotion] - 1 : 0));
    run = net >= 1 ? run + 1 : 0;
  }
  return run > 0 && n - run <= 8;
}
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
// What his line wins off me that the best move would not have given him: { words, loss (pawns), at (half-moves of his line until it shows) }
// or null. Found by counted(); told as it stands where the lines end, with the captures played out.
function lossOf(fenBefore, after, uci, me, reply, mine) {
  const pv = reply.pv || [], credit = takenOf(fenBefore, uci), cpDrop = cpDropOf(mine, reply, me);
  if (!pv.length) return null;
  const n = counted(after, pv, me, credit, cpDrop);
  if (!n || !shows(after, pv, credit)) return null;
  const line = [uci, ...pv];
  let p = settledTrade(fenBefore, line, me, line.length);
  if (p.net >= n.loss + 3) p = settledTrade(fenBefore, line, me, Math.max(6, n.at) + 1); // (a tail that wins far more than the line did)
  let at = n.at;
  // more material than the evaluation says was thrown away: the far end of the line is not to be trusted, count the part of it that is
  if (p.net * 100 > cpDrop + 250) {
    const near = settledTrade(fenBefore, line, me, 9);
    if (near.net < p.net) { p = near; at = Math.min(at, 8); }
  }
  if (p.net < 1) return null; // (it is all back by the end: not a loss to speak of)
  const bests = [7, mine.pv.length].map(k => settledTrade(fenBefore, mine.pv, me, k));
  if (p.net - Math.max(...bests.map(b => b.net)) < 1) return null; // (lost either way: not what this move did)
  if (p.promo || bests.some(b => b.promo)) return at === n.at ? n : null;
  const least = count => beyond(count, fenBefore, line, mine.pv, me);
  let t = least(p);
  if (t.net < 1) return null;
  // (the same count early in the line is the one seen there: its pieces are the ones to name)
  const early = least(settledTrade(fenBefore, line, me, Math.max(6, at) + 1));
  if (early.net === t.net && !wordsOf(early, fenBefore, line, me).startsWith('material')) t = early;
  let words = wordsOf(t, fenBefore, line, me);
  // (too many pieces changed hands to name: the short count's words, when it is the same count and nothing was taken out of it)
  if (words.startsWith('material') && t.net === p.net && n.loss === t.net && !n.words.startsWith('material')) words = n.words;
  return words && !vague(words, t.net) ? { words, loss: t.net, at } : null;
}
// What the best move would have won and mine does not, where the lines end: the sentence of missedText with its count checked there.
// -> { text ('' when the gain is gone by the end, or mine wins it too), won (pawns) }
function missedOf(fenBefore, uci, san, me, reply, mine) {
  const text = _missedText(fenBefore, uci, san, me, reply, mine), none = { text: '', won: 0 };
  if (!text) return none;
  if (!/ misses a move that wins /.test(text)) return { text, won: 9 };
  const him = other(me), end = settledTrade(fenBefore, mine.pv, him, mine.pv.length);
  const short = settledTrade(fenBefore, mine.pv, him, Math.min(8, mine.pv.length));
  const line = [uci, ...(reply.pv || [])], got = settledTrade(fenBefore, line, him, line.length);
  if (end.net < 1 || end.net - got.net < 1 || beyond(end, fenBefore, mine.pv, line, him).net < 1) return none; // (mine wins it too)
  if (short.net >= 1 && end.net >= short.net) return { text, won: short.net };
  const words = wordsOf(end, fenBefore, mine.pv, him);
  return words && !vague(words, end.net) ? { text: `${san} misses a move that wins ${words}.`, won: end.net } : none;
}

// his answer simply takes a piece of mine, and that alone is what the line wins
function takesOutright(after, uci, reply, L) {
  const cap = capture(after, reply.pv[0]);
  if (!cap || !cap.was || cap.sq === uci.slice(2, 4)) return null;
  return seeGain(after, cap.sq) >= L.loss ? cap : null;
}
// what the material loss looks like: the one or two sentences
function lossLines(fenBefore, after, uci, san, me, reply, mine, L) {
  const pv = reply.pv, credit = takenOf(fenBefore, uci), y = uciToSan(after, pv[0]), wins = `The line wins him ${L.words}.`;
  const taken = (sq, piece) => { // (the capture itself wins: not the first half of a trade)
    const c = new Chess(fenBefore), was = c.get(sq), stood = was && was.color === me && sq !== uci.slice(0, 2) && seeGain(fenBefore, sq) >= 1;
    return [stood ? `Your ${PIECE_NAME[piece]} on ${sq} was already under attack, and ${san} didn't deal with it.` : `After ${san}, your ${PIECE_NAME[piece]} on ${sq} can be taken.`,
      `He captures it with ${y}, and the line wins him ${L.words}.`];
  };
  const trap = trapsMine(after, pv[0], credit);
  if (trap) return [trap.pinned ? `After ${san}, ${y} pins your ${PIECE_NAME[trap.piece]} on ${trap.square} to your king.` : `After ${san}, ${y} traps your ${PIECE_NAME[trap.piece]} on ${trap.square}.`, wins];
  const out = takesOutright(after, uci, reply, L);
  if (out) return taken(out.sq, out.piece); // (said before any fork the capturing piece makes on the way)
  const t = tacticOf(after, pv[0], me);
  if (['knight fork', 'pawn fork', 'double attack'].includes(t.type) && winsSurely(after, pv[0], 1))
    return [`After ${san}, ${y} is a ${t.type}: it hits your ${t.targets.slice(0, 2).map(x => `${PIECE_NAME[x.p.type]} on ${x.sq}`).join(' and ')}.`, wins];
  let does = replyDoes(after, reply, me, credit, uci.slice(2, 4));
  const took = /^He answers .+, taking your \w+ on ([a-h][1-8])/.exec(does), cap = capture(after, pv[0]);
  if (took && cap && seeGain(after, took[1]) >= 1) return taken(took[1], cap.piece);
  if (does && doesAnyway(fenBefore, after, uci, me, reply, mine)) does = '';
  if (does) return [does, wins];
  if (cap && cap.was && cap.was.color === me && !takesBack(cap, uci.slice(2, 4), credit) && !evenSwap(cap)) return [`He answers ${y}, taking your ${PIECE_NAME[cap.piece]} on ${cap.sq}, and the line wins him ${L.words}.`];
  return [`His best answer is ${y}, and the line that follows wins him ${L.words}.`];
}

// what is wrong with the move, part by part
function diagnose({ fenBefore, uci, me, mine, reply }) {
  const c = new Chess(fenBefore), m = play(c, uci);
  if (!m || !mine || !mine.pv || !mine.pv.length || !reply || !reply.pv) return null;
  const after = c.fen(), san = m.san, d = { m, after, san };
  d.mate = mateWords({ fenBefore, fenAfter: after, uci, me, best: mine, reply });
  if (d.mate) return d;
  d.loss = lossOf(fenBefore, after, uci, me, reply, mine);
  const missed = missedOf(fenBefore, uci, san, me, reply, mine);
  d.missed = missed.text; d.won = missed.won;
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
  const { after, san, mate, loss, does, why } = d;
  // a missed win is only hinted here, and comes before what the move loses only when it is far the larger of the two
  const hint = d.missed && mayHint(fenBefore, mine.pv[0]) && !(loss && d.won < loss.loss + 3) ? HINT : '';
  const end = new Chess(after);
  if (end.isStalemate()) out.lines = [`${san} is stalemate: the game is drawn.`];
  else if (end.isInsufficientMaterial()) out.lines = [`After ${san} neither side can mate: the game is drawn.`]; // (no line of his to tell)
  else if (mate) out.lines = [mate.allows || (mate.n === 1 ? `${san} misses a checkmate in one.` : `${san} misses a forced mate.`)];
  else if (loss && !hint) {
    out.lines = lossLines(fenBefore, after, uci, san, me, reply, mine, loss);
    out.plies = Math.max(4, Math.min(12, loss.at + 2));
  } else if (hint) out.lines = [hint, ...(does ? [does] : [])];
  else if (why) {
    out.lines = does ? [does, why] : [why];
    if (/^In the line /.test(why)) out.plies = 6;
  } else {
    const s = standing(fenBefore, after, me, mine, reply), y = reply.pv[0] ? uciToSan(after, reply.pv[0]) : '';
    if (does) out.lines = [does, ...(s.was ? [`That leaves you ${s.now}, instead of ${s.was}.`] : [])];
    else if (y && s.now) out.lines = [s.was ? `His best answer is ${y}, and after it you are ${s.now}, instead of ${s.was}.` : sameBand(y, s.now)];
  }
  return out;
}

// the better move keeps a piece that his answer simply takes: "Re5 defends your bishop on e6."
function defends(fenBefore, after, uci, best, me, reply, L) {
  const cap = takesOutright(after, uci, reply, L), c = new Chess(fenBefore), top = play(c, best);
  if (!cap || !top || top.from === cap.sq) return '';
  const p = c.get(cap.sq);
  if (!p || p.color !== me || p.type !== cap.piece || seeGain(c.fen(), cap.sq) >= 1) return '';
  const what = `your ${PIECE_NAME[p.type]} on ${cap.sq}`;
  return c.attackers(cap.sq, other(me)).length && c.attackers(cap.sq, me).includes(top.to) ? `${top.san} defends ${what}.` : `${top.san} keeps ${what} safe.`;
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
    .filter(s => !/^The line /.test(s));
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
  const guard = x.loss && defends(fenBefore, after, uci, mine.pv[0], me, reply, x.loss);
  // (and nothing else about a piece the first sentence keeps: "keeps it safe" and "it is now safe" are one thing)
  const first = guard || facts[0], kept = /(?:keeps|defends) your \w+ on ([a-h][1-8])/.exec(first || '');
  if (kept) facts.splice(0, facts.length, first, ...facts.filter(s => s !== first && !(/your /i.test(s) && s.includes(` on ${kept[1]}`))));
  else if (guard) facts.unshift(guard);
  let wrong = '';
  if (x.mate) wrong = x.mate.allows || '';
  else if (x.loss && !(x.missed && x.won > x.loss.loss)) wrong = `After ${san}, his line wins him ${x.loss.words}.`; // (the larger thing)
  else if (x.missed) wrong = x.missed;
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
