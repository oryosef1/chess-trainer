// The engine's check of one position for the opening fixer (docs/specs/2027-01-02-opening-fixer.md): the three best moves, each move he
// played and each move of his lines, all from this same position to the same depth; and where he has no line, a short one to learn, against
// the replies his opponents played. The engine is handed in: search(fen, { multipv, only }) -> { l: [{ t, v, pv, dp }] } in White's view.
import { cpOf } from './core.js';
import { Chess } from '../lib/chess.js';
import { posKey } from './cards.js';
import { MIN_DEPTH, checkOf, faultOf, posHash } from './openfix.js';

export const DEPTH = 18, CAP = 400;
export const MY_MOVES = 3; // a learned line: the move, and two more of his

const toMove = (chess, uci) => { try { return chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); } catch (e) { return null; } };
const uciOf = m => m.from + m.to + (m.promotion || '');

// the move his opponents most often played after `mine` (a uci of his) in position x; null when none of the games went on
const replyTo = (x, mine) => {
  const n = new Map(); for (const v of (x ? x.visits : [])) if (v.uci === mine && v.next) n.set(v.next, (n.get(v.next) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0] || null;
};

// the line to learn from position x, its first move `first`: [first, reply, answer, reply, answer] in uci, or null
export async function buildLine(x, first, { search, positions }) {
  const c = new Chess(x.fen), out = [first];
  if (!toMove(c, first)) return null;
  let here = x, mine = first;
  for (let i = 1; i < MY_MOVES && !c.isGameOver(); i++) {
    let reply = replyTo(here, mine);
    if (!reply) { const r = await search(c.fen(), { multipv: 1 }); reply = r.l[0]?.pv?.[0]; if (!r.l.length) return null; }
    const m = reply && toMove(c, reply);
    if (!m) break;
    if (c.isGameOver()) break;
    const r = await search(c.fen(), { multipv: 1 });
    if (!r.l.length) return null;
    const answer = r.l[0].pv[0], at = posKey(c);
    if (!answer || !toMove(c, answer)) break;
    out.push(uciOf(m), answer);
    here = positions && positions.get(at); mine = answer;
  }
  return out;
}

// candidate c (js/openfix.js candidates) -> the position's record with what was missing added, or null (no answer, or too shallow)
export async function checkPosition(c, { book, search, checks, positions, now = Date.now() }) {
  const had = checkOf(checks, c.pos), x = c.x, sign = c.color === 'w' ? 1 : -1;
  const rec = had ? { ...had, w: { ...had.w } } : { d: 99, b: null, w: {} };
  const take = line => { rec.w[line.pv[0]] = cpOf(line) * sign; rec.d = Math.min(rec.d, line.dp ?? 0); };
  if (!had) {
    const r = await search(c.fen, { multipv: 3 });
    if (!r.l.length || !r.l[0].pv?.[0]) return null;
    rec.b = r.l[0].pv[0];
    for (const line of r.l) if (line.pv?.[0]) take(line);
    // (the second and third line are often a depth or two short of the first; the first says how deep this was)
    rec.d = r.l[0].dp ?? 0;
    if (rec.d < MIN_DEPTH) return null;
  }
  for (const uci of c.moves) {
    if (rec.w[uci] !== undefined) continue;
    const r = await search(c.fen, { only: [uci], multipv: 1 });
    if (!r.l.length) return null;
    take({ ...r.l[0], pv: [uci] });
  }
  if (rec.d < MIN_DEPTH) return null;
  rec.at = now;
  // a line to learn, when this is a fault with no line of his
  const f = faultOf(x, { book, checks: { [posHash(c.pos)]: rec }, now });
  if (f && f.kind === 'b' && !(rec.ln && rec.ln.split(' ')[0] === f.right.uci)) {
    const line = await buildLine(x, f.right.uci, { search, positions });
    if (!line) return null;
    rec.ln = line.join(' ');
  }
  return rec;
}

// the newest `CAP` records are kept
export function capChecks(checks, cap = CAP) {
  const e = Object.entries(checks);
  return e.length <= cap ? checks : Object.fromEntries(e.sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).slice(0, cap));
}
