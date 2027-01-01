// A shared game as a link (2026-12-23: whoever it is shared with sees the game by opening a link, as on chess.com).
// The whole game is inside the link, after the #: no server keeps it, nobody signs in to open it, and the part after a # is not sent to any server.
// js/pgnshare.js makes the link, js/gamepage.js opens it. Pure: no DOM. A link is something anyone can write by hand, so read() trusts
// nothing: every move must be legal, every length is checked, and anything wrong gives null.
//   #g=1<base64url of: flags, the texts, the moves, the labels, a checksum>     the plain game (game.html)
//        flags: 1 = Black at the bottom, 2 = labels, 4 = starts from a set-up position, 8 and 16 = the result
//        a move is one byte: its place in the sorted list of the position's legal moves (SAN). 40 moves with names make a link of about 260 characters.
//   #g=2<base64url of: flags, the texts, one big number, a checksum>            the game with its analysis (view.html; game.html opens it too)
//        the big number is a row of small ones, each in its own base (put / take): a move is its place among the position's legal moves (sorted
//        as e2e4 words), then how it ended, the time control, labels, accuracy, evals, best lines, reply lines, clocks, side lines. A 40 move
//        game with all of it is about 900 characters (docs/specs/2027-01-01-shared-analysis.md).
// (1 and 2 are the formats; a new format takes a new digit, old links keep opening)
import { Chess, validateFen } from '../lib/chess.js';

export const LINK_LABELS = ['', 'brilliant', 'great', 'best', 'excellent', 'good', 'book', 'forced', 'inaccuracy', 'mistake', 'miss', 'blunder']; // (the order is the format: only add at the end, 16 at most)
export const LINK_ENDS = ['', 'checkmate', 'resigned', 'time', 'abandoned', 'stalemate', 'repetition', 'agreed', 'material']; // (how the game ended; only add at the end, 16 at most)
export const LINE_PLIES = 8, SIDE_LINES = 6, SIDE_PLIES = 12;
export const LINK_MAX = 5900; // the text after "#g=" of a link with analysis: with the address in front, no link passes 6000
const RESULTS = ['*', '1-0', '0-1', '1/2-1/2'];
const TEXTS = ['white', 'black', 'whiteElo', 'blackElo', 'date', 'opening'], MAX_TEXT = 90, MAX_PLIES = 1000;
const sum = bytes => { let a = 1, b = 0; for (const x of bytes) { a = (a + x) % 251; b = (b + a) % 251; } return [a, b]; };
const b64 = bytes => { let s = ''; for (const x of bytes) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
// a text as bytes, never cut inside a letter
function textBytes(v) {
  let s = String(v ?? ''), b = new TextEncoder().encode(s);
  while (b.length > MAX_TEXT) { s = [...s].slice(0, -1).join(''); b = new TextEncoder().encode(s); }
  return b;
}
// flags, texts, the set-up position and the number of moves: the same in both formats
function head(g, lab) {
  const out = [(g.flip ? 1 : 0) | (lab ? 2 : 0) | (g.startFen ? 4 : 0) | (Math.max(0, RESULTS.indexOf(g.result)) << 3)];
  for (const v of [...TEXTS.map(k => g[k]), ...(g.startFen ? [g.startFen] : [])]) { const b = textBytes(v); out.push(b.length, ...b); }
  out.push(g.san.length >> 8, g.san.length & 255);
  return out;
}

/* ---------- format 2: the small numbers ---------- */
const alg = i => 'abcdefgh'[i & 15] + (8 - (i >> 4));
// the legal moves of a position as e2e4 words, sorted (this order is the format)
const ucis = c => c._moves({ legal: true }).map(m => alg(m.from) + alg(m.to) + (m.promotion || '')).sort();
const play = (c, u) => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
// one number made of many, each in its own base
function writer() {
  const d = [];
  return {
    put(v, base) { if (!Number.isInteger(v) || v < 0 || v >= base) throw new Error(`${v} in ${base}`); d.push(v, base); },
    bytes() { let x = 0n; for (let i = d.length - 2; i >= 0; i -= 2) x = x * BigInt(d[i + 1]) + BigInt(d[i]); const out = []; for (; x; x >>= 8n) out.push(Number(x & 255n)); return out; },
  };
}
function reader(bytes) {
  let h = ''; for (let i = bytes.length - 1; i >= 0; i--) h += bytes[i].toString(16).padStart(2, '0');
  let x = BigInt('0x' + (h || '0'));
  return { take(base) { const b = BigInt(base), v = Number(x % b); x /= b; return v; }, done: () => x === 0n };
}
// an eval as the review writes it: tenths of a pawn (the text "+1.4" is what must come back), a mate as a mate. "+0.0", "0.0" and "-0.0" are three
const tenths = v => Math.max(-1000, Math.min(1000, Math.round(Number((v / 100).toFixed(1)) * 10)));
const NEAR = 10;
function putEv(w, st, line) {
  if (!line || (line.t !== 'c' && line.t !== 'm') || !Number.isFinite(line.v)) return w.put(0, 5);
  if (line.t === 'm') { w.put(3, 5); w.put(line.v > 0 ? 0 : 1, 2); return w.put(Math.min(255, Math.abs(Math.round(line.v))), 256); }
  const t = tenths(line.v);
  if (t === 0) { w.put(4, 5); w.put(Math.sign(line.v) + 1, 3); }
  else if (Math.abs(t - st.last) <= NEAR) { w.put(1, 5); w.put(t - st.last + NEAR, 2 * NEAR + 1); }
  else { w.put(2, 5); w.put(t + 1000, 2001); }
  st.last = t;
}
function takeEv(r, st) {
  const k = r.take(5);
  if (k === 0) return null;
  if (k === 3) { const neg = r.take(2), v = r.take(256); return { t: 'm', v: neg ? -v : v }; }
  if (k === 4) { const s = r.take(3) - 1; st.last = 0; return { t: 'c', v: s }; }
  const t = k === 1 ? st.last + r.take(2 * NEAR + 1) - NEAR : r.take(2001) - 1000;
  if (Math.abs(t) > 1000) throw new Error('eval');
  st.last = t; return { t: 'c', v: t * 10 };
}
// the time control: "600", "900+10" or "1/86400" (a day a move); anything else is none
function putTc(w, tc) {
  const m = /^(\d+)(?:\+(\d+))?$/.exec(tc || ''), d = /^1\/(\d+)$/.exec(tc || '');
  if (m && +m[1] < 2 ** 18 && +(m[2] || 0) < 1024) { w.put(1, 3); w.put(+m[1], 2 ** 18); w.put(+(m[2] || 0), 1024); }
  else if (d && +d[1] < 2 ** 24) { w.put(2, 3); w.put(+d[1], 2 ** 24); }
  else w.put(0, 3);
}
function takeTc(r) {
  const k = r.take(3);
  if (k === 2) return `1/${r.take(2 ** 24)}`;
  if (k !== 1) return '';
  const b = r.take(2 ** 18), i = r.take(1024); return i ? `${b}+${i}` : `${b}`;
}
const baseOf = tc => (/^\d+(\+\d+)?$/.test(tc || '') ? parseInt(tc, 10) : 0);
// a clock as it is shown: whole seconds, tenths under ten (js/rvtime.js clockText); mostly a few seconds under the same player's last one
const shown = c => (c >= 10 ? Math.round(c) : Math.round(c * 10) / 10);
function putClk(w, prev, i, c) {
  if (typeof c !== 'number' || !(c >= 0) || c >= 20000) return w.put(0, 4);
  const s = shown(c), d = prev[i & 1] - s; prev[i & 1] = s;
  if (s >= 10 && Number.isInteger(d) && d >= -40 && d < 88) { w.put(1, 4); w.put(d + 40, 128); }
  else if (Number.isInteger(s)) { w.put(2, 4); w.put(s, 2 ** 20); }
  else { w.put(3, 4); w.put(Math.round(s * 10), 200000); }
}
function takeClk(r, prev, i) {
  const k = r.take(4);
  if (!k) return null;
  const s = k === 1 ? prev[i & 1] - (r.take(128) - 40) : k === 2 ? r.take(2 ** 20) : r.take(200000) / 10;
  if (!(s >= 0)) throw new Error('clock');
  return (prev[i & 1] = s);
}

/* ---------- format 2: write ---------- */
const labelNo = l => Math.max(0, LINK_LABELS.indexOf(l || ''));
// the longest start of `line` that is legal from `fen`, at most `max` moves -> their places and words
function legalLine(fen, line, max) {
  const c = new Chess(fen), out = [];
  for (const u of (line || []).slice(0, max)) {
    const all = ucis(c); let i = all.indexOf(u);
    if (i < 0 && u && u.length === 4) i = all.indexOf(u + 'q'); // (a promotion written without its piece)
    if (i < 0) break;
    out.push({ i, base: all.length, uci: all[i] }); play(c, all[i]);
  }
  return out;
}
const putMoves = (w, line) => { for (const m of line) w.put(m.i, m.base); };
function putLines(w, lines, fenAt, n) {
  w.put(lines ? 1 : 0, 2); if (!lines) return;
  for (let i = 0; i < n; i++) {
    const L = lines[i] ? legalLine(fenAt(i), lines[i], LINE_PLIES) : [];
    w.put(L.length ? 1 : 0, 2); if (!L.length) continue;
    w.put(L.length - 1, LINE_PLIES); putMoves(w, L);
  }
}
// `parts`: which of the optional parts go in (a link too long loses them one by one)
function write2(g, parts) {
  const a = g.ana, n = g.san.length, c = g.startFen ? new Chess(g.startFen) : new Chess(), fens = [c.fen()], w = writer(), ev = { last: 0 };
  for (const san of g.san) {
    const all = ucis(c), m = c.move(san), i = all.indexOf(m.from + m.to + (m.promotion || ''));
    if (i < 0) return null;
    w.put(i, all.length); fens.push(c.fen());
  }
  w.put(Math.max(0, LINK_ENDS.indexOf(a.end || '')), 16);
  putTc(w, a.tc);
  const lab = !!(g.labels && g.labels.some(Boolean));
  w.put(lab ? 1 : 0, 2); if (lab) for (let i = 0; i < n; i++) w.put(labelNo(g.labels[i]), 16);
  const acc = a.acc && (a.acc.w != null || a.acc.b != null) ? a.acc : null, pct = x => (x == null ? 1001 : Math.max(0, Math.min(1000, Math.round(Number(x.toFixed(1)) * 10))));
  w.put(acc ? 1 : 0, 2); if (acc) { w.put(pct(acc.w), 1002); w.put(pct(acc.b), 1002); }
  const evs = a.ev && a.ev.some(Boolean) ? a.ev : null;
  w.put(evs ? 1 : 0, 2); if (evs) for (let i = 0; i <= n; i++) putEv(w, ev, evs[i]);
  putLines(w, parts.best && a.best && a.best.some(Boolean) ? a.best : null, i => fens[i], n);
  putLines(w, parts.reply && a.reply && a.reply.some(Boolean) ? a.reply : null, i => fens[i + 1], n);
  const clk = parts.clk && a.clk && a.clk.some(x => typeof x === 'number') ? a.clk : null;
  w.put(clk ? 1 : 0, 2); if (clk) { const prev = [baseOf(a.tc), baseOf(a.tc)]; for (let i = 0; i < n; i++) putClk(w, prev, i, clk[i]); }
  const vars = !parts.vars ? [] : (a.vars || []).filter(v => v.at >= 0 && v.at <= n).map(v => ({ v, L: legalLine(fens[v.at], v.moves.map(m => m.uci), SIDE_PLIES) })).filter(x => x.L.length).slice(0, SIDE_LINES);
  w.put(vars.length, SIDE_LINES + 1);
  for (const { v, L } of vars) {
    w.put(v.at, n + 1); w.put(L.length - 1, SIDE_PLIES);
    L.forEach((m, k) => { w.put(m.i, m.base); w.put(labelNo(v.moves[k].label), 16); putEv(w, ev, v.moves[k].ev); });
  }
  const out = [...head(g, false), ...w.bytes()];
  return '2' + b64([...out, ...sum(out)]);
}
const ALL = { vars: true, clk: true, reply: true, best: true };
// side lines go first, then clocks, then the reply lines, and last the best lines
const DROPS = ['vars', 'clk', 'reply', 'best'];

// { white, black, whiteElo, blackElo, date, opening, result, flip, startFen?, san: [...], labels?: [label or null], ana? } -> the text after "#g=",
// or null when it is no game. With ana it is format 2: { end, tc, acc: { w, b } | null, ev: [line | null] (one more than the moves),
// best: [uci moves | null] (from the position before each move), reply: [uci moves | null] (from the position after it), clk: [seconds | null] | null,
// vars: [{ at, moves: [{ uci, label, ev }] }] }, a line being { t: 'c' | 'm', v } in White's view. max: the length to stay under.
export function pack(g, { max = LINK_MAX } = {}) {
  try {
    if (!g.san.length || g.san.length > MAX_PLIES) return null;
    if (g.ana) {
      const parts = { ...ALL };
      let p = write2(g, parts);
      for (const k of DROPS) { if (!p || p.length <= max) break; parts[k] = false; p = write2(g, parts); }
      return p && p.length <= 6001 ? p : null; // (1 for the format digit, 6000 read() takes)
    }
    const c = g.startFen ? new Chess(g.startFen) : new Chess(), lab = !!(g.labels && g.labels.some(Boolean));
    const out = head(g, lab);
    for (const s of g.san) { const all = c.moves().sort(), i = all.indexOf(c.move(s).san); if (i < 0) return null; out.push(i); }
    if (lab) for (let i = 0; i < g.san.length; i += 2) out.push(labelNo(g.labels[i]) << 4 | labelNo(g.labels[i + 1]));
    return '1' + b64([...out, ...sum(out)]);
  } catch (e) { return null; }
}

/* ---------- read ---------- */
function takeMoves(r, fen, len) {
  const c = new Chess(fen), out = [];
  for (let k = 0; k < len; k++) {
    const all = ucis(c); if (!all.length) throw new Error('no move there');
    const uci = all[r.take(all.length)], m = play(c, uci);
    out.push({ uci, san: m.san, fen: c.fen() });
  }
  return out;
}
function takeLines(r, fenAt, n) {
  if (!r.take(2)) return null;
  const out = [];
  for (let i = 0; i < n; i++) out.push(r.take(2) ? takeMoves(r, fenAt(i), r.take(LINE_PLIES) + 1).map(m => m.uci) : null);
  return out;
}
const label = r => { const x = r.take(16); if (x >= LINK_LABELS.length) throw new Error('label'); return LINK_LABELS[x] || null; };
function read2(g, r, n) {
  const c = g.startFen ? new Chess(g.startFen) : new Chess(), ev = { last: 0 };
  g.fens = [c.fen()];
  for (let i = 0; i < n; i++) {
    const all = ucis(c); if (!all.length) return null;
    const uci = all[r.take(all.length)], m = play(c, uci);
    g.san.push(m.san); g.uci.push(uci); g.fens.push(c.fen());
  }
  const end = r.take(16); if (end >= LINK_ENDS.length) return null;
  const a = g.ana = { end: LINK_ENDS[end], tc: takeTc(r), acc: null, ev: null, best: null, reply: null, clk: null, vars: [] };
  if (r.take(2)) g.labels = Array.from({ length: n }, () => label(r));
  if (r.take(2)) { const p = () => { const x = r.take(1002); return x > 1000 ? null : x / 10; }; a.acc = { w: p(), b: p() }; }
  if (r.take(2)) a.ev = Array.from({ length: n + 1 }, () => takeEv(r, ev));
  a.best = takeLines(r, i => g.fens[i], n);
  a.reply = takeLines(r, i => g.fens[i + 1], n);
  if (r.take(2)) { const prev = [baseOf(a.tc), baseOf(a.tc)]; a.clk = Array.from({ length: n }, (_, i) => takeClk(r, prev, i)); }
  const nv = r.take(SIDE_LINES + 1);
  for (let j = 0; j < nv; j++) {
    const at = r.take(n + 1), len = r.take(SIDE_PLIES) + 1, q = new Chess(g.fens[at]), moves = [];
    for (let k = 0; k < len; k++) {
      const all = ucis(q); if (!all.length) return null;
      const uci = all[r.take(all.length)], m = play(q, uci);
      moves.push({ uci, san: m.san, fen: q.fen(), label: label(r), ev: takeEv(r, ev) });
    }
    a.vars.push({ at, moves });
  }
  return r.done() ? g : null;
}

// the text after "#g=" -> the game as pack took it, with fens (one more than the moves) and uci (and ana, for a link with analysis: ev entries null
// where there is none, best and reply lines as uci words, vars' moves with uci, san, fen, label, ev); null for a link that is cut, changed or no game
export function read(text) {
  try {
    if (!/^[12][A-Za-z0-9_-]{8,6000}$/.test(text)) return null;
    const fmt = text[0], all = unb64(text.slice(1)), body = all.slice(0, -2), [a, b] = sum(body);
    if (all[all.length - 2] !== a || all[all.length - 1] !== b) return null;
    let at = 0; const byte = () => { if (at >= body.length) throw new Error('cut'); return body[at++]; };
    const str = () => { const n = byte(); if (n > MAX_TEXT || at + n > body.length) throw new Error('cut'); return new TextDecoder().decode(body.slice(at, at += n)); };
    const flags = byte(), g = { flip: !!(flags & 1), result: RESULTS[flags >> 3 & 3], startFen: null, san: [], uci: [], labels: null };
    for (const k of TEXTS) g[k] = str();
    if (flags & 4) { g.startFen = str(); if (!validateFen(g.startFen).ok) return null; }
    const n = byte() << 8 | byte();
    if (!n || n > MAX_PLIES) return null;
    if (fmt === '2') return read2(g, reader(body.slice(at)), n);
    const c = g.startFen ? new Chess(g.startFen) : new Chess();
    g.fens = [c.fen()];
    for (let i = 0; i < n; i++) { const m = c.move(c.moves().sort()[byte()]); g.san.push(m.san); g.uci.push(m.from + m.to + (m.promotion || '')); g.fens.push(c.fen()); }
    if (flags & 2) { g.labels = []; for (let i = 0; i < n; i += 2) { const x = byte(); g.labels.push(LINK_LABELS[x >> 4] || null, LINK_LABELS[x & 15] || null); } g.labels.length = n; }
    return at === body.length ? g : null;
  } catch (e) { return null; }
}

// from the Share sheet's own data: PGN headers [[tag, value]], the moves and who sits at the bottom -> the whole address, or null.
// With `ana` (pack's) it is a link with the analysis: view.html, a page no installed older copy of the app holds, so it is never answered by the
// old page that cannot read format 2 (the new page's files are fetched by their release).
export function gameLink({ headers, startFen = null, san, labels = null, flip = false, ana = null }, base) {
  const h = Object.fromEntries(headers), std = !startFen || startFen === new Chess().fen(), no = v => (v === '?' ? '' : v);
  const p = pack({ white: no(h.White), black: no(h.Black), whiteElo: h.WhiteElo, blackElo: h.BlackElo, date: /\?/.test(h.Date || '?') ? '' : h.Date.replace(/\./g, '-'), opening: h.Opening, result: h.Result, flip, startFen: std ? null : startFen, san, labels, ana });
  return p && `${new URL(ana ? 'view.html' : 'game.html', base).href}#g=${p}`;
}
