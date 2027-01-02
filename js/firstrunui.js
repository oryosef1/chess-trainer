// The first game (docs/specs/2027-01-01-first-run.md step 3): what is happening with his games, puzzles at his level while the newest one is
// read, and one main button to its review when it is ready. js/app.js says what the state is; nothing here keeps a score or a history.
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// over the puzzle: something to do while the game is read; once it is ready, the puzzle in hand is only his to finish
export const puzzleHead = kind => (kind === 'ready' ? 'Or finish this puzzle' : 'While you wait: a puzzle');

const pageHtml = () => `<div class="t2" data-page="first"><div class="t2head"><h1>Your first game</h1></div>
  <div class="t2one"><section class="t2card fr-state" id="fr-state" role="status"></section>
    <section id="fr-pz" hidden><p class="fr-h"><b id="fr-h">${puzzleHead('getting')}</b></p><p id="fr-task"></p><div dir="ltr"><div class="board" id="fr-b"></div></div><p class="msg" id="fr-msg" role="status"></p></section>
    <div class="t2act" id="fr-act"></div></div></div>`;

// s: { kind: 'getting' | 'analysing' | 'ready' | 'short' | 'none' | 'failed', site, names, move, of, pct, error }
export function stateHtml(s) {
  if (s.kind === 'ready') return '<h2>Your last game is ready</h2><p>Find where it turned, one move at a time.</p>';
  if (s.kind === 'short') return '<h2>Nothing to review yet</h2><p>Your newest games are very short.</p>';
  if (s.kind === 'none') return `<h2>No games yet</h2><p>No recent rapid or blitz games found under this name:</p><p><b data-notr dir="ltr">${esc(s.names)}</b></p><p>Bullet games are not used.</p>`;
  if (s.kind === 'failed') return `<h2>Your games could not be loaded.</h2><p>${esc(s.error)}</p>`;
  if (s.kind === 'getting') return `<h2>Getting your games from ${esc(s.site)}…</h2><div class="progress"><i style="width:4%"></i></div>`;
  return `<h2>Analysing your newest game</h2><div class="progress"><i style="width:${Math.max(4, s.pct || 0)}%"></i></div><p class="soft">${s.move ? `Move ${s.move} of ${s.of}` : ''}</p>`;
}
// the one main button and at most one quiet button of each state -> [[id, label] | null, [id, label] | null]
export const buttonsOf = kind => ({
  ready: [['fr-go', 'Review your last game'], null],
  short: [['fr-on', 'Continue'], null],
  none: [['fr-on', 'Continue'], ['fr-name', 'Change the name']],
  failed: [['fr-retry', 'Try again'], ['fr-today', 'Go to Today']],
}[kind] || [null, ['fr-today', 'Go to Today']]);
const actHtml = kind => { const [m, q] = buttonsOf(kind); return (m ? `<button type="button" class="t2main" id="${m[0]}" data-key="enter">${m[1]}</button>` : '') + (q ? `<button type="button" class="alt t2quiet" id="${q[0]}">${q[1]}</button>` : ''); };

// A puzzle of the wait: his moves are the line's odd ones; the first move of the file is the other side's.
// o: { el, Board, next() -> Promise<puzzle | null>, sfx, alive() }
export function puzzles({ el, Board, next, sfx, alive }) {
  let board = null, p = null, i = 1, timer = 0;
  const msg = (t, cls = '') => { const m = el.querySelector('#fr-msg'); m.className = 'msg ' + cls; m.textContent = t; };
  async function show() {
    p = await next(); if (!alive() || !p) return;
    el.hidden = false; msg('');
    if (board) board.destroy();
    const me = p.fen.split(' ')[1] === 'w' ? 'b' : 'w';
    board = new Board(el.querySelector('#fr-b'), { fen: p.fen, orientation: me, onMove });
    el.querySelector('#fr-task').textContent = `${me === 'w' ? 'White' : 'Black'} to move. Find the best move.`;
    await board.play(p.moves[0]); i = 1;
    if (alive()) board.enable(me);
  }
  function onMove(uci) {
    // (a mate in one has more than one answer in some positions: any mate is right)
    const right = uci === p.moves[i] || (i === p.moves.length - 1 && board.chess.isCheckmate());
    if (!right) {
      sfx.bad(); msg('Not this one. Try again.', 'bad'); board.disable();
      timer = setTimeout(() => { if (!alive()) return; const back = board.chess; back.undo(); board.set(back.fen()).then(() => board.enable(board.orient)); }, 700);
      return;
    }
    sfx.good();
    if (i + 1 >= p.moves.length) { msg('Right.', 'ok'); board.disable(); timer = setTimeout(show, 1200); return; }
    msg('Right. Go on.', 'ok');
    timer = setTimeout(async () => { await board.play(p.moves[i + 1]); i += 2; }, 400);
  }
  show();
  return () => { clearTimeout(timer); if (board) board.destroy(); board = null; };
}

// o: { view, state(), pz: { Board, next, sfx }, go(hash), review(), retry() }
export function mountFirst({ view, state, pz, go, review, retry }) {
  view.innerHTML = pageHtml();
  const page = view.querySelector('[data-page="first"]'), $ = s => page.querySelector(s);
  const alive = () => page.isConnected;
  const stop = puzzles({ el: $('#fr-pz'), alive, ...pz });
  let was = '', kind = '';
  const draw = () => {
    if (!alive()) { clearInterval(tick); stop(); return; }
    const s = state(), html = stateHtml(s);
    if (html !== was) { was = html; $('#fr-state').innerHTML = html; }
    if (s.kind !== kind) {
      kind = s.kind; $('#fr-act').innerHTML = actHtml(kind); $('#fr-h').textContent = puzzleHead(kind);
      const on = (id, f) => { const b = $('#' + id); if (b) b.onclick = f; };
      on('fr-go', review); on('fr-on', () => go('today')); on('fr-today', () => go('today')); on('fr-name', () => go('settings-games')); on('fr-retry', retry);
      // nothing to wait for: the puzzle steps aside
      $('#fr-pz').style.display = kind === 'none' || kind === 'failed' || kind === 'short' ? 'none' : ''; // (a puzzle in hand is not taken away when the game is ready)
    }
  };
  const tick = setInterval(draw, 400);
  draw();
}

// Somebody who plays over the board: how strong they are, when no rating was given, and one way to bring in a game.
// o: { view, ask, go(hash), pick(level) }
export const LEVELS = [[700, 'Under 1000'], [1250, '1000 to 1500'], [1750, '1500 to 2000'], [2100, 'Over 2000']];
export const boardStartHtml = ask => `<div class="t2" data-page="first"><div class="t2head"><h1>Over the board</h1></div><div class="t2one">
  ${ask ? `<section class="t2card"><h2>How strong are you?</h2><div class="chips fr-lv" role="group" aria-label="How strong are you?">${LEVELS.map(([v, t]) => `<button type="button" data-lv="${v}" aria-pressed="false">${t}</button>`).join('')}</div></section>` : ''}
  <p>Type in a game you played, move by move. The trainer shows where it turned.</p>
  <div class="t2act"><button type="button" class="t2main" id="fr-add" data-key="enter">Add a game you played</button><button type="button" class="alt t2quiet" id="fr-today">Not now</button></div></div></div>`;
export function mountBoardStart({ view, ask, go, pick }) {
  view.innerHTML = boardStartHtml(ask);
  const chips = view.querySelectorAll('.fr-lv button');
  for (const b of chips) b.onclick = () => { for (const o of chips) { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', o === b); } pick(Number(b.dataset.lv)); };
  view.querySelector('#fr-add').onclick = () => go('addgame');
  view.querySelector('#fr-today').onclick = () => go('today');
}
