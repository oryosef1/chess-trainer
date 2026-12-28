// One truth about him (docs/specs/2026-12-19-one-truth.md): js/stats.js computes every label once, with one window each, and every screen reads it.
// Always: small fixtures with exact numbers, and the seed games (data/games-seed.json). With CT_BACKUP: the fixture save the owner's app makes from the seed and his
// backup (deduplicated as loadBackupMemory and loadSeed do), with the clock at 2026-12-15 22:00, and his real numbers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { classifyGame, CLSV, missedWin, endgameEvents } from '../js/core.js';
import { Chess } from '../lib/chess.js';
import { labelCounts } from '../js/review.js';
import { keyIndex, findSame, addKey } from '../js/sync.js';
import { roastWeek, weekRows } from '../js/roast.js';
import * as SX from '../js/stats.js';

globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const { mask } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { keepsPlaceholders } = await import('./he-ph.mjs');

const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const BACKUP = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
const at = (d, h = 12, m = 0) => new Date(2026, 11, d, h, m).getTime();

/* ---------- a small save with exact numbers ---------- */
// g(id, day, { elo, score, bl, events, hour }): a game ending on Dec <day> at <hour>:00 local time
function mini(list, extra = {}) {
  const games = [], cls = {}, labels = {};
  for (const [id, day, o = {}] of list) {
    games.push({ id, end: Math.round(at(day, o.hour ?? 12) / 1000), myElo: o.elo ?? null, ev: [], san: [] });
    cls[id] = { score: o.score ?? 1, events: o.events || [] }; labels[id] = { blunders: o.bl ?? 0 };
  }
  games.sort((a, b) => b.end - a.end);
  return { games, cls, labels, voided: new Set(), reviews: {}, imported: new Set(games.map(g => g.id)), now: at(15, 22), ...extra };
}
const ev = (kind, o = {}) => ({ kind, sev: 'blunder', ...o });

test('the windows: This week and Last week are calendar weeks, Sunday to Saturday (local), the weekly summary\'s', () => {
  const now = at(15, 22), w = SX.weekWindow(now), p = SX.weekWindow(now, 1); // (a Tuesday)
  assert.equal(w.from, new Date(2026, 11, 13).getTime()); assert.equal(w.to, new Date(2026, 11, 20).getTime()); assert.equal(w.last, new Date(2026, 11, 19).getTime());
  assert.equal(p.from, new Date(2026, 11, 6).getTime()); assert.equal(p.to, w.from);
  assert.equal(SX.rangeText(w.from, w.last), 'Dec 13–Dec 19'); // the one format every week is named in (the roast's too)
  assert.equal(SX.weekOf(at(15)).key, '2026-12-13'); assert.equal(SX.weekAt('2026-12-13', -1).key, '2026-12-06');
  // the first minute of Sunday and the last of Saturday are in; the Saturday before is last week
  const s = mini([['a', 13, { hour: 0 }], ['b', 12, { hour: 23 }], ['c', 19, { hour: 23 }]]);
  assert.deepEqual(s.games.filter(g => SX.inWin(g, w)).map(g => g.id).sort(), ['a', 'c']);
  assert.deepEqual(s.games.filter(g => SX.inWin(g, p)).map(g => g.id), ['b']);
});

test('a window\'s numbers: games, score, blunders a game, blunder-free games, losses reviewed, rating A → B', () => {
  const s = mini([['p', 7, { elo: 1500, score: 0 }], ['a', 13, { elo: 1510, score: 1, bl: 2 }], ['b', 14, { elo: 1505, score: 0, bl: 1 }], ['c', 14, { elo: 1499, score: 0.5, hour: 15 }], ['d', 15, { elo: 1520, score: 1 }]],
    { reviews: { b: { done: true } } });
  const w = SX.weekStats(s, SX.weekWindow(s.now));
  assert.equal(w.n, 4); assert.equal(w.pct, Math.round(2.5 / 4 * 100)); assert.equal(w.perGame, 3 / 4); assert.equal(w.clean, 2);
  assert.equal(w.losses, 1); assert.equal(w.reviewed, 1); assert.equal(w.wins, 2); assert.equal(w.draws, 1); assert.equal(w.losses0, 1);
  // A is the rating after the last game before the week (p: 1500), not after its first game (a: 1510); B after its last game
  assert.deepEqual(w.rating, { from: 1500, to: 1520, diff: 20 });
  // no game before the window: A is its first game's
  assert.deepEqual(SX.ratingSpan(s.games.filter(g => g.id !== 'p'), SX.weekWindow(s.now).from, SX.weekWindow(s.now).to), { from: 1510, to: 1520, diff: 10 });
  assert.equal(SX.perGameText(w.perGame), '0.75'); assert.equal(SX.perGameText(null), '–');
});

test('fair play: a game against a closed account loses its result and its rating, never its blunders (D8)', () => {
  const s = mini([['p', 7, { elo: 1500, score: 0 }], ['a', 13, { elo: 1510, score: 1, bl: 2 }], ['x', 14, { elo: 1540, score: 1, bl: 1, events: [ev('hung')] }]]);
  const all = SX.snapshot(s), v = SX.snapshot({ ...s, voided: new Set(['x']) });
  assert.equal(v.week.n, all.week.n); assert.equal(v.week.perGame, all.week.perGame); assert.equal(v.week.clean, all.week.clean); // games and blunders keep it
  assert.equal(all.week.wins, 2); assert.equal(v.week.wins, 1); assert.equal(v.week.pct, 100);                                  // its result is left out
  assert.equal(all.week.rating.to, 1540); assert.equal(v.week.rating.to, 1510); assert.equal(v.recent.now, 1510);              // and its rating
  assert.equal(v.villains.find(x => x.k === 'hung').rec, 1);                                                                     // its mistakes still count
  assert.equal(v.weeks.find(x => x.key === '2026-12-13').wins, 1); assert.equal(all.weeks.find(x => x.key === '2026-12-13').wins, 2);
});

test('your last 40 games: the line, rating now and +N follow the A → B rule over the 40 newest games', () => {
  const list = Array.from({ length: 45 }, (_, i) => [`g${i}`, 1 + Math.floor(i / 4), { elo: 1400 + i, hour: i % 4 + 8 }]);
  const s = mini(list), R = SX.ratingRecent(s);
  assert.equal(R.n, 40); assert.equal(R.elo.length, 40); assert.equal(R.now, 1444); assert.equal(R.elo[0], 1405);
  assert.equal(R.from, 1404); assert.equal(R.diff, 40); // after the 41st newest game, as "rating A → B"
});

test('the weak-spot kinds: costly moves (15% or more, not deep) by FIX_KEY, the same count for the focus, the villains and the roast', () => {
  const evs = [ev('missed', { oppJustBlundered: true }), ev('missed'), ev('trade'), ev('miscount'), ev('tactic', { thr: 'missed' }), ev('hung', { sev: 'mistake' }), ev('deep')];
  assert.deepEqual(SX.kindCounts([{ id: 'a' }], { a: { events: evs } }), { punish: 1, missed: 1, miscount: 2, ignored: 1 });
  const s = mini([['old', 1, { events: [ev('hung'), ev('hung')] }], ['new', 14, { events: [ev('hung'), ev('missed', { oppJustBlundered: true })] }], ['n2', 13], ['n3', 13], ['n4', 15], ['n5', 15]]);
  const v = SX.villains(s), hung = v.find(x => x.k === 'hung'), pun = v.find(x => x.k === 'punish');
  assert.deepEqual(v.map(x => x.k).sort(), [...SX.KINDS].sort()); // one row per glossary kind: no 'trade', 'punish' apart from 'missed'
  assert.equal(hung.total, 3); assert.equal(hung.rec, 1); assert.equal(hung.rate, 1 / 5); assert.equal(hung.base, 2); assert.equal(hung.trend, 'better');
  assert.equal(pun.name, 'Unpunished mistakes'); assert.equal(pun.trend, 'worse'); assert.equal(v.find(x => x.k === 'missed').total, 0);
});

test('a week off is not progress: under 5 games this week nothing is better, worse or beaten', () => {
  const old = ['old', 1, { events: [ev('hung'), ev('hung')] }], clean = n => Array.from({ length: n }, (_, i) => ['c' + i, 14, { hour: 8 + i }]);
  const hung = rows => SX.villains(mini([old, ...rows])).find(x => x.k === 'hung');
  for (const n of [0, 1, 4]) { const x = hung(clean(n)); assert.equal(x.few, true); assert.equal(x.trend, 'steady'); assert.equal(x.retired, false); }
  const x = hung(clean(5)); assert.equal(x.few, false); assert.equal(x.trend, 'better'); assert.equal(x.retired, true);
});

test('the focus: 3 spots, at most one opening spot, kept for the week while each still has material', () => {
  const sp = ['punish', 'op:white:e4 c5', 'op:caro:e4 c6', 'tactic', 'slip'].map(key => ({ key }));
  const f = SX.pickFocus(sp, null, '2026-12-13');
  assert.deepEqual(f, { week: '2026-12-13', keys: ['punish', 'op:white:e4 c5', 'tactic'] });
  assert.equal(SX.pickFocus(sp, f, '2026-12-13'), f);                                          // the same week: kept
  assert.deepEqual(SX.pickFocus(sp.filter(x => x.key !== 'tactic'), f, '2026-12-13').keys, ['punish', 'op:white:e4 c5', 'slip']); // a spot without material: picked again
  assert.notEqual(SX.pickFocus(sp, f, '2026-12-20'), f);                                        // a new week
});

test('one name per idea (D3): every name, line and Must label has Hebrew, the same Hebrew everywhere', () => {
  const made = [SX.FOCUS_TITLE, SX.focusNote(40), SX.MUST_NOTE, SX.LV_NOTE, SX.lvText(8), SX.opName('e4 c5'), 'Better this week', 'Worse this week'];
  for (const [k, x] of Object.entries(SX.NAMES)) made.push(x.name, x.you, x.name + ':', `Practice: ${x.name}`, SX.mustLabel(k, 1), SX.mustLabel(k, 5), `${x.you}. 3 this week: 0.25 a game, usually 0.10.`);
  const miss = made.map(t => mask(t).t).filter(t => !HE[t]);
  assert.deepEqual(miss, []);
  for (const t of made) assert.ok(keepsPlaceholders(mask(t).t, HE[mask(t).t]), t);
  assert.equal(new Set(Object.values(SX.NAMES).map(x => x.name)).size, Object.keys(SX.NAMES).length); // no two ideas share a name
  assert.equal(SX.mustLabel('punish', 5), 'Unpunished mistakes: 5 positions'); assert.equal(SX.mustLabel('slip', 1), 'Won games that slipped: 1 position');
});

/* ---------- real games: every screen reads the same numbers ---------- */
function realSave(withBackup) {
  const seed = read('../data/games-seed.json'), games = [...seed], imported = new Set(), idx = keyIndex(games);
  let reviews = {};
  if (withBackup) {
    const bk = JSON.parse(readFileSync(BACKUP, 'utf8'));
    // as loadBackupMemory does: a backup game that is the same game as one already in the list (another id) shows once
    for (const g of bk.games) { if (games.some(x => x.id === g.id) || findSame(idx, g)) continue; addKey(idx, g); games.push(g); imported.add(g.id); }
    reviews = Array.isArray(bk.reviews) ? Object.fromEntries(bk.reviews.map(r => [r.id, r])) : (bk.reviews || {});
  }
  const cls = {}, labels = {};
  for (const g of games) { cls[g.id] = g.clsv === CLSV && g.cls ? g.cls : classifyGame(g); labels[g.id] = labelCounts(g); }
  games.sort((a, b) => b.end - a.end);
  return { games, cls, labels, voided: new Set(), reviews, imported, now: at(15, 22) };
}
const SEED = realSave(false);

test('every label is computed once: the snapshot is the module\'s functions on the save, and the screens\' models are its fields', () => {
  const s = SEED, sn = SX.snapshot(s), wk = SX.weekWindow(s.now), pv = SX.weekWindow(s.now, 1);
  assert.deepEqual(sn.week, { ...wk, ...SX.weekStats(s, wk) }); assert.deepEqual(sn.prev, { ...pv, ...SX.weekStats(s, pv) });
  assert.deepEqual(sn.recent, SX.ratingRecent(s)); assert.deepEqual(sn.villains, SX.villains(s)); assert.deepEqual(sn.weeks, SX.calWeeks(s, 8));
  // brute force: the week's games and blunders a game
  const inW = s.games.filter(g => g.end * 1000 >= wk.from && g.end * 1000 < wk.to);
  assert.equal(sn.week.n, inW.length); assert.equal(sn.week.perGame, inW.length ? inW.reduce((a, g) => a + s.labels[g.id].blunders, 0) / inW.length : null);
  assert.ok(sn.recent.elo.length >= 30 && sn.recent.now === s.games.find(g => g.myElo).myElo);
});

test('Past weeks and the roast read the same weeks: games, wins, rating A → B, blunders a game (seed games)', () => {
  const s = SEED, rows = SX.calWeeks(s, 9);
  assert.deepEqual(weekRows(s.games, s.cls, s.labels, 9), rows.map(x => ({ key: x.key, n: x.n, wins: x.wins, blPerGame: x.blPerGame })));
  let n = 0;
  for (const r of rows.filter(x => x.n >= 3)) {
    const R = roastWeek(s.games, s.cls, s.labels, { weekKey: r.key }), cover = R.cards[0];
    assert.equal(R.n, r.n, r.key); assert.equal(R.wins, r.wins, r.key); assert.equal(cover.nGames, r.n);
    assert.deepEqual({ from: cover.start, to: cover.end }, (({ from, to }) => ({ from, to }))(SX.ratingSpan(s.games, r.start, r.end)), r.key);
    const tr = R.cards.find(c => c.id === 'trend');
    if (tr) { assert.equal(tr.rows[1].now, (Math.round(r.perGame * 10) / 10).toFixed(1), r.key); n++; } // the trend card rounds the same value to one decimal
  }
  assert.ok(n >= 2, 'weeks with a trend card: ' + n);
});

test('app.js counts nothing itself: no window, rating series or per-game rate of its own (D1)', () => {
  const src = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  for (const re of [/function weekly\(/, /function villainStats\(\)\s*\{/, /function ratingCard\(/, /function weeksCard\(/, /function roastCard\(/, /\bweekRows\(/, /\/ gs\.length/, /x\.bl \/ x\.n/,
    /FP\.tally\(S\.games\.filter/, /now - g\.end \* 1000 < 7 \* DAY/, /title: `You walk into/, /'This week\\'s weak spots'|This week's weak spots/])
    assert.ok(!re.test(src), 'app.js still has ' + re);
  for (const line of src.split('\n').filter(l => /\.map\(g => g\.myElo\)/.test(l))) assert.match(line, /myLevel/, line.slice(0, 80)); // the puzzle start level only
  assert.match(src, /const villainStats = \(\) => SX\.villains\(saveOf\(\)\)/); assert.match(src, /const nBl = g => SX\.blundersOf\(g, S\.labels\)/);
});

/* ---------- the private backup: its real numbers ---------- */
test('the private save on Tuesday Dec 15, 22:00: This week, Last week, the rating, Past weeks and the roast agree', { skip: !BACKUP && 'CT_BACKUP not set' }, () => {
  const s = realSave(true), sn = SX.snapshot(s);
  assert.equal(s.games.length, 228); // 219 seed games and 9 of the backup's 15 (6 are seed games under another id)
  // This week = the Sunday week of Dec 13 (so far), Last week the one of Dec 6: the weeks of Past weeks and of the weekly summary
  assert.equal(SX.rangeText(sn.week.from, sn.week.last), 'Dec 13–Dec 19');
  assert.equal(sn.week.n, 16); assert.equal(SX.perGameText(sn.week.perGame), '0.81'); assert.deepEqual(sn.week.rating, { from: 1662, to: 1710, diff: 48 });
  const inWeek = s.games.filter(g => SX.inWin(g, SX.weekWindow(s.now)));
  assert.equal(sn.week.pct, Math.round(inWeek.reduce((a, g) => a + s.cls[g.id].score, 0) / inWeek.length * 100));
  assert.equal(sn.prev.n, 74); assert.equal(SX.perGameText(sn.prev.perGame), '1.28');
  assert.equal(sn.recent.now, 1710); assert.equal(sn.recent.n, 40); assert.equal(sn.recent.diff, 95);
  // Past weeks: the same two weeks, named by their dates
  const [w13, w6] = sn.weeks;
  assert.deepEqual([w13.key, w13.n, w13.wins, SX.perGameText(w13.perGame)], ['2026-12-13', 16, 9, '0.81']);
  assert.deepEqual([w6.key, w6.n, w6.wins, SX.perGameText(w6.perGame)], ['2026-12-06', 74, 29, '1.28']);
  // the roast of Dec 13 to Dec 19: its cover and trend are those rows; its rating runs from after Dec 12's last game, not from the first game of the week
  const R = roastWeek(s.games, s.cls, s.labels, { weekKey: '2026-12-13' }), c = R.cards[0], t = R.cards.find(x => x.id === 'trend');
  assert.deepEqual([c.nGames, c.wins, c.start, c.end], [16, 9, 1662, 1710]);
  assert.deepEqual([t.rows[1].now, t.rows[1].before], ['0.8', '1.3']);
  // the focus counts (your last 40 games) and the villains (this week against usually) share the kinds
  const K = SX.kindCounts(s.games.slice(0, 40), s.cls);
  assert.deepEqual(K, { slip: 8, punish: 12, tactic: 12, miscount: 4, endgame: 6, ignored: 9, hung: 1, missed: 1 });
  const W = SX.kindCounts(inWeek, s.cls);
  for (const v of sn.villains) assert.equal(v.rec, W[v.k] || 0, v.k);
});

test('mainTc: the time control played most; games without clock times count only when asked', () => {
  const g = (tc, end, clk = true) => ({ tc, end, clk: clk ? Array(30).fill(60) : [] });
  const games = [g('900+10', 1), g('600', 2), g('600', 3), g('300', 4, false), g('300', 5, false), g('300', 6, false), g('1/86400', 7)];
  assert.equal(SX.mainTc(games), '600');
  assert.equal(SX.mainTc(games, false), '300', 'a daily game is never the answer');
  assert.equal(SX.mainTc([g('300', 1, false)]), null);
  assert.equal(SX.mainTc([]), null);
});

/* ---------- "You missed a win here" is said of a real win only ---------- */
// One move from a FEN, with its stored lines (White's view): the best move takes something, the move played does not.
const missedEvent = (startFen, bestCp, playedCp) => {
  const c = new Chess(startFen), m = c.move('Kf1');
  const g = { id: 'fx', startFen, color: 'w', san: [m.san], uci: [m.from + m.to], clk: [], tc: '600', result: 'resigned',
    ev: [{ l: [{ t: 'c', v: bestCp, pv: ['d1d8'] }] }, { l: [{ t: 'c', v: playedCp, pv: ['a7a2'] }] }] };
  return classifyGame(g).events[0];
};
test('a missed win is one only when the best move had 65% or more', () => {
  const win = missedEvent('3n3k/r7/8/8/8/8/8/3RK3 w - - 0 1', 600, 0), save = missedEvent('3n3k/r7/8/8/8/8/8/3RK3 w - - 0 1', 0, -600);
  assert.equal(win.kind, 'missed'); assert.equal(save.kind, 'missed');
  assert.equal(missedWin(win), true, `best move ${win.wb}%`);
  assert.equal(missedWin(save), false, `best move ${save.wb}%: a plain mistake`);
});

/* ---------- your own endgames: no position under 45%, one per few moves ---------- */
// White to move, a rook ending from a FEN; the stored best line decides the start's win chance.
const endingEvent = bestCp => {
  const fen = '6k1/5ppp/8/8/8/8/r4PPP/1R4K1 w - - 0 40', c = new Chess(fen), m = c.move('h3');
  const g = { id: 'eg', startFen: fen, color: 'w', san: [m.san], uci: [m.from + m.to], clk: [], tc: '600', result: 'resigned',
    ev: [{ l: [{ t: 'c', v: bestCp, pv: ['b1b8'] }] }, { l: [{ t: 'c', v: -900, pv: ['a2a1'] }] }] };
  return classifyGame(g).events[0];
};
test('an own endgame is offered from 45% up, and once per stretch of 6 plies', () => {
  const even = endingEvent(0), worse = endingEvent(-90);
  assert.equal(even.endgame, true); assert.ok(worse.wb >= 40 && worse.wb < 45, String(worse.wb));
  assert.deepEqual(endgameEvents([even]), [even]);
  assert.deepEqual(endgameEvents([worse]), [], 'under 45%: not "about equal"');
  const at = ply => ({ ...even, ply }), plies = (evs, done) => endgameEvents(evs, done).map(e => e.ply);
  assert.deepEqual(plies([at(60), at(64), at(66), at(68), at(80)]), [60, 68, 80]);
  assert.deepEqual(plies([at(60), at(64)], e => e.ply === 64), [64], 'the one he has done stands for the stretch');
});
