// Move cards (docs/specs/2026-12-16-move-cards.md): one card = one of your moves in one position of one tree.
// Pure: no DOM, no store, no app.js import. Functions take plain data and return plain data.
// A tree is { key, P: pieces, side: 'w' | 'b' }. Saved cards of one tree: { [cardId]: { S, D, due, at, reps, lapses, last, learnedAt } }.
// Times are ms; days are local dates 'YYYY-MM-DD'.
import { Chess } from '../lib/chess.js';
import { winFor } from './core.js';
import { ownName } from './oppnames.js';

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

/* ---- FSRS-4.5 (S is the days until recall is 0.9); the next look is when recall is 0.95 (docs/specs/2026-12-24-remembering-openings.md) ---- */
export const W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474, 0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
export const retrievability = (t, S) => (1 + (19 / 81) * t / S) ** -0.5;
export const d0 = G => clamp(W[4] - (G - 3) * W[5], 1, 10);
export const s0 = G => W[G - 1];
export const nextD = (D, G) => clamp(W[7] * d0(3) + (1 - W[7]) * (D - W[6] * (G - 3)), 1, 10);
export const successS = (S, D, R) => S * (Math.exp(W[8]) * (11 - D) * S ** -W[9] * (Math.exp(W[10] * (1 - R)) - 1) + 1);
export const lapseS = (S, D, R) => Math.min(S, W[11] * D ** -W[12] * ((S + 1) ** W[13] - 1) * Math.exp(W[14] * (1 - R)));
export const GAP = 81 / 19 * (0.95 ** -2 - 1); // the days until recall is 0.95, as a part of S (0.4606)
// days until the next look: round(S * GAP), at least 1, at most 365, with a fixed +-5% spread for 3 days or more
export function interval(S, id, reps) {
  const d = S * GAP; let n = Math.round(d);
  if (n >= 3) { const u = (fnvNum(id + ':' + reps) % 1000) / 1000; n = Math.round(d * (1 + (u - 0.5) * 0.1)); }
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
    // the first success of a card made by learning is the one exception to the gap: tomorrow
    out.due = addDays(today, c.reps === 0 && t === 0 ? 1 : interval(out.S, id, out.reps));
  }
  return out;
}

/* ---- what he remembers (docs/specs/2026-12-24-remembering-openings.md, change 4): an estimate from the cards, nothing of its own is saved ---- */
// Held: he got the move right on a day after the one it was taught, has not slipped since (a slip's next look is at most a day away), and it
// is not long overdue.
export function held(c, today) {
  if (!c || !c.last) return false;
  const last = localDate(c.last);
  if (c.learnedAt && localDate(c.learnedAt) === last) return false;
  return daysBetween(last, c.due) >= 2 && recall(c, today) >= 0.8;
}
// ids: a line's own moves (pieceCardIds). Remembered: all of them are held. Its recall: the chance to play the whole line, the product.
export const lineHeld = (cards, ids, today) => ids.length > 0 && ids.every(id => held(cards && cards[id], today));
export const lineRecall = (cards, ids, today) => { const own = ids.filter(id => cards && cards[id]); return own.length ? own.reduce((a, id) => a * recall(cards[id], today), 1) : 0; };

/* ---- the registry of one tree ---- */
// One walk of a piece's line, shared with the app's position index: pos[i] / fen[i] are the position before move i (i = moves.length: the end).
// The lines of a tree share their first moves: the FEN after each run of moves from the start is kept (prefixFen, by the moves joined), so a
// walk replays only the moves no earlier walk has played, from that FEN (the same FENs as a replay from move 1; tests/perf.test.mjs).
const walks = new WeakMap(), prefixFen = new Map([['', new Chess().fen()]]);
export function walkPiece(P) {
  let w = walks.get(P);
  if (!w) {
    const m = P.moves.split(' '), pos = [], fen = [];
    let key = '', c = null; // c follows the walk only while it plays moves no walk has played
    for (let i = 0; i <= m.length; i++) {
      let f = prefixFen.get(key);
      if (f === undefined) { f = c.fen(); prefixFen.set(key, f); }
      fen.push(f); pos.push(posKey(f));
      if (i === m.length) break;
      const next = key ? key + ' ' + m[i] : m[i];
      if (prefixFen.has(next)) c = null; else { if (!c) c = new Chess(f); c.playSan(m[i]); }
      key = next;
    }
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
      // T.skip: the first plies belong to the repertoire this tree hangs off (a gambit: 1.e4 e5 2.Nf3 Nc6 3.Bc4), so they are no cards of its own
      if (isMine(T.side, i) && i >= (T.skip || 0)) {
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
  return { key: T.key, side: T.side, skip: T.skip || 0, cards, byPos, known, startPos, also: T.also || null }; // also: moves that count as right without a card (js/own.js)
}
export const cardIdAt = (reg, pos, san) => { for (const id of reg.byPos.get(pos) || []) if (reg.cards.get(id).san === san) return id; return null; };
// the ids of one piece's cards, in move order
export function pieceCardIds(reg, P) {
  const cache = (reg.pieceIds ||= new Map());
  if (!cache.has(P.id)) cache.set(P.id, [...reg.cards.values()].filter(x => x.pieces.some(p => p.P.id === P.id)).sort((a, b) => ply(a, P) - ply(b, P)).map(x => x.id));
  return cache.get(P.id);
}
const ply = (card, P) => (card.pieces.find(p => p.P.id === P.id) || { ply: 0 }).ply;

// The marker that a piece is learned, or undefined. A line his own changes had cut short when he learned it carries `n`, the half-moves it had: once
// it is longer again (the change undone), its marker says nothing, for the moves after were never taught.
export function learnedMark(deck, P) {
  const it = deck['k-' + P.id];
  return it && it.n && P.moves && P.moves.split(' ').length > it.n ? undefined : it;
}

/* ---- moving old progress over, and making cards for a learned piece ("ensure cards") ---- */
// trees: [{ key, P, side, reg }]; deck: { 'k-<piece>': item }; cards: { [treeKey]: { [id]: card } } (changed in place).
// Never overwrites a card. Returns { changed: [treeKey], created, cardsV: 1 }.
export function ensureCards({ trees, deck, cards, cardsV, today, now }) {
  const changed = new Set(); let created = 0;
  for (const T of trees) {
    const store = (cards[T.key] ||= {});
    const learned = T.P.filter(P => learnedMark(deck, P));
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
    if (isMine(reg.side, i) && i >= (reg.skip || 0)) { // (a gambit's first moves are the repertoire's: no cards of its own there)
      const ids = reg.byPos.get(pos) || [];
      if (!ids.length) break;
      const hit = ids.find(id => reg.cards.get(id).san === san[i]);
      if (hit) { const k = cards[hit]; if (k && isDue(k, today, now) && (k.learnedAt || 0) < end) grades.push({ id: hit, G: 3 }); }
      else if (reg.also && reg.also.get(pos)?.has(san[i])) { /* his file's other move here: not a miss, and nothing to grade */ }
      else if (reg.skip && i === reg.skip) break; // (a gambit is a choice: another move where it begins is not a miss of its card)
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

/* ---- the game note on a card (docs/specs/2026-12-16-your-book.md, part A) ----
   When he leaves a book line in a real game (his first move excluded), the card at that position keeps a note:
   S.meta.devs[cardId] = { gid, ply, played, playedUci, end, opp, wb, wa, pv, n, first, shown, learned }. */
export const DEV_CAP = 200;
const uciOf = (fen, san) => { try { const m = new Chess(fen).move(san); return m.from + m.to + (m.promotion || ''); } catch (e) { return null; } };
const ft = u => (u || '').slice(0, 4);
const winPct = (l, color) => (l ? Math.round(winFor(l, color)) : null);
// a SAN list from UCI moves, played on fen (stops at the first illegal one)
export function pvSan(fen, ucis) {
  const c = new Chess(fen), out = [];
  for (const u of ucis || []) { try { out.push(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined }).san); } catch (e) { break; } }
  return out;
}
// The note for one game that left the book: { id, note } or null (opponent left, his first move, or no card). grades come from gradeGame.
export function makeNote({ reg, g, left, grades }) {
  if (!left || left.ply < 2 || !g || !g.id || /^(otb-)?coach-/.test(g.id)) return null;
  const hit = (grades || []).find(x => x.G === 1), id = hit ? hit.id : left.id, card = reg.cards.get(id);
  if (!card) return null;
  const lineAt = i => { const e = g.ev && g.ev[i]; return e && e.l && e.l[0] ? e.l[0] : null; };
  const after = lineAt(left.ply + 1);
  return { id, note: {
    gid: g.id, ply: left.ply, played: left.played, playedUci: uciOf(card.fenBefore, left.played), end: g.end, opp: ownName(g),
    wb: winPct(lineAt(left.ply), g.color), wa: winPct(after, g.color), pv: after && Array.isArray(after.pv) ? after.pv.slice(0, 6) : [],
    learned: !!hit,
  } };
}
// Put a note into the map: the newest game (by end) keeps its fields, n counts every game, first is the oldest end. At most DEV_CAP notes.
export function addNote(devs, id, note) {
  const old = String(devs[id]?.gid).startsWith('otb-coach-') ? null : devs[id]; // (a note an older version made from a coach game counts for nothing)
  if (!old) devs[id] = { ...note, n: 1, first: note.end, shown: 0 };
  else if (old.gid === note.gid) return false;
  else {
    const newer = note.end > old.end;
    devs[id] = { ...(newer ? note : old), n: (old.n || 1) + 1, first: Math.min(old.first ?? old.end, note.end), shown: newer ? 0 : old.shown || 0 };
  }
  const ids = Object.keys(devs);
  if (ids.length > DEV_CAP) { ids.sort((a, b) => devs[a].end - devs[b].end); for (const k of ids.slice(0, ids.length - DEV_CAP)) delete devs[k]; }
  return true;
}
// Walk one game: grade the cards it played (when `apply`) and keep a note when he left the book. -> { grades, left, note }
export function walkGame({ reg, cards, g, today, now, apply = true, devs = null }) {
  const r = gradeGame({ reg, cards, san: g.san, end: g.end * 1000, today, now });
  if (apply) for (const x of r.grades) cards[x.id] = review(cards[x.id], x.G, { today, now, id: x.id, dueToday: !!x.dueToday });
  const n = devs ? makeNote({ reg, g, left: r.left, grades: r.grades }) : null;
  const added = n ? addNote(devs, n.id, n.note) : false;
  return { ...r, note: n, added };
}
// The one-time pass over his recent games: notes only, nothing is graded. pick(g) -> { reg, cards } | null. -> the ids of the games it covered.
export function backfillNotes({ games, pick, devs, today, now, days = 14 }) {
  const seen = new Set();
  for (const g of games) {
    if (!g.san || !g.san.length || now - g.end * 1000 >= days * 864e5) continue;
    const t = pick(g); if (!t) continue;
    walkGame({ reg: t.reg, cards: t.cards, g, today, now, apply: false, devs }); seen.add(g.id);
  }
  return seen;
}

/* ---- what the note says, and the look-alike line ---- */
const PNAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }, PORDER = 'kqrbnp';
const sqs = fen => { const m = {}; fen.split(' ')[0].split('/').forEach((row, r) => { let f = 0; for (const ch of row) { if (/\d/.test(ch)) f += +ch; else { (m[(ch === ch.toLowerCase() ? 'b' : 'w') + ch.toLowerCase()] ||= []).push('abcdefgh'[f] + (8 - r)); f++; } } }); return m; };
const dist = (a, b) => Math.max(Math.abs(a.charCodeAt(0) - b.charCodeAt(0)), Math.abs(+a[1] - +b[1]));
// The differences between two positions, one per piece (colour + type) standing on other squares, from the first position's view:
// ["his knight is on f3, not g1", ...] sorted knight before pawn; null when they cannot be written (a capture differs).
export function differences(fenHere, fenThere, side) {
  const a = sqs(fenHere), b = sqs(fenThere), out = [];
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort((x, y) => (x[0] === side ? 1 : 0) - (y[0] === side ? 1 : 0) || PORDER.indexOf(x[1]) - PORDER.indexOf(y[1]));
  for (const k of keys) {
    const h = a[k] || [], t = b[k] || [], A = h.filter(s => !t.includes(s)), B = t.filter(s => !h.includes(s));
    if (!A.length && !B.length) continue;
    if (A.length !== B.length) return null;
    const left = B.slice();
    for (const s of A) { left.sort((p, q) => dist(s, p) - dist(s, q)); const o = left.shift(); out.push(`${k[0] === side ? 'your' : 'his'} ${PNAME[k[1]]} is on ${s}, not ${o}`); }
  }
  return out;
}
// Your move played from a look-alike position: where else in this tree is that move (by from and to squares) the book move, with 1 to 3 differences?
// Fewest differences first, then a learned piece, then the lower ply. -> { id, P, ply, diffs } | null
export function lookAlike({ reg, id, playedUci, learned = () => false }) {
  const here = reg.cards.get(id); if (!here || !playedUci) return null;
  let best = null;
  for (const c of reg.cards.values()) {
    if (c.pos === here.pos || ft(uciOf(c.fenBefore, c.san)) !== ft(playedUci)) continue;
    const d = differences(here.fenBefore, c.fenBefore, reg.side);
    if (!d || d.length < 1 || d.length > 3) continue;
    for (const { P, ply } of c.pieces) {
      const cand = { id: c.id, P, ply, diffs: d };
      if (!best || d.length < best.diffs.length || (d.length === best.diffs.length && (learned(P) && !learned(best.P) || (learned(P) === learned(best.P) && ply < best.ply)))) best = cand;
    }
  }
  return best;
}
// What to say after the answer at this card: { kind: 'quiz' | 'cost' | 'line', ... , look }. whyOf(P) gives a piece's reasons (default P.why).
export function noteBranch({ reg, id, note, learned = () => false, whyOf = P => P.why || {} }) {
  const card = reg.cards.get(id); if (!card || !note) return null;
  const out = { played: note.played, book: card.san, wb: note.wb, wa: note.wa, look: null };
  // 1. a quiz option of this card's position with a reason
  for (const { P, ply } of card.pieces) {
    const q = P.quiz; if (!q || q.before !== card.san) continue;
    const m = P.moves.split(' '); let idx = -1; for (let i = P.from; i < m.length; i++) if (isMine(reg.side, i) && m[i] === q.before) { idx = i; break; }
    if (idx !== ply) continue;
    const o = (q.options || []).find((x, j) => j !== q.answer && x.why && x.san && ft(uciOf(card.fenBefore, x.san)) === ft(note.playedUci));
    if (o) { out.kind = 'quiz'; out.why = o.why; break; }
  }
  // 2. it cost him a lot
  if (!out.kind && note.wb != null && note.wa != null && note.wb - note.wa >= 8) {
    out.kind = 'cost';
    const c = new Chess(card.fenBefore);
    try { c.move({ from: note.playedUci.slice(0, 2), to: note.playedUci.slice(2, 4), promotion: note.playedUci[4] || undefined }); out.after = c.fen(); out.pvSan = pvSan(out.after, note.pv); } catch (e) { out.after = null; out.pvSan = []; }
  }
  // 3. otherwise: not your line
  if (!out.kind) {
    out.kind = 'line';
    for (const { P } of card.pieces) { const w = whyOf(P)[card.san]; if (w) { out.bookWhy = w; break; } }
    return out;
  }
  out.look = lookAlike({ reg, id, playedUci: note.playedUci, learned });
  return out;
}

// how long the board waits between the moves it plays itself (Me > Speed of his moves): Fast, Normal (default), Slow
export const SPEED_MS = { f: 250, n: 700, s: 1200 };
export const speedMs = k => SPEED_MS[k] ?? SPEED_MS.n;
