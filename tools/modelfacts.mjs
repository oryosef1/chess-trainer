// The board facts behind the notes of the master games (data/models.json). Every moment lists `facts`, every game `introFacts`; each
// fact is checked here on the board. tests/models.test.mjs runs them all, tools/check_models.mjs adds the engine (threats, moves).
// A fact about a moment is about the position AFTER the master's move unless it says otherwise:
//   ['piece', sq, 'N']           that piece stands there (capital: White)       ['empty', sq]
//   ['attacks', from, sq]        the piece on `from` hits `sq` (also: defends)  ['unattacked', sq, 'w'|'b']  ['defenders', sq, 'w'|'b', n]
//   ['pinned', sq]               moving it would leave its own king attacked
//   ['skewers', by, sq, target]  take the piece on `sq` away and `by` hits `target`
//   ['nopawn', file, 'w'|'b'?]   no pawn (of that colour) on the file           ['isolated', sq]  ['passed', sq]
//   ['unguardable', sq]          no pawn of its own can ever protect it         ['safefrom', sq, 'w'|'b']  no pawn of that colour can ever attack sq
//   ['pawns', 'w'|'b', 'abc', n] pawns of that colour on those files            ['men', 'w'|'b', 'r', n]
//   ['check']  ['mate']  ['discovered']  ['apart'] (kings on opposite wings)    ['only', san] (the only legal reply)
//   ['before', ...fact]          on the position before the move
//   ['line', 'san san', ...fact] after these moves         ['pass', 'san san', ...fact] after the other side does nothing, then these moves
//   ['later', ply, san]          the game really has that move at that ply
import { Chess } from '../lib/chess.js';
import { attacksFrom } from '../js/core.js';

const file = sq => sq.charCodeAt(0) - 97, rank = sq => +sq[1];
const men = c => c.board().flat().filter(Boolean);
const kingOf = (c, col) => men(c).find(p => p.type === 'k' && p.color === col).square;
const letter = p => (p.color === 'w' ? p.type.toUpperCase() : p.type);

export function positions(game, ply) {
  const c = new Chess();
  for (const s of game.san.slice(0, ply)) c.move(s);
  const before = c.fen();
  const { to } = c.move(game.san[ply]);
  return { before, after: c.fen(), to };
}

// pos: { before, after, to }, game. -> true when the fact holds; throws on a fact it does not know or a move that cannot be played
export function holds(fact, pos, game, fen = pos.after) {
  const [kind, ...a] = fact, c = new Chess(fen);
  switch (kind) {
    case 'before': return holds(a, pos, game, pos.before);
    case 'line': { const d = new Chess(fen); for (const s of a[0].split(' ')) d.move(s); return holds(a.slice(1), pos, game, d.fen()); }
    case 'pass': { const d = new Chess(fen); d.move('--'); for (const s of a[0].split(' ')) d.move(s); return holds(a.slice(1), pos, game, d.fen()); }
    case 'later': return game.san[a[0]] === a[1];
    case 'piece': { const p = c.get(a[0]); return !!p && letter(p) === a[1]; }
    case 'empty': return !c.get(a[0]);
    case 'attacks': return !!c.get(a[0]) && attacksFrom(c, a[0]).includes(a[1]);
    case 'unattacked': return !men(c).some(p => p.color === a[1] && attacksFrom(c, p.square).includes(a[0]));
    case 'defenders': return men(c).filter(p => p.color === a[1] && attacksFrom(c, p.square).includes(a[0])).length === a[2];
    case 'pinned': {
      const p = c.get(a[0]); if (!p) return false;
      const them = p.color === 'w' ? 'b' : 'w', k = kingOf(c, p.color), had = c.isAttacked(k, them);
      c.remove(a[0]); return !had && c.isAttacked(k, them);
    }
    case 'skewers': {
      if (!c.get(a[0]) || !c.get(a[1]) || !c.get(a[2]) || attacksFrom(c, a[0]).includes(a[2])) return false;
      c.remove(a[1]); return attacksFrom(c, a[0]).includes(a[2]);
    }
    case 'nopawn': return !men(c).some(p => p.type === 'p' && p.square[0] === a[0] && (!a[1] || p.color === a[1]));
    case 'isolated': { const p = c.get(a[0]); return !!p && p.type === 'p' && !men(c).some(q => q.type === 'p' && q.color === p.color && Math.abs(file(q.square) - file(a[0])) === 1); }
    case 'passed': {
      const p = c.get(a[0]); if (!p || p.type !== 'p') return false;
      const up = p.color === 'w' ? 1 : -1;
      return !men(c).some(q => q.type === 'p' && q.color !== p.color && Math.abs(file(q.square) - file(a[0])) <= 1 && (rank(q.square) - rank(a[0])) * up > 0);
    }
    case 'unguardable': {
      const p = c.get(a[0]); if (!p || p.type !== 'p') return false;
      const up = p.color === 'w' ? 1 : -1;
      return !men(c).some(q => q.type === 'p' && q.color === p.color && Math.abs(file(q.square) - file(a[0])) === 1 && (rank(a[0]) - rank(q.square)) * up >= 1);
    }
    case 'safefrom': {
      const up = a[1] === 'w' ? 1 : -1;
      return !men(c).some(q => q.type === 'p' && q.color === a[1] && Math.abs(file(q.square) - file(a[0])) === 1 && (rank(a[0]) - rank(q.square)) * up >= 1);
    }
    case 'pawns': return men(c).filter(p => p.type === 'p' && p.color === a[0] && a[1].includes(p.square[0])).length === a[2];
    case 'men': return men(c).filter(p => p.color === a[0] && p.type === a[1]).length === a[2];
    case 'check': return c.isCheck();
    case 'mate': return c.isCheckmate();
    case 'discovered': return c.isCheck() && !attacksFrom(c, pos.to).includes(kingOf(c, c.turn()));
    case 'apart': return (file(kingOf(c, 'w')) < 4) !== (file(kingOf(c, 'b')) < 4);
    case 'only': { const l = c.moves(); return l.length === 1 && l[0] === a[0]; }
    default: throw new Error(`unknown fact ${kind}`);
  }
}
// -> the facts of a game that are false, as text
export function falseFacts(game) {
  const bad = [];
  const test = (at, facts, pos) => {
    for (const f of facts || []) {
      let ok = false, why = '';
      try { ok = holds(f, pos, game); } catch (e) { why = ` (${e.message})`; }
      if (!ok) bad.push(`${game.w}-${game.b} ${at}: ${JSON.stringify(f)}${why}`);
    }
  };
  for (const m of game.moments) test(`ply ${m.ply} ${m.san}`, m.facts, positions(game, m.ply));
  for (const [ply, ...f] of game.introFacts || []) test(`intro, after ply ${ply}`, [f], positions(game, ply));
  return bad;
}
