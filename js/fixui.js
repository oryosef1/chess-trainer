// The opening fixer's words and HTML (docs/specs/2027-01-02-opening-fixer.md). Pure: what to say is worked out by js/fixer.js.
// Sentences are whole, with moves and numbers in them, so js/i18n.js translates each once; an opening's name stays in its own element.
import { esc, pageHtml, rowHtml, listHtml, mainBtn } from './gamesui.js';

export const NOTHING = 'Nothing repeats yet. Play on: I look after every game.';
export const CHECKING = 'I am checking your games. What I find shows here.';
export const moveNo = ply => Math.floor(ply / 2) + 1;
export const ordinal = n => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
export const thingsTitle = n => (n === 1 ? 'From your games: 1 thing to fix' : `From your games: ${n} things to fix`);
const name = s => (s ? `<bdi data-notr>${esc(s)}</bdi><i data-notr> · </i>` : '');
// where a position is, by the move that leads to it: "After 3...Bc5"
const lastMove = (ply, path) => (ply && path && path[ply - 1] ? `${Math.floor((ply - 1) / 2) + 1}${(ply - 1) % 2 ? '...' : '.'}${path[ply - 1]}` : '');
export const whereText = (ply, path) => (lastMove(ply, path) ? `After ${lastMove(ply, path)}` : 'Your first move');
// how often, naming the wrong move
export const countText = f => {
  const m = f.usual;
  if (f.n === 1) return `You played ${m.san} the one time you were here.`;
  return m.n > 1 || f.bad < 2 ? playedText(m.n, m.san) : `The wrong move in ${f.bad} of ${f.n} games, such as ${m.san}.`;
};
// the head of the lesson: the wrong move he plays most, and how often
export const usualText = f => (f.n === 1 ? 'You played this the one time you were here.' : f.usual.n === 1 ? 'You played this here once.' : `You play this here: ${f.usual.n} of ${f.n} games.`);
// a move that loses nothing: the wrong line is not played at all
export const missedText = wins => (wins ? 'You played this. There was something better: something to win.' : 'You played this. There was something better.');
export const FIND_IT = 'Find it.';
// the lesson names no move: the board has just played it
export const againText = n => (n === 1 ? 'You have played this here once.' : `You have played this here ${n} times.`);
export const sinceText = s => (!s || !s.total ? 'Learned. No game since.'
  : s.total === 1 ? (s.right ? 'Since you learned it: right the one time you got there.' : 'Since you learned it: wrong the one time you got there.')
    : `Since you learned it: right ${s.right} of ${s.total} times.`);
export const choiceHtml = c => (c.color === 'b'
  ? `<p class="fxchoice"><span>Against 1.${esc(c.first)} you have learned</span> <bdi data-notr>${esc(c.name)}</bdi><span>, but in ${c.n} of your last ${c.of} games you played something else.</span></p>`
  : `<p class="fxchoice"><span>As White you have learned</span> <bdi data-notr>${esc(c.name)}</bdi><span>, but in ${c.n} of your last ${c.of} games you played something else.</span></p>`);

// the card on top of Openings. m: { n (to fix), first: { opening, f } | null, choice (HTML, '' none), empty ('' | NOTHING | CHECKING), done (how many fixed) }
export function cardHtml(m) {
  if (!m.n) {
    const line = m.choice || (m.empty ? `<p class="fxnote">${esc(m.empty)}</p>` : '');
    return line || m.done ? `<section class="fxcard" id="fxcard">${line}${m.done ? `<a class="fxall" href="#fixes" id="fxall">${esc(m.done === 1 ? '1 thing fixed' : `${m.done} things fixed`)}</a>` : ''}</section>` : '';
  }
  return `<section class="fxcard" id="fxcard"><h2>${esc(thingsTitle(m.n))}</h2><p class="fxfirst">${name(m.first.opening)}<span>${esc(`${whereText(m.first.f.ply, m.first.f.path)}.`)}</span> <span>${esc(countText(m.first.f))}</span></p>
    ${mainBtn('Fix the first one', 'id="fxgo"')}${m.n > 1 || m.done ? `<a class="fxall" href="#fixes" id="fxall">${esc(m.n > 1 ? `All ${m.n}` : 'The list')}</a>` : ''}</section>`;
}

// the list. m: { groups: [{ opening, rows: [{ key, f (the fault, or null for a fixed one that is no fault now), ply, done, since }] }], choice (HTML), empty }
export function listPage(m, backLabel) {
  const row = r => rowHtml({ href: `#fixer-${r.key}`, attrs: `data-key-fix="${esc(r.key)}"`, cls: r.done ? 'fxdone' : '',
    title: `<span>${esc(whereText(r.ply, r.path))}</span>`, sub: `<span>${esc(r.done ? sinceText(r.since) : countText(r.f))}</span>`, side: r.done ? '<span>Fixed</span>' : '' });
  const body = m.groups.length ? m.groups.map(g => `<section class="fxgroup"><h2>${g.opening ? `<bdi data-notr>${esc(g.opening)}</bdi>` : '<span>No opening name</span>'}</h2>${listHtml(g.rows.map(row))}</section>`).join('')
    : `<p class="fxnote">${esc(m.empty)}</p>`;
  return pageHtml({ page: 'fixes', title: 'Things to fix', back: true, backLabel, body: `${m.choice}${body}` });
}

// one opening's page in By opening: its faults. m: { rows: [{ key, f }] }
export const sectionHtml = m => `<section class="opsec" id="opfix"><h2>Things to fix here</h2>${listHtml(m.rows.map(r => rowHtml({ href: `#fixer-${r.key}`, title: `<span>${esc(whereText(r.f.ply, r.f.path))}</span>`, sub: `<span>${esc(countText(r.f))}</span>` })))}${mainBtn('Fix the first one', 'id="fxgo"')}</section>`;

// in the game review, on a move that repeats a known fault
export const reviewHtml = (key, times) => `<p class="fxrev" id="fxrev"><span>The ${ordinal(times)} time in this position.</span> <a href="#fixer-${esc(key)}">Fix it</a></p>`;

// the lesson's head
export const headText = f => {
  if (f.n === 1) return 'You had this position once before.';
  if (f.distinct === 1) return `You have been here ${f.n} times and played the same move every time.`;
  return `You have been here ${f.n} times and played ${f.distinct} different moves.`;
};
export const playedText = (n, san) => (n === 1 ? `You played ${san} here once.` : `You played ${san} here ${n} times.`);
export const FIND = 'Find a better move.';
export const NOT_THIS = 'Not this.';
export const FINE = 'That is fine too.';
export const TO_LEARN = 'The move to learn is the one on the board.';
export const NO_LINE = 'Your lines go another way before this, so no line is added. Remember the move.';
export const NEXT_TIME = 'I will watch for it in your next games.';
