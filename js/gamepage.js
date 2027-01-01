// game.html and view.html: a game somebody shared, on a board, for anyone who has the link (js/gamelink.js reads it). It uses nobody's data and
// saves nothing. The buttons, the arrow keys and a tap on a move step through it. The names and the opening come from the link, so they only ever
// go in as text. A link with the analysis (docs/specs/2027-01-01-shared-analysis.md) gets the review's pictures of it: how it ended, both
// accuracies, the graph, the label on the board, the eval, the better move and its line, what a bad move allows (js/sharetext.js), key moments,
// counts, clocks and the sharer's side lines. A plain link is the board and the moves.
import { Chess } from '../lib/chess.js';
import { read } from './gamelink.js';
import { Board } from './board.js';
import { LICHESS } from './pgn.js';
import { evShow, graphPoints, TABLE, LABEL_SYM, LABEL_COLOR } from './review.js';
import { clockAt, clockText } from './rvtime.js';
import { sentences, numbered } from './sharetext.js';
import { DESK_QUERY, deskScale } from './desk.js';

const EN = { title: 'A chess game', first: 'Start', prev: 'Back', next: 'Forward', last: 'End', flip: 'Flip board', lichess: 'Analyze on Lichess', white: 'White', black: 'Black', coach: 'Coach', bot: 'Bot', moves: 'Moves',
  bad: 'This link does not open', badSub: 'Part of it is missing. Ask for the link again and open all of it.',
  brilliant: 'Brilliant', great: 'Great', best: 'Best', excellent: 'Excellent', good: 'Good', book: 'Book', forced: 'Forced', inaccuracy: 'Inaccuracy', mistake: 'Mistake', miss: 'Miss', blunder: 'Blunder',
  whiteWon: 'White won', blackWon: 'Black won', draw: 'Draw', whiteMate: 'White won by checkmate', blackMate: 'Black won by checkmate', whiteResign: 'White won: Black resigned', blackResign: 'Black won: White resigned',
  whiteTime: 'White won on time', blackTime: 'Black won on time', whiteLeft: 'White won: Black left the game', blackLeft: 'Black won: White left the game', stalemate: 'Draw by stalemate', repetition: 'Draw by repetition',
  agreed: 'Draw by agreement', material: 'Draw: not enough material to mate', accuracy: 'Accuracy', nextKey: 'Next key moment', toStart: 'Back to the start', showLine: 'Show line', toGame: 'Back to the game',
  graph: 'Who is better, move by move. Tap to jump to a move.', counts: 'Move labels', sideLine: 'Another line tried here', day: 'A day a move', summary: 'The game', seeLine: 'Show what follows', betterLine: 'The better line', follows: 'What follows' };
export const HE = { title: 'משחק שחמט', first: 'התחלה', prev: 'אחורה', next: 'קדימה', last: 'סוף', flip: 'הפוך לוח', lichess: 'נתח ב־Lichess', white: 'לבן', black: 'שחור', coach: 'מאמן', bot: 'בוט', moves: 'מסעים',
  bad: 'הקישור לא נפתח', badSub: 'חסר בו חלק. תבקש את הקישור שוב ותפתח את כולו.',
  brilliant: 'מבריק', great: 'נהדר', best: 'הכי טוב', excellent: 'מצוין', good: 'טוב', book: 'תיאוריה', forced: 'כפוי', inaccuracy: 'אי־דיוק', mistake: 'טעות', miss: 'החמצה', blunder: 'טעות גסה',
  whiteWon: 'הלבן ניצח', blackWon: 'השחור ניצח', draw: 'תיקו', whiteMate: 'הלבן ניצח במט', blackMate: 'השחור ניצח במט', whiteResign: 'הלבן ניצח: השחור נכנע', blackResign: 'השחור ניצח: הלבן נכנע',
  whiteTime: 'הלבן ניצח על הזמן', blackTime: 'השחור ניצח על הזמן', whiteLeft: 'הלבן ניצח: השחור נטש', blackLeft: 'השחור ניצח: הלבן נטש', stalemate: 'תיקו בפט', repetition: 'תיקו בחזרה על מסעים',
  agreed: 'תיקו בהסכמה', material: 'תיקו: אין מספיק חומר למט', accuracy: 'דיוק', nextKey: 'הרגע הבא', toStart: 'חזרה להתחלה', showLine: 'הראה וריאנט', toGame: 'חזרה למשחק',
  graph: 'מי עדיף, מסע אחר מסע. תלחץ כדי לקפוץ למסע.', counts: 'תוויות המסעים', sideLine: 'וריאנט נוסף שנוסה כאן', day: 'יום למסע', summary: 'המשחק', seeLine: 'הראה מה קורה אחר כך', betterLine: 'הוריאנט העדיף', follows: 'ההמשך' };
// the app's own language where he uses the app, else the phone's
let lang = null; try { lang = localStorage.getItem('lang'); } catch (e) { /* no storage */ }
if (lang !== 'he' && lang !== 'en') lang = /^(he|iw)\b/i.test(navigator.language || '') ? 'he' : 'en';
const W = lang === 'he' ? HE : EN;
document.documentElement.lang = lang; document.documentElement.classList.toggle('rtl', lang === 'he');
// a computer's text grows with the height, as in the app
const desk = window.matchMedia(DESK_QUERY), scale = () => document.documentElement.style.setProperty('--desk-scale', desk.matches ? String(deskScale(innerHeight)) : '1');
scale(); window.addEventListener('resize', scale);
for (const [k, v] of Object.entries(LABEL_COLOR)) document.documentElement.style.setProperty(`--lb-${k}`, v); // (the app's colours of the labels)

const root = document.querySelector('#game');
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const ltr = (text, cls = '') => Object.assign(el('bdi', cls, text), { dir: 'ltr' });
const but = (id, text, label, cls = 'alt') => { const b = el('button', cls, text); b.type = 'button'; if (id) b.id = id; if (label) b.setAttribute('aria-label', label); return b; };
const mark = (label, cls = 'glab') => { const m = el('i', cls); m.dataset.label = label; return m; };
const $ = q => root.querySelector(q);

let g = null, board = null, cur = 0, flip = false;
// of a link with analysis: line (a better line, what follows, or a side line: { fens, sans, uci, k, ... }), the positions' evals, the graph
let A = null, line = null, ro = null;
function open() {
  g = read((/[#&]g=([^&]*)/.exec(location.hash) || [])[1] || ''); if (board) board.destroy(); board = null; if (ro) { ro.disconnect(); ro = null; } cur = 0; line = null; A = null; root.textContent = '';
  if (!g) { document.title = W.title; root.className = 'gbad'; root.append(el('h1', '', W.bad), el('p', 'soft', W.badSub)); return; }
  for (const k of ['white', 'black']) if (g[k] === 'Coach' || g[k] === 'Bot') g[k] = W[g[k].toLowerCase()]; // (a game against the coach or a bot, js/pgn.js botName)
  flip = g.flip;
  document.title = g.white || g.black ? `${g.white || W.white} – ${g.black || W.black}` : W.title;
  if (g.ana) return openAna();
  root.className = 'gview';
  const head = heading(), side = el('div', 'gside'), left = el('div', 'gboard');
  left.append(el('div', 'gwho'), el('div', 'board'), el('div', 'gwho')); side.append(navRow(''), el('p', 'gsay'), moveList(), footer()); side.prepend(head); root.append(left, side);
  draw();
}
// opening · date (and the time control of a link with analysis): each left to right, and each on one line
function heading() {
  const head = el('p', 'ghead note'), tc = g.ana && tcText(g.ana.tc);
  [g.opening && ltr(g.opening), tc, g.date && ltr(g.date, 'gdate')].filter(Boolean).forEach((x, i) => head.append(...(i ? [' · ', x] : [x])));
  head.hidden = !head.childNodes.length;
  return head;
}
const tcText = tc => { const m = /^(\d+)(?:\+(\d+))?$/.exec(tc || ''); return /^1\//.test(tc || '') ? W.day : m ? ltr(`${+m[1] < 60 ? `${m[1]}s` : Math.round(m[1] / 6) / 10}+${m[2] || 0}`, 'gdate') : ''; };
function navRow(next) {
  const nav = el('div', 'nav');
  nav.append(but('first', '|◀', W.first), but('prev', '◀', W.prev), but('nextm', '▶', W.next, next), but('last', '▶|', W.last));
  return nav;
}
const moveButton = (san, label, cls = 'gmove') => {
  const b = but('', san, null, cls);
  if (label) { b.append(mark(label)); b.setAttribute('aria-label', `${san}, ${W[label]}`); }
  return b;
};
// the moves as numbered pairs; a side line stands under the row of the move it leaves
function moveList() {
  const moves = el('div', 'gmoves'); moves.setAttribute('role', 'group'); moves.setAttribute('aria-label', W.moves);
  const f0 = g.fens[0].split(' '), off = f0[1] === 'b' ? 1 : 0, no0 = parseInt(f0[5], 10) || 1, vars = (g.ana && g.ana.vars) || [], N = g.san.length;
  g.san.forEach((san, i) => {
    const k = i + off; if (k % 2 === 0 || i === 0) moves.append(el('span', 'gno', `${no0 + Math.floor(k / 2)}.`)); if (i === 0 && off) moves.append(el('span', 'gskip', '…'));
    const b = moveButton(san, g.labels && g.labels[i]); b.dataset.p = i + 1; moves.append(b);
    if (k % 2 === 1 || i === N - 1) { // the row is full
      const first = Math.max(0, i - (k % 2));
      vars.forEach((v, j) => { if ((v.at >= first && v.at <= i) || (i === N - 1 && v.at === N)) moves.append(sideRow(v, j)); });
    }
  });
  return moves;
}
function sideRow(v, j) {
  const row = el('div', 'gvar'); row.setAttribute('role', 'group'); row.setAttribute('aria-label', W.sideLine);
  row.append(el('span', 'gp', '('));
  v.moves.forEach((m, i) => {
    const no = numbered(i ? v.moves[i - 1].fen : g.fens[v.at], ''), b = moveButton(m.san, m.label, 'gvm'); b.dataset.v = j; b.dataset.k = i + 1;
    if (i === 0 || no.endsWith('.') && !no.endsWith('...')) b.prepend(el('span', 'gno', no));
    row.append(b);
  });
  row.append(el('span', 'gp', ')'));
  return row;
}
function footer() {
  const foot = el('div', 'gfoot'), end = g.fens[g.fens.length - 1], pgn = g.startFen ? null : g.san.map((s, i) => (i % 2 ? s : `${i / 2 + 1}. ${s}`)).join(' ');
  const li = el('a', 'glink', W.lichess); li.id = 'li'; li.target = '_blank'; li.rel = 'noopener'; li.href = pgn ? `${LICHESS}/pgn/${encodeURIComponent(pgn)}` : `${LICHESS}/${end.replace(/ /g, '_')}`;
  foot.append(but('flip', W.flip), li);
  return foot;
}
const point = w => ({ '1-0': w ? '1' : '0', '0-1': w ? '0' : '1', '1/2-1/2': '½' }[g.result] || '');
function who(box, w) {
  box.textContent = ''; const name = el('bdi', 'gname', (w ? g.white : g.black) || (w ? W.white : W.black)), elo = w ? g.whiteElo : g.blackElo;
  box.append(el('i', `dot ${w ? 'w' : 'b'}`), name); if (elo) box.append(el('span', 'soft', elo));
  const clk = g.ana && g.ana.clk ? clockAt({ clk: g.ana.clk, tc: g.ana.tc }, w ? 'w' : 'b', line ? line.base : cur) : null;
  const p = point(w); if (clk != null) box.append(ltr(clockText(clk), 'gclk')); if (p) box.append(el('b', `gpt${p === '1' ? ' won' : ''}`, p));
}
const names = () => { const [top, bottom] = root.querySelectorAll('.gwho'); who(top, flip); who(bottom, !flip); };
const newBoard = fen => { const box = $('.board'); box.textContent = ''; return new Board(box, { fen, orientation: flip ? 'b' : 'w', noFlip: true }); };

/* ---------- the plain game ---------- */
function draw() {
  if (board) board.destroy();
  board = newBoard(g.fens[cur]); names(); board.at = cur; if (cur) board.lastMove(g.uci[cur - 1]); show(cur);
}
// the board follows `cur`: one move at a time it slides, and fast taps or a held key jump straight to the newest position instead of playing every slide late
async function follow() {
  const b = board; if (b.moving) return; b.moving = true;
  while (b === board && b.at !== cur) { const to = cur, slide = b.at != null && Math.abs(to - b.at) === 1; b.at = to; const done = b.set(g.fens[to], slide); if (to) b.lastMove(g.uci[to - 1]); b.showCheck(); try { await done; } catch (e) { /* the board was closed */ } }
  b.moving = false;
}
function listAt(on) {
  const list = $('.gmoves'), was = list.querySelector('.on'); if (was) { was.classList.remove('on'); was.removeAttribute('aria-current'); }
  if (on) { on.classList.add('on'); on.setAttribute('aria-current', 'true'); list.scrollTop = on.offsetTop - list.offsetTop - list.clientHeight / 2 + on.offsetHeight / 2; } else list.scrollTop = 0; // (only the list moves, never the page)
  if (g.ana) $('.gside').scrollTop = 0; // (a computer's column: the move's card is what is read)
}
function show(p) {
  if (g.ana) return go(p);
  cur = Math.max(0, Math.min(g.san.length, p)); follow();
  $('#first').disabled = $('#prev').disabled = cur === 0; $('#nextm').disabled = $('#last').disabled = cur === g.san.length;
  listAt($(`.gmoves [data-p="${cur}"]`));
  const say = $('.gsay'), l = cur && g.labels && g.labels[cur - 1]; say.textContent = ''; say.hidden = !g.labels;
  if (l) say.append(mark(l), ltr(g.san[cur - 1]), ` ${W[l]}`);
}

/* ---------- the game with its analysis ---------- */
const KEY = ['mistake', 'miss', 'blunder', 'great', 'brilliant'], ARROW = ['good', 'inaccuracy', 'mistake', 'miss', 'blunder']; // (ARROW: the review's)
const over = fen => { const f = new Chess(fen); return f.isCheckmate() || f.isStalemate() || f.isInsufficientMaterial(); };
const play = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san;
function openAna() {
  const a = g.ana, N = g.san.length;
  // the evals as the review's own functions read them: null where the game is over, nothing where a position was never searched
  const ev = g.fens.map((f, i) => (a.ev && a.ev[i] ? { l: [a.ev[i]] } : over(f) ? null : undefined));
  const evg = { ev, san: g.san, uci: g.uci }; Object.defineProperty(evg, '_fens', { value: g.fens });
  const known = ev.filter(e => e !== undefined).length;
  A = { evg, anyEv: !!a.ev, graph: a.ev && known * 2 > N + 1 ? graphPoints(evg) : null,
    keys: g.labels ? g.labels.map((l, i) => (KEY.includes(l) ? i + 1 : 0)).filter(Boolean) : [],
    facts: { fens: g.fens, san: g.san, uci: g.uci, labels: g.labels, best: a.best, reply: a.reply } };
  root.className = 'gview gana';
  const left = el('div', 'gboard rvwrap'), bd = el('div', 'rvbd'), evh = el('div', 'evh');
  const bar = () => { const b = el('div', 'evbar'); b.setAttribute('role', 'img'); return b; };
  const vbar = bar(); vbar.classList.add('evv'); evh.append(bar()); evh.setAttribute('aria-hidden', 'true'); bd.append(vbar, el('div', 'board'));
  if (!A.anyEv) { vbar.remove(); evh.hidden = true; }
  left.append(el('div', 'gwho'), bd, el('div', 'gwho'), evh, navRow('alt'));
  const side = el('div', 'gside'), card = el('section', 'gmv'); card.setAttribute('aria-live', 'polite');
  const chips = el('div', 'gchips'), says = el('div', 'gsays'); card.append(chips, says);
  const acts = el('div', 'gacts'); acts.append(but('quiet', W.showLine), but('main', W.nextKey, null, ''));
  side.append(summary(), card, heading(), moveList(), ...countsTable(), footer(), acts);
  root.append(left, side);
  board = newBoard(g.fens[0]); board.at = ''; const layer = el('div', 'rvlayer'); $('.board').append(layer);
  ro = new ResizeObserver(() => setTimeout(badge, 0)); ro.observe($('.board'));
  names(); go(0);
}
function endText() {
  const r = g.result, e = g.ana.end;
  if (r === '1/2-1/2') return { stalemate: W.stalemate, repetition: W.repetition, agreed: W.agreed, material: W.material }[e] || W.draw;
  if (r !== '1-0' && r !== '0-1') return '';
  const side = r === '1-0' ? 'white' : 'black', how = { checkmate: 'Mate', resigned: 'Resign', time: 'Time', abandoned: 'Left' }[e] || 'Won';
  return W[side + how];
}
function summary() {
  const box = el('section', 'gsum'); box.setAttribute('aria-label', W.summary);
  const end = endText(); if (end) box.append(el('h1', 'gend', end));
  const acc = g.ana.acc;
  if (acc) {
    const p = el('p', 'gacc'); p.id = 'acc'; p.append(el('span', '', W.accuracy));
    for (const w of [true, false]) { const v = w ? acc.w : acc.b, s = el('span', 'gap'); s.append(el('i', `dot ${w ? 'w' : 'b'}`), el('span', '', w ? W.white : W.black), el('b', '', v == null ? '–' : v.toFixed(1))); p.append(s); }
    box.append(p);
  }
  if (A.graph) box.append(graph());
  box.hidden = !box.childNodes.length;
  return box;
}
// White's winning chances move by move (the review's graph): dots on mistakes, misses, blunders, great and brilliant moves; tap or drag to go there
function graph() {
  const WP = A.graph, N = g.san.length, box = el('div', 'rvgraph'); box.id = 'graph'; box.setAttribute('role', 'img'); box.setAttribute('aria-label', W.graph); box.title = W.graph;
  const NS = 'http://www.w3.org/2000/svg', H = 90, Wd = 400, pts = WP.map((w, i) => `${(i / Math.max(1, N) * Wd).toFixed(1)},${(H * (1 - w / 100)).toFixed(1)}`);
  const s = (tag, attrs) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
  const svg = s('svg', { viewBox: `0 0 ${Wd} ${H}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
  svg.append(s('rect', { class: 'gbg', width: Wd, height: H }), s('polygon', { class: 'garea', points: `0,${H} ${pts.join(' ')} ${Wd},${H}` }), s('line', { class: 'gmid', x1: 0, y1: H / 2, x2: Wd, y2: H / 2 }), s('polyline', { class: 'gline', points: pts.join(' ') }));
  box.append(svg);
  for (const p of A.keys) { const d = el('i', 'gdot'); d.style.cssText = `left:${(p / N * 100).toFixed(2)}%;top:${(100 - WP[p]).toFixed(1)}%;--c:var(--lb-${g.labels[p - 1]})`; box.append(d); }
  box.append(el('i', 'gcur'));
  const at = e => { const r = box.getBoundingClientRect(); return Math.max(0, Math.min(N, Math.round((e.clientX - r.left) / Math.max(1, r.width) * N))); };
  let down = false;
  box.addEventListener('pointerdown', e => { down = true; try { box.setPointerCapture(e.pointerId); } catch (err) { /* synthetic */ } go(at(e)); });
  box.addEventListener('pointermove', e => { if (down) go(at(e)); });
  for (const t of ['pointerup', 'pointercancel']) box.addEventListener(t, () => { down = false; });
  return box;
}
function countsTable() {
  if (!g.labels) return [];
  const n = {}; g.labels.forEach((l, i) => { if (l) (n[l] ||= [0, 0])[g.fens[i].split(' ')[1] === 'w' ? 0 : 1]++; });
  const rows = TABLE.filter(l => n[l]); if (!rows.length) return [];
  const t = el('table', 'gcounts rvtab'), head = el('tr'), body = el('tbody'); t.setAttribute('aria-label', W.counts);
  head.append(el('th'), el('th', '', W.white), el('th', '', W.black)); const th = el('thead'); th.append(head);
  for (const l of rows) {
    const tr = el('tr'), td = el('td'), name = el('span', 'rvl'); tr.dataset.label = l; name.append(mark(l), el('span', '', W[l])); td.append(name);
    tr.append(td, ...n[l].map(x => el('td', x ? '' : 'zero', String(x)))); body.append(tr);
  }
  t.append(th, body); return [t];
}

// a line on the board: from position `base` (fens[base] of the game), `uci` moves; `from`: where Back to the game returns; ev: the eval of the best
// play from there (a side line has its own at every move)
function openLine(kind, base, uci, from, extra = {}, k = 1) {
  const c = new Chess(g.fens[base]), fens = [c.fen()], sans = [];
  for (const u of uci) { sans.push(play(c, u)); fens.push(c.fen()); }
  line = { kind, base, fens, sans, uci, from, k, ...extra }; paint();
}
const sideOpen = (j, k) => { const v = g.ana.vars[j]; openLine('side', v.at, v.moves.map(m => m.uci), v.at, { j, moves: v.moves }, k); };
function go(p) { line = null; cur = Math.max(0, Math.min(g.san.length, p)); paint(); }
const step = d => { if (!line) return go(cur + d); line.k = Math.max(0, Math.min(line.uci.length, line.k + d)); paint(); };
const ends = last => { if (!line) return go(last ? g.san.length : 0); line.k = last ? line.uci.length : 0; paint(); };
// where the board is: the position, the move that led there, and a name that says when a slide is one move
function here() {
  if (line) return { fen: line.fens[line.k], uci: line.k ? line.uci[line.k - 1] : line.base ? g.uci[line.base - 1] : null, key: `${line.kind}:${line.base}:${line.j || 0}`, n: line.k };
  return { fen: g.fens[cur], uci: cur ? g.uci[cur - 1] : null, key: 'game', n: cur };
}
async function follow2() {
  const b = board; if (b.moving) return; b.moving = true;
  while (b === board) {
    const to = here(), id = `${to.key}:${to.n}`; if (b.at === id) break;
    const [key, n] = [b.at.slice(0, b.at.lastIndexOf(':')), +b.at.slice(b.at.lastIndexOf(':') + 1)];
    b.at = id; try { await b.set(to.fen, key === to.key && Math.abs(n - to.n) === 1); } catch (e) { /* the board was closed */ }
  }
  b.moving = false;
  if (b === board) marks();
}
// the label of the move on the board: the game's, or a side line's
function labelHere() {
  if (!line) return cur && g.labels ? g.labels[cur - 1] : null;
  return line.kind === 'side' && line.k ? line.moves[line.k - 1].label : null;
}
// the last move, the better move's arrow, check and the label's badge, on the position the board now shows
function marks() {
  if (!g || !g.ana || !board) return;
  const p = here(), label = labelHere(); board.clear(); board.showCheck();
  if (!label && p.uci) board.lastMove(p.uci);
  if (!line && cur) { const best = g.ana.best && g.ana.best[cur - 1]; if (best && (!label || ARROW.includes(label))) board.arrow(best[0], 'good'); }
  badge();
}
function badge() {
  const layer = $('.board .rvlayer'); if (!layer || !board) return;
  layer.textContent = ''; const label = labelHere(), p = here(); if (!label || !p.uci) return;
  const bd = $('.board'), br = bd.getBoundingClientRect();
  const box = sq => { const r = bd.querySelector(`rect[data-square="${sq}"]`); if (!r) return null; const q = r.getBoundingClientRect(); return { x: q.left - br.left, y: q.top - br.top, s: q.width }; };
  const a = box(p.uci.slice(0, 2)), b = box(p.uci.slice(2, 4)); if (!a || !b) return;
  const w = Math.max(14, b.s * 0.42), col = `var(--lb-${label})`;
  for (const q of [a, b]) { const h = el('i', 'rvhl'); h.style.cssText = `left:${q.x}px;top:${q.y}px;width:${q.s}px;height:${q.s}px;--c:${col}`; layer.append(h); }
  const m = el('i', 'rvbadge', LABEL_SYM[label]); m.dataset.label = label; m.style.cssText = `left:${b.x + b.s - w - 1}px;top:${b.y + 1}px;width:${w}px;height:${w}px;--c:${col}`; layer.append(m);
}
// the eval of what the board shows, as the review writes it: { w: White's chances, text } or null
function evHere() {
  if (!A.anyEv) return null;
  if (!line) return evShow(A.evg, cur);
  if (line.kind !== 'side' || !line.k) return evShow(A.evg, line.base); // (a shown line: the value of best play from where it starts)
  const e = line.moves[line.k - 1].ev, fen = line.fens[line.k], x = { ev: [e ? { l: [e] } : over(fen) ? null : undefined], san: [], uci: [] }; Object.defineProperty(x, '_fens', { value: [fen] });
  return evShow(x, 0);
}
function chip(fen, san) {
  const n = el('span', 'gmvno'), w = fen.split(' ')[1] === 'w';
  n.append(el('i', `dot ${w ? 'w' : 'b'}`), ltr(numbered(fen, ` ${san}`))); return n;
}
function paint() {
  const N = g.san.length, e = evHere(), wrap = $('.gboard');
  names(); follow2(); marks();
  wrap.style.setProperty('--w', (e ? e.w : 50).toFixed(1) + '%'); wrap.classList.toggle('rvflip', flip);
  $('#first').disabled = $('#prev').disabled = line ? line.k === 0 : cur === 0;
  $('#nextm').disabled = $('#last').disabled = line ? line.k === line.uci.length : cur === N;
  // the move: its chip, its label, the eval, and what is said about it
  const chips = $('.gchips'), says = $('.gsays'), label = labelHere(); chips.textContent = ''; says.textContent = '';
  if (line ? line.k : cur) chips.append(line ? chip(line.fens[line.k - 1], line.sans[line.k - 1]) : chip(g.fens[cur - 1], g.san[cur - 1]));
  if (label) { const l = el('span', 'gmvlab', W[label]); l.dataset.label = label; l.style.setProperty('--c', `var(--lb-${label})`); chips.append(l); }
  if (e && chips.childNodes.length) {
    const n = el('bdi', 'gevn', e.text); n.dir = 'ltr'; n.dataset.adv = /^(-|0-1)/.test(e.text) ? 'b' : /^\+?0\.0$/.test(e.text) ? 'eq' : 'w'; if (/M\d/.test(e.text)) n.dataset.mate = '1'; chips.append(n);
  }
  if (line) says.append(lineText());
  $('.gmv').classList.toggle('empty', !chips.childNodes.length && !line);
  const about = !line && cur ? sentences(lang, A.facts, cur - 1) : [];
  for (const s of about) {
    const p = el('p', `gsaid g${s.kind}`); for (const x of s.parts) p.append(typeof x === 'string' ? x : ltr(x.m)); says.append(p);
    if (s.kind === 'allows') { // the line that proves it: a tap plays it on the board
      const b = but('proof', '', W.seeLine, 'alt gproof'), c = new Chess(s.line.fen), text = s.line.pv.map((u, i) => { const f = c.fen(), san = play(c, u); return i && f.split(' ')[1] === 'b' ? san : numbered(f, san); });
      b.append(el('i', 'gplay'), ltr(text.join(' '))); says.append(b);
    }
  }
  // the list and the graph
  listAt(line ? (line.kind === 'side' ? $(`.gmoves [data-v="${line.j}"][data-k="${line.k}"]`) : $(`.gmoves [data-p="${line.from}"]`)) : $(`.gmoves [data-p="${cur}"]`));
  const gc = $('.gcur'); if (gc) gc.style.left = ((line ? line.from : cur) / Math.max(1, N) * 100).toFixed(2) + '%';
  // one main button and at most one quiet one
  const q = $('#quiet'), best = !line && cur && g.ana.best && g.ana.best[cur - 1];
  q.hidden = !line && !(best && (!label || ARROW.includes(label))); q.textContent = line ? W.toGame : W.showLine;
  const m = $('#main'), next = nextKey(); m.hidden = !A.keys.length; m.textContent = next == null ? W.toStart : W.nextKey;
}
// the line on the board, so that it is clear this is not the game: its name and its moves, the ones played so far in bold
function lineText() {
  const p = el('p', 'gline'), name = { best: W.betterLine, reply: W.follows, side: W.sideLine }[line.kind], moves = el('bdi', 'gpv'); moves.dir = 'ltr';
  line.sans.forEach((san, i) => { const t = i && line.fens[i].split(' ')[1] === 'b' ? san : numbered(line.fens[i], san); moves.append(el(i < line.k ? 'b' : 'span', '', t), ' '); });
  p.append(el('span', 'soft', `${name}: `), moves); return p;
}
const nextKey = () => A.keys.find(p => p > (line ? line.from : cur));
// a tap far down the page (the list): the board must be in sight
const toBoard = () => { if ($('.gboard').getBoundingClientRect().top < 0) window.scrollTo({ top: 0, behavior: 'smooth' }); };

const turn = () => {
  flip = !flip;
  if (!g.ana) return draw();
  board.destroy(); board = newBoard(here().fen); board.at = `${here().key}:${here().n}`; const layer = el('div', 'rvlayer'); $('.board').append(layer); paint();
};
root.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !g) return;
  if (b.dataset.p) { show(+b.dataset.p); if (g.ana) toBoard(); return; }
  if (b.dataset.v) { sideOpen(+b.dataset.v, +b.dataset.k); return toBoard(); }
  if (b.id === 'flip') return turn();
  if (g.ana) {
    if (b.id === 'quiet') return line ? go(line.from) : openLine('best', cur - 1, g.ana.best[cur - 1], cur);
    if (b.id === 'proof') return openLine('reply', cur, g.ana.reply[cur - 1].slice(0, sentences(lang, A.facts, cur - 1)[0].line.pv.length), cur);
    if (b.id === 'main') { const n = nextKey(); go(n == null ? 0 : n); return toBoard(); }
    return ({ first: () => ends(false), prev: () => step(-1), nextm: () => step(1), last: () => ends(true) }[b.id] || (() => {}))();
  }
  ({ first: () => show(0), prev: () => show(cur - 1), nextm: () => show(cur + 1), last: () => show(g.san.length) }[b.id] || (() => {}))();
});
window.addEventListener('keydown', e => {
  if (!g || e.ctrlKey || e.metaKey || e.altKey || (g.ana && !board)) return;
  const ana = !!g.ana;
  const f = { ArrowLeft: () => (ana ? step(-1) : show(cur - 1)), ArrowRight: () => (ana ? step(1) : show(cur + 1)), Home: () => (ana ? ends(false) : show(0)), End: () => (ana ? ends(true) : show(g.san.length)), f: turn,
    Escape: ana && line ? () => go(line.from) : null }[e.key];
  if (f) { e.preventDefault(); f(); }
});
window.addEventListener('hashchange', open);
open();
window.__game = () => ({ cur, n: g && g.san.length, flip, fen: board && board.fen(), ...(g && g.ana ? { ana: true, line: line && { kind: line.kind, k: line.k }, keys: A && A.keys } : {}) }); // (the automated tests)
