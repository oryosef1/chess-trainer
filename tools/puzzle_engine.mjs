// The engine's say on every puzzle of data/puzzles*.json: at each of the solver's moves, the stored move's value and the best OTHER move's
// (native Stockfish, one thread a process, MultiPV 2). Resumable: one line per puzzle is appended, a rerun takes what is not there yet.
//   nice -n 15 node tools/puzzle_engine.mjs --out DIR [--procs 3] [--nodes 100000] [--first ids.json]   first pass -> DIR/engine.jsonl
//   nice -n 15 node tools/puzzle_engine.mjs --out DIR --deep ids.json [--nodes 2500000]                 those again, deeper -> DIR/deep.jsonl
//   nice -n 15 node tools/puzzle_engine.mjs --out DIR --null ids.json                                   "what if he could pass" -> DIR/null.jsonl
// A score is "c<centipawns>" or "m<moves to mate>", from the solver's side. A solver move is [ply, stored, best other uci, best other score]:
// ply counts the line from the solver's first move (0, 2, 4, ..). A stored move that mates is not searched: the other mating moves are named.
import { readFileSync, appendFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Chess } from '../lib/chess.js';
import { uci } from './sfnode.mjs';

const root = new URL('../', import.meta.url);
const arg = (name, d = null) => { const i = process.argv.indexOf(name); return i < 0 ? d : process.argv[i + 1]; };
export const puzzleRows = () => {
  const seen = new Map();
  for (const f of ['puzzles', 'puzzles-low', 'puzzles-high']) for (const r of JSON.parse(readFileSync(new URL(`data/${f}.json`, root), 'utf8'))) if (!seen.has(r[0])) seen.set(r[0], r);
  return seen;
};
const play = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
const uciOf = m => m.from + m.to + (m.promotion || '');

// The lines of one search: for each multipv index the value of the deepest iteration that has them all (bound lines are not read).
function linesOf(infos, n) {
  const depths = new Map();
  for (const l of infos) {
    if (/ (lowerbound|upperbound) /.test(l)) continue;
    const d = / depth (\d+)/.exec(l), s = / score (cp|mate) (-?\d+) /.exec(l + ' '), k = +(/ multipv (\d+)/.exec(l)?.[1] || 1), pv = l.split(' pv ')[1];
    if (!d || !s || !pv) continue;
    let at = depths.get(+d[1]); if (!at) depths.set(+d[1], (at = new Map()));
    at.set(k, { m: pv.split(' ')[0], s: (s[1] === 'mate' ? 'm' : 'c') + s[2] });
  }
  const all = [...depths.keys()].sort((a, b) => b - a);
  const d = all.find(x => depths.get(x).size >= n && new Set([...depths.get(x).values()].map(v => v.m)).size >= n) ?? all[0];
  return d == null ? [] : [...depths.get(d).entries()].sort((a, b) => a[0] - b[0]).map(x => x[1]);
}

async function solverMove(sf, fen, stored, nodes, ply) {
  const c = new Chess(fen), legal = c.moves({ verbose: true });
  const m = play(c, stored);
  if (c.isCheckmate()) return [ply, 'mate', ...legal.filter(x => x.san.endsWith('#') && uciOf(x) !== uciOf(m)).map(uciOf)];
  if (legal.length === 1) return [ply, 'only'];
  const two = linesOf((await sf.go(fen, nodes, 2)).infos, 2);
  let mine = two.find(x => x.m === stored), other = two.find(x => x.m !== stored);
  if (!mine) mine = linesOf((await sf.go(fen, nodes, 1, { only: [stored] })).infos, 1)[0];
  if (!mine || !other) return [ply, '?'];
  return [ply, mine.s, other.m, other.s];
}

async function judge(sf, row, nodes) {
  const [id, fen, moves] = row, line = moves.split(' '), c = new Chess(fen), out = [];
  play(c, line[0]);
  await sf.go(c.fen(), 1, 1, { fresh: true }); // (a clean table for each puzzle: a rerun gives the same lines)
  for (let i = 1; i < line.length; i += 2) {
    out.push(await solverMove(sf, c.fen(), line[i], nodes, i - 1));
    play(c, line[i]); if (line[i + 1]) play(c, line[i + 1]);
  }
  return { id, n: nodes, p: out };
}

// The position after the solver's move `ply` with the opponent to move, and the same with him passing (the solver to move again): zugzwang is
// a position that is won only because he has to move. ply -1: the puzzle's own position with the solver passing (what does the opponent threaten).
async function passing(sf, row, ply, nodes) {
  const line = row[2].split(' '), c = new Chess(row[1]);
  for (let i = 0; i <= ply + 1; i++) play(c, line[i]);
  if (c.inCheck() || c.isGameOver()) return null;
  const f = c.fen().split(' '); f[1] = f[1] === 'w' ? 'b' : 'w'; f[3] = '-';
  const l = linesOf((await sf.go(f.join(' '), nodes, 1, { fresh: true })).infos, 1)[0];
  return l ? { s: l.s, to: f[1], m: l.m } : null; // (from the side of `to`, the side that moves after the pass)
}

async function main() {
  const dir = arg('--out'); if (!dir) throw new Error('--out DIR');
  const rows = puzzleRows(), procs = +arg('--procs', 3);
  const mode = arg('--deep') ? 'deep' : arg('--null') ? 'null' : 'engine';
  const nodes = +arg('--nodes', mode === 'deep' ? 2500000 : mode === 'null' ? 300000 : 100000);
  const file = join(dir, mode + '.jsonl'), done = new Set();
  if (existsSync(file)) for (const l of readFileSync(file, 'utf8').split('\n')) if (l) { try { const r = JSON.parse(l); done.add(mode === 'null' ? r.id + ' ' + r.ply : r.id); } catch (e) { /* a cut last line */ } }
  let todo;
  if (mode === 'null') todo = JSON.parse(readFileSync(arg('--null'), 'utf8')).filter(([id, ply]) => !done.has(id + ' ' + ply));
  else {
    const first = arg('--first') ? JSON.parse(readFileSync(arg('--first'), 'utf8')) : [];
    const order = mode === 'deep' ? JSON.parse(readFileSync(arg('--deep'), 'utf8')) : [...new Set([...first, ...rows.keys()])];
    todo = order.filter(id => rows.has(id) && !done.has(id));
  }
  console.log(mode, nodes, 'nodes,', todo.length, 'to do,', done.size, 'done');
  let k = 0; const t0 = Date.now();
  const engines = await Promise.all(Array.from({ length: procs }, () => uci('native', { hash: 32 })));
  await Promise.all(engines.map(async sf => {
    for (let x; (x = todo[k++]) !== undefined; ) {
      let out;
      if (mode === 'null') { const [id, ply] = x; out = { id, ply, r: await passing(sf, rows.get(id), ply, nodes) }; }
      else out = await judge(sf, rows.get(x), nodes);
      appendFileSync(file, JSON.stringify(out) + '\n');
      if (k % 500 === 0) console.log(k, 'of', todo.length, Math.round((Date.now() - t0) / 1000), 's');
    }
  }));
  for (const sf of engines) sf.quit();
  console.log('finished', mode);
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
