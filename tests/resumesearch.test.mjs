// The deep check's search goes on through a Retry (js/engine.js requeue, `resume`): stopped for a screen's search, it goes on with the
// engine's hash and the lines it already had, and at most 1.25x its nodes in all. Everything here is repeatable to the node: the lite engine on one thread, the
// hash emptied before the first run, and every run ended by a node count. A timed stop is not: it changes the depth by several plies either
// way, and one search with 10 % more or fewer nodes ends up to 2 plies deeper or shallower. A file of its own (its own engine).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LiteWorker, haveLite, uci } from '../tools/sfnode.mjs';

// (the speed is stored: otherwise every search measures it first, on another position)
const store = new Map([['engineKind', 'lite'], ['enps2:lite', '500000']]);
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
const RJ = JSON.parse(readFileSync(new URL('./fixtures/retry-reject.json', import.meta.url), 'utf8'));
const N = 1500000, HALF = N / 2;
const FEN = 'r1bq1rk1/pp2bppp/2n1pn2/3p4/2PP4/2N2N2/PP2BPPP/R2QKB1R w KQ - 0 9';

// What the engine is told and answers for one position. plan[i] changes its i-th run: `clear` empties the hash first; `nodes` searches that
// many instead of what was asked and drops the engine's 'stop', so the run ends exactly there.
let watched = null, workers = 0;
function watch(fen, plan) {
  let go; const started = new Promise(r => { go = r; });
  return watched = { fen, plan, runs: [], started, go, run: null, at: false, cleared: 0 };
}
class Tap extends LiteWorker {
  constructor() {
    super(); workers++;
    const up = this.c.onLine;
    this.c.onLine = l => {
      const run = watched?.run;
      if (run) { if (l.startsWith('info') && l.includes(' pv ') && l.includes(' score ')) run.lines.push(l); if (l.startsWith('bestmove')) watched.run = null; }
      up(l);
    };
  }
  postMessage(cmd) {
    const w = watched;
    if (!w) return super.postMessage(cmd);
    if (cmd === 'ucinewgame') w.cleared++;
    if (cmd.startsWith('position ')) w.at = cmd === 'position fen ' + w.fen;
    if (cmd === 'stop' && w.run) { w.run.stopped = true; if (w.run.held) return; }
    if (cmd.startsWith('go nodes ') && w.at) {
      const step = w.plan[w.runs.length] || {}, asked = +cmd.split(' ')[2];
      w.run = { asked, lines: [], held: !!step.nodes, stopped: false }; w.runs.push(w.run); w.go();
      if (step.clear) { super.postMessage('ucinewgame'); super.postMessage('position fen ' + w.fen); }
      return super.postMessage('go nodes ' + (step.nodes || asked));
    }
    super.postMessage(cmd);
  }
}
globalThis.Worker = Tap;
after(() => LiteWorker.killAll());

const nodesOf = lines => +/ nodes (\d+) /.exec(lines[lines.length - 1])[1];

test('a background search with resume, stopped for a screen\'s search, goes on where it stopped; without resume it starts over', { skip: !haveLite() && 'no engine' }, async () => {
  const engine = await import('../js/engine.js');
  await engine.search('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', { nodes: 20000 }); // the engine is up
  const once = await uci('lite', { hash: 32 }); const u = await once.go(FEN, N, 1, { fresh: true }); once.quit();
  const uDepth = engine.infoDepth(u.infos), uNodes = nodesOf(u.infos);

  // a background search of FEN that a screen's search stops in its first run
  const interrupted = async (plan, resume) => {
    const w = watch(FEN, plan);
    const bg = engine.search(FEN, { nodes: N, multipv: 1, bg: true, resume });
    await w.started;
    const fg = await engine.search(RJ.hang.fen, { nodes: 60000, multipv: 2, only: [RJ.hang.uci, RJ.hang.best] });
    assert.equal(fg.l.length, 2, 'the screen\'s search answers first');
    const r = await bg;
    watched = null;
    assert.equal(w.runs.length, 2, 'stopped once, run twice');
    assert.ok(w.runs[0].stopped, 'the engine was told to stop the background search');
    const runs = w.runs.map(x => ({ asked: x.asked, nodes: nodesOf(x.lines), depth: engine.infoDepth(x.lines) }));
    return { r, runs, cleared: w.cleared };
  };

  // 1. stopped halfway
  const c0 = engine.waiting().resumes;
  const a = await interrupted([{ clear: true, nodes: HALF }], true);
  const [one, two] = a.runs, w = engine.waiting(), rec = w.resumed[w.resumed.length - 1];
  assert.equal(w.resumes, c0 + 1, 'it went on once');
  assert.ok(one.nodes >= 0.3 * N, `stopped after ${one.nodes} nodes: enough that a restart would cost 1.3x or more`);
  assert.equal(two.asked, Math.round(Math.min(N, 1.25 * N - one.nodes)), 'the second run: all its nodes again, at most 1.25x in all');
  assert.ok(two.asked < N, 'so not a plain restart');
  assert.equal(a.cleared, 0, 'the hash is not emptied between the runs');
  assert.equal(workers, 1, 'nor the engine restarted');
  assert.ok(rec && rec.fen === FEN && rec.runs === 2 && rec.first === one.nodes && rec.spent === one.nodes + two.nodes, `the record of it: ${JSON.stringify(rec)}`);
  assert.deepEqual([rec.asked, rec.firstDepth], [two.asked, one.depth], 'the record the browser check (e2e/retry.mjs) reads');
  assert.ok(rec.spent <= 1.3 * uNodes, `its runs together: ${rec.spent} nodes, at most 1.3x the uninterrupted ${uNodes}`);
  assert.equal(a.r.l[0].dp, Math.max(one.depth, two.depth), 'the answer is the deeper of the two runs');
  assert.ok(a.r.l[0].pv.length >= 2, 'with its line');
  // (one case: on average a resumed search is 0.3 ply short of the uninterrupted one, js/engine.js; here the figures are fixed by the engine file)
  assert.ok(a.r.l[0].dp >= uDepth, `at least as deep as one uninterrupted run from the same empty hash: ${a.r.l[0].dp} vs ${uDepth}`);

  // 2. what it had is kept when the second run comes back shallower (here: the hash emptied and 2000 nodes)
  const b = await interrupted([{ clear: true, nodes: HALF }, { clear: true, nodes: 2000 }], true);
  assert.ok(b.runs[1].depth < b.runs[0].depth, `the second run is the shallower: ${b.runs[1].depth} vs ${b.runs[0].depth}`);
  assert.equal(b.r.l[0].dp, b.runs[0].depth, 'the lines of the run before the stop are the answer');

  // 3. without resume: it starts over (no resume counted), as before
  const c1 = engine.waiting().resumes;
  const c = await interrupted([{ clear: true, nodes: HALF }, { nodes: 20000 }], false);
  assert.equal(c.runs[1].asked, N, 'all its nodes again');
  assert.equal(engine.waiting().resumes, c1, 'a search without resume is not resumed');
});
