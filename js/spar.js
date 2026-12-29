// Opening sparring (docs/specs/2026-12-18-sparring.md). Pure: no DOM, no store, no app.js import. Plain data in, plain data out.
// A tree is { key, name?, P: pieces, side: 'w' | 'b' }; a piece is { id, name, group, requires, moves (SAN, space separated), from }.
// Positions are compared by CD.posKey (placement, side to move, castling), so a line that reaches a position by another move order counts.
import { Chess } from '../lib/chess.js';
import { walkPiece, posKey, isMine, cardIdAt, isDue, recall, pieceCardIds } from './cards.js';
import { winFor, classifyGame } from './core.js';
import { explain, BEYOND } from './explain.js';
import { labelMove } from './review.js';
import { T as TX } from './spartext.js';

const movesOf = P => P.moves.split(' ');
const endPos = P => walkPiece(P).pos[movesOf(P).length];

/* ---------- scopes: what to practise ---------- */
// The groups in the tree screen's order (a piece without a group is in '').
export const groupsOf = T => [...new Set(T.P.map(P => P.group || ''))];
// the start positions of a group: those of its root lines (a root needs no other line of the group)
function groupStart(T, ps) {
  const ids = new Set(ps.map(P => P.id));
  const roots = ps.filter(P => !P.requires.some(r => ids.has(r)));
  return [...new Set((roots.length ? roots : ps).map(P => walkPiece(P).pos[P.from]))];
}
const EMPTY = [posKey(new Chess())];
// A line scope: P plus every line whose path passes through P's end position (an earlier end of the same position counts too).
export function lineScope(T, P) {
  const end = endPos(P);
  const ids = [P.id, ...T.P.filter(Q => Q !== P && walkPiece(Q).pos.includes(end)).map(Q => Q.id)];
  return { id: `${T.key}-p-${P.id}`, kind: 'line', tree: T.key, name: P.name, pieceIds: ids, startSet: [walkPiece(P).pos[P.from]] };
}
// -> [{ id, kind: 'tree' | 'group' | 'line', tree, name, pieceIds, startSet }]: the tree, then each group followed by its lines (the tree screen's order)
export function scopesOf(T) {
  const out = [{ id: T.key, kind: 'tree', tree: T.key, name: T.name || T.key, pieceIds: T.P.map(P => P.id), startSet: EMPTY }];
  groupsOf(T).forEach((g, gi) => {
    const ps = T.P.filter(P => (P.group || '') === g);
    if (g) out.push({ id: `${T.key}-g${gi}`, kind: 'group', tree: T.key, name: g, gi, pieceIds: ps.map(P => P.id), startSet: groupStart(T, ps) });
    for (const P of ps) out.push(lineScope(T, P));
  });
  return out;
}
// The lines that begin with these plies (the op: must-do's start). When they are exactly one group, that group's scope is returned.
export function scopeOfStart(T, sans) {
  const pre = sans.join(' ');
  const ps = T.P.filter(P => P.moves === pre || P.moves.startsWith(pre + ' '));
  const ids = ps.map(P => P.id), key = [...ids].sort().join(' ');
  const g = scopesOf(T).find(s => s.kind === 'group' && [...s.pieceIds].sort().join(' ') === key);
  if (g) return g;
  const c = new Chess(); for (const m of sans) c.move(m);
  return { id: `${T.key}-s-${sans.join('.')}`, kind: 'start', tree: T.key, name: T.name || T.key, pieceIds: ids, startSet: [posKey(c)] };
}

/* ---------- targets ---------- */
// Q continues P: Q passes through P's end position before its own end
export const continues = (Q, P) => { const e = endPos(P), pos = walkPiece(Q).pos; const i = pos.indexOf(e); return Q !== P && i >= 0 && i < pos.length - 1; };
// the learned lines no other learned line of these pieces continues (two lines ending on one position are both end lines)
export function endLines(pieces, isLearned) {
  const L = pieces.filter(isLearned);
  return L.filter(P => !L.some(Q => continues(Q, P)));
}
// D5: the first ply at which the target's own path reaches a position of the start set; else its own `from`
export function startPly(P, startSet) {
  const pos = walkPiece(P).pos, n = movesOf(P).length, set = new Set(startSet);
  for (let i = 0; i < n; i++) if (set.has(pos[i])) return i;
  return Math.min(P.from, n - 1);
}
// -> { ply, moves }: the plies set on the board at once, from the target's own moves
export const setup = (P, startSet) => { const ply = startPly(P, startSet); return { ply, moves: movesOf(P).slice(0, ply) }; };

/* ---------- the draw ---------- */
// D4: at each position where the opponent moves, the share of each of the tree's moves there that are in the scope: even, blended evenly
// with his opponents' choices where the profile's games (gamePop: Map(posKey -> { san: count })) reach the position 3 or more times.
export function branchShares(T, scopeIds, gamePop = new Map()) {
  const ids = new Set(scopeIds), at = new Map();
  for (const P of T.P) {
    if (!ids.has(P.id)) continue;
    const w = walkPiece(P), m = movesOf(P);
    for (let i = 0; i < m.length; i++) {
      if (isMine(T.side, i)) continue;
      const s = at.get(w.pos[i]) || at.set(w.pos[i], new Set()).get(w.pos[i]);
      s.add(m[i]);
    }
  }
  const out = new Map();
  for (const [pos, set] of at) {
    const ms = [...set], even = 1 / ms.length, gp = (gamePop && gamePop.get(pos)) || {};
    const reached = Object.values(gp).reduce((a, b) => a + b, 0), inScope = ms.reduce((a, m) => a + (gp[m] || 0), 0);
    const blend = reached >= 3 && inScope > 0;
    out.set(pos, Object.fromEntries(ms.map(m => [m, blend ? 0.5 * even + 0.5 * (gp[m] || 0) / inScope : even])));
  }
  return out;
}
// the product of the target's shares along its path from ply `from`
export function reach(P, from, shares) {
  const w = walkPiece(P), m = movesOf(P); let r = 1;
  for (let i = from; i < m.length; i++) { const x = shares.get(w.pos[i]); if (x && x[m[i]] != null) r *= x[m[i]]; }
  return r;
}
// the draw weight of each target: its reach from its start ply, never under half of an even share
export function targetWeights(targets, shares, starts) {
  const floor = 0.5 / Math.max(1, targets.length);
  return new Map(targets.map(P => [P.id, Math.max(reach(P, starts.get(P.id) || 0, shares), floor)]));
}
export const sessionSize = (fmt, t) => Math.min(fmt === 'spar' ? 3 : 10, 2 * t);
const DAY = 864e5;
// never sparred: double; last sparred 7 or more days ago: 1.5 times
const ageMult = (st, now) => (!st || !st.last ? 2 : now - (st.last.at || 0) >= 7 * DAY ? 1.5 : 1);
// -> n targets. mixed: drawn by weight, no target twice until every target has come once. weakest: the slipped first, then the highest D, then
// the lowest recall. statsOf(t) -> { last: { at, slips } | null, D, recall }
export function drawLines({ targets, n, mode = 'mixed', weightOf, statsOf = () => null, rng = Math.random, now = Date.now() }) {
  if (!targets.length) return [];
  if (mode === 'weakest') {
    const st = new Map(targets.map(t => [t, statsOf(t) || {}]));
    const slipped = t => (st.get(t).last && st.get(t).last.slips > 0 ? 1 : 0);
    const order = [...targets].sort((a, b) => slipped(b) - slipped(a) || (st.get(b).D || 0) - (st.get(a).D || 0) || (st.get(a).recall ?? 1) - (st.get(b).recall ?? 1));
    return Array.from({ length: n }, (_, k) => order[k % order.length]);
  }
  const out = []; let pool = [];
  for (let k = 0; k < n; k++) {
    if (!pool.length) pool = [...targets];
    const ws = pool.map(t => Math.max(1e-9, weightOf(t)) * ageMult(statsOf(t), now));
    let r = rng() * ws.reduce((a, b) => a + b, 0), j = pool.length - 1;
    for (let i = 0; i < pool.length; i++) { r -= ws[i]; if (r <= 0) { j = i; break; } }
    out.push(pool[j]); pool.splice(j, 1);
  }
  return out;
}
// a line's own cards: those of its moves from P.from on
export function ownCardIds(reg, P) {
  return pieceCardIds(reg, P).filter(id => reg.cards.get(id).pieces.some(x => x.P.id === P.id && x.ply >= P.from));
}
// -> { D, recall }: the mean FSRS D and the mean recall of the line's own saved cards (null when none)
export function lineStats(reg, cards, P, today) {
  const ids = ownCardIds(reg, P).filter(id => cards[id]);
  if (!ids.length) return { D: null, recall: null };
  return { D: ids.reduce((a, id) => a + cards[id].D, 0) / ids.length, recall: ids.reduce((a, id) => a + recall(cards[id], today), 0) / ids.length };
}

/* ---------- grading ---------- */
// The other learned moves of his at the target's position `ply`: [{ san, P, ply }] from the candidate lines through that position.
export function altsAt(cands, target, ply) {
  const pos = walkPiece(target).pos[ply], tm = movesOf(target)[ply], out = [];
  for (const Q of cands) {
    if (Q === target) continue;
    const j = walkPiece(Q).pos.indexOf(pos), qm = movesOf(Q);
    if (j < 0 || j >= qm.length || qm[j] === tm || out.some(x => x.san === qm[j])) continue;
    out.push({ san: qm[j], P: Q, ply: j });
  }
  return out;
}
// His move at the target's ply. -> { ok, switchTo: { P, ply } | null, right, grade: { id, G } | null }. A right move grades a due card Good;
// a slip grades the target's card at that position Again; a card is graded once a session (graded: the ids already graded).
export function judge({ reg, cards, target, ply, san, learnedAlt = [], today, now, graded = new Set() }) {
  const pos = walkPiece(target).pos[ply], right = movesOf(target)[ply];
  const good = s => { const id = cardIdAt(reg, pos, s); return id && cards[id] && !graded.has(id) && isDue(cards[id], today, now) ? { id, G: 3 } : null; };
  if (san === right) return { ok: true, switchTo: null, right, grade: good(san) };
  const alt = learnedAlt.find(x => x.san === san);
  if (alt) return { ok: true, switchTo: { P: alt.P, ply: alt.ply }, right, grade: good(san) };
  const id = cardIdAt(reg, pos, right);
  return { ok: false, switchTo: null, right, grade: id && cards[id] && !graded.has(id) ? { id, G: 1 } : null };
}

/* ---------- the play-out opponent: "Like your opponents" ---------- */
// A move's chance is proportional to exp(-loss / TAU), loss = the win% it gives away against the best line; moves losing more than CAP
// win% are left out. Tuned on tests/fixtures/spar-opp.json (161 positions from his games, multipv 10 at 120k nodes) to his real
// opponents in plies 16 to 40: 4.15 win% a move, 11.4% of moves losing 10 or more, 5.1% losing 20 or more.
export const TAU = 11, CAP = 50, MULTIPV = 10, NODES = 120000;
export const winOf = (line, side) => winFor(line, side);
export function clubProbs(lines, side, { tau = TAU, cap = CAP } = {}) {
  const ls = lines.filter(l => l && l.pv && l.pv[0]);
  if (!ls.length) return [];
  const best = Math.max(...ls.map(l => winOf(l, side)));
  const xs = ls.map(l => ({ uci: l.pv[0], loss: Math.max(0, best - winOf(l, side)) })).filter(x => x.loss <= cap);
  const w = xs.map(x => Math.exp(-x.loss / tau)), sum = w.reduce((a, b) => a + b, 0);
  return xs.map((x, i) => ({ ...x, p: w[i] / sum }));
}
export function clubPick(lines, side, rng = Math.random, opts) {
  const ps = clubProbs(lines, side, opts);
  if (!ps.length) return lines[0] && lines[0].pv ? lines[0].pv[0] : null;
  let r = rng();
  for (const x of ps) { r -= x.p; if (r <= 0) return x.uci; }
  return ps[ps.length - 1].uci;
}

/* ---------- the play-out verdict ---------- */
export const plyText = (ply, san) => `${Math.floor(ply / 2) + 1}${ply % 2 ? '...' : '.'}${san}`;
const BAD = new Set(['mistake', 'miss', 'blunder']), PUNISH = new Set(['brilliant', 'great', 'best', 'excellent', 'good']);
// one move of a play-out as a game of its own, for classifyGame and explain (the worst-move block reads the same one)
export const miniGame = (x, color) => ({ startFen: x.fen, color, san: [x.san], uci: [x.uci], clk: [], tc: '0', ev: [x.ev, { b: x.evNext.l[0].pv[0], l: [x.evNext.l[0]] }] });
// a mistake whose explanation says it is not counted against him: then no count of this verdict holds it either
function unseen(x, color) {
  if (!x.ev || !x.ev.l.length || !x.evNext || !x.evNext.l.length) return false;
  try { const g = miniGame(x, color), ev = classifyGame(g).events[0]; return !!ev && explain(g, ev, true).lines.includes(BEYOND); } catch (e) { return false; }
}
// record: { color, startPly (plies before the first one here), plies: [{ fen, fenAfter, uci, san, ev, evNext }] } (ev: the search before the
// move, evNext after it, null = game over). book: a makeBook() book or null.
// -> { color, labels: [{ i, ply, color, label, loss, san, uci, text, beyond? (not counted), quick? (js/review.js labelMove: the label waits on the quick search) }], mine: { label: n }, myMoves, mistakes, worst, oppErrors: [{ i, ply, loss, text, punished }],
//      startW, endW, sentence, oppSentence }
export function verdict(record, book = null) {
  const { color, startPly = 0, plies } = record, labels = [];
  let prevLoss = null, prevCapTo = null;
  plies.forEach((x, i) => {
    const mover = x.fen.split(' ')[1], ply = startPly + i;
    const r = labelMove({ fen: x.fen, fenAfter: x.fenAfter, uci: x.uci, ev: x.ev, evNext: x.evNext, ply, book, greatOK: mover === color, prevLoss, prevCapTo,
      prevFens: [plies[i - 1] && plies[i - 1].fen, plies[i - 2] && plies[i - 2].fen] });
    labels.push({ i, ply, color: mover, label: r ? r.label : null, loss: r ? r.loss : null, wb: r ? r.wb : null, wa: r ? r.wa : null, san: x.san, uci: x.uci, text: plyText(ply, x.san), ...(r && r.quick ? { quick: r.quick } : {}) });
    prevLoss = r ? r.loss : null; prevCapTo = x.san && x.san.includes('x') ? x.uci.slice(2, 4) : null;
  });
  for (const e of labels) if (e.color === color && BAD.has(e.label) && unseen(plies[e.i], color)) e.beyond = true;
  const all = labels.filter(e => e.color === color), mineL = all.filter(e => !e.beyond), mine = {};
  for (const e of mineL) if (e.label) mine[e.label] = (mine[e.label] || 0) + 1;
  const mistakes = mineL.filter(e => BAD.has(e.label));
  const worst = mineL.filter(e => e.loss != null).sort((a, b) => b.loss - a.loss || a.i - b.i)[0] || null;
  const oppErrors = [];
  for (const e of labels) {
    if (e.color === color || e.loss == null || e.loss < 10) continue;
    const nx = labels[e.i + 1]; if (!nx) continue; // he never got to answer it
    oppErrors.push({ i: e.i, ply: e.ply, loss: e.loss, text: e.text, punished: PUNISH.has(nx.label) });
  }
  const pct = x => Math.round(x);
  const w0 = plies.length && plies[0].ev && plies[0].ev.l.length ? winFor(plies[0].ev.l[0], color) : null;
  const lastMine = [...plies].reverse().find(x => x.fen.split(' ')[1] === color);
  const w1 = lastMine ? (lastMine.evNext && lastMine.evNext.l.length ? winFor(lastMine.evNext.l[0], color) : lastMine.evNext === null ? (new Chess(lastMine.fenAfter).isCheckmate() ? 100 : 50) : null) : w0;
  const worstBad = mistakes.slice().sort((a, b) => b.loss - a.loss)[0];
  const sentence = !mistakes.length ? (mineL.length < all.length ? TX.noneCounted : TX.noMistakes(all.length)) : mistakes.length === 1 ? TX.oneMistake(worstBad.text, pct(worstBad.loss)) : TX.nMistakes(mistakes.length, worstBad.text, pct(worstBad.loss));
  const oppSentence = !oppErrors.length ? TX.oppNone : oppErrors.length === 1 ? TX.oppOnce(oppErrors[0].text, pct(oppErrors[0].loss), oppErrors[0].punished) : TX.oppMany(oppErrors.length, oppErrors.filter(e => e.punished).length);
  return { color, labels, mine, myMoves: all.length, mistakes, worst, oppErrors, startW: w0, endW: w1, sentence, oppSentence };
}

/* ---------- book depth in his games ---------- */
// The position index of a tree (shared with the app: kept on T.idx; the app drops it when a profile swaps a tree's lines)
export function treeIndex(T) {
  if (T.idx) return T.idx;
  const idx = new Map();
  for (const P of T.P) {
    const w = walkPiece(P), m = movesOf(P); // one walk of each line, shared with the move cards
    for (let i = 0; i <= m.length; i++) {
      const k = w.pos[i];
      const e = idx.get(k) || { next: new Set(), teach: [], ends: [] };
      if (i < m.length) { e.next.add(m[i]); if (i >= P.from) e.teach.push(P); } else e.ends.push(P);
      idx.set(k, e);
    }
  }
  return (T.idx = idx);
}
// Does a game follow one of the tree's lines for six moves or more? Any position from the sixth move on counts, so another move order
// does too (which master games an opening's page offers, js/app.js mastersRow).
export function reachesTree(T, san, min = 11) {
  const idx = treeIndex(T), c = new Chess();
  return san.slice(0, 24).some((m, i) => { c.move(m); return i + 1 >= min && idx.has(posKey(c)); });
}
// A game's moves walked through a tree (the walk caroMatch did): -> { P, L: plies in book, who: 'me' | 'him' | 'end', book, played, short }, or null.
// fens: the game's positions from the start position when they are known (core.js fensOf): then its moves are not played again.
export function bookWalk(T, san, fens = null) {
  const idx = treeIndex(T), mine = T.side === 'w' ? 0 : 1, c = fens ? null : new Chess();
  for (let i = 0; ; i++) {
    const e = idx.get(fens ? (fens[i] !== undefined ? posKey(fens[i]) : null) : posKey(c));
    if (!e) return null;
    const P = e.teach.find(p => p.moves.split(' ')[i] === san[i]) || e.teach[0] || e.ends[0];
    if (i >= san.length || !e.next.size) return { P: e.ends[0] || P, L: i, who: 'end', short: e.next.size > 0 }; // short: the game ended while the line went on
    if (!e.next.has(san[i])) return { P, L: i, who: i % 2 === mine ? 'me' : 'him', book: [...e.next].join(' or '), played: san[i] };
    if (fens) { if (fens[i + 1] === undefined) return null; } else try { c.move(san[i]); } catch (err) { return null; }
  }
}
// The Measure: his own moves in book over these games (newest first). -> { n, median (his moves), leftByMe (share 0..1) } or null
export function bookStay(T, games) {
  const rs = games.map(g => bookWalk(T, g.san)).filter(Boolean);
  if (!rs.length) return null;
  const mineIn = r => (T.side === 'w' ? Math.ceil(r.L / 2) : Math.floor(r.L / 2));
  const xs = rs.map(mineIn).sort((a, b) => a - b);
  return { n: rs.length, median: xs[(xs.length - 1) >> 1], leftByMe: rs.filter(r => r.who === 'me').length / rs.length };
}

/* ---------- the coach game's book weights (unchanged from oppPick) ---------- */
export const oppWeights = (list, pop = {}, gamePop = {}) => list.map(m => 1 + (pop[m] || 0) / 5 + 3 * (gamePop[m] || 0));
