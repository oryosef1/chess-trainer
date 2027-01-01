// The weekly roast (docs/specs/2026-12-16-weekly-roast.md): which week, and the cards with their facts and their lines. Pure: no DOM, no store.
// roastWeek reads his games, their classification (core.js classifyGame, S.cls) and the labels of every move (review.js labelGame); the words
// are in roasttext.js. Every claim a line makes comes from a fact of a card: the situation of a line is chosen by those facts.
import { Chess } from '../lib/chess.js';
import { fensOf, winFor, resultScore } from './core.js';
import { labelGame, labelGameAsync, labelCounts, accuracy, openingName, sigOf, engineMove } from './review.js';
import { say, stat } from './roasttext.js';
import { oppName } from './i18n.js';
import { weekOf, weekAt, keyOf, argOfKey, keyOfArg, weekGames, FIX_KEY, dateText, ratingSpan, calWeeks } from './stats.js';

/* ---------- the week: Sunday 00:00 to Saturday 23:59, device local time (js/stats.js owns the windows; kept here for the callers) ---------- */
export { weekOf, weekAt, keyOf, argOfKey, keyOfArg, weekGames, FIX_KEY, dateText };

/* ---------- facts of one game ---------- */
const rid = g => g.rid || String(g.id).replace(/[^A-Za-z0-9]/g, '');
const incOf = g => +(String(g.tc).split('+')[1] || 0);
const baseOf = g => +(String(g.tc).split('+')[0] || 0);
const own = (g, e) => e.color === g.color;
const lostOnTime = (g, score) => score === 0 && (g.result === 'timeout' || /on time/.test(g.term || ''));
// Seconds spent on a move of his: the clock before minus the clock after plus the increment (classifyGame's event.spent). Not for plies 0 and 1,
// not for a game without clocks, and not for a move under 1 second (a premove): null then.
export function spentOf(g, ply) {
  if (ply < 2 || !g.clk) return null;
  const c = g.clk[ply], p = g.clk[ply - 2];
  if (c == null || p == null) return null;
  const s = Math.max(0, Math.round((p - c + incOf(g)) * 10) / 10);
  return s >= 1 ? s : null;
}
const moveText = (g, ply) => `${Math.floor(ply / 2) + 1}${ply % 2 ? '...' : '.'}${g.san[ply]}`;
const pct = x => `${Math.round(x)}%`;
// The start of a game (seconds): its end minus the time both clocks used. null for a game without clocks.
export function startOf(g) {
  if (!g.clk || g.clk.length < 2 || g.clk.some(c => c == null)) return null;
  const base = baseOf(g), inc = incOf(g), used = side => { let n = 0, last = null; for (let i = 0; i < g.clk.length; i++) if ((i % 2 === 0) === (side === 'w')) { n++; last = g.clk[i]; } return n ? base + inc * n - last : 0; };
  return g.end - (used('w') + used('b'));
}
export const scoreOf = (g, cls) => (cls && cls[g.id] ? cls[g.id].score : resultScore(g.result));
export const resultFact = (g, score) => (lostOnTime(g, score) ? 'f.lostTime' : score === 1 ? 'f.won' : score === 0.5 ? 'f.drawn' : 'f.lost');

// Labels of every move of a game, made once per game (about 15-50 ms) and kept; a deeper check of the game (more entries with d) or a quick search
// for a Brilliant or Great (more entries with q, js/review.js) makes them again.
// Stored with the game as a code string (labm: one character per ply), so opening the roast labels only the games that have none.
const LCACHE = new WeakMap();
export { sigOf }; // the labels' signature (js/review.js): the skill facts keep it too
export function labelsOf(g, book = null) {
  const c = LCACHE.get(g); if (c && c.sig === sigOf(g)) return c.L;
  const L = labelGame(g, { book }); LCACHE.set(g, { L, sig: sigOf(g) }); return L;
}
// The same in the background (the queue in js/app.js, bgDo): labelled a move at a time (pause, js/idle.js) on `copy`, a copy of g taken now; kept
// for g only while g's signature has not changed meanwhile. -> the labels
export async function labelsOfAsync(g, book = null, pause, copy = g) {
  const c = LCACHE.get(g), sig = sigOf(g); if (c && c.sig === sig) return c.L;
  const L = await labelGameAsync(copy, { book }, pause);
  if (sigOf(g) === sig) LCACHE.set(g, { L, sig });
  return L;
}
export const labelsReady = g => { const c = LCACHE.get(g); return !!c && c.sig === sigOf(g); };
const LCODE = { brilliant: 'B', great: 'G', best: 'b', excellent: 'e', good: 'g', book: 'k', forced: 'f', inaccuracy: 'i', mistake: 'm', miss: 'x', blunder: '?' };
const LNAME = Object.fromEntries(Object.entries(LCODE).map(([k, v]) => [v, k]));
export const compactLabels = L => L.map(e => (e.label ? LCODE[e.label] : '-')).join('');
// The entries labelGame makes, from the stored code string: the win percentages and the loss come from the stored analysis (cheap), the label from the code.
export function expandLabels(g, code) {
  const N = g.san.length; if (typeof code !== 'string' || code.length !== N) return null;
  const fens = fensOfG(g), out = [];
  for (let i = 0; i < N; i++) {
    const mover = fens[i].split(' ')[1], e = { ply: i, color: mover, label: null, loss: null, wb: null, wa: null, san: g.san[i], uci: g.uci[i] };
    out.push(e);
    const b = g.ev[i], a = g.ev[i + 1]; if (!b || !b.l.length || !LNAME[code[i]]) continue;
    let wa; if (a && a.l.length) wa = winFor(a.l[0], mover); else if (a === null) wa = new Chess(fens[i + 1]).isCheckmate() ? 100 : 50; else continue;
    e.wb = winFor(b.l[0], mover); e.wa = wa; e.loss = Math.max(0, e.wb - wa); e.label = LNAME[code[i]];
  }
  return out;
}
// Use the stored code for this game; false when it does not fit the game
export function primeLabels(g, code) {
  if (labelsReady(g)) return true;
  const L = expandLabels(g, code); if (!L) return false;
  LCACHE.set(g, { L, sig: sigOf(g) }); return true;
}
// Stored counts and codes made while the engine's own move could still be a Miss (before 2027-01-01) are put right when the game is read. Nothing is
// written and LABV stays: a new version would label and save every stored game again. -> { lab, code } to use instead, or null when nothing is wrong.
export function mendMiss(g, lab, code) {
  if (!lab || !(lab.miss || (lab.opp && lab.opp.miss)) || !g.ev || !g.uci) return null;
  const at = i => engineMove(g.ev[i], g.uci[i]);
  if (typeof code !== 'string') { // (counts without their codes: labelled again here, when a Miss could have been one of the engine's moves)
    const drop = i => { const a = g.ev[i], b = g.ev[i + 1]; return a && a.l.length && b && b.l.length ? Math.abs(winFor(a.l[0], 'w') - winFor(b.l[0], 'w')) : 0; };
    if (!g.uci.some((u, i) => i > 0 && at(i) && drop(i) >= 10 && drop(i - 1) >= 10)) return null;
    const L = labelsOf(g), c = labelCounts(g, { labels: L });
    return { lab: c, code: compactLabels(L) };
  }
  const wrong = [];
  for (let i = code.indexOf(LCODE.miss); i >= 0; i = code.indexOf(LCODE.miss, i + 1)) if (at(i)) wrong.push(i);
  const E = wrong.length ? expandLabels(g, code) : null;
  if (!E) return null;
  const out = { ...lab, opp: { ...lab.opp } };
  for (const i of wrong) {
    const e = E[i]; if (!e.label) continue;
    const t = e.color === g.color ? out : out.opp;
    t.miss--; t.best++; if (e.loss >= 20) t.blunders--;
  }
  return { lab: out, code: [...code].map((c, i) => (wrong.includes(i) ? LCODE.best : c)).join('') };
}
const fensCache = new WeakMap();
const fensOfG = g => { let f = fensCache.get(g); if (!f) { f = fensOf(g); fensCache.set(g, f); } return f; };

// One of his moves as a card shows it: the board before it, his move (red), the best move (green), win% before and after.
function moveInfo(g, e, extra = {}) {
  const ev = g.ev[e.ply];
  return {
    gid: g.id, rid: rid(g), ply: e.ply, text: moveText(g, e.ply), san: e.san, uci: e.uci, best: (ev && (ev.b || (ev.l[0] && ev.l[0].pv[0]))) || null,
    fen: fensOfG(g)[e.ply], orientation: g.color, wb: Math.round(e.wb), wa: Math.round(e.wa), loss: Math.round(e.loss), spent: spentOf(g, e.ply),
    opp: g.opp, oppElo: g.oppElo || null, end: g.end, score: scoreOf(g, null), ...extra,
  };
}
const secs = s => (s == null ? null : Math.round(s));
const PIECE = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

/* ---------- opening groups ---------- */
// The name cut after its first Defense / Game / Opening / Attack / Gambit / System word.
export function openingGroup(name) {
  if (!name) return '';
  if (/^Ruy Lopez/.test(name)) return 'Ruy Lopez';
  const w = name.split(' '), i = w.findIndex(x => /^(Defen[cs]e|Game|Opening|Attack|Gambit|System)$/.test(x));
  return i < 0 ? name : w.slice(0, i + 1).join(' ');
}

/* ---------- the roast ---------- */
const MATE = ['mate', 'back-rank mate', 'mating attack'];
// FIX_KEY (js/stats.js): kind of a blunder event -> the key of the weak spot of the Today list; a missed threat is 'ignored'
const avg = xs => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
export const MIN_GAMES = 3;
// the kind of tactic against him (classifyGame's event.tactic) as a motif of the puzzles: the same grouping as the weak spots of Today
export const MOTIF = t => /fork|double attack/.test(t || '') ? 'fork' : /discovered/.test(t || '') ? 'discovered' : /\bmate\b|mating/.test(t || '') ? 'mate' : 'other';
// The motif of a week's tactics ({ fork: 3, mate: 2, other: 15 }, n tactics): the named one that is strictly the most common, with at least 2 cases and at least
// a third of all the tactics. Ties and thin motifs name nothing: the fix is then "tactics against you". -> [motif, count] | null
export function pickMotif(motifs, n) {
  const r = Object.entries(motifs || {}).filter(([k]) => k !== 'other').sort((a, b) => b[1] - a[1]); // "other" is only what is left over
  const [k, c] = r[0] || [];
  return k && c >= 2 && c * 3 >= n && !(r[1] && r[1][1] === c) ? [k, c] : null;
}
const TM = { combination: 'tm.combination', quiet: 'tm.quiet', 'check that wins material': 'tm.check', 'mating attack': 'tm.mating', 'knight fork': 'tm.knightfork', mate: 'tm.mate', 'double attack': 'tm.double', 'back-rank mate': 'tm.backrank', 'pawn fork': 'tm.pawnfork', 'discovered attack': 'tm.discovered' };
// who plays an opening, by its name: a Defense, or one of the Black systems, belongs to Black; the rest (Opening, Game, Attack, Gambit, System) to White
export const openingSide = name => (/Defen[cs]e$|^(Englund|Benko|Budapest|Albin|Latvian|Elephant|Indian Game|Old Indian)/.test(name) ? 'b' : 'w');

// games: his analysed games (any weeks); cls: id -> classifyGame result; labels: id -> label counts (labelCounts).
// opts: weekKey (required), prevWeek (key, default the week before), book (review.js makeBook), openings (data/openings.json), owner (false when an active answer to 1.e4 covers 1...d5: no 1...d5 card),
// voidIds (a Set of game ids whose result is left out, js/fairplay.js: a game against an account closed for cheating; its moves still count),
// site (the main site, whose rating series the cover reads; js/stats.js).
// -> null (fewer than 3 games), else { key, from, to, n, wins, cards: [{ id, big, label, line, sit, tpl, facts, board, ... }] }
export function roastWeek(games, cls, labels, { weekKey, prevWeek = null, book = null, openings = null, owner = true, trend = true, voidIds = null, site = null } = {}) {
  const W = weekAt(weekKey), all = games.filter(g => g.ev && !g.pending && cls[g.id]).slice().sort((a, b) => a.end - b.end);
  const gs = all.filter(g => g.end * 1000 >= W.start && g.end * 1000 < W.end);
  if (gs.length < MIN_GAMES) return null;
  // the results lines (the cover's wins and rating, tilt, the opening's score) read only the games whose result counts; the move cards read every game
  const counts = g => !(voidIds && voidIds.has(g.id)), allR = all.filter(counts), rgs = gs.filter(counts);
  const used = new Set(), useMove = (g, ply) => used.add(g.id + ':' + ply), isUsed = (g, ply) => used.has(g.id + ':' + ply);
  const seed = k => weekKey + ':' + k;
  const L = new Map(gs.map(g => [g.id, labelsOf(g, book)]));
  const sc = new Map(gs.map(g => [g.id, scoreOf(g, cls)]));
  const mine = []; // all his labelled moves of the week
  for (const g of gs) for (const e of L.get(g.id)) if (e.label && own(g, e) && e.loss != null) mine.push({ g, e });
  const cards = [];
  const gameFacts = (g, m) => [{ n: m.text }, { n: dateText(g.end * 1000) }, { t: 'f.against' }, { n: oppName(g.opp) + (g.oppElo ? ` (${g.oppElo})` : '') }];
  const resFact = g => ({ t: resultFact(g, sc.get(g.id)) });
  const boardOf = m => ({ fen: m.fen, orientation: m.orientation, bad: m.uci, best: m.best && m.best !== m.uci ? m.best : null });

  /* 1. cover */
  {
    // the rating A -> B of the week (js/stats.js ratingSpan): after the last game before it -> after its last game (myElo is the rating after the game)
    const wins = rgs.filter(g => sc.get(g.id) === 1).length, span = ratingSpan(allR, W.start, W.end, null, site); // (site: the main site's series, js/stats.js)
    const start = span.from, end = span.to, diff = span.diff;
    const sit = diff == null ? 'cover.noelo' : diff >= 5 ? 'cover.up' : diff <= -5 ? 'cover.down' : 'cover.flat';
    const dd = Math.abs(diff || 0), line = say(sit, seed('cover'), { d: dd >= 2 ? dd : null, n: gs.length, wins });
    cards.push({ id: 'cover', stats: [{ n: gs.length, label: 'games' }, { n: wins, label: 'won' }, ...(diff != null ? [{ text: `\u2066${start} → ${end}\u2069`, label: 'rating' }] : [])], line, sit, start, end, wins, nGames: gs.length });
  }

  /* 2. the worst move */
  let worst = null;
  for (const x of mine) if (x.e.loss >= 10 && (!worst || x.e.loss > worst.e.loss)) worst = x;
  if (worst) {
    const { g, e } = worst, m = moveInfo(g, e), score = sc.get(g.id), ev = (cls[g.id].events || []).find(v => v.ply === e.ply);
    useMove(g, e.ply);
    // a hung piece: "taken" only when his opponent's next move really took it (on the square the engine's reply names); else it was there for the taking
    let piece = null, taken = false;
    if (ev && ev.kind === 'hung') {
      const reply = g.ev[e.ply + 1] && g.ev[e.ply + 1].b;
      if (reply) {
        const p = new Chess(fensOfG(g)[e.ply + 1]).get(reply.slice(2, 4));
        if (p) { piece = PIECE[p.type]; taken = !!g.san[e.ply + 1] && g.san[e.ply + 1].includes('x') && g.uci[e.ply + 1].slice(2, 4) === reply.slice(2, 4); }
      }
    }
    const s = secs(m.spent), fast = s != null && s >= 2 && s < 10, quick = s != null && s >= 2 && s <= 5, slow = s != null && s > 60;
    let sit;
    if (score === 1) sit = fast ? 'worst.stillFast' : 'worst.still';
    else if (ev && ev.tactic && MATE.includes(ev.tactic) && g.ev[e.ply + 1] && g.ev[e.ply + 1].l[0] && g.ev[e.ply + 1].l[0].t === 'm') sit = 'worst.mate';
    else if (ev && ev.kind === 'hung' && piece) sit = taken ? 'worst.hung' : 'worst.hungOpen';
    else if (ev && (ev.kind === 'miscount' || ev.kind === 'trade')) sit = 'worst.trade';
    else if (m.wb >= 80) sit = fast ? 'worst.threwFast' : 'worst.threw';
    else if (slow) sit = 'worst.slow';
    else if (quick) sit = 'worst.quick';
    else sit = 'worst.plain';
    const line = say(sit, seed('worst'), { move: m.text, wb: pct(m.wb), wa: pct(m.wa), loss: m.loss, s, piece });
    cards.push({ id: 'worst', big: { n: m.loss, unit: 'u.points' }, line, sit, taken, move: m, board: boardOf(m), facts: [...gameFacts(g, m), { t: 'f.chance', a: pct(m.wb), b: pct(m.wa) }, ...(s != null ? [s === 1 ? { t: 'f.thought1' } : { t: 'f.thought', s }] : []), resFact(g)], piece, score });
  }

  /* 3. the fastest blunder: moves counted as blunders, 1 second or more, the fewest seconds (under 20) */
  {
    let f = null;
    for (const x of mine) {
      const bl = x.e.label === 'blunder' || (x.e.label === 'miss' && x.e.loss >= 20), s = spentOf(x.g, x.e.ply);
      if (!bl || s == null || isUsed(x.g, x.e.ply) || s >= 20) continue;
      if (!f || s < f.s || (s === f.s && x.e.loss > f.x.e.loss)) f = { x, s };
    }
    if (f) {
      const { g, e } = f.x, m = moveInfo(g, e), s = secs(f.s);
      useMove(g, e.ply);
      const sit = s === 1 ? 'fast.one' : s <= 5 ? 'fast.quick' : 'fast.few', line = say(sit, seed('fast'), { move: m.text, s });
      cards.push({ id: 'fast', big: { n: s, unit: s === 1 ? 'second' : 'seconds' }, line, sit, move: m, board: boardOf(m), facts: [...gameFacts(g, m), { t: 'f.chance', a: pct(m.wb), b: pct(m.wa) }, resFact(g)] });
    }
  }

  /* 4. thrown wins: two of his moves at 80% or more, and no win */
  {
    const thrown = gs.filter(g => sc.get(g.id) < 1 && L.get(g.id).filter(e => e.label && own(g, e) && e.wb >= 80).length >= 2);
    if (thrown.length) {
      // the move that dropped the win most: "the worst one" only when it really is the worst of these games (else the worst was shown on an earlier card)
      let w = null, wAll = null;
      for (const g of thrown) for (const e of L.get(g.id)) if (e.label && own(g, e) && e.wb >= 50) {
        if (!wAll || e.loss > wAll.e.loss) wAll = { g, e };
        if (!isUsed(g, e.ply) && (!w || e.loss > w.e.loss)) w = { g, e };
      }
      const isWorst = !!w && w.e === wAll.e;
      let m = null; if (w) { m = moveInfo(w.g, w.e); useMove(w.g, w.e.ply); }
      const n = thrown.length, sit = n === 1 ? 'thrown.one' : 'thrown.many';
      const pool = m ? (isWorst ? [sit, sit + 'W'] : [sit, sit + 'O']) : [sit]; // W: the worst one, O: another one
      const line = say(pool, seed('thrown'), { n, move: m && m.text, wb: m && pct(m.wb), wa: m && pct(m.wa) });
      cards.push({ id: 'thrown', big: { n, unit: n === 1 ? 'game' : 'games' }, line, sit, isWorst, move: m, board: m ? boardOf(m) : null, thrown: thrown.map(g => g.id), facts: m ? [...gameFacts(w.g, m), { t: 'f.chance', a: pct(m.wb), b: pct(m.wa) }, resFact(w.g)] : [] });
    }
  }

  /* 5. no thanks: his Misses */
  {
    const ms = mine.filter(x => x.e.label === 'miss');
    if (ms.length) {
      let w = null; for (const x of ms) if (!isUsed(x.g, x.e.ply) && x.e.ply > 0 && (!w || x.e.loss > w.e.loss)) w = x;
      let m = null, oppmove = null; if (w) { m = moveInfo(w.g, w.e); useMove(w.g, w.e.ply); oppmove = moveText(w.g, w.e.ply - 1); }
      const n = ms.length, sit = n === 1 ? 'miss.one' : 'miss.many', line = say(sit, seed('miss'), { n, oppmove });
      cards.push({ id: 'miss', big: { n, unit: 'u.miss' }, line, sit, move: m, oppmove, board: m ? boardOf(m) : null, facts: m ? [...gameFacts(w.g, m), { t: 'f.misses' }, { t: 'f.chance', a: pct(m.wb), b: pct(m.wa) }, resFact(w.g)] : [] });
    }
  }

  /* 6. tilt: games that started within 30 minutes after the end of a loss (the loss may be last week's) */
  {
    const sited = allR.filter(g => !g.otb), idx = new Map(sited.map((g, i) => [g.id, i])), tilt = []; // (a game typed by hand has no time of play)
    let quick = null;
    for (const g of rgs) {
      const i = idx.get(g.id), prev = i > 0 ? sited[i - 1] : null, st = startOf(g);
      if (!prev || st == null || scoreOf(prev, cls) !== 0) continue;
      const gap = st - prev.end;
      if (gap <= 1800) { tilt.push(g); const mins = Math.max(0, Math.round(gap / 60)); if (quick == null || mins < quick) quick = mins; }
    }
    const others = rgs.filter(g => !g.otb && !tilt.includes(g));
    if (tilt.length >= 3 && others.length) {
      const p = 100 * avg(tilt.map(g => sc.get(g.id))), q = 100 * avg(others.map(g => sc.get(g.id))), gap = Math.round(q) - Math.round(p), sit = gap >= 5 ? 'tilt.worse' : gap <= -5 ? 'tilt.ok' : 'tilt.even';
      const line = say(sit, seed('tilt'), { n: tilt.length, p: pct(p), q: pct(q), t: 30 });
      cards.push({ id: 'tilt', big: { n: tilt.length, unit: 'u.tilt' }, line, sit, tilt: tilt.map(g => g.id), p: Math.round(p), q: Math.round(q), stats: [{ text: pct(p), label: 'afterLoss' }, { text: pct(q), label: 'theRest' }],
        facts: [{ t: 'f.tiltN', a: tilt.length, b: rgs.filter(g => !g.otb).length }, ...(quick != null && quick >= 1 ? [quick === 1 ? { t: 'f.restart1' } : { t: 'f.restart', a: quick }] : [])] });
    }
  }

  /* 7. the opening that betrayed you: by his colour and the opening, one he plays or one he faces */
  {
    const by = new Map();
    for (const g of rgs) {
      const name = g.color === 'b' && g.san[0] === 'e4' && g.san[1] === 'd5' ? 'Scandinavian Defense' : openingGroup(openingName(g, openings)); // 1.e4 d5 is the Scandinavian whatever the name says
      if (!name) continue;
      const k = g.color + '|' + name, x = by.get(k) || { name, color: g.color, gs: [] }; x.gs.push(g); by.set(k, x);
    }
    let w = null;
    for (const x of by.values()) {
      if (x.gs.length < 3) continue; x.p = 100 * avg(x.gs.map(g => sc.get(g.id)));
      if (x.p < 50 && (!w || x.p < w.p || (x.p === w.p && x.gs.length > w.gs.length))) w = x;
    }
    if (w) {
      const plays = openingSide(w.name) === w.color, d5 = owner && plays && w.name === 'Scandinavian Defense' && w.color === 'b';
      const sit = d5 ? 'opening.d5' : plays ? 'opening.any' : 'opening.vs', n = w.gs.length, p = Math.round(w.p);
      const lead = (plays ? 'o.as' : 'o.vs') + w.color.toUpperCase(), line = say(sit, seed('opening'), { n, p: pct(p), pm: '1...d5' });
      cards.push({ id: 'opening', big: { text: pct(p), unit: 'scored' }, name: w.name, lead, color: w.color, plays, line, sit, n, p, d5, facts: [{ t: lead }, { n: w.name }, { t: 'f.opening', a: n, b: pct(p) }] });
    }
  }

  /* 8. fine, this one was good: a Brilliant, else a Great */
  {
    let best = null;
    for (const kind of ['brilliant', 'great']) {
      for (const x of mine) {
        if (x.e.label !== kind || isUsed(x.g, x.e.ply)) continue;
        const ev = x.g.ev[x.e.ply], second = ev && ev.l[1] ? winFor(ev.l[1], x.g.color) : null, gap = second == null ? 0 : x.e.wb - second;
        if (!best || gap > best.gap) best = { x, gap, kind };
      }
      if (best) break;
    }
    if (best) {
      const { g, e } = best.x, m = moveInfo(g, e), sit = 'good.' + best.kind;
      useMove(g, e.ply);
      cards.push({ id: 'good', big: { text: m.text, unit: best.kind === 'brilliant' ? 'f.brilliant' : 'f.great' }, line: say(sit, seed('good'), { move: m.text }), sit, move: m,
        board: { fen: m.fen, orientation: m.orientation, bad: null, best: m.uci }, facts: [{ n: moveText(g, e.ply) }, { n: dateText(g.end * 1000) }, { t: 'f.against' }, { n: oppName(g.opp) + (g.oppElo ? ` (${g.oppElo})` : '') }, { t: 'f.chance', a: pct(m.wb), b: pct(m.wa) }, resFact(g)] });
    }
  }

  /* 9. against last week */
  {
    const pw = prevWeek || weekAt(weekKey, -1).key, pg = weekGames(all, pw);
    if (trend && pg.length >= MIN_GAMES) {
      const lab = g => labelsOf(g, book), cnt = g => (labels && labels[g.id] && !labels[g.id].lazy ? labels[g.id] : labelCounts(g, { labels: lab(g) }));
      const rows = gs2 => ({ acc: avg(gs2.map(g => accuracy(g, { labels: lab(g) }).me).filter(x => x != null)), bl: avg(gs2.map(g => cnt(g).blunders)), miss: avg(gs2.map(g => cnt(g).miss)) });
      const a = rows(gs), b = rows(pg);
      if (a.acc != null && b.acc != null) {
        const r1 = x => Math.round(x * 10) / 10, cmp = (x, y, lowerBetter) => { const dx = lowerBetter ? y - x : x - y; return dx > 0 ? 1 : dx < 0 ? -1 : 0; };
        const dir = [cmp(Math.round(a.acc), Math.round(b.acc), false), cmp(r1(a.bl), r1(b.bl), true), cmp(r1(a.miss), r1(b.miss), true)];
        const up = dir.filter(x => x > 0).length, down = dir.filter(x => x < 0).length;
        const sit = up === 3 ? 'trend.better' : down === 3 ? 'trend.worse' : !up && !down ? 'trend.same' : up && !down ? 'trend.up' : down && !up ? 'trend.down' : 'trend.mixed';
        const line = say(sit, seed('trend'), { acc: pct(a.acc), accPrev: pct(b.acc), bl: r1(a.bl).toFixed(1), blPrev: r1(b.bl).toFixed(1) });
        cards.push({ id: 'trend', line, sit, rows: [
          { label: 'accuracy', now: pct(a.acc), before: pct(b.acc), dir: dir[0] },
          { label: 'blPerGame', now: r1(a.bl).toFixed(1), before: r1(b.bl).toFixed(1), dir: dir[1] },
          { label: 'missPerGame', now: r1(a.miss).toFixed(1), before: r1(b.miss).toFixed(1), dir: dir[2] }] });
      }
    }
  }

  /* 10. the fix: the week's blunder kinds ranked by the points they cost (not "deep": no drill); the screen picks the first with a weak spot */
  {
    const by = new Map();
    for (const g of gs) for (const e of cls[g.id].events || []) {
      if (e.sev !== 'blunder' || e.kind === 'deep') continue;
      const k = FIX_KEY(e), x = by.get(k) || { key: k, n: 0, drop: 0 }; x.n++; x.drop += e.drop; by.set(k, x);
      if (k === 'tactic') { const ty = (x.types ||= {}), t = e.tactic || 'other', g = MOTIF(t); ty[t] = (ty[t] || 0) + 1; (x.motifs ||= {})[g] = (x.motifs[g] || 0) + 1; }
    }
    // a tactic fix carries the week's own tactics: how many of each kind, and the motif (fork, discovered attack, mate) with 2 or more cases, if any
    const tac = x => {
      if (x.key !== 'tactic') return {};
      const types = Object.entries(x.types).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([t, n]) => ({ k: TM[t] || 'tm.other', n, piece: t === 'knight fork' ? 'knight' : t === 'pawn fork' ? 'pawn' : null }));
      const top = pickMotif(x.motifs, x.n);
      // the motif's own kinds come first, so the facts under the headline list what the headline names
      if (top) { const all = Object.entries(x.types).sort((a, b) => b[1] - a[1]); const mine = t => MOTIF(t) === top[0]; types.splice(0, types.length, ...[...all.filter(([t]) => mine(t)), ...all.filter(([t]) => !mine(t))].slice(0, 4).map(([t, n]) => ({ k: TM[t] || 'tm.other', n, piece: t === 'knight fork' ? 'knight' : t === 'pawn fork' ? 'pawn' : null }))); }
      return { types, motif: top ? top[0] : null, motifN: top ? top[1] : 0 };
    };
    const fixes = [...by.values()].sort((a, b) => b.drop - a.drop).map(x => ({ ...x, ...tac(x), types: tac(x).types, motifs: undefined, drop: Math.round(x.drop), line: say('fix.' + x.key, seed('fix:' + x.key), {}) })).filter(x => x.line);
    if (fixes.length) cards.push({ id: 'fix', fixes, minutes: 10 });
  }

  return { key: weekKey, from: W.start, to: W.last, n: gs.length, wins: rgs.filter(g => sc.get(g.id) === 1).length, cards };
}

// dateText: js/stats.js

/* ---------- the past weeks list (only S.cls and S.labels: no labelling): js/stats.js calWeeks ---------- */
// -> [{ key, n, wins, blPerGame }] newest first, the last `max` weeks with games; voidIds as for roastWeek (their wins are not counted)
export const weekRows = (games, cls, labels, max = 8, voidIds = null) => calWeeks({ games, cls, labels, voided: voidIds }, max).map(x => ({ key: x.key, n: x.n, wins: x.wins, blPerGame: x.blPerGame }));
export { stat };
