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
// things that hold position:fixed inside #view: a screen with one of them fades only (a transform on its ancestor would move it)
const FIXED = '.actions, #act, #actions, .roast, .sheet, .leavebar, [data-fixed]';
let enterTimer = 0;
// dir: 1 = deeper (from the inline end), -1 = shallower (from the inline start); mirrored under dir=rtl
export function enter(view, dir = 1) {
  if (!win() || !view || !on()) return;
  clearTimeout(enterTimer);
  const dx = (dir < 0 ? -1 : 1) * (rtl() ? -1 : 1) * 8;
  view.style.setProperty('--m-dx', dx + 'px');
  view.dataset.enter = view.querySelector(FIXED) ? 'fade' : 'move';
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
