// A game played on a board, typed in move by move (docs/specs/2027-01-01-first-run.md, over the board): both sides' moves on one board,
// Take back for a slip, and "Review this game" from 10 moves each. No engine on screen while he types. The moves are kept on this device
// until the game is handed to the review.
import { Chess } from '../lib/chess.js';
import { canReview } from './otb.js';

const KEY = 'ctAddGame';
const START = new Chess().fen();
// the moves kept, as far as they are legal
export function keptMoves(raw) {
  const c = new Chess(), out = [];
  for (const u of String(raw || '').split(' ').filter(Boolean)) { try { c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch (e) { break; } out.push(u); }
  return out;
}
const chessOf = ucis => { const c = new Chess(); for (const u of ucis) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); return c; };
export const moveText = ucis => chessOf(ucis).history().map((s, i) => (i % 2 ? s : `${i / 2 + 1}. ${s}`)).join(' ');
// what the line above the board says
export function say(ucis) {
  const c = chessOf(ucis);
  if (c.isCheckmate()) return canReview(START, ucis) ? 'Checkmate.' : 'Checkmate. A game under 10 moves each cannot be reviewed.';
  return c.turn() === 'w' ? "White's move." : "Black's move.";
}
const read = () => { try { return localStorage.getItem(KEY); } catch (e) { return ''; } };
const write = v => { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch (e) { /* no storage */ } };
export const forget = () => write('');

// o: { view, bar (the top bar's HTML), Board, sfx, review(ucis) } -> the board, for the app to put away
export function mountAddGame({ view, bar, Board, sfx, review }) {
  let moves = keptMoves(read());
  view.innerHTML = `${bar}<div class="boardwrap"><div class="board" id="b"></div></div>
    <section class="panel" data-page="addgame"><p class="prompt" id="ag-say" role="status"></p><p>Play both sides' moves, from the first one.</p>
      <p class="ag-moves" id="ag-moves" data-notr dir="ltr"></p><p class="note" id="ag-need">The review opens from 10 moves each.</p></section>
    <div class="actions"><button type="button" class="alt" id="ag-back">Take back</button><button type="button" id="ag-go" data-key="enter">Review this game</button></div>`;
  const $ = s => view.querySelector(s);
  let board = null;
  const draw = () => {
    write(moves.join(' '));
    $('#ag-say').textContent = say(moves);
    $('#ag-moves').textContent = moveText(moves);
    $('#ag-back').disabled = !moves.length;
    $('#ag-go').disabled = !canReview(START, moves);
    $('#ag-need').hidden = canReview(START, moves);
  };
  board = new Board($('#b'), { fen: chessOf(moves).fen(), orientation: 'w', onMove: uci => { sfx.move(); moves.push(uci); draw(); }, noFlip: true });
  if (moves.length) board.lastMove(moves[moves.length - 1]);
  board.enable(null);
  $('#ag-back').onclick = () => { moves.pop(); board.set(chessOf(moves).fen()).then(() => board.lastMove(moves[moves.length - 1] || null)); draw(); };
  $('#ag-go').onclick = () => review(moves.slice());
  draw();
  return board;
}
