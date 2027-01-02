// game.html and view.html: a game somebody shared, on a board, for anyone who has the link (js/gamelink.js reads it). It uses nobody's data. The
// buttons, the arrow keys and a tap on a move step through it. The names and the opening come from the link, so they only ever go in as text.
// Whoever opens it can also move the pieces, by tap or drag, at any position: a move that is not the next one of what is shown starts a line of
// the reader's own under the move it leaves (js/linetree.js), kept on that device for that link (js/linekeep.js), and the small engine, fetched
// only then, answers with the evaluation and the best reply (js/pageengine.js). A link with the analysis (docs/specs/2027-01-01-shared-analysis.md) gets the review's pictures of it: how it ended, both
// accuracies, the graph, the label on the board, the eval, the better move and its line, what a bad move allows (js/sharetext.js), key moments,
// counts, clocks and the sharer's side lines. A plain link is the board and the moves.
import { Chess } from '../lib/chess.js';
import { read } from './gamelink.js';
import { Board } from './board.js';
import { LICHESS } from './pgn.js';
import { evShow, graphPoints, TABLE, LABEL_SYM, LABEL_COLOR } from './review.js';
import { clockAt, clockText } from './rvtime.js';
import { sentences, numbered, evsOf } from './sharetext.js';
import { DESK_QUERY, deskScale } from './desk.js';
import { tryMove, removeVar, sameMove } from './linetree.js';
import { loadLines, saveLines, SHARED } from './linekeep.js';
import { pageEngine } from './pageengine.js';

const EN = { title: 'A chess game', first: 'Start', prev: 'Back', next: 'Forward', last: 'End', flip: 'Flip board', lichess: 'Analyze on Lichess', own: 'Review your own games', white: 'White', black: 'Black', coach: 'Coach', bot: 'Bot', moves: 'Moves',
  bad: 'This link does not open', badSub: 'Part of it is missing. Ask for the link again and open all of it.',
  brilliant: 'Brilliant', great: 'Great', best: 'Best', excellent: 'Excellent', good: 'Good', book: 'Book', forced: 'Forced', inaccuracy: 'Inaccuracy', mistake: 'Mistake', miss: 'Miss', blunder: 'Blunder',
  whiteWon: 'White won', blackWon: 'Black won', draw: 'Draw', whiteMate: 'White won by checkmate', blackMate: 'Black won by checkmate', whiteResign: 'White won: Black resigned', blackResign: 'Black won: White resigned',
  whiteTime: 'White won on time', blackTime: 'Black won on time', whiteLeft: 'White won: Black left the game', blackLeft: 'Black won: White left the game', stalemate: 'Draw by stalemate', repetition: 'Draw by repetition',
  agreed: 'Draw by agreement', material: 'Draw: not enough material to mate', accuracy: 'Accuracy', nextKey: 'Next key moment', toStart: 'Back to the start', showLine: 'Show line', toGame: 'Back to the game',
  graph: 'Who is better, move by move. Tap to jump to a move.', counts: 'Move labels', sideLine: 'A line sent with the game', ownLine: 'A line tried on this device', sentTag: 'Sent', ownTag: 'Tried here', removeLine: 'Remove line', engineLoad: 'Loading the engine…', engineOff: 'The engine can’t run here. Moving pieces still works.', day: 'A day a move', summary: 'The game', seeLine: 'Show what follows', betterLine: 'The better line', follows: 'What follows' };
export const HE = { title: 'משחק שחמט', first: 'התחלה', prev: 'אחורה', next: 'קדימה', last: 'סוף', flip: 'הפוך לוח', lichess: 'נתח ב־Lichess', own: 'סקור את המשחקים שלך', white: 'לבן', black: 'שחור', coach: 'מאמן', bot: 'בוט', moves: 'מסעים',
  bad: 'הקישור לא נפתח', badSub: 'חסר בו חלק. תבקש את הקישור שוב ותפתח את כולו.',
  brilliant: 'מבריק', great: 'נהדר', best: 'הכי טוב', excellent: 'מצוין', good: 'טוב', book: 'תיאוריה', forced: 'כפוי', inaccuracy: 'אי־דיוק', mistake: 'טעות', miss: 'החמצה', blunder: 'טעות גסה',
  whiteWon: 'הלבן ניצח', blackWon: 'השחור ניצח', draw: 'תיקו', whiteMate: 'הלבן ניצח במט', blackMate: 'השחור ניצח במט', whiteResign: 'הלבן ניצח: השחור נכנע', blackResign: 'השחור ניצח: הלבן נכנע',
  whiteTime: 'הלבן ניצח על הזמן', blackTime: 'השחור ניצח על הזמן', whiteLeft: 'הלבן ניצח: השחור נטש', blackLeft: 'השחור ניצח: הלבן נטש', stalemate: 'תיקו בפט', repetition: 'תיקו בחזרה על מסעים',
  agreed: 'תיקו בהסכמה', material: 'תיקו: אין מספיק חומר למט', accuracy: 'דיוק', nextKey: 'הרגע הבא', toStart: 'חזרה להתחלה', showLine: 'הראה וריאנט', toGame: 'חזרה למשחק',
  graph: 'מי עדיף, מסע אחר מסע. תלחץ כדי לקפוץ למסע.', counts: 'תוויות המסעים', sideLine: 'וריאנט שנשלח עם המשחק', ownLine: 'וריאנט שנוסה במכשיר הזה', sentTag: 'נשלח', ownTag: 'נוסה כאן', removeLine: 'הסר וריאנט', engineLoad: 'המנוע נטען…', engineOff: 'המנוע לא פועל כאן. עדיין אפשר להזיז כלים.', day: 'יום למסע', summary: 'המשחק', seeLine: 'הראה מה קורה אחר כך', betterLine: 'הווריאנט העדיף', follows: 'ההמשך' };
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
// line: a line on the board (a better line, what follows, a sent line or one of the reader's own: { kind, base, fens, sans, uci, k, ... });
// of a link with analysis: the positions' evals and the graph (A). own: the reader's lines, kept under ownKey
let A = null, line = null, ro = null, own = { vars: [], seq: 0 }, ownKey = '';
const engine = pageEngine({ change: () => { if (g && board) paintEval(); } });
const known = new Map(); // a position of a line of the reader's own -> what the engine said of it: { line, depth }
const keyOf = s => { let a = 0x811c9dc5, b = 0x01000193; for (let i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i), 16777619) >>> 0; b = Math.imul(b ^ s.charCodeAt(i), 2246822519) >>> 0; } return `${a.toString(36)}.${b.toString(36)}.${s.length}`; };
const keepOwn = () => saveLines(SHARED, ownKey, own.vars);
function open() {
  const text = (/[#&]g=([^&]*)/.exec(location.hash) || [])[1] || '';
  g = read(text); engine.stop(); known.clear(); if (board) board.destroy(); board = null; if (ro) { ro.disconnect(); ro = null; } cur = 0; line = null; A = null; root.textContent = '';
  if (!g) { document.title = W.title; root.className = 'gbad'; root.append(el('h1', '', W.bad), el('p', 'soft', W.badSub)); return; }
  for (const k of ['white', 'black']) if (g[k] === 'Coach' || g[k] === 'Bot') g[k] = W[g[k].toLowerCase()]; // (a game against the coach or a bot, js/pgn.js botName)
  flip = g.flip;
  document.title = g.white || g.black ? `${g.white || W.white} – ${g.black || W.black}` : W.title;
  ownKey = keyOf(text); own = { vars: [], seq: 0 };
  for (const v of loadLines(SHARED, ownKey, g.fens)) own.vars.push({ id: ++own.seq, ...v });
  if (g.ana) return openAna();
  A = { evg: null, anyEv: false, graph: null, keys: [], facts: null };
  root.className = 'gview gplain';
  const head = heading(), side = el('div', 'gside'), left = el('div', 'gboard rvwrap noev');
  left.append(el('div', 'gwho'), el('div', 'board'), el('div', 'gwho'), evRow());
  side.append(head, navRow(''), el('p', 'gsay'), moveCard(), moveList(), footer(), actions()); root.append(left, side);
  board = newBoard(g.fens[0]); board.at = '';
  names(); go(0);
}
// the eval bar under the board (a phone, and a plain game)
function evRow() {
  const evh = el('div', 'evh'), b = el('div', 'evbar'); b.setAttribute('role', 'img'); evh.append(b); evh.setAttribute('aria-hidden', 'true'); evh.hidden = true;
  return evh;
}
function moveCard() {
  const card = el('section', 'gmv'); card.setAttribute('aria-live', 'polite'); card.append(el('div', 'gchips'), el('div', 'gsays'));
  return card;
}
// one main button and at most one quiet one
function actions() { const acts = el('div', 'gacts'); acts.append(but('quiet', W.showLine), but('main', W.nextKey, null, '')); return acts; }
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
// the moves as numbered pairs; a side line stands under the row of the move it leaves: the ones sent with the game, then the reader's own
function moveList() {
  const moves = el('div', 'gmoves'); moves.setAttribute('role', 'group'); moves.setAttribute('aria-label', W.moves);
  const f0 = g.fens[0].split(' '), off = f0[1] === 'b' ? 1 : 0, no0 = parseInt(f0[5], 10) || 1, vars = (g.ana && g.ana.vars) || [], N = g.san.length;
  g.san.forEach((san, i) => {
    const k = i + off; if (k % 2 === 0 || i === 0) moves.append(el('span', 'gno', `${no0 + Math.floor(k / 2)}.`)); if (i === 0 && off) moves.append(el('span', 'gskip', '…'));
    const b = moveButton(san, g.labels && g.labels[i]); b.dataset.p = i + 1; moves.append(b);
    if (k % 2 === 1 || i === N - 1) { // the row is full
      const first = Math.max(0, i - (k % 2)), here = v => (v.at >= first && v.at <= i) || (i === N - 1 && v.at === N);
      vars.forEach((v, j) => { if (here(v)) moves.append(sideRow(v, { v: j })); });
      for (const v of own.vars) if (here(v)) moves.append(sideRow(v, { o: v.id }));
    }
  });
  return moves;
}
// one line, in brackets; `at`: { v: its place among the sent ones } or { o: the reader's own id }
function sideRow(v, at) {
  const mine = at.o != null, row = el('div', mine ? 'gvar own' : 'gvar'); row.setAttribute('role', 'group'); row.setAttribute('aria-label', mine ? W.ownLine : W.sideLine);
  row.append(Object.assign(el('span', 'gtag', mine ? W.ownTag : W.sentTag), { dir: 'auto' }), el('span', 'gp', '('));
  v.moves.forEach((m, i) => {
    const no = numbered(i ? v.moves[i - 1].fen : g.fens[v.at], ''), b = moveButton(m.san, m.label, 'gvm'); Object.assign(b.dataset, at, { k: i + 1 });
    if (i === 0 || no.endsWith('.') && !no.endsWith('...')) b.prepend(el('span', 'gno', no));
    row.append(b);
  });
  row.append(el('span', 'gp', ')'));
  return row;
}
// the list again, after a line of the reader's own came or went
function renderList() { const was = $('.gmoves'), list = moveList(), top = was.scrollTop; was.replaceWith(list); list.scrollTop = top; }
function footer() {
  const foot = el('div', 'gfoot'), end = g.fens[g.fens.length - 1], pgn = g.startFen ? null : g.san.map((s, i) => (i % 2 ? s : `${i / 2 + 1}. ${s}`)).join(' ');
  const li = el('a', 'glink', W.lichess); li.id = 'li'; li.target = '_blank'; li.rel = 'noopener'; li.href = pgn ? `${LICHESS}/pgn/${encodeURIComponent(pgn)}` : `${LICHESS}/${end.replace(/ /g, '_')}`;
  const own = el('a', 'glink gown', W.own); own.id = 'own'; own.href = './'; // (whoever was sent a game: one quiet way into the app)
  foot.append(but('flip', W.flip), li, own);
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
// a board that takes a move for the side to move (moved); the labels' layer lies over it
function newBoard(fen) {
  const box = $('.board'); box.textContent = '';
  const b = new Board(box, { fen, orientation: flip ? 'b' : 'w', noFlip: true, onMove: uci => moved(uci) }); b.enable(null);
  if (g.ana) box.append(el('div', 'rvlayer'));
  return b;
}

function listAt(on) {
  const list = $('.gmoves'), was = list.querySelector('.on'); if (was) { was.classList.remove('on'); was.removeAttribute('aria-current'); }
  if (on) { on.classList.add('on'); on.setAttribute('aria-current', 'true'); list.scrollTop = on.offsetTop - list.offsetTop - list.clientHeight / 2 + on.offsetHeight / 2; } else list.scrollTop = 0; // (only the list moves, never the page)
  if (g.ana) $('.gside').scrollTop = 0; // (a computer's column: the move's card is what is read)
}

/* ---------- the game with its analysis ---------- */
const KEY = ['mistake', 'miss', 'blunder', 'great', 'brilliant'], ARROW = ['good', 'inaccuracy', 'mistake', 'miss', 'blunder']; // (ARROW: the review's)
const play = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san;
function openAna() {
  const a = g.ana, N = g.san.length;
  const evg = evsOf(g, a.ev), known = evg.ev.filter(e => e !== undefined).length;
  A = { evg, anyEv: !!a.ev, graph: a.ev && known * 2 > N + 1 ? graphPoints(evg) : null,
    keys: g.labels ? g.labels.map((l, i) => (KEY.includes(l) ? i + 1 : 0)).filter(Boolean) : [],
    facts: { fens: g.fens, san: g.san, uci: g.uci, labels: g.labels, best: a.best, reply: a.reply } };
  root.className = 'gview gana';
  const left = el('div', 'gboard rvwrap'), bd = el('div', 'rvbd');
  const vbar = el('div', 'evbar evv'); vbar.setAttribute('role', 'img'); vbar.hidden = true; bd.append(vbar, el('div', 'board'));
  left.append(el('div', 'gwho'), bd, el('div', 'gwho'), evRow(), navRow('alt'));
  const side = el('div', 'gside');
  side.append(summary(), moveCard(), heading(), moveList(), ...countsTable(), footer(), actions());
  root.append(left, side);
  board = newBoard(g.fens[0]); board.at = '';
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
// play from there (a sent line has its own at every move)
function setLine(kind, base, uci, from, extra = {}, k = 1) {
  const c = new Chess(g.fens[base]), fens = [c.fen()], sans = [];
  for (const u of uci) { sans.push(play(c, u)); fens.push(c.fen()); }
  line = { kind, base, fens, sans, uci, from, k, ...extra };
}
const openLine = (...a) => { setLine(...a); paint(); };
const setSent = (j, k) => { const v = g.ana.vars[j]; setLine('side', v.at, v.moves.map(m => m.uci), v.at, { j, moves: v.moves }, k); };
const setOwn = (v, k) => setLine('own', v.at, v.moves.map(m => m.uci), v.at, { id: v.id }, k);
function go(p) { line = null; cur = Math.max(0, Math.min(g.san.length, p)); paint(); }
const step = d => { if (!line) return go(cur + d); line.k = Math.max(0, Math.min(line.uci.length, line.k + d)); paint(); };
const ends = last => { if (!line) return go(last ? g.san.length : 0); line.k = last ? line.uci.length : 0; paint(); };

// a move made on the board: on with what is shown, else into a line that already has it, else a line of the reader's own
function moved(uci) {
  if (line && line.k < line.uci.length && sameMove(line.uci[line.k], uci)) line.k++;
  else {
    const r = tryMove({ rec: own, sent: (g.ana && g.ana.vars) || [], gameUci: g.uci, gameFens: g.fens, uci, max: SHARED.lines,
      at: line ? line.base : cur, prefix: line ? line.uci.slice(0, line.k) : [], fen: line ? line.fens[line.k] : g.fens[cur] });
    if (!r) { board.at = ''; return paint(); } // (the board goes back)
    if (r.kind === 'game') { line = null; cur = r.at; } else if (r.kind === 'sent') setSent(r.j, r.k); else setOwn(r.v, r.k);
    if (r.added) { keepOwn(); renderList(); }
  }
  engine.retry(); // (a move of the reader's: an engine that failed is tried again)
  const to = here(); board.at = board.fen() === to.fen ? `${to.key}:${to.n}` : ''; // (the board shows it already: no second slide)
  paint();
}
// where the board is: the position, the move that led there, and a name that says when a slide is one move
function here() {
  if (line) return { fen: line.fens[line.k], uci: line.k ? line.uci[line.k - 1] : line.base ? g.uci[line.base - 1] : null, key: `${line.kind}:${line.base}:${line.j ?? line.id ?? 0}`, n: line.k };
  return { fen: g.fens[cur], uci: cur ? g.uci[cur - 1] : null, key: 'game', n: cur };
}
async function follow() {
  const b = board; if (b.moving) return; b.moving = true;
  while (b === board) {
    const to = here(), id = `${to.key}:${to.n}`; if (b.at === id) break;
    const [key, n] = [b.at.slice(0, b.at.lastIndexOf(':')), +b.at.slice(b.at.lastIndexOf(':') + 1)];
    b.at = id; b.closePromotion(); try { await b.set(to.fen, key === to.key && Math.abs(n - to.n) === 1); } catch (e) { /* the board was closed */ }
  }
  b.moving = false;
  if (b === board) marks();
}
// the label of the move on the board: the game's, or a sent line's (a move the reader tried has none)
function labelHere() {
  if (!g.ana) return null;
  if (!line) return cur && g.labels ? g.labels[cur - 1] : null;
  return line.kind === 'side' && line.k ? line.moves[line.k - 1].label : null;
}
// the last move, the better move's arrow, check and the label's badge, on the position the board now shows
function marks() {
  if (!g || !board) return;
  const p = here(), label = labelHere(); board.clear(); board.showCheck();
  if (!label && p.uci) board.lastMove(p.uci);
  if (g.ana && !line && cur) { const best = g.ana.best && g.ana.best[cur - 1]; if (best && (!label || ARROW.includes(label))) board.arrow(best[0], 'good'); }
  replyArrow(); badge();
}
// the engine's best reply, on a position of a line of the reader's own
function replyArrow() {
  const p = here(); if (!line || line.kind !== 'own' || board.moving || board.at !== `${p.key}:${p.n}`) return;
  const t = tried(), r = t && !t.over && known.get(t.key); board.clearArrows(); if (r) board.arrow(r.line.pv[0], 'good');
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
// a position of a line of the reader's own that the reader's move led to (null anywhere else): its key, what the engine is asked, and the result
// when the game is over there (with the moves that led there: a repetition is over only with them)
function tried() {
  if (!line || line.kind !== 'own' || !line.k) return null;
  const moves = [...g.uci.slice(0, line.base), ...line.uci.slice(0, line.k)], c = new Chess(g.fens[0]);
  for (const u of moves) play(c, u);
  const over = !c.isGameOver() ? null : !c.isCheckmate() ? { w: 50, text: '0.0' } : c.turn() === 'w' ? { w: 0, text: '0-1' } : { w: 100, text: '1-0' };
  return { key: moves.join(' '), pos: { fen: g.fens[0], moves, at: line.fens[line.k] }, over };
}
// the engine looks at the position shown when it is the reader's own, and at nothing else
function think() {
  const t = tried(); if (!t || t.over) return engine.stop();
  engine.analyse(t.pos, r => { known.set(t.key, r); const now = tried(); if (board && now && now.key === t.key) paintEval(); });
}
// the eval of what the board shows, as the review writes it: { w: White's chances, text } or null
const evOne = (fen, l) => evShow(evsOf({ fens: [fen], san: [], uci: [] }, [l]), 0);
function evHere() {
  const t = tried(); if (t) { const r = !t.over && known.get(t.key); return t.over || (r ? evOne(t.pos.at, r.line) : null); }
  if (!A.anyEv) return null;
  if (!line) return evShow(A.evg, cur);
  if (line.kind !== 'side' || !line.k) return evShow(A.evg, line.base); // (a shown line: the value of best play from where it starts)
  return evOne(line.fens[line.k], line.moves[line.k - 1].ev);
}
function chip(fen, san) {
  const n = el('span', 'gmvno'), w = fen.split(' ')[1] === 'w';
  n.append(el('i', `dot ${w ? 'w' : 'b'}`), ltr(numbered(fen, ` ${san}`))); return n;
}
function paint() {
  const N = g.san.length, wrap = $('.gboard');
  names(); follow(); marks();
  wrap.classList.toggle('rvflip', flip);
  $('#first').disabled = $('#prev').disabled = line ? line.k === 0 : cur === 0;
  $('#nextm').disabled = $('#last').disabled = line ? line.k === line.uci.length : cur === N;
  // the move: its chip, its label, the eval (paintEval), and what is said about it. A plain game says its labels in a line of their own
  const chips = $('.gchips'), says = $('.gsays'), label = labelHere(), say = $('.gsay'); chips.textContent = ''; says.textContent = '';
  if (say) {
    const l = !line && cur && g.labels && g.labels[cur - 1]; say.textContent = ''; say.hidden = !g.labels || !!line;
    if (l) say.append(mark(l), ltr(g.san[cur - 1]), ` ${W[l]}`);
  }
  if (line ? line.k : cur && g.ana) chips.append(line ? chip(line.fens[line.k - 1], line.sans[line.k - 1]) : chip(g.fens[cur - 1], g.san[cur - 1]));
  if (label) { const l = el('span', 'gmvlab', W[label]); l.dataset.label = label; l.style.setProperty('--c', `var(--lb-${label})`); chips.append(l); }
  if (line) says.append(lineText(), Object.assign(el('p', 'gengine'), { hidden: true }));
  $('.gmv').classList.toggle('empty', !chips.childNodes.length && !line);
  const about = g.ana && !line && cur ? sentences(lang, A.facts, cur - 1) : [];
  for (const s of about) {
    const p = el('p', `gsaid g${s.kind}`); for (const x of s.parts) p.append(typeof x === 'string' ? x : ltr(x.m)); says.append(p);
    if (s.kind === 'allows') { // the line that proves it: a tap plays it on the board
      const b = but('proof', '', W.seeLine, 'alt gproof'), c = new Chess(s.line.fen), text = s.line.pv.map((u, i) => { const f = c.fen(), san = play(c, u); return i && f.split(' ')[1] === 'b' ? san : numbered(f, san); });
      b.append(el('i', 'gplay'), ltr(text.join(' '))); says.append(b);
    }
  }
  // the list and the graph
  listAt(!line ? $(`.gmoves [data-p="${cur}"]`) : line.kind === 'side' ? $(`.gmoves [data-v="${line.j}"][data-k="${line.k}"]`) : line.kind === 'own' ? $(`.gmoves [data-o="${line.id}"][data-k="${line.k}"]`) : $(`.gmoves [data-p="${line.from}"]`));
  const gc = $('.gcur'); if (gc) gc.style.left = ((line ? line.from : cur) / Math.max(1, N) * 100).toFixed(2) + '%';
  // one main button and at most one quiet one: in a line, back to the game (and away with a line of the reader's own)
  const q = $('#quiet'), m = $('#main'), best = g.ana && !line && cur && g.ana.best && g.ana.best[cur - 1];
  if (line) { q.hidden = line.kind !== 'own'; q.textContent = W.removeLine; m.hidden = false; m.textContent = W.toGame; }
  else { q.hidden = !(best && (!label || ARROW.includes(label))); q.textContent = W.showLine; const next = nextKey(); m.hidden = !A.keys.length; m.textContent = next == null ? W.toStart : W.nextKey; }
  if (!g.ana) $('.gacts').hidden = !line;
  root.classList.toggle('gin', !!line);
  think(); paintEval();
}
// what changes when the engine says something: the bar, the eval chip, a few words while there is none, the arrow. (The board's other marks are
// left alone: a piece may be picked up.)
function paintEval() {
  const e = evHere(), wrap = $('.gboard'), chips = $('.gchips'), t = tried();
  // (a position never searched has no bar, not a level one; a plain game shows the bar's place only in a line of the reader's own)
  wrap.style.setProperty('--w', (e ? e.w : 50).toFixed(1) + '%'); wrap.classList.toggle('noev', !e);
  for (const bar of wrap.querySelectorAll('.evh, .evv')) bar.hidden = !(A.anyEv || e || (line && line.kind === 'own'));
  const was = chips.querySelector('.gevn'); if (was) was.remove();
  if (e && chips.childNodes.length) {
    const n = el('bdi', 'gevn', e.text); n.dir = 'ltr'; n.dataset.adv = /^(-|0-1)/.test(e.text) ? 'b' : /^\+?0\.0$/.test(e.text) ? 'eq' : 'w'; if (/M\d/.test(e.text)) n.dataset.mate = '1'; chips.append(n);
  }
  const note = $('.gengine');
  if (note) { const state = t && !t.over && !e ? engine.state() : ''; note.textContent = state === 'failed' ? W.engineOff : state === 'loading' ? W.engineLoad : ''; note.hidden = !note.textContent; }
  replyArrow();
}
// the line on the board, so that it is clear this is not the game: its name and its moves, the ones played so far in bold
function lineText() {
  const p = el('p', 'gline'), name = { best: W.betterLine, reply: W.follows, side: W.sideLine, own: W.ownLine }[line.kind], moves = el('bdi', 'gpv'); moves.dir = 'ltr';
  line.sans.forEach((san, i) => { const t = i && line.fens[i].split(' ')[1] === 'b' ? san : numbered(line.fens[i], san); moves.append(el(i < line.k ? 'b' : 'span', '', t), ' '); });
  p.append(el('span', 'soft', `${name}: `), moves); return p;
}
const nextKey = () => A.keys.find(p => p > (line ? line.from : cur));
// a tap far down the page (the list): the board must be in sight
const toBoard = () => { if ($('.gboard').getBoundingClientRect().top < 0) window.scrollTo({ top: 0, behavior: 'smooth' }); };

const turn = () => {
  flip = !flip;
  board.destroy(); board = newBoard(here().fen); board.at = `${here().key}:${here().n}`; paint();
};
root.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !g) return;
  if (b.dataset.p) { go(+b.dataset.p); if (g.ana) toBoard(); return; }
  if (b.dataset.v) { setSent(+b.dataset.v, +b.dataset.k); paint(); return toBoard(); }
  if (b.dataset.o) { setOwn(own.vars.find(v => v.id === +b.dataset.o), +b.dataset.k); paint(); return toBoard(); }
  if (b.id === 'flip') return turn();
  if (b.id === 'quiet') {
    if (!line) return openLine('best', cur - 1, g.ana.best[cur - 1], cur);
    const { id, from } = line; removeVar(own, id); keepOwn(); renderList(); return go(from);
  }
  if (b.id === 'proof') return openLine('reply', cur, g.ana.reply[cur - 1].slice(0, sentences(lang, A.facts, cur - 1)[0].line.pv.length), cur);
  if (b.id === 'main') { if (line) return go(line.from); const n = nextKey(); go(n == null ? 0 : n); return toBoard(); }
  ({ first: () => ends(false), prev: () => step(-1), nextm: () => step(1), last: () => ends(true) }[b.id] || (() => {}))();
});
window.addEventListener('keydown', e => {
  if (!g || !board || e.ctrlKey || e.metaKey || e.altKey) return;
  const f = { ArrowLeft: () => step(-1), ArrowRight: () => step(1), Home: () => ends(false), End: () => ends(true), f: turn, Escape: line ? () => go(line.from) : null }[e.key];
  if (f) { e.preventDefault(); f(); }
});
window.addEventListener('hashchange', open);
open();
window.__game = () => ({ cur, n: g && g.san.length, flip, fen: board && board.fen(), line: line && { kind: line.kind, k: line.k, base: line.base }, own: own.vars.length, engine: engine.state(), busy: engine.busy(), ...(g && g.ana ? { ana: true, keys: A && A.keys } : {}) }); // (the automated tests)
