// See it blind (docs/specs/2026-12-19-visualise.md): board visualisation without a board. Pure: no DOM, no store, no app.js import.
// - the board's geometry (colours, diagonals, knight and bishop distances) and the generators of each drill's questions;
// - levels, scoring and what a round saves (S.meta.see);
// - the move picker's button logic (pickerPress) and its reading of what he wrote (resolveMove).
// Every generator takes `rnd` (a function giving [0, 1)), so a question is reproducible in a test (rng(seed)).
import { Chess } from '../lib/chess.js';
import { daysBetween } from './cards.js';

export const FILES = 'abcdefgh';
export const SQUARES = [...FILES].flatMap(f => [1, 2, 3, 4, 5, 6, 7, 8].map(r => f + r));
export const MAX_LEVEL = 8;
export const DRILLS = ['sq', 'pa', 'fm', 'bp', 'ln'];

/* ---------- randomness ---------- */
// a small seeded generator (mulberry32) for tests; the app passes Math.random
export function rng(seed = 1) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const pick = (a, rnd = Math.random) => a[Math.floor(rnd() * a.length)];
export function shuffle(a, rnd = Math.random) { const c = [...a]; for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } return c; }
const between = (lo, hi, rnd) => lo + Math.floor(rnd() * (hi - lo + 1));

/* ---------- geometry ---------- */
export const fileOf = sq => sq.charCodeAt(0) - 97;
export const rankOf = sq => +sq[1] - 1;
export const sqOf = (f, r) => (f < 0 || f > 7 || r < 0 || r > 7 ? null : FILES[f] + (r + 1));
export const isDark = sq => (fileOf(sq) + rankOf(sq)) % 2 === 0;   // a1 is dark
export const sameDiagonal = (a, b) => a !== b && Math.abs(fileOf(a) - fileOf(b)) === Math.abs(rankOf(a) - rankOf(b));
const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
export const knightTargets = sq => KN.map(([dx, dy]) => sqOf(fileOf(sq) + dx, rankOf(sq) + dy)).filter(Boolean);
// the fewest knight moves between two squares (breadth-first, on the empty board)
export function knightDist(a, b) {
  if (a === b) return 0;
  const seen = new Map([[a, 0]]), q = [a];
  while (q.length) { const s = q.shift(), d = seen.get(s); for (const t of knightTargets(s)) { if (seen.has(t)) continue; if (t === b) return d + 1; seen.set(t, d + 1); q.push(t); } }
  return Infinity;
}
// the squares a knight reaches in exactly n moves (it may go back: n = 2 includes the start)
export function knightExactly(a, n) { let cur = new Set([a]); for (let i = 0; i < n; i++) { const nx = new Set(); for (const s of cur) for (const t of knightTargets(s)) nx.add(t); cur = nx; } return cur; }
// the bishop on the empty board: 0 on the square, 1 on its diagonal, 2 for any other square of its colour, Infinity for the other colour
export const bishopDist = (a, b) => (a === b ? 0 : isDark(a) !== isDark(b) ? Infinity : sameDiagonal(a, b) ? 1 : 2);
export const kingDist = (a, b) => Math.max(Math.abs(fileOf(a) - fileOf(b)), Math.abs(rankOf(a) - rankOf(b)));

/* ---------- levels, scoring, what a round saves ---------- */
export const UP = 0.8, DOWN = 0.4;
export const nextLevel = (level, { right = 0, total = 0 } = {}) => {
  if (!total) return level;
  const f = right / total;
  return f >= UP ? Math.min(MAX_LEVEL, level + 1) : f <= DOWN ? Math.max(1, level - 1) : level;
};
export const PEEK_COST = 3, ILLEGAL_COST = 1, BASE = 10, SPEED_MAX = 5, STREAK_MAX = 5, PEEK_MS = 2000;
// ok: right; secs: the time he took; par: the time that earns the whole speed bonus (0: untimed); streak: the answers right in a row before this one
export function scoreAnswer({ ok = false, secs = 0, par = 0, streak = 0, peeks = 0, illegals = 0 } = {}) {
  const speed = ok && par > 0 ? Math.floor(SPEED_MAX * Math.min(1, Math.max(0, (par - secs) / par))) : 0;
  const run = ok ? Math.min(STREAK_MAX, Math.max(0, streak)) : 0;
  return Math.max(0, (ok ? BASE + speed + run : 0) - PEEK_COST * peeks - ILLEGAL_COST * illegals);
}
// the par time of a timed question at a level (Squares 7 s down to 3 s; Paths 10 s down to 5 s)
export const parOf = (drill, level) => (drill === 'pa' ? Math.max(5, 11 - level) : Math.max(3, 8 - level));
export const ROUND = { sq: 10, pa: 10, fm: 2, bp: 4, ln: 3 };   // what a round asks: questions, positions, puzzles, lines
export const blankGame = () => ({ played: 0, won: 0, drawn: 0, lost: 0, best: 0, peeks: 0, illegals: 0, last: { color: 'w', strength: '1800', start: 'normal', view: 'hidden', fade: '5' } });
export const blankDrill = () => ({ lvl: 1, best: 0, streak: 0, bestStreak: 0, rounds: 0, last: '' });
export const seeState = meta => {
  const s = (meta && meta.see) || {};
  const d = {}; for (const k of DRILLS) d[k] = { ...blankDrill(), ...((s.d || {})[k] || {}) };
  return { v: 1, plan: !!s.plan, seenBp: Array.isArray(s.seenBp) ? s.seenBp : [], days: { last: '', run: 0, best: 0, ...(s.days || {}) }, d, game: { ...blankGame(), ...(s.game || {}) } };
};
// the drill the daily plan starts: the lowest level of those not played today (the first of them on a tie), else the lowest of all
export function planDrill(see, today) {
  const st = seeState({ see }), rest = DRILLS.filter(k => st.d[k].last !== today), pool = rest.length ? rest : DRILLS;
  return pool.reduce((a, k) => (st.d[k].lvl < st.d[a].lvl ? k : a), pool[0]);
}
// the day streak after a round today: the same day keeps it, the next day adds one, a longer gap starts again
export function dayStreak(days, today) {
  const d = { last: '', run: 0, best: 0, ...days };
  if (d.last === today) return d;
  const run = d.last && daysBetween(d.last, today) === 1 ? d.run + 1 : 1;
  return { last: today, run, best: Math.max(d.best || 0, run) };
}
// what a finished round does to the saved state. -> { see, from, to, newBest }
export function finishRound(meta, drill, { score = 0, right = 0, total = 0, streak = 0, today = '' } = {}) {
  const see = seeState(meta), d = see.d[drill], from = d.lvl, to = nextLevel(from, { right, total });
  const newBest = score > d.best;
  see.d[drill] = { ...d, lvl: to, best: Math.max(d.best, score), streak, bestStreak: Math.max(d.bestStreak, streak), rounds: d.rounds + 1, last: today };
  see.days = dayStreak(see.days, today);
  return { see, from, to, newBest };
}

/* ---------- the blind game ---------- */
// the strengths the setup offers (the keys of LEVELS in js/app.js playOut)
export const GAME_STRENGTHS = ['1500', '1800', '2100', 'club'];
// the board view of the game (decided 2026-12-19): none, the last piece moved on an empty board, or every piece faint; and how long the last piece stays: 3 s, 5 s, or until the next move
export const GAME_VIEWS = ['hidden', 'last', 'ghost'], GAME_FADES = ['3', '5', 'next'];
export const GHOST_OPACITY = 0.15;
// the placement field of a board with one piece on it: the piece a move put on its new square (a promotion shows the new piece). `m` is a chess.js verbose move.
export function lastPieceFen(m) {
  if (!m) return '8/8/8/8/8/8/8/8';
  const ch = (m.promotion || m.piece), letter = m.color === 'w' ? ch.toUpperCase() : ch, f = FILES.indexOf(m.to[0]), r = +m.to[1];
  return [8, 7, 6, 5, 4, 3, 2, 1].map(rank => rank !== r ? '8' : `${f ? f : ''}${letter}${7 - f ? 7 - f : ''}`).join('/');
}
// the square under a point of the board's box: x and y as fractions 0..1 of its width and height (x to the right, y down), the board seen from `orient`. -> 'e4', or '' outside
export function squareAtPoint(x, y, orient = 'w') {
  if (!(x >= 0 && x < 1 && y >= 0 && y < 1)) return '';
  let f = Math.floor(x * 8), r = 7 - Math.floor(y * 8);
  if (orient === 'b') { f = 7 - f; r = 7 - r; }
  return FILES[f] + (r + 1);
}
// his touch on the real position `chess`: what picking `sq` does. -> { ok: true } | { ok: false, why: 'none' (no piece of his there) | 'stuck' (it has no move) }
export function pickCheck(chess, sq) {
  const p = chess.get(sq);
  if (!p || p.color !== chess.turn()) return { ok: false, why: 'none' };
  return chess.moves({ square: sq }).length ? { ok: true } : { ok: false, why: 'stuck' };
}
// the legal moves from `from` to `to` (a promotion has four), verbose
export const movesBetween = (chess, from, to) => chess.moves({ square: from, verbose: true }).filter(m => m.to === to);
export const GAME_POINTS = { win: 100, draw: 50, loss: 0, resign: 0 };
export const gameScore = ({ result = 'loss', peeks = 0, illegals = 0 } = {}) => Math.max(0, (GAME_POINTS[result] ?? 0) - PEEK_COST * peeks - ILLEGAL_COST * illegals);
// the result for him: 'win' | 'draw' | 'loss' from a finished chess.js game (his colour), 'resign' when he gave up
export function gameResult(chess, color) {
  if (chess.isCheckmate()) return chess.turn() === color ? 'loss' : 'win';
  return 'draw';
}
// a midgame from one of his games (plies 10 to 24, with at least 6 plies left): { fen, ply, label } or null
export function gameStart(sources = [], rnd = Math.random) {
  const pool = sources.filter(s => s.san && s.san.length >= 16);
  if (!pool.length) return null;
  const src = pick(pool, rnd), ply = between(10, Math.min(24, src.san.length - 6), rnd), c = new Chess();
  for (let i = 0; i < ply; i++) c.move(src.san[i]);
  return c.isGameOver() ? null : { fen: c.fen(), ply, label: moveLabel(ply - 1, src.san[ply - 1]) };
}
// what a finished game saves
export function finishGame(meta, { result = 'loss', peeks = 0, illegals = 0, color = 'w', strength = '1800', start = 'normal', view = 'hidden', fade = '5', today = '' } = {}) {
  const see = seeState(meta), g = see.game, score = gameScore({ result, peeks, illegals });
  see.game = { ...g, played: g.played + 1, won: g.won + (result === 'win' ? 1 : 0), drawn: g.drawn + (result === 'draw' ? 1 : 0), lost: g.lost + (result === 'loss' || result === 'resign' ? 1 : 0), best: Math.max(g.best, score), peeks: g.peeks + peeks, illegals: g.illegals + illegals, last: { color, strength, start, view: GAME_VIEWS.includes(view) ? view : 'hidden', fade: GAME_FADES.includes(fade) ? fade : '5' } };
  see.days = dayStreak(see.days, today);
  return { see, score, newBest: score > g.best };
}

/* ---------- Squares ---------- */
// a question: { drill, kind, args, opts: [values], answer, par }; the words are in js/blindtext.js
const YN = ['yes', 'no'];
export const SQ_KINDS = level => (level <= 1 ? ['colour'] : level === 2 ? ['colour', 'diag'] : ['colour', 'diag', 'knon']);
function diagQuestion(level, rnd) {
  const a = pick(SQUARES, rnd); let b;
  const same = rnd() < 0.5;
  if (same) {
    const near = level < 5, cands = SQUARES.filter(s => sameDiagonal(a, s) && (!near || kingDist(a, s) >= 2));
    b = cands.length ? pick(cands, rnd) : null;
  }
  if (!b) {   // a near miss (the same colour but not the diagonal) from level 4, else any square
    const cands = SQUARES.filter(s => s !== a && !sameDiagonal(a, s) && (level < 4 || isDark(s) === isDark(a)));
    b = pick(cands, rnd);
  }
  return { kind: 'diag', args: { a, b }, opts: YN, answer: sameDiagonal(a, b) ? 'yes' : 'no' };
}
function knightOnQuestion(level, rnd) {
  for (let tries = 0; tries < 200; tries++) {
    const from = pick(SQUARES.filter(s => fileOf(s) > 0 && fileOf(s) < 7 && rankOf(s) > 0 && rankOf(s) < 7 || level >= 6), rnd);
    const useFile = rnd() < 0.5, kt = knightTargets(from);
    const at = useFile ? FILES[between(0, 7, rnd)] : String(between(1, 8, rnd));
    const onLine = s => (useFile ? s[0] === at : s[1] === at), hits = kt.filter(onLine);
    if (hits.length < 1) continue;
    const answer = pick(hits, rnd);
    // distractors: squares on the line that are not a knight's move, and knight's moves that are not on the line
    const onOnly = shuffle(SQUARES.filter(s => onLine(s) && !kt.includes(s) && s !== from), rnd), kOnly = shuffle(kt.filter(s => !onLine(s)), rnd);
    const wrong = [...onOnly.slice(0, 2), ...kOnly.slice(0, 1)];
    if (wrong.length < 3) continue;
    return { kind: 'knon', args: { from, line: useFile ? 'file' : 'rank', at }, opts: shuffle([answer, ...wrong], rnd).sort(), answer };
  }
  return diagQuestion(level, rnd);
}
export function squaresQuestion(level, rnd = Math.random) {
  const kind = pick(SQ_KINDS(level), rnd);
  const q = kind === 'colour' ? (() => { const sq = pick(SQUARES, rnd); return { kind, args: { sq }, opts: ['light', 'dark'], answer: isDark(sq) ? 'dark' : 'light' }; })()
    : kind === 'diag' ? diagQuestion(level, rnd) : knightOnQuestion(level, rnd);
  return { drill: 'sq', par: parOf('sq', level), ...q };
}

/* ---------- Paths ---------- */
export const PA_KINDS = level => (level <= 1 ? ['kndist', 'kidist'] : level === 2 ? ['kndist', 'bione', 'kidist'] : ['kndist', 'bione', 'bitwo', 'bimin', 'kntwo', 'kidist']);
function kneightPair(level, rnd) {
  const max = level <= 1 ? 2 : level === 2 ? 3 : level === 3 ? 4 : 6;
  for (let i = 0; i < 400; i++) { const a = pick(SQUARES, rnd), b = pick(SQUARES, rnd), d = knightDist(a, b); if (d >= 1 && d <= max && (level >= 2 || d <= 2)) return { a, b, d }; }
  return { a: 'b1', b: 'c3', d: 1 };
}
export function pathsQuestion(level, rnd = Math.random) {
  const kind = pick(PA_KINDS(level), rnd), par = parOf('pa', level);
  if (kind === 'kndist') { const { a, b, d } = kneightPair(level, rnd); return { drill: 'pa', par, kind, args: { a, b }, opts: [1, 2, 3, 4, 5, 6].filter(n => n <= Math.max(3, Math.min(6, d + 2))), answer: d }; }
  if (kind === 'kidist') { let a, b; do { a = pick(SQUARES, rnd); b = pick(SQUARES, rnd); } while (kingDist(a, b) < 1 || (level <= 1 && kingDist(a, b) > 4)); return { drill: 'pa', par, kind, args: { a, b }, opts: [1, 2, 3, 4, 5, 6, 7].filter(n => n <= Math.max(4, kingDist(a, b) + 1)), answer: kingDist(a, b) }; }
  if (kind === 'bione') {
    const a = pick(SQUARES, rnd); const same = rnd() < 0.5;
    const cands = SQUARES.filter(s => s !== a && (same ? sameDiagonal(a, s) : isDark(s) === isDark(a) && !sameDiagonal(a, s)));
    const b = pick(cands, rnd);
    return { drill: 'pa', par, kind, args: { a, b }, opts: YN, answer: sameDiagonal(a, b) ? 'yes' : 'no' };
  }
  if (kind === 'bitwo') {   // never on one diagonal: the answer is the colour
    const a = pick(SQUARES, rnd); const same = rnd() < 0.5;
    const cands = SQUARES.filter(s => s !== a && !sameDiagonal(a, s) && (same ? isDark(s) === isDark(a) : isDark(s) !== isDark(a)));
    const b = pick(cands, rnd);
    return { drill: 'pa', par, kind, args: { a, b }, opts: YN, answer: bishopDist(a, b) <= 2 ? 'yes' : 'no' };
  }
  if (kind === 'bimin') {
    const a = pick(SQUARES, rnd); let b; do b = pick(SQUARES, rnd); while (b === a);
    const d = bishopDist(a, b);
    return { drill: 'pa', par, kind, args: { a, b }, opts: [1, 2, 'never'], answer: d === Infinity ? 'never' : d };
  }
  // kntwo: which square can the knight reach in exactly two moves
  for (let i = 0; i < 200; i++) {
    const from = pick(SQUARES, rnd), two = knightExactly(from, 2); two.delete(from);
    const ok = [...two], bad = SQUARES.filter(s => !two.has(s) && s !== from && (level < 5 || isDark(s) === isDark(from)));
    if (!ok.length || bad.length < 3) continue;
    const answer = pick(ok, rnd), wrong = shuffle(bad, rnd).slice(0, 3);
    return { drill: 'pa', par: par + 4, kind: 'kntwo', args: { from }, opts: shuffle([answer, ...wrong], rnd).sort(), answer };
  }
  return pathsQuestion(1, rnd);
}

/* ---------- Follow the moves ---------- */
export const FM_MOVES = [2, 3, 4, 5, 6, 7, 8, 8];          // moves given, by level
export const movesAt = level => FM_MOVES[Math.max(1, Math.min(MAX_LEVEL, level)) - 1];
export const showMs = level => (level <= 2 ? 8000 : level <= 4 ? 7000 : level <= 6 ? 6000 : 5000);
// the lines used when a profile has no games and no trees
export const BUILTIN_LINES = [
  { name: 'Italian Game', san: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6 Bb3 Ba7 Nbd2 h6 Nf1 Be6 Bxe6 fxe6'.split(' ') },
  { name: 'Ruy Lopez', san: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Na5 Bc2 c5 d4 Qc7'.split(' ') },
  { name: 'Queen\'s Gambit Declined', san: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6 cxd5 Nxd5 Bxe7 Qxe7 Nxd5 exd5'.split(' ') },
  { name: 'Sicilian Najdorf', san: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3 Be7 Qd2 O-O O-O-O Nbd7 g4 b5'.split(' ') },
  { name: 'French Defence', san: 'e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7 Bxe7 Qxe7 f4 O-O Nf3 c5 dxc5 Nc6 Bd3 Nxc5'.split(' ') },
  { name: 'King\'s Indian', san: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7 Ne1 Nd7 Nd3 f5 Bd2 Nf6'.split(' ') },
];
const replay = (san, upto) => { const c = new Chess(); for (let i = 0; i < upto; i++) c.move(san[i]); return c; };
export const moveLabel = (ply, san) => `${Math.floor(ply / 2) + 1}${ply % 2 ? '...' : '.'}${san}`;
// sources: [{ kind: 'game' | 'line', san: [...], color?, name? }]. One scenario: a position from a source, then n real moves after it.
// -> { src, ply, fen0, orient, moves: [san], labels, fen1 (the position after them), touched: [squares] } or null when no source is long enough
export function followScenario({ sources = [], level = 1, rnd = Math.random, minPly = 6, maxPly = 30 } = {}) {
  const n = movesAt(level);
  const fits = sources.filter(s => s.san && s.san.length >= n + 3);
  const pool = fits.length ? fits : BUILTIN_LINES.map(s => ({ kind: 'builtin', ...s }));
  const lines = pool.filter(s => s.kind === 'line'), games = pool.filter(s => s.kind === 'game');
  const src = lines.length && games.length ? pick(rnd() < 0.5 ? lines : games, rnd) : pick(pool, rnd);
  const lo = Math.min(minPly, src.san.length - n), hi = Math.min(maxPly, src.san.length - n);
  const ply = between(Math.max(0, lo), Math.max(lo, hi), rnd);
  const c = replay(src.san, ply), fen0 = c.fen(), moves = [], touched = [];
  for (let i = 0; i < n; i++) { const m = c.move(src.san[ply + i]); moves.push(m.san); touched.push(m.from, m.to); }
  const labels = moves.map((s, i) => moveLabel(ply + i, s));
  return { src: { kind: src.kind, name: src.name || '', color: src.color || '', san: src.san }, ply, fen0, orient: src.color === 'b' ? 'b' : src.color === 'w' ? 'w' : (rnd() < 0.5 ? 'w' : 'b'), moves, labels, fen1: c.fen(), touched: [...new Set(touched)] };
}
const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
export const pieceName = t => NAME[t];
export const pieceCode = p => p.color + p.type;                  // 'wn'
const piecesOf = c => c.board().flat().filter(Boolean);
// the questions about the position after the moves: 3 of different kinds, from the level's set.
export const FM_KINDS = level => (level <= 1 ? ['on', 'on', 'on'] : level === 2 ? ['on', 'on', 'check', 'count'] : level <= 4 ? ['on', 'take', 'attacked', 'count', 'check'] : ['on', 'take', 'attacked', 'count', 'check', 'attacked']);
export function followQuestions(fen, touched, level, rnd = Math.random, n = 3) {
  const c = new Chess(fen), out = [], used = new Set();
  const mk = {
    on: () => {
      // the answer is a piece (with its colour) or an empty square, about one in four; the options always hold "empty" and 4 to 6 pieces that
      // could stand there: the ones on the board, the answer's look-alikes, and what stands around the square
      const occ = piecesOf(c), free = s => !used.has('on' + s), wantEmpty = rnd() < 0.3;
      const tsq = touched.filter(s => free(s) && !!c.get(s) === !wantEmpty);
      const near = s => occ.some(p => p.square !== s && kingDist(p.square, s) <= 1);
      const any = SQUARES.filter(s => free(s) && !!c.get(s) === !wantEmpty && (!wantEmpty || near(s)));
      const sq = tsq.length && rnd() < 0.75 ? pick(tsq, rnd) : any.length ? pick(any, rnd) : null;
      if (!sq) return null; used.add('on' + sq);
      const p = c.get(sq), answer = p ? pieceCode(p) : 'empty', onBoard = [...new Set(occ.map(pieceCode))];
      const alike = p ? ['p', 'n', 'b', 'r', 'q', 'k'].flatMap(t => [p.color + t, (p.color === 'w' ? 'b' : 'w') + t]).filter(x => onBoard.includes(x)) : [];
      const around = occ.filter(o => kingDist(o.square, sq) <= 2).map(pieceCode);
      const n = between(4, 6, rnd), opts = new Set([answer, 'empty']);
      for (const x of [...shuffle(alike, rnd), ...shuffle(around, rnd), ...shuffle(onBoard, rnd)]) { if (opts.size >= n) break; opts.add(x); }
      return { kind: 'on', args: { sq }, opts: shuffle([...opts], rnd), answer };
    },
    check: () => ({ kind: 'check', args: { side: c.turn() }, opts: YN, answer: c.isCheck() ? 'yes' : 'no' }),
    count: () => {
      const color = rnd() < 0.5 ? 'w' : 'b', k = piecesOf(c).filter(p => p.color === color).length;
      const o = [...new Set([k - 2, k - 1, k, k + 1, k + 2].filter(x => x >= 1))].slice(0, 5);
      return { kind: 'count', args: { color }, opts: o, answer: k };
    },
    attacked: () => {
      const by = rnd() < 0.5 ? 'w' : 'b', yes = rnd() < 0.5;
      const cands = SQUARES.filter(s => !used.has('at' + s) && (c.attackers(s, by).length > 0) === yes && (yes ? true : !!c.get(s) || touched.includes(s)));
      const sq = cands.length ? pick(cands, rnd) : null; if (!sq) return null; used.add('at' + sq);
      return { kind: 'attacked', args: { sq, by }, opts: YN, answer: c.attackers(sq, by).length ? 'yes' : 'no' };
    },
    take: () => {
      // a square with a piece of the side not to move that the side to move can capture; the options are pieces of the side to move
      const side = c.turn(), moves = c.moves({ verbose: true }).filter(m => m.captured);
      const sqs = [...new Set(moves.map(m => m.to))].filter(s => !used.has('tk' + s)); if (!sqs.length) return null;
      const sq = pick(sqs, rnd); used.add('tk' + sq);
      const can = new Set(moves.filter(m => m.to === sq).map(m => m.from));
      const mine = piecesOf(c).filter(p => p.color === side && p.type !== 'k').map(p => ({ sq: p.square, code: pieceCode(p) }));
      const yes = mine.filter(p => can.has(p.sq)), no = shuffle(mine.filter(p => !can.has(p.sq)), rnd);
      if (!yes.length || no.length < 2) return null;
      const right = pick(yes, rnd);
      const opts = shuffle([right, ...no.slice(0, 3)], rnd).map(p => `${p.code}@${p.sq}`);
      return { kind: 'take', args: { sq }, opts, answer: `${right.code}@${right.sq}` };
    },
  };
  const kinds = shuffle(FM_KINDS(level), rnd);
  for (const k of kinds) { if (out.length >= n) break; if (out.some(q => q.kind === k && k !== 'on')) continue; const q = mk[k](); if (q) out.push({ drill: 'fm', par: 0, ...q }); }
  for (let i = 0; i < 20 && out.length < n; i++) { const q = mk.on(); if (q) out.push({ drill: 'fm', par: 0, ...q }); }
  return out;
}
export const isRight = (q, v) => String(v) === String(q.answer);

/* ---------- Blind puzzles ---------- */
// level -> { kind: 'mate1' | 'mate2' | 'tactic', maxPieces }
export const BP_LEVELS = [null, { kind: 'mate1', max: 8 }, { kind: 'mate1', max: 10 }, { kind: 'mate1', max: 12 }, { kind: 'mate2', max: 10 }, { kind: 'mate2', max: 12 }, { kind: 'tactic', max: 12 }, { kind: 'mate2', max: 16 }, { kind: 'tactic', max: 16 }];
const countPieces = fen => fen.split(' ')[0].replace(/[^a-zA-Z]/g, '').length;
// mate in 1 (his move), mate in 2 (his move, the reply, his mating move), a tactic (two-move puzzles that are not mates: his move, the reply, his follow-up)
export const puzzleKind = p => (p.themes.includes('mateIn1') ? 'mate1' : p.themes.includes('mateIn2') ? 'mate2' : p.themes.includes('short') && !p.themes.includes('mate') ? 'tactic' : null);
// the position he is given: the puzzle's, after the opponent's first move
export function puzzlePosition(p) {
  const c = new Chess(p.fen), u = p.moves[0];
  c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined });
  return c;
}
// the pieces as text: "Kg1 Qd1 Rf1 Nc3 a2 b2 g2 h2" (pieces by value, pawns as their squares)
export function pieceList(fen, color) {
  const c = new Chess(fen), order = 'kqrbnp';
  return piecesOf(c).filter(p => p.color === color).sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type) || a.square.localeCompare(b.square))
    .map(p => (p.type === 'p' ? '' : p.type.toUpperCase()) + p.square).join(' ');
}
// n puzzles for a level, the lowest rated first: widens the rating window only while the level has too few
export function blindPuzzles({ puzzles = [], level = 1, n = ROUND.bp, seen = new Set(), rnd = Math.random } = {}) {
  const L = BP_LEVELS[Math.max(1, Math.min(MAX_LEVEL, level))];
  const pool = [];
  for (const p of puzzles) {
    if (seen.has(p.id) || puzzleKind(p) !== L.kind) continue;
    let c; try { c = puzzlePosition(p); } catch (e) { continue; }
    const pcs = countPieces(c.fen()); if (pcs > L.max || pcs < 4) continue;
    if (L.kind === 'mate1' && p.moves.length !== 2) continue;
    if (L.kind !== 'mate1' && p.moves.length !== 4) continue;
    pool.push(p);
  }
  pool.sort((a, b) => a.rating - b.rating);
  for (const cap of [1100, 1400, 1700, 2000, 4000]) {
    const w = pool.filter(p => p.rating <= cap);
    if (w.length >= n * 3 || cap === 4000) return shuffle(w.slice(0, Math.max(n * 3, 12)), rnd).slice(0, n);
  }
  return [];
}
// -> { id, fen, side, white, black, kind, mateIn, steps: [{ mine, uci }] } what the screen needs of one puzzle
export function blindPuzzle(p) {
  const c = puzzleKind(p) && puzzlePosition(p), fen = c.fen(), kind = puzzleKind(p), sol = p.moves.slice(1);
  return { id: p.id, fen, side: c.turn(), white: pieceList(fen, 'w'), black: pieceList(fen, 'b'), kind, mateIn: kind === 'mate1' ? 1 : kind === 'mate2' ? 2 : 0, steps: sol.length > 1 ? 2 : 1, rating: p.rating, sol, pieces: countPieces(fen) };
}
// is his move (SAN, in the position `fen`) the answer at index k of the solution (0: his first move, 2: his second)? Any move that mates is right; else the solution's move
export function puzzleMoveOk(fen, sol, k, san) {
  const c = new Chess(fen); let m; try { m = c.move(san); } catch (e) { return false; }
  if (c.isCheckmate()) return true;
  const u = sol[k]; return !!u && m.from + m.to + (m.promotion || '') === u;
}

/* ---------- Your lines, blind ---------- */
// his line as steps to recite: [{ ply, san, mine }]; the first `2 + level` of his moves (the whole line when it is shorter)
export const lineMoves = level => 2 + level;
export function lineTask(moves, side, level) {
  const m = Array.isArray(moves) ? moves : moves.split(' ');
  const want = lineMoves(level); let mine = 0, cut = m.length;
  for (let i = 0; i < m.length; i++) { if ((side === 'w') === (i % 2 === 0)) { mine++; if (mine === want) { cut = i + 1; break; } } }
  return m.slice(0, cut).map((san, ply) => ({ ply, san, mine: (side === 'w') === (ply % 2 === 0) }));
}

/* ---------- the move picker ---------- */
export const PIECES = ['K', 'Q', 'R', 'B', 'N'];
export const PICK_MAX = 8;
// the buttons: a piece, a file, a rank, x, a promotion (=Q ...), a castle, back, clear
export function pickerPress(text, key) {
  const t = text || '';
  if (key === 'clear') return '';
  if (key === 'back') return t.slice(0, -1);
  if (key === 'O-O' || key === 'O-O-O') return key;
  if (/^=[QRBN]$/.test(key)) return /=[QRBN]?$/.test(t) ? t.replace(/=[QRBN]?$/, key) : (/[a-h][18]$/.test(t) ? t + key : t);
  if (t.length >= PICK_MAX) return t;
  if (/^O-O/.test(t)) return t;                    // a castle takes only back and clear
  if (PIECES.includes(key)) return t === '' || t === 'x' ? key : t;   // a piece only starts a move
  return t + key;
}
// what he wrote against the legal moves of `chess` -> { ok: true, move } | { ok: false, why: 'empty' | 'illegal' | 'ambiguous' }
const clean = s => s.replace(/[+#!?]/g, '').replace(/\s+/g, '');
export function resolveMove(chess, text) {
  const raw = clean(String(text || ''));
  if (!raw) return { ok: false, why: 'empty' };
  const legal = chess.moves({ verbose: true });
  const castle = /^[0oO]-?[0oO](-?[0oO])?$/.exec(raw);
  if (castle) { const long = !!castle[1], m = legal.filter(x => x.san.replace(/[+#]/g, '') === (long ? 'O-O-O' : 'O-O')); return m.length ? { ok: true, move: m[0] } : { ok: false, why: 'illegal' }; }
  const uci = /^([a-h][1-8])[-x]?([a-h][1-8])=?([qrbnQRBN])?$/.exec(raw);
  if (uci && raw.length >= 4 && !/^[a-h][1-8]$/.test(raw)) { const m = legal.filter(x => x.from === uci[1] && x.to === uci[2] && (!x.promotion || x.promotion === (uci[3] || 'q').toLowerCase())); return m.length ? { ok: true, move: m[0] } : { ok: false, why: 'illegal' }; }
  // by structure: [piece] [file] [rank] [x] square [=promotion]; a lower-case piece letter is read as a piece unless it is the file b
  const parse = key => { const m = /^([KQRBN])?([a-h])?([1-8])?[x:]?([a-h][1-8])=?([QRBNqrbn])?$/.exec(key); return m && { piece: m[1] ? m[1].toLowerCase() : 'p', df: m[2], dr: m[3], to: m[4], promo: m[5] ? m[5].toLowerCase() : '' }; };
  const key = raw.replace(/[-]/g, ''), tries = [key];
  if (/^[kqrnb][a-h1-8x]/.test(key)) tries.push(key[0].toUpperCase() + key.slice(1));
  if (/^[A-H][1-8x]/.test(key)) tries.push(key.toLowerCase());
  for (const k of tries) {
    const x = parse(k); if (!x) continue;
    let hit = legal.filter(m => m.piece === x.piece && m.to === x.to && (!x.df || m.from[0] === x.df) && (!x.dr || m.from[1] === x.dr));
    if (x.piece === 'p' && !x.dr && x.df && !/x/.test(k)) hit = hit.filter(m => m.from[0] === x.df);   // "ed5" and "exd5" both name the e-pawn
    const promos = hit.filter(m => m.promotion);
    if (promos.length) hit = hit.filter(m => m.promotion === (x.promo || 'q'));
    else if (x.promo) hit = [];
    if (hit.length === 1) return { ok: true, move: hit[0] };
    if (hit.length > 1) return { ok: false, why: 'ambiguous' };
  }
  return { ok: false, why: 'illegal' };
}
