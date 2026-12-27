// His own positions for the practice days of Structure of the week (docs/specs/2026-12-22-structures.md, "His positions").
// Pure. It only reads what the review or the game check already stored in a game (g.ev): it never starts an engine.
// A position is asked only when it is about the structure: quiet (nothing to win or answer), still open, and a move within GOOD points of the
// best is a move of the plan the structure's lesson teaches.
import { Chess } from '../lib/chess.js';
import { fensOf, winFor, uciToSan, seeGain, threatOf, VAL } from './core.js';
import { threatensMate } from './facts.js';
import { settled, OWN_RULE } from './struct.js';
import { at, boardOf, boardsOf, shapes, structureOf, structureIdOf, WINDOW_DAYS } from './gamestruct.js';
import { ownName } from './oppnames.js';
// whose game a kept position is from: the name kept with it, else the one its game has now ('' with neither)
export const oppOf = (x, games) => x.opp || (games.find(g => x.k.startsWith(g.id + ':')) || {}).opp || '';

// at most this many of a day's positions are his own; each takes the place of one hand-written position
export const OWN_MAX = { d4: 2, d7: 3 };
export const OPEN = 25;      // the game is still open: his winning chances from OPEN to 100 - OPEN
export const GOOD = 3;       // a move this close to the best (winning chances) is a good move, as when the engine judges one (js/played.js)

// a position, without the move counters
export const fenKey = fen => String(fen).split(' ').slice(0, 4).join(' ');

/* ---------- the plans, as each structure's lesson names them ---------- */
const has = (c, sq, color, types) => { const p = c.get(sq); return !!p && p.color === color && types.includes(p.type); };
const pawn = (c, color, ...squares) => squares.some(q => has(c, q, color, 'p'));
const push = (x, ...moves) => x.m.piece === 'p' && !x.m.captured && moves.includes(x.m.from + x.m.to);
const goes = (x, types, square) => types.includes(x.m.piece) && x.m.to === square && !x.m.captured;
const takes = (x, types, square) => !!x.m.captured && types.includes(x.m.captured) && (!square || x.m.to === square);
const toFile = (x, file) => x.m.piece === 'r' && !x.m.captured && x.m.to[0] === file && x.m.from[0] !== file;
const pawnsOn = (c, color, file) => c.board().flat().filter(p => p && p.type === 'p' && p.color === color && p.square[0] === file).length;
const castledShort = x => has(x.before, 'g1', 'w', 'k') || has(x.before, 'h1', 'w', 'k');
// an equal swap of pieces: what he takes is worth what he takes it with (the position is quiet, so it can be taken back)
const swaps = x => !!x.m.captured && x.m.captured !== 'p' && x.m.piece !== 'k' && VAL[x.m.captured] === VAL[x.m.piece];
// the moved piece attacks `square` now and did not before
const bears = (x, square) => !x.m.captured && x.m.piece !== 'k' && x.after.attackers(square, x.me).includes(x.m.to) && !x.before.attackers(square, x.me).includes(x.m.from);

// per side: [is this the move, the sentence about it (the move's SAN, the move)]. Every sentence is true whenever its test is.
export const PLAN_MOVES = {
  sicilian: [
    [x => push(x, 'f4f5') && pawn(x.before, 'b', 'e6'), s => `${s} attacks the pawn on e6.`],
    [x => push(x, 'g4g5') && has(x.before, 'f6', 'b', 'n'), s => `${s} attacks the knight on f6, a guard of d5.`],
    [x => push(x, 'e4e5') && pawn(x.before, 'b', 'd6'), s => `${s} attacks the pawn on d6.`],
    [x => goes(x, 'n', 'd5') && !pawn(x.before, 'b', 'c6', 'c7', 'e6', 'e7'), s => `${s} puts a knight on d5, where no pawn can chase it.`],
    [x => toFile(x, 'd') && !pawnsOn(x.after, 'w', 'd') && pawnsOn(x.after, 'b', 'd') > 0, s => `${s} puts a rook on the half-open d-file.`],
    [x => x.m.piece === 'b' && takes(x, 'n', 'f6'), s => `${s} takes the knight on f6, a guard of d5.`],
    // the set-up with the king going to the queen side (not once he has castled short)
    [x => !castledShort(x) && ((x.m.from === 'c1' && goes(x, 'b', 'e3')) || (x.m.from === 'd1' && goes(x, 'q', 'd2') && has(x.before, 'e3', 'w', 'b'))), s => `${s} is part of the set-up: your bishop goes to e3 and your queen to d2.`],
    [x => x.m.piece === 'k' && x.m.from === 'e1' && x.m.to === 'c1' && has(x.before, 'e3', 'w', 'b'), s => `${s} puts your king on the queen side.`],
    [x => push(x, 'f2f3') && has(x.before, 'e3', 'w', 'b') && !castledShort(x), s => `${s} holds e4.`],
  ],
  sicblack: [
    [x => push(x, 'd6d5', 'd7d5'), s => `${s} is the d5 break, the big one for you.`],
    [x => push(x, 'b5b4') && has(x.before, 'c3', 'w', 'n'), s => `${s} attacks the knight on c3, which guards e4 and d5.`],
    [x => push(x, 'b7b5', 'b6b5') && has(x.before, 'c3', 'w', 'n'), s => `${s} gets b4 ready, to chase the knight from c3.`],
    [x => push(x, 'f7f5', 'f6f5') && pawn(x.before, 'w', 'e4'), s => `${s} hits the pawn on e4.`],
    [x => toFile(x, 'c'), s => `${s} puts a rook on the c-file.`],
    [x => x.m.from === 'f8' && goes(x, 'b', 'g7') && pawn(x.before, 'b', 'g6'), s => `${s} puts your bishop on its long line.`],
    [x => goes(x, 'n', 'c4'), s => `${s} puts a knight on c4.`],
    [x => x.m.piece === 'b' && takes(x, 'n', 'd5'), s => `${s} trades off the knight on d5.`],
    [x => goes(x, 'b', 'e6') && pawn(x.before, 'b', 'e5') && !pawn(x.before, 'b', 'c6', 'e6'), s => `${s} guards d5, where no pawn of yours does.`],
    [x => push(x, 'h7h5', 'h6h5') && pawn(x.before, 'w', 'h4'), s => `${s} stops the h-pawn.`],
  ],
  iqpMine: [
    [x => push(x, x.me === 'w' ? 'd4d5' : 'd5d4'), s => `${s} pushes the isolated pawn: it stops being a target and opens lines.`],
    [x => goes(x, 'n', x.me === 'w' ? 'e5' : 'e4'), s => `${s} puts a knight where your isolated pawn holds it.`],
    [x => (toFile(x, 'c') || toFile(x, 'e')) && !x.after.board().flat().some(p => p && p.type === 'p' && p.color === x.me && p.square[0] === x.m.to[0]), s => `${s} brings a rook to a middle file.`],
    [x => x.m.piece === 'b' && bears(x, x.me === 'w' ? 'h7' : 'h2') && has(x.before, x.me === 'w' ? 'g8' : 'g1', x.me === 'w' ? 'b' : 'w', 'k'), (s, x) => `${s} points your bishop at ${x.me === 'w' ? 'h7' : 'h2'}, next to his king.`],
  ],
  iqpHis: [
    [x => goes(x, 'nbrq', x.me === 'w' ? 'd4' : 'd5') && pawn(x.before, x.me === 'w' ? 'b' : 'w', x.me === 'w' ? 'd5' : 'd4'), s => `${s} puts a piece in front of the pawn.`],
    [swaps, s => `${s} swaps pieces: every swap leaves him with less attack.`],
    [x => bears(x, x.me === 'w' ? 'd5' : 'd4'), s => `${s} attacks his isolated pawn.`],
  ],
  caroW: [
    [x => goes(x, 'n', 'e5'), s => `${s} gets a knight to e5.`],
    [x => push(x, 'd4d5') && pawn(x.before, 'b', 'c6') && pawn(x.before, 'b', 'e6'), s => `${s} hits c6 and e6.`],
    [x => push(x, 'c2c4', 'c3c4') && has(x.before, 'd5', 'b', 'n'), s => `${s} chases the knight from d5.`],
  ],
  caroB: [
    [x => push(x, 'c6c5', 'c7c5') && pawn(x.before, 'w', 'd4'), s => `${s} attacks d4, the pawn that gives him his room.`],
    [x => push(x, 'e6e5') && pawn(x.before, 'w', 'd4'), s => `${s} attacks d4.`],
    [x => x.m.piece === 'b' && x.m.from === 'c8' && !x.m.captured && ['f5', 'g4', 'a6', 'b7'].includes(x.m.to), s => `${s} brings your light bishop out.`],
    [x => push(x, 'b7b6') && has(x.before, 'c8', 'b', 'b'), s => `${s} gets ready for Bb7, a way out for your light bishop.`],
    [x => swaps(x) && 'nb'.includes(x.m.captured), s => `${s} swaps a pair of minor pieces, and with less room that helps you.`],
    [x => goes(x, 'n', 'd5') && pawn(x.before, 'b', 'c6') && pawn(x.before, 'b', 'e6'), s => `${s} puts a knight on d5, where your pawns hold it.`],
  ],
  chainW: [
    [x => push(x, 'f4f5'), s => `${s} attacks e6, the pawn that holds d5.`],
    [x => goes(x, 'n', 'f4'), s => `${s} puts a knight on f4, where it hits d5 and e6.`],
  ],
  chainB: [
    [x => push(x, 'c7c5', 'c6c5'), s => `${s} attacks d4, the pawn at the back of the chain.`],
    [x => push(x, 'f7f6'), s => `${s} attacks e5, the pawn at the front of the chain.`],
    [x => goes(x, 'n', 'f5'), s => `${s} puts a knight on f5, where it hits d4.`],
    [x => bears(x, 'd4'), s => `${s} puts more pressure on d4, the back of the chain.`],
    [x => x.m.piece === 'b' && ['c8', 'd7', 'b7', 'e8'].includes(x.m.from) && swaps(x), s => `${s} trades your light bishop, which your own pawns shut in.`],
    [x => x.m.piece === 'p' && x.m.from === 'c5' && takes(x, 'p', 'd4'), s => `${s} takes on d4 and opens the c-file for your rooks.`],
  ],
  carlsbadW: [
    [x => push(x, 'b2b4', 'b3b4'), s => `${s} starts the minority attack: the b-pawn goes to b4 and then to b5.`],
    [x => push(x, 'b4b5') && pawn(x.before, 'b', 'c6'), s => `${s} is the minority attack: it hits c6.`],
    [x => toFile(x, 'c'), s => `${s} puts a rook on the c-file, its open road.`],
    [x => goes(x, 'n', 'e5'), s => `${s} puts a knight on e5.`],
    [x => push(x, 'e3e4') && pawn(x.before, 'w', 'f3'), s => `${s} is the second plan: the push in the middle.`],
  ],
  carlsbadB: [
    [x => goes(x, 'n', 'e4'), s => `${s} puts a knight on e4: your d5 pawn guards it.`],
    [x => toFile(x, 'e'), s => `${s} puts a rook on the half-open e-file.`],
    [x => push(x, 'b7b5', 'b6b5') && pawn(x.before, 'w', 'b2', 'b3', 'b4'), s => `${s} keeps his b-pawn from getting to b5.`],
    [x => push(x, 'c6c5') && pawn(x.before, 'w', 'd4'), s => `${s} is your c5 break: it hits d4.`],
    [x => (goes(x, 'n', 'g6') || goes(x, 'n', 'h5') || goes(x, 'b', 'd6')) && (has(x.before, 'g1', 'w', 'k') || has(x.before, 'h1', 'w', 'k')), s => `${s} brings a piece over toward his king.`],
  ],
};
// the sentence of the plan `uci` follows in `fen`, for structure `id` ('' : it is no move of the plan). The scan of his games asks this of
// thousands of moves, so the move is read off a plain board and chess.js (slow to set up and to name a move) comes in only when a test asks.
export function planSay(fen, uci, id) {
  const from = uci.slice(0, 2), to = uci.slice(2, 4), me = fen.split(' ')[1], board = boardOf(fen), p = board[at(from)];
  if (!p || (p === p.toUpperCase() ? 'w' : 'b') !== me) return '';
  const owner = id === 'iqp' ? shapes(board).iqp : null;
  if (id === 'iqp' && !owner) return '';
  const side = id === 'iqp' ? (owner === me ? 'iqpMine' : 'iqpHis') : id === 'sicilian' || id === 'sicblack' ? id : id + (me === 'w' ? 'W' : 'B');
  const piece = p.toLowerCase(), taken = board[at(to)] || (piece === 'p' && from[0] !== to[0] ? 'p' : '');
  let before, after, san;
  const play = () => { after = new Chess(fen); san = after.move({ from, to, promotion: uci[4] || 'q' }).san; };
  const x = { me, m: { piece, from, to, captured: taken.toLowerCase() || undefined },
    get before() { return before || (before = new Chess(fen)); },
    get after() { if (!after) play(); return after; } };
  try {
    const plan = (PLAN_MOVES[side] || []).find(t => t[0](x));
    if (!plan) return '';
    if (!after) play();
    return plan[1](san, x);
  } catch (e) { return ''; }
}

/* ---------- a quiet position ---------- */
// what `me` is up or down along the line, at the last point where no capture is under way
function lineNet(fen, pv, plies = 8) {
  const c = new Chess(fen), me = c.turn(), line = [];
  for (const u of pv.slice(0, plies + 1)) { try { line.push(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' })); } catch (e) { break; } }
  let d = 0, net = 0;
  line.forEach((m, i) => {
    d += (m.color === me ? 1 : -1) * ((m.captured ? VAL[m.captured] : 0) + (m.promotion ? VAL[m.promotion] - 1 : 0));
    if (i < plies && !(line[i + 1] && line[i + 1].captured) && !(m.captured && !line[i + 1])) net = d;
  });
  return net;
}
// Nothing to win, lose or answer: no check, no exchange under way, no piece or pawn either side can win by taking it, no mate in one
// either way, and the best line ends with the material it began with. `prev`: the position one move earlier.
export function quiet(prev, fen, pv) {
  const c = new Chess(fen);
  if (c.inCheck() || (prev && !settled([prev, fen]))) return false;
  if (c.moves().some(m => m.endsWith('#')) || threatensMate(fen)) return false;
  for (const p of c.board().flat()) if (p && p.type !== 'k' && seeGain(fen, p.square) >= 1) return false;
  return !lineNet(fen, pv || []);
}

// The position before ply `p` of the game as an exercise on structure `id`, or null. It needs the stored analysis of the position before and
// after. The move shown is a move of the plan: the one he played or a stored one, within GOOD of the best. Right: that move, the stored best,
// and the move he played when the analysis of the next position shows it was that good (a move it shows was worse is never right). The other
// stored lines of a quick search are not listed: the engine judges any other move when he plays it.
export function verdictAt(g, p, id, fens = fensOf(g)) {
  const ev = g.ev && g.ev[p], evNext = g.ev && g.ev[p + 1], uci = g.uci[p];
  if (!ev || !ev.b || !ev.l || !ev.l.length || !ev.l[0].pv || !evNext || !(evNext.l && evNext.l.length)) return null;
  const fen = fens[p], color = fen.split(' ')[1], wb = winFor(ev.l[0], color);
  if (wb < OPEN || wb > 100 - OPEN) return null;
  const loss = wb - winFor(evNext.l[0], color), fine = loss <= GOOD;
  const usable = u => u && (fine || u !== uci), played1 = fine ? [uci] : [];
  const best = [ev.l[0].pv[0], ev.b].filter(usable);
  const near = ev.l.slice(1).filter(l => l.pv && wb - winFor(l, color) <= GOOD).map(l => l.pv[0]).filter(usable);
  // (the cheap test first: without a move of the plan nothing else is looked at)
  let plan = '', first = '';
  for (const u of new Set([...played1, ...best, ...near])) if ((plan = planSay(fen, u, id))) { first = u; break; }
  if (!plan) return null;
  const prev = p ? fens[p - 1] : '', last = p ? g.uci[p - 1] : '';
  if (!quiet(prev, fen, ev.l[0].pv)) return null;
  // the move asked for is no check and takes nothing back
  const m = new Chess(fen).move({ from: first.slice(0, 2), to: first.slice(2, 4), promotion: first[4] || 'q' });
  if (/[+#]/.test(m.san) || (m.captured && last && (g.san[p - 1] || '').includes('x') && m.to === last.slice(2, 4))) return null;
  // nor does the position hold a threat the game check already found (stored "what if he passed" lines, js/threat.js)
  const nm = g.thr && g.thr.p && g.thr.p[p] && g.thr.p[p].nm, threat = nm && nm.length ? threatOf(fen, nm, color, wb) : null;
  if (threat && threat.real) return null;
  const accept = [...new Set([first, ...best, ...played1].map(u => { const san = uciToSan(fen, u); return san === u ? '' : san; }).filter(Boolean))];
  const played = uciToSan(fen, uci);
  return { k: `${g.id}:${p}`, rv: OWN_RULE, fen, last, accept, played, why: [plan], opp: ownName(g), end: g.end, loss: Math.round(Math.max(0, loss)) };
}

// The move he played there (an item kept before it had the field says it only in its line of text).
export const playedOf = x => x.played || (/ played (\S+)\.$/.exec([].concat(x.why).pop() || '') || [])[1] || '';
// The one sentence after the answer (an item kept under an earlier rule carries a second line, the move of the game: never shown)
export const whyOf = x => [].concat(x.why || []).filter(t => !/^In the game you played /.test(t));

// Every exercise one game holds for structure `id`: his moves made while the structure stood on the board, the ones he got most wrong first.
export async function candidates(g, id, { sicilian = true, pause = () => null } = {}) {
  if (!Array.isArray(g.ev) || !Array.isArray(g.uci) || g.uci.length !== (g.san || []).length) return [];
  const boards = boardsOf(g), s = structureOf(g, g.color, { sicilian }, boards);
  if (!s || s.id !== id) return [];
  const shape = id === 'sicblack' ? 'sicilian' : id, fens = fensOf(g), out = [];
  for (let p = Math.max(1, s.from); p <= s.to && p < g.uci.length; p++) {
    if (fens[p].split(' ')[1] !== g.color || !shapes(boards[p])[shape]) continue;
    const w = pause(); if (w) await w;
    const x = verdictAt(g, p, id, fens);
    if (x) out.push(x);
  }
  return out.sort((a, b) => b.loss - a.loss);
}

// Up to `max` positions from his games of the last WINDOW_DAYS days with structure `id`: the newest games first, one position a game (the one
// he got most wrong), none whose position is in `used` (fens: what the week already shows). It works in slices (pause, js/idle.js slicer).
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
// An item picked under an earlier rule (no `rv`, or another: an old device may send it again) is left out, and a list with nothing else is
// no list: the day is looked for again. `begun`: he is in the middle of this day, so a day that started with such items keeps them to its end.
export function kept(state, day, date, { begun = false } = {}) {
  const was = state && state.own && state.own['d' + day];
  if (!was || was.date !== date) return null;
  const all = [...new Map((was.items || []).map(x => [x.k, x])).values()], now = all.filter(x => x.rv === OWN_RULE);
  if (begun && all.length && all[0].rv !== OWN_RULE) return all.slice(0, OWN_MAX['d' + day]);
  return all.length && !now.length ? null : now.slice(0, OWN_MAX['d' + day]);
}
// the positions of the other practice day of this week: not to be shown twice
export const otherDay = (state, day) => (((state && state.own && state.own['d' + (day === 4 ? 7 : 4)]) || {}).items || []).map(x => x.fen);
export function keep(meta, id, day, date, items) {
  const was = ((meta.struct || {})[id]) || {};
  meta.struct = { ...(meta.struct || {}), [id]: { ...was, own: { ...(was.own || {}), ['d' + day]: { date, items } } } };
}
// the hand-written positions a day keeps: his own take the place of the last ones
export const planned = (list, own) => list.slice(0, Math.max(0, list.length - own.length));
// every sentence a plan can say, with a move standing in (tests: each has its Hebrew)
export const planSentences = () => [...new Set(Object.values(PLAN_MOVES).flat().flatMap(([, say]) => ['w', 'b'].map(me => say('Nf3', { me }))))];
