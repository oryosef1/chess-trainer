// Side lines on the game review's board: he plays a move that is not the game's, at any ply and for either side, and it opens a line under
// that ply in the move list (like chess.com and lichess). The engine labels each move of the line with the review's own rules (labelMove).
// One level of lines: a different move inside a line makes a second line that shares the moves before it. The review's lines are kept on the
// device (the moves only, js/linekeep.js): they are not saved to the game document, so nothing here reaches the synced data.
// Pure but for the engine, which the screen hands in (search, quick, owner), and that store: no DOM. The screen (vGame in js/app.js) keeps the board.
import { Chess } from '../lib/chess.js';
import { labelMove } from './review.js';
import { winFor } from './core.js';
import { legal, place, removeVar, numbers, moveText, sameMove } from './linetree.js';
import { loadLines, saveLines, REVIEW } from './linekeep.js';
import { moveWords } from './anacoach.js';
import { T as RT } from './reviewtext.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export { legal, place, removeVar, numbers, moveText, sameMove };

/* ----- the lines of one game ----- */
// (the tree itself, which move goes on with a line and which makes another, is js/linetree.js: the shared game's page uses it too)
const STORE = new Map(); // game id -> { vars: [{ id, at, moves: [{ uci, san, fen, over, lab? }] }], seq }
export const recOf = id => { let r = STORE.get(id); if (!r) STORE.set(id, r = { vars: [], seq: 0 }); return r; };
// a game's lines: the ones of this session, else the ones kept on the device (js/linekeep.js); their labels are made again when he is on them
export function gameRec(id, fens) {
  let r = STORE.get(id);
  if (!r) { r = recOf(id); for (const v of loadLines(REVIEW, id, fens)) r.vars.push({ id: ++r.seq, ...v }); }
  return r;
}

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
  const rec = gameRec(o.id, o.fens), g = o.g, N = g.san.length;
  const save = () => saveLines(REVIEW, o.id, rec.vars); // (the moves only, on the device)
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
    const { before, after, label } = L;
    const { lines, warn } = moveWords({ fenBefore: fen, fenAfter: m.fen, uci: m.uci, san: m.san, before, after, label, loss: L.loss, wb: L.wb, wa: L.wa, best: L.best, mine: base.mine, top: true });
    return { ...base, pending: false, label, head: RT.head(label, m.san), lines, warn, loss: L.loss };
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
      st.v = r.v; st.k = r.k; if (r.kind !== 'step') save(); return r;
    },
    jump(vid, k) { const v = rec.vars.find(x => x.id === vid); if (!v || k < 1 || k > v.moves.length) return false; st.v = v; st.k = k; return true; },
    setK(k) { if (st.v) st.k = Math.max(1, Math.min(st.v.moves.length, k)); },
    remove(vid) { const was = st.v && st.v.id === vid; if (removeVar(rec, vid)) save(); if (was) { st.v = null; st.k = 0; } focus(); return was; },
    evShown,
    // the lines under ply `at` of the game as HTML, and the plies that have lines
    html: at => rec.vars.filter(v => v.at === at).map(v => blockHtml(v, { cur: st.v === v ? st.k : 0, fen0: o.fens[v.at], icon: o.icon, del: o.del(), group: o.group() })).join(''),
    plies: () => [...new Set(rec.vars.map(v => v.at))].sort((a, b) => b - a),
    dump: () => rec.vars.map(v => ({ id: v.id, at: v.at, moves: v.moves.map(m => ({ san: m.san, uci: m.uci, label: m.lab ? m.lab.label : null })) })),
    N,
  };
}
