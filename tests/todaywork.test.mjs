import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { poolSteps } from '../js/todaywork.js';
import { punishPool, controlCandidates } from '../js/conv.js';
import { swapCandidates } from '../js/swap.js';
import { classifyGame } from '../js/core.js';

const read = f => JSON.parse(fs.readFileSync(f, 'utf8'));
// the games of a seed or backup file, each with its classification
function gamesIn(data) {
  const out = [], walk = v => {
    if (!v || typeof v !== 'object') return;
    if (Array.isArray(v.uci) && typeof v.color === 'string') { out.push(v); return; }
    Object.values(v).forEach(walk);
  };
  walk(data);
  return out;
}
const drain = gen => { let r, n = 0; while (!(r = gen.next()).done) n++; return { made: r.value, n }; };
const ids = list => list.map(x => x.id ?? `${x.g.id}-${x.ply}-${x.kind || ''}`);

function compare(games, name) {
  const eventsOf = g => (g.cls || {}).events || [], covered = g => g.id.length % 3 === 0, seen = [];
  const { made, n } = drain(poolSteps(games, eventsOf, { covered, each: (g, i) => seen.push(i) }));
  const punish = punishPool(games, eventsOf), open = controlCandidates(games.filter(g => !covered(g)), eventsOf), swap = swapCandidates(games, eventsOf);
  assert.deepEqual(made.punish, punish, name + ' punish');
  assert.deepEqual(ids(made.open), ids(open), name + ' controls');
  assert.deepEqual(ids(made.trouble), ids(swap.trouble), name + ' trouble');
  assert.deepEqual(ids(made.fine), ids(swap.fine), name + ' fine');
  assert.deepEqual(seen, games.map((g, i) => i), name + ' every game once');
  assert.ok(n >= games.length, name);
  return { punish: punish.length, open: open.length, trouble: swap.trouble.length, fine: swap.fine.length };
}

test('the sliced pools are the whole-list pools: no games, the shipped games', () => {
  compare([], 'empty');
  const games = gamesIn(read(new URL('../data/games-seed.json', import.meta.url)));
  const got = compare(games, 'seed');
  assert.ok(got.punish + got.trouble + got.fine > 20, JSON.stringify(got));
});

test('the sliced pools are the whole-list pools: synthetic games', () => {
  const base = gamesIn(read(new URL('../data/games-seed.json', import.meta.url)));
  const many = Array.from({ length: 300 }, (_, i) => ({ ...base[(i * 7) % base.length], id: 'syn' + i, color: i % 5 ? base[(i * 7) % base.length].color : 'b' }));
  compare(many, 'synthetic');
});

test('the sliced pools are the whole-list pools: the backup', { skip: !process.env.CT_BACKUP }, () => {
  // the account as the app has it: the shipped games and the backup's own
  const own = gamesIn(read(process.env.CT_BACKUP)), ids = new Set(own.map(g => g.id));
  const games = [...own, ...gamesIn(read(new URL('../data/games-seed.json', import.meta.url))).filter(g => !ids.has(g.id))];
  assert.ok(own.length > 0);
  for (const g of games) g.cls ||= classifyGame(g); // (a backup keeps the games; the app classifies them as it loads)
  const got = compare(games, 'backup');
  assert.ok(got.punish + got.trouble + got.fine > 0, JSON.stringify(got));
});
