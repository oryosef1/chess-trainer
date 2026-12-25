// The master games (data/models.json) against the board and, with --engine, against native Stockfish.
//   node tools/check_models.mjs [--engine] [--depth 20]
// Always: every fact behind every note, and what a machine can catch in the words: a later question given away, an aim, pin or mate
// threat no fact shows, a line that walks past a mate (tools/modelfacts.mjs). With --engine also: the master's move and every accepted move are good
// by the app's own rule (js/retry.js TOL + MARGIN, js/punwin.js CLEAR_WIN), no move about as good as the master's is left out of the
// accept list, and each move a note promises (a threat after a pass, a reply in a line) is a good move there. Exit 1 when something is off.
import fs from 'node:fs';
import { Chess } from '../lib/chess.js';
import { winFor } from '../js/core.js';
import { TOL, MARGIN } from '../js/retry.js';
import { CLEAR_WIN } from '../js/punwin.js';
import { uci as engine } from './sfnode.mjs';
import { positions, falseFacts, wordFaults } from './modelfacts.mjs';

const arg = (name, d) => { const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : d; };
const DEPTH = +arg('depth', 20), ENGINE = process.argv.includes('--engine');
const NEAR = 3; // win% from the master's move inside which another move must be accepted (a winning 90+ passes at runtime anyway)
const games = JSON.parse(fs.readFileSync(new URL('../data/models.json', import.meta.url), 'utf8'));
const out = [...games.flatMap(falseFacts).map(t => `FALSE ${t}`), ...games.flatMap(wordFaults).map(t => `WORDS ${t}`)];

const uciOf = (fen, san) => { const m = new Chess(fen).move(san); return m.from + m.to + (m.promotion || ''); };
const sanOf = (fen, u) => new Chess(fen).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san;

if (ENGINE) {
  const sf = await engine('native', { hash: 128, threads: 2 });
  // win% for the side to move, per first move
  const lines = async (fen, multipv, only) => {
    const by = new Map(), w = fen.split(' ')[1];
    for (const l of (await sf.go(fen, 0, multipv, { depth: DEPTH, only, fresh: true })).infos) {
      const m = l.match(/ multipv (\d+) .*?score (cp|mate) (-?\d+)( (lower|upper)bound)?.* pv (\S+)/);
      if (m && !m[4]) by.set(+m[1], { u: m[6], win: winFor({ t: m[2] === 'cp' ? 'c' : 'm', v: (w === 'w' ? 1 : -1) * +m[3] }, w) });
    }
    return new Map([...by.values()].map(x => [x.u, x.win]));
  };
  const judge = async (fen, moves) => {
    const top = await lines(fen, 4);
    const rest = moves.filter(u => !top.has(u));
    if (rest.length) for (const [u, w] of await lines(fen, rest.length + 1, [...new Set([[...top.keys()][0], ...rest])])) if (!top.has(u)) top.set(u, w);
    const best = Math.max(...top.values());
    return { top, best, good: u => top.get(u) >= best - TOL - MARGIN || top.get(u) >= CLEAR_WIN };
  };
  for (const g of games) for (const m of g.moments) {
    const at = `${g.w}-${g.b} ply ${m.ply} ${m.san}`, pos = positions(g, m.ply);
    const r = await judge(pos.before, m.accept);
    const said = u => `${sanOf(pos.before, u)} ${Math.round(r.top.get(u))}%`;
    for (const u of m.accept) if (!r.good(u)) out.push(`ACCEPTED BUT NOT GOOD ${at}: ${said(u)}, best ${Math.round(r.best)}%`);
    const master = r.top.get(m.uci);
    if (master < 90) for (const [u, w] of r.top) if (!m.accept.includes(u) && w >= master - NEAR) out.push(`AS GOOD BUT NOT ACCEPTED ${at}: ${said(u)} (${u}), master ${Math.round(master)}%`);
    for (const f of m.facts) {
      if (f[0] !== 'pass' && f[0] !== 'line') continue;
      const c = new Chess(pos.after), moves = f[1].split(' ');
      if (f[0] === 'pass') c.move('--');
      for (let i = 0; i < moves.length; i++) {
        // the threat itself, or the answer to the reply a note starts from
        if (i === (f[0] === 'pass' ? 0 : 1)) {
          const u = uciOf(c.fen(), moves[i]), j = await judge(c.fen(), [u]);
          if (!j.good(u)) out.push(`PROMISED MOVE IS NOT GOOD ${at}: ${f[1]}: ${moves[i]} ${Math.round(j.top.get(u))}%, best ${Math.round(j.best)}%`);
        }
        c.move(moves[i]);
      }
    }
    console.error(`${at} ${Math.round(master)}% (best ${Math.round(r.best)}%)`);
  }
  sf.quit();
}
console.log(out.join('\n'));
console.log(`${games.reduce((n, g) => n + g.moments.length, 0)} moments${ENGINE ? ` at depth ${DEPTH}` : ', board facts only'}: ${out.length} to look at`);
if (out.length) process.exitCode = 1;
