// Run candidates for the positional lessons through Stockfish and tools/lesson_concepts.mjs.
//   nice -n 15 node tools/lesson_mine.mjs <candidates.json> <results.jsonl> [--screen] [--quota n] [--shard i/n]
// candidates: [{ key, concept, fen, uci?, lastUci?, prevFen?, gid?, ... }]. A result line per candidate: { key, ok, why, best, accept, gap,
// win, top, other, nul, threat }. Written as it goes; a second run skips the keys already there. Searches are kept in
// <results>.searches.jsonl. Every candidate is first looked at quickly (100k nodes, looser cuts) and only a promising one gets the full check
// (2M nodes, MultiPV 4, the passed turn before and after); --screen skips that quick look (for positions that must be checked in full).
// --quota: stop taking a lesson once it has n that pass, and take one a game. --shard 0/2: every second candidate (to run two at once).
import fs from 'node:fs';
import { Chess } from '../lib/chess.js';
import { passFen } from '../js/see.js';
import { uci as engine } from './sfnode.mjs';
import { judge, ideaFails, ideaMoves, quietStatic, answers, loudMove, scoreOf, uciOf, SAME, MARGIN } from './lesson_concepts.mjs';

const [inFile, outFile] = process.argv.slice(2);
const DIRECT = process.argv.includes('--screen');
const opt = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const QUOTA = +opt('quota', 0);
const [SHARD, SHARDS] = opt('shard', '0/1').split('/').map(Number);
const FULL = { nodes: 2000000, pv: 4, nul: 1000000, threat: 500000, slack: SAME };
const QUICK = { nodes: 100000, pv: 3, nul: 60000, threat: 60000, slack: 0.2 };

const jsonl = f => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(JSON.parse) : []);
const cands = JSON.parse(fs.readFileSync(inFile, 'utf8'));
const done = new Set(jsonl(outFile).map(r => r.key));
const searchFile = outFile + '.searches.jsonl';
const dir = searchFile.slice(0, searchFile.lastIndexOf('/') + 1) || './';
const cache = new Map(fs.readdirSync(dir).filter(f => f.endsWith('.searches.jsonl')).flatMap(f => jsonl(dir + f)).map(r => [r.k, r.lines]));

const parse = infos => {
  const by = new Map();
  for (const l of infos) {
    if (/ (lowerbound|upperbound) /.test(l)) continue;
    const m = l.match(/ multipv (\d+) .*?score (cp|mate) (-?\d+) .* pv (.+)$/);
    if (m) by.set(+m[1], { uci: m[4].split(' ')[0], ...(m[2] === 'cp' ? { v: +m[3] / 100 } : { mate: +m[3] }), pv: m[4].split(' ').slice(0, 14) });
  }
  const out = [], seen = new Set();
  for (const l of [...by.entries()].sort((a, b) => a[0] - b[0]).map(x => x[1])) if (!seen.has(l.uci)) { seen.add(l.uci); out.push(l); }
  return out.sort((a, b) => scoreOf(b) - scoreOf(a));
};
async function search(sf, fen, nodes, multipv, only = null) {
  const k = `${fen}|${nodes}|${multipv}|${only ? [...only].sort().join(',') : ''}`;
  if (!cache.has(k)) {
    const lines = parse((await sf.go(fen, nodes, multipv, { fresh: true, only })).infos);
    cache.set(k, lines); fs.appendFileSync(searchFile, JSON.stringify({ k, lines }) + '\n');
  }
  return cache.get(k);
}

async function check(sf, x, how) {
  const ctx = { lastUci: x.lastUci || '', prevFen: x.prevFen || '' };
  const fail = why => ({ ok: false, why });
  // what needs no engine first
  if (x.uci) { const why = ideaFails(x.concept, x.fen, x.uci, ctx) || quietStatic(x.concept, x.fen, x.uci); if (why) return fail(why); }
  const idea = ideaMoves(x.concept, x.fen, ctx);
  if (!idea.length) return fail('no move shows the idea');
  if (!x.uci && idea.every(u => quietStatic(x.concept, x.fen, u))) return fail(quietStatic(x.concept, x.fen, idea[0]));
  const top = await search(sf, x.fen, how.nodes, how.pv);
  if (!top.length) return fail('no lines');
  const best = scoreOf(top[0]);
  const mine = x.uci ? top.find(l => l.uci === x.uci) : top.find(l => idea.includes(l.uci) && best - scoreOf(l) <= how.slack && !quietStatic(x.concept, x.fen, l.uci));
  if (!mine || best - scoreOf(mine) > how.slack) return { ...fail('the idea is not the best'), top: top.slice(0, 2) };
  const why = quietStatic(x.concept, x.fen, mine.uci);
  if (why) return { ...fail(why), top };
  const pass = passFen(x.fen);
  let nul = null;
  if (pass) {
    const l = (await search(sf, pass, how.nul, 1))[0];
    if (l) nul = l.mate != null ? { mate: -l.mate, pv: l.pv } : { v: -l.v, pv: l.pv };
  }
  // checks, captures and other answers the lines above may not reach
  const more = [], last = scoreOf(top[top.length - 1]), shown = new Set(top.map(l => l.uci));
  if (top.length >= how.pv) {
    const legal = new Chess(x.fen).moves({ verbose: true }).filter(m => !shown.has(uciOf(m)));
    const ask = legal.filter(m => (x.concept !== 'simplify' && best - last <= MARGIN && loudMove(m)) || (scoreOf(mine) - last <= SAME && answers(x.concept, x.fen, uciOf(m), ctx))).map(uciOf);
    if (ask.length) more.push(...await search(sf, x.fen, how.nodes, Math.min(2, ask.length), ask));
  }
  const data = { fen: x.fen, uci: mine.uci, ...ctx, top, more, nul };
  // the quick look keeps a move that is a little short of the best: the full search decides
  const judged = d => judge(x.concept, how !== QUICK ? d : { ...d, top: [{ ...mine, v: top[0].v, mate: top[0].mate }, ...top.filter(l => l.uci !== mine.uci)] });
  // what the move threatens, searched only when the rest has passed
  let r = judged({ ...data, threat: null });
  if (r.ok && x.concept !== 'simplify') {
    const k = new Chess(x.fen); k.move({ from: r.best.slice(0, 2), to: r.best.slice(2, 4), promotion: r.best[4] });
    const p = passFen(k.fen());
    data.threat = p ? (await search(sf, p, how.threat, 1))[0] || null : null;
    r = judged(data);
  }
  return { ...r, top, more, nul, threat: data.threat };
}
async function one(sf, x) {
  if (!DIRECT) { const q = await check(sf, x, QUICK); if (!q.ok) return { key: x.key, ok: false, why: 'quick look: ' + q.why }; }
  return { key: x.key, ...(await check(sf, x, FULL)) };
}

const todo = cands.filter((x, i) => i % SHARDS === SHARD && !done.has(x.key));
const count = {}, games = new Set(), byKey = new Map(cands.map(x => [x.key, x]));
const took = x => { if (!x) return; count[x.concept] = (count[x.concept] || 0) + 1; games.add(`${x.concept}:${x.gid}`); };
for (const r of jsonl(outFile)) if (r.ok) took(byKey.get(r.key));
console.log(`${todo.length} to do of ${cands.length}`);
let n = 0, ok = 0;
const sf = await engine('native', { hash: 64 });
for (const x of todo) {
  if (QUOTA && x.gid && ((count[x.concept] || 0) >= QUOTA || games.has(`${x.concept}:${x.gid}`))) continue;
  let r;
  try { r = await one(sf, x); } catch (e) { r = { key: x.key, ok: false, why: 'error: ' + e.message }; }
  fs.appendFileSync(outFile, JSON.stringify(r) + '\n');
  if (r.ok) { ok++; took(x); console.log('pass', x.key); }
  if (++n % 25 === 0) console.log(`${n}/${todo.length}, ${ok} pass`);
}
sf.quit();
console.log(`done: ${ok} pass of ${n}`);
