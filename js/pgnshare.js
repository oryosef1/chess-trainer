// The Share sheet (Or, 2026-12-21: "We need export PGN and share"): a small in-app sheet, never a browser dialog, over the game review, the analysis board and
// the Games list. Copy PGN, Share (the phone's own share sheet, only where the browser has one), Download .pgn, Open in Lichess analysis (a link he taps),
// Copy FEN, and two remembered options: the side lines as variations, the labels and evaluations as NAGs and comments. The text itself is js/pgn.js's.
import { T } from './pgntext.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// the phone's share sheet: only a browser that has one (Chrome on Android, Safari, Windows Chrome) gets the button
export const canShareApi = () => typeof navigator !== 'undefined' && typeof navigator.share === 'function';
export const PREF_VARS = 'pgnVars', PREF_LABELS = 'pgnLabels'; // vars: on unless he turned it off; labels: off until he turns it on
export const optsOf = pref => ({ vars: pref.get(PREF_VARS) !== false, labels: pref.get(PREF_LABELS) === true });

// a short word at the top of the screen, over the sheet's scrim
export function toast(text, tr = s => s) {
  for (const o of document.querySelectorAll('.shtoast')) o.remove();
  const t = document.createElement('div'); t.className = 'shtoast'; t.setAttribute('role', 'status'); t.textContent = tr(text); document.body.appendChild(t);
  setTimeout(() => t.remove(), 1800);
}
export async function copyText(text, area = null) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* no clipboard: the old way, from the text box */ }
  try { if (area) { area.focus(); area.select(); if (document.execCommand('copy')) return true; } } catch (e) { /* not allowed */ }
  return false;
}
export function download(text, file) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/x-chess-pgn' })); a.download = file; a.rel = 'noopener'; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
// the share data: the PGN as text, and as a .pgn file where the browser lets files through (Android's list has no chess type: a plain-text file named .pgn)
export function shareData(text, file) {
  const d = { title: file.replace(/\.pgn$/, ''), text };
  try { const f = new File([text], file, { type: 'text/plain' }); if (navigator.canShare && navigator.canShare({ files: [f] })) d.files = [f]; } catch (e) { /* text only */ }
  return d;
}

let OPEN = null;
// env: { tr(s), pref: { get(k), set(k, v) } }
// ctx: { kind: 'game' | 'analysis', who: names for the heading, file: 'me-vs-opp-2026-12-21.pgn', build({ vars, labels }) -> { pgn, url }, counts() -> { vars }, fen() -> FEN or null }
export function openShare(env, ctx) {
  if (OPEN) OPEN();
  const { tr, pref } = env, opener = document.activeElement;
  const el = document.createElement('div'); el.className = 'aopts shsheet'; el.id = 'shsheet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', tr(ctx.kind === 'analysis' ? T.titleAna : T.titleGame));
  const nVars = (ctx.counts && ctx.counts().vars) || 0, o0 = optsOf(pref), fen = ctx.fen ? ctx.fen() : null;
  const opt = (id, title, sub, on, badge = '') => `<label class="item nochev shopt"><input type="checkbox" id="${id}"${on ? ' checked' : ''}><span><b>${esc(title)}</b>${badge}<br><small>${esc(sub)}</small></span></label>`;
  el.innerHTML = `<div class="scrim" data-x="1"></div><div class="sheet"><div class="sh"><b>${esc(ctx.kind === 'analysis' ? T.titleAna : T.titleGame)}</b><button type="button" class="x" id="shx" aria-label="${esc(tr(T.close))}">×</button></div>
    ${ctx.who ? `<p class="shwho"><bdi data-notr>${esc(ctx.who)}</bdi></p>` : ''}
    <div class="list shopts">${opt('sh-vars', T.optVars, T.optVarsSub, o0.vars, ` <span class="tag" data-notr>${nVars}</span>`)}${opt('sh-labels', T.optLabels, T.optLabelsSub, o0.labels)}</div>
    <div class="shacts"><button type="button" id="sh-copy">${esc(T.copyPgn)}</button>
      <button type="button" class="alt" id="sh-share"${canShareApi() ? '' : ' hidden'}>${esc(T.shareBtn)}</button>
      <button type="button" class="alt" id="sh-dl">${esc(T.download)}</button>
      <a id="sh-li" href="#" target="_blank" rel="noopener" tabindex="-1" hidden><button type="button" class="alt">${esc(T.lichess)}</button></a>
      <button type="button" class="alt" id="sh-fen"${fen ? '' : ' hidden'}>${esc(T.copyFen)}</button></div>
    <p class="note" id="sh-note" hidden>${esc(T.lichessLong)}</p>
    <details class="shpgn" id="sh-det"><summary>${esc(T.showPgn)}</summary><textarea id="sh-text" readonly dir="ltr" rows="9" spellcheck="false" aria-label="PGN"></textarea></details></div>`;
  document.body.appendChild(el);
  const $ = q => el.querySelector(q);
  let cur = { pgn: '', url: null };
  const paint = () => {
    cur = ctx.build(optsOf(pref)); $('#sh-text').value = cur.pgn;
    const a = $('#sh-li'); a.hidden = !cur.url; if (cur.url) a.href = cur.url; $('#sh-note').hidden = !!cur.url;
  };
  paint();
  const say = t => toast(t, tr);
  const close = () => { if (OPEN !== close) return; OPEN = null; window.removeEventListener('keydown', onKey, true); el.remove(); if (opener && opener.isConnected && opener.focus) try { opener.focus({ preventScroll: true }); } catch (e) { /* gone */ } };
  const onKey = e => {
    if (e.key === 'Escape' && !e.repeat) { e.preventDefault(); e.stopImmediatePropagation(); return close(); }
    if (e.key !== 'Tab') { if (!/input|textarea/i.test((e.target && e.target.tagName) || '') || e.key === 'Enter') e.stopImmediatePropagation(); return; } // (the screen under the sheet takes no keys)
    const f = [...el.querySelectorAll('button, a[href], input, summary, textarea')].filter(x => !x.hidden && !x.closest('[hidden]') && x.tabIndex >= 0 && (x.offsetParent !== null || x === document.activeElement));
    if (!f.length) return; const i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
  };
  window.addEventListener('keydown', onKey, true); OPEN = close;
  el.onclick = e => { if (e.target.closest('#shx') || e.target.dataset.x) close(); };
  $('#sh-vars').onchange = e => { pref.set(PREF_VARS, e.target.checked); paint(); };
  $('#sh-labels').onchange = e => { pref.set(PREF_LABELS, e.target.checked); paint(); };
  $('#sh-copy').onclick = async () => { if (await copyText(cur.pgn, $('#sh-text'))) say(T.copied); else { $('#sh-det').open = true; $('#sh-text').focus(); $('#sh-text').select(); say(T.copyFailed); } };
  $('#sh-fen').onclick = async () => { const f = ctx.fen && ctx.fen(); if (f && await copyText(f, $('#sh-text'))) say(T.copied); else say(T.copyFailed); };
  $('#sh-dl').onclick = () => { try { download(cur.pgn, ctx.file); say(T.downloaded); } catch (e) { say(T.shareFailed); } };
  $('#sh-share').onclick = async () => {
    try { await navigator.share(shareData(cur.pgn, ctx.file)); } catch (e) { if (!e || e.name !== 'AbortError') say(T.shareFailed); } // (he closed the phone's sheet: nothing to say)
  };
  $('#sh-copy').focus();
  return close;
}
export const closeShare = () => { if (OPEN) OPEN(); };
