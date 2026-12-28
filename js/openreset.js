// Starting an opening over (the Openings pages, "More"): what is dropped, what is kept for bringing it back, and the sheet.
// An opening's reset is a record in the settings, S.meta.opReset[<tree>] = { at, on (when it was made), start, undone }: every line and move card of it learned at or
// before `at` is dropped wherever it turns up, so a phone that still has the old progress cannot bring it back (js/app.js applyResets; the later
// record wins, js/merge.js). What went is kept in one deck document per opening, 'opundo-<tree>' (kind 'opundo'), for KEEP_DAYS.
// All but openResetSheet is pure (tests/openreset.test.mjs).
import { mergeCards } from './merge.js';

export const KEEP_DAYS = 90;
export const undoId = key => 'opundo-' + key;
const num = x => (typeof x === 'number' && Number.isFinite(x) ? x : 0);
export const isOld = (x, at) => !!x && num(x.learnedAt) <= at;

// The reset's `at`. Not this device's clock as it is: a clock that runs fast would also drop what is learned afterwards on a right one, until that
// time comes. The newest learnedAt of what goes; at least a day short of `now`, so that older progress which only another device holds is still
// dropped when it arrives; and later than the opening's earlier record, which would otherwise win (js/merge.js).
export const SKEW_MS = 864e5;
export const cutAt = (gone, prev, now) => Math.max(now - SKEW_MS, num(prev && prev.at) + 1, ...gone.map(x => num(x && x.learnedAt)));

// Lines that are switched off when the opening is started over (the Alapin) are spared: the record keeps their ids (keep), so they stay on every
// device, also after they are switched on again. prev: the reset in force before this one; a line that one took, and that was not learned again
// since, stays taken. has: does the line have progress now
export const spare = (parked, prev, has) => (parked || []).filter(P => !prev || (prev.keep || []).includes(P.id) || has(P)).map(P => P.id);
// what the reset r takes of a tree. lines: every line of it; idsOf(lines): their card ids. A card a spared line shares with the others (1.e4) stays
// -> { lines, ids }
export function takes(lines, r, idsOf) {
  const keep = new Set(r.keep || []), spared = new Set(idsOf(lines.filter(P => keep.has(P.id))));
  return { lines: lines.filter(P => !keep.has(P.id)), ids: idsOf(lines).filter(id => !spared.has(id)) };
}

// a card map without the tree's old cards (ids: the cards of the tree's lines; another repertoire's cards under the same key are left alone)
// -> { map, gone }: a new map, and the dropped cards by id
export function splitOld(cards, ids, at) {
  const map = {}, gone = {}, own = new Set(ids);
  for (const [id, c] of Object.entries(cards || {})) (own.has(id) && isOld(c, at) ? gone : map)[id] = c;
  return { map, gone };
}
// the document that keeps what went. prev: the opening's earlier one, still kept: its lines and cards stay in it
export function keepDoc({ key, at, cards, items, prev = null }) {
  const p = prev ? readDoc(prev) : { cards: {}, items: [] }, by = new Map([...p.items, ...items].map(x => [x.id, x]));
  return { id: undoId(key), kind: 'opundo', tree: key, last: at, json: JSON.stringify({ cards: mergeCards(cards, p.cards), items: [...by.values()] }) };
}
export function readDoc(doc) {
  try { const d = JSON.parse(doc.json); return { cards: d.cards || {}, items: d.items || [] }; } catch (e) { return { cards: {}, items: [] }; }
}
export const expired = (doc, now) => doc.kind === 'opundo' && num(doc.last) < now - KEEP_DAYS * 864e5;

/* ---------- the sheet ---------- */
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const T = {
  title: 'Start openings over', close: 'Close',
  what: 'The openings you pick go back to zero, and you learn their lines again.',
  fast: 'Every line is taught from the start. One you still remember can be played from memory, from its menu.',
  go: 'Start over', none: 'Pick an opening', back: 'Bring back', gone: 'Started over', kept: 'You can bring your old progress back for three months.',
  row: 'Start over', rowSub: 'Forget what you learned here and learn it again', undo: 'Undo',
};
let OPEN = null;
export const closeReset = () => { if (OPEN) OPEN(); };
// o: { rows: [{ key, name, lines (the sentence on what he remembers), recall, on }], gone: [{ key, name, when }], tr(s), start([keys]), back(key) }
export function openResetSheet(o) {
  closeReset();
  const opener = document.activeElement, el = document.createElement('div');
  el.className = 'aopts shsheet orsheet'; el.id = 'orsheet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', o.tr(T.title));
  const row = r => `<label class="item nochev shopt"><input type="checkbox" data-or="${esc(r.key)}"${r.on ? ' checked' : ''}><span><b>${esc(r.name)}</b><br><small><span>${esc(r.lines)}</span><br><span>recall ${r.recall}%</span></small></span></label>`;
  const gone = g => `<div class="item nochev orgone"><span><b>${esc(g.name)}</b><br><small><bdi data-notr>${esc(g.when)}</bdi></small></span><button type="button" class="alt" data-orback="${esc(g.key)}">${T.back}</button></div>`;
  el.innerHTML = `<div class="scrim" data-x="1"></div><div class="sheet"><div class="sh"><b>${T.title}</b><button type="button" class="x" id="orx" aria-label="${esc(o.tr(T.close))}">×</button></div>
    ${o.rows.length ? `<p class="note">${T.what}</p><div class="list shopts">${o.rows.map(row).join('')}</div><p class="note">${T.fast}</p>
    <div class="shacts"><button type="button" id="orgo">${T.go}</button></div><p class="note">${T.kept}</p>` : ''}
    ${o.gone.length ? `<h3>${T.gone}</h3><div class="list">${o.gone.map(gone).join('')}</div>` : ''}</div>`;
  document.body.appendChild(el);
  const $ = q => el.querySelector(q), picked = () => [...el.querySelectorAll('[data-or]')].filter(x => x.checked).map(x => x.dataset.or);
  const close = () => { if (OPEN !== close) return; OPEN = null; window.removeEventListener('keydown', onKey, true); window.removeEventListener('hashchange', close); el.remove(); if (opener && opener.isConnected && opener.focus) try { opener.focus({ preventScroll: true }); } catch (e) { /* gone */ } };
  const onKey = e => {
    if (e.key === 'Escape' && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); return close(); }
    if (e.key !== 'Tab') { e.stopImmediatePropagation(); return; } // (the page under the sheet takes no keys)
    const f = [...el.querySelectorAll('button, input')].filter(x => !x.disabled), i = f.indexOf(document.activeElement); if (!f.length) return;
    if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
  };
  window.addEventListener('keydown', onKey, true); window.addEventListener('hashchange', close); OPEN = close;
  el.onclick = e => { if (e.target.closest('#orx') || e.target.dataset.x) close(); };
  const paint = () => { const b = $('#orgo'), n = picked().length; if (b) { b.disabled = !n; b.textContent = o.tr(n ? T.go : T.none); } };
  for (const x of el.querySelectorAll('[data-or]')) x.onchange = paint;
  paint();
  if ($('#orgo')) $('#orgo').onclick = () => { const keys = picked(); close(); if (keys.length) o.start(keys); };
  for (const b of el.querySelectorAll('[data-orback]')) b.onclick = () => { close(); o.back(b.dataset.orback); };
  $('#orx').focus();
  return close;
}
