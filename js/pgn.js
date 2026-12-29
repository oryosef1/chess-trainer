// PGN export and share (decided 2026-12-21). Pure: no DOM, no store. One generator for the game review, the analysis board
// and the Games list: they hand over a move tree and get text that chess.js and Lichess read (headers, moves, clock and eval comments, labels as NAGs,
// side lines as variations in brackets).
//   moves: [{ san, label?, ev?: { t: 'c' | 'm', v }, clk?: seconds, note?: text, vars?: [[move ...] ...] }]   (a move's `vars` are the lines that REPLACE it)
//   ev is White's view (the engine's line as the app stores it: t 'c' = centipawns, 'm' = mate in v, negative: Black mates)
import { Chess } from '../lib/chess.js';
import { fensOf } from './core.js';
import { posKey, fnv } from './cards.js';

export const START_FEN = new Chess().fen();
const STD = START_FEN.split(' ').slice(0, 4).join(' ');
export const isStart = fen => !fen || String(fen).split(' ').slice(0, 4).join(' ') === STD;

// the labels that get a NAG ($n) and their word in a comment; the quiet ones (best, good, book, forced) give nothing
export const NAG = { brilliant: 3, great: 1, inaccuracy: 6, mistake: 2, miss: 2, blunder: 4 };
export const WORD = { brilliant: 'Brilliant', great: 'Great', inaccuracy: 'Inaccuracy', mistake: 'Mistake', miss: 'Miss', blunder: 'Blunder' };

/* ---------- small formats ---------- */
// the engine's line as the [%eval] of Lichess: pawns with two decimals, or #3 / #-3 for a mate; null when there is nothing to say
export function evText(l) {
  if (!l || typeof l.v !== 'number' || !Number.isFinite(l.v)) return null;
  if (l.t === 'm') return l.v ? '#' + Math.round(l.v) : null;
  return (Math.max(-9999, Math.min(9999, l.v)) / 100).toFixed(2);
}
// a clock as [%clk] shows it: 0:09:54, with tenths when the clock has them (0:00:07.4)
export function clkText(s) {
  if (typeof s !== 'number' || !Number.isFinite(s) || s < 0) return null;
  const t = Math.round(s * 10), whole = Math.floor(t / 10), d = t % 10, h = Math.floor(whole / 3600), m = Math.floor(whole % 3600 / 60), r = whole % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}${d ? '.' + d : ''}`;
}
const pad = n => String(n).padStart(2, '0');
// a date as the PGN writes it (2026.12.21) and as a file name does (2026-12-21), in the phone's own day
export const pgnDate = t => { const d = new Date(t); return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`; };
export const fileDate = t => pgnDate(t).replace(/\./g, '-');
// (chess.js does not read the PGN escapes for a quote or a backslash, and a name never has one: they become ' and /)
const tagVal = v => String(v ?? '').replace(/[\r\n]+/g, ' ').replace(/"/g, "'").replace(/\\/g, '/').trim();
const safe = s => String(s || '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
export const resultOf = (score, color) => (score == null ? '*' : score === 0.5 ? '1/2-1/2' : (score === 1) === (color === 'w') ? '1-0' : '0-1');

/* ---------- headers ---------- */
// A game against the coach or a bot is called that wherever it leaves the app (the PGN, the file, the share sheet, the link): never the name of a
// site's player a bot copies, never a rating. -> 'Coach' | 'Bot' | '' (any other game)
export const botName = g => (g.coach ? (g.coach.bot ? 'Bot' : 'Coach') : '');
// the headers of one of his games. me: his name on the site; score: 1, 0.5 or 0 for him (null: not finished); opening / eco: what the screen knows.
// -> [[tag, value]] in the order PGN wants (the seven tags first)
export function gameHeaders(g, { me = '', score = null, opening = '', eco = '' } = {}) {
  const li = g.site === 'lichess' || String(g.id || '').startsWith('li-'), w = g.color === 'w';
  const t = g.end ? g.end * 1000 : null, opp = botName(g) || g.opp, h = [
    ['Event', g.coach ? (g.coach.bot ? 'Bot game' : 'Coach game') : g.otb ? 'Over the board' : li ? 'Lichess game' : 'Live Chess'], ['Site', g.otb ? '?' : li ? 'Lichess.org' : 'Chess.com'], ['Date', t ? pgnDate(t) : '????.??.??'], ['Round', '-'],
    ['White', (w ? me : opp) || (g.otb ? 'White' : '?')], ['Black', (w ? opp : me) || (g.otb ? 'Black' : '?')], ['Result', g.pending ? '*' : resultOf(score, g.color)],
  ];
  if (g.myElo) h.push([w ? 'WhiteElo' : 'BlackElo', g.myElo]);
  if (g.oppElo && !g.coach) h.push([w ? 'BlackElo' : 'WhiteElo', g.oppElo]);
  if (g.tc && g.tc !== '0') h.push(['TimeControl', g.tc]);
  if (eco) h.push(['ECO', eco]);
  if (opening) h.push(['Opening', opening]);
  if (g.term) h.push(['Termination', g.term]);
  if (g.url) h.push(['Link', g.url]);
  return h;
}
export function analysisHeaders({ now = Date.now(), result = '*' } = {}) {
  return [['Event', 'Analysis'], ['Site', 'Chess Trainer'], ['Date', pgnDate(now)], ['Round', '-'], ['White', '?'], ['Black', '?'], ['Result', result]];
}
// the ECO code (B01) of the last named position of data/openings.json the game passes through ('' when none); the names there start with it
export function ecoCode(g, openings) {
  if (!openings || !openings.n) return '';
  let code = '';
  for (const f of fensOf(g).slice(0, 41)) { const m = /^([A-E]\d\d) /.exec(openings.n[fnv(posKey(f))] || ''); if (m) code = m[1]; }
  return code;
}
// his game's file: <him>-vs-<opponent>-2026-12-21.pgn
export function fileName(g, me) { return `${safe(me) || 'me'}-vs-${safe(botName(g) || g.opp) || 'opponent'}-${g.end ? fileDate(g.end * 1000) : 'game'}.pgn`; }

/* ---------- the move text ---------- */
const clean = s => String(s).replace(/[{}]/g, ' ').replace(/\s+/g, ' ').trim();
// one move's comment: the engine's number and the clock the way Lichess writes them, then the label's word, then a note of his (a brace would end the comment)
function commentOf(m, o) {
  const bits = [];
  if (o.labels) { const e = evText(m.ev); if (e) bits.push(`[%eval ${e}]`); }
  if (o.clocks) { const c = clkText(m.clk); if (c) bits.push(`[%clk ${c}]`); }
  if (o.labels && WORD[m.label]) bits.push(WORD[m.label]);
  if (m.note) bits.push(String(m.note).replace(/\{/g, '(').replace(/\}/g, ')'));
  return bits.length ? `{${clean(bits.join(' '))}}` : '';
}
// a line of moves starting with `side` to move at move number `no` -> tokens. A Black move gets its number again when it opens a line or follows a
// comment or a variation (1... e5).
function tokens(moves, side, no, o, out = []) {
  let need = true;
  for (const m of moves) {
    if (side === 'w') out.push(`${no}.`); else if (need) out.push(`${no}...`);
    out.push(m.san + (o.labels && NAG[m.label] ? ` $${NAG[m.label]}` : ''));
    const c = commentOf(m, o); need = !!c; if (c) out.push(c);
    if (o.vars && m.vars) for (const v of m.vars) if (v && v.length) { out.push('('); tokens(v, side, no, o, out); out.push(')'); need = true; }
    if (side === 'b') no++;
    side = side === 'w' ? 'b' : 'w';
  }
  return out;
}
// the tokens as lines of at most `w` characters; a token is never cut, a move number and a "(" stay with the move after them and a ")" with the one before
function wrap(toks, w = 80) {
  const t2 = []; let open = '';
  for (const t of toks) {
    if (t === '(') open += '('; else if (t === ')') t2[t2.length - 1] += ')';
    else if (/^\d+\.+$/.test(t)) open += t + ' '; // (a move number stays with its move)
    else { t2.push(open + t); open = ''; }
  }
  const lines = []; let line = '';
  for (const t of t2) { if (line && line.length + 1 + t.length > w) { lines.push(line); line = t; } else line += (line ? ' ' : '') + t; }
  if (line) lines.push(line);
  return lines.join('\n');
}
export function movetext(startFen, moves, result = '*', o = {}) {
  const f = String(startFen || START_FEN).split(' '), side = f[1] === 'b' ? 'b' : 'w', no = parseInt(f[5], 10) || 1;
  return wrap([...tokens(moves, side, no, { vars: o.vars !== false, labels: !!o.labels, clocks: o.clocks !== false }), result], o.wrap === false ? Infinity : 80);
}

// headers + moves. opts: vars (the side lines, default on), labels (NAGs, label words and [%eval]), clocks (default on), headers: 'full' | 'min' (White, Black, Result), wrap: false (one line)
export function buildPgn({ headers, startFen = START_FEN, moves, result = null }, opts = {}) {
  let hs = headers.map(([k, v]) => [k, v]);
  const res = result || (hs.find(([k]) => k === 'Result') || [0, '*'])[1];
  if (opts.headers === 'min') hs = hs.filter(([k]) => ['White', 'Black', 'Result'].includes(k)).map(([k, v]) => [k, String(v).replace(/_/g, '-')]); // (Lichess's address bar reads "_" as a space)
  if (!isStart(startFen)) hs = [...hs.filter(([k]) => k !== 'SetUp' && k !== 'FEN'), ['SetUp', '1'], ['FEN', startFen]];
  return hs.map(([k, v]) => `[${k} "${tagVal(v)}"]`).join('\n') + '\n\n' + movetext(startFen, moves, res, opts) + '\n';
}

/* ---------- from the app's data ---------- */
const lineOf = e => (e && e.l && e.l.length ? e.l[0] : null);
// a side line of the game or of the analysis board ({ at, moves: [{ san, lab?, fen }] }) as a line of moves; `evOf(fen)` -> the first engine line of a position, or null
const varMoves = (v, evOf) => v.moves.map(m => ({ san: m.san, label: m.lab && m.lab.label, ev: evOf(m.fen) || (m.lab && m.lab.after && lineOf(m.lab.after)) || null }));
// attach the lines to the move they replace (`at` = the ply of that move); a line at the end of the game replaces nothing and is left out
export function attach(moves, vars, evOf = () => null) {
  for (const v of vars || []) { const m = v.moves && v.moves.length ? moves[v.at] : null; if (m) (m.vars || (m.vars = [])).push(varMoves(v, evOf)); }
  return moves;
}
// the moves of one of his games: its stored analysis (ev[i] is the position before ply i, so the eval after ply i is ev[i + 1]), labels, clocks, side lines
export function gameMoves(g, { LB = null, vars = [], evOf = () => null } = {}) {
  const moves = g.san.map((san, i) => ({ san, label: LB && LB[i] ? LB[i].label : null, ev: lineOf(g.ev && g.ev[i + 1]), clk: g.clk && typeof g.clk[i] === 'number' ? g.clk[i] : null }));
  return attach(moves, vars, evOf);
}
// the whole game as a PGN
export function gamePgn(g, { me = '', score = null, opening = '', eco = '', LB = null, vars = [], evOf, opts = {} } = {}) {
  return buildPgn({ headers: gameHeaders(g, { me, score, opening, eco }), startFen: g.startFen || START_FEN, moves: gameMoves(g, { LB, vars, evOf }) }, opts);
}

/* ---------- Lichess ---------- */
// The analysis board of Lichess takes the PGN in the address: /analysis/pgn/<PGN>. It reads "_" as a space and has a length limit, so the link carries a
// small PGN (names, result, moves, side lines; no comments) and gives the lines up before it gives up. A position that does not start from the
// start (a set-up) opens by its FEN. -> an address, or null when it is too long.
export const LICHESS = 'https://lichess.org/analysis';
export const LINK_MAX = 6500;
export function lichessUrl({ headers, startFen = START_FEN, moves, fen = null }, { vars = true } = {}) {
  if (!isStart(startFen)) return fen || startFen ? `${LICHESS}/${String(fen || startFen).replace(/ /g, '_')}` : null;
  for (const v of vars ? [true, false] : [false]) {
    const u = `${LICHESS}/pgn/${encodeURIComponent(buildPgn({ headers, startFen, moves }, { vars: v, labels: false, clocks: false, headers: 'min', wrap: false }).trim())}`;
    if (u.length <= LINK_MAX) return u;
  }
  return null;
}
