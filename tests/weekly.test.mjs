// Your week (docs/specs/2026-12-22-weekly.md): the week, the offer, what each line may say, what is remembered and merged, the Hebrew, and every
// sentence recounted on real games (the two seeds; the backup too when CT_BACKUP is set).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
process.env.TZ = 'Asia/Jerusalem'; // the daylight saving cases below are its changes (March 27 and October 25, 2026)
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const { classifyGame } = await import('../js/core.js');
const { gameStart } = await import('../js/day.js');
const { mergeMeta } = await import('../js/merge.js');
const { KINDS, FIX_KEY, keyOf, weekAt, weekGames, weekOf } = await import('../js/stats.js');
const W = await import('../js/weekly.js');
const { weeklyHtml, weekOffer } = await import('../js/weeklyui.js');
const { mask } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { HE_WEEKLY } = await import('../js/i18n-he-weekly.js');
const { keepsPlaceholders } = await import('./he-ph.mjs');

const at = (y, m, d, h = 12, min = 0) => new Date(y, m - 1, d, h, min).getTime();
const HOUR = 3600000;
// a game that ended at t (a 10 minute game; 100 s used by each side, so it started 200 s before)
const game = (id, t, o = {}) => ({ id, end: Math.round(t / 1000), tc: '600', clk: [500, 500], ...o });
const ev = (kind, drop = 20, o = {}) => ({ sev: 'blunder', kind, drop, ...o });
// n games on the days of a week, each with the events the function gives it
function fill(cls, prefix, weekKey, n, events = () => []) {
  const s = new Date(weekAt(weekKey).start);
  return Array.from({ length: n }, (_, i) => {
    const id = prefix + i;
    cls[id] = { events: events(i) };
    return game(id, new Date(s.getFullYear(), s.getMonth(), s.getDate() + (i % 7), 12, i).getTime());
  });
}
const NOW = at(2026, 12, 14, 9), LAST = '2026-12-06'; // a Monday, and the week before it

/* ---------- the week and the offer ---------- */
test('the week is the last finished one, across a month and a year change', () => {
  assert.equal(W.lastWeek(at(2026, 12, 1)).key, '2026-11-22');
  assert.equal(W.lastWeek(at(2027, 1, 4)).key, '2026-12-27');
  assert.equal(W.lastWeek(at(2027, 1, 10, 0, 0)).key, '2027-01-03');
  assert.ok(W.weekNumber('2027-01-03') > W.weekNumber('2026-12-27'));
  assert.equal(W.lastWeek(at(2026, 12, 19, 23, 59)).key, '2026-12-06'); // Saturday: this week is not over
  assert.equal(W.lastWeek(at(2026, 12, 20, 0, 0)).key, '2026-12-13');
});

test('Today offers the week from Sunday to the end of Tuesday, until it is opened', () => {
  const games = [game('a', at(2026, 12, 8))];
  const offer = (now, seen) => W.offerWeek({ games, seen, now });
  assert.equal(offer(at(2026, 12, 13, 0, 0)), true);
  assert.equal(offer(at(2026, 12, 15, 23, 59)), true);
  assert.equal(offer(at(2026, 12, 16, 0, 0)), false);
  assert.equal(offer(NOW, W.weekNumber(LAST)), false);      // opened
  assert.equal(offer(NOW, W.weekNumber('2026-11-29')), true); // an older week was the last opened
  assert.equal(offer(at(2026, 12, 12, 23, 0)), false);      // the week is not over (and the one before has no game)
  assert.equal(W.offerWeek({ games: [], now: NOW }), false);
});

test('a new profile is offered its week only after a week of use', () => {
  const games = [game('a', at(2026, 12, 8))], now = at(2026, 12, 13, 9, 0);
  assert.equal(W.offerWeek({ games, now, since: at(2026, 12, 13, 8, 0) }), false, 'the first day');
  assert.equal(W.offerWeek({ games, now, since: at(2026, 12, 7, 20, 0) }), false, 'the sixth day');
  assert.equal(W.offerWeek({ games, now, since: at(2026, 12, 6, 20, 0) }), true, 'a week');
  assert.equal(W.offerWeek({ games, now }), true, 'a profile from before the day was recorded');
  assert.equal(W.usedAWeek(at(2026, 12, 13, 8, 0), now), false);
});

test('the 3 days are calendar days when the clocks change', () => {
  for (const [sunday, played] of [[[2026, 10, 25], [2026, 10, 20]], [[2026, 3, 29], [2026, 3, 24]]]) {
    const games = [game('a', at(...played))], [y, m, d] = sunday;
    assert.equal(W.offerWeek({ games, now: at(y, m, d, 0, 0) }), true);
    assert.equal(W.offerWeek({ games, now: at(y, m, d + 2, 23, 59) }), true);
    assert.equal(W.offerWeek({ games, now: at(y, m, d + 3, 0, 0) }), false);
  }
});

/* ---------- learned before playing ---------- */
test('learned first: the days he played on which the learning was done before the first game started', () => {
  const games = [game('a', at(2026, 12, 7, 12)), game('b', at(2026, 12, 7, 20)), game('c', at(2026, 12, 8, 12)), game('d', at(2026, 12, 9, 12))];
  const w = weekAt(LAST);
  const learnDays = { '2026-12-01': at(2026, 12, 1), '2026-12-07': at(2026, 12, 7, 11), '2026-12-08': at(2026, 12, 8, 13), '2026-12-10': at(2026, 12, 10, 9) };
  assert.deepEqual(W.learnedOfWeek(games, learnDays, w), { n: 1, m: 3 }); // 7th yes; 8th after the game; 9th never; the 10th had no game
  // the first game of a day is the one that started first, and it started before it ended
  assert.ok(gameStart(games[0]) < games[0].end * 1000);
  assert.deepEqual(W.learnedOfWeek([game('a', at(2026, 12, 7, 12))], { '2026-12-07': at(2026, 12, 7, 12) - 1000 }, w), { n: 0, m: 1 });
  // days before the first record are not judged; no record at all says nothing about any day
  assert.deepEqual(W.learnedOfWeek(games, { '2026-12-09': at(2026, 12, 9, 8) }, w), { n: 1, m: 1 });
  assert.deepEqual(W.learnedOfWeek(games, {}, w), { n: 0, m: 0 });
});

test('the learned line never blames: with no day it says what to do', () => {
  assert.equal(W.learnedLine({ n: 0, m: 4 }), 'This week, learn first, then play.');
  assert.equal(W.learnedLine({ n: 0, m: 0 }), 'This week, learn first, then play.');
  assert.equal(W.learnedLine({ n: 1, m: 1 }), 'You learned first on the one day you played.');
  assert.equal(W.learnedLine({ n: 2, m: 5 }), 'You learned before playing on 2 of 5 days.');
});

/* ---------- what cost the most ---------- */
test('no game in the week: there is no summary', () => {
  assert.equal(W.weekSummary({ games: [], cls: {}, now: NOW }), null);
  assert.equal(W.weekSummary({ games: [game('a', at(2026, 12, 15))], cls: {}, now: NOW }), null);
});

test('one game: only the first line and the button', () => {
  const cls = {}, games = fill(cls, 'a', LAST, 1, () => [ev('hung'), ev('hung')]);
  const s = W.weekSummary({ games, cls, now: NOW });
  assert.equal(s.cost, null); assert.equal(s.better, null); assert.equal(s.focus, null);
  assert.equal(W.weekLines(s).length, 1); assert.equal(W.buttonText(s.focus), "Start today's practice");
});

test('unanalysed games: nothing is said about mistakes when more than a fifth of the week is not analysed', () => {
  const cls = {}, games = fill(cls, 'a', LAST, 5, () => [ev('hung')]);
  const with_ = n => games.map((g, i) => (i < n ? { ...g, pending: true } : g));
  assert.equal(W.weekSummary({ games: with_(1), cls, now: NOW }).cost.games, 4);
  assert.equal(W.weekSummary({ games: with_(2), cls, now: NOW }).cost, null);
  const some = { ...cls }; delete some.a0; delete some.a1;
  assert.equal(W.weekSummary({ games, cls: some, now: NOW }).cost, null);
});

test('the biggest repeating mistake: the loss, then the games, then the moves, then the order of the kinds; only costly moves count', () => {
  const cls = {}, pick = events => W.costliest(fill(cls, 'a', LAST, 4, i => events[i] || []), cls);
  assert.deepEqual(pick([[ev('hung', 40)], [ev('hung', 20)], [ev('missed', 30)], [ev('missed', 20)]]), { kind: 'hung', games: 2, top: true });
  assert.deepEqual(pick([[ev('hung', 30)], [ev('hung', 30)], [ev('missed', 20)], [ev('missed', 20), ev('missed', 20)]]), { kind: 'missed', games: 2, top: true }); // equal loss and games: missed has more moves
});

test('ties', () => {
  const cls = {}, pick = events => W.costliest(fill(cls, 'a', LAST, 6, i => events[i] || []), cls).kind;
  assert.equal(pick([[ev('missed', 30)], [ev('missed', 30)], [ev('hung', 20)], [ev('hung', 20)], [ev('hung', 20)]]), 'hung');           // more games
  assert.equal(pick([[ev('hung', 30)], [ev('hung', 30)], [ev('tactic', 20), ev('tactic', 20)], [ev('tactic', 20)]]), 'tactic');          // more moves
  assert.equal(pick([[ev('tactic', 30)], [ev('tactic', 30)], [ev('hung', 30)], [ev('hung', 30)]]), 'hung');                            // KINDS order
});

test('a mistake of one game is not "kept", and a bigger single one takes away "the most"', () => {
  const cls = {}, games = fill(cls, 'a', LAST, 3, i => [[ev('slip', 90)], [ev('hung', 20)], [ev('hung', 20)]][i]);
  const s = W.weekSummary({ games, cls, now: NOW });
  assert.deepEqual(s.cost, { kind: 'hung', games: 2, top: false });
  assert.equal(W.costLine(s.cost), 'This kept costing you: you left a piece to be taken in 2 games.');
  const none = fill(cls, 'b', LAST, 3, () => [{ sev: 'mistake', kind: 'hung', drop: 12 }, ev('deep', 60)]);
  assert.equal(W.costliest(none, cls), null);
});

test('a missed threat, a missed punishment and a trade are told apart as in the rest of the app', () => {
  const cls = {}, games = fill(cls, 'a', LAST, 2, () => [ev('hung', 20, { thr: 'missed' })]);
  assert.equal(W.costliest(games, cls).kind, 'ignored');
  fill(cls, 'a', LAST, 2, () => [ev('missed', 20, { oppJustBlundered: true })]);
  assert.equal(W.costliest(games, cls).kind, 'punish');
  fill(cls, 'a', LAST, 2, () => [ev('trade')]);
  assert.equal(W.costliest(games, cls).kind, 'miscount');
});

/* ---------- better than usual ---------- */
test('"better" needs enough games, a real habit before and a clear fall', () => {
  const cls = {};
  const half = (p, w, k) => fill(cls, p, w, 10, i => (i < k ? [ev('hung')] : []));
  const base = [...half('b', '2026-11-29', 6), ...half('c', '2026-11-22', 6)];
  const week = (n, k) => fill(cls, 'w', LAST, n, i => (i < k ? [ev('hung')] : []));
  assert.equal(W.improved(week(5, 1), base, cls), 'hung');            // 0.2 a game against 0.6
  assert.equal(W.improved(week(5, 2), base, cls), null);              // 0.4: not under 60% of 0.6
  assert.equal(W.improved(week(4, 0), base, cls), null);              // too few games in the week
  assert.equal(W.improved(week(5, 0), base.slice(0, 19), cls), null); // too few games before
  assert.equal(W.improved(week(5, 0), base, cls, 'hung'), null);      // never the one named as costliest
  const rare = [...half('r', '2026-11-29', 2), ...half('s', '2026-11-22', 1)];
  assert.equal(W.improved(week(5, 0), rare, cls), null);              // 3 moves are not a habit
});

test('"usual" is never one week, nor a handful of games', () => {
  const cls = {}, week = fill(cls, 'w', LAST, 6, () => []);
  const prior = (p, w, n) => fill(cls, p, w, n, () => [ev('hung')]);
  const better = base => W.weekSummary({ games: [...base, ...week], cls, now: NOW }).better;
  assert.equal(better(prior('a', '2026-11-29', 40)), null);                                                // one week, however full
  assert.equal(better([...prior('b', '2026-11-29', 30), ...prior('c', '2026-11-22', 4)]), null);           // the second week is a handful
  assert.equal(better([...prior('d', '2026-11-29', 10), ...prior('e', '2026-11-22', 9)]), null);           // 19 games in all
  assert.equal(better([...prior('f', '2026-11-29', 15), ...prior('g', '2026-11-22', 5)]), 'hung');         // two weeks, 20 games
});

test('"better" takes the largest fall, only from the 4 weeks before', () => {
  const cls = {};
  const week = fill(cls, 'w', LAST, 6, () => []);
  const base = ['2026-11-15', '2026-11-08'].flatMap((w, n) => fill(cls, 'b' + n, w, 10, i => [ev('hung'), ...(i < 4 ? [ev('tactic')] : [])]));
  const s = W.weekSummary({ games: [...base, ...week], cls, now: NOW });
  assert.equal(s.better, 'hung');
  const old = ['2026-11-01', '2026-10-25'].flatMap((w, n) => fill(cls, 'o' + n, w, 10, () => [ev('hung')])); // 5 and 6 weeks before: not "usual"
  assert.equal(W.weekSummary({ games: [...old, ...week], cls, now: NOW }).better, null);
});

test('the focus is the costliest kind, when there is something to practise', () => {
  const cls = {}, games = fill(cls, 'a', LAST, 3, () => [ev('miscount')]);
  assert.equal(W.weekSummary({ games, cls, now: NOW }).focus, 'miscount');
  const s = W.weekSummary({ games, cls, now: NOW, canDrill: () => false });
  assert.equal(s.focus, null); assert.equal(s.cost.kind, 'miscount');
  assert.equal(W.buttonText('miscount'), 'Practise your trades');
});

/* ---------- what is remembered ---------- */
test('opening the week keeps it as seen and its focus as this week\'s goal', () => {
  const meta = {}, s = { key: LAST, focus: 'hung' };
  assert.equal(W.keepWeek(meta, s, '2026-12-13'), true);
  assert.deepEqual(meta, { weekSeen: 20261206, weekGoal: { week: '2026-12-13', kind: 'hung' } });
  assert.equal(W.keepWeek(meta, s, '2026-12-13'), false);
  assert.equal(W.keepWeek(meta, { key: '2026-11-29', focus: null }, '2026-12-13'), false); // never back, and no focus keeps the goal
});

test('two devices: the later week wins, both ways', () => {
  const a = { weekSeen: 20261206, weekGoal: { week: '2026-12-13', kind: 'hung' } }, b = { weekSeen: 20261129, weekGoal: { week: '2026-12-06', kind: 'tactic' } };
  for (const base of [null, {}, b]) for (const [o, t] of [[a, b], [b, a]]) {
    const m = mergeMeta(base, o, t);
    if (base === b && o === b) { assert.deepEqual(m, a); continue; }
    assert.equal(m.weekSeen, 20261206); assert.deepEqual(m.weekGoal, a.weekGoal);
  }
  assert.equal(mergeMeta({}, { x: 1 }, { weekSeen: 20261206 }).weekSeen, 20261206);
});

test('Learn 1 takes the goal\'s drill first in its block, after the slow positions, only in its week', () => {
  const q = () => ({ calc: [{ id: 'bc' }, { id: 'swap' }, { id: 'thr' }, { id: 'swapnew' }], games: [{ id: 'slow' }, { id: 'reply' }, { id: 'pun' }, { id: 'pos' }] });
  const ids = (kind, week = 'W') => { const o = W.goalFirst(q(), kind && { week: 'W', kind }, week); return { calc: o.calc.map(e => e.id).join(), games: o.games.map(e => e.id).join() }; };
  const same = { calc: 'bc,swap,thr,swapnew', games: 'slow,reply,pun,pos' };
  assert.deepEqual(ids('hung'), { calc: same.calc, games: 'slow,pos,reply,pun' });
  assert.deepEqual(ids('punish'), { calc: same.calc, games: 'slow,pun,reply,pos' });
  assert.deepEqual(ids('miscount'), { calc: 'swap,swapnew,bc,thr', games: same.games });
  assert.deepEqual(ids('ignored'), { calc: 'thr,bc,swap,swapnew', games: same.games });
  for (const k of ['tactic', 'slip', 'endgame', null]) assert.deepEqual(ids(k), same);
  assert.deepEqual(ids('hung', 'next'), same);
  assert.deepEqual(W.goalFirst({}, { week: 'W', kind: 'hung' }, 'W'), { games: [] });
});

/* ---------- the screen ---------- */
const words = html => html.replace(/<[^>]*>/g, ' ').split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;
test('the screen has at most 60 words, one main button and one quiet one', () => {
  for (const kind of KINDS) for (const better of KINDS) {
    const html = weeklyHtml({ from: at(2026, 11, 29), last: at(2026, 12, 5), learned: { n: 3, m: 7 }, better, cost: { kind, games: 12, top: false }, focus: kind }, { lang: 'en', backLabel: 'Back' });
    assert.ok(words(html) <= 60, `${words(html)} words: ${kind} ${better}`);
    assert.equal((html.match(/class="t2main"/g) || []).length, 1); assert.equal((html.match(/t2quiet/g) || []).length, 1);
  }
  assert.match(weekOffer(), /href="#weekly"/); assert.ok(!/button/.test(weekOffer()));
});

/* ---------- Hebrew and the offline files ---------- */
test('every sentence has Hebrew that keeps its numbers, and no other file overrides it', () => {
  const used = new Set();
  for (const s of W.allWeekTexts()) {
    const t = mask(s).t; used.add(t);
    assert.ok(HE_WEEKLY[t], 'no Hebrew for ' + t);
    assert.equal(HE[t], HE_WEEKLY[t], t);
    assert.ok(keepsPlaceholders(t, HE_WEEKLY[t]), t);
    assert.ok(!/[A-Za-z]/.test(HE_WEEKLY[t]) && !/—/.test(HE_WEEKLY[t]) && !/—/.test(s), t);
  }
  for (const k of Object.keys(HE_WEEKLY)) assert.ok(used.has(k), 'unused key ' + k);
});

test('the new files are kept offline and preloaded', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const f of ['weekly', 'weeklyui', 'i18n-he-weekly']) assert.ok(sw.includes(`'./js/${f}.js'`), f);
  for (const f of ['weekly', 'weeklyui']) assert.match(html, new RegExp(`href="js/${f}\\.js\\?v=ct-v\\d+"`), f);
});

/* ---------- real games ---------- */
const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const sets = [['seed', () => read('../data/games-seed.json')], ['seed 2', () => read('../data/games-seed-bi-p.json')]];
if (process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP)) sets.push(['backup', () => JSON.parse(readFileSync(process.env.CT_BACKUP, 'utf8'))]);

// every claim recounted from the games themselves, without js/weekly.js
function check(games, cls, learnDays, now) {
  const s = W.weekSummary({ games, cls, learnDays, now });
  if (!s) { assert.equal(weekGames(games, W.lastWeek(now).key).length, 0); return null; }
  const week = games.filter(g => g.end * 1000 >= s.from && g.end * 1000 < weekAt(s.key).end);
  const since = weekAt(s.key, -4).start, base = games.filter(g => g.end * 1000 >= since && g.end * 1000 < s.from);
  const costly = (g, kind) => cls[g.id].events.filter(e => e.sev === 'blunder' && e.kind !== 'deep' && FIX_KEY(e) === kind);
  const days = [...new Set(week.map(g => keyOf(new Date(g.end * 1000))))].filter(d => d >= Object.keys(learnDays).sort()[0]);
  const firstStart = d => Math.min(...week.filter(g => keyOf(new Date(g.end * 1000)) === d).map(gameStart));
  assert.deepEqual(s.learned, { n: days.filter(d => learnDays[d] && learnDays[d] <= firstStart(d)).length, m: days.length });
  if (s.cost) {
    const n = week.filter(g => costly(g, s.cost.kind).length).length;
    assert.equal(s.cost.games, n); assert.ok(n >= 2);
    const loss = k => week.reduce((a, g) => a + costly(g, k).reduce((x, e) => x + e.drop, 0), 0);
    for (const k of KINDS) {
      if (s.cost.top) assert.ok(loss(k) <= loss(s.cost.kind) + 0.5, `${s.key}: ${k} lost more than ${s.cost.kind}`);
      else if (week.filter(g => costly(g, k).length).length >= 2) assert.ok(loss(k) <= loss(s.cost.kind) + 0.5);
    }
  }
  if (s.better) {
    const rate = list => list.reduce((a, g) => a + costly(g, s.better).length, 0) / list.length;
    const share = list => list.filter(g => costly(g, s.better).length).length / list.length;
    const weeksBefore = [1, 2, 3, 4].map(n => weekGames(base, weekAt(s.key, -n).key).filter(g => cls[g.id]).length);
    assert.ok(week.length >= 5 && base.length >= 20 && weeksBefore.filter(n => n >= 5).length >= 2, s.key + ' ' + weeksBefore);
    assert.ok(rate(week) <= 0.6 * rate(base) && share(week) < share(base), s.key);
    assert.notEqual(s.better, s.cost && s.cost.kind);
  }
  return s;
}

for (const [name, load] of sets) {
  test(`every week of the ${name} games: each sentence is true`, () => {
    const data = load(), games = (Array.isArray(data) ? data : data.games).filter(g => g.ev).sort((a, b) => a.end - b.end), cls = {};
    for (const g of games) cls[g.id] = classifyGame(g);
    // day records as they could be: on every other day he played, the learning was done before the first game, on the rest after it
    const learnDays = {};
    for (const g of games) { const d = keyOf(new Date(g.end * 1000)); if (!learnDays[d]) learnDays[d] = gameStart(g) + (new Date(g.end * 1000).getDate() % 2 ? -HOUR : 12 * HOUR); }
    let weeks = 0, costs = 0;
    for (let w = weekOf(games[0].end * 1000); w.start <= games.at(-1).end * 1000; w = weekAt(w.key, 1)) {
      const s = check(games, cls, learnDays, w.end + 10 * HOUR);
      if (s) { weeks++; if (s.cost) costs++; }
    }
    assert.ok(weeks >= 1 && costs >= 1, `${weeks} weeks, ${costs} with a cost`);
  });
}
