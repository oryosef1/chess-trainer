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

// ---- what a machine can catch in the words themselves ----
const WRAP = ['before', 'line', 'pass'];
const bare = f => (WRAP.includes(f[0]) ? bare(f.slice(f[0] === 'before' ? 1 : 2)) : f);
const dest = san => (san.startsWith('O-O') ? '' : (san.match(/[a-h][1-8](?=[=+#!?]|$|[QRBN])/) || [''])[0]);
const near = (a, b) => Math.abs(file(a) - file(b)) <= 1 && Math.abs(rank(a) - rank(b)) <= 1;
const token = s => new RegExp(`(?<![A-Za-z0-9-])${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9-])`);

// text shown at `ply` (the position after it), before the moments in `later` are asked -> what gives one of them away
function spoils(game, text, ply, later) {
  const c = new Chess(positions(game, ply).after), out = [];
  for (const m of later) {
    const san = m.san.replace(/[+#!?]/g, ''), to = dest(san);
    // a bare square that has a piece on it now is that piece being named, not the pawn move to come
    if (token(san).test(text) && !(san === to && c.get(to))) out.push(`names ${m.san}, asked later`);
    else if (to && !c.get(to) && new RegExp(`\\b(to|from|for|onto) ${to}\\b`).test(text)) out.push(`points to ${to}, where ${m.san} (asked later) goes`);
    else if (to && m.san.includes('x') && new RegExp(`\\btakes? on ${to}\\b`).test(text)) out.push(`says what takes on ${to}: ${m.san} is asked later`);
  }
  return out;
}

// a sentence that says a piece aims, pins or threatens needs a fact that shows it on the board (and 'attacks' needs an open line)
function unshown(game, m) {
  const out = [], facts = m.facts || [], pos = positions(game, m.ply);
  const c = new Chess(pos.after), enemy = game.winner === 'w' ? 'b' : 'w', king = kingOf(c, enemy);
  const targets = facts.map(bare).flatMap(f => (f[0] === 'attacks' ? [f[2]] : f[0] === 'skewers' ? [f[3]] : []));
  for (const s of m.note.split(/(?<=[.!?])\s+/)) {
    const aim = s.match(/\b(?:aims?|looks?|points?|aiming|looking)\b(.*)$/);
    if (aim) {
      for (const sq of aim[1].match(/(?<=\b(?:at|to|into|on) (?:the )?)[a-h][1-8]\b/g) || []) if (!targets.includes(sq)) out.push(`says it aims at ${sq}, no fact shows the line`);
      if (/\bking\b/.test(aim[1]) && !targets.some(t => near(t, king))) out.push('says it aims at the king, no fact shows the line');
    }
    if (/threaten\w*( there)? mate|mate threat/.test(s) && !facts.some(f => bare(f)[0] === 'mate')) out.push('says mate is threatened, no fact shows the mate');
    if (/\bpins?\b/.test(s) && !/\bpin and\b|keeps the (bishop and the )?pin/.test(s) && !facts.some(f => ['pinned', 'skewers'].includes(bare(f)[0]))) out.push('says it pins, no fact shows it');
    // "protects X" as the news of a move, when the same piece protected X before it
    if (/\b(protects|supports|backs up)\b/.test(s) && !/\b(still|also|already)\b/.test(s)) {
      const was = new Chess(pos.before), from = m.uci.slice(0, 2), to = m.uci.slice(2, 4);
      for (const f of facts) if (f[0] === 'attacks' && f[1] === to && c.get(f[2])?.color === game.winner && s.includes(f[2]) && attacksFrom(was, from).includes(f[2])) out.push(`says it protects ${f[2]}, which it did before the move too`);
    }
  }
  // a line that answers the other side's move must not walk past a mate
  for (const f of facts) {
    if (f[0] !== 'line') continue;
    const d = new Chess(pos.after), [reply, ours] = f[1].split(' ');
    if (!ours) continue;
    d.move(reply);
    const mate = d.moves().find(x => x.endsWith('#'));
    if (mate && !d.move(ours).san.endsWith('#')) out.push(`in the line ${f[1]} there is mate at once (${mate})`);
  }
  return out;
}

// "the d5 pawn", "Black's b6 pawn", "a rook on d8", "pawns on c4 and e4": the named piece must stand on the named square
const PIECE = { pawn: 'p', knight: 'n', bishop: 'b', rook: 'r', queen: 'q', king: 'k' }, KINDS = 'pawn|knight|bishop|rook|queen|king';
export function namedPieces(text) {
  const out = [], colour = w => (w ? w[0].toLowerCase() : '');
  for (const m of text.matchAll(new RegExp(`(?:\\b(White|Black)'s\\s+)?(?<![A-Za-z0-9-])([a-h][1-8])[ -](${KINDS})s?\\b`, 'g'))) out.push({ color: colour(m[1]), sq: m[2], type: PIECE[m[3]], words: m[0] });
  for (const m of text.matchAll(new RegExp(`(?:\\b(White|Black)'s\\s+)?\\b(${KINDS})s? on (?:the )?([a-h][1-8])\\b(?:(?:,| and) ([a-h][1-8])\\b)?`, 'g'))) for (const sq of [m[3], m[4]]) if (sq) out.push({ color: colour(m[1]), sq, type: PIECE[m[2]], words: m[0] });
  return out;
}
const stands = (fen, n) => { const p = new Chess(fen).get(n.sq); return !!p && p.type === n.type && (!n.color || p.color === n.color); };
// A note speaks of the position after its move. It may also name the moved piece by the square it left, the piece it took, a piece
// as it stands in a line one of its facts plays out, or one it says "was gone". An intro or outro tells the whole game: the piece
// must have stood on that square at some point of it.
const lineFens = (f, fen) => {
  if (f[0] === 'before') return [];
  if (f[0] !== 'line' && f[0] !== 'pass') return [];
  const c = new Chess(fen), out = [];
  if (f[0] === 'pass') c.move('--');
  for (const s of f[1].split(' ')) { c.move(s); out.push(c.fen()); }
  return out;
};
function misnamed(game) {
  const out = [], c = new Chess(), ever = [c.fen()];
  for (const s of game.san) { c.move(s); ever.push(c.fen()); }
  for (const m of game.moments) {
    const pos = positions(game, m.ply), mv = new Chess(pos.before).move(game.san[m.ply]);
    const taken = mv.captured && (mv.flags.includes('e') ? mv.to[0] + mv.from[1] : mv.to);
    const later = (m.facts || []).flatMap(f => lineFens(f, pos.after));
    for (const n of namedPieces(m.note)) {
      const ok = [pos.after, ...later].some(f => stands(f, n)) || ((n.sq === mv.from || n.sq === taken) && stands(pos.before, n))
        || (m.note.includes(`${n.words} was gone`) && ever.some(f => stands(f, n)));
      if (!ok) out.push(`ply ${m.ply} ${m.san}: says "${n.words}", no such piece on ${n.sq}`);
    }
  }
  for (const [name, text] of [['intro', game.intro], ['outro', game.outro]]) for (const n of namedPieces(text || '')) if (!ever.some(f => stands(f, n))) out.push(`${name}: says "${n.words}", never on ${n.sq}`);
  return out;
}

export function wordFaults(game) {
  const who = `${game.w}-${game.b}`, qs = game.moments;
  const out = misnamed(game).map(t => `${who} ${t}`);
  if (game.intro) out.push(...spoils(game, game.intro, qs[0].ply - 1, qs).map(t => `${who} intro: ${t}`));
  qs.forEach((m, i) => out.push(...[...spoils(game, m.note, m.ply, qs.slice(i + 1)), ...unshown(game, m)].map(t => `${who} ply ${m.ply} ${m.san}: ${t}`)));
  return out;
}
