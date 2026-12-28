// Lichess puzzle subset (CC0): [id, fen, moves (uci, first is the opponent's), rating, themes]
import { slicer } from './idle.js';
import { fetchIdle, getJson } from './neterr.js';
let all = null, byTheme = null, loading = null;

export const THEME_NAMES = {
  fork: 'Forks', pin: 'Pins', skewer: 'Skewers', discoveredAttack: 'Discovered attacks', doubleCheck: 'Double checks',
  hangingPiece: 'Loose pieces', trappedPiece: 'Trapped pieces', deflection: 'Deflection', attraction: 'Decoys',
  capturingDefender: 'Removing the defender', interference: 'Interference', clearance: 'Clearance', xRayAttack: 'X-ray attacks',
  intermezzo: 'In-between moves', defensiveMove: 'Defending', quietMove: 'Quiet moves', sacrifice: 'Sacrifices',
  backRankMate: 'Back-rank mates', smotheredMate: 'Smothered mates', anastasiaMate: 'Anastasia mates', arabianMate: 'Arabian mates',
  hookMate: 'Hook mates', bodenMate: "Boden's mates", doubleBishopMate: 'Two-bishop mates', dovetailMate: 'Dovetail mates', mateIn1: 'Mate in 1', mateIn2: 'Mate in 2', mateIn3: 'Mate in 3', kingsideAttack: 'Kingside attacks',
  exposedKing: 'Exposed king', advancedPawn: 'Advanced pawns', promotion: 'Promotion', zugzwang: 'Zugzwang',
  pawnEndgame: 'Pawn endgames', rookEndgame: 'Rook endgames', queenEndgame: 'Queen endgames', bishopEndgame: 'Bishop endgames',
  knightEndgame: 'Knight endgames', queenRookEndgame: 'Queen and rook endgames', long: 'Long lines', veryLong: 'Very long lines',
};
// Which puzzle themes train each villain from the games.
export const VILLAIN_THEMES = {
  hung: ['hangingPiece', 'trappedPiece', 'capturingDefender'],
  miscount: ['capturingDefender', 'xRayAttack', 'pin', 'hangingPiece'],
  trade: ['advantage', 'capturingDefender'],
  ignored: ['defensiveMove', 'intermezzo', 'hangingPiece'],
  tactic: ['fork', 'pin', 'skewer', 'discoveredAttack', 'doubleCheck', 'backRankMate'],
  missed: ['hangingPiece', 'fork', 'pin', 'discoveredAttack', 'attraction', 'deflection'],
  punish: ['hangingPiece', 'fork', 'pin', 'discoveredAttack', 'attraction', 'deflection'], // his mistake, unpunished (js/stats.js FIX_KEY)
  slip: ['defensiveMove', 'quietMove', 'advancedPawn', 'promotion'],
  endgame: ['pawnEndgame', 'rookEndgame', 'queenEndgame', 'bishopEndgame', 'knightEndgame'],
};
export const DRILL_THEMES = ['fork', 'pin', 'skewer', 'discoveredAttack', 'hangingPiece', 'deflection', 'attraction', 'capturingDefender',
  'backRankMate', 'mateIn2', 'mateIn3', 'smotheredMate', 'defensiveMove', 'quietMove', 'intermezzo', 'trappedPiece',
  'pawnEndgame', 'rookEndgame'];

// load({ background: true }) (the app, once the first screen is up and the page is idle): the same set, read in slices (js/idle.js slicer: a row
// per line, about 25 ms a slice), so no task is long; a screen that asks for it meanwhile (load()) makes the rest go at once (urgent).
let urgent = false;
export function load(onProgress, { background = false } = {}) {
  if (!background) urgent = true;
  if (loading) return loading;
  const sl = background ? slicer(25) : null, pause = () => (urgent || !sl ? null : sl());
  loading = (async () => {
    const res = await fetchIdle('data/puzzles.json');
    if (res.ok === false) throw new Error(`puzzles.json answered ${res.status}`);
    let text = '';
    if (res.body && res.body.getReader) {
      const reader = res.body.getReader(), dec = new TextDecoder(); let got = 0;
      for (;;) { const { done, value } = await reader.read(); if (done) break; got += value.length; text += dec.decode(value, { stream: true }); if (onProgress) onProgress(got); }
      text += dec.decode();
    } else text = await res.text();
    let rows; try { rows = await rowsOf(text, pause); } catch (e) { rows = JSON.parse(text); }
    const list = [], idx = {};
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i], p = { id: r[0], fen: r[1], moves: r[2].split(' '), rating: r[3], themes: r[4].split(' ') };
      list.push(p); for (const t of p.themes) (idx[t] ||= []).push(p);
      if (i % 500 === 499) { const w = pause(); if (w) await w; }
    }
    all = list; byTheme = idx;
    return all;
  })();
  { const p = loading; p.catch(() => { if (loading === p) { loading = null; urgent = false; } }); } // a failed load is tried again by the next screen
  return loading;
}
// The rows of the file: one JSON.parse per line when it is written a row per line (data/puzzles.json is: "[", the rows, "]"), so the work can
// pause between rows; else (or a line that is not one row) the caller parses the whole text. The same rows either way.
async function rowsOf(text, pause) {
  if (!text.startsWith('[\n') || !/\n\]\s*$/.test(text)) return JSON.parse(text);
  const L = text.split('\n'), out = [];
  for (let i = 1; i < L.length; i++) {
    let s = L[i].trim(); if (!s || s === ']') continue;
    if (s.endsWith(',')) s = s.slice(0, -1);
    out.push(JSON.parse(s));
    if (i % 300 === 0) { const w = pause(); if (w) await w; }
  }
  return out;
}
// extra sets, loaded only for players who need them: easier (under 900) or harder (2300 and up)
const extras = {};
export function loadExtra(which) {
  if (extras[which]) return extras[which];
  extras[which] = (async () => {
    await load();
    const rows = await getJson(`data/puzzles-${which}.json`);
    const have = new Set(all.map(p => p.id));
    for (const r of rows) {
      if (have.has(r[0])) continue;
      const p = { id: r[0], fen: r[1], moves: r[2].split(' '), rating: r[3], themes: r[4].split(' ') };
      all.push(p); for (const t of p.themes) (byTheme[t] ||= []).push(p);
    }
    index = null;
  })().catch(e => { extras[which] = null; throw e; });
  return extras[which];
}
export const themeList = t => (byTheme && byTheme[t]) || [];
export const allPuzzles = () => all || [];   // the loaded set (main and extras), for pickers outside this file (drill A's puzzle items)
let index = null;
export const byId = id => { if (!all) return null; if (!index) index = new Map(all.map(p => [p.id, p])); return index.get(id); };

// Pick n puzzles having any of `themes`, near `target` rating, skipping ones in `seen`.
// short: lines of exactly two moves of his, with no zugzwang (a beginner's calculation).
export function pick({ themes = null, n = 10, target = 1500, spread = 150, seen = new Set(), long = false, short = false }) {
  const pool = themes ? [...new Set(themes.flatMap(t => byTheme[t] || []))] : all;
  for (let s = spread; s <= 800; s += 150) {
    const c = pool.filter(p => !seen.has(p.id) && Math.abs(p.rating - target) <= s &&
      (short ? p.moves.length === 4 && !p.themes.includes('zugzwang') : long ? (p.themes.includes('long') || p.themes.includes('veryLong')) : !p.themes.includes('veryLong')));
    if (c.length >= n || s >= 800) {
      for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; }
      return c.slice(0, n);
    }
  }
  return [];
}

// Elo-style update against the puzzle's rating; bigger steps while the rating is new.
export function rate(rating, games, puzzleRating, won) {
  const k = games < 30 ? 40 : 20;
  const exp = 1 / (1 + 10 ** ((puzzleRating - rating) / 400));
  return Math.round(rating + k * ((won ? 1 : 0) - exp));
}
export const themeWords = p => p.themes.filter(t => THEME_NAMES[t] && !['long', 'veryLong'].includes(t)).map(t => THEME_NAMES[t]);

// A theme lesson's puzzles (learning review 2026-12-17: they ran far below the solver's rating): from 100 under his puzzle rating
// to 150 over it, easy to hard. -> the n target ratings
export const LESSON_WINDOW = [-100, 150];
export function lessonTargets(rating, n = 8) {
  const lo = Math.max(900, rating + LESSON_WINDOW[0]), hi = Math.max(lo, rating + LESSON_WINDOW[1]);
  return Array.from({ length: n }, (_, k) => Math.round(lo + (hi - lo) * k / Math.max(1, n - 1)));
}
// n puzzles of a theme's `pool` for a lesson, one per target: a random unseen one within 40 of the target, else the closest unseen one
// inside the window, else the closest unseen one at all (a theme with nothing near his rating). No very long lines. Easy to hard.
export function pickLesson(pool, rating, n = 8, seen = new Set(), rnd = Math.random) {
  const ts = lessonTargets(rating, n), lo = ts[0], hi = ts[ts.length - 1], used = new Set(seen), out = [];
  const ok = p => !used.has(p.id) && !p.themes.includes('veryLong');
  for (const t of ts) {
    const near = pool.filter(p => ok(p) && Math.abs(p.rating - t) <= 40);
    let p = near.length ? near[Math.floor(rnd() * near.length)] : null;
    if (!p) { const inWin = pool.filter(q => ok(q) && q.rating >= lo && q.rating <= hi), any = inWin.length ? inWin : pool.filter(ok); p = any.sort((a, b) => Math.abs(a.rating - t) - Math.abs(b.rating - t))[0] || null; }
    if (p) { out.push(p); used.add(p.id); }
  }
  return out.sort((a, b) => a.rating - b.rating);
}
