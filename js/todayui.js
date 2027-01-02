// The pages of Today (docs/specs/2026-12-22-ui-plan.md): the four steps, the game's page (play, wait, review) and "Day done".
// Pure HTML from the day() result (js/day.js). js/app.js adds the notices and wires the buttons.
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const TICK = svg('<path d="M5 12l5 5 9-10"/>');
const tick = '<i class="t2tick" data-notr>' + TICK + '</i>';

export const profileButton = (label = 'Profile') => `<a class="probtn" href="#me" aria-label="${esc(label)}">${svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>')}</a>`;
// home: this arrow leads to Today (the pages only Today leads to), so it is their Home too: js/app.js wires #rhome
export const backButton = (label = 'Back', home = false) => `<button type="button" class="ghost t2back"${home ? ' id="rhome"' : ''} aria-label="${esc(label)}">${svg('<path d="M15 5l-7 7 7 7"/>')}</button>`;

const why = text => (text ? `<p class="why"><span>Why:</span> <span>${esc(text)}</span></p>` : '');
const act = (main, reason) => `<div class="t2act">${main}${reason}</div>`;
const mainBtn = (label, id = 'daygo') => `<button type="button" class="t2main" id="${id}" data-key="enter">${esc(label)}</button>`;
const quietBtn = (label, id) => `<button type="button" class="alt t2quiet" id="${id}">${esc(label)}</button>`;

/* ---------- the steps ---------- */
const STATE = { waiting: 'Waiting', checking: 'Checking', reviewed: 'Reviewed', 'to review': 'To review' };
const row = (label, done, side = '', cur = false) => `<li class="${done ? 'done' : cur ? 'cur' : ''}"><span>${esc(label)}</span>${done ? tick : side ? `<small>${esc(side)}</small>` : ''}</li>`;

// the rows of a learning step: Learn 1 is "warm-up, tactics" and "openings"; Learn 2 is what its blocks hold
function learnRows(step, D, week) {
  if (step.id === 'learn2') {
    const has = id => !!D.parts.learn2 && D.parts.learn2.plan.some(b => b.id === id && b.entries.some(e => e.id !== 'struct' && (e.planned > 0 || e.open)));
    const eg = has('endgames'), ls = has('lesson');
    return (week ? row(week.title, week.done) : '') + (eg || ls ? row(eg && ls ? 'Endgames, lessons' : eg ? 'Endgames' : 'Lessons', step.done) : '');
  }
  const part = id => step.parts.find(p => p.id === id), w = part('warm'), t = part('tactics'), o = part('openings');
  // once something was done today each part has its own row and tick, and the one in hand says what is left of it
  const hand = step.started ? [w, t, o].find(p => p && !p.done) : null, one = (label, p) => row(label, p.done, p === hand ? `about ${p.left} min left` : '');
  const first = w && t && !step.started ? row('Warm-up, tactics', w.done && t.done) : (w ? one('Warm-up', w) : '') + (t ? one('Tactics', t) : '');
  return first + (o ? one('Openings', o) : '');
}

// the row in hand: the game the button reviews, else the first row of the open step that is not done
const current = body => (body.includes('<li class="cur">') ? body : body.replace('<li class="">', '<li class="cur">'));
// off: over for today without being done (no tick)
const stepBox = ({ id, n, title, side, body, done, now, off, sub = '' }) => `<li class="t2step${now ? ' now' : ''}${done ? ' done' : ''}${off ? ' off' : ''}" data-step="${id}"${now ? ' aria-current="step"' : ''}>
  <span class="t2n" data-notr>${done ? TICK : n}</span><div class="t2b"><div class="t2t"><h2>${title}</h2>${done ? '<span class="t2side">done</span>' : off ? '<span class="t2side">stopped for today</span>' : now && side ? side : ''}</div>${now && body ? `<ul class="t2parts">${current(body)}</ul>` : sub}</div></li>`;

// a learning step before it is started: its length. After: the parts done, or (one part) the minutes left.
const progress = s => (!s.started ? `${s.min} min` : s.parts.length > 1 ? `${s.parts.filter(p => p.done).length} of ${s.parts.length} done` : `${s.left} min left`);

// a newcomer's closed "Learn 1" says the first two things in it, as the open one lists them
const firstTwo = body => { const names = [...body.matchAll(/<li class="[^"]*"><span>([^<]*)<\/span>/g)].slice(0, 2).map(m => `<span>${m[1]}</span>`); return names.length ? `<p class="t2first">${names.join(' · ')}</p>` : ''; };

function stepsHtml(D, { tc, week, newcomer }) {
  let learn = 0;
  return D.steps.map((s, i) => {
    const now = !loose(D) && D.next.step === s.id && !s.done, base = { id: s.id, n: i + 1, done: s.done && !s.stopped, off: !!s.stopped, now };
    if (s.kind === 'games') return stepBox({ ...base, title: esc(newcomer ? (s.count === 1 ? 'Play 1 game' : `Play ${s.count} games`) : s.count === 1 ? '1 game' : `${s.count} games`), side: `<span class="t2side" data-notr>${esc(tc)}</span>`,
      body: s.slots.map((g, k) => { const n = (s.id === 'games2' ? D.shape.games1 : 0) + k + 1; return row(`Game ${n}`, g.state === 'reviewed', STATE[g.state] || '', D.next.kind === 'review' && D.next.slot === n); }).join('') });
    const body = learnRows(s, D, week);
    return stepBox({ ...base, title: esc(`Learn ${++learn}`), side: `<span class="t2side">${esc(progress(s))}</span>`, body, sub: newcomer && s.id === 'learn1' && !now && !base.done && !base.off ? firstTwo(body) : '' });
  }).join('');
}

// a game waiting for its review that is on no step (not one of today's, or a five-minute day): its own row on top, the one highlighted
// then, as the button is its
const loose = D => D.next.kind === 'review' && (!D.next.card || D.five.on);
const LOOK = svg('<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>');
const reviewRow = D => (!loose(D) ? '' : `<li class="t2step now t2review" data-step="review" aria-current="step"><span class="t2n" data-notr>${LOOK}</span><div class="t2b"><div class="t2t"><h2>${esc(D.next.head || D.next.label)}</h2></div></div></li>`);

/* ---------- Today ---------- */
const streakLine = o => (o.learned > 0 ? `<p class="t2streak"><span>${esc(o.learned === 1 ? (o.alone ? 'Trained: 1 day' : 'Learned first: 1 day') : o.alone ? `Trained: ${o.learned} days in a row` : `Learned first: ${o.learned} days in a row`)}</span></p>` : '');
// what he did yesterday (js/day.js, dayParts), each part its own text so it is translated on its own. It stands where the streak line does (one
// quiet line, and Today's 45 words), and gives way to the day's rule note.
const yesterdayHtml = o => (o.yesterday && o.yesterday.length ? `<p class="t2yest"><span>Yesterday:</span> ${o.yesterday.map(t => `<span>${esc(t)}</span>`).join(', ')}.</p>` : '');
const focusLine = focus => `<p class="t2focus"><span>This week:</span> <b>${esc(focus)}</b></p>`;
const head = label => `<div class="t2head"><h1>Today</h1>${profileButton(label)}</div>`;

// Today while its weak spots are still being counted: what is known already, grey rows in the steps' own boxes, and no main button (a button
// that may turn into another one must not be there). o: { notices, learned, alone, focus, line (keep the focus line's place), profileLabel }
export function todayWaitHtml(o) {
  const bar = (w, h) => `<i class="m-sk" style="width:${w};height:${h}px"></i>`;
  const step = w => `<li class="t2step"><span class="t2n" data-notr></span><div class="t2b"><div class="t2t">${bar(w, 22)}</div></div></li>`;
  const line = o.focus ? focusLine(o.focus) : o.line ? '<p class="t2focus" aria-hidden="true">&nbsp;</p>' : '';
  return `<div class="t2" data-page="today" data-pending="1">${head(o.profileLabel)}
    <div class="t2cols"><div class="t2info">${o.notices || ''}${yesterdayHtml(o) || streakLine(o)}${line}</div>
    <div class="t2day" aria-busy="true"><ol class="t2steps">${['45%', '30%', '40%', '30%'].map(step).join('')}</ol></div>
    <div class="t2act" aria-hidden="true">${bar('100%', 52)}</div></div></div>`;
}
// o: { alone (he plays no games online), notices (HTML), learned (days), yesterday (the parts of its line), focus (the week's focus, or ''), stopped, until ('14:20' while a break after a loss runs), tc, week, profileLabel }
export function todayHtml(D, o) {
  const five = D.five, next = D.next;
  // one calm line: two losses end the rated games; a break says when it ends (not over a waiting review's line)
  const held = o.until && (next.kind === 'learn' || next.kind === 'break');
  const note = o.stopped ? 'Two losses today. No more rated games.' : held ? `Break after your loss: next rated game after ${o.until}.` : D.note;
  const line = note ? `<p class="t2note">${esc(note)}</p>` : o.focus ? focusLine(o.focus) : '';
  const quietLine = (!note && yesterdayHtml(o)) || streakLine(o);
  const steps = five.on
    ? stepBox({ id: 'five', n: 1, title: esc('5 minutes'), done: five.done, now: !loose(D), body: row('Two slow positions.', five.done) })
    : stepsHtml(D, o);
  const reason = next.kind === 'full' ? `<p class="why"><span>${esc('Only if you have time now.')}</span></p>`
    : next.week ? `<p class="why t2week"><span>${esc("Has this week's structure:")}</span> <span>${esc(next.week)}</span></p>` : why(next.why);
  const quiet = five.on ? (five.done ? quietBtn('See your day', 'daysee') : quietBtn('Full day', 'dayfull')) : five.offer ? quietBtn('Only 5 minutes today', 'dayfive') : next.later ? quietBtn('Learn first', 'daylater') : '';
  return `<div class="t2" data-page="today" data-next="${next.kind}">${head(o.profileLabel)}
    <div class="t2cols"><div class="t2info">${o.notices || ''}${quietLine}${line}</div>
    <div class="t2day"><ol class="t2steps">${reviewRow(D)}${steps}</ol>${quiet}</div>
    ${act(mainBtn(next.label), reason)}</div></div>`;
}

/* ---------- the game's page: play, wait, then review ---------- */
// o: { n, total, state: 'ready'|'waiting'|'checking'|'review', tc, auto (the games arrive by themselves), site ('Chess.com'|'Lichess'), url, msg, backLabel,
//      pill (the analysis progress, shown while the game is checked), why (the review's reason, from the day: js/day.js) }
export function playHtml(o) {
  const title = o.n && o.total ? `Game ${o.n} of ${o.total}` : 'Your game';
  const head = { ready: 'Play your game', waiting: 'Waiting for your game', checking: 'Checking your game', review: 'Your game is in' }[o.state];
  const played = o.state === 'ready' || o.state === 'waiting';
  const card = `<section class="t2card t2play"><h2>${esc(head)}</h2><p class="t2tc" data-notr>${esc(o.tc)}</p>
    ${played ? `<p><a class="t2link" href="${esc(o.url)}" target="_blank" rel="noopener">${esc(`Rated, on ${o.site}`)}</a></p>` : ''}
    ${o.state === 'waiting' ? '<p class="t2dots" data-notr aria-hidden="true"><i></i><i></i><i></i></p>' : ''}
    ${o.state === 'checking' ? o.pill || '' : ''}</section>`;
  const how = o.state === 'ready' ? `<ol class="t2how"><li>${esc(`Open ${o.site}.`)}</li><li><span>Play one game:</span> <b data-notr>${esc(o.tc)}</b></li><li>After the game, come back here to fix your mistakes.</li></ol>`
    : o.state === 'waiting' ? '<p class="t2hint">Finish your game, then come back here.</p>' : '';
  // a "not there yet" answer is dropped once the game is in
  const msg = `<p class="note t2msg" id="dpmsg" role="status">${esc(o.state === 'review' || o.state === 'checking' ? '' : o.msg || '')}</p>`;
  const main = o.state === 'checking' ? mainBtn('Back to Today', 'dpback')
    : o.state === 'review' ? mainBtn(o.n ? `Review game ${o.n}` : 'Review last game', 'dpreview')
    : o.state === 'ready' && o.auto ? mainBtn('I am going to play', 'dpgo')
    : o.auto ? mainBtn('Check for my game', 'dpcheck') : mainBtn('Import my game', 'dpimport');
  return `<div class="t2" data-page="dayplay"><div class="t2head">${backButton(o.backLabel, true)}<h1>${esc(title)}</h1></div>
    <div class="t2one">${card}${how}${msg}
    ${o.state === 'waiting' ? quietBtn('Not playing now', 'dpstop') : ''}
    ${act(main, why(o.state === 'review' ? o.why || 'do it while you remember it.' : o.state === 'checking' ? 'when the check ends, tap to review it.' : 'one game, then its review.'))}</div></div>`;
}

/* ---------- Day done ---------- */
// o: { learned (days), early, five, items: [..what was done], extra (HTML), backLabel }
export function doneHtml(o) {
  const big = o.early ? `<section class="t2card" id="plandone"><h2>All done</h2><p>Tomorrow, learn before you play.</p></section>`
    : `<section class="t2card" id="plandone"><h2>${o.alone ? 'Days in a row you trained' : 'Days in a row you learned first'}</h2><p class="t2big" data-notr>${o.learned}</p></section>`;
  return `<div class="t2" data-page="daydone"><div class="t2head">${backButton(o.backLabel, true)}<h1>Day done</h1></div>
    <div class="t2one">${big}
    <ul class="t2ticks">${o.items.map(t => `<li>${tick}<span>${esc(t)}</span></li>`).join('')}</ul>
    ${o.five || o.alone ? '' : '<p class="t2hint">Tomorrow: learn first, then play.</p>'}
    ${o.extra || ''}
    ${act(mainBtn('Close', 'ddclose'), `<p class="why"><span>${esc(o.five ? 'That is enough. It counts.' : 'Stop here. Come back tomorrow.')}</span></p>`)}</div></div>`;
}
