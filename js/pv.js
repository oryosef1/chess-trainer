// Engine lines long enough to read: which of Stockfish's info lines a search keeps, the 6-ply rule, and the one-time repair of
// stored games whose lines were cut short. Pure (no DOM, no engine): js/engine.js, js/app.js and tools/repair_pv.mjs pass the search in.
//
// Why lines were short: every search is node-limited, and Stockfish often reaches the node limit during an aspiration re-search.
// Its last info line for that line is then a bound ("score cp 37 lowerbound" or "upperbound"): the score is only the edge of the
// search window and the PV is cut to 1 or 2 plies. js/engine.js kept the last info line of each line, bound or not, so about half of
// the one-line searches (the positions after his moves) ended with a 2-ply line. pickLines keeps the last exact line of the same move.
import { Chess } from '../lib/chess.js';
import { fensOf } from './core.js';

// The analysis version of a stored game (g.anav). 1: lines of 6+ plies (pickLines and fillLines); a game below it gets its short
// first lines extended once (repairGame). Separate from CLSV (core.js), which versions the classification.
export const ANAV = 1;
export const MIN_PV = 6;  // a line read for a key moment: at least this many plies, unless it ends the game first
export const KEEP_PV = 8; // plies kept of every line

// One `info ... score ... pv ...` line -> { k (multipv), depth, bound ('lowerbound' | 'upperbound' | null), t ('c' | 'm'), v (side to move), pv }, or null.
export function readInfo(s) {
  s = String(s);
  if (!s.startsWith('info') || !s.includes(' pv ')) return null;
  const m = / score (cp|mate) (-?\d+)(?: (lowerbound|upperbound))?/.exec(s); if (!m) return null;
  const pv = s.split(' pv ')[1].trim().split(/\s+/).filter(Boolean); if (!pv.length) return null;
  const k = / multipv (\d+)/.exec(s), d = / depth (\d+)/.exec(s);
  return { k: k ? +k[1] : 1, depth: d ? +d[1] : undefined, bound: m[3] || null, t: m[1] === 'mate' ? 'm' : 'c', v: +m[2], pv };
}

// The lines of a finished search, from its info lines in the order they came: line k is the last info line of multipv k, except that
// a bound line is replaced by the last exact line of the same move (its score, PV and depth belong together). The move stays the
// engine's, so `bestmove` and the first line agree. Scores in White's point of view, like the stored analysis.
export function pickLines(infos, fen, multipv = 1) {
  const sgn = String(fen).split(' ')[1] === 'w' ? 1 : -1;
  const last = {}, exact = new Map();
  for (const s of infos) {
    const x = typeof s === 'string' ? readInfo(s) : s; if (!x) continue;
    last[x.k] = x;
    if (!x.bound) exact.set(x.pv[0], x);
  }
  const out = [];
  for (let k = 1; k <= multipv; k++) {
    let x = last[k]; if (!x) continue;
    if (x.bound && exact.has(x.pv[0])) x = exact.get(x.pv[0]);
    out.push({ t: x.t, v: x.v * sgn, pv: x.pv.slice(0, KEEP_PV), dp: x.depth });
  }
  return out;
}

// Where a line ends: -> { fen, over } (over: mate, stalemate, a draw, or a position the line has already been in, where the engine
// stops its line as a draw), or null when a move of it does not play.
const posKey = f => f.split(' ').slice(0, 4).join(' ');
export function pvEnd(fen, pv) {
  let c; try { c = new Chess(fen); } catch (e) { return null; }
  const seen = [posKey(c.fen())];
  for (const u of pv) {
    let m = null; try { m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { m = null; }
    if (!m) return null;
    seen.push(posKey(c.fen()));
  }
  const end = c.fen(), k = posKey(end);
  return { fen: end, over: c.isGameOver() || seen.indexOf(k) < seen.length - 1 };
}
// The 6-ply rule: a line can be read when it has 6 or more plies, is a tablebase line, or ends the game (or repeats) before that.
export function lineOk(fen, line) {
  if (!line) return false;
  if (line.tb || line.pv.length >= MIN_PV) return true;
  const e = pvEnd(fen, line.pv);
  return !!e && e.over;
}

// Lines made long enough: a line that fails lineOk is extended from where it ends with the first line of `more(fenAtItsEnd)` (a one-line
// search, -> a line or null), up to `rounds` times. Its moves so far and its evaluation stay. -> new line objects (the input is not changed).
export async function fillLines(fen, lines, more, { rounds = 3 } = {}) {
  const out = [];
  for (const line of lines) {
    let L = line;
    for (let r = 0; r < rounds && !lineOk(fen, L); r++) {
      const end = pvEnd(fen, L.pv); if (!end || end.over) break;
      const x = await more(end.fen); if (!x || !x.pv || !x.pv.length) break;
      L = { ...L, pv: [...L.pv, ...x.pv].slice(0, KEEP_PV) };
    }
    out.push(L);
  }
  return out;
}

/* ---------- stored games analysed before ANAV 1 ---------- */
// The plies of a game whose first line fails the 6-ply rule (tablebase entries and finished positions are never picked).
export function shortPlies(g) {
  const fens = fensOf(g), out = [];
  for (let i = 0; i < (g.ev || []).length; i++) {
    const e = g.ev[i]; if (!e || !e.l || !e.l.length || e.tb) continue;
    if (!lineOk(fens[i], e.l[0])) out.push(i);
  }
  return out;
}
// The one-time repair: only the short plies, each first line extended from where it ends (fillLines; its moves and evaluation stay, the
// other lines are untouched). Stamps g.anav. -> how many plies changed, or -1 when `stale()` stopped it (then nothing is stamped).
export async function repairGame(g, { more, stale = null } = {}) {
  const fens = fensOf(g); let n = 0;
  for (const i of shortPlies(g)) {
    if (stale && stale()) return -1;
    const e = g.ev[i], [l0] = await fillLines(fens[i], [e.l[0]], more);
    if (stale && stale()) return -1;
    if (g.ev[i] !== e) continue; // searched again meanwhile (a deep check of the game on screen): that line is newer
    if (l0.pv.length !== e.l[0].pv.length) { g.ev[i] = { ...e, l: [l0, ...e.l.slice(1)] }; n++; }
  }
  g.anav = ANAV;
  return n;
}
