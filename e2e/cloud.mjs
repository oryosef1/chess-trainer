// A game the cloud job analysed (docs/cloud-analysis.md, tools/cloud/analyze.mjs) while the app is open: the real load path with the fake Firestore of
// e2e/fakefb.mjs. The saved data has none of the month's games when the page loads; Chess.com's month file (mocked, held back) brings two, and
// while it is held the cloud's document for one of them appears in the saved data. The app takes that game as it is: in the list at once, analysed,
// its labels as stored, never queued, no engine made, never saved as pending. The other game (control) is queued and does start the engine.
// Then a reload: the next start loads the cloud's game as an analysed game from the saved data, not queued, not labelled again.
//   node e2e/cloud.mjs      (CT_E2E=cloud for npm run e2e)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { launch, errors } from './helpers.mjs';
import { installFake, dbServer } from './fakefb.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const pad = n => String(n).padStart(2, '0');
const SEED = JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8'));
const USER = 'cloud_e2e';
// a game as Chess.com's month file sends it
function pgnOf(g, { id, end }) {
  const d = new Date(end * 1000), date = `${d.getUTCFullYear()}.${pad(d.getUTCMonth() + 1)}.${pad(d.getUTCDate())}`, res = g.result === 'win' ? '1-0' : g.result === 'loss' ? '0-1' : '1/2-1/2';
  const moves = g.san.map((s, i) => (i % 2 ? '' : `${i / 2 + 1}. `) + s).join(' ');
  return `[Event "Live Chess"]\n[Site "Chess.com"]\n[Date "${date}"]\n[White "${USER}"]\n[Black "${g.opp}"]\n[Result "${res}"]\n[WhiteElo "1500"]\n[BlackElo "1500"]\n[TimeControl "600"]\n[EndDate "${date}"]\n[EndTime "${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}"]\n[Link "https://www.chess.com/game/live/${id}"]\n\n${moves} ${res}\n`;
}
const ready = page => page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0 && !document.querySelector('#view .skel'), null, { timeout: 90000 });

async function cloudMain({ url, browser }) {
  const failures = [], check = (c, m) => { if (!c) failures.push(m); return c; };
  const short = SEED.filter(g => g.color === 'w' && g.san.length >= 20 && g.san.length <= 40 && g.deep && g.lab && g.cls);
  const [A, B] = short, now = Math.round(Date.now() / 1000);
  // what the cloud job writes: the game, analysed (its threat searches are the app's, later)
  const doc = { ...A, id: 'c100000001', url: 'https://www.chess.com/game/live/c100000001', end: now - 7200, cloud: 1, v: 1 }; delete doc.thr;
  const ctl = { ...B, id: 'c100000002', url: 'https://www.chess.com/game/live/c100000002', end: now - 3600, opp: 'cloud_e2e_ctl' };
  const known = SEED.slice(0, 3).map(g => ({ ...g, v: 1 }));
  const month = pgnOf(doc, doc) + '\n' + pgnOf(ctl, ctl);
  const db = await dbServer(0, { meta: { v: 1, ccUser: USER, games: 'rapid', cfg: 1, rep: {}, rules: false, xp: { total: 900 }, startedAt: Date.now() - 20 * 864e5, introDone: true }, games: Object.fromEntries(known.map(g => [g.id, g])), reviews: {}, deck: {} });
  const { page, ctx, close } = await launch({ phone: true, lang: 'en', baseURL: url, browser });
  await installFake(ctx);
  let gate = null, asked = 0; const held = new Promise(r => { gate = r; });
  await page.route('https://api.chess.com/**', async r => { asked++; await held; r.fulfill({ status: 200, contentType: 'application/x-chess-pgn', headers: { 'access-control-allow-origin': '*' }, body: month }); });
  await page.addInitScript(() => { window.__workers = []; const W = window.Worker; window.Worker = function (u, o) { window.__workers.push(String(u)); return new W(u, o); }; window.Worker.prototype = W.prototype; window.__cur = new Set(); setInterval(() => { const S = window.__ct && window.__ct.S; if (S && S.sync.cur) window.__cur.add(S.sync.cur.id); }, 20); });
  const errs = errors(page);
  try {
    await page.goto(`${url}/?fsurl=${encodeURIComponent(db.url)}&dev=1#today`, { waitUntil: 'commit' });
    await ready(page);
    for (let i = 0; i < 100 && !asked; i++) await sleep(100);
    check(asked >= 1, 'the app asked Chess.com for the month');
    check(await page.evaluate(id => !__ct.S.byId[id], doc.id), 'the page loaded without the cloud game');
    db.data.games[doc.id] = doc; // the cloud job writes it now, while the app is open
    gate(); // Chess.com answers
    await page.waitForFunction(id => window.__ct && window.__ct.S.byId[id], doc.id, { timeout: 60000 }); // the first fetch has brought it in
    const st = await page.evaluate(id => { const S = __ct.S, g = S.byId[id]; return { have: !!g, full: !!g && g.ev.length === g.san.length + 1, pend: !!(g && g.pending), imported: S.imported.has(id), listed: S.games.some(x => x.id === id), queue: S.queue.map(x => x.id),
      lab: S.labels[id] && !S.labels[id].lazy ? S.labels[id].best : null, cls: !!S.cls[id], cloud: g && g.cloud, calls: window.__fsCalls.filter(c => c.includes('/games/' + id)), cur: [...window.__cur] }; }, doc.id);
    check(st.have && st.full && !st.pend && st.imported && st.listed, 'the cloud game is in the list, analysed: ' + JSON.stringify(st));
    check(st.lab === doc.lab.best && st.cls, 'its stored labels and classification are used: ' + st.lab + ' vs ' + doc.lab.best);
    check(st.cloud === 1, 'its own fields stay on it');
    check(!st.queue.includes(doc.id) && !st.cur.includes(doc.id), 'it is never queued or analysed: ' + JSON.stringify({ queue: st.queue, cur: st.cur }));
    check(!st.calls.some(c => c.startsWith('set ')), 'it is never saved by the app (not as pending, not again): ' + JSON.stringify(st.calls));
    // the control: the month's other game is queued and does start the engine
    const ok = await page.waitForFunction(id => { const g = __ct.S.sync.cur || __ct.S.queue[0]; return g && g.id === id && g.ev.length >= 2; }, ctl.id, { timeout: 60000 }).then(() => true).catch(() => false);
    check(ok, 'the other game (control) is analysed here');
    const w = await page.evaluate(() => window.__workers.length);
    check(w >= 1, 'and it is the one that made the engine: ' + w);
    // the Games list shows it
    await page.evaluate(() => { location.hash = 'games'; }); await sleep(900);
    check(await page.evaluate(o => document.body.innerText.includes(o), doc.opp), 'the Games list shows the cloud game against ' + doc.opp);
    // a reload: the saved data loads it as an analysed game, not queued, not labelled again
    await page.evaluate(() => { window.__fsCalls.length = 0; });
    await page.reload({ waitUntil: 'commit' }); await ready(page);
    await page.waitForFunction(id => window.__ct && window.__ct.S.byId[id], doc.id, { timeout: 60000 });
    await sleep(1500);
    const st2 = await page.evaluate(id => { const S = __ct.S, g = S.byId[id]; return { have: !!g && g.ev.length === g.san.length + 1 && !g.pending, queue: S.queue.map(x => x.id), lazy: !!(S.labels[id] && S.labels[id].lazy), cur: [...window.__cur], saved: window.__fsCalls.filter(c => c === 'set users/u1/data/app/games/' + id) }; }, doc.id);
    check(st2.have && !st2.queue.includes(doc.id) && !st2.lazy && !st2.cur.includes(doc.id) && !st2.saved.length, 'after a reload it is an analysed game of the list, not queued, not saved again: ' + JSON.stringify(st2));
    check(errs.list.length === 0, 'errors: ' + errs.list.slice(0, 3).join(' | '));
  } catch (e) { failures.push('crashed: ' + e.message.split('\n')[0]); }
  gate();
  await close(); db.close();
  for (const f of failures) console.log('FAIL ' + f);
  if (!failures.length) console.log('cloud: all checks passed');
  return failures.length;
}


// A phone never undoes a cloud-finished game: it saves X part way while offline, the cloud finishes X, the phone comes online. The checkpoint was kept
// on the phone and is written by a transaction that reads first: X stays finished and the phone takes it (js/store.js putPending; before, the queued
// write replaced the finished document with a pending one).
async function cloudOffline({ url, browser }) {
  const failures = [], check = (c, m) => { if (!c) failures.push(m); return c; };
  const short = SEED.filter(g => g.color === 'w' && g.san.length >= 20 && g.san.length <= 60 && g.deep && g.lab && g.cls);
  const X = short[2], now = Math.round(Date.now() / 1000);
  const fin = { ...X, id: 'c100000003', url: 'https://www.chess.com/game/live/c100000003', end: now - 3600, cloud: 1, v: 1 }; delete fin.thr;
  const known = SEED.slice(0, 3).map(g => ({ ...g, v: 1 }));
  const db = await dbServer(0, { meta: { v: 1, ccUser: USER, games: 'rapid', cfg: 1, rep: {}, rules: false, xp: { total: 900 }, startedAt: Date.now() - 20 * 864e5, introDone: true }, games: Object.fromEntries(known.map(g => [g.id, g])), reviews: {}, deck: {} });
  const { page, ctx, close } = await launch({ phone: true, lang: 'en', baseURL: url, browser });
  await installFake(ctx);
  let gate = null, asked = 0; const held = new Promise(r => { gate = r; });
  await page.route('https://api.chess.com/**', async r => { asked++; await held; r.fulfill({ status: 200, contentType: 'application/x-chess-pgn', headers: { 'access-control-allow-origin': '*' }, body: pgnOf(fin, fin) }); });
  const errs = errors(page);
  try {
    await page.goto(`${url}/?fsurl=${encodeURIComponent(db.url)}&dev=1#today`, { waitUntil: 'commit' });
    await ready(page);
    for (let i = 0; i < 100 && !asked; i++) await sleep(100);
    check(asked >= 1, 'offline: the app asked Chess.com for the month');
    await page.evaluate(() => { window.__fsOffline = true; window.__fsCalls.length = 0; }); // the phone loses the network (Chess.com's answer still comes, from the mock)
    gate();
    await page.waitForFunction(id => window.__ct && window.__ct.store.deferredCount() >= 1 && window.__ct.S.queue.some(g => g.id === id), fin.id, { timeout: 60000 });
    check(!db.data.games[fin.id], 'offline: the cloud has not finished it yet');
    db.data.games[fin.id] = fin; // the cloud job finishes the game while the phone is away
    await page.evaluate(() => { window.__fsOffline = false; window.dispatchEvent(new Event('online')); });
    await page.waitForFunction(() => window.__ct.store.deferredCount() === 0, null, { timeout: 30000 });
    await page.waitForFunction(id => window.__ct.S.byId[id], fin.id, { timeout: 60000 }); // the phone takes the finished copy
    await sleep(1500);
    const st = await page.evaluate(id => { const g = __ct.S.byId[id]; return { full: !!g && !g.pending && g.ev.length === g.san.length + 1, cloud: g && g.cloud, queue: __ct.S.queue.map(x => x.id), sets: window.__fsCalls.filter(c => c.startsWith('set ') && c.includes('/games/' + id)) }; }, fin.id);
    check(db.data.games[fin.id] && db.data.games[fin.id].cloud === 1 && !db.data.games[fin.id].pending && db.data.games[fin.id].ev.length === fin.ev.length, 'offline: the cloud-finished game is still finished in the database after the phone came online');
    check(!st.sets.length, 'offline: the phone wrote nothing over it: ' + JSON.stringify(st.sets));
    check(st.full && st.cloud === 1 && !st.queue.includes(fin.id), 'offline: the phone has the finished game, not queued: ' + JSON.stringify(st));
    check(errs.list.length === 0, 'offline: errors: ' + errs.list.slice(0, 3).join(' | '));
  } catch (e) { failures.push('offline: crashed: ' + e.message.split('\n')[0]); }
  gate();
  await close(); db.close();
  return failures;
}

// A big first import: the month's games are looked up in the saved data with queries of 30 ids, never one read a game (takeStored). The cloud's
// copy of one of them is taken from the batch. Then "delete everything" also deletes what the cloud job keeps beside the profile (cloud-app).
async function cloudBatch({ url, browser }) {
  const failures = [], check = (c, m) => { if (!c) failures.push(m); return c; };
  const short = SEED.filter(g => g.color === 'w' && g.san.length >= 20 && g.san.length <= 40 && g.deep && g.lab && g.cls);
  const T = short[0], now = Math.round(Date.now() / 1000), N = 65;
  const mk = i => ({ ...T, id: 'c2000' + String(i).padStart(5, '0'), end: now - 3600 - i * 7200 });
  const all = Array.from({ length: N }, (_, i) => mk(i)).map(g => ({ ...g, url: 'https://www.chess.com/game/live/' + g.id }));
  const fin = { ...all[40], cloud: 1, v: 1 }; delete fin.thr;
  const known = SEED.slice(0, 3).map(g => ({ ...g, v: 1 }));
  const db = await dbServer(0, { meta: { v: 1, ccUser: USER, games: 'rapid', cfg: 1, rep: {}, rules: false, xp: { total: 900 }, startedAt: Date.now() - 20 * 864e5, introDone: true }, games: { ...Object.fromEntries(known.map(g => [g.id, g])), [fin.id]: fin }, reviews: {}, deck: {}, 'cloud-app': { v: 1, ids: [], at: 1 } });
  const { page, ctx, close } = await launch({ phone: true, lang: 'en', baseURL: url, browser });
  await installFake(ctx);
  await page.route('https://api.chess.com/**', r => r.fulfill({ status: 200, contentType: 'application/x-chess-pgn', headers: { 'access-control-allow-origin': '*' }, body: all.map(g => pgnOf(g, g)).join('\n') }));
  const errs = errors(page);
  try {
    await page.goto(`${url}/?fsurl=${encodeURIComponent(db.url)}&dev=1#today`, { waitUntil: 'commit' });
    await ready(page);
    await page.waitForFunction(() => window.__ct && window.__ct.S.queue.length > 10, null, { timeout: 60000 });
    const r = await page.evaluate(id => ({ calls: window.__fsCalls.slice(), have: !!__ct.S.byId[id], queued: __ct.S.queue.some(g => g.id === id) }), fin.id);
    const gets = r.calls.filter(c => c.startsWith('get ') && c.includes('/games/c2000')), batches = r.calls.filter(c => c.includes(' in '));
    check(!gets.length, 'batch: no read of one game at a time: ' + gets.length);
    check(batches.length === Math.ceil((N - 0) / 30) || batches.length === Math.ceil((N - 1) / 30), 'batch: the games are looked up in queries of 30: ' + JSON.stringify(batches));
    check(r.have && !r.queued, 'batch: the cloud-finished game among them is taken, not queued: ' + JSON.stringify({ have: r.have, queued: r.queued }));
    const n = await page.evaluate(() => __ct.store.eraseProfile());
    check(n.cloud === 1 && !db.data['cloud-app'], 'delete: the cloud job\'s document goes with the profile: ' + JSON.stringify(n) + ' ' + JSON.stringify(Object.keys(db.data)));
    check(errs.list.length === 0, 'batch: errors: ' + errs.list.slice(0, 3).join(' | '));
  } catch (e) { failures.push('batch: crashed: ' + e.message.split('\n')[0]); }
  await close(); db.close();
  return failures;
}

export async function cloud(a) {
  const n = await cloudMain(a);
  const more = [...await cloudOffline(a), ...await cloudBatch(a)];
  for (const f of more) console.log('FAIL ' + f);
  if (!more.length) console.log('cloud: offline and batch checks passed');
  return n + more.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await cloud({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
