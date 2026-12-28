// Drill C, "Count the swap" (docs/specs/2026-12-16-safe-captures.md): the pure item builder (no DOM; chess.js, core.js and see.js only).
// An item is one of his captures from a stored game (the position and lines are re-read from the game) or a static position from
// data/swaps.json. The answer is always the exchange js/see.js plays on the board, and a game item is kept only when the stored engine
// lines agree with it.
import { Chess } from '../lib/chess.js';
import { fensOf, winFor } from './core.js';
import { swapOf, replyOn, SEE_VAL } from './see.js';
import { attackedIn } from './replay.js';

export const swapId = (gameId, ply) => `swap-${gameId}-${ply}`;
export const staticId = n => `swap-p${n}`;
const isStaticId = id => /^swap-p\d+$/.test(id);

// How hard an item is, as a rating: 1300 + 100 per capture beyond 2 (up to 4 captures) + 150 for an x-ray or a pin + 150 for a capture that looks like a win and is not.
export function swapRating(it) {
  if (it.level) return it.level; // an easy item carries its own (data/easy-swap.json)
  const n = Math.min(it.seqLen || 2, 4);
  return Math.min(1900, 1300 + 100 * Math.max(0, n - 2) + (it.flags && (it.flags.xray || it.flags.pin) ? 150 : 0) + (it.naive > 0 && it.net < 0 ? 150 : 0));
}

// The five chips: the right result, the value of the piece he takes (what a quick count says), 0, the result after one retake, and a
// neighbour of the right one. Always unique, always sorted from low to high.
export function swapChips(it) {
  const set = new Set([it.net, it.naive, 0]);
  if (it.taken && it.taken.length > 1) set.add(it.taken[0] - it.taken[1]);
  for (let d = 1; set.size < 5 && d < 40; d++) for (const x of [it.net - d, it.net + d]) if (set.size < 5 && x <= it.naive) set.add(x);
  return [...set].sort((a, b) => a - b);
}

// ---- verification of a game item against the stored engine lines ----
// What the stored line does on the square (the spec's 7-ply pvNet window also counts material the engine wins elsewhere later: agreement 76.2% against 90.6% on the material check alone): material for `me` over the leading run of captures on `sq` in [his move, ...stored reply line].
// (A fixed 7-ply window also counts what the engine wins elsewhere later, which says nothing about the count: tools/swap_agree.mjs.)
export function lineNet(fen, line, me, sq) {
  const c = new Chess(fen); let d = 0;
  for (const u of line) {
    let m; try { m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { break; }
    if (!m.captured || m.to !== sq) break;
    d += (m.color === me ? 1 : -1) * SEE_VAL[m.captured];
  }
  return d;
}
// -> 'skip' (a line is missing), 'ok', 'fail' or 'grey' (a gap of 5 to 6 points: dropped, not counted as a failure).
export function verify(g, ply, S, { trade = false } = {}) {
  const ev0 = g.ev && g.ev[ply], ev1 = g.ev && g.ev[ply + 1];
  if (!ev0 || !ev0.l || !ev0.l.length || !ev1 || !ev1.l || !ev1.l.length || !ev1.l[0].pv || !ev1.l[0].pv.length) return 'skip';
  const me = g.color, uci = g.uci[ply], pv = ev1.l[0].pv, fens = fensOf(g);
  if (Math.abs(lineNet(fens[ply], [uci, ...pv], me, uci.slice(2, 4)) - S.net) > 1) return 'fail';
  if (pv[0].slice(2, 4) !== uci.slice(2, 4)) return 'ok'; // the stored reply is not the retake: the material check is the only check
  const gap = winFor(ev0.l[0], me) - winFor(ev1.l[0], me);
  if (gap > 5 && gap < 6) return 'grey';
  const ok = S.net <= -2 ? gap >= 10 : S.net === -1 ? gap >= 6 : (gap <= 5 || (trade && gap >= 8));
  return ok ? 'ok' : 'fail';
}

// Build the item for his capture at `ply`. role: 'trouble' | 'fine'. -> { item } | { skip: why } with why in 'nocapture' | 'noswap' | 'long' | 'noretake' | 'skip' | 'fail' | 'grey'
export function gameItem(g, ply, role, { kind = null } = {}) {
  if (!g.ev || !g.san || !g.san[ply] || !g.san[ply].includes('x')) return { skip: 'nocapture' };
  const fens = fensOf(g), me = g.color;
  if (fens[ply].split(' ')[1] !== me) return { skip: 'nocapture' };
  const S = swapOf(fens[ply], g.uci[ply]);
  if (!S) return { skip: 'noswap' };
  if (role === 'fine' && S.seq.length < 2) return { skip: 'noretake' };
  if (kind === 'tactic' && S.seq.length < 3) return { skip: 'long' };
  const v = verify(g, ply, S, { trade: kind === 'trade' });
  if (v !== 'ok') return { skip: v };
  const wb = winFor(g.ev[ply].l[0], me), wa = winFor(g.ev[ply + 1].l[0], me), best = g.ev[ply].l[0].pv[0];
  const keep = S.net >= 0 && wb - wa >= 8 && best && best.slice(0, 4) !== g.uci[ply].slice(0, 4) ? { best, wb: Math.round(wb), wa: Math.round(wa) } : null;
  return { item: {
    id: swapId(g.id, ply), src: 'game', kind: role, gameId: g.id, ply, fen: fens[ply], uci: g.uci[ply], san: g.san[ply], me,
    net: S.net, naive: S.naive, taken: S.taken, seqLen: S.seq.length, flags: S.flags, stopAt: S.stopAt, free: S.seq.length === 1,
    keep, wb: Math.round(wb), wa: Math.round(wa), ek: kind,
  } };
}

// ---- static items (data/swaps.json and data/easy-swap.json: [{ n, fen, uci, level? }]) ----
export const EASY_SWAP_FROM = 100000; // the easy rows are numbered from here, so a card says which file holds it
export function staticItem(row) {
  const S = swapOf(row.fen, row.uci); if (!S) return null;
  return { id: staticId(row.n), src: 'static', kind: S.net <= 0 ? 'trouble' : 'fine', fen: row.fen, uci: row.uci, san: S.seq[0].san, me: row.fen.split(' ')[1],
    net: S.net, naive: S.naive, taken: S.taken, seqLen: S.seq.length, flags: S.flags, stopAt: S.stopAt, free: S.seq.length === 1, keep: null, ...(row.level ? { level: row.level } : {}) };
}
// the full facts of an item (the swap itself), re-played from its position
export const swapFacts = it => swapOf(it.fen, it.uci);

// ---- pools ----
export const TROUBLE_KINDS = ['miscount', 'trade'];
// can the opponent take back on the square after his capture? (a cheap test: some piece of his attacks it)
const canRetake = (g, ply) => { try { return attackedIn(fensOf(g)[ply + 1], g.uci[ply].slice(2, 4), g.color === 'w' ? 'b' : 'w'); } catch (e) { return false; } };
// The candidates of these games (fast: no swap is played yet). eventsOf(g) -> the classified events of g.
export function swapCandidates(games, eventsOf) {
  const trouble = [], fine = [];
  for (const g of games) {
    if (!g.ev || !g.ev.length || !g.san) continue;
    const evs = eventsOf(g) || [], at = new Map(evs.map(e => [e.ply, e])), me = g.color;
    for (const e of evs) if (TROUBLE_KINDS.includes(e.kind) || (e.kind === 'tactic' && /x/.test(e.san))) trouble.push({ g, ply: e.ply, kind: e.kind });
    for (let ply = 8; ply < g.san.length; ply++) {
      if (!g.san[ply].includes('x') || (ply % 2 === 0) !== (me === 'w') || at.has(ply) && at.get(ply).sev) continue;
      const b = g.ev[ply], a = g.ev[ply + 1];
      if (!b || !a || !b.l || !a.l || !b.l.length || !a.l.length || !a.l[0].pv || !a.l[0].pv.length) continue;
      const wb = winFor(b.l[0], me), wa = winFor(a.l[0], me);
      if (wb - wa <= 5 && wb <= 97 && wa >= 20 && canRetake(g, ply)) fine.push({ g, ply });
    }
  }
  return { trouble, fine };
}
// Every item of these games, exact (tests and tools; the app builds them one at a time).
export function swapPool(games, eventsOf) {
  const C = swapCandidates(games, eventsOf), out = { trouble: [], fine: [], stats: { cands: 0, skip: 0, ok: 0, fail: 0, grey: 0, other: 0 } };
  const st = out.stats;
  const one = (c, role) => {
    const r = gameItem(c.g, c.ply, role, { kind: c.kind });
    if (r.item) { st.cands++; st.ok++; out[role].push(r.item); }
    else if (r.skip === 'fail') { st.cands++; st.fail++; }
    else if (r.skip === 'grey') { st.cands++; st.grey++; }
    else if (r.skip === 'skip') st.skip++;
    else st.other++;
  };
  for (const c of C.trouble) one(c, 'trouble');
  for (const c of C.fine) one(c, 'fine');
  return out;
}
// agreement = items that agree / candidates after the skips (grey zone and missing lines are not counted)
export const agreement = st => { const n = st.ok + st.fail; return n ? st.ok / n : 1; };

// Rebuild the item for a stored id: a game item from the game and its events, a static one from its row. null if it no longer qualifies.
export function itemAt(id, { game = null, events = null, rows = null } = {}) {
  if (isStaticId(id)) { const row = (rows || []).find(r => staticId(r.n) === id); return row ? staticItem(row) : null; }
  if (!game) return null;
  const ply = +id.slice(id.lastIndexOf('-') + 1), e = (events || []).find(x => x.ply === ply);
  if (e && (TROUBLE_KINDS.includes(e.kind) || (e.kind === 'tactic' && /x/.test(e.san)))) return gameItem(game, ply, 'trouble', { kind: e.kind }).item || null;
  if (e && e.sev) return null;
  return gameItem(game, ply, 'fine').item || null;
}

// Pick up to n items from the pools: half trouble and half fine, `free` items at most a quarter, none that are in `taken`.
// pools = { trouble: [item], fine: [item] } (items already built); what exists is used (no padding with the other kind beyond what is missing).
export function pickItems(pools, n, { rnd = Math.random, taken = new Set() } = {}) {
  const sh = a => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
  const T = sh(pools.trouble.filter(x => !taken.has(x.id))), F = sh(pools.fine.filter(x => !taken.has(x.id)));
  const maxFree = Math.floor(n / 4), out = [], have = new Set(); let nfree = 0;
  const take = (list, k) => { let c = 0; for (const it of list) { if (c >= k || out.length >= n) break; if (have.has(it.id)) continue; if (it.free) { if (nfree >= maxFree) continue; nfree++; } out.push(it); have.add(it.id); c++; } };
  take(T, Math.ceil(n / 2)); take(F, Math.floor(n / 2)); take(T, n); take(F, n);
  return sh(out);
}

// the answers a player gives to the second question: the engine's verdict for an item with net >= 0
// asked when the engine says keep, plus about 1 in 4 of the other net >= 0 game items (by a hash of the id), so the question gives nothing away
const hash = str => { let h = 0; for (const c of str) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
export const needsTakeKeep = it => it.src === 'game' && it.net >= 0 && (!!it.keep || hash(it.id) % 4 === 0);
export const takeKeepAnswer = it => (it.keep ? 'keep' : 'take');

// ---- the play-out: the board before the capture, he plays any capture on the square, the app answers ----
const val = p => SEE_VAL[p];
// `best`: what the best first capture nets. Not taking at all (stop at once) ends even, so no result is ever better than that or worse than 0 as a target (D4).
export function playoutNew(fen, sq, best) { return { c: new Chess(fen), sq, best: Math.max(0, best), total: 0, over: false, log: [] }; }
export const playoutMoves = st => st.over ? [] : st.c.moves({ verbose: true }).filter(m => m.to === st.sq && m.captured && !m.promotion);
// he plays `uci` (a capture on the square). -> { san, reply: { san } | null, stopped: bool, none: bool, over }
export function playoutPlay(st, uci) {
  const m = playoutMoves(st).find(x => x.from + x.to === uci.slice(0, 4)); if (!m) return null;
  st.c.move({ from: m.from, to: m.to }); st.total += val(m.captured); st.log.push(m.san);
  const r = replyOn(st.c.fen(), st.sq), out = { san: m.san, reply: null, stopped: false, none: false, over: false };
  if (r.uci) {
    const h = st.c.move({ from: r.uci.slice(0, 2), to: r.uci.slice(2, 4) }); st.total -= val(h.captured); st.log.push(h.san); out.reply = { san: h.san, uci: r.uci };
    if (!playoutMoves(st).length) { st.over = true; out.over = true; out.none = true; }
  } else { st.over = true; out.over = true; out.stopped = !!r.stop; out.none = !!r.none; }
  return out;
}
// he stops: the swap ends with the total so far
export function playoutStop(st) { st.over = true; return st.total; }
export const playoutRight = st => st.total >= st.best;
