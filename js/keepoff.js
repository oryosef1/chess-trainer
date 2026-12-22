// A toast keeps off what it must not cover: the "Saved" line never covers a board (on any page), the XP toast never covers a title or a button.
// The stylesheet places each one; only when that place is taken does it move, to the nearest free spot beside, below or above what is there.
// The page under a toast changes (the next screen is drawn after the XP is counted, a list scrolls), so it is placed again on each change.

export const BOARDS = '.board, .seeboard, .cm-chessboard';
export const CONTROLS = '#view button, .actions, .tabs a, .topbar';
export const TITLES = '#view .topbar .tt > *, #view h1, #view h2, #view h3, #view .prompt, #view button, .actions, .tabs a, .sheet h2, .sheet button';

const hits = (r, list) => list.some(b => r.x < b.right && r.x + r.w > b.left && r.y < b.bottom && r.y + r.h > b.top);
const WRAP_MIN = 140; // a wrapping toast is not squeezed narrower than this

// t: {x, y, w, h}, where the stylesheet puts it; hard: rects it must not cover; soft: rects it keeps off when it can; view: {w, h};
// wraps: the text may take more lines in a narrower spot. -> null (stay), a new {x, y, w}, or false (there is no free spot at all).
export function freeSpot(t, hard, soft, view, { gap = 6, wraps = true } = {}) {
  if (!hits(t, hard)) return null;
  const spots = [];
  const add = (x, y, w = t.w) => {
    if (w < t.w && (!wraps || w < Math.min(WRAP_MIN, t.w))) return;
    const h = w < t.w ? t.h * Math.ceil(t.w / w) : t.h;
    const r = { x: Math.round(Math.max(4, Math.min(x, view.w - 4 - w))), y: Math.round(Math.max(4, Math.min(y, view.h - 4 - h))), w, h };
    if (!hits(r, hard)) spots.push(r);
  };
  for (const b of [...hard, ...soft]) {
    const right = view.w - 4 - (b.right + gap), left = b.left - gap - 4;
    add(b.right + gap, t.y, Math.min(t.w, right));
    add(b.left - gap - Math.min(t.w, left), t.y, Math.min(t.w, left));
    add(t.x, b.bottom + gap);
    add(t.x, b.top - gap - t.h);
  }
  if (!spots.length) return false;
  const far = r => Math.abs(r.x - t.x) + Math.abs(r.y - t.y) + (r.w < t.w ? 40 : 0);
  const clean = spots.filter(r => !hits(r, soft));
  const best = (clean.length ? clean : spots).sort((a, b) => far(a) - far(b))[0];
  return { x: best.x, y: best.y, w: best.w };
}

const live = new Map(); // toast element -> { hard, soft, base: its own inline style }
let queued = false, watching = false;

function rects(sel, not) {
  const out = [];
  for (const e of sel ? document.querySelectorAll(sel) : []) {
    if (e === not) continue;
    const r = e.getBoundingClientRect();
    if (r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < innerHeight && getComputedStyle(e).visibility !== 'hidden') out.push(r);
  }
  return out;
}

function place(el, o) {
  el.style.cssText = o.base;
  if (!el.offsetWidth) return; // empty or hidden
  // offsetLeft and offsetTop leave out the slide-in animation; the sideways shift (the XP toast is centred by one) is added
  const shift = () => { const m = getComputedStyle(el).transform; return m && m !== 'none' ? new DOMMatrixReadOnly(m).m41 : 0; };
  const t = { x: el.offsetLeft + shift(), y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
  const spot = freeSpot(t, rects(o.hard, el), rects(o.soft, el), { w: document.documentElement.clientWidth, h: innerHeight }, { wraps: getComputedStyle(el).whiteSpace !== 'nowrap' });
  if (spot === null) return;
  if (spot === false) { if (!el.classList.contains('bad')) el.style.visibility = 'hidden'; return; } // nowhere to go: an error still shows
  Object.assign(el.style, { right: 'auto', bottom: 'auto', top: spot.y + 'px' });
  if (spot.w < t.w) el.style.maxWidth = spot.w + 'px';
  el.style.left = spot.x + 'px';
  el.style.left = spot.x - shift() + 'px';
}

function again() {
  if (queued || !live.size) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; for (const [el, o] of live) { if (!el.isConnected) live.delete(el); else place(el, o); } });
}

// el: a fixed toast already in the page. hard, soft: selectors of what it must not cover, and of what it keeps off when it can.
export function keepOff(el, hard, soft = '') {
  if (!live.has(el)) live.set(el, { hard, soft, base: el.style.cssText });
  if (!watching) {
    watching = true;
    new MutationObserver(again).observe(document.body, { childList: true, characterData: true, subtree: true });
    addEventListener('scroll', again, { passive: true, capture: true });
    addEventListener('resize', again, { passive: true });
  }
  again();
}
