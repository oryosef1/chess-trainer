// The start on the real load path (db mode, the firebase modules and Firestore faked: e2e/fakefb.mjs), as Or's phone meets it: a device that has
// opened his profile before keeps its config copy (ctUid, ctCfg), so the 3.6 MB seed file is requested at once, before the sign-in and before the
// saved settings (v44 did; v45 waited for the settings, so the download began only when the games' own download did, on one slow link, and the
// load went past the "stuck" screen on his phone, 2026-12-19). Checks: the seed request is made before the first read of the saved data, the load
// finishes (Today drawn, no stuck screen, the seed in) and the stuck screen would say where it waits (window.__stage). A v44 device (only
// ccUser:<profile>, no ctCfg) takes the same path. A stranger's device requests no seed.
//   node e2e/loadorder.mjs
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { launch } from './helpers.mjs';
import { installFake, dbServer } from './fakefb.mjs';
import { serve } from './serve.mjs';

const ready = page => page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0 && !document.querySelector('#view .skel'), null, { timeout: 90000 });

export async function loadorder({ url, browser }) {
  const failures = [], check = (c, m) => { if (!c) failures.push(m); return c; };
  const db = await dbServer(60);
  // device: what the device kept; wantSeed: whether the seed is requested before the saved data is read
  const cases = [
    { name: 'v45 device (config copy)', keep: { ctUid: 'u1', 'ctCfg:u1:': JSON.stringify({ ccUser: 'oryosef2030', seed: 'or', cfg: 1 }) }, wantSeed: true },
    { name: 'v44 device (Chess.com name only)', keep: { 'ccUser:': 'oryosef2030' }, wantSeed: true },
    { name: 'a device that never opened a profile', keep: {}, wantSeed: false },
  ];
  for (const c of cases) {
    const { page, ctx, close } = await launch({ phone: true, baseURL: url, browser });
    await installFake(ctx);
    await ctx.addInitScript(k => { try { for (const [a, b] of Object.entries(k)) localStorage.setItem(a, b); } catch (e) { /* none */ } }, c.keep);
    const t0 = Date.now(), seen = []; // the order in which the page asked for the seed file and for the saved data
    page.on('request', r => { const u = r.url(); if (/games-seed\.json/.test(u)) seen.push(['seed', Date.now() - t0]); else if (u.startsWith(db.url + '/meta')) seen.push(['meta', Date.now() - t0]); });
    await page.goto(`${url}/?fsurl=${encodeURIComponent(db.url)}#today`, { waitUntil: 'commit' });
    let ok = true; await ready(page).catch(() => { ok = false; });
    const ms = Date.now() - t0, stage = await page.evaluate(() => (window.__stage || []).map(x => x[1]).join(','));
    check(ok, `${c.name}: Today never drew (boot "${'' + stage}")`);
    const iSeed = seen.findIndex(x => x[0] === 'seed'), iMeta = seen.findIndex(x => x[0] === 'meta');
    check(iMeta >= 0, `${c.name}: the saved data was never read: ${JSON.stringify(seen)}`);
    // (requested before the saved data is read: the two requests leave in the same few ms, so the order the browser reports them in is not fixed; v45 left them 200 ms and more apart)
    if (c.wantSeed) check(iSeed >= 0 && iMeta >= 0 && seen[iSeed][1] <= seen[iMeta][1] + 5, `${c.name}: the seed is requested at the latest with the saved data: ${JSON.stringify(seen)}`);
    else check(iSeed < 0 || iSeed > iMeta, `${c.name}: no seed asked for before the saved data: ${JSON.stringify(seen)}`);
    if (c.wantSeed) check(/seed read/.test(stage), `${c.name}: the seed came in (stage ${stage})`);
    check(/settings.*games.*games read/.test(stage), `${c.name}: the load says where it is (stage ${stage})`);
    check(ms < 20000, `${c.name}: loads in under 20 s (${ms} ms)`);
    console.log(`  ${c.name}: ${ok ? 'ok' : 'STUCK'} ${ms} ms; ${JSON.stringify(seen)}; ${stage}`);
    await close();
  }
  db.close();
  for (const f of failures) console.log('  FAIL ' + f);
  console.log(failures.length ? `loadorder: ${failures.length} failures` : 'loadorder: ok');
  return failures.length;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const s = await serve(), browser = await chromium.launch(); const n = await loadorder({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0); }
