// Opponent scout: fetch someone's recent games from Chess.com or Lichess and summarise what he plays.
// Pure data work; the page that shows it lives in app.js.
import { Chess } from '../lib/chess.js';
import { LIQ, headersFor } from './sites.js'; // one request to Lichess at a time, shared with the import and the sync (Lichess's rules)
import { fetchIdle, gamesText } from './neterr.js'; // (no request waits for ever)

const MAX_GAMES = 300, MAX_MONTHS = 12, PLIES = 24;

// moves from a PGN's movetext, without comments, variations, numbers or the result
export function pgnMoves(pgn) {
  const body = pgn.replace(/\r/g, '').split(/\n\n/).slice(1).join(' ') || pgn.replace(/\[[^\]]*\]/g, ' ');
  let t = body.replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ');
  while (/\([^()]*\)/.test(t)) t = t.replace(/\([^()]*\)/g, ' ');
  return t.replace(/\$\d+/g, ' ').split(/\s+/).filter(x => x && !/^\d+\.+$/.test(x) && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(x)).map(x => x.replace(/^\d+\.+/, '').replace(/[!?]+$/, '')).filter(Boolean);
}
const hdr = (pgn, k) => { const m = new RegExp('\\[' + k + ' "([^"]*)"\\]').exec(pgn); return m ? m[1] : ''; };

const ccJson = async r => JSON.parse(gamesText(await r.text(), 'chesscom')); // (a web page is said as one)
// one game: { color he played, score for him 1/0.5/0, san[], speed, end (seconds), oppElo, hisElo }
async function chessCom(user, onStep) {
  const u = user.toLowerCase();
  const r = await fetchIdle(`https://api.chess.com/pub/player/${encodeURIComponent(u)}/games/archives`);
  if (r.status === 404) throw Object.assign(new Error('No Chess.com player with that username'), { status: 404 });
  if (!r.ok) throw Object.assign(new Error('Chess.com answered ' + r.status), { status: r.status });
  const months = ((await ccJson(r)).archives || []).slice(-MAX_MONTHS).reverse();
  const out = []; let dead = 0; // dead: months in a row that brought no answer (after two, the rest are not waited for)
  for (let i = 0; i < months.length && out.length < MAX_GAMES && dead < 2; i++) {
    onStep && onStep(`Reading Chess.com, month ${i + 1} of ${months.length} (${out.length} games so far)…`);
    let games;
    try {
      const m = await fetchIdle(months[i]);
      if (!m.ok && m.status !== 404) throw Object.assign(new Error('Chess.com answered ' + m.status), { status: m.status });
      games = m.ok ? ((await ccJson(m)).games || []).reverse() : [];
      dead = 0;
    } catch (e) { out.failed = e; if (!e.status) dead++; continue; }
    for (const g of games) {
      if (g.rules !== 'chess' || !g.pgn || g.time_class === 'bullet') continue;
      const w = (g.white && g.white.username || '').toLowerCase() === u;
      const me = w ? g.white : g.black, opp = w ? g.black : g.white;
      const res = me.result === 'win' ? 1 : ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'].includes(me.result) ? 0.5 : 0;
      out.push({ color: w ? 'w' : 'b', score: res, san: pgnMoves(g.pgn).slice(0, PLIES * 2), speed: g.time_class, end: g.end_time || 0, hisElo: me.rating || 0, oppElo: opp.rating || 0, url: g.url });
      if (out.length >= MAX_GAMES) break;
    }
  }
  return out;
}
async function lichess(user, onStep) {
  onStep && onStep('Reading Lichess…');
  const text = await LIQ.run(`https://lichess.org/api/games/user/${encodeURIComponent(user)}?max=${MAX_GAMES}&perfType=blitz,rapid,classical,correspondence&moves=true&clocks=false&evals=false&opening=false`, { headers: headersFor() }, async r => {
    if (r.status === 404) throw Object.assign(new Error('No Lichess player with that username'), { status: 404 });
    if (!r.ok) throw Object.assign(new Error('Lichess answered ' + r.status), { status: r.status });
    return gamesText(await r.text(), 'lichess');
  });
  const u = user.toLowerCase(), out = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    let g; try { g = JSON.parse(line); } catch (e) { continue; }
    if (g.variant && g.variant !== 'standard') continue;
    const wu = g.players && g.players.white && g.players.white.user, bu = g.players && g.players.black && g.players.black.user;
    const w = !!(wu && (wu.id === u || (wu.name || '').toLowerCase() === u));
    if (!w && !(bu && (bu.id === u || (bu.name || '').toLowerCase() === u))) continue;
    const me = w ? g.players.white : g.players.black, opp = w ? g.players.black : g.players.white;
    const score = !g.winner ? (g.status === 'draw' || g.status === 'stalemate' ? 0.5 : 0.5) : (g.winner === 'white') === w ? 1 : 0;
    out.push({ color: w ? 'w' : 'b', score, san: (g.moves || '').split(' ').filter(Boolean).slice(0, PLIES * 2), speed: g.speed, end: Math.round((g.lastMoveAt || g.createdAt || 0) / 1000), hisElo: me.rating || 0, oppElo: opp.rating || 0, url: 'https://lichess.org/' + g.id });
  }
  onStep && onStep(`Read ${out.length} games from Lichess…`);
  return out;
}
export async function fetchGames(site, user, onStep) {
  const games = site === 'lichess' ? await lichess(user, onStep) : await chessCom(user, onStep);
  const out = games.filter(g => g.san.length >= 2);
  if (games.failed) { if (!out.length) throw games.failed; out.part = true; } // (not "no games": they could not be read; part: some months are missing)
  return out;
}

// position key, the same as the trees use (no en-passant square, so transpositions match)
export const posKey = c => c.fen().split(' ').slice(0, 3).join(' ');

// For every position he reached, how often he chose each move and how he scored with it.
// his.get(key) = Map(san -> { n, pts }) ; only positions where it was his turn.
// seen.get(key) = Map(san -> { n, pts }) ; positions where it was the other side's turn (what his opponents played).
export function analyze(games) {
  const his = new Map(), seen = new Map();
  const add = (map, k, san, score) => { const e = map.get(k) || new Map(); const x = e.get(san) || { n: 0, pts: 0 }; x.n++; x.pts += score; e.set(san, x); map.set(k, e); };
  for (const g of games) {
    const c = new Chess(); const mine = g.color === 'w' ? 0 : 1;
    for (let i = 0; i < Math.min(g.san.length, PLIES); i++) {
      const k = posKey(c);
      add(i % 2 === mine ? his : seen, k, g.san[i], g.score);
      try { c.move(g.san[i]); } catch (e) { break; }
    }
  }
  const asW = games.filter(g => g.color === 'w'), asB = games.filter(g => g.color === 'b');
  const pct = a => a.length ? Math.round(a.reduce((s, g) => s + g.score, 0) / a.length * 100) : null;
  // his weakest and best short lines (first 4 moves each side), with at least 3 games
  const lines = new Map();
  for (const g of games) {
    const key = g.color + '|' + g.san.slice(0, 8).join(' ');
    if (g.san.length < 8) continue;
    const e = lines.get(key) || { color: g.color, san: g.san.slice(0, 8), n: 0, pts: 0 }; e.n++; e.pts += g.score; lines.set(key, e);
  }
  const groups = [...lines.values()].filter(x => x.n >= 3);
  const ratings = games.map(g => g.hisElo).filter(Boolean);
  const speeds = {}; for (const g of games) speeds[g.speed] = (speeds[g.speed] || 0) + 1;
  return {
    his, seen, n: games.length, asW: asW.length, asB: asB.length, scoreW: pct(asW), scoreB: pct(asB),
    rating: ratings.length ? ratings[0] : null, last: games.reduce((m, g) => Math.max(m, g.end), 0), speeds,
    weak: groups.filter(x => x.pts / x.n <= 0.4).sort((a, b) => a.pts / a.n - b.pts / b.n || b.n - a.n).slice(0, 4),
  };
}
// his moves in a position, most played first: [{ san, n, pts, share }]
export function choices(A, c) {
  const e = A.his.get(posKey(c)); if (!e) return [];
  const tot = [...e.values()].reduce((s, x) => s + x.n, 0);
  return [...e.entries()].map(([san, x]) => ({ san, n: x.n, pts: x.pts, share: x.n / tot })).sort((a, b) => b.n - a.n);
}
