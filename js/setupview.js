// The set-up screen of the analysis board (logic: js/setup.js): the board, a row of white and a row of black pieces under it, whose move, a
// paste field and one button, Analyse. It covers the analysis page (root: #view, or "Analyze from here") and has its own history entry: every
// way out goes through Back, so the phone's Back returns to the board he left.
import { Board } from './board.js';
import { START_FEN, readFen, fenOf, placementOf, castlingOf, problemOf, readPaste, badMove } from './setup.js';
import { trNow } from './i18n.js';
import { photoSheet } from './photoview.js';
import { rotate180, turned } from './photosquares.js';

const NOT_VALID = 'That isn\'t a valid position or game.';
const NONCE = Math.random().toString(36).slice(2);
let seq = 0, live = null, skip = false;
// (capture: before the app's own popstate listeners, which would take the step back for a page change)
if (typeof window !== 'undefined') window.addEventListener('popstate', e => { // (the tests load this module without a window)
  if (skip) { skip = false; e.stopImmediatePropagation(); return; }
  const st = history.state || {};
  if (live && st.setup === live.token) { // the photo sheet has its own entry: Back closes it and nothing else
    if (live.sheet && !st.sheet) { e.stopImmediatePropagation(); live.sheet.hide(); live.sheet = null; live.closing = false; return; }
    if (!live.sheet && st.sheet) { e.stopImmediatePropagation(); skip = true; history.back(); return; } // Forward into a sheet already closed
  }
  if (live) {
    const s = live;
    s.drop();
    if (location.href === s.href && (st.d || 0) === s.base && !st.setup) { e.stopImmediatePropagation(); if (s.after) s.after(); } // back on the analysis board
  } else if (st.setup) { e.stopImmediatePropagation(); skip = true; history.back(); } // Forward into a set-up screen already closed: nothing happens
}, true);

const PIECES = ['k', 'q', 'r', 'b', 'n', 'p'];
const NAMES = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };
const ERASER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15.5 13.5 6a2 2 0 0 1 2.8 0l3.7 3.7a2 2 0 0 1 0 2.8L12.5 20H8.5L4 15.5ZM9 10.5l6.5 6.5M12 20h8"/></svg>';

// o: { fen, orientation, games (the list rows' html, buttons with data-rv), onAnalyse({ fen, orientation, pgn, same }), onGame(rid) }
// -> a function that takes the screen away with no step in history (its page is being left)
export function openSetup(root, o) {
  if (live) return live.drop;
  const tb = window.__tb, y = window.scrollY, first = fenOf(readFen(o.fen) || readFen(START_FEN));
  let state = readFen(first), pgn = null, invalid = false, said = '', tool = null, from = null, drag = null, fresh = false; // fresh: he asked for the start position: a new board, whatever was on it
  let unsure = new Set(), photo = false; // a board read from a photo: the squares the reader was not sure of, until he touches them
  const el = document.createElement('section'); el.className = 'su';
  el.innerHTML = `<header class="topbar su-top"><button type="button" class="x" data-esc aria-label="${trNow('Back')}"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><div class="tt"><b>Set up a position</b></div></header>
    <div class="su-bw"><div class="board su-board"></div></div>
    <div class="su-side">
      <div class="su-pal" dir="ltr"></div>
      <div class="chips su-turn" role="group"><button type="button" data-turn="w">White to move</button><button type="button" data-turn="b">Black to move</button></div>
      <div class="su-tools"><button type="button" class="alt" id="suclear">Clear</button><button type="button" class="alt" id="pstart">Start position</button><button type="button" class="alt" id="suflip">Flip</button></div>
      <div class="su-photo" hidden><button type="button" class="alt" id="surot">Rotate the pieces</button><button type="button" class="alt" id="sucorners">Fix the corners</button></div>
      <textarea id="pfen" rows="2" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>
      <div class="su-more">${o.games ? '<button type="button" class="ghost" id="sugames" aria-expanded="false">Open one of my games</button>' : ''}<button type="button" class="ghost" id="suphoto">From a photo</button><button type="button" class="ghost" id="pcopy">Copy position</button></div>
      ${o.games ? `<div class="list su-games" hidden>${o.games}</div>` : ''}
    </div>
    <div class="su-bar"><p class="msg" id="pmsg" role="status"></p><button type="button" id="pset" data-key="enter">Analyse</button></div>`;
  root.classList.add('su-on'); root.appendChild(el);
  const $ = q => el.querySelector(q), paste = $('#pfen'), boardEl = $('.su-board'), pal = $('.su-pal');
  paste.placeholder = trNow('Paste a position (FEN) or a game (PGN)'); paste.setAttribute('aria-label', paste.placeholder);
  const board = new Board(boardEl, { fen: START_FEN, orientation: o.orientation, noFlip: true });
  window.__tb = tb; // (the tests read the analysis board's position there; this screen's is in data-fen)
  const piece = p => `<svg viewBox="0 0 40 40" aria-hidden="true"><use href="${board.cb.view.pieceHref(p)}"/></svg>`;
  const button = p => `<button type="button" class="su-p" data-p="${p}" aria-pressed="false" aria-label="${trNow(`${p[0] === 'w' ? 'White' : 'Black'} ${NAMES[p[1]]}`)}">${piece(p)}</button>`;
  pal.innerHTML = ['w', 'b'].map(c => PIECES.map(p => button(c + p)).join('')).join('') + `<button type="button" class="su-p su-x" data-p="x" aria-pressed="false" aria-label="${trNow('Eraser')}">${ERASER}</button>`;
  if (board.art.s) pal.style.setProperty('--su-sq', board.art.s.light); // the pieces stand on the set's own light square

  const paint = () => {
    board.cb.setPosition(placementOf(state.pieces), false);
    board.clearMarks('sel'); if (from) board.mark(from, 'sel');
    board.clearMarks('unsure'); for (const sq of unsure) board.mark(sq, 'unsure');
    el.dataset.unsure = [...unsure].sort().join(' ');
    el.classList.toggle('su-has-photo', photo); $('.su-photo').hidden = !photo;
    el.dataset.fen = fenOf(state);
    for (const b of pal.querySelectorAll('[data-p]')) b.setAttribute('aria-pressed', String(tool === b.dataset.p));
    for (const b of el.querySelectorAll('[data-turn]')) b.setAttribute('aria-pressed', String(state.turn === b.dataset.turn));
    const broken = invalid ? badMove(paste.value) : null; // (a game with a move that cannot be played says which)
    const bad = broken ? `Move ${broken} cannot be played there.` : invalid ? NOT_VALID : problemOf(state);
    const note = bad || said || (unsure.size ? 'Check the marked squares.' : '') || (pgn ? (pgn.vars.length ? 'A game with side lines: it opens at its last move.' : 'A game: it opens at its last move.') : '');
    const msg = $('#pmsg'); msg.textContent = note; msg.className = 'msg' + (bad ? ' bad' : '');
    $('#pset').disabled = !!bad;
  };
  // he changed the position by hand: what was pasted no longer describes the board
  const change = next => { state = next; fresh = false; pgn = null; invalid = false; said = ''; paste.value = ''; paste.dir = ''; paint(); };
  const setPieces = pieces => change({ pieces, turn: state.turn, castling: castlingOf(pieces), ep: '-', half: 0, full: 1 });
  const move = (a, b) => { const p = { ...state.pieces }, x = p[a]; delete p[a]; if (b) p[b] = x; from = null; setPieces(p); };
  const forget = () => { unsure = new Set(); photo = false; }; // another board altogether
  const tapSquare = sq => {
    const p = { ...state.pieces };
    unsure.delete(sq);
    if (tool === 'x') { if (!p[sq]) return; delete p[sq]; setPieces(p); return; }
    if (tool) { if (p[sq] === tool) delete p[sq]; else p[sq] = tool; setPieces(p); return; }
    // nothing picked under the board: a piece on the board, then the square it goes to
    if (from && from !== sq) return move(from, sq);
    from = from ? null : p[sq] ? sq : null; paint();
  };
  const pick = p => { tool = tool === p ? null : p; from = null; said = ''; paint(); };

  const squareAt = (x, y2) => {
    const svg = boardEl.querySelector('svg'); if (!svg) return null;
    const r = svg.getBoundingClientRect();
    let f = Math.floor((x - r.left) / (r.width / 8)), k = 7 - Math.floor((y2 - r.top) / (r.height / 8));
    if (f < 0 || f > 7 || k < 0 || k > 7) return null;
    if (board.orient === 'b') { f = 7 - f; k = 7 - k; }
    return 'abcdefgh'[f] + (k + 1);
  };
  // a finger or the mouse: a tap, or a piece dragged (from the rows onto the board, on the board, off it)
  const endDrag = () => { if (drag && drag.ghost) drag.ghost.remove(); drag = null; };
  const down = (e, start) => { if (e.button || drag) return; e.preventDefault(); drag = { ...start, id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, ghost: null }; try { e.target.setPointerCapture(e.pointerId); } catch (err) { /* no capture */ } };
  boardEl.addEventListener('pointerdown', e => { const sq = squareAt(e.clientX, e.clientY); if (sq) down(e, { sq, p: state.pieces[sq] || null }); });
  pal.addEventListener('pointerdown', e => { const b = e.target.closest('[data-p]'); if (b) down(e, { sq: null, p: b.dataset.p }); });
  el.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
    drag.moved = true;
    if (!drag.p || drag.p === 'x') return;
    if (!drag.ghost) {
      const g = drag.ghost = document.createElement('div'); g.className = 'su-ghost'; g.innerHTML = piece(drag.p);
      const s = boardEl.clientWidth / 8 * 1.3; g.style.width = g.style.height = s + 'px'; el.appendChild(g);
    }
    drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px';
  });
  el.addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; endDrag();
    if (!d.moved) { if (d.sq) tapSquare(d.sq); else pick(d.p); return; }
    if (!d.p || d.p === 'x') return;
    const to = squareAt(e.clientX, e.clientY);
    unsure.delete(d.sq); unsure.delete(to);
    if (d.sq) { if (to !== d.sq) move(d.sq, to); return; } // (off the board: it is taken off)
    if (to) { from = null; setPieces({ ...state.pieces, [to]: d.p }); }
  });
  el.addEventListener('pointercancel', endDrag);
  pal.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b && !e.detail) pick(b.dataset.p); }); // (a key press: a finger's tap came as pointer events)

  paste.oninput = () => {
    const text = paste.value.trim(), x = readPaste(text);
    paste.dir = paste.value ? 'ltr' : ''; said = ''; from = null; tool = null;
    invalid = !!text && !x; pgn = null; fresh = false;
    if (x) forget();
    if (x && x.kind === 'fen') state = x.state;
    else if (x) { state = readFen(x.end); if (x.moves.length) pgn = x; }
    paint();
  };

  const s = { href: location.href, base: (history.state && history.state.d) || 0, after: null, drop: null, token: NONCE + ':' + (++seq), sheet: null };
  const token = s.token;
  // a picture of a board (js/photoview.js): what is read goes on the board, seen from the side the picture was
  const sheet = photoSheet(el, {
    onOpen: () => { s.sheet = sheet; try { history.pushState({ ...history.state, sheet: true }, '', location.href); } catch (e) { /* not allowed here */ } },
    onClose: () => {
      if (!s.sheet) return;
      if (history.state && history.state.sheet) { if (!s.closing) { s.closing = true; history.back(); } return; } // (once: Esc pressed twice)
      s.sheet = null; sheet.hide();
    },
    onRead: async r => {
      tool = null; from = null; said = '';
      unsure = new Set(r.unsure); photo = true;
      setPieces(r.pieces);
      if ((r.blackBottom ? 'b' : 'w') !== board.orient) await board.flip();
      paint(); window.scrollTo(0, 0);
    },
  });
  s.drop = () => {
    if (live !== s) return;
    live = null; endDrag(); sheet.destroy(); board.destroy(); el.remove(); root.classList.remove('su-on'); window.__tb = tb; window.scrollTo(0, y);
  };
  // every way out: one step back in history, then what was asked for
  const leave = after => {
    s.after = after || null;
    if (history.state && history.state.setup === token) return history.back();
    s.drop(); if (after) after();
  };
  live = s;
  try { history.pushState({ ...history.state, setup: token, d: s.base + 1 }, '', location.href); } catch (e) { /* not allowed here */ }

  $('.su-top .x').onclick = e => { e.stopPropagation(); leave(); }; // (not the app's own top-bar back)
  for (const b of el.querySelectorAll('[data-turn]')) b.onclick = () => { if (state.turn !== b.dataset.turn) change({ ...state, turn: b.dataset.turn, ep: '-' }); };
  $('#suclear').onclick = () => { from = null; forget(); setPieces({}); };
  $('#pstart').onclick = () => { from = null; forget(); change(readFen(START_FEN)); fresh = true; };
  $('#suphoto').onclick = () => sheet.open();
  $('#sucorners').onclick = () => sheet.again();
  // the picture was taken from the other side than it was read as: every piece turns half a circle (Flip only turns the view)
  $('#surot').onclick = () => { from = null; unsure = new Set([...unsure].map(turned)); setPieces(rotate180(state.pieces)); };
  $('#suflip').onclick = async () => { await board.flip(); paint(); };
  $('#pcopy').onclick = async () => { const fen = fenOf(state); try { await navigator.clipboard.writeText(fen); said = 'Copied.'; } catch (e) { said = fen; } paint(); };
  if (o.games) {
    const list = $('.su-games'), open = $('#sugames');
    open.onclick = () => { list.hidden = !list.hidden; open.setAttribute('aria-expanded', String(!list.hidden)); if (!list.hidden) open.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
    list.onclick = e => { const b = e.target.closest('[data-rv]'); if (b) leave(() => o.onGame(b.dataset.rv)); };
  }
  $('#pset').onclick = () => {
    const fen = fenOf(state), r = { fen, orientation: board.orient, pgn, same: !pgn && !fresh && fen === first };
    leave(() => o.onAnalyse(r));
  };
  paint(); window.scrollTo(0, 0);
  return s.drop;
}
