// How strong the weak coach is (js/weakbot.js): its levels play each other, the coach's old floor, and scripted players that see one move
// ahead and blunder now and then. Fixed node counts and a seeded random, so a loaded machine changes nothing.
//   node tools/coach_levels.mjs [--games 40] [--nodes 15000] [--only w400-w600,w600-w900] [--stockfish path]
// For each pair: games, the first player's score, and per game and side the pieces newly left to be taken and the free pieces taken when
// there was one. A game still on after 160 plies is scored by material.
import { spawn } from 'node:child_process';
import { Chess } from '../lib/chess.js';
import { weakMove, takes, leaves, uciOf } from '../js/weakbot.js';
import { SEE_VAL, passFen } from '../js/see.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const GAMES = +arg('--games', 40), NODES = +arg('--nodes', 15000), SF = arg('--stockfish', process.env.CT_STOCKFISH || '/opt/homebrew/bin/stockfish');
const ONLY = arg('--only', '');

const sf = spawn(SF);
let buf = '', waiter = null;
sf.stdout.on('data', d => { buf += d; if (waiter) waiter(); });
const until = re => new Promise(res => { const chk = () => { if (re.test(buf)) { waiter = null; const b = buf; buf = ''; res(b); } }; waiter = chk; chk(); });
const send = s => sf.stdin.write(s + '\n');
send('uci'); await until(/uciok/);
send('setoption name Threads value 1'); send('setoption name Hash value 32'); send('setoption name MultiPV value 5'); send('isready'); await until(/readyok/);
const seen = new Map();
async function lines(fen) {
  if (seen.has(fen)) return seen.get(fen);
  const sign = fen.split(' ')[1] === 'w' ? 1 : -1;
  send('ucinewgame'); send('isready'); await until(/readyok/);
  send('position fen ' + fen); send('go nodes ' + NODES);
  const txt = await until(/bestmove/), by = {};
  for (const l of txt.split('\n')) { const m = / multipv (\d+) .*score (cp|mate) (-?\d+).* pv (\S+)/.exec(l); if (m) by[+m[1]] = { t: m[2] === 'mate' ? 'm' : 'c', v: +m[3] * sign, pv: [m[4]] }; }
  const out = Object.keys(by).sort((a, b) => a - b).map(k => by[k]);
  seen.set(fen, out);
  return out;
}

let seed = 1;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const one = list => list[Math.floor(rnd() * list.length)];

// a scripted player: a mate in one, else the best capture, else a move that leaves nothing to be taken; `blunder` of the time any move
function scripted(blunder) {
  return fen => {
    const c = new Chess(fen), all = c.moves({ verbose: true });
    if (rnd() < blunder) return uciOf(one(all));
    const mate = all.find(m => m.san.endsWith('#')); if (mate) return uciOf(mate);
    const t = takes(c); if (t.length) return t[0].uci;
    const sound = all.filter(m => { const a = leaves(fen, m); return a.loss < 2 && !a.mated && !a.stalemate; });
    const list = sound.length ? sound : all;
    const good = list.filter(m => m.san.includes('+') || m.flags.includes('k') || m.flags.includes('q') || (m.piece === 'p') || ((m.piece === 'n' || m.piece === 'b') && /[18]/.test(m.from[1])));
    return uciOf(one(good.length && rnd() < 0.7 ? good : list));
  };
}
// the coach's old floor, as js/app.js pickReply does it: engine lines within 260 centipawns, weighted 1/(k+1)
async function floor(fen) {
  const l = await lines(fen), white = fen.split(' ')[1] === 'w';
  const val = x => x.t === 'm' ? (((x.v > 0) === white) ? 100000 - Math.abs(x.v) : -100000 + Math.abs(x.v)) : white ? x.v : -x.v;
  const ok = l.filter(x => val(l[0]) - val(x) <= 260 && !(val(l[0]) > 50000 && val(x) < 50000));
  const w = ok.map((_, k) => 1 / (k + 1));
  let r = rnd() * w.reduce((a, b) => a + b, 0);
  for (let k = 0; k < ok.length; k++) { r -= w[k]; if (r <= 0) return ok[k].pv[0]; }
  return l[0].pv[0];
}
const weak = level => async fen => weakMove({ fen, level, lines: await lines(fen), rnd }).uci;
const PLAYERS = { w400: weak(400), w600: weak(600), w900: weak(900), floor1100: floor, one30: scripted(0.30), one10: scripted(0.10) };
const PAIRS = ['w600-w400', 'w900-w600', 'w900-w400', 'floor1100-w900', 'floor1100-w600', 'w400-one30', 'w600-one30', 'w600-one10', 'w900-one10'];

const material = c => c.board().flat().reduce((a, p) => a + (p ? (p.color === 'w' ? 1 : -1) * SEE_VAL[p.type] : 0), 0);
async function game(white, black, stats) {
  const c = new Chess(), who = { w: white, b: black };
  for (let ply = 0; ply < 160 && !c.isGameOver(); ply++) {
    const fen = c.fen(), name = who[c.turn()], s = stats[name];
    const before = takes(c), free = before[0] && before[0].net >= 3 ? before[0] : null;
    const pf = passFen(fen), already = new Set(pf ? takes(new Chess(pf)).filter(t => t.net >= 3).map(t => t.to) : []);
    const u = await PLAYERS[name](fen);
    if (free) { s.chances++; if (u === free.uci) s.took++; }
    const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
    s.moves++;
    // a piece newly left to be taken: after the move the other side wins a piece's worth on a square where it could not before
    // (the square of his own capture aside: that is a trade under way)
    if (takes(c).some(t => t.net >= 3 && !already.has(t.to) && !(m.captured && t.to === m.to))) s.hung++;
  }
  if (c.isCheckmate()) return c.turn() === 'w' ? 0 : 1; // the score of White
  if (!c.isGameOver()) { const d = material(c); return d >= 3 ? 1 : d <= -3 ? 0 : 0.5; }
  return 0.5;
}

const t0 = Date.now();
for (const pair of PAIRS.filter(p => !ONLY || ONLY.split(',').includes(p))) {
  const [a, b] = pair.split('-');
  seed = 7; let score = 0;
  const stats = Object.fromEntries([a, b].map(n => [n, { hung: 0, took: 0, chances: 0, moves: 0 }]));
  for (let g = 0; g < GAMES; g++) {
    const r = await game(g % 2 ? b : a, g % 2 ? a : b, stats);
    score += g % 2 ? 1 - r : r;
  }
  const say = n => { const s = stats[n]; return `${n}: ${(s.hung / GAMES).toFixed(1)} hung a game (${(100 * s.hung / s.moves).toFixed(0)}% of moves), took ${s.chances ? Math.round(100 * s.took / s.chances) : 0}% of free pieces`; };
  console.log(`${pair}: ${a} scored ${score}/${GAMES}. ${say(a)}. ${say(b)}. [${Math.round((Date.now() - t0) / 1000)} s]`);
}
send('quit');
