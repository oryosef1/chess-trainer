// A bad connection while scouting: the wait ends, a web page is not "no games", and missing months are said. fetch is stood in for.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchGames } from '../js/scout.js';
import { Chess } from '../lib/chess.js';

const MONTHS = ['2026/10', '2026/11', '2026/12'].map(m => `https://api.chess.com/pub/player/demo/games/${m}`);
const month = n => {
  const c = new Chess(); for (const m of ['e4', 'c5', 'Nf3', 'd6']) c.move(m);
  return { games: Array.from({ length: n }, (_, i) => ({ rules: 'chess', time_class: 'rapid', end_time: 1790000000 - i, pgn: c.pgn(), white: { username: 'demo', result: 'win' }, black: { username: 'x', result: 'resigned' } })) };
};
const json = o => new Response(JSON.stringify(o));
const never = () => new Promise(() => {});
// a body that brings `parts`, `gap` ms apart, then ends (end: false, never)
const body = (parts, { gap = 0, end = true } = {}) => {
  let i = 0;
  return new Response(new ReadableStream({ pull(c) {
    if (i >= parts.length) return end ? c.close() : never();
    const part = new TextEncoder().encode(parts[i++]);
    return new Promise(res => setTimeout(() => { c.enqueue(part); res(); }, gap));
  } }, { highWaterMark: 0 }));
};
// runs the job with a clock stepped by hand -> { v } or { e }, and `ms`: how long it waited by that clock
async function timed(t, serve, job) {
  const real = globalThis.fetch, asked = [];
  t.mock.timers.enable({ apis: ['setTimeout'] });
  globalThis.fetch = async url => { asked.push(url); return serve(url, asked.length); };
  try {
    let out = null, ms = 0;
    job().then(v => { out = { v }; }, e => { out = { e }; });
    for (; !out && ms < 600000; ms += 1000) { for (let i = 0; i < 20; i++) await new Promise(r => setImmediate(r)); if (!out) t.mock.timers.tick(1000); }
    assert.ok(out, 'the wait ended');
    return { ...out, ms, asked };
  } finally { globalThis.fetch = real; }
}
const archives = url => (url.endsWith('/archives') ? json({ archives: MONTHS }) : null);
const games = () => fetchGames('chesscom', 'demo', () => {});

test('Chess.com that never answers: an error after 20 s', async t => {
  const r = await timed(t, never, games);
  assert.equal(r.e?.code, 'li-idle');
  assert.ok(r.ms >= 19000 && r.ms <= 22000, String(r.ms));
});
test('Chess.com that stops in the middle of an answer: an error, not a wait for ever', async t => {
  const r = await timed(t, () => body(['{"archives":['], { end: false }), games);
  assert.equal(r.e?.code, 'li-idle');
});
test('a slow month that is still arriving is not cut', async t => {
  const text = JSON.stringify(month(3)), parts = [0, 1, 2, 3].map(i => text.slice(i * text.length / 4 | 0, (i + 1) * text.length / 4 | 0));
  const r = await timed(t, url => (url.endsWith('/archives') ? json({ archives: MONTHS.slice(2) }) : body(parts, { gap: 15000 })), games);
  assert.equal(r.v?.length, 3, r.e?.message);
  assert.ok(r.ms >= 59000, String(r.ms));
  assert.equal(r.v.part, undefined);
});
test('a month that could not be read: the report says it is a part', async t => {
  const r = await timed(t, url => archives(url) || (url === MONTHS[1] ? new Response('no', { status: 500 }) : json(month(2))), games);
  assert.equal(r.v?.length, 4);
  assert.equal(r.v.part, true);
});
test('two months in a row without an answer: the rest are not waited for', async t => {
  const r = await timed(t, url => archives(url) || (url === MONTHS[2] ? json(month(2)) : never()), games);
  assert.equal(r.v?.part, true);
  assert.ok(r.ms <= 45000, String(r.ms));
});
test('a month that is gone (404) is no missing part', async t => {
  const r = await timed(t, url => archives(url) || (url === MONTHS[1] ? new Response('', { status: 404 }) : json(month(2))), games);
  assert.equal(r.v?.length, 4);
  assert.equal(r.v.part, undefined);
});
test('a web page instead of the games is a failure, from either site', async t => {
  const page = () => new Response('<html>Sign in to the Wi-Fi</html>');
  const r = await timed(t, url => archives(url) || page(), games);
  assert.equal(r.e?.code, 'web-page');
  t.mock.timers.reset();
  const l = await timed(t, page, () => fetchGames('lichess', 'demo', () => {}));
  assert.equal(l.e?.code, 'web-page', String(l.v && l.v.length));
});
