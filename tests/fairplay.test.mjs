// Fair play (js/fairplay.js): the Chess.com status of his opponents, with a mocked fetch. The closure kinds; the results left out on a small
// fixture (a win against a cheater not counted, a loss not counted either) and in the roast's results lines; the cache and recheck rules;
// offline; Bini's profile; Hebrew for every sentence; the service worker's shell.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as FP from '../js/fairplay.js';
import { roastWeek, weekRows, weekOf, weekGames } from '../js/roast.js';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const { mask } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { HE_FP } = await import('../js/i18n-he-fp.js');

const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const DAY = 86400000, NOW = Date.UTC(2026, 11, 17, 12);
const sec = ms => Math.round(ms / 1000);
// a mocked fetch: name -> status (a string), or a number (an HTTP status with no body), or 'offline' (throws); records each call
function mockFetch(table) {
  const calls = [];
  const f = async (url, opts = {}) => {
    calls.push({ url, opts });
    const name = decodeURIComponent(url.split('/pub/player/')[1]), v = table[name];
    if (v === 'offline' || v === undefined) throw new TypeError('Failed to fetch');
    if (typeof v === 'number') return { ok: v >= 200 && v < 300, status: v, json: async () => { throw new Error('no body'); } };
    if (v === 'garbage') return { ok: true, status: 200, json: async () => { throw new SyntaxError('Unexpected token <'); } };
    return { ok: true, status: 200, json: async () => ({ player_id: 1, username: name, status: v }) };
  };
  f.calls = calls;
  return f;
}

/* ---------- the closure kinds ---------- */
test('closed:fair_play_violations is a cheat; closed, closed:abuse and other closures are a neutral "closed"; the rest is open', () => {
  assert.equal(FP.kindOf('closed:fair_play_violations'), 'cheat');
  assert.equal(FP.kindOf('Closed:Fair_Play_Violations'), 'cheat');
  for (const s of ['closed', 'closed:abuse', 'closed:inactive']) assert.equal(FP.kindOf(s), 'closed', s);
  for (const s of ['basic', 'premium', 'staff', 'mod', 'missing']) assert.equal(FP.kindOf(s), 'open', s);
  assert.equal(FP.kindOf(''), null); assert.equal(FP.kindOf(undefined), null);
  const cache = { a: { s: 'closed:fair_play_violations', t: 1 }, b: { s: 'closed:abuse', t: 1 }, c: { s: 'basic', t: 1 } };
  assert.equal(FP.isCheat(cache, 'A'), true); assert.equal(FP.isCheat(cache, 'b'), false); assert.equal(FP.isCheat(cache, 'c'), false); assert.equal(FP.isCheat(cache, 'nobody'), false);
  assert.equal(FP.statusOf(cache, ' B '), 'closed');
});

test('fetchStatus: the status from /pub/player/<name>, a 404 as missing, nothing to keep when refused, rate-limited, unreadable or offline', async () => {
  const f = mockFetch({ rustamjanov_uzchess: 'closed:fair_play_violations', abuser: 'closed:abuse', friend: 'premium', gone: 404, busy: 429, down: 503, junk: 'garbage', away: 'offline' });
  assert.deepEqual(await FP.fetchStatus('Rustamjanov_UzChess', { fetch: f }), { s: 'closed:fair_play_violations' });
  assert.equal(f.calls[0].url, 'https://api.chess.com/pub/player/rustamjanov_uzchess');
  assert.deepEqual(await FP.fetchStatus('abuser', { fetch: f }), { s: 'closed:abuse' });
  assert.deepEqual(await FP.fetchStatus('friend', { fetch: f }), { s: 'premium' });
  assert.deepEqual(await FP.fetchStatus('gone', { fetch: f }), { s: 'missing' });
  for (const n of ['busy', 'down', 'junk', 'away']) assert.equal(await FP.fetchStatus(n, { fetch: f }), null, n);
});

test('the User-Agent: the plain one outside a browser; in a browser no custom header at all (never a made-up browser one)', async () => {
  assert.equal(FP.UA, 'chess-trainer/1.0 (personal study app)');
  assert.deepEqual(FP.headersFor(false), { 'User-Agent': FP.UA });
  assert.equal(FP.headersFor(true), null);
  const f = mockFetch({ x: 'basic' });
  await FP.fetchStatus('x', { fetch: f, headers: FP.headersFor(true) });
  assert.equal(f.calls[0].opts.headers, undefined);
  await FP.fetchStatus('x', { fetch: f }); // node: no window, so the plain one
  assert.deepEqual(f.calls[1].opts.headers, { 'User-Agent': 'chess-trainer/1.0 (personal study app)' });
  assert.ok(!/Mozilla|Chrome|Safari/.test(JSON.stringify(f.calls.map(c => c.opts.headers || {}))));
});

/* ---------- the results left out ---------- */
// his games: a win and a loss against the cheater, a win and a draw against an open account, a loss against an account closed for abuse
const G = [
  { id: 'g1', opp: 'rustamjanov_uzchess', end: sec(NOW - 1 * DAY), score: 1, myElo: 1500 },
  { id: 'g2', opp: 'Rustamjanov_UzChess', end: sec(NOW - 2 * DAY), score: 0, myElo: 1510 },
  { id: 'g3', opp: 'friend', end: sec(NOW - 3 * DAY), score: 1, myElo: 1490 },
  { id: 'g4', opp: 'other', end: sec(NOW - 4 * DAY), score: 0.5, myElo: 1488 },
  { id: 'g5', opp: 'abuser', end: sec(NOW - 5 * DAY), score: 0, myElo: 1495 },
];
const CACHE = { rustamjanov_uzchess: { s: 'closed:fair_play_violations', t: NOW }, friend: { s: 'basic', t: NOW }, other: { s: 'premium', t: NOW }, abuser: { s: 'closed:abuse', t: NOW } };
const score = g => g.score;

test('a win against a cheater is not counted, and a loss against him is not counted either; another closure still counts', () => {
  const out = g => FP.voided(g, CACHE);
  assert.deepEqual(G.map(out), [true, true, false, false, false]);
  const t = FP.tally(G, score, out);
  assert.deepEqual(t, { n: 3, w: 1, d: 1, l: 1, pts: 1.5, pct: 50, out: 2 });
  assert.deepEqual(FP.tally(G, score), { n: 5, w: 2, d: 1, l: 2, pts: 2.5, pct: 50, out: 0 });
  // only the win left out, or only the loss
  assert.equal(FP.tally(G, score, g => g.id === 'g1').w, 1);
  assert.equal(FP.tally(G, score, g => g.id === 'g2').l, 1);
  assert.deepEqual(FP.counted(G, CACHE).map(g => g.id), ['g3', 'g4', 'g5']);
  // the rating trend: the points of the games left out are dropped
  assert.deepEqual(FP.counted(G, CACHE).map(g => g.myElo), [1490, 1488, 1495]);
  // Settings: "Count games against closed cheaters" on: everything counts again
  assert.deepEqual(FP.tally(G, score, g => FP.voided(g, CACHE, true)), FP.tally(G, score));
  assert.equal(FP.tally([], score).pct, null);
});

test('the roast: a win against a cheater leaves the cover\'s wins and the week rows, a loss changes no win; the move cards stay', () => {
  const seed = read('../data/games-seed.json'), cls = Object.fromEntries(seed.map(g => [g.id, g.cls]));
  const byWeek = new Map(); for (const g of seed) { const k = weekOf(g.end * 1000).key; byWeek.set(k, [...(byWeek.get(k) || []), g]); }
  const key = [...byWeek.keys()].find(k => { const gs = byWeek.get(k); return gs.length >= 4 && gs.some(g => g.cls.score === 1) && gs.some(g => g.cls.score === 0); });
  assert.ok(key, 'a seed week with a win and a loss');
  const gs = weekGames(seed, key), win = gs.find(g => g.cls.score === 1), loss = gs.find(g => g.cls.score === 0);
  const R0 = roastWeek(seed, cls, {}, { weekKey: key, trend: false });
  const R1 = roastWeek(seed, cls, {}, { weekKey: key, trend: false, voidIds: new Set([win.id]) });
  const R2 = roastWeek(seed, cls, {}, { weekKey: key, trend: false, voidIds: new Set([loss.id]) });
  const cover = R => R.cards.find(c => c.id === 'cover');
  assert.equal(R1.wins, R0.wins - 1); assert.equal(cover(R1).wins, cover(R0).wins - 1);
  assert.equal(R2.wins, R0.wins); assert.equal(cover(R2).wins, cover(R0).wins);
  assert.equal(R1.n, R0.n, 'the week still has every game (its moves count)');
  const worst = R => (R.cards.find(c => c.id === 'worst') || {}).move;
  assert.deepEqual(worst(R1), worst(R0)); assert.deepEqual(worst(R2), worst(R0));
  const row = (v) => weekRows(seed, cls, {}, 60, v).find(r => r.key === key);
  assert.equal(row(new Set([win.id])).wins, row(null).wins - 1);
  assert.equal(row(new Set([loss.id])).wins, row(null).wins);
  assert.equal(row(new Set([win.id])).n, row(null).n);
});

/* ---------- the cache and the recheck rules ---------- */
test('who is asked: never-asked accounts newest game first; open ones from the last 30 days once a day; a closed one never again', () => {
  const games = [
    { opp: 'Old', end: sec(NOW - 200 * DAY) }, { opp: 'new1', end: sec(NOW - 1 * DAY) }, { opp: 'NEW1', end: sec(NOW - 9 * DAY) },
    { opp: 'new2', end: sec(NOW - 2 * DAY) }, { opp: 'basicFresh', end: sec(NOW - 3 * DAY) }, { opp: 'basicStale', end: sec(NOW - 4 * DAY) },
    { opp: 'premStale', end: sec(NOW - 5 * DAY) }, { opp: 'premOld', end: sec(NOW - 40 * DAY) }, { opp: 'cheat', end: sec(NOW - 6 * DAY) },
    { opp: 'shut', end: sec(NOW - 6 * DAY) }, { opp: 'abuse', end: sec(NOW - 6 * DAY) }, { opp: 'staff1', end: sec(NOW - 6 * DAY) }, { opp: 'gone', end: sec(NOW - 6 * DAY) },
  ];
  const cache = {
    basicfresh: { s: 'basic', t: NOW - 2 * 3600e3 }, basicstale: { s: 'basic', t: NOW - 25 * 3600e3 }, premstale: { s: 'premium', t: NOW - 3 * DAY },
    premold: { s: 'premium', t: NOW - 50 * DAY }, cheat: { s: 'closed:fair_play_violations', t: NOW - 100 * DAY }, shut: { s: 'closed', t: NOW - 100 * DAY },
    abuse: { s: 'closed:abuse', t: NOW - 100 * DAY }, staff1: { s: 'staff', t: NOW - 100 * DAY }, gone: { s: 'missing', t: NOW - 100 * DAY },
  };
  assert.deepEqual(FP.toCheck(games, cache, NOW), ['new1', 'new2', 'basicstale', 'premstale', 'old']);
  // once a day exactly
  assert.ok(!FP.toCheck(games, cache, NOW - 2 * 3600e3).includes('basicstale')); assert.ok(FP.toCheck(games, cache, NOW - 3600e3).includes('basicstale'));
  // a game from another site (a pasted Lichess game) is never asked about, nor left out; a pasted game without a link is his Chess.com game
  const li = { opp: 'liName', end: sec(NOW - 1 * DAY), url: 'https://lichess.org/abcdef' }, pasted = { opp: 'pastedOpp', end: sec(NOW - 1 * DAY) };
  assert.deepEqual(FP.toCheck([li, pasted, { opp: 'cc', end: sec(NOW - 2 * DAY), url: 'https://www.chess.com/game/live/1' }], {}, NOW), ['pastedopp', 'cc']);
  assert.equal(FP.voided(li, { liname: { s: 'closed:fair_play_violations', t: NOW } }), false);
  assert.equal(FP.voided(pasted, { pastedopp: { s: 'closed:fair_play_violations', t: NOW } }), true);
  // a game against an open account 31 days ago: not asked again; the same account with a new game: asked again
  const g31 = [{ opp: 'p', end: sec(NOW - 31 * DAY) }], c31 = { p: { s: 'basic', t: NOW - 5 * DAY } };
  assert.deepEqual(FP.toCheck(g31, c31, NOW), []);
  assert.deepEqual(FP.toCheck([...g31, { opp: 'P', end: sec(NOW - 1 * DAY) }], c31, NOW), ['p']);
});

test('a pass: one request at a time, a gap between them (kept across passes), each answer cached with its time', async () => {
  let now = 1000;
  const waits = [], f = mockFetch({ a: 'basic', b: 'closed:fair_play_violations', c: 'premium', d: 'closed:abuse' }), cache = {}, seen = [];
  const state = { last: -1e12 }, opts = { cache, fetch: f, gap: 3000, state, now: () => now, wait: async ms => { waits.push(ms); now += ms; }, onResult: (k, e, prev) => seen.push([k, e.s, prev]) };
  const r = await FP.runPass(['a', 'b', 'c'], opts);
  assert.deepEqual(r, { asked: 3, stopped: null });
  assert.deepEqual(waits, [3000, 3000]); // (the first request of the first pass waits for nothing)
  assert.deepEqual(Object.keys(cache), ['a', 'b', 'c']);
  assert.deepEqual(cache.b, { s: 'closed:fair_play_violations', t: 4000 });
  assert.deepEqual(seen.map(x => x.slice(0, 2)), [['a', 'basic'], ['b', 'closed:fair_play_violations'], ['c', 'premium']]);
  // the next pass right away still waits for the gap after the last request
  now += 500;
  await FP.runPass(['d'], opts);
  assert.equal(waits[waits.length - 1], 2500);
  assert.equal(cache.d.s, 'closed:abuse');
  // a recheck keeps the answer before it for onResult (to tell a new closure)
  await FP.runPass(['a'], opts);
  assert.deepEqual(seen[seen.length - 1][2], { s: 'basic', t: 1000 });
  // stop() halts before the next request
  const f2 = mockFetch({ x1: 'basic', x2: 'basic' }); const r2 = await FP.runPass(['x1', 'x2'], { ...opts, fetch: f2, stop: () => f2.calls.length >= 1 });
  assert.deepEqual(r2, { asked: 1, stopped: 'stop' });
  assert.equal(GAP_OK(FP.GAP_MS), true);
});
const GAP_OK = ms => ms >= 2000 && ms <= 10000; // "at most one request every few seconds"

test('offline: the pass stops quietly at the first failed request, nothing is cached for it, the rest waits for the next pass', async () => {
  let now = 0;
  const f = mockFetch({ a: 'basic', b: 'offline', c: 'basic' }), cache = {};
  const r = await FP.runPass(['a', 'b', 'c'], { cache, fetch: f, gap: 10, now: () => now, wait: async ms => { now += ms; } });
  assert.deepEqual(r, { asked: 2, stopped: 'offline' });
  assert.deepEqual(Object.keys(cache), ['a']);
  assert.equal(f.calls.length, 2);
  // rate-limited (429) counts the same: nothing kept, stop
  const r2 = await FP.runPass(['z'], { cache, fetch: mockFetch({ z: 429 }), gap: 10, now: () => now, wait: async ms => { now += ms; } });
  assert.deepEqual(r2, { asked: 1, stopped: 'offline' }); assert.equal(cache.z, undefined);
  // and the never-asked ones are still due
  assert.deepEqual(FP.toCheck([{ opp: 'b', end: 1 }, { opp: 'c', end: 2 }, { opp: 'a', end: 3 }], cache, NOW), ['c', 'b']);
});

/* ---------- the notice and the line on Today ---------- */
test('the notice: each game left out is told once; Today keeps it 7 days; none while those games are counted', () => {
  const games = G.map(g => ({ ...g })), seen = {};
  const u = FP.untold(games, CACHE, seen);
  assert.equal(u.length, 1); assert.deepEqual(u[0].games.map(g => g.id), ['g1', 'g2']);
  assert.equal(FP.T.told(u[0].games.length, 'Dec 16'), 'Your opponent in 2 games, the last on Dec 16, was closed for cheating; those results no longer count.');
  assert.equal(FP.T.told(1, 'Dec 17'), 'Your opponent in the game on Dec 17 was closed for cheating; that result no longer counts.');
  assert.equal(FP.todayList(games, CACHE, seen, { now: NOW }).length, 1, 'Today shows it before the toast too');
  for (const g of u[0].games) seen[g.id] = NOW;
  assert.deepEqual(FP.untold(games, CACHE, seen), []);
  assert.equal(FP.todayList(games, CACHE, seen, { now: NOW + 6 * DAY }).length, 1);
  assert.equal(FP.todayList(games, CACHE, seen, { now: NOW + 8 * DAY }).length, 0);
  assert.deepEqual(FP.untold(games, CACHE, {}, true), []);
  assert.deepEqual(FP.todayList(games, CACHE, {}, { now: NOW, countThem: true }), []);
});

/* ---------- Bini's profile ---------- */
test("Bini's profile: his own opponents are asked (his seed's), by the same rules", () => {
  const bini = read('../data/games-seed-bi-p.json'), or = read('../data/games-seed.json');
  const names = FP.toCheck(bini, {}, NOW), want = new Set(bini.map(g => FP.nameKey(g.opp)));
  assert.equal(names.length, want.size); assert.ok(names.every(n => want.has(n)));
  const newest = bini.slice().sort((a, b) => b.end - a.end)[0];
  assert.equal(names[0], FP.nameKey(newest.opp));
  const orOnly = or.map(g => FP.nameKey(g.opp)).filter(n => !want.has(n));
  assert.ok(orOnly.length > 0 && orOnly.every(n => !names.includes(n)), 'none of Or\'s own opponents');
  // a cheater among his opponents: his result there is left out the same way
  const g = bini[0], cache = { [FP.nameKey(g.opp)]: { s: 'closed:fair_play_violations', t: NOW } };
  assert.ok(FP.voided(g, cache)); assert.ok(!FP.voided(bini.find(x => FP.nameKey(x.opp) !== FP.nameKey(g.opp)), cache));
});

/* ---------- Hebrew, the shell ---------- */
test('every sentence has Hebrew (dates and numbers as placeholders), with Hebrew letters and its placeholders', () => {
  const miss = [];
  for (const s of FP.allSamples()) { const t = mask(s).t; if (!HE[t]) miss.push(t); }
  assert.deepEqual(miss, []);
  assert.equal(HE['Opponent closed for cheating'], 'היריב נחסם על רמאות');
  for (const [k, v] of Object.entries(HE_FP)) {
    const ph = x => (x.match(/⟦\d+⟧/g) || []).sort().join();
    assert.equal(ph(v), ph(k), k); assert.match(v, /[֐-׿]/, k); assert.ok(!/[A-Za-z]{3}/.test(v.replace(/Chess\.com/g, '')), v);
  }
});

test('sw.js SHELL covers the new files and keeps its versions; the app and the dictionary import them', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  for (const f of ['./js/fairplay.js', './js/i18n-he-fp.js']) assert.ok(sw.includes(`'${f}'`), f);
  assert.match(sw, /const V = 'ct-v41'/);
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), he = readFileSync(new URL('../js/i18n-he.js', import.meta.url), 'utf8');
  assert.match(app, /from '\.\/fairplay\.js'/); assert.match(he, /from '\.\/i18n-he-fp\.js'/);
  // the app never sets a User-Agent of its own in the browser
  assert.ok(!/['"]User-Agent['"]\s*:/.test(app));
});
