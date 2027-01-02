// The second profile's seed takes over (data/games-seed-bi-p.json, js/app.js loadSeed): its profile loads the seed, Chess.com is mocked by request interception
// with five of his real recent games (tests/fixtures/bini-dec-games.pgn, as Chess.com sends them), and the app's own import finds every one of them
// already analysed: nothing is queued and no engine worker is ever made. A game that is not in the seed (the control) is queued and does start the
// engine. Then through the Import screen, in English and Hebrew: "All 5 games are already in your games."
//
// And the games a device queued before the seed had them (queueCase, the real load path with the fake Firestore of e2e/fakefb.mjs): his saved data
// holds five seed games as unanalysed pending games (one with a note of his own) and one game that is not in the seed. The app loads with the
// seed arriving late and the app "coming back to the front" all the while (a sync then used to start on the queue): the five leave the queue
// analysed (no engine run, no save of them as pending, their pending copies deleted, the one with a note kept as a finished game), the
// other stays queued, Chess.com's month with the five finds nothing new, and the next start does not queue them again.
//   node e2e/seed.mjs      (CT_E2E=seed for npm run e2e)
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, loadBackup, errors } from './helpers.mjs';
import { installFake, dbServer } from './fakefb.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const PGN = readFileSync(new URL('../tests/fixtures/bini-dec-games.pgn', import.meta.url), 'utf8');
const LINKS = [...PGN.matchAll(/\[Link "[^"]*\/([^"/]+)"\]/g)].map(m => m[1]);
const go = async (page, h, wait = 900) => { await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(wait); };

// (the fixture is one month of games: the other month the app asks for in a month's first 3 days, js/sync.js monthUrls, has none)
const thisMonth = r => r.request().url().includes(`/games/${new Date().getFullYear()}/${String(new Date().getMonth() + 1).padStart(2, '0')}/pgn`);
const SEED = JSON.parse(readFileSync(new URL('../data/games-seed-bi-p.json', import.meta.url), 'utf8'));
const ready = page => page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0 && !document.querySelector('#view .skel'), null, { timeout: 90000 });
// a game as the import leaves it in the queue: its moves, no analysis (`part`: the evaluations of its first plies, a game cut short)
const queued = (g, part = 0) => { const { id, url, end, tc, color, result, opp, myElo, oppElo, eco, term, site, san, uci, clk, engine, nodes } = g; return { id, url, end, tc, color, result, opp, myElo, oppElo, eco, term, ...(site ? { site } : {}), san, uci, clk, ev: g.ev.slice(0, part), engine, nodes, pending: true, v: 1 }; };
export async function queueCase({ url, browser, lang }) {
  const failures = [], check = (c, m) => { if (!c) failures.push(`${lang}: ${m}`); return c; };
  // five seed games are saved as queued: four of Chess.com's month (the fifth of the month, five[2], was never queued: the month brings it in) and an older one
  const five = LINKS.map(i => SEED.find(g => g.id === i)), old = SEED[100], qs = [five[0], five[1], five[3], five[4], old], ids = qs.map(g => g.id);
  const control = { ...queued(five[0]), id: '00000000-aaaa-11f1-bbbb-000000000009', opp: 'seed_e2e_opp', end: five[0].end + 300, url: five[0].url.replace(/[^/]+$/, '00000000-aaaa-11f1-bbbb-000000000009') };
  const mine = { ...queued(five[4]), tag: 'kept' }; // (a field of his own on a queued copy)
  const games = {}; qs.forEach((g, i) => { games[g.id] = g === five[4] ? mine : queued(g, i === 1 ? 12 : 0); }); games[control.id] = control;
  const db = await dbServer(0, { meta: { v: 1, ccUser: 'bi-p', xp: { total: 900 }, startedAt: Date.now() - 20 * 864e5, introDone: true }, games, reviews: {}, deck: {} });
  const { page, ctx, close } = await launch({ phone: true, lang, baseURL: url, browser });
  await installFake(ctx);
  let asked = 0;
  await page.route('https://api.chess.com/**', r => { asked++; r.fulfill({ status: 200, contentType: 'application/x-chess-pgn', headers: { 'access-control-allow-origin': '*' }, body: thisMonth(r) ? PGN : '' }); });
  await page.route('**/data/games-seed-bi-p.json', async r => { await sleep(2500); r.continue(); }); // the seed arrives late
  await page.addInitScript(ids => { // what the engine and the queue did, from the first moment: the app "comes back to the front" every 20 ms while it loads
    window.__workers = []; const W = window.Worker; window.Worker = function (u, o) { window.__workers.push(String(u)); return new W(u, o); }; window.Worker.prototype = W.prototype;
    window.__cur = new Set(); window.__inQueue = new Set();
    setInterval(() => { document.dispatchEvent(new Event('visibilitychange')); const S = window.__ct && window.__ct.S; if (!S) return; if (S.sync.cur) window.__cur.add(S.sync.cur.id); for (const g of S.queue) if (ids.includes(g.id)) window.__inQueue.add(g.id); }, 20);
  }, ids);
  const errs = errors(page);
  try {
    await page.goto(`${url}/?fsurl=${encodeURIComponent(db.url)}&dev=1#today`, { waitUntil: 'commit' });
    await ready(page);
    await page.waitForFunction(() => window.__ct && window.__ct.S.roast.sync, null, { timeout: 60000 }); // the first fetch of the month is done
    const st = await page.evaluate(ids => { const S = __ct.S; return { queue: S.queue.map(g => g.id), cur: S.sync.cur && S.sync.cur.id, have: ids.map(i => !!S.byId[i] && S.byId[i].ev.length === S.byId[i].san.length + 1), pend: ids.map(i => !!(S.byId[i] || {}).pending), games: S.games.length, seed: S.seedCount, calls: window.__fsCalls.slice(), cur2: [...window.__cur], inq: [...window.__inQueue] }; }, [...ids, five[2].id]);
    check(st.seed >= 580 && st.games >= st.seed, 'the seed is in: ' + JSON.stringify({ seed: st.seed, games: st.games }));
    check(st.have.every(Boolean) && st.pend.every(x => !x), 'the five queued and the fifth game of the month are analysed games of the list: ' + JSON.stringify(st.have));
    check(!st.queue.some(i => [...ids, five[2].id].includes(i)) && !st.cur2.some(i => [...ids, five[2].id].includes(i)), 'none of the six is in the queue or was analysed: ' + JSON.stringify({ queue: st.queue, cur: st.cur2 }));
    check(st.queue.includes(control.id), 'the game that is not in the seed is still queued: ' + JSON.stringify(st.queue));
    check(st.queue.length === 1, 'and it is the only one: ' + JSON.stringify(st.queue));
    check(!st.calls.some(c => [...ids, five[2].id].some(i => c === 'set users/u1/data/app/games/' + i && i !== mine.id)), 'none of the five was saved as pending again: ' + JSON.stringify(st.calls.filter(c => /games\//.test(c)).slice(0, 8)));
    check(asked >= 1, 'Chess.com was asked for the month: ' + asked);
    // the engine ran for the control alone (it starts on the queue) and its analysis is the only one in progress
    check(st.cur2.every(i => i === control.id), 'only the other game was analysed: ' + JSON.stringify(st.cur2));
    // the Import screen says the month's five are in
    await go(page, 'import', 900); await page.click('#fetchcc'); await sleep(1500);
    const msg = await page.evaluate(() => document.querySelector('#prog')?.innerText || '');
    check(lang === 'he' ? /כל \d+ המשחקים כבר נמצאים במשחקים שלך/.test(msg) : new RegExp(`All ${LINKS.length} games are already in your games`).test(msg), 'the Import screen says they are in: ' + JSON.stringify(msg));
    check(errs.list.length === 0, 'errors: ' + errs.list.slice(0, 3).join(' | '));
    // what the saved data holds now: the four lose their pending copies, the one with a note is a finished game with it, the other is still waiting
    await sleep(800);
    const left = Object.keys(db.data.games);
    check(ids.filter(i => i !== mine.id).every(i => !left.includes(i)), 'the pending copies of the four are deleted: ' + JSON.stringify(left));
    const m = db.data.games[mine.id];
    check(m && !m.pending && m.tag === 'kept' && m.ev.length === m.san.length + 1, 'the one with his note is kept, finished: ' + JSON.stringify(m && { pending: m.pending, tag: m.tag, ev: m.ev && m.ev.length }));
    check(db.data.games[control.id] && db.data.games[control.id].pending, 'the other game is still a pending game in the saved data');
    // the next start: nothing of the five is queued again
    await page.reload({ waitUntil: 'commit' }); await ready(page);
    await page.waitForFunction(() => window.__ct && window.__ct.S.roast.sync && window.__ct.S.seedCount, null, { timeout: 60000 }); // (this device has read its profile before: the first screen does not wait for the late seed, which comes in after it)
    const st2 = await page.evaluate(ids => ({ queue: __ct.S.queue.map(g => g.id), cur: [...window.__cur], have: ids.filter(i => __ct.S.byId[i]).length }), ids);
    check(!st2.queue.some(i => ids.includes(i)) && !st2.cur.some(i => ids.includes(i)) && st2.have === ids.length, 'the next start does not queue them again: ' + JSON.stringify(st2));
  } catch (e) { failures.push(`${lang}: crashed: ` + e.message.split('\n')[0]); }
  await close(); db.close();
  return failures;
}
export async function seed({ url, browser }) {
  const failures = [], rows = [];
  const check = (cond, msg) => { if (!cond) failures.push(msg); return cond; };
  const file = join(mkdtempSync(join(tmpdir(), 'ct-seed-')), 'bini-only.json');
  writeFileSync(file, JSON.stringify({ exported: Date.now(), meta: { ccUser: 'bi-p' }, reviews: {}, deck: {}, games: [] }));
  // the control: his newest game again under another Chess.com id, against another opponent of another rating, five minutes later (a game that is not in any
  // seed; the seed names no opponent, so the same moves within the hour against the same rating would be the same game: js/sync.js sameGame)
  const first = PGN.split(/\n(?=\[Event )/)[0];
  const newGame = first.replace(/\[Link "([^"]*)\/[^"/]+"\]/, '[Link "$1/00000000-aaaa-11f1-bbbb-000000000001"]').replace(/\[Black "[^"]*"\]/, '[Black "seed_e2e_opp"]').replace(/\[White "[^"]*"\]/, '[White "bi-p"]').replace(/\[BlackElo "(\d+)"\]/, (m, e) => `[BlackElo "${+e + 40}"]`).replace(/\[EndTime "(\d+):(\d+):/, (m, h, mi) => `[EndTime "${h}:${String((+mi + 5) % 60).padStart(2, '0')}:`);
  for (const lang of ['en', 'he']) {
    const { page, close } = await launch({ phone: true, lang, baseURL: url, browser });
    const errs = errors(page), tag = s => `${lang}: ${s}`;
    let month = PGN, asked = 0;
    await page.addInitScript(() => { window.__workers = []; const W = window.Worker; window.Worker = function (u, o) { window.__workers.push(String(u)); return new W(u, o); }; window.Worker.prototype = W.prototype; });
    await page.route('https://api.chess.com/**', r => { asked++; r.fulfill({ status: 200, contentType: 'application/x-chess-pgn', headers: { 'access-control-allow-origin': '*' }, body: thisMonth(r) ? month : '' }); });
    try {
      await page.goto(`${url}/?dev#today`); // (no ?sync: the app opens with the owner's seed in this memory mode, and a month of the second player's games would be new to it. A real start loads its own seed first, then asks Chess.com)
      await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 });
      await sleep(600); await loadBackup(page, file);
      // (in dev memory mode the app opens with the owner's seed: the profile's own seed takes its place, as a first start of that profile does)
      const info = await page.evaluate(async () => {
        const S = __ct.S; S.games = []; S.byId = {}; S.byRid = {}; S.cls = {}; S.labels = {}; S.labm = {}; S.skf = {}; S.imported = new Set(); S.queue = []; S.seedCount = 0;
        await __ct.loadSeed(); window.__workers.length = 0;
        return { user: S.meta.ccUser, n: S.games.length, seed: S.seedCount, newest: Math.max(...S.games.map(g => g.end)) };
      });
      check(info.user === 'bi-p' && info.n >= 580 && info.n === info.seed, tag("the second profile has its seed: " + JSON.stringify(info)));
      check(info.newest >= Date.parse('2026-12-18T12:00:00Z') / 1000, tag('the seed reaches the 18th'));
      // 1. the background sync asks for the month: all five games are in the list already, nothing is queued
      const n1 = await page.evaluate(() => __ct.fetchNew({ force: true }));
      const st = await page.evaluate(ids => ({ queue: __ct.S.queue.length, have: ids.filter(i => __ct.S.byId[i] && __ct.S.byId[i].ev.length === __ct.S.byId[i].san.length + 1).length, deep: ids.filter(i => __ct.S.byId[i].deep || __ct.S.byId[i].ev.some(e => e && e.d)).length, games: __ct.S.games.length, pend: __ct.S.sync.cur && __ct.S.sync.cur.id, w: __ct.engineWaiting() }), LINKS);
      check(asked >= 1 && n1 === 0 && st.queue === 0 && st.pend == null, tag('the sync finds nothing new: ' + JSON.stringify({ asked, n1, ...st })));
      check(st.have === LINKS.length && st.games === info.n, tag('the five games are the seed games, analysed to the end, and none was added: ' + JSON.stringify(st)));
      check(st.deep >= 3, tag('the newest ones are deep-checked already: ' + st.deep));
      // 2. the Import screen: "Check for new games"
      await go(page, 'import', 900); await page.click('#fetchcc'); await sleep(1500);
      const msg = await page.evaluate(() => document.querySelector('#prog')?.innerText || '');
      check(lang === 'he' ? /כל \d+ המשחקים כבר נמצאים במשחקים שלך/.test(msg) : new RegExp(`All ${LINKS.length} games are already in your games`).test(msg), tag('the Import screen says they are in: ' + JSON.stringify(msg)));
      // no engine was started for any of it
      const ws = await page.evaluate(() => window.__workers.slice());
      check(ws.length === 0, tag('no engine worker was made: ' + JSON.stringify(ws)));
      // 3. the control: a game that is not in the seed is queued and does start the engine
      month = PGN + '\n\n' + newGame;
      const n2 = await page.evaluate(() => __ct.fetchNew({ force: true }));
      const ran = await page.waitForFunction(() => { const g = __ct.S.sync.cur || __ct.S.queue[0]; return g && g.ev.length >= 2; }, null, { timeout: 40000 }).then(() => true).catch(() => false);
      const c = await page.evaluate(() => ({ queue: __ct.S.queue.length, cur: !!__ct.S.sync.cur, w: window.__workers.length }));
      check(n2 === 1 && (c.queue === 1 || c.cur) && ran, tag('a game that is not in the seed is analysed here (control): ' + JSON.stringify({ n2, ran, ...c })));
      check(errs.list.length === 0, tag('errors: ' + errs.list.slice(0, 3).join(' | ')));
      rows.push({ variant: lang, seed: info.n, asked, control: c.w });
    } catch (e) { failures.push(tag('crashed: ' + e.message.split('\n')[0])); }
    await close();
    failures.push(...await queueCase({ url, browser, lang }));
  }
  console.table(rows);
  for (const f of failures) console.log('FAIL ' + f);
  if (!failures.length) console.log('seed: all checks passed');
  return failures.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await seed({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
