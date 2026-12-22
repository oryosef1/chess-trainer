// Which pawn structure of "Structure of the week" one of his games had, and what the board alone proves about how he played it
// (docs/specs/2026-12-22-structures.md, "His games"). Pure. The board definitions are the ones of tools/check_struct.py
// (tests/gamestruct.test.mjs checks that both agree).
import { fensOf } from './core.js';

// It stood when the board matched after MIN half-moves in a row (4 moves of each side). A shorter stay is a shape passed on the way to
// another. One half-move that does not match between two that do is an exchange being answered: it does not break the stay.
export const MIN = 8;
// From 6 queens, rooks, bishops and knights on the board (both sides together) it is an endgame: what stands there is not counted.
export const ENDGAME = 6;

/* ---------- a board: 64 squares, a1 = 0, h8 = 63; 'P' is a White pawn, 'p' a Black one ---------- */
export function boardOf(fen) {
  const b = new Array(64).fill('');
  fen.split(' ')[0].split('/').forEach((row, i) => {
    let f = 0;
    for (const ch of row) { if (ch >= '1' && ch <= '8') f += +ch; else b[(7 - i) * 8 + f++] = ch; }
  });
  return b;
}
export const at = name => (name.charCodeAt(1) - 49) * 8 + name.charCodeAt(0) - 97;
// one move on the board, by its UCI (en passant, castling and promotion included)
function apply(b, uci) {
  const from = at(uci.slice(0, 2)), to = at(uci.slice(2, 4)), p = b[from], white = p === p.toUpperCase();
  if ((p === 'P' || p === 'p') && from % 8 !== to % 8 && !b[to]) b[(from >> 3) * 8 + (to % 8)] = '';
  if ((p === 'K' || p === 'k') && Math.abs(to - from) === 2) {
    const rook = to > from ? from + 3 : from - 4;
    b[(from + to) / 2] = b[rook]; b[rook] = '';
  }
  b[to] = uci[4] ? (white ? uci[4].toUpperCase() : uci[4]) : p; b[from] = '';
}

/* ---------- the definitions ---------- */
// pawns by side and file: ranks as 1 … 8
function pawns(b) {
  const w = [[], [], [], [], [], [], [], []], k = [[], [], [], [], [], [], [], []];
  for (let s = 8; s < 56; s++) if (b[s] === 'P') w[s % 8].push((s >> 3) + 1); else if (b[s] === 'p') k[s % 8].push((s >> 3) + 1);
  return { w, b: k };
}
const C = 2, D = 3, E = 4;
const has = (files, f, ...ranks) => files[f].some(r => ranks.includes(r));
const openSicilian = P => !P.w[D].length && has(P.w, E, 4, 5) && !P.b[C].length && has(P.b, D, 5, 6, 7);
// whose isolated pawn: 'w', 'b' or null
function isolated(P) {
  for (const [me, him, home] of [['w', 'b', 4], ['b', 'w', 5]]) {
    const mine = P[me];
    if (has(mine, D, home) && !mine[C].length && !mine[E].length && mine[D].length === 1 && !P[him][D].length) return me;
  }
  return null;
}
const caroKann = P => has(P.w, D, 4) && P.w[D].length === 1 && P.w[C].length > 0 && !P.w[E].length && !P.b[D].length && has(P.b, E, 6) && has(P.b, C, 6, 7);
const pawnChain = P => has(P.w, D, 4) && has(P.w, E, 5) && has(P.b, D, 5) && has(P.b, E, 6)
  && P.w[C].length <= 1 && P.w[C].every(r => r === 2 || r === 3) && P.b[C].length <= 1 && P.b[C].every(r => r >= 5);
const carlsbad = P => has(P.w, D, 4) && has(P.b, D, 5) && has(P.b, C, 6) && has(P.w, E, 2, 3) && !P.w[C].length && !P.b[E].length && P.w[D].length === 1 && P.b[D].length === 1;

// every definition the position matches: { sicilian, iqp: 'w'|'b'|null, caro, chain, carlsbad }
export function shapes(fenOrBoard) {
  const P = pawns(typeof fenOrBoard === 'string' ? boardOf(fenOrBoard) : fenOrBoard);
  return { sicilian: openSicilian(P), iqp: isolated(P), caro: caroKann(P), chain: pawnChain(P), carlsbad: carlsbad(P) };
}

/* ---------- a game ---------- */
const PIECES = 'QRBNqrbn';
// every position of the game as a board (fast: by the UCI moves; a game without them is replayed by its SAN)
export function boardsOf(g) {
  if (!Array.isArray(g.uci) || g.uci.length !== (g.san || g.uci).length) return fensOf(g).map(boardOf);
  const b = boardOf(g.startFen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR'), out = [b.slice()];
  for (const u of g.uci) { apply(b, u); out.push(b.slice()); }
  return out;
}

// the longest stay of one shape before the endgame: { from, to } (positions), or null. `flags`: per position, what holds it (false: no)
function longest(flags) {
  let best = null, from = -1, key = null;
  for (let i = 0; i <= flags.length; i++) {
    const f = flags[i];
    if (from >= 0 && f !== key) {
      if (f === false && flags[i + 1] === key) continue; // (one half-move out, then the same shape again)
      let to = i - 1; while (flags[to] !== key) to--;
      if (to - from >= (best ? best.to - best.from + 1 : MIN - 1)) best = { from, to, key };
      from = -1;
    }
    if (from < 0 && f) { from = i; key = f; }
  }
  return best;
}

// The structure the game had: the one that stood longest (the isolated pawn first at a tie: it says more than the Sicilian it can stand
// in). `color`: his. `sicilian`: does this player have a Sicilian (js/struct.js idsFor)? By his colour the Sicilian is 'sicilian' (White)
// or 'sicblack' (Black). → { id, from, to, owner } (from/to: the first and last position of the stay; owner: of the isolated pawn) or null.
export function structureOf(g, color = g.color, { sicilian = true } = {}, boards = boardsOf(g)) {
  const seen = [];
  for (const b of boards) {
    let pieces = 0;
    for (const p of b) if (p && PIECES.includes(p)) pieces++;
    if (pieces <= ENDGAME) break;
    seen.push(shapes(b));
  }
  if (seen.length < MIN) return null;
  let best = null;
  for (const shape of ['iqp', 'sicilian', 'caro', 'chain', 'carlsbad']) {
    if (shape === 'sicilian' && !sicilian) continue;
    const r = longest(seen.map(s => s[shape] || false));
    if (r && (!best || r.to - r.from > best.to - best.from)) {
      best = { id: shape === 'sicilian' && color === 'b' ? 'sicblack' : shape, from: r.from, to: r.to, owner: shape === 'iqp' ? r.key : null };
    }
  }
  return best;
}

/* ---------- the plan for his side, and what the board shows he did of it ---------- */
const NAMES = { sicilian: 'the Open Sicilian pawns', sicblack: 'the Open Sicilian pawns', iqp: 'the isolated pawn', caro: 'the Caro-Kann pawns', chain: 'the pawn chain', carlsbad: 'the Carlsbad pawns' };
// Each sentence is one the course teaches (shortened). It must be true wherever it shows: it leans only on what the definition
// guarantees, or `needs` asks the board where the stay begins.
const own = (b, piece, color) => b.includes(color === 'w' ? piece.toUpperCase() : piece);
export const PLANS = {
  sicilian: [{ text: 'Put your rooks on the half-open d-file.' }],
  sicblack: [{ text: 'Put a rook on the c-file.' }],
  iqpMine: [{ text: 'Do not swap pieces without a reason.' }],
  iqpHis: [{ text: 'Put a piece in front of the pawn first.' }],
  caroW: [{ text: 'Get a knight to e5 and keep it there.', needs: b => own(b, 'n', 'w') }, { text: 'You have more room, so keep pieces on the board.' }],
  caroB: [{ text: 'c5 is the move that usually frees you.' }],
  chainW: [{ text: 'You have more room on the king side.' }],
  chainB: [{ text: 'Attack d4, the pawn at the back of the chain.' }],
  carlsbadW: [{ text: 'Push your b-pawn to b4 and then to b5.', needs: b => [1, 2, 3].some(r => b[r * 8 + 1] === 'P') }, { text: 'The c-file is a road for your rooks.' }],
  carlsbadB: [{ text: 'Put a knight on e4: your d5 pawn guards it.', needs: b => own(b, 'n', 'b') }, { text: 'Use the half-open e-file.' }],
};
// What can be decided from the board alone: he played the break (a push straight ahead), or his piece reached the square and stayed
// for 3 of his turns (js/struct.js judgeGoal holds it that long). Anything else: nothing is said.
export const FACTS = {
  sicilian: [{ knight: 'd5', text: 'Your knight reached d5 and stayed.' }],
  sicblack: [{ push: ['d6d5', 'd7d5'], text: 'You played the d5 break.' }, { push: ['b5b4'], text: 'You played the b4 break.' }],
  iqpMineW: [{ push: ['d4d5'], text: 'You pushed the pawn to d5.' }],
  iqpMineB: [{ push: ['d5d4'], text: 'You pushed the pawn to d4.' }],
  iqpHisW: [{ block: 'd5', text: 'You kept a piece on d5, in front of the pawn.' }],
  iqpHisB: [{ block: 'd4', text: 'You kept a piece on d4, in front of the pawn.' }],
  caroW: [{ knight: 'e5', text: 'Your knight reached e5 and stayed.' }],
  caroB: [{ push: ['c6c5', 'c7c5'], text: 'You played the c5 break.' }],
  chainW: [{ push: ['f4f5'], text: 'You played the f5 break.' }],
  chainB: [{ push: ['c7c5', 'c6c5'], text: 'You played the c5 break.' }, { push: ['f7f6'], text: 'You played the f6 break.' }],
  carlsbadW: [{ push: ['b4b5'], text: 'You played the b5 break.' }],
  carlsbadB: [{ knight: 'e4', text: 'Your knight reached e4 and stayed.' }, { push: ['c6c5'], text: 'You played the c5 break.' }],
};
const sideKey = (s, color) => (s.id === 'sicilian' || s.id === 'sicblack' ? s.id : s.id === 'iqp' ? (s.owner === color ? 'iqpMine' : 'iqpHis') : s.id + (color === 'w' ? 'W' : 'B'));

// A knight of `color` on the square that no enemy knight, bishop or pawn attacks (js/struct.js outpost, on this board)
function safeKnight(b, square, color) {
  const s = at(square), white = color === 'w', f = s % 8, r = s >> 3;
  if (b[s] !== (white ? 'N' : 'n')) return false;
  const piece = (df, dr) => (f + df >= 0 && f + df < 8 && r + dr >= 0 && r + dr < 8 ? b[(r + dr) * 8 + f + df] : null);
  const [pawn, knight, bishop] = white ? ['p', 'n', 'b'] : ['P', 'N', 'B'];
  if (piece(1, white ? 1 : -1) === pawn || piece(-1, white ? 1 : -1) === pawn) return false;
  if ([[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]].some(([x, y]) => piece(x, y) === knight)) return false;
  return ![[1, 1], [1, -1], [-1, 1], [-1, -1]].some(([x, y]) => {
    for (let k = 1; ; k++) { const q = piece(x * k, y * k); if (q === null) return false; if (q) return q === bishop; }
  });
}
function happened(fact, g, color, stay, boards) {
  const turn = String(g.startFen || '').split(' ')[1] === 'b' ? 1 : 0, mine = i => (i + turn) % 2 === (color === 'w' ? 0 : 1); // is he to move in position i?
  if (fact.push) {
    for (let i = stay.from; i <= stay.to && i < boards.length - 1; i++) {
      if (!mine(i)) continue;
      if (fact.push.some(u => boards[i][at(u.slice(0, 2))] === (color === 'w' ? 'P' : 'p') && !boards[i][at(u.slice(2))]
        && boards[i + 1][at(u.slice(2))] === (color === 'w' ? 'P' : 'p') && !boards[i + 1][at(u.slice(0, 2))])) return true;
    }
    return false;
  }
  const holds = b => {
    if (fact.knight) return safeKnight(b, fact.knight, color);
    const p = b[at(fact.block)];
    return !!p && (color === 'w' ? 'NBRQ' : 'nbrq').includes(p);
  };
  let n = 0;
  for (let i = stay.from; i < boards.length; i++) {
    if (!mine(i)) continue;
    // a blockade counts only while the pawn stands there; a knight's three turns may run past the stay, but must begin in it
    if ((!fact.block || i <= stay.to) && (n || i <= stay.to) && holds(boards[i])) { if (++n >= 3) return true; }
    else { n = 0; if (i > stay.to) return false; }
  }
  return false;
}

// All the review needs: { id, name, owner: 'me' | 'him' | null, plan, did: '' | sentence, from, to }, or null (say nothing).
export function reviewStructure(g, color = g.color, opts = {}) {
  const boards = boardsOf(g), s = structureOf(g, color, opts, boards);
  if (!s) return null;
  const key = sideKey(s, color), first = boards[s.from];
  const factKey = s.owner ? key + s.owner.toUpperCase() : key;   // the isolated pawn's squares go by who has it
  const done = (FACTS[factKey] || []).find(f => happened(f, g, color, s, boards));
  return { id: s.id, name: NAMES[s.id], owner: s.owner ? (s.owner === color ? 'me' : 'him') : null, plan: PLANS[key].find(p => !p.needs || p.needs(first)).text, did: done ? done.text : '', from: s.from, to: s.to };
}

/* ---------- the words of the review's end screen ---------- */
export const lineOf = r => `Pawns: ${r.name}${r.owner === 'me' ? ' (you had it)' : r.owner === 'him' ? ' (he had it)' : ''}.`;
const words = s => String(s || '').split(/\s+/).filter(w => /[A-Za-z]/.test(w)).length;
// The end screen keeps to `max` visible words (the UI plan's rule 2). `used`: the words already on it. What does not fit is left out, the fact
// before the plan. → { line, plan, did } (plan and did may be '')
export function fitWords(r, used, max = 40) {
  const line = lineOf(r);
  let left = max - used - words(line);
  const plan = words(r.plan) <= left ? r.plan : '';
  left -= words(plan);
  return { line, plan, did: words(r.did) <= left ? r.did : '' };
}
// every sentence above that can reach a screen (tests/gamestruct.test.mjs: each has Hebrew)
export const allSentences = () => [
  ...Object.entries(NAMES).flatMap(([id, name]) => (id === 'iqp' ? ['me', 'him'] : [null]).map(owner => lineOf({ name, owner }))),
  ...Object.values(PLANS).flat().map(p => p.text),
  ...Object.values(FACTS).flat().map(f => f.text),
];

/* ---------- his games with one structure (the structure's page) ---------- */
export const WINDOW_DAYS = 60;
const CACHE = new Map(); // one game's structure, kept for the session
export function structureIdOf(g, sicilian = true) {
  const key = `${g.id}|${g.san.length}|${g.color}|${+sicilian}`;
  let id = CACHE.get(key);
  if (id === undefined) {
    let s = null;
    try { s = structureOf(g, g.color, { sicilian }); } catch (e) { /* a game whose moves cannot be replayed has none */ }
    CACHE.set(key, id = s ? s.id : null);
  }
  return id;
}
// The games of the last WINDOW_DAYS days with structure `id`, newest first. It works in slices of about `budget` ms and lets the page breathe
// between them (with 1000 games it must never hold the screen).
export async function gamesWith(games, id, { sicilian = true, now = Date.now(), budget = 10, clock = () => performance.now(), pause = () => new Promise(r => setTimeout(r)) } = {}) {
  const since = now / 1000 - WINDOW_DAYS * 86400;
  const recent = games.filter(g => g.end >= since).sort((a, b) => b.end - a.end), out = [];
  let t = clock();
  for (const g of recent) {
    if (clock() - t >= budget) { await pause(); t = clock(); }
    if (structureIdOf(g, sicilian) === id) out.push(g);
  }
  return out;
}
