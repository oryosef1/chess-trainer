// Games from Lichess (docs/specs/2026-12-19-new-users.md D2, lane A2): the export's URL, its NDJSON body read a line at a time as it arrives,
// one request to Lichess at a time (the import, the sync and the scout share the queue) with its 429 rule, a game mapped to the app's shape (as
// app.js parsePgn makes one from a Chess.com PGN), and Lichess's own evaluations made the app's lines. Pure of the DOM and the store: app.js gives
// it the username, the speed setting and the clock.
import { Chess } from '../lib/chess.js';
import { winFor, fensOf } from './core.js';
import { fetchIdle, gamesText } from './neterr.js';

export const LI = 'https://lichess.org';
export const FIRST_DAYS = 90;  // the first import asks for the last 90 days...
export const FIRST_MAX = 100;  // ...and 100 games at most, newest first
export const SYNC_MAX = 30;    // a later sync: 30 games at most after the newest one here, oldest first (the next sync goes on from there)
export const WAIT_429 = 60000; // Lichess's rule: after a 429, wait a minute
export const PAUSE_429 = 10 * 60000; // after a second 429 in a row: nothing is sent for ten minutes
export const TIMEOUT = 20000;  // no answer, or no new bytes, for this long: give up
const DAY = 86400000;
// The headers of a request. A browser sends its own User-Agent (a page may not set one); node tools say who they are, with a contact, as
// Lichess asks. Never a made-up browser User-Agent.
export const UA = 'chess-trainer/1.0 (+https://github.com/oryosef1/chess-trainer)';
export const headersFor = (inBrowser = typeof window !== 'undefined') => ({ Accept: 'application/x-ndjson', ...(inBrowser ? {} : { 'User-Agent': UA }) });

// what he pasted where a Chess.com name is asked: a profile link (/member/name, /stats/.../name, with or without https) is the name in it
const CC_LINK = /^(?:https?:\/\/)?(?:www\.)?chess\.com\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(member|stats)\/([^?#]*)/i;
const CC_PAGE = /^(?:\d+|live|daily|rapid|blitz|bullet|chess|chess960|puzzles|overview|puzzle-rush|lessons|tactics)$/i; // (parts of a stats link that are not a name)
export function ccName(typed) {
  const s = String(typed).trim(), m = CC_LINK.exec(s);
  if (!m) return s;
  const parts = m[2].split('/').filter(Boolean);
  return (m[1].toLowerCase() === 'member' ? parts[0] : parts.filter(x => !CC_PAGE.test(x)).pop()) || s;
}

/* ---------- where a profile's games come from ---------- */
// S.meta.source: 'chesscom' (also when absent: every profile before Lichess), 'lichess' or 'both'. The usernames: S.meta.ccUser, S.meta.liUser.
export const SOURCES = ['chesscom', 'lichess', 'both'];
export const sourceOf = meta => (SOURCES.includes(meta && meta.source) ? meta.source : 'chesscom');
export const sitesOf = meta => { const s = sourceOf(meta); return s === 'both' ? ['chesscom', 'lichess'] : [s]; };
export const LI_NAME = /^[a-z0-9][a-z0-9_-]{1,29}$/i; // a Lichess username: 2 to 30 letters, digits, _ and -
// a game from Lichess: its site, or its id's namespace (li-<id>; a Chess.com id is digits, a pasted game's p<hash>)
export const isLi = g => !!g && (g.site === 'lichess' || String(g.id || '').startsWith('li-'));
export const idOf = lichessId => 'li-' + lichessId;

/* ---------- the request ---------- */
// The profile's speed setting as Lichess's perf types: 'rapid' brings rapid and classical, 'blitz' blitz too. Never bullet or correspondence.
export const perfsOf = mode => (mode === 'blitz' ? ['blitz', 'rapid', 'classical'] : ['rapid', 'classical']);
// Lichess's speed of a clock (its estimated game time, initial + 40 increments)
export const speedOf = (initial, inc = 0) => { const t = (+initial || 0) + 40 * (+inc || 0); return t < 29 ? 'ultraBullet' : t < 179 ? 'bullet' : t < 479 ? 'blitz' : t < 1499 ? 'rapid' : 'classical'; };
// The export of his games. The first import (no `since`): the last 90 days, newest first, 100 at most. A sync: the games created after `since`
// (ms), oldest first, 30 at most, so a long gap comes in over several syncs and none is skipped.
export function gamesUrl(user, { mode = 'rapid', since = null, now = Date.now() } = {}) {
  const first = !since;
  const q = new URLSearchParams({
    max: String(first ? FIRST_MAX : SYNC_MAX), since: String(first ? now - FIRST_DAYS * DAY : since), perfType: perfsOf(mode).join(','),
    sort: first ? 'dateDesc' : 'dateAsc', pgnInJson: 'true', clocks: 'true', evals: 'true', accuracy: 'true', opening: 'true',
  });
  return `${LI}/api/games/user/${encodeURIComponent(user)}?${q}`;
}
export const userUrl = user => `${LI}/api/user/${encodeURIComponent(user)}`;
// The cursor. Lichess's `since` filters on a game's creation time (createdAt), so the cursor is one too: a game that started earlier and ended
// later than another is not skipped. The profile keeps it (S.meta.liCur = { u, t }) and moves it only after a whole export (nextCursor).
// sinceOf -> the `since` of the next request: the kept cursor of this user (t null: a first import again, after a new name or new speeds);
// without one, after the newest Lichess game here (createdAt + 1); null: none yet, so the first import.
export function sinceOf(games, { user = '', cur = null } = {}) {
  if (cur && cur.u === String(user).toLowerCase()) return cur.t || null;
  let t = 0;
  for (const g of games) if (isLi(g) && g.createdAt && g.createdAt + 1 > t) t = g.createdAt + 1;
  return t || null;
}
// After an export: the cursor moves to the newest game it showed (createdAt + 1, every line counted, games the import left out too) only when the
// export came whole: as many games as asked for (`read === max`), or a body that ended cleanly after its last line (readNdjson's `clean`). A body cut
// short, even at a line's end, keeps the cursor where it was (none, for a first import), so the next sync asks for the same window again (the
// games it brings twice are dropped by id). -> { u, t }
export function nextCursor({ user, since = null, read = 0, max, clean = false, newest = 0 }) {
  const u = String(user).toLowerCase(), whole = (max && read >= max) || clean;
  return { u, t: whole ? Math.max(newest ? newest + 1 : 0, since || 0) || null : since || null };
}

/* ---------- the stream ---------- */
// NDJSON lines from chunks of text: a line cut between two chunks is kept until its end comes. push(text) -> the whole lines; end() -> the rest.
export function lineSplitter() {
  let buf = '';
  return {
    push(s) { buf += s; const out = buf.split('\n'); buf = out.pop(); return out.filter(x => x.trim()); },
    end() { const r = buf.trim() ? [buf] : []; buf = ''; return r; },
  };
}
const timed = (p, ms, onTimeout) => {
  if (!ms) return p;
  let t; const stop = new Promise((_, rej) => { t = setTimeout(() => { rej(Object.assign(new Error('Lichess stopped sending'), { code: 'li-idle' })); if (onTimeout) onTimeout(); }, ms); }); // (rejected first: a cancel ends the read too)
  return Promise.race([p, stop]).finally(() => clearTimeout(t));
};
// Read an answer's body as it arrives, one JSON object a line: each(obj). The bytes are decoded as a stream (a letter cut between two chunks
// stays whole); a line that is not JSON is skipped. No new bytes for `idle` ms: an error. -> { n (objects read), clean }: clean when the body ended
// right after a line's newline (Lichess ends every line with one) or was empty; a body cut short ends inside a line, or after one without its newline.
export async function readNdjson(res, each, { idle = TIMEOUT } = {}) {
  const sp = lineSplitter(); let n = 0, last = '', head = '';
  const one = line => { let o; try { o = JSON.parse(line); } catch (e) { return; } n++; each(o); };
  const body = res && res.body;
  if (body && typeof body.getReader === 'function') {
    const rd = body.getReader(), dec = new TextDecoder();
    for (;;) {
      const { value, done } = await timed(rd.read(), idle, () => { try { rd.cancel(); } catch (e) { /* gone */ } });
      if (done) break;
      const txt = typeof value === 'string' ? value : dec.decode(value, { stream: true }); if (txt) last = txt; if (!head) head = txt.trim().slice(0, 1);
      for (const l of sp.push(txt)) one(l);
    }
    const tail = dec.decode(); if (tail) last = tail;
    for (const l of sp.push(tail)) one(l);
  } else { const txt = await res.text(); last = txt; head = txt.trim().slice(0, 1); for (const l of sp.push(txt)) one(l); }
  const rest = sp.end();
  for (const l of rest) one(l);
  if (!n) gamesText(head, 'lichess'); // (a web page is not an export with no games)
  return { n, clean: !rest.length && (!last || last.endsWith('\n')) };
}

/* ---------- one request at a time ---------- */
// Lichess's rules: one request at a time; after a 429, wait a minute (`wait`) and ask once more; after a second 429 send nothing for `pause`
// ms. Then one request goes, and another 429 starts the pause again. run(url, init, use): `use(res)` reads the answer inside its turn (a stream
// is part of its request); -> what use returns. No answer, or nothing more of it, within `timeout` ms: an error, and the queue goes on.
// fetchFn, sleep and now are for the tests; `wait` can be shortened (?dev&li429=ms).
export function liQueue({ fetchFn = null, sleep = ms => new Promise(r => setTimeout(r, ms)), wait = WAIT_429, timeout = TIMEOUT, pause = PAUSE_429, now = Date.now } = {}) {
  let tail = Promise.resolve(), since = null, asked = 0; // since: when the last answer was a second 429; null again once one is let through
  const Q = { wait, timeout, pause, onWait: null }; // onWait(ms): the pause after a 429 starts (ms), and ends (0): the screens say so
  const stopErr = () => Object.assign(new Error('Lichess asked the app to slow down. Try again later.'), { code: 'li-429' });
  const stopped = () => since !== null && now() - since >= 0 && now() - since < Q.pause; // (a clock set back ends the pause)
  const ask = (url, init) => { asked++; return fetchIdle(url, init, { idle: Q.timeout, fetchFn }); };
  async function once(url, init, use) {
    if (stopped()) throw stopErr();
    let r = await ask(url, init);
    if (r.status === 429 && since === null) {
      const say = ms => { try { if (Q.onWait) Q.onWait(ms); } catch (e) { /* a screen's problem */ } };
      say(Q.wait); await sleep(Q.wait); say(0);
      r = await ask(url, init);
    }
    if (r.status === 429) { since = now(); throw stopErr(); }
    since = null;
    return use(r);
  }
  return Object.assign(Q, {
    run(url, init, use) { const p = tail.then(() => once(url, init, use)); tail = p.catch(() => {}); return p; },
    stopped, asked: () => asked,
  });
}
export const LIQ = liQueue(); // the app's one queue to Lichess

/* ---------- a game ---------- */
const nameOf = p => (p && p.user && (p.user.name || p.user.id)) || (p && p.aiLevel ? `Stockfish level ${p.aiLevel}` : 'Anonymous');
const userId = p => String((p && p.user && (p.user.id || p.user.name)) || '').toLowerCase();
const ENDED = ['mate', 'resign', 'outoftime', 'timeout', 'stalemate', 'draw', 'cheat', 'variantEnd', 'unknownFinish'];
// How the game ended, in the words of a Chess.com Termination header ("X won on time", "Game drawn by repetition"): the game screen (endWord),
// the roast and the skills read those words. `c`: the game at its end (a draw's reason is read from the board).
export function termOf(status, winner, c = null) {
  switch (status) {
    case 'mate': return `${winner} won by checkmate`;
    case 'resign': return `${winner} won by resignation`;
    case 'outoftime': return winner ? `${winner} won on time` : 'Game drawn by timeout vs insufficient material';
    case 'timeout': return winner ? `${winner} won - game abandoned` : 'Game drawn'; // (Lichess: the other one left the game)
    case 'stalemate': return 'Game drawn by stalemate';
    case 'draw': return c && c.isThreefoldRepetition() ? 'Game drawn by repetition' : c && c.isInsufficientMaterial() ? 'Game drawn by insufficient material'
      : c && c.isDrawByFiftyMoves() ? 'Game drawn by 50-move rule' : 'Game drawn by agreement';
    default: return winner ? `${winner} won` : 'Game drawn';
  }
}
// The parts both ways in (the export's JSON, a pasted PGN) -> the app's game.
function shape({ id, created, end, initial, inc, color, score, me, op, term, opening, san, uci, clk, lev, acc }) {
  return {
    id: idOf(id), url: `${LI}/${id}`, ...(created ? { createdAt: created } : {}), end, tc: inc ? `${initial}+${inc}` : String(initial), color, result: score === 1 ? 'win' : score === 0.5 ? 'agreed' : 'loss',
    opp: op.name, myElo: me.rating || 0, oppElo: op.rating || 0, term, ...(opening ? { opening } : {}), site: 'lichess',
    san, uci, clk, ev: [], ...(lev ? { lev } : {}), ...(acc && acc.some(x => x != null) ? { lacc: acc } : {}),
  };
}
// One line of the export -> a game in the app's shape, or null: not his game, another variant or a set-up position, a speed this profile does not
// bring in (`mode`, Lichess's own speeds), a game against the computer, a game that did not finish, or no moves. `user`: his Lichess username.
// Ids live in their own namespace (li-<id>); `site: 'lichess'` keeps fair play (Chess.com only) away from them; the opening is Lichess's name.
export function gameOf(j, user, mode = 'rapid') {
  if (!j || !j.id || (j.variant && j.variant !== 'standard') || j.initialFen || !ENDED.includes(j.status)) return null;
  const u = String(user || '').toLowerCase(), P = j.players || {};
  const color = userId(P.white) === u ? 'w' : userId(P.black) === u ? 'b' : null; if (!u || !color) return null;
  const me = color === 'w' ? P.white : P.black, op = (color === 'w' ? P.black : P.white) || {};
  if (op.aiLevel || !j.clock) return null; // the computer; correspondence
  if (!perfsOf(mode).includes(j.speed || speedOf(j.clock.initial, j.clock.increment))) return null;
  const c = new Chess(), san = [], uci = [];
  for (const m of String(j.moves || '').split(' ').filter(Boolean)) { let mv = null; try { mv = c.move(m); } catch (e) { return null; } if (!mv) return null; san.push(mv.san); uci.push(mv.lan); }
  if (!san.length) return null;
  const slots = j.pgn ? pgnSlots(j.pgn) : [];
  const clk = Array.isArray(j.clocks) && j.clocks.length >= san.length ? j.clocks.slice(0, san.length).map(cs => Math.round(cs / 10) / 10) : slots.map(s => s.clk).slice(0, san.length).filter(x => x != null);
  const score = !j.winner ? 0.5 : (j.winner === 'white') === (color === 'w') ? 1 : 0;
  return shape({
    id: j.id, created: j.createdAt, end: Math.floor((j.lastMoveAt || j.createdAt || 0) / 1000), initial: j.clock.initial, inc: j.clock.increment, color, score,
    me: { rating: me.rating }, op: { name: nameOf(op), rating: op.rating }, term: termOf(j.status, j.winner ? nameOf(P[j.winner]) : '', c),
    opening: j.opening && j.opening.name, san, uci, clk,
    lev: evalsOf(j.analysis, san.length) || evalsOf(slots.map(s => s.ev), san.length),
    acc: [me, op].map(p => (p.analysis && Number.isFinite(p.analysis.accuracy) ? p.analysis.accuracy : null)),
  });
}

/* ---------- a pasted or downloaded Lichess PGN ---------- */
export const pgnIsLichess = pgn => /\[Site "https?:\/\/(?:www\.)?lichess\.org\//i.test(String(pgn || ''));
const header = (pgn, k) => { const m = new RegExp('\\[' + k + ' "([^"]*)"\\]').exec(pgn); return m ? m[1] : ''; };
export const pgnGameId = pgn => header(pgn, 'GameId') || (/lichess\.org\/(?:game\/)?([A-Za-z0-9]{8})/i.exec(header(pgn, 'Site')) || [])[1] || '';
// The moves of a PGN's main line, each with what its comment says: { san, clk (seconds) | null, ev ({ eval } centipawns | { mate } | null) }.
// Lichess writes [%eval 0.17] in pawns and [%eval #-3] for a mate (both from White's side) and [%clk 0:02:59].
export function pgnSlots(pgn) {
  const body = String(pgn || '').replace(/\r/g, '').replace(/^\s*\[[^\]\n]*\]\s*$/gm, ''), out = [];
  const re = /\{([^}]*)\}|(\()|(\))|;[^\n]*|\$\d+|\d+\.+|1-0|0-1|1\/2-1\/2|\*|([^\s{}()]+)/g;
  let m, depth = 0;
  while ((m = re.exec(body))) {
    if (m[2]) { depth++; continue; } if (m[3]) { depth = Math.max(0, depth - 1); continue; }
    if (depth) continue;
    if (m[1] !== undefined) { if (out.length) out[out.length - 1].c += ' ' + m[1]; continue; }
    if (m[4]) out.push({ san: m[4], c: '' });
  }
  return out.map(({ san, c }) => {
    const k = /\[%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)\]/.exec(c), e = /\[%eval\s+(#)?(-?\d+(?:\.\d+)?)\]/.exec(c);
    return { san, clk: k ? Math.round((+k[1] * 3600 + +k[2] * 60 + parseFloat(k[3])) * 10) / 10 : null,
      ev: !e ? null : e[1] ? { mate: parseInt(e[2], 10) } : { eval: Math.round(parseFloat(e[2]) * 100) } };
  });
}
// A Lichess PGN -> the same game as its export line would give, or null (as gameOf). `users`: the names that are his (his Lichess one first).
// Its end is not written in the PGN: the start (UTCDate, UTCTime) plus the time both clocks used.
export function gameOfPgn(pgn, users, mode = 'rapid') {
  const id = pgnGameId(pgn); if (!id) return null;
  if ((header(pgn, 'Variant') || 'Standard').toLowerCase() !== 'standard' || header(pgn, 'FEN')) return null;
  const names = (Array.isArray(users) ? users : [users]).filter(Boolean).map(x => String(x).toLowerCase());
  const W = header(pgn, 'White'), B = header(pgn, 'Black');
  const color = names.includes(W.toLowerCase()) ? 'w' : names.includes(B.toLowerCase()) ? 'b' : null; if (!color) return null;
  const [initial, inc] = (header(pgn, 'TimeControl').match(/^(\d+)\+(\d+)$/) || []).slice(1).map(Number);
  if (initial == null || !perfsOf(mode).includes(speedOf(initial, inc))) return null;
  const c = new Chess();
  try { c.loadPgn(pgn); } catch (err) { try { c.loadPgn(pgn.replace(/(1-0|0-1|1\/2-1\/2|\*)[^\]\n]*$/, '$1')); } catch (e2) { return null; } }
  const hist = c.history({ verbose: true }); if (!hist.length) return null;
  const res = header(pgn, 'Result'), score = res === '1/2-1/2' ? 0.5 : res === '1-0' ? (color === 'w' ? 1 : 0) : res === '0-1' ? (color === 'b' ? 1 : 0) : null;
  if (score == null) return null; // not finished
  const winner = score === 0.5 ? '' : (res === '1-0' ? W : B), why = header(pgn, 'Termination').toLowerCase();
  const status = /time/.test(why) ? 'outoftime' : /abandon/.test(why) ? 'timeout' : score === 0.5 ? (c.isStalemate() ? 'stalemate' : 'draw') : c.isCheckmate() ? 'mate' : 'resign';
  const slots = pgnSlots(pgn).slice(0, hist.length), clk = slots.map(s => s.clk).filter(x => x != null);
  // (a side's clock after its first move is its start: Lichess does not time first moves, and an arena berserk halves the clock and drops the increment)
  const used = side => { const own = slots.filter((s, i) => (i % 2 === 0) === (side === 'w') && s.clk != null); if (own.length < 2) return 0; const i2 = own[0].clk < initial * 0.75 ? 0 : inc; return Math.max(0, own[0].clk + i2 * (own.length - 1) - own[own.length - 1].clk); };
  const start = Date.parse(`${header(pgn, 'UTCDate').replace(/\./g, '-')}T${header(pgn, 'UTCTime') || '00:00:00'}Z`);
  const end = Number.isFinite(start) ? Math.floor(start / 1000 + used('w') + used('b')) : Math.floor(Date.now() / 1000);
  const elo = k => +header(pgn, k) || 0, me = color === 'w' ? 'White' : 'Black', op = color === 'w' ? 'Black' : 'White';
  return shape({
    id, created: Number.isFinite(start) ? start : null, end, initial, inc, color, score, me: { rating: elo(me + 'Elo') }, op: { name: header(pgn, op), rating: elo(op + 'Elo') },
    term: termOf(status, winner, c), opening: header(pgn, 'Opening'), san: hist.map(h => h.san), uci: hist.map(h => h.lan),
    clk: clk.length === hist.length ? clk : [], lev: evalsOf(slots.map(s => s.ev), hist.length), acc: null,
  });
}

/* ---------- Lichess's evaluations ---------- */
// Lichess's evaluation of a position (the export's `analysis` entry, or a PGN's [%eval] made one) as one of the app's lines (js/core.js: { t, v },
// White's point of view, as js/pv.js pickLines writes Stockfish's): `eval` is centipawns from White's side, as the app's 'c'; `mate` is moves to
// mate, + when White mates, as the app's 'm'. (A PGN's [%eval] is in pawns: pgnSlots has made it centipawns.) null when there is none.
export function lineOf(a) {
  if (!a) return null;
  if (Number.isFinite(a.mate) && a.mate !== 0) return { t: 'm', v: a.mate };
  if (Number.isFinite(a.eval)) return { t: 'c', v: Math.round(a.eval) };
  return null;
}
// Lichess's analysis of a game -> `lev`, laid out as the app's g.ev: one entry per position (plies + 1), { b, l: [{ t, v, pv }] } or null.
// analysis[i] is the position after ply i, so it is lev[i + 1]; its `best` is the move Lichess preferred to ply i, played from position i, so it
// is lev[i].b. The start position and a final mate have none. Depth 18 to 22 (Lichess's server), one line: a first look, not the app's analysis.
// null when the game has no evaluation (only games someone analysed on Lichess have one).
export function evalsOf(analysis, plies) {
  if (!Array.isArray(analysis) || !analysis.some(lineOf)) return null;
  const lev = new Array(plies + 1).fill(null);
  for (let i = 0; i < plies && i < analysis.length; i++) { const l = lineOf(analysis[i]); if (l) lev[i + 1] = { b: null, l: [{ ...l, pv: [] }] }; }
  for (let i = 0; i < plies && i < analysis.length; i++) {
    const b = analysis[i] && analysis[i].best;
    if (b && lev[i]) { lev[i].b = b; lev[i].l[0].pv = [b]; }
  }
  return lev;
}
// The flag js/core.js recheckPlies puts on ply i (his move losing 6 points of winning chances or more; his opponent's giving him 10), read from
// the evaluations E (g.ev or g.lev): -> the drop in points, or null.
function flagOf(E, i, me, myTurn) {
  const b = E[i], a = E[i + 1];
  if (!b || !b.l || !b.l.length || !a || !a.l || !a.l.length) return null;
  const wb = winFor(b.l[0], me), wa = winFor(a.l[0], me);
  if (myTurn) return wb - wa >= 6 && !(wb > 97 && wa > 90) && wb >= 5 ? wb - wa : null;
  return wa - wb >= 10 && wb < 90 ? wa - wb : null;
}
// Lichess's evaluations seed the app's analysis: where Lichess's deeper look flags a move the app's quick pass does not, the deep check looks at
// those positions too (before and after the move), so a mistake the quick pass missed is not missed. The quick pass itself always runs.
// At most LEV_MAX positions, the biggest Lichess drops first; positions already deep-checked are left out. -> sorted plies.
export const LEV_MAX = 8;
export function levPlies(g) {
  if (!g || !Array.isArray(g.lev) || !Array.isArray(g.ev) || g.ev.length < g.san.length + 1) return [];
  const fens = fensOf(g), cand = [];
  for (let i = 0; i < g.san.length; i++) {
    const myTurn = fens[i].split(' ')[1] === g.color, d = flagOf(g.lev, i, g.color, myTurn);
    if (d == null || flagOf(g.ev, i, g.color, myTurn) != null) continue; // the quick pass flags it too: recheckPlies has it
    cand.push({ d, plies: [i, i + 1] });
  }
  cand.sort((x, y) => y.d - x.d);
  const out = new Set();
  for (const x of cand) {
    const add = x.plies.filter(p => g.ev[p] && !g.ev[p].d && !out.has(p));
    if (out.size + add.length > LEV_MAX) break;
    for (const p of add) out.add(p);
  }
  return [...out].sort((a, b) => a - b);
}
// The worst drop of his winning chances in one of his moves by Lichess's evaluations (0 without them)
export function levWorst(g) {
  if (!g || !Array.isArray(g.lev)) return 0;
  let w = 0;
  for (let i = 0; i < g.san.length; i++) {
    if ((i % 2 === 0) !== (g.color === 'w')) continue;
    const b = g.lev[i], a = g.lev[i + 1];
    if (b && a && b.l.length && a.l.length) w = Math.max(w, winFor(b.l[0], g.color) - winFor(a.l[0], g.color));
  }
  return w;
}
// The order a batch of new Lichess games is analysed in: the games where Lichess saw him throw away 20 points of winning chances or more in one
// move first (what his reviews and drills are made of), then the rest; newest first in each.
export const queueOrder = games => games.map(g => ({ g, k: levWorst(g) >= 20 ? 1 : 0 })).sort((a, b) => b.k - a.k || b.g.end - a.g.end).map(x => x.g);
