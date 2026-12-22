// Side lines on the game review's board: he plays a move that is not the game's, at any ply and for either side, and it opens a line under
// that ply in the move list (like chess.com and lichess). The engine labels each move of the line with the review's own rules (labelMove).
// One level of lines: a different move inside a line makes a second line that shares the moves before it. The lines of a game live as long as
// the page does (a Map by game id); they are not saved to the game document, so nothing here reaches the synced data.
// Pure but for the engine, which the screen hands in (search, quick, owner): no DOM, no store. The screen (vGame in js/app.js) keeps the board.
import { Chess } from '../lib/chess.js';
import { labelMove } from './review.js';
import { classifyGame, uciToSan, winFor } from './core.js';
import { explain, explainBetter } from './explain.js';
import { T as RT } from './reviewtext.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// the same move: its squares, and its promotion (a queen when none is named)
export const sameMove = (a, b) => !!a && !!b && a.slice(0, 4) === b.slice(0, 4) && (a[4] || 'q') === (b[4] || 'q');
// a move in a position -> { uci, san, fen, over } or null when it is not legal there
export function legal(fen, uci) {
  const c = new Chess(fen);
  try { const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); return { uci: m.lan, san: m.san, fen: c.fen(), over: c.isGameOver() }; } catch (e) { return null; }
}
const entry = m => ({ uci: m.uci, san: m.san, fen: m.fen, over: m.over });

/* ----- the lines of one game ----- */
const STORE = new Map(); // game id -> { vars: [{ id, at, moves: [{ uci, san, fen, over, lab? }] }], seq }
export const recOf = id => { let r = STORE.get(id); if (!r) STORE.set(id, r = { vars: [], seq: 0 }); return r; };

// What a move does at a place: { at, v, k, fen, gameUci }: ply `at` of the game (v null), or move k (1-based, the moves played) of line v, whose position is `fen`.
// -> { kind, v, k, at } or null when the move is not legal
//   'game'  the game's own next move (at + 1): the screen just steps on
//   'step'  a move the line already has: on to it
//   'new'   a first move of a new line at this ply     'ext' the line goes one move on     'fork' a different move inside a line: a second line that shares the moves before it
// share: how a fork takes the moves it shares with its line (the review copies them; the analysis board shares the very entries, with their labels)
export function place(rec, { at, v = null, k = 0, fen, gameUci = [] }, uci, share = entry) {
  const nx = legal(fen, uci); if (!nx) return null;
  if (!v) {
    if (at < gameUci.length && sameMove(gameUci[at], nx.uci)) return { kind: 'game', at: at + 1, v: null, k: 0 };
    const w = rec.vars.find(x => x.at === at && x.moves.length && sameMove(x.moves[0].uci, nx.uci));
    if (w) return { kind: 'step', at, v: w, k: 1 };
    const n = { id: ++rec.seq, at, moves: [entry(nx)] }; rec.vars.push(n);
    return { kind: 'new', at, v: n, k: 1 };
  }
  if (k < v.moves.length && sameMove(v.moves[k].uci, nx.uci)) return { kind: 'step', at: v.at, v, k: k + 1 };
  if (k >= v.moves.length) { v.moves.push(entry(nx)); return { kind: 'ext', at: v.at, v, k: v.moves.length }; }
  const pre = v.moves.slice(0, k);
  const w = rec.vars.find(x => x !== v && x.at === v.at && x.moves.length > k && pre.every((m, i) => sameMove(x.moves[i].uci, m.uci)) && sameMove(x.moves[k].uci, nx.uci));
  if (w) return { kind: 'step', at: v.at, v: w, k: k + 1 };
  const n = { id: ++rec.seq, at: v.at, moves: [...pre.map(share), entry(nx)] }; rec.vars.push(n);
  return { kind: 'fork', at: v.at, v: n, k: k + 1 };
}
export const removeVar = (rec, id) => { const i = rec.vars.findIndex(x => x.id === id); if (i >= 0) rec.vars.splice(i, 1); return i >= 0; };

// The numbers of a line's moves from the position it starts at (a FEN): [{ num, white }], so the first move reads "12...Nf6" and a White move "13.Bd3"
export function numbers(startFen, n) {
  const f = String(startFen).split(' '), black = f[1] === 'b', no = parseInt(f[5], 10) || 1, out = [];
  for (let i = 0; i < n; i++) { const p = (black ? 1 : 0) + i; out.push({ num: no + Math.floor(p / 2), white: p % 2 === 0 }); }
  return out;
}
// the text of a move in a line: "12...Nf6" at the start of the line or after a White move's number is dropped for Black's reply ("13.Bd3 Be7")
export const moveText = (nums, i, san) => `${nums[i].white ? nums[i].num + '.' : i === 0 ? nums[i].num + '...' : ''}${san}`;

// one line as HTML for the move list (inside .moves, which is left to right in Hebrew too: the line is set LTR with its own brackets, the moves in <bdi>)
// o: { cur: the move shown (k) or 0, fen0: the position it starts at, icon(label, key) -> html, del, group: the (translated) texts, labels: false hides the labels }
export function blockHtml(v, o) {
  const nums = numbers(o.fen0, v.moves.length);
  const btns = v.moves.map((m, i) => { const L = o.labels === false ? null : m.lab; return `<button type="button" class="rvm${o.cur === i + 1 ? ' cur' : ''}${L ? ' l-' + L.label : ''}" data-v="${v.id}:${i + 1}"><bdi>${esc(moveText(nums, i, m.san))}</bdi>${L ? o.icon(L.label, `v${v.id}.${i + 1}`) : ''}</button>`; }).join('');
  return `<div class="rvvar" dir="ltr" role="group" aria-label="${esc(o.group)}" data-vid="${v.id}"><span class="rvp" aria-hidden="true">(</span>${btns}<span class="rvp" aria-hidden="true">)</span><button type="button" class="rvx" data-vx="${v.id}" aria-label="${esc(o.del)}" title="${esc(o.del)}">×</button></div>`;
}

/* ----- the lines of one review screen: position, engine, labels ----- */
// o: { id, g, fens, LB: () => the game's labels, search(fen, owner, front) -> { b, l } (the engine: one owner token per position, `front` for the one he is
//      on), cancel(owner) (drops that search), quick(fen) -> uci, book() -> a book, alive(), change() (a label or an evaluation came), icon(label, key) }
export function make(o) {
  const rec = recOf(o.id), g = o.g, N = g.san.length;
  const st = { v: null, k: 0 };
  const cache = new Map(), done = new Map(), owners = new Map(); let book = null;
  const search = fen => {
    if (cache.has(fen)) return cache.get(fen);
    const ow = {}; owners.set(fen, ow);
    const drop = () => { if (cache.get(fen) === p) cache.delete(fen); }; // (not a newer search of the same position)
    const p = Promise.resolve(o.search(fen, ow, !!(st.v && mv() && mv().fen === fen))).then(r => {
      if (!r || !r.l || !r.l.length) { drop(); return r || { b: null, l: [] }; }
      done.set(fen, r); if (o.alive()) o.change(); return r;
    }, e => { drop(); throw e; });
    cache.set(fen, p); return p;
  };
  const mv = () => (st.v ? st.v.moves[st.k - 1] || null : null);
  const fenBefore = (v, k) => (k <= 1 ? o.fens[v.at] : v.moves[k - 2].fen);
  // the game's moves up to the line's start, then the line: positions (one more than moves), sans and ucis
  const virt = v => ({ fens: [...o.fens.slice(0, v.at + 1), ...v.moves.map(m => m.fen)], san: [...g.san.slice(0, v.at), ...v.moves.map(m => m.san)], uci: [...g.uci.slice(0, v.at), ...v.moves.map(m => m.uci)] });
  // the label of move k of line v: its searches (the position before is the game's stored one at the line's first move), then labelMove, as the game's own moves get
  function labelAt(v, k) {
    const m = v.moves[k - 1]; if (!m) return Promise.resolve(null);
    if (m.labP) return m.labP;
    return m.labP = (async () => {
      const prev = k >= 2 ? await labelAt(v, k - 1) : null, V = virt(v), i = v.at + k - 1, fen = V.fens[i], fenAfter = V.fens[i + 1];
      // both positions from the same search budget: the game's stored lines are deeper than a search made now, and a good move would look worse beside them
      const before = await search(fen), after = m.over ? null : await search(fenAfter);
      if (!o.alive() || !rec.vars.includes(v) || !before || !before.l.length || (after && !after.l.length)) return null;
      const j = i - 1, lbs = o.LB(), mover = fen.split(' ')[1];
      const prevLoss = j < 0 ? null : j < v.at ? (lbs[j] && lbs[j].loss != null ? lbs[j].loss : null) : prev ? prev.loss : null;
      const args = { fen, fenAfter, uci: m.uci, ev: before, evNext: after, ply: i, book: book || (book = o.book()), greatOK: mover === g.color,
        prevLoss, prevCapTo: j >= 0 && V.san[j].includes('x') ? V.uci[j].slice(2, 4) : null, prevFens: [V.fens[i - 1], V.fens[i - 2]] };
      let r = labelMove(args);
      if (r && r.quick && r.quick !== 's2') { try { const q = await o.quick(fen); r = labelMove({ ...args, ev: { ...before, q } }); } catch (e) { /* stays Best */ } if (!o.alive()) return null; }
      if (!r) return null;
      m.lab = { ...r, best: before.l[0].pv[0], before, after };
      if (o.alive()) o.change();
      return m.lab;
    })().then(r => { if (!r) delete m.labP; return r; }, () => { delete m.labP; return null; });
  }
  // Searches for positions he is no longer on are dropped (the engine is free for the one he is on): those not in the line shown, or all when none is
  function focus() {
    const keep = new Set(st.v ? [o.fens[st.v.at], ...st.v.moves.map(m => m.fen)] : []);
    for (const [fen, ow] of owners) if (!keep.has(fen) && !done.has(fen)) { o.cancel(ow); cache.delete(fen); owners.delete(fen); }
  }
  // the moves of the line in order, the one shown first (its evaluation is the bar's)
  async function judge(v = st.v) {
    if (!v) return;
    focus();
    const k0 = st.v === v ? st.k : 1;
    if (!v.moves[k0 - 1].over) search(v.moves[k0 - 1].fen).catch(() => {});
    for (let k = 1; k <= v.moves.length; k++) { if (!o.alive() || !rec.vars.includes(v)) return; await labelAt(v, k); }
  }
  // the coach box of the move shown: { pending, san, label, mine, head, lines, warn, over }
  function coach() {
    const m = mv(); if (!m) return null;
    const v = st.v, k = st.k, fen = fenBefore(v, k), mover = fen.split(' ')[1], L = m.lab;
    const base = { san: m.san, mine: mover === g.color };
    if (!L) return { ...base, pending: true, label: null, head: m.san, lines: [], warn: false };
    const { before, after, label } = L, bestSan = uciToSan(fen, L.best), differs = L.best.slice(0, 4) !== m.uci.slice(0, 4);
    let lines = [], warn = false;
    if (label === 'brilliant') lines = [RT.brilliantLine];
    else if (label === 'great') lines = [RT.greatLine];
    else if (label === 'book') lines = [RT.bookLine];
    else if (label === 'forced') lines = [RT.forcedLine];
    else if (['best', 'excellent', 'good'].includes(label)) { lines = [differs ? RT.altLine(label, bestSan) : RT.topLine]; }
    else {
      warn = label !== 'inaccuracy'; if (differs) lines = [RT.bestWas(bestSan)];
      if (after && L.loss >= 8 && !(L.wb > 97 && L.wa > 90)) {
        const mini = { startFen: fen, color: mover, san: [m.san], uci: [m.uci], clk: [], tc: '0', ev: [before, { b: after.l[0].pv[0], l: [after.l[0]] }] };
        const e0 = classifyGame(mini).events[0], x = e0 ? explain(mini, e0) : null;
        if (x) {
          const ls = []; x.lines.forEach((l, i) => { if (/not counted against you/.test(l)) return; if (x.storyAt != null && i >= x.storyAt && i < x.storyAt + x.storyLen) { if (i === x.storyAt) ls.push(x.lines.slice(i, i + x.storyLen)); } else ls.push(l); });
          const named = ls.slice(0, 2).some(l => [].concat(l).some(t => t.includes(bestSan)));
          lines = (named ? ls : [...lines, ...ls]).slice(0, 3);
        } else if (differs) {
          const bw = explainBetter({ fenBefore: fen, best: L.best, betterLine: before.l[0].pv, betterEval: before.l[0], me: mover, afterBadLine: after.l[0], punishFirst: after.l[0].pv[0], punishSan: uciToSan(m.fen, after.l[0].pv[0]), fenAfterBad: m.fen });
          if (bw.length) lines.push(bw);
        }
      }
    }
    if (m.over) lines.push(new Chess(m.fen).isCheckmate() ? RT.mateLine : RT.drawLine);
    return { ...base, pending: false, label, head: RT.head(label, m.san), lines: lines.slice(0, 3), warn, loss: L.loss };
  }
  // the evaluation of the position shown, in the bar's and the pill's form { w: White's win %, text }; while its search runs: an even bar and "…",
  // never the number of the position before
  function evShown() {
    const m = mv(); if (!m) return null;
    if (m.over) { const c = new Chess(m.fen), t = c.turn(); return c.isCheckmate() ? { w: t === 'w' ? 0 : 100, text: t === 'w' ? '0-1' : '1-0' } : { w: 50, text: '0.0' }; }
    const r = done.get(m.fen); if (!r || !r.l.length) return { w: 50, text: '…', pending: true };
    const l = r.l[0], cp = l.v;
    return { w: winFor(l, 'w'), text: l.t === 'm' ? `${cp < 0 ? '-' : ''}M${Math.abs(cp)}` : `${cp > 0 ? '+' : ''}${(cp / 100).toFixed(1)}` };
  }
  return {
    rec, st, cache, done, labelAt, judge, coach, focus,
    inLine: () => !!st.v, v: () => st.v, k: () => st.k, move: mv, at: () => (st.v ? st.v.at : null), count: () => rec.vars.length,
    fen: () => { const m = mv(); return m ? m.fen : null; },
    lastUci: () => { const m = mv(); return m ? m.uci : null; },
    // the game's sans up to the line's start, then the line's up to the move shown (the opening panel's moves)
    sans: () => (st.v ? [...g.san.slice(0, st.v.at), ...st.v.moves.slice(0, st.k).map(m => m.san)] : []),
    ucis: () => (st.v ? [...g.uci.slice(0, st.v.at), ...st.v.moves.slice(0, st.k).map(m => m.uci)] : []),
    leave: () => { st.v = null; st.k = 0; focus(); },
    // the screen is closed: every search of ours is dropped
    dispose: () => { for (const ow of owners.values()) o.cancel(ow); owners.clear(); cache.clear(); },
    // a move the board gave at game ply `cur` (or in the line shown) -> the kind, and the position is the new one
    play(cur, uci) {
      // (in a line: the position of the move shown is the position before the next one)
      const r = place(rec, { at: st.v ? st.v.at : cur, v: st.v, k: st.k, fen: st.v ? st.v.moves[st.k - 1].fen : o.fens[cur], gameUci: g.uci }, uci);
      if (!r) return null;
      if (r.kind === 'game') { st.v = null; st.k = 0; return r; }
      st.v = r.v; st.k = r.k; return r;
    },
    jump(vid, k) { const v = rec.vars.find(x => x.id === vid); if (!v || k < 1 || k > v.moves.length) return false; st.v = v; st.k = k; return true; },
    setK(k) { if (st.v) st.k = Math.max(1, Math.min(st.v.moves.length, k)); },
    remove(vid) { const was = st.v && st.v.id === vid; removeVar(rec, vid); if (was) { st.v = null; st.k = 0; } focus(); return was; },
    evShown,
    // the lines under ply `at` of the game as HTML, and the plies that have lines
    html: at => rec.vars.filter(v => v.at === at).map(v => blockHtml(v, { cur: st.v === v ? st.k : 0, fen0: o.fens[v.at], icon: o.icon, del: o.del(), group: o.group() })).join(''),
    plies: () => [...new Set(rec.vars.map(v => v.at))].sort((a, b) => b - a),
    dump: () => rec.vars.map(v => ({ id: v.id, at: v.at, moves: v.moves.map(m => ({ san: m.san, uci: m.uci, label: m.lab ? m.lab.label : null })) })),
    N,
  };
}
