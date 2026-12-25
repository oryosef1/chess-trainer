// Skill ratings and insights (docs/specs/2026-12-18-skills.md). Pure: no DOM, no store.
// - skillFacts: one game's facts, both sides alike, lens by lens (made once a game in js/skillwork.js, a module worker, and kept on the game
//   document as skf with skfv = SKV.CLSV.LABV);
// - duelOf, gapOf, skillsAt: the duels of a window and the gap of each skill against his rating;
// - skillTrend, weeklyPick, insights, skillEntry: the week ends, the skill of the week, the sentences' facts and the day plan's entry.
// The windows ("your last 4 weeks", the week ends) and the names are js/stats.js's: it calls these with them and exposes them.
import { fensOf, CLSV, resultScore, classifyGame, classifyGameAsync } from './core.js';
import { LABV, sigOf, labelGame, labelGameAsync, accuracy } from './review.js';
import { lineOk } from './pv.js';

// the facts' own rule version: a change of it, of the classification (CLSV) or of the labels (LABV) makes every game's facts again
export const SKV = 2; // 2: the signature hashes the stored lines (factsSig); closed-account games left out of the duels
export const SKFV = `${SKV}.${CLSV}.${LABV}`;
const DAY = 864e5;

/* ---------- the skills ---------- */
// the fixed order of the card; the rows with a track (all but Converting); the skills the week may pick (not All moves, not Converting)
export const ORDER = ['all', 'openings', 'tactics', 'threats', 'calculation', 'positional', 'endgames', 'converting', 'time'];
export const TRACK = ORDER.filter(id => id !== 'converting');
export const PICKABLE = TRACK.filter(id => id !== 'all');
export const MIN_DUELS = 15; // under it: "Not enough games yet"
export const EVEN = 2;       // a duel is even when the two losses are within 2
// lens: the key of the game's facts; min: the larger of the two losses a duel needs
export const SKILLS = {
  all: { lens: 'x', min: 0 },
  openings: { lens: 'o', min: 5 },
  tactics: { lens: 't', min: 8 },
  threats: { lens: 'h', min: 8 },
  calculation: { lens: 'c', min: 8 },
  positional: { lens: 'p', min: 8 },
  endgames: { lens: 'e', min: 5 },
  converting: { lens: 'w' },
  time: { lens: 'm', min: 8 },
};
// classification kinds (core.js classifyGame, by e.kind: the same code reads both sides) to skills; 'missed' after his blunder is no skill's
export const EVENT_SKILL = { tactic: 'tactics', missed: 'tactics', hung: 'threats', ignored: 'threats', miscount: 'calculation', trade: 'calculation', deep: 'positional', endgame: 'endgames', slip: 'converting' };
const EV_LENS = {
  t: e => e.kind === 'tactic' || (e.kind === 'missed' && !e.oppJustBlundered),
  h: e => e.kind === 'hung' || e.kind === 'ignored',
  c: e => e.kind === 'miscount' || e.kind === 'trade',
  p: e => e.kind === 'deep',
};
export const inLens = e => EV_LENS.t(e) || EV_LENS.h(e) || EV_LENS.c(e) || EV_LENS.p(e);
// the weekly focus spots (js/stats.js FIX_KEY keys, and the opening and clock spots) to skills: a spot of the picked skill is tagged instead of an entry
export const FOCUS_SKILL = { tactic: 'tactics', missed: 'tactics', hung: 'threats', ignored: 'threats', miscount: 'calculation', endgame: 'endgames', slip: 'converting', punish: 'converting', clock: 'time' };
export const focusSkill = key => (String(key).startsWith('op:') ? 'openings' : FOCUS_SKILL[key] || null);
// the pace kinds (js/plan.js) to skills: the minutes a session trains (daily().ss). A kind that trains several (a lesson, a position) passes its skill.
export const KIND_SKILL = { card: 'openings', newmove: 'openings', spar: 'openings', puzzle: 'tactics', missed: 'tactics', bc: 'threats', thr: 'threats', rc: 'threats', reply: 'threats', swap: 'calculation', calc: 'calculation', bforce: 'calculation', endgame: 'endgames', rookend: 'endgames', rookc: 'endgames', pun: 'converting', convlesson: 'converting', struct: 'positional', structrev: 'positional', slow: 'calculation' };
// the skill-of-the-week entry: its task (the app says which have material), block, pace kind and items; the first task with material wins
export const ENTRY = {
  openings: [{ task: 'cards', block: 'openings', kind: 'card', n: 20 }],
  tactics: [{ task: 'tactic', block: 'tactics', kind: 'puzzle', n: 10 }],
  threats: [{ task: 'thrpos', block: 'games', kind: 'position', n: 5 }, { task: 'rc', block: 'calc', kind: 'rc', n: 5 }, { task: 'bc', block: 'calc', kind: 'bc', n: 10 }],
  calculation: [{ task: 'swap', block: 'calc', kind: 'swap', n: 5 }, { task: 'calc', block: 'calc', kind: 'calc', n: 2 }],
  positional: [{ task: 'lesson', block: 'lesson', kind: 'lesson', n: 1 }],
  endgames: [{ task: 'egmine', block: 'endgames', kind: 'endgame', n: 2 }, { task: 'rookc', block: 'endgames', kind: 'rookc', n: 1 }],
  time: [{ task: 'rush', block: 'tactics', kind: 'puzzle', n: 3 }],
};

/* ---------- one game's facts ---------- */
const other = c => (c === 'w' ? 'b' : 'w');
const r1 = x => Math.round(x * 10) / 10;
// a decided position is skipped, as in classifyGame (the mover's win% before and after)
export const decided = (wb, wa) => (wb > 97 && wa > 90) || wb < 5;
const baseOf = g => +(String(g.tc).split('+')[0]) || 0;
export const lowClock = g => Math.min(120, baseOf(g) / 5);   // the Time lens: a move made with less than this on the clock after it
export const clockLow = g => Math.min(60, baseOf(g) / 10);   // the clock insight
export const hasClock = g => Array.isArray(g.clk) && g.clk.some(c => c != null);
// a loss on time: his (mine) or his opponent's
export function lostOnTime(g, mine) {
  const s = resultScore(g.result), t = /on time/i.test(g.term || '');
  return mine ? s === 0 && (g.result === 'timeout' || t) : s === 1 && t;
}
// the one blunder number of a move (review.js labelCounts): a Blunder, or a Miss that lost 20% or more
export const blunderLabel = e => e.label === 'blunder' || (e.label === 'miss' && e.loss >= 20);
const TACTICAL = ['tactic', 'hung', 'ignored', 'missed', 'miscount', 'trade'];
// a thrown win's class by the kind of its biggest drop: one tactical moment, or a quiet move (slip, deep, endgame, or none)
export const thrownClass = kind => (TACTICAL.includes(kind) ? 'tac' : 'quiet');
// An endgame position (isEndgame of core.js, from the FEN's board alone): non-pawn material of both sides 13 or less, or no queens and 20 or less
export function endgameFen(fen) {
  let np = 0, q = 0;
  for (const ch of String(fen).split(' ')[0]) {
    if (ch === 'n' || ch === 'N' || ch === 'b' || ch === 'B') np += 3;
    else if (ch === 'r' || ch === 'R') np += 5;
    else if (ch === 'q' || ch === 'Q') { np += 9; q++; }
  }
  return np <= 13 || (q === 0 && np <= 20);
}
// Requirement R: every event of either side in the event lenses has a line after the move of 6 or more plies, or one that ends the game
// (mate included) or a tablebase line (js/pv.js lineOk), or the move ended the game. A game that fails it feeds no skill, for either side.
export function pvOk(g, mine, theirs) {
  const fens = fensOf(g);
  for (const e of [...mine, ...theirs]) {
    if (!inLens(e)) continue;
    const a = g.ev[e.ply + 1];
    if (a === null) continue;
    if (!a || !a.l || !a.l.length || !lineOk(fens[e.ply + 1], a.l[0])) return false;
  }
  return true;
}
// -> { sig, ok, x, o, t, h, c, p, e, m, w, q, k }: each lens [his loss, his opponent's, his costliest ply] or null (losses to 0.1); x all moves
// (100 - accuracy), o openings (plies 0-19), t tactics, h his threats, c calculation, p positional (events: the sum of their drops), e endgames
// (3+ non-decided endgame moves each), m time (moves with under lowClock left, a loss on time 50); w [he was at 80%+ before two of his moves,
// his opponent was, the score]; q [the kind of the biggest drop at 50%+ of a thrown win ('none' if none), its ply] or null; k [low-clock moves,
// their blunders, other moves, their blunders] (the clock insight) or null. L: labelGame(g); cls: classifyGame(g); ocls: his opponent's.
export function skillFacts(g, L, cls, ocls) {
  const me = g.color, fens = fensOf(g);
  const plies = pred => {
    let a = 0, b = 0, na = 0, nb = 0, top = -1, ply = null;
    for (const e of L) {
      if (!e || e.loss == null || decided(e.wb, e.wa) || !pred(e)) continue;
      if (e.color === me) { a += e.loss; na++; if (e.loss > top) { top = e.loss; ply = e.ply; } } else { b += e.loss; nb++; }
    }
    return { a, b, na, nb, ply };
  };
  const pack = (x, plusA = 0, plusB = 0) => [r1(x.a + plusA), r1(x.b + plusB), x.ply];
  const events = f => {
    let a = 0, b = 0, top = -1, ply = null;
    for (const e of cls.events) if (f(e)) { a += e.drop; if (e.drop > top) { top = e.drop; ply = e.ply; } }
    for (const e of ocls.events) if (f(e)) b += e.drop;
    return [r1(a), r1(b), ply];
  };
  const acc = accuracy(g, { labels: L });
  const x = acc.me == null || acc.opp == null ? null : [r1(100 - acc.me), r1(100 - acc.opp), plies(() => true).ply];
  const eg = plies(e => endgameFen(fens[e.ply]));
  let m = null, k = null;
  if (hasClock(g)) {
    const lim = lowClock(g), lim2 = clockLow(g);
    m = pack(plies(e => g.clk[e.ply] != null && g.clk[e.ply] < lim), lostOnTime(g, true) ? 50 : 0, lostOnTime(g, false) ? 50 : 0);
    k = [0, 0, 0, 0];
    for (const e of L) {
      if (!e || e.color !== me || !e.label || e.ply < 2 || g.clk[e.ply] == null) continue;
      const lo = g.clk[e.ply] < lim2 ? 0 : 2; k[lo]++; if (blunderLabel(e)) k[lo + 1]++;
    }
  }
  const at80 = c => L.filter(e => e && e.color === c && e.wb != null && e.wb >= 80).length >= 2;
  const score = resultScore(g.result), w = [at80(me) ? 1 : 0, at80(other(me)) ? 1 : 0, score];
  let q = null;
  if (w[0] && score < 1) { const top = cls.events.filter(e => e.wb >= 50).sort((a, b) => b.drop - a.drop)[0]; q = top ? [top.kind, top.ply] : ['none', null]; }
  return { sig: factsSig(g), ok: pvOk(g, cls.events, ocls.events), x, o: pack(plies(e => e.ply < 20)), t: events(EV_LENS.t), h: events(EV_LENS.h), c: events(EV_LENS.c), p: events(EV_LENS.p),
    e: eg.na >= 3 && eg.nb >= 3 ? pack(eg) : null, m, w, q, k };
}
// the same game from his opponent's side (the same code reads both): its positions are the game's
const flipped = g => { const o = { ...g, color: other(g.color) }; Object.defineProperty(o, '_fens', { value: fensOf(g), enumerable: false }); return o; };
// a game's facts from its moves and analysis alone (js/skillwork.js): its labels and both sides' classification made here
export const factsOfGame = g => skillFacts(g, labelGame(g), classifyGame(g), classifyGame(flipped(g)));
// the same a move at a time (the fallback where module workers fail: idle slices, js/idle.js slicer)
export async function factsOfGameAsync(g, pause) {
  const L = await labelGameAsync(g, {}, pause), c = await classifyGameAsync(g, pause), o = await classifyGameAsync(flipped(g), pause);
  return skillFacts(g, L, c, o);
}
// The facts' signature: the labels' (plies analysed, deep entries, quick searches) and a hash of every stored line, its moves and its score, the
// engine's move and the quick search's move of each position. The repair of short lines (js/pv.js, tools/repair_pv.mjs) changes lines without
// changing the counts: the hash sees it, so any change of the analysis makes the facts again.
// (h is handed through, not kept in a closure: a value the engine must box for every character; a start checks every game's facts)
const hashIn = (h, s) => {
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return Math.imul(h ^ 124, 0x01000193);
};
export function linesHash(g) {
  let h = 0x811c9dc5 | 0;
  for (const e of g.ev || []) {
    if (!e) { h = hashIn(h, '-'); continue; }
    h = hashIn(h, String(e.b || '')); h = hashIn(h, String(e.q || '')); h = hashIn(h, e.d ? 'd' : ''); h = hashIn(h, e.tb ? 't' : '');
    for (const l of e.l || []) {
      h = hashIn(h, String(l.t + l.v));
      for (const u of l.pv || []) h = hashIn(h, String(u));
      h = hashIn(h, l.tb ? 't' : '');
    }
  }
  return (h >>> 0).toString(36);
}
export const factsSig = g => `${sigOf(g)}:${linesHash(g)}`;
// stored facts that still belong to the game: the same rules (skfv) and the same analysis (factsSig)
export const factsFresh = (f, skfv, g) => !!f && skfv === SKFV && !!g.ev && f.sig === factsSig(g);

/* ---------- duels and the gap ---------- */
// one skill's duel in a game: { a (his loss), b (his opponent's), ply (his costliest), s (1 he won it, 0.5 even, 0 lost) } or null
export function duelOf(f, id) {
  const S = SKILLS[id]; if (!f || !S || id === 'converting') return null;
  const v = f[S.lens]; if (!v) return null;
  const [a, b, ply] = v; if (Math.max(a, b) < S.min) return null;
  return { a, b, ply, s: a < b - EVEN ? 1 : a > b + EVEN ? 0 : 0.5 };
}
const dp = p => 400 * Math.log10(p / (1 - p));
// The gap of a list of duels [{ s, d (his rating minus his opponent's in that game) }]: p = (points + 1) / (n + 2); D = 400·log10(p / (1 - p)) minus
// the mean rating difference; band SE = 400 / (ln 10 · sqrt(p(1 - p)n)); z = D / SE; the word: under 15 duels 'few', z <= -2 'below', z >= 2 'above', else 'level'
export function gapOf(list) {
  const n = list.length, w = list.filter(x => x.s === 1).length, d = list.filter(x => x.s === 0.5).length, l = n - w - d, pts = w + d / 2;
  if (!n) return { n, w, d, l, D: null, se: null, z: null, word: 'few' };
  const p = (pts + 1) / (n + 2), anchor = list.reduce((a, x) => a + x.d, 0) / n;
  const D = dp(p) - anchor, se = 400 / (Math.LN10 * Math.sqrt(p * (1 - p) * n)), z = D / se;
  return { n, w, d, l, D, se, z, word: n < MIN_DUELS ? 'few' : z <= -2 ? 'below' : z >= 2 ? 'above' : 'level' };
}
// a game counts when it is analysed, not pending, with both ratings (coach games are never in the list), and not against an account Chess.com
// closed for fair play (`voided`, js/fairplay.js voidIds): like every results stat, a cheater's moves are no fair comparison
export const skillGame = (g, voided = null) => !!(g && g.ev && g.ev.length && !g.pending && g.myElo && g.oppElo && !(voided && voided.has(g.id)));
// The games of (from, to) in ms with their facts: -> { W: [{ g, f }], pending (no facts yet), recheck (facts failing R) }
export function windowOf(games, factsOf, from, to, voided = null) {
  const W = []; let pending = 0, recheck = 0;
  for (const g of games) {
    const t = g.end * 1000; if (t >= to || t <= from || !skillGame(g, voided)) continue;
    const f = factsOf(g); if (!f) { pending++; continue; } if (!f.ok) { recheck++; continue; }
    W.push({ g, f });
  }
  return { W, pending, recheck };
}
// a window's duels of one skill, newest first: [{ g, a, b, ply, s, d }]
export const duelsIn = (W, id) => W.map(({ g, f }) => { const x = duelOf(f, id); return x && { g, ...x, d: g.myElo - g.oppElo }; }).filter(Boolean);
// Converting, a plain rate: of his games at 80%+ before two of his moves, how many he won, drew and lost; the thrown ones with their kind.
export function convOf(W) {
  const mine = W.filter(({ f }) => f.w && f.w[0]);
  const won = mine.filter(x => x.f.w[2] === 1).length, drew = mine.filter(x => x.f.w[2] === 0.5).length;
  const thrown = mine.filter(x => x.f.w[2] < 1).map(({ g, f }) => ({ g, kind: f.q ? f.q[0] : 'none', ply: f.q ? f.q[1] : null, s: f.w[2] }));
  return { n: mine.length, won, drew, lost: mine.length - won - drew, thrown };
}
// Every row over the DAYS days before `at` (ms): -> { at, from, n (games), pending, recheck, rows: { id: gapOf(...) }, conv }
export function skillsAt(games, factsOf, { at, DAYS, voided = null }) {
  const from = at - DAYS * DAY, { W, pending, recheck } = windowOf(games, factsOf, from, at, voided), rows = {};
  for (const id of TRACK) rows[id] = gapOf(duelsIn(W, id));
  return { at, from, n: W.length, pending, recheck, rows, conv: convOf(W) };
}
// The same at each week end in `ends` (ms, oldest first): the trend of the gap. A point needs MIN_DUELS duels (else null).
export function skillTrend(games, factsOf, { ends, DAYS, voided = null }) {
  return ends.map(t => {
    const r = skillsAt(games, factsOf, { at: t, DAYS, voided }), pts = {};
    for (const id of TRACK) { const x = r.rows[id]; pts[id] = x.n >= MIN_DUELS ? { D: x.D, se: x.se, z: x.z, n: x.n } : null; }
    return { t, n: r.n, pts, conv: { n: r.conv.n, won: r.conv.won, drew: r.conv.drew } };
  });
}

/* ---------- the skill of the week ---------- */
// At the week change: the track skills (not All moves) with z <= -2 at this week end and z <= -1.5 at the one before, 15 duels at both;
// the lowest z wins. cur, prev: skillsAt at the two week ends. -> { pick, z, prevZ } or { pick: null }
export function weeklyPick(cur, prev) {
  const ok = (r, lim) => r && r.n >= MIN_DUELS && r.z <= lim;
  const c = PICKABLE.filter(id => ok(cur && cur.rows[id], -2) && ok(prev && prev.rows[id], -1.5)).sort((a, b) => cur.rows[a].z - cur.rows[b].z);
  return c.length ? { pick: c[0], z: cur.rows[c[0]].z, prevZ: prev.rows[c[0]].z } : { pick: null };
}
// The day plan's entry for the pick: not a must-do (first: true, no must), only with material, none when a focus spot is that skill
// (the spot is tagged instead), never All moves or Converting. material: { [task]: true }. -> { id: 'skill', kind, n, first, act, skill, task, block } | null
export function skillEntry(pick, focusKeys = [], material = {}) {
  if (!pick || !PICKABLE.includes(pick)) return null;
  if ((focusKeys || []).some(k => focusSkill(k) === pick)) return null;
  const o = ENTRY[pick].find(x => material[x.task]);
  return o ? { id: 'skill', kind: o.kind, n: o.n, first: true, act: 'skill', skill: pick, task: o.task, block: o.block } : null;
}
// js/plan.js's one hook: the entry goes first in its block's queue, after an entry already marked first (the review of the last loss); plan()
// funds `first` entries right after the must-dos, so it never pushes a must-do out and the blocks before it never squeeze it
export function withSkill(queues, entry) {
  if (!entry || !entry.block) return queues;
  const q = queues[entry.block] || [];
  return { ...queues, [entry.block]: [...q.filter(e => e.first), entry, ...q.filter(e => !e.first)] };
}

/* ---------- insights ---------- */
// The book insight's input: of his trees (each { key, on: its first learned card (ms), games: [{ end (s), met (one of his moves met a learned
// card), left (he left the learned moves first), move }] }), those switched on by onBy, with their games of (from, to) that met a learned card.
export function bookFacts(trees, { from, to, onBy }) {
  return (trees || []).filter(T => T.on <= onBy).map(T => ({ key: T.key, games: T.games.filter(x => x.met && x.end * 1000 > from && x.end * 1000 < to).map(x => ({ left: !!x.left, move: x.move })) }));
}
// Candidates { id, skill, key, params, z } at the week end `at` (with `prevAt`, the week end before): every number of a sentence is a field of
// params, and `key` picks its sentence (js/skilltext.js). o = { games, factsOf, at, prevAt, DAYS, HALF, pick (weeklyPick), cur, prev (skillsAt at
// at and prevAt), voided, book: [{ key, games: [{ left, move }] }] (his trees switched on 30+ days before `at`: the games of the window that met a
// learned card; left: he left the learned moves first; move: where) }. Strongest (|z|) first.
const sideOf = v => (v < 0 ? 'b' : 'a'); // below / above his level
export function insights(o) {
  const { games, factsOf, at, prevAt, DAYS, HALF, pick, cur, prev, voided = null, book = [] } = o, out = [];
  const { W } = windowOf(games, factsOf, at - DAYS * DAY, at, voided);
  // thrown wins: 6 or more, and one class 2/3 of them
  { const T = convOf(W).thrown, n = T.length, tac = T.filter(x => thrownClass(x.kind) === 'tac').length, a = Math.max(tac, n - tac);
    if (n >= 6 && a / n >= 2 / 3) out.push({ id: 'thrown', skill: 'converting', key: tac >= n - tac ? 'thrown.tac' : 'thrown.quiet', params: { a, n, b: n - a }, z: (a / n - 0.5) / Math.sqrt(0.25 / n) }); }
  // the clock: 100+ low-clock moves; blunders from 4+ games, 2 at most from one; the capped rate 1.5x his other moves' or more
  { let lowN = 0, lowB = 0, gk = 0, hiN = 0, hiB = 0, all60 = true;
    for (const { g, f } of W) { if (!f.k) continue; lowN += f.k[0]; lowB += Math.min(2, f.k[1]); if (f.k[1]) gk++; hiN += f.k[2]; hiB += f.k[3]; if (clockLow(g) < 60) all60 = false; }
    if (lowN >= 100 && gk >= 4 && hiN > 0 && hiB > 0) {
      const r1x = lowB / lowN, r2 = hiB / hiN, ratio = r1x / r2;
      if (ratio >= 1.5) {
        const pp = (lowB + hiB) / (lowN + hiN), z = (r1x - r2) / Math.sqrt(pp * (1 - pp) * (1 / lowN + 1 / hiN));
        out.push({ id: 'clock', skill: 'time', key: all60 ? 'clock.min' : 'clock.low', params: { x: Math.round(ratio * 10) / 10, n: lowB, m: lowN, k: gk, r: Math.round(r2 * 1000) / 10 }, z });
      }
    } }
  // fell / rose: the last HALF days against the HALF before (no duel in both), 100+ apart at z 2.5+, at this week end and the one before
  { const halves = t => { const A = windowOf(games, factsOf, t - HALF * DAY, t, voided).W, B = windowOf(games, factsOf, t - 2 * HALF * DAY, t - HALF * DAY, voided).W, r = {};
      for (const id of PICKABLE) { const a = gapOf(duelsIn(A, id)), b = gapOf(duelsIn(B, id)); if (a.n < MIN_DUELS || b.n < MIN_DUELS) continue; const d = a.D - b.D; r[id] = { a, b, d, z: d / Math.hypot(a.se, b.se) }; }
      return r; };
    const h1 = halves(at), h0 = halves(prevAt);
    for (const id of PICKABLE) {
      const x = h1[id], y = h0[id]; if (!x || !y) continue;
      const moved = v => Math.abs(v.d) >= 100 && Math.abs(v.z) >= 2.5;
      if (moved(x) && moved(y) && Math.sign(x.d) === Math.sign(y.d)) {
        const A = Math.round(x.a.D), B = Math.round(x.b.D);
        out.push({ id: x.d < 0 ? 'fell' : 'rose', skill: id, key: `${x.d < 0 ? 'fell' : 'rose'}.${id}.${sideOf(A)}${sideOf(B)}`, params: { a: Math.abs(A), b: Math.abs(B) }, z: x.z });
      }
    } }
  // low: the skill picked for the week; high: z >= 2.5 at both week ends
  if (pick && pick.pick && cur && cur.rows[pick.pick]) { const r = cur.rows[pick.pick]; out.push({ id: 'low', skill: pick.pick, key: `low.${pick.pick}`, params: { d: Math.round(Math.abs(r.D)), se: Math.round(r.se), n: r.n }, z: r.z }); }
  if (cur && prev) for (const id of PICKABLE) {
    const r = cur.rows[id], q = prev.rows[id];
    if (r && q && r.n >= MIN_DUELS && q.n >= MIN_DUELS && r.z >= 2.5 && q.z >= 2.5) out.push({ id: 'high', skill: id, key: `high.${id}`, params: { d: Math.round(r.D), se: Math.round(r.se), n: r.n }, z: r.z });
  }
  // colour: All moves as White against as Black, 100+ apart at z 2+
  { const by = c => gapOf(duelsIn(W.filter(x => x.g.color === c), 'all')), wh = by('w'), bl = by('b');
    if (wh.n >= MIN_DUELS && bl.n >= MIN_DUELS) {
      const d = wh.D - bl.D, z = d / Math.hypot(wh.se, bl.se), A = Math.round(bl.D), B = Math.round(wh.D);
      if (Math.abs(d) >= 100 && Math.abs(z) >= 2) out.push({ id: 'color', skill: 'all', key: `color.${sideOf(A)}${sideOf(B)}`, params: { b: Math.abs(A), w: Math.abs(B) }, z });
    } }
  // his book: per tree, 10+ games that met a learned card, and he left the learned moves first in 60% or more
  for (const T of book || []) {
    const gs = T.games || [], n = gs.length, left = gs.filter(x => x.left), k = left.length;
    if (n >= 10 && k / n >= 0.6) out.push({ id: 'book', skill: 'openings', key: `book.${T.key}`, params: { k, n, mv: Math.round(left.reduce((a, x) => a + x.move, 0) / k) }, z: (k / n - 0.5) / Math.sqrt(0.25 / n) });
  }
  return out.sort((a, b) => Math.abs(b.z) - Math.abs(a.z));
}
