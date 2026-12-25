// Every stored answer of an exercise that asks for a move, against native Stockfish, by the app's own rule (js/retry.js TOL + MARGIN,
// js/punwin.js CLEAR_WIN): a stored answer must be good, and a move the data calls wrong must not be.
//   node tools/check_answers.mjs [--depth 20] [--jobs 3] [--only struct,positional,lessons,conv,courses,models] [--match regexp] [--cache file]
// "CALLED WRONG BUT IS GOOD" on a course step or a structure plan is a move the app calls good too while asking for the lesson's move:
// read its sentence, it must not say the move is bad.
// Reads data/ and js/courses.js; writes only the cache. Exit 1 when something is off. Positions a tablebase settles (`exact`) are skipped.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Chess } from '../lib/chess.js';
import { winFor } from '../js/core.js';
import { TOL, MARGIN } from '../js/retry.js';
import { CLEAR_WIN } from '../js/punwin.js';
import { COURSES, CTRADES_STEPS } from '../js/courses.js';
import { uci as engine } from './sfnode.mjs';

const arg = (name, d) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : d; };
const DEPTH = +arg('depth', 20), JOBS = +arg('jobs', 3), ONLY = arg('only', ''), MATCH = arg('match', '');
const CACHE = arg('cache', path.join(os.tmpdir(), 'ct-check-answers.json'));
const ROOT = new URL('..', import.meta.url).pathname;
const read = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', f), 'utf8'));

// ---- what is stored: { set, at, fen, good: [uci], bad: [uci] }
const items = [];
const toUci = (fen, m) => {
  try { if (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)) return m; const r = new Chess(fen).move(m); return r.from + r.to + (r.promotion || ''); } catch (e) { return ''; }
};
const add = (set, at, fen, good = [], bad = []) => {
  const g = good.map(m => toUci(fen, m)), b = bad.map(m => toUci(fen, m));
  if ([...g, ...b].some(u => !u)) { console.log('ILLEGAL', at, fen, good, bad); process.exitCode = 1; }
  items.push({ set, at, fen, good: [...new Set(g.filter(Boolean))], bad: [...new Set(b.filter(u => u && !g.includes(u)))] });
};
for (const id of ['sicilian', 'iqp', 'caro', 'chain', 'sicblack', 'carlsbad']) {
  const d = read(`struct-${id}.json`);
  d.day4.forEach((x, i) => add('struct', `struct-${id} day4[${i}]`, x.fen, x.accept, x.plans.filter(p => !p.ok).flatMap(p => [p.move, ...(p.also || [])])));
  d.check.forEach(x => x.accept && add('struct', `struct-${id} check ${x.key}`, x.fen, x.accept));
  for (const [day, games] of Object.entries(d.games)) for (const g of games) {
    const c = new Chess(), at = new Map(g.moments.map(m => [m.ply, m]));
    g.san.forEach((san, ply) => { const m = at.get(ply); if (m) add('struct', `struct-${id} ${day} ply ${ply} ${m.san}`, c.fen(), m.accept); c.move(san); });
  }
}
read('positional.json').forEach(x => add('positional', `positional ${x.id}`, x.fen, [x.best, ...x.accept]));
const l2 = read('lessons2.json'); // (its `capture` list is not shown by the app: only the threat lesson reads the file)
l2.threat.forEach((x, i) => add('lessons', `lessons2 threat[${i}]`, x.fen, x.defend));
l2.threat.forEach((x, i) => add('lessons', `lessons2 threat[${i}] the threat`, x.nullFen, x.threat));
const conv = read('conv-lesson.json');
conv.examples.forEach(x => add('conv', `conv example ${x.key}`, x.fen, x.accept.map(a => a.san), [x.played]));
conv.simplify.forEach((x, i) => add('conv', `conv simplify[${i}]`, x.fen, x.accept));
[...COURSES.flatMap((c, k) => c.steps.map((s, i) => [`course ${c.id || k} step ${i}`, s])), ...CTRADES_STEPS.map((s, i) => [`trades step ${i}`, s])]
  .forEach(([at, s]) => s.t === 'find' && !s.exact && add('courses', at, s.fen, s.accept, Object.keys(s.wrong || {})));
read('models.json').forEach((g, k) => {
  const c = new Chess(), at = new Map(g.moments.map(m => [m.ply, m]));
  g.san.forEach((san, ply) => { const m = at.get(ply); if (m && m.accept) add('models', `models[${k}] ply ${ply} ${m.san || san}`, c.fen(), m.accept); c.move(san); });
});

// ---- the engine: the best move, then it and every named move together, to one depth
const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {};
const linesOf = (infos, fen) => {
  const w = fen.split(' ')[1] === 'w', by = new Map();
  for (const l of infos) {
    const m = l.match(/ multipv (\d+) .*?score (cp|mate) (-?\d+)( (lower|upper)bound)?.* pv (.+)$/);
    if (m && !m[4]) by.set(+m[1], { t: m[2] === 'cp' ? 'c' : 'm', v: (w ? 1 : -1) * +m[3], pv: m[6].split(' ') });
  }
  return [...by.values()];
};
async function judge(sf, it) {
  const me = it.fen.split(' ')[1], want = [...it.good, ...it.bad];
  const key = `${it.fen}|${DEPTH}|${[...want].sort().join(',')}`;
  if (!cache[key]) {
    const first = linesOf((await sf.go(it.fen, 0, 1, { depth: DEPTH, fresh: true })).infos, it.fen)[0];
    if (!first) return null;
    const only = [...new Set([first.pv[0], ...want])];
    const both = linesOf((await sf.go(it.fen, 0, only.length, { depth: DEPTH, only })).infos, it.fen);
    cache[key] = both.map(l => ({ u: l.pv[0], t: l.t, v: l.v, pv: l.pv.slice(0, 8) }));
  }
  const win = new Map(cache[key].map(l => [l.u, winFor(l, me)])), best = Math.max(...win.values());
  const top = [...win].find(([, w]) => w === best)[0];
  const good = u => win.get(u) >= best - TOL - MARGIN || win.get(u) >= CLEAR_WIN;
  return { top, best, win, wrongGood: it.good.filter(u => win.has(u) && !good(u)), goodBad: it.bad.filter(u => win.has(u) && good(u)) };
}

const todo = items.filter(it => (!ONLY || ONLY.split(',').includes(it.set)) && (!MATCH || new RegExp(MATCH).test(it.at)));
const san = (fen, u) => { try { return new Chess(fen).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }).san; } catch (e) { return u; } };
const out = [];
let next = 0, done = 0;
await Promise.all(Array.from({ length: JOBS }, async () => {
  const sf = await engine('native', { hash: 64 });
  while (next < todo.length) {
    const it = todo[next++], r = await judge(sf, it);
    if (++done % 50 === 0) { fs.writeFileSync(CACHE, JSON.stringify(cache)); console.error(`${done}/${todo.length}`); }
    if (!r) { out.push(`NO LINES ${it.at} ${it.fen}`); continue; }
    const said = u => `${san(it.fen, u)} ${Math.round(r.win.get(u))}%`;
    for (const u of r.wrongGood) out.push(`STORED ANSWER IS NOT GOOD  ${it.at}: ${said(u)}, best ${said(r.top)} | ${it.fen}`);
    for (const u of r.goodBad) out.push(`CALLED WRONG BUT IS GOOD    ${it.at}: ${said(u)}, best ${said(r.top)} | ${it.fen}`);
  }
  sf.quit();
}));
fs.writeFileSync(CACHE, JSON.stringify(cache));
console.log(out.sort().join('\n'));
console.log(`${todo.length} stored positions at depth ${DEPTH}: ${out.length} to look at`);
if (out.length) process.exitCode = 1;
