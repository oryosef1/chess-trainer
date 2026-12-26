// His threats, the Measure (docs/specs/2026-12-18-his-threats.md): missed threats and blunders his own move created, as shares of his counted
// blunders, by week, from the same code the app runs (classifyGame with g.thr). Run at weeks 4 and 8 after the merge.
//   CT_BACKUP=~/Downloads/chess-trainer-backup-<date>.json node tools/threat_measure.mjs [--from 2026-12-12] [--merge 2026-12-18] [--cache ~/chess-trainer-tools/thr-cache.json]
// Games: the owner's seed games and the backup's (rapid games only). A backup game without g.thr takes its searches from --cache when given
// (tools/threat_verify.py keys gameId:ply:n / :r); a game with no search of a moment counts that moment as not missed.
import { readFileSync } from 'node:fs';
import { classifyGame, wantGame } from '../js/core.js';
import { weekOf } from '../js/roast.js';

const arg = (k, d = null) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const from = arg('--from', '2026-12-12'), merge = arg('--merge', null), cachePath = arg('--cache', null);
const cache = cachePath ? JSON.parse(readFileSync(cachePath, 'utf8')) : null;
const seed = JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8'));
const have = new Set(seed.map(g => g.id)), games = [...seed];
if (process.env.CT_BACKUP) for (const g of JSON.parse(readFileSync(process.env.CT_BACKUP, 'utf8')).games || []) if (!have.has(g.id) && g.ev && g.ev.length && !g.pending) games.push(g);
const MAT = new Set(['hung', 'ignored', 'tactic', 'miscount', 'trade']);
const day = t => new Date(t * 1000).toLocaleDateString('en-CA', { timeZone: 'Asia/Jerusalem' });
const rows = new Map(), add = (k, x) => { const r = rows.get(k) || { games: 0, counted: 0, missed: 0, created: 0, prep: 0 }; for (const [a, b] of Object.entries(x)) r[a] += b; rows.set(k, r); };
let searched = 0;
for (const g of games) {
  if (!wantGame(g.tc, 'rapid')) continue;
  if (!g.thr && cache) { const p = {}; for (const k of Object.keys(cache)) { const [id, ply, t] = k.split(':'); if (id !== g.id) continue; (p[ply] ||= {})[t === 'n' ? 'nm' : 'r'] = cache[k]; } if (Object.keys(p).length) g.thr = { v: 1, p }; }
  if (g.thr) searched++;
  const ev = classifyGame(g).events.filter(e => e.sev === 'blunder' && e.kind !== 'deep');
  const x = { games: 1, counted: ev.length, missed: ev.filter(e => e.thr === 'missed').length, created: ev.filter(e => e.thr !== 'missed' && MAT.has(e.kind)).length, prep: ev.filter(e => e.prep).length };
  const d = day(g.end), keys = [weekOf(g.end * 1000).key, 'all'];
  if (d >= from && (!merge || d < merge)) keys.push(`baseline ${from}${merge ? ' to ' + merge : ''}`);
  if (merge && d >= merge) keys.push(`after ${merge}`);
  for (const k of keys) add(k, x);
}
const pct = (a, b) => (b ? (100 * a / b).toFixed(1) + '%' : '-');
console.log(`${games.length} games (${searched} with threat searches); missed = a threat was on the board and he lost to it; created = his own move made the loss`);
console.table([...rows.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([k, r]) => ({ week: k, games: r.games, counted: r.counted, missed: r.missed, 'missed %': pct(r.missed, r.counted), created: r.created, 'created %': pct(r.created, r.counted), 'prep %': pct(r.prep, r.counted) })));
