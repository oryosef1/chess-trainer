// The Games page (docs/specs/2026-12-22-ui-plan.md, step 5): his games, the newest first, by day, PAGE at a time; one main button only when
// a game waits for review; filters and search behind one quiet button. Also the frame the pages of step 5 share (css/pages.css).
// Pure: HTML from what js/app.js gives it (the names it passes in `opp` and `opening` are escaped here).
import { profileButton, backButton } from './todayui.js';
import { matcher } from './gamesearch.js';

export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sv = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;

// the frame of a page: the back arrow (only when there is one), the title, the Profile button or the page's own buttons, then the body
export const pageHtml = ({ page, title, titleHtml = '', back = false, backLabel = 'Back', profile = false, profileLabel = 'Profile', tools = '', body }) =>
  `<div class="t2 p5" data-page="${page}">${`<div class="t2head${back ? ' p5back' : ''}">${back ? backButton(backLabel) : ''}<h1>${titleHtml || esc(title)}</h1>${tools}${profile ? profileButton(profileLabel) : ''}</div>`}${body}</div>`;
export const mainBtn = (label, attrs = 'id="p5go"') => `<button type="button" class="t2main" ${attrs} data-key="enter">${esc(label)}</button>`;
// the one main button of a page and its reason
export const actHtml = (label, why = '', attrs) => `<div class="p5act">${mainBtn(label, attrs)}${why ? `<p class="why"><span>${why}</span></p>` : ''}</div>`;
// one row: a link or a button. title and sub are HTML; side is a short word at the end of the row
export function rowHtml({ href = '', attrs = '', title, sub = '', side = '', lead = '', cls = '' }) {
  const inner = `${lead}<span class="p5tx"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</span>${side ? `<span class="p5side">${side}</span>` : ''}`;
  return href ? `<a class="item p5row${cls ? ' ' + cls : ''}" href="${esc(href)}" ${attrs}>${inner}</a>` : `<button type="button" class="item p5row${cls ? ' ' + cls : ''}" ${attrs}>${inner}</button>`;
}
export const listHtml = rows => `<div class="p5list">${rows.join('')}</div>`;

/* ---------- the games ---------- */
export const PAGE = 15;
const FAMILY = /^(Defense|Defence|Opening|Game|Gambit|Attack|System)$/;
const DROP = /^(Variation|Line|with|and)$/i;
// the opening in short: the family and up to two words of the variation ("Caro Kann Defense: Exchange"), without moves
export function shortOpening(name) {
  const s = String(name || '').split(/\.\.\.|\s\d+\s*\.|\s\d+\s|\swith\s/)[0].trim();
  if (!s) return '';
  const words = s.replace(/[:,]/g, ' ').split(/\s+/);
  const f = words.findIndex((w, i) => i > 0 && FAMILY.test(w));
  if (f < 0) return words.slice(0, 4).join(' ');
  const family = words.slice(0, f + 1).join(' '), rest = words.slice(f + 1), out = [];
  for (const w of rest) { if (DROP.test(w) || out.length === 2) break; out.push(w); }
  return out.length ? `${family}: ${out.join(' ')}` : family;
}
// the games a search finds: by the opponent's name or the opening's (js/gamesearch.js says what counts as the same)
export function searchGames(games, q, openingOf) {
  const hit = matcher(q);
  return hit ? games.filter(g => hit(g.opp, openingOf(g))) : games;
}
// the first `shown` games by day, in the list's own order: [{ d, gs, all }] (all: every game of that day in the list, for the day's score)
export function byDay(games, shown, dayOf) {
  const groups = [], of = new Map();
  games.forEach((g, i) => {
    const d = dayOf(g);
    let G = of.get(d);
    if (!G) { if (i >= shown) return; G = { d, gs: [], all: [] }; of.set(d, G); groups.push(G); }
    if (i < shown) G.gs.push(g);
    G.all.push(g);
  });
  return { groups, more: games.length > shown };
}
export const FILTERS = [['all', 'All'], ['loss', 'Losses'], ['unrev', 'Losses not reviewed'], ['bl', 'With blunders']];

const STATUS = { reviewed: 'Reviewed', review: 'To review' };
// o: { rid, res 'win'|'loss'|'draw', letter, opp, elo, color 'w'|'b', opening, tc, note (HTML: how a coach game was played), status, badge }
export const gameRow = o => `<a class="item p5row p5game" href="#game-${esc(o.rid)}"><span class="p5res ${o.res}" data-res="${o.res}">${esc(o.letter)}</span><span class="p5tx"><b><bdi data-notr>${esc(o.opp)}</bdi>${o.elo ? ` <i data-notr>${esc(o.elo)}</i>` : ''}</b><small><span>${o.color === 'w' ? 'White' : 'Black'}</span>${o.otb ? ' · <span>Over the board</span>' : ''}${o.note ? ` · ${o.note}` : ''}${o.tc ? ` · <span>Blitz</span> <span data-notr>${esc(o.tc)}</span>` : ''}${o.opening ? ` · <bdi data-notr>${esc(o.opening)}</bdi>` : ''}</small>${o.badge || ''}</span>${o.status ? `<span class="p5side ${o.status}">${STATUS[o.status]}</span>` : ''}</a>`;

// m: { days: [{ name (HTML), pts, n, rows: [gameRow()] }], more, empty (no games at all) }
export function daysHtml(m) {
  if (!m.days.length) return m.empty ? '' : '<p class="note">No games here.</p>';
  return m.days.map(d => `<section class="p5day"><h2>${d.name}${d.n ? ` <small data-notr>${esc(d.pts)}/${esc(d.n)}</small>` : ''}</h2>${listHtml(d.rows)}</section>`).join('')
    + (m.more ? '<button type="button" class="item p5row p5more" id="gmore"><span class="p5tx"><b>Show more</b></span></button>' : '');
}
// o: { notices (HTML), review: { opp, label } | null, panel, f, q, list: daysHtml(), empty, alone (he plays no games online), analysing (empty, with games on their way), hint (HTML, when empty) }
export function gamesHtml(o) {
  const act = o.empty && o.alone ? '<p class="note" id="nogames"><span>You play no games online.</span> <a href="#settings-games">Add a username if you start</a></p>'
    : o.empty ? (o.analysing ? '<p class="note" id="firstana">Your first game is being analysed. It shows here when it is ready.</p>' : actHtml('Import your games', '', 'id="gimport"') + (o.hint || ''))
    : o.review ? actHtml('Review your last game', `<span>Your game vs</span> <bdi data-notr>${esc(o.review.opp)}</bdi> <span>is not reviewed yet.</span>`, `id="greview" data-rid="${esc(o.review.rid)}"`) : '';
  const board = listHtml([rowHtml({ href: '#analysis', title: 'Analysis board', sub: 'Set up a position, or paste a position or a game' })]);
  const tools = o.empty ? board : `<div class="p5tools">${board}<button type="button" class="alt p5find" id="gfind" aria-expanded="${o.panel}" aria-controls="gpanel">${sv('<circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/>')}<span>Filter and search</span></button></div>
    <div class="p5panel" id="gpanel"${o.panel ? '' : ' hidden'}><input type="search" id="gq" value="${esc(o.q)}" placeholder="${esc(o.qLabel)}" aria-label="${esc(o.qLabel)}" autocomplete="off"><div class="chips filters" id="gf">${FILTERS.map(([k, t]) => `<button type="button" data-f="${k}" class="${o.f === k ? 'on' : ''}">${t}</button>`).join('')}</div></div>`;
  const tail = o.empty ? '' : listHtml([rowHtml({ href: '#import', title: 'Import a game' })]);
  return pageHtml({ page: 'games', title: 'Games', profile: true, profileLabel: o.profileLabel, body: `${o.notices || ''}${act}${tools}<div id="glist">${o.list}</div>${tail}` });
}
