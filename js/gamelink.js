// A shared game as a link (Or, 2026-12-23: "i want who i shared with to be able to see the game by clicking a link like in chess.com").
// The whole game is inside the link, after the #: no server keeps it, nobody signs in to open it, and the part after a # is not sent to any server.
// js/pgnshare.js makes the link, game.html (js/gamepage.js) opens it. Pure: no DOM. A link is something anyone can write by hand, so read() trusts
// nothing: every move must be legal, every length is checked, and anything wrong gives null.
//   #g=1<base64url of: flags, the texts, the moves, the labels, a checksum>     (1 = the format; a new format takes a new digit, old links keep opening)
//   flags: 1 = Black at the bottom, 2 = labels, 4 = starts from a set-up position, 8 and 16 = the result
//   a move is one byte: its place in the sorted list of the position's legal moves. 40 moves with names make a link of about 260 characters.
import { Chess, validateFen } from '../lib/chess.js';

export const LINK_LABELS = ['', 'brilliant', 'great', 'best', 'excellent', 'good', 'book', 'forced', 'inaccuracy', 'mistake', 'miss', 'blunder']; // (the order is the format: only add at the end, 16 at most)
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

// { white, black, whiteElo, blackElo, date, opening, result, flip, startFen?, san: [...], labels?: [label or null] } -> the text after "#g=", or null when it is no game
export function pack(g) {
  try {
    if (!g.san.length || g.san.length > MAX_PLIES) return null;
    const c = g.startFen ? new Chess(g.startFen) : new Chess(), lab = !!(g.labels && g.labels.some(Boolean));
    const out = [(g.flip ? 1 : 0) | (lab ? 2 : 0) | (g.startFen ? 4 : 0) | (Math.max(0, RESULTS.indexOf(g.result)) << 3)];
    for (const v of [...TEXTS.map(k => g[k]), ...(g.startFen ? [g.startFen] : [])]) { const b = textBytes(v); out.push(b.length, ...b); }
    out.push(g.san.length >> 8, g.san.length & 255);
    for (const s of g.san) { const all = c.moves().sort(), i = all.indexOf(c.move(s).san); if (i < 0) return null; out.push(i); }
    if (lab) for (let i = 0; i < g.san.length; i += 2) { const n = k => Math.max(0, LINK_LABELS.indexOf(g.labels[k] || '')); out.push(n(i) << 4 | n(i + 1)); }
    return '1' + b64([...out, ...sum(out)]);
  } catch (e) { return null; }
}

// the text after "#g=" -> the game as pack took it, with fens (one more than the moves) and uci; null for a link that is cut, changed or no game
export function read(text) {
  try {
    if (!/^1[A-Za-z0-9_-]{8,6000}$/.test(text)) return null;
    const all = unb64(text.slice(1)), body = all.slice(0, -2), [a, b] = sum(body);
    if (all[all.length - 2] !== a || all[all.length - 1] !== b) return null;
    let at = 0; const byte = () => { if (at >= body.length) throw new Error('cut'); return body[at++]; };
    const str = () => { const n = byte(); if (n > MAX_TEXT || at + n > body.length) throw new Error('cut'); return new TextDecoder().decode(body.slice(at, at += n)); };
    const flags = byte(), g = { flip: !!(flags & 1), result: RESULTS[flags >> 3 & 3], startFen: null, san: [], uci: [], labels: null };
    for (const k of TEXTS) g[k] = str();
    if (flags & 4) { g.startFen = str(); if (!validateFen(g.startFen).ok) return null; }
    const c = g.startFen ? new Chess(g.startFen) : new Chess(), n = byte() << 8 | byte();
    if (!n || n > MAX_PLIES) return null;
    g.fens = [c.fen()];
    for (let i = 0; i < n; i++) { const m = c.move(c.moves().sort()[byte()]); g.san.push(m.san); g.uci.push(m.from + m.to + (m.promotion || '')); g.fens.push(c.fen()); }
    if (flags & 2) { g.labels = []; for (let i = 0; i < n; i += 2) { const x = byte(); g.labels.push(LINK_LABELS[x >> 4] || null, LINK_LABELS[x & 15] || null); } g.labels.length = n; }
    return at === body.length ? g : null;
  } catch (e) { return null; }
}

// from the Share sheet's own data: PGN headers [[tag, value]], the moves and who sits at the bottom -> the whole address, or null
export function gameLink({ headers, startFen = null, san, labels = null, flip = false }, base) {
  const h = Object.fromEntries(headers), std = !startFen || startFen === new Chess().fen(), no = v => (v === '?' ? '' : v);
  const p = pack({ white: no(h.White), black: no(h.Black), whiteElo: h.WhiteElo, blackElo: h.BlackElo, date: /\?/.test(h.Date || '?') ? '' : h.Date.replace(/\./g, '-'), opening: h.Opening, result: h.Result, flip, startFen: std ? null : startFen, san, labels });
  return p && `${new URL('game.html', base).href}#g=${p}`;
}
