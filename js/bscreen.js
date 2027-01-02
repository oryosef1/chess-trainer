// The board screen (docs/specs/2026-12-22-ui-plan.md): every screen where you answer on a board has the top bar, the board,
// one short task and the bottom bar; after the answer one word, one sentence, Next. Here: the top bar's "..." menu, the title that
// is never cut, the screen's markup and states, "Show me" on the same board, and the sentences the board proves.
import { Chess } from '../lib/chess.js';
import { PIECE_NAME, attacksFrom, seeGain, pvGain, pvToSan, classifyGame, VAL } from './core.js';
import { tradeOf, wonWords, worthWords, heldTrade, settledTrade } from './trade.js';
import { missedFact, winsSurely } from './facts.js';
import { explain, explainBetter, lessBest, laterSteps } from './explain.js';
import { trNow } from './i18n.js';

const q = (root, s) => root.querySelector(s);
// the move as chess.js plays it, or null
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const play = (c, u) => { try { return c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { return null; } };

/* ---------------- the top bar's menu ---------------- */
const DOTS = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></g></svg>';
// items: the menu's buttons (each with its words in <em class="lbl">)
export const menuHtml = items => `<button type="button" class="tmb" aria-haspopup="dialog" aria-expanded="false" aria-label="${trNow('Menu')}">${DOTS}</button><div class="tmenu" hidden><div class="tscrim"></div><div class="tsheet" role="dialog" aria-label="${trNow('Menu')}"><p class="tmsub"></p>${items}</div></div>`;

const listed = sheet => [...sheet.querySelectorAll(':scope > button')].filter(b => !b.hidden && getComputedStyle(b).display !== 'none');
let opened = null; // the bar whose menu is open: a screen that repaints itself (a drill dropping a stale item) keeps it open
function openMenu(bar) {
  opened = bar;
  const tt = q(bar, '.tt'), sheet = q(bar, '.tsheet'), title = q(tt, 'b');
  // the session's sub line (and the whole title, when the bar shows only its start) as a small first line
  const lines = [q(title, '.tmore') ? title.textContent : '', ...[...tt.querySelectorAll('small')].map(s => s.textContent)].map(s => s.trim()).filter(Boolean);
  q(sheet, '.tmsub').textContent = lines.join(' · ');
  q(bar, '.tmenu').hidden = false; bar.classList.add('mopen');
  q(bar, '.tmb').setAttribute('aria-expanded', 'true');
  const first = listed(sheet)[0]; if (first) first.focus();
}
function closeMenu(bar, refocus = true) {
  const m = q(bar, '.tmenu'); if (!m || m.hidden) return;
  if (opened === bar) opened = null;
  const inside = m.contains(document.activeElement);
  m.hidden = true; bar.classList.remove('mopen');
  const b = q(bar, '.tmb'); b.setAttribute('aria-expanded', 'false');
  if (refocus && inside) b.focus();
}
const openBar = () => document.querySelector('.topbar.mopen');
export function installMenu() {
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('.topbar .tmb, .topbar .tscrim'); if (!t) return;
    const bar = t.closest('.topbar');
    if (t.classList.contains('tmb')) openMenu(bar); else closeMenu(bar);
  });
  // a row: the menu closes before the row acts, so a sheet it opens gives the focus back to the "..." button
  document.addEventListener('click', e => {
    const t = e.target.closest && e.target.closest('.topbar .tsheet > button'); if (!t) return;
    const bar = t.closest('.topbar'); if (!bar.classList.contains('mopen')) return; // (F or A pressed with the menu closed: the focus stays where it was, or the next Enter would open the menu)
    closeMenu(bar, false); q(bar, '.tmb').focus({ preventScroll: true });
  }, true);
  window.addEventListener('keydown', e => {
    const bar = openBar(); if (!bar) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closeMenu(bar); return; }
    if (e.key !== 'Tab') { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') e.stopImmediatePropagation(); return; }
    const bs = listed(q(bar, '.tsheet')); if (!bs.length) return;
    e.preventDefault();
    const i = bs.indexOf(document.activeElement);
    bs[(i + (e.shiftKey ? -1 : 1) + bs.length) % bs.length].focus();
  }, true);
}
// no menu when it would hold only Home: then Home stands in the bar itself (Home is one tap from every screen)
function paintMenu(bar) {
  const b = q(bar, '.tmb'), sheet = q(bar, '.tsheet'); if (!b) return;
  const only = listed(sheet).every(x => x.classList.contains('home')), home = q(bar, '.home');
  if (home && only && home.parentNode === sheet) bar.insertBefore(home, b);
  else if (home && !only && home.parentNode !== sheet) sheet.insertBefore(home, q(sheet, '.tmsub').nextSibling);
  if (b.hidden !== only) b.hidden = only;
}

// Home takes its place in the same tick as the screen is drawn: a tap right after it never finds Home behind the closed menu
export const barPlace = root => root.querySelectorAll('.topbar').forEach(paintMenu);

// a screen's own rows ([id, label (html), attributes]): they replace the ones it added before
export function menuAdd(root, items) {
  const sheet = q(root, '.tsheet'); if (!sheet) return;
  sheet.querySelectorAll('[data-x]').forEach(b => b.remove());
  const size = q(sheet, '.bsz');
  for (const [id, label, attr = ''] of items.filter(Boolean)) {
    const t = document.createElement('template'); t.innerHTML = `<button type="button" id="${id}" data-x="1" ${attr}><i class="ico"></i><em class="lbl">${label}</em></button>`;
    sheet.insertBefore(t.content.firstChild, size);
  }
  barFit(root);
}

/* ---------------- the title, never cut ---------------- */
const FIT = new WeakMap();
// too long for one line: the part after ':' or '(' goes into the menu's first line, then the type gets smaller
function fitTitle(b) {
  if (!b.clientWidth) return;
  const he = !b.querySelector('.tmore') && trNow(b.textContent); // translated whole, before a cut: the dictionary has no half titles
  if (he && he !== b.textContent) b.textContent = he;
  const key = `${b.textContent}|${b.parentElement.clientWidth}`;
  if (FIT.get(b) === key) return;
  b.classList.remove('t17', 't14');
  if (b.querySelector('.tmore')) b.textContent = b.textContent;
  const over = () => b.scrollWidth > b.clientWidth;
  if (over()) {
    const m = /^(.+?)(\s*(?::\s|\().*)$/.exec(b.textContent);
    if (m) { const tail = document.createElement('span'); tail.className = 'tmore'; tail.textContent = m[2]; b.textContent = m[1]; b.appendChild(tail); }
  }
  if (over()) b.classList.add('t17');
  if (over()) { b.classList.remove('t17'); b.classList.add('t14'); }
  FIT.set(b, key);
}
export function barFit(root) {
  for (const bar of root.querySelectorAll('.topbar')) {
    paintMenu(bar); const b = q(bar, '.tt b'); if (b) fitTitle(b);
    if (!opened || opened.isConnected) continue;
    const same = b && q(opened, '.tt b')?.textContent === b.textContent && q(bar, '.tmb') && !q(bar, '.tmb').hidden;
    opened = null; if (same) openMenu(bar);
  }
}

/* ---------------- a button that turns into another one ---------------- */
// Where a button stood, another one comes up (Next move -> Next, Skip -> Next, Hint -> Show move): for a moment it takes no tap,
// so the second of two quick taps doesn't press what he never read. A Next that just appeared waits too, wherever it is. Only the
// pointer waits: keys and el.click() go through, and a test's click waits as a finger would.
const BAR_BUTTONS = ':is(#act, #actions, .actions) button, #nx, #next', HOLD = 350;
export function barGuard(root) {
  let was = [], gone = []; // the buttons on screen at the last change, and the ones that left in the last moment
  const over = (o, r) => { const x = r.left + r.width / 2, y = r.top + r.height / 2; return x >= o.r.left && x <= o.r.right && y >= o.r.top && y <= o.r.bottom; };
  new MutationObserver(() => {
    const t = performance.now(), now = [];
    for (const el of root.querySelectorAll(BAR_BUTTONS)) { const r = el.getBoundingClientRect(); if (r.width) now.push({ el, name: `${el.id}|${el.textContent}`, r }); }
    gone = [...gone.filter(o => t - o.t < HOLD), ...was.filter(o => !now.some(b => b.el === o.el && b.name === o.name)).map(o => ({ ...o, t }))];
    for (const b of now) {
      if (was.some(o => o.el === b.el && o.name === b.name)) continue;
      const under = [...was, ...gone].filter(o => over(o, b.r));
      const changed = under.length && !under.some(o => o.name === b.name); // (the same button drawn again takes every tap)
      if (!changed && !((b.el.id === 'nx' || b.el.id === 'next') && !was.some(o => o.el === b.el))) continue;
      b.el.style.pointerEvents = 'none'; clearTimeout(b.el.holdT); b.el.holdT = setTimeout(() => { b.el.style.pointerEvents = ''; }, HOLD);
    }
    was = now;
  }).observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
}

/* ---------------- a second Hint ---------------- */
// After the first Hint the same button shows the answer, and it says so before it is pressed (keep the label in the screen's ask() too)
export const hintNext = (label = 'Show move') => { const b = document.querySelector('#hintb, #hint'); if (b) b.textContent = label; };

/* ---------------- a check that takes long ---------------- */
// A slow engine is no error: after a few seconds "Show me" takes the quiet buttons' place and works at once; after a check that
// failed it stands there beside trying again. Using it is never a miss (the screen grades nothing for it).
export const SLOW_AFTER = 3000;
export function offerShow(row, onShow) {
  if (!row) return;
  clearOffer(row);
  const quiet = [...row.querySelectorAll('button.alt')]; quiet.forEach(b => { b.style.display = 'none'; });
  const b = document.createElement('button'); b.type = 'button'; b.className = 'alt'; b.id = 'checkshow'; b.textContent = 'Show me';
  row.insertBefore(b, row.firstChild);
  row.offShow = () => { row.offShow = null; b.remove(); quiet.forEach(x => { x.style.display = ''; }); };
  b.onclick = () => { clearOffer(row); onShow(); };
}
// (a check still waiting to offer it on this row offers it no more)
export const clearOffer = row => { if (!row) return; clearTimeout(row.offTimer); if (row.offShow) row.offShow(); };
// work: the check under way; drop: lets it go. -> its value, or { ok: null, shown: true } when "Show me" was tapped first
export function slowCheck(work, { row, drop, delay = SLOW_AFTER }) {
  clearOffer(row);
  return new Promise((done, fail) => {
    let mine = null; // its own offer: a check that answers late takes no later one away
    const t = setTimeout(() => { offerShow(row, () => { done({ ok: null, shown: true }); drop(); }); mine = row && row.offShow; }, delay);
    if (row) row.offTimer = t;
    const end = () => { clearTimeout(t); if (mine && row.offShow === mine) mine(); };
    work.then(v => { end(); done(v); }, e => { end(); fail(e); });
  });
}

/* ---------------- the screen ---------------- */
// header: the top bar; the question (#prompt) stands above the instruction or note (#msg); before: what stands above the board on every state; nav: the step buttons under it; extra: above the task
export const bsHtml = (header, { before = '', nav = '', extra = '', small = '' } = {}) => `${header}<div class="boardwrap">${before}<div class="board" id="b"></div>${nav}</div>
    <section class="panel bs" data-bs="ask">${extra}<div class="bsay"><p class="prompt" id="prompt"></p><p class="msg" id="msg"></p><p class="say" id="say"></p><div id="why" class="explain"></div></div><p class="bsmall" id="bsmall">${small}</p><div class="row" id="act"></div></section>`;

// [id, label, kind ('main' | 'alt'), attributes]; the quiet one first, the main one last
export const btns = (...list) => list.filter(Boolean).map(([id, label, kind = 'main', attr = '']) => `<button type="button" id="${id}"${kind === 'main' ? '' : ` class="${kind}"`}${attr}>${label}</button>`).join('');

// state: ask | checking | right | wrong | show. Only what is given changes; msg is the one word after an answer, a short note before it.
export function bsSet(root, state, { msg, say, small, act, why, prompt } = {}) {
  const p = q(root, '.bs'); if (!p) return;
  p.dataset.bs = state;
  const m = q(p, '#msg');
  if (msg === undefined && (state === 'right' || state === 'wrong')) msg = state === 'right' ? 'Right' : 'Not this';
  if (msg !== undefined) { m.textContent = msg; m.className = `msg${state === 'right' ? ' ok' : state === 'wrong' && msg !== 'Answer' ? ' bad' : ''}`; } // (an answer he asked for is not a mistake: no red)
  if (prompt !== undefined) q(p, '#prompt').textContent = prompt;
  if (say !== undefined) q(p, '#say').textContent = say;
  if (why !== undefined) q(p, '#why').innerHTML = why;
  if (small !== undefined) q(p, '#bsmall').innerHTML = small;
  if (act !== undefined) q(p, '#act').innerHTML = act;
}

// "Show me": the line on the same board, one move a tap, one sentence a move. demo: the app's boardDemo (it draws the positions, and
// "Analyze from here" follows it). done: [id, label] of the button on the last step; onDone: its tap; onBack: Back before the first move;
// tail: what the small line keeps after the move and the count.
// first: the sentence of the first move, when the board alone proves none. says: the sentences, one a move, when the caller has its own.
// leave: [id, label, tap], the way on that is the main button on every step of the line. The quiet button then goes forward (the next move,
// then done), on the last step back; mid-line the step back is a "..." row (and the left arrow key).
export async function showLine(root, { demo, start, moves, me, done = ['nx', 'Next'], onDone, onBack = null, tail = '', first = '', says = null, leave = null }) {
  const c = new Chess(start), fens = [start], ucis = [];
  for (const u of moves) { if (!play(c, u)) break; fens.push(c.fen()); ucis.push(u); }
  const sans = pvToSan(start, ucis, ucis.length);
  const host = document.createElement('div'); host.id = 'sd'; host.hidden = true; q(root, '.bsay').appendChild(host);
  const draw = demo(host, { start, moves: ucis, me, quiet: true });
  const step = async k => {
    const mine = k ? fens[k - 1].split(' ')[1] === me : false, more = k < ucis.length;
    const back = ['showback', k === 0 && onBack ? 'Back to the answer' : 'Previous move', 'alt', k === 0 && !onBack ? ' disabled' : '']; // (named for where it goes: the top arrow leaves the session)
    const on = more ? ['shownext', 'Next move'] : done;
    // the quiet button of a line that can be left at any step: forward while there is a forward, then back
    const quiet = leave && (more || done[0] !== leave[0]) ? [on[0], on[1], 'alt'] : back;
    bsSet(root, 'show', {
      msg: '', say: !k ? '' : says ? says[k - 1] || '' : moveSay(fens[k - 1], ucis[k - 1], mine) || (k === 1 ? first : ''), why: '', small: `<span dir="ltr" data-notr>${k ? `${moveNo(fens[k - 1])}${sans[k - 1]} · ` : ''}${k} / ${ucis.length}</span>${tail ? ` · ${tail}` : ''}`,
      act: leave ? btns(quiet, [leave[0], leave[1]]) : btns(back, on),
    });
    q(root, '#why').appendChild(host);
    if (leave) backRow(root, quiet !== back && !back[3] ? back[1] : null);
    const bk = q(root, '#showback'); if (bk) bk.onclick = () => (k === 0 ? onBack && onBack() : step(k - 1));
    const n = q(root, `#${on[0]}`); if (n) n.onclick = () => (more ? step(k + 1) : onDone && onDone());
    if (leave && (more || done[0] !== leave[0])) q(root, `#act #${leave[0]}`).onclick = leave[2];
    await draw(k);
  };
  await step(ucis.length ? 1 : 0);
}
// A line told at its stops (the opening fixer): the board plays the moves between two stops by itself, one each STOP_MS (with reduced motion it
// jumps), and next and back go by stops. stops: [{ at (moves played), box (html under the board), draw() (arrows and marks) }], in order.
export const STOP_MS = 700;
export async function showStops(root, { demo, start, moves, me, stops, begin = 0, done, onDone, head = '', tail = '', state = 'show' }) { // state: the sheet's look (right, wrong, show)
  const host = document.createElement('div'); host.id = 'sd'; host.hidden = true; q(root, '.bsay').appendChild(host);
  const draw = demo(host, { start, moves, me, quiet: true });
  const still = () => !!window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let at = 0, turn = 0;
  const go = async i => {
    const s = stops[i], from = stops[at].at, mine = ++turn, more = i < stops.length - 1;
    at = i;
    const on = more ? ['shownext', 'Next'] : done;
    // (a count only where there is more than one stop to go to)
    bsSet(root, state, { msg: head, say: '', why: '', small: [stops.length > 2 ? `<span dir="ltr" data-notr>${i} / ${stops.length - 1}</span>` : '', tail].filter(Boolean).join(' · '), act: btns(['showback', 'Back', 'alt', i ? '' : ' disabled'], on) });
    const why = q(root, '#why'); why.appendChild(host);
    q(root, '#showback').onclick = () => i && go(i - 1);
    q(root, `#${on[0]}`).onclick = () => (more ? go(i + 1) : onDone && onDone());
    for (let k = from + 1; k < s.at && !still(); k++) { const t = Date.now(); await draw(k); await wait(Math.max(0, STOP_MS - (Date.now() - t))); if (turn !== mine || !host.isConnected) return; }
    await draw(s.at);
    if (turn !== mine || !host.isConnected) return;
    why.insertAdjacentHTML('afterbegin', s.box); s.draw();
  };
  await draw(0);
  await go(begin);
}
// the step back as a "..." row, beside the screen's own rows; null takes it away
function backRow(root, label) {
  const sheet = q(root, '.tsheet'); if (!sheet) return;
  sheet.querySelector('#showback')?.remove();
  if (!label) return;
  const t = document.createElement('template'); t.innerHTML = `<button type="button" id="showback" data-x="1"><i class="ico"></i><em class="lbl">${label}</em></button>`;
  sheet.insertBefore(t.content.firstChild, q(sheet, '.bsz'));
  barFit(root);
}
const moveNo = fen => { const f = fen.split(' '); return `${f[5]}${f[1] === 'w' ? '.' : '...'} `; };

/* ---------------- sentences the board proves ---------------- */
// what a move does, as far as the board shows it: mate, a capture, check, a new attack on a piece that can be won. '' when nothing is certain.
export function moveSay(fen, uci, mine, played = null) { // played: the move made instead: what it does too is not said as the better one's point
  const c = new Chess(fen), mv = play(c, uci); if (!mv) return '';
  if (c.isCheckmate()) return `${mv.san} is checkmate.`;
  const me = fen.split(' ')[1];
  if (mine) {
    const out = explainBetter({ fenBefore: fen, best: uci, betterLine: [uci], betterEval: null, me, afterBadLine: null, punishFirst: null, punishSan: null, played: played === uci ? null : played });
    return out[0] && out[0].startsWith(mv.san + ' ') ? out[0] : '';
  }
  const did = [];
  if (mv.captured) did.push(`takes your ${PIECE_NAME[mv.captured]}`);
  if (c.inCheck()) did.push('gives check');
  const was = new Set(attacksFrom(new Chess(fen), mv.from)), after = c.fen(), hits = [];
  for (const sq of attacksFrom(c, mv.to)) {
    const p = c.get(sq);
    if (p && p.color !== me && p.type !== 'k' && seeGain(after, sq) >= 2 && !was.has(sq)) hits.push(`${PIECE_NAME[p.type]} on ${sq}`);
  }
  if (hits.length) did.push(`attacks your ${hits.join(' and ')}`);
  return did.length ? `${mv.san} ${did.join(' and ')}.` : '';
}
// the one sentence of a solved (or shown) line: a mate, else what it wins by its end, else what the first move does.
// credit: the piece the move before this position took ('' none): winning no more than that back is no win
export function solveSay(fen, line, credit = '') {
  const me = fen.split(' ')[1], first = line.length ? moveSay(fen, line[0], true) : '';
  if (/is checkmate\.$/.test(first)) return first;
  const c = new Chess(fen); let n = 0;
  for (const u of line) { if (!play(c, u)) break; n++; }
  if (c.isCheckmate() && c.turn() !== me) return 'It ends in checkmate.';
  // (not while he can still take a piece back: the line ends before the swap does)
  const loose = c.board().flat().some(p => p && p.color === me && p.type !== 'k' && c.turn() !== me && seeGain(c.fen(), p.square) >= 2);
  const gain = pvGain(fen, line, me, n).gain, t = gain >= 1 && !loose ? tradeOf(fen, line, me === 'w' ? 'b' : 'w', n, credit) : null, named = wonWords(t);
  const words = named.split(' ').length > 10 ? worthWords(t.net) : named; // (longer than that, the answer passes its 25 words)
  if (gain >= 2 && words) return `In the end you have won ${words}.`;
  if (gain >= 2 && t && credit && t.net === 0) return 'In the end you have won the material back.'; // (a queen he had just taken from me)
  // a bare check hides the gain: say there is one when the line ends ahead with its captures played out and the check wins it against
  // every answer; name it when the line got there
  if (gain >= 1 && settledTrade(fen, line, me === 'w' ? 'b' : 'w', n).net >= 1 && /^\S+ gives check\.$/.test(first) && winsSurely(fen, line[0], 1 + (VAL[credit] || 0), line)) return words ? `In the end you have won ${words}.` : first.replace(/\.$/, ' and wins material.');
  return first || (words ? `In the end you have won ${words}.` : 'That was the best move.');
}
export const words = s => String(s).split(/\s+/).filter(w => /[A-Za-z֐-׿]/.test(w)).length;
// the first of the candidate sentences (most concrete first) that is short enough to stand alone
export const oneSentence = (list, max = 18) => list.find(s => s && words(s) <= max && !/[.!?] +[A-Z]/.test(s)) || '';
// The one sentence of a reason, when it is short enough to be the one sentence of an answer: the first, unless that is a bare word of up
// to four words that points at nothing ("Step back now.") and the one after it says why. (In Hebrew the stop may sit inside a move's isolate.)
const sentences = t => String(t || '').split(/(?<=[.!?]⁩?)\s+(?=[A-Z֐-׿⁦])/);
const points = s => /\b(pawn|knight|bishop|rook|queen|king|piece|mate|check|fork|pin|centre|file|diagonal)|(?<![A-Za-z])[a-h][1-8](?![0-9])/i.test(s);
const reasonAt = ([a, b], max) => (b && words(a) <= 4 && !points(a) && points(b) && words(b) <= max && !/^(Next|If|Do not)\b/.test(b) ? 1 : 0); // (those three go on with a plan, they are not the why)
// `en`: the English of a translated `text`; the choice is made on it, and the same sentence is taken from the translation
export const oneLine = (text, max = 17, en = text) => { const all = sentences(text), src = sentences(en), s = all[src.length === all.length ? reasonAt(src, max) : 0]; return s && words(s) <= max ? s : ''; };
// what does not fit in one sentence, kept until "Show me" (#more) is tapped
export const moreBox = html => (html ? `<div class="bmore" hidden>${html}</div>` : '');
// keep: the sentence stays (a drill whose rows say more, not the same again)
let opened2 = null;
export const onMore = fn => { opened2 = fn; }; // what the app does once the rows are open (it scrolls to the start of the answer)
export function wireMore(root, keep = false) {
  const b = q(root, '#more'); if (!b) return;
  b.onclick = () => { b.remove(); q(root, '.bmore').hidden = false; if (!keep) q(root, '#say').textContent = ''; if (opened2) opened2(root); };
}
// an explanation line that points at something on the board (a piece, a square, a mate), not only "you are worse"
const STEP = /^(?:Then|You play|You take it:|You have to move it:|You must answer the check:) \S+\.$/; // (js/explain.js: the line told move by move)
export const concrete = s => !STEP.test(s) && /\b(pawn|knight|bishop|rook|queen|king|mate(?!ri)|check|fork|pin|castle)|\b[a-h][1-8]\b/i.test(s);

// The one sentence of a wrong move in a puzzle, never giving the solution away (`hide`: the moves that must not be named). `mine`: the search
// of the position before the move ({ b, l }); `reply`: the first line searched after it. (app.js solvePuzzle)
export function puzzleWhy({ before, after, uci, san, me, mine, reply, hide, w0, w1 }) {
  let why = [];
  if (mine && reply) {
    const mini = { startFen: before, color: me, san: [san], uci: [uci], clk: [], tc: '0', ev: [mine, { b: reply.pv[0], l: [reply] }] };
    const ev = classifyGame(mini).events[0];
    const x = ev ? explain(mini, ev) : null;
    const later = laterSteps(x);
    if (x && ev.kind !== 'missed') why = lessBest(x, ...hide).filter(l => !later.has(l) && !/^You were |forced mate|mate in \d/i.test(l));
  }
  const pv = reply ? reply.pv || [] : [];
  // his answer in words, but "takes your ..." only when the line ends with me down material (a recapture is no loss)
  let answer = pv.length ? moveSay(after, pv[0], false) : '';
  // nor when it only takes back, on the same square, no more than my move took there
  if (/ takes your /.test(answer)) {
    const c = new Chess(before), m = play(c, uci), took = (m && m.captured) || '';
    const retake = took && pv[0].slice(2, 4) === m.to && VALUE[c.get(m.to).type] <= VALUE[took];
    if (retake || heldTrade(after, pv, me, 6, took).net < 1) answer = '';
  }
  const missed = mine && mine.l[0] ? missedFact(before, uci, mine.l[0].pv[0], san) : '';
  return oneSentence(why.filter(concrete), 16) || answer || missed || oneSentence(why, 16) ||
    (w0 - w1 < 10 ? `${san} is not bad, but there is a stronger move.` : `${san} is a mistake: your winning chances drop from ${Math.round(w0)}% to ${Math.round(w1)}%.`);
}
