// Your own openings: the sheets (docs/specs/2026-12-27-own-openings.md, section 5). Every sentence comes in ready from js/app.js; each is
// its own element, so it has its Hebrew (js/i18n.js translates text as it lands on the page). The look is that of the other sheets.
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let OPEN = null;
export const closeOwnSheet = () => { if (OPEN) OPEN(); };

// one sheet; paint(title, html) fills it (again). onClose: whenever it goes, however it goes
export function sheet({ tr, onClose = null }) {
  closeOwnSheet();
  const opener = document.activeElement, el = document.createElement('div');
  el.className = 'aopts shsheet orsheet'; el.id = 'ownsheet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  const close = () => {
    if (OPEN !== close) return; OPEN = null;
    window.removeEventListener('keydown', onKey, true); window.removeEventListener('hashchange', close); window.removeEventListener('popstate', close); el.remove();
    if (opener && opener.isConnected && opener.focus) try { opener.focus({ preventScroll: true }); } catch (e) { /* gone */ }
    if (onClose) onClose();
  };
  const onKey = e => {
    if (e.key === 'Escape' && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); return close(); }
    if (e.key !== 'Tab') { e.stopImmediatePropagation(); return; } // (the page under the sheet takes no keys)
    const f = [...el.querySelectorAll('button, textarea, input, summary')].filter(x => !x.disabled && x.offsetParent), i = f.indexOf(document.activeElement); if (!f.length) return;
    if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
  };
  const paint = (title, html) => {
    el.setAttribute('aria-label', tr(title));
    el.innerHTML = `<div class="scrim" data-x="1"></div><div class="sheet"><div class="sh"><b>${esc(title)}</b><button type="button" class="x" id="ownx" aria-label="${esc(tr('Close'))}">×</button></div>${html}</div>`;
    el.querySelector('#ownx').focus({ preventScroll: true });
  };
  el.onclick = e => { if (e.target.closest('#ownx') || e.target.dataset.x) close(); };
  document.body.appendChild(el);
  window.addEventListener('keydown', onKey, true); window.addEventListener('hashchange', close); window.addEventListener('popstate', close); OPEN = close;
  return { el, paint, close, open: () => OPEN === close };
}

const sentence = s => `<span>${esc(s)}</span>`;
// "8.h3 is your move now." [Undo]
function showDone(s, { done, undo }) {
  s.paint(done, '<div class="shacts"><button type="button" class="alt" id="ownundo">Undo</button></div>');
  s.el.querySelector('#ownundo').onclick = () => { undo(); s.close(); };
}
// ask, then say it is done. o: { title, say: [sentences], weak(alive) -> Promise<sentence | null>, main (the button), run() -> { done, undo },
// body: HTML above the sentences, no: { label, run() -> { done, undo } } an answer of its own in place of Cancel }
export function askSheet(o) {
  const s = sheet(o);
  s.paint(o.title, `${o.body || ''}<p id="ownsay">${o.say.map(sentence).join(' ')}</p><p id="ownweak" hidden></p>
    <div class="shacts"><button type="button" id="owngo">${esc(o.main)}</button><button type="button" class="alt" id="ownno">${esc(o.no ? o.no.label : 'Cancel')}</button></div>`);
  s.el.querySelector('#ownno').onclick = o.no ? () => showDone(s, o.no.run()) : s.close;
  s.el.querySelector('#owngo').onclick = () => showDone(s, o.run());
  const weak = s.el.querySelector('#ownweak');
  if (o.weak) o.weak(() => s.open() && weak.isConnected).then(t => { if (t && weak.isConnected) { weak.innerHTML = sentence(t); weak.hidden = false; } }).catch(() => {});
}
// done at once, with Undo (a line removed)
export function doneSheet(o) { showDone(sheet(o), o); }
// "Your changes". o: { rows() -> [{ lines: [text], sub, undo() }] }
export function changesSheet(o) {
  const s = sheet(o);
  const paint = () => {
    const rows = o.rows();
    s.paint('Your changes', rows.length ? `<div class="list" id="ownrows">${rows.map((r, i) => `<div class="item nochev orgone"><span><b>${r.lines.map(sentence).join(' · ')}</b><br><small>${sentence(r.sub)}</small></span><button type="button" class="alt" data-u="${i}">Undo</button></div>`).join('')}</div>` : '<p>No changes.</p>');
    for (const b of s.el.querySelectorAll('[data-u]')) b.onclick = () => { rows[+b.dataset.u].undo(); paint(); };
  };
  paint();
}
