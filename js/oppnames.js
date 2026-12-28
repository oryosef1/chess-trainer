// The opponents' names of games that carry none (the public seed files): read from Chess.com's public month files and kept on this device
// alone (js/app.js: per account and profile, gone at sign-out). A name read this way is never written to the account or to a file:
// every place that stores a game, or something made from one, asks ownName / asStored for what it may keep. No DOM, no network of its own.
import { splitPgn } from './sync.js';

const NAMED = new WeakMap(); // a game named at run time -> the Termination it came with
export function nameGame(g, opp, term) {
  if (g.opp || !opp) return false;
  if (!NAMED.has(g)) NAMED.set(g, g.term);
  g.opp = opp; if (term) g.term = term;
  return true;
}
export const ownName = g => (NAMED.has(g) ? '' : g.opp || '');
export const asStored = g => (NAMED.has(g) ? { ...g, opp: '', term: NAMED.get(g) } : g);
// names kept on the device ({ id: [opp, term] }) on the games that lack one -> how many
export function nameAll(games, names) {
  let n = 0;
  if (names) for (const g of games) { const x = !g.opp && Object.hasOwn(names, g.id) && names[g.id]; if (x && nameGame(g, x[0], x[1])) n++; }
  return n;
}

export const wanting = g => !g.opp && !g.otb && !!g.end && !g.pending && g.site !== 'lichess' && !String(g.id).startsWith('li-'); // (otb: he left the name empty; no site knows it)
const ym = t => { const d = new Date(t * 1000); return `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };
const EDGE_S = 36 * 3600; // (a month file may go by another time zone's date: a game near the turn of a month is looked for on both sides)
export const monthsOf = g => [ym(g.end), ym(g.end - EDGE_S), ym(g.end + EDGE_S)];
export const monthUrl = (user, month) => `https://api.chess.com/pub/player/${encodeURIComponent(user)}/games/${month}/pgn`;

// the games of one month file, by their headers alone
export function readMonth(pgn, user) {
  const out = [];
  for (const b of splitPgn(pgn)) {
    const h = k => (new RegExp('\\[' + k + ' "([^"]*)"\\]').exec(b) || [])[1] || '';
    const white = h('White'), black = h('Black');
    const color = white.toLowerCase() === user ? 'w' : black.toLowerCase() === user ? 'b' : null;
    if (!color) continue;
    const url = h('Link'), end = Math.round(Date.parse(h('EndDate').replace(/\./g, '-') + 'T' + h('EndTime') + 'Z') / 1000) || 0;
    out.push({ id: url.split('/').pop(), url, end, color, opp: color === 'w' ? black : white, term: h('Termination') });
  }
  return out;
}
// the wanted games a month file names: by their id or address, else by the second they ended and his colour -> { id: [opp, term] }
export function namesIn(list, games) {
  const byId = new Map(), byUrl = new Map(), byEnd = new Map();
  for (const r of list) { if (r.id) byId.set(r.id, r); if (r.url) byUrl.set(r.url, r); if (r.end) byEnd.set(r.end + r.color, r); }
  const out = {};
  for (const g of games) {
    const r = byId.get(g.id) || (g.url && byUrl.get(g.url)) || byEnd.get(g.end + g.color);
    if (r && r.opp) out[g.id] = [r.opp, r.term];
  }
  return out;
}
// Asks Chess.com for the months that hold a game without a name, one request at a time, newest first. kept: { u, n: { id: [opp, term] },
// x: { id: 1 } } (x: looked for and not there, not asked again); keep(kept) after each month, found() after one that named a game.
// before(): waited for ahead of every request. Throws at the first failed request; what was read until then stays kept.
export async function lookUp({ games, user, fetchText, kept, keep, found = () => {}, before = () => {} }) {
  if (kept.u !== user) kept.x = {};
  kept.u = user; kept.n ||= {}; kept.x ||= {};
  let want = games.filter(g => wanting(g) && !Object.hasOwn(kept.n, g.id) && !kept.x[g.id]);
  if (!want.length) return;
  const asked = new Set();
  for (const side of [0, 1, 2]) {
    for (const month of [...new Set(want.map(g => monthsOf(g)[side]))].sort().reverse()) {
      if (asked.has(month) || !want.length) continue;
      await before();
      const got = namesIn(readMonth(await fetchText(monthUrl(user, month)), user), want);
      asked.add(month);
      if (!Object.keys(got).length) continue;
      Object.assign(kept.n, got); want = want.filter(g => !got[g.id]);
      keep(kept); found();
    }
  }
  for (const g of want) kept.x[g.id] = 1;
  keep(kept);
}
