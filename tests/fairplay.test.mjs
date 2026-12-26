// Fair play (js/fairplay.js): the Chess.com status of his opponents, with a mocked fetch. The closure kinds; the results left out on a small
// fixture (a win against a cheater not counted, a loss not counted either) and in the roast's results lines; the cache and recheck rules;
// offline; the second profile; Hebrew for every sentence; the service worker's shell.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as FP from '../js/fairplay.js';
import { roastWeek, weekRows, weekOf, weekGames } from '../js/roast.js';
import { V as VJS } from '../js/version.js'; // the one version (bumped at each release); tests compare to it, never to a literal
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const { mask } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const { HE_FP } = await import('../js/i18n-he-fp.js');

const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const DAY = 86400000, NOW = Date.UTC(2026, 11, 17, 12);
const sec = ms => Math.round(ms / 1000);
const cc = o => ({ url: `https://www.chess.com/game/live/${o.id || o.opp}`, ...o }); // a Chess.com game (its Link)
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
  const f = mockFetch({ closedplayer_xydemo: 'closed:fair_play_violations', abuser: 'closed:abuse', friend: 'premium', gone: 404, busy: 429, down: 503, junk: 'garbage', away: 'offline' });
  assert.deepEqual(await FP.fetchStatus('Closedplayer_XyDemo', { fetch: f }), { s: 'closed:fair_play_violations' });
  assert.equal(f.calls[0].url, 'https://api.chess.com/pub/player/closedplayer_xydemo');
  assert.deepEqual(await FP.fetchStatus('abuser', { fetch: f }), { s: 'closed:abuse' });
  assert.deepEqual(await FP.fetchStatus('friend', { fetch: f }), { s: 'premium' });
  assert.deepEqual(await FP.fetchStatus('gone', { fetch: f }), { s: 'missing' });
  assert.deepEqual(await FP.fetchStatus('busy', { fetch: f }), { busy: 429 }); assert.deepEqual(await FP.fetchStatus('down', { fetch: f }), { busy: 503 });
  for (const n of ['junk', 'away']) assert.equal(await FP.fetchStatus(n, { fetch: f }), null, n);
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
  cc({ id: 'g1', opp: 'closedplayer_xydemo', end: sec(NOW - 1 * DAY), score: 1, myElo: 1500 }),
  cc({ id: 'g2', opp: 'Closedplayer_XyDemo', end: sec(NOW - 2 * DAY), score: 0, myElo: 1510 }),
  cc({ id: 'g3', opp: 'friend', end: sec(NOW - 3 * DAY), score: 1, myElo: 1490 }),
  cc({ id: 'g4', opp: 'other', end: sec(NOW - 4 * DAY), score: 0.5, myElo: 1488 }),
  cc({ id: 'g5', opp: 'abuser', end: sec(NOW - 5 * DAY), score: 0, myElo: 1495 }),
];
const CACHE = { closedplayer_xydemo: { s: 'closed:fair_play_violations', t: NOW }, friend: { s: 'basic', t: NOW }, other: { s: 'premium', t: NOW }, abuser: { s: 'closed:abuse', t: NOW } };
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
    cc({ opp: 'Old', end: sec(NOW - 200 * DAY) }), cc({ opp: 'new1', end: sec(NOW - 1 * DAY) }), cc({ opp: 'NEW1', end: sec(NOW - 9 * DAY) }),
    cc({ opp: 'new2', end: sec(NOW - 2 * DAY) }), cc({ opp: 'basicFresh', end: sec(NOW - 3 * DAY) }), cc({ opp: 'basicStale', end: sec(NOW - 4 * DAY) }),
    cc({ opp: 'premStale', end: sec(NOW - 5 * DAY) }), cc({ opp: 'premOld', end: sec(NOW - 40 * DAY) }), cc({ opp: 'cheat', end: sec(NOW - 6 * DAY) }),
    cc({ opp: 'shut', end: sec(NOW - 6 * DAY) }), cc({ opp: 'abuse', end: sec(NOW - 6 * DAY) }), cc({ opp: 'staff1', end: sec(NOW - 6 * DAY) }), cc({ opp: 'gone', end: sec(NOW - 6 * DAY) }),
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
  const li = { opp: 'liName', end: sec(NOW - 1 * DAY), url: 'https://lichess.org/abcdef' }, bare = { opp: 'bareOpp', end: sec(NOW - 1 * DAY) };
  const eco = { opp: 'ecoOpp', end: sec(NOW - 1 * DAY), eco: 'Sicilian-Defense' }, site = { opp: 'siteOpp', end: sec(NOW - 1 * DAY), site: 'chess.com' };
  assert.deepEqual(FP.toCheck([li, bare, eco, site, { opp: 'cc', end: sec(NOW - 2 * DAY), url: 'https://www.chess.com/game/live/1' }], {}, NOW), ['ecoopp', 'siteopp', 'cc']);
  for (const g of [li, bare]) assert.equal(FP.voided(g, { [FP.nameKey(g.opp)]: { s: 'closed:fair_play_violations', t: NOW } }), false, g.opp);
  assert.equal(FP.voided(site, { siteopp: { s: 'closed:fair_play_violations', t: NOW } }), true);
  // a game against an open account 31 days ago: not asked again; the same account with a new game: asked again
  const g31 = [cc({ opp: 'p', end: sec(NOW - 31 * DAY) })], c31 = { p: { s: 'basic', t: NOW - 5 * DAY } };
  assert.deepEqual(FP.toCheck(g31, c31, NOW), []);
  assert.deepEqual(FP.toCheck([...g31, cc({ opp: 'P', end: sec(NOW - 1 * DAY) })], c31, NOW), ['p']);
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
  // rate-limited (429): nothing kept, stop as busy (the app backs off)
  const r2 = await FP.runPass(['z'], { cache, fetch: mockFetch({ z: 429 }), gap: 10, now: () => now, wait: async ms => { now += ms; } });
  assert.deepEqual(r2, { asked: 1, stopped: 'busy', status: 429 }); assert.equal(cache.z, undefined);
  // and the never-asked ones are still due
  assert.deepEqual(FP.toCheck([cc({ opp: 'b', end: 1 }), cc({ opp: 'c', end: 2 }), cc({ opp: 'a', end: 3 })], cache, NOW), ['c', 'b']);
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

test('the Today row: shown until dismissed or seen on two days; a new closure brings it back', () => {
  const g1 = { id: 'a', opp: 'Cheat1', end: NOW / 1000 - 3600, url: 'https://www.chess.com/game/live/1' }, g2 = { id: 'b', opp: 'Cheat2', end: NOW / 1000 - 7200, url: 'https://www.chess.com/game/live/2' };
  const cache = { cheat1: { s: 'closed:fair_play_violations', t: NOW }, cheat2: { s: 'closed:fair_play_violations', t: NOW } };
  const row = {}, opts = { now: NOW };
  const list = d => FP.rowList([g1, g2], cache, {}, row, d, opts);
  assert.equal(list('d1').length, 2);
  assert.equal(FP.rowShown(row, list('d1'), 'd1'), true); assert.equal(FP.rowShown(row, list('d1'), 'd1'), false, 'the same day twice counts once');
  assert.equal(list('d2').length, 2); FP.rowShown(row, list('d2'), 'd2');
  assert.equal(list('d2').length, 2, 'the second day still shows it');
  assert.equal(list('d3').length, 0, 'gone after two days');
  const row2 = {}; FP.rowDismiss(row2, list2(row2)); assert.equal(FP.rowList([g1, g2], cache, {}, row2, 'd1', opts).length, 0);
  const g3 = { id: 'c', opp: 'Cheat3', end: NOW / 1000 - 10, url: 'https://www.chess.com/game/live/3' };
  cache.cheat3 = { s: 'closed:fair_play_violations', t: NOW };
  const back = FP.rowList([g1, g2, g3], cache, {}, row2, 'd1', opts);
  assert.deepEqual(back.map(x => x.name), ['Cheat3'], 'only the new closure comes back');
  assert.equal(FP.rowList([g1, g2], cache, {}, row2, 'd1', { ...opts, countThem: true }).length, 0);
  function list2(r) { return FP.rowList([g1, g2], cache, {}, r, 'd1', opts); }
});

/* ---------- the second profile ---------- */
test("the second profile: its own opponents are asked (its seed's), by the same rules", () => {
  // the seed files name no opponent: nothing to ask about until a name is there
  const files = ['../data/games-seed-bi-p.json', '../data/games-seed.json'].map(read);
  for (const f of files) assert.deepEqual(FP.toCheck(f, {}, NOW), []);
  // with names (invented here, one per game in fifty), the same rules as before
  const [bini, or] = files.map((f, k) => f.map((g, i) => ({ ...g, opp: (k ? 'Other_' : 'Rival_') + (i % 50) })));
  const names = FP.toCheck(bini, {}, NOW), want = new Set(bini.map(g => FP.nameKey(g.opp)));
  assert.equal(names.length, want.size); assert.ok(names.every(n => want.has(n)));
  const newest = bini.slice().sort((a, b) => b.end - a.end)[0];
  assert.equal(names[0], FP.nameKey(newest.opp));
  const orOnly = or.map(g => FP.nameKey(g.opp)).filter(n => !want.has(n));
  assert.ok(orOnly.length > 0 && orOnly.every(n => !names.includes(n)), 'none of the only-one-player opponents');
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
  assert.equal((/const V = '([\w-]+)'/.exec(sw) || [])[1], VJS, 'sw.js V is js/version.js V (never a literal: every release bumps it)');
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), he = readFileSync(new URL('../js/i18n-he.js', import.meta.url), 'utf8');
  assert.match(app, /from '\.\/fairplay\.js'/); assert.match(he, /from '\.\/i18n-he-fp\.js'/);
  // the app never sets a User-Agent of its own in the browser
  assert.ok(!/['"]User-Agent['"]\s*:/.test(app));
});

/* ---------- a pasted game without a Chess.com marker ---------- */
test('a pasted Lichess PGN has no Chess.com marker: its opponent is never asked about and its result never left out', () => {
  const lichess = `[Event "Rated Rapid game"]\n[Site "https://lichess.org/AbCdEfGh"]\n[Date "2026.12.16"]\n[White "oryosef2030"]\n[Black "SomeLichessName"]\n[Result "0-1"]\n[ECO "B12"]\n[TimeControl "900+10"]\n\n1. e4 c6 2. d4 d5 0-1\n`;
  const chesscom = `[Event "Live Chess"]\n[Site "Chess.com"]\n[White "oryosef2030"]\n[Black "closedplayer_xydemo"]\n[Result "0-1"]\n\n1. e4 c6 0-1\n`;
  assert.equal(FP.pgnOnChessCom(lichess), false);
  assert.equal(FP.pgnOnChessCom(chesscom), true);
  assert.equal(FP.pgnOnChessCom('[Link "https://www.chess.com/game/live/123456789"]'), true);
  assert.equal(FP.pgnOnChessCom('[ECOUrl "https://www.chess.com/openings/Caro-Kann-Defense"]'), true);
  // the game the import makes of it (js/app.js parsePgn: no Link, ECOUrl empty, no site)
  const g = { id: 'p1', url: '', eco: '', opp: 'SomeLichessName', end: sec(NOW - DAY), ...(FP.pgnOnChessCom(lichess) ? { site: 'chess.com' } : {}) };
  const cache = { somelichessname: { s: 'closed:fair_play_violations', t: NOW } };
  assert.equal(FP.onChessCom(g), false);
  assert.deepEqual(FP.toCheck([g], {}, NOW), []);
  assert.equal(FP.voided(g, cache), false);
  assert.deepEqual(FP.untold([g], cache, {}), []);
});

/* ---------- the day's cap, the back-off ---------- */
test('the first pass asks at most 200 new accounts a day (rechecks are not capped); a refusal backs off 1, 2, 4, 8, then 10 minutes', () => {
  assert.equal(FP.FIRST_CAP, 200);
  const names = Array.from({ length: 250 }, (_, i) => 'n' + i), cache = { n5: { s: 'basic', t: 0 }, n240: { s: 'basic', t: 0 } };
  const day = FP.capFirst(names, cache);
  assert.equal(day.length, 202); assert.ok(day.includes('n240') && day.includes('n5') && !day.includes('n239'));
  assert.deepEqual(FP.capFirst(names, cache, 0), ['n5', 'n240']);
  assert.deepEqual(FP.capFirst(names, cache, -3), ['n5', 'n240']);
  assert.deepEqual([1, 2, 3, 4, 5, 9].map(k => FP.backoffMs(k) / 60000), [1, 2, 4, 8, 10, 10]);
});

test('a pass stops as busy on a 429 or a server error, nothing kept for it; onAsk tells a first ask from a recheck', async () => {
  let now = 0; const asks = [];
  for (const code of [429, 500, 502, 503]) {
    const cache = { a: { s: 'basic', t: 0 } };
    const r = await FP.runPass(['a', 'b', 'c'], { cache, fetch: mockFetch({ a: 'basic', b: code, c: 'basic' }), gap: 1, now: () => now, wait: async ms => { now += ms; }, onAsk: (k, first) => asks.push([k, first]) });
    assert.deepEqual(r, { asked: 2, stopped: 'busy', status: code }); assert.equal(cache.b, undefined); assert.equal(cache.c, undefined);
  }
  assert.deepEqual(asks.slice(0, 2), [['a', false], ['b', true]]);
});
