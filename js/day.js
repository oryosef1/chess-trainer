// The day in four steps (docs/specs/2026-12-22-ui-plan.md, "Today"). Pure: no DOM, no store.
// Learn 1, games (each reviewed straight after), Learn 2, one more game. js/plan.js says what of each queue fits; this says
// which step it belongs to, what is done, and the one next thing with its reason.
import * as PL from './plan.js';
import { mergeMeta } from './merge.js';

// hours a day -> [Learn 1 minutes, games before Learn 2, Learn 2 minutes, games after it]
export const SHAPE = { 0.5: [30, 0, 0, 0], 1: [20, 1, 0, 0], 2: [45, 1, 30, 0], 3: [45, 2, 45, 0], 4: [45, 2, 45, 1], 5: [75, 2, 75, 1], 6: [105, 2, 105, 1] };
export const shapeOf = hours => { const [learn1, games1, learn2, games2] = SHAPE[hours] || SHAPE[5]; return { learn1, games1, learn2, games2 }; };
// a player who plays no games online (o.noGames): the same hours, all of it learning, in two halves
const aloneShape = hours => { const min = Math.round((SHAPE[hours] ? hours : 5) * 60), two = min > 30 ? Math.round(min / 2) : 0; return { learn1: min - two, games1: 0, learn2: two, games2: 0 }; };
export const FIVE_ITEMS = 2;   // the 5-minute day: two slow positions

// The structure of the week: { title, href, done, entry } or null. title is Today's focus; entry is its planner queue entry for the
// 'lesson' block, or null when today's part is done.
// o: { on: he plays an opening that leads to it, title, task: structTask() of js/struct.js, left: a day of the seven is still open }
export function weekFocus({ on, title, task, left }) {
  if (!on || !(task || left)) return null;
  const entry = !task ? null : task.kind === 'review' ? { id: 'struct', kind: 'structrev', n: task.n, href: task.href } : { id: 'struct', kind: 'struct', n: 1, href: task.href };
  return { title, href: '#structure', done: !task, entry };
}

const PART_BLOCKS = { warm: ['games'], tactics: ['calc', 'tactics'], openings: ['openings'], learn2: ['endgames', 'lesson'] };
const REVIEWS = ['last', 'games'];   // reviews belong to the games steps, never to learning time
// The answers that finish a part, whatever its minutes say: the pace is learnt slowly, so a quick player got session after session and no part
// ever ended. The warm-up's 10 is one full session of it (a "Punish his mistake" session is up to 10 due, or 6 mixed; the slow set is 5, then
// 5 others); tactics' 30 is three sets of ten (its drills and puzzle sets come in tens); openings' 40 cards are 13 minutes at the starting pace
// of a card. Only Today moves on: every drill stays open, and nothing is taken away.
export const ENOUGH = { warm: 10, tactics: 30, openings: 40 };

/* ---------- the day of a player below 1000 (o.low) ---------- */
// Only the PLAN is cut: every drill and every line stays open from Learn and Openings. A question takes him about a minute, so a part's
// count is one answer a minute (three cards), never over ENOUGH; the safety questions of the whole day are half its learning minutes,
// 10 to 30; and one new opening line is asked for a day.
const PER_MINUTE = { warm: 1, tactics: 1, openings: 3 };
const enoughOf = (id, budget, low) => {
  const most = ENOUGH[id] || 0;
  return low && most ? Math.min(most, Math.max(PL.MIN_SHOWN, Math.round(budget * PER_MINUTE[id]))) : most;
};
// due ones first, then the new ones
const SAFETY = ['bc', 'thr', 'rc', 'swap', 'bcnew', 'thrnew', 'rcnew', 'swapnew', 'bforce'];
export const safetyCap = minutes => Math.max(10, Math.min(30, Math.round(minutes / 2)));
// queues, mustDos: as day() takes them. minutes: the day's learning minutes; answered: safety questions answered today; newMoves: new
// opening moves learnt today. -> new queues (the old ones are not changed). A must-do's own questions count against the cap.
export function beginnerDay(queues, { mustDos = [], minutes = 20, answered = 0, newMoves = 0 } = {}) {
  let left = safetyCap(minutes) - answered - mustDos.filter(m => m.block === 'calc' && (m.kind === 'swap' || m.kind === 'thr')).reduce((a, m) => a + m.n, 0);
  const all = Object.values(queues).flat(), cut = new Map();
  for (const id of SAFETY) for (const e of all.filter(x => x.id === id)) {
    const n = Math.max(0, Math.min(e.n, left));
    cut.set(e, n); left -= n;
  }
  if (newMoves > 0) for (const e of all.filter(x => x.id === 'new')) cut.set(e, 0);
  return Object.fromEntries(Object.entries(queues).map(([b, list]) => [b, list.map(e => (cut.has(e) ? { ...e, n: cut.get(e) } : e))]));
}

// one part of the day: its queues planned into `budget` minutes
function part(id, budget, o) {
  const blocks = PART_BLOCKS[id];
  const done = {};
  for (const b of blocks) done[b] = Math.max(0, ((o.done || {})[b] || 0) - (b === 'games' ? o.reviewSecs || 0 : 0));
  const queues = Object.fromEntries(blocks.map(b => [b, ((o.queues || {})[b] || []).filter(e => !REVIEWS.includes(e.id))]));
  const P = PL.plan({
    hours: budget / 60, queues, done, pace: o.pace || {}, half: false, minBlock: PL.MIN_SHOWN,
    mustDos: (o.mustDos || []).filter(m => blocks.includes(m.block)),
    maxes: id === 'openings' ? { openings: Math.max(1, budget) } : {},
    skill: o.skill && blocks.includes(o.skill.block) ? o.skill : null,
  });
  const plan = P.blocks.filter(b => blocks.includes(b.id));
  const todo = plan.flatMap(b => b.entries).filter(e => (e.open ? e.minutes >= PL.MIN_SHOWN : e.planned > 0));
  const spent = blocks.reduce((a, b) => a + done[b], 0) / 60;
  const used = plan.reduce((a, b) => a + b.minutes, 0);
  // the session to start: planned work that can be started, else the open-ended one
  // the structure of the week comes first in its step, whatever block plans before it
  const go = todo.find(e => e.id === 'struct') || todo.find(e => !e.open && (e.href || e.act)) || todo.find(e => e.open && (e.href || e.act)) || null;
  // answered today in this part (its reviews are not the warm-up's); new moves of a dated prep are learnt by their minutes, not by a count
  const answered = Math.max(0, blocks.reduce((a, b) => a + ((o.items || {})[b] || 0), 0) - (id === 'warm' ? o.reviewItems || 0 : 0));
  const count = id === 'openings' && o.prepNeed > 0 ? 0 : enoughOf(id, budget, o.low);
  const done_ = !go || spent >= budget || (count > 0 && answered >= count);
  // minutes left: by its time, or by the answers still missing at today's speed when that is sooner; never less than a lesson that comes
  // next, which cannot be cut short
  const whole = go && !go.open && /^#lesson-/.test(go.href || '') ? Math.max(PL.paceOf(o.pace, go.kind) / 60, PL.MIN_SHOWN) : 0;
  const left = done_ ? 0 : Math.max(whole, Math.min(budget - spent, count && answered ? (count - answered) * spent / answered : Infinity));
  // does the session `go` starts finish the part? Only a counted one (an open-ended one stops when he stops), when it fills the minutes left
  // or nothing else is waiting after it
  const size = go && !go.open ? Math.max(whole, go.minutes) : 0;
  const last = () => go.planned >= go.n && plan.every(b => b.entries.every(e => e === go || (!e.open && !(e.n > 0))));
  const ends = !done_ && size > 0 && (size >= budget - spent - 0.5 || last());
  return { id, budget, plan, go, spent, used, left, ends, empty: !go && spent < 1, done: done_ };
}

// Learn 1: the warm-up (his own positions), openings (more when a dated game needs it), tactics with the rest.
function learnOne(minutes, o) {
  const share = f => Math.max(PL.MIN_SHOWN, Math.round(minutes * f));
  const need = o.prepNeed > 0 ? Math.min(Math.ceil(o.prepNeed) + 10, Math.round(minutes * 0.6)) : 0;
  const warm = part('warm', share(0.2), o);
  const openings = part('openings', Math.max(share(0.3), need), o);
  const tactics = part('tactics', Math.max(PL.MIN_SHOWN, minutes - Math.round(warm.used) - Math.round(openings.used)), o);
  return [warm, tactics, openings];
}

// o: { hours, queues, pace, mustDos, done: { block: secs today }, reviewSecs, prepNeed, skill,
//      items: { block: answers today }, reviewItems (the reviews among games' ones),
//      games: [{ id, rid, start, end, reviewed, pending }] his rated games of today, oldest first (ms),
//      last: the newest unreviewed game of any day, or null, gate: PL.ratedGate(...), breakUntil, low: he is below 1000 (beginnerDay),
//      noGames: he plays no games online, learnedAt: when today's learning was done (ms) or null, five: { on, from, items }, waitFrom: ms he went to play, or 0 }
export function day(o) {
  const shape = o.noGames ? aloneShape(o.hours) : shapeOf(o.hours), games = o.games || [], gate = o.gate || {};
  const one = learnOne(shape.learn1, o), two = shape.learn2 ? [part('learn2', shape.learn2, o)] : [];
  const learn1Done = one.every(p => p.done), learn2Done = two.every(p => p.done);
  const analysed = games.filter(g => !g.pending);
  const unrev = analysed.filter(g => !g.reviewed);
  if (o.last && !games.some(g => g.id === o.last.id)) unrev.unshift(o.last);
  const stopped = gate.why === 'stop';
  const total = shape.games1 + shape.games2;
  const gamesDone = (from, count) => (stopped || games.length >= from + count) && games.slice(from, from + count).every(g => g.reviewed);

  const slot = i => { const g = games[i]; return { n: i + 1, state: !g ? (o.waitFrom && i === games.length ? 'waiting' : '') : g.pending ? 'checking' : g.reviewed ? 'reviewed' : 'to review' }; };
  // stopped: the step asks no more (two losses) but not all its games were played: it is over, and it is not "done"
  const gameStep = (id, from, count) => ({ id, kind: 'games', count, slots: Array.from({ length: count }, (_, i) => slot(from + i)), done: gamesDone(from, count), stopped: gamesDone(from, count) && games.length < from + count });
  // started: something in the step was done today; a part that was worked on stays in the list, ticked; left: minutes, from the measured time
  const learnStep = (id, min, parts, done) => {
    const shown = parts.filter(p => !p.empty || p.spent > 0);
    const left = Math.max(1, Math.round(shown.reduce((a, p) => a + p.left, 0)));
    return { id, kind: 'learn', min, done, started: parts.some(p => p.spent > 0), left, parts: shown.map(p => ({ id: p.id, done: p.done, left: Math.max(1, Math.round(p.left)) })) };
  };
  const steps = [learnStep('learn1', shape.learn1, one, learn1Done)];
  if (shape.games1) steps.push(gameStep('games1', 0, shape.games1));
  if (shape.learn2 && !two.every(p => p.empty)) steps.push(learnStep('learn2', shape.learn2, two, learn2Done));
  if (shape.games2) steps.push(gameStep('games2', shape.games1, shape.games2));

  // the rules that can be broken: playing before learning, a second game before the review
  const five = o.five || {}, fiveDone = !!five.on && (five.items || 0) >= (five.from || 0) + FIVE_ITEMS;
  const firstStart = games.length ? Math.min(...games.map(g => g.start)) : null;
  const early = firstStart != null && !(o.learnedAt && o.learnedAt <= firstStart);
  const checking = games.some(g => g.pending);
  const allDone = !unrev.length && !checking && (five.on ? fiveDone : steps.every(s => s.done));

  const next = nextOf({ o, shape, one, two, games, unrev, steps, learn1Done, five, fiveDone, gate, total, checking });
  // (below 1000 a pile is not counted out: a beginner who plays a lot would read it as homework)
  const note = unrev.length > 2 ? (o.low ? 'Some games need a review.' : `${unrev.length} games need a review.`) : unrev.length > 1 ? 'Two games need a review.' : unrev.length && games.length && early ? 'You played early. That is OK.'
    : allDone ? 'Day done. Good work.' : early ? 'No streak today. The day still counts.' : '';
  if (next.entry && next.entry.id === 'skill') next.why = 'the skill of the week.';
  const offer = !five.on && !unrev.length && next.kind === 'learn' && !learn1Done && one.every(p => !p.spent);
  return { shape, parts: { warm: one[0], tactics: one[1], openings: one[2], learn2: two[0] || null }, steps, next, note, early, learn1Done,
    five: { on: !!five.on, done: fiveDone, offer }, done: allDone, unreviewed: unrev.length };
}

// Which of the games waiting for review (oldest first) comes now. A game just played comes first ("you remember it best"); once none
// is that fresh, the newest with this week's structure (docs/specs/2026-12-22-structures.md). week: { name, has(id) }, or nothing.
// -> { game, week: the structure's name when it is why this game is the one, else '' }
export const JUST_PLAYED_MS = 3600e3;
export function reviewPick(unrev, { week = null, now = 0 } = {}) {
  const newest = unrev[unrev.length - 1];
  if (unrev.length > 1 && week && !(now - newest.end < JUST_PLAYED_MS)) {
    for (let i = unrev.length - 1; i >= 0; i--) if (week.has(unrev[i].id)) return { game: unrev[i], week: week.name };
  }
  return { game: newest, week: '' };
}

// does a game still ask for its review? One rule for Today's steps and the marks of the Games list: a loss, the game the next one waits
// for, or any rated game of today. self: too short to review (it counts as reviewed by itself).
export const wantsReview = g => !g.reviewed && !g.self && !!(g.loss || g.gate || g.today);

const step = (kind, label, why, more) => ({ kind, label, why, ...more });
const gameStepOf = (i, shape) => (i < shape.games1 || !shape.games2 ? 'games1' : 'games2');

// the one next thing: { kind: review | waiting | five | full | learn | play | break | done, label, why, step, ... }
function nextOf({ o, shape, one, two, games, unrev, steps, learn1Done, five, fiveDone, gate, total, checking }) {
  const playing = gate.why !== 'stop' && total > 0;   // two losses stop the day's games: no sentence says he plays on
  if (unrev.length) {
    const pick = reviewPick(unrev, o), g = pick.game, i = games.findIndex(x => x.id === g.id);
    const left = playing && games.length < total;   // a game of the day is still to be played: only then "then play on"
    // "last game" only for the newest one: with a newer game reviewed or still checked, the button names the game by its row
    const newest = !games.some(x => x.end > g.end), name = newest ? 'Review last game' : i < 0 ? 'Review that game' : `Review game ${i + 1}`;
    // card: the review is a row of a games step (a game of today that fits the day's steps); else it is on no card
    const more = { game: g, slot: i + 1, card: i >= 0 && i < shape.games1 + shape.games2, step: i >= 0 ? gameStepOf(i, shape) : learn1Done && shape.games1 ? 'games1' : 'learn1' }; // (an earlier day's game is not one of today's)
    // chosen for the week's structure: its own line says so, in place of the why
    if (pick.week) return step('review', name, '', { ...more, week: pick.week });
    if (unrev.length > 1) return step('review', name, newest ? 'you remember it best.' : left ? 'review it, then play on.' : 'do it while you remember it.', more);
    if (i < 0) return step('review', name, left ? 'review it, then play on.' : 'review it before your next game.', more);
    if (!learn1Done) return step('review', 'Review that game', 'do it while you remember it.', more);
    return step('review', `Review game ${i + 1}`, left ? 'review it, then play on.' : 'do it while you remember it.', more);
  }
  if (five.on) return fiveDone ? step('full', 'Start the full day', 'only if you have time now.') : step('five', 'Start 5 minutes', 'a short day keeps the habit.');
  if (checking) return step('waiting', 'Checking your game', 'the review comes next.', { step: gameStepOf(games.length - 1, shape) });
  // once something in the step was done today, its button continues with the next part
  const learn = (stepId, p, label, why) => step('learn', steps.find(x => x.id === stepId)?.started ? label.replace(/^Start /, 'Continue ') : label, why, { step: stepId, part: p.id, entry: p.go });
  if (!learn1Done) {
    const p = one.find(x => !x.done);
    if (p.id === 'warm') return learn('learn1', p, 'Start warm-up', playing ? 'learn first, then play.' : p.go.id === 'slow' ? 'a calm start.' : 'your own mistakes first.');
    if (p.id === 'tactics') return learn('learn1', p, 'Start tactics', one[0].spent ? 'your head is warm now.' : playing ? 'learn first, then play.' : 'sharpen your eye first.');
    return learn('learn1', p, 'Start openings', playing ? 'after this, you can play.' : (two.length && !two[0].empty) || !p.ends ? 'know your first moves.' : 'this ends the day.');
  }
  const play = id => {
    const s = steps.find(x => x.id === id);
    if (!s || s.done) return null;
    if (gate.why === 'break') return learn2() || step('break', 'Do a few puzzles', 'a calm head plays better.', { step: id, until: o.breakUntil });
    const n = games.length + 1, why = id === 'games2' ? 'one more, then you are done.' : n === 1 ? 'play while you are fresh.' : 'your last game is reviewed.';
    const later = id === 'games1' ? learn2() : null; // he cannot play now: Learn 2 can go first, the game step stays open
    if (o.waitFrom) return step('waiting', 'Waiting for your game', 'review it as soon as it ends.', { step: id, n, later });
    return step('play', `Play game ${n}`, why, { step: id, n, later });
  };
  const learn2 = () => {
    const p = two[0];
    if (!p || p.done) return null;
    if (p.go.id === 'struct') return learn('learn2', p, 'Start the structure', 'one a week, from your openings.');
    if (p.go.id === 'rookc') return learn('learn2', p, 'Start endgames', 'your endgames are weak.');   // the rook course: asked for only then
    // the lessons queue opens with a test of 10 puzzles, once: the button says so ("Continue lessons" opened it)
    if (p.go.id === 'place') return step('learn', 'Start placement test', 'it shows which lessons you already know.', { step: 'learn2', part: p.id, entry: p.go });
    if (!p.spent) return learn('learn2', p, 'Start Learn 2', o.noGames ? 'a change of pace.' : 'a rest from playing.');
    const endgames = p.plan.find(b => b.id === 'endgames'), eg = endgames && endgames.entries.includes(p.go);
    return learn('learn2', p, eg ? 'Start endgames' : 'Start lessons', p.ends ? 'this ends Learn 2.' : '');   // (no reason rather than a false one)
  };
  return play('games1') || learn2() || play('games2') || step('done', 'See your day', 'everything for today is done.');
}

// The step "Next in plan" takes. He tapped "Learn first" (at `first`, ms): the learning goes on until it is done or he takes the main
// button, the game, again (at `play`); a game of his that ended since means he has played. Today's own buttons are not changed by this.
export function followOn(next, { first = 0, play = 0, games = [] } = {}) {
  return next.later && first > play && !games.some(g => g.end >= first) ? next.later : next;
}

// "Learned first: N days": days in a row on which he learned before the first rated game. today: 'YYYY-MM-DD';
// learnDays: { day: ms the learning was done }; firstGame: { day: ms the first rated game of that day started }
const DAY_MS = 864e5;
const prevDay = d => new Date(Date.parse(d + 'T12:00:00Z') - DAY_MS).toISOString().slice(0, 10);
export function learnedFirst(today, learnDays = {}, firstGame = {}) {
  const ok = d => !!learnDays[d] && !(firstGame[d] < learnDays[d]);
  let d = today, n = 0;
  if (!ok(d)) {
    if (firstGame[d]) return 0;   // he played before learning today
    d = prevDay(d);
  }
  while (ok(d)) { n++; d = prevDay(d); }
  return n;
}

// when a game started (ms), from its end and the clock time both sides used (his clocks and the time control "900+10")
export function gameStart(g) {
  const end = (g.end || 0) * 1000, m = /^(\d+)(?:\+(\d+))?$/.exec(g.tc || ''), clk = g.clk || [];
  if (!m) return end;
  const base = +m[1], inc = +(m[2] || 0);
  let used = 0;
  for (const side of [0, 1]) {
    const own = clk.filter((c, i) => i % 2 === side && c != null);
    if (own.length) used += Math.max(0, base + inc * own.length - own[own.length - 1]);
  }
  return end - (used || base) * 1000;
}

/* ---------- yesterday, in one quiet line on Today ---------- */
// What the stored records prove he did on one day, in the order it is said. meta: S.meta; deck, reviews: S.deck, S.reviews;
// dayOf: ms -> 'YYYY-MM-DD'. -> [[kind, n]], and for puzzles [kind, n, right] when right or wrong is known for every one of them.
export function dayFacts({ meta = {}, deck = {}, reviews = {}, date, dayOf }) {
  const rec = (meta.daily && meta.daily.date === date ? meta.daily : (meta.hist || {})[date]) || {};
  const on = t => !!t && dayOf(t) === date;
  const count = (...keys) => keys.reduce((a, k) => a + (rec[k] || 0), 0);
  // Slow puzzles (js/slowpz.js): a position of his own games is counted nowhere else; a puzzle of the files is in rec.puzzles too.
  const slow = ((meta.slow || {}).days || {})[date] || {};
  const asked = Object.values(slow.set || {}).filter(e => e.r === 0 || e.r === 1);
  const n = count('puzzles', 'missedRev') + asked.filter(e => e.k === 'p').length;
  // right or wrong is stored for the slow set only: a score when the day's puzzles were that one set and nothing else
  const scored = !slow.round && !rec.missedRev && count('puzzles') === asked.filter(e => e.k === 'z').length;
  const right = scored ? asked.filter(e => e.r === 1).length : 0;
  return [
    ['puzzles', n, right],
    ['lines', Object.values(deck).filter(d => String(d.id).startsWith('k-') && on(d.learnedAt)).length],
    ['reviewed', Object.values(reviews).filter(r => r.done && on(r.at)).length],
    ['positions', count('bc', 'thr', 'pun', 'swap', 'calc', 'bforce')],
    ['endgames', count('eg', 'rookend', 'rookc')],
    ['lessons', count('lesson')],
    ['runs', count('runs')],
  ].filter(f => f[1] > 0);
}

const SAID = { lines: ['new line', 'new lines'], reviewed: ['game reviewed', 'games reviewed'], positions: ['position', 'positions'], endgames: ['endgame position', 'endgame positions'], lessons: ['lesson', 'lessons'], runs: ['line review', 'line reviews'] };
// -> the line's parts, two at most (Today's 45 words), e.g. ['4 of 5 puzzles', '1 new line']. No praise, and no "0 of": a day with nothing right says its count.
export const dayParts = facts => facts.slice(0, 2).map(([kind, n, right]) => (kind === 'puzzles'
  ? right && n > 1 ? `${right} of ${n} puzzles` : `${n} ${n === 1 ? 'puzzle' : 'puzzles'}`
  : `${n} ${SAID[kind][n === 1 ? 0 : 1]}`));

// A merge keeps the later day's record whole (js/merge.js), so a device that began today from an old copy would drop the day the other
// copy still held as today. -> merged, with every such day in its history (60 days are kept).
export function keepDays(merged, sides) {
  for (const side of sides) {
    const d = side && side.daily;
    if (!d || !d.date || !merged.daily || !(d.date < merged.daily.date)) continue;
    const { boss, bossDone, newMoves, ...keep } = d;
    const hist = mergeMeta(null, { hist: merged.hist || {} }, { hist: { [d.date]: keep } }).hist;
    for (const k of Object.keys(hist).sort().slice(0, -60)) delete hist[k];
    merged.hist = hist;
  }
  return merged;
}
