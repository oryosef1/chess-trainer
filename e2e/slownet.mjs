// The start on a bad mobile link (Or's phone on 4G: stuck on "loading saved games", 2026-12-21). The real load path (db mode, the fake Firestore of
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

const sleep = ms => new Promise(r => setTimeout(r, ms));
const drawn = page => page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0 && !document.querySelector('#view .skel'), null, { timeout: 120000 });
// the data the page asks for outside the app's code, and the one shared link they cross
const DATA = [/\/data\/[^/]+\.json$/];
function link(ctx, db, { kbit = 400, rtt = 400, drop = 0, stall = false }) {
  const st = { free: 0, n: 0, held: [], stall, kbit, rtt, drop, bytes: 0 };
  const go = async route => {
    const u = route.request().url();
    if (!u.startsWith(db.url) && !DATA.some(r => r.test(u))) return route.fallback();
    if (st.stall && u.startsWith(db.url)) return new Promise(res => st.held.push(() => { res(); go(route).catch(() => {}); })); // (held until the stall is lifted)
    if (st.drop && u.startsWith(db.url) && ++st.n % st.drop === 0) { await sleep(st.rtt); return route.abort('connectionreset'); }
    let r; try { r = await route.fetch(); } catch (e) { return route.abort().catch(() => {}); }
    const body = await r.body(), now = Date.now();
    st.free = Math.max(st.free, now) + (body.length / (st.kbit * 125)) * 1000; st.bytes += body.length; // (kbit/s -> bytes/ms: 125 per kbit)
    await sleep(Math.max(0, st.free - now) + st.rtt);
    await route.fulfill({ response: r, body }).catch(() => {});
  };
  ctx.route('**/*', go);
  return { st, lift: () => { st.stall = false; for (const f of st.held.splice(0)) f(); } };
}
const S = page => page.evaluate(() => { const s = window.__ct && window.__ct.S; return s ? { games: s.games.length, review: !!s.reviews['rv-new'], xp: (s.meta.xp || {}).total, seed: s.seedCount, syncing: !!s.syncing } : null; });
const note = page => page.evaluate(() => ({ boot: document.getElementById('bootnote')?.textContent || '', stuck: !!document.getElementById('stuckcard'), card: document.getElementById('stuckcard')?.textContent || '', sync: document.getElementById('syncstate')?.textContent || '' }));
const QS = (db, extra = '') => `/?fsurl=${encodeURIComponent(db.url)}&fscache=1&dev=1${extra}#today`;

export async function slownet({ url, browser }) {
  const failures = [], check = (c, m) => { if (!c) failures.push(m); return c; };

  // ---- a returning device, under each link ----
  const profiles = [
    { name: 'slow 4G (400 kbit/s, 400 ms)', kbit: 400, rtt: 400 },
    { name: 'lossy (150 kbit/s, 800 ms, half the requests dropped)', kbit: 150, rtt: 800, drop: 2 },
    { name: 'online but Firestore hangs', stall: true },
    { name: 'Firebase sign-in check and redirect check hang (30 s)', kbit: 400, rtt: 400, extra: '&authlat=30000&rrlat=30000' },
  ];
  for (const p of profiles) {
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
      lk.st.kbit = 4000; lk.st.rtt = 50; lk.st.drop = 0; lk.st.free = 0; lk.lift(); // (the link comes back, good)
      await pg.waitForFunction(() => { const s = window.__ct && window.__ct.S; return s && s.reviews['rv-new'] && (s.meta.xp || {}).total === 1500 && !s.syncing; }, null, { timeout: 120000 }).catch(() => {});
      const c = await S(pg);
      check(c && c.review && c.xp === 1500 && !c.syncing, `${p.name}: what another device saved came in after the link was back (${JSON.stringify(c)})`);
      check(!(await note(pg)).sync, `${p.name}: the syncing note is gone`);
    } catch (e) { check(false, `${p.name}: ${e.message}`); }
    await close(); db.close();
  }

  // ---- a fresh device on the slow link: progress, then the way out ----
  {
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
      check(stuckAt >= 7500 && stuckAt <= 12000, `fresh device: the way out shows after about 8 s (${stuckAt} ms)`);
      check(/Open offline/.test(card) && /Waiting at/.test(card), `fresh device: it offers Open offline and names the stage (${card.slice(0, 120)})`);
      check(seen.size >= 1, `fresh device: the loading line shows how many games are in so far (${[...seen].join(' | ')})`);
      console.log(`  fresh device on slow 4G: Today in ${ms} ms; the way out at ${stuckAt} ms; progress lines ${seen.size}; link ${Math.round(lk.st.bytes / 1024)} KB`);
    } catch (e) { check(false, 'fresh device: ' + e.message); }
    await close(); db.close();
  }

  // ---- a fresh device with the stall: Open offline says there is nothing here yet, and Train without saving works ----
  {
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
