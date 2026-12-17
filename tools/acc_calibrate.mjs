// The games for the accuracy test (2026-12-18, tools/acc_eval.mjs): chess.com's own accuracies for the games of the players, and per-ply evaluations.
// chess.com's API: a plain User-Agent, one request at a time with a pause, every response cached.
//   node tools/acc_calibrate.mjs --fetch               the monthly archives of the players (one request at a time, a pause between, cached)
//   node tools/acc_calibrate.mjs --status              how many games have chess.com's accuracies, and how many still need evaluations
//   node tools/acc_calibrate.mjs --shard 0/4           Stockfish for the games of shard 0 of 4 with no stored evaluations (run the shards in the
//                                                      background, niced); resumable: every position is appended to <cache>/ev-s<i>of<n>.jsonl
//                                                      (--only <id>: just that game, e.g. the sanity game at a deeper --nodes)
//   (the scoring of accuracy formulas is tools/acc_eval.mjs, which loads its games from here: dataset(), sanityGame())
// Options: --cache DIR (default tools/.acc-cache), --users a,b (default oryosef2030,bi-p), --refresh (fetch the current month again),
// --nodes N (default 100000: the seeds' quick budget), CT_BACKUP=backup.json (its games' stored evaluations are used first), CT_STOCKFISH=path.
// Evaluations: a game in the backup or the seed files (data/games-seed*.json) uses its stored g.ev (the app's own analysis); any other game
// gets one native Stockfish search per position at --nodes, 1 line, White's point of view, as the app stores it.
import { readFileSync, writeFileSync, appendFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { Chess } from '../lib/chess.js';

const arg = (k, d = null) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const has = k => process.argv.includes(k);
const ROOT = new URL('..', import.meta.url).pathname;
const CACHE = (arg('--cache') || ROOT + 'tools/.acc-cache').replace(/\/$/, '') + '/';
const USERS = (arg('--users') || 'oryosef2030,bi-p').split(',');
const NODES = +arg('--nodes', 100000);
const UA = 'chess-trainer/1.0 (personal study app)';
mkdirSync(CACHE, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- fetching: one request at a time, a pause between, every response cached ---------- */
async function get(url, file, { fresh = false } = {}) {
  const path = CACHE + file;
  if (!fresh && existsSync(path)) return JSON.parse(readFileSync(path, 'utf8'));
  for (let attempt = 0; attempt < 3; attempt++) {
    await sleep(1500 + attempt * 5000);
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(60000) });
      if (r.status === 429) { console.log('429: waiting'); await sleep(30000); continue; }
      if (!r.ok) throw new Error(r.status + ' ' + url);
      const j = await r.json(); writeFileSync(path, JSON.stringify(j)); return j;
    } catch (e) { console.log('retry', url, e.message); }
  }
  throw new Error('failed ' + url);
}
async function fetchAll() {
  const now = new Date(), cur = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  for (const u of USERS) {
    const a = await get(`https://api.chess.com/pub/player/${u}/games/archives`, `arch-${u}.json`, { fresh: has('--refresh') });
    for (const url of a.archives) {
      const ym = url.split('/games/')[1];
      const j = await get(url, `games-${u}-${ym.replace('/', '-')}.json`, { fresh: has('--refresh') && ym === cur });
      console.log(u, ym, j.games.length, 'games,', j.games.filter(g => g.accuracies).length, 'with accuracies');
    }
  }
}

/* ---------- the games with chess.com's accuracies ---------- */
const header = (pgn, k) => { const m = new RegExp('\\[' + k + ' "([^"]*)"\\]').exec(pgn); return m ? m[1] : ''; };
const idOf = url => String(url || '').split('/').pop();
// -> [{ id, url, user, white, black, wElo, bElo, tc, tclass, result ('1-0' ...), acc: { w, b }, san, uci, startFen }]
export function chesscomGames() {
  const out = [], seen = new Set();
  for (const f of readdirSync(CACHE).filter(f => f.startsWith('games-')).sort()) {
    const user = f.slice(6).replace(/-\d{4}-\d\d\.json$/, '');
    for (const g of JSON.parse(readFileSync(CACHE + f, 'utf8')).games) {
      if (!g.accuracies || g.rules !== 'chess' || !g.pgn || seen.has(idOf(g.url))) continue;
      const c = new Chess();
      try { c.loadPgn(g.pgn); } catch (e) { continue; }
      const h = c.history({ verbose: true });
      if (h.length < 10) continue;
      seen.add(idOf(g.url));
      out.push({ id: idOf(g.url), url: g.url, user, white: g.white.username, black: g.black.username, wElo: g.white.rating, bElo: g.black.rating,
        tc: g.time_control, tclass: g.time_class, end: g.end_time, result: header(g.pgn, 'Result'), term: header(g.pgn, 'Termination'), acc: { w: g.accuracies.white, b: g.accuracies.black },
        san: h.map(x => x.san), uci: h.map(x => x.lan), startFen: g.initial_setup && !/^rnbqkbnr\/pppppppp\/8\/8\/8\/8\/PPPPPPPP\/RNBQKBNR w KQkq - 0 1$/.test(g.initial_setup) ? g.initial_setup : undefined });
    }
  }
  return out;
}
// The stored analysis of the app (the backup's games first, then the seeds): id -> g.ev, when it covers every position
function storedEvals() {
  const m = new Map(), files = [];
  if (process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP)) files.push(process.env.CT_BACKUP);
  for (const f of readdirSync(ROOT + 'data').filter(f => /^games-seed.*\.json$/.test(f))) files.push(ROOT + 'data/' + f);
  for (const f of files) {
    const d = JSON.parse(readFileSync(f, 'utf8')), gs = Array.isArray(d) ? d : d.games || [];
    for (const g of gs) if (g.ev && g.san && g.ev.length === g.san.length + 1 && !m.has(idOf(g.url || g.id))) m.set(idOf(g.url || g.id), { ev: g.ev, src: f.includes('backup') ? 'backup' : 'seed', san: g.san });
  }
  return m;
}
// Stockfish evaluations made by the shards: fen -> { b, l: [line] }
function cachedEvals(nodes = NODES) {
  const m = new Map();
  for (const f of readdirSync(CACHE).filter(f => /^ev-.*\.jsonl$/.test(f))) for (const l of readFileSync(CACHE + f, 'utf8').split('\n')) {
    if (!l.trim()) continue; try { const x = JSON.parse(l); if (x.n === nodes) m.set(x.fen, x.ev); } catch (e) { /* a line cut by a stop */ }
  }
  return m;
}
const fensOfGame = g => { const c = new Chess(g.startFen), f = [c.fen()]; for (const s of g.san) { c.move(s); f.push(c.fen()); } return f; };
// Every game with its evaluations (ev[0..N], null where the game is over): stored first, else the shards' cache. -> { games, missing }
// The games searched with Stockfish: every one of the first user's (Or's) and the sanity game, then a sample of --extra (default 250) of the
// others' rapid and blitz games, spread by a hash of the id (the seeds' games have stored evaluations and are all used).
const EXTRA = +arg('--extra', 250);
const hashOf = id => { let h = 2166136261; for (const ch of String(id)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; return h; };
export function withEvals() {
  const st = storedEvals(), ca = cachedEvals(), games = [], missing = [];
  const all = chesscomGames().filter(g => g.tclass === 'rapid' || g.tclass === 'blitz');
  const first = all.filter(g => g.user === USERS[0] || st.has(g.id)), rest = all.filter(g => !first.includes(g)).sort((a, b) => hashOf(a.id) - hashOf(b.id)).slice(0, EXTRA);
  for (const g of [SANITY, ...first, ...rest]) {
    const s = st.get(g.id);
    if (s && s.san.join(' ') === g.san.join(' ')) { games.push({ ...g, ev: s.ev, evSrc: s.src }); continue; }
    const fens = fensOfGame(g), ev = [];
    let ok = true;
    for (const f of fens) {
      if (new Chess(f).isGameOver()) { ev.push(null); continue; }
      const e = ca.get(f); if (!e) { ok = false; break; } ev.push(e);
    }
    if (ok) games.push({ ...g, ev, evSrc: 'sf' }); else missing.push(g);
  }
  return { games, missing };
}

/* ---------- Stockfish shards ---------- */
async function shard(i, n) {
  const { uci } = await import('./sfnode.mjs');
  const { pickLines } = await import('../js/pv.js');
  const { missing } = withEvals(), ca = cachedEvals();
  const only = arg('--only'), mine = missing.filter((g, k) => (only ? g.id === only : k % n === i)), out = `${CACHE}ev-s${i}of${n}${only ? '-' + only + '-' + NODES : ''}.jsonl`;
  console.log(`shard ${i}/${n}: ${mine.length} games`);
  let eng = await uci('native', { hash: 32 }), made = 0;
  const t0 = Date.now();
  for (const g of mine) {
    for (const f of fensOfGame(g)) {
      if (ca.has(f) || new Chess(f).isGameOver()) continue;
      let r;
      try { r = await eng.go(f, NODES, 1); } catch (e) { eng.quit(); eng = await uci('native', { hash: 32 }); r = await eng.go(f, NODES, 1); }
      const l = pickLines(r.infos, f, 1), ev = { b: r.bestmove, l: l.slice(0, 1) };
      ca.set(f, ev); appendFileSync(out, JSON.stringify({ fen: f, n: NODES, ev }) + '\n'); made++;
    }
    console.log(`  ${g.id} done (${made} searches, ${Math.round((Date.now() - t0) / 1000)} s)`);
  }
  eng.quit();
  console.log(`shard ${i}/${n} finished: ${made} searches in ${Math.round((Date.now() - t0) / 1000)} s`);
}

// the sanity game of 2026-12-18 (Or was Black; no chess.com number yet)
export const SANITY = { id: '189939130130', url: 'https://www.chess.com/game/189939130130', user: 'oryosef2030', white: '?', black: 'oryosef2030', wElo: 1700, bElo: 1700, tc: '600', tclass: 'rapid', result: '1-0', acc: { w: null, b: null },
  pgn: '1. e4 c5 2. Nf3 Nc6 3. Bb5 g6 4. Bxc6 dxc6 5. O-O Bg7 6. d3 e5 7. a3 Nf6 8. Nxe5 O-O 9. Re1 Re8 10. Nf3 Bg4 11. Nbd2 Qd6 12. h3 Bxf3 13. Nxf3 Nd7 14. Rb1 Qf6 15. Be3 Ne5 16. Bxc5 Rad8 17. Bxa7 Nxf3+ 18. Qxf3 Qg5 19. Be3 Qh4 20. Qg4 Qf6 21. Bg5 Qd6 22. Bxd8 Rxd8 23. c3 Be5 24. d4 Bg7 25. e5 Qd5 26. Rbd1 h5 27. Qe2 Re8 28. f4 f6 29. c4 Qe6 30. d5 cxd5 31. cxd5 Qb6+ 32. Kh1 fxe5 33. d6 exf4 34. Qxe8+ 1-0' };
{ const c = new Chess(); c.loadPgn(SANITY.pgn); const h = c.history({ verbose: true }); SANITY.san = h.map(x => x.san); SANITY.uci = h.map(x => x.lan); }


/* ---------- the whole dataset: our stored games and the chess.com games searched here ---------- */
const scoreOfResult = r => r === 'win' ? 1 : ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'].includes(r) ? 0.5 : 0;
const tclassOf = tc => { const b = parseInt(tc, 10); return /\//.test(String(tc)) ? 'daily' : b >= 600 ? 'rapid' : b >= 180 ? 'blitz' : 'bullet'; };
// -> [{ id, user, ucolor (the user's colour), wElo, bElo, tc, tclass, result ('1-0', '0-1', '1/2-1/2'), acc ({ w, b } from chess.com, or null),
//       san, uci, startFen, ev, evSrc ('seed', 'backup', 'sf') }]; the sanity game is not in it (sanityGame() gives it once searched)
export function dataset() {
  const out = new Map(), cc = new Map(chesscomGames().map(g => [g.id, g]));
  const files = [];
  if (process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP)) files.push([process.env.CT_BACKUP, 'oryosef2030', 'backup']);
  files.push([ROOT + 'data/games-seed.json', 'oryosef2030', 'seed'], [ROOT + 'data/games-seed-bi-p.json', 'bi-p', 'seed']);
  for (const [f, user, src] of files) {
    const d = JSON.parse(readFileSync(f, 'utf8')), gs = Array.isArray(d) ? d : d.games || [];
    for (const g of gs) {
      const id = idOf(g.url || g.id);
      if (out.has(id) || !g.ev || g.ev.length !== g.san.length + 1 || g.ev.some(e => e !== null && !(e && e.l && e.l.length))) continue;
      const sc = scoreOfResult(g.result), wsc = g.color === 'w' ? sc : 1 - sc, c = cc.get(id);
      out.set(id, { id, user, ucolor: g.color, wElo: g.color === 'w' ? g.myElo : g.oppElo, bElo: g.color === 'w' ? g.oppElo : g.myElo, tc: g.tc, tclass: tclassOf(g.tc),
        result: wsc === 1 ? '1-0' : wsc === 0 ? '0-1' : '1/2-1/2', term: g.term || '', acc: c && c.san.join(' ') === g.san.join(' ') ? c.acc : null,
        san: g.san, uci: g.uci, startFen: g.startFen, ev: g.ev, evSrc: src });
    }
  }
  for (const g of withEvals().games) {
    if (g.id === SANITY.id || out.has(g.id)) continue;
    const ucolor = g.white.toLowerCase() === g.user ? 'w' : g.black.toLowerCase() === g.user ? 'b' : null;
    out.set(g.id, { id: g.id, user: g.user, ucolor, wElo: g.wElo, bElo: g.bElo, tc: g.tc, tclass: g.tclass, result: g.result, term: g.term || '', acc: g.acc,
      san: g.san, uci: g.uci, startFen: g.startFen, ev: g.ev, evSrc: 'sf' });
  }
  return [...out.values()];
}
// the sanity game with its evaluations at `nodes` (null until a shard has searched it)
export function sanityGame(nodes = NODES) {
  const ca = cachedEvals(nodes), ev = [];
  for (const f of fensOfGame(SANITY)) { if (new Chess(f).isGameOver()) { ev.push(null); continue; } const e = ca.get(f); if (!e) return null; ev.push(e); }
  return { ...SANITY, ev, ucolor: 'b', term: '', evSrc: 'sf' + nodes };
}
export { fensOfGame, hashOf, idOf };

const MAIN = import.meta.url === new URL('file://' + process.argv[1]).href;
if (MAIN && has('--fetch')) await fetchAll();
else if (MAIN && has('--status')) {
  const { games, missing } = withEvals(), all = chesscomGames(), by = (xs, k) => xs.reduce((m, x) => (m[x[k]] = (m[x[k]] || 0) + 1, m), {});
  console.log('games with chess.com accuracies:', all.length, by(all, 'user'), by(all, 'tclass'));
  console.log('with evaluations:', games.length, by(games, 'evSrc'), ' missing:', missing.length, 'positions to search:', missing.reduce((s, g) => s + g.san.length + 1, 0));
  const d = dataset(); console.log('the whole dataset (stored games and the searched chess.com games):', d.length, by(d, 'user'), by(d, 'evSrc'), 'with chess.com accuracies:', d.filter(g => g.acc).length);
} else if (MAIN && has('--shard')) { const [i, n] = arg('--shard').split('/').map(Number); await shard(i, n); }
