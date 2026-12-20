// Does a threaded Stockfish pay? The app's own builds (engine/) in Chromium behind the headers sw.js sends (COOP same-origin, COEP credentialless), nodes per second by thread count.
//   node tools/mt_bench.mjs

import { chromium } from 'playwright';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
const ROOT = new URL("..", import.meta.url).pathname;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm' };
const srv = http.createServer(async (q, r) => {
  try { const p = new URL(q.url, 'http://x').pathname; const b = await readFile(join(ROOT, p === '/' ? 'index.html' : p));
    r.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'credentialless', 'Cross-Origin-Resource-Policy': 'same-origin', 'cache-control': 'no-store' }).end(b); } catch (e) { r.writeHead(404).end(); }
}).listen(0);
await new Promise(r => srv.on('listening', r));
const url = `http://localhost:${srv.address().port}/sw.js`; // any file: the headers are what matter
const br = await chromium.launch(), page = await br.newPage();
await page.goto(url);
const out = await page.evaluate(async () => {
  const res = { isolated: self.crossOriginIsolated, sab: typeof SharedArrayBuffer, cores: navigator.hardwareConcurrency, rows: [] };
  const FEN = 'r2q1rk1/1b1nbppp/p2ppn2/1p6/3NPP2/2N1B3/PPPQB1PP/R4RK1 w - - 0 12';
  for (const [name, file, threads, nodes] of [['lite single', 'engine/stockfish-19-lite-single.js', 1, 1500000], ['lite mt', 'engine/sf19-lite-mt.js', 1, 1500000], ['lite mt', 'engine/sf19-lite-mt.js', 2, 3000000], ['lite mt', 'engine/sf19-lite-mt.js', 4, 6000000], ['lite mt', 'engine/sf19-lite-mt.js', 8, 10000000], ['full single', 'engine/sf19-full.js', 1, 1000000], ['full mt', 'engine/sf19-full-mt.js', 4, 4000000], ['full mt', 'engine/sf19-full-mt.js', 8, 7000000]]) {
    try {
      const w = new Worker(file); const lines = []; let on = null; w.onmessage = e => { const l = String(e.data); lines.push(l); if (on) on(l); };
      const wait = p => new Promise(r => { on = l => { if (p(l)) { on = null; r(l); } }; });
      let u = wait(l => l === 'uciok'); w.postMessage('uci'); await u;
      if (threads > 1) w.postMessage('setoption name Threads value ' + threads);
      w.postMessage('setoption name Hash value 64'); u = wait(l => l === 'readyok'); w.postMessage('isready'); await u;
      const t0 = performance.now(); u = wait(l => l.startsWith('bestmove')); w.postMessage('position fen ' + FEN); w.postMessage('go nodes ' + nodes); await u;
      const dt = (performance.now() - t0) / 1000; const nl = lines.filter(l => l.startsWith('info') && / nodes (\d+)/.test(l)).pop(); const n = +(/ nodes (\d+)/.exec(nl || '') || [0, nodes])[1];
      res.rows.push({ name, threads, nodes: n, secs: +dt.toFixed(2), nps: Math.round(n / dt) }); w.terminate();
    } catch (e) { res.rows.push({ name, threads, err: String(e.message || e) }); }
  }
  return res;
});
console.log(JSON.stringify(out, null, 1));
await br.close(); srv.close();
