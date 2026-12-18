// Makes the analysis of the games a seed file does not have yet, offline, with the app's own steps (the seed's pipeline), so a profile with a
// seed (js/app.js SEEDS) never makes them on a phone. Resumable: every game's result is a file in --dir, never made twice.
//   node tools/seedgen.mjs fetch  --user bi-p --mode blitz [--months 2026/12,2026/11] [--seed data/games-seed-bi-p.json] [--dir DIR]
//        the Chess.com month files the app's import reads (js/sync.js monthUrls, or --months), read like the app's parsePgn does, minus the games the seed has
//   node tools/seedgen.mjs quick  --shard i/n [--dir DIR]    the first pass (js/sync.js analyseQuick): Stockfish 19 lite (the app's WASM build, run by node),
//        one thread, 100000 nodes at every position, MultiPV 3 for his moves and 1 for his opponent's, lines made 6+ plies long (js/pv.js)
//   node tools/seedgen.mjs deep   --shard i/n [--dir DIR]    the deep check (js/app.js deepCheck, rule js/core.js RECHECK_RULE): native Stockfish 19 (the full
//        net), 2,000,000 nodes at each key moment, round after round; the game is stamped g.deep like the app does (no tablebase: a seed has none).
//        --newest N: only the newest N games (the rest keep the quick pass, as the app's import does for older games)
//   node tools/seedgen.mjs merge  [--seed ...] [--dir DIR]    adds the finished games to the seed file (newest first); the rest of the seed's pipeline
//        (tools/seeds_all.mjs: repair, threats, classification, quick labels, skill facts) is run after it
// Options: --nodes N (first pass), --deep-nodes N, --hash MB. Native Stockfish: CT_STOCKFISH=path (tools/sfnode.mjs).
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { fensOf, recheckPlies, RECHECK_RULE } from '../js/core.js';
import { pickLines, fillLines, exactFirst } from '../js/pv.js';
import { monthUrls, splitPgn, keyIndex, findSame } from '../js/sync.js';
import { parseGame } from './seedlib.mjs';
import { uci } from './sfnode.mjs';

const arg = (k, d = null) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const cmd = process.argv[2];
const ROOT = new URL('..', import.meta.url).pathname;
const SEED = arg('--seed', ROOT + 'data/games-seed-bi-p.json');
const DIR = arg('--dir', ROOT + 'tools/.seed-new'), UA = 'chess-trainer-seed/1.0';
const NODES = +arg('--nodes', 100000), DEEP_NODES = +arg('--deep-nodes', 2000000);
const shard = (arg('--shard', '0/1')).split('/').map(Number);
const file = (sub, id) => `${DIR}/${sub}/${id}.json`;
mkdirSync(`${DIR}/q`, { recursive: true }); mkdirSync(`${DIR}/d`, { recursive: true });
const readJson = p => JSON.parse(readFileSync(p, 'utf8'));

/* ---- the engine as js/engine.js search({ full }) uses it ---- */
// one search + its repairs: a bound first line searched again (twice at most), short lines extended from where they end by a one-line search
async function searchFull(eng, fen, nodes, multipv, extNodes) {
  const one = async (f, n, mp) => { const r = await eng.go(f, n, mp); return { b: r.bestmove, l: pickLines(r.infos, f, mp) }; };
  let r = await one(fen, nodes, multipv);
  if (!r.l.length) return r;
  r = await exactFirst(r, () => one(fen, nodes, multipv));
  const more = async f => { const x = await one(f, extNodes, 1); return x.l[0] || null; };
  try { return { ...r, l: await fillLines(fen, r.l, more) }; } catch (e) { return r; }
}
const clean = e => (e ? { b: e.b, l: e.l.map(({ t, v, pv, dp }) => ({ t, v, pv, ...(e.d ? { dp } : {}) })), ...(e.d ? { d: 1 } : {}) } : e); // the seed keeps depth only on a deep line

async function runQuick() {
  const games = readJson(`${DIR}/new.json`).filter((g, k) => k % shard[1] === shard[0] && !existsSync(file('q', g.id)));
  console.log(`quick shard ${shard.join('/')}: ${games.length} games`);
  const eng = await uci('lite', { hash: 32 }), t0 = Date.now(); let n = 0;
  for (const g of games) {
    let fens; try { fens = fensOf(g); } catch (e) { console.log('  left out (moves do not play from the start):', g.id); continue; }
    const ev = [];
    await eng.go(fens[0], 1, 1, { fresh: true });
    for (let i = 0; i < fens.length; i++) {
      if (new Chess(fens[i]).isGameOver()) { ev.push(null); continue; }
      const mine = fens[i].split(' ')[1] === g.color;
      ev.push(clean(await searchFull(eng, fens[i], NODES, mine ? 3 : 1, NODES)));
    }
    writeFileSync(file('q', g.id), JSON.stringify(ev)); n++;
    if (n % 5 === 0) console.log(`  ${n}/${games.length}, ${((Date.now() - t0) / n / 1000).toFixed(0)} s a game`);
  }
  eng.quit(); console.log(`quick shard ${shard.join('/')} done: ${n} games in ${Math.round((Date.now() - t0) / 1000)} s`);
}
async function runDeep() {
  // the newest --newest N games only (default all): the deep check is most of a game's time, and the newest games are the ones read first
  const all = readJson(`${DIR}/new.json`).sort((a, b) => b.end - a.end).slice(0, +arg('--newest', 1e9));
  const games = all.filter((g, k) => k % shard[1] === shard[0] && existsSync(file('q', g.id)) && !existsSync(file('d', g.id)));
  if (process.argv.includes('--reverse')) games.reverse(); // (a second worker on the same shard, from its far end)
  console.log(`deep shard ${shard.join('/')}: ${games.length} games`);
  const eng = await uci('native', { hash: +arg('--hash', 128) }), t0 = Date.now(); let n = 0, keys = 0;
  for (const g of games) {
    if (existsSync(file('d', g.id))) continue; // (done meanwhile by another worker)
    g.ev = readJson(file('q', g.id)); const fens = fensOf(g);
    await eng.go(fens[0], 1, 1, { fresh: true });
    for (let round = 0; round < 3; round++) {
      const plies = recheckPlies(g); if (!plies.length) break;
      for (const i of plies) {
        const mine = fens[i].split(' ')[1] === g.color;
        const r = await searchFull(eng, fens[i], DEEP_NODES, mine ? 3 : 1, 100000);
        if (!r.l.length) throw new Error('empty deep search ' + g.id + ':' + i);
        g.ev[i] = clean({ ...r, d: 1 }); keys++;
      }
    }
    writeFileSync(file('d', g.id), JSON.stringify({ ev: g.ev, deep: { engine: 'sf19-full-single', nodes: DEEP_NODES, at: Date.now(), r: RECHECK_RULE } })); n++;
    if (n % 3 === 0) console.log(`  ${n}/${games.length}, ${((Date.now() - t0) / n / 1000).toFixed(0)} s a game, ${(keys / n).toFixed(1)} key plies`);
  }
  eng.quit(); console.log(`deep shard ${shard.join('/')} done: ${n} games in ${Math.round((Date.now() - t0) / 1000)} s`);
}

if (cmd === 'fetch') {
  const user = arg('--user').toLowerCase(), mode = arg('--mode', 'rapid');
  const urls = arg('--months') ? arg('--months').split(',').map(m => `https://api.chess.com/pub/player/${user}/games/${m}/pgn`) : monthUrls(user);
  const have = readJson(SEED), ids = new Set(have.map(g => g.id)), idx = keyIndex(have);
  let text = '';
  for (const u of urls) { const r = await fetch(u, { headers: { 'User-Agent': UA } }); if (!r.ok) throw new Error(u + ' ' + r.status); text += (await r.text()) + '\n\n'; console.log(u, 'ok'); }
  const out = [], seen = new Set(); let read = 0, same = 0;
  for (const b of splitPgn(text)) {
    let g = null; try { g = parseGame(b, user, mode); } catch (e) { /* unreadable */ }
    if (!g) continue; read++;
    if (ids.has(g.id) || findSame(idx, g)) { same++; continue; }
    if (seen.has(g.id)) continue; seen.add(g.id); out.push(g);
  }
  out.sort((a, b) => a.end - b.end);
  writeFileSync(`${DIR}/new.json`, JSON.stringify(out));
  console.log(`${read} games the import would take, ${same} already in the seed, ${out.length} new (${new Date(out[0].end * 1000).toISOString()} .. ${new Date(out.at(-1).end * 1000).toISOString()})`);
} else if (cmd === 'quick') await runQuick();
else if (cmd === 'deep') await runDeep();
else if (cmd === 'merge') {
  const have = readJson(SEED), news = readJson(`${DIR}/new.json`), add = [];
  for (const g of news) {
    if (!existsSync(file('q', g.id))) { console.log('not analysed, left out:', g.id); continue; }
    if (existsSync(file('d', g.id))) { const d = readJson(file('d', g.id)); g.ev = d.ev; g.deep = d.deep; } else g.ev = readJson(file('q', g.id)); // (no deep check: the app does it when the game is opened)
    g.v = 1; add.push(g);
  }
  const all = [...have, ...add].sort((a, b) => b.end - a.end);
  writeFileSync(SEED, '[\n' + all.map(g => JSON.stringify(g)).join(',\n') + '\n]\n');
  console.log(`seed: ${have.length} + ${add.length} = ${all.length} games`);
} else console.log('Usage: see the head of tools/seedgen.mjs');
