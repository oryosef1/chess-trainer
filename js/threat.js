// Drill T, "His threats" (docs/specs/2026-12-18-his-threats.md): the pure item builder (no DOM, no store).
// chess.js, core.js, see.js, forcing.js, bc.js and conv.js only. A moment is (game, ply) of one of his moves; the position and the engine
// lines are always re-read from the game: g.thr = { v: 1, k: [plies searched], p: { [ply]: { nm: lines, r: lines } } } (nm: the null-move
// position, r: the real one, both MultiPV 3, white POV like g.ev).
import { Chess } from '../lib/chess.js';
import { fensOf, winFor, nullMoveFen, captureNet, threatOf, quietOf, pvLoss, pvGain, sameMove, replayLine, attacksFrom, uciToSan, pvToSan, VAL, PIECE_NAME } from './core.js';
import { forcingMoves } from './forcing.js';
import { tradeOf, heldTrade, wonWords } from './trade.js';
import { blunderItem } from './bc.js';
import { punishItem } from './conv.js';

export const THR_V = 1;
export const thrId = (gameId, ply) => `thr-${gameId}-${ply}`;
// a small stable hash of a string (the same list of searched moments every time, on every device)
const hashOf = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; };
const mv = (c, u) => { try { return c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { return null; } };
const isMateFor = (line, side) => !!line && line.t === 'm' && line.v !== 0 && ((line.v > 0) === (side === 'w'));

/* ---------- which positions are searched ---------- */
// threatPlies(g, events): every event ply that is not in check; up to 6 other moments of his (ply 8 or later, win chance 10 to 95) where in the
// null-move position the opponent has a capture with captureNet >= 2 or a check; up to 3 where his captures all net 0 or less (he has one, and
// no check): no-threat candidates. Chosen by a hash of gameId:ply. -> plies, ascending.
export function threatPlies(g, events) { const it = threatPlySteps(g, events); for (;;) { const r = it.next(); if (r.done) return r.value; } }
// The same, a move at a time: pause() is awaited between moves (the app's background pass; js/idle.js slicer). The same answer as threatPlies.
export async function threatPliesAsync(g, events, pause) { const it = threatPlySteps(g, events); for (;;) { const r = it.next(); if (r.done) return r.value; await pause(); } }
function* threatPlySteps(g, events) {
  if (!g || !g.ev || !g.san) return [];
  const fens = fensOf(g), me = g.color, out = new Set(), evPly = new Set();
  for (const e of events || []) { evPly.add(e.ply); if (e.ply < g.san.length && nullMoveFen(fens[e.ply])) out.add(e.ply); }
  const tc = [], nc = [];
  for (let i = 8; i < g.san.length; i++) {
    yield;
    if (evPly.has(i) || fens[i].split(' ')[1] !== me) continue;
    const b = g.ev[i]; if (!b || !b.l || !b.l.length) continue;
    const wb = winFor(b.l[0], me); if (wb < 10 || wb > 95) continue;
    const nm = nullMoveFen(fens[i]); if (!nm) continue;
    const f = forcingMoves(nm), nets = f.filter(m => m.capture).map(m => captureNet(nm, m.uci));
    if (f.some(m => m.check) || nets.some(x => x >= 2)) tc.push(i);
    else if (nets.length && nets.every(x => x <= 0)) nc.push(i);
  }
  const byHash = a => a.map(i => [hashOf(`${g.id}:${i}`), i]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).map(x => x[1]);
  for (const i of byHash(tc).slice(0, 6)) out.add(i);
  for (const i of byHash(nc).slice(0, 3)) out.add(i);
  return [...out].sort((a, b) => a - b);
}
// The plies of threatPlies that have no search yet (nm), or no real-position search where step 2 may need one. -> plies
export function thrMissing(g, events, plies = threatPlies(g, events)) {
  const P = (g.thr && g.thr.p) || {};
  return plies.filter(i => !P[i] || !Array.isArray(P[i].nm));
}

// The searches of one game (the app's catch-up pass): the null-move position of every moment threatPlies lists (g.thr.k), then the real position
// where step 2 may need it. search(fen, { kind: 'nm' | 'r', multipv: 3 }) -> { l: lines } (or a promise of it). A position with no legal move,
// or a search that answers no line, is recorded with no lines: it never blocks the game. A search that fails (null, or it throws) ends the pass
// with done false (the next pass goes on from there). Lines are kept to 6 plies. -> { changed, done }
export async function thrSearchGame(g, events, search, { pause = null } = {}) {
  const T = (g.thr ||= { v: THR_V, p: {} }), fens = fensOf(g); T.p ||= {};
  if (!Array.isArray(T.k)) { const k = pause ? await threatPliesAsync(g, events, pause) : threatPlies(g, events); if (!Array.isArray(T.k)) T.k = k; } // (pause: worked out a move at a time)
  const lines = r => (r && Array.isArray(r.l) ? r.l.filter(l => l && l.pv && l.pv.length).map(l => ({ t: l.t, v: l.v, pv: l.pv.slice(0, 6) })) : null);
  const ask = async (fen, kind) => { try { return lines(await search(fen, { kind, multipv: 3 })); } catch (e) { return null; } };
  const over = f => { try { return new Chess(f).isGameOver(); } catch (e) { return true; } };
  let changed = false;
  for (const ply of T.k) {
    const nm = nullMoveFen(fens[ply]); if (!nm) continue;
    const P = (T.p[ply] ||= {});
    if (!Array.isArray(P.nm)) { const L = over(nm) ? [] : await ask(nm, 'nm'); if (!L) return { changed, done: false }; P.nm = L; changed = true; }
    if (!Array.isArray(P.r) && needsReal(g, ply, (events || []).find(e => e.ply === ply), P.nm)) { const L = await ask(fens[ply], 'r'); if (!L) return { changed, done: false }; P.r = L; changed = true; }
  }
  T.done = 1;
  return { changed, done: true };
}

/* ---------- the threat of a moment ---------- */
// The win chance of the player's own side before his move at `ply`, from the stored quick line.
const wbAt = (g, ply) => (g.ev && g.ev[ply] && g.ev[ply].l && g.ev[ply].l.length ? winFor(g.ev[ply].l[0], g.color) : null);
// The threat at `ply` (threatOf on the stored null-move lines) or null.
export function threatAt(g, ply) {
  const L = g.thr && g.thr.p && g.thr.p[ply]; if (!L || !Array.isArray(L.nm)) return null;
  const wb = wbAt(g, ply); if (wb == null) return null;
  return threatOf(fensOf(g)[ply], L.nm, g.color, wb);
}
// The best line of the real position: the deep search (r) when there is one, else the stored first pass.
export const bestLines = (g, ply) => { const r = g.thr && g.thr.p && g.thr.p[ply] && g.thr.p[ply].r; return Array.isArray(r) && r.length ? r : (g.ev[ply] && g.ev[ply].l) || []; };
// Step 2 is asked when the best line keeps the material (pvLoss under 2), does not get him mated, he stands at 25 or more, and the moment is not
// of kind missed and not one where the opponent had just blundered (there his best move is his own win).
export function step2Of(g, ply, e, lines = bestLines(g, ply)) {
  if (!lines.length || !lines[0].pv || !lines[0].pv.length) return false;
  if (e && (e.kind === 'missed' || e.oppJustBlundered)) return false;
  const me = g.color, opp = me === 'w' ? 'b' : 'w', wb = wbAt(g, ply);
  return wb != null && wb >= 25 && !isMateFor(lines[0], opp) && pvLoss(fensOf(g)[ply], lines[0].pv, me, 6).loss < 2;
}
// Does this searched moment need the real position searched too (tools/threat_plies.mjs r, and the app after its nm search)?
export function needsReal(g, ply, e, nmLines) {
  if (ply < 8) return false;
  const wb = wbAt(g, ply); if (wb == null || wb < 25 || wb > 95) return false;
  const T = threatOf(fensOf(g)[ply], nmLines, g.color, wb);
  return !!T && T.real && step2Of(g, ply, e, g.ev[ply].l);
}

/* ---------- one owner for every moment ---------- */
// ownerOf(g, e, deckHas): which drill owns the moment of event `e` (or { ply } for a move that is no event). deckHas(id) -> is it in the deck.
// 1. a moment already in a deck stays with that drill; 2. drill D when its punish item serves it (opts.punServes, default: punishItem gives one);
// 3. His threats when e.thr is 'missed'; 4. drill A when blunderItem gives an item, else Missed positions when a counted, visible blunder;
// 5. His threats. -> 'thr' | 'bc' | 'pos' | 'pun' | 'ref'
export const DECK_IDS = { thr: (g, p) => thrId(g, p), bc: (g, p) => `bc-${g}-${p}`, pos: (g, p) => `p-${g}-${p}`, pun: (g, p) => `pun-${g}-${p}`, ref: (g, p) => `r-${g}-${p}` };
export function ownerOf(g, e, deckHas = () => false, { punServes = null, rule1 = true } = {}) {
  const ply = e.ply;
  if (rule1) for (const k of ['thr', 'bc', 'pos', 'pun', 'ref']) if (deckHas(DECK_IDS[k](g.id, ply))) return k;
  if (e.sev) {
    if (e.oppJustBlundered && e.ply > 0 && (punServes ? punServes(g, e) : !!punishItem(g, e))) return 'pun';
    if (e.thr === 'missed') return 'thr';
    if (blunderItem(g, e)) return 'bc';
    if (e.sev === 'blunder' && e.kind !== 'deep' && e.visible) return 'pos';
  }
  return 'thr';
}

/* ---------- items ---------- */
// The tier of a threat item: 1 a capture threat right after the opponent captured (1,250); 2 a fork, double attack, discovered attack, a check
// that wins material, or a threat that was there before his last move (1,450); 3 his last move was quiet and made the threat, or a mate threat (1,650).
const TACTIC2 = ['knight fork', 'pawn fork', 'double attack', 'discovered attack', 'check that wins material'];
export const TIER_R = { 1: 1250, 2: 1450, 3: 1650 };
// was the threat line already working before the opponent's last move?
export const oldThreat = (g, ply, T) => ply >= 1 && (r => r.n >= 1 && (r.loss >= 2 || r.mate))(replayLine(fensOf(g)[ply - 1], T.pv, g.color));
export function tierOf(g, ply, T) {
  const last = g.san[ply - 1] || '', lastCap = last.includes('x'), lastQuiet = !lastCap && !/[+#]/.test(last);
  if (T.mate) return 3;
  if (T.type === 'capture' && lastCap) return 1;
  if (TACTIC2.includes(T.type) || oldThreat(g, ply, T)) return 2;
  return lastQuiet ? 3 : 2;
}
// The item's rating: its tier, minus 3 per point of cost over 20 (cost capped at 60). No-threat items 1,450.
export const thrRating = it => (it.kind === 'none' ? 1450 : Math.round(TIER_R[it.tier] - 3 * Math.max(0, Math.min(it.cost, 60) - 20)));

// The temptation of a no-threat moment: his capture in the null-move position with captureNet <= 0 that takes the most (then the lowest from-to).
export function temptOf(nm) {
  let best = null;
  for (const m of forcingMoves(nm)) {
    if (!m.capture) continue;
    const net = captureNet(nm, m.uci); if (net > 0) return null; // a capture that wins something: not a no-threat moment
    const c = new Chess(nm), x = c.get(m.to), v = x ? VAL[x.type] : 1;
    if (!best || v > best.v || (v === best.v && m.uci < best.uci)) best = { uci: m.uci, net, v };
  }
  return best;
}
// thrItem(g, ply, e): the item of a moment (e = its event or undefined), or null.
//   { id, kind: 'threat', gameId, ply, src: 'missed'|'mistake'|'seen', step2, move, cost, type, mate, tier, rating }
//   { id, kind: 'none', gameId, ply, src: 'seen', tempt, net, rating }
// A threat item: ply 8 or later, not in check, win chance 10 to 95, a real threat, and not only the recapture (the opponent's last move took on a
// square and the best move, on the deep line, takes back there). A no-threat item: a move of his that is no event, no threat (quietOf), and a temptation.
export function thrItem(g, ply, e) {
  if (!g || !g.ev || !g.san || ply < 8 || ply >= g.san.length) return null;
  const fens = fensOf(g), me = g.color;
  if (fens[ply].split(' ')[1] !== me) return null;
  const L = g.thr && g.thr.p && g.thr.p[ply]; if (!L || !Array.isArray(L.nm) || !L.nm.length) return null;
  const wb = wbAt(g, ply); if (wb == null || wb < 10 || wb > 95) return null;
  const T = threatOf(fens[ply], L.nm, me, wb); if (!T) return null;
  const id = thrId(g.id, ply);
  if (T.real) {
    const best = bestLines(g, ply)[0], last = g.uci[ply - 1];
    if (best && best.pv && best.pv[0] && last && g.san[ply - 1].includes('x') && best.pv[0].slice(2, 4) === last.slice(2, 4)) return null;
    const tier = tierOf(g, ply, T);
    const it = { id, kind: 'threat', gameId: g.id, ply, src: e ? (e.thr === 'missed' ? 'missed' : 'mistake') : 'seen', step2: step2Of(g, ply, e), move: T.move, cost: Math.round(T.cost), type: T.type, mate: T.mate, tier };
    return { ...it, rating: thrRating(it) };
  }
  if (e || !quietOf(fens[ply], L.nm, me, wb)) return null;
  const t = temptOf(T.nm); if (!t) return null;
  return { id, kind: 'none', gameId: g.id, ply, src: 'seen', tempt: t.uci, net: t.net, rating: 1450 };
}
export const thrItemAt = (g, events, ply) => thrItem(g, ply, (events || []).find(x => x.ply === ply));
// thrPool(games, eventsOf, deckHas, opts): the items His threats owns (ownerOf) in these games. -> { threats, nones }
export function thrPool(games, eventsOf, deckHas = () => false, opts = {}) {
  const threats = [], nones = [];
  for (const g of games) {
    if (!g.thr || !g.thr.p || !g.ev) continue;
    const evs = eventsOf(g) || [];
    for (const k of Object.keys(g.thr.p)) {
      const ply = +k, e = evs.find(x => x.ply === ply);
      if (!deckHas(thrId(g.id, ply)) && ownerOf(g, e || { ply }, deckHas, opts) !== 'thr') continue;
      const it = thrItem(g, ply, e); if (!it) continue;
      (it.kind === 'threat' ? threats : nones).push(it);
    }
  }
  return { threats, nones };
}
/* ---------- the easy items (data/easy-threats.json, tools/make_easy.mjs) ---------- */
// A row: the position before his move, the move, and the stored lines. It stands as a game of one move, so the drill reads it as it reads his
// own; every fact is worked out from the board and the lines as usual.
export const EZ = 'ez~';
export const isEasyGame = gameId => String(gameId).startsWith(EZ);
export function easyThrGame(row) {
  const c = new Chess(row.fen), color = c.turn() === 'w' ? 'b' : 'w', m = mv(c, row.m), line = ([t, v, pv]) => ({ t, v, pv: pv.split(' ') });
  return { id: EZ + row.id, color, startFen: row.fen, uci: [row.m], san: [m.san], ev: [null, { l: [line(row.ev)] }], thr: { p: { 1: { nm: row.nm.map(line) } } } };
}
// -> the item, or null when the lines no longer say what the row is for. It asks one thing only (no second step).
export function easyThrItem(g, row) {
  const me = g.color, T = threatOf(fensOf(g)[1], g.thr.p[1].nm, me, wbAt(g, 1)); if (!T) return null;
  const base = { id: thrId(g.id, 1), gameId: g.id, ply: 1, src: 'easy', step2: false, rating: row.level };
  if (row.k === 'none') { const t = temptOf(T.nm); return t ? { ...base, kind: 'none', tempt: t.uci, net: t.net } : null; }
  return T.real ? { ...base, kind: 'threat', move: T.move, cost: Math.round(T.cost), type: T.type, mate: T.mate } : null;
}

// thrPick(pool, rating, n): items within 200 of the rating (shuffled), then the nearest ones fill the rest. Never none when the pool has items.
export function thrPick(pool, rating, n, rnd = Math.random) {
  const near = [], far = [];
  for (const it of pool) (Math.abs(it.rating - rating) <= 200 ? near : far).push(it);
  for (let i = near.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [near[i], near[j]] = [near[j], near[i]]; }
  far.sort((a, b) => Math.abs(a.rating - rating) - Math.abs(b.rating - rating) || (a.id < b.id ? -1 : 1));
  return [...near, ...far].slice(0, Math.max(0, n));
}

/* ---------- the coach's facts ---------- */
// Which way his move deals with the threat (fen: the real position, the player to move; T: threatOf; uci: his move; line: the engine line that starts with it,
// when known). -> 'take' (it lands on the threat's from-square) | 'move' (the target moves away) | 'hit' (a check, or its own line wins 2 or more)
// | 'guard' (the target gains a defender) | 'block' (it lands between the threat piece and where it goes) | 'stop'
export function parryKind(fen, T, uci, line = null) {
  const me = fen.split(' ')[1];
  let c; try { c = new Chess(fen); } catch (e) { return 'stop'; }
  const m = mv(c, uci); if (!m) return 'stop';
  const from = T.move.slice(0, 2), to = T.move.slice(2, 4), tgt = targetOf(T, me);
  if (m.to === from) return 'take';
  // (not when it can be taken where it lands: then he has traded it or left it in another attack, not moved it out)
  if (tgt && m.from === tgt.sq && !c.moves({ verbose: true }).some(x => x.captured && x.to === m.to && captureNet(c.fen(), x.from + x.to + (x.promotion || '')) >= 2)) return 'move';
  if (/[+#]/.test(m.san) || (line && line.length && sameMove(line[0], uci) && pvGain(fen, line, me, 8).gain >= 2)) return 'hit';
  if (tgt && tgt.piece !== 'k' && tgt.sq !== m.to && tgt.sq !== m.from) { // (a mate threat's king is not "guarded": it is blocked, or the mate is stopped)
    const def = b => { let n = 0; for (const row of b.board()) for (const p of row) if (p && p.color === me && p.square !== tgt.sq && attacksFrom(b, p.square).includes(tgt.sq)) n++; return n; };
    if (def(c) > def(new Chess(fen))) return 'guard';
  }
  if (between(from, to).includes(m.to)) return 'block';
  return 'stop';
}
// Is his threat still carried out after my move `uci` (fen: the real position, me to move; T: threatOf; line: the engine line that starts with
// uci, when known)? -> the move he carries it out with (uci), or null. Yes when the threat move now mates, or wins 2 or more by exchange after
// what my move took and what I can take elsewhere in return, or when his best reply mates (a mate threat), or is the threat move and the line
// wins 2 or more, or the line takes the threatened piece and wins 2 or more (counted from before my move). Never read off the old threat
// line: after my move his recaptures there need not exist, and an even trade reads as a loss.
export function threatCarried(fen, T, uci, line = null) {
  const me = fen.split(' ')[1];
  let c; try { c = new Chess(fen); } catch (e) { return null; }
  const m = mv(c, uci); if (!m) return null;
  const after = c.fen(), took = m.captured ? VAL[m.captured] : 0, now = new Chess(after), t = mv(now, T.move);
  if (t && now.isCheckmate()) return T.move;
  if (t && t.captured) { // (a capture of mine elsewhere that wins as much answers it: a counterattack)
    const back = now.fen(), counter = Math.max(0, ...now.moves({ verbose: true }).filter(x => x.captured && x.to !== t.to).map(x => captureNet(back, x.from + x.to + (x.promotion || ''))));
    if (captureNet(after, T.move) - took - counter >= 2) return T.move;
  }
  const reply = line && sameMove(line[0], uci) ? line.slice(1) : [];
  if (!reply.length) return null;
  const mate = replayLine(after, reply, me).mate;
  if (T.mate) return mate ? reply[0] : null;
  if (!mate && pvLoss(after, reply, me, 6, took).loss < 2) return null;
  if (mate || sameMove(reply[0], T.move)) return reply[0];
  const tgt = targetOf(T, me); if (!tgt || tgt.piece === 'k') return null;
  let sq = tgt.sq === m.from ? m.to : tgt.sq;
  const walk = new Chess(after);
  for (let k = 0; k < Math.min(6, reply.length); k++) {
    const x = mv(walk, reply[k]); if (!x) break;
    if (k % 2 === 0) { if (x.captured && x.to === sq) return reply[0]; } else if (x.from === sq) sq = x.to;
  }
  return null;
}
// What may be said of my move `uci` against his threat (fen: the real position, me to move; T: threatOf; reply: the engine line of the position
// after uci, his answer first, or null; w, best: my win chance after uci and after the best move). -> { kind, carried }: 'carried' (he still
// carries the threat out, `carried` is the move) | 'mate' (his answer mates me) | 'material' (his line leaves me material down that my move did
// not take, the captures played out) | 'lost' (the game goes: 25% or less, 20 or more under the best) | 'dealt'. A move that drops material
// or the game is never one that "deals with it", even when the threat itself is gone (Qh3 gxh3 does not carry out Bxb7).
export function stopClaim(fen, T, uci, reply = null, w = null, best = null) {
  const carried = threatCarried(fen, T, uci, [uci, ...((reply && reply.pv) || [])]), out = kind => ({ kind, carried });
  if (carried) return out('carried');
  const me = fen.split(' ')[1];
  let c; try { c = new Chess(fen); } catch (e) { return out('dealt'); }
  const m = mv(c, uci); if (!m) return out('dealt');
  const after = c.fen(), pv = (reply && reply.pv) || [], took = m.captured || '';
  if (reply && ((reply.t === 'm' && winFor(reply, me) < 50) || replayLine(after, pv, me, pv.length).mate)) return out('mate');
  if (pv.length && Math.min(pvLoss(after, pv, me, 6, VAL[took] || 0).loss, heldTrade(after, pv, me, 6, took).net) >= 1) return out('material');
  return out(w != null && best != null && w <= 25 && best - w >= 20 ? 'lost' : 'dealt');
}
// A wrong answer to "what does he want?" that still threatens something: his move `uci` in the null-move position `nm` with my best answer
// `reply` (a line of the position after it). Only then may it be called a smaller threat: with a free move almost any quiet move gains
// 10 win points, and most of them threaten nothing. It mates, or it wins material within its first two moves, or later when each of his moves
// up to the win is a check or a capture (two checks, then the piece falls: nothing I could do in between).
export function smallerThreat(nm, uci, reply, me) {
  if (reply && reply.t === 'm' && winFor(reply, me) < 50) return true;
  const line = [uci, ...((reply && reply.pv) || [])], r = replayLine(nm, line, me);
  if (r.mate) return true;
  if (r.loss < 1) return false;
  const at = pvLoss(nm, line, me, 6, 0, 1).at;
  return at >= 0 && (at <= 3 || forcing(nm, line, at));
}
// every move of his (the even plies) before ply `at` of the line is a check or a capture
function forcing(fen, line, at) {
  const c = new Chess(fen);
  for (let k = 0; k <= at && k < line.length; k++) { const m = mv(c, line[k]); if (!m) return false; if (k % 2 === 0 && !m.captured && !/[+#]/.test(m.san)) return false; }
  return true;
}
// the squares strictly between two squares on one line (none when they are not on a rank, file or diagonal)
export function between(a, b) {
  const fa = a.charCodeAt(0), ra = +a[1], fb = b.charCodeAt(0), rb = +b[1], df = Math.sign(fb - fa), dr = Math.sign(rb - ra);
  if (!(fa === fb || ra === rb || Math.abs(fb - fa) === Math.abs(rb - ra))) return [];
  const out = []; let f = fa + df, r = ra + dr;
  while (f !== fb || r !== rb) { out.push(String.fromCharCode(f) + r); f += df; r += dr; }
  return out;
}
// the target of a threat: the first piece of the player's taken along its line ({ sq, piece }), else (a mate threat) his king
export function targetOf(T, me) {
  let c; try { c = new Chess(T.nm); } catch (e) { return null; }
  for (let k = 0; k < Math.min(6, T.pv.length); k++) { const m = mv(c, T.pv[k]); if (!m) break; if (k % 2 === 0 && m.captured) return { sq: m.to, piece: m.captured }; }
  if (T.mate) { const b = new Chess(T.nm); for (const row of b.board()) for (const p of row) if (p && p.type === 'k' && p.color === me) return { sq: p.square, piece: 'k' }; }
  return null;
}
// What his last move did for the threat (fenBefore: the position before it, the opponent to move; lastUci: that move). ->
//   { role: 'moved', piece, sq, target, tsq } the moved piece makes the threat by taking on tsq | { role: 'line', piece, sq } a line piece whose line passes
//   the moved piece's from-square | { role: 'guard', piece, sq } it took a piece that guarded the target | { role: 'old' } the threat worked before it | null
export function lastMoveRole(fenBefore, lastUci, T) {
  if (!lastUci || !T) return null;
  const me = T.nm.split(' ')[1] === 'w' ? 'b' : 'w', lf = lastUci.slice(0, 2), lt = lastUci.slice(2, 4), from = T.move.slice(0, 2), to = T.move.slice(2, 4);
  const nm = new Chess(T.nm), tp = nm.get(to), piece = nm.get(from);
  if (from === lt && tp && tp.color === me && piece) return { role: 'moved', piece: piece.type, sq: lt, target: tp.type, tsq: to };
  if (piece && 'brq'.includes(piece.type) && between(from, to).includes(lf)) return { role: 'line', piece: piece.type, sq: from };
  const tgt = targetOf(T, me);
  if (tgt && tgt.piece !== 'k') {
    try {
      const b = new Chess(fenBefore), cap = b.get(lt);
      if (cap && cap.color === me && attacksFrom(b, lt).includes(tgt.sq)) return { role: 'guard', piece: tgt.piece, sq: tgt.sq };
    } catch (e) { /* none */ }
  }
  const r = replayLine(fenBefore, T.pv, me);
  return r.n >= 1 && (r.loss >= 2 || r.mate) ? { role: 'old' } : null;
}
// Every fact the coach says about an item. -> { lastSan, threatSan, line (the threat line as SAN), type, typeFacts, role, amount, game: { mineSan, replySan } , tempt... }
export function thrFacts(g, it) {
  const fens = fensOf(g), me = g.color, ply = it.ply, out = { lastSan: g.san[ply - 1], mineSan: g.san[ply], replySan: g.san[ply + 1] || null, kind: it.kind };
  const T = threatAt(g, ply); if (!T) return out;
  out.nm = T.nm; out.threatSan = uciToSan(T.nm, T.move); out.line = pvToSan(T.nm, T.pv, 6); out.T = T;
  if (it.kind === 'none') {
    out.temptSan = uciToSan(T.nm, it.tempt); out.net = it.net; return out;
  }
  const after = g.ev && g.ev[ply + 1] && g.ev[ply + 1].l && g.ev[ply + 1].l[0];
  out.stands = !!g.uci[ply] && !!threatCarried(fens[ply], T, g.uci[ply], [g.uci[ply], ...((after && after.pv) || [])]);
  const n = T.loss;
  // what his threat wins, named by its pieces over the same 6 plies threatRules counts ("a rook", "a knight for a pawn": js/trade.js, as the
  // coach and drill A say it); "material" when the count of those plies holds no gain to name
  out.amount = wonWords(tradeOf(T.nm, T.pv, me, 6)) || 'material';
  const c = new Chess(T.nm), m = mv(c, T.move), check = !!m && /[+#]/.test(m.san);
  let type = null;
  if (T.mate) type = 'mate';
  else if (check && n >= 1) type = 'check';
  else if (m && /fork|double attack/.test(T.type)) {
    const tgts = [];
    for (const sq of attacksFrom(c, m.to)) { const p = c.get(sq); if (p && p.color === me && (p.type === 'k' || VAL[p.type] >= 3)) tgts.push({ sq, p: PIECE_NAME[p.type] }); }
    if (tgts.length >= 2) { type = 'fork'; out.p1 = tgts[0].p; out.s1 = tgts[0].sq; out.p2 = tgts[1].p; out.s2 = tgts[1].sq; }
  }
  if (!type && m && m.captured) { type = 'capture'; out.piece = PIECE_NAME[m.captured]; out.sq = m.to; }
  if (!type && m && !check && n >= 1) type = 'quiet';
  out.type = type || 'other';
  // a piece taken is said first: before the two pieces it then hits, and instead of "he wins" when that piece is all he wins
  if (m && m.captured && VAL[m.captured] >= 3 && (type === 'fork' || (type === 'check' && out.amount === `a ${PIECE_NAME[m.captured]}`))) { out.takes = PIECE_NAME[m.captured]; out.sq = m.to; }
  out.role = ply >= 1 ? lastMoveRole(fens[ply - 1], g.uci[ply - 1], T) : null;
  return out;
}

/* ---------- the day ---------- */
// At most 10 items a day: the due ones first, then new ones only in the room left, at most 4.
// due: items due now; poolNew: new items that exist; doneToday: items answered today; newToday: new items answered today. -> { due, new }
export const THR_DAY = 10, THR_NEW = 4, THR_PLAN = 6;   // THR_PLAN: how many Today's plan asks in a day (a session he starts himself: THR_DAY)
export function thrQueue({ due = 0, poolNew = 0, doneToday = 0, newToday = 0, day = THR_DAY }) {
  const room = Math.max(0, day - doneToday), d = Math.min(due, room);
  return { due: d, new: Math.max(0, Math.min(THR_NEW - newToday, room - d, poolNew)) };
}
// "Find his reply" leaves the plan (S.meta.refMig): each `ref` item moves to the owner of its moment by rules 2 to 5 of ownerOf, with its step, due,
// reps and lapses. Nothing is lost: an item whose game is gone is dropped (nothing can ask it again); one whose event is missing (a newer
// classification no longer makes it) or whose new id is already in the deck is kept as it is (the Train row "Find his reply" still asks it).
// deck: the deck items; gameOf(id) -> g; eventsOf(g) -> events. -> [{ from: ref item, act: 'move' | 'keep' | 'drop', to: new item (move), why }]
export function refMoves(deck, gameOf, eventsOf, deckHas = () => false, opts = {}) {
  const out = [];
  for (const d of deck) {
    if (d.kind !== 'ref') continue;
    const g = gameOf(d.gameId);
    if (!g) { out.push({ from: d, act: 'drop', why: 'no game' }); continue; }
    const e = (eventsOf(g) || []).find(x => x.ply === d.ply);
    if (!e) { out.push({ from: d, act: 'keep', why: 'no event' }); continue; }
    const k = ownerOf(g, e, deckHas, { ...opts, rule1: false }), id = DECK_IDS[k](g.id, d.ply);
    if (deckHas(id)) { out.push({ from: d, act: 'keep', why: 'in the deck: ' + id }); continue; }
    const to = { id, kind: k, gameId: g.id, ply: d.ply, due: d.due, step: d.step, reps: d.reps || 0, lapses: d.lapses || 0, ...(d.last ? { last: d.last } : {}) };
    out.push({ from: d, act: 'move', to });
  }
  return out;
}
