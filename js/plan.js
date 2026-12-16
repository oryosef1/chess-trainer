// The day plan (docs/specs/2026-12-16-day-plan.md): how many minutes each block of the day gets.
// Pure: no DOM, no store, no app.js import. Plain data in, plain data out.
//   queues: { [blockId]: [{ id, kind, n, open?, urgent?, first?, label? }] }   n = items left; open = open-ended (n is ignored); first = before the must-dos
//   mustDos: [{ id, block, kind, n, label? }]   weekly weak spots; they open the block of their kind
//   pace: { [kind]: seconds per item }   (missing kinds use START_PACE)
//   done: { [blockId]: seconds done today }

export const MIN_BLOCK = 15;
// the blocks in order: hard thinking while fresh, then review, lighter work, play. max = the most minutes a queue can ask for
export const BLOCKS = [
  { id: 'openings', max: 45 }, { id: 'calc', max: 45 }, { id: 'tactics', max: 60 }, { id: 'games', max: 60 },
  { id: 'lesson', max: 45 }, { id: 'endgames', max: 30 }, { id: 'play', max: 60 },
];
// spare time goes to the open-ended queues in this order, up to this many minutes
export const SPARE = [['tactics', 90], ['calc', 60], ['play', 90]];
export const START_PACE = { card: 20, newmove: 60, puzzle: 75, missed: 60, calc: 240, bc: 45, position: 90, reply: 60, lesson: 1500, endgame: 900, review: 600, coach: 2700 };
// the block each kind of session belongs to
export const KIND_BLOCK = { card: 'openings', newmove: 'openings', calc: 'calc', bc: 'calc', puzzle: 'tactics', missed: 'tactics', position: 'games', reply: 'games', review: 'games', lesson: 'lesson', endgame: 'endgames', coach: 'play' };
export const HOURS = [0.5, 1, 2, 3, 4, 5, 6];
export const IDLE_SECS = 90;

export const paceOf = (pace, kind) => (pace && pace[kind] > 0 ? pace[kind] : START_PACE[kind] || 60);
// the moving average of seconds per item
export const ewma = (old, sample, a = 0.2) => Math.round((old * (1 - a) + sample * a) * 100) / 100;
// a sample is ignored when it is clearly not a session (a few seconds, or someone walked away)
export const sampleOk = (kind, secs, items) => items > 0 && secs / items >= START_PACE[kind] * 0.15 && secs / items <= START_PACE[kind] * 6;

// minutes for display: "about 25 min" (steps of 5 from 10 up)
export const roundMin = m => (m >= 10 ? Math.round(m / 5) * 5 : Math.max(m > 0 ? 1 : 0, Math.round(m)));

// Active time of one session: seconds between inputs count up to IDLE_SECS each (a gap longer than that is a pause).
export function makeTimer(kind, now) {
  const t = { kind, start: now, last: now, active: 0, items: 0 };
  t.touch = at => { const gap = (at - t.last) / 1000; t.active += Math.min(gap, IDLE_SECS); t.last = at; };
  t.secs = at => { const gap = (at - t.last) / 1000; return t.active + Math.min(gap, IDLE_SECS); };
  return t;
}

const need = (entries, pace) => entries.filter(e => !e.open).reduce((a, e) => a + e.n * paceOf(pace, e.kind) / 60, 0);

// -> { total, blocks: [{ id, minutes, max, need, doneMin, entries: [{ ...entry, planned, over, minutes }], overflow, open }], free, light }
// A block's minutes include what is already done today, so the plan stays still while he works through it.
export function plan({ hours = 5, queues = {}, pace = {}, mustDos = [], done = {} }) {
  const total = Math.round(hours * 60), half = total <= 30;
  const info = BLOCKS.map(b => {
    // an entry marked `first` (the review of the last loss) goes before the must-dos; the must-dos open the rest of the block
    const q = queues[b.id] || [];
    let entries = [...q.filter(e => e.first), ...mustDos.filter(m => m.block === b.id).map(m => ({ ...m, must: true })), ...q.filter(e => !e.first)];
    // the 30-minute day: due opening cards and must-dos only
    if (half) entries = entries.filter(e => e.must || (b.id === 'openings' && e.kind === 'card'));
    return { id: b.id, max: b.max, entries, doneMin: (done[b.id] || 0) / 60, minutes: 0 };
  });
  let remaining = total;
  if (half) {
    let mustLeft = 15;
    for (const b of info) {
      const ms = need(b.entries.filter(e => e.must), pace);
      const m = Math.min(ms, mustLeft); mustLeft -= m; b.must = m;
    }
    for (const b of info) {
      const cards = b.id === 'openings' ? need(b.entries.filter(e => !e.must), pace) : 0;
      b.minutes = Math.max(Math.round(b.doneMin), Math.round(Math.min(15, cards + (b.id === 'openings' ? b.doneMin : 0))) + Math.floor(b.must));
    }
    remaining = total - info.reduce((a, b) => a + b.minutes, 0);
  } else {
    for (const b of info) {
      const q = need(b.entries, pace) + b.doneMin;
      if (q <= 0) continue;
      const want = Math.max(MIN_BLOCK, Math.min(b.max, q));
      let alloc = want <= remaining ? want : remaining >= MIN_BLOCK ? remaining : 0;
      alloc = Math.round(Math.max(alloc, Math.min(b.doneMin, b.max)));
      b.minutes = alloc; remaining = Math.max(0, remaining - alloc);
    }
    // spare time: the open-ended queues, in order
    for (const [id, cap] of SPARE) {
      const b = info.find(x => x.id === id);
      if (!b.entries.some(e => e.open) || remaining <= 0) continue;
      const room = cap - b.minutes; if (room <= 0) continue;
      const add = Math.min(room, remaining);
      if (b.minutes === 0 && add < MIN_BLOCK) continue;
      b.minutes += add; remaining -= add;
    }
  }
  const blocks = info.map(b => {
    let left = Math.max(0, b.minutes - b.doneMin);                 // minutes still to give out
    const entries = b.entries.map(e => {
      if (e.open) return { ...e, planned: 0, over: 0, minutes: 0 };
      const per = paceOf(pace, e.kind) / 60, planned = Math.min(e.n, Math.floor(left / per + 1e-9)), over = e.n - planned;
      left -= planned * per; return { ...e, planned, over, minutes: Math.round(planned * per * 10) / 10 };
    });
    const open = entries.find(e => e.open); if (open) open.minutes = Math.round(left * 10) / 10;
    return { id: b.id, minutes: b.minutes, max: b.max, need: Math.round(need(b.entries, pace) * 10) / 10, doneMin: Math.round(b.doneMin * 10) / 10, entries, overflow: entries.reduce((a, e) => a + e.over, 0), open: !!open };
  });
  const free = Math.round(remaining);
  return { total, blocks, free, light: !half && free >= 5 };
}
