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

// m: { days: [{ name (HTML), pts, n, rows: [gameRow()] }], more, empty (no games at all), moreId }
export function daysHtml(m) {
  if (!m.days.length) return m.empty ? '' : '<p class="note">No games here.</p>';
  return m.days.map(d => `<section class="p5day"><h2>${d.name}${d.n ? ` <small data-notr>${esc(d.pts)}/${esc(d.n)}</small>` : ''}</h2>${listHtml(d.rows)}</section>`).join('')
    + (m.more ? `<button type="button" class="item p5row p5more" id="${m.moreId || 'gmore'}"><span class="p5tx"><b>Show more</b></span></button>` : '');
}
/* ---------- by opening (docs/specs/2027-01-01-games-by-opening.md) ---------- */
export const VIEWS = [['day', 'By day'], ['opening', 'By opening']];
const viewsHtml = v => `<div class="chips p5views" id="gview" role="group" aria-label="Sort games">${VIEWS.map(([k, t]) => `<button type="button" data-v="${k}" class="${v === k ? 'on' : ''}" aria-pressed="${v === k}">${t}</button>`).join('')}</div>`;
// wins, draws and losses as a thin bar
export const barHtml = t => (t.counted ? `<span class="opbar" role="img" aria-label="+${t.w} =${t.d} −${t.l}">${[['w', t.w], ['d', t.d], ['l', t.l]].filter(x => x[1]).map(([k, n]) => `<i class="${k}" style="flex-grow:${n}"></i>`).join('')}</span>` : '');
const gamesN = n => `<span>${n === 1 ? '1 game' : `${n} games`}</span>`;
const pctHtml = (t, few, cls = 'p5side') => (t.pct === null || t.pct === undefined ? '' : `<span class="${cls} oppct${few ? ' few' : ''}" data-notr>${t.pct}%</span>`);
const opName = name => (name ? `<bdi data-notr>${esc(name)}</bdi>` : '<span>No opening name</span>');
// r: { href, name, n, w, d, l, counted, pct (null: no percentage), few }
const openingRow = r => `<a class="item p5row p5op" href="${esc(r.href)}"><span class="p5tx"><b>${opName(r.name)}</b><small>${gamesN(r.n)}</small>${r.pct === null ? '' : barHtml(r)}</span>${pctHtml(r, r.few)}</a>`;
const foldHtml = (k, title, n, body, open) => `<details class="p5fold" data-k="${k}"${open ? ' open' : ''}><summary><b>${title}</b><small data-notr>${n}</small></summary>${body}</details>`;
// m: { empty (he has no game at all), say: { best, worst } (each { name, color, pct, n }) | null, sides: [{ color 'w'|'b', n, rows: [row], other: [row], open }] }
export function openingsListHtml(m) {
  if (!m.sides.length) return m.empty ? '' : '<p class="note">No games here.</p>';
  const as = c => `<span>${c === 'w' ? 'as White' : 'as Black'}</span>`;
  const line = (label, r) => `<p><span>${label}</span> <b>${opName(r.name)}</b> ${as(r.color)}: <span data-notr>${r.pct}%</span> · ${gamesN(r.n)}</p>`;
  const say = m.say ? `<div class="opsay" id="opsay">${line('Best:', m.say.best)}${line('Weakest:', m.say.worst)}</div>` : '';
  return say + m.sides.map(s => `<section class="p5day opside" data-color="${s.color}"><h2><span>${s.color === 'w' ? 'As White' : 'As Black'}</span> <small>${gamesN(s.n)}</small></h2>${listHtml(s.rows.map(openingRow))}${s.other.length ? foldHtml(s.color, 'Other openings', s.other.length, listHtml(s.other.map(openingRow)), s.open) : ''}</section>`).join('');
}
const recordHtml = t => [[t.w, 'win', 'wins'], [t.d, 'draw', 'draws'], [t.l, 'loss', 'losses']].map(([n, one, many]) => `<span>${n}</span> <span>${n === 1 ? one : many}</span>`).join(', ');
// m: { color, name, sum: tally, few, out: { state, pawns, n } | null, slip: 'wait' | slipHtml() | '', link: { href, title, name } | null,
//      variations: [tally + name], otherOpen, games: daysHtml() }
export function openingPageHtml(m) {
  const t = m.sum;
  const score = `<div class="opsum">${pctHtml(t, m.few, 'p5big')}<div class="opsumtx"><p><span>${m.color === 'w' ? 'As White' : 'As Black'}</span> · ${gamesN(t.n)}</p>${t.counted ? `<p class="opsoft">${recordHtml(t)}</p>` : ''}</div>${barHtml(t)}</div>`;
  const out = m.out ? `<section class="opsec" id="opout"><h2>Out of the opening</h2><p><span>After move 12 you are usually ${m.out.state}.</span> <b><bdi dir="ltr" data-notr>${m.out.pawns}</bdi></b></p><p class="opsoft"><span>The middle evaluation of ${m.out.n} games.</span></p></section>` : '';
  const vars = m.variations.length > 1 || (m.variations[0] && m.variations[0].name) ? (() => {
    const row = v => `<div class="item p5row p5var"><span class="p5tx"><b>${v.name ? `<bdi data-notr>${esc(v.name)}</bdi>` : '<span>No named variation</span>'}</b><small>${gamesN(v.n)}</small></span>${pctHtml(v, v.counted < m.sure)}</div>`;
    const top = m.variations.slice(0, 5), rest = m.variations.slice(5);
    return `<section class="opsec" id="opvars"><h2>Variations</h2>${listHtml(top.map(row))}${rest.length ? foldHtml('vars', 'Other variations', rest.length, listHtml(rest.map(row)), m.otherOpen) : ''}</section>`;
  })() : '';
  const link = m.link ? listHtml([rowHtml({ href: m.link.href, attrs: 'id="oplink"', title: `<span>${m.link.title}</span>`, sub: `<span>${esc(m.link.name)}</span>` })]) : '';
  return pageHtml({ page: 'gamesopening', back: true, backLabel: m.backLabel, titleHtml: opName(m.name),
    body: `${score}${out}<div id="opslip">${m.slip}</div>${link}${vars}<section class="opsec" id="opgames"><h2>All games</h2><div id="opglist">${m.games}</div></section>` });
}
// s: { count, move, best (each a numbered move, "8.Nxd4"), practise ('this' | 'others' | null: what can be practised) }; 'wait': still being worked out
export const slipHtml = s => (!s ? '' : s === 'wait' ? '<section class="opsec"><h2>Where it usually goes wrong</h2><p class="opsoft">Looking through your games…</p></section>'
  : `<section class="opsec"><h2>Where it usually goes wrong</h2><p><span>Your first slip in ${s.count} of these games was here.</span></p><div class="board" id="opboard"></div><p><span>You played</span> <b class="opbad"><bdi dir="ltr" data-notr>${esc(s.move)}</bdi></b></p><p><span>Better:</span> <b class="opgood"><bdi dir="ltr" data-notr>${esc(s.best)}</bdi></b></p>${s.practise ? mainBtn(s.practise === 'this' ? 'Practise this' : 'Practise your repeated mistakes') : ''}<button type="button" class="alt" id="opsee">Open on the board</button></section>`);

// o: { notices (HTML), review: { opp, label } | null, panel, f, q, list: daysHtml(), empty, alone (he plays no games online), analysing (empty, with games on their way), hint (HTML, when empty) }
export function gamesHtml(o) {
  const act = o.empty && o.alone ? '<p class="note" id="nogames"><span>You play no games online.</span> <a href="#settings-games">Add a username if you start</a></p>'
    : o.empty ? (o.analysing ? '<p class="note" id="firstana">Your first game is being analysed. It shows here when it is ready.</p>' : actHtml('Import your games', '', 'id="gimport"') + (o.hint || ''))
    : o.review ? actHtml('Review your last game', `<span>Your game vs</span> <bdi data-notr>${esc(o.review.opp)}</bdi> <span>is not reviewed yet.</span>`, `id="greview" data-rid="${esc(o.review.rid)}"`) : '';
  const board = listHtml([rowHtml({ href: '#analysis', title: 'Analysis board', sub: 'Set up a position, or paste a position or a game' })]);
  const tools = o.empty ? board : `<div class="p5tools">${board}<button type="button" class="alt p5find" id="gfind" aria-expanded="${o.panel}" aria-controls="gpanel">${sv('<circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/>')}<span>Filter and search</span></button></div>
    <div class="p5panel" id="gpanel"${o.panel ? '' : ' hidden'}><input type="search" id="gq" value="${esc(o.q)}" placeholder="${esc(o.qLabel)}" aria-label="${esc(o.qLabel)}" autocomplete="off"><div class="chips filters" id="gf">${FILTERS.map(([k, t]) => `<button type="button" data-f="${k}" class="${o.f === k ? 'on' : ''}">${t}</button>`).join('')}</div></div>`;
  const views = o.empty ? '' : viewsHtml(o.view);
  const tail = o.empty ? '' : listHtml([rowHtml({ href: '#import', title: 'Import a game' })]);
  return pageHtml({ page: 'games', title: 'Games', profile: true, profileLabel: o.profileLabel, body: `${o.notices || ''}${act}${tools}${views}<div id="glist">${o.list}</div>${tail}` });
}
