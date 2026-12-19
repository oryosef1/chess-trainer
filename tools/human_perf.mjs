// Speed of the Human opponent on a phone stand-in: Chrome at 390x844, touch, 4x CPU throttle (CDP, as tools/perf.mjs). Per move = the network's forward pass
// (js/maia.js moveProbs) on the page's own thread, throttled; the worker the app uses is not throttled by CDP, so this is the conservative number.
//   node tools/human_perf.mjs [level]
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { serve } from '../e2e/serve.mjs';
import { Chess } from '../lib/chess.js';
const level = +(process.argv[2] || 1500);
const g = JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8'))[3];
const c = new Chess(), pos = [];
const fens = [c.fen()];
for (let i = 0; i < 60; i++) { const u = g.uci[i]; if (!u) break; c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); fens.push(c.fen()); pos.push({ fens: fens.slice(-9), legal: c.moves({ verbose: true }).map(m => m.from + m.to + (m.promotion || '')) }); }
const s = await serve(), br = await chromium.launch();
const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: 'block' });
const page = await ctx.newPage(); await page.goto(s.url + '/e2e/blank.html').catch(() => {}); // any page of the origin
await page.goto(s.url + '/manifest.json');
const cdp = await ctx.newCDPSession(page);
const stats = a => { const b = [...a].sort((x, y) => x - y); return { median: +b[b.length >> 1].toFixed(0), p90: +b[Math.floor(b.length * 0.9)].toFixed(0), max: +b[b.length - 1].toFixed(0) }; };
for (const rate of [1, 4]) {
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  const r = await page.evaluate(async ({ level, pos, base }) => {
    const M = await import(base + '/js/maia.js');
    const t0 = performance.now(), net = await M.loadMaia(level, { base: base + '/models/maia1/' }), load = performance.now() - t0;
    M.moveProbs(net, pos[0].fens, pos[0].legal); // warm up the JIT
    const ts = []; for (const p of pos) { const t = performance.now(); M.moveProbs(net, p.fens, p.legal); ts.push(performance.now() - t); }
    return { load, ts, heap: performance.memory ? performance.memory.usedJSHeapSize / 1e6 : null };
  }, { level, pos, base: s.url });
  console.log(`CPU x${rate}: load+unzip+parse ${r.load.toFixed(0)} ms (local disk), a move ${JSON.stringify(stats(r.ts))} ms over ${r.ts.length} positions` + (r.heap ? `, heap ${r.heap.toFixed(0)} MB` : ''));
}
await br.close(); await s.close();
