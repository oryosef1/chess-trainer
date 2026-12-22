// The "Your week" screen and Today's one line for it (docs/specs/2026-12-22-weekly.md). Pure HTML from js/weekly.js; js/app.js wires it.
import { backButton } from './todayui.js';
import { rangeText } from './stats.js';
import { ALL_NUMBERS, OFFER, TITLE, buttonText, weekLines } from './weekly.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const row = (label, id = '') => `<a class="t2week"${id && ` id="${id}"`} href="#weekly"><span>${esc(label)}</span><span data-notr aria-hidden="true">›</span></a>`;
export const weekOffer = () => row(OFFER);        // Today's one line
export const weekLink = () => row(TITLE, 'wk-short');   // the weekly report's link back

// s: weekSummary(); o: { lang, backLabel }
export function weeklyHtml(s, o) {
  return `<div class="t2" data-page="weekly"><div class="t2head">${backButton(o.backLabel, true)}<h1>${esc(TITLE)}</h1></div>
    <div class="t2one"><p class="wkdates" data-notr>${esc(rangeText(s.from, s.last, o.lang))}</p>
    <ul class="wklines">${weekLines(s).map(([part, text]) => `<li data-part="${part}">${esc(text)}</li>`).join('')}</ul>
    <div class="t2act"><button type="button" class="t2main" id="wkgo" data-key="enter">${esc(buttonText(s.focus))}</button>
    <button type="button" class="alt t2quiet" id="wkall">${esc(ALL_NUMBERS)}</button></div></div></div>`;
}
