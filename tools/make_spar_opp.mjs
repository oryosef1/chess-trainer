// Makes tests/fixtures/spar-opp.json: the calibration set for the "Like your opponents" sparring level (js/spar.js clubProbs).
// 161 positions from the owner's games (every 3rd seed game, the first 60, at plies 18, 26 and 34: the play-out zone), each with a
// multipv-10 search at 120k nodes by native Stockfish, one thread, a fresh hash per position. Lines are stored as the app's
// engine returns them: { t: 'c' | 'm', v (White's point of view), pv: [first move] }.
// Run once: node tools/make_spar_opp.mjs [/path/to/stockfish]
import { readFileSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { Chess } from '../lib/chess.js';

const ROOT = new URL('..', import.meta.url).pathname;
const SF = process.argv[2] || '/opt/homebrew/bin/stockfish';
const NODES = 120000, MULTIPV = 10;
const games = JSON.parse(readFileSync(ROOT + 'data/games-seed.json', 'utf8'));

const sf = spawn(SF);
let buf = '', waiter = null;
sf.stdout.on('data', d => { buf += d; if (waiter) waiter(); });
const until = re => new Promise(res => { const chk = () => { if (re.test(buf)) { waiter = null; const b = buf; buf = ''; res(b); } }; waiter = chk; chk(); });
const send = s => sf.stdin.write(s + '\n');
send('uci'); await until(/uciok/);
send('setoption name Threads value 1'); send('setoption name MultiPV value ' + MULTIPV);
send('isready'); await until(/readyok/);

const out = [];
const picks = games.filter((g, i) => i % 3 === 0).slice(0, 60);
for (const g of picks) {
  for (const ply of [18, 26, 34]) {
    if (g.san.length <= ply + 1) continue;
    const c = new Chess(); for (let i = 0; i < ply; i++) c.move(g.san[i]);
    if (c.isGameOver()) continue;
    const fen = c.fen(), sgn = fen.split(' ')[1] === 'w' ? 1 : -1;
    send('ucinewgame'); send('isready'); await until(/readyok/);
    send('position fen ' + fen); send('go nodes ' + NODES);
    const txt = await until(/bestmove/);
    const by = {};
    for (const l of txt.split('\n')) {
      const m = / multipv (\d+) .*score (cp|mate) (-?\d+).* pv (\S+)/.exec(l);
      if (m) by[+m[1]] = { t: m[2] === 'mate' ? 'm' : 'c', v: +m[3] * sgn, pv: [m[4]] };
    }
    const lines = Object.keys(by).sort((a, b) => a - b).map(k => by[k]);
    out.push({ game: g.id, ply, fen, lines });
    process.stderr.write(`\r${out.length} positions`);
  }
}
send('quit');
process.stderr.write('\n');
writeFileSync(ROOT + 'tests/fixtures/spar-opp.json', JSON.stringify({ made: 'tools/make_spar_opp.mjs', engine: 'Stockfish (native), 1 thread', nodes: NODES, multipv: MULTIPV, positions: out }) + '\n');
console.log('wrote', out.length, 'positions');
