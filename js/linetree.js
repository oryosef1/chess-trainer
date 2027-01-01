// The tree of side lines beside a game: which move leaves it, which goes on with a line, which makes another one. Used by the game review
// (js/rvlines.js, which adds the engine and the labels) and by the shared game's page (js/gamepage.js, which must not load the app).
// A line: { id, at, moves: [{ uci, san, fen, over }] }, `at` being the ply of the game it leaves. Pure: no DOM, no store, no engine.
import { Chess } from '../lib/chess.js';
import { sameMove } from './core.js';

export { sameMove };
// a move in a position -> { uci, san, fen, over } or null when it is not legal there
export function legal(fen, uci) {
  try { const c = new Chess(fen), m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); return { uci: m.lan, san: m.san, fen: c.fen(), over: c.isGameOver() }; } catch (e) { return null; }
}
const entry = m => ({ uci: m.uci, san: m.san, fen: m.fen, over: m.over });

// What a move does at a place: { at, v, k, fen, gameUci }: ply `at` of the game (v null), or move k (1-based, the moves played) of line v, whose position is `fen`.
// -> { kind, v, k, at } or null when the move is not legal
//   'game'  the game's own next move (at + 1): the screen just steps on
//   'step'  a move the line already has: on to it
//   'new'   a first move of a new line at this ply     'ext' the line goes one move on     'fork' a different move inside a line: a second line that shares the moves before it
// share: how a fork takes the moves it shares with its line (the review copies them; the analysis board shares the very entries, with their labels)
export function place(rec, { at, v = null, k = 0, fen, gameUci = [] }, uci, share = entry) {
  const nx = legal(fen, uci); if (!nx) return null;
  if (!v) {
    if (at < gameUci.length && sameMove(gameUci[at], nx.uci)) return { kind: 'game', at: at + 1, v: null, k: 0 };
    const w = rec.vars.find(x => x.at === at && x.moves.length && sameMove(x.moves[0].uci, nx.uci));
    if (w) return { kind: 'step', at, v: w, k: 1 };
    const n = { id: ++rec.seq, at, moves: [entry(nx)] }; rec.vars.push(n);
    return { kind: 'new', at, v: n, k: 1 };
  }
  if (k < v.moves.length && sameMove(v.moves[k].uci, nx.uci)) return { kind: 'step', at: v.at, v, k: k + 1 };
  if (k >= v.moves.length) { v.moves.push(entry(nx)); return { kind: 'ext', at: v.at, v, k: v.moves.length }; }
  const pre = v.moves.slice(0, k);
  const w = rec.vars.find(x => x !== v && x.at === v.at && x.moves.length > k && pre.every((m, i) => sameMove(x.moves[i].uci, m.uci)) && sameMove(x.moves[k].uci, nx.uci));
  if (w) return { kind: 'step', at: v.at, v: w, k: k + 1 };
  const n = { id: ++rec.seq, at: v.at, moves: [...pre.map(share), entry(nx)] }; rec.vars.push(n);
  return { kind: 'fork', at: v.at, v: n, k: k + 1 };
}
export const removeVar = (rec, id) => { const i = rec.vars.findIndex(x => x.id === id); if (i >= 0) rec.vars.splice(i, 1); return i >= 0; };

// The shared game's page: a move made on a position of a line it is showing, where some lines may not be changed (the ones that came with the link)
// and the reader's own are in `rec`. `at` and `prefix`: the position is the game's after `at` plies followed by the moves `prefix` (uci words);
// `fen` is that position, `gameFens` / `gameUci` the game. -> null (not legal), or
//   { kind: 'game', at }            the moves so far are the game's own: on in the game
//   { kind: 'sent', j, k }          a line that came with the link begins this way: on to it (`sent`: [{ at, moves: [{ uci }] }])
//   { kind: 'own', v, k, added }    a line of the reader's own: one he has (added false), one that goes a move on, or a new one (added true)
// max: how many lines of the reader's own are held; the oldest goes when a new one needs its place.
export function tryMove({ rec, sent = [], gameUci, gameFens, at, prefix = [], fen, uci, max = Infinity }) {
  const nx = legal(fen, uci); if (!nx) return null;
  const seq = [...prefix, nx.uci];
  let from = at;
  while (seq.length && from < gameUci.length && sameMove(gameUci[from], seq[0])) { from++; seq.shift(); }
  if (!seq.length) return { kind: 'game', at: from };
  const starts = v => v.at === from && v.moves.length >= seq.length && seq.every((u, i) => sameMove(v.moves[i].uci, u));
  const j = sent.findIndex(starts);
  if (j >= 0) return { kind: 'sent', j, k: seq.length };
  const have = rec.vars.find(starts);
  if (have) return { kind: 'own', v: have, k: seq.length, added: false };
  const goes = rec.vars.find(v => v.at === from && v.moves.length === seq.length - 1 && v.moves.every((m, i) => sameMove(m.uci, seq[i])));
  if (goes) { goes.moves.push(entry(nx)); return { kind: 'own', v: goes, k: seq.length, added: true }; }
  const moves = []; let f = gameFens[from];
  for (const u of seq) { const m = legal(f, u); if (!m) return null; moves.push(entry(m)); f = m.fen; }
  const v = { id: ++rec.seq, at: from, moves }; rec.vars.push(v);
  while (rec.vars.length > max) rec.vars.shift();
  return { kind: 'own', v, k: seq.length, added: true };
}

// The numbers of a line's moves from the position it starts at (a FEN): [{ num, white }], so the first move reads "12...Nf6" and a White move "13.Bd3"
export function numbers(startFen, n) {
  const f = String(startFen).split(' '), black = f[1] === 'b', no = parseInt(f[5], 10) || 1, out = [];
  for (let i = 0; i < n; i++) { const p = (black ? 1 : 0) + i; out.push({ num: no + Math.floor(p / 2), white: p % 2 === 0 }); }
  return out;
}
// the text of a move in a line: "12...Nf6" at the start of the line or after a White move's number is dropped for Black's reply ("13.Bd3 Be7")
export const moveText = (nums, i, san) => `${nums[i].white ? nums[i].num + '.' : i === 0 ? nums[i].num + '...' : ''}${san}`;
