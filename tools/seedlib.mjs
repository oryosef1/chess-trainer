// A game as the app's import reads it from a Chess.com PGN (js/app.js parsePgn, the same fields and the same rules), for tools/seedgen.mjs and
// tests/seed-bini.test.mjs. Keep the two the same: e2e/seed.mjs runs the app's own import against the seed this makes.
import { writeFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { wantGame } from '../js/core.js';
import { pgnOnChessCom } from '../js/fairplay.js';

const header = (pgn, k) => { const m = new RegExp('\\[' + k + ' "([^"]*)"\\]').exec(pgn); return m ? m[1] : ''; };
export function parseGame(pgn, user, mode) {
  const white = header(pgn, 'White'), black = header(pgn, 'Black');
  const color = white.toLowerCase() === user ? 'w' : black.toLowerCase() === user ? 'b' : null;
  const tc = header(pgn, 'TimeControl'); if (!color || !wantGame(tc, mode)) return null;
  if (/\[FEN "/.test(pgn)) return null; // a game from a set-up position (an arena's): the moves are not from the start, and the analysis cannot place them
  const link = header(pgn, 'Link');
  const c = new Chess();
  try { c.loadPgn(pgn); } catch (err) { try { c.loadPgn(pgn.replace(/(1-0|0-1|1\/2-1\/2|\*)[^\]\n]*$/, '$1')); } catch (e2) { return null; } }
  let id = link.split('/').pop();
  if (!id) { const key = [white, black, header(pgn, 'Date'), c.history().join(' ')].join('|'); let h = 0; for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0; id = 'p' + h.toString(36); }
  const hist = c.history({ verbose: true });
  const clk = []; const re = /\[%clk (\d+):(\d+):(\d+(?:\.\d+)?)\]/g; let mm;
  while ((mm = re.exec(pgn))) clk.push(Math.round((+mm[1] * 3600 + +mm[2] * 60 + parseFloat(mm[3])) * 10) / 10);
  const res = header(pgn, 'Result'), sc = res === '1/2-1/2' ? 0.5 : (res === '1-0') === (color === 'w') ? 1 : 0;
  const [d1, d2] = [header(pgn, 'EndDate') || header(pgn, 'UTCDate'), header(pgn, 'EndTime') || header(pgn, 'UTCTime')];
  const end = Math.round(Date.parse((d1 || '').replace(/\./g, '-') + 'T' + d2 + 'Z') / 1000);
  if (!end) return null; // (the app falls back to now for a pasted game; a Chess.com month file always has both)
  return { id, url: link, end, tc, color, result: sc === 1 ? 'win' : sc === 0.5 ? 'agreed' : 'loss',
    opp: color === 'w' ? black : white, myElo: +(color === 'w' ? header(pgn, 'WhiteElo') : header(pgn, 'BlackElo')),
    oppElo: +(color === 'w' ? header(pgn, 'BlackElo') : header(pgn, 'WhiteElo')),
    eco: header(pgn, 'ECOUrl').split('/').pop(), term: header(pgn, 'Termination'), ...(pgnOnChessCom(pgn) ? { site: 'chess.com' } : {}),
    san: hist.map(h => h.san), uci: hist.map(h => h.lan), clk, ev: [], engine: 'sf19-lite-single', nodes: [100000, 60000] };
}


// The seed files are public: no opponent's name goes into them (the app reads the names from Chess.com at run time, js/oppnames.js).
// `opp` is left empty, and a Termination naming the winner of a game the seed's owner did not win says NEUTRAL instead.
export const NEUTRAL = 'Opponent';
export function nameless(g) {
  const term = String(g.term || '');
  return { ...g, opp: '', term: g.result === 'win' ? term : term.replace(/^\S+(?= won\b)/, NEUTRAL) };
}
// The one way a seed file is written: one game a line, without names.
export function writeSeed(path, games, newline = true) {
  writeFileSync(path, '[\n' + games.map(g => JSON.stringify(nameless(g))).join(',\n') + '\n]' + (newline ? '\n' : ''));
}
