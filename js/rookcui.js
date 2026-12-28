// The rook-endgame course screens (Endgames > Rook endgames): the course list, a lesson (idea + demos) and its practice positions, played out
// against the engine until the result is reached. The logic is js/rookc.js (pure), the lessons js/rookcdata.js, the words js/rookctext.js.
// app.js gives this file what it needs (makeRookCUI(env)): the store (S), the shell (topbar, resultScreen, go, enterSession, cleanup, sfx, addXP,
// saveMeta, paceStart, paceCount, paceTick), a board (makeBoard/board), the demo stepper (demo) and the engine (search). Nothing else of app.js is used.
//
// Who plays the other side: the cache (data/rookc-tb.json) has the tablebase's best reply for the positions the lesson's own lines reach, and the
// result of every move of the player's. A position it does not hold (a move off the main lines) goes to the app's Stockfish at full strength,
// and its verdict to the engine's evaluation (an engine read of a tablebase position is near perfect, but not exact: the cache is).
import { Chess } from '../lib/chess.js';
import * as R from './rookc.js';
import { LESSONS, CARDS_LESSON, CARD_WHY } from './rookcdata.js';
import { T } from './rookctext.js';
import { bsHtml, bsSet, btns, showLine, menuAdd, moveSay, hintNext, slowCheck, offerShow } from './bscreen.js';
import { contentId } from './resume.js';
import { provenWhy, PLAYED_TEXT } from './played.js';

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

  /* ---------- where he was in a lesson's practice (js/resume.js) ---------- */
  const flowOf = L => 'rookc:' + L.id, contentOf = L => contentId(L.practice.map(p => p.fen));
  function goOn(L, at) {
    if (!at) return play(L, 0, []);
    const results = at.results.map(r => r ?? undefined);   // (JSON keeps a position not solved as null)
    if (!at.past) return play(L, at.step, results, at);
    return at.step + 1 < L.practice.length ? play(L, at.step + 1, results) : done(L, results);
  }

  /* ---------- a lesson: the idea and the demos ---------- */
  async function lesson(id) {
    const L = lessonOf(id); if (!L) return env.go('rookc');
    await loadDb(); const sid = env.sid();
    env.paceStart('rookc', 0);
    R.markSeen(prog(), L.id); env.saveMeta();
    // a reload while a position was on the board opens that position (the page is not drawn under it: its demo's board would still be drawing)
    const kept = env.at.page(flowOf(L), contentOf(L), env.fresh());
    if (kept.straight) return goOn(L, kept.at);
    const me0 = L.demos[0].me, pick = L.demos.length > 1;
    view.innerHTML = bsHtml(env.topbar(L.bar || L.name, { sub: T.course, close: 'rookc' }), { extra: `<div class="rcless"><div class="helpbox"><p><b>${esc(T.watch)}</b></p><p class="soft">${esc(T.stepHint)}</p>
        ${pick ? `<div class="chips" id="dpick" role="group">${L.demos.map((d, i) => `<button type="button" data-d="${i}" class="${i ? '' : 'on'}">${esc(d.title || T.demoN(i + 1, L.demos.length))}</button>`).join('')}</div>` : ''}
        <div id="demo"></div></div>
        <p><b>${esc(T.idea)}</b></p>${L.idea.map(t => `<p>${esc(t)}</p>`).join('')}</div>` });
    bsSet(view, 'ask', { act: btns(['start', esc(T.play(L.practice.length))]) });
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
    $('#start').onclick = () => goOn(L, env.at.load(flowOf(L), contentOf(L)));
    dev(c => { c.rookcLesson = { id: L.id, demos: L.demos.length, practice: L.practice.length }; });
  }

  /* ---------- practice: play a position out ---------- */
  const spans = (...list) => list.filter(Boolean).map(t => `<span>${esc(t)}</span>`).join(' ');
  const hintHtml = L => `<p>${spans(T.remember, L.hint)}</p>`;
  const on = (id, f) => { const e = $(id); if (e) e.onclick = f; };

  async function play(L, k, results, at = null) {
    if (L.id === CARDS_LESSON) return cards(L, k, results, at);
    env.cleanup(); env.enterSession();
    await loadDb();
    const sid = env.sid(), P = L.practice[k], me = P.me, goal = R.goalOf(P), n = L.practice.length, isSf = P.src === 'sf', hold = goal.moves || R.HOLD_MOVES;
    // a position counts for the day when its result is in (once: a result is kept, js/resume.js, and never asked again)
    const had = results[k] != null;
    env.paceStart('rookc', 0); env.paceCount(() => (!had && results[k] != null ? 1 : 0));
    view.innerHTML = bsHtml(env.topbar(L.bar || L.name, { sub: T.vs, cnt: `${k + 1} / ${n}`, pct: k / n * 100, close: 'rookc-' + L.id }), { extra: '<div class="linemoves" id="pmoves" data-notr hidden></div>' });
    const board = env.makeBoard($('#b'), { fen: P.fen, orientation: me });
    const task = P.task || L.task || (goal.type === 'promote' ? (me === 'w' ? T.taskWinW : T.taskWinB) : (me === 'w' ? T.taskHoldW : T.taskHoldB)(hold));
    const gone = () => !alive(sid) || env.board() !== board || !$('#prompt');
    let hist = [{ fen: P.fen, uci: null }], moves = 0, tries = 0, hints = 0, helped = false, ended = false, busy = false, failed = null;
    let good = false, reply = '';   // what the small line says: the last move held, and his answer to it
    const top = () => hist[hist.length - 1];
    if (at) {   // the moves, the misses and the help of the visit before a reload
      for (const u of at.ucis || []) {
        const c = new Chess(top().fen), mine = c.turn() === me;
        try { c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { break; }
        hist.push({ fen: c.fen(), uci: u }); if (mine) moves++;
      }
      tries = at.tries; hints = at.hints; helped = at.helped;
    }
    // (a lost position is not kept: what he comes back to is the start of it, as after Retry)
    const keep = () => env.at.save(flowOf(L), contentOf(L), k, { results, past: results[k] != null, ucis: ended && results[k] == null ? [] : hist.slice(1).map(h => h.uci), tries, hints, helped, on: true });
    env.at.playing(flowOf(L)); keep();
    const state = s => { document.body.dataset.rcState = s; };
    const poReady = v => { if (v) document.body.dataset.poReady = '1'; else delete document.body.dataset.poReady; };
    const note = () => spans(good && (goal.type === 'promote' ? T.goodWin : T.goodHold), reply && T.hisReply(reply), goal.type !== 'promote' && T.holdCount(Math.min(moves + 1, hold), hold));
    const movesText = () => { const el = $('#pmoves'); el.textContent = sans(P.fen, hist.slice(1).map(h => h.uci)).join(' '); el.hidden = hist.length < 2; el.scrollLeft = el.scrollWidth; keep(); };
    const next = () => (k + 1 < n ? play(L, k + 1, results) : done(L, results));
    // the "..." menu: take back, start over, leave the position (only what does something now)
    const menu = () => {
      const open = results[k] == null, back = open && !busy && hist.length > 1;
      menuAdd(view, [back && !failed && ['undo', esc(T.takeBack)], back && !ended && ['restart', esc(T.restart)], open && ['exit', esc(k + 1 < n ? T.skip : T.finish)]]);
      on('#undo', undo); on('#restart', restart); if (open) on('#exit', next);
    };
    const ask = () => { bsSet(view, 'ask', { msg: '', say: '', why: '', prompt: task, small: note(), act: btns(['hintb', hints ? 'Show move' : esc(T.hint), 'alt']) }); on('#hintb', hint); };
    // the first tap: the lesson's hint (free, as before). The second: the move, and the position no longer counts as a first try
    const hint = async () => {
      if (busy || ended || gone()) return;
      if (!hints++) return hintNext(), bsSet(view, 'ask', { prompt: '', why: hintHtml(L), small: '' });
      const fen = top().fen, best = await bestFor(fen); if (gone() || busy || top().fen !== fen) return;
      if (!best) return bsSet(view, 'ask', { msg: 'The engine did not answer.' }); // (the button is still there: another tap asks again)
      helped = true; keep(); board.arrow(best, 'good');
      bsSet(view, 'ask', { why: '', prompt: '', say: T.bestWas(env.uciToSan(fen, best)), act: '' });
    };
    const finishWith = (won, text) => {
      ended = true; busy = false; board.disable(); poReady(false); state(won ? 'won' : 'lost');
      if (won) env.sfx.good(); else env.sfx.bad();
      if (won) {
        const first = tries === 0 && !helped;
        const again = ((prog()[L.id] || {}).ok || []).includes(k);   // XP once a position (a repeat is practice)
        results[k] = first; R.markSolved(prog(), L.id, k, first); { const dl = env.daily(); dl.rookc = (dl.rookc || 0) + 1; } if (!again) env.addXP(first ? 15 : 8, 'rook ending'); env.saveMeta();
        dev(c => { c.rookc = { ...(c.rookc || {}), solved: [...(c.rookc && c.rookc.solved || []), `${L.id}:${k}`] }; });
      }
      keep();
      bsSet(view, won ? 'right' : 'wrong', { say: text, why: '', small: '', act: won ? btns(['exit', esc(k + 1 < n ? T.next : T.finish)]) : btns(['retry', esc(T.retry)]) });
      menu();
      if (won) { on('#exit', next); $('#exit').focus(); } else on('#retry', restart);
    };
    // the engine: a search of the position the player's move left (it gives his reply too)
    const search = (fen, nodes = 400000) => env.search(fen, { nodes, multipv: 1 });
    const replyFor = async fen => {
      const c = R.cachedReply(DB, fen); if (c) return { uci: c, src: 'tb' };
      let r; try { r = await search(fen); } catch (e) { return null; } // (an engine that fails answers null: every caller says so or goes without)
      return r.l.length ? { uci: r.l[0].pv[0], src: 'sf', line: r.l[0] } : null;
    };
    const bestFor = async fen => {
      const c = R.cachedReply(DB, fen); if (c) return c;
      let r; try { r = await search(fen, 300000); } catch (e) { return null; }
      return r.l.length ? r.l[0].pv[0] : null;
    };
    // the verdict of a move not in the cache: the engine's evaluation of the position after it
    const engineJudge = async after => {
      let r; try { r = await search(after); } catch (e) { return null; }
      if (!r.l.length) return { ok: true, cp: 0, line: null };
      const cp = cpFor(r.l[0], me);
      const ok = goal.type === 'promote' ? cp >= 250 : cp >= (goal.floor == null ? -120 : goal.floor);
      return { ok, cp, line: r.l[0], v: ok ? (goal.type === 'promote' ? 'w' : 'd') : (cp > -120 ? 'd' : 'l') };
    };
    const yourTurn = async () => {
      if (gone()) return;
      const t = top(); await board.set(t.fen, true); board.lastMove(t.uci); movesText();
      busy = false; hints = 0; ask(); menu(); board.enable(me); state('play'); poReady(true);
    };
    const engineMove = async fen => {
      poReady(false);
      const r = await replyFor(fen); if (gone()) return;
      if (!r) { // no reply: said, and asked again on a tap
        bsSet(view, 'ask', { msg: 'The engine did not answer.', say: '', why: '', act: btns(['again', 'Try again', 'alt']) });
        on('#again', () => { bsSet(view, 'checking', { msg: '', act: '' }); engineMove(fen); }); state('noengine'); return;
      }
      const mv = await board.play(r.uci); env.moveSound(mv); if (gone()) return;
      hist.push({ fen: board.fen(), uci: r.uci }); reply = mv ? mv.san : r.uci; movesText();
      const es = R.endState(board.fen(), me, goal, { moves });
      if (es === 'lost') return finishWith(false, T.mated);
      if (es === 'drawn') return goal.type === 'promote' ? finishWith(false, T.notDraw) : finishWith(true, new Chess(board.fen()).isStalemate() ? T.heldStale : T.heldDraw);
      await yourTurn();
    };
    // a move that fails: the word, why, his punishment on the board; the second time in a position the best move instead of why
    const failMove = async (before, after, why) => {
      tries++; keep(); failed = { before, best: null }; good = false;
      bsSet(view, 'wrong', { say: why, why: '', small: '', act: '' }); env.sfx.bad();
      const r = await replyFor(after);
      if (gone()) return;
      if (r) { const mv = await board.play(r.uci); if (mv) env.moveSound(mv); board.arrow(r.uci, 'bad'); }
      const best = tries >= 2 ? await bestFor(before) : null;
      if (gone()) return;
      if (best) { helped = true; failed.best = best; keep(); }
      // why stays on the screen (his reply is on the board, with its arrow): under it what his reply wins, or else the rule in one short line;
      // the second time the best move
      const did = r ? moveSay(after, r.uci, false) : '';
      const under = best ? T.bestWas(env.uciToSan(before, best)) : / (takes|attacks) your /.test(did) && did.split(' ').length <= 10 ? did : L.rule;
      bsSet(view, 'wrong', { say: why, small: spans(under), act: btns(['showme', 'Show me', 'alt'], ['retry', esc(T.retry)]) });
      busy = false; menu(); on('#showme', showMe); on('#retry', retry);
      state('fail');   // (the screen is complete: the e2e waits for this)
    };
    const retry = async () => {
      if (!failed) return;
      const { before, best } = failed; failed = null; hints = 0; busy = true; ask();
      await board.set(before, false); if (gone()) return;
      board.lastMove(top().uci); if (best) board.arrow(best, 'good');
      busy = false; menu(); board.enable(me); state('play'); poReady(true);
    };
    const showMe = async () => {
      if (busy || !failed) return;
      const f = failed, best = f.best || await bestFor(f.before); if (gone() || failed !== f) return;
      if (!best) return bsSet(view, 'wrong', { small: 'The engine did not answer.' });
      f.best = best; helped = true; keep();
      await showLine(view, { demo: env.demo, start: f.before, moves: [best], me, done: ['retry', esc(T.retry)], onDone: retry });
    };
    board.onMove = async (uci, san, mv) => {
      if (busy || ended || gone()) return;
      busy = true; board.disable(); env.moveSound(mv); poReady(false); board.clearArrows && board.clearArrows();
      const before = top().fen, after = board.fen(), promoted = !!(mv && mv.promotion);
      let j = R.judgeMove(DB, before, uci, P), line = null;
      if (j.ok === null || isSf) {
        const e = await engineJudge(after); if (gone()) return;
        if (!e) { // a move nobody looked at is not a wrong one: it goes back, and costs nothing
          await board.set(before, false); if (gone()) return; board.lastMove(top().uci);
          ask(); bsSet(view, 'ask', { msg: 'The engine did not answer. Try your move again.' });
          busy = false; menu(); board.enable(me); state('play'); poReady(true); return;
        }
        j = { ok: e.ok, v: e.v }; line = e.line;
      }
      if (!j.ok) {
        const win = goal.type === 'promote';
        return failMove(before, after, isSf || j.v === null ? (win ? T.lossEngineDraw : T.lossEngine) : j.v === 'l' ? T.lossToLost : win ? T.lossWinToDraw : T.lossToLost);
      }
      hist.push({ fen: after, uci }); moves++; failed = null; good = true; reply = ''; movesText();
      bsSet(view, 'checking', { say: '', why: '', prompt: task, small: note() });
      const es = R.endState(after, me, goal, { moves, promoted });
      if (es === 'won') { const bb = new Chess(after); return finishWith(true, bb.isCheckmate() ? T.winMate : promoted ? T.winQueen : T.winBare); }
      if (es === 'drawn') return goal.type === 'promote' ? finishWith(false, T.notDraw) : finishWith(true, new Chess(after).isStalemate() ? T.heldStale : moves >= hold ? T.heldMoves(moves) : T.heldDraw);
      if (es === 'lost') return finishWith(false, T.mated);
      if (R.deadDraw(DB, after, goal)) return finishWith(true, T.heldDead);
      if (goal.type === 'promote' && moves >= (goal.max || R.WIN_MAX)) return finishWith(false, T.slowWin(moves));
      // his reply: the cache, else the engine (the search that judged the move gave it already)
      if (line && !R.cachedReply(DB, after)) {
        const u = line.pv[0], mv2 = await board.play(u); env.moveSound(mv2); if (gone()) return;
        hist.push({ fen: board.fen(), uci: u }); reply = mv2 ? mv2.san : u;
        const e2 = R.endState(board.fen(), me, goal, { moves });
        if (e2 === 'lost') return finishWith(false, T.mated);
        if (e2 === 'drawn') return goal.type === 'promote' ? finishWith(false, T.notDraw) : finishWith(true, T.heldDraw);
        return yourTurn();
      }
      return engineMove(after);
    };
    const undo = async () => {
      if (busy || failed || hist.length < 2 || results[k] != null) return;
      ended = false; good = false; reply = '';
      hist.pop(); moves = Math.max(0, moves - 1);
      while (hist.length > 1 && new Chess(top().fen).turn() !== me) hist.pop();
      await yourTurn();
    };
    const restart = async () => {
      if (busy || results[k] != null) return;
      ended = false; failed = null; good = false; reply = ''; hist = [hist[0]]; moves = 0;
      await start();
    };
    const start = async () => {
      busy = true; ask(); menu(); movesText(); await board.set(top().fen, false);   // (the top: the start, or where a reload left it)
      if (new Chess(top().fen).turn() === me) return yourTurn();
      await engineMove(top().fen);
    };
    dev(c => { c.rookcPlay = { id: L.id, k, fen: () => top().fen, me, goal, tries: () => tries, moves: () => moves, ended: () => ended, db: () => DB }; });
    await start();
  }

  /* ---------- find the move: cards from real games ---------- */
  async function cards(L, k, results, at = null) {
    env.cleanup(); env.enterSession(); await loadDb();
    const sid = env.sid(), C = L.practice[k], n = L.practice.length, own = !!S.meta.owner, best = C.ok[0], ok = new Set(C.ok), why = CARD_WHY[C.fen] || {};
    const winning = C.src === 'tb' ? C.verdict === 'win' : C.cp >= 250;
    env.paceStart('rookc', 0); env.paceCount(() => (over ? 1 : 0)); // (a card counts when it is over: solved, or the move shown)
    view.innerHTML = bsHtml(env.topbar(L.bar || L.name, { sub: T.cardTitle, cnt: `${k + 1} / ${n}`, pct: k / n * 100, close: 'rookc-' + L.id }));
    const board = env.makeBoard($('#b'), { fen: C.fen, orientation: C.me });
    let tries = at ? at.tries : 0, over = false, busy = false, hints = at ? at.hints : 0;
    // a card that is over (solved, or the move shown) is not asked again: after a reload comes the next one
    const keep = () => env.at.save(flowOf(L), contentOf(L), k, { results, past: over, tries, hints, on: true });
    env.at.playing(flowOf(L)); keep();
    const gone = () => !alive(sid) || env.board() !== board || !$('#prompt');
    const state = s => { document.body.dataset.rcState = s; };
    const label = () => esc(k + 1 < n ? T.next : T.finish);
    const next = () => (k + 1 < n ? play(L, k + 1, results) : done(L, results));
    const menu = () => { menuAdd(view, [!over && ['exit', esc(k + 1 < n ? T.skip : T.finish)]]); if (!over) on('#exit', next); };
    const played = () => { const san = env.uciToSan(C.fen, C.played); return C.loss >= 900 ? T.cardLostBig(san) : T.cardLost(san, (C.loss / 100).toFixed(1)); };
    const end = won => {
      over = true; board.disable(); state(won ? 'won' : 'lost');
      if (won) { const first = tries === 0, again = ((prog()[L.id] || {}).ok || []).includes(k); results[k] = first; R.markSolved(prog(), L.id, k, first); { const dl = env.daily(); dl.rookc = (dl.rookc || 0) + 1; } if (!again) env.addXP(first ? 12 : 6, 'rook ending'); env.saveMeta(); }
      keep(); env.paceTick();
    };
    const verdict = (won, sentence, uci) => {
      bsSet(view, won ? 'right' : 'wrong', { say: sentence, why: '', small: spans(played()), act: btns(['showme', 'Show me', 'alt'], ['exit', label()]) });
      menu(); on('#showme', () => show(uci)); on('#exit', next);
    };
    // "Show me" (or the second Hint): the move on the same board; the card is then not solved, unless it already was
    const show = async uci => {
      if (!over) end(false);
      menu(); await board.set(C.fen, false); if (gone()) return;
      await showLine(view, { demo: env.demo, start: C.fen, moves: [uci], me: C.me, says: why[uci] ? [why[uci]] : null, done: ['exit', label()], onDone: next });
    };
    const ask = () => { bsSet(view, 'ask', { msg: '', say: '', why: '', prompt: winning ? T.cardWin : T.cardDraw, small: spans(own ? T.cardFrom : T.cardFromReal), act: btns(['hintb', hints ? 'Show move' : esc(T.hint), 'alt']) }); on('#hintb', hint); };
    const hint = () => { if (busy || over) return; if (!hints++) return keep(), hintNext(), bsSet(view, 'ask', { prompt: '', why: hintHtml(L), small: '' }); show(best); };
    board.onMove = async uci => {
      if (busy || over) return; busy = true; board.disable(); board.clearArrows && board.clearArrows();
      if (ok.has(uci)) { env.sfx.good(); end(true); verdict(true, why[uci], uci); busy = false; return; }
      // a card checked by the engine (not the tablebase, whose list is complete): another move is searched against the stored one (js/played.js)
      let j = null;
      if (C.src !== 'tb') {
        bsSet(view, 'checking', { msg: 'Checking your move…', act: '' });
        j = await slowCheck(env.judge(C.fen, uci, C.ok), { row: view.querySelector('#act'), drop: env.drop }); if (gone()) return;
        if (j.shown) { busy = false; return show(best); }
        if (j.ok) { env.sfx.good(); end(true); verdict(true, PLAYED_TEXT.also(env.uciToSan(C.fen, uci), env.uciToSan(C.fen, best)), best); busy = false; return; }
        if (j.ok == null) { await board.set(C.fen, false); if (gone()) return; ask(); $('#msg').textContent = PLAYED_TEXT.unsure; offerShow(view.querySelector('#act'), () => show(best)); busy = false; board.enable(C.me); return; }
      }
      tries++; keep(); env.sfx.bad();
      await board.set(C.fen, false); if (gone()) return;
      // on the last try: why the right move works, and the move under it
      if (tries >= 2) {
        end(false); board.arrow(best, 'good'); verdict(false, why[best], best); busy = false;
        $('#bsmall').innerHTML = spans(T.cardAnswer(env.uciToSan(C.fen, best))); return;
      }
      // what the engine sees wrong with his move, said when it is ready in place of the general line
      const n = tries, reason = then => Promise.resolve(j ? provenWhy(j) : env.whyWrong(C.fen, uci, C.me)).then(t => { if (t && !gone() && tries === n && view.querySelector('.bs[data-bs=wrong]')) then(t); }, () => {});
      bsSet(view, 'wrong', { say: T.cardWrong, why: '', small: '', act: btns(['showme', 'Show me', 'alt'], ['retry', esc(T.retry)]) });
      on('#showme', () => show(best)); on('#retry', () => { board.lastMove(null); ask(); state('play'); });
      busy = false; board.enable(C.me);
      // a won tablebase card: every move off its list gives the win away, which says more than "clearly weaker"
      const gave = C.src === 'tb' && winning ? T.cardWinGone(env.uciToSan(C.fen, uci)) : '';
      reason(t => { if ($('#retry')) $('#say').textContent = gave && /clearly weaker/.test(t) ? gave : t; });
    };
    ask(); menu();
    await board.set(C.fen, false); if (gone()) return; board.enable(C.me); document.body.dataset.poReady = '1'; state('play');
    dev(c => { c.rookcPlay = { id: L.id, k, card: C, tries: () => tries, over: () => over }; });
  }

  /* ---------- the end of a lesson's practice ---------- */
  function done(L, results) {
    env.cleanup(); env.at.clear(flowOf(L));
    const n = L.practice.length, firsts = results.filter(Boolean).length, s = R.lessonState(prog(), L);
    const nx = R.nextLesson(LESSONS, prog());
    const body = `<p>${esc(L.take)}</p><p>${esc(s.done ? (firsts === n ? T.resultClean : T.resultOk) : T.resultMore)}</p>${nx && nx.id !== L.id ? `<p class="note"><span>${esc(T.nextIs)}</span> <b>${esc(nx.name)}</b></p>` : ''}`;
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
