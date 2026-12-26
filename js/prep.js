// Prep for an opponent (docs/specs/2026-12-18-prep.md). Pure: no DOM, no store, no app.js import. Plain data in, plain data out.
// A tree is { key, name, P: pieces, side: 'w' | 'b', slot }; slot 'prep' marks a prep tree. Positions are compared by CD.posKey (placement,
// side to move, castling), so a transposition counts. A game (his, from js/scout.js) is { color (his), score (his: 1 / 0.5 / 0), san, speed }.
import { Chess } from '../lib/chess.js';
import { posKey, walkPiece, isMine, cardIdAt, isDue } from './cards.js';

export const MIN_SPEED = 20;  // his games of a similar speed needed to use only those
export const MIN_N = 2;       // his games at a position to trust his own choices there
export const MAX_PLY = 30;    // the walk's depth (plies)
export const MIN_P = 0.02;    // a branch below this probability is not walked
export const GAP_MIN = 0.05;  // a gap: a move he plays in 5% or more of the games at a tree position
export const PAST = 8;        // Spar: his moves after the game leaves the prep's lines; Where he goes wrong: plies past a line's end
export const HABIT_MIN = 5;   // the player's own games at a position before his habit there counts
export const MAX_LINES = 6;
export const OTHER = 0.5;     // with no data of his at a tree position: the weight left for moves outside the tree
const SLOW = new Set(['rapid', 'classical', 'daily', 'correspondence']);
export const isSlow = s => SLOW.has(s);
const get = (b, k) => (!b ? null : b instanceof Map ? b.get(k) : b[k]);
const after = (c, san) => { const d = new Chess(c.fen()); d.move(san); return d; };

/* ---------- his games ---------- */
// his games with that colour (his colour); only the slow ones (rapid, classical, daily: as the player's games and club games are) when there are
// `min` or more, else all. -> { games, slow, all }
export function pickGames(games, color, min = MIN_SPEED) {
  const mine = games.filter(g => g.color === color && g.san && g.san.length >= 2);
  const slow = mine.filter(g => isSlow(g.speed));
  return slow.length >= min ? { games: slow, slow: true, all: mine.length } : { games: mine, slow: false, all: mine.length };
}
// Every position these games reached in their first `plies` plies: Map(pos -> { n (games), pts (the games' owner's points), moves: { san: { n, pts } } }).
// For his games the moves at his turn are his; for the player's own games (habit) they are the player's.
export function hisBook(games, plies = 24) {
  const book = new Map();
  for (const g of games) {
    const c = new Chess(), seen = new Set(), L = Math.min(g.san.length, plies);
    for (let i = 0; i <= L; i++) {
      const k = posKey(c); if (seen.has(k)) break; seen.add(k);
      const e = book.get(k) || book.set(k, { n: 0, pts: 0, moves: {} }).get(k);
      e.n++; e.pts += g.score || 0;
      if (i === L) break;
      const s = g.san[i], m = e.moves[s] || (e.moves[s] = { n: 0, pts: 0 }); m.n++; m.pts += g.score || 0;
      try { c.move(s); } catch (err) { break; }
    }
  }
  return book;
}
// His openings as a book (mode 'opening'): at each position of their lines where his side moves, the lines' moves; a chosen line counts 3,
// a sub-variation 1. openLines: [{ moves: 'e4 c5 Nf3 ...', main }]; side: his colour.
export function linesBook(openLines, side) {
  const book = new Map();
  for (const l of openLines) {
    const c = new Chess(), ms = l.moves.split(' '), w = l.main ? 3 : 1;
    for (let i = 0; i < ms.length; i++) {
      if (c.turn() === side) {
        const k = posKey(c), e = book.get(k) || book.set(k, { n: 0, pts: null, moves: {} }).get(k);
        e.n += w; const m = e.moves[ms[i]] || (e.moves[ms[i]] = { n: 0, pts: null }); m.n += w;
      }
      try { c.move(ms[i]); } catch (err) { break; }
    }
  }
  return book;
}
// His style (mode 'opening'): a move of his side in a chosen line scores 2 x (1 - 0.1 j) (j = its index among his moves there); a move only
// in sub-variations 0.6 x its share of them. -> Map(san -> score)
export function styleOf(openLines, side) {
  const out = new Map(), subs = openLines.filter(l => !l.main), cnt = new Map();
  for (const l of openLines) {
    const ms = l.moves.split(' ').filter((_, i) => (i % 2 === 0) === (side === 'w'));
    if (l.main) ms.forEach((m, j) => out.set(m, Math.max(out.get(m) || 0, 2 * Math.max(0.1, 1 - 0.1 * j))));
    else for (const m of new Set(ms)) cnt.set(m, (cnt.get(m) || 0) + 1);
  }
  for (const [m, c] of cnt) { const s = 0.6 * c / subs.length; if (s > (out.get(m) || 0)) out.set(m, s); }
  return out;
}
// His style from his own games (mode 'games', where his games are too few at a position): how often each move (SAN) is his in his first
// `moves` moves, scaled to 0..2. -> Map(san -> score)
export function styleFromGames(games, color, moves = 12) {
  const cnt = new Map();
  for (const g of games) for (let i = color === 'w' ? 0 : 1; i < Math.min(g.san.length, 2 * moves); i += 2) cnt.set(g.san[i], (cnt.get(g.san[i]) || 0) + 1);
  const max = Math.max(1, ...cnt.values());
  return new Map([...cnt].map(([m, n]) => [m, 2 * n / max]));
}

/* ---------- the trees, merged ---------- */
// The player's moves at a position of the merged index that a prediction walks: a gambit's move (`extra`) only where nothing else of his answers
export function ownMoves(e) {
  const all = [...e.mine], main = all.filter(([, ts]) => ts.some(t => !t.extra));
  return main.length ? main : all;
}
// -> Map(pos -> { mine: Map(san -> [{ key, prep }]), his: [san] }): the player's moves (with the trees that play them) and the replies the trees
// expect (in tree order), over every tree of that colour
export function unionIndex(trees) {
  const idx = new Map();
  const at = k => idx.get(k) || idx.set(k, { mine: new Map(), his: [] }).get(k);
  for (const T of trees) for (const P of T.P) {
    const w = walkPiece(P), m = P.moves.split(' ');
    for (let i = 0; i < m.length; i++) {
      const e = at(w.pos[i]);
      if (isMine(T.side, i)) { const l = e.mine.get(m[i]) || e.mine.set(m[i], []).get(m[i]); if (!l.some(x => x.key === T.key)) l.push({ key: T.key, prep: T.slot === 'prep', ...(T.gambit ? { extra: true } : {}) }); }
      else if (!e.his.includes(m[i])) e.his.push(m[i]);
    }
    at(w.pos[m.length]);
  }
  return idx;
}
// His weights at his turn. at: the book's entry here (his games or his openings' lines). With minN or more there, his own choices (every move
// he played, in the tree or not); else the tree's replies by style: 0.5 x 0.8^rank (tree order) + style(san), with OTHER left for the moves
// outside the tree. blend (his openings' lines,
// which name lines rather than count games): that share of the weight goes to the style weights of the tree's replies where the book has the
// position but its lines split (no move in 90% of them). -> { how: 'book' | 'style' | 'none', N, w: [{ san, p, n, pts, inTree }] } (most likely first)
export function replyWeights({ replies = [], at = null, style = null, minN = MIN_N, blend = 0, other = OTHER }) {
  const N = at ? Object.values(at.moves).reduce((a, x) => a + x.n, 0) : 0;
  const raw = replies.map((san, r) => 0.5 * 0.8 ** r + ((style && style.get(san)) || 0)), tot = raw.reduce((a, b) => a + b, 0);
  const sty = new Map(replies.map((san, r) => [san, raw[r] / tot]));
  // with no data of his here, a share is left for moves outside the tree (`other`, as much as an unliked first reply): a guess never
  // promises that he stays in book, so a line his games back goes before one only his style backs
  const styOut = new Map(replies.map((san, r) => [san, raw[r] / (tot + other)]));
  if (N >= minN) {
    const b = replies.length && Math.max(...Object.values(at.moves).map(x => x.n)) < 0.9 * N ? blend : 0; // not where the lines agree (1.e4 c5)
    const w = new Map(Object.entries(at.moves).map(([san, x]) => [san, { san, p: (1 - b) * x.n / N, n: x.n, pts: x.pts, inTree: replies.includes(san) }]));
    if (b) for (const [san, p] of sty) { const x = w.get(san) || w.set(san, { san, p: 0, n: 0, pts: 0, inTree: true }).get(san); x.p += b * p; }
    return { how: 'book', N, w: [...w.values()].sort((a, b2) => b2.p - a.p) };
  }
  if (!replies.length) return { how: 'none', N, w: [] };
  return { how: 'style', N, w: replies.map(san => ({ san, p: styOut.get(san), n: 0, pts: 0, inTree: true })).sort((a, b) => b.p - a.p) };
}

/* ---------- the predicted lines ---------- */
// trees: every active tree of the player's colour (side). book: his games' book (hisBook) or his openings' (linesBook); style: Map or null.
// At his turn the replies are weighted (replyWeights); at the player's turn the walk plays the move whose book lasts longest against him (expected
// plies in book), within half a ply a prep tree first, then tree order; a prep tree's move also when its book lasts half as long as the best.
// -> { lines: [{ san, p, end, trees, prepKeys, prep (a move only a prep tree plays), reach }], gaps: [{ pos, fen, path, san, share, n, pts, p, replies }], visited: [pos], depth,
//      choices: [{ path, pick, opts: [{ san, v, prep }] }] (the player's choices on the walk, with each move's plies in book) }
//    reach (games: true): { n, pts } of his games at the line's end, and last: { ply, n, pts }, the deepest position of it his games reached
export function predict({ trees, side, book = null, style = null, minN = MIN_N, gapN = 2, blend = 0, maxPly = MAX_PLY, minP = MIN_P, gapMin = GAP_MIN, maxLines = MAX_LINES, games = true }) {
  const idx = unionIndex(trees), memo = new Map(), visited = new Set(), onPath = new Set();
  // E values the player's choices with a share left for moves outside the tree where he has no data (a guess never promises he stays in book); the
  // lines' probabilities share the tree's replies by his style there (they say which of the tree's lines he goes into)
  const weights = (k, e, other = 0) => { visited.add(k); return replyWeights({ replies: e ? e.his : [], at: get(book, k), style, minN, blend, other }); };
  // E: the plies a game from here stays in book (his weights at his turn, the player's best move at the player's), to maxPly. The memo is by position and ply,
  // so a transposition reached late (near maxPly) never caps the same position reached early; a position already on the path (a repetition)
  // ends the book there, and a value that met one is not kept.
  let cuts = 0;
  const E = (c, ply) => {
    if (ply >= maxPly) return 0;
    const k = posKey(c), mk = k + '|' + ply;
    if (memo.has(mk)) return memo.get(mk);
    if (onPath.has(k)) { cuts++; return 0; }
    onPath.add(k); const c0 = cuts;
    const e = idx.get(k); let v = 0;
    if (c.turn() === side) { if (e && e.mine.size) v = Math.max(...ownMoves(e).map(([m]) => 1 + E(after(c, m), ply + 1))); }
    else for (const x of weights(k, e, OTHER).w) if (x.inTree && x.p > 0) v += x.p * (1 + E(after(c, x.san), ply + 1));
    onPath.delete(k);
    if (cuts === c0) memo.set(mk, v);
    return v;
  };
  // The player's move: the one whose book lasts longest; within half a ply a prep tree's first. A prep tree is built for this kind of opponent, so its
  // move is also played when the book after it lasts at least half as long as the best one's, but never for nothing: his own data (his
  // games, his openings' lines) must reach the position after it, and his replies must keep some of it in book. Without his data there, the
  // prep tree's move is valued by the style weights like any other and gets no preference.
  const choose = (c, ply) => {
    const e = idx.get(posKey(c)); if (!e || !e.mine.size) return null;
    const opts = ownMoves(e).map(([m, ts], i) => ({ m, ts, i, v: 1 + E(after(c, m), ply + 1), prep: ts.some(t => t.prep) }));
    const best = Math.max(...opts.map(o => o.v)), bestAfter = best - 1;
    const hasData = o => { const at = get(book, posKey(after(c, o.m))); return !!at && Object.values(at.moves).reduce((a, x) => a + x.n, 0) >= minN; };
    const prepOk = o => o.prep && o.v - 1 > 0 && o.v - 1 >= bestAfter / 2 && hasData(o);
    return opts.filter(o => o.v >= best - 0.5 || prepOk(o)).sort((a, b) => prepOk(b) - prepOk(a) || b.v - a.v || a.i - b.i)[0];
  };
  const choices = [];
  // used: the trees that play the line's moves; prepKeys: the prep trees that play a move of it no other tree plays there
  const lines = [], gaps = new Map();
  const walk = (c, path, p, ply, used, prepKeys) => {
    const k = posKey(c), e = idx.get(k);
    if (ply >= maxPly) { lines.push({ san: path, p, end: 'depth', trees: used, prepKeys }); return; }
    if (c.turn() === side) {
      const ch = choose(c, ply);
      if (!ch) { lines.push({ san: path, p, end: 'tree', trees: used, prepKeys }); return; }
      if (choices.length < 200) choices.push({ path, pick: ch.m, opts: ownMoves(idx.get(k)).map(([m, ts]) => ({ san: m, v: 1 + E(after(c, m), ply + 1), prep: ts.some(t => t.prep) })) });
      const only = ch.ts.every(t => t.prep) ? ch.ts.map(t => t.key) : [];
      walk(after(c, ch.m), [...path, ch.m], p, ply + 1, [...new Set([...used, ...ch.ts.map(t => t.key)])], [...new Set([...prepKeys, ...only])]);
      return;
    }
    const W = weights(k, e); let went = false;
    for (const x of W.w) {
      if (!x.inTree) {
        const share = W.N ? x.n / W.N : 0;
        if (W.how === 'book' && share >= gapMin && x.n >= gapN) {
          const id = k + ' ' + x.san, g = gaps.get(id);
          if (g) g.p += p * x.p; else gaps.set(id, { pos: k, fen: c.fen(), path, san: x.san, share, n: x.n, pts: x.pts, p: p * x.p, replies: e ? e.his.slice() : [] });
        }
        continue;
      }
      if (x.p <= 0 || p * x.p < minP) continue;
      went = true; walk(after(c, x.san), [...path, x.san], p * x.p, ply + 1, used, prepKeys);
    }
    if (!went) lines.push({ san: path, p, end: W.w.some(x => x.inTree && x.p > 0) ? 'rare' : W.how === 'book' ? 'left' : 'tree', trees: used, prepKeys });
  };
  const depth = E(new Chess(), 0);
  walk(new Chess(), [], 1, 0, [], []);
  const top = lines.filter(L => L.san.length).sort((a, b) => b.p - a.p || b.san.length - a.san.length).slice(0, maxLines)
    .map(L => ({ ...L, prep: L.prepKeys.length > 0, reach: games && book ? reachOf(book, L.san) : null }));
  return { lines: top, gaps: [...gaps.values()].sort((a, b) => b.p - a.p), visited: [...visited], depth, choices };
}
// how far his games went along a line: { n, pts } at its end, and last: the deepest ply his games reached ({ ply, n, pts }; ply = moves played)
export function reachOf(book, san) {
  const c = new Chess(); let last = null;
  for (let i = 0; i <= san.length; i++) {
    const e = get(book, posKey(c));
    if (e && e.n > 0) last = { ply: i, n: e.n, pts: e.pts };
    if (i < san.length) c.move(san[i]);
  }
  const end = get(book, posKey(c));
  return { n: end ? end.n : 0, pts: end ? end.pts : 0, last };
}

/* ---------- readiness: the cards on a line ---------- */
// The player's moves on a line, each with the cards of every tree that has it: [{ ply, san, pos, fen, cards: [{ key, id }] }]. regs: { [treeKey]: registry }
export function lineCards(regs, san, side) {
  const c = new Chess(), out = [];
  for (let i = 0; i < san.length; i++) {
    if (isMine(side, i)) {
      const pos = posKey(c), cards = [];
      for (const [key, reg] of Object.entries(regs)) { const id = cardIdAt(reg, pos, san[i]); if (id) cards.push({ key, id }); }
      out.push({ ply: i, san: san[i], pos, fen: c.fen(), cards });
    }
    c.move(san[i]);
  }
  return out;
}
// moves: lineCards (of one line or several, deduplicated by pos + san); cards: { [treeKey]: { [id]: card } }.
// A move is known when any of its cards exists, ready when one of those is not due. -> { total, known, due, ready, pct }
export function readiness(moves, cards, today, now) {
  let total = 0, known = 0, due = 0, ready = 0;
  const seen = new Set();
  for (const mv of moves) {
    const k = mv.pos + ' ' + mv.san; if (seen.has(k) || !mv.cards.length) continue; seen.add(k);
    total++;
    const cs = mv.cards.map(x => (cards[x.key] || {})[x.id]).filter(Boolean);
    if (!cs.length) continue;
    known++;
    if (cs.some(c => !isDue(c, today, now))) ready++; else due++;
  }
  return { total, known, due, ready, pct: total ? Math.round(ready / total * 100) : 0 };
}
// The line to learn for one of his likely lines (san, from the first move). pieces: my trees' pieces on that side; learned(piece).
// The piece that follows his line furthest, walked back to the first one on the way not learned yet. null: nothing new on this line.
export function firstToLearn(san, pieces, side, learned) {
  let best = null, far = 0, len = 0;
  for (const P of pieces) {
    const moves = P.moves.split(' '), from = P.from || 0, mine = from + (isMine(side, from) ? 0 : 1); // (its first own move)
    let n = 0; while (n < moves.length && n < san.length && moves[n] === san[n]) n++;
    if (n <= mine) continue; // his line never gets to a move this piece teaches
    if (n > far || (n === far && moves.length < len)) { best = P; far = n; len = moves.length; }
  }
  for (let k = 0; best && k < 8; k++) { const need = best.requires.find(id => !learned({ id })); if (!need) break; best = pieces.find(P => P.id === need); }
  return best && !learned(best) ? best : null;
}
// the cards to drill: one per known move (the one due soonest), each move once
export function drillCards(moves, cards) {
  const seen = new Set(), out = [];
  for (const mv of moves) {
    const k = mv.pos + ' ' + mv.san; if (seen.has(k)) continue; seen.add(k);
    const cs = mv.cards.filter(x => (cards[x.key] || {})[x.id]).sort((a, b) => (cards[a.key][a.id].due < cards[b.key][b.id].due ? -1 : 1));
    if (cs.length) out.push(cs[0]);
  }
  return out;
}

/* ---------- his habit: the player's own games ---------- */
// The first position on the prep's lines (the player's turn, most likely line first) where the player's own games (that colour: [{ san, score }]) play another
// move than the prep's in more than half of `min` or more games. his: his book (games or lines), for what he answers that move with.
// -> { ply, path, prep, usual, n, total, reply: { san, share } | null, score: { n, pts } | null } or null
export function habit({ games, lines, side, his = null, min = HABIT_MIN }) {
  const mine = hisBook(games, 30);
  for (const L of [...lines].sort((a, b) => b.p - a.p)) {
    const c = new Chess();
    for (let i = 0; i < L.san.length; i++) {
      if (isMine(side, i)) {
        const e = mine.get(posKey(c)), tot = e ? Object.values(e.moves).reduce((a, x) => a + x.n, 0) : 0;
        if (tot >= min) {
          const [usual, x] = Object.entries(e.moves).sort((a, b) => b[1].n - a[1].n)[0];
          if (usual !== L.san[i] && x.n * 2 > tot) {
            const d = after(c, usual), h = get(his, posKey(d)), hn = h ? Object.values(h.moves).reduce((a, y) => a + y.n, 0) : 0;
            const top = hn ? Object.entries(h.moves).sort((a, b) => b[1].n - a[1].n)[0] : null;
            let score = null;
            if (top) { const r = mine.get(posKey(after(d, top[0]))); if (r && r.n) score = { n: r.n, pts: r.pts }; }
            return { ply: i, path: L.san.slice(0, i), prep: L.san[i], usual, n: x.n, total: tot, reply: top ? { san: top[0], share: top[1].n / hn } : null, score };
          }
        }
      }
      c.move(L.san[i]);
    }
  }
  return null;
}

/* ---------- where he goes wrong ---------- */
// His moves (his turn) on the prep's lines, and up to `past` plies after a game that reached a line's end left them, played `min` or more
// times; his first move is an opening choice, not a candidate. -> [{ key, pos, fen, san, n, pts, ply, path }], the ones he lost most after
// first (games minus his points), the deeper first on a tie
export function wrongCands({ games, lines, side, past = PAST, plies = 24, min = 2 }) {
  const on = new Set(), ends = new Set();
  for (const L of lines) { const c = new Chess(); on.add(posKey(c)); for (const m of L.san) { c.move(m); on.add(posKey(c)); } ends.add(posKey(c)); }
  const agg = new Map();
  for (const g of games) {
    const c = new Chess(); let deep = false, left = -1;
    for (let i = 0; i < Math.min(g.san.length, plies); i++) {
      const k = posKey(c);
      if (ends.has(k)) deep = true;
      if (!on.has(k) && left < 0) left = i;
      if (left >= 0 && (!deep || i - left >= past)) break;
      if (c.turn() !== side && i >= 2) {
        const key = k + ' ' + g.san[i], x = agg.get(key) || agg.set(key, { key, pos: k, fen: c.fen(), san: g.san[i], n: 0, pts: 0, ply: i, path: g.san.slice(0, i) }).get(key);
        x.n++; x.pts += g.score || 0;
      }
      try { c.move(g.san[i]); } catch (e) { break; }
    }
  }
  return [...agg.values()].filter(x => x.n >= min).sort((a, b) => (b.n - b.pts) - (a.n - a.pts) || b.ply - a.ply || b.n - a.n);
}
// evals: Map(key -> { loss (his win% given away), bestSan (the player's best answer after his move) }). A move counts when it loses lossMin or more,
// or he scored scoreMax or less with it in nMin or more games. Worst first: games x (loss / 10 + 2 x (0.5 - score)). -> up to max
export function wrongRank(cands, evals, { max = 5, lossMin = 8, scoreMax = 0.4, nMin = 3 } = {}) {
  const bad = x => x.n * (Math.max(0, x.ev.loss) / 10 + 2 * Math.max(0, 0.5 - x.pts / x.n));
  return cands.map(x => ({ ...x, ev: get(evals, x.key) })).filter(x => x.ev && x.ev.bestSan && (x.ev.loss >= lossMin || (x.n >= nMin && x.pts / x.n <= scoreMax)))
    .sort((a, b) => bad(b) - bad(a) || b.n - a.n).slice(0, max);
}

/* ---------- Spar: his move ---------- */
// one move drawn by weight: ws [{ san, p }] (or { san: n }), rng() in [0, 1)
export function sampleMove(ws, rng = Math.random) {
  const list = Array.isArray(ws) ? ws : Object.entries(ws).map(([san, x]) => ({ san, p: typeof x === 'number' ? x : x.n }));
  const tot = list.reduce((a, x) => a + x.p, 0); if (!list.length || tot <= 0) return null;
  let r = rng() * tot;
  for (const x of list) { r -= x.p; if (r < 0) return x.san; }
  return list[list.length - 1].san;
}
// a fixed-seed rng (mulberry32), for the tests and the e2e
export function rngOf(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// The round's end, as a count of the player's moves: `past` of his moves after the game leaves the prep's lines (while it is on a line: after that
// line's end, the longest such line). played: the SAN from move 1.
export function prepLimit(lines, played, side, past = PAST) {
  let x = 0;
  for (const L of lines) {
    let i = 0; while (i < played.length && i < L.san.length && L.san[i] === played[i]) i++;
    x = Math.max(x, i === played.length ? L.san.length : i);
  }
  let mine = 0; for (let j = 0; j < x; j++) if (isMine(side, j)) mine++;
  return mine + past;
}

/* ---------- his openings by name (data/opening-lines.json: { l: [[eco, name, moves]] }) ---------- */
// "Sicilian Defense: Najdorf Variation" -> "Najdorf"; "French Defense" -> "French"; "Ruy Lopez: Berlin Defense, Rio Gambit Accepted" -> "Rio Gambit Accepted"
export function shortName(name) {
  const part = (name.split(': ')[1] || name).split(', ').pop();
  return part.replace(/ (Variation|Defense|Defence|Opening|Line|System)$/, '') || part;
}
// the names matching every word of q (in the name or the ECO code), general first. -> [{ name, eco }]
export function searchOpenings(rows, q, max = 8) {
  const ws = q.toLowerCase().split(/[\s:,]+/).filter(Boolean); if (!ws.length) return [];
  const seen = new Map();
  for (const [eco, name] of rows) { const t = (eco + ' ' + name).toLowerCase().replace(/[:,]/g, ' '); if (!seen.has(name) && ws.every(w => t.includes(w))) seen.set(name, eco); }
  return [...seen].map(([name, eco]) => ({ name, eco })).sort((a, b) => a.name.length - b.name.length || (a.name < b.name ? -1 : 1)).slice(0, max);
}
// the lines of the chosen names: each name's defining line (main: its shortest line of that exact name) and the rest under it (the longer lines
// of the same name and its sub-variations, "<name>, ..." or "<name>: ...")
export function openLinesFor(rows, names) {
  const out = [], seen = new Set();
  for (const nm of names) {
    const own = rows.filter(r => r[1] === nm), short = Math.min(...own.map(r => r[2].split(' ').length));
    for (const [, name, moves] of rows) {
      const exact = name === nm, sub = name.startsWith(nm + ',') || name.startsWith(nm + ':');
      if ((exact || sub) && !seen.has(moves)) { seen.add(moves); out.push({ moves, main: exact && moves.split(' ').length === short, name }); }
    }
  }
  return out;
}
// which colour an opening is his: the side whose name it is. A Defense is Black's; anything else White's unless asked otherwise.
export const sideOfOpening = name => (/\b(Defen[cs]e|Counter[- ]?Gambit)\b/i.test(name.split(':')[0]) ? 'b' : 'w');

/* ---------- after the game's date (docs/specs/2026-12-22-ui-plan.md, "After the game") ---------- */
// p.date: 'YYYY-MM-DD' or null. p.answer: what he said once the date had passed: 'keep' (an ordinary set of lines: the date goes) or 'away'
// (out of the reviews and Today, nothing deleted). p.answerAt: when (js/merge.js: the later answer of two devices wins).
export const isPast = (p, today) => !!p.date && p.date < today;
export const isAway = p => !!p && p.answer === 'away';
// the preps to ask about: the date passed and no answer yet; the latest game first
export const askable = (preps, today) => preps.filter(p => isPast(p, today) && !p.answer).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
// the preps with a game today or later: only these take their own share of the day
export const upcoming = (preps, today) => preps.filter(p => p.date && p.date >= today && !p.dismissed && !isAway(p));
// "Bring back" is the answer 'keep' too
export const setAnswer = (p, v, at) => { p.answer = v; p.answerAt = at; if (v === 'keep') p.date = null; return p; };
// a new game date is a new question after it
export const setDate = (p, date, at) => { p.date = date || null; p.answer = null; p.answerAt = at; p.dismissed = false; return p; };
