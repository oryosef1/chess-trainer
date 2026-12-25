// Set up a position: the logic of the set-up screen (js/setupview.js) and of its paste field. Pure: no DOM, no store.
// The board is a map of squares to pieces ({ e1: 'wk', e8: 'bk' }, the board's own piece names); a state is
// { pieces, turn, castling, ep, half, full }, the six fields of a FEN.
import { Chess } from '../lib/chess.js';

export const START_FEN = new Chess().fen();
const FILES = 'abcdefgh';
const PLACE = /^[pnbrqkPNBRQK1-8]+(\/[pnbrqkPNBRQK1-8]+){7}$/;

// the first FEN field -> pieces, or null when it is not eight ranks of eight squares
export function piecesOf(placement) {
  if (!PLACE.test(placement)) return null;
  const pieces = {};
  for (const [i, row] of placement.split('/').entries()) {
    let f = 0;
    for (const ch of row) {
      if (ch >= '1' && ch <= '8') { f += +ch; continue; }
      if (f > 7) return null;
      pieces[FILES[f++] + (8 - i)] = (ch === ch.toUpperCase() ? 'w' : 'b') + ch.toLowerCase();
    }
    if (f !== 8) return null;
  }
  return pieces;
}
export function placementOf(pieces) {
  const rows = [];
  for (let r = 8; r >= 1; r--) {
    let row = '', gap = 0;
    for (const f of FILES) {
      const p = pieces[f + r];
      if (!p) { gap++; continue; }
      row += (gap || '') + (p[0] === 'w' ? p[1].toUpperCase() : p[1]); gap = 0;
    }
    rows.push(row + (gap || ''));
  }
  return rows.join('/');
}
// the castling rights the pieces allow: a king and a rook on their starting squares
export function castlingOf(pieces) {
  const at = (sq, p) => pieces[sq] === p;
  const s = (at('e1', 'wk') && at('h1', 'wr') ? 'K' : '') + (at('e1', 'wk') && at('a1', 'wr') ? 'Q' : '') +
    (at('e8', 'bk') && at('h8', 'br') ? 'k' : '') + (at('e8', 'bk') && at('a8', 'br') ? 'q' : '');
  return s || '-';
}
// an en passant square is kept only when a pawn could just have passed it
function epOf(pieces, turn, ep) {
  if (!/^[a-h][36]$/.test(ep)) return '-';
  const f = ep[0], white = turn === 'w'; // White to move: Black's pawn passed f6 and stands on f5
  if (ep[1] !== (white ? '6' : '3')) return '-';
  return pieces[f + (white ? 5 : 4)] === (white ? 'bp' : 'wp') && !pieces[ep] && !pieces[f + (white ? 7 : 2)] ? ep : '-';
}
export const fenOf = ({ pieces, turn = 'w', castling = castlingOf(pieces), ep = '-', half = 0, full = 1 }) => `${placementOf(pieces)} ${turn} ${castling} ${ep} ${half} ${full}`;

// A FEN, whole or short (the pieces alone, or the pieces and the side to move...) -> a state, or null. What is missing is filled in: White to
// move, the castling the pieces allow, no en passant, move 1. Castling and en passant that the pieces do not allow are dropped.
export function readFen(text) {
  const x = String(text || '').trim().replace(/^fen\s*[:=]\s*/i, '').replace(/^["'`]+|["'`]+$/g, '').split(/[\s_]+/);
  if (x.length > 6) return null;
  const [placement, turn = 'w', castling = null, ep = '-', half = '0', full = '1'] = x;
  const pieces = piecesOf(placement || '');
  if (!pieces || !/^[wb]$/.test(turn) || (castling != null && !/^(-|[KQkq]{1,4})$/.test(castling)) || !/^(-|[a-h][36])$/.test(ep) || !/^\d+$/.test(half) || !/^\d+$/.test(full)) return null;
  const can = castlingOf(pieces);
  const kept = castling == null ? can : ['K', 'Q', 'k', 'q'].filter(c => castling.includes(c) && can.includes(c)).join('') || '-';
  return { pieces, turn, castling: kept, ep: epOf(pieces, turn, ep), half: +half, full: +full || 1 };
}
export const completeFen = text => { const s = readFen(text); return s ? fenOf(s) : null; };

// Why a position cannot be analysed: one plain sentence, or null when it can.
export function problemOf({ pieces, turn }) {
  const all = Object.entries(pieces), count = p => all.filter(([, x]) => x === p).length;
  for (const [c, name] of [['w', 'White'], ['b', 'Black']]) {
    const kings = count(c + 'k');
    if (!kings) return `${name} has no king.`;
    if (kings > 1) return `${name} has more than one king.`;
  }
  if (all.some(([sq, p]) => p[1] === 'p' && (sq[1] === '1' || sq[1] === '8'))) return 'A pawn can\'t stand on the first or last rank.';
  for (const [c, name] of [['w', 'White'], ['b', 'Black']]) {
    if (all.filter(([, p]) => p[0] === c).length > 16) return `${name} has more than 16 pieces.`;
    if (count(c + 'p') > 8) return `${name} has more than 8 pawns.`;
  }
  const king = c => all.find(([, p]) => p === c + 'k')[0];
  const [a, b] = [king('w'), king('b')];
  if (Math.abs(a.charCodeAt(0) - b.charCodeAt(0)) <= 1 && Math.abs(a[1] - b[1]) <= 1) return 'The two kings can\'t stand next to each other.';
  let c; try { c = new Chess(fenOf({ pieces, turn, castling: '-' })); } catch (e) { return 'This position can\'t happen in a game.'; }
  const inCheck = side => c.isAttacked(king(side), side === 'w' ? 'b' : 'w');
  const other = turn === 'w' ? 'b' : 'w';
  if (inCheck(other)) {
    if (inCheck(turn)) return 'Both kings are in check, which can\'t happen.';
    return other === 'w' ? 'White is in check, so it can\'t be Black\'s move.' : 'Black is in check, so it can\'t be White\'s move.';
  }
  return null;
}

/* ----- a pasted game (PGN): the main line and its side lines ----- */
// the movetext alone: headers, comments, NAGs and move numbers gone, every result written "*"
const movetext = s => s.replace(/\[\s*\w+\s+"(?:[^"\\]|\\.)*"\s*\]/g, ' ').replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ').replace(/^%.*$/gm, ' ')
  .replace(/\$\d+/g, ' ').replace(/\b0-0-0\b/g, 'O-O-O').replace(/\b0-0\b/g, 'O-O').replace(/(1-0|0-1|1\/2-1\/2|\*)/g, ' * ').replace(/\d+\s*\.+|…/g, ' ');
const NOT_A_MOVE = /^([!?+=\-.#/±∓⩲⩱∞□<>]+|e\.p\.|N|TN)$/;
// where the movetext starts: the FEN header's position (null when it cannot be), else the first position
function startOf(s) {
  const header = /\[\s*FEN\s+"([^"]*)"\s*\]/i.exec(s);
  const start = header ? completeFen(header[1]) : START_FEN;
  return !start || problemOf(readFen(start)) ? null : { start, header: !!header };
}
// The first move of the main line that cannot be played, as "14...Nxd5", or null (also when what stops the text does not look like a move).
// Only the first game of the text is read.
export function badMove(text) {
  const s = String(text || ''), from = startOf(s);
  if (!from) return null;
  const c = new Chess(from.start);
  let depth = 0;
  for (const t of movetext(s).match(/\(|\)|[^\s()]+/g) || []) {
    if (t === '(') depth++; else if (t === ')') depth = Math.max(0, depth - 1);
    else if (t === '*' && !depth) return null;
    else if (!depth && t !== '*' && !NOT_A_MOVE.test(t)) {
      const at = `${c.moveNumber()}${c.turn() === 'w' ? '.' : '...'}`;
      try { c.move(t); } catch (e) {
        const move = t.replace(/[!?]+$/, '');
        return /^([KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](=?[QRBNqrbn])?|O-O(-O)?)[+#]?$/.test(move) ? at + move : null;
      }
    }
  }
  return null;
}

// -> { start: fen, end: fen (after the main line), moves: [uci], vars: [{ at, moves: [{ uci, san, fen, over }] }] }, or null when it is not a game.
// A side line is kept as the analysis board keeps one (js/rvlines.js): from main ply `at`, one level (a line inside a line is kept as a second
// line that carries the moves before it). A side line is cut at a move that cannot be played; an impossible main line makes the whole paste invalid.
export function readPgn(text) {
  let s = String(text || '');
  const from = startOf(s);
  if (!from) return null;
  const { start, header } = from;
  s = movetext(s).replace(/\*/g, ' ');
  const main = { moves: [], dead: false }, sides = [], stack = [];
  let line = main;
  for (const t of s.match(/\(|\)|[^\s()]+/g) || []) {
    if (t === '(') { stack.push(line); line = { moves: line.moves.slice(0, -1), dead: line.dead || !line.moves.length }; sides.push(line); continue; }
    if (t === ')') { if (stack.length) line = stack.pop(); continue; }
    if (NOT_A_MOVE.test(t) || line.dead) continue;
    const c = new Chess(line.moves.length ? line.moves[line.moves.length - 1].fen : start);
    let m; try { m = c.move(t); } catch (e) { if (line === main) return null; line.dead = true; continue; }
    line.moves.push({ uci: m.lan, san: m.san, fen: c.fen(), over: c.isGameOver() });
  }
  const moves = main.moves.map(m => m.uci);
  if (!moves.length) return header ? { start, end: start, moves, vars: [] } : null;
  const vars = [];
  for (const side of sides) {
    let at = 0; while (at < moves.length && at < side.moves.length && side.moves[at].uci === moves[at]) at++;
    addVar(vars, { at, moves: side.moves.slice(at) });
  }
  return { start, end: main.moves[main.moves.length - 1].fen, moves, vars };
}
// is line a the beginning of line b?
const begins = (a, b) => a.length <= b.length && a.every((m, i) => m.uci === b[i].uci);
// a side line into a list, unless the list has it already (a longer line takes a shorter one's place)
function addVar(list, v) {
  if (!v.moves.length || list.some(x => x.at === v.at && begins(v.moves, x.moves))) return null;
  const i = list.findIndex(x => x.at === v.at && begins(x.moves, v.moves));
  if (i >= 0) { list[i].moves = v.moves; return list[i]; }
  list.push(v); return v;
}
// the pasted side lines into the analysis board's kept lines of this game (rec: { vars: [{ id, at, moves }], seq }); his own lines stay
export function seedVars(rec, vars) {
  for (const v of vars) { const n = addVar(rec.vars, { at: v.at, moves: v.moves.map(m => ({ ...m })) }); if (n && n.id == null) n.id = ++rec.seq; }
}

// The paste field: a FEN (whole or short) or a game. -> { kind: 'fen', state } | { kind: 'pgn', start, end, moves, vars } | null
export function readPaste(text) {
  const t = String(text || '').trim();
  if (!t) return null;
  const state = readFen(t);
  if (state) return { kind: 'fen', state };
  const g = readPgn(t);
  return g ? { kind: 'pgn', ...g } : null;
}
