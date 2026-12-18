// Stockfish's multipv-10 view of every position where one of his opponents (1400-1700) moved, for tools/human_eval.mjs.
// node tools/human_sf.mjs --part i/n [--nodes 60000] [--stockfish path]   -> tools/.human-cache/sf-<i>.json (resumable)
// CT_BACKUP=backup.json adds the backup's games to data/games-seed.json.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { Chess } from '../lib/chess.js';
import { humanSet } from './human_set.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const [pi, pn] = arg('--part', '0/1').split('/').map(Number), NODES = +arg('--nodes', 60000), SF = arg('--stockfish', process.env.CT_STOCKFISH || '/opt/homebrew/bin/stockfish');
const ROOT = new URL('..', import.meta.url).pathname, DIR = ROOT + 'tools/.human-cache/';
mkdirSync(DIR, { recursive: true });
const file = DIR + `sf-${pi}.json`, done = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
const sf = spawn(SF);
let buf = '', waiter = null;
sf.stdout.on('data', d => { buf += d; if (waiter) waiter(); });
const until = re => new Promise(res => { const chk = () => { if (re.test(buf)) { waiter = null; const b = buf; buf = ''; res(b); } }; waiter = chk; chk(); });
const send = s => sf.stdin.write(s + '\n');
send('uci'); await until(/uciok/);
send('setoption name Threads value 1'); send('setoption name Hash value 64'); send('setoption name MultiPV value 10');
send('isready'); await until(/readyok/);
const items = humanSet().filter((_, i) => i % pn === pi);
let n = 0;
for (const it of items) {
  if (done[it.key]) continue;
  const fen = it.fen, sgn = fen.split(' ')[1] === 'w' ? 1 : -1;
  send('ucinewgame'); send('isready'); await until(/readyok/);
  send('position fen ' + fen); send('go nodes ' + NODES);
  const txt = await until(/bestmove/), by = {};
  for (const l of txt.split('\n')) { const m = / multipv (\d+) .*score (cp|mate) (-?\d+).* pv (\S+)/.exec(l); if (m) by[+m[1]] = { t: m[2] === 'mate' ? 'm' : 'c', v: +m[3] * sgn, pv: [m[4]] }; }
  done[it.key] = Object.keys(by).sort((a, b) => a - b).map(k => by[k]);
  if (++n % 100 === 0) { writeFileSync(file, JSON.stringify(done)); process.stderr.write(`\r${pi}: ${Object.keys(done).length}/${items.length}`); }
}
writeFileSync(file, JSON.stringify(done));
send('quit');
console.log(`part ${pi}: ${Object.keys(done).length} positions`);
