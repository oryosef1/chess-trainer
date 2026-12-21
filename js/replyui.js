// "Check his reply": the screens (docs/specs/2026-12-21-check-his-reply.md). The items, the motifs and the day's queue are js/reply.js (pure), the words js/replytext.js
// (Hebrew in js/i18n-he-reply.js). This file draws a question and holds a session. app.js gives it what it needs (makeReplyUI(env)): the store (S), the shell
// (topbar, resultScreen, go, enterSession, cleanup, sfx, addXP, saveMeta, the pace and the plan's counts), the board and the shared demo.
import { Chess } from '../lib/chess.js';
import { fensOf, winFor, takenOf, PIECE_NAME } from './core.js';
import * as R from './reply.js';
import { T } from './replytext.js';
import { bcId } from './bc.js';

export function makeReplyUI(env) {
  const { S, view, $, esc } = env;
  const dev = f => { if (window.__ct) f(window.__ct); };   // dev only: the e2e reads what the screen is asking
  const evsOf = g => (S.cls[g.id] || {}).events || [];
  const alive = sid => sid === env.sid();

  /* ---------- the pool: per game, kept while the game's analysis and events stay the same ---------- */
  const per = new Map();
  const sigOf = g => `${g.ev ? g.ev.length : 0}:${g.deep ? 1 : 0}:${evsOf(g).length}:${S.thrVer || 0}:${g.thr && g.thr.p ? Object.keys(g.thr.p).length : 0}`;
  const itemsOf = g => {
    if (!g.ev || !g.ev.length || !g.color) return [];
    const sig = sigOf(g), had = per.get(g.id);
    if (had && had.sig === sig) return had.items;
    const evs = evsOf(g), items = [];
    for (let ply = R.RC_MIN_PLY; ply < g.san.length; ply++) { if (!g.ev[ply] || !g.ev[ply + 1]) continue; const it = R.rcItem(g, ply, evs.find(x => x.ply === ply)); if (it) items.push(it); }
    per.set(g.id, { sig, items }); return items;
  };
  const pool = () => S.games.flatMap(itemsOf).sort((a, b) => b.cost - a.cost || (a.id < b.id ? -1 : 1));
  // the size of the pool is kept in the profile (S.meta.rcPoolN): Today asks it at once; a background pass of a few games per slice brings it up to date
  let warming = false;
  const key = () => `${S.games.length}:${S.games[0] ? S.games[0].id : ''}:${S.games.reduce((a, g) => a + (g.ev ? g.ev.length : 0), 0)}:${S.thrVer || 0}`;
  function warm(after) {
    if (warming || S.meta.rcPoolKey === key() || !S.games.length) return; warming = true;
    const games = [...S.games], k = key(); let i = 0, n = 0;
    const step = () => {
      for (let c = 0; c < 6 && i < games.length; c++, i++) n += itemsOf(games[i]).filter(x => taken(x) || !otherDeck(x)).length;
      if (i < games.length) return void setTimeout(step, 8);
      warming = false; S.meta.rcPoolKey = k; S.meta.rcPoolN = n; env.saveMeta(); if (after) after();
    };
    setTimeout(step, 400);
  }
  const poolN = () => (Number.isFinite(S.meta.rcPoolN) ? S.meta.rcPoolN : 0);
  const taken = x => !!S.deck[x.id];
  const otherDeck = x => !!(S.deck[bcId(x.gameId, x.ply)] || S.deck[`p-${x.gameId}-${x.ply}`] || S.deck[`pun-${x.gameId}-${x.ply}`] || S.deck[`thr-${x.gameId}-${x.ply}`]);
  const dueCount = () => env.dueItems('rc').filter(d => S.byId[d.gameId]).length;
  const newLeft = () => (S.games.length ? Math.max(0, poolN() - Object.values(S.deck).filter(x => x.kind === 'rc').length) : 0);
  const day = () => R.rcQueue({ due: dueCount(), poolNew: newLeft(), doneToday: env.daily().rc || 0 });
  function due() {
    const out = [];
    for (const d of env.dueItems('rc')) { const g = S.byId[d.gameId]; if (!g || !S.cls[g.id]) continue; const it = R.rcItemAt(g, d.ply, evsOf(g)); if (it) out.push(it); }
    return out;
  }
  // (fewer than asked: the pool is dry, so the kept size is put right and Today stops offering new ones)
  const pickNew = (n, skip = new Set()) => {
    const out = R.rcPickNew(pool().filter(x => !taken(x) && !otherDeck(x)), n, skip);
    if (out.length < n) { const real = Object.values(S.deck).filter(x => x.kind === 'rc').length + out.length; if (S.meta.rcPoolN !== real) { S.meta.rcPoolN = real; env.saveMeta(); } }
    return out;
  };

  /* ---------- the session ---------- */
  async function run(mode) {
    env.setTab('train'); if (!location.hash.startsWith('#rcdrill')) env.enterSession();
    const h0 = location.hash, close = 'tr-calc';
    view.innerHTML = `${env.topbar(T.drill, { close })}${env.skeleton()}`;
    await new Promise(r => setTimeout(r, 30)); if (location.hash !== h0) return; // the pool is built once: the skeleton shows meanwhile
    const cap = mode === 'due' || mode === 'new' ? env.planTake(mode === 'new' ? 'rcnew' : 'rc') : null;
    let list;
    if (mode === 'due') list = due().slice(0, cap ? cap.n : day().due);
    else if (mode === 'new') list = pickNew(cap ? cap.n : day().new);
    else if (mode === 'list' && S.rcList) { list = S.rcList; S.rcList = null; } // (the e2e tests: a chosen list)
    else { const d = due().slice(0, R.RC_DAY); list = [...d, ...pickNew(R.RC_DAY - d.length, new Set(d.map(x => x.id)))]; }
    if (!list.length) {
      view.innerHTML = `${env.topbar(T.drill, { close })}<section class="hero" style="margin-top:12px"><h2>${esc(S.games.length ? T.drill : T.nothingYet)}</h2><p>${esc(S.games.length ? T.noneLeft : T.needGames)}</p></section>`;
      return;
    }
    session({ list, close, again: () => run() });
  }
  // the plan of a list: each item's mode, and for Safe or not? whether its candidate is the blunder or the safe move
  function plan(list) {
    if (list.every(it => it.force)) return list.map(it => ({ it, ...it.force })); // (the e2e tests: the mode and the candidate of each item)
    const modes = R.sessionModes(list, it => (S.deck[it.id] || {}).reps || 0, it => { const g = S.byId[it.gameId]; return !!g && !!R.safeAlt(g, it); });
    return list.map((it, i) => ({ it, mode: modes[i], cand: modes[i] === 'safe' ? R.candOf() : 'blunder' }));
  }
  function session(o) {
    const q = plan(o.list); let i = 0, right = 0;
    env.paceStart('rc', q.length); env.paceCount(() => i);
    const next = () => {
      env.cleanup();
      if (i >= q.length) {
        env.paceStop(i);
        env.resultScreen(T.drill, o.close, esc(T.rightOf(right, q.length)), `<p>${esc(T.endLine)}</p>`, `<button type="button" class="alt" id="hub">${esc(T.done)}</button><button type="button" id="again">${esc(T.another(R.RC_DAY))}</button>`);
        $('#hub').onclick = () => env.go(o.close); $('#again').onclick = o.again;
        return;
      }
      const x = q[i], g = S.byId[x.it.gameId];
      ask(x.it, g, x, {
        header: env.topbar(T.drill, { cnt: `${i + 1} / ${q.length}`, pct: i / q.length * 100, close: o.close }),
        onGraded: ok => { if (ok) right++; gradeItem(x.it, ok); },
        onNext: () => { i++; next(); },
      });
    };
    next();
  }
  function gradeItem(it, ok) {
    const had = S.deck[it.id], item = had || { id: it.id, kind: 'rc', gameId: it.gameId, ply: it.ply, due: env.localDate(), step: -1, reps: 0, lapses: 0 };
    S.deck[it.id] = item; env.grade(item, ok);
    const dl = env.daily(); dl.rc = (dl.rc || 0) + 1; if (!had) dl.rcNew = (dl.rcNew || 0) + 1;
    if (ok) env.addXP(6, T.xp);
    env.saveMeta();
  }

  /* ---------- one question ---------- */
  const strip = () => `<div class="rcstrip" role="note" aria-label="${esc(T.habitLabel)}"><span>${esc(T.habit1)}</span><i aria-hidden="true">·</i><span>${esc(T.habit2)}</span><i aria-hidden="true">·</i><b>${esc(T.habit3)}</b></div>`;
  // the one-line story of the punishing reply (one sentence by motif, and what it wins)
  function whyRows(g, it) {
    const fens = fensOf(g), me = g.color, M = R.replyMotif(fens[it.ply + 1], g.ev[it.ply + 1].l[0].pv, me, takenOf(fens[it.ply], it.uci)), pn = p => PIECE_NAME[p] || 'piece', rows = [];
    if (M.type === 'mate') rows.push((M.back ? T.mateBack : T.mate)(M.san));
    else if (M.type === 'mateThreat') rows.push(T.mateThreat(M.san, M.follow));
    else if (M.type === 'fork') rows.push(T.fork(M.san, pn(M.p1), M.s1, pn(M.p2), M.s2));
    else if (M.type === 'pin') rows.push(T.pin(M.san, pn(M.piece), M.sq));
    else if (M.type === 'discovered') rows.push(T.discovered(M.san));
    else if (M.type === 'hanging') rows.push(T.hanging(M.san, pn(M.piece), M.sq));
    else if (M.type === 'capture') rows.push(T.capture(M.san, pn(M.piece), M.sq));
    else if (M.type === 'check') rows.push(T.check(M.san));
    else if (M.type === 'threat' && M.follow && M.piece) rows.push(T.threatTake(M.san, M.follow, pn(M.piece), M.sq));
    else if (M.type === 'threat' && M.follow) rows.push(T.threat(M.san, M.follow));
    else rows.push(T.threatQuiet(M.san));
    if (M.win && M.type !== 'mate' && M.type !== 'mateThreat') rows.push(T.wins(M.win));
    return rows;
  }
  const engineFor = (fen, o) => (window.__ct && window.__ct.rcEngine ? Promise.resolve(window.__ct.rcEngine(fen, o)) : env.engine.search(fen, o));
  // is the move he played an answer as good as the engine's? (stored lines first; any other legal move, quiet ones too, is asked of the engine: among
  // its three best, or searched alone when it is not one of them)
  async function judge(g, it, uci) {
    const r = R.rcAccepts(g, it, uci); if (r !== null) return r;
    const fen1 = fensOf(g)[it.ply + 1], c = new Chess(fen1); let m = null; try { m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); } catch (e) { return false; }
    if (!m) return false;
    const him = g.color === 'w' ? 'b' : 'w', res = await engineFor(fen1, { nodes: 150000, multipv: 3 }).catch(() => null);
    if (!res || !res.l || !res.l.length) return false;
    const top = winFor(res.l[0], him), hit = res.l.find(l => l.pv[0].slice(0, 4) === uci.slice(0, 4));
    if (hit) return winFor(hit, him) >= top - 5;
    if (res.l.length >= 3 && winFor(res.l[2], him) < top - 5) return false; // worse than the third, which is already too far below
    const one = await engineFor(fen1, { nodes: 150000, only: [m.from + m.to + (m.promotion || '')] }).catch(() => null);
    return !!one && !!one.l && !!one.l[0] && winFor(one.l[0], him) >= top - 5;
  }
  function ask(it, g, x, { header, onGraded, onNext }) {
    env.puzzleLayout(header);
    $('.boardwrap').insertAdjacentHTML('beforebegin', strip());
    const sid = env.sid(), fens = fensOf(g), me = g.color, him = me === 'w' ? 'b' : 'w', fen0 = fens[it.ply], fen1 = fens[it.ply + 1];
    const safeAlt = x.mode === 'safe' && x.cand === 'alt' ? R.safeAlt(g, it) : null;
    const candUci = safeAlt ? safeAlt.uci : it.uci, candSan = safeAlt ? safeAlt.san : it.san;
    document.body.dataset.rc = it.id; delete document.body.dataset.rcReady; delete document.body.dataset.rcDone;
    dev(c => { c.rcAsking = { ...it, mode: x.mode, cand: safeAlt ? 'alt' : 'blunder', candUci, tempt: safeAlt ? safeAlt.tempt.uci : null }; });
    const board = env.makeBoard($('#b'), { fen: fen0, orientation: me, onMove: u => answer(u) });
    board.lastMove(it.ply > 0 ? g.uci[it.ply - 1] : null); board.arrow(candUci, 'warning'); // the ghost arrow: the move he wants to play
    env.anaHere(() => (!finished ? null : { start: g.startFen || env.anaStart, moves: g.uci.slice(0, it.ply + 1), color: me })); // only after the answer
    let finished = false, busy = false;
    $('#prompt').textContent = x.mode === 'safe' ? T.askSafe(candSan) : T.askName(candSan);
    $('#msg').className = 'msg';
    // the move is played on the board (the ghost arrow stays), then he moves the opponent's pieces
    const playIt = async () => {
      await new Promise(r => setTimeout(r, 450)); if (!alive(sid)) return;
      await board.play(it.uci); if (!alive(sid)) return;
      board.clearArrows(); board.arrow(it.uci, 'warning');
      $('#msg').textContent = T.youMove; board.enable(him); document.body.dataset.rcReady = '1';
    };
    if (x.mode === 'name') { $('#msg').textContent = ''; playIt(); }
    else {
      $('#msg').textContent = ''; document.body.dataset.rcReady = '1';
      $('#act').innerHTML = `<button type="button" class="alt" id="rcsafe">${esc(T.safe)}</button><button type="button" id="rcnot">${esc(T.notSafe)}</button>`;
      $('#rcsafe').onclick = () => saySafe(true); $('#rcnot').onclick = () => saySafe(false);
    }
    async function saySafe(saidSafe) {
      if (busy || finished) return; busy = true; delete document.body.dataset.rcReady;
      $('#act').innerHTML = '';
      if (safeAlt) return finish(saidSafe, null);                  // the safe move: right when he says Safe
      if (saidSafe) return finish(false, null, true);              // his blunder called safe
      $('#msg').className = 'msg'; $('#msg').textContent = T.showHim; busy = false; playIt();   // not safe: show his answer
    }
    async function answer(uci) {
      if (finished || busy) return; busy = true; board.disable(); delete document.body.dataset.rcReady;
      $('#msg').className = 'msg'; $('#msg').textContent = T.checking;
      const ok = await judge(g, it, uci); if (!alive(sid)) return;
      finish(ok, uci);
    }
    async function finish(ok, uci, saidSafeOnBlunder = false) {
      if (finished) return; finished = true; board.disable();
      ok ? env.sfx.good() : env.sfx.bad(); onGraded(ok);
      const rows = [], sans = it.replySan, pv = g.ev[it.ply + 1].l[0].pv;
      $('#msg').className = 'msg ' + (ok ? 'ok' : 'bad');
      if (safeAlt) {
        $('#msg').textContent = ok ? T.rightSafe : T.wrongNotSafe;
        rows.push(T.temptFails(safeAlt.tempt.san), T.betterNo(safeAlt.san), T.gameMove(it.san));
      } else {
        $('#msg').textContent = ok ? (uci && uci.slice(0, 4) !== it.reply.slice(0, 4) ? T.rightAlt(sans) : T.right) : saidSafeOnBlunder ? T.wrongSafe(sans) : T.wrong(sans);
        rows.push(...whyRows(g, it));
        const actual = g.san[it.ply + 1];
        rows.push(actual && g.uci[it.ply + 1] && g.uci[it.ply + 1].slice(0, 4) === it.reply.slice(0, 4) ? T.gameFound(actual) : T.gameNot);
        rows.push(T.better(it.bestSan));
        if (!ok) rows.push(T.comesBack);
      }
      $('#why').innerHTML = `<div class="helpbox ${ok ? '' : 'warn'}">${rows.map(t => `<p>${esc(t)}</p>`).join('')}<div id="sd"></div></div>`;
      const showHis = async () => {
        await board.set(fen1, false); if (!alive(sid)) return; board.lastMove(it.uci);
        if (safeAlt) { board.arrow(safeAlt.tempt.uci, 'bad'); return; }
        env.boardDemo($('#sd'), { start: fen1, moves: pv.slice(0, 6), me, firstLast: it.uci })(0);
      };
      const showBetter = async () => { await board.set(fen0, false); if (!alive(sid)) return; board.lastMove(it.ply > 0 ? g.uci[it.ply - 1] : null); board.arrow(it.best, 'good'); board.arrow(it.uci, 'warning'); };
      if (safeAlt) { await board.set(fen0, false); board.lastMove(it.ply > 0 ? g.uci[it.ply - 1] : null); board.arrow(safeAlt.uci, 'good'); const c = new Chess(fen0); c.move({ from: safeAlt.uci.slice(0, 2), to: safeAlt.uci.slice(2, 4), promotion: safeAlt.uci[4] || 'q' }); await board.set(c.fen(), false); board.lastMove(safeAlt.uci); board.arrow(safeAlt.tempt.uci, 'bad'); }
      else if (ok) await showBetter(); else await showHis();
      $('#act').innerHTML = `${safeAlt ? '' : `<button type="button" class="alt" id="rcalt">${esc(ok ? T.showHisAnswer : T.showBetter)}</button>`}<button type="button" id="nx">${esc(T.next)}</button>`;
      if ($('#rcalt')) { let better = ok; $('#rcalt').onclick = async () => { better = !better; $('#rcalt').textContent = T[better ? 'showHisAnswer' : 'showBetter']; if (better) await showBetter(); else await showHis(); }; }
      $('#nx').onclick = onNext;
      document.body.dataset.rcDone = ok ? 'right' : 'wrong';
      env.showBelowBoard($('#msg'));
    }
  }

  return { run, pool, due, day, dueCount, newLeft, poolN, warm, pickNew, itemsOf, judge, hasMaterial: () => poolN() > 0 || pool().length > 0 };
}
