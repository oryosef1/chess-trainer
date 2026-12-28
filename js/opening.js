// The opening panel (docs/specs/2026-12-18-opening-panel.md): pure helpers, no DOM. The app renders them on the analysis board and on the game review.
// Positions are compared by posKey (placement, side to move, castling), so a transposition counts. `moves` is a list of SAN from the start position,
// or from `startFen` when one is given. A tree is { key, name, side, P } like the app's TREES; its pieces have id, name, moves, from, why.
import { Chess } from '../lib/chess.js';
import { posKey, fnv, walkPiece } from './cards.js';

// the position keys along a line: keys[i] = the position after i moves (stops at the first illegal move)
function path(moves, startFen) {
  const c = new Chess(startFen || undefined), keys = [posKey(c)];
  for (const s of moves) { try { c.move(s); } catch (e) { break; } keys.push(posKey(c)); }
  return keys;
}

// The longest named line the moves so far match: { name, eco, ply, bookPly } (ply = how many moves the name's position is after; no name: '', '', -1).
// bookPly = the last position of the line that is on any line of the book (openings.h), -1 when none is. openings = data/openings.json, null while
// it loads (a screen can draw before it arrives): no name and no book then, never null.
export function nameOf(moves, openings, startFen) {
  if (!openings) return { name: '', eco: '', ply: -1, bookPly: -1 };
  const hs = openings.h ? (openings._hs ||= new Set(openings.h.split(' '))) : null;
  let name = null, bookPly = -1;
  path(moves, startFen).forEach((k, i) => {
    const h = fnv(k), n = openings.n && openings.n[h];
    if (n) { const m = n.match(/^([A-E]\d\d) (.*)$/); name = { name: m ? m[2] : n, eco: m ? m[1] : '', ply: i }; }
    if (n || (hs && hs.has(h))) bookPly = i;
  });
  return name ? { ...name, bookPly } : { name: '', eco: '', ply: -1, bookPly };
}

// a tree's positions: key -> { next: Map(san -> first piece that plays it), at: [{ P, i }] }, built once per piece list
const idxs = new WeakMap();
function indexOf(T) {
  let ix = idxs.get(T.P);
  if (ix) return ix;
  ix = new Map();
  for (const P of T.P) {
    // the positions of the piece's line: the move cards' walk (made at the start, shared prefixes replayed once), or a replay of its own
    const m = P.moves.split(' '); let keys; try { keys = walkPiece(P).pos; } catch (e) { keys = path(m); }
    keys.forEach((k, i) => {
      let e = ix.get(k); if (!e) ix.set(k, e = { next: new Map(), at: [] });
      e.at.push({ P, i });
      if (i < m.length && !e.next.has(m[i])) e.next.set(m[i], P);
    });
  }
  idxs.set(T.P, ix);
  return ix;
}
const turnOf = (moves, startFen) => { const c = new Chess(startFen || undefined); for (const s of moves) { try { c.move(s); } catch (e) { break; } } return c.turn(); };

// The player's repertoire at the position after `moves`: { tree, piece, ply, mine, ourMove, why, replies } or null when no active tree has it.
// piece = the piece that teaches it (the largest `from` that has reached it); ourMove = the tree's move when it is the player's turn (else null);
// color = the side the player has on the board (optional): only the trees of that side are asked. replies = the opponent's moves the tree expects (at most 3, the piece's own first) when it is the opponent's turn.
export function repAt(trees, moves, startFen, color) {
  const pref = color ? trees.filter(T => T.side === color) : [];
  // the player's side first (1.e4 is in both his White and his Black tree), then any tree (an analysis board looks from White by default)
  return (pref.length && repIn(pref, moves, startFen)) || repIn(trees, moves, startFen);
}
// A gambit (`gambit: true`), or a second White opening (`alt: true`), sits beside the repertoire: where both answer a position, the repertoire's line
// is the one shown and the other's different move is listed in `also`: [{ tree, piece, ourMove }].
function repIn(trees, moves, startFen) {
  const own = trees.filter(T => !T.gambit && !T.alt), extra = trees.filter(T => T.gambit || T.alt);
  if (!extra.length) return bestIn(trees, moves, startFen);
  const main = bestIn(own, moves, startFen), side = extra.map(T => bestIn([T], moves, startFen)).filter(Boolean);
  const r = (main && (!main.mine || main.ourMove) ? main : null) || side.find(x => !x.mine || x.ourMove) || main;
  if (!r) return null;
  const also = [];
  if (r.mine && r.ourMove) for (const x of side) if (x.tree !== r.tree && x.tree.side === r.tree.side && x.ourMove && x.ourMove !== r.ourMove && !also.some(y => y.ourMove === x.ourMove)) also.push({ tree: x.tree, piece: x.piece, ourMove: x.ourMove });
  return also.length ? { ...r, also } : r;
}
function bestIn(trees, moves, startFen) {
  const key = path(moves, startFen), n = moves.length; if (key.length - 1 < n) return null;
  const k = key[n], turn = turnOf(moves, startFen);
  let best = null;
  for (const T of trees) {
    const e = indexOf(T).get(k); if (!e) continue;
    for (const { P, i } of e.at) {
      const teaches = i >= (P.from || 0) && i < P.moves.split(' ').length;
      const score = (teaches ? 1e6 : 0) + (P.from || 0) * 100 + i;
      if (!best || score > best.score) best = { score, T, P, e, i };
    }
  }
  if (!best) return null;
  const { T, P, e, i } = best, mine = turn === T.side, have = P.moves.split(' ')[i] || null;
  const nexts = [...e.next.keys()];
  const first = have || nexts[0] || null;
  return {
    tree: T, piece: P, ply: n, mine,
    ourMove: mine ? first : null,
    why: mine && first && P.why && P.why[first] ? P.why[first] : null,
    replies: mine ? [] : (first ? [first, ...nexts.filter(x => x !== first)] : []).slice(0, 3),
  };
}

// Where a game leaves the player's preparation: { ply, tree, piece, played, book: [the tree's moves there], mine } or null when it stays in book
// (to the end of the moves, or to the end of every line). ply = the index of the move that leaves it. color = the player's colour, when known: only
// the trees of that side count (and a deviation at ply 0, 1.d4 against a tree that has only 1.e4, counts; without a colour ply 0 is ignored). A game is judged by the tree it follows longest.
export function leftAt(trees, moves, color, startFen) {
  let best = null;
  for (const T of trees) {
    if (color && T.side !== color) continue;
    const ix = indexOf(T), c = new Chess(startFen || undefined);
    let found = null, stayed = false;
    for (let i = 0; ; i++) {
      const e = ix.get(posKey(c));
      if (!e) break; // never in this tree (or no move left to judge)
      if (i >= moves.length || !e.next.size) { stayed = true; break; }
      // the move of my other opening from this position (a gambit beside my lines): in book there, so this tree has nothing to say
      if (!e.next.has(moves[i]) && trees.some(U => U !== T && U.side === T.side && (U.gambit || T.gambit || U.alt || T.alt) && indexOf(U).get(posKey(c))?.next.has(moves[i]))) break;
      if (!e.next.has(moves[i])) { found = { ply: i, tree: T, piece: e.at[e.at.length - 1].P, played: moves[i], book: [...e.next.keys()].slice(0, 3), mine: c.turn() === T.side }; break; }
      try { c.move(moves[i]); } catch (err) { break; }
    }
    if (stayed) return null;
    if (found && found.ply >= (color ? 0 : 1) && (!best || found.ply > best.ply)) best = found;
    // left both openings at the same move: the book there is both of their moves, the repertoire's first
    else if (found && best && found.ply === best.ply && (T.gambit || best.tree.gambit || T.alt || best.tree.alt)) best = { ...best, book: [...new Set([...best.book, ...found.book])].slice(0, 3) };
  }
  return best;
}

// The player's games through one position: { n, w, d, l, ids } over the first 30 plies of each game. A game counts once.
// result(g) -> 'win' | 'loss' | anything else (a draw); the default reads g.result.
const keysOf = new WeakMap(); // a game's first 30 positions, kept while the game object lives (the san list is replaced when a game is re-imported)
function gameKeys(g) {
  const c = keysOf.get(g);
  if (c && c.san === g.san) return c.keys;
  const keys = new Set(path(g.san.slice(0, 30), g.startFen)); keysOf.set(g, { san: g.san, keys });
  return keys;
}
export function seenIn(games, fen, result = g => g.result) {
  const k = posKey(fen), out = { n: 0, w: 0, d: 0, l: 0, ids: [] };
  for (const g of games) {
    if (!g.san || !gameKeys(g).has(k)) continue;
    const r = result(g);
    out.n++; out.ids.push(g.id);
    if (r === 'win') out.w++; else if (r === 'loss') out.l++; else out.d++;
  }
  return out;
}

// Builds the position cache of `games` in idle slices (about 8 ms each) so that the first seenIn call is cheap; done() runs at the end.
// -> cancel(). A game list that is already warm calls done() at once.
export function warmSeen(games, done) {
  let i = 0, dead = false;
  const step = () => {
    if (dead) return;
    const t0 = Date.now();
    while (i < games.length && Date.now() - t0 < 8) { const g = games[i++]; if (g.san) gameKeys(g); }
    if (i < games.length) setTimeout(step, 0); else done();
  };
  setTimeout(step, 0);
  return () => { dead = true; };
}
