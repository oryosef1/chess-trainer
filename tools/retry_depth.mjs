// How deep the review's Retry can grade in about 1.5 s: the time each depth takes for a search of two moves (his tried move and the best
// one: multipv 2, searchmoves) on the positions of the player's own mistakes in the private backup, with the app's own engines in Chromium (the full engine,
// one thread, as on a computer; the lite one, one thread, the slowest case). Fresh hash per position (ucinewgame), the app's hash sizes.
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json node tools/retry_depth.mjs [N positions, default 24]
// Prints, per engine and depth, the median and 90th percentile milliseconds to finish that depth. The numbers chosen from it are in
// js/engine.js retryDepth() and the README ("The review's Retry").
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { serve } from '../e2e/serve.mjs';
import { Chess } from '../lib/chess.js';

const N = +(process.argv[2] || 24), MAXD = 18;
const bk = JSON.parse(readFileSync(process.env.CT_BACKUP, 'utf8'));
// his mistakes in his games: the position before, the stored best move and his game move
const pos = [];
for (const g of bk.games || []) {
  if (!g.ev || !g.uci || pos.length >= N) continue;
  const c = new Chess(g.startFen || undefined); const fens = [c.fen()];
  for (const u of g.uci) { try { c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { break; } fens.push(c.fen()); }
  const me = g.color === 'w' ? 0 : 1;
  for (let p = me; p < g.uci.length - 1 && pos.length < N; p += 2) {
    const e = g.ev[p], a = g.ev[p + 1]; if (!e || !e.l || !e.l.length || !a || !a.l || !a.l.length) continue;
    const best = e.l[0].pv[0]; if (!best || best.slice(0, 4) === g.uci[p].slice(0, 4)) continue;
    const s = v => (g.color === 'w' ? 1 : -1) * (e.l[0].t === 'm' ? Math.sign(e.l[0].v) * 3000 : e.l[0].v) - (g.color === 'w' ? 1 : -1) * (a.l[0].t === 'm' ? Math.sign(a.l[0].v) * 3000 : a.l[0].v);
    if (s() < 80) continue; // a real mistake (80 cp or more lost): the positions Retry is for
    pos.push({ fen: fens[p], best, tried: g.uci[p] });
    p += 6; // a few moves apart
  }
}
console.log(`${pos.length} positions of his mistakes`);
const s = await serve(); const browser = await chromium.launch();
const page = await (await browser.newContext({ serviceWorkers: 'block' })).newPage();
await page.goto(s.url + '/index.html?dev'); await page.waitForTimeout(500);
for (const [kind, file, hash] of [['full', 'engine/sf19-full.js', 64], ['lite', 'engine/stockfish-19-lite-single.js', 32]]) {
  const res = await page.evaluate(async ([file, hash, pos, MAXD]) => {
    const w = new Worker(file); let ls = [];
    w.onmessage = e => { const l = String(e.data); for (const f of [...ls]) f(l); };
    const until = p => new Promise(r => { const f = l => { if (p(l)) { ls = ls.filter(x => x !== f); r(l); } }; ls.push(f); });
    w.postMessage('uci'); await until(l => l === 'uciok'); w.postMessage('setoption name Hash value ' + hash); w.postMessage('isready'); await until(l => l === 'readyok');
    const out = [];
    for (const x of pos) {
      w.postMessage('ucinewgame'); w.postMessage('isready'); await until(l => l === 'readyok');
      const t = {}; const f = l => { const m = /^info depth (\d+) .*multipv 2 .* time (\d+) /.exec(l) || /^info depth (\d+) .*multipv 2 .*time (\d+)/.exec(l); if (m && !/bound/.test(l)) t[m[1]] = +m[2]; }; ls.push(f);
      const done = until(l => l.startsWith('bestmove'));
      w.postMessage('setoption name MultiPV value 2'); w.postMessage('position fen ' + x.fen); w.postMessage(`go depth ${MAXD} movetime 6000 searchmoves ${x.best} ${x.tried}`);
      await done; ls = ls.filter(y => y !== f); out.push(t);
    }
    w.terminate(); return out;
  }, [file, hash, pos, MAXD]);
  const q = (a, f) => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(f * b.length))] : null; };
  console.log(`\n${kind} (one thread):  depth  reached  median ms  p90 ms`);
  for (let d = 8; d <= MAXD; d += 2) {
    const ts = res.map(t => t[d]).filter(v => v != null);
    console.log(`  ${String(d).padStart(2)}   ${String(ts.length).padStart(3)}/${res.length}   ${String(q(ts, 0.5)).padStart(6)}   ${String(q(ts, 0.9)).padStart(6)}`);
  }
}
await browser.close(); await s.close();
