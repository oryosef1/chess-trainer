// How the lite engine (engine/stockfish-19-lite-single.*, the small net, 1.8 MB: phones under 6 GB) differs from the full engine
// (engine/sf19-full.*, the big net, 100 MB) at the app's own budgets. Both are the app's WASM builds, run in node one thread each (the same
// node budget the phone's threads share). Budgets from the phone's measured speed (S.meta.devices.phone.npsFull in the backup) and the two
// builds' speed ratio measured here:
//   analysis  the analysis board, max(120k, 0.35 nps), MultiPV 1, the same time on the phone  (his key moments: one per seed game)
//   step2     the review's deep check and His threats' step 2, 4 nps (the phone's 'deep'), MultiPV 5, the same time  (the same moments)
//   spar      sparring's "Like your opponents", 120k nodes, MultiPV 10 for both  (his games at ply 20: the play-out's middle)
// For each: the same best move; the gap in his win chance of the top line (win%); for step2 and spar, the win% each move of the full
// engine's lines gives away (its loss, what step 2 and spar's TAU/CAP read) as the lite engine sees it; for spar, how far apart the two
// opponents' move chances are (clubProbs, total variation distance, 0..1).
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json node tools/engine_quality.mjs [--n 50]
import { spawn } from 'node:child_process';
import { mkdtempSync, copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const N = +(process.argv[process.argv.indexOf('--n') + 1] || 0) || 50;
const dir = mkdtempSync(join(tmpdir(), 'ct-eq-'));
copyFileSync(join(ROOT, 'engine/stockfish-19-lite-single.js'), join(dir, 'stockfish-19-lite-single.cjs'));
copyFileSync(join(ROOT, 'engine/stockfish-19-lite-single.wasm'), join(dir, 'stockfish-19-lite-single.wasm'));
// the full build: its 4 parts joined (what the page's fetch wrapper does) and the wrapper left out (node has no self.fetch to wrap)
{ const js = readFileSync(join(ROOT, 'engine/sf19-full.js'), 'utf8'), at = js.indexOf('/*!'); writeFileSync(join(dir, 'sf19-full.cjs'), js.slice(at));
  writeFileSync(join(dir, 'sf19-full.wasm'), Buffer.concat([0, 1, 2, 3].map(i => readFileSync(join(ROOT, `engine/sf19-full-${i}.wasm`))))); }

function engine(name, hash) {
  const p = spawn(process.execPath, [join(dir, name + '.cjs')], { cwd: dir, stdio: ['pipe', 'pipe', 'ignore'] });
  let buf = '', waiters = [];
  p.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); for (const w of [...waiters]) w(l); } });
  const send = s => p.stdin.write(s + '\n');
  const until = pred => new Promise(res => { const f = l => { if (pred(l)) { waiters = waiters.filter(x => x !== f); res(l); } }; waiters.push(f); });
  const ready = (async () => { send('uci'); await until(l => l === 'uciok'); send('setoption name Hash value ' + hash); send('isready'); await until(l => l === 'readyok'); })();
  return {
    // -> { bm, lines: [{ t, v (White's view), pv }] by multipv, nps }
    async go(fen, nodes, multipv = 1) {
      await ready; send('ucinewgame'); send('setoption name MultiPV value ' + multipv); send('isready'); await until(l => l === 'readyok');
      const by = new Map(); let nps = 0; const white = fen.split(' ')[1] === 'w';
      const f = l => {
        if (!l.startsWith('info') || !/ pv /.test(l) || / (lower|upper)bound /.test(l)) return;
        const m = / multipv (\d+)/.exec(l), sc = / score (cp|mate) (-?\d+)/.exec(l), pv = l.split(' pv ')[1];
        if (sc && pv) by.set(m ? +m[1] : 1, { t: sc[1] === 'mate' ? 'm' : 'c', v: (white ? 1 : -1) * +sc[2], pv: pv.trim().split(' ') });
        const n = / nps (\d+)/.exec(l); if (n) nps = +n[1];
      };
      waiters.push(f);
      const done = until(l => l.startsWith('bestmove'));
      send('position fen ' + fen); send('go nodes ' + Math.round(nodes));
      const bm = (await done).split(' ')[1]; waiters = waiters.filter(x => x !== f);
      return { bm, lines: [...by.keys()].sort((a, b) => a - b).map(k => by.get(k)), nps };
    },
    quit() { try { send('quit'); } catch (e) { /* gone */ } setTimeout(() => p.kill(), 300).unref(); },
  };
}

const seed = JSON.parse(readFileSync(join(ROOT, 'data/games-seed.json'), 'utf8'));
const { fensOf, winFor } = await import('../js/core.js');
const { clubProbs } = await import('../js/spar.js');
const moments = [], middles = [];
for (const g of seed) {
  const e = ((g.cls || {}).events || []).find(x => x.sev), fens = fensOf(g);
  if (e && moments.length < N) moments.push({ id: g.id.slice(0, 8) + ':' + e.ply, fen: fens[e.ply] });
  if (fens.length > 21 && middles.length < N) middles.push({ id: g.id.slice(0, 8) + ':20', fen: fens[20] });
}
const lite = engine('stockfish-19-lite-single', 32), full = engine('sf19-full', 128);
const sp = [await lite.go(moments[0].fen, 400000), await full.go(moments[0].fen, 400000)], ratio = sp[0].nps / Math.max(1, sp[1].nps);
let npsFull = 1121383; try { npsFull = JSON.parse(readFileSync(process.env.CT_BACKUP, 'utf8')).meta.devices.phone.npsFull || npsFull; } catch (e) { /* the measured value of 2026-12-15 */ }
const npsLite = Math.round(npsFull * ratio);
console.log(`phone: full ${npsFull} nps (measured on his phone); lite x${ratio.toFixed(2)} here -> ${npsLite} nps; ${moments.length} moments, ${middles.length} spar positions`);
const JOBS = [
  { job: 'analysis', set: moments, lite: Math.max(120000, 0.35 * npsLite), full: Math.max(120000, 0.35 * npsFull), mpv: 1 },
  { job: 'step2', set: moments, lite: 4 * npsLite, full: 4 * npsFull, mpv: 5 },
  { job: 'spar', set: middles, lite: 120000, full: 120000, mpv: 10 },
];
const q = (xs, p) => { const v = [...xs].sort((a, b) => a - b); return v.length ? Math.round(v[Math.min(v.length - 1, Math.floor(p * v.length))] * 10) / 10 : null; };
const out = {};
for (const J of JOBS) {
  let same = 0; const dTop = [], dLoss = [], tv = [];
  for (const p of J.set) {
    const side = p.fen.split(' ')[1], a = await lite.go(p.fen, J.lite, J.mpv), b = await full.go(p.fen, J.full, J.mpv);
    if (a.bm === b.bm) same++;
    if (a.lines[0] && b.lines[0]) dTop.push(Math.abs(winFor(a.lines[0], side) - winFor(b.lines[0], side)));
    if (J.mpv > 1 && a.lines.length && b.lines.length) {
      const bestA = Math.max(...a.lines.map(l => winFor(l, side))), bestB = Math.max(...b.lines.map(l => winFor(l, side)));
      for (const l of b.lines) { const m = a.lines.find(x => x.pv[0] === l.pv[0]); if (m) dLoss.push(Math.abs((bestA - winFor(m, side)) - (bestB - winFor(l, side)))); }
      if (J.job === 'spar') { const pa = clubProbs(a.lines, side), pb = clubProbs(b.lines, side), ks = new Set([...pa, ...pb].map(x => x.uci));
        tv.push([...ks].reduce((s, k) => s + Math.abs(((pa.find(x => x.uci === k) || {}).p || 0) - ((pb.find(x => x.uci === k) || {}).p || 0)), 0) / 2); }
    }
  }
  out[J.job] = { positions: J.set.length, nodes: { lite: Math.round(J.lite), full: Math.round(J.full) }, sameBest: same,
    topWinGap: { median: q(dTop, 0.5), p90: q(dTop, 0.9), max: q(dTop, 1) },
    ...(dLoss.length ? { lossGap: { moves: dLoss.length, median: q(dLoss, 0.5), p90: q(dLoss, 0.9), max: q(dLoss, 1) } } : {}),
    ...(tv.length ? { clubTV: { median: Math.round(q(tv.map(x => x * 100), 0.5)) / 100, p90: Math.round(q(tv.map(x => x * 100), 0.9)) / 100 } } : {}) };
  console.log(`${J.job}: ${JSON.stringify(out[J.job])}`);
}
lite.quit(); full.quit();
console.log('\n' + JSON.stringify(out));
