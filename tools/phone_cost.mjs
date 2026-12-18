// What a phone spends per game, measured: the app's own analyseQuick and deep-check loop in
// Chromium on a phone user agent, for the lite and the full engine. A CPU throttle does not reach a worker, so the phone is made the way the
// app sees one: this Mac's measured nodes per second divided by SLOW (default 4) is written as the engine's speed (the app's budgets follow
// it: js/engine.js budget), the search runs at full speed here, and the time is multiplied by SLOW.
//   node tools/phone_cost.mjs [--slow 4] [--games 3] [--kinds lite,full]
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { serve } from '../e2e/serve.mjs';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const SLOW = +arg('--slow', 4), NG = +arg('--games', 3), KINDS = arg('--kinds', 'lite,full').split(',');
const seed = JSON.parse(readFileSync(new URL('../data/games-seed-bi-p.json', import.meta.url), 'utf8')).filter(g => !g.deep && g.ev.length);
const sample = seed.filter(g => g.san.length >= 55 && g.san.length <= 95).slice(0, NG);
const srv = await serve(), br = await chromium.launch();
const out = [];
for (const kind of KINDS) {
  const ctx = await br.newContext({ userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 6) AppleWebKit/537.36 Chrome/157 Mobile Safari/537.36', viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.addInitScript(k => { try { localStorage.setItem('engineKind', k); } catch (e) { /* */ } }, kind);
  const page = await ctx.newPage(); page.on('pageerror', e => console.log('pageerror', e.message));
  await page.goto(srv.url + '/manifest.json');
  const res = await page.evaluate(async ({ kind, SLOW, games }) => {
    const engine = await import('/js/engine.js'), sync = await import('/js/sync.js'), core = await import('/js/core.js');
    await engine.start(); engine.allowBackground();
    await engine.search('r2q1rk1/1b1nbppp/p2ppn2/1p6/3NPP2/2N1B3/PPPQB1PP/R4RK1 w - - 0 12', { nodes: 100000, multipv: 1 }); // calibrates
    await new Promise(r => setTimeout(r, 300));
    const real = engine.speed(), phone = Math.round(real / SLOW); localStorage.setItem('enps2:' + kind, String(phone));
    const rows = [];
    for (const src of games) {
      const g = { ...src, ev: [], deep: undefined, thr: undefined }; delete g.cls;
      const t0 = performance.now();
      await sync.analyseQuick(g, { search: engine.search, budget: engine.budget, save: null, progress: null });
      const tq = performance.now() - t0, qn = engine.budget('quick');
      // the key moments: found on the stored quick pass of the same game (the new one differs a little), then searched at the deep budget
      const h = { ...src, ev: g.ev, deep: undefined }; let k = 0; const t1 = performance.now();
      for (let round = 0; round < 3; round++) {
        const plies = core.recheckPlies(h); if (!plies.length) break;
        const fens = core.fensOf(h);
        for (const i of plies) { const mine = fens[i].split(' ')[1] === h.color; const r = await engine.search(fens[i], { nodes: engine.budget('deep'), multipv: mine ? 3 : 1, bg: true, full: true }); h.ev[i] = { ...r, d: 1 }; k++; }
      }
      rows.push({ plies: g.san.length, quickMs: Math.round(tq), quickNodes: qn, keyPlies: k, deepMs: Math.round(performance.now() - t1), deepNodes: engine.budget('deep') });
    }
    return { kind, realNps: real, phoneNps: phone, label: engine.label(), rows };
  }, { kind, SLOW, games: sample });
  out.push(res); await ctx.close();
}
await br.close(); await srv.close();
for (const r of out) {
  console.log(`\n${r.label}: this Mac ${r.realNps} nps, phone stand-in ${r.phoneNps} nps (x1/${SLOW})`);
  for (const x of r.rows) console.log(`  ${x.plies} plies: quick ${x.quickNodes} nodes/pos, ${(x.quickMs * SLOW / 1000).toFixed(0)} s on the phone; deep ${x.keyPlies} key plies x ${x.deepNodes} nodes, ${(x.deepMs * SLOW / 1000).toFixed(0)} s on the phone`);
}
console.log(JSON.stringify(out));
