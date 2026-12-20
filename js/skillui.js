// What the Skills page shows (docs/specs/2026-12-18-skills.md, "The Skills page"): each skill as an estimated rating, its trend and the moments
// behind it. Pure: no DOM, no store. The numbers are js/skills.js's and js/stats.js's (skillsNow, skillWeekly, skillMoments); nothing here
// computes a skill again, it only says them in the units he knows (a rating, a change, a move in a game).
import { fensOf, uciToSan } from './core.js';
import { explain } from './explain.js';
import { MIN_DUELS } from './skills.js';

const FEW_RATE = 10; // Converting: under this many games at 80%+ there is no rate to show
export const round10 = x => Math.round(x / 10) * 10;
// A skill as one number he knows. 'rated': his rating plus the gap, to 10, with the band's half-width (se) and a word for it (firm, fair, rough);
// 'rate': Converting's plain win rate in his won positions; 'few': not enough games yet. R is stats.js skillsNow.
export function estimate(R, id) {
  if (id === 'converting') {
    const c = R.conv; if (c.n < FEW_RATE) return { id, state: 'few', n: c.n };
    const p = c.won / c.n, se = Math.sqrt(Math.max(p * (1 - p), 0.04) / c.n) * 100;
    return { id, state: 'rate', rate: Math.round(p * 100), won: c.won, n: c.n, se: Math.max(1, Math.round(se)), conf: se < 5 ? 'firm' : se < 9 ? 'fair' : 'rough', D: 0 };
  }
  const r = R.rows[id];
  if (!r || r.n < MIN_DUELS || r.D == null || !R.rating) return { id, state: 'few', n: r ? r.n : 0 };
  return { id, state: 'rated', rating: round10(R.rating + r.D), D: r.D, se: Math.max(10, round10(r.se)), conf: r.se < 35 ? 'firm' : r.se < 60 ? 'fair' : 'rough', n: r.n, word: r.word };
}
// The skills weakest first: the rated ones by their gap (Converting counts as at his level), "not enough games" last, ties in the fixed order.
export function weakestFirst(ids, ests) {
  const at = i => ids.indexOf(i);
  return ids.slice().sort((a, b) => {
    const x = ests[a], y = ests[b], fx = x.state === 'few', fy = y.state === 'few';
    return fx !== fy ? (fx ? 1 : -1) : fx ? at(a) - at(b) : (x.D || 0) - (y.D || 0) || at(a) - at(b);
  });
}
// The trend of one skill from stats.js skillWeekly: the value at each week (his rating plus the gap; Converting its rate), oldest first, null where
// there are too few games; the change from the oldest point 2 to 4 weeks back to now, to 10 (Converting to 1 point); noise: the change is inside
// the two bands; gap: the change of the gap alone (his rating's growth taken out), to 10. -> { vals, delta, weeks, noise, gap } (delta null: no earlier point to compare with, or no point now)
export function trendOf(weekly, id) {
  const conv = id === 'converting';
  const pts = weekly.map(p => {
    if (conv) return p.conv ? { v: p.conv.rate, se: p.conv.se } : null;
    const r = p.rows[id]; return r && p.rating ? { v: p.rating + r.D, se: r.se, D: r.D } : null;
  });
  const n = pts.length, now = pts[n - 1];
  let at = -1; for (let i = Math.max(0, n - 5); i <= n - 3; i++) if (pts[i]) { at = i; break; }
  const vals = pts.map(p => (p ? p.v : null));
  if (!now || at < 0) return { vals, delta: null, weeks: 0, noise: false, gap: null };
  const raw = now.v - pts[at].v, delta = conv ? Math.round(raw) : round10(raw);
  return { vals, delta, weeks: n - 1 - at, noise: Math.abs(raw) < Math.hypot(now.se, pts[at].se), gap: conv ? null : round10(now.D - pts[at].D) };
}
// his own rating's change over the same weeks, to 10 (the page says it beside a rising skill: a skill rises with his rating)
export function ratingMoved(weekly, weeks) {
  const n = weekly.length, a = weekly[n - 1 - weeks], b = weekly[n - 1];
  return a && b && a.rating && b.rating ? round10(b.rating - a.rating) : null;
}

/* ---------- pictures: SVG strings, the caller escapes nothing in them (numbers only) ---------- */
// A sparkline of the weekly values (null leaves a gap), the last one marked; '' with fewer than two points. A flat line is drawn flat: the scale
// is never under `min` points tall, so a wiggle of 10 points does not look like a collapse.
export function spark(vals, { w = 64, h = 24, min = 60, dots = false } = {}) {
  const real = vals.filter(v => v != null); if (real.length < 2) return '';
  const lo = Math.min(...real), hi = Math.max(...real), span = Math.max(min, hi - lo), mid = (hi + lo) / 2, top = mid + span / 2, pad = 3;
  const x = i => (pad + i / (vals.length - 1) * (w - 2 * pad)).toFixed(1), y = v => (pad + (top - v) / span * (h - 2 * pad)).toFixed(1);
  let d = '', pen = false;
  vals.forEach((v, i) => { if (v == null) { pen = false; return; } d += `${pen ? 'L' : 'M'}${x(i)} ${y(v)}`; pen = true; });
  let last = vals.length - 1; while (vals[last] == null) last--;
  const pts = dots ? vals.map((v, i) => (v == null ? '' : `<circle cx="${x(i)}" cy="${y(v)}" r="2" fill="currentColor" opacity=".45"/>`)).join('') : '';
  return `<svg class="skspark" viewBox="0 0 ${w} ${h}" dir="ltr" aria-hidden="true" focusable="false"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>${pts}<circle cx="${x(last)}" cy="${y(vals[last])}" r="3" fill="currentColor"/></svg>`;
}
const PIECE = { p: 'p', n: 'n', b: 'b', r: 'r', q: 'q', k: 'k' };
// A small static board for a moment: the position before his move from his side, his move (an arrow in the accent) and the better one (green).
// bt: the board colours' name (looks.js classicBoard), the pieces are the standard sprite.
export function miniBoard(fen, color, uci, bestUci, bt = 'green') {
  const rows = String(fen).split(' ')[0].split('/'), flip = color === 'b', S = 40, sq = (f, r) => (flip ? [7 - f, 7 - r] : [f, r]);
  let s = '';
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) { const [x, y] = sq(f, r); s += `<rect x="${x * S}" y="${y * S}" width="${S}" height="${S}" class="${(f + r) % 2 ? 'd' : 'l'}"/>`; }
  rows.forEach((row, r) => { let f = 0; for (const ch of row) { if (/\d/.test(ch)) { f += +ch; continue; } const [x, y] = sq(f, r), w = ch === ch.toUpperCase() ? 'w' : 'b'; s += `<use href="lib/cm-assets/pieces/standard.svg#${w}${PIECE[ch.toLowerCase()]}" x="${x * S}" y="${y * S}"/>`; f++; } });
  const at = u => { const f = u.charCodeAt(0) - 97, r = 8 - +u[1], [x, y] = sq(f, r); return [x * S + S / 2, y * S + S / 2]; };
  // an arrow is a line and a drawn head (no marker ids: a page holds many boards)
  const arrow = (u, cls) => {
    if (!u || u.length < 4) return '';
    const [x1, y1] = at(u.slice(0, 2)), [x2, y2] = at(u.slice(2, 4)), L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L, h = 26, w = 15;
    const bx = x2 - ux * h, by = y2 - uy * h;
    return `<line class="${cls}" x1="${x1}" y1="${y1}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}"/><path class="${cls}" d="M${x2} ${y2}L${(bx - uy * w).toFixed(1)} ${(by + ux * w).toFixed(1)}L${(bx + uy * w).toFixed(1)} ${(by - ux * w).toFixed(1)}z"/>`;
  };
  return `<svg class="skmb" style="--a:var(--bt-${bt}-l);--b:var(--bt-${bt}-d)" viewBox="0 0 320 320" aria-hidden="true" focusable="false">${s}${arrow(bestUci, 'bs')}${arrow(uci, 'mv')}</svg>`;
}

/* ---------- a moment of his own game ---------- */
// One moment behind a number: the move (game g at ply), its position, the better move, the loss and one line on what went wrong, which is
// the first sentence of the coach's own explanation of that move (js/explain.js) when the classifier has an event there. event: the classifyGame
// event at that ply or null; label: labelGame's entry for it or null.
export function momentOf(g, ply, event = null, label = null) {
  const fens = fensOf(g), uci = g.uci[ply], bu = g.ev[ply] && g.ev[ply].b, best = bu && bu !== uci ? uciToSan(fens[ply], bu) : null;
  let line = '';
  if (event) { try { line = (explain(g, event).lines || []).find(t => t && !/^Here is what happens/.test(t)) || ''; } catch (e) { line = ''; } }
  const loss = event ? Math.round(event.drop) : label && label.loss != null ? Math.round(label.loss) : null;
  const clk = g.clk && g.clk[ply] != null ? Math.round(g.clk[ply]) : null;
  return { ply, moveNo: Math.floor(ply / 2) + 1, black: ply % 2 === 1, san: g.san[ply], uci, bestUci: bu && bu !== uci ? bu : null, best, fen: fens[ply], line, loss, kind: event ? event.kind : null, clk };
}
export const clockText = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
