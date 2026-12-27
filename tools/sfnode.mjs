// Stockfish for node: the app's own engines (engine/stockfish-19-lite-single.js or engine/sf19-full.js, WASM; with `threads` the -mt builds)
// or native Stockfish, as a UCI child process. Used by tests/pv.test.mjs (as a Worker for js/engine.js) and by tools/make_pv_fixture.mjs, tools/repair_pv.mjs and
// tools/first_pass.mjs.
import { spawn } from 'node:child_process';
import { mkdtempSync, copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
export const NATIVE = process.env.CT_STOCKFISH || '/opt/homebrew/bin/stockfish';
const scripts = {}; // by name: the copy of an engine build that node can run
// The WASM builds are plain CommonJS; the repo is "type": "module", so each runs from a .cjs copy (same base name: it finds its .wasm by it).
// -mt: the app's threaded builds (node gives them SharedArrayBuffer and worker threads).
function liteScript(mt) {
  const name = mt ? 'sf19-lite-mt' : 'stockfish-19-lite-single';
  if (!scripts[name]) {
    const dir = mkdtempSync(join(tmpdir(), 'ct-sf-'));
    copyFileSync(join(ROOT, `engine/${name}.js`), join(dir, name + '.cjs'));
    copyFileSync(join(ROOT, `engine/${name}.wasm`), join(dir, name + '.wasm'));
    scripts[name] = join(dir, name + '.cjs');
  }
  return scripts[name];
}
// The full engine the same way: its 4 parts joined (what the page's fetch wrapper does) and the wrapper left out (node has no self.fetch to wrap).
function fullScript(mt) {
  const name = mt ? 'sf19-full-mt' : 'sf19-full';
  if (!scripts[name]) {
    const dir = mkdtempSync(join(tmpdir(), 'ct-sff-'));
    const js = readFileSync(join(ROOT, `engine/${name}.js`), 'utf8');
    writeFileSync(join(dir, name + '.cjs'), js.slice(js.indexOf('/*!')));
    writeFileSync(join(dir, name + '.wasm'), Buffer.concat([0, 1, 2, 3].map(i => readFileSync(join(ROOT, `engine/${name}-${i}.wasm`)))));
    scripts[name] = join(dir, name + '.cjs');
  }
  return scripts[name];
}
export const haveLite = () => existsSync(join(ROOT, 'engine/stockfish-19-lite-single.wasm'));
export const haveNative = () => existsSync(NATIVE);

function child(kind, mt = false) {
  const script = kind === 'native' ? null : kind === 'full' ? fullScript(mt) : liteScript(mt);
  const p = script ? spawn(process.execPath, [script], { cwd: dirname(script), stdio: ['pipe', 'pipe', 'ignore'] }) : spawn(NATIVE, [], { stdio: ['pipe', 'pipe', 'ignore'] });
  let buf = '';
  const out = { p, onLine: null };
  p.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (l && out.onLine) out.onLine(l); } });
  return out;
}

// A Worker for js/engine.js (postMessage / onmessage / terminate) that runs the lite engine in a child process.
// LiteWorker.killAll() ends every one still running (a test's `after`: a child process keeps node from exiting).
// None starts after it: js/engine.js starts a new engine when one stops answering, and on a loaded machine that came after `after` and the run never ended.
export class LiteWorker {
  constructor() { if (LiteWorker.closed) throw new Error('the engines are closed'); this.c = child('lite'); this.c.onLine = l => this.onmessage && this.onmessage({ data: l }); LiteWorker.all.add(this); }
  postMessage(cmd) { this.c.p.stdin.write(cmd + '\n'); }
  terminate() { LiteWorker.all.delete(this); try { this.c.p.kill(); } catch (e) { /* gone */ } }
  static killAll() { LiteWorker.closed = true; for (const w of [...LiteWorker.all]) w.terminate(); }
}
LiteWorker.all = new Set();

// A UCI engine with one call: go(fen, nodes, multipv) -> { infos (every info line with a PV, in order), bestmove }. { fresh: true } clears the
// hash first (ucinewgame); { depth: n } searches to that depth instead of a node count, { only: [uci] } only those moves.
export async function uci(kind = 'native', { hash = 64, threads = 1 } = {}) {
  const c = child(kind, threads > 1); let waiters = [];
  c.onLine = l => { for (const w of [...waiters]) w(l); };
  const send = s => c.p.stdin.write(s + '\n');
  const until = pred => new Promise(res => { const f = l => { if (pred(l)) { waiters = waiters.filter(x => x !== f); res(l); } }; waiters.push(f); });
  send('uci'); await until(l => l === 'uciok');
  if (threads > 1) send('setoption name Threads value ' + threads);
  send('setoption name Hash value ' + hash); send('isready'); await until(l => l === 'readyok');
  return {
    async go(fen, nodes, multipv = 1, { fresh = false, depth = 0, only = null } = {}) {
      const infos = []; const f = l => { if (l.startsWith('info') && l.includes(' pv ')) infos.push(l); }; waiters.push(f);
      if (fresh) { send('ucinewgame'); send('isready'); await until(l => l === 'readyok'); }
      const done = until(l => l.startsWith('bestmove'));
      send('setoption name MultiPV value ' + multipv); send('position fen ' + fen); send((depth ? 'go depth ' + depth : 'go nodes ' + nodes) + (only ? ' searchmoves ' + only.join(' ') : ''));
      const bm = await done; waiters = waiters.filter(x => x !== f);
      return { infos, bestmove: bm.split(' ')[1] };
    },
    quit() { try { send('quit'); } catch (e) { /* gone */ } setTimeout(() => { try { c.p.kill(); } catch (e) { /* gone */ } }, 500).unref(); },
  };
}
