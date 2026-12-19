// The opening explorer's data build. Reads a lichess database month (.pgn.zst) as a stream, never unpacked, and counts what people play.
//   node tools/explorer/build.mjs count <file.pgn.zst> <workdir>   pass 1: how often each position comes up (a hash table of counts, workdir/counts.u8)
//   node tools/explorer/build.mjs agg   <file.pgn.zst> <workdir>   pass 2: for the positions seen often enough, each move's results by rating band
//   node tools/explorer/build.mjs shard <workdir> <outdir>         pass 3: prune, name the moves in SAN, write the shards and the manifest (tools/explorer/shard.mjs)
// Options: --limit N (stop after N kept games), --workers N (default 3, at most 4), --minseen N (pass 2 threshold on the pass 1 count, default 28).
// The file is untrusted data: it is only read as text and parsed; nothing in it is ever run. Start it as `nice -n 19 node --max-old-space-size=8192 ...`.
import { spawn } from 'node:child_process';
import { Worker } from 'node:worker_threads';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2), mode = args[0];
const opt = (name, d) => { const i = args.indexOf('--' + name); return i < 0 ? d : +args[i + 1]; };
if (mode === 'shard') { const { shard } = await import('./shard.mjs'); await shard(args[1], args[2], { minpos: opt('minpos', 30), minmove: opt('minmove', 3), few: opt('few', 3), shards: opt('shards', 1024), band: opt('band', 0) }); process.exit(0); }
if (mode !== 'count' && mode !== 'agg') { console.error('usage: build.mjs count|agg <file.pgn.zst> <workdir> | shard <workdir> <outdir>'); process.exit(2); }
const file = args[1], work = args[2], limit = opt('limit', Infinity), nworkers = Math.min(4, opt('workers', 3)), minseen = opt('minseen', 28);
mkdirSync(work, { recursive: true });
const TABLE = 1 << 28, PLIES = 24, MINPLIES = 4;
const table = new SharedArrayBuffer(TABLE);
if (mode === 'agg') new Uint8Array(table).set(readFileSync(join(work, 'counts.u8')));

const workers = [], pending = [], stats = { seen: 0, kept: 0, kind: 0, elo: 0, result: 0, short: 0 };
const ends = [];
for (let i = 0; i < nworkers; i++) {
  const w = new Worker(new URL('./worker.mjs', import.meta.url), { workerData: { mode, table, thr: minseen, out: join(work, `part-${i}.tsv`) }, resourceLimits: { maxOldGenerationSizeMb: 12000 } });
  const rec = { w, busy: 0, end: null }; workers.push(rec);
  w.on('message', m => { if (m.ack) { rec.busy--; wake(); } else if (m.end) { rec.end = m; ends.push(m); wake(); } });
  w.on('error', e => { console.error('worker', i, e); process.exit(1); });
}
let waiter = null; const wake = () => { if (waiter) { const f = waiter; waiter = null; f(); } };
let batch = [], next = 0;
async function flush() {
  if (!batch.length) return;
  for (;;) { // the first worker with fewer than 2 batches in flight
    for (let k = 0; k < nworkers; k++) { const r = workers[(next + k) % nworkers]; if (r.busy < 2) { next = (next + k + 1) % nworkers; r.busy++; r.w.postMessage({ games: batch }); batch = []; return; } }
    await new Promise(r => { waiter = r; });
  }
}

// ---- reading the PGN: header lines until the movetext line ----
const bandOf = a => a < 1400 ? 0 : a < 1800 ? 1 : 2;
let ev = '', we = 0, be = 0, res = '';
async function movetext(line) {
  stats.seen++;
  if (!/^Rated (Blitz|Rapid|Classical) /.test(ev)) { stats.kind++; return; }
  if (!(we >= 1000 && we <= 2300 && be >= 1000 && be <= 2300)) { stats.elo++; return; }
  const r = res === '1-0' ? 0 : res === '1/2-1/2' ? 1 : res === '0-1' ? 2 : -1; if (r < 0) { stats.result++; return; }
  const text = line.indexOf('{') >= 0 ? line.replace(/\{[^}]*\}/g, ' ') : line, toks = text.split(' '), sans = [];
  for (let t of toks) {
    if (!t) continue; const c = t.charCodeAt(0);
    if (c >= 48 && c <= 57) { t = t.replace(/^\d+\.+/, ''); if (!t) continue; if (/^(1-0|0-1|1\/2-1\/2)$/.test(t)) break; }
    else if (c === 36 || c === 42) continue; // $nag, *
    t = t.replace(/[?!+#]+$/, ''); if (t) sans.push(t);
    if (sans.length === PLIES) break;
  }
  if (sans.length < MINPLIES) { stats.short++; return; }
  stats.kept++;
  batch.push(bandOf(Math.round((we + be) / 2)) + '' + r + Math.round((we + be) / 2) + '|' + sans.join(' '));
  if (batch.length >= 1500) await flush();
}

const t0 = Date.now(); let tail = '', stop = false, lastLog = t0;
const z = spawn('zstd', ['-dc', '--long=31', file], { stdio: ['ignore', 'pipe', 'inherit'] });
z.stdout.setEncoding('latin1');
for await (const chunk of z.stdout) {
  const lines = (tail + chunk).split('\n'); tail = lines.pop();
  for (const line of lines) {
    const c = line.charCodeAt(0);
    if (c === 91) {
      if (line.startsWith('[Event "')) { ev = line.slice(8, -2); we = be = 0; res = ''; }
      else if (line.startsWith('[WhiteElo "')) we = +line.slice(11, -2);
      else if (line.startsWith('[BlackElo "')) be = +line.slice(11, -2);
      else if (line.startsWith('[Result "')) res = line.slice(9, -2);
    } else if (c === 49 && line.charCodeAt(1) === 46) { await movetext(line); if (stats.kept >= limit) { stop = true; break; } }
  }
  if (stop) { z.kill(); break; }
  if (Date.now() - lastLog > 30000) { lastLog = Date.now(); console.log(`${Math.round((lastLog - t0) / 1000)} s: seen ${stats.seen} kept ${stats.kept}`); }
}
await flush();
for (const r of workers) r.w.postMessage({ done: true });
while (ends.length < nworkers) await new Promise(r => { waiter = r; });
const tot = ends.reduce((a, e) => ({ games: a.games + e.games, plies: a.plies + e.plies, bad: a.bad + e.bad, visits: a.visits + e.visits, positions: a.positions + e.positions }), { games: 0, plies: 0, bad: 0, visits: 0, positions: 0 });
if (mode === 'count') writeFileSync(join(work, 'counts.u8'), new Uint8Array(table));
const summary = { mode, file, ...stats, ...tot, seconds: Math.round((Date.now() - t0) / 1000), limit: limit === Infinity ? null : limit, minseen };
writeFileSync(join(work, mode === 'count' ? 'pass1.json' : 'pass2.json'), JSON.stringify(summary, null, 1));
console.log(JSON.stringify(summary));
for (const r of workers) r.w.terminate();
process.exit(0);
