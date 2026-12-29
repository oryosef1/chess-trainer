// "This is one of your usual mistakes" in Play the coach (docs/specs/2026-12-29-coach-words.md). Pure (no DOM). The kinds, names and counts are
// js/stats.js's, the three spots are the ones Profile shows, and the classifier is the game review's (js/core.js classifyGame): nothing is counted
// or named here that Profile does not count and name. Hebrew: js/i18n-he-stats.js. Tests: tests/usual.test.mjs.
import { classifyGame, nullMoveFen, captureNet } from './core.js';
import { Chess } from '../lib/chess.js';
import * as SX from './stats.js';

export const MIN_GAMES = 10, MIN_TIMES = 5, WINDOW = 40;
// The kinds where the coach's quick searches give the name the game review gives, 95 times in 100 or more (tests/usual.test.mjs CT_USUAL_LIVE=1
// measures it again). On new games: hung 25 of 26, ignored 32 of 33 (one of them a smaller mistake, which the counts leave out: 31 of 33 without
// it), a miscounted trade 55 of 65: too few. Any other kind: nothing is said. Neither of these two names a better move.
export const SAID = ['hung', 'ignored'];
export const SPOILS = ['missed', 'punish']; // their names tell that there was a win: not while the retry is open

// a capture against him that already won material before he moved
const standing = fen => { const nm = nullMoveFen(fen); return !!nm && new Chess(nm).moves({ verbose: true }).some(m => m.captured && captureNet(nm, m.from + m.to + (m.promotion || '')) >= 2); };

// spots: the weak spots Profile shows (app.js focusSpots); games (newest first) and cls: the analyzed games. -> { n, times: { kind: times in the last n } }
export function usualKinds(spots, games, cls) {
  const last = games.slice(0, WINDOW), times = {};
  if (games.length >= MIN_GAMES) {
    const K = SX.kindCounts(last, cls);
    for (const s of spots.slice(0, 3)) if (SAID.includes(s.key) && K[s.key] >= MIN_TIMES) times[s.key] = K[s.key];
  }
  return { n: last.length, times };
}

// The kind of one move of his, by the review's classifier, from the searches the coach already made. mine: of `fen` (before the move), reply: of
// the position after it. -> 'hung' | 'ignored', or null: not a costly move, or it cannot be told well enough
export function coachKind({ color, fen, san, uci, mine, reply }) {
  if (!mine || !mine.l.length || !reply || !reply.l.length) return null;
  const after = { ...reply, b: reply.b || reply.l[0].pv[0] };
  const e = classifyGame({ startFen: fen, color, san: [san], uci: [uci], clk: [], tc: '0', ev: [mine, after] }).events[0];
  const kind = e ? SX.kindOf(e) : null;
  if (!SAID.includes(kind)) return null;
  // the review calls a loss to a threat that was already there an ignored threat, which a threat search finds and the coach may not have made
  return kind === 'hung' && standing(fen) ? null : kind;
}

// What one game has so far (kept with the unfinished game): at = { ply: kind } his mistakes of these kinds made in it, told = the kinds already said
export const gameState = kept => ({ at: { ...((kept && kept.at) || {}) }, told: [...((kept && kept.told) || [])] });
export const emptyState = st => !st.told.length && !Object.keys(st.at).length;
// A mistake of this kind at this ply: noted, also when he takes it back (he made it), once a ply. Whether the kind is a usual one is asked when
// it is said or shown: his weak spots may still be being counted
export function note(st, ply, kind) { if (kind && !(ply in st.at)) st.at[ply] = kind; }
// The sentence for it now, or null. Once a game per kind; open: the retry is open, and a kind that gives the better move away waits
export function sentence(st, kind, usual, { open = false } = {}) {
  if (!kind || !usual.times[kind] || st.told.includes(kind) || (open && SPOILS.includes(kind))) return null;
  st.told.push(kind);
  return `This is one of your usual mistakes: ${SX.nameOf(kind)}, ${usual.times[kind]} times in your last ${usual.n} games.`;
}
// The one row at the end of the game: the usual kind made most in it (a tie: the one made most in his games). -> { kind, text } | null
export function endRow(st, usual) {
  const n = {};
  for (const k of Object.values(st.at)) if (usual.times[k]) n[k] = (n[k] || 0) + 1;
  const kind = Object.keys(n).sort((a, b) => n[b] - n[a] || usual.times[b] - usual.times[a])[0];
  return kind ? { kind, text: `${SX.nameOf(kind)}: ${n[kind]} ${n[kind] === 1 ? 'time' : 'times'} in this game` } : null;
}
