// The weekly roast (docs/specs/2026-12-16-weekly-roast.md): which week, and the cards with their facts and their lines. Pure: no DOM, no store.
// roastWeek reads his games, their classification (core.js classifyGame, S.cls) and the labels of every move (review.js labelGame); the words
// are in roasttext.js. Every claim a line makes comes from a fact of a card: the situation of a line is chosen by those facts.
import { Chess } from '../lib/chess.js';
import { fensOf, winFor, resultScore } from './core.js';
import { labelGame, labelCounts, accuracy, openingName } from './review.js';
import { say, stat } from './roasttext.js';

/* ---------- the week: Sunday 00:00 to Saturday 23:59, device local time ---------- */
const pad = n => String(n).padStart(2, '0');
export const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// The week of a time (ms or Date): { key: 'yyyy-mm-dd' of its Sunday, start, end (the next Sunday 00:00, exclusive), last (its Saturday 00:00) } in ms.
export function weekOf(t = Date.now()) {
  const d = new Date(t), s = new Date(d.getFullYear(), d.getMonth(), d.getDate() - d.getDay());
  return { key: keyOf(s), start: s.getTime(), end: new Date(s.getFullYear(), s.getMonth(), s.getDate() + 7).getTime(), last: new Date(s.getFullYear(), s.getMonth(), s.getDate() + 6).getTime() };
}
const parseKey = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };
// the week `n` weeks after (negative: before) the week with this key
export const weekAt = (key, n = 0) => { const d = parseKey(key); d.setDate(d.getDate() + 7 * n); return weekOf(d); };
export const argOfKey = key => key.replace(/-/g, '');                       // '2026-12-06' -> '20261206' (the route roast-20261206)
export const keyOfArg = a => (/^\d{8}$/.test(a || '') ? `${a.slice(0, 4)}-${a.slice(4, 6)}-${a.slice(6)}` : null);
export const weekGames = (games, key) => { const w = weekAt(key); return games.filter(g => g.end * 1000 >= w.start && g.end * 1000 < w.end); };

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

// Labels of every move of a game, made once per game (a week of 25 games takes a second or two: the screen warms it in idle slices).
const LCACHE = new WeakMap();
export function labelsOf(g, book = null) {
  let l = LCACHE.get(g); if (!l) { l = labelGame(g, { book }); LCACHE.set(g, l); } return l;
}
export const labelsReady = g => LCACHE.has(g);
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
// kind of a blunder event -> the key of the weak spot of the Today list (weakSpots in app.js)
export const FIX_KEY = e => (e.kind === 'miscount' || e.kind === 'trade' ? 'miscount' : e.kind === 'missed' ? (e.oppJustBlundered ? 'punish' : 'missed') : e.kind);
const avg = xs => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
export const MIN_GAMES = 3;

// games: his analysed games (any weeks); cls: id -> classifyGame result; labels: id -> label counts (labelCounts).
// opts: weekKey (required), prevWeek (key, default the week before), book (review.js makeBook), openings (data/openings.json), owner (false for Bini: no 1...d5 card).
// -> null (fewer than 3 games), else { key, from, to, n, wins, cards: [{ id, big, label, line, sit, tpl, facts, board, ... }] }
export function roastWeek(games, cls, labels, { weekKey, prevWeek = null, book = null, openings = null, owner = true } = {}) {
  const W = weekAt(weekKey), all = games.filter(g => g.ev && !g.pending && cls[g.id]).slice().sort((a, b) => a.end - b.end);
  const gs = all.filter(g => g.end * 1000 >= W.start && g.end * 1000 < W.end);
  if (gs.length < MIN_GAMES) return null;
  const used = new Set(), useMove = (g, ply) => used.add(g.id + ':' + ply), isUsed = (g, ply) => used.has(g.id + ':' + ply);
  const seed = k => weekKey + ':' + k;
  const L = new Map(gs.map(g => [g.id, labelsOf(g, book)]));
  const sc = new Map(gs.map(g => [g.id, scoreOf(g, cls)]));
  const mine = []; // all his labelled moves of the week
  for (const g of gs) for (const e of L.get(g.id)) if (e.label && own(g, e) && e.loss != null) mine.push({ g, e });
  const cards = [];
  const gameFacts = (g, m) => [{ n: m.text }, { n: dateText(g.end * 1000) }, { t: 'f.against' }, { n: g.opp + (g.oppElo ? ` (${g.oppElo})` : '') }];
  const resFact = g => ({ t: resultFact(g, sc.get(g.id)) });
  const boardOf = m => ({ fen: m.fen, orientation: m.orientation, bad: m.uci, best: m.best && m.best !== m.uci ? m.best : null });

  /* 1. cover */
  {
    const wins = gs.filter(g => sc.get(g.id) === 1).length, a = gs[0], z = all.find(g => g.end * 1000 >= W.end) || gs[gs.length - 1];
    const start = a.myElo || null, end = z.myElo || null, diff = start && end ? end - start : null;
    const sit = diff == null ? 'cover.noelo' : diff >= 5 ? 'cover.up' : diff <= -5 ? 'cover.down' : 'cover.flat';
    const line = say(sit, seed('cover'), { d: Math.abs(diff || 0), n: gs.length, wins });
    cards.push({ id: 'cover', stats: [{ n: gs.length, label: 'games' }, { n: wins, label: 'won' }, ...(diff != null ? [{ text: `${start} → ${end}`, label: 'rating' }] : [])], line, sit, start, end, wins, nGames: gs.length });
  }

  /* 2. the worst move */
  let worst = null;
  for (const x of mine) if (x.e.loss >= 10 && (!worst || x.e.loss > worst.e.loss)) worst = x;
  if (worst) {
    const { g, e } = worst, m = moveInfo(g, e), score = sc.get(g.id), ev = (cls[g.id].events || []).find(v => v.ply === e.ply);
    useMove(g, e.ply);
    let piece = null;
    if (ev && ev.kind === 'hung') { const reply = g.ev[e.ply + 1] && g.ev[e.ply + 1].b; if (reply) { const p = new Chess(fensOfG(g)[e.ply + 1]).get(reply.slice(2, 4)); if (p) piece = PIECE[p.type]; } }
    const s = secs(m.spent), fast = s != null && s >= 2 && s < 10, slow = s != null && s > 60;
    let sit;
    if (score === 1) sit = fast ? 'worst.stillFast' : 'worst.still';
    else if (ev && ev.tactic && MATE.includes(ev.tactic) && g.ev[e.ply + 1] && g.ev[e.ply + 1].l[0] && g.ev[e.ply + 1].l[0].t === 'm') sit = 'worst.mate';
    else if (ev && ev.kind === 'hung' && piece) sit = 'worst.hung';
    else if (ev && (ev.kind === 'miscount' || ev.kind === 'trade')) sit = 'worst.trade';
    else if (m.wb >= 80) sit = fast ? 'worst.threwFast' : 'worst.threw';
    else if (slow) sit = 'worst.slow';
    else if (fast) sit = 'worst.quick';
    else sit = 'worst.plain';
    const line = say(sit, seed('worst'), { move: m.text, wb: pct(m.wb), wa: pct(m.wa), loss: m.loss, s, piece });
    cards.push({ id: 'worst', big: { n: m.loss, unit: 'u.points' }, line, sit, move: m, board: boardOf(m), facts: [...gameFacts(g, m), { t: 'f.chance', a: pct(m.wb), b: pct(m.wa) }, ...(s != null ? [{ t: 'f.thought', s }] : []), resFact(g)], piece, score });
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
      const sit = s === 1 ? 'fast.one' : 'fast.few', line = say(sit, seed('fast'), { move: m.text, s });
      cards.push({ id: 'fast', big: { n: s, unit: s === 1 ? 'second' : 'seconds' }, line, sit, move: m, board: boardOf(m), facts: [...gameFacts(g, m), { t: 'f.chance', a: pct(m.wb), b: pct(m.wa) }, resFact(g)] });
    }
  }

  /* 4. thrown wins: two of his moves at 80% or more, and no win */
  {
    const thrown = gs.filter(g => sc.get(g.id) < 1 && L.get(g.id).filter(e => e.label && own(g, e) && e.wb >= 80).length >= 2);
    if (thrown.length) {
      let w = null;
      for (const g of thrown) for (const e of L.get(g.id)) if (e.label && own(g, e) && e.wb >= 50 && !isUsed(g, e.ply) && (!w || e.loss > w.e.loss)) w = { g, e };
      let m = null; if (w) { m = moveInfo(w.g, w.e); useMove(w.g, w.e.ply); }
      const n = thrown.length, sit = n === 1 ? 'thrown.one' : 'thrown.many';
      const line = say(sit, seed('thrown'), { n, move: m && m.text, wb: m && pct(m.wb), wa: m && pct(m.wa) });
      cards.push({ id: 'thrown', big: { n, unit: n === 1 ? 'h.thrown1' : 'h.thrown' }, line, sit, move: m, board: m ? boardOf(m) : null, thrown: thrown.map(g => g.id), facts: m ? [...gameFacts(w.g, m), { t: 'f.chance', a: pct(m.wb), b: pct(m.wa) }, resFact(w.g)] : [] });
    }
  }

  /* 5. no thanks: his Misses */
  {
    const ms = mine.filter(x => x.e.label === 'miss');
    if (ms.length) {
      let w = null; for (const x of ms) if (!isUsed(x.g, x.e.ply) && x.e.ply > 0 && (!w || x.e.loss > w.e.loss)) w = x;
      let m = null, oppmove = null; if (w) { m = moveInfo(w.g, w.e); useMove(w.g, w.e.ply); oppmove = moveText(w.g, w.e.ply - 1); }
      const n = ms.length, sit = n === 1 ? 'miss.one' : 'miss.many', line = say(sit, seed('miss'), { n, oppmove });
      cards.push({ id: 'miss', big: { n, unit: 'h.miss' }, line, sit, move: m, oppmove, board: m ? boardOf(m) : null, facts: m ? [...gameFacts(w.g, m), { t: 'f.misses' }, { t: 'f.chance', a: pct(m.wb), b: pct(m.wa) }, resFact(w.g)] : [] });
    }
  }

  /* 6. tilt: games that started within 30 minutes after the end of a loss (the loss may be last week's) */
  {
    const idx = new Map(all.map((g, i) => [g.id, i])), tilt = [];
    let quick = null;
    for (const g of gs) {
      const i = idx.get(g.id), prev = i > 0 ? all[i - 1] : null, st = startOf(g);
      if (!prev || st == null || scoreOf(prev, cls) !== 0) continue;
      const gap = st - prev.end;
      if (gap <= 1800) { tilt.push(g); const mins = Math.max(0, Math.round(gap / 60)); if (quick == null || mins < quick) quick = mins; }
    }
    const others = gs.filter(g => !tilt.includes(g));
    if (tilt.length >= 3 && others.length) {
      const p = 100 * avg(tilt.map(g => sc.get(g.id))), q = 100 * avg(others.map(g => sc.get(g.id))), sit = Math.round(p) < Math.round(q) ? 'tilt.worse' : 'tilt.ok';
      const line = say(sit, seed('tilt'), { n: tilt.length, p: pct(p), q: pct(q), t: 30 });
      cards.push({ id: 'tilt', big: { n: tilt.length, unit: 'h.tilt' }, line, sit, tilt: tilt.map(g => g.id), p: Math.round(p), q: Math.round(q), stats: [{ text: pct(p), label: 'afterLoss' }, { text: pct(q), label: 'theRest' }],
        facts: [{ t: 'f.tiltN', a: tilt.length, b: gs.length }, ...(quick != null && quick >= 1 ? [{ t: 'f.restart', a: quick }] : [])] });
    }
  }

  /* 7. the opening that betrayed you */
  {
    const by = new Map();
    for (const g of gs) { const name = openingGroup(openingName(g, openings)); if (!name) continue; const x = by.get(name) || { name, gs: [] }; x.gs.push(g); by.set(name, x); }
    let w = null;
    for (const x of by.values()) {
      if (x.gs.length < 3) continue; x.p = 100 * avg(x.gs.map(g => sc.get(g.id)));
      if (x.p < 50 && (!w || x.p < w.p || (x.p === w.p && x.gs.length > w.gs.length))) w = x;
    }
    if (w) {
      const d5 = owner && w.gs.every(g => g.color === 'b' && g.san[0] === 'e4' && g.san[1] === 'd5');
      const sit = d5 ? 'opening.d5' : 'opening.any', n = w.gs.length, p = Math.round(w.p);
      const line = say(sit, seed('opening'), { n, p: pct(p), pm: '1...d5' });
      cards.push({ id: 'opening', big: { text: pct(p), unit: 'scored' }, name: w.name, line, sit, n, p, d5, facts: [{ n: w.name }, { t: 'f.opening', a: n, b: pct(p) }] });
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
        board: { fen: m.fen, orientation: m.orientation, bad: null, best: m.uci }, facts: [{ n: moveText(g, e.ply) }, { n: dateText(g.end * 1000) }, { t: 'f.against' }, { n: g.opp + (g.oppElo ? ` (${g.oppElo})` : '') }, { t: 'f.chance', a: pct(m.wb), b: pct(m.wa) }, resFact(g)] });
    }
  }

  /* 9. against last week */
  {
    const pw = prevWeek || weekAt(weekKey, -1).key, pg = weekGames(all, pw);
    if (pg.length >= MIN_GAMES) {
      const lab = g => labelsOf(g, book), cnt = g => (labels && labels[g.id] && !labels[g.id].lazy ? labels[g.id] : labelCounts(g, { labels: lab(g) }));
      const rows = gs2 => ({ acc: avg(gs2.map(g => accuracy(g, { labels: lab(g) }).me).filter(x => x != null)), bl: avg(gs2.map(g => cnt(g).blunders)), miss: avg(gs2.map(g => cnt(g).miss)) });
      const a = rows(gs), b = rows(pg);
      if (a.acc != null && b.acc != null) {
        const r1 = x => Math.round(x * 10) / 10, cmp = (x, y, lowerBetter) => { const dx = lowerBetter ? y - x : x - y; return dx > 0 ? 1 : dx < 0 ? -1 : 0; };
        const dir = [cmp(Math.round(a.acc), Math.round(b.acc), false), cmp(r1(a.bl), r1(b.bl), true), cmp(r1(a.miss), r1(b.miss), true)];
        const sit = dir.every(x => x > 0) ? 'trend.better' : dir.every(x => x < 0) ? 'trend.worse' : 'trend.mixed';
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
    }
    const fixes = [...by.values()].sort((a, b) => b.drop - a.drop).map(x => ({ ...x, drop: Math.round(x.drop), line: say('fix.' + x.key, seed('fix:' + x.key), {}) })).filter(x => x.line);
    if (fixes.length) cards.push({ id: 'fix', fixes, minutes: 10 });
  }

  return { key: weekKey, from: W.start, to: W.last, n: gs.length, wins: gs.filter(g => sc.get(g.id) === 1).length, cards };
}

export const dateText = (t, lang = 'en') => new Date(t).toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-US', { day: 'numeric', month: 'short' });

/* ---------- the past weeks list (only S.cls and S.labels: no labelling) ---------- */
// -> [{ key, n, wins, blPerGame }] newest first, the last `max` weeks with games
export function weekRows(games, cls, labels, max = 8) {
  const by = new Map();
  for (const g of games) {
    if (!g.ev || g.pending || !cls[g.id]) continue;
    const k = weekOf(g.end * 1000).key, x = by.get(k) || { key: k, n: 0, wins: 0, bl: 0 };
    x.n++; if (scoreOf(g, cls) === 1) x.wins++; x.bl += (labels[g.id] || {}).blunders || 0; by.set(k, x);
  }
  return [...by.values()].sort((a, b) => (a.key < b.key ? 1 : -1)).slice(0, max).map(x => ({ key: x.key, n: x.n, wins: x.wins, blPerGame: x.n ? x.bl / x.n : 0 }));
}
export { stat };
