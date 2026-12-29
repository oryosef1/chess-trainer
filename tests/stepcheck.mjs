// An independent second reader of the step notes (js/stepnotes.js) and of the closing line: nothing of the app is imported but chess.js. Every
// sentence is read back and held against the board; a sentence it cannot read is a fault. Its exchange count is its own: every order of
// captures on one square, with legal moves, either side free to stop.
import { Chess } from '../lib/chess.js';

const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const TYPE = { pawn: 'p', knight: 'n', bishop: 'b', rook: 'r', queen: 'q' };
const X = '(pawn|knight|bishop|rook|queen)';
const other = c => (c === 'w' ? 'b' : 'w');
const step = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
const men = c => c.board().flat().filter(Boolean);
const passed = fen => { const p = fen.split(' '); p[1] = other(p[1]); p[3] = '-'; try { return new Chess(p.join(' ')); } catch (e) { return null; } };
const captures = (c, sq) => c.attackers(sq, c.turn()).flatMap(from => c.moves({ square: from, verbose: true }).filter(m => m.to === sq && m.captured));
// what the side to move wins by capturing on `sq`
export function gain(c, sq, depth = 0) {
  let best = 0;
  if (depth > 12) return best;
  for (const m of captures(c, sq)) { c.move(m); best = Math.max(best, VAL[m.captured] - gain(c, sq, depth + 1)); c.undo(); }
  return best;
}
const canBeTaken = (fen, sq) => { const c = new Chess(fen); if (c.turn() === c.get(sq).color) { const p = passed(fen); return p ? gain(p, sq) > 0 : null; } return gain(c, sq) > 0; };

// Can the piece on `from` really win the piece on `sq` in the position after its own move? -> true / false
function couldWin(after, from, sq) {
  const c = new Chess(after), a = c.get(from), t = c.get(sq);
  if (!t || t.type === 'k' || t.color === a.color || !c.attackers(sq, a.color).includes(from)) return false;
  if (!c.inCheck()) {
    const p = passed(after); if (!p) return false;
    const m = captures(p, sq).find(x => x.from === from); if (!m) return false;
    p.move(m); return VAL[t.type] - gain(p, sq) > 0;
  }
  // after a check: the attacker is not pinned, and the piece is dearer than it or has no defender
  const d = new Chess(after), king = men(d).find(x => x.type === 'k' && x.color === a.color).square, before = d.attackers(king, t.color).length;
  d.remove(from);
  return d.attackers(king, t.color).length === before && (VAL[t.type] > VAL[a.type] || !c.attackers(sq, t.color).length);
}
const newlyOn = (before, from, sq, color) => !new Chess(before).attackers(sq, color).includes(from);

// -> '' when the note is true of the move `u` played in `fen`, else what is wrong. `prevTo`: the square the move before captured on ('' none).
export function checkNote(note, fen, u, me, prevTo = '') {
  const c = new Chess(fen), mv = step(c, u), after = c.fen(), you = mv.color === me, them = other(mv.color);
  if (note === 'Checkmate.') return c.isCheckmate() ? '' : 'not mate';
  const sub = /^(He|You) /.exec(note);
  if (!sub) return 'no subject';
  if ((sub[1] === 'You') !== you) return 'wrong side';
  const whose = w => (w === (you ? 'his' : 'your') ? '' : 'wrong whose');
  const rest = note.slice(sub[0].length, -1), s = you ? '' : 's';
  const stands = sq => (canBeTaken(after, sq) === false || c.get(sq).type === 'k' ? '' : 'the attacker can be taken');
  // the pieces the moved piece could really win, newly attacked or not
  const wins = () => men(c).filter(t => t.color === them && couldWin(after, mv.to, t.square));
  const attacks = (w, piece, sq = null, needNew = true) => whose(w) || stands(mv.to)
    || (wins().some(t => t.type === TYPE[piece] && (!sq || t.square === sq) && (!needNew || newlyOn(fen, mv.from, t.square, mv.color))) ? '' : `cannot win the ${piece}`);
  let m;
  if ((m = new RegExp(`^take${s} back(?: with check| and attack${s} (his|your) ${X})?$`).exec(rest))) {
    if (!mv.captured || prevTo !== mv.to) return 'not a recapture';
    if (/with check/.test(rest)) return c.inCheck() ? '' : 'no check';
    return m[1] ? attacks(m[1], m[2]) : '';
  }
  if ((m = new RegExp(`^take${s} (his|your) ${X}(?: with check| and attack${s} (his|your) ${X}| and get${s} a ${X})?$`).exec(rest))) {
    if (whose(m[1])) return 'wrong whose';
    if (mv.captured !== TYPE[m[2]]) return `took ${mv.captured}`;
    if (/with check/.test(rest)) return c.inCheck() ? '' : 'no check';
    if (m[5]) return mv.promotion === TYPE[m[5]] ? '' : 'no such promotion';
    return m[3] ? attacks(m[3], m[4]) : '';
  }
  if ((m = new RegExp(`^get${s} a new ${X}(, with check)?$`).exec(rest))) return mv.promotion !== TYPE[m[1]] ? 'no such promotion' : m[2] && !c.inCheck() ? 'no check' : '';
  if (rest === (you ? 'give check' : 'gives check')) return c.inCheck() ? '' : 'no check';
  if ((m = new RegExp(`^check${s} and attack${s} (his|your) ${X}$`).exec(rest))) return c.inCheck() ? attacks(m[1], m[2]) : 'no check';
  if ((m = new RegExp(`^fork${s} (his|your) (?:two ${X}s|${X} and ${X})$`).exec(rest))) {
    const want = m[2] ? [TYPE[m[2]], TYPE[m[2]]] : [TYPE[m[3]], TYPE[m[4]]], have = wins().map(t => t.type);
    for (const t of want) { const i = have.indexOf(t); if (i < 0) return `no fork on ${t}`; have.splice(i, 1); }
    return whose(m[1]) || stands(mv.to) || (wins().some(t => newlyOn(fen, mv.from, t.square, mv.color)) ? '' : 'nothing new');
  }
  if ((m = new RegExp(`^attack${s} (his|your) ${X} on ([a-h][1-8])$`).exec(rest))) return attacks(m[1], m[2], m[3]);
  if ((m = new RegExp(`^uncover${s} an attack on (his|your) ${X}$`).exec(rest))) {
    const found = men(c).some(a => a.color === mv.color && a.square !== mv.to && 'bqr'.includes(a.type) && men(c).some(t => t.color === them && t.type === TYPE[m[2]]
      && couldWin(after, a.square, t.square) && newlyOn(fen, a.square, t.square, mv.color) && canBeTaken(after, a.square) === false));
    return whose(m[1]) || (found ? '' : 'nothing uncovered');
  }
  if ((m = new RegExp(`^move${s} (his|your) ${X} out of danger$`).exec(rest))) {
    if (m[1] !== (you ? 'your' : 'his')) return 'wrong whose';
    if (mv.piece !== TYPE[m[2]]) return 'wrong piece';
    return canBeTaken(fen, mv.from) !== true ? 'was not in danger' : canBeTaken(after, mv.to) !== false ? 'still in danger' : '';
  }
  return `unread: ${note}`;
}

// the closing line, on the position after `moves` from `fen`: '' when true. `standing`: what the engine says, passed through.
export function checkClose(text, fen, moves, me, standing = '') {
  const c = new Chess(fen), start = men(c);
  for (const u of moves) step(c, u);
  if (text === 'You are checkmated.' || text === 'He is checkmated.') return c.isCheckmate() && (c.turn() === me) === text.startsWith('You') ? '' : 'not mate';
  if (c.inCheck()) return 'in check';
  for (const p of men(c)) if (p.color !== c.turn() && p.type !== 'k' && canBeTaken(c.fen(), p.square) !== false) return `hanging on ${p.square}`;
  if (c.moves({ verbose: true }).some(x => x.promotion)) return 'a pawn can queen';
  if (text === 'He has a forced mate.') return /^getting mated/.test(standing) ? '' : 'no mate';
  if (text === 'You have a forced mate.') return /^winning, with/.test(standing) ? '' : 'no mate';
  let m;
  if ((m = /^You are (.+) here\.$/.exec(text))) return m[1] === standing ? '' : 'not the standing';
  m = /^You (?:are (.+) down|have lost (.+))\.$/.exec(text);
  if (!m) return `unread: ${text}`;
  const count = (list, color, t) => list.filter(p => p.color === color && p.type === t).length;
  const end = men(c), him = other(me), lost = {}; // per type, the player's loss less the opponent's
  for (const t of 'pnbrq') lost[t] = count(start, me, t) - count(end, me, t) - (count(start, him, t) - count(end, him, t));
  const net = [...'pnbrq'].reduce((s, t) => s + VAL[t] * lost[t], 0), balance = end.reduce((s, p) => s + (p.color === me ? 1 : -1) * VAL[p.type], 0);
  if (m[1] && balance !== -net) return `not down by that: ${balance}`;
  const words = m[1] || m[2];
  if (net < 1) return 'nothing lost';
  let w;
  if ((w = /^material worth (\d+) pawns$/.exec(words))) return +w[1] === net ? '' : 'wrong amount';
  if (words === 'material worth a pawn') return net === 1 ? '' : 'wrong amount';
  if (words === "a queen's worth of material") return net >= 8 ? '' : 'wrong amount';
  if (words === "a rook's worth of material") return net >= 5 ? '' : 'wrong amount';
  if (words === 'a piece') return net >= 3 ? '' : 'wrong amount';
  // named pieces: each was really lost on balance (a knight and a bishop count as the same)
  const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4 };
  const names = part => [...part.matchAll(/\b(a|two|three|four) (pawn|knight|bishop|rook|queen)s?\b/g)].map(x => [TYPE[x[2]], NUM[x[1]]]);
  const minor = o => ({ ...o, n: 0, b: (o.b || 0) + (o.n || 0) });
  const have = minor(lost);
  const ex = /^the exchange \(a rook for a (knight|bishop)\)$/.exec(words), [mine, theirs] = ex ? ['a rook', `a ${ex[1]}`] : words.split(' for ');
  const gave = {}, got = {};
  for (const [t, n] of names(mine)) gave['n' === t ? 'b' : t] = (gave['n' === t ? 'b' : t] || 0) + n;
  for (const [t, n] of names(theirs || '')) got['n' === t ? 'b' : t] = (got['n' === t ? 'b' : t] || 0) + n;
  if (!Object.keys(gave).length) return 'no pieces named';
  for (const t of 'pbrq') if ((gave[t] || 0) - (got[t] || 0) !== (have[t] || 0)) return `the pieces do not match (${t})`;
  return '';
}
