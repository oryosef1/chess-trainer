// The second half of the "Count the swap" check. The count looks at one square; the question is asked about the whole board. So every row of
// data/swaps.json and data/easy-swap.json must also pass this, on stored native Stockfish results (tools/swap_engine.json, 1M nodes):
//   no forced mate, before the capture or after it; the material the engine's line ends with is the one the count says (a threat elsewhere,
//   a hanging queen or a discovered check changes it); "wins" and "even" are about the best move; "loses" is really worse than not taking.
// Every recapture the count plays must be playable too: none may be 1.5 pawns or more worse than that side's best move (unless the best
// move only puts the same capture off).
// tools/swap_filter.mjs and tools/make_easy.mjs use it; tests/swap-engine.test.mjs holds every row of the two files to it.
import { readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Chess } from '../lib/chess.js';
import { swapOf } from '../js/see.js';

export const NODES = 1000000;
export const STORE = new URL('./swap_engine.json', import.meta.url);
export const key = (fen, uci) => `${fen} ${uci}`;
export const loadStore = () => (existsSync(STORE) ? JSON.parse(readFileSync(STORE, 'utf8')) : {});
// (two makers may run at once: what the other has added stays. `keep` drops every entry of no row)
export function saveStore(s, keep = null) {
  const all = { ...loadStore(), ...s }, tmp = fileURLToPath(STORE) + `.${process.pid}`;
  writeFileSync(tmp, '{\n' + Object.keys(all).filter(k => !keep || keep.has(k)).sort().map(k => `${JSON.stringify(k)}:${JSON.stringify(all[k])}`).join(',\n') + '\n}\n');
  renameSync(tmp, STORE);
}

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const move = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
const material = (c, side) => c.board().flat().reduce((a, p) => a + (p ? (p.color === side ? 1 : -1) * VALUE[p.type] : 0), 0);

// The final lines of one search: -> [[move, 'c'|'m', value for the side to move, pv]]
export function finalLines(infos) {
  const by = new Map();
  for (const l of infos) {
    const m = / score (cp|mate) (-?\d+)/.exec(l), k = +(/ multipv (\d+)/.exec(l)?.[1] || 1), pv = l.split(' pv ')[1];
    if (m && pv && !/ (lowerbound|upperbound) /.test(l)) { const p = pv.split(' '); by.set(k, [p[0], m[1] === 'mate' ? 'm' : 'c', +m[2], p.slice(0, 14)]); }
  }
  return [...by.keys()].sort((a, b) => a - b).map(k => by.get(k));
}
// the captures of the count after the first one, as far as the count plays them (a side may stop): -> [{ fen before it, uci }]
export function recaptures(fen, uci) {
  const S = swapOf(fen, uci); if (!S) return [];
  const c = new Chess(fen), out = [];
  move(c, uci);
  for (const s of S.seq.slice(1, S.stopAt)) { out.push({ fen: c.fen(), uci: s.from + s.to }); move(c, s.from + s.to); }
  return out;
}
const value = (t, v) => (t === 'm' ? (v > 0 ? 10000 : -10000) : v);
// per recapture [t, v, pv of the best move, value of the capture], both values for the side that takes back
export async function recaptureFacts(engine, fen, uci, nodes = NODES) {
  const out = [];
  for (const r of recaptures(fen, uci)) {
    const [, t, v, pv] = finalLines((await engine.go(r.fen, nodes, 1, { fresh: true })).infos)[0];
    let cap = value(t, v);
    if (pv[0] !== r.uci) {
      const c = new Chess(r.fen); move(c, r.uci);
      if (c.isGameOver()) cap = c.isCheckmate() ? 10000 : 0;
      else { const [, t2, v2] = finalLines((await engine.go(c.fen(), nodes, 1, { fresh: true })).infos)[0]; cap = -value(t2, v2); }
    }
    out.push([t, v, pv.slice(0, 6), cap]);
  }
  return out;
}
// the best move only puts the capture off: it takes nothing itself, and the same capture follows within its next two moves
export function onlyDelays(fen, uci, pv) {
  const c = new Chess(fen);
  for (let i = 0; i < Math.min(5, pv.length); i++) {
    if (i && !(i % 2) && pv[i] === uci && c.get(uci.slice(2, 4))) return true;
    let m; try { m = move(c, pv[i]); } catch (e) { return false; }
    if (!i && m.captured) return false;
  }
  return false;
}
export function recaptureFault(fen, uci, r) {
  for (const [k, x] of recaptures(fen, uci).entries()) {
    if (!r?.[k]) return 'no engine result for a recapture';
    const [t, v, pv, cap] = r[k];
    if (value(t, v) - cap >= 150 && !onlyDelays(x.fen, x.uci, pv)) return `the recapture ${x.uci} is not playable (${pv[0]} is much better)`;
  }
  return null;
}
// -> { b: the two best moves before [[move, t, v]], a: [t, v, pv] after the capture, r: recaptureFacts }, b and a for the one who takes; null when the capture ends the game
export async function engineFacts(engine, fen, uci, nodes = NODES) {
  const c = new Chess(fen); move(c, uci);
  if (c.isGameOver()) return null;
  const before = finalLines((await engine.go(fen, nodes, 2, { fresh: true })).infos);
  const [, t, v, pv] = finalLines((await engine.go(c.fen(), nodes, 1, { fresh: true })).infos)[0];
  return { b: before.map(l => l.slice(0, 3)), a: [t, -v, pv], r: await recaptureFacts(engine, fen, uci, nodes) };
}

export const winPct = cp => 100 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, cp))));

// The material the taker is ahead or behind, against before the capture, once the engine's line has calmed down (no capture, check or
// promotion in the next three plies).
export function lineMaterial(fen, uci, pv) {
  const c = new Chess(fen), side = c.turn(), start = material(c, side);
  move(c, uci);
  const plies = [];
  { const d = new Chess(c.fen()); for (const u of pv) { let m; try { m = move(d, u); } catch (e) { break; } plies.push({ u, loud: !!(m.captured || m.promotion || /[+#]/.test(m.san)) }); } }
  for (let i = 0; i < plies.length && i < 12; i++) {
    if (!c.inCheck() && !plies.slice(i, i + 3).some(p => p.loud)) break;
    move(c, plies[i].u);
  }
  return material(c, side) - start;
}

// why the row may not be asked, or null. `net`: what the count on the square says.
export function swapFault(fen, uci, net, f) {
  if (!f) return 'no engine result';
  return boardFault(uci, net, f, fen) || recaptureFault(fen, uci, f.r);
}
function boardFault(uci, net, f, fen) {
  const [bm, bt, bv] = f.b[0], [at, av, pv] = f.a;
  if (bt === 'm') return bv > 0 ? 'there is a mate instead' : 'the taker is mated anyway';
  if (at === 'm') return av > 0 ? 'mates after the capture' : 'is mated after the capture';
  const cap = winPct(av), mat = lineMaterial(fen, uci, pv);
  if (net > 0 ? mat < 1 || Math.abs(mat - net) >= 2 : net < 0 ? mat > -1 || Math.abs(mat - net) >= 2 : mat !== 0) return `material ${mat} in the engine line, the count says ${net}`;
  if (net >= 0) {
    if (winPct(bv) - cap > 5) return `the capture is not good (${bm} is much better)`;
    if (net > 0 && cap < 35) return 'wins, but the taker stands clearly worse';
    return null;
  }
  const other = bm === uci ? f.b[1] : f.b[0];
  if (!other) return 'no other move';
  const [om, ot, ov] = other, alt = ot === 'm' ? (ov > 0 ? 100 : 0) : winPct(ov);
  if (alt - cap < (net <= -2 ? 10 : 6)) return `"loses", but taking is about as good as ${om}`;
  // his best reply is somewhere else and costs far more than the count says: what happens is not the count
  if (pv[0].slice(2, 4) !== uci.slice(2, 4) && ot === 'c' && ov - av > (2 - net) * 100) return 'his best reply is elsewhere and does much more than the count';
  return null;
}

// the row's stored facts, searched when missing (the caller saves the store)
export async function checked(store, engine, fen, uci, net, nodes = NODES) {
  const k = key(fen, uci);
  if (!(k in store)) store[k] = await engineFacts(engine, fen, uci, nodes);
  else if (store[k] && !store[k].r) store[k].r = await recaptureFacts(engine, fen, uci, nodes);
  return swapFault(fen, uci, net, store[k]);
}
