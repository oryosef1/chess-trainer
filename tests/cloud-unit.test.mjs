// The parts of the cloud analysis that need no Firestore and no engine (tools/cloud/lib.mjs, game.mjs; the whole run is tests/cloud/, npm run test:cloud).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fetchMonth, redact, secrets, wanted, UA } from '../tools/cloud/lib.mjs';
import { pack, unpack, toDoc, SCHEMA } from '../tools/cloud/game.mjs';

test('the documents are packed as the app packs them', () => {
  const store = readFileSync(new URL('../js/store.js', import.meta.url), 'utf8');
  const line = re => (re.exec(store) || [])[0];
  const cloud = readFileSync(new URL('../tools/cloud/game.mjs', import.meta.url), 'utf8');
  for (const re of [/^const nested = .*$/m, /^export const pack = .*$/m, /^export const SCHEMA = \d+/m]) assert.ok(line(re) && cloud.includes(line(re).replace(/^export /, 'export ')), 'the same line as js/store.js: ' + re);
  assert.equal(SCHEMA, 1);
  assert.deepEqual(pack({ id: 'a', v: 1, ev: [{ l: [{ pv: ['e2e4'] }] }] }), { id: 'a', v: 1, ev: [{ l: [{ pv: ['e2e4'] }] }] });
  const nest = { id: 'a', v: 1, x: [[1, 2]] }, p = pack(nest);
  assert.deepEqual(Object.keys(p).sort(), ['__json', 'id', 'v']); assert.deepEqual(unpack(p), nest);
  // the settings have no id: Firestore refuses `id: undefined`, so the packed document has none (and names Firestore refuses are packed too)
  const meta = { v: 1, convOk: { x: [90, [['e2e4', 90]], 'e2e4'] } }, pm = pack(meta);
  assert.deepEqual(Object.keys(pm).sort(), ['__json', 'v']); assert.deepEqual(unpack(pm), meta);
  for (const m of [{ v: 1, a: { '': 1 } }, { v: 1, a: { __x__: 1 } }]) { assert.deepEqual(Object.keys(pack(m)).sort(), ['__json', 'v']); assert.deepEqual(unpack(pack(m)), m); }
  assert.deepEqual(toDoc({ id: 'a', gone: undefined, n: null }), { id: 'a', n: null, v: 1 });
});

test('Chess.com: a plain User-Agent, 404 is no games, 429 and server errors are waited out, then given up', async () => {
  const seen = [], answer = list => async (url, opt) => { seen.push(opt.headers['User-Agent']); const [status, body, h] = list.shift(); return { ok: status < 300, status, text: async () => body, headers: { get: k => (h || {})[k] ?? null } }; };
  assert.equal(await fetchMonth('u', { backoff: 1, fetchFn: answer([[200, 'PGN']]) }), 'PGN');
  assert.equal(await fetchMonth('u', { backoff: 1, fetchFn: answer([[404, '']]) }), '');
  assert.equal(await fetchMonth('u', { backoff: 1, fetchFn: answer([[429, '', { 'retry-after': '0' }], [503, ''], [200, 'later']]) }), 'later');
  await assert.rejects(fetchMonth('u', { backoff: 1, fetchFn: answer([[429, ''], [429, ''], [429, ''], [429, ''], [200, 'never']]) }), /answered 429/);
  await assert.rejects(fetchMonth('u', { backoff: 1, fetchFn: answer([[403, '']]) }), /answered 403/);
  assert.ok(seen.every(u => u === UA) && /^chess-trainer-cloud\/1\.0 /.test(UA) && !/Mozilla|Chrome|Safari/.test(UA), UA);
});

test('the logs say no uid, no email and no name', () => {
  secrets.add('uid-abc123'); secrets.add('some_player');
  const t = redact(new Error('NOT_FOUND: users/uid-abc123/data/app/games/9 for some_player (me@example.com)\nstack'));
  assert.ok(!/uid-abc123|some_player|me@example|\n/.test(t), t);
  assert.match(t, /^NOT_FOUND: users\/\*\*\*\/data/);
});

test('which profiles ask for Chess.com games, as the app reads their settings', () => {
  assert.equal(wanted(null), null);
  assert.equal(wanted({ xp: {} }), null, 'no username yet');
  assert.equal(wanted({ ccUser: 'x' }), null, 'a name that is not a Chess.com name');
  assert.equal(wanted({ ccUser: 'someone', source: 'lichess', liUser: 'someone' }), null, 'Lichess only');
  const s = wanted({ ccUser: 'Some_One', cfg: 1 });
  assert.deepEqual({ ...s, seed: s.seed.length }, { user: 'some_one', mode: 'rapid', seed: 0 });
  assert.equal(wanted({ ccUser: 'someone', games: 'blitz', source: 'both' }).mode, 'blitz');
  // a legacy profile that has not saved its config yet has its seed and its game rules, as the app makes them (js/legacy.js)
  const or = wanted({ ccUser: 'oryosef2030' }), bini = wanted({ ccUser: 'bi-p' });
  assert.ok(or.seed.length > 100 && or.mode === 'rapid' && bini.seed.length > 100 && bini.mode === 'blitz');
});

test('a game that keeps failing: tried at once 3 times, then every 6 hours, given up after 6', async () => {
  const { attempt } = await import('../tools/cloud/lib.mjs');
  const H = 3600e3, T = 1e12, W = 6 * H, at = (n, ago) => ({ g: { n, at: T - ago } });
  assert.equal(attempt({}, 'g', T, W), 'try', 'never failed');
  assert.equal(attempt(at(1, 1000), 'g', T, W), 'try'); assert.equal(attempt(at(2, 1000), 'g', T, W), 'try', 'two failures: the next run tries again');
  assert.equal(attempt(at(3, 1000), 'g', T, W), 'wait', 'three: it waits'); assert.equal(attempt(at(3, W - 1), 'g', T, W), 'wait');
  assert.equal(attempt(at(3, W), 'g', T, W), 'try', 'and tries again after the wait'); assert.equal(attempt(at(5, W + 1), 'g', T, W), 'try');
  assert.equal(attempt(at(5, 1000), 'g', T, W), 'wait');
  assert.equal(attempt(at(6, 100 * H), 'g', T, W), 'gone', 'six: never again'); assert.equal(attempt(at(9, 100 * H), 'g', T, W), 'gone');
  assert.equal(attempt(at(3, -5000), 'g', T, W), 'try', 'a clock that went back does not hold it for ever');
});

test('a finished game is written over a waiting one only: not over a finished one, and a queued game deleted meanwhile stays deleted', async () => {
  const { writeFinished } = await import('../tools/cloud/lib.mjs');
  const db = doc => { const wrote = []; return { wrote, runTransaction: f => f({ get: async () => ({ exists: doc !== null, data: () => doc }), set: (ref, d) => wrote.push(d) }) }; };
  const isPending = d => !!d.pending, done = { id: 'a' };
  for (const [there, queued, res, n] of [[null, true, 'gone', 0], [null, false, 'written', 1], [{ pending: true }, true, 'written', 1], [{}, true, 'there', 0], [{}, false, 'there', 0]]) {
    const d = db(there);
    assert.equal(await writeFinished(d, 'ref', done, { queued, isPending }), res, JSON.stringify([there, queued]));
    assert.equal(d.wrote.length, n, JSON.stringify([there, queued]));
  }
});
