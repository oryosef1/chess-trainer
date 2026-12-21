// Play a person (docs/specs/2026-12-21-play-a-person.md): a bot that plays like one real player, built from that player's own games. Pure: no DOM,
// no store, no network. Plain data in, plain data out (tests/persbot.test.mjs).
//   buildProfile(games, opts)  -> a small JSON profile: his opening book as each colour, his strength by time control, his style numbers and his main lines
//   makeBot(profile, color)    -> .pick(fen) is a move of his book (sampled by how often he played it) or null once he is out of it, for good
//   adjustProbs / tempFor      -> out of book: Maia's move probabilities nudged lightly by his style numbers, the temperature by his blunder rate
//   repertoire(profile, color) -> his main lines with the share of his games and his score in them (the "His repertoire" screen)
// A game (his) is { color ('w' | 'b', his), score (1 / 0.5 / 0), san[], speed, hisElo, end (s), blunders?, acc? }. fromSeed and fromMine make that from
// the app's own game records, js/scout.js already gives it for a Chess.com username.
import { Chess } from '../lib/chess.js';

export const V = 1;              // the profile's version: a profile of another version is built again
export const BOOK_MIN = 2;       // a position goes into his book once he has been there this many times
export const BOOK_PLY = 40;      // ...up to move 20 (plies counted from the start)
export const STYLE_PLY = 48;     // his style is read from the first 24 moves of his games
export const LINE_GROUP = 8;     // a main line starts as the first 8 plies his games share...
export const LINE_PLY = 16;      // ...and is told as far as all of them go on together, to this ply
export const MAIN_LINES = 8;
export const MIN_SPEED = 3;      // games at a time control before it can be chosen
export const MAIA = [1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900];
export const maiaLevel = elo => MAIA.reduce((b, l) => (Math.abs(l - elo) < Math.abs(b - elo) ? l : b), MAIA[4]);
export const SPEEDS = ['rapid', 'blitz', 'classical', 'daily'];

/* ---------- positions ---------- */
// a 53-bit string hash (the opening explorer's, js/explorer.js: copied here so this file stays out of that module's lazy load)
function cyrb53(str, seed = 0) {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) { const ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}
// the position without the move counters (and without the en-passant square, so a transposition is the same position); the book holds its hash
export const keyOf = fen => String(fen).split(' ').slice(0, 3).join(' ');
export const hashOf = fen => cyrb53(keyOf(fen)).toString(36);
const plyOf = fen => { const f = String(fen).split(' '); return ((parseInt(f[5], 10) || 1) - 1) * 2 + (f[1] === 'b' ? 1 : 0); };

/* ---------- his games, from the app's records ---------- */
const DRAWS = new Set(['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient']);
export const scoreOfResult = r => (r === 'win' ? 1 : DRAWS.has(r) ? 0.5 : 0);
// Chess.com's classes: under 3 minutes bullet, under 10 blitz (base + 40 s per increment second, as Chess.com counts), the rest rapid
export function speedOfTc(tc) {
  const s = String(tc || ''); if (s.includes('/')) return 'daily';
  const [b, i] = s.split('+').map(Number); if (!(b > 0)) return 'rapid';
  const t = b + 40 * (i || 0);
  return t < 180 ? 'bullet' : t < 600 ? 'blitz' : 'rapid';
}
// a game of a seed file or of the player's own list ({ color, result, tc, san, myElo, oppElo, end, lab?, acc? })
export const fromRecord = g => ({ color: g.color, score: scoreOfResult(g.result), san: g.san || [], speed: speedOfTc(g.tc), hisElo: g.myElo || 0, oppElo: g.oppElo || 0, end: +g.end || 0,
  ...(g.lab && typeof g.lab.blunders === 'number' ? { blunders: g.lab.blunders } : {}), ...(typeof g.acc === 'number' ? { acc: g.acc } : {}) });

/* ---------- the profile ---------- */
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 99 };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const tickOf = tick => (tick ? tick : () => null);

// -> { v, kind, user, name, source, built, n, games: { w, b }, score: { w, b }, speeds: { rapid: { n, rating }, ... }, speed, rating, level,
//      book: { w: { <hash>: [visits, [[san, n, pts], ...]] }, b }, lines: { w: { heads, lines }, b }, style }
// opts: kind ('bini' | 'me' | 'cc'), user (the name shown, never translated), source, speed (a chosen time control), now, tick (an async pause between slices of games)
export async function buildProfile(games, { kind = 'cc', user = '', source = '', speed = null, now = Date.now(), tick = null } = {}) {
  const pause = tickOf(tick);
  const rows = games.filter(g => g && (g.color === 'w' || g.color === 'b') && Array.isArray(g.san) && g.san.length >= 2);
  const book = { w: new Map(), b: new Map() };
  const st = { moves: 0, caps: 0, checks: 0, sacs: 0, storms: 0, short: 0, long: 0, none: 0, castleGames: 0, qGames: 0, qOff: 0, blunders: 0, bMoves: 0, bGames: 0, acc: 0, accN: 0 };
  let k = 0;
  for (const g of rows) {
    if (++k % 30 === 0) await pause();
    const c = new Chess(), me = g.color, opp = me === 'w' ? 'b' : 'w', top = Math.max(BOOK_PLY, STYLE_PLY);
    let castled = null; const mineBook = book[me];
    for (let i = 0; i < Math.min(g.san.length, top); i++) {
      const mine = c.turn() === me;
      let key = null;
      if (mine && i < BOOK_PLY) { key = hashOf(c.fen()); }
      let m; try { m = c.move(g.san[i]); } catch (e) { break; }
      if (key) {
        const e = mineBook.get(key) || mineBook.set(key, { n: 0, mv: new Map() }).get(key);
        e.n++; const x = e.mv.get(m.san) || e.mv.set(m.san, [0, 0]).get(m.san); x[0]++; x[1] += g.score;
      }
      if (mine && i < STYLE_PLY) {
        st.moves++;
        if (m.captured) st.caps++;
        if (/[+#]$/.test(m.san)) st.checks++;
        if (m.piece === 'p' && 'abgh'.includes(m.to[0]) && (me === 'w' ? +m.to[1] >= 5 : +m.to[1] <= 4)) st.storms++;
        if (m.piece !== 'p' && m.piece !== 'k') {
          const lesser = c.attackers(m.to, opp).some(sq => VAL[c.get(sq).type] < VAL[m.piece]);
          if (lesser && (m.captured ? VAL[m.captured] : 0) < VAL[m.piece]) st.sacs++;
        }
        if (castled === null && /^O-O/.test(m.san)) castled = m.san.startsWith('O-O-O') ? 'long' : 'short';
      }
      if (i === 39) { st.qGames++; if (!c.board().flat().some(p => p && p.type === 'q')) st.qOff++; }
    }
    if (g.san.length >= 30) { st.castleGames++; if (castled === 'short') st.short++; else if (castled === 'long') st.long++; else st.none++; }
    if (typeof g.blunders === 'number') { st.bGames++; st.blunders += g.blunders; st.bMoves += Math.ceil(g.san.length / 2); }
    if (typeof g.acc === 'number') { st.acc += g.acc; st.accN++; }
  }
  // his book: only the positions he reached twice or more
  const out = { w: {}, b: {} };
  for (const c of ['w', 'b']) for (const [key, e] of book[c]) {
    if (e.n < BOOK_MIN) continue;
    out[c][key] = [e.n, [...e.mv].map(([san, [n, pts]]) => [san, n, pts]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))];
  }
  // strength: the latest rating of each time control
  const speeds = {};
  for (const g of rows) {
    const s = g.speed || 'rapid', e = speeds[s] || (speeds[s] = { n: 0, rating: 0, at: -1 });
    e.n++; if (g.hisElo && (g.end || 0) >= e.at) { e.rating = g.hisElo; e.at = g.end || 0; }
  }
  for (const e of Object.values(speeds)) delete e.at;
  const prof = {
    v: V, kind, user, name: user, source, built: now, n: rows.length,
    games: { w: rows.filter(g => g.color === 'w').length, b: rows.filter(g => g.color === 'b').length },
    score: { w: pct(rows, 'w'), b: pct(rows, 'b') },
    speeds, speed: null, rating: 0, level: 1500,
    book: out, lines: { w: linesOf(rows, 'w'), b: linesOf(rows, 'b') },
    style: styleOf(st),
  };
  setSpeed(prof, speed);
  return prof;
}
const pct = (rows, c) => { const a = rows.filter(g => g.color === c); return a.length ? Math.round(a.reduce((s, g) => s + g.score, 0) / a.length * 100) : null; };

// the time controls he can be played at (some games each), the most played first
export const speedChoices = p => Object.entries(p.speeds).filter(([, e]) => e.n >= MIN_SPEED && e.rating).sort((a, b) => b[1].n - a[1].n).map(([s]) => s);
// choose the time control: his rating there picks the Maia level (the nearest of the nets). A time control he has too few games in is not taken.
export function setSpeed(p, speed) {
  const ok = speedChoices(p), all = Object.entries(p.speeds).filter(([, e]) => e.rating).sort((a, b) => b[1].n - a[1].n).map(([s]) => s);
  const s = speed && p.speeds[speed] && p.speeds[speed].rating ? speed : ok[0] || all[0] || null;
  p.speed = s; p.rating = s ? p.speeds[s].rating : 0; p.level = maiaLevel(p.rating || 1500);
  return p;
}

// style numbers, each 0..1 with 0.5 for a typical club player: trade (queens off by move 20, captures per move), aggression (checks, pieces left en prise to a
// lesser piece, wing pawn pushes), castling shares, and his blunder rate and accuracy where his games were analysed (null when they were not)
function styleOf(s) {
  const per = x => (s.moves ? x / s.moves : 0), ratio = (x, typ) => clamp(x / (2 * typ));
  const castle = s.castleGames ? { short: s.short / s.castleGames, long: s.long / s.castleGames, none: s.none / s.castleGames } : null;
  const queenOff = s.qGames ? s.qOff / s.qGames : null;
  return {
    castle,
    trade: s.moves ? +((queenOff == null ? 0.5 : queenOff) * 0.5 + ratio(per(s.caps), 0.17) * 0.5).toFixed(3) : 0.5,
    aggr: s.moves ? +(ratio(per(s.checks), 0.07) * 0.35 + ratio(per(s.sacs), 0.02) * 0.3 + ratio(per(s.storms), 0.05) * 0.35).toFixed(3) : 0.5,
    blunder: s.bMoves >= 100 ? +(s.blunders / s.bMoves).toFixed(4) : null,
    acc: s.accN >= 5 ? +(s.acc / s.accN).toFixed(1) : null,
    analysed: s.bGames,
  };
}

/* ---------- his main lines ---------- */
// the first moves (as White) or his answers to White's first move (as Black), then the lines: games grouped by their first 8 plies, told as far as they all agree
function linesOf(rows, color) {
  const mine = rows.filter(g => g.color === color), n = mine.length;
  if (!n) return { heads: [], lines: [] };
  const group = (len, keep) => {
    const m = new Map();
    for (const g of mine) { if (g.san.length < len) continue; const key = g.san.slice(0, len).join(' '); (m.get(key) || m.set(key, []).get(key)).push(g); }
    return [...m.values()].filter(keep).sort((a, b) => b.length - a.length || (a[0].san.join(' ') < b[0].san.join(' ') ? -1 : 1));
  };
  const row = (gs, sans) => ({ san: sans, n: gs.length, pct: Math.round(gs.length / n * 100), score: Math.round(gs.reduce((s, g) => s + g.score, 0) / gs.length * 100) });
  const heads = group(color === 'w' ? 1 : 2, gs => gs.length >= 2 || n < 6).slice(0, 6).map(gs => row(gs, gs[0].san.slice(0, color === 'w' ? 1 : 2)));
  // games are grouped by the position they reach (a transposition is the same line), told by the move order most of them played
  const byPos = (len, keep) => {
    const m = new Map();
    for (const g of mine) { if (g.san.length < len) continue; const c = new Chess(); try { for (let i = 0; i < len; i++) c.move(g.san[i]); } catch (e) { continue; } const key = hashOf(c.fen()); (m.get(key) || m.set(key, []).get(key)).push(g); }
    return [...m.values()].filter(keep).sort((a, b) => b.length - a.length || (a[0].san.join(' ') < b[0].san.join(' ') ? -1 : 1));
  };
  const common = (gs, len) => { const t = new Map(); for (const g of gs) { const k = g.san.slice(0, len).join(' '); t.set(k, (t.get(k) || 0) + 1); } return [...t].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0].split(' '); };
  let L0 = LINE_GROUP, groups = byPos(L0, gs => gs.length >= BOOK_MIN);
  if (!groups.length) { L0 = 4; groups = byPos(L0, gs => gs.length >= 1).slice(0, 3); }
  const lines = groups.slice(0, MAIN_LINES).map(gs => {
    const base = common(gs, L0); let len = L0;
    while (len < LINE_PLY && gs.every(g => g.san.length > len && g.san[len] === gs[0].san[len])) len++;
    return row(gs, [...base, ...gs[0].san.slice(L0, len)]);
  });
  return { heads, lines };
}
export const repertoire = (p, color) => (p.lines && p.lines[color]) || { heads: [], lines: [] };

/* ---------- his book while playing ---------- */
// his moves at a position: [{ san, n, pts, share }], the most played first; [] when it is not in his book
export function bookMoves(p, color, fen) {
  const e = p.book[color] && p.book[color][hashOf(fen)]; if (!e) return [];
  const tot = e[1].reduce((s, m) => s + m[1], 0);
  return e[1].map(([san, n, pts]) => ({ san, n, pts, share: n / tot }));
}
export const inBook = (p, color, fen) => bookMoves(p, color, fen).length > 0;
// one move sampled by how often he played it
export function sampleBook(list, rng = Math.random) {
  if (!list.length) return null;
  let r = rng() * list.reduce((s, m) => s + m.n, 0);
  for (const m of list) { r -= m.n; if (r < 0) return m; }
  return list[list.length - 1];
}
// The bot of one game. pick(fen) is a book move { san, share, n } while his book has the position, else null and from then on always null: once he has
// left his book he does not come back to it through a transposition (the screen said he left it). left tells it; ply is where it happened.
export function makeBot(p, color, rng = Math.random) {
  const bot = {
    left: false, ply: null, moves: 0,
    pick(fen) {
      if (bot.left) return null;
      const m = plyOf(fen) < BOOK_PLY ? sampleBook(bookMoves(p, color, fen), rng) : null;
      if (!m) { bot.left = true; bot.ply = plyOf(fen); return null; }
      bot.moves++; return m;
    },
  };
  return bot;
}
// a move of his book, in UCI, for a position (null when the book move is not legal there: a profile of an old build, never a crash)
export function sanToUci(fen, san) { try { const m = new Chess(fen).move(san); return m.from + m.to + (m.promotion || ''); } catch (e) { return null; } }

/* ---------- out of book: Maia's move, nudged by his style ---------- */
export const BASE_T = 0.5;       // the Human opponent's temperature (js/human.js HUMAN_T)
// His blunder rate (per move, from his analysed games) picks the temperature: 0.03 is the same as Maia's own 0.5, a careless player samples wider, a careful one narrower
export const tempFor = style => (style && typeof style.blunder === 'number' ? clamp(BASE_T + (style.blunder - 0.03) * 10, 0.35, 0.8) : BASE_T);
export const NUDGE = 0.4;        // the most a style number moves a move's weight: x0.6 .. x1.4
// probs: [{ uci, p }] from Maia. Captures weigh more for a player who trades, checks and wing pawn pushes for an aggressive one, and his castling side as he castles.
export function adjustProbs(probs, fen, style) {
  if (!probs.length || !style) return probs;
  const c = new Chess(fen), by = new Map();
  for (const m of c.moves({ verbose: true })) by.set(m.from + m.to + (m.promotion || ''), m);
  const t = ((style.trade ?? 0.5) - 0.5) * 2, a = ((style.aggr ?? 0.5) - 0.5) * 2, me = c.turn();
  const out = probs.map(x => {
    const m = by.get(x.uci); if (!m) return { ...x };
    let w = 1;
    if (m.captured) w *= 1 + NUDGE * t;
    if (/[+#]$/.test(m.san)) w *= 1 + NUDGE * 0.9 * a;
    if (m.piece === 'p' && 'abgh'.includes(m.to[0]) && (me === 'w' ? +m.to[1] >= 5 : +m.to[1] <= 4)) w *= 1 + NUDGE * 0.8 * a;
    if (style.castle && /^O-O/.test(m.san)) { const s = m.san.startsWith('O-O-O') ? style.castle.long : style.castle.short; w *= clamp(0.7 + 0.8 * s, 1 - NUDGE, 1 + NUDGE); }
    return { ...x, p: x.p * clamp(w, 1 - NUDGE, 1 + NUDGE) };
  });
  const tot = out.reduce((s, x) => s + x.p, 0);
  return tot > 0 ? out.map(x => ({ ...x, p: x.p / tot })) : probs;
}
export function sampleProbs(ps, rng = Math.random) {
  if (!ps.length) return null;
  let r = rng() * ps.reduce((s, x) => s + x.p, 0);
  for (const x of ps) { r -= x.p; if (r < 0) return x.uci; }
  return ps[ps.length - 1].uci;
}

/* ---------- the profile on the screen ---------- */
export const roundRating = r => Math.round(r / 50) * 50;
// castling words for the setup card: { side: 'short' | 'long' | 'none', pct } of his most common choice
export function castleOf(p) { const c = p.style.castle; if (!c) return null; const side = c.short >= c.long && c.short >= c.none ? 'short' : c.long >= c.none ? 'long' : 'none'; return { side, pct: Math.round(c[side] * 100) }; }
// 'low' | 'mid' | 'high' for a 0..1 style number
export const band = x => (x == null ? 'mid' : x < 0.4 ? 'low' : x > 0.6 ? 'high' : 'mid');
// a profile of this version, with a book (anything else is built again)
export const usable = p => !!p && p.v === V && !!p.book && p.n > 0;
