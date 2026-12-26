// Motion for every look (docs/specs/2026-12-17-looks.md, "Motion"). No app state: the app calls these, the CSS is css/motion.css.
// Nothing here ever moves or resizes what is on a screen: the effects are painted over it, and the real text and nodes are final at once.
// Off under prefers-reduced-motion: reduce, and under webdriver (the tests) unless the address has `motion` in its query.

const win = () => typeof window !== 'undefined' && typeof document !== 'undefined';
export function on() {
  try {
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    if (typeof navigator !== 'undefined' && navigator.webdriver && !/[?&]motion\b/.test((typeof location !== 'undefined' && location.search) || '')) return false;
  } catch (e) { return false; }
  return true;
}

const css = name => { try { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); } catch (e) { return ''; } };
const ms = (name, fallback) => { const v = css(name), n = parseFloat(v); return !v || isNaN(n) ? fallback : /ms$/.test(v) ? n : /s$/.test(v) ? n * 1000 : n; };
const rtl = () => typeof document !== 'undefined' && document.documentElement.dir === 'rtl';

/* ---- screen transitions ---- */
// things that hold position:fixed inside #view: a screen with one of them does not slide (a transform on its ancestor would move it)
const FIXED = '.actions, #act, #actions, .roast, .sheet, .leavebar, [data-fixed]';
let enterTimer = 0;
// dir: 1 = deeper (from the inline end), -1 = shallower (from the inline start), 0 = another tab: no motion; mirrored under dir=rtl.
// Never a fade from nothing: the page went blank for a frame and faded in on every tap, a blink (seen 2026-12-22: navigating did not feel good).
// The new page is there in full at the first frame; it only slides the last few pixels into place.
export function enter(view, dir = 1) {
  if (!win() || !view || !on()) return;
  clearTimeout(enterTimer); delete view.dataset.enter;
  if (!dir || view.querySelector(FIXED)) return;
  const dx = (dir < 0 ? -1 : 1) * (rtl() ? -1 : 1) * 16;
  view.style.setProperty('--m-dx', dx + 'px');
  view.dataset.enter = 'move';
  const end = () => { delete view.dataset.enter; view.style.removeProperty('--m-dx'); };
  enterTimer = setTimeout(end, ms('--dur-m', 220) + 60);
}

/* ---- count-ups ---- */
// where a count starts: the last value shown this session, else 20% below (never 0 for a rating); a value already shown does not count
export function countFrom(last, to, { rating = false, dec = 0 } = {}) {
  if (typeof last === 'number' && !isNaN(last)) return last;
  if (!to) return 0;
  const k = 10 ** dec, from = Math.ceil(to * 0.8 * k - 1e-9) / k;
  return rating && from <= 0 ? to : Math.min(from, to);
}
export const willCount = (last, to, o) => countFrom(last, to, o) !== to;
// the first number in a text, with what is around it
export function parseCount(t) {
  const m = /(\d+(?:\.(\d+))?)/.exec(String(t ?? '')); if (!m) return null;
  return { pre: t.slice(0, m.index), num: parseFloat(m[1]), dec: m[2] ? m[2].length : 0, post: t.slice(m.index + m[1].length) };
}
const lastShown = new Map();
// The element's text is final already. The counting is painted over it: while it runs the real digits are transparent and an ::after shows
// data-cv (an attribute, so the i18n observer, which watches text, sees nothing). Reads the text each frame, so a Hebrew translation is kept.
export function count(el) {
  if (!win() || !el || el.dataset.cdone === el.textContent) return;
  const key = el.dataset.count, p = parseCount(el.textContent); if (!p) return;
  const last = key ? lastShown.get(key) : undefined, o = { rating: /^rating/.test(key || ''), dec: p.dec };
  if (key) lastShown.set(key, p.num);
  el.dataset.cdone = el.textContent;
  if (!on() || !willCount(last, p.num, o)) return;
  const from = countFrom(last, p.num, o), dur = ms('--dur-l', 480), t0 = performance.now(), k = 10 ** p.dec;
  el.style.setProperty('--m-c', getComputedStyle(el).color);
  const text = v => el.textContent.replace(/\d+(?:\.\d+)?/, v.toFixed(p.dec));
  const stop = () => { el.classList.remove('m-cu', 'm-rel'); el.removeAttribute('data-cv'); el.style.removeProperty('--m-c'); };
  if (getComputedStyle(el).position === 'static') el.classList.add('m-rel');
  el.classList.add('m-cu'); el.setAttribute('data-cv', text(from));
  const step = now => {
    if (!el.isConnected) return;
    const t = Math.min(1, (now - t0) / dur), e = 1 - (1 - t) ** 3;
    if (t >= 1) return stop();
    el.setAttribute('data-cv', text(Math.round((from + (p.num - from) * e) * k) / k));
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* ---- label pop ---- */
const popSeen = new Set();
export const popFirst = key => { if (!key || popSeen.has(key)) return false; popSeen.add(key); return true; };
export const resetSeen = () => { popSeen.clear(); lastShown.clear(); };
export function pop(el) {
  if (!win() || !el || !on() || !popFirst(el.dataset.k)) return;
  el.dataset.pop = '';
  setTimeout(() => el.removeAttribute('data-pop'), ms('--dur-m', 220) + 80);
}

/* ---- right and wrong ---- */
function layer() {
  let l = document.getElementById('m-fx');
  if (!l) { l = document.createElement('div'); l.id = 'm-fx'; l.setAttribute('aria-hidden', 'true'); document.body.appendChild(l); }
  return l;
}
const last = sel => { const a = document.querySelectorAll(sel); return a.length ? a[a.length - 1] : null; };
// a ring of small dots in --ok over the board of this screen, else the last message
export function good() {
  if (!win() || !on()) return;
  const live = window.__tb && window.__tb.el, t = (live && live.isConnected && live.closest('#view') && live) || last('#view .board') || last('#view .msg'); if (!t) return;
  const r = t.getBoundingClientRect(); if (!r.width) return;
  const b = document.createElement('div'); b.className = 'm-burst';
  b.style.left = r.left + r.width / 2 + 'px'; b.style.top = r.top + r.height / 2 + 'px';
  const R = Math.max(24, Math.min(r.width, r.height) * 0.3), N = 14;
  for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2, d = document.createElement('i');
    d.style.setProperty('--x0', Math.cos(a) * R * 0.6 + 'px'); d.style.setProperty('--y0', Math.sin(a) * R * 0.6 + 'px');
    d.style.setProperty('--x1', Math.cos(a) * R * 1.5 + 'px'); d.style.setProperty('--y1', Math.sin(a) * R * 1.5 + 'px');
    b.appendChild(d);
  }
  layer().appendChild(b);
  const done = () => b.remove();
  b.firstElementChild.addEventListener('animationend', done); setTimeout(done, 1200); // (the timer is only a safety net)
}
// a 250ms shake of the message (never the board: clicks by coordinates must still land)
export function bad() {
  if (!win() || !on()) return;
  const m = last('#view .msg'); if (!m) return;
  m.dataset.mshake = ''; // an attribute, not a class: the screen sets className right after
  setTimeout(() => m.removeAttribute('data-mshake'), 280);
}

/* ---- the art's effects (README "Our own pictures"): each is spawned once (its key), drawn by CSS from its age and removed when it ends.
   Light on purpose: a few nodes and a composited transform each, no canvas, no work per frame in JS; nothing flashes. ---- */
const fxSeen = new Set();
const fxFirst = key => { if (key == null) return true; if (fxSeen.has(key)) return false; fxSeen.add(key); return true; };
export const fxReset = () => fxSeen.clear();
const boxOf = el => { if (!el || !el.isConnected) return null; const r = el.getBoundingClientRect(); return r.width ? r : null; };
const gone = (n, t) => setTimeout(() => n.remove(), t);
// Brilliant: a ring and eight small sparkles out of the badge's square, about 600ms
export function sparkle(el, key) {
  if (!win() || !on()) return;
  const r = boxOf(el); if (!r || !fxFirst(key)) return;
  const b = document.createElement('div'); b.className = 'm-spark';
  b.style.left = r.left + r.width / 2 + 'px'; b.style.top = r.top + r.height / 2 + 'px'; b.style.setProperty('--rs', Math.round(r.width) + 'px');
  const R = Math.max(20, r.width * 1.15), N = 8;
  let h = '<b></b>';
  for (let i = 0; i < N; i++) {
    const a = (i / N + 0.06) * Math.PI * 2, d = R * (i % 2 ? 0.78 : 1.12);
    h += `<i style="--x1:${(Math.cos(a) * d).toFixed(1)}px;--y1:${(Math.sin(a) * d).toFixed(1)}px;--s:${i % 2 ? 0.7 : 1};--dl:${(i % 3) * 30}ms"></i>`;
  }
  b.innerHTML = h; layer().appendChild(b); gone(b, 900);
}
// Blunder: the badge shakes and a crack runs across it, 300ms at most; the badge only (never the screen or the board)
export function crack(el, key) {
  if (!win() || !on()) return;
  const r = boxOf(el); if (!r || !fxFirst(key)) return;
  el.dataset.mcrack = ''; setTimeout(() => el.removeAttribute('data-mcrack'), 300);
  const c = document.createElement('div'); c.className = 'm-crack';
  c.style.left = r.left + 'px'; c.style.top = r.top + 'px'; c.style.width = r.width + 'px'; c.style.height = r.height + 'px';
  const P = ['M13.5 1 10.8 8.4 14.6 11.2 9.6 16 12.6 23', 'M14.6 11.2 19.5 12.8', 'M10.8 8.4 5.5 7.2'];
  c.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${P.map(d => `<path class="h" pathLength="1" d="${d}"/>`).join('')}${P.map(d => `<path pathLength="1" d="${d}"/>`).join('')}</svg>`;
  layer().appendChild(c); gone(c, 320);
}
// Confetti over the screen: a drill session with 80% or more right, a lesson, a rank-up, a won sparring play-out. In the look's colours, about 2s.
const CONF = ['--acc', '--brand', '--ok', '--a-openings', '--a-tactics', '--a-lessons', '--a-calc', '--a-mine'];
export function confetti(key) {
  if (!win() || !on() || !fxFirst(key)) return;
  const N = innerWidth < 600 ? 36 : 56, b = document.createElement('div'); b.className = 'm-conf';
  let h = '';
  for (let i = 0; i < N; i++) {
    const x = (i + Math.random()) / N * 100, dx = (Math.random() - 0.5) * 180, rot = (Math.random() - 0.5) * 760, t = 1300 + Math.random() * 600, d = Math.random() * 280;
    h += `<i${i % 5 === 0 ? ' class="o"' : ''} style="left:${x.toFixed(1)}%;--dx:${dx.toFixed(0)}px;--r:${rot.toFixed(0)}deg;--t:${t.toFixed(0)}ms;--d:${d.toFixed(0)}ms;--c:var(${CONF[i % CONF.length]})"></i>`;
  }
  b.innerHTML = h; layer().appendChild(b); gone(b, 2400);
}
// The day's plan is done: a small flame in a corner of host. The first time (its key) it lights and flickers a little; a redraw shows it steady.
export function flame(host, key) {
  if (!win() || !host || !on() || host.querySelector('.m-flame')) return;
  const f = document.createElement('i'); f.className = 'm-flame'; f.setAttribute('aria-hidden', 'true');
  // two tongues of fire, their colours the look's (css/motion.css: --bad to --acc to --acc-hi)
  f.innerHTML = '<svg viewBox="0 0 24 32"><defs><linearGradient id="m-flame-g" x1="0" y1="1" x2="0" y2="0"><stop offset="0" class="s0"/><stop offset=".5" class="s1"/><stop offset="1" class="s2"/></linearGradient></defs>'
    + '<path class="o" d="M12.6 1.2c.9 5.1 6.9 8.3 6.9 16.1a7.5 7.5 0 0 1-15 0c0-3.9 1.8-6.4 3.3-8.9.5 2.6 1.6 4 3 4.6-.7-4.2.3-8.2 1.8-11.8z"/>'
    + '<path class="i" d="M12.3 14.6c.8 2.7 4 4 4 8.1a4.3 4.3 0 0 1-8.6 0c0-2 .9-3.3 1.9-4.6.2 1.4.9 2.1 1.8 2.4-.3-2-.1-4 .9-5.9z"/></svg>';
  if (fxFirst(key)) f.dataset.lit = '';
  host.appendChild(f);
}
// A sticker slapped onto its card: from big and faint to its place, a little past it (the look's --dur-m)
export function slap(el) {
  if (!win() || !el || !on()) return;
  el.dataset.slap = ''; setTimeout(() => el.removeAttribute('data-slap'), ms('--dur-m', 220) + 220);
}
// a move-label badge on a board: Brilliant sparkles, Blunder cracks (once per key: never again on a redraw)
export function badge(el, label, key) {
  if (label === 'brilliant') sparkle(el, key);
  else if (label === 'blunder') crack(el, key);
}

/* ---- haptic tick ---- */
export function tick(enabled = true) { if (enabled) try { typeof navigator !== 'undefined' && navigator.vibrate && navigator.vibrate(8); } catch (e) { /* not allowed */ } }

/* ---- skeletons: grey shapes of the real layout; "Loading…" is the aria-label ---- */
const bar = (w, h = 14) => `<i class="m-sk" style="width:${w};height:${h}px"></i>`;
export function skeleton(kind = 'lesson') {
  const label = typeof document !== 'undefined' && document.documentElement.lang === 'he' ? 'טוען…' : 'Loading…';
  const board = '<div class="m-sk m-sk-board"></div>';
  const body = kind === 'review' ? `<div class="m-sk-row">${bar('42%', 22)}${bar('42%', 22)}</div>${bar('90%')}${bar('75%')}${bar('85%')}${bar('60%')}`
    : kind === 'drill' ? `${board}${bar('70%', 18)}${bar('45%')}`
      : `${board}${bar('65%', 18)}${bar('92%')}${bar('80%')}`;
  return `<div class="m-skel"${on() ? ' data-on' : ''} role="status" aria-label="${label}">${body}</div>`;
}

/* ---- the screens' own markup tells what to animate: data-count and .lb[data-k], also when it arrives later ---- */
const POP = '.lb[data-k]:not(.sm)'; // the small badges of the move list are drawn all at once: they do not pop
function scan(n) {
  if (n.nodeType !== 1) return;
  if (n.matches('[data-count]')) count(n);
  if (n.matches(POP)) pop(n);
  for (const e of n.querySelectorAll('[data-count], ' + POP)) e.matches('[data-count]') ? count(e) : pop(e);
}
if (win()) {
  const seen = ms => { if (!on()) return; for (const m of ms) for (const n of m.addedNodes) scan(n); };
  const start = () => {
    const v = document.getElementById('view');
    if (v) new MutationObserver(seen).observe(v, { childList: true, subtree: true });
    new MutationObserver(seen).observe(document.body, { childList: true }); // toasts
  };
  document.body ? start() : document.addEventListener('DOMContentLoaded', start);
}
