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
  const out = { p, onLine: null, onGone: null, gone: null };
  const end = why => { if (out.gone) return; out.gone = why; if (out.onGone) out.onGone(); };
  p.on('error', e => end('the engine did not start (' + e.code + ')')); p.on('exit', () => end('the engine stopped'));
  p.stdin.on('error', () => {}); // (a write to an engine that has gone: `end` says so)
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

// What may go to an engine: a position written in FEN characters and moves in UCI. Anything else (a line break starts a second command,
// and UCI has commands that write files) is refused before it is sent.
const FEN = /^[1-8pnbrqkPNBRQK]{1,8}(\/[1-8pnbrqkPNBRQK]{1,8}){7} [wb] (-|[KQkqA-Ha-h]{1,4}) (-|[a-h][36]) \d{1,4} \d{1,5}$/, MOVE = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
const count = n => Number.isInteger(n) && n >= 0;
export const SEARCH_MS = 600000; // the most one search (or the start of an engine) may take, unless the caller says less

// A UCI engine with one call: go(fen, nodes, multipv) -> { infos (every info line with a PV, in order), bestmove }. { fresh: true } clears the
// hash first (ucinewgame); { depth: n } searches to that depth instead of a node count, { only: [uci] } only those moves. A search that is not
// done in `limit` ms, or an engine that stops, rejects; the engine is then killed and every later call rejects too.
export async function uci(kind = 'native', { hash = 64, threads = 1, limit = SEARCH_MS } = {}) {
  const c = child(kind, threads > 1); let waiters = [], dead = null, fail = null;
  c.onLine = l => { for (const w of [...waiters]) w(l); };
  const die = why => { dead ||= why; try { c.p.kill('SIGKILL'); } catch (e) { /* gone */ } if (fail) fail(new Error(dead)); };
  c.onGone = () => die(c.gone);
  const send = s => c.p.stdin.write(s + '\n');
  const until = pred => new Promise(res => { const f = l => { if (pred(l)) { waiters = waiters.filter(x => x !== f); res(l); } }; waiters.push(f); });
  // `work` raced against the clock and the engine's death (one at a time)
  const timed = async work => {
    if (dead) throw new Error(dead);
    let t;
    try { return await new Promise((res, rej) => { fail = rej; t = setTimeout(() => die('the engine did not answer in time'), limit); work().then(res, rej); }); }
    finally { clearTimeout(t); fail = null; }
  };
  await timed(async () => {
    send('uci'); await until(l => l === 'uciok');
    if (threads > 1) send('setoption name Threads value ' + threads);
    send('setoption name Hash value ' + hash); send('isready'); await until(l => l === 'readyok');
  });
  return {
    async go(fen, nodes, multipv = 1, { fresh = false, depth = 0, only = null } = {}) {
      if (typeof fen !== 'string' || !FEN.test(fen)) throw new Error('not a position');
      if (!count(nodes) || !count(depth) || !count(multipv) || (only && !only.every(m => typeof m === 'string' && MOVE.test(m)))) throw new Error('not a search');
      const infos = []; const f = l => { if (l.startsWith('info') && l.includes(' pv ')) infos.push(l); };
      try {
        const bm = await timed(async () => {
          waiters.push(f);
          if (fresh) { send('ucinewgame'); send('isready'); await until(l => l === 'readyok'); }
          const done = until(l => l.startsWith('bestmove'));
          send('setoption name MultiPV value ' + multipv); send('position fen ' + fen); send((depth ? 'go depth ' + depth : 'go nodes ' + nodes) + (only ? ' searchmoves ' + only.join(' ') : ''));
          return done;
        });
        return { infos, bestmove: bm.split(' ')[1] };
      } finally { waiters = waiters.filter(x => x !== f); }
    },
    quit() { try { send('quit'); } catch (e) { /* gone */ } setTimeout(() => { try { c.p.kill(); } catch (e) { /* gone */ } }, 500).unref(); },
  };
}
