// Holds data/swaps.json to tools/swap_check.mjs: searches what is not stored yet, drops every row that fails, and fills the pool up again
// from Lichess puzzle positions (data/puzzles.json, CC0) that pass the same check. tools/make_swaps.py ends with it.
//   nice -n 15 node tools/swap_filter.mjs [--facts|--drop]   (--facts: only search and store the rows of both swap files;
//                                                           --drop: remove the failing rows of both files, add nothing)
// data/easy-swap.json has its own maker with the same check: node tools/make_easy.mjs swap
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { Chess } from '../lib/chess.js';
import { swapOf } from '../js/see.js';
import { uci } from './sfnode.mjs';
import { looksReal } from './make_easy.mjs';
import { NODES, key, loadStore, saveStore, engineFacts, recaptureFacts, swapFault, winPct } from './swap_check.mjs';

const root = new URL('../', import.meta.url);
const load = f => JSON.parse(readFileSync(new URL(f, root), 'utf8'));
const WORKERS = +process.env.SWAP_WORKERS || 3, TOTAL = 264, WANT = { wins: 90, even: 60 };
const verdict = net => (net > 0 ? 'wins' : net < 0 ? 'loses' : 'even');

const engines = await Promise.all(Array.from({ length: WORKERS }, () => uci('native', { hash: 64 })));
const store = loadStore();
let dirty = 0;
async function pool(jobs, fn) {
  let i = 0;
  await Promise.all(engines.map(async e => { while (i < jobs.length) { const j = i++; await fn(jobs[j], e, j); } }));
}
async function facts(rows) {
  const todo = rows.filter(r => { const f = store[key(r.fen, r.uci)]; return f === undefined || (f && !f.r); });
  let done = 0;
  await pool(todo, async (r, e) => {
    const k = key(r.fen, r.uci);
    if (store[k]) store[k].r = await recaptureFacts(e, r.fen, r.uci);
    else store[k] = await engineFacts(e, r.fen, r.uci);
    if (++dirty % 20 === 0) saveStore(store);
    if (++done % 50 === 0) console.log('searched', done, 'of', todo.length);
  });
  saveStore(store);
}

const swaps = load('data/swaps.json');
await facts([...swaps.items, ...load('data/easy-swap.json').items]);
if (process.argv.includes('--drop')) {
  for (const f of ['data/swaps.json', 'data/easy-swap.json']) {
    const file = load(f);
    const items = file.items.filter(r => {
      const why = swapFault(r.fen, r.uci, r.net, store[key(r.fen, r.uci)]);
      if (why) console.log('drop', f, r.n, verdict(r.net), why);
      return !why;
    });
    const count = v => items.filter(r => verdict(r.net) === v).length;
    const stats = file.stats && { ...file.stats, kept: items.length, free: items.filter(r => r.free).length, wins: count('wins'), even: count('even'), loses: count('loses') };
    writeFileSync(new URL(f, root), `{"about":${JSON.stringify(file.about)},${stats ? `"stats":${JSON.stringify(stats)},` : ''}"next":${file.next},"items":[\n${items.map(x => JSON.stringify(x)).join(',\n')}\n]}\n`);
    console.log(f, file.items.length, '->', items.length, 'wins', count('wins'), 'even', count('even'), 'loses', count('loses'));
  }
} else if (!process.argv.includes('--facts')) {
  const why = {};
  const items = swaps.items.filter(r => {
    const f = swapFault(r.fen, r.uci, r.net, store[key(r.fen, r.uci)]);
    if (f) { why[verdict(r.net)] = (why[verdict(r.net)] || 0) + 1; console.log('drop', r.n, r.net, f); }
    return !f;
  });
  console.log('dropped', JSON.stringify(why), 'kept', items.length);
  const count = v => items.filter(r => verdict(r.net) === v).length;
  const seen = new Set([...swaps.items, ...load('data/easy-swap.json').items].map(r => r.fen.split(' ')[0]));
  const targets = new Map();
  let next = Math.max(swaps.next || load('data/lessons2.json').capture.length, ...swaps.items.map(r => r.n + 1));
  const sha = s => createHash('sha1').update('swaps' + s).digest('hex');
  const rows = load('data/puzzles.json').filter(r => r[3] >= 1300).map(r => [sha(r[0]), r]).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(x => x[1]);
  const open = v => count('wins') + count('even') + count('loses') < TOTAL && (v === 'loses' ? count('loses') < TOTAL - WANT.wins - WANT.even : count(v) < WANT[v]);
  // one question from a puzzle: a capture that is answered (never a free piece), no check
  function* candidates() {
    for (const row of rows) {
      const c = new Chess(row[1]), first = row[2].split(' ')[0];
      c.move({ from: first.slice(0, 2), to: first.slice(2, 4), promotion: first[4] || 'q' });
      for (const fen of [row[1], c.fen()]) {
        if (seen.has(fen.split(' ')[0]) || !looksReal(fen) || new Chess(fen).inCheck()) continue;
        const list = new Chess(fen).moves({ verbose: true }).filter(m => m.captured && !m.promotion && !m.flags.includes('e')).sort((a, b) => sha(fen + a.from + a.to).localeCompare(sha(fen + b.from + b.to)));
        for (const m of list) {
          const u = m.from + m.to, S = swapOf(fen, u);
          if (!S || S.flags.check || S.seq.length < 2 || S.seq[0].piece === 'k' || !open(verdict(S.net))) continue;
          yield { fen, uci: u, net: S.net, S, target: S.seq[0].takes };
        }
      }
    }
  }
  const gen = candidates();
  while (items.length < TOTAL) {
    const batch = [];
    while (batch.length < 12) { const n = gen.next(); if (n.done) break; batch.push(n.value); }
    if (!batch.length) break;
    await pool(batch, async (x, e, j) => {
      if (swapFault(x.fen, x.uci, x.net, await engineFacts(e, x.fen, x.uci, 100000))) return;
      const f = await engineFacts(e, x.fen, x.uci, NODES);
      if (!swapFault(x.fen, x.uci, x.net, f)) batch[j].facts = f;
    });
    for (const x of batch) {
      const v = verdict(x.net), board = x.fen.split(' ')[0], tk = v + x.target;
      if (!x.facts || !open(v) || seen.has(board) || (targets.get(tk) || 0) >= Math.ceil((WANT[v] || 60) * 0.45)) continue;
      seen.add(board); targets.set(tk, (targets.get(tk) || 0) + 1);
      store[key(x.fen, x.uci)] = x.facts;
      items.push({ n: next++, fen: x.fen, uci: x.uci, net: x.net, len: x.S.seq.length, free: false, xray: x.S.flags.xray, pin: x.S.flags.pin, gap: Math.round(10 * (winPct(x.facts.b[0][2]) - winPct(x.facts.a[1]))) / 10 });
      if (items.length % 25 === 0) { saveStore(store); console.log('pool', items.length, 'wins', count('wins'), 'even', count('even'), 'loses', count('loses')); }
    }
  }
  saveStore(store);
  const stats = { kept: items.length, free: items.filter(r => r.free).length, wins: count('wins'), even: count('even'), loses: count('loses') };
  writeFileSync(new URL('data/swaps.json', root), `{"about":${JSON.stringify('tools/make_swaps.py and tools/swap_filter.mjs: capture positions of the old lesson and of Lichess puzzles (CC0), kept where the count, Stockfish (1M nodes) and the material of its line agree (tools/swap_check.mjs).')},"stats":${JSON.stringify(stats)},"next":${next},"items":[\n${items.map(x => JSON.stringify(x)).join(',\n')}\n]}\n`);
  console.log(JSON.stringify(stats));
}
if (process.argv.includes('--prune')) {   // after both makers: only the rows of the two files are kept
  const rows = [...load('data/swaps.json').items, ...load('data/easy-swap.json').items];
  saveStore(store, new Set(rows.map(r => key(r.fen, r.uci))));
}
for (const e of engines) e.quit();
