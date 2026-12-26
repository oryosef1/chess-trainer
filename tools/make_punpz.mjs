// Makes data/conv-pz.json: punishments from the bundled puzzles (data/puzzles*.json) for drill D "Punish his mistake", used when the player's own
// games have too few (docs/specs/2026-12-16-converting.md). A puzzle row is [id, fen, "mistake reply ...", rating, themes].
//   node tools/make_punpz.mjs --count                  the candidates of the cheap filters, by rating and kind (no engine)
//   node tools/make_punpz.mjs [--raw raw.jsonl]        check them with native Stockfish and write the file (--raw: engine results kept, a rerun resumes)
import { readFileSync, writeFileSync, appendFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { Chess } from '../lib/chess.js';
import { winFor } from '../js/core.js';
import { pzRead, PZ_KINDS } from '../js/conv.js';
import { uci } from './sfnode.mjs';

const root = new URL('../', import.meta.url);
const arg = (name, d = null) => { const i = process.argv.indexOf(name); return i < 0 ? d : process.argv[i + 1]; };
export const RATINGS = { min: 700, max: 2399 };
const QUOTA = { hanging: 9, check: 11, quiet: 13, capture: 8, mate: 5 };   // per 100 rating points
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

// The cheap tests: a position that looks like one of his games (move 6 to 28, most pieces on, kings at home, no promoted pieces, material about
// level before the mistake) and a line that proves itself. -> { kind } or null
export function cheap(row) {
  const [, fen, moves, rating, themes] = row, T = themes.split(' ');
  if (rating < RATINGS.min || rating > RATINGS.max) return null;
  if (['endgame', 'veryLong', 'promotion', 'underPromotion'].some(t => T.includes(t))) return null;
  const no = +fen.split(' ')[5]; if (!(no >= 6 && no <= 28)) return null;
  const line = moves.split(' '); if (line.length < 2 || line.length > 8) return null;
  const before = new Chess(fen), solver = before.turn() === 'w' ? 'b' : 'w';
  let diff = 0; for (const r of before.board()) for (const p of r) if (p) diff += (p.color === solver ? 1 : -1) * VAL[p.type];
  if (Math.abs(diff) > 2) return null;
  const it = pzRead(row); if (!it) return null;
  const men = { w: {}, b: {} }; let all = 0;
  for (const [i, r] of new Chess(it.fenAfter).board().entries()) for (const p of r) if (p) {
    all++; men[p.color][p.type] = (men[p.color][p.type] || 0) + 1;
    if (p.type === 'k' && (p.color === 'w' ? 8 - i > 2 : 8 - i < 7)) return null;
  }
  if (all < 22) return null;
  for (const m of Object.values(men)) {
    if ((m.q || 0) > 1 || ['r', 'n', 'b'].some(t => (m[t] || 0) > 2) || (m.p || 0) < 5) return null;
    if (['q', 'r', 'n', 'b'].reduce((a, t) => a + (m[t] || 0), 0) < 4) return null;
  }
  // taking back what he has just taken is no question
  const a = line[0], b = line[1]; if (it.credit && a.slice(2, 4) === b.slice(2, 4)) return null;
  // nor is a queen that can simply be taken (a mate is a question whatever it takes)
  if (it.kind !== 'mate' && new Chess(it.fenAfter).get(it.answer.slice(2, 4))?.type === 'q') return null;
  return it.proof ? { kind: it.kind } : null;
}

const hash = s => createHash('sha1').update(s).digest('hex');
function candidates() {
  const rows = ['puzzles-low', 'puzzles', 'puzzles-high'].flatMap(f => JSON.parse(readFileSync(new URL(`data/${f}.json`, root), 'utf8')));
  const buckets = new Map(), seen = new Set();
  for (const row of rows) {
    if (seen.has(row[0])) continue; seen.add(row[0]);
    const c = cheap(row); if (!c) continue;
    const key = `${Math.floor(row[3] / 100) * 100} ${c.kind}`;
    (buckets.get(key) || buckets.set(key, []).get(key)).push({ row, kind: c.kind });
  }
  for (const L of buckets.values()) L.sort((x, y) => hash(x.row[0]).localeCompare(hash(y.row[0])));   // (the same choice on every run)
  return buckets;
}

// the lines of an `info` list: the last one of each multipv index, the value from White's side (as the app keeps it)
function linesOf(infos, fen) {
  const flip = fen.split(' ')[1] === 'b' ? -1 : 1, by = new Map();
  for (const l of infos) {
    const m = / score (cp|mate) (-?\d+)/.exec(l), k = +(/ multipv (\d+)/.exec(l)?.[1] || 1), pv = l.split(' pv ')[1];
    if (m && pv && !/ (lowerbound|upperbound) /.test(l)) by.set(k, { t: m[1] === 'mate' ? 'm' : 'c', v: flip * +m[2], uci: pv.split(' ')[0] });
  }
  return [...by.keys()].sort((a, b) => a - b).map(k => by.get(k));
}

// The engine's say: before the mistake the game was open (his chance 20 to 70), after it the puzzle's move is the best, clearly winning (70 or
// more) and the only move within 10 points of it. -> [[uci, win], ...] or a reason it is left out
export function judge(row, raw) {
  const it = pzRead(row), me = it.color, him = me === 'w' ? 'b' : 'w';
  const w0 = 100 - winFor(raw.before[0], him);
  if (!(w0 >= 20 && w0 <= 70)) return 'was not open';
  const lines = raw.after.map(l => [l.uci, Math.round(winFor(l, me) * 10) / 10]);
  if (!lines.length || lines[0][0] !== it.answer) return 'another best move';
  const top = lines[0][1];
  if (top < 70 || top - w0 < 20) return 'not clearly winning';
  if (lines.length > 1 && lines[1][1] >= top - 10) return 'a second move as good';
  return lines;
}

async function main() {
  const buckets = candidates(), keys = [...buckets.keys()].sort((a, b) => parseInt(a, 10) - parseInt(b, 10) || a.localeCompare(b));
  if (process.argv.includes('--count')) { for (const k of keys) console.log(k, buckets.get(k).length); console.log('all', keys.reduce((a, k) => a + buckets.get(k).length, 0)); return; }
  const rawFile = arg('--raw'), raw = new Map();
  if (rawFile && existsSync(rawFile)) for (const l of readFileSync(rawFile, 'utf8').split('\n')) if (l) { const r = JSON.parse(l); raw.set(r.id, r); }
  const items = [], drops = {}, engines = await Promise.all(Array.from({ length: +arg('--procs', 3) }, () => uci('native', { hash: 64 })));
  const queue = [...keys]; let done = 0;
  await Promise.all(engines.map(async sf => {
    for (let key; (key = queue.shift()); ) {
      const want = QUOTA[key.split(' ')[1]]; let got = 0;
      for (const { row, kind } of buckets.get(key)) {
        if (got >= want) break;
        let r = raw.get(row[0]);
        if (!r) {
          const it = pzRead(row);
          r = { id: row[0], before: linesOf((await sf.go(row[1], 200000, 1, { fresh: true })).infos, row[1]), after: linesOf((await sf.go(it.fenAfter, 1000000, 6)).infos, it.fenAfter) };
          raw.set(r.id, r); if (rawFile) appendFileSync(rawFile, JSON.stringify(r) + '\n');
        }
        const lines = judge(row, r);
        if (typeof lines === 'string') { drops[lines] = (drops[lines] || 0) + 1; continue; }
        items.push([row[0], row[1], row[2], row[3], PZ_KINDS.indexOf(kind), lines]); got++;
        if (++done % 100 === 0) console.log(done, 'kept');
      }
    }
  }));
  for (const sf of engines) sf.quit();
  items.sort((a, b) => a[3] - b[3] || a[0].localeCompare(b[0]));
  const about = 'Punishments from data/puzzles*.json for drill D: [puzzle id, fen before the mistake, mistake and punishment (uci), rating, kind, engine lines after the mistake [uci, win]]. Made by tools/make_punpz.mjs.';
  writeFileSync(new URL('data/conv-pz.json', root), `{"about":${JSON.stringify(about)},"items":[\n${items.map(x => JSON.stringify(x)).join(',\n')}\n]}\n`);
  const by = {}; for (const x of items) by[PZ_KINDS[x[4]]] = (by[PZ_KINDS[x[4]]] || 0) + 1;
  console.log(items.length, 'items', by, 'left out', drops);
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
