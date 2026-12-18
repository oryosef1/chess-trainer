// The day plan (docs/specs/2026-12-16-day-plan.md): how many minutes each block of the day gets.
// Pure: no DOM, no store, no app.js import. Plain data in, plain data out.
//   queues: { [blockId]: [{ id, kind, n, open?, urgent?, first?, label? }] }   n = items left; open = open-ended (n is ignored); first = before the must-dos
//   mustDos: [{ id, block, kind, n, label? }]   weekly weak spots; they open the block of their kind
//   pace: { [kind]: seconds per item }   (missing kinds use START_PACE)
//   done: { [blockId]: seconds done today }

import { withSkill } from './skills.js'; // the one hook of the skill of the week (docs/specs/2026-12-18-skills.md)

export const MIN_BLOCK = 15;
// the blocks in order: hard thinking while fresh, then review, lighter work, play. max = the most minutes a queue can ask for
export const BLOCKS = [
  { id: 'openings', max: 45 }, { id: 'calc', max: 60 }, { id: 'tactics', max: 60 }, { id: 'games', max: 60 },
  { id: 'lesson', max: 45 }, { id: 'endgames', max: 20 }, { id: 'play', max: 60 },
];
// spare time goes to the open-ended queues in this order, up to this many minutes
export const SPARE = [['tactics', 90], ['calc', 60], ['play', 90]];
export const START_PACE = { card: 20, newmove: 60, puzzle: 75, missed: 60, calc: 240, bc: 45, swap: 60, pun: 60, convlesson: 900, position: 90, reply: 60, lesson: 1500, endgame: 900, review: 600, coach: 2700, spar: 330, bforce: 100, thr: 70 };
// the block each kind of session belongs to
export const KIND_BLOCK = { card: 'openings', newmove: 'openings', calc: 'calc', bc: 'calc', swap: 'calc', pun: 'games', convlesson: 'games', puzzle: 'tactics', missed: 'tactics', position: 'games', reply: 'games', review: 'games', lesson: 'lesson', endgame: 'endgames', coach: 'play', spar: 'openings', bforce: 'calc', thr: 'calc' };
export const HOURS = [0.5, 1, 2, 3, 4, 5, 6];
export const IDLE_SECS = 90;

export const paceOf = (pace, kind) => (pace && pace[kind] > 0 ? pace[kind] : START_PACE[kind] || 60);
// the moving average of seconds per item
export const ewma = (old, sample, a = 0.2) => Math.round((old * (1 - a) + sample * a) * 100) / 100;
// a sample is ignored when it is clearly not a session (a few seconds, or someone walked away). The floor is 15% of the starting pace,
// but never over 60 s an item: a three-minute lesson is a real one (12 lessons in 35 minutes were all ignored, learning review 2026-12-17)
export const SAMPLE_FLOOR = 60;
export const sampleOk = (kind, secs, items) => items > 0 && secs / items >= Math.min(START_PACE[kind] * 0.15, SAMPLE_FLOOR) && secs / items <= START_PACE[kind] * 6;

// minutes for display: "about 25 min" (steps of 5 from 10 up)
export const roundMin = m => (m >= 10 ? Math.round(m / 5) * 5 : Math.max(m > 0 ? 1 : 0, Math.round(m)));

// Active time of one session: seconds between inputs count up to the idle limit each (a longer gap is a pause).
// Calculation puzzles and coach games are thought about for minutes without a touch, so their limit is higher.
export const IDLE = { calc: 300, coach: 300, swap: 120, pun: 120, spar: 120, thr: 120 };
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
export function plan({ hours = 5, queues = {}, pace = {}, mustDos = [], done = {}, skill = null }) {
  const total = Math.round(hours * 60), half = total <= 30;
  queues = withSkill(queues, half ? null : skill); // the skill of the week (docs/specs/2026-12-18-skills.md): first in its block, not a must-do; never on the 30-minute day
  const info = BLOCKS.map(b => {
    // an entry marked `first` (the review of the last loss) is shown before the must-dos; the must-dos open the rest of the block
    const q = queues[b.id] || [];
    let entries = [...q.filter(e => e.first), ...mustDos.filter(m => m.block === b.id).map(m => ({ ...m, must: true })), ...q.filter(e => !e.first)];
    if (half) entries = entries.filter(e => e.must || (b.id === 'openings' && e.kind === 'card'));   // the 30-minute day: due opening cards and must-dos
    return { id: b.id, max: b.max, entries, doneMin: (done[b.id] || 0) / 60, mustMin: 0, minutes: 0, spare: 0 };
  });
  // 1. every must-do, first
  // (the urgent `first` entry, the review of the last loss, is funded right after them, before any normal queue: it is never squeezed out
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
  // 2. the normal queues, in order
  for (const b of info) {
    const normal = b.entries.filter(e => !e.must && !e.first), nd = need(normal, pace), carry = Math.max(0, b.doneMin - b.mustMin);
    let alloc = 0;
    if (half) { if (b.id === 'openings') { const c = nd + carry; alloc = c > 0 ? Math.min(15, Math.max(c, MIN_SHOWN)) : 0; } }
    else if (nd <= 0) alloc = Math.min(Math.floor(carry), Math.max(0, b.max - b.mustMin));              // finished: exactly the minutes done
    else {
      const want = Math.max(MIN_BLOCK, Math.min(Math.max(0, b.max - b.mustMin), nd + carry));
      alloc = want <= remaining ? want : remaining >= MIN_BLOCK ? remaining : Math.min(Math.floor(carry), want);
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
    if (b.norm + b.mustMin === 0 && add < MIN_BLOCK) continue;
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
