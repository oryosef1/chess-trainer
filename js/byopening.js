// His games sorted by opening (docs/specs/2027-01-01-games-by-opening.md), pure: which opening a game belongs to, each opening's numbers, how
// he comes out of it, and the move where it usually goes wrong. No DOM, no app state; js/gamesui.js draws what js/app.js makes of it.
import { openingName } from './review.js';
import { fensOf, cpOf, winFor, uciToSan } from './core.js';
import { replayFens } from './replay.js';
import { posKey } from './cards.js';
import { fold } from './gamesearch.js';
import { Chess, DEFAULT_POSITION } from '../lib/chess.js';

export const FOLD_UNDER = 3;   // an opening with fewer games is folded under "Other openings"
export const SURE_N = 8;       // under this many games a percentage is grey, and no sentence is made of it
export const SAY_GAP = 15;     // percentage points between the best and the weakest opening, or nothing is said
export const OUT_PLY = 24;     // the position after move 12
export const OUT_MIN = 3;      // games that reach it, or nothing is said
export const SLIP_PLIES = 30;  // his first 15 moves

/* ---------- names ---------- */
// a name without the moves some sites put at its end ("... Defense...4.d4 cxd4", "... with 4 Nf3") and without punctuation
export const plainName = name => String(name || '').split(/\.\.\.|\s\d+\s*\.|,?\s+with\s/)[0].replace(/[:,]/g, ' ').replace(/\s+/g, ' ').trim();

// The name cut after its first Defense / Game / Opening / Attack / Gambit / System word (the weekly roast's group too, js/roast.js).
export function openingGroup(name) {
  const n = plainName(name);
  if (!n) return '';
  if (/^Ruy Lopez/.test(n)) return 'Ruy Lopez';
  const w = n.split(' '), i = w.findIndex(x => /^(Defen[cs]e|Game|Opening|Attack|Gambit|System)$/.test(x));
  return i < 0 ? n : w.slice(0, i + 1).join(' ');
}

// one name for one opening, whatever the site calls it (folded words; a variation named as an opening goes under its opening)
const ALIAS = [
  ['giuoco piano game', 'italian game giuoco piano'], ['alapin sicilian defense', 'sicilian defense alapin'], ['closed sicilian defense', 'sicilian defense closed'],
  ['kings pawn game', 'kings pawn opening'], ['queens pawn game', 'queens pawn opening'], ['bird opening', 'birds opening'], ['owen defense', 'owens defense'],
  ['russian game', 'petrovs defense'], ['nimzo larsen attack', 'nimzowitsch larsen attack'], ['petroffs defense', 'petrovs defense'],
];
const WORDS = { alekhines: 'Alekhine\'s', anderssens: 'Anderssen\'s', bishops: 'Bishop\'s', petrovs: 'Petrov\'s', queens: 'Queen\'s', kings: 'King\'s', owens: 'Owen\'s', birds: 'Bird\'s', damianos: 'Damiano\'s', larsens: 'Larsen\'s', grunfeld: 'Grünfeld', reti: 'Réti', kadas: 'Kádas', dory: 'Döry' };
const PAIRS = [[/\bCaro Kann\b/, 'Caro-Kann'], [/\bNimzo Indian\b/, 'Nimzo-Indian'], [/\bBogo Indian\b/, 'Bogo-Indian'], [/\bSemi Slav\b/, 'Semi-Slav'], [/\bBlackmar Diemer\b/, 'Blackmar-Diemer'],
  [/\bNeo Grünfeld\b/, 'Neo-Grünfeld'], [/\bNimzowitsch Larsen\b/, 'Nimzo-Larsen'], [/\bSmith Morra\b/, 'Smith-Morra'], [/\bAnti (?=[A-Z])/, 'Anti-'], [/\bRapport Jobava\b/, 'Rapport-Jobava'],
  [/\bRichter Veresov\b/, 'Richter-Veresov'], [/\bVan ?t Kruijs\b/i, 'Van \'t Kruijs'], [/\bSt George\b/, 'St. George']];
// folded words written properly
const proper = folded => PAIRS.reduce((s, [re, to]) => s.replace(re, to), folded.split(' ').filter(Boolean).map(w => WORDS[w] || w[0].toUpperCase() + w.slice(1)).join(' '));

const STOP = /^(Attack|Defense|Gambit|System|Countergambit|Game)$/;
// the variation in short: the words after the opening's name, to the end of its first name, four at most
function variationOf(rest) {
  const out = [];
  for (const w of rest) {
    if (w === 'Variation' || w === 'And') break;
    if (w === 'Line') { if (out[out.length - 1] === 'Main') out.push(w); break; }
    out.push(w);
    if (STOP.test(w) || (out.length === 4 && rest[4] !== 'Line')) break;
  }
  return out.join(' ');
}
const NONE = { key: 'none', slug: 'none', name: '', variation: '' };
const NAMES = new Map();
// a raw opening name -> { key (its group, for counting), slug (for the address), name (the group, written properly; '' when unknown), variation }
export function infoOfName(raw) {
  let x = NAMES.get(raw);
  if (x) return x;
  let f = fold(plainName(raw));
  const a = ALIAS.find(([from]) => f === from || f.startsWith(from + ' '));
  if (a) f = a[1] + f.slice(a[0].length);
  if (!f || /^(undefined|unknown)$/.test(f)) x = NONE;
  else {
    const full = proper(f), name = openingGroup(full), key = fold(name);
    x = { key, slug: key.replace(/[^a-z0-9]+/g, '_'), name, variation: variationOf(full.split(' ').slice(name.split(' ').length)) };
  }
  if (NAMES.size > 5000) NAMES.clear();
  NAMES.set(raw, x);
  return x;
}
// a game's opening, once per game (again when data/openings.json has come: a game with no name of its own is named from it)
const OF = new WeakMap();
export function infoOf(g, openings = null) {
  const had = OF.get(g);
  if (had && (had.named || had.openings === openings)) return had.info;
  const info = infoOfName(openingName(g, openings));
  OF.set(g, { info, openings, named: !!(g.eco || g.opening) });
  return info;
}
export const needsOpenings = games => games.some(g => !g.eco && !g.opening);

/* ---------- the numbers ---------- */
// n: every game; counted: those whose result counts; pct: the score of the counted ones (null when none)
export function tally(games, scoreOf, isVoid = () => false) {
  let w = 0, d = 0, l = 0;
  for (const g of games) {
    if (isVoid(g)) continue;
    const s = scoreOf(g);
    if (s === 1) w++; else if (s === 0) l++; else d++;
  }
  const counted = w + d + l;
  return { n: games.length, counted, w, d, l, pct: counted ? Math.round((w + d / 2) / counted * 100) : null };
}
const groupBy = (items, keyOf) => { const m = new Map(); for (const x of items) { const k = keyOf(x); const l = m.get(k); if (l) l.push(x); else m.set(k, [x]); } return m; };
const byPlayed = (a, b) => b.n - a.n || (b.pct ?? -1) - (a.pct ?? -1) || a.name.localeCompare(b.name);
// One row for each opening of each colour, most played first. Every game is in exactly one row.
// -> [{ color, key, slug, name, games, n, counted, w, d, l, pct }]
export function rowsOf(games, { openings = null, scoreOf, isVoid } = {}) {
  const by = groupBy(games, g => `${g.color}|${infoOf(g, openings).key}`);
  return [...by.values()].map(gs => { const i = infoOf(gs[0], openings); return { color: gs[0].color, key: i.key, slug: i.slug, name: i.name, games: gs, ...tally(gs, scoreOf, isVoid) }; }).sort(byPlayed);
}
// the rows shown and those folded under "Other openings": the rare ones and the games with no opening name. Nothing is folded when that
// would leave nothing to see.
export function splitRows(rows) {
  const rare = r => r.n < FOLD_UNDER || r.key === 'none';
  const shown = rows.filter(r => !rare(r)), other = rows.filter(rare);
  return shown.length ? { shown, other } : { shown: other, other: [] };
}
// the best and the weakest opening, only when the numbers carry it: -> { best, worst } or null
export function verdict(rows) {
  const sure = rows.filter(r => r.key !== 'none' && r.counted >= SURE_N);
  if (sure.length < 2) return null;
  const best = sure.reduce((a, b) => (b.pct > a.pct || (b.pct === a.pct && b.counted > a.counted) ? b : a));
  const worst = sure.reduce((a, b) => (b.pct < a.pct || (b.pct === a.pct && b.counted > a.counted) ? b : a));
  return best.pct - worst.pct >= SAY_GAP ? { best, worst } : null;
}
// the variations of one opening's games, most played first: [{ name ('' = none named), ...tally }]
export function variationsOf(games, { openings = null, scoreOf, isVoid } = {}) {
  return [...groupBy(games, g => infoOf(g, openings).variation)].map(([name, gs]) => ({ name, ...tally(gs, scoreOf, isVoid) }))
    .sort((a, b) => (!a.name - !b.name) || byPlayed(a, b));
}

/* ---------- out of the opening ---------- */
// the median evaluation after move 12 from his side, in centipawns (a mate counts as 10 pawns), over the games that reach it and have it
// stored: -> { cp, n } or null under OUT_MIN games
export function outOfOpening(games) {
  const v = [];
  for (const g of games) {
    const e = g.san.length >= OUT_PLY && g.ev && g.ev[OUT_PLY];
    if (!e || !e.l || !e.l.length) continue;
    v.push(Math.max(-1000, Math.min(1000, cpOf(e.l[0]))) * (g.color === 'w' ? 1 : -1));
  }
  if (v.length < OUT_MIN) return null;
  v.sort((a, b) => a - b);
  const m = v.length >> 1;
  return { cp: v.length % 2 ? v[m] : Math.round((v[m - 1] + v[m]) / 2), n: v.length };
}
export const OUT_STATES = ['losing', 'clearly worse', 'a bit worse', 'about equal', 'a bit better', 'clearly better', 'winning'];
export function outState(cp) {
  const a = Math.abs(cp), step = a < 35 ? 0 : a < 100 ? 1 : a < 250 ? 2 : 3;
  return OUT_STATES[3 + (cp < 0 ? -step : step)];
}
export const pawns = cp => { const t = (Math.abs(cp) / 100).toFixed(1); return +t === 0 ? '0.0' : (cp < 0 ? '−' : '+') + t; };

/* ---------- where it usually goes wrong ---------- */
const BAD = 'imx?'; // inaccuracy, mistake, miss, blunder in the stored label codes (js/roast.js compactLabels)
// the ply of his first such move in his first 15 moves, or -1. code: one letter per ply.
export function firstSlip(g, code) {
  const N = Math.min(SLIP_PLIES, g.san.length, code ? code.length : 0);
  const first = g.startFen && g.startFen.split(' ')[1] === 'b' ? 'b' : 'w';
  for (let p = g.color === first ? 0 : 1; p < N; p += 2) if (BAD.includes(code[p])) return p;
  return -1;
}
// the position before ply p (only the moves up to it are replayed)
function fenAt(g, p) {
  if (g._fens) return g._fens[p];
  const start = g.startFen ? new Chess(g.startFen).fen() : DEFAULT_POSITION;
  const f = Array.isArray(g.uci) && g.uci.length === g.san.length ? replayFens(start, g.uci.slice(0, p)) : null;
  return f ? f[p] : fensOf(g)[p];
}
const bestAt = (g, p) => { const e = g.ev && g.ev[p]; return (e && (e.b || (e.l && e.l[0] && e.l[0].pv && e.l[0].pv[0]))) || null; };
const lossAt = (g, p) => { const a = g.ev && g.ev[p], b = g.ev && g.ev[p + 1]; return a && a.l && a.l[0] && b && b.l && b.l[0] ? Math.max(0, winFor(a.l[0], g.color) - winFor(b.l[0], g.color)) : 0; };
const common = list => [...groupBy(list, x => x)].sort((a, b) => b[1].length - a[1].length)[0]?.[0] || null;

// Every first slip that came back in 2 or more games (the same position and the same move), the most frequent first; the first of them is
// "where it usually goes wrong". games: newest first; codeOf(g): the label codes.
// -> [{ count, hits: [{ g, p }] (newest first), game (the newest), ply, fen, uci, san, best, bestSan }]
export function repeatedSlips(games, codeOf) { const it = slipSteps(games, codeOf); for (;;) { const r = it.next(); if (r.done) return r.value; } }
// the same a game at a time, with pause() (js/idle.js slicer) between games, so a big account never holds the page
export async function repeatedSlipsAsync(games, codeOf, pause) { const it = slipSteps(games, codeOf); for (;;) { const r = it.next(); if (r.done) return r.value; await pause(); } }
export const usualSlip = (games, codeOf) => repeatedSlips(games, codeOf)[0] || null;
function* slipSteps(games, codeOf) {
  const by = new Map();
  for (const g of games) {
    const p = firstSlip(g, codeOf(g));
    if (p >= 0) {
      const fen = fenAt(g, p), key = `${posKey(fen)} ${g.uci[p]}`;
      (by.get(key) || by.set(key, []).get(key)).push({ g, p, fen });
    }
    yield;
  }
  const found = [];
  for (const hits of by.values()) {
    if (hits.length < 2) continue;
    const h = hits[0], uci = h.g.uci[h.p], best = common(hits.map(x => bestAt(x.g, x.p)).filter(u => u && u !== uci));
    if (!best) continue;
    found.push({ count: hits.length, hits: hits.map(({ g, p }) => ({ g, p })), game: h.g, ply: h.p, fen: h.fen, uci, san: h.g.san[h.p], best, bestSan: uciToSan(h.fen, best),
      loss: hits.reduce((a, x) => a + lossAt(x.g, x.p), 0) / hits.length });
  }
  // the most often; then the dearer one, the earlier one, the more recent one
  return found.sort((a, b) => b.count - a.count || b.loss - a.loss || a.ply - b.ply || b.game.end - a.game.end);
}
