// How many nodes does the first pass need before the review stops changing? (js/engine.js budget('first'); docs/notes/2026-12-26-first-pass.md)
// For a sample of the bundled games (their stored analysis left out), at each node budget: the app's own first pass (js/sync.js analyseQuick)
// with the app's own WASM engine (one thread, fixed nodes, the hash cleared per game and kept from move to move as in the app), then the deep
// check's own rule (js/core.js recheckPlies, 3 rounds) with ONE deep result per position, the same for every budget (computed once: DEEP
// nodes, hash cleared), and the review the app makes of that (js/review.js labels, accuracy and key moments, js/keyrev.js the moments asked,
// js/core.js classifyGame). Each budget is compared with the largest one; `REF-h` is the largest again with another hash size: what is noise.
// Positions of 7 pieces or fewer take the common deep result at every budget (the app asks the tablebase there).
//   node tools/first_pass.mjs run --dir DIR [--games 60] [--workers 6] [--search 120000,...]   resumable: what is in DIR is not searched
//        again; --search: the budgets below the reference still to be searched (what is in DIR of the others stays in the report)
//   --mt 250000,500000 [--threads 8]: those budgets again with the app's threaded build (`250000-t8`: the same node count over 8 threads)
//   node tools/first_pass.mjs report --dir DIR [--games 60]
import { fork } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { uci } from './sfnode.mjs';
import { searchFull } from './analib.mjs';
import { analyseQuick } from '../js/sync.js';
import { fensOf, recheckPlies, classifyGame, winFor } from '../js/core.js';
import { labelGame, accuracy, keyMoments, makeBook, s2Of, QUICK_DEPTH } from '../js/review.js';
import { momentPlies } from '../js/keyrev.js';
import { pieces } from '../js/tb.js';

const ROOT = new URL('..', import.meta.url).pathname;
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const DIR = arg('--dir', ''), NG = +arg('--games', 60), WORKERS = +arg('--workers', 6);
const KINDS = arg('--kinds', 'lite,full').split(',');
const REF = +arg('--ref', 2500000), MAXPLY = +arg('--plies', 64), NOISE = +arg('--noise', 20); // (the noise repeat: on the first NOISE games only)
const BUDGETS = arg('--budgets', '60000,120000,250000,500000,1000000').split(',').map(Number);
const SEARCH = arg('--search', '') ? arg('--search', '').split(',').map(Number) : BUDGETS;
const THREADS = +arg('--threads', 8), MT = arg('--mt', '') ? arg('--mt', '').split(',').map(Number) : [];
const VARIANTS = [{ name: String(REF), nodes: REF }, { name: REF + '-h', nodes: REF, other: true }, ...BUDGETS.map(n => ({ name: String(n), nodes: n })),
  ...MT.map(n => ({ name: `${n}-t${THREADS}`, nodes: n, threads: THREADS }))];
const DEEP = 5000000, EXT = 500000, TB_DEEP = 1000000;
const HASH = { lite: { quick: 32, other: 16 }, full: { quick: 64, other: 128 } };
const SEC_DEEP = { phone: 4, pc: 7 }; // what one position of the deep check costs (js/engine.js budget('deep'): 4 s on a phone, 7 s on a computer)

// the sample: half from each seed file, games of 20 to 64 plies (--plies), in the order of a hash of their id; only what the analysis starts from
const fnv = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h; };
function sample() {
  const files = ['data/games-seed.json', 'data/games-seed-bi-p.json'], out = [];
  for (const [k, f] of files.entries()) {
    const all = JSON.parse(readFileSync(join(ROOT, f), 'utf8')).filter(g => g.san.length >= 20 && g.san.length <= MAXPLY && !g.startFen);
    all.sort((a, b) => fnv(a.id) - fnv(b.id));
    out.push(...all.slice(0, Math.ceil(NG / files.length)).map((g, i) => ({ order: i * files.length + k, san: g.san, uci: g.uci, color: g.color, tc: g.tc, clk: g.clk, result: g.result })));
  }
  return out.sort((a, b) => a.order - b.order).slice(0, NG);
}
const variantsOf = i => VARIANTS.filter(v => !v.other || i < NOISE);
const fresh = g => ({ ...g, ev: [] });
const read = f => JSON.parse(readFileSync(f, 'utf8'));
const write = (f, x) => { writeFileSync(f + '.tmp', JSON.stringify(x)); renameSync(f + '.tmp', f); };
const quickFile = (kind, v, i) => join(DIR, `q-${kind}-${v.name}-${i}.json`);
const deepFile = (kind, i) => join(DIR, `r-${kind}-${i}.json`);
const cacheFile = (kind, i) => join(DIR, `c-${kind}-${i}.json`);

/* ---------- worker ---------- */
const engines = {};
const engine = async (kind, hash, tag = '', threads = 1) => (engines[kind + hash + tag + threads] ||= await uci(kind, { hash, threads }));
const clear = eng => eng.go('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 1, 1, { fresh: true });

async function quickJob(kind, v, i, g0) {
  const eng = await engine(kind, HASH[kind][v.other ? 'other' : 'quick'], '', v.threads);
  await clear(eng);
  let spent = 0, searches = 0;
  const counting = { go: (f, n, mp) => { spent += n; searches++; return eng.go(f, n, mp); } };
  const g = fresh(g0), t0 = Date.now();
  await analyseQuick(g, { search: (f, o) => searchFull(counting, f, o.nodes, o.multipv, o.nodes), budget: () => v.nodes });
  write(quickFile(kind, v, i), { ev: g.ev, spent, searches, ms: Date.now() - t0 });
}

// the common deep results of one game: per position, computed when first asked for and kept
async function deepJob(kind, i, g0) {
  const cache = existsSync(cacheFile(kind, i)) ? read(cacheFile(kind, i)) : {};
  const eng = await engine(kind, 64, 'deep'), glance = await engine('lite', 16, 'glance'), fens = fensOf(g0);
  const keep = () => write(cacheFile(kind, i), cache);
  const deep = async (p, nodes) => {
    const key = fens[p];
    if (!cache[key]) {
      await clear(eng);
      cache[key] = await searchFull(eng, key, nodes, key.split(' ')[1] === g0.color ? 3 : 1, EXT);
      keep();
    }
    return { ...cache[key], d: 1 };
  };
  const out = {};
  for (const v of VARIANTS) {
    if (!existsSync(quickFile(kind, v, i))) continue;
    const q = read(quickFile(kind, v, i)), g = { ...fresh(g0), ev: q.ev };
    let tb = 0, checked = 0;
    for (let p = 0; p < g.ev.length; p++) if (g.ev[p] && pieces(fens[p]) <= 7) { g.ev[p] = { ...(await deep(p, TB_DEEP)), tb: 1 }; tb++; }
    for (let round = 0; round < 3; round++) {
      const plies = recheckPlies(g); if (!plies.length) break;
      for (const p of plies) { g.ev[p] = await deep(p, DEEP); checked++; }
    }
    // the searches the labels wait on (Brilliant, Great): as js/app.js quickCheck
    for (let round = 0; round < 2; round++) {
      const waiting = labelGame(g).filter(e => e.quick); if (!waiting.length) break;
      for (const e of waiting) {
        const key = e.quick + ' ' + fens[e.ply];
        if (e.quick === 's2') {
          if (!cache[key]) { await clear(eng); const r = await searchFull(eng, fens[e.ply], DEEP, 2, EXT); cache[key] = s2Of(r); keep(); }
          g.ev[e.ply] = { ...g.ev[e.ply], s2: cache[key] };
        } else {
          if (!cache[key]) { cache[key] = (await glance.go(fens[e.ply], 0, 1, { fresh: true, depth: QUICK_DEPTH })).bestmove; keep(); }
          g.ev[e.ply] = { ...g.ev[e.ply], q: cache[key] };
        }
      }
    }
    out[v.name] = { ev: g.ev, checked, tb, spent: q.spent, searches: q.searches };
  }
  write(deepFile(kind, i), out);
}

if (process.argv[2] === 'worker') {
  const games = sample();
  process.on('message', async job => {
    if (!job) { process.exit(0); }
    try {
      if (job.type === 'quick') await quickJob(job.kind, VARIANTS.find(v => v.name === job.v), job.i, games[job.i]);
      else await deepJob(job.kind, job.i, games[job.i]);
      process.send({ done: job });
    } catch (e) { process.send({ error: String((e && e.stack) || e), job }); }
  });
  process.send({ ready: true });
}

/* ---------- run ---------- */
async function run() {
  mkdirSync(DIR, { recursive: true });
  const games = sample(), queue = [], left = {};
  console.log(`${games.length} games, ${games.reduce((n, g) => n + g.san.length + 1, 0)} positions; ${KINDS.join(', ')}; budgets ${VARIANTS.map(v => v.name).join(' ')}`);
  // game by game, both engines, so a partial run is already a comparison
  for (let i = 0; i < games.length; i++) for (const kind of KINDS) {
    const need = variantsOf(i).filter(v => (v.nodes === REF || v.threads || SEARCH.includes(v.nodes)) && !existsSync(quickFile(kind, v, i)));
    left[kind + i] = need.length;
    for (const v of need.sort((a, b) => b.nodes - a.nodes)) queue.push({ type: 'quick', kind, v: v.name, i });
    const made = existsSync(deepFile(kind, i)) ? read(deepFile(kind, i)) : {};
    if (!need.length && variantsOf(i).some(v => !made[v.name] && existsSync(quickFile(kind, v, i)))) queue.push({ type: 'deep', kind, i });
  }
  const total = queue.length; let done = 0; const t0 = Date.now();
  const front = [];
  await Promise.all(Array.from({ length: WORKERS }, () => new Promise(res => {
    const w = fork(new URL(import.meta.url).pathname, ['worker', ...process.argv.slice(3)]);
    const next = () => { const job = front.shift() || queue.shift(); if (job) w.send(job); else { w.send(null); res(); } };
    w.on('message', m => {
      if (m.error) console.log('failed', JSON.stringify(m.job), m.error);
      else if (m.done) {
        done++;
        const j = m.done;
        if (j.type === 'quick' && --left[j.kind + j.i] === 0) front.push({ type: 'deep', kind: j.kind, i: j.i });
        if (j.type === 'deep') console.log(`game ${j.i} ${j.kind} done (${done} jobs, ${Math.round((Date.now() - t0) / 60000)} min)`);
      }
      next();
    });
    w.on('exit', () => res());
  })));
  console.log(`${done} jobs done of ${total} quick in ${Math.round((Date.now() - t0) / 60000)} min`);
}

/* ---------- report ---------- */
const BAD = new Set(['mistake', 'miss', 'blunder']);
function review(g0, ev, book) {
  const g = { ...fresh(g0), ev }, labels = labelGame(g, { book });
  return { g, labels, asked: momentPlies(g, labels), km: keyMoments(g, labels).map(e => e.ply), acc: accuracy(g, { labels }), events: classifyGame(g).events };
}
// one-sided 95% upper bound of a share when k of n were seen (Clopper-Pearson): 0 of 28 lost still allows 10%
function upper(k, n) {
  if (!n || k >= n) return 1;
  const cdf = p => { let t = Math.pow(1 - p, n), sum = t; for (let i = 1; i <= k; i++) { t *= (n - i + 1) / i * p / (1 - p); sum += t; } return sum; };
  let lo = k / n, hi = 1;
  for (let j = 0; j < 40; j++) { const m = (lo + hi) / 2; if (cdf(m) > 0.05) lo = m; else hi = m; }
  return hi;
}
// 95% half-width of a ratio of sums over games (top[i] / bottom[i]): moves of one game are not independent, games are
function spread(pairs) {
  const n = pairs.length, B = pairs.reduce((s, p) => s + p[1], 0);
  if (n < 2 || !B) return NaN;
  const R = pairs.reduce((s, p) => s + p[0], 0) / B, v = pairs.reduce((s, p) => s + (p[0] - R * p[1]) ** 2, 0) / (n - 1);
  return 1.96 * Math.sqrt(v * n) / B;
}
const newRow = () => ({ n: 0, pos: 0, asked: 0, askedLost: 0, askedAdded: 0, askedGames: 0, firstGames: 0, km: 0, kmLost: 0, kmAdded: 0, ev: 0, evLost: 0, evAdded: 0, plies: 0, labels: 0, ownBad: 0, oppBad: 0, byKind: {}, accSum: 0, accN: 0, accMax: 0, acc1: 0, checked: 0, spent: 0, searches: 0, lostWhy: { unchecked: 0, checked: 0 }, lostDrop: [], perLabels: [], perAcc: [], perDeep: [] });
const pct = r => `${(100 * r.labels / r.plies).toFixed(1)} +-${(100 * spread(r.perLabels)).toFixed(1)}`;
const gap = r => `${(r.accSum / r.accN).toFixed(2)} +-${spread(r.perAcc).toFixed(2)}/${r.accMax.toFixed(1)} (${r.acc1} of ${r.accN})`;
function quickAlone(kind, have, games, book) {
  const rows = {};
  for (const i of have) {
    const ref = review(games[i], read(quickFile(kind, VARIANTS[0], i)).ev, book);
    for (const v of variantsOf(i).filter(v => v.name !== String(REF))) {
      if (!existsSync(quickFile(kind, v, i))) continue;
      compare(rows[v.name] ||= newRow(), games[i], ref, review(games[i], read(quickFile(kind, v, i)).ev, book));
    }
  }
  return rows;
}
// events, move labels and accuracy of one review against another, added to the row
function compare(r, g, ref, x) {
  const before = { labels: r.labels, plies: r.plies, accSum: r.accSum, accN: r.accN };
  const plies = l => new Set(l.map(e => e.ply)), a = plies(ref.events), b = plies(x.events);
  r.ev = (r.ev || 0) + a.size;
  r.evLost += [...a].filter(p => !b.has(p)).length; r.evAdded += [...b].filter(p => !a.has(p)).length;
  for (let p = 0; p < g.san.length; p++) {
    const A = ref.labels[p], B = x.labels[p]; r.plies++;
    if (A.label === B.label) continue;
    r.labels++;
    if (r.byKind) { const k = `${A.label}>${B.label}`; r.byKind[k] = (r.byKind[k] || 0) + 1; }
    if (BAD.has(A.label) !== BAD.has(B.label)) { r.ownBad += A.color === g.color ? 1 : 0; r.oppBad += A.color === g.color ? 0 : 1; }
  }
  for (const side of ['w', 'b']) if (ref.acc[side] != null && x.acc[side] != null) { const gap = Math.abs(ref.acc[side] - x.acc[side]); r.accSum += gap; r.accN++; r.accMax = Math.max(r.accMax, gap); if (gap > 3) r.acc1++; }
  r.perLabels.push([r.labels - before.labels, r.plies - before.plies]); r.perAcc.push([r.accSum - before.accSum, r.accN - before.accN]);
}
function report() {
  const games = sample(), book = makeBook({ openings: read(join(ROOT, 'data/openings.json')) });
  const out = {};
  for (const kind of KINDS) {
    const have = games.map((g, i) => i).filter(i => existsSync(deepFile(kind, i)) && variantsOf(i).filter(v => v.nodes === REF || v.threads || SEARCH.includes(v.nodes)).every(v => read(deepFile(kind, i))[v.name]));
    if (!have.length) continue;
    const rows = {};
    for (const v of VARIANTS) rows[v.name] = newRow();
    let positions = 0;
    for (const i of have) {
      const data = read(deepFile(kind, i)), ref = review(games[i], data[String(REF)].ev, book);
      positions += games[i].san.length + 1;
      for (const v of variantsOf(i)) {
        const d = data[v.name], r = rows[v.name];
        if (!d) continue;
        const x = review(games[i], d.ev, book);
        r.n++; r.pos += games[i].san.length + 1;
        r.checked += d.checked; r.spent += d.spent; r.searches += d.searches; r.perDeep.push([d.checked - data[String(REF)].checked, 1]);
        const lost = ref.asked.filter(p => !x.asked.includes(p)), added = x.asked.filter(p => !ref.asked.includes(p));
        r.asked += ref.asked.length; r.askedLost += lost.length; r.askedAdded += added.length;
        if (lost.length || added.length) r.askedGames++;
        if (ref.asked[0] !== x.asked[0]) r.firstGames++;
        for (const p of lost) { r.lostWhy[d.ev[p] && d.ev[p].d && d.ev[p + 1] && d.ev[p + 1].d ? 'checked' : 'unchecked']++; r.lostDrop.push(Math.round(ref.labels[p].loss)); }
        r.km += ref.km.length; r.kmLost += ref.km.filter(p => !x.km.includes(p)).length; r.kmAdded += x.km.filter(p => !ref.km.includes(p)).length;
        compare(r, games[i], ref, x);
      }
    }
    console.log(`\n=== ${kind}: ${have.length} games, ${positions} positions (reference ${REF} nodes) ===`);
    console.log('nodes | games | Mnodes/game quick | searches/pos | deep pos/game (against the reference on the same games) | moments asked lost/added of N (95%: at most this share lost; games changed, first question changed) | all key moments lost/added of N | labels changed % | mistake-or-blunder flips own/opp | events lost/added of N | accuracy gap mean/max (sides >3)');
    for (const v of VARIANTS.filter(v => v.name !== String(REF))) {
      const r = rows[v.name], n = r.n;
      if (!n) continue;
      console.log(`${v.name} | ${n} | ${(r.spent / n / 1e6).toFixed(1)} | ${(r.searches / r.pos).toFixed(2)} | ${(r.checked / n).toFixed(1)} (${(r.perDeep.reduce((s, p) => s + p[0], 0) / n >= 0 ? '+' : '') + (r.perDeep.reduce((s, p) => s + p[0], 0) / n).toFixed(1)} +-${spread(r.perDeep).toFixed(1)}) | ${r.askedLost}/${r.askedAdded} of ${r.asked} (${(100 * upper(r.askedLost, r.asked)).toFixed(0)}%; ${r.askedGames}, ${r.firstGames}) | ${r.kmLost}/${r.kmAdded} of ${r.km} | ${pct(r)} | ${r.ownBad}/${r.oppBad} of ${r.plies} moves | ${r.evLost}/${r.evAdded} of ${r.ev} | ${gap(r)}`);
    }
    const alone = quickAlone(kind, have, games, book); // a game that keeps its first pass only (js/sync.js deepAuto): the two quick reviews compared
    const ref = rows[String(REF)];
    console.log(`${REF} | ${ref.n} | ${(ref.spent / have.length / 1e6).toFixed(1)} | ${(ref.searches / positions).toFixed(2)} | ${(ref.checked / have.length).toFixed(1)} | reference`);
    for (const v of VARIANTS.filter(v => v.name !== String(REF))) {
      const r = rows[v.name], top = Object.entries(r.byKind).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, c]) => `${k} ${c}`).join(', ');
      console.log(`  ${v.name}: asked lost with both ends checked ${r.lostWhy.checked} / not checked ${r.lostWhy.unchecked} (drops ${r.lostDrop.sort((a, b) => a - b).join(' ')}); ${top}`);
    }
    console.log('the first pass alone (no deep check), against its own largest budget:\nnodes | games | labels changed % | mistake-or-blunder flips own/opp | events lost/added of N | accuracy gap mean/max (sides >3)');
    for (const v of VARIANTS) { const r = alone[v.name]; if (r) console.log(`${v.name} | ${r.perLabels.length} | ${pct(r)} | ${r.ownBad}/${r.oppBad} of ${r.plies} moves | ${r.evLost}/${r.evAdded} of ${r.ev} | ${gap(r)}`); }
    out[kind] = { games: have.length, positions, rows, alone };
  }
  write(join(DIR, 'report.json'), out);
}

if (process.argv[2] === 'run') run(); else if (process.argv[2] === 'report') report();
