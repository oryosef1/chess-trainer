// The cloud analysis (tools/cloud/analyze.mjs) against the Firestore emulator and a local Chess.com (npm run test:cloud).
// A profile as the app writes it (ccUser, one queued game saved part way, one game already finished with a note of its own), a month file with
// those two, a new game and a blitz game this profile does not bring in. After one run: the new game and the queued one are finished documents
// of the app's shape (analysis, classification, labels, skill facts), the finished one is untouched, no queued document is left, nothing was
// logged that names a user. A second run changes nothing and does not analyse again.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openDb } from '../../tools/cloud/analyze.mjs';
import { UA } from '../../tools/cloud/lib.mjs';
import { CLSV, RECHECK_RULE } from '../../js/core.js';
import { LABV } from '../../js/review.js';
import { SKFV, factsFresh } from '../../js/skills.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SEED = JSON.parse(readFileSync(ROOT + 'data/games-seed.json', 'utf8'));
const UID = 'uid-cloud-test-7Qx', USER = 'cloud_e2e', MAIL = 'someone@example.com';
const pick = id => SEED.find(g => g.id === id);
const G = { queued: pick('848eb858-e7a2-11f1-86f3-b0464e01000f'), fresh: pick('f6c1e171-e7a4-11f1-99c9-00282801000f'), done: pick('e4acf21f-e86b-11f1-90fa-d9e74401000f') };
const END = { queued: Date.UTC(2026, 11, 19, 9, 0, 0) / 1000, fresh: Date.UTC(2026, 11, 19, 18, 30, 0) / 1000, done: Date.UTC(2026, 11, 17, 12, 0, 0) / 1000 };
const pad = n => String(n).padStart(2, '0');
// a game as Chess.com's month file sends it (clock comments too)
function pgnOf(g, end, { user = USER, tc = '600', id = g.id } = {}) {
  const d = new Date(end * 1000), date = `${d.getUTCFullYear()}.${pad(d.getUTCMonth() + 1)}.${pad(d.getUTCDate())}`, time = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
  const res = g.result === 'win' ? '1-0' : g.result === 'loss' ? '0-1' : '1/2-1/2';
  const moves = g.san.map((s, i) => (i % 2 ? '' : `${i / 2 + 1}. `) + s + ` {[%clk 0:09:${pad(59 - Math.floor(i / 2))}.0]}`).join(' ');
  return `[Event "Live Chess"]\n[Site "Chess.com"]\n[Date "${date}"]\n[White "${user}"]\n[Black "${g.opp}"]\n[Result "${res}"]\n[ECOUrl "https://www.chess.com/openings/${g.eco}"]\n[WhiteElo "1500"]\n[BlackElo "1480"]\n[TimeControl "${tc}"]\n[Termination "${user} won by resignation"]\n[EndDate "${date}"]\n[EndTime "${time}"]\n[Link "https://www.chess.com/game/live/${id}"]\n\n${moves} ${res}\n`;
}
const month = [pgnOf(G.queued, END.queued), pgnOf(G.fresh, END.fresh), pgnOf(G.done, END.done), pgnOf(G.fresh, END.fresh + 60, { tc: '180', id: '7777777777' })].join('\n');

let srv, port, db, hits = [], uas = new Set(), flaky = 0;
const base = () => db.collection('users').doc(UID).collection('data');
const games = async () => Object.fromEntries((await base().doc('app').collection('games').get()).docs.map(d => [d.id, d.data()]));
const wipe = async () => { for (const u of await db.collection('users').listDocuments()) await db.recursiveDelete(u); };
before(async () => {
  srv = http.createServer((req, res) => {
    hits.push(req.url); uas.add(req.headers['user-agent']);
    const m = /^\/pub\/player\/([^/]+)\/games\/(\d+)\/(\d+)\/pgn$/.exec(req.url);
    if (m && m[1] === 'cloud_e2e_429') { res.writeHead(429, { 'retry-after': '0' }); return res.end('slow down'); }
    if (m && m[1] === USER && m[2] === '2026' && m[3] === '12') { if (flaky++ === 0) { res.writeHead(429, { 'retry-after': '0' }); return res.end('slow down'); } res.writeHead(200, { 'content-type': 'application/x-chess-pgn' }); return res.end(month); }
    res.writeHead(404); res.end();
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); port = srv.address().port;
  db = openDb({ FIRESTORE_EMULATOR_HOST: process.env.FIRESTORE_EMULATOR_HOST });
});
after(async () => { srv.close(); srv.closeAllConnections?.(); await wipe().catch(() => {}); });

// the profile as the app wrote it: meta, a finished game with a note of his own, a queued game saved at ply 6
async function seedProfile() {
  await wipe();
  const app = base().doc('app');
  await app.set({ v: 1, ccUser: USER, games: 'rapid', cfg: 1, rep: {}, rules: false, xp: { total: 10 }, introDone: true });
  await base().doc('profiles').set({ v: 1, list: [{ id: 'b', name: 'B' }, { id: 'x', name: 'X' }, { id: 'c', name: 'C' }] });
  await base().doc('p-b').set({ v: 1, ccUser: 'cloud_e2e_b', source: 'lichess', games: 'rapid', cfg: 1 }); // (Lichess only: nothing asked of Chess.com)
  await base().doc('p-c').set({ v: 1, xp: { total: 0 } });                                               // (no username yet)
  await base().doc('p-x').set({ v: 1, ccUser: 'cloud_e2e_429', games: 'rapid', cfg: 1 });                // (Chess.com keeps saying 429)
  const own = (g, end) => { const { id, url, tc, color, result, opp, myElo, oppElo, eco, term, site, san, uci, clk, engine, nodes } = g; return { id, url, end, tc, color, result, opp, myElo, oppElo, eco, term, ...(site ? { site } : {}), san, uci, clk, engine, nodes }; };
  const done = { ...G.done, end: END.done, note: 'keep me', v: 1 }; delete done.thr;
  await app.collection('games').doc(G.done.id).set(done);
  await app.collection('games').doc(G.queued.id).set({ ...own(G.queued, END.queued), ev: G.queued.ev.slice(0, 6), anav: 1, pending: true, v: 1 });
  return { done, partial: G.queued.ev.slice(0, 6) };
}
const run = (extra = {}) => new Promise(res => {
  const env = { ...process.env, CT_CLOUD_CC_BASE: `http://127.0.0.1:${port}`, CT_CLOUD_NOW: '2026-12-20T10:00:00Z', CT_CLOUD_BACKOFF_MS: '20', CT_CLOUD_PAUSE_MS: '0',
    CT_CLOUD_NODES: '3000', CT_CLOUD_DEEP_NODES: '30000', CT_CLOUD_PARALLEL: '2', FIREBASE_SA: '', ...extra };
  const p = spawn(process.execPath, [ROOT + 'tools/cloud/analyze.mjs'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = ''; p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { out += d; });
  p.on('close', code => res({ code, out }));
});

test('one run finishes the new and the queued game, the second run changes nothing', { timeout: 280000 }, async () => {
  const { done, partial } = await seedProfile();
  const before1 = await games();
  assert.equal(Object.keys(before1).length, 2);

  const r1 = await run(); console.log(r1.out.trim().split('\n').map(l => '  | ' + l).join('\n'));
  assert.equal(r1.code, 0, r1.out);
  assert.match(r1.out, /analysing 2 /, 'the new game and the queued one');
  assert.match(r1.out, /written 2,/);
  assert.match(r1.out, /profile errors 1/, 'the profile that only gets 429 is a count, the others went on');

  // the logs are public: no uid, no email, no username, no game id
  for (const secret of [UID, MAIL, USER, G.fresh.id, G.queued.id, G.fresh.opp]) assert.ok(!r1.out.includes(secret), 'the log names ' + secret);
  // Chess.com: asked with the plain User-Agent, again after its 429, never for the Lichess-only or the nameless profile
  assert.deepEqual([...uas], [UA]);
  assert.ok(!/browser|Mozilla/i.test(UA));
  assert.equal(hits.filter(u => u.includes(`/${USER}/`)).length, 2, 'the month file: a 429, then the file');
  assert.ok(!hits.some(u => u.includes('cloud_e2e_b')), 'a Lichess-only profile is not asked of Chess.com');
  assert.ok(hits.filter(u => u.includes('cloud_e2e_429')).length >= 3, 'a 429 is waited out, a few times');

  const after1 = await games();
  assert.deepEqual(Object.keys(after1).sort(), [G.done.id, G.fresh.id, G.queued.id].sort(), 'the blitz game was not brought in');
  assert.deepEqual(after1[G.done.id], before1[G.done.id], 'a game the app had finished is not touched');
  assert.equal(after1[G.done.id].note, 'keep me');
  assert.ok(Object.values(after1).every(d => !d.pending), 'no queued document is left');

  const seedKeys = Object.keys(G.fresh).filter(k => !['thr', 'deep', 'anav'].includes(k)); // (his threat searches are made by the app, later)
  for (const id of [G.fresh.id, G.queued.id]) {
    const d = after1[id], src = pick(id);
    for (const k of seedKeys) assert.ok(k in d, `${id}: field ${k} as the app writes it`);
    assert.deepEqual(d.san, src.san); assert.deepEqual(d.uci, src.uci); assert.equal(d.color, src.color); assert.equal(d.opp, src.opp); assert.equal(d.result, src.result);
    assert.equal(d.end, id === G.fresh.id ? END.fresh : END.queued);
    assert.equal(d.clk.length, src.san.length, 'the clock comments are read');
    assert.equal(d.v, 1); assert.equal(d.cloud, 1); assert.equal(d.pending, undefined);
    assert.equal(d.ev.length, d.san.length + 1, 'every position has its evaluation');
    for (const e of d.ev) assert.ok(e === null || (e.l.length >= 1 && e.l[0].pv.length >= 1 && 't' in e.l[0] && 'v' in e.l[0]));
    assert.ok(d.ev.some(e => e && e.d === 1), 'key moments are checked deeper');
    assert.deepEqual({ ...d.deep, at: 0 }, { engine: 'full', nodes: 30000, at: 0, r: RECHECK_RULE });
    assert.equal(d.anav, 1);
    assert.equal(d.clsv, CLSV); assert.ok(Array.isArray(d.cls.events) && 'score' in d.cls);
    assert.equal(d.labv, LABV); assert.ok(d.lab && 'best' in d.lab && d.lab.opp); assert.equal(typeof d.labm, 'string'); assert.ok(d.labm.length > 0);
    assert.equal(d.skfv, SKFV); assert.ok(factsFresh(d.skf, d.skfv, d), 'the skill facts belong to this analysis');
    assert.ok(!d.qp, 'no label waits on the quick search');
  }
  // the queued game went on from where it was saved: its first 6 positions are what the phone had found
  assert.deepEqual(after1[G.queued.id].ev.slice(0, 6).map(e => e && e.b), partial.map(e => e && e.b), 'the queued game goes on from its ply 6');

  // what the cloud has seen is kept beside the profile (not in it): the month's three games, no uid or name in it
  const seen1 = (await base().doc('cloud-app').get()).data();
  assert.deepEqual([...seen1.ids].sort(), [G.done.id, G.fresh.id, G.queued.id].sort());
  assert.deepEqual(Object.keys(seen1).sort(), ['at', 'fails', 'ids', 'v']); assert.deepEqual(seen1.fails, {}, 'no game failed');

  // the second run: nothing to do, nothing changes
  hits = [];
  const r2 = await run(); console.log(r2.out.trim().split('\n').map(l => '  | ' + l).join('\n'));
  assert.equal(r2.code, 0, r2.out);
  assert.match(r2.out, /analysing 0 /); assert.match(r2.out, /written 0,/);
  assert.deepEqual(await games(), after1, 'the second run changes nothing');
  assert.deepEqual((await base().doc('cloud-app').get()).data().ids, seen1.ids, 'nor what it has seen');
  assert.ok(hits.some(u => u.includes(USER)), 'but it did look at Chess.com');
});

test('the cap and the clock: a run analyses at most CT_CLOUD_MAX_GAMES, the newest first', { timeout: 200000 }, async () => {
  await seedProfile(); flaky = 1;
  const r = await run({ CT_CLOUD_MAX_GAMES: '1' });
  assert.equal(r.code, 0, r.out); assert.match(r.out, /analysing 1 \(cap 1\)/);
  const g = await games();
  assert.ok(!g[G.fresh.id].pending && g[G.fresh.id].ev.length === G.fresh.san.length + 1, 'the newest game first');
  assert.ok(g[G.queued.id].pending, 'the other waits for the next run');
});

test('a game finished elsewhere meanwhile is left alone', { timeout: 200000 }, async () => {
  await seedProfile(); flaky = 1;
  // the queued game is finished by the app (with a note of its own) before the next run: it is no job any more and its document is never written over
  const ref = base().doc('app').collection('games').doc(G.queued.id);
  const r1 = await run({ CT_CLOUD_MAX_GAMES: '1' }); assert.equal(r1.code, 0, r1.out);
  await ref.set({ ...(await ref.get()).data(), pending: false, note: 'app was first' });
  const g1 = (await ref.get()).data();
  await run();
  assert.deepEqual((await ref.get()).data(), g1);
});

test('a game that always fails: retried at once 3 times, then every 6 hours, given up after 6; the log says counts only', { timeout: 280000 }, async () => {
  await wipe();
  const app = base().doc('app'), seen = base().doc('cloud-app');
  await app.set({ v: 1, ccUser: 'cloud_e2e_bad', games: 'rapid', cfg: 1, rep: {}, rules: false, xp: { total: 1 }, introDone: true }); // (Chess.com: 404, no month)
  const BAD = 'badgame-7Hq', g = G.queued; // a queued game whose moves do not replay: the analysis throws
  await app.collection('games').doc(BAD).set({ id: BAD, end: END.queued, opp: 'bad_opp', color: 'w', san: ['e4', 'e4', 'Nf3'], uci: ['e2e4', 'e2e4', 'g1f3'], tc: g.tc, ev: [], pending: true, v: 1 });
  const fails = async () => (((await seen.get()).data() || {}).fails || {})[BAD];
  const go = async () => { const r = await run(); assert.equal(r.code === 0 || r.code === 1, true, r.out); assert.ok(!r.out.includes(BAD) && !r.out.includes('bad_opp'), 'the log names the game: ' + r.out); return r.out; };
  for (let i = 1; i <= 3; i++) { const out = await go(); assert.match(out, /failed 1,/, 'run ' + i + ': it is tried'); assert.equal((await fails()).n, i); }
  const o4 = await go(); assert.match(o4, /failed 0,/); assert.match(o4, /waiting after failures 1/, 'after 3 failures it waits'); assert.equal((await fails()).n, 3, 'and is not tried');
  const old = Date.now() - 7 * 3600e3;
  await seen.set({ v: 1, ids: [], fails: { [BAD]: { n: 3, at: old } }, at: 1 });
  assert.match(await go(), /failed 1,/, 'after the wait it is tried again'); assert.equal((await fails()).n, 4);
  await seen.set({ v: 1, ids: [], fails: { [BAD]: { n: 5, at: old } }, at: 1 });
  assert.match(await go(), /failed 1,/); assert.equal((await fails()).n, 6);
  await seen.set({ v: 1, ids: [], fails: { [BAD]: { n: 6, at: old } }, at: 1 });
  const o7 = await go(); assert.match(o7, /failed 0,/); assert.match(o7, /given up 1/, 'after 6 failures it is never tried again'); assert.equal((await fails()).n, 6);
});

test('no key: skipping, exit 0; a key that is not JSON stops without printing it', async () => {
  const env = { ...process.env, FIRESTORE_EMULATOR_HOST: '', FIREBASE_SA: '' };
  delete env.FIRESTORE_EMULATOR_HOST;
  const go = e => new Promise(res => { const p = spawn(process.execPath, [ROOT + 'tools/cloud/analyze.mjs'], { env: e, stdio: ['ignore', 'pipe', 'pipe'] }); let out = ''; p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { out += d; }); p.on('close', code => res({ code, out })); });
  const a = await go(env); assert.equal(a.code, 0); assert.match(a.out, /FIREBASE_SA not set: skipping/);
  const b = await go({ ...env, FIREBASE_SA: '{"private_key": "-----BEGIN-SECRET-----' }); assert.equal(b.code, 1); assert.match(b.out, /not valid JSON/); assert.ok(!b.out.includes('SECRET'));
});
