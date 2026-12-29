// game.html: a game somebody shared, on a board, for anyone who has the link (js/gamelink.js reads it). It uses nobody's data and saves nothing.
// The buttons, the arrow keys and a tap on a move step through it. The names and the opening come from the link, so they only ever go in as text.
import { read } from './gamelink.js';
import { Board } from './board.js';
import { LICHESS } from './pgn.js';

const EN = { title: 'A chess game', first: 'Start', prev: 'Back', next: 'Forward', last: 'End', flip: 'Flip board', lichess: 'Analyze on Lichess', white: 'White', black: 'Black', coach: 'Coach', bot: 'Bot', moves: 'Moves',
  bad: 'This link does not open', badSub: 'Part of it is missing. Ask for the link again and open all of it.',
  brilliant: 'Brilliant', great: 'Great', best: 'Best', excellent: 'Excellent', good: 'Good', book: 'Book', forced: 'Forced', inaccuracy: 'Inaccuracy', mistake: 'Mistake', miss: 'Miss', blunder: 'Blunder' };
export const HE = { title: 'משחק שחמט', first: 'התחלה', prev: 'אחורה', next: 'קדימה', last: 'סוף', flip: 'הפוך לוח', lichess: 'נתח ב־Lichess', white: 'לבן', black: 'שחור', coach: 'מאמן', bot: 'בוט', moves: 'מסעים',
  bad: 'הקישור לא נפתח', badSub: 'חסר בו חלק. תבקש את הקישור שוב ותפתח את כולו.',
  brilliant: 'מבריק', great: 'נהדר', best: 'הכי טוב', excellent: 'מצוין', good: 'טוב', book: 'תיאוריה', forced: 'כפוי', inaccuracy: 'אי־דיוק', mistake: 'טעות', miss: 'החמצה', blunder: 'טעות גסה' };
// the app's own language where he uses the app, else the phone's
let lang = null; try { lang = localStorage.getItem('lang'); } catch (e) { /* no storage */ }
if (lang !== 'he' && lang !== 'en') lang = /^(he|iw)\b/i.test(navigator.language || '') ? 'he' : 'en';
const W = lang === 'he' ? HE : EN;
document.documentElement.lang = lang; document.documentElement.classList.toggle('rtl', lang === 'he');

const root = document.querySelector('#game');
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const but = (id, text, label, cls = 'alt') => { const b = el('button', cls, text); b.type = 'button'; b.id = id; if (label) b.setAttribute('aria-label', label); return b; };

let g = null, board = null, cur = 0, flip = false;
function open() {
  g = read((/[#&]g=([^&]*)/.exec(location.hash) || [])[1] || ''); if (board) board.destroy(); board = null; cur = 0; root.textContent = '';
  if (!g) { document.title = W.title; root.className = 'gbad'; root.append(el('h1', '', W.bad), el('p', 'soft', W.badSub)); return; }
  for (const k of ['white', 'black']) if (g[k] === 'Coach' || g[k] === 'Bot') g[k] = W[g[k].toLowerCase()]; // (a game against the coach or a bot, js/pgn.js botName)
  flip = g.flip; root.className = 'gview';
  document.title = g.white || g.black ? `${g.white || W.white} – ${g.black || W.black}` : W.title;
  const head = el('p', 'ghead note'), side = el('div', 'gside'), left = el('div', 'gboard'), nav = el('div', 'nav'), moves = el('div', 'gmoves'), foot = el('div', 'gfoot');
  if (g.opening) head.append(Object.assign(el('bdi', '', g.opening), { dir: 'ltr' })); if (g.opening && g.date) head.append(' · '); if (g.date) head.append(Object.assign(el('bdi', '', g.date), { dir: 'ltr' })); head.hidden = !g.opening && !g.date;
  nav.append(but('first', '|◀', W.first), but('prev', '◀', W.prev), but('nextm', '▶', W.next, ''), but('last', '▶|', W.last));
  moves.setAttribute('role', 'group'); moves.setAttribute('aria-label', W.moves);
  const f0 = g.fens[0].split(' '), off = f0[1] === 'b' ? 1 : 0, no0 = parseInt(f0[5], 10) || 1;
  g.san.forEach((san, i) => {
    const k = i + off; if (k % 2 === 0 || i === 0) moves.append(el('span', 'gno', `${no0 + Math.floor(k / 2)}.`)); if (i === 0 && off) moves.append(el('span', 'gskip', '…'));
    const b = but('', san, null, 'gmove'); b.removeAttribute('id'); b.dataset.p = i + 1; const l = g.labels && g.labels[i];
    if (l) { const m = el('i', 'glab'); m.dataset.label = l; b.append(m); b.setAttribute('aria-label', `${san}, ${W[l]}`); } moves.append(b);
  });
  const end = g.fens[g.fens.length - 1], pgn = g.startFen ? null : g.san.map((s, i) => (i % 2 ? s : `${i / 2 + 1}. ${s}`)).join(' ');
  const li = el('a', 'glink', W.lichess); li.id = 'li'; li.target = '_blank'; li.rel = 'noopener'; li.href = pgn ? `${LICHESS}/pgn/${encodeURIComponent(pgn)}` : `${LICHESS}/${end.replace(/ /g, '_')}`;
  foot.append(but('flip', W.flip), li);
  left.append(el('div', 'gwho'), el('div', 'board'), el('div', 'gwho')); side.append(nav, el('p', 'gsay'), moves, foot); side.prepend(head); root.append(left, side);
  draw();
}
const point = w => ({ '1-0': w ? '1' : '0', '0-1': w ? '0' : '1', '1/2-1/2': '½' }[g.result] || '');
function who(box, w) {
  box.textContent = ''; const name = el('bdi', 'gname', (w ? g.white : g.black) || (w ? W.white : W.black)), elo = w ? g.whiteElo : g.blackElo;
  box.append(el('i', `dot ${w ? 'w' : 'b'}`), name); if (elo) box.append(el('span', 'soft', elo));
  const p = point(w); if (p) box.append(el('b', `gpt${p === '1' ? ' won' : ''}`, p));
}
function draw() {
  if (board) board.destroy();
  const box = root.querySelector('.board'); box.textContent = ''; board = new Board(box, { fen: g.fens[cur], orientation: flip ? 'b' : 'w', noFlip: true });
  const [top, bottom] = root.querySelectorAll('.gwho'); who(top, flip); who(bottom, !flip); board.at = cur; if (cur) board.lastMove(g.uci[cur - 1]); show(cur);
}
// the board follows `cur`: one move at a time it slides, and fast taps or a held key jump straight to the newest position instead of playing every slide late
async function follow() {
  const b = board; if (b.moving) return; b.moving = true;
  while (b === board && b.at !== cur) { const to = cur, slide = b.at != null && Math.abs(to - b.at) === 1; b.at = to; const done = b.set(g.fens[to], slide); if (to) b.lastMove(g.uci[to - 1]); b.showCheck(); try { await done; } catch (e) { /* the board was closed */ } }
  b.moving = false;
}
function show(p) {
  cur = Math.max(0, Math.min(g.san.length, p)); follow();
  const q = s => root.querySelector(s); q('#first').disabled = q('#prev').disabled = cur === 0; q('#nextm').disabled = q('#last').disabled = cur === g.san.length;
  const list = q('.gmoves'), was = list.querySelector('.on'), on = list.querySelector(`[data-p="${cur}"]`); if (was) { was.classList.remove('on'); was.removeAttribute('aria-current'); }
  if (on) { on.classList.add('on'); on.setAttribute('aria-current', 'true'); list.scrollTop = on.offsetTop - list.offsetTop - list.clientHeight / 2 + on.offsetHeight / 2; } else list.scrollTop = 0; // (only the list moves, never the page)
  const say = q('.gsay'), l = cur && g.labels && g.labels[cur - 1]; say.textContent = ''; say.hidden = !g.labels;
  if (l) { const m = el('i', 'glab'); m.dataset.label = l; say.append(m, Object.assign(el('bdi', '', g.san[cur - 1]), { dir: 'ltr' }), ` ${W[l]}`); }
}
root.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !g) return;
  if (b.dataset.p) return show(+b.dataset.p);
  ({ first: () => show(0), prev: () => show(cur - 1), nextm: () => show(cur + 1), last: () => show(g.san.length), flip: () => { flip = !flip; draw(); } }[b.id] || (() => {}))();
});
window.addEventListener('keydown', e => {
  if (!g || e.ctrlKey || e.metaKey || e.altKey) return;
  const f = { ArrowLeft: () => show(cur - 1), ArrowRight: () => show(cur + 1), Home: () => show(0), End: () => show(g.san.length), f: () => { flip = !flip; draw(); } }[e.key]; if (f) { e.preventDefault(); f(); }
});
window.addEventListener('hashchange', open);
open();
window.__game = () => ({ cur, n: g && g.san.length, flip, fen: board && board.fen() }); // (the automated tests)
