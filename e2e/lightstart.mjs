// A start reads what changed since the last one, not everything (release audit: Firestore's free day). The real load path with 500 stored games:
// reads of each kind of start are counted (window.__fsReads: a document 1, a query its answers and at least 1, a count 1 per 1000), and what another
// device, the cloud job, a deletion or an older version of the app did must all be here afterwards.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from './helpers.mjs';
import { dbServer, installFake } from './fakefb.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), N = 500, DAY = 864e5;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const drawn = page => page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0 && !document.querySelector('#view .skel'), null, { timeout: 120000 });

// games as the database holds them, without the engine lines (the fake's copy lives in localStorage)
function games() {
  const seed = JSON.parse(readFileSync(join(ROOT, 'data', 'games-seed.json'), 'utf8'));
  return i => {
    const { ev, thr, anav, skf, skfv, clk, url, labm, deep, ...g } = seed[((i % seed.length) + seed.length) % seed.length];
    return { ...g, id: 'g' + i, end: g.end - Math.floor(i / seed.length) * 100 * 86400, opp: 'opponent', san: g.san.slice(0, 30), uci: g.uci.slice(0, 30), ev: [], cls: { events: [] }, v: 1 };
  };
}
function buildDb() {
  const mk = games(), db = { meta: { v: 1, ccUser: 'example_player', xp: { total: 900 }, startedAt: Date.now() - 400 * DAY, introDone: true, deckAt: 1000, itemsAt: 1000 }, games: {}, reviews: {}, deck: {} };
  for (let i = 0; i < N; i++) db.games['g' + i] = mk(i);
  for (let i = 0; i < 3; i++) db.games['p' + i] = { ...mk(i + 3), id: 'p' + i, end: mk(0).end + 100 * (i + 1), pending: true };
  for (let i = 0; i < 200; i++) db.reviews['g' + i] = { id: 'g' + i, v: 1, seen: [3] };
  for (let i = 0; i < 100; i++) db.deck['t-' + i] = { id: 't-' + i, kind: 'tst', due: '2027-01-01', step: 1, reps: 1, lapses: 0, last: 1000, v: 1 };
  return { db, mk };
}

export async function lightstart({ url, browser }) {
  const failures = [], check = (c, m) => { if (!c) failures.push(m); return c; };
  const { db: data, mk } = buildDb();
  const db = await dbServer(1, data), d = db.data;
  const { ctx, close } = await launch({ phone: true, baseURL: url, browser });
  await installFake(ctx);
  await ctx.route(/api\.chess\.com|lichess\.org|\/engine\//, r => r.abort());
  const QS = `/?fsurl=${encodeURIComponent(db.url)}&fscache=1&dev=1#today`, table = [];
  const start = async name => {
    const page = await ctx.newPage(), t0 = Date.now();
    await page.goto(`${url}${QS}`, { waitUntil: 'commit' }); await drawn(page);
    const ms = Date.now() - t0;
    await sleep(2500); await page.waitForFunction(() => window.__ct.S.syncing !== true, null, { timeout: 60000 }).catch(() => {}); await sleep(1500);
    const s = await page.evaluate(() => { const S = window.__ct.S; return { reads: window.__fsReads || 0, writes: window.__fsCalls.filter(c => /^(set|delete) /.test(c)).length,
      games: S.games.length, pending: S.queue.length, reviews: Object.keys(S.reviews).length, deck: Object.keys(S.deck).length, xp: (S.meta.xp || {}).total,
      ids: S.games.map(g => g.id), calls: window.__fsCalls.filter(c => /^(docs|count|get|tget) /.test(c)).length, deck0: S.deck['t-0'] && S.deck['t-0'].reps, seen: (S.reviews.g1 || {}).seen, seen3: (S.reviews.g3 || {}).seen }; });
    await page.close();
    if (name) table.push([name, s.reads, s.writes, ms]);
    return s;
  };
  // the record of the last read, as it would be `ms` later
  const later = async ms => { const p = await ctx.newPage(); await p.goto(`${url}/robots.txt`).catch(() => {});
    await p.evaluate(ms => { const k = Object.keys(localStorage).find(k => k.startsWith('ctFull:')), r = JSON.parse(localStorage.getItem(k)); r.at -= ms; if (r.seen) r.seen -= ms; localStorage.setItem(k, JSON.stringify(r)); }, ms); await p.close(); };
  const LIGHT = 60;
  try {
    let s = await start('a new device');
    check(s.games === N && s.pending === 3 && s.reviews === 200 && s.deck >= 100, `the first start reads it all (${JSON.stringify({ ...s, ids: s.ids.length })})`);

    await later(12 * 3600e3); s = await start('same device, next morning');
    check(s.reads <= LIGHT && s.games === N && s.reviews === 200, `next morning, nothing saved elsewhere: a few reads (${s.reads}), everything there (${s.games})`);
    s = await start('again, within six hours');
    check(s.reads <= LIGHT && s.games === N, `again the same morning (${s.reads} reads)`);

    // another device saved: only its settings (puzzles solved there)
    const wrote = n => ({ acks: { ...(d.meta.acks || {}), 'another-page': n } }); // (every settings write says which page made it)
    d.meta = { ...d.meta, xp: { total: 1200 }, ...wrote(1) };
    s = await start('another device saved settings only');
    check(s.reads < N && s.xp === 1200 && s.games === N, `settings saved elsewhere: they are here without reading the games (${s.reads} reads, xp ${s.xp})`);

    // another device played, reviewed and drilled: a new game, a review that went on, a deck item graded
    d.games.n1 = { ...mk(7), id: 'n1', end: mk(0).end + 5000 };
    d.reviews.g1 = { id: 'g1', v: 1, seen: [3, 9] }; d.deck['t-0'] = { ...d.deck['t-0'], reps: 2, last: 2000 };
    d.meta = { ...d.meta, deckAt: 2000, itemsAt: 2000, ...wrote(2) };
    s = await start('another device played and reviewed');
    check(s.ids.includes('n1') && s.deck0 === 2 && (s.seen || []).includes(9), `its game, review and drill are here (${s.games} games, reps ${s.deck0}, seen ${s.seen})`);
    check(s.reads < N, `without reading the ${N} games again (${s.reads} reads)`);

    // the cloud job: the waiting games are finished, five new ones stored; no settings save
    for (let i = 0; i < 3; i++) { delete d.games['p' + i].pending; }
    for (let i = 0; i < 5; i++) d.games['c' + i] = { ...mk(20 + i), id: 'c' + i, end: mk(0).end + 6000 + i };
    await later(12 * 3600e3); s = await start('after the cloud job wrote 8 games');
    check(['p0', 'p1', 'p2', 'c0', 'c4'].every(id => s.ids.includes(id)) && s.pending === 0, `the cloud's games are here, none waiting (${s.games} games, ${s.pending} waiting)`);
    check(s.reads <= LIGHT, `a few reads for them (${s.reads})`);

    // an older version of the app: it stamps only deckAt
    d.reviews.g2 = { id: 'g2', v: 1, seen: [3, 5] }; d.deck['t-1'] = { ...d.deck['t-1'], reps: 4, last: 3000 }; d.meta = { ...d.meta, deckAt: 3000 };
    s = await start('an older version graded a drill');
    check(s.reads >= 300 && s.reads < N, `reviews and drills are read, the games are not (${s.reads} reads)`);

    // a game deleted elsewhere
    delete d.games.g30; await later(12 * 3600e3); s = await start('a game deleted elsewhere');
    check(!s.ids.includes('g30') && s.games === N + 8, `the deleted game is gone (${s.games} games)`);

    // two devices used at once: the other's stamp is older than one already there, so only the review itself and its write count changed
    d.reviews.g3 = { id: 'g3', v: 1, seen: [3, 11] }; d.meta = { ...d.meta, ...wrote(4) };
    await later(12 * 3600e3); s = await start('a review whose stamp changed nothing');
    check((s.seen3 || []).includes(11), `it is here all the same (${s.seen3})`);

    // days offline, another device active meanwhile
    d.games.n2 = { ...mk(8), id: 'n2', end: mk(0).end + 7000 }; d.reviews.n2 = { id: 'n2', v: 1, seen: [1] }; d.meta = { ...d.meta, xp: { total: 1500 }, deckAt: 4000, itemsAt: 4000, ...wrote(3) };
    await later(4 * DAY); s = await start('days offline, another device active');
    check(s.ids.includes('n2') && s.xp === 1500, `what happened meanwhile is here (${s.games} games, xp ${s.xp})`);
    check(s.reads < N, `still without reading the games again (${s.reads} reads)`);

    // a week since everything was read: read it all again
    await later(8 * DAY); s = await start('a week after the last full read');
    check(s.reads >= N && s.games === N + 9, `everything is read again (${s.reads} reads)`);
  } catch (e) { check(false, e.message.split('\n')[0]); }
  await close(); db.close();
  console.log('  start | reads | writes | ms to Today');
  for (const r of table) console.log('  ' + r.join(' | '));
  for (const f of failures) console.log('FAIL ' + f);
  console.log(failures.length ? `lightstart: ${failures.length} failures` : 'lightstart: ok');
  return failures.length;
}
