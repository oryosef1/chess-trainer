// The clocks of a game, for the review (Or 2026-12-18: "make times and stuff look better"): pure helpers, no DOM.
// g.clk[i] is the mover's clock after ply i (seconds, tenths); g.tc is "600+5" (seconds + increment per move) or "1/86400" (daily: no clock shown).
export const baseOf = tc => { const b = +String(tc ?? '').split('+')[0]; return Number.isFinite(b) && b > 0 ? b : null; };
export const incOf = tc => { const i = +(String(tc ?? '').split('+')[1] || 0); return Number.isFinite(i) && i > 0 ? i : 0; };
export const hasClocks = g => Array.isArray(g.clk) && g.clk.some(x => typeof x === 'number');
export const LONG_THINK = 30, TROUBLE = 60; // a move that took this many seconds is a long think; a clock under this many seconds is time trouble

// the clock of colour `col` ('w' | 'b') after `n` plies: its last stored one, else the start time; null when nothing is known
export function clockAt(g, col, n) {
  for (let i = Math.min(n, g.clk.length) - 1; i >= 0; i--) if ((i % 2 === 0) === (col === 'w') && typeof g.clk[i] === 'number') return g.clk[i];
  return baseOf(g.tc);
}
// the seconds spent on ply i (0-based): the mover's clock before it, plus the increment, less the clock after it; null when unknown
export function spentAt(g, i) {
  const c = g.clk && g.clk[i]; if (typeof c !== 'number') return null;
  const p = i >= 2 ? g.clk[i - 2] : baseOf(g.tc); if (typeof p !== 'number') return null;
  return Math.max(0, Math.round((p - c + incOf(g.tc)) * 10) / 10);
}
// a colour's time numbers: { n: moves with a time, avg, longest: { ply, s } | null, left: its clock at the end | null }
export function timeStats(g, col) {
  const xs = []; for (let i = col === 'w' ? 0 : 1; i < g.san.length; i += 2) { const s = spentAt(g, i); if (s != null) xs.push({ ply: i, s }); }
  const left = g.clk && g.clk.length ? clockAt(g, col, g.san.length) : null;
  return { n: xs.length, avg: xs.length ? xs.reduce((a, x) => a + x.s, 0) / xs.length : null, longest: xs.length ? xs.reduce((m, x) => (x.s > m.s ? x : m)) : null, left: typeof left === 'number' ? left : null };
}
// "9:54", "1:02:03", and tenths under ten seconds ("0:07.4"): what a clock shows
export function clockText(s) {
  if (s == null || !Number.isFinite(s)) return '–';
  if (s < 10) return `0:0${Math.max(0, s).toFixed(1)}`;
  s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`;
}
// the time of one move: "4s" under a minute ("4 שנ׳" in Hebrew), else as a clock
export function spentText(s, he = false) {
  if (s == null || !Number.isFinite(s)) return '–';
  if (s < 0.5) return he ? 'פחות משנ׳' : '<1s';
  if (s < 59.5) return `${Math.round(s)}${he ? ' שנ׳' : 's'}`;
  return clockText(s);
}
// 'long' (a long think), 'trouble' (made with under a minute left), or '' for the pill of a move
export const spentTone = (s, left) => (left != null && left < TROUBLE ? 'trouble' : s != null && s >= LONG_THINK ? 'long' : '');
