// Lichess puzzle subset (CC0): [id, fen, moves (uci, first is the opponent's), rating, themes]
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
  slip: ['defensiveMove', 'quietMove', 'advancedPawn', 'promotion'],
  endgame: ['pawnEndgame', 'rookEndgame', 'queenEndgame', 'bishopEndgame', 'knightEndgame'],
};
export const DRILL_THEMES = ['fork', 'pin', 'skewer', 'discoveredAttack', 'hangingPiece', 'deflection', 'attraction', 'capturingDefender',
  'backRankMate', 'mateIn2', 'mateIn3', 'smotheredMate', 'defensiveMove', 'quietMove', 'intermezzo', 'trappedPiece',
  'pawnEndgame', 'rookEndgame'];

export function load(onProgress) {
  if (loading) return loading;
  loading = (async () => {
    const res = await fetch('data/puzzles.json');
    let text = '';
    if (res.body && res.body.getReader) {
      const reader = res.body.getReader(), dec = new TextDecoder(); let got = 0;
      for (;;) { const { done, value } = await reader.read(); if (done) break; got += value.length; text += dec.decode(value, { stream: true }); if (onProgress) onProgress(got); }
      text += dec.decode();
    } else text = await res.text();
    all = JSON.parse(text).map(r => ({ id: r[0], fen: r[1], moves: r[2].split(' '), rating: r[3], themes: r[4].split(' ') }));
    byTheme = {};
    for (const p of all) for (const t of p.themes) (byTheme[t] ||= []).push(p);
    return all;
  })();
  return loading;
}
// extra sets, loaded only for players who need them: easier (under 900) or harder (2300 and up)
const extras = {};
export function loadExtra(which) {
  if (extras[which]) return extras[which];
  extras[which] = (async () => {
    await load();
    const rows = await (await fetch(`data/puzzles-${which}.json`)).json();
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
let index = null;
export const byId = id => { if (!all) return null; if (!index) index = new Map(all.map(p => [p.id, p])); return index.get(id); };

// Pick n puzzles having any of `themes`, near `target` rating, skipping ones in `seen`.
export function pick({ themes = null, n = 10, target = 1500, spread = 150, seen = new Set(), long = false }) {
  const pool = themes ? [...new Set(themes.flatMap(t => byTheme[t] || []))] : all;
  for (let s = spread; s <= 800; s += 150) {
    const c = pool.filter(p => !seen.has(p.id) && Math.abs(p.rating - target) <= s &&
      (long ? (p.themes.includes('long') || p.themes.includes('veryLong')) : !p.themes.includes('veryLong')));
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
