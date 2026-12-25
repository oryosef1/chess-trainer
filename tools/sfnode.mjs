// Stockfish for node: the app's own lite engine (engine/stockfish-19-lite-single.js, WASM) or native Stockfish, as a UCI child process.
// Used by tests/pv.test.mjs (as a Worker for js/engine.js) and by tools/make_pv_fixture.mjs and tools/repair_pv.mjs.
import { spawn } from 'node:child_process';
import { mkdtempSync, copyFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
export const NATIVE = process.env.CT_STOCKFISH || '/opt/homebrew/bin/stockfish';
let liteDir = null;
// The WASM build is plain CommonJS; the repo is "type": "module", so it runs from a .cjs copy (same base name: it finds its .wasm by it).
function liteScript() {
  if (!liteDir) {
    liteDir = mkdtempSync(join(tmpdir(), 'ct-sf-'));
    copyFileSync(join(ROOT, 'engine/stockfish-19-lite-single.js'), join(liteDir, 'stockfish-19-lite-single.cjs'));
    copyFileSync(join(ROOT, 'engine/stockfish-19-lite-single.wasm'), join(liteDir, 'stockfish-19-lite-single.wasm'));
  }
  return join(liteDir, 'stockfish-19-lite-single.cjs');
}
export const haveLite = () => existsSync(join(ROOT, 'engine/stockfish-19-lite-single.wasm'));
export const haveNative = () => existsSync(NATIVE);

function child(kind) {
  const p = kind === 'native' ? spawn(NATIVE, [], { stdio: ['pipe', 'pipe', 'ignore'] }) : spawn(process.execPath, [liteScript()], { cwd: liteDir || undefined, stdio: ['pipe', 'pipe', 'ignore'] });
  let buf = '';
  const out = { p, onLine: null };
  p.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (l && out.onLine) out.onLine(l); } });
  return out;
}

// A Worker for js/engine.js (postMessage / onmessage / terminate) that runs the lite engine in a child process.
// LiteWorker.killAll() ends every one still running (a test's `after`: a child process keeps node from exiting).
export class LiteWorker {
  constructor() { this.c = child('lite'); this.c.onLine = l => this.onmessage && this.onmessage({ data: l }); LiteWorker.all.add(this); }
  postMessage(cmd) { this.c.p.stdin.write(cmd + '\n'); }
  terminate() { LiteWorker.all.delete(this); try { this.c.p.kill(); } catch (e) { /* gone */ } }
  static killAll() { for (const w of [...LiteWorker.all]) w.terminate(); }
}
LiteWorker.all = new Set();

// A UCI engine with one call: go(fen, nodes, multipv) -> { infos (every info line with a PV, in order), bestmove }. { fresh: true } clears the
// hash first (ucinewgame); { depth: n } searches to that depth instead of a node count, { only: [uci] } only those moves.
export async function uci(kind = 'native', { hash = 64, threads = 1 } = {}) {
  const c = child(kind); let waiters = [];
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
