// The engine of a shared game's page: the small one-thread Stockfish (engine/stockfish-19-lite-single.js and its .wasm, about 1.9 MB), in a worker
// of its own, fetched only when a position is first asked for. One thread and no SharedArrayBuffer, so it runs on a page without the isolation
// headers (GitHub Pages sends none). One position at a time: asking for another, or stop(), ends the search under way. It runs on the device;
// nothing is sent anywhere. The app's own engine (js/engine.js: two engines, threads, a queue, node budgets) is not loaded.
import { pickLines } from './pv.js';

export const FILE = 'engine/stockfish-19-lite-single.js', WASM = 'engine/stockfish-19-lite-single.wasm';
export const DEPTH = 18, MOVETIME = 2500; // a search ends at the first of the two
export const SHOW_DEPTH = 8; // a shallower evaluation is not shown: it jumps about

// o: change() is called when the state changes. state(): 'off' (never asked) | 'loading' | 'ready' | 'failed'.
// Worker, fetch and the limits are handed in by the tests. wait: ms for the engine to start; quick: the limit once its file does not answer.
export function pageEngine({ change = () => {}, Worker = globalThis.Worker, fetch = globalThis.fetch, wait = 60000, quick = 8000, stuck = 20000 } = {}) {
  let w = null, state = 'off', boot = 0, watch = 0, born = 0;
  let want = null, run = null; // want: the position asked for and not yet sent; run: the one being searched
  const cache = new Map(); // position key -> { line, depth } of a finished search
  const say = s => { if (state !== s) { state = s; change(); } };
  const send = c => w.postMessage(c);
  const kill = () => { clearTimeout(boot); clearTimeout(watch); born++; try { if (w) w.terminate(); } catch (e) { /* gone */ } w = null; run = null; };
  const fail = () => { kill(); want = null; say('failed'); };
  const limit = ms => { clearTimeout(boot); boot = setTimeout(fail, ms); };
  function next() {
    if (state !== 'ready' || run || !want) return;
    run = want; want = null; run.last = null;
    send('position fen ' + run.fen + (run.moves.length ? ' moves ' + run.moves.join(' ') : ''));
    send(`go depth ${DEPTH} movetime ${MOVETIME}`);
    watch = setTimeout(fail, stuck);
  }
  function hear(l) {
    if (l === 'uciok') { send('setoption name Hash value 16'); send('isready'); return; }
    if (l === 'readyok') { clearTimeout(boot); say('ready'); next(); return; }
    if (!run) return;
    if (l.startsWith('info')) {
      const x = l.includes(' score ') && l.includes(' pv ') && !/ (lower|upper)bound /.test(l) ? pickLines([l], run.at)[0] : null;
      if (!x) return;
      run.last = { line: x, depth: x.dp || 0 };
      if (!run.dropped && (x.dp >= SHOW_DEPTH || x.t === 'm')) run.tell(run.last);
    } else if (l.startsWith('bestmove')) {
      const r = run; run = null; clearTimeout(watch);
      if (!r.dropped && r.last) { cache.set(r.key, r.last); r.tell(r.last); }
      next();
    }
  }
  function start() {
    const me = ++born; say('loading');
    try { w = new Worker(FILE); } catch (e) { return fail(); }
    w.onmessage = e => { if (born === me) hear(String(e.data)); };
    w.onerror = e => { if (e && e.preventDefault) e.preventDefault(); if (born === me) fail(); };
    limit(wait);
    // (a .wasm that cannot be fetched raises no error on the worker: the wait is cut short then, not given up, for the file may be in a cache)
    if (fetch) Promise.resolve(fetch(WASM, { method: 'HEAD' })).then(r => r.ok, () => false).then(ok => { if (!ok && born === me && state === 'loading') limit(quick); }, () => {});
    send('uci');
  }
  function drop() { want = null; if (run && !run.dropped) { run.dropped = true; send('stop'); } }
  return {
    state: () => state,
    // the position: `fen` after `moves` (uci words); `at` is its own FEN. tell({ line: { t, v, pv, dp }, depth }) with the best line so far,
    // White's view; at once when this position was searched before
    analyse({ fen, moves, at }, tell) {
      const key = `${fen} ${moves.join(' ')}`;
      if (cache.has(key)) { drop(); tell(cache.get(key)); return; }
      if (state === 'failed') return;
      if (run && run.key === key && !run.dropped) { run.tell = tell; want = null; return; }
      drop(); want = { key, fen, moves, at, tell };
      if (!w) start(); else next();
    },
    stop: drop,
    // after a failure: the next position asked for tries again (the network may be back)
    retry() { if (state === 'failed') state = 'off'; },
    busy: () => !!(run && !run.dropped) || !!want,
    dispose() { kill(); want = null; state = 'off'; },
  };
}
