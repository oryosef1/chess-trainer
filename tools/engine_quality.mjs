// Does the lite engine (engine/stockfish-19-lite-single.*, the small net, 1.8 MB) choose the same move as the full engine
// (engine/sf19-full.*, the big net, 100 MB) at the app's own node budgets on a phone? Both are the app's WASM builds, run in node one thread
// each (the same node budget as the phone's threads share). Positions: the key moments of his seed games (the review's and the analysis
// board's work), one per game, 10 by default. Budgets from the phone's measured speed (S.meta.devices.phone.npsFull in the backup) and the
// two builds' speed ratio measured here: the analysis board's max(120k, 0.35 nps) and the review's deep check (4 nps).
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json node tools/engine_quality.mjs [--n 10]
import { spawn } from 'node:child_process';
import { mkdtempSync, copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const N = +(process.argv[process.argv.indexOf('--n') + 1] || 0) || 10;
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
    async go(fen, nodes) {
      await ready; send('ucinewgame'); send('isready'); await until(l => l === 'readyok');
      let last = ''; const f = l => { if (l.startsWith('info') && / nps /.test(l)) last = l; }; waiters.push(f);
      const t = Date.now(); const done = until(l => l.startsWith('bestmove'));
      send('position fen ' + fen); send('go nodes ' + nodes);
      const bm = (await done).split(' ')[1]; waiters = waiters.filter(x => x !== f);
      const sc = / score (cp|mate) (-?\d+)/.exec(last), nps = +((/ nps (\d+)/.exec(last) || [])[1] || 0);
      return { bm, score: sc ? (sc[1] === 'mate' ? 'M' + sc[2] : +sc[2]) : null, nps, ms: Date.now() - t };
    },
    quit() { try { send('quit'); } catch (e) { /* gone */ } setTimeout(() => p.kill(), 300).unref(); },
  };
}

// positions: the first blunder or mistake of his in every 20th seed game (the position before his move: what the review and the board analyse)
const seed = JSON.parse(readFileSync(join(ROOT, 'data/games-seed.json'), 'utf8'));
const { fensOf } = await import('../js/core.js');
const pos = [];
for (let k = 0; pos.length < N && k < seed.length; k += Math.max(1, Math.floor(seed.length / N))) {
  const g = seed[k], e = ((g.cls || {}).events || []).find(x => x.sev); if (!e) continue;
  pos.push({ id: g.id + ':' + e.ply, fen: fensOf(g)[e.ply], played: g.uci[e.ply] });
}
const lite = engine('stockfish-19-lite-single', 32), full = engine('sf19-full', 128);
// the speed ratio of the two builds here (one position, 400k nodes each)
const sp = [await lite.go(pos[0].fen, 400000), await full.go(pos[0].fen, 400000)], ratio = sp[0].nps / Math.max(1, sp[1].nps);
let npsFull = 1121383; try { npsFull = JSON.parse(readFileSync(process.env.CT_BACKUP, 'utf8')).meta.devices.phone.npsFull || npsFull; } catch (e) { /* the measured value of 2026-12-15 */ }
const npsLite = Math.round(npsFull * ratio);
const budgets = { analysis: [Math.max(120000, 0.35 * npsLite), Math.max(120000, 0.35 * npsFull)], review: [4 * npsLite, 4 * npsFull] };
console.log(`phone: full ${npsFull} nps (measured on his phone); lite x${ratio.toFixed(2)} here -> ${npsLite} nps`);
const out = {};
for (const [job, [nl, nf]] of Object.entries(budgets)) {
  let same = 0; console.log(`\n${job}: lite ${Math.round(nl)} nodes, full ${Math.round(nf)} nodes (the same time on the phone)`);
  for (const p of pos) {
    const a = await lite.go(p.fen, Math.round(nl)), b = await full.go(p.fen, Math.round(nf));
    if (a.bm === b.bm) same++;
    console.log(`  ${p.id.padEnd(16)} lite ${a.bm} (${a.score})  full ${b.bm} (${b.score})  ${a.bm === b.bm ? 'same' : 'DIFFERENT'}`);
  }
  out[job] = same; console.log(`  ${job}: the same best move in ${same} of ${pos.length}`);
}
lite.quit(); full.quit();
console.log('\n' + JSON.stringify(out));
