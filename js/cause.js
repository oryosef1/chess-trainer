// Why a move is bad: what it changed, or what it left alone (docs/specs/2026-12-29-why-a-move-is-bad.md, section 4). One cause, the first
// family that holds, proved on the board with the two lines the caller already has. A false sentence is worse than none: each family stays
// silent unless every part of it holds. Pure (no DOM); tests/coachcheck.mjs proves the sentences again with its own code.
import { Chess } from '../lib/chess.js';
import { PIECE_NAME, VAL, seeGain, sameMove } from './core.js';
import { passFen } from './see.js';
import { between } from './threat.js';

const play = (c, u) => { try { return c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { return null; } };
const SEEN = 8; // half-moves read: the move, his answer, and six more
function walk(fen, ucis) {
  const c = new Chess(fen), out = [{ fen, m: null }];
  for (const u of ucis.slice(0, SEEN)) { const m = play(c, u); if (!m) break; out.push({ fen: c.fen(), m }); }
  return out;
}
const men = c => c.board().flat().filter(Boolean);
const balance = (c, col) => men(c).reduce((n, p) => n + (p.color === col ? 1 : -1) * VAL[p.type], 0);
const wins = (fen, sq) => seeGain(fen, sq) >= 1; // counting all the captures there, the other side gains a pawn or more
const name = (c, sq) => PIECE_NAME[c.get(sq).type];
// whether the man on `sq` (to move) may take something worth as much as itself: then an attack on it costs nothing
const escapes = (c, sq) => c.moves({ square: sq, verbose: true }).some(m => m.captured && VAL[m.captured] >= VAL[m.piece]);
const kingOf = (c, col) => men(c).find(p => p.type === 'k' && p.color === col).square;
// his move played with him to move instead of me, on a board of its own. -> the board after it, or null when it was not legal
const before = (x, y = x.Y) => { if (!x.N) return null; const c = new Chess(x.N); return play(c, y.from + y.to + (y.promotion || '')) ? c : null; };
const better = x => { const c = new Chess(x.G); return play(c, x.Y.from + x.Y.to + (x.Y.promotion || '')) ? c : null; };
// the squares of my men (the king among them) that the piece on `from` looks at
const reach = (c, from, him) => men(c).filter(p => p.color !== him && c.attackers(p.square, him).includes(from)).map(p => p.square);
// the men of mine (not the king) that the piece on `from` attacks and could win
const hits = (c, from, him) => (c.isCheck() ? [] : men(c).filter(p => p.color !== him && p.type !== 'k' && c.attackers(p.square, him).includes(from) && wins(c.fen(), p.square))
  .sort((a, b) => VAL[b.type] - VAL[a.type]).map(p => p.square));
// whether the man of mine on `sq` after his answer is lost later in the line (not when it first takes a man worth as much: that is a trade)
function taken(x, sq) {
  let at = sq;
  for (let i = 3; i < x.bad.length; i++) {
    const m = x.bad[i].m;
    if (m.color === x.me && m.from === at) { if (m.captured && VAL[m.captured] >= VAL[m.piece]) return false; at = m.to; }
    else if (m.color !== x.me && m.captured && m.to === at) return true;
  }
  return false;
}

const castled = m => /[kq]/.test(m.flags);
// whether his answer comes after the better move as well, and is as good there: then this move did not give it to him. `t`: the man it newly hits
function anyway(x, t) {
  const { Y, P2, me, him, good } = x, as = m => !Y.captured || (!!m.captured && VAL[m.captured] >= VAL[Y.captured]);
  const next = good[2] && good[2].m;
  if (next && next.from === Y.from && next.to === Y.to && as(next)) return true; // (he plays it there)
  const c = new Chess(x.G), m = play(c, Y.from + Y.to + (Y.promotion || ''));
  if (!m || !as(m) || (P2.isCheck() && !c.isCheck()) || (wins(c.fen(), Y.to) && !wins(P2.fen(), Y.to))) return false;
  if (!t) return !!Y.captured || P2.isCheck(); // (a quiet move that hits nothing: what it is worth there cannot be told from here)
  const at = good[1].m.from === t ? good[1].m.to : t, p = c.get(at);
  return !!p && p.color === me && c.attackers(at, him).includes(Y.to) && wins(c.fen(), at);
}

// my long piece that looked at `sq` and does not any more, because the piece moved now stands between them -> its square, or undefined
const shut = ({ S, P1, X, me }, sq) => S.attackers(sq, me).find(g => g !== X.from && g !== X.to && 'brq'.includes(S.get(g).type) && between(g, sq).includes(X.to) && !P1.attackers(sq, me).includes(g));
// what my move took from `sq`: the guard it gave (it left), or the line of another piece of mine (it stepped in). -> { g (the piece that looked), left } or null
function uncovered(x, sq) {
  const { X, S, P1, me } = x, left = S.attackers(sq, me).includes(X.from) && !P1.attackers(sq, me).includes(X.to), g = left ? X.from : shut(x, sq);
  return g ? { g, left } : null;
}
const shutWords = ({ X, P1 }, g) => `Your ${name(P1, X.to)} on ${X.to} shuts your ${name(P1, g)} on ${g} off from`;

/* ---- left a job: a man it was guarding (or shut its own guard off from it), and now he takes it by his second move ---- */
function guard(x, byShut) {
  const { X, Y, S, P1, G, N, me, bad, ahead } = x;
  if (!ahead || castled(X)) return null;
  for (const k of [2, 4]) {
    const m = bad[k] && bad[k].m, sq = m && m.to, man = m && S.get(sq);
    if (!m || !m.captured || m.flags.includes('e') || !man || man.color !== me || man.type !== m.captured || sq === X.from || sq === X.to) continue;
    if (bad.slice(2, k).some(z => z.m.to === sq || z.m.from === sq)) continue;
    const lost = uncovered(x, sq);
    if (!lost || lost.left === !!byShut) continue;
    const back = bad[k + 1] && bad[k + 1].m;
    if (back && back.captured && back.to === sq && VAL[m.piece] >= VAL[man.type]) continue; // (taken and paid back at once: traded, not lost)
    if (!wins(P1.fen(), sq) || (N && wins(N, sq)) || wins(G, sq)) continue; // (it can be won now, not before, and not after the better move)
    // (nor does he take it later in the better line, for nothing: then it was lost either way)
    if (x.good.some((z, i) => i > 1 && z.m.color !== me && z.m.captured && z.m.to === sq && !(x.good[i + 1]?.m.captured && x.good[i + 1].m.to === sq))) continue;
    if (k === 2 && pinned(x)) continue; // (another man of mine still looks at it and may not take back: the pin says more)
    if (k > 2 && !P1.moves({ verbose: true }).some(n => n.from === m.from && n.to === sq)) continue; // ("now he can take it" must be so now)
    const text = lost.left ? `Your ${PIECE_NAME[X.piece]} on ${X.from} was guarding your ${PIECE_NAME[man.type]} on ${sq}.` : `${shutWords(x, lost.g)} your ${PIECE_NAME[man.type]} on ${sq}.`;
    return { kind: 'guard', text: [text], alone: text, san: m.san, first: k > 2 ? Y.san : '', man: PIECE_NAME[man.type], from: X.from, sq, by: m.from, stake: VAL[man.type] };
  }
  return null;
}

/* ---- opened a line: his piece now goes through the square mine left ---- */
const safe = x => !wins(x.P2.fen(), x.Y.to) || (x.P2.isCheck() && !!x.Y.captured && VAL[x.Y.captured] >= VAL[x.Y.piece]); // (his answer cannot be won where it lands; a check that took as much as it is will do)
function opened(x) {
  const { X, Y, P2, N, me, ahead } = x;
  if (!N || castled(X) || !'qrbp'.includes(Y.piece) || Y.to === X.to || !between(Y.from, Y.to).includes(X.from) || before(x) || !safe(x)) return null;
  if (!ahead && Y.piece === 'q' && Y.captured === 'q' && wins(P2.fen(), Y.to)) return null; // (an even queen trade: the open line is not the harm)
  const t = threat(x);
  if (!ahead && !P2.isCheck() && t === undefined) return null; // (no check, no new threat, nothing won: the open line is not the harm)
  const hit = t && !idle(x, t) ? `your ${name(P2, t)} on ${t}` : '';
  if (anyway(x, hit ? t : null)) return null;
  const lead = `Your ${PIECE_NAME[X.piece]} on ${X.from} was standing in the way of his ${PIECE_NAME[Y.piece]} on ${Y.from}.`;
  const also = Y.captured ? `, taking your ${PIECE_NAME[Y.captured]}${hit ? ` and attacking ${hit}` : ''}` : hit ? `, and it attacks ${hit}` : '';
  return { kind: 'opened', text: [lead, `Now he can play ${Y.san}${also}.`], alone: lead, san: Y.san, from: X.from, sq: Y.to, by: Y.from, stake: VAL[Y.captured || 'n'] };
}

/* ---- left a job: a square it was guarding (or shut its own guard off from it), where his piece now lands ---- */
function square(x, byShut) {
  const { X, Y, S, P1, P2, N, me } = x;
  const sq = Y.to;
  if (!N || castled(X) || Y.captured || Y.piece === 'k' || sq === X.from || sq === X.to) return null;
  const lost = uncovered(x, sq);
  if (!lost || lost.left === !!byShut || wins(P2.fen(), sq)) return null;
  const was = before(x);
  if (!was || !wins(was.fen(), sq) || !was.moves({ square: lost.g, verbose: true }).some(m => m.to === sq)) return null; // (before your move that piece could take there, and it paid)
  let t = threat(x);
  if (t && idle(x, t)) t = undefined;
  if (t === undefined && !P2.isCheck()) return null; // (no check and no new threat: that his man may stand there now says nothing)
  if (anyway(x, t)) return null;
  const lead = lost.left ? `Your ${PIECE_NAME[X.piece]} on ${X.from} was guarding ${sq}.` : `${shutWords(x, lost.g)} ${sq}.`;
  const now = `Now ${Y.san} is safe for him${t ? `, and it attacks your ${name(P2, t)} on ${t}` : P2.isCheck() ? ', with check' : ''}.`;
  return { kind: 'square', text: [lead, now], alone: lead, san: Y.san, hit: !!t, from: X.from, sq: t || sq, by: sq, stake: t ? VAL[P2.get(t).type] : 3 };
}

/* ---- a skewer: his piece hits the bigger of two of mine on one line, that one moves, and the one behind it falls ---- */
const skewered = (c, from, a, b, him) => between(from, b).includes(a) && between(from, b).every(q => q === a || !c.get(q)) && c.attackers(a, him).includes(from);
function skewer(x) {
  const { X, Y, P2, G, me, him, bad, ahead } = x;
  if (!ahead || !'qrb'.includes(Y.piece) || !bad[4]) return null;
  const a = bad[3].m.from, z = bad[4].m, b = z.to;
  if (z.from !== Y.to || !z.captured || z.captured === 'p') return null;
  const front = P2.get(a), back = P2.get(b);
  if (!front || !back || front.color !== me || back.color !== me || back.type !== z.captured || !(front.type === 'k' || VAL[front.type] > VAL[back.type])) return null;
  if (!skewered(P2, Y.to, a, b, him) || wins(P2.fen(), Y.to)) return null;
  const c = new Chess(G), m = play(c, Y.from + Y.to + (Y.promotion || '')); // (the same skewer after the better move: then this move did not give it to him)
  if (m && c.get(a)?.type === front.type && c.get(b)?.type === back.type && skewered(c, Y.to, a, b, him) && !wins(c.fen(), Y.to)) return null;
  const text = `After ${X.san}, ${Y.san} is a skewer: it hits your ${PIECE_NAME[front.type]} on ${a}, and your ${PIECE_NAME[back.type]} on ${b} is behind it.`;
  return { kind: 'skewer', text: [text], alone: text, namesMove: true, from: Y.from, sq: b, by: Y.to, stake: VAL[back.type] };
}

/* ---- your move helped him: an even trade or a chase that he answers with a gain of time ---- */
const idle = (x, sq) => !!sq && x.P2.get(sq).type === 'p' && !taken(x, sq); // (a pawn that stays is no reason)
// his piece that just moved: what it newly attacks and could win (the worst first), null for a check, undefined for no new threat
function threat(x) {
  const { Y, P1, P2, him } = x;
  if (wins(P2.fen(), Y.to)) return undefined; // (you just take it: no gain for him)
  if (P2.isCheck()) return null;
  return hits(P2, Y.to, him).find(sq => !escapes(P2, sq) && !P1.attackers(sq, him).includes(Y.from)); // (what it attacked already is not newly hit)
}

function trade(x) {
  const { X, Y, P2 } = x;
  if (!X.captured || !Y.captured || Y.to !== X.to || VAL[X.captured] !== VAL[X.piece]) return null;
  const sq = threat(x);
  if (sq === undefined || idle(x, sq)) return null;
  const lead = `${X.san} is an even trade, but he takes back with ${Y.san}.`;
  const text = sq ? `${X.san} is an even trade, but he takes back with ${Y.san}, and now his ${name(P2, Y.to)} attacks your ${name(P2, sq)} on ${sq}.`
    : `${X.san} is an even trade, but he takes back with check: ${Y.san}.`;
  return { kind: 'trade', text: [text], lead, alone: text, namesMove: true, from: X.from, sq: sq || kingOf(P2, x.me), by: Y.to, stake: sq ? VAL[P2.get(sq).type] : 3, lost: sq ? taken(x, sq) : undefined };
}

function chase(x) {
  const { X, Y, S, P1, P2, me } = x;
  if (Y.captured || Y.piece === 'k') return null;
  const block = P1.isCheck();
  if (!block && already(x)) return null; // (the same answer was there before your move, and the better move stops it: your move did not give it to him)
  if (!block) { // your move is what attacks the piece that answers, and it was not winnable before
    const onIt = x.N && passFen(P1.fen());
    if (Y.piece === 'p' || !onIt || !P1.attackers(Y.from, me).includes(X.to) || S.attackers(Y.from, me).includes(X.from) || !wins(onIt, Y.from) || wins(x.N, Y.from)) return null;
  }
  const sq = threat(x);
  if (sq === undefined || (block && !sq) || idle(x, sq)) return null;
  const lead = block ? `${X.san} is check, but he blocks it with ${Y.san}.` : `${X.san} attacks his ${PIECE_NAME[Y.piece]}, but it moves with gain: ${Y.san}.`;
  const text = block ? `${X.san} is check, but he blocks it with ${Y.san}, and that attacks your ${name(P2, sq)} on ${sq}.`
    : `${X.san} attacks his ${PIECE_NAME[Y.piece]}, but it moves with gain: ${Y.san} ${sq ? `attacks your ${name(P2, sq)} on ${sq}` : 'is check'}.`;
  return { kind: 'chase', text: [text], lead, alone: text, namesMove: true, from: Y.from, sq: sq || kingOf(P2, me), by: Y.to, stake: sq ? VAL[P2.get(sq).type] : 3, lost: sq ? taken(x, sq) : undefined };
}

/* ---- pinned guard: he takes, and nothing that guards the square may take back ---- */
function pinned(x) {
  const { Y, P2, me, him } = x;
  if (!Y.captured || !x.ahead || P2.isCheck() || P2.moves({ verbose: true }).some(m => m.to === Y.to)) return null; // (the king may take back: then nothing is lost that way)
  const sq = Y.to, guards = P2.attackers(sq, me).filter(g => g !== sq && P2.get(g).type !== 'k').sort((a, b) => VAL[P2.get(a).type] - VAL[P2.get(b).type]);
  const king = kingOf(P2, me), pins = [];
  for (const g of guards) {
    const d = new Chess(P2.fen()); d.remove(g);
    const by = d.attackers(king, him).find(q => 'brq'.includes(d.get(q).type));
    if (!by) return null;
    pins.push({ g, by });
  }
  const straight = x.good[2] && x.good[2].m; // (his answer to the better move)
  if (!pins.length || (straight && straight.captured && straight.to === sq)) return null; // (he takes there after the better move too)
  const { g, by } = pins[0], why = `it is pinned to your king by his ${name(P2, by)} on ${by}.`;
  return { kind: 'pinned', text: [`He answers ${Y.san}.`, `Your ${name(P2, g)} on ${g} cannot take back: ${why}`], alone: `Your ${name(P2, g)} on ${g} cannot take back on ${sq}: ${why}`, from: g, sq, by, stake: VAL[Y.captured] };
}

/* ---- it was already there: the same move did the same before mine, and the better move stops it ---- */
function already(x) {
  const { X, Y, S, P1, P2, G, me, him, ahead, costs } = x;
  if (!x.N || Y.piece === 'k' || P1.isCheck()) return null;
  const was = before(x);
  if (!was) return null;
  const then = better(x), rest = `${X.san} does nothing about it.`, old = reach(was, Y.to, him);
  if (hits(P2, Y.to, him).some(sq => !old.includes(sq))) return null; // (it hits a man it could not reach before your move: that is what changed)
  if (Y.captured) {
    const sq = Y.to, man = S.get(sq);
    if (sq === X.to || Y.flags.includes('e') || !man || man.color !== me || man.type !== Y.captured || !costs || !wins(x.N, sq) || !wins(P1.fen(), sq)) return null;
    if ((then && wins(G, sq)) || x.good.some((z, i) => i > 1 && z.m.color === him && z.m.captured && z.m.to === sq)) return null; // (he gets it after the better move too)
    const text = `${Y.san} was already possible before your move.`; // (the price follows it; `filler` where there is none to name)
    return { kind: 'already', text: [text], filler: rest, alone: text, namesMove: true, from: Y.from, sq, by: Y.from, stake: VAL[Y.captured], old };
  }
  if (P2.isCheck() || was.isCheck() || wins(P2.fen(), Y.to) || wins(was.fen(), Y.to)) return null;
  // (the same move that now also opens a line onto a man of mine, or hits one that was safe from it then, is not the move he had before)
  if (men(P2).some(p => p.color === me && p.type !== 'k' && wins(P2.fen(), p.square) && !wins(was.fen(), p.square === X.to ? X.from : p.square))) return null;
  if (was.attackers(Y.to, me).includes(X.from)) return null; // (the piece you moved was covering that square: your move let him)
  const could = hits(was, Y.to, him), same = hits(P2, Y.to, him).filter(sq => sq !== X.to && could.includes(sq) && !escapes(P2, sq) && !(P1.attackers(sq, him).includes(Y.from) && wins(P1.fen(), sq)));
  if (!same.length) return null;
  if (then && !then.isCheck() && !wins(then.fen(), Y.to)) { // (after the better move too: a piece it moved is looked for where it went)
    const still = hits(then, Y.to, him), m = x.good[1].m;
    if (same.some(sq => still.includes(sq === m.from ? m.to : sq))) return null;
  }
  const sq = ahead ? same.find(s => taken(x, s)) : same[0]; // (a line that wins him something: the man named is one that falls in it)
  const lost = sq && taken(x, sq);
  if (sq && VAL[P2.get(sq).type] <= VAL[Y.piece] && was.attackers(sq, me).includes(X.from) && !P2.attackers(sq, me).includes(X.to)) return null; // (it was defending the piece he hits; a man worth more than the one that hits it falls guarded or not)
  if (!sq || (!ahead && VAL[P2.get(sq).type] < 3 && !lost)) return null; // (what the line wins is something else, or a pawn that stays)
  if (!lost && same.filter(s => VAL[P2.get(s).type] >= 3).length > 1) return null; // (it hits two pieces and neither one falls: one name would be half the story)
  return { kind: 'already', text: [`He could already play ${Y.san} before your move, attacking your ${name(P2, sq)} on ${sq}.`, rest],
    alone: `He could already play ${Y.san} before your move, and ${X.san} does nothing about it.`, namesMove: true, from: Y.from, sq, by: Y.to, stake: VAL[P2.get(sq).type], old, lost };
}

// the better move wins material and his line wins nothing: then the win that was missed is what was wrong, not the thing left alone
function missed(x) {
  const ends = x.good.slice(1).slice(-2).map(z => balance(new Chess(z.fen), x.me) - balance(x.S, x.me));
  return !x.ahead && ends.length === 2 && Math.min(...ends) >= 1;
}

// (a line of your own shut by the piece you moved comes after the guard that left, the line you opened and the skewer: each says more)
const FAMILIES = [x => guard(x), opened, x => square(x), skewer, x => guard(x, true), x => square(x, true), trade, chase, pinned, already];

// -> { kind, text (the cause in one or two sentences; with one, the price may follow), filler (said after it when there is no price), alone
//      (the cause as one sentence by itself), from, sq, by, stake (what the man it is about is worth), old (the squares his move looked at
//      before yours), lost (the man named falls in the line), namesMove (`alone` names his move) } or null. mine, reply: the best lines before and after.
// { kind: 'missed' }: there was something to win, which the caller may say instead (without naming the move).
export function cause({ fenBefore, uci, me, mine, reply }) {
  if (!mine || !mine.pv || !mine.pv.length || !reply || !reply.pv || !reply.pv.length || mine.t === 'm' || reply.t === 'm' || sameMove(mine.pv[0], uci)) return null;
  const bad = walk(fenBefore, [uci, ...reply.pv]), good = walk(fenBefore, mine.pv);
  if (bad.length < 3 || good.length < 2) return null;
  const S = new Chess(fenBefore), P1 = new Chess(bad[1].fen), P2 = new Chess(bad[2].fen), him = me === 'w' ? 'b' : 'w';
  // ahead: over the last two of the six half-moves after his answer he is up a pawn or more on where it began
  const up = l => l.map(z => balance(new Chess(z.fen), him) - balance(S, him));
  const last = up(bad.slice(3).slice(-2)), ahead = last.length === 2 && Math.min(...last) >= 1;
  // costs: and by a pawn or more he ends further ahead than in the best line
  const costs = ahead && Math.min(...last) - Math.max(...up(good.slice(1).slice(-2))) >= 1;
  const x = { me, him, S, P1, P2, X: bad[1].m, Y: bad[2].m, N: passFen(fenBefore), G: good[1].fen, bad, good, ahead, costs };
  for (const family of FAMILIES) {
    const found = family(x);
    if (found) return found.kind === 'already' && missed(x) ? { kind: 'missed' } : found;
  }
  return null;
}
