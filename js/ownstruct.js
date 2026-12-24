// His own positions for the practice days of Structure of the week (docs/specs/2026-12-22-structures.md, "His positions").
// Pure. It only reads what the review or the game check already stored in a game (g.ev): it never starts an engine.
import { Chess } from '../lib/chess.js';
import { fensOf, winFor, uciToSan } from './core.js';
import { labelMove, OWN_BAD } from './review.js';
import { boardsOf, shapes, structureOf, structureIdOf, WINDOW_DAYS } from './gamestruct.js';
import { ownName } from './oppnames.js';
// whose game a kept position is from: the name kept with it, else the one its game has now ('' with neither)
export const oppOf = (x, games) => x.opp || (games.find(g => x.k.startsWith(g.id + ':')) || {}).opp || '';

// at most this many of a day's positions are his own; each takes the place of one hand-written position
export const OWN_MAX = { d4: 2, d7: 3 };
export const DECIDED = 85;   // winning chances: from here up (and from 100 - this down) the game was decided
export const NEAR = 3;       // another stored line this close to the first (winning chances) is as good a move
export const JUDGE_NODES = 150000, JUDGE_MS = 10000;   // judgeOwnMove: each search's size, and how long he waits for both at most

// a position, without the move counters
export const fenKey = fen => String(fen).split(' ').slice(0, 4).join(' ');

// the moves that count as right, the engine's first choice first: it, and every stored line about as good (never the move he played)
function acceptOf(fen, ev, color, played) {
  const top = winFor(ev.l[0], color);
  const ucis = [ev.b, ev.l[0].pv[0], ...ev.l.slice(1).filter(l => top - winFor(l, color) < NEAR).map(l => l.pv[0])];
  return [...new Set(ucis.filter(u => u && u !== played).map(u => { const san = uciToSan(fen, u); return san === u ? '' : san; }).filter(Boolean))];
}

// The position before ply `p` of the game as an exercise, or null: his move there must be a stored Mistake or worse with a stored better
// move, and the game not already decided (winning, or losing, by a lot both before and after it).
export function verdictAt(g, p, fens = fensOf(g)) {
  const ev = g.ev && g.ev[p], evNext = g.ev && g.ev[p + 1], uci = g.uci[p];
  if (!ev || !ev.b || !ev.l || !ev.l.length || !ev.l[0].pv || evNext === undefined || (evNext && !(evNext.l && evNext.l.length))) return null;
  if (ev.b === uci) return null;
  const fen = fens[p], color = fen.split(' ')[1];
  // (nothing stored for the position after counts only where the game ended on the board: a gap is not a verdict)
  if (evNext === null && !new Chess(fens[p + 1]).isGameOver()) return null;
  // (the cheap test first: a move that kept most of his chances is never a mistake, and labelMove makes a board)
  if (evNext && winFor(ev.l[0], color) - winFor(evNext.l[0], color) < 5) return null;
  const v = labelMove({ fen, fenAfter: fens[p + 1], uci, ev, evNext, ply: p });
  if (!v || !OWN_BAD.includes(v.label)) return null;
  if ((v.wb >= DECIDED && v.wa >= DECIDED) || (v.wb <= 100 - DECIDED && v.wa <= 100 - DECIDED)) return null;
  const accept = acceptOf(fen, ev, color, uci);
  if (!accept.length) return null;
  const played = uciToSan(fen, uci);
  return { k: `${g.id}:${p}`, fen, last: p ? g.uci[p - 1] : '', accept, played, why: `In the game you played ${played}.`, opp: ownName(g), end: g.end, loss: Math.round(v.loss != null ? v.loss : v.wb - v.wa) };
}

// The move he played there (an item kept before it had the field says it only in its line of text).
export const playedOf = x => x.played || (/ played (\S+)\.$/.exec(x.why || '') || [])[1] || '';

// A move of his that the stored answers do not name: is it as good as the stored best? The position after each is searched with the same
// number of nodes, and it is when it is within NEAR of the best. -> 'right' | 'wrong' | 'unknown': an engine that fails, answers with
// nothing or takes too long never makes a move 'wrong'. search: js/engine.js search.
export async function judgeOwnMove(fen, san, best, search, ms = JUDGE_MS) {
  const color = fen.split(' ')[1];
  const chance = async move => {
    const c = new Chess(fen); c.move(move);
    if (c.isCheckmate()) return 100;
    if (c.isGameOver()) return 50;
    const r = await search(c.fen(), { nodes: JUDGE_NODES, multipv: 1 });
    return r && r.l && r.l[0] ? winFor(r.l[0], color) : null;
  };
  let timer;
  const late = new Promise(res => { timer = setTimeout(() => res('unknown'), ms); });
  const judged = (async () => {
    const his = await chance(san);
    if (his == null) return 'unknown';
    const top = await chance(best);
    return top == null ? 'unknown' : top - his < NEAR ? 'right' : 'wrong';
  })().catch(() => 'unknown');
  return Promise.race([judged, late]).finally(() => clearTimeout(timer));
}

// Every exercise one game holds for structure `id`: his moves made while the structure stood on the board, the worst first.
export async function candidates(g, id, { sicilian = true, pause = () => null } = {}) {
  if (!Array.isArray(g.ev) || !Array.isArray(g.uci) || g.uci.length !== (g.san || []).length) return [];
  const boards = boardsOf(g), s = structureOf(g, g.color, { sicilian }, boards);
  if (!s || s.id !== id) return [];
  const shape = id === 'sicblack' ? 'sicilian' : id, fens = fensOf(g), out = [];
  for (let p = Math.max(1, s.from); p <= s.to && p < g.uci.length; p++) {
    if (fens[p].split(' ')[1] !== g.color || !shapes(boards[p])[shape]) continue;
    const w = pause(); if (w) await w;
    const x = verdictAt(g, p, fens);
    if (x) out.push(x);
  }
  return out.sort((a, b) => b.loss - a.loss);
}

// Up to `max` positions from his games of the last WINDOW_DAYS days with structure `id`: the newest games first, one position a game (its
// worst move), none whose position is in `used` (fens: what the week already shows). It works in slices (pause, js/idle.js slicer).
export async function ownPositions(games, id, { sicilian = true, max = 0, used = [], now = Date.now(), pause = () => null } = {}) {
  const out = [], seen = new Set(used.map(fenKey)), since = now / 1000 - WINDOW_DAYS * 86400;
  for (const g of games.filter(x => x.end >= since).sort((a, b) => b.end - a.end)) {
    if (out.length >= max) break;
    const w = pause(); if (w) await w;
    try {
      if (structureIdOf(g, sicilian) !== id) continue;
      const x = (await candidates(g, id, { sicilian, pause })).find(c => !seen.has(fenKey(c.fen)));
      if (x) { const { loss, ...keep } = x; seen.add(fenKey(x.fen)); out.push(keep); }
    } catch (e) { /* a game whose moves cannot be replayed gives none */ }
  }
  return out;
}

// What a day already holds (S.meta.struct[id].own.d4 / d7 = { date, items }): the same items for the whole of the day it started, also when
// his games or their analysis change. null: nothing kept for this day yet. (Two devices' lists merge as a union: cut to the day's size.)
export function kept(state, day, date) {
  const was = state && state.own && state.own['d' + day];
  if (!was || was.date !== date) return null;
  return [...new Map((was.items || []).map(x => [x.k, x])).values()].slice(0, OWN_MAX['d' + day]);
}
// the positions of the other practice day of this week: not to be shown twice
export const otherDay = (state, day) => (((state && state.own && state.own['d' + (day === 4 ? 7 : 4)]) || {}).items || []).map(x => x.fen);
export function keep(meta, id, day, date, items) {
  const was = ((meta.struct || {})[id]) || {};
  meta.struct = { ...(meta.struct || {}), [id]: { ...was, own: { ...(was.own || {}), ['d' + day]: { date, items } } } };
}
// the hand-written positions a day keeps: his own take the place of the last ones
export const planned = (list, own) => list.slice(0, Math.max(0, list.length - own.length));
