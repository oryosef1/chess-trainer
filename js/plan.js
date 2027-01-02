// The day plan (docs/specs/2026-12-16-day-plan.md): how many minutes each block of the day gets.
// Pure: no DOM, no store, no app.js import. Plain data in, plain data out.
//   queues: { [blockId]: [{ id, kind, n, open?, urgent?, first?, label? }] }   n = items left; open = open-ended (n is ignored); first = before the must-dos
//   mustDos: [{ id, block, kind, n, label? }]   weekly weak spots; they open the block of their kind
//   pace: { [kind]: seconds per item }   (missing kinds use START_PACE)
//   done: { [blockId]: seconds done today }

import { withSkill } from './skills.js'; // the one hook of the skill of the week (docs/specs/2026-12-18-skills.md)

export const MIN_BLOCK = 15;
// the blocks in order: hard thinking while fresh, then his games, the lighter work, play (learning review 2026-12-17, finding 9;
// docs/specs/2026-12-19-today-plan.md). max = the most minutes a queue can ask for (Openings 45 -> 30, Endgames 20 -> 30);
// floor = the minutes the block always gets on a day of FLOOR_FROM minutes or more (Openings is near the end now: its due cards still get time)
export const BLOCKS = [
  { id: 'calc', max: 60 }, { id: 'tactics', max: 60 }, { id: 'games', max: 60 }, { id: 'endgames', max: 30 },
  { id: 'lesson', max: 45 }, { id: 'openings', max: 30, floor: 10 }, { id: 'play', max: 60 },
];
export const FLOOR_FROM = 120;
// spare time goes to the open-ended queues in this order, up to this many minutes
export const SPARE = [['tactics', 90], ['calc', 60], ['play', 90]];
// lessonpz: a lesson of puzzles (its idea, then 8 puzzles); lesson: the others. place: a puzzle of the placement test. trd: one "Trade or keep?"
// question; rookend: one real rook ending played out. prepspar: a session of three spars against the prep's opponent. bctac: a drill A item of the tactic must-do
export const START_PACE = { card: 20, newmove: 60, puzzle: 75, missed: 60, calc: 240, bc: 45, swap: 60, pun: 60, convlesson: 900, position: 90, reply: 60, lesson: 1500, lessonpz: 600, struct: 1500, structrev: 90, slow: 150, place: 75, endgame: 900, trd: 45, rookend: 600, rookc: 600, review: 600, coach: 2700, spar: 330, prepspar: 900, bforce: 100, thr: 70, rc: 60, bctac: 45, see: 330, fix: 150 };
// the block each kind of session belongs to
export const KIND_BLOCK = { see: 'calc', card: 'openings', newmove: 'openings', calc: 'calc', bc: 'calc', swap: 'calc', pun: 'games', convlesson: 'lesson', puzzle: 'tactics', missed: 'tactics', position: 'games', reply: 'games', review: 'games', lesson: 'lesson', lessonpz: 'lesson', struct: 'lesson', structrev: 'lesson', slow: 'games', place: 'lesson', endgame: 'endgames', trd: 'endgames', rookend: 'endgames', rookc: 'endgames', coach: 'play', spar: 'openings', prepspar: 'openings', fix: 'openings', bforce: 'calc', thr: 'calc', rc: 'calc', bctac: 'tactics' };
export const HOURS = [0.5, 1, 2, 3, 4, 5, 6];
export const IDLE_SECS = 90;

export const paceOf = (pace, kind) => (pace && pace[kind] > 0 ? pace[kind] : START_PACE[kind] || 60);
// the moving average of seconds per item
export const ewma = (old, sample, a = 0.2) => Math.round((old * (1 - a) + sample * a) * 100) / 100;
// a sample is ignored when it is clearly not a session (a few seconds, or someone walked away). The floor is 15% of the starting pace,
// but never over 60 s an item: a three-minute lesson is a real one (12 lessons in 35 minutes were all ignored, learning review 2026-12-17)
export const SAMPLE_FLOOR = 60;
export const sampleOk = (kind, secs, items) => items > 0 && secs / items >= Math.min(START_PACE[kind] * 0.15, SAMPLE_FLOOR) && secs / items <= START_PACE[kind] * 6;

// What a running session has earned goes into the day's record as he goes (js/app.js paceCredit), so a reload, a closed tab or a killed app
// loses none of it. Only what `paid` does not hold yet is added, and `paid` is brought up to date: nothing is added twice.
// dayOf: the day's record; s: the session so far { kind, secs, items, skill, at }. -> { secs, items } added now
export function creditDay(dayOf, s, paid) {
  const secs = Math.max(0, Math.round(s.secs) - paid.secs), items = Math.max(0, (s.items || 0) - paid.items);
  if (!secs && !items) return { secs, items };
  const dl = dayOf(), b = KIND_BLOCK[s.kind], review = s.kind === 'review';
  if (secs) {
    (dl.blockSecs ||= {})[b] = (dl.blockSecs[b] || 0) + secs;
    if (review) dl.reviewSecs = (dl.reviewSecs || 0) + secs;
    if (s.skill) (dl.ss ||= {})[s.skill] = (dl.ss[s.skill] || 0) + secs;
  }
  if (items) {
    (dl.blockItems ||= {})[b] = (dl.blockItems[b] || 0) + items;
    if (review) dl.reviewItems = (dl.reviewItems || 0) + items;
  }
  if (!review) dl.lastAt = s.at;
  paid.secs += secs; paid.items += items;
  return { secs, items };
}

// A session's time that no save holds yet. The 45 s timer and a page put away write only this note in this browser, never the database: a
// computer left on an open drill would write the whole settings document over the answers a phone gave meanwhile (answers are saved as
// they are given). p: the running session { t, skill, paid, key: its note's key, note: the seconds its note holds }; st: localStorage.
export function noteWrite(st, p, { now, date, skill }) {
  noteTaken(st, p);
  const secs = Math.round(p.t.secs(now)) - p.paid.secs;
  if (secs < 1) return;
  try { st.setItem(p.key, JSON.stringify({ date, kind: p.t.kind, skill, secs, at: p.t.last })); p.note = secs; } catch (e) { /* no storage */ }
}
// another page has taken the note: it counted that time, so this one counts it as paid
export function noteTaken(st, p) {
  if (!p.note) return;
  try { if (st.getItem(p.key) !== null) return; } catch (e) { return; }
  p.paid.secs += p.note; p.note = 0;
}
// the note goes when a save carries its time (or the session's time is dropped)
export function noteDrop(st, p) {
  if (!p || !p.note) return;
  p.note = 0;
  try { st.removeItem(p.key); } catch (e) { /* no storage */ }
}
// The notes pages left: today's time goes into the day's record, another day's is dropped, and each note is removed. -> anything added
export function notesCredit(st, prefix, today, dayOf) {
  let got = false;
  try {
    for (const k of Array.from({ length: st.length }, (_, i) => st.key(i)).filter(k => k.startsWith(prefix))) {
      let n = null;
      try { n = JSON.parse(st.getItem(k)); } catch (e) { /* not a note */ }
      st.removeItem(k);
      if (!n || n.date !== today || !KIND_BLOCK[n.kind] || !(n.secs > 0)) continue;
      creditDay(dayOf, { kind: n.kind, secs: n.secs, items: 0, skill: n.skill, at: Math.max(n.at || 0, dayOf().lastAt || 0) }, { secs: 0, items: 0 });
      got = true;
    }
  } catch (e) { /* no storage */ }
  return got;
}

// minutes for display: "about 25 min" (steps of 5 from 10 up)
export const roundMin = m => (m >= 10 ? Math.round(m / 5) * 5 : Math.max(m > 0 ? 1 : 0, Math.round(m)));

// Active time of one session: seconds between inputs count up to the idle limit each (a longer gap is a pause).
// Calculation puzzles and coach games are thought about for minutes without a touch, so their limit is higher.
export const IDLE = { calc: 300, coach: 300, swap: 120, pun: 120, spar: 120, thr: 120, rc: 120, see: 180 };
export const idleOf = kind => IDLE[kind] || IDLE_SECS;
export function makeTimer(kind, now) {
  const t = { kind, start: now, last: now, active: 0, items: 0, idle: idleOf(kind) };
  t.touch = at => { const gap = (at - t.last) / 1000; t.active += Math.min(gap, t.idle); t.last = at; };
  t.secs = at => { const gap = (at - t.last) / 1000; return t.active + Math.min(gap, t.idle); };
  return t;
}

export const MIN_SHOWN = 5;   // a block that is shown is never under 5 minutes
const need = (entries, pace) => entries.filter(e => !e.open).reduce((a, e) => a + e.n * paceOf(pace, e.kind) / 60, 0);
const r1 = x => Math.round(x * 10) / 10;

// -> { total, blocks: [{ id, minutes, max, need, doneMin, entries: [{ ...entry, planned, over, minutes }], overflow, open }], free, light }
// Must-dos are funded first, in any block (the 30-minute day: up to 15 minutes in all); one that cannot get 5 minutes has planned 0 and counts as overflow.
// A block's minutes include what is already done today, so the plan stays still while he works; a block with nothing left to do has exactly the minutes done.
// maxes: { [blockId]: minutes } in place of a block's max (a dated prep that needs more of Openings)
// half, minBlock: js/day.js plans one part of a day at a time (a few minutes is not a 30-minute day there)
export function plan({ hours = 5, queues = {}, pace = {}, mustDos = [], done = {}, maxes = {}, skill = null, half: halfDay, minBlock = MIN_BLOCK }) {
  const total = Math.round(hours * 60), half = halfDay ?? total <= 30;
  queues = withSkill(queues, half ? null : skill); // the skill of the week (docs/specs/2026-12-18-skills.md): first in its block, not a must-do; never on the 30-minute day
  const info = BLOCKS.map(b0 => {
    const b = maxes[b0.id] > 0 ? { ...b0, max: maxes[b0.id] } : b0;
    // an entry marked `first` (the review of the last game, the skill of the week) is shown before the must-dos; the must-dos open the rest of the block
    const q = queues[b.id] || [];
    let entries = [...q.filter(e => e.first), ...mustDos.filter(m => m.block === b.id).map(m => ({ ...m, must: true })), ...q.filter(e => !e.first)];
    if (half) entries = entries.filter(e => e.must || (b.id === 'openings' && e.kind === 'card'));   // the 30-minute day: due opening cards and must-dos
    return { id: b.id, max: b.max, floor: b.floor || 0, entries, doneMin: (done[b.id] || 0) / 60, mustMin: 0, minutes: 0, spare: 0 };
  });
  // 1. every must-do, first
  // (the urgent `first` entry, the review of the last game, is funded right after them, before any normal queue: it is never squeezed out
  // by the blocks before it, and it never pushes a must-do out)
  let pool = half ? 15 : total;
  for (const pass of [1, 0]) for (const b of info) for (const e of b.entries) {
    if (!(pass ? e.must : e.first && !e.must) || e.n <= 0) continue;
    const want = Math.max(e.n * paceOf(pace, e.kind) / 60 + (b.mustMin === 0 ? b.doneMin : 0), MIN_SHOWN), room = Math.max(0, b.max - b.mustMin);
    const g = Math.min(want, pool, room);
    if (g < MIN_SHOWN || g < Math.min(want, paceOf(pace, e.kind) / 60) - 1e-9) { e.grant = 0; continue; }   // at least 5 minutes, and room for one whole item
    e.grant = g; b.mustMin += g; pool -= g;
  }
  // whole minutes from here on: the blocks show their must minutes rounded, so the pool is counted rounded too (else 12.5 + 12.5 shows as 26 of 25).
  // Largest remainder: the rounded minutes add up to the rounded sum, never over the pool (40 + 12.5 + 7.5 shows as 60, not 61).
  const mustSum = Math.min(half ? 15 : total, Math.round(info.reduce((a, b) => a + b.mustMin, 0)));
  for (const b of info) b.mustR = Math.floor(b.mustMin + 1e-9);
  let extra = mustSum - info.reduce((a, b) => a + b.mustR, 0);
  for (const b of [...info].sort((x, y) => (y.mustMin - y.mustR) - (x.mustMin - x.mustR))) { if (extra <= 0) break; if (b.mustMin - b.mustR > 1e-9) { b.mustR++; extra--; } }
  const mustRound = info.reduce((a, b) => a + b.mustR, 0);
  let remaining = half ? total - mustRound : Math.max(0, total - mustRound);
  // the floor: a block with one (Openings) keeps up to its floor of minutes out of the pool before the blocks ahead of it take theirs
  const normalOf = b => b.entries.filter(e => !e.must && !e.first), floors = {};
  if (!half && total >= FLOOR_FROM) for (const b of info) if (b.floor) {
    const nd = need(normalOf(b), pace); if (nd <= 0) continue;
    const f = Math.min(b.floor, Math.max(0, b.max - b.mustR), Math.ceil(nd + Math.max(0, b.doneMin - b.mustMin)), remaining);
    if (f > 0) { floors[b.id] = f; remaining -= f; }
  }
  // 2. the normal queues, in order
  for (const b of info) {
    const normal = normalOf(b), nd = need(normal, pace), carry = Math.max(0, b.doneMin - b.mustMin), fl = floors[b.id] || 0;
    remaining += fl;
    let alloc = 0;
    if (half) { if (b.id === 'openings') { const c = nd + carry; alloc = c > 0 ? Math.min(15, Math.max(c, MIN_SHOWN)) : 0; } }
    else if (nd <= 0) alloc = Math.min(Math.floor(carry), Math.max(0, b.max - b.mustMin));              // finished: exactly the minutes done
    else {
      const want = Math.max(minBlock, Math.min(Math.max(0, b.max - b.mustMin), nd + carry));
      alloc = want <= remaining ? want : remaining >= minBlock ? remaining : fl ? Math.min(want, remaining) : Math.min(Math.floor(carry), want);
    }
    b.norm = Math.round(alloc); remaining = Math.max(0, remaining - b.norm);
  }
  if (half) remaining = total - info.reduce((a, b) => a + b.norm + b.mustR, 0);
  // 3. spare time: the open-ended queues, in order
  if (!half) for (const [id, cap] of SPARE) {
    const b = info.find(x => x.id === id);
    if (!b.entries.some(e => e.open) || remaining <= 0) continue;
    const room = cap - (b.norm + b.mustR); if (room <= 0) continue;
    const add = Math.min(room, remaining);
    if (b.norm + b.mustMin === 0 && add < minBlock) continue;
    b.spare = add; remaining -= add;
  }
  const blocks = info.map(b => {
    const minutes = b.mustR + b.norm + b.spare;
    let mustLeft = b.mustMin, normLeft = Math.max(0, b.norm + b.spare - Math.max(0, b.doneMin - b.mustMin));
    const entries = b.entries.map(e => {
      if (e.open) return { ...e, planned: 0, over: 0, minutes: 0 };
      const per = paceOf(pace, e.kind) / 60;
      let planned;
      const funded = e.must || e.first;
      if (funded) { const g = e.grant || 0; planned = g > 0 ? Math.min(e.n, Math.max(1, Math.floor(g / per + 1e-9))) : 0; }
      else { const k = normLeft / per + 1e-9; planned = Math.min(e.n, Math.max(0, k >= 1 ? Math.floor(k) : Math.round(k))); }   // never more than the block holds (2 lessons in a block of 45 minutes)
      if (!funded) normLeft -= planned * per;
      return { ...e, planned, over: e.n - planned, minutes: r1(planned * per) };
    });
    const open = entries.find(e => e.open); if (open) open.minutes = r1(Math.max(0, normLeft));
    return { id: b.id, minutes, max: b.max, need: r1(need(b.entries, pace)), doneMin: r1(b.doneMin), entries, overflow: entries.reduce((a, e) => a + e.over, 0), open: !!open };
  });
  const free = Math.round(remaining);
  return { total, blocks, free, light: !half && free >= 5 };
}

/* ---- docs/specs/2026-12-19-today-plan.md ---- */
// D2: what Today shows for an entry is what the session started from it takes. -> { id, n, waiting } or null (open-ended, nothing planned)
export const planCap = e => (e && !e.open && e.planned > 0 ? { id: e.id, n: e.planned, waiting: Math.max(0, e.n - e.planned) } : null);
export const capList = (list, cap) => (cap && cap.n > 0 ? list.slice(0, cap.n) : list);
// D1: a block's one line, "3 tasks · 45 min": the entries with planned work, and an open-ended one with 5 minutes or more
export const blockTasks = b => b.entries.filter(e => (e.open ? e.minutes >= MIN_SHOWN : e.planned > 0)).length;
// D1: "Continue · 41 left": the planned items left in a block (open-ended entries have no count)
export const blockLeft = b => b.entries.reduce((a, e) => a + (e.open ? 0 : e.planned), 0);

// D3 (3): the new moves a tree gives today. A tree under 30 days old: at most 10 (his setting if lower). A prep tree with a dated game:
// the moves it had left this morning over the days before the game, at most 40 a day; the day before the game is kept for review (none
// that day, nor on the day).
export const YOUNG_DAYS = 30, YOUNG_LIMIT = 10, DEEP_PLY = 20, PREP_MAX = 40;
export function treeNewCap({ limit = 25, ageDays = 0, daysLeft = null, left = 0 }) {
  if (daysLeft != null) return daysLeft <= 1 ? 0 : Math.min(PREP_MAX, Math.ceil(left / (daysLeft - 1)));
  return ageDays < YOUNG_DAYS ? Math.min(limit, YOUNG_LIMIT) : limit;
}
// D4: the prep's moves that cannot be learned before the game at 40 a day (said on Openings: learn the main lines first)
export const prepWontFit = ({ daysLeft = null, left = 0 }) => (daysLeft == null ? 0 : Math.max(0, left - PREP_MAX * Math.max(0, daysLeft - 1)));
// D3 (3): a line whose own moves start past ply 20 waits until his games reach the position it starts from (prep trees and the lines his games asked for are exempt)
export const deepWaits = ({ from = 0, reached = 0, exempt = false }) => !exempt && from >= DEEP_PLY && !(reached > 0);

// D3 (8): at most 2 new lessons a day; the placement test: up to 5 untouched lessons of puzzles from the basic tracks, one puzzle each
// The placement test asks 2 puzzles of each lesson's theme; a lesson is placed only after both are solved first time (theme hidden)
export const NEW_LESSONS_DAY = 2, PLACE_N = 5, PLACE_PER = 2, PLACE_TRACKS = ['Tactics', 'Mating patterns'];
// answers: [{ lesson, ok }] -> the lessons with PLACE_PER first-try solves
export const placedLessons = (answers, per = PLACE_PER) => { const n = {}; for (const a of answers) if (a.ok) n[a.lesson] = (n[a.lesson] || 0) + 1; return Object.keys(n).filter(k => n[k] >= per); };
export const newLessonsLeft = done => Math.max(0, NEW_LESSONS_DAY - (done || 0));
export const placeLessons = (lessons, has) => lessons.filter(L => L.theme && PLACE_TRACKS.includes(L.track) && !has(L)).slice(0, PLACE_N);
// the kind of a lesson for its pace: a lesson of puzzles, or the others
export const lessonKind = L => (L && L.theme ? 'lessonpz' : 'lesson');

// D3 (10): the rated-game rules. The hour's break after a loss and the stop after 2 losses in a row stay; "3 a day" is gone: the next game
// waits until his last game is reviewed (and the must-dos Today offers are done). -> { done, wait, why: 'stop' | 'break' | 'must' | 'review' | '' }
export function ratedGate({ rules = true, lossRun = 0, breakUntil = 0, mustLeft = 0, lastUnreviewed = false, now = Date.now() }) {
  if (!rules) return { done: false, wait: false, why: '' };
  if (lossRun >= 2) return { done: true, wait: false, why: 'stop' };
  if (breakUntil > now) return { done: false, wait: true, why: 'break' };
  if (mustLeft > 0) return { done: false, wait: true, why: 'must' };
  if (lastUnreviewed) return { done: false, wait: true, why: 'review' };
  return { done: false, wait: false, why: '' };
}
// D3 (10): a game that reviews itself: under 10 moves, or abandoned or aborted (nothing to learn, and the review could never be finished)
export const reviewsItself = g => !g || !g.san || g.san.length < 20 || /abandon|abort/i.test(`${g.term || ''} ${g.result || ''}`);
