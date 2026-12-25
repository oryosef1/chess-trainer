// Learn and its four pages: Puzzles, Structures, Endgames, Lessons (docs/specs/2026-12-22-ui-plan.md, step 5). All the same design: a title,
// one main button for the next thing, then plain rows; long lists folded. Pure HTML; js/app.js passes the rows and wires the buttons.
import { day } from './day.js';
import { pageHtml, actHtml, rowHtml, listHtml, esc } from './gamesui.js';

// The next thing to learn, by the planner Today uses (js/day.js day()), with the games of the day left out: the same day, asked as if no
// rated game is coming, so what is left is learning. input: what js/app.js gives day(). -> day()'s next of kind 'learn', or null (done)
export function nextLearn(input) {
  const n = day({ ...input, games: [], last: null, gate: { why: 'stop' }, five: {}, waitFrom: 0 }).next;
  return n && n.kind === 'learn' ? n : null;
}

const why = text => (text ? `<span>Why:</span> <span>${esc(text)}</span>` : '');
// a plain row from { href | act, t, sub, right }
export const plainRow = x => rowHtml({ href: x.href || '', attrs: x.act ? `data-act="${esc(x.act)}"` : x.attrs || '', title: esc(x.t), sub: x.sub ? `<span>${esc(x.sub)}</span>` : '', side: x.right ? `<span>${esc(x.right)}</span>` : '' });
// a folded group of rows
export const foldHtml = ({ k, title, side = '', open = false, body }) =>
  `<details class="p5fold" data-k="${esc(k)}"${open ? ' open' : ''}><summary><b>${esc(title)}</b>${side ? `<span class="p5side">${esc(side)}</span>` : ''}</summary>${body}</details>`;

// o: { next: { label, why } | null, pending (the next thing is still being counted: a grey bar holds the button's place), rows: [{ href, t, sub }], profileLabel }
export function learnHtml(o) {
  const act = o.pending ? '<div class="p5act" data-pending="1" aria-hidden="true"><i class="m-sk" style="height:52px"></i><p class="why"><span>&nbsp;</span></p></div>'
    : o.next ? actHtml(o.next.label, why(o.next.why)) : '<p class="note p5done">Today\'s learning is done.</p>';
  return pageHtml({ page: 'learn', title: 'Learn', profile: true, profileLabel: o.profileLabel, body: `${act}${listHtml(o.rows.map(plainRow))}` });
}

// a page under Learn. o: { page, title, main: { label, why (HTML), attrs } | null, top (HTML over the button), body }
export const subHtml = o => pageHtml({ page: o.page, title: o.title, back: true, backLabel: o.backLabel,
  body: `${o.top || ''}${o.main ? actHtml(o.main.label, o.main.why || '', o.main.attrs) : ''}${o.body || ''}` });
export const reason = why;
