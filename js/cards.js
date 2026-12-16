// Move cards (docs/specs/2026-12-16-move-cards.md): one card = one of your moves in one position of one tree.
// Pure: no DOM, no store, no app.js import. Functions take plain data and return plain data.
// A tree is { key, P: pieces, side: 'w' | 'b' }. Saved cards of one tree: { [cardId]: { S, D, due, at, reps, lapses, last, learnedAt } }.
// Times are ms; days are local dates 'YYYY-MM-DD'.
import { Chess } from '../lib/chess.js';

/* ---- small helpers ---- */
export const localDate = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); return localDate(new Date(y, m - 1, d + n).getTime()); };
export const daysBetween = (a, b) => { const p = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); }; return Math.round((p(b) - p(a)) / 864e5); };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const r4 = x => Math.round(x * 1e4) / 1e4;
// FNV-1a, 32 bit, as base 36
export function fnv(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); }
const fnvNum = s => parseInt(fnv(s), 36);
// the position, as the first three FEN fields; takes a Chess or a FEN
export const posKey = x => (typeof x === 'string' ? x : x.fen()).split(' ').slice(0, 3).join(' ');
export const isMine = (side, ply) => (side === 'w' ? ply % 2 === 0 : ply % 2 === 1);
export const LEARN_WAIT = 30 * 60 * 1000; // the second look the same day
export const MAX_RUN_CARDS = 60;
export const STEPS_OLD = [1, 3, 7, 14, 30, 60]; // the old line ladder (days), used only to move progress over

/* ---- FSRS-4.5, requested retention 0.9 ---- */
export const W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
export const retrievability = (t, S) => (1 + (19 / 81) * t / S) ** -0.5;
export const d0 = G => clamp(W[4] - (G - 3) * W[5], 1, 10);
export const s0 = G => W[G - 1];
export const nextD = (D, G) => clamp(W[7] * d0(3) + (1 - W[7]) * (D - W[6] * (G - 3)), 1, 10);
export const successS = (S, D, R) => S * (Math.exp(W[8]) * (11 - D) * S ** -W[9] * (Math.exp(W[10] * (1 - R)) - 1) + 1);
export const lapseS = (S, D, R) => Math.min(S, W[11] * D ** -W[12] * ((S + 1) ** W[13] - 1) * Math.exp(W[14] * (1 - R)));
// days until the next look: round(S), at least 1, at most 365, with a fixed +-5% spread for 3 days or more
export function interval(S, id, reps) {
  let n = Math.round(S);
  if (n >= 3) { const u = (fnvNum(id + ':' + reps) % 1000) / 1000; n = Math.round(S * (1 + (u - 0.5) * 0.1)); }
  return clamp(n, 1, 365);
}

/* ---- cards ---- */
// A card made by learning: the first look is later today (`at`), or tomorrow when `wait` is false.
export function learningCard({ today, now, wait = true }) {
  const c = { S: r4(s0(3)), D: r4(d0(3)), due: wait ? today : addDays(today, 1), reps: 0, lapses: 0, learnedAt: now };
  if (wait) c.at = now + LEARN_WAIT;
  return c;
}
// Due now: before today, or today and not waiting for its second look.
export const isDue = (c, today, now) => c.due < today || (c.due === today && (!c.at || c.at <= now));
export const isPending = (c, today, now) => c.due === today && !!c.at && c.at > now;
export function recall(c, today) {
  const last = c.last || c.learnedAt;
  return retrievability(last ? Math.max(0, daysBetween(localDate(last), today)) : 0, c.S);
}
// Grade a card: G is 3 (right first time) or 1 (a slip). Returns a new card.
// opts.dueToday: a slip sets the next look to today instead of tomorrow (a line left in a real game). opts.id feeds the fixed spread.
export function review(c, G, { today, now, id = '', dueToday = false }) {
  const lastDate = c.last ? localDate(c.last) : c.learnedAt ? localDate(c.learnedAt) : today;
  const t = Math.max(0, daysBetween(lastDate, today));
  const R = retrievability(t, c.S);
  const out = { ...c, D: r4(nextD(c.D, G)), last: now };
  delete out.at;
  if (G === 1) {
    out.S = r4(Math.max(0.1, lapseS(c.S, c.D, R))); out.lapses = (c.lapses || 0) + 1; out.due = dueToday ? today : addDays(today, 1);
  } else {
    out.S = r4(successS(c.S, c.D, R)); out.reps = (c.reps || 0) + 1;
    // the first success of a card made by learning is the one exception to "interval = S": tomorrow
    out.due = addDays(today, c.reps === 0 && t === 0 ? 1 : interval(out.S, id, out.reps));
  }
  return out;
}

/* ---- the registry of one tree ---- */
// One walk of a piece's line, shared with the app's position index: pos[i] / fen[i] are the position before move i (i = moves.length: the end).
const walks = new WeakMap();
export function walkPiece(P) {
  let w = walks.get(P);
  if (!w) {
    const m = P.moves.split(' '), c = new Chess(), pos = [], fen = [];
    for (let i = 0; i <= m.length; i++) { const f = c.fen(); fen.push(f); pos.push(posKey(f)); if (i < m.length) c.move(m[i]); }
    walks.set(P, w = { pos, fen });
  }
  return w;
}
// cards: id -> { id, pos, san, fenBefore, pieces: [{ P, ply }] }; byPos: pos -> [ids]; known: every position on any line;
// startPos: piece id -> position before the piece's first new move.
export function buildRegistry(T) {
  const cards = new Map(), byPos = new Map(), known = new Set(), startPos = {}, byKey = new Map(), owner = new Map();
  for (const P of T.P) {
    const m = P.moves.split(' '), w = walkPiece(P);
    for (let i = 0; i <= m.length; i++) {
      const pos = w.pos[i]; known.add(pos);
      if (i === P.from) startPos[P.id] = pos;
      if (i === m.length) break;
      if (isMine(T.side, i)) {
        const key = pos + ' ' + m[i];
        let id = byKey.get(key);
        if (!id) {
          const base = `c-${T.key}-${fnv(key)}`; id = base;
          for (let n = 2; owner.has(id); n++) id = `${base}-${n}`; // a hash collision: never expected, but never wrong
          owner.set(id, key); byKey.set(key, id);
          cards.set(id, { id, pos, san: m[i], fenBefore: w.fen[i], pieces: [] });
          if (!byPos.has(pos)) byPos.set(pos, []);
          byPos.get(pos).push(id);
        }
        cards.get(id).pieces.push({ P, ply: i });
      }
    }
  }
  return { key: T.key, side: T.side, cards, byPos, known, startPos };
}
export const cardIdAt = (reg, pos, san) => { for (const id of reg.byPos.get(pos) || []) if (reg.cards.get(id).san === san) return id; return null; };
// the ids of one piece's cards, in move order
export function pieceCardIds(reg, P) {
  const cache = (reg.pieceIds ||= new Map());
  if (!cache.has(P.id)) cache.set(P.id, [...reg.cards.values()].filter(x => x.pieces.some(p => p.P.id === P.id)).sort((a, b) => ply(a, P) - ply(b, P)).map(x => x.id));
  return cache.get(P.id);
}
const ply = (card, P) => (card.pieces.find(p => p.P.id === P.id) || { ply: 0 }).ply;

/* ---- moving old progress over, and making cards for a learned piece ("ensure cards") ---- */
// trees: [{ key, P, side, reg }]; deck: { 'k-<piece>': item }; cards: { [treeKey]: { [id]: card } } (changed in place).
// Never overwrites a card. Returns { changed: [treeKey], created, cardsV: 1 }.
export function ensureCards({ trees, deck, cards, cardsV, today, now }) {
  const changed = new Set(); let created = 0;
  for (const T of trees) {
    const store = (cards[T.key] ||= {});
    const learned = T.P.filter(P => deck['k-' + P.id]);
    if (!learned.length) continue;
    const want = new Map(); // card id -> candidate states from the pieces that contain it
    for (const P of learned) for (const id of pieceCardIds(T.reg, P)) { if (store[id]) continue; (want.get(id) || want.set(id, []).get(id)).push(deck['k-' + P.id]); }
    for (const [id, items] of want) {
      let c;
      if (cardsV !== 1) {
        const states = items.map(it => ({ S: Math.max(1, STEPS_OLD[it.step] || 1), D: clamp(4 + (it.lapses || 0), 1, 10), due: it.due || today, reps: it.reps || 0, lapses: it.lapses || 0, learnedAt: it.learnedAt || now, last: it.last }));
        states.sort((a, b) => a.S - b.S || (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
        c = states[0]; if (!c.last) delete c.last;
      } else c = learningCard({ today, now, wait: false });
      store[id] = c; changed.add(T.key); created++;
    }
  }
  return { changed: [...changed], created, cardsV: 1 };
}
// Finishing a piece: make the cards of its whole line that do not exist yet, in the learning state. Returns the new ids.
export function learnPiece({ reg, cards, P, today, now }) {
  const out = [];
  for (const id of pieceCardIds(reg, P)) if (!cards[id]) { cards[id] = learningCard({ today, now }); out.push(id); }
  return out;
}

/* ---- what is due, and the runs ---- */
// Ids of a tree's due cards (the ones in the registry only: orphans are never counted).
export function dueIds(reg, cards, { today, now, pending = false }) {
  const out = [];
  for (const id of reg.cards.keys()) { const c = cards && cards[id]; if (c && (isDue(c, today, now) || (pending && isPending(c, today, now)))) out.push(id); }
  return out;
}
export const pendingIds = (reg, cards, { today, now }) => { const out = []; for (const id of reg.cards.keys()) { const c = cards && cards[id]; if (c && isPending(c, today, now)) out.push(id); } return out; };
export const pendingAt = (reg, cards, { today, now }) => pendingIds(reg, cards, { today, now }).reduce((a, id) => Math.min(a, cards[id].at), Infinity);

// regs: [reg with .P (piece list)]; cards: { [treeKey]: map }; learned: Set of piece ids.
// Returns { runs, total, dueTotal } where a run is { tree, P, start, asks: [{ id, ply }] }.
export function buildRuns({ regs, cards, learned, today, now, max = MAX_RUN_CARDS, pending = false, only = null }) {
  const all = [];
  for (const reg of regs) for (const id of dueIds(reg, cards[reg.key], { today, now, pending })) {
    if (only && !reg.cards.get(id).pieces.some(p => only.has(p.P.id))) continue;
    all.push({ reg, id, due: cards[reg.key][id].due });
  }
  const dueTotal = all.length;
  all.sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const picked = all.slice(0, max);
  const perTree = regs.map(reg => ({ reg, runs: [], left: new Set(picked.filter(x => x.reg === reg).map(x => x.id)) }));
  for (const t of perTree) {
    while (t.left.size) {
      const tally = new Map();
      for (const id of t.left) for (const p of t.reg.cards.get(id).pieces) {
        if (only && !only.has(p.P.id)) continue;
        const e = tally.get(p.P.id) || tally.set(p.P.id, { P: p.P, n: 0 }).get(p.P.id); e.n++;
      }
      const best = [...tally.values()].sort((a, b) => (learned.has(b.P.id) - learned.has(a.P.id)) || b.n - a.n || a.P.moves.split(' ').length - b.P.moves.split(' ').length || (a.P.id < b.P.id ? -1 : 1))[0];
      const asks = [...t.left].map(id => ({ id, ply: ply(t.reg.cards.get(id), best.P) })).filter(a => t.reg.cards.get(a.id).pieces.some(p => p.P.id === best.P.id)).sort((a, b) => a.ply - b.ply);
      for (const a of asks) t.left.delete(a.id);
      t.runs.push({ tree: t.reg.key, P: best.P, start: Math.max(0, asks[0].ply - 4), asks });
    }
  }
  // different trees take turns
  const runs = []; for (let i = 0; perTree.some(t => i < t.runs.length); i++) for (const t of perTree) if (i < t.runs.length) runs.push(t.runs[i]);
  return { runs, total: picked.length, dueTotal };
}

/* ---- the daily budget of new moves ---- */
export function budget({ limit = 25, dueNow = 0, newToday = 0 }) {
  const eff = dueNow >= 120 ? 0 : dueNow >= 60 ? Math.floor(limit / 2) : limit;
  return { limit: eff, canStart: newToday < eff, left: Math.max(0, eff - newToday) };
}

/* ---- real games and coach games ---- */
// Walk a game (SAN list) through a tree: { grades: [{ id, G, dueToday }], left: null | { ply, played, book: [san], id } }.
export function gradeGame({ reg, cards, san, end, today, now }) {
  const grades = []; let left = null;
  const c = new Chess();
  for (let i = 0; i < san.length; i++) {
    const pos = posKey(c);
    if (!reg.known.has(pos)) break;
    if (isMine(reg.side, i)) {
      const ids = reg.byPos.get(pos) || [];
      if (!ids.length) break;
      const hit = ids.find(id => reg.cards.get(id).san === san[i]);
      if (hit) { const k = cards[hit]; if (k && isDue(k, today, now) && (k.learnedAt || 0) < end) grades.push({ id: hit, G: 3 }); }
      else {
        const line = ids.find(id => cards[id] && (cards[id].learnedAt || 0) < end);
        if (line) grades.push({ id: line, G: 1, dueToday: true });
        left = { ply: i, played: san[i], book: ids.map(id => reg.cards.get(id).san), id: ids[0] };
        break;
      }
    }
    try { c.move(san[i]); } catch (e) { break; }
  }
  return { grades, left };
}
