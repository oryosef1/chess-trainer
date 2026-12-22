// Keys on a computer (UX review 2026-12-17, finding 3): Enter presses the screen's primary button, H the hint, Esc a [data-esc] button (a state of the screen,
// such as a shown line) or else the top bar's or the page's back or close,
// A the top bar's "Analyze from here" (where the screen shows it; it works while the board waits for his move too), F its Flip board.
// Never while he types in a field, never a key held down; Enter never while the board waits for his move (no key answers for him).
// A dialog (the roast, the look picker) keeps its own keys; the "Leave?" bar takes only Esc (Stay). Each key shows in its button's title.
// The choosing is pure (keyOf, pickPrimary: tests/keys.test.mjs); the rest reads the page.

// Which one a keydown is: 'enter' | 'hint' | 'back' | 'analyze' | 'flip' | null. H, A and F by the key or by the key's place (a Hebrew layout types י, ש and כ there).
export function keyOf({ key, code, ctrlKey, metaKey, altKey, repeat }, { typing = false } = {}) {
  if (typing || repeat || ctrlKey || metaKey || altKey) return null;
  if (key === 'Enter') return 'enter';
  if (key === 'Escape') return 'back';
  if (key === 'h' || key === 'H' || code === 'KeyH') return 'hint';
  if (key === 'a' || key === 'A' || code === 'KeyA') return 'analyze';
  if (key === 'f' || key === 'F' || code === 'KeyF') return 'flip';
  return null;
}

// The primary among the candidates, in page order ({ marked: data-key="enter", bar: in the bottom action bar }): a marked one,
// else the last one of the action bar (its forward step: "Next in plan" after "Again"), else the only one. Two or more elsewhere: none.
export function pickPrimary(cands) {
  const k = cands.findIndex(c => c.marked); if (k >= 0) return k;
  for (let i = cands.length - 1; i >= 0; i--) if (cands[i].bar) return i;
  return cands.length === 1 ? 0 : -1;
}

// Enter with a control focused is that control's own (its native press), however the focus came (a click, a Tab, .focus(), a screen reader):
// a clicked filter chip keeps Enter, it never presses the screen's primary. The one exception: a ◀ ▶ step button (or the ⋯ menu's) clicked with the mouse keeps the
// focus but not Enter, so Enter is the screen's primary there (after a Tab it is the button's own). -> true when Enter is the focused control's
export const STEP = '.nav button, .bnav button, .demo button, #aprev, #anext, #sb, #sf, .topbar .tmb';
export const focusKeepsEnter = ({ control = false, step = false, viaTab = false } = {}) => !!control && (!step || !!viaTab);

// what is not the primary action: the secondary buttons, list rows, chips and the controls of the board, the move list and the top bar
const SECONDARY = '.alt, .ghost, .item, .chip, .x, .tmb, .bsz, .cnt, .rx, .opt, .dp, .dn, .opnseen';
const NOT_HERE = '.nav, .moves, .chips, .board, .demo, .tabs, .topbar, .linemoves, .pagehead, [role="dialog"]';
const HINT = '[data-key="h"], #hintb, #hint, #chint';
// on screen: a box, and no hidden ancestor (a closed <details> keeps its content laid out but hidden, which only checkVisibility sees)
const shown = el => !!el && (el.checkVisibility ? el.checkVisibility({ visibilityProperty: true }) : el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden');
const usable = b => !b.disabled && shown(b);

export function primaryButton(root) {
  const bs = [...root.querySelectorAll('button')].filter(b => !b.matches(SECONDARY) && !b.closest(NOT_HERE) && usable(b));
  const i = pickPrimary(bs.map(b => ({ marked: b.dataset.key === 'enter', bar: !!b.closest('.actions') })));
  return i < 0 ? null : bs[i];
}
// every button on screen that is drawn filled, as a screen's main one (js/app.js: a list beside a detail keeps only one)
export const mainButtons = root => [...root.querySelectorAll('button')].filter(b => !b.matches(SECONDARY) && !b.closest(NOT_HERE) && shown(b)
  && (b.dataset.key === 'enter' || !!b.closest('.actions') || b.matches('.t2main, :not([class]), [class=""]')));
export const hintButton = root => [...root.querySelectorAll(HINT)].find(usable) || null;
export function backButton() {
  const lb = document.getElementById('leavebar'); if (lb) return lb.querySelector('#lstay');
  // a button marked data-esc leaves a state of the screen first (the review's "Back to the game" from a shown line), then the top bar's back
  for (const q of ['[data-esc]', '.topbar .x', '.pagehead a.back', 'main#view > .t2 .t2back']) { const b = [...document.querySelectorAll(q)].find(q === '[data-esc]' ? usable : shown); if (b) return b; }
  return null;
}
// (in the top bar's closed menu: usable while its bar is on screen)
const inMenu = b => (b.closest('.tmenu') ? !b.disabled && !b.hidden && shown(b.closest('.topbar')) : usable(b));
export const analyzeButton = () => [...document.querySelectorAll('.topbar .ana')].find(inMenu) || null;
export const flipButton = () => [...document.querySelectorAll('.topbar .flip')].find(inMenu) || null;

const TITLE = { enter: 'Enter', hint: 'H', back: 'Esc', analyze: 'A', flip: 'F' }, ARIA = { enter: 'Enter', hint: 'H', back: 'Escape', analyze: 'A', flip: 'F' };
// root: the page (#view); boardWaits(): the board takes a move now
export function installKeys({ root, boardWaits = () => false }) {
  const typingIn = t => !!(t && t.closest && t.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]'));
  // an open dialog: a page one on screen, or the board's promotion picker (an SVG group, always there, with content only while open)
  const dialog = () => [...document.querySelectorAll('[role="dialog"]')].some(d => d instanceof SVGElement ? d.childElementCount > 0 : shown(d));
  const target = k => k === 'back' ? backButton() : document.getElementById('leavebar') ? null : k === 'hint' ? hintButton(root) : k === 'analyze' ? analyzeButton() : k === 'flip' ? flipButton() : boardWaits() ? null : primaryButton(root);
  // focus that came with Tab (a click on a ◀ ▶ step button leaves the focus there: see focusKeepsEnter)
  let viaTab = false;
  document.addEventListener('keydown', e => { if (e.key === 'Tab') viaTab = true; }, true);
  document.addEventListener('pointerdown', () => { viaTab = false; }, true);
  document.addEventListener('keydown', e => {
    const k = keyOf(e, { typing: typingIn(e.target) });
    if (!k || e.defaultPrevented || dialog()) return;
    // a focused control: Enter is its own (focusKeepsEnter)
    const f = e.target && e.target.closest && e.target.closest('button, a[href], summary, [role="button"]');
    if (k === 'enter' && focusKeepsEnter({ control: !!f, step: !!f && f.matches(STEP), viaTab })) return;
    const b = target(k);
    if (!b || b.style.pointerEvents === 'none') return; // a Next that just appeared waits a moment (the double-tap guard), for a key too
    e.preventDefault();
    (b.closest('a[href]') || b).click();
  });
  // the key in the title of its button (a computer only: a phone shows no titles)
  if (!(window.matchMedia && matchMedia('(pointer: fine)').matches)) return;
  let t = null;
  const mark = () => {
    t = null;
    for (const el of document.querySelectorAll('[data-keyhint]')) { el.removeAttribute('title'); el.removeAttribute('aria-keyshortcuts'); delete el.dataset.keyhint; }
    if (dialog()) return;
    for (const k of ['enter', 'hint', 'back']) {
      const b = target(k); if (!b || (b.hasAttribute('title') && !b.dataset.keyhint)) continue;
      if (b.dataset.keyhint) { b.title += ', ' + TITLE[k]; b.setAttribute('aria-keyshortcuts', b.getAttribute('aria-keyshortcuts') + ' ' + ARIA[k]); continue; } // one button, two keys (Enter, Esc)
      b.title = TITLE[k]; b.setAttribute('aria-keyshortcuts', ARIA[k]); b.dataset.keyhint = k;
    }
  };
  new MutationObserver(() => { if (!t) t = setTimeout(mark, 120); })
    .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'disabled', 'open'] });
  mark();
}
