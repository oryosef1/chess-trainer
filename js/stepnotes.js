// One short fact for each move of a line (docs/specs/2026-12-29-why-a-move-is-bad.md section 3): where no single reason can be named, the line is
// the explanation, so each step says what its move does, or nothing. `me` is the player's side: "your" is his, "his" the opponent's.
// A capture, a check, a mate and a promotion are read from the move. "Attacks", "forks", "uncovers" and "out of danger" are said only when the
// exchange, played with legal moves (js/see.js), says the piece could really be won there and the attacker cannot simply be taken. When that
// cannot be worked out, nothing is said. Pure: chess.js, js/see.js and the piece counts of js/core.js and js/trade.js.
import { Chess } from '../lib/chess.js';
import { passFen, seeGainSwap, SEE_VAL } from './see.js';
import { attacksFrom, PIECE_NAME } from './core.js';
import { tradeOf, wonWords } from './trade.js';

const other = c => (c === 'w' ? 'b' : 'w');
const play = (c, u) => { try { return c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { return null; } };
const squares = c => c.board().flat().filter(Boolean);
const kingOf = (c, color) => squares(c).find(p => p.type === 'k' && p.color === color).square;
const pinned = (c, sq, color) => { const d = new Chess(c.fen()), k = kingOf(c, color); d.remove(sq); return d.isAttacked(k, other(color)); };
// nothing can be won by taking the piece on `sq` (false also when it cannot be worked out)
const safe = (fen, sq) => seeGainSwap(fen, sq) === 0;

// Would the piece on `from` win something by taking the piece on `sq`, were it its side's move again? `after`: the position its move led to.
function winsOn(after, from, sq) {
  const c = new Chess(after), a = c.get(from), t = c.get(sq), pf = passFen(after);
  if (pf) {
    const d = new Chess(pf);
    if (!play(d, from + sq)) return false; // (pinned)
    const back = seeGainSwap(d.fen(), sq);
    return back != null && SEE_VAL[t.type] - back > 0;
  }
  // after a check the turn cannot be given back: only what is sure whatever he answers with his king
  return !pinned(c, from, a.color) && (SEE_VAL[t.type] > SEE_VAL[a.type] || !c.attackers(sq, t.color).length);
}

// The pieces the move newly hits and could win, dearest first, pawns only when no piece is hit. `all`: those it already hit before count too.
function targetsOf(after, mv, was) {
  const c = new Chess(after);
  if (mv.piece !== 'k' && !safe(after, mv.to)) return { fresh: [], all: [] }; // (the piece that attacks can be taken)
  const all = attacksFrom(c, mv.to).map(sq => ({ sq, p: c.get(sq) }))
    .filter(x => x.p && x.p.color !== mv.color && x.p.type !== 'k' && winsOn(after, mv.to, x.sq))
    .sort((a, b) => SEE_VAL[b.p.type] - SEE_VAL[a.p.type] || (a.sq < b.sq ? -1 : 1));
  return { fresh: all.filter(x => !was.includes(x.sq)), all };
}
// Another piece of the mover, opened by this move, now hits a piece it could win.
function uncovered(before, after, mv) {
  const b = new Chess(before), a = new Chess(after);
  for (const s of squares(a)) {
    if (s.color !== mv.color || s.square === mv.to || !'bqr'.includes(s.type) || b.get(s.square)?.type !== s.type) continue;
    const was = attacksFrom(b, s.square);
    for (const sq of attacksFrom(a, s.square)) {
      const t = a.get(sq);
      if (!was.includes(sq) && t && t.color !== mv.color && t.type !== 'k' && t.type !== 'p' && safe(after, s.square) && winsOn(after, s.square, sq)) return t.type;
    }
  }
  return '';
}

function fact(before, mv, after, prev, me) {
  const a = new Chess(after), you = mv.color === me, S = you ? 'You' : 'He', whose = you ? 'his' : 'your';
  const v = (he, your) => (you ? your : he);
  if (a.isCheckmate()) return 'Checkmate.';
  const check = a.inCheck(), was = attacksFrom(new Chess(before), mv.from);
  const { fresh, all } = targetsOf(after, mv, was);
  const pieces = fresh.filter(x => x.p.type !== 'p'), one = (pieces[0] || fresh[0]);
  if (mv.captured) {
    const back = prev && prev.captured && prev.to === mv.to && SEE_VAL[mv.captured] <= SEE_VAL[prev.captured];
    if (mv.promotion) return `${S} ${v('takes', 'take')} ${whose} ${PIECE_NAME[mv.captured]} and ${v('gets', 'get')} a ${PIECE_NAME[mv.promotion]}.`;
    const base = back ? `${S} ${v('takes', 'take')} back` : `${S} ${v('takes', 'take')} ${whose} ${PIECE_NAME[mv.captured]}`;
    if (check) return `${base} with check.`;
    return pieces.length ? `${base} and ${v('attacks', 'attack')} ${whose} ${PIECE_NAME[pieces[0].p.type]}.` : `${base}.`;
  }
  if (mv.promotion) return `${S} ${v('gets', 'get')} a new ${PIECE_NAME[mv.promotion]}${check ? ', with check' : ''}.`;
  if (check) return one ? `${S} ${v('checks', 'check')} and ${v('attacks', 'attack')} ${whose} ${PIECE_NAME[one.p.type]}.` : `${S} ${v('gives', 'give')} check.`;
  const two = all.filter(x => x.p.type !== 'p');
  if (two.length >= 2 && pieces.length) {
    const [x, y] = two.map(t => PIECE_NAME[t.p.type]);
    return `${S} ${v('forks', 'fork')} ${whose} ${x === y ? `two ${x}s` : `${x} and ${y}`}.`;
  }
  if (one) return `${S} ${v('attacks', 'attack')} ${whose} ${PIECE_NAME[one.p.type]} on ${one.sq}.`;
  const open = uncovered(before, after, mv);
  if (open) return `${S} ${v('uncovers', 'uncover')} an attack on ${whose} ${PIECE_NAME[open]}.`;
  if (mv.piece !== 'k' && mv.piece !== 'p' && seeGainSwap(before, mv.from) > 0 && safe(after, mv.to)) return `${S} ${v('moves', 'move')} ${you ? 'your' : 'his'} ${PIECE_NAME[mv.piece]} out of danger.`;
  return '';
}

// -> one string ('' for none) for each of moves.slice(from). The moves before `from` are only read, so that a first recapture is told as one.
export function stepNotes(start, moves, me, from = 0) {
  const c = new Chess(start), out = []; let prev = null;
  for (let i = 0; i < moves.length; i++) {
    const before = c.fen(), mv = play(c, moves[i]);
    if (!mv) break;
    if (i >= from) out.push(fact(before, mv, c.fen(), prev, me));
    prev = mv;
  }
  while (out.length < moves.length - from) out.push('');
  return out;
}

// Nothing is left hanging: not in check, and the side to move has no capture that wins anything and no pawn that can queen at once. (A piece of
// its own that is attacked is a threat, which it can still answer.)
export function settled(fen) {
  const c = new Chess(fen), turn = c.turn();
  if (c.isCheckmate()) return true;
  if (c.inCheck() || c.moves({ verbose: true }).some(m => m.promotion)) return false;
  return squares(c).every(p => p.color === turn || p.type === 'k' || safe(fen, p.square));
}
// How far to show a line meant to be `plies` moves long: on to the first settled position within four more moves.
export function demoEnd(start, pv, plies) {
  const c = new Chess(start), n = Math.min(plies, pv.length);
  let end = n;
  for (let k = 0; k < Math.min(pv.length, plies + 4); k++) {
    if (!play(c, pv[k])) break;
    if (k + 1 >= n && settled(c.fen())) { end = k + 1; break; }
  }
  // never on a capture that the line takes back at once: half a trade reads as a piece lost
  const r = new Chess(start);
  let last = null;
  for (let k = 0; k < end; k++) last = play(r, pv[k]);
  while (last && last.captured && end < pv.length) {
    const next = play(r, pv[end]);
    if (!next || !next.captured || next.to !== last.to) break;
    last = next; end++;
  }
  return end;
}

// The closing line of a line shown from `before` (the player's move first): what material is gone (no promotion on the way), else how he stands (`standing`: the words of
// explain.js stands for the engine's line). '' when the last position is not settled.
// `box`: the sentences above the line. Where they name a price of their own, or say no reason was found, a count of the shown line could only
// disagree with them: how he stands closes it then
const OWN = /^I found no single|\bwins(?: him)? (?:an? |two |three |four |five |six |seven |eight |nine |the exchange|material)/;
export function closeLine(before, moves, me, standing = '', box = []) {
  const c = new Chess(before);
  for (const u of moves) if (!play(c, u)) return '';
  if (c.isCheckmate()) return c.turn() === me ? 'You are checkmated.' : 'He is checkmated.';
  if (c.isDraw() || c.isStalemate() || !settled(c.fen())) return '';
  const t = tradeOf(before, moves, me, moves.length), words = wonWords(t);
  if (words && !t.promo && !box.some(l => OWN.test(l))) { // (with a new queen on the way nothing need have been lost: then how he stands says it)
    const balance = squares(c).reduce((s, p) => s + (p.color === me ? 1 : -1) * SEE_VAL[p.type], 0);
    return balance === -t.net && !/ for |exchange|worth/.test(words) ? `You are ${words} down.` : `You have lost ${words}.`;
  }
  if (/^getting mated/.test(standing)) return 'He has a forced mate.';
  if (/^winning, with/.test(standing)) return 'You have a forced mate.';
  if (/^(winning|clearly better|a bit better|about equal|a bit worse|clearly worse|losing)$/.test(standing)) return `You are ${standing} here.`;
  return '';
}
