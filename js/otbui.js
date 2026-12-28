// The two small sheets of a game entered by hand (js/otb.js): "Which side were you?" before its review, and the confirm before it is
// removed. They are the analysis board's options card (css/base.css .aopts) with their own rows. The page walk translates their words.
import { outcomeFor, dayOf, NAME_MAX } from './otb.js';

// a card over the page in root; Escape, the x and the scrim close it. -> { el, close }
function sheet(root, id, title, body) {
  const before = document.activeElement, el = document.createElement('div');
  el.className = 'aopts otbsheet'; el.id = id;
  el.innerHTML = `<div class="scrim" data-x="1"></div><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="${id}-h"><div class="sh"><b id="${id}-h">${title}</b><button type="button" class="x" data-x="1" aria-label="Close">×</button></div>${body}</div>`;
  const close = () => { if (!el.isConnected) return; el.remove(); if (before && before.isConnected && before.focus) before.focus(); };
  el.addEventListener('click', e => { if (e.target.closest('[data-x]')) close(); });
  el.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } });
  root.prepend(el);
  return { el, close };
}
const chips = (name, label, opts) => `<p class="otbq" id="otb-${name}">${label}</p><div class="chips" role="group" aria-labelledby="otb-${name}">${opts.map(([v, t]) => `<button type="button" data-${name}="${v}" aria-pressed="false">${t}</button>`).join('')}</div>`;

// color: the side at the bottom of the board; end: what the final position proves (certainEnd) or null. onReview({ color, outcome, opp, day }).
export function sideSheet(root, { color, end, onReview }) {
  const s = sheet(root, 'otbs', 'Review this game', `${chips('side', 'Which side were you?', [['w', 'White'], ['b', 'Black']])}
    ${chips('res', 'Result', [['won', 'Won'], ['draw', 'Draw'], ['lost', 'Lost']])}
    <label class="otbq" for="otbopp">Opponent (optional)</label><input type="text" class="field" id="otbopp" dir="auto" maxlength="${NAME_MAX}" autocomplete="off" enterkeyhint="done">
    <label class="otbq" for="otbdate">Date played</label><input type="date" class="field" id="otbdate" value="${dayOf(Date.now())}" max="${dayOf(Date.now())}" min="1900-01-01">
    <button type="button" class="otbgo" id="otbgo" disabled>Review</button>`);
  const $ = q => s.el.querySelector(q);
  let side = color, out = outcomeFor(end, color), picked = false;
  const paint = () => {
    for (const b of s.el.querySelectorAll('[data-side]')) { b.setAttribute('aria-pressed', b.dataset.side === side); b.classList.toggle('on', b.dataset.side === side); }
    for (const b of s.el.querySelectorAll('[data-res]')) { b.setAttribute('aria-pressed', b.dataset.res === out); b.classList.toggle('on', b.dataset.res === out); }
    $('#otbgo').disabled = !out;
  };
  const go = () => { if (!out) return; const opp = $('#otbopp').value, day = $('#otbdate').value; s.close(); onReview({ color: side, outcome: out, opp, day }); };
  s.el.addEventListener('click', e => {
    const a = e.target.closest('[data-side]'), r = e.target.closest('[data-res]');
    // (a certain end follows the side until he picks a result himself)
    if (a) { side = a.dataset.side; if (!picked && end) out = outcomeFor(end, side); paint(); }
    if (r) { out = r.dataset.res; picked = true; paint(); }
  });
  $('#otbgo').onclick = go;
  $('#otbopp').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
  paint();
  $(`[data-side="${side}"]`).focus({ preventScroll: true });
  return s;
}

export function deleteSheet(root, onDelete) {
  const s = sheet(root, 'otbdel', 'Delete this game?', `<p class="note">The game, its review and its practice cards are removed.</p><div class="otbrow"><button type="button" class="alt" data-x="1">Cancel</button><button type="button" id="otbyes">Delete</button></div>`);
  s.el.querySelector('#otbyes').onclick = () => { s.close(); onDelete(); };
  s.el.querySelector('.otbrow [data-x]').focus({ preventScroll: true });
  return s;
}
