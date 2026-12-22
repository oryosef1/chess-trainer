// The rook-endgame course screens (Endgames > Rook endgames): the course list, a lesson (idea + demos) and its practice positions, played out
// against the engine until the result is reached. The logic is js/rookc.js (pure), the lessons js/rookcdata.js, the words js/rookctext.js.
// app.js gives this file what it needs (makeRookCUI(env)): the store (S), the shell (topbar, resultScreen, go, enterSession, cleanup, sfx, addXP,
// saveMeta, paceStart), a board (makeBoard/board), the demo stepper (demo) and the engine (search). Nothing else of app.js is used.
//
// Who plays the other side: the cache (data/rookc-tb.json) has the tablebase's best reply for the positions the lesson's own lines reach, and the
// result of every move of the player's. A position it does not hold (a move off the main lines) goes to the app's Stockfish at full strength,
// and its verdict to the engine's evaluation (an engine read of a tablebase position is near perfect, but not exact: the cache is).
import { Chess } from '../lib/chess.js';
import * as R from './rookc.js';
import { LESSONS, CARDS_LESSON } from './rookcdata.js';
import { T } from './rookctext.js';

const NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const sans = (fen, ucis) => { const c = new Chess(fen), out = []; for (const u of ucis) { try { const num = c.moveNumber(), white = c.turn() === 'w', m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); out.push((white ? `${num}.` : out.length ? '' : `${num}...`) + m.san); } catch (e) { break; } } return out; };

export function makeRookCUI(env) {
  const { S, view, $, esc } = env;
  const alive = sid => sid === env.sid();
  const dev = f => { if (window.__ct) f(window.__ct); };
  let DB = null, loading = null;
  const loadDb = () => (DB ? Promise.resolve(DB) : (loading ||= fetch('data/rookc-tb.json').then(r => r.json()).then(d => (DB = d), () => (DB = { nodes: {}, sf: {}, cards: [] }))));
  const prog = () => (S.meta.rookc ||= {});
  const bdi = x => `<bdi dir="ltr" data-notr>${esc(x)}</bdi>`;
  const lessonOf = id => LESSONS.find(L => L.id === id);
  const levelWord = L => (L.level === 'essential' ? T.levelEssential : L.level === 'practical' ? T.levelPractical : T.levelKey);
  const cpFor = (line, me) => { const w = env.winFor(line, me); return line.t === 'm' ? (w > 50 ? 9999 : -9999) : (me === 'w' ? line.v : -line.v); };

  /* ---------- the course ---------- */
  function list() {
    loadDb();   // (warm: the first lesson needs it)
    const p = prog(), done = R.doneCount(LESSONS, p), nx = R.nextLesson(LESSONS, p), n = LESSONS.length;
    const rows = LESSONS.map((L, i) => {
      const s = R.lessonState(p, L);
      const tag = s.done ? T.tagDone : s.ok || s.seen ? `${s.ok}/${s.n}` : T.tagNew;
      return `<a class="item" href="#rookc-${L.id}"><span><b>${i + 1}. <span>${esc(L.name)}</span></b><br><small><span>${esc(levelWord(L))}</span> · <span>${esc(T.positions(L.practice.length))}</span></small></span><span class="tag ${s.done ? 'win' : ''}">${esc(tag)}</span></a>`;
    }).join('');
    view.innerHTML = `${env.topbar(T.title, { sub: T.done(done, n), close: 'endgames' })}
      ${nx ? `<section class="hero" style="margin-top:8px"><div class="eyebrow">${esc(R.lessonState(p, nx).seen ? T.review : T.nextUp)}</div><h2>${esc(nx.name)}</h2><p>${esc(nx.idea[0])}</p><button type="button" id="go1">${esc(R.lessonState(p, nx).seen ? T.review : T.start)}</button></section>`
        : `<section class="hero" style="margin-top:8px"><h2>${esc(T.allDone)}</h2><p>${esc(T.allDoneNote)}</p></section>`}
      <section class="card"><h2>${esc(T.hub)}</h2><p class="note" style="margin:0 0 8px">${esc(T.hubSub)}</p><div class="list" id="rclist">${rows}</div></section>
      <section class="card"><div class="list"><a class="item" href="#rookend"><span><b>${esc(T.realLink)}</b><br><small>${esc(T.realNote)}</small></span></a></div></section>
      <p class="note">${esc(T.trust)}</p>`;
    if (nx) $('#go1').onclick = () => env.go('rookc-' + nx.id);
  }

  /* ---------- a lesson: the idea and the demos ---------- */
  async function lesson(id) {
    const L = lessonOf(id); if (!L) return env.go('rookc');
    await loadDb(); const sid = env.sid();
    env.paceStart('rookc', L.practice.length);
    R.markSeen(prog(), L.id); env.saveMeta();
    const me0 = L.demos[0].me, pick = L.demos.length > 1;
    view.innerHTML = `${env.topbar(L.name, { sub: T.course, close: 'rookc' })}
      <div class="boardwrap"><div class="board" id="b"></div></div>
      <section class="panel"><div class="helpbox"><p><b>${esc(T.watch)}</b></p><p class="soft">${esc(T.stepHint)}</p>
        ${pick ? `<div class="chips" id="dpick" role="group">${L.demos.map((d, i) => `<button type="button" data-d="${i}" class="${i ? '' : 'on'}">${esc(d.title || T.demoN(i + 1, L.demos.length))}</button>`).join('')}</div>` : ''}
        <div id="demo"></div></div>
        <p class="prompt">${esc(T.idea)}</p>${L.idea.map(t => `<p>${esc(t)}</p>`).join('')}</section>
      <div class="actions"><button type="button" id="start">${esc(T.play(L.practice.length))}</button></div>`;
    env.makeBoard($('#b'), { fen: L.demos[0].fen, orientation: me0 });
    const show = async i => {
      if (!alive(sid)) return;
      const d = L.demos[i], b = env.board();
      if (b && b.orient !== d.me) await b.flip();
      for (const x of view.querySelectorAll('#dpick button')) x.classList.toggle('on', +x.dataset.d === i);
      env.demo($('#demo'), { start: d.fen, moves: d.moves.split(' '), me: d.me, notes: d.notes, marks: d.marks || null })(0);
    };
    for (const x of view.querySelectorAll('#dpick button')) x.onclick = () => show(+x.dataset.d);
    show(0);
    $('#start').onclick = () => play(L, 0, []);
    dev(c => { c.rookcLesson = { id: L.id, demos: L.demos.length, practice: L.practice.length }; });
  }

  /* ---------- practice: play a position out ---------- */
  async function play(L, k, results) {
    if (L.id === CARDS_LESSON) return cards(L, k, results);
    env.cleanup(); env.enterSession();
    await loadDb();
    const sid = env.sid(), P = L.practice[k], me = P.me, goal = R.goalOf(P), n = L.practice.length, isSf = P.src === 'sf';
    env.paceStart('rookc', n);
    view.innerHTML = `${env.topbar(L.name, { sub: T.vs, cnt: `${k + 1} / ${n}`, pct: k / n * 100, close: 'rookc-' + L.id })}
      <div class="boardwrap"><div class="board" id="b"></div></div>
      <section class="panel"><p class="prompt" id="prompt"></p><p class="msg" id="msg"></p>
        <div id="exp" class="explain"><div id="help"></div><p class="note" id="rcinfo"></p><p class="soft" id="pmoves"></p></div>
        <div class="row" id="actions"><button type="button" class="alt" id="hintb">${esc(T.hint)}</button><button type="button" class="alt" id="undo">${esc(T.takeBack)}</button><button type="button" class="alt" id="restart">${esc(T.restart)}</button><button type="button" id="exit">${esc(k + 1 < n ? T.skip : T.finish)}</button></div></section>`;
    const board = env.makeBoard($('#b'), { fen: P.fen, orientation: me });
    $('#prompt').textContent = P.task || L.task || (goal.type === 'promote' ? (me === 'w' ? T.taskWinW : T.taskWinB) : (me === 'w' ? T.taskHoldW : T.taskHoldB)(goal.moves || R.HOLD_MOVES));
    const say = (t, cls = '') => { const m = $('#msg'); if (!m) return; m.className = 'msg ' + cls; m.textContent = t; };
    const gone = () => !alive(sid) || env.board() !== board || !$('#prompt');
    let hist = [{ fen: P.fen, uci: null }], moves = 0, tries = 0, helped = false, ended = false, busy = false, failed = null;
    const top = () => hist[hist.length - 1];
    const state = s => { document.body.dataset.rcState = s; };
    const movesText = () => {
      const ucis = hist.slice(1).map(h => h.uci), out = sans(P.fen, ucis);
      $('#pmoves').textContent = out.join(' ');
      $('#undo').disabled = (hist.length < 2 && !failed) || busy; $('#restart').disabled = hist.length < 2 || busy;
      const info = $('#rcinfo');
      info.textContent = goal.type === 'promote' ? '' : T.holdCount(Math.min(moves + 1, goal.moves || R.HOLD_MOVES), goal.moves || R.HOLD_MOVES);
    };
    const finishWith = (won, text) => {
      ended = true; busy = false; board.disable(); state(won ? 'won' : 'lost');
      say(text, won ? 'ok' : 'bad'); if (won) env.sfx.good(); else env.sfx.bad();
      if (won) {
        const first = tries === 0 && !helped;
        const again = ((prog()[L.id] || {}).ok || []).includes(k);   // XP once a position (a repeat is practice)
        results[k] = first; R.markSolved(prog(), L.id, k, first); { const dl = env.daily(); dl.rookc = (dl.rookc || 0) + 1; } if (!again) env.addXP(first ? 15 : 8, 'rook ending'); env.saveMeta();
        $('#exit').textContent = k + 1 < n ? T.next : T.finish; $('#exit').focus();
        dev(c => { c.rookc = { ...(c.rookc || {}), solved: [...(c.rookc && c.rookc.solved || []), `${L.id}:${k}`] }; });
      }
    };
    // the engine: a search of the position the player's move left (it gives his reply too)
    const search = (fen, nodes = 400000) => env.search(fen, { nodes, multipv: 1 });
    const replyFor = async fen => {
      const c = R.cachedReply(DB, fen); if (c) return { uci: c, src: 'tb' };
      const r = await search(fen);
      return r.l.length ? { uci: r.l[0].pv[0], src: 'sf', line: r.l[0] } : null;
    };
    const bestFor = async fen => {
      const c = R.cachedReply(DB, fen); if (c) return c;
      const r = await search(fen, 300000); return r.l.length ? r.l[0].pv[0] : null;
    };
    // the verdict of a move not in the cache: the engine's evaluation of the position after it
    const engineJudge = async after => {
      const r = await search(after); if (!r.l.length) return { ok: true, cp: 0, line: null };
      const cp = cpFor(r.l[0], me);
      const ok = goal.type === 'promote' ? cp >= 250 : cp >= (goal.floor == null ? -120 : goal.floor);
      return { ok, cp, line: r.l[0], v: ok ? (goal.type === 'promote' ? 'w' : 'd') : (cp > -120 ? 'd' : 'l') };
    };
    const yourTurn = async () => {
      if (gone()) return;
      const t = top(); await board.set(t.fen, true); board.lastMove(t.uci); movesText();
      busy = false; board.enable(me); state('play'); document.body.dataset.poReady = '1';
    };
    const engineMove = async fen => {
      delete document.body.dataset.poReady;
      const r = await replyFor(fen); if (gone() || !r) return;
      const mv = await board.play(r.uci); env.moveSound(mv); if (gone()) return;
      hist.push({ fen: board.fen(), uci: r.uci });
      say(T.hisReply(mv ? mv.san : r.uci), '');
      const es = R.endState(board.fen(), me, goal, { moves });
      if (es === 'lost') return finishWith(false, T.mated);
      if (es === 'drawn') return goal.type === 'promote' ? finishWith(false, T.notDraw) : finishWith(true, new Chess(board.fen()).isStalemate() ? T.heldStale : T.heldDraw);
      await yourTurn();
    };
    const failMove = async (before, after, uci, san, why) => {
      tries++; failed = { before, uci };
      say(why, 'bad'); env.sfx.bad();
      const r = await replyFor(after);
      if (gone()) return;
      if (r) { const mv = await board.play(r.uci); if (mv) env.moveSound(mv); board.arrow(r.uci, 'bad'); }
      const best = tries >= 2 ? await bestFor(before) : null;
      if (gone()) return;
      $('#help').innerHTML = `<div class="helpbox warn"><p><span>${esc(T.remember)}</span> <span>${esc(L.hint)}</span></p>${best ? `<p><b>${esc(T.bestWas(env.uciToSan(before, best)))}</b></p><p class="note">${esc(T.helped)}</p>` : ''}</div>
        <div class="row"><button type="button" id="retry">${esc(T.retry)}</button></div>`;
      if (best) helped = true;
      $('#retry').onclick = async () => {
        $('#help').innerHTML = ''; say('');
        await board.set(before, false); board.lastMove(top().uci);
        if (best) board.arrow(best, 'good');
        failed = null; busy = false; board.enable(me); state('play'); document.body.dataset.poReady = '1';
      };
      busy = false; state('fail');   // (the screen is complete: the e2e waits for this)
    };
    board.onMove = async (uci, san, mv) => {
      if (busy || ended || gone()) return;
      busy = true; board.disable(); env.moveSound(mv); delete document.body.dataset.poReady;
      const before = top().fen, after = board.fen(), promoted = !!(mv && mv.promotion);
      let j = R.judgeMove(DB, before, uci, P), line = null;
      if (j.ok === null || isSf) { const e = await engineJudge(after); if (gone()) return; j = { ok: e.ok, v: e.v }; line = e.line; }
      if (!j.ok) {
        const win = goal.type === 'promote';
        return failMove(before, after, uci, san, isSf || j.v === null ? (win ? T.lossEngineDraw : T.lossEngine) : j.v === 'l' ? T.lossToLost : win ? T.lossWinToDraw : T.lossToLost);
      }
      hist.push({ fen: after, uci }); moves++; failed = null; say(goal.type === 'promote' ? T.goodWin : T.goodHold, 'ok'); movesText();
      const es = R.endState(after, me, goal, { moves, promoted });
      if (es === 'won') { const bb = new Chess(after); return finishWith(true, bb.isCheckmate() ? T.winMate : promoted ? T.winQueen : T.winBare); }
      if (es === 'drawn') return goal.type === 'promote' ? finishWith(false, T.notDraw) : finishWith(true, new Chess(after).isStalemate() ? T.heldStale : moves >= (goal.moves || R.HOLD_MOVES) ? T.heldMoves(moves) : T.heldDraw);
      if (es === 'lost') return finishWith(false, T.mated);
      if (R.deadDraw(DB, after, goal)) return finishWith(true, T.heldDead);
      if (goal.type === 'promote' && moves >= (goal.max || R.WIN_MAX)) return finishWith(false, T.slowWin(moves));
      // his reply: the cache, else the engine (the search that judged the move gave it already)
      if (line && !R.cachedReply(DB, after)) {
        const u = line.pv[0], mv2 = await board.play(u); env.moveSound(mv2); if (gone()) return;
        hist.push({ fen: board.fen(), uci: u }); say(T.hisReply(mv2 ? mv2.san : u), '');
        const e2 = R.endState(board.fen(), me, goal, { moves });
        if (e2 === 'lost') return finishWith(false, T.mated);
        if (e2 === 'drawn') return goal.type === 'promote' ? finishWith(false, T.notDraw) : finishWith(true, T.heldDraw);
        return yourTurn();
      }
      return engineMove(after);
    };
    $('#hintb').onclick = () => {
      $('#help').innerHTML = `<div class="helpbox"><p><span>${esc(T.remember)}</span> <span>${esc(L.hint)}</span></p></div>`;
    };
    $('#undo').onclick = async () => {
      if (failed && $('#retry')) return $('#retry').click();   // a move that failed: Undo is the retry
      if (busy || hist.length < 2) return;
      if (ended && (results[k] != null)) return;
      ended = false; $('#help').innerHTML = ''; say('');
      hist.pop(); moves = Math.max(0, moves - 1);
      while (hist.length > 1 && new Chess(top().fen).turn() !== me) hist.pop();
      await yourTurn();
    };
    $('#restart').onclick = async () => {
      if (busy || hist.length < 2) return;
      if (ended && results[k] != null) return;
      ended = false; $('#help').innerHTML = ''; say(''); hist = [hist[0]]; moves = 0;
      await start();
    };
    $('#exit').onclick = () => { if (k + 1 < n) play(L, k + 1, results); else done(L, results); };
    const start = async () => {
      busy = true; await board.set(P.fen, false);
      if (new Chess(P.fen).turn() !== me) { await engineMove(P.fen); } else { await yourTurn(); }
    };
    dev(c => { c.rookcPlay = { id: L.id, k, fen: () => top().fen, me, goal, tries: () => tries, moves: () => moves, ended: () => ended, db: () => DB }; });
    await start();
  }

  /* ---------- find the move: cards from real games ---------- */
  async function cards(L, k, results) {
    env.cleanup(); env.enterSession(); await loadDb();
    const sid = env.sid(), C = L.practice[k], n = L.practice.length, own = !!S.meta.owner;
    env.paceStart('rookc', n);
    view.innerHTML = `${env.topbar(L.name, { sub: T.cardTitle, cnt: `${k + 1} / ${n}`, pct: k / n * 100, close: 'rookc-' + L.id })}
      <div class="boardwrap"><div class="board" id="b"></div></div>
      <section class="panel"><p class="prompt" id="prompt"></p><p class="msg" id="msg"></p><div id="exp" class="explain"><div id="help"></div></div>
        <p class="note">${esc(own ? T.cardFrom : T.cardFromReal)}</p>
        <div class="row" id="actions"><button type="button" class="alt" id="hintb">${esc(T.hint)}</button><button type="button" id="exit">${esc(k + 1 < n ? T.skip : T.finish)}</button></div></section>`;
    const board = env.makeBoard($('#b'), { fen: C.fen, orientation: C.me });
    $('#prompt').textContent = own ? T.cardAsk : T.cardAskG;
    const say = (t, cls = '') => { const m = $('#msg'); m.className = 'msg ' + cls; m.textContent = t; };
    let tries = 0, over = false, busy = false;
    const gone = () => !alive(sid) || env.board() !== board || !$('#prompt');
    const ok = new Set(C.ok);
    const reveal = async won => {
      over = true; board.disable(); document.body.dataset.rcState = won ? 'won' : 'lost';
      const best = C.ok[0], san = env.uciToSan(C.fen, best);
      $('#help').innerHTML = `<div class="helpbox"><p><b>${esc(T.cardAnswer(san))}</b></p><p>${esc(C.loss >= 900 ? T.cardLostBig(env.uciToSan(C.fen, C.played)) : T.cardLost(env.uciToSan(C.fen, C.played), (C.loss / 100).toFixed(1)))}</p><p class="note">${esc(C.src === 'tb' ? T.cardWhyTb : T.cardWhySf)}</p></div>`;
      if (!won) { board.arrow(best, 'good'); }
      if (won) { const first = tries === 0, again = ((prog()[L.id] || {}).ok || []).includes(k); results[k] = first; R.markSolved(prog(), L.id, k, first); { const dl = env.daily(); dl.rookc = (dl.rookc || 0) + 1; } if (!again) env.addXP(first ? 12 : 6, 'rook ending'); env.saveMeta(); }
      $('#exit').textContent = k + 1 < n ? T.next : T.finish;
    };
    board.onMove = async uci => {
      if (busy || over) return; busy = true; board.disable();
      if (ok.has(uci)) { say(T.cardRight, 'ok'); env.sfx.good(); await reveal(true); busy = false; return; }
      tries++; env.sfx.bad();
      await board.set(C.fen, false);
      if (tries >= 2) { say(T.cardWrong, 'bad'); await reveal(false); busy = false; return; }
      say(T.cardWrong, 'bad'); busy = false; board.enable(C.me);
    };
    $('#hintb').onclick = () => { $('#help').innerHTML = `<div class="helpbox"><p><span>${esc(T.remember)}</span> <span>${esc(L.hint)}</span></p></div>`; };
    $('#exit').onclick = () => { if (k + 1 < n) play(L, k + 1, results); else done(L, results); };
    await board.set(C.fen, false); if (gone()) return; board.enable(C.me); document.body.dataset.poReady = '1'; document.body.dataset.rcState = 'play';
    dev(c => { c.rookcPlay = { id: L.id, k, card: C, tries: () => tries, over: () => over }; });
  }

  /* ---------- the end of a lesson's practice ---------- */
  function done(L, results) {
    env.cleanup();
    const n = L.practice.length, firsts = results.filter(Boolean).length, s = R.lessonState(prog(), L);
    const nx = R.nextLesson(LESSONS, prog());
    const body = `<p>${esc(s.done ? (firsts === n ? T.resultClean : T.resultOk) : T.resultMore)}</p>${nx && nx.id !== L.id ? `<p class="note"><span>${esc(T.nextIs)}</span> <b>${esc(nx.name)}</b></p>` : ''}`;
    const actions = `<button type="button" class="alt" id="back">${esc(T.toCourse)}</button>${s.done ? '' : `<button type="button" class="alt" id="again">${esc(T.again)}</button>`}${nx && nx.id !== L.id ? `<button type="button" id="nxl">${esc(T.nextLesson)}</button>` : ''}`;
    env.resultScreen(L.name, 'rookc', esc(T.result(firsts, n)), body, actions, { cheer: s.done });
    $('#back').onclick = () => env.go('rookc');
    if ($('#again')) $('#again').onclick = () => env.go('rookc-' + L.id);
    if (nx && nx.id !== L.id) $('#nxl').onclick = () => env.go('rookc-' + nx.id);
    dev(c => { c.rookcDone = { id: L.id, firsts, n, done: s.done }; });
  }

  const run = (a, b) => (a ? (b ? (async () => { const L = lessonOf(a); if (!L) return env.go('rookc'); await loadDb(); play(L, Math.max(0, Math.min(L.practice.length - 1, (+b || 1) - 1)), []); })() : lesson(a)) : list());
  return { run, list, lesson, play, state: () => R.nextLesson(LESSONS, prog()), lessons: LESSONS, db: loadDb };
}
