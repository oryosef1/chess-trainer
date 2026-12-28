// Profile, one page behind the round button (docs/specs/2026-12-22-ui-plan.md, step 5): rating and level in one line, this week in three
// plain facts, the weak spots of the week (js/app.js focusCard), then rows. Pure HTML; every number comes in from js/stats.js via js/app.js.
import { pageHtml, rowHtml, listHtml, esc } from './gamesui.js';

const signed = d => `${d >= 0 ? '+' : ''}${d}`;

// o: { now (null: no rated game yet), kind ('rapid'), other (HTML), diff, n, lv (HTML) }
export const ratingHtml = o => `<section class="p5rating" id="me-top">${o.now == null ? '<span class="soft">No rated games yet</span>'
  : `<span class="p5big" data-count="rating-now" data-st="rating-now" data-v="${o.now}">${o.now}</span><span class="p5kind"><span>${esc(o.kind)}</span>${o.other || ''}<br><span class="p5diff" data-st="recent-diff" data-v="${o.diff}" data-notr>⁦${signed(o.diff)}⁩</span> <span>in your last ${o.n} games</span></span>`}${o.lv}</section>`;

// A week with no game yet shows no dashes: the count, and last week's blunders.
// o: { range (HTML), n, games (the words for them), won, drawn, lost, pct, from, to, perGame, prevPerGame, roast: { sub (HTML), title } | null }
export function weekHtml(o) {
  const rating = o.from != null;
  return `<section class="p5week" id="me-week"><h2><span>This week</span> <small>${o.range}</small></h2>
    <p><b data-st="week-n" data-v="${o.n}">${o.n}</b> <span>${esc(o.games)}</span>${o.n ? `<span class="p5wdl"><span>Won ${o.won}</span> · <span>drawn ${o.drawn}</span> · <span>lost ${o.lost}</span></span>` : ''}</p>
    ${o.n || o.prevPerGame === '–' ? '' : `<p><span>Last week</span>: <b>${esc(o.prevPerGame)}</b> <span>blunders a game</span></p>`}
    <p${o.n ? '' : ' hidden'}><span>Rating</span> <b data-notr data-st="week-rating" data-v="${rating ? `${o.from}>${o.to}` : ''}">${rating ? `⁦${o.from} → ${o.to}⁩` : '–'}</b> · <b data-st="week-pct">${o.pct != null ? o.pct + '%' : '–'}</b> <span>score</span></p>
    <p${o.n ? '' : ' hidden'}><b data-st="week-bpg">${esc(o.perGame)}</b> <span>blunders a game</span> · <span>last week</span> <b>${esc(o.prevPerGame)}</b></p>
    ${listHtml([rowHtml({ href: '#week', title: 'Weekly report' }), ...(o.roast ? [rowHtml({ href: '#roast', attrs: 'id="meroast"', title: esc(o.roast.title), sub: o.roast.sub })] : [])])}</section>`;
}

// o: { name, backLabel, tools (the light/dark button), learned (days), top, week, focus, skill, rows: [{ href, t, sub (HTML), side (HTML) }] }
export function profileHtml(o) {
  const streak = o.learned > 0 ? `<p class="p5streak">${o.learned === 1 ? 'Learned first: 1 day' : `Learned first: ${o.learned} days in a row`}</p>` : '';
  const rows = `<section id="me-details">${listHtml(o.rows.map(x => rowHtml({ href: x.href, title: esc(x.t), sub: x.sub || '', side: x.side || '' })))}</section>`;
  return pageHtml({ page: 'profile', title: 'Profile', titleHtml: o.name ? `<bdi data-notr>${esc(o.name)}</bdi>` : '', back: true, backLabel: o.backLabel, tools: o.tools,
    body: `<div class="mepage" id="mepage">${o.top}${o.week}${o.focus}${o.skill}${rows}</div>${streak}` });
}
