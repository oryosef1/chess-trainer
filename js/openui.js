// The Openings pages (docs/specs/2026-12-22-ui-plan.md, step 4): the tab, one opening's page and its rows. Pure HTML from what js/app.js
// worked out; js/app.js wires the buttons. Which line is next, the chapters and the surprise after a line: js/openpage.js.
// One main button at the bottom (.t2act), every other control a row; the rarely used ones inside one closed "More" (#opmore).
import { profileButton, backButton } from './todayui.js';
import { T as PT } from './preptext.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DOT = '<i class="opdot" data-notr> · </i>';
const spans = list => list.filter(Boolean).map(t => `<span>${esc(t)}</span>`).join(DOT);
// n: remembered; more: taught and not yet remembered (the lighter part of the bar)
const pct = (n, of) => (of ? Math.round(n / of * 100) : 0);
const meter = (n, of, more = 0) => `<span class="meter lines"><i class="good" style="width:${pct(n, of)}%"></i><i class="prove" style="width:${pct(more, of)}%"></i></span>`;
// the one sentence every count of lines uses (docs/specs/2026-12-24-remembering-openings.md, change 4)
export const rememberText = (n, total, more) => (total === 1 ? (more ? 'One line here, still to prove.' : n ? 'You remember the one line here' : 'One line here, not remembered yet') : more ? `You remember ${n} of ${total} lines, ${more} more to prove.` : `You remember ${n} of ${total} lines`);

export const toReview = n => (n === 1 ? '1 move to review' : `${n} moves to review`);
export const reviewLabel = n => (n === 1 ? 'Review 1 move' : `Review ${n} moves`);

// the closed row at the bottom of a page; body: HTML
export const moreHtml = (body, { open = false, id = 'opmore', cls = 'opmore', summary = 'More' } = {}) => `<details class="${cls}"${id ? ` id="${id}"` : ''}${open ? ' open' : ''}><summary>${esc(summary)}</summary><div class="opmorebody">${body}</div></details>`;

// the sentence belongs to the main button, so it stands between it and the quiet one
const act = (main, reason, quiet) => (main || reason || quiet ? `<div class="t2act">${main ? `<button type="button" class="t2main" id="${main.id}" data-key="enter">${esc(main.label)}</button>` : ''}
  ${reason ? `<p class="why">${reason}</p>` : ''}${quiet ? `<button type="button" class="alt t2quiet" id="${quiet.id}">${esc(quiet.label)}</button>` : ''}</div>` : '');
// the chapter of his own lines, as the goal (never the whole import, never a number a day). g: { name, part?, n, total } or null
export const goalHtml = g => (g ? `<span${g.app || /^(Chapter \d+|Your lines|Other lines)$/.test(g.name) ? '' : ' data-notr dir="auto"'}>${esc(g.name)}</span>${g.part ? `<span>, </span><span>part ${g.part}</span>` : ''}<span>: </span><span>${g.n} of ${g.total} lines learned</span>` : '');
export const nextReason = (name, opening = '', goal = null) => `<span>Next:</span> <span>${esc(name)}</span>${opening ? `<br><span>${esc(opening)}</span>` : ''}${goal ? `<br>${goalHtml(goal)}` : ''}`;
export const textReason = text => `<span>${esc(text)}</span>`;

/* ---------- the Openings tab ---------- */
// rows: { route, key, crest (HTML), name, role, due, learned (remembered), more (taught, not yet remembered), total }
const openingRow = r => `<a class="item oprow" href="#${r.route}" data-tree="${r.key}">${r.crest || ''}<span class="optext"><b>${esc(r.name)}</b>${r.role ? `<small class="oprole">${esc(r.role)}</small>` : ''}<small>${spans([r.due ? toReview(r.due) : '', rememberText(r.learned, r.total, r.more)])}</small>${meter(r.learned, r.total, r.more)}</span></a>`;
// a saved prep whose game is coming: { id, name, head, when }
const prepRow = p => `<a class="item oprow prept" href="#prep-${esc(p.id)}" data-prep="${esc(p.id)}"><span class="optext"><b><span>Prep for</span> <span data-notr>${esc(p.name)}</span></b><small>${spans([p.head, p.when])}</small></span></a>`;

// the one question about a prep whose game day has passed (not a popup; the page's main button stays the review). q: { id, name, date }
const askHtml = q => (q ? `<div class="opask" id="opask" data-prep="${esc(q.id)}"><p><span>${esc(PT.askYour)}</span> <b data-notr>${esc(q.name)}</b> <span>${esc(PT.askWas)}</span> <bdi data-notr>${esc(q.date)}</bdi><span>.</span> <span>${esc(PT.askKeep)}</span></p>
  <div class="row"><button type="button" class="alt" data-ans="keep">${esc(PT.keep)}</button><button type="button" class="alt" data-ans="away">${esc(PT.away)}</button></div></div>` : '');
// the preps put away: closed, at the end of the list. away: [{ id, name }]
const awayHtml = (away, open) => (away && away.length ? moreHtml(`<div class="list">${away.map(p => `<div class="opaway-row"><a class="item oprow" href="#prep-${esc(p.id)}"><span class="optext"><b data-notr>${esc(p.name)}</b></span></a><button type="button" class="alt" data-back="${esc(p.id)}">${esc(PT.back)}</button></div>`).join('')}</div>`, { id: 'opaway', open, summary: PT.awayHead(away.length) }) : '');

// the gambits to try, one quiet group under White's row. One started is an opening's row like any other; one not started is its name and what it is
// g: { key, route, name, line, row (an openingRow's data, when started) }
const gambitRow = g => (g.row ? openingRow(g.row) : `<a class="item opgambit" href="#${g.route}" data-gambit="${g.key}"><span class="optext"><b>${esc(g.name)}</b><small>${esc(g.line)}</small></span></a>`);
const gambitsHtml = (list, head = 'Gambits to try', id = 'opgambits') => (list && list.length ? `<section${id ? ` id="${id}"` : ''}><h3>${head}</h3>${list.map(gambitRow).join('')}</section>` : '');
// (the gambits sit after the White openings, both of a starter player's: after the last of them, not between them. `later`: a beginner is not
// offered one, so those not started come after all his openings, under a plain heading; a started one is an opening of his and stays)
const rowsHtml = (rows, gambits, later) => {
  const at = Math.max(...['white', 'qg'].map(k => rows.findIndex(r => r.key === k))) + 1;
  const up = (gambits || []).filter(g => !later || g.row), end = (gambits || []).filter(g => later && !g.row);
  return rows.slice(0, at).map(openingRow).join('') + gambitsHtml(up) + rows.slice(at).map(openingRow).join('') + gambitsHtml(end, 'Gambits', up.length ? '' : 'opgambits');
};

// a gambit not started (or put away): what it is, and the one button that starts it
// o: { key, title, backLabel, line (its first moves), about: [sentences], lines (how many), kept (the sentence about his saved progress, or ''), main }
export const gambitStartHtml = o => `<div class="t2 op" data-page="gambit" data-open="${o.key}"><div class="t2head">${backButton(o.backLabel)}<h1>${esc(o.title)}</h1></div>
  <div class="t2one"><p class="opline">${esc(o.line)}</p>${o.about.map(t => `<p class="opabout">${esc(t)}</p>`).join('')}
  <p class="opline">${spans([o.lines === 1 ? '1 short line' : `${o.lines} short lines`, o.kept])}</p><div id="opmasters" hidden></div>
  ${act({ id: 'gstart', label: o.main }, '')}</div></div>`;
// (in an opening's More) putting a gambit away
export const gambitAwayHtml = about => `<section id="gambitaway">${about.map(t => `<p class="note">${esc(t)}</p>`).join('')}<div class="list"><button type="button" class="item" id="gaway"><span class="optext"><b>Put it away</b><small>It leaves your plan. Your progress is kept.</small></span></button></div></section>`;

// the opponents' rows: the saved preps, "Next opponent" and "Find a position" (o.scout, o.find: false leaves one out, js/lite.js)
const oppHtml = ({ preps, scout = true, find = true }) => { const rows = preps.map(prepRow).join('')
  + (scout ? '<a class="item oprow" id="opnext" href="#scout"><span class="optext"><b>Next opponent</b><small>Scout him, or pick a saved one</small></span></a>' : '')
  + (find ? '<button type="button" class="item oprow" id="opfind"><span class="optext"><b>Find a position</b><small>Play the moves to see your move</small></span></button>' : '');
  return rows ? `<div class="list" id="opopp">${rows}</div>` : ''; };

// o: { profileLabel, notices (HTML), ask, away, awayOpen, rows, gambits, gambitsLater (below 1000), preps, choose (a starter player: the row to #choose), main: {id,label}|null, quiet, reason (HTML), more (HTML), moreOpen }
export function openingsHtml(o) {
  return `<div class="t2 op" data-page="openings"><div class="t2head"><h1>Openings</h1>${profileButton(o.profileLabel)}</div>
    <div class="t2one">${o.notices || ''}${askHtml(o.ask)}
    <div class="list" id="oprows">${rowsHtml(o.rows, o.gambits, o.gambitsLater)}</div>
    ${o.choose ? '<div class="list" id="opchoose"><a class="item oprow" href="#choose"><span class="optext"><b>Choose your openings</b></span></a></div>' : ''}
    ${oppHtml(o)}
    ${awayHtml(o.away, o.awayOpen)}
    ${moreHtml(o.more, { open: o.moreOpen })}
    ${act(o.main, o.reason, o.quiet)}</div></div>`;
}

/* ---------- which openings a starter player learns (docs/specs/2026-12-28-choose-openings.md) ---------- */
// groups: [{ key, title, many (any of them, at least one; else one of them), choices: [{ id, name, moves, line, on }] }]
const choiceRow = (g, c) => {
  const held = g.many && c.on && g.choices.filter(x => x.on).length === 1; // the only one on stays on
  return `<button type="button" class="item nochev${g.many ? ' sw' : ''}" role="${g.many ? 'switch' : 'radio'}" aria-checked="${c.on}"${held ? ' aria-disabled="true"' : ''} data-pick="${c.id}"><span class="optext"><b>${esc(c.name)}</b><small><bdi dir="ltr" data-notr>${esc(c.moves)}</bdi></small><small>${esc(c.line)}</small></span>${g.many ? '<span class="switch"><i></i></span>' : '<i class="rdot"></i>'}</button>`;
};
export const chooseHtml = o => `<div class="t2 op" data-page="choose"><div class="t2head">${backButton(o.backLabel)}<h1>Choose your openings</h1></div>
  <div class="t2one"><p class="opline">An opening you switch off keeps its lines and progress.</p>
  ${o.groups.map(g => `<section class="opgroup" data-group="${g.key}"><h3 id="pick-${g.key}">${esc(g.title)}</h3><div class="list"${g.many ? '' : ` role="radiogroup" aria-labelledby="pick-${g.key}"`}>${g.choices.map(c => choiceRow(g, c)).join('')}</div>${g.many ? '<p class="note">At least one stays on.</p>' : ''}</section>`).join('')}</div></div>`;

/* ---------- one opening ---------- */
// row: { id, route, name, sub (HTML), tag, tone ('acc'|'win'|''), depth }
const lineRow = r => `<a class="item" href="#${r.route}" data-p="${r.id}" style="padding-inline-start:${14 + Math.min(r.depth, 2) * 18}px"><span><b>${esc(r.name)}</b>${r.sub || ''}</span><span class="tag ${r.tone}">${esc(r.tag)}</span></a>`;
// c: { id, title, n, total, open, subs: [{ title, sid, spar (label or ''), rows }] }
const chapterHtml = c => `<details class="tgroup" data-ch="${c.id}"${c.open ? ' open' : ''}><summary><b>${esc(c.title)}</b><span class="tag ${c.n === c.total ? 'win' : ''}">${c.n} of ${c.total}</span></summary>
  ${c.subs.map(s => `${s.title ? `<h3>${esc(s.title)}</h3>` : ''}<div class="list">${s.rows.map(lineRow).join('')}${s.spar ? `<button type="button" class="item gspar" data-spar="${s.sid}"><span><b>${esc(s.spar)}</b></span></button>` : ''}</div>`).join('')}</details>`;

// o: { key, title, backLabel, done (lines remembered), prove (taught, not yet remembered), total, due, pend (HTML or ''), chapters, main, quiet, reason (HTML), more (HTML), moreOpen }
export function openingHtml(o) {
  return `<div class="t2 op" data-page="opening" data-open="${o.key}"><div class="t2head">${backButton(o.backLabel)}<h1>${esc(o.title)}</h1></div>
    <div class="t2one"><p class="opline">${spans([o.due ? toReview(o.due) : '', rememberText(o.done, o.total, o.prove)])}</p>${o.pend || ''}
    <div id="opchapters">${o.chapters.map(chapterHtml).join('')}</div><div id="opmasters" hidden></div><div id="opkeep" hidden></div>
    ${moreHtml(o.more, { open: o.moreOpen })}
    ${act(o.main, o.reason, o.quiet)}</div></div>`;
}

/* ---------- Next opponent: scouting and preparing are one page ---------- */
// type his name. site: 'chesscom' | 'lichess'
export const findHimHtml = ({ site, user, userLabel = 'Username', siteLabel = 'Site' }) => `<div class="opform"><h2>Who do you play?</h2>
  <input id="scu" class="field" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(userLabel)}" value="${esc(user)}" aria-label="${esc(userLabel)}">
  <div class="chips" role="group" aria-label="${esc(siteLabel)}" id="sites">${[['chesscom', 'Chess.com'], ['lichess', 'Lichess']].map(([k, label]) => `<button type="button" class="${site === k ? 'on' : ''}" data-site="${k}" aria-pressed="${site === k}">${label}</button>`).join('')}</div>
  <button type="button" class="t2main" id="scgo" data-key="enter">Scout him</button><p class="msg" id="scmsg"></p></div>`;
// or pick a saved one. r: { href, name, facts: [..] }
const savedRow = r => `<a class="item oprow" href="#${esc(r.href)}"><span class="optext"><b data-notr>${esc(r.name)}</b><small>${spans(r.facts)}</small></span></a>`;
export const savedHtml = rows => (rows.length ? `<div class="list" id="oppsaved">${rows.map(savedRow).join('')}</div>` : '');
// body: HTML; page: 'opponent' | 'prep'; act: the main and the quiet button of a prep page
export const opponentHtml = (body, { page = 'opponent', title = '', backLabel = '', main = null, quiet = null } = {}) => `<div class="t2 op opp" data-page="${page}">${title ? `<div class="t2head">${backButton(backLabel)}<h1>${esc(title)}</h1></div>` : ''}<div class="t2one">${body}${act(main, '', quiet)}</div></div>`;
