// The start on a bad mobile link (a phone on a mobile link stuck on "loading saved games", 2026-12-21). The real load path (db mode, the fake Firestore of
// e2e/fakefb.mjs with its local copy on: ?fscache=1), and the link made bad where the fake's traffic goes: its requests (the test's db server, the seed
// and the other data files) go through ONE shared slow link (400 kbit/s, 400 ms round trip), a lossy one (150 kbit/s, 800 ms, every other request dropped)
// or a stall (the requests hang). The app's own code is not slowed: a returning phone has it in its cache.
// Rule: a returning device (one that read its profile once) draws Today from what it kept within 3 s, whatever the network; the network sync goes on
// in the background ("Syncing…") and merges when it comes; and a stalled link that comes back brings in what another device saved meanwhile.
// A fresh device (nothing kept) on the slow link shows how far the download is and, after 8 s, the way out (Open offline); with nothing to open it
// says so and trains without saving.
//   node e2e/slownet.mjs      (CT_E2E=slownet for npm run e2e)
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { launch } from './helpers.mjs';
import { installFake, dbServer } from './fakefb.mjs';
import { serve } from './serve.mjs';
import { gzipSync } from 'node:zlib';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const drawn = page => page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0 && !document.querySelector('#view .skel'), null, { timeout: 120000 });
// the data the page asks for outside the app's code, and the one shared link they cross
const DATA = [/\/data\/[^/]+\.json$/];
function link(ctx, db, { kbit = 400, rtt = 400, drop = 0, stall = false, all = false, gzip = false }) {
  const st = { free: 0, n: 0, held: [], stall, kbit, rtt, drop, bytes: 0, due: 0 }; let up; st.up = new Promise(res => { up = res; });
  const go = async route => {
    const u = route.request().url();
    if (!all && !u.startsWith(db.url) && !DATA.some(r => r.test(u))) return route.fallback();
    if (st.stall && u.startsWith(db.url)) return new Promise(res => st.held.push(() => { res(); go(route).catch(() => {}); })); // (held until the stall is lifted)
    if (st.drop && u.startsWith(db.url) && ++st.n % st.drop === 0) { await sleep(st.rtt); return route.abort('connectionreset'); }
    let r; try { r = await route.fetch(); } catch (e) { return route.abort().catch(() => {}); }
    let body; try { body = await r.body(); } catch (e) { return route.abort().catch(() => {}); } const now = Date.now();
    const size = gzip && /javascript|json|css|html|svg/.test(r.headers()['content-type'] || '') ? gzipSync(body).length : body.length; // (the host sends text compressed)
    st.free = Math.max(st.free, now) + (size / (st.kbit * 125)) * 1000; st.bytes += size; // (kbit/s -> bytes/ms: 125 per kbit)
    const due = st.free + st.rtt; st.due = Math.max(st.due, due);
    await Promise.race([sleep(due - now), st.up]); // (a link that comes back good brings what it had begun at once: puzzles.json alone is 225 s at 150 kbit/s, and everything asked after it waits behind it)
    await route.fulfill({ response: r, body }).catch(() => {});
  };
  ctx.route('**/*', go);
  return { st, good: () => { const left = Math.max(0, st.due - Date.now()); Object.assign(st, { kbit: 4000, rtt: 50, drop: 0, free: 0, due: 0 }); up(); st.up = new Promise(() => {}); return left; }, lift: () => { st.stall = false; for (const f of st.held.splice(0)) f(); } };
}
const S = page => page.evaluate(() => { const s = window.__ct && window.__ct.S; return s ? { games: s.games.length, review: !!s.reviews['rv-new'], xp: (s.meta.xp || {}).total, seed: s.seedCount, syncing: !!s.syncing } : null; });
const note = page => page.evaluate(() => ({ boot: document.getElementById('bootnote')?.textContent || '', stuck: !!document.getElementById('stuckcard'), card: document.getElementById('stuckcard')?.textContent || '', sync: document.getElementById('syncstate')?.textContent || '' }));
const QS = (db, extra = '') => `/?fsurl=${encodeURIComponent(db.url)}&fscache=1&dev=1${extra}#today`;


// ---- progress on two devices must both reach the database (a start from a stale copy, an offline session closed and reopened) ----
const T0 = Date.now() - 5 * 864e5;
const card = (last, reps, extra = {}) => ({ S: 3, D: 5, due: '2026-12-25', reps, lapses: 0, learnedAt: T0, last, ...extra });
const cardsDoc = (K, map) => ({ id: 'cards-' + K, kind: 'cards', tree: K, v: 1, __json: JSON.stringify({ id: 'cards-' + K, kind: 'cards', tree: K, cards: map }) });
const item = (id, last, reps) => ({ id, kind: 'tst', due: '2026-12-25', step: reps, reps, lapses: 0, last, v: 1 });
const stored = (db, K) => JSON.parse(db.data.deck['cards-' + K].__json).cards;
const poll = async (f, ms = 60000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await sleep(300); } return false; };
// the first start, on a good link: the device keeps a copy that holds two cards maps' worth of progress (cards c1..c3, deck items d1)
async function firstStart(ctx, url, db) {
  const page = await ctx.newPage();
  await page.goto(`${url}${QS(db)}`, { waitUntil: 'commit' }); await drawn(page);
  const K = await page.evaluate(() => Object.keys(window.__ct.TREES)[0]);
  await page.evaluate(async ([K, T0]) => {
    const mk = (last, reps) => ({ S: 3, D: 5, due: '2026-12-25', reps, lapses: 0, learnedAt: T0, last });
    const { S, store } = window.__ct, m = { c1: mk(T0 + 1000, 1), c2: mk(T0 + 2000, 1), c3: mk(T0 + 3000, 1) };
    S.cards[K] = m; await store.putCards(K, m);
    const d1 = { id: 't-d1', kind: 'tst', due: '2026-12-25', step: 1, reps: 1, lapses: 0, last: T0 + 5000 };
    S.deck['t-d1'] = d1; await store.put('deck', 't-d1', d1);
    S.meta.xp = { ...(S.meta.xp || {}), total: 900 }; S.meta.converted = ['a']; await store.saveMeta(S.meta);
  }, [K, T0]);
  await poll(async () => db.data.deck['cards-' + K] && db.data.deck['t-d1'] && (db.data.meta.converted || []).includes('a'), 20000);
  await sleep(1500); await page.close();
  return K;
}
// what the other device saved meanwhile: card c1 reviewed later, a new card c4, deck item d1 graded later, settings: more xp, a day logged, a converted position
function otherDevice(db, K) {
  db.data.deck['cards-' + K] = cardsDoc(K, { ...stored(db, K), c1: card(T0 + 9000, 2), c4: card(T0 + 4000, 0) });
  db.data.deck['t-d1'] = item('t-d1', T0 + 9500, 3);
  db.data.meta = { ...db.data.meta, xp: { ...(db.data.meta.xp || {}), total: 1500 }, hist: { ...(db.data.meta.hist || {}), '2026-12-01': { newPos: 5 } }, converted: ['a', 'x'] };
}
// the person's own progress on the stale start: card c2 graded, a new deck item d2, more xp and a converted position
const ownProgress = (page, K) => page.evaluate(async ([K, T0]) => {
  const { S, CD, store } = window.__ct, m = S.cards[K];
  m.c2 = CD.review(m.c2, 3, { today: CD.localDate(), now: Date.now(), id: 'c2' }); await store.putCards(K, m);
  const d2 = { id: 't-d2', kind: 'tst', due: '2026-12-25', step: 1, reps: 1, lapses: 0, last: Date.now() }; S.deck['t-d2'] = d2; await store.put('deck', 't-d2', d2);
  S.meta.xp = { ...S.meta.xp, total: S.meta.xp.total + 10 }; S.meta.converted = [...(S.meta.converted || []), 'y']; await store.saveMeta(S.meta);
}, [K, T0]);
function checkBoth(check, db, K, tag) {
  const c = stored(db, K), m = db.data.meta, d1 = db.data.deck['t-d1'], d2 = db.data.deck['t-d2'];
  check(c.c1 && c.c1.last === T0 + 9000 && c.c1.reps === 2, `${tag}: card c1, reviewed later on the other device, is kept (${JSON.stringify(c.c1)})`);
  check(c.c4, `${tag}: card c4, new on the other device, is kept`);
  check(c.c2 && c.c2.last > T0 + 2000 && c.c2.reps === 2, `${tag}: card c2, graded here, is kept (${JSON.stringify(c.c2)})`);
  check(c.c3, `${tag}: card c3 is kept`);
  check(d1 && d1.last === T0 + 9500, `${tag}: deck item d1, graded later on the other device, is not overwritten (${JSON.stringify(d1)})`);
  check(d2 && d2.reps === 1, `${tag}: deck item d2, new here, is saved`);
  check(m.xp && m.xp.total === 1510, `${tag}: xp is both devices' (900 + 10 + 600): ${JSON.stringify(m.xp)}`);
  check(m.hist && m.hist['2026-12-01'], `${tag}: the day the other device logged is kept`);
  check([...(m.converted || [])].sort().join() === 'a,x,y', `${tag}: converted positions of both: ${JSON.stringify(m.converted)}`);
}
// ---- what a returning device reads from the server: the settings alone, when nothing was saved elsewhere (every page of a collection makes the real SDK
// go through its whole local copy: seconds of a frozen screen on a phone, 2026-12-24) ----
async function readsLittle({ url, browser, check }) {
  const db = await dbServer(60);
  const { ctx, close } = await launch({ phone: true, baseURL: url, browser });
  await installFake(ctx);
  const colls = calls => calls.filter(c => /^docs .*\/(games|reviews|deck)$/.test(c)).length;
  const start = async (extra = '', settle = true) => {
    const pg = await ctx.newPage(), t0 = Date.now();
    await pg.goto(`${url}${QS(db, extra)}`, { waitUntil: 'commit' }); await drawn(pg);
    const ms = Date.now() - t0;
    if (settle) { await sleep(1500); await pg.waitForFunction(() => window.__ct.S.syncing !== true, null, { timeout: 30000 }).catch(() => {}); }
    return { pg, ms, calls: await pg.evaluate(() => window.__fsCalls.slice()), s: await S(pg), sync: (await note(pg)).sync };
  };
  const rec = f => ctx.newPage().then(async p => { await p.goto(`${url}/robots.txt`).catch(() => {}); await p.evaluate(f => { const k = Object.keys(localStorage).find(k => k.startsWith('ctFull:')), r = JSON.parse(localStorage.getItem(k)); new Function('r', f)(r); localStorage.setItem(k, JSON.stringify(r)); }, f); await p.close(); });
  const remote = (id, n) => { db.data.deck[id] = item(id, T0 + n, 1); db.data.meta = { ...db.data.meta, deckAt: T0 + n }; }; // (another device saves a deck document: the settings are stamped)
  const has = (pg, id) => pg.evaluate(id => !!window.__ct.S.deck[id], id);
  try {
    const K = await firstStart(ctx, url, db);
    let r = await start();
    check(colls(r.calls) === 0 && r.calls.some(c => /^get .*\/app$/.test(c)), `nothing saved elsewhere: the settings are read and no collection is (${r.calls.join(', ')})`);
    check(r.s.games >= 60 && !r.s.syncing && !r.sync, `nothing saved elsewhere: his games are there and nothing is being synced (${JSON.stringify(r.s)} "${r.sync}")`);
    await ownProgress(r.pg, K);
    check(await poll(async () => { try { return stored(db, K).c2.reps === 2 && !!db.data.deck['t-d2']; } catch (e) { return false; } }, 10000), 'nothing saved elsewhere: progress made then is saved');
    await sleep(500); await r.pg.close();
    r = await start(); check(colls(r.calls) === 0 && await has(r.pg, 't-d2'), `after its own saves: still only the settings are read (${r.calls.join(', ')})`); await r.pg.close();

    remote('t-far1', 20000);
    r = await start(); check(colls(r.calls) >= 3 && await has(r.pg, 't-far1'), `another device saved: everything is read and its item is here (${colls(r.calls)} reads)`);
    { const last = r.calls.map((c, i) => (c.startsWith('cdocs ') ? i : -1)).reduce((a, b) => Math.max(a, b), -1), first = r.calls.findIndex(c => /^docs .*\/(games|reviews|deck)$/.test(c)); check(last >= 0 && first > last, `the device's copy is read before the server's collections are asked for (${last}, ${first})`); }
    await r.pg.close();

    // two devices wrote the settings over each other's stamp: the settings are the ones this device has, the other's card reviews are on the server
    const farCard = (n, reps) => { db.data.deck['cards-' + K] = cardsDoc(K, { ...stored(db, K), c1: card(T0 + n, reps) }); };
    farCard(25000, 5);
    r = await start(); check(await r.pg.evaluate(K => window.__ct.S.cards[K].c1.reps, K) === 5, `a lost stamp: the start sees the other device's card review all the same (${colls(r.calls)} reads)`);
    await r.pg.evaluate(async K => { const { S, CD, store } = window.__ct, m = S.cards[K]; m.c2 = CD.review(m.c2, 3, { today: CD.localDate(), now: Date.now(), id: 'c2' }); await store.putCards(K, m); }, K);
    await sleep(1200); check(stored(db, K).c1.reps === 5 && stored(db, K).c2.reps >= 3, `a lost stamp: a card graded then does not write over it (${JSON.stringify(stored(db, K).c1)})`); await r.pg.close();
    // the same for an app that stayed open and is used again after a while
    r = await start('&fsfresh=1'); farCard(26000, 6);
    await r.pg.evaluate(() => { window.__ct.S.awayMs = 1; }); await sleep(50); await r.pg.evaluate(() => window.dispatchEvent(new Event('pointerdown')));
    check(await poll(() => r.pg.evaluate(K => window.__ct.S.cards[K].c1.reps === 6, K), 8000), 'a lost stamp, the app open all the while: the next tap brings the other device\'s review'); await r.pg.close();

    // an opening learned on the other device alone: this device has no cards of it, and must not start its map from nothing
    const K2 = await (async () => { const q = await start(), k = await q.pg.evaluate(() => Object.keys(window.__ct.TREES).find(k => !Object.keys(window.__ct.S.cards[k] || {}).length)); await q.pg.close(); return k; })();
    check(K2 && !db.data.deck['cards-' + K2], `an opening with no cards anywhere (${K2})`); db.data.deck['cards-' + K2] = cardsDoc(K2, { n1: card(T0 + 27000, 4) });
    r = await start(); check(await r.pg.evaluate(k => ((window.__ct.S.cards[k] || {}).n1 || {}).reps === 4, K2), 'a lost stamp, an opening only the other device learned: its cards are here'); await r.pg.close();

    // a review he stepped through changes the settings' stamp, so the other device looks again
    r = await start(); const at0 = db.data.meta.deckAt || 0; await r.pg.evaluate(() => window.__ct.store.put('reviews', 'rv-t', { id: 'rv-t', seen: [3] }));
    check(await poll(async () => (db.data.meta.deckAt || 0) > at0 && !!db.data.reviews['rv-t'], 5000), 'a saved review stamps the settings'); await sleep(500); await r.pg.close();
    // the other device went on with that review: this one starts from its copy, gets those steps too, and its next save keeps them
    db.data.reviews['rv-t'] = { ...db.data.reviews['rv-t'], seen: [3, 7], sum: true }; db.data.meta = { ...db.data.meta, deckAt: Date.now() + 5 };
    r = await start(); const rvNow = () => r.pg.evaluate(() => JSON.stringify((window.__ct.S.reviews['rv-t'] || {}).seen));
    check(await poll(async () => await rvNow() === '[3,7]', 8000), `a review went on elsewhere: its steps are here (${await rvNow()})`);
    await r.pg.evaluate(() => { const { S, store } = window.__ct, v = S.reviews['rv-t']; v.seen.push(11); return store.put('reviews', 'rv-t', v); });
    await poll(async () => db.data.reviews['rv-t'].seen.includes(11), 5000); const kept = db.data.reviews['rv-t']; check(kept.seen.join() === '3,7,11' && kept.sum === true, `a review went on elsewhere: the next save keeps both (${JSON.stringify(kept)})`); await r.pg.close();

    // settings this device never got to send: read back, they are its own, whatever another device saved meanwhile
    r = await start(); await r.pg.evaluate(() => { const { S, store } = window.__ct; window.__fsOffline = true; S.meta.xp = { ...S.meta.xp, total: S.meta.xp.total + 1 }; store.saveMeta(S.meta); }); await sleep(600); await r.pg.close();
    remote('t-far3', 28000);
    r = await start(); check(colls(r.calls) >= 3 && await has(r.pg, 't-far3'), `unsent settings: the start reads everything (${colls(r.calls)} reads)`); await sleep(800); await r.pg.close();

    // the app is closed after the new settings came and before the rest did: the next start must not take its copy for the server's
    remote('t-far2', 30000);
    const hang = u => u.href.startsWith(db.url) && /\/(games|reviews|deck)\.json/.test(u.pathname), hold = () => new Promise(() => {});
    await ctx.route(hang, hold);
    r = await start('', false); await sleep(2500); check(!(await has(r.pg, 't-far2')), 'closed half way: the rest had not come'); await r.pg.close();
    await ctx.unroute(hang, hold);
    r = await start(); check(colls(r.calls) >= 3 && await has(r.pg, 't-far2'), `closed half way: the next start reads everything (${colls(r.calls)} reads)`); await r.pg.close();

    await rec('r.at -= 8 * 864e5; delete r.seen'); r = await start(); check(colls(r.calls) >= 3, `the last full read is 8 days old: everything is read (${colls(r.calls)} reads)`); await r.pg.close();
    await rec('delete r.r'); r = await start(); check(colls(r.calls) >= 3, `the record of an older version: everything is read (${colls(r.calls)} reads)`); await r.pg.close();

    // a copy that takes long to read is waited for when the network gives nothing
    const lk = link(ctx, db, { stall: true });
    r = await start('&copylat=9000', false); check(r.s.games >= 60 && r.ms < 14000, `a slow copy and no network: the app opens from the copy when it is read (${r.ms} ms, ${JSON.stringify(r.s)})`); lk.lift(); await r.pg.close();
  } catch (e) { check(false, 'reads little: ' + e.message); }
  await close(); db.close();
}
async function copyAndAuth({ url, browser, check }) {
  // C. the device's copy lost documents (Firestore's cache evicts): it is no copy, the start waits for the server like a new device
  {
    const db = await dbServer(60);
    const { ctx, close } = await launch({ phone: true, baseURL: url, browser });
    await installFake(ctx);
    try {
      await firstStart(ctx, url, db);
      const pg0 = await ctx.newPage(); await pg0.goto('about:blank');
      await pg0.goto(`${url}/robots.txt`).catch(() => {}); // (the origin's storage)
      await pg0.evaluate(() => { const c = JSON.parse(localStorage.getItem('fakefs:cache') || '{}'); let n = 0; for (const k of Object.keys(c)) if (/\/games\//.test(k) && n++ < 5) delete c[k]; localStorage.setItem('fakefs:cache', JSON.stringify(c)); });
      await pg0.close();
      const lk = link(ctx, db, { stall: true });
      const pg = await ctx.newPage(); await pg.goto(`${url}${QS(db)}`, { waitUntil: 'commit' });
      await sleep(5000);
      check(await pg.evaluate(() => !!document.querySelector('#view .skel')), 'partial copy: a copy with documents missing is not drawn from (the start waits for the server)');
      lk.st.kbit = 40000; lk.st.rtt = 20; lk.st.free = 0; lk.lift();
      await drawn(pg);
      check((await S(pg)).games >= 60, 'partial copy: with the server back the whole profile loads');
    } catch (e) { check(false, 'partial copy: ' + e.message); }
    await close(); db.close();
  }
  // D. the sign-in check is slow: the real answer fills in the user (same account) or counts as a lost sign-in (another account)
  for (const c of [{ name: 'same account', uid: 'u1' }, { name: 'another account', uid: 'u2' }]) {
    const db = await dbServer(60);
    const { ctx, close } = await launch({ phone: true, baseURL: url, browser });
    await installFake(ctx);
    try {
      await firstStart(ctx, url, db);
      // (a redirect sign-in was started here: no guard on the lookup, the real answer comes after 2.5 s; the start goes on with the kept uid at 1.5 s, and the device copy is read when Auth has answered, as the real SDK does)
      const p0 = await ctx.newPage(); await p0.goto(`${url}/robots.txt`).catch(() => {}); await p0.evaluate(() => localStorage.setItem('ctRedirect', '1')); await p0.close();
      const pg = await ctx.newPage(); await pg.goto(`${url}${QS(db, '&authlat=2500&authuid=' + c.uid)}`, { waitUntil: 'commit' }); await drawn(pg);
      if (c.uid === 'u1') {
        await pg.waitForFunction(() => window.__ct.store.user.email === 'or@example.com' && !window.__ct.store.user.provisional, null, { timeout: 15000 }).catch(() => {});
        const u = await pg.evaluate(() => ({ prov: !!window.__ct.store.user.provisional, email: window.__ct.store.user.email }));
        check(!u.prov && u.email === 'or@example.com', `auth (${c.name}): the real answer fills in the user (${JSON.stringify(u)})`);
      } else {
        await pg.waitForFunction(() => localStorage.getItem('ctUid') !== 'u1', null, { timeout: 20000 }).catch(() => {});
        check(await pg.evaluate(() => localStorage.getItem('ctUid') !== 'u1'), `auth (${c.name}): another uid than the kept one is a lost sign-in (the kept account is forgotten, the page starts again)`);
      }
    } catch (e) { check(false, `auth (${c.name}): ` + e.message); }
    await close(); db.close();
  }
}
async function staleMerge({ url, browser, check }) {
  // A. a stale start (the link hangs), the person grades a card before the server answers, then the server answers
  {
    const db = await dbServer(60);
    const { ctx, close } = await launch({ phone: true, baseURL: url, browser });
    await installFake(ctx);
    try {
      const K = await firstStart(ctx, url, db);
      otherDevice(db, K);
      const lk = link(ctx, db, { stall: true });
      const pg = await ctx.newPage(); await pg.goto(`${url}${QS(db)}`, { waitUntil: 'commit' }); await drawn(pg);
      await pg.evaluate(() => { window.__d1 = window.__ct.S.deck['t-d1']; window.__c = window.__ct.S.cards; }); // (what an open session holds)
      await ownProgress(pg, K); await sleep(16500); // (past the old 15 s timer: the held writes are never released by a timer)
      const calls = await pg.evaluate(() => window.__fsCalls.filter(c => /^set /.test(c)));
      check(!calls.some(c => /\/data\/app$|deck\//.test(c)), `stale start: nothing of the settings, cards or deck is written while the server has not answered (${calls.join(', ')})`);
      check(db.data.meta.xp.total === 1500, 'stale start: the server still has the other device\'s xp');
      lk.st.kbit = 40000; lk.st.rtt = 20; lk.st.free = 0; lk.lift();
      await pg.waitForFunction(() => window.__ct.S.syncing === false, null, { timeout: 60000 }).catch(() => {});
      await poll(async () => { try { return stored(db, K).c2.reps === 2 && db.data.deck['t-d2'] && db.data.meta.xp.total === 1510; } catch (e) { return false; } }, 30000);
      checkBoth(check, db, K, 'stale start');
      const mine = await pg.evaluate(K => ({ c1: window.__ct.S.cards[K].c1.reps, c2: window.__ct.S.cards[K].c2.reps, xp: window.__ct.S.meta.xp.total }), K);
      check(mine.c1 === 2 && mine.c2 === 2 && mine.xp === 1510, `stale start: the open app shows both devices' progress too (${JSON.stringify(mine)})`);
      check(await pg.evaluate(() => window.__d1.last === window.__ct.S.deck['t-d1'].last && window.__d1.reps === 3), 'stale start: a deck item an open session holds is the live merged one (its next write is not the stale copy)');
    } catch (e) { check(false, 'stale start: ' + e.message); }
    await close(); db.close();
  }
  // B. an offline session: the start, the grading, the app closed, another device saves, the app reopened online
  {
    const db = await dbServer(60);
    const { ctx, close } = await launch({ phone: true, baseURL: url, browser });
    await installFake(ctx);
    try {
      const K = await firstStart(ctx, url, db);
      const lk = link(ctx, db, { stall: true });
      const pg = await ctx.newPage(); await pg.goto(`${url}${QS(db)}`, { waitUntil: 'commit' }); await drawn(pg);
      await ownProgress(pg, K); await sleep(1500); // (the held documents are kept on the device)
      await pg.close();
      check(db.data.meta.xp.total === 900 && !db.data.deck['t-d2'], 'offline session: nothing reached the database while offline');
      otherDevice(db, K);
      lk.st.stall = false; lk.st.kbit = 40000; lk.st.rtt = 20; lk.st.free = 0; lk.lift();
      const p3 = await ctx.newPage(); await p3.goto(`${url}${QS(db)}`, { waitUntil: 'commit' }); await drawn(p3);
      await poll(async () => { try { return stored(db, K).c2.reps === 2 && db.data.deck['t-d2'] && db.data.meta.xp.total === 1510; } catch (e) { return false; } }, 40000);
      checkBoth(check, db, K, 'offline session');
      const mine = await p3.evaluate(K => ({ c1: window.__ct.S.cards[K].c1.reps, c2: window.__ct.S.cards[K].c2.reps, xp: window.__ct.S.meta.xp.total, d2: !!window.__ct.S.deck['t-d2'] }), K);
      check(mine.c1 === 2 && mine.c2 === 2 && mine.xp === 1510 && mine.d2, `offline session: the reopened app has both (${JSON.stringify(mine)})`);
      await sleep(1500);
      check(await p3.evaluate(async () => !(await window.__ct.store.cacheGet('journal:u1')) && !Object.values((await window.__ct.store.cacheGet('journal2:u1'))?.layers || {}).some(l => l.docs.length)), 'offline session: the device\'s held copy is cleared once the merged write succeeded');
    } catch (e) { check(false, 'offline session: ' + e.message); }
    await close(); db.close();
  }
}

// A slow phone as the release audit measured it (4x slower CPU, 1.6 Mbit/s, 150 ms; every file over the link, compressed as the host sends it): the card
// came at 9.6 s while files were still arriving. And starts where nothing arrives: there it must come.
async function stuckOnlyWhenQuiet({ url, browser, check }) {
  const watch = async (page, ms, done) => {
    const t0 = Date.now(); let at = 0, card = '';
    while (Date.now() - t0 < ms) {
      const n = await note(page).catch(() => null);
      if (n && n.stuck && !at) { at = Date.now() - t0; card = n.card; break; }
      if (done && await done().catch(() => false)) break;
      await sleep(250);
    }
    return { at, card, ms: Date.now() - t0 };
  };
  { // the slow phone, a fresh device
    const db = await dbServer(30);
    const { page, ctx, close } = await launch({ phone: true, baseURL: url, browser });
    await installFake(ctx);
    const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const lk = link(ctx, db, { kbit: 1600, rtt: 150, all: true, gzip: true });
    try {
      await page.goto(`${url}${QS(db)}`, { waitUntil: 'commit' });
      const r = await watch(page, 90000, () => page.evaluate(() => window.__boot === '' && !document.querySelector('#view .skel')));
      check(!r.at, `slow phone: no stuck screen while files arrive (at ${r.at} ms: ${r.card.slice(0, 160)})`);
      check(await page.evaluate(() => window.__boot === '' && !document.querySelector('#view .skel')), `slow phone: the app draws (${r.ms} ms)`);
      console.log(`  slow phone (4x CPU, 1.6 Mbit/s): Today in ${r.ms} ms, ${Math.round(lk.st.bytes / 1024)} KB over the link`);
    } catch (e) { check(false, 'slow phone: ' + e.message); }
    await close(); db.close();
  }
  for (const [name, dead] of [['the app code never arrives', u => /\/js\/app\.js/.test(u)], ['a module it imports never arrives', u => /\/js\/store\.js/.test(u)]]) {
    const db = await dbServer(5);
    const { page, ctx, close } = await launch({ phone: true, baseURL: url, browser });
    await installFake(ctx);
    await ctx.route(u => dead(u.href), () => {}); // (asked, never answered)
    try {
      await page.goto(`${url}${QS(db)}`, { waitUntil: 'commit' });
      const r = await watch(page, 40000);
      check(r.at >= 7000 && r.at <= 16000 && /Try again/.test(r.card), `dead start, ${name}: the card comes after about 8 s without anything arriving (${r.at} ms)`);
      console.log(`  dead start, ${name}: the card at ${r.at} ms`);
    } catch (e) { check(false, 'dead start: ' + e.message); }
    await close(); db.close();
  }
}
export async function slownet({ url, browser }) {
  const failures = [], check = (c, m) => { if (!c) failures.push(m); return c; };
  const only = process.env.SLOWNET_ONLY || '';
  if (only === 'stuck') { await stuckOnlyWhenQuiet({ url, browser, check }); for (const f of failures) console.log('  FAIL ' + f); console.log(failures.length ? `slownet(stuck): ${failures.length} failures` : 'slownet(stuck): ok'); return failures.length; }
  if (only === 'reads') { await readsLittle({ url, browser, check }); for (const f of failures) console.log('  FAIL ' + f); console.log(failures.length ? `slownet(reads): ${failures.length} failures` : 'slownet(reads): ok'); return failures.length; }
  if (only === 'merge') { await staleMerge({ url, browser, check }); await copyAndAuth({ url, browser, check }); for (const f of failures) console.log('  FAIL ' + f); console.log(failures.length ? `slownet(merge): ${failures.length} failures` : 'slownet(merge): ok'); return failures.length; }

  const pick0 = (process.env.SLOWNET_PROFILES || '').trim();
  if (!pick0) { await readsLittle({ url, browser, check }); await staleMerge({ url, browser, check }); await copyAndAuth({ url, browser, check }); }

  // ---- a returning device, under each link ----
  const profiles = [
    { name: 'slow 4G (400 kbit/s, 400 ms)', kbit: 400, rtt: 400 },
    { name: 'lossy (150 kbit/s, 800 ms, half the requests dropped)', kbit: 150, rtt: 800, drop: 2 },
    { name: 'online but Firestore hangs', stall: true },
    { name: 'Firebase sign-in check and redirect check hang (30 s)', kbit: 400, rtt: 400, extra: '&authlat=30000&rrlat=30000' },
  ];
  const pick = (process.env.SLOWNET_PROFILES || '').split(',').filter(Boolean).map(Number);
  for (const [pi, p] of profiles.entries()) {
    if (pick.length && !pick.includes(pi)) continue;
    const db = await dbServer(60);
    const { page, ctx, close } = await launch({ phone: true, baseURL: url, browser });
    await installFake(ctx);
    try {
      // 1. the first start on a good link: it reads everything and keeps it
      await page.goto(`${url}${QS(db)}`, { waitUntil: 'commit' }); await drawn(page);
      const a = await S(page); check(a && a.games >= 60, `${p.name}: the first start loaded his games (${JSON.stringify(a)})`);
      await sleep(1500); await page.close();
      // another device saved things meanwhile
      db.data.reviews['rv-new'] = { id: 'rv-new', v: 1, note: 'from another device' }; db.data.meta = { ...db.data.meta, xp: { total: 1500 } };
      // 2. the next start, on the bad link
      const lk = link(ctx, db, p);
      const pg = await ctx.newPage();
      const t0 = Date.now();
      await pg.goto(`${url}${QS(db, p.extra || '')}`, { waitUntil: 'commit' });
      await drawn(pg).catch(() => {});
      const ms = Date.now() - t0, ok = await pg.evaluate(() => window.__boot === '' && !document.querySelector('#view .skel') && !!document.querySelector('#view')?.children.length);
      check(ok, `${p.name}: Today never drew (boot "${await pg.evaluate(() => window.__boot)}")`);
      check(ms < 3000, `${p.name}: Today within 3 s from what the device kept (${ms} ms)`);
      const b = await S(pg), n = await note(pg);
      check(b && b.games >= 60, `${p.name}: his games are on Today's screen from the device copy (${JSON.stringify(b)})`);
      check(!n.stuck, `${p.name}: no stuck screen`);
      console.log(`  ${p.name}: Today in ${ms} ms; ${JSON.stringify(b)}; ${JSON.stringify(n.sync)}`);
      // 3. the app works while the network does not: a tap on another tab draws at once
      await pg.evaluate(() => { location.hash = 'games'; }); await pg.waitForTimeout(700);
      check(await pg.evaluate(() => !!document.querySelector('#view .list, #view .item, #view h1')), `${p.name}: another page opens while the network is bad`);
      // 4. the link comes back: the server's copy merges (no wait for the slow ones: the lossy and slow links finish by themselves)
      if (p.stall) check((await note(pg)).sync !== '', `${p.name}: the page says it is syncing or not synced (${JSON.stringify((await note(pg)).sync)})`);
      const left = lk.good(); lk.lift(); console.log(`    the link is back (the last answer on the old one was ${Math.round(left / 1000)} s away)`);
      await pg.waitForFunction(() => { const s = window.__ct && window.__ct.S; return s && s.reviews['rv-new'] && (s.meta.xp || {}).total === 1500 && !s.syncing; }, null, { timeout: 120000 }).catch(() => {});
      const c = await S(pg);
      check(c && c.review && c.xp === 1500 && !c.syncing, `${p.name}: what another device saved came in after the link was back (${JSON.stringify(c)})`);
      check(!(await note(pg)).sync, `${p.name}: the syncing note is gone`);
    } catch (e) { check(false, `${p.name}: ${e.message}`); }
    await close(); db.close();
  }

  // ---- a fresh device on the slow link: progress, then the way out ----
  if (!pick.length) {
    const db = await dbServer(30);
    const { page, ctx, close } = await launch({ phone: true, baseURL: url, browser });
    await installFake(ctx);
    const lk = link(ctx, db, { kbit: 400, rtt: 400 });
    try {
      const t0 = Date.now(); await page.goto(`${url}${QS(db)}`, { waitUntil: 'commit' });
      const seen = new Set(); let stuckAt = 0, card = '';
      while (Date.now() - t0 < 110000) {
        const n = await note(page).catch(() => null); if (!n) break;
        if (/Loading your progress: \d+ games/.test(n.boot)) seen.add(n.boot);
        if (n.stuck && !stuckAt) { stuckAt = Date.now() - t0; card = n.card; }
        if (await page.evaluate(() => window.__boot === '' && !document.querySelector('#view .skel')).catch(() => false)) break;
        await sleep(400);
      }
      const ms = Date.now() - t0, fin = await S(page);
      check(fin && fin.games >= 30, `fresh device: his games came in on the slow link (${JSON.stringify(fin)}, ${ms} ms)`);
      check(!stuckAt, `fresh device: no stuck screen while files and pages keep arriving (at ${stuckAt} ms: ${card.slice(0, 160)})`);
      check(seen.size >= 1, `fresh device: the loading line shows how many games are in so far (${[...seen].join(' | ')})`);
      console.log(`  fresh device on slow 4G: Today in ${ms} ms; progress lines ${seen.size}; link ${Math.round(lk.st.bytes / 1024)} KB`);
    } catch (e) { check(false, 'fresh device: ' + e.message); }
    await close(); db.close();
  }

  // ---- the "stuck" card comes when nothing arrives, not after a fixed time ----
  if (!pick.length) await stuckOnlyWhenQuiet({ url, browser, check });

  // ---- a fresh device with the stall: Open offline says there is nothing here yet, and Train without saving works ----
  if (!pick.length) {
    const db = await dbServer(30);
    const { page, ctx, close } = await launch({ phone: true, baseURL: url, browser });
    await installFake(ctx);
    link(ctx, db, { stall: true });
    try {
      await page.goto(`${url}${QS(db)}`, { waitUntil: 'commit' });
      await page.waitForSelector('#openoffline', { timeout: 14000 });
      const st = await page.evaluate(() => document.getElementById('stuckcard').textContent);
      check(/Waiting at: \S+/.test(st), `stall: the stuck screen names where it waits (${st.slice(0, 100)})`);
      await page.click('#openoffline');
      await page.waitForSelector('#nosave', { timeout: 10000 });
      check(true, 'stall');
      await page.click('#nosave');
      await drawn(page);
      check(await page.evaluate(() => !!document.querySelector('#view')?.children.length), 'stall: Train without saving opens the app');
    } catch (e) { check(false, 'fresh device with a stall: ' + e.message); }
    await close(); db.close();
  }

  for (const f of failures) console.log('  FAIL ' + f);
  console.log(failures.length ? `slownet: ${failures.length} failures` : 'slownet: ok');
  return failures.length;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const s = await serve(), browser = await chromium.launch(); const n = await slownet({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0); }
