// Your week (docs/specs/2026-12-22-weekly.md): once a week, what got better, what cost the most and the one thing to practise next.
// Pure: no DOM, no store. Every sentence comes from his games, their analysis and the day records; what the data does not show is left out.
import { KINDS, argOfKey, counted, FIX_KEY, keyOf, weekAt, weekGames, weekOf } from './stats.js';
import { gameStart } from './day.js';

export const OFFER_DAYS = 3;          // Today offers the week for this many days after it ended
export const USE_DAYS = 7;            // and a new profile is offered its week only once it has a week of use
export const BASE_WEEKS = 4;          // "usual": the weeks before the week
export const MIN_WEEK = 5;            // "better" needs this many analysed games in the week,
export const MIN_BASE_WEEKS = 2;      // at least this many of the weeks before with MIN_WEEK analysed games each (one week is not "usual"),
export const MIN_BASE = 20;           // this many analysed games in them all,
export const MIN_BASE_MOVES = 4;      // this many of those moves there (it was a real habit),
export const MIN_GAIN = 0.15;         // and at least this many fewer a game (and under 60% of the usual rate)
export const MIN_ANALYSED = 0.8;      // the share of the week's games analysed before anything is said about mistakes

export const lastWeek = now => weekAt(weekOf(now).key, -1);
export const weekNumber = key => +argOfKey(key);   // '2026-12-06' -> 20261206: a later week is a larger number (merged by max)
const daysAfter = (t, n) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime(); };

// `since`: when the profile was made (S.meta.madeAt; a profile from before that was recorded has used the app long enough)
export const usedAWeek = (since, now) => !since || now >= daysAfter(since, USE_DAYS);

// Today's one line: the last finished week has a game, he has not opened it, and it ended fewer than OFFER_DAYS days ago
export function offerWeek({ games, seen, now, since }) {
  const w = lastWeek(now);
  return usedAWeek(since, now) && (seen || 0) < weekNumber(w.key) && now < daysAfter(w.end, OFFER_DAYS) && weekGames(games, w.key).length > 0;
}

// of the days of that week on which he played (m), those on which the learning was done before the first game started (n): the rule of
// learnedFirst() in js/day.js. Days before the first day record are not judged (nothing was recorded then).
export function learnedOfWeek(games, learnDays, w) {
  const first = {};
  for (const g of weekGames(games, w.key)) { if (g.otb) continue; // (typed by hand: only its day is known, not when it was played)
    const d = keyOf(new Date(g.end * 1000)), s = gameStart(g); if (!(first[d] < s)) first[d] = s; }
  const since = Object.keys(learnDays).sort()[0];
  const days = Object.keys(first).filter(d => since && d >= since);
  return { n: days.filter(d => learnDays[d] && !(first[d] < learnDays[d])).length, m: days.length };
}

// his costly moves by kind: in how many games, how many, and the winning chances they lost in all
export function mistakes(games, cls) {
  const out = {};
  for (const g of games) for (const e of cls[g.id].events || []) {
    const kind = counted(e) ? FIX_KEY(e) : null;
    if (!KINDS.includes(kind)) continue;
    const r = (out[kind] ||= { kind, games: new Set(), moves: 0, loss: 0 });
    r.games.add(g.id); r.moves++; r.loss = Math.round((r.loss + (e.drop || 0)) * 10) / 10;
  }
  return out;
}
// the costliest kind that came in 2 games or more. Ties: more games, then more moves, then the order of KINDS.
// top: no kind (repeating or not) lost more
export function costliest(week, cls, only = null) {
  const all = Object.values(mistakes(week, cls)), max = Math.max(0, ...all.map(x => x.loss));
  const k = all.filter(x => x.games.size >= 2 && (!only || x.kind === only))
    .sort((a, b) => b.loss - a.loss || b.games.size - a.games.size || b.moves - a.moves || KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind))[0];
  return k ? { kind: k.kind, games: k.games.size, top: k.loss >= max } : null;
}
// the kind that fell most against his usual, per game; never the one named as costliest. Ties: the order of KINDS
export function improved(week, base, cls, not = null) {
  const perWeek = {};
  for (const g of base) { const k = weekOf(g.end * 1000).key; perWeek[k] = (perWeek[k] || 0) + 1; }
  if (week.length < MIN_WEEK || base.length < MIN_BASE || Object.values(perWeek).filter(n => n >= MIN_WEEK).length < MIN_BASE_WEEKS) return null;
  const a = mistakes(week, cls), b = mistakes(base, cls);
  let best = null;
  for (const kind of KINDS) {
    if (kind === not || !b[kind] || b[kind].moves < MIN_BASE_MOVES) continue;
    const was = b[kind].moves / base.length, now = (a[kind] ? a[kind].moves : 0) / week.length, gain = was - now;
    if (now > was * 0.6 || gain < MIN_GAIN || (a[kind] ? a[kind].games.size : 0) / week.length >= b[kind].games.size / base.length) continue;
    if (!best || gain > best.gain + 1e-9) best = { kind, gain };
  }
  return best ? best.kind : null;
}

// games: his rated games, analysed or not. cls: id -> classifyGame(). learnDays: S.meta.learnDays. canDrill(kind): is there something to
// practise for it? -> null when the last finished week has no game, else
// { key, from, last, learned: { n, m }, better: kind | null, cost: { kind, games, top } | null, focus: kind | null }
export function weekSummary({ games, cls, learnDays = {}, now, canDrill = () => true, goal = null }) {
  const w = lastWeek(now), week = weekGames(games, w.key);
  if (!week.length) return null;
  const done = g => !g.pending && !!cls[g.id];
  const analysed = week.filter(done), enough = analysed.length >= week.length * MIN_ANALYSED;
  // goal: this week's, when it is already set. It is the kind named while this device's games bear it out, so the line and Today's plan agree
  const cost = enough ? (goal && canDrill(goal) && costliest(analysed, cls, goal)) || costliest(analysed, cls) : null;
  const from = weekAt(w.key, -BASE_WEEKS).start;
  const base = games.filter(g => done(g) && g.end * 1000 >= from && g.end * 1000 < w.start);
  const better = enough ? improved(analysed, base, cls, cost && cost.kind) : null;
  return { key: w.key, from: w.start, last: w.last, learned: learnedOfWeek(games, learnDays, w), better, cost, focus: cost && canDrill(cost.kind) ? cost.kind : null };
}

/* ---------- the words ---------- */
export const BETTER = {
  hung: 'Better: fewer hanging pieces a game than usual.',
  ignored: 'Better: fewer missed threats a game than usual.',
  miscount: 'Better: fewer bad trades a game than usual.',
  tactic: 'Better: you walked into fewer tactics a game than usual.',
  missed: 'Better: fewer missed wins a game than usual.',
  punish: 'Better: fewer of his mistakes let go a game than usual.',
  slip: 'Better: fewer winning positions slipped a game than usual.',
  endgame: 'Better: fewer endgame mistakes a game than usual.',
};
const COST = {
  hung: 'you left a piece to be taken',
  ignored: 'you missed his threat',
  miscount: 'a trade cost you',
  tactic: 'you walked into a tactic',
  missed: 'you missed winning material',
  punish: 'you let his mistake go',
  slip: 'a winning position slipped',
  endgame: 'you went wrong in the endgame',
};
export const BUTTON = {
  hung: 'Practise hanging pieces',
  ignored: 'Practise seeing threats',
  miscount: 'Practise your trades',
  tactic: 'Practise spotting tactics',
  missed: 'Practise your missed wins',
  punish: 'Practise punishing mistakes',
  slip: 'Practise winning a won game',
  endgame: 'Practise your endgames',
};
export const PLAIN_BUTTON = "Start today's practice";
export const TITLE = 'Your week', ALL_NUMBERS = 'All numbers', OFFER = 'Your week is ready';

export function learnedLine({ n, m }) {
  if (!n) return 'This week, learn first, then play.';
  if (m === 1) return 'You learned first on the one day you played.';
  return `You learned before playing on ${n} of ${m} days.`;
}
export const costLine = c => `${c.top ? 'This cost you the most' : 'This kept costing you'}: ${COST[c.kind]} in ${c.games} games.`;
export const buttonText = focus => (focus ? BUTTON[focus] : PLAIN_BUTTON);
// the screen's lines in order: [part, sentence]
export function weekLines(s) {
  const out = [['learned', learnedLine(s.learned)]];
  if (s.better) out.push(['better', BETTER[s.better]]);
  if (s.cost) out.push(['cost', costLine(s.cost)]);
  return out;
}
// every string the screen and Today's line can show (the Hebrew is checked against it)
export function allWeekTexts() {
  const out = [TITLE, ALL_NUMBERS, OFFER, PLAIN_BUTTON, ...Object.values(BETTER), ...Object.values(BUTTON)];
  out.push(learnedLine({ n: 0, m: 3 }), learnedLine({ n: 1, m: 1 }), learnedLine({ n: 3, m: 5 }));
  for (const kind of KINDS) for (const top of [true, false]) out.push(costLine({ kind, games: 3, top }));
  return out;
}

/* ---------- what is remembered ---------- */
// the screen was opened: the week is seen, and its focus is this week's goal. -> true when S.meta changed
export function keepWeek(meta, s, thisWeek) {
  let changed = false;
  if ((meta.weekSeen || 0) < weekNumber(s.key)) { meta.weekSeen = weekNumber(s.key); changed = true; }
  // the week's goal is set once. This runs while the page is drawn: two devices with different games would each write their own kind over the
  // other's, for ever (and the same for a device whose clock is a week behind)
  const g = meta.weekGoal;
  if (s.focus && !(g && g.week >= thisWeek)) { meta.weekGoal = { week: thisWeek, kind: s.focus }; changed = true; }
  return changed;
}

// Learn 1 takes the goal's drill first in its block when it has something (a queue with nothing is dropped by the planner anyway). The 5 slow
// positions stay first, and must-dos still come before it (js/plan.js). The other kinds have no drill in Learn 1 or are already first.
const GOAL_FIRST = {
  hung: ['games', ['pos']], missed: ['games', ['pos']], punish: ['games', ['pun', 'punnew']],
  miscount: ['calc', ['swaplesson', 'swap', 'swapnew']], ignored: ['calc', ['thrlesson', 'thr', 'thrnew']],
};
export function goalFirst(queues, goal, thisWeek) {
  const rule = goal && goal.week === thisWeek && GOAL_FIRST[goal.kind];
  if (!rule) return queues;
  const [block, ids] = rule, q = queues[block] || [];
  const mine = ids.flatMap(id => q.filter(e => e.id === id)), rest = q.filter(e => !ids.includes(e.id));
  const at = rest.findIndex(e => e.id !== 'slow');
  rest.splice(at < 0 ? rest.length : at, 0, ...mine);
  queues[block] = rest;
  return queues;
}
