// "Check his reply": the screens (docs/specs/2026-12-21-check-his-reply.md). The items, the motifs and the day's queue are js/reply.js (pure), the words js/replytext.js
// (Hebrew in js/i18n-he-reply.js). This file draws a question and holds a session. app.js gives it what it needs (makeReplyUI(env)): the store (S), the shell
// (topbar, resultScreen, go, enterSession, cleanup, sfx, addXP, saveMeta, the pace and the plan's counts), the board and the shared demo.
import { Chess } from '../lib/chess.js';
import { fensOf, winFor, takenOf, PIECE_NAME, sameMove } from './core.js';
import * as R from './reply.js';
import { T } from './replytext.js';
import { bsSet, btns, showLine, menuAdd, slowCheck, offerShow } from './bscreen.js';
import { bcId } from './bc.js';
import { threatLine } from './facts.js';
import { PLAYED_TEXT } from './played.js';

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
  // counted: this device's own count, and what it counted it from. The stored one is shared: another device with other games writes its own there,
  // and counting and writing again each time that arrives (Today is drawn again then) would never stop.
  let warming = false, counted = null;
  const key = () => `${R.RC_V}:${S.games.length}:${S.games[0] ? S.games[0].id : ''}:${S.games.reduce((a, g) => a + (g.ev ? g.ev.length : 0), 0)}:${S.thrVer || 0}`;
  function warm(after) {
    const k = key();
    if (warming || (counted ? counted.k : S.meta.rcPoolKey) === k || !S.games.length) return; warming = true;
    const games = [...S.games]; let i = 0, n = 0;
    const step = () => {
      for (let c = 0; c < 6 && i < games.length; c++, i++) n += itemsOf(games[i]).filter(x => taken(x) || !otherDeck(x)).length;
      if (i < games.length) return void setTimeout(step, 8);
      warming = false; counted = { k, n };
      if (S.meta.rcPoolKey !== k || S.meta.rcPoolN !== n) { S.meta.rcPoolKey = k; S.meta.rcPoolN = n; env.saveMeta(); }
      if (after) after();
    };
    setTimeout(step, 400);
  }
  const poolN = () => (counted ? counted.n : Number.isFinite(S.meta.rcPoolN) ? S.meta.rcPoolN : 0);
  const taken = x => !!S.deck[x.id];
  const otherDeck = x => !!(S.deck[bcId(x.gameId, x.ply)] || S.deck[`p-${x.gameId}-${x.ply}`] || env.deckHas(`pun-${x.gameId}-${x.ply}`) || S.deck[`thr-${x.gameId}-${x.ply}`]);
  // a record whose position is no longer offered (the rules changed, or a deeper analysis) is kept, and counted nowhere
  const offered = d => { const g = S.byId[d.gameId]; return g && S.cls[g.id] ? R.rcItemAt(g, d.ply, evsOf(g)) : null; };
  const records = () => Object.values(S.deck).filter(x => x.kind === 'rc' && offered(x)).length;
  const dueCount = () => due().length;
  const newLeft = () => (S.games.length ? Math.max(0, poolN() - records()) : 0);
  const day = () => R.rcQueue({ due: dueCount(), poolNew: newLeft(), doneToday: env.daily().rc || 0 });
  function due() {
    const out = [];
    for (const d of env.dueItems('rc')) { const it = offered(d); if (it) out.push(it); }
    return out;
  }
  // (fewer than asked: the pool is dry, so the kept size is put right and Today stops offering new ones)
  const pickNew = (n, skip = new Set()) => {
    const out = R.rcPickNew(pool().filter(x => !taken(x) && !otherDeck(x)), n, skip);
    if (out.length < n) { const real = records() + out.length; if (poolN() !== real) { counted = { k: key(), n: real }; S.meta.rcPoolN = real; env.saveMeta(); } }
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
      return env.emptyScreen(T.drill, close, S.games.length ? T.noneLeft : T.needGames, S.games.length ? T.drill : T.nothingYet);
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
    const q = plan(o.list); let i = 0, right = 0, answered = 0; // (answered: an answer counts for the day when it is given, not at Next)
    env.paceStart('rc', q.length); env.paceCount(() => answered);
    const next = () => {
      env.cleanup();
      if (i >= q.length) {
        env.paceStop(i);
        env.resultScreen(T.drill, o.close, esc(T.rightOf(right, q.length)), `<p>${right < q.length ? `<span>${esc(T.comeBack)}</span> ` : ''}<span>${esc(T.endLine)}</span></p>`, `<button type="button" class="alt" id="hub">${esc(T.done)}</button><button type="button" id="again">${esc(T.another(R.RC_DAY))}</button>`);
        $('#hub').onclick = () => env.go(o.close); $('#again').onclick = o.again;
        return;
      }
      const x = q[i], g = S.byId[x.it.gameId];
      ask(x.it, g, x, {
        header: env.topbar(T.drill, { cnt: `${i + 1} / ${q.length}`, pct: i / q.length * 100, close: o.close }),
        onGraded: ok => { if (ok) right++; answered++; gradeItem(x.it, ok); },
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
    else if (M.type === 'capture') rows.push((M.check ? T.captureCheck : T.capture)(M.san, pn(M.piece), M.sq));
    else if (M.type === 'check') rows.push(M.promo ? T.promoCheck(M.san, pn(M.promo)) : T.check(M.san));
    else if (M.type === 'threat' && M.follow && M.piece) rows.push(T.threatTake(M.san, M.follow, pn(M.piece), M.sq));
    else if (M.type === 'threat' && M.follow) rows.push(T.threat(M.san, M.follow));
    else rows.push(threatLine(fens[it.ply + 1], g.ev[it.ply + 1].l[0].pv[0], me) || T.also(M.san)); // (only a threat the board shows)
    if (M.win && M.type !== 'mate' && M.type !== 'mateThreat') rows.push(T.wins(M.win));
    return rows;
  }
  // is the move he played an answer as good as the engine's? A stored answer is; any other move, quiet ones too, is searched against the
  // stored reply (js/played.js). -> true | false | null (couldn't check)
  async function judge(g, it, uci) {
    if (R.rcAccepts(g, it, uci) === true) return true;
    return (await env.judge(fensOf(g)[it.ply + 1], uci, [it.reply], { search: env.engine.grading(window.__ct && (window.__ct.rcEngine || window.__ct.retrySearch)) })).ok;
  }
  function ask(it, g, x, { header, onGraded, onNext }) {
    env.puzzleLayout(header);
    $('.boardwrap').insertAdjacentHTML('afterbegin', strip()); // inside the board's column and kept after the answer, so the board never moves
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
    // the move is played on the board (the ghost arrow stays), then he moves the opponent's pieces
    const playIt = async () => {
      await new Promise(r => setTimeout(r, 450)); if (!alive(sid)) return;
      await board.play(it.uci); if (!alive(sid)) return;
      board.clearArrows(); board.arrow(it.uci, 'warning');
      board.enable(him); document.body.dataset.rcReady = '1';
    };
    if (x.mode === 'name') playIt();
    else {
      document.body.dataset.rcReady = '1';
      $('#act').innerHTML = btns(['rcsafe', esc(T.safe), 'alt'], ['rcnot', esc(T.notSafe)]);
      $('#rcsafe').onclick = () => saySafe(true); $('#rcnot').onclick = () => saySafe(false);
    }
    async function saySafe(saidSafe) {
      if (busy || finished) return; busy = true; delete document.body.dataset.rcReady;
      $('#act').innerHTML = '';
      if (safeAlt) return finish(saidSafe, null);                  // the safe move: right when he says Safe
      if (saidSafe) return finish(false, null, true);              // his blunder called safe
      $('#prompt').textContent = T.showHim; busy = false; playIt();   // not safe: show his answer
    }
    async function answer(uci) {
      if (finished || busy) return; busy = true; board.disable(); delete document.body.dataset.rcReady;
      bsSet(view, 'checking', { msg: T.checking });
      const ok = await slowCheck(judge(g, it, uci), { row: $('#act'), drop: env.engine.dropGrades }); if (!alive(sid)) return;
      if (ok && ok.shown) return peek();
      if (ok != null) return finish(ok, uci);
      await board.set(fen1, false); if (!alive(sid)) return;
      board.arrow(it.uci, 'warning'); bsSet(view, 'ask', { msg: PLAYED_TEXT.unsure }); busy = false; board.enable(him); document.body.dataset.rcReady = '1';
      offerShow($('#act'), peek);
    }
    // "Show me" where the check ran long or failed: the reply, nothing graded
    function peek() { if (finished) return; finished = true; env.peek(fen1, it.reply, onNext); }
    async function finish(ok, uci, saidSafeOnBlunder = false) {
      if (finished) return; finished = true; board.disable();
      ok ? env.sfx.good() : env.sfx.bad(); onGraded(ok);
      const pv = g.ev[it.ply + 1].l[0].pv;
      // one sentence, and the small line under it
      let say, small, wins = '';
      if (safeAlt) {
        say = ok ? T.rightSafe : T.wrongNotSafe;
        small = T.temptFails(safeAlt.tempt.san);
      } else {
        const [story, won = ''] = whyRows(g, it);
        say = story; wins = won;
        const other = ok && uci && !sameMove(uci, it.reply) ? PLAYED_TEXT.also(new Chess(fen1).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }).san, it.replySan) : saidSafeOnBlunder ? T.notWasSafe : '';
        small = [other, T.better(it.bestSan)].filter(Boolean).join(' ');
      }
      const lastOf = k => (k > 0 ? g.uci[k - 1] : null);
      let better = ok;
      const showHis = async () => {
        await board.set(fen1, false); if (!alive(sid)) return; board.lastMove(it.uci);
        board.arrow(safeAlt ? safeAlt.tempt.uci : it.reply, 'bad');
      };
      const showBetter = async () => { await board.set(fen0, false); if (!alive(sid)) return; board.lastMove(lastOf(it.ply)); board.arrow(it.best, 'good'); board.arrow(it.uci, 'warning'); };
      const drawBoard = async () => {
        if (safeAlt) {
          await board.set(fen0, false); const c = new Chess(fen0); c.move({ from: safeAlt.uci.slice(0, 2), to: safeAlt.uci.slice(2, 4), promotion: safeAlt.uci[4] || 'q' });
          await board.set(c.fen(), false); board.lastMove(safeAlt.uci); board.arrow(safeAlt.tempt.uci, 'bad');
        } else if (better) await showBetter(); else await showHis();
      };
      const toggle = () => { if (!safeAlt) menuAdd(view, [['rcalt', esc(T[better ? 'showHisAnswer' : 'showBetter'])]]); if ($('#rcalt')) $('#rcalt').onclick = async () => { better = !better; toggle(); paint(); }; };
      const paint = async () => {
        bsSet(view, ok ? 'right' : 'wrong', { say, small: esc(small), why: '', act: btns(!safeAlt && ['more', esc(T.showMe), 'alt'], ['nx', esc(T.next)]) });
        $('#nx').onclick = onNext;
        if ($('#more')) $('#more').onclick = () => showLine(view, { demo: env.boardDemo, start: fen1, moves: pv.slice(0, 6), me, done: ['nx', esc(T.next)], onDone: onNext, onBack: paint, tail: esc(wins) });
        await drawBoard();
      };
      toggle();
      await paint(); if (!alive(sid)) return;
      document.body.dataset.rcDone = ok ? 'right' : 'wrong';
    }
  }

  return { run, pool, due, day, dueCount, newLeft, poolN, warm, pickNew, itemsOf, judge, hasMaterial: () => poolN() > 0 || pool().length > 0 };
}
