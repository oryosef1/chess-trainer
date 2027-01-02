// The new game review's screens (docs/specs/2026-12-22-ui-plan.md, step 3): up to 3 key moments on the board screen, a short end, and a short
// start page only where there is a choice (or a wait). What is picked and said is js/keyrev.js; the board screen is js/bscreen.js; the app's own things (its board, its step-through board,
// the store, its engine) come in as `ctx`. A moment names the move he played and asks for a better one, as Retry does.
import { Chess } from '../lib/chess.js';
import { fensOf } from './core.js';
import { bsHtml, bsSet, btns, showLine, menuAdd, hintNext, moveSay, slowCheck, offerShow } from './bscreen.js';
import { momentPlies, sureMoments, checkedMoments, unchecked, isMoment, MOMENTS, keyState, nextMoment, markAnswered, accepted, gradeStored, settled, gradeKey, moveNo, resultWord, startLines, reason, punishOf, rememberPick, betterSay, captionSay } from './keyrev.js';
import { reviewStructure, fitWords } from './gamestruct.js';
import { closer } from './retry.js';
import { T } from './reviewtext.js';

const WAIT_MAX = 20000; // the screen waits for the deeper check until it has not moved for this long

// ctx: { view, g, rev, preview() (opened by the desktop list itself), labels(), alive(), tracked(), pending() (the deeper check: the positions not searched yet, or null), engage(), save() (reviewed? stored), header(), badge(),
//   bar(title, opts), newBoard(el, opts), dropBoard(), board(), demo, anaHere(fn), sfx, esc, startFen, full(), leave(), mode(name), resultKind,
//   sicilian() (does this player have a Sicilian), go(address), search(fen, opts) (the engine's), depth() (engine.retryDepth()) }
export function keyReview(ctx) {
  const { view, g, rev, sfx, esc } = ctx, $ = s => view.querySelector(s);
  const fens = fensOf(g), me = g.color;
  let run = null; // the run on screen: { plies, again }; while the deeper check runs `plies` holds the moments it has passed, and grows
  let waited = false, stall = 0; // stall: a timer while the screen waits for the check
  let asked = null; // the moment on screen: { ply, i, open (nothing of the check under it yet), ev, idle() (he has not played at it), here() }
  let drawn = ''; // what the start page says now: the check's progress redraws it only when that changes
  let waiting = null; // between two moments, when the next one is not checked yet: what to do when the check moves

  // the deeper check: the positions it has not searched yet (null: over, or it did not move for WAIT_MAX and is not waited for)
  const pend = () => (waited ? null : ctx.pending());
  const picks = () => momentPlies(g, ctx.labels());
  // (a check that stalled: still the moments it has passed, when there is one)
  const sure = () => {
    if (!waited) return sureMoments(g, ctx.labels(), ctx.pending());
    const s = checkedMoments(g, ctx.labels(), ctx.pending());
    return s.length ? s : picks();
  };
  // after a stall: the moments of the game not yet in the run (the unchecked ones), asked after the checked ones
  const unasked = () => (waited && ctx.pending() ? picks().filter(p => !run.plies.includes(p)).slice(0, Math.max(0, MOMENTS - run.plies.length)) : []);
  // the moments as known now: the checked ones and, while the check runs, the ones it has still to look at
  const known = () => [...new Set([...(run ? run.plies : []), ...sure(), ...(pend() ? picks() : [])])].slice(0, MOMENTS);
  const grow = () => { for (const p of sure()) if (run.plies.length < MOMENTS && !run.plies.includes(p)) run.plies.push(p); };
  const arm = () => { clearTimeout(stall); if (pend()) stall = setTimeout(() => { if (!ctx.alive()) return; waited = true; checked(); }, (ctx.wait && ctx.wait()) || WAIT_MAX); };
  // every moment answered and nothing left to check: reviewed
  const settle = () => { if (!pend() && run && run.plies.length && !rev.km && !unasked().length && run.plies.every(p => (rev.kp || []).includes(p))) { rev.km = true; if (ctx.tracked()) ctx.save(); } };
  // the check moved (js/app.js, after each position and when it ends)
  function checked() {
    if (!ctx.alive()) return;
    if ($('#kr-start')) return start(true);
    if (waiting && $('#kr-wait')) return waiting();
    if (recheck()) return;
    settle();
  }
  // A moment asked before its check came (a stall) and not yet played at: the check in, it is left quietly when there is nothing to ask there
  // any more, and put up again when the answer changed.
  function recheck() {
    const a = asked;
    if (!a || !a.open || !a.here() || !a.idle() || unchecked(a.ply, ctx.pending())) return false;
    a.open = false;
    if (!isMoment(g, ctx.labels(), a.ply)) { run.plies.splice(a.i, 1); advance(a.i - 1); return true; }
    if (g.ev[a.ply] !== a.ev) { moment(a.i); return true; }
    return false;
  }
  // "Full game": the board itself, at the move on screen (from the start page, its first move). after: the screen that was up, for Back
  let stop = null; // () => { ply, end }
  const full = () => { ctx.engage(); const s = stop && stop(); ctx.full(s ? s.ply : 1, !!(s && s.end)); };
  const menuRows = extra => [...extra, ['krfull', 'Full game']];
  const wireMenu = () => { $('#krfull').onclick = full; };

  /* ----- the pawn structure the game had (js/gamestruct.js): one quiet link to its page. No structure: nothing ----- */
  function structLine(say) {
    const r = reviewStructure(g, me, { sicilian: ctx.sicilian() });
    if (!r) return;
    const used = `Remember this ${say} Move Full game Done`.split(/\s+/).filter(w => /[A-Za-z]/.test(w)).length;
    const t = fitWords(r, used), a = document.createElement('a');
    a.className = 'krstruct'; a.id = 'krstruct'; a.href = `#structure-${r.id}`;
    a.innerHTML = `<span class="krsname">${esc(t.line)}</span>${t.plan ? ` <span>${esc(t.plan)}</span>` : ''}${t.did ? ` <span class="krsdid">${esc(t.did)}</span>` : ''}`;
    a.onclick = e => { e.preventDefault(); ctx.go(`structure-${r.id}`); }; // (go: the session's own history entry is replaced, Back is the review)
    $('#bsmall').after(a);
    // on a phone nothing may go under the buttons: a small one, or a long sentence above, costs first the fact, then the plan (the link stays)
    const act = $('#act'), fit = () => {
      if (!a.isConnected || window.innerWidth >= 760) return;
      while (a.children.length > 1 && a.getBoundingClientRect().bottom > act.getBoundingClientRect().top - 4) a.lastElementChild.remove();
    };
    requestAnimationFrame(fit);
  }

  // where he left his own opening line, a tap to that line (only when he did: ctx.leftLine)
  // (and, when the move he played can be kept as his: "Play 8.h3 from now on", js/own.js)
  let left = null;
  const leftBody = () => (left ? `<p class="bsmall" id="krleft"><a href="#${esc(left.hash)}">${esc(left.say)}</a></p>${left.own ? `<p class="bsmall"><a href="#" role="button" id="ownoffer">${esc(left.own.label)}</a></p>` : ''}` : '');
  const leftLine = () => { left = ctx.leftLine(); return left ? `<div id="krleftbox">${leftBody()}</div>` : ''; };
  const wireLeft = () => {
    const b = $('#ownoffer'); if (!b) return;
    const { path, color } = left.own;
    b.onclick = e => { e.preventDefault(); ctx.ownAsk(path, color, () => { const box = $('#krleftbox'); if (!box) return; left = ctx.leftLine(); box.innerHTML = leftBody(); wireLeft(); }); };
  };

  /* ----- the start: the first question, or (see above) the result, what decided it, one button ----- */
  function start(progress = false) {
    ctx.mode('start'); ctx.dropBoard(); run = null; waiting = null; stop = null;
    const labels = ctx.labels(), plies = known();
    // every question answered and nothing left to check (the last one cleared by a check that ended elsewhere): reviewed
    if (!ctx.pending() && plies.length && !rev.km && plies.every(p => (rev.kp || []).includes(p))) { rev.km = true; if (ctx.tracked()) ctx.save(); }
    const st = keyState(plies, rev), busy = !!pend() && !sure().length;
    const done = st.done || !!rev.done, { say, none } = startLines(g, labels, plies);
    // a game with nothing to go through is reviewed by opening it
    const markNone = () => { if (!ctx.tracked() || ctx.pending() || plies.length || rev.km) return; rev.km = true; ctx.save(); };
    markNone();
    // he opened the game to go through it: the first question at once. The page below stays for what has a choice to make (a game reviewed
    // already, one with no moment, one with a fair-play note), for the game a computer's list opens by itself (nothing starts until he asks) and for waiting on the check.
    if (!ctx.preview() && !done && sure().length && !ctx.badge()) return begin();
    const sig = JSON.stringify([busy, done, st.answered, plies.length, say, none]);
    if (progress === true && sig === drawn) { if (busy) arm(); return; }
    drawn = sig;
    const main = plies.length || busy
      ? ['krgo', busy ? 'Checking…' : done ? 'Review again' : st.answered ? 'Continue' : 'Start review', 'main', busy ? ' disabled' : '']
      : ['krall', 'Full game'];
    const quiet = plies.length || busy ? (done && ['krall', 'Full game', 'alt']) : ['krdone', 'Done', 'alt'];
    view.innerHTML = `${ctx.header()}<section class="kr" id="kr-start">${ctx.badge()}<h2 class="krres" data-r="${ctx.resultKind}">${resultWord(g)}</h2>
      ${say ? `<p class="krsay">${esc(say)}</p>` : ''}${none ? `<p class="krsay" id="kr-none">${esc(none)}</p>` : ''}${plies.length || busy ? '' : leftLine()}${ctx.fixNote ? ctx.fixNote() : ''}
      <p class="deepnote" id="deepnote" hidden></p></section>
      <div class="actions">${btns(quiet, main)}</div>`;
    menuAdd(view, menuRows([])); wireMenu(); wireLeft();
    if ($('#krall')) $('#krall').onclick = () => { ctx.engage(); markNone(); ctx.full(); };
    if ($('#krdone')) $('#krdone').onclick = () => { ctx.engage(); markNone(); ctx.leave(); };
    if ($('#krgo')) $('#krgo').onclick = () => {
      ctx.engage();
      if (!known().length) return start();
      ctx.enter();
      begin();
    };
    if (busy) arm();
    window.scrollTo(0, 0);
  }
  // the first moment of a run: the first not answered, or (all of them answered before) the first
  function begin() {
    const s = keyState(known(), rev);
    run = { plies: sure(), again: s.done || !!rev.done };
    advance(-1);
  }
  // after moment i (-1: the run starts): the next one; the check not there yet: wait for it; no more: the end
  function advance(i) {
    waiting = null; grow();
    const k = nextMoment(run.plies, rev, i, run.again);
    if (k != null) return moment(k);
    const more = unasked();
    if (more.length) { run.plies.push(...more); return advance(i); }
    if (pend() && known().some(p => !run.plies.includes(p))) return wait(i);
    settle();
    return run.plies.length ? end() : start();
  }
  function wait(i) {
    ctx.mode('moment'); ctx.dropBoard(); waiting = () => advance(i); stop = null;
    view.innerHTML = `${ctx.bar('Game review', { close: 'games' })}<section class="kr" id="kr-wait"><p class="krsay">Checking…</p></section>`;
    menuAdd(view, menuRows([])); wireMenu(); arm(); window.scrollTo(0, 0);
  }

  /* ----- one moment: find a better move ----- */
  function moment(i) {
    ctx.mode('moment');
    const ply = run.plies[i], before = fens[ply], ev = g.ev[ply], best = ev.l[0].pv[0], played = g.san[ply];
    const small = `Move ${moveNo(fens, ply)}`;
    let tries = 0, finished = false, hinted = false, checking = false, el = null;
    const here = () => !!el && el.isConnected && ctx.alive(); // (still on this stop: an engine answer for one he left is dropped)
    const prev = () => { if (ply > 0) ctx.board().lastMove(g.uci[ply - 1]); };
    const after = uci => { const c = new Chess(before); c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); return c.fen(); };
    let solvedWith = null, solvedLine = null, stronger = null; // the move accepted, its line when a search gave it, and the best move when the accepted one only repairs the mistake
    stop = () => ({ ply: finished ? ply + 1 : ply }); // (not answered yet: the position before his move, as the question shows it)
    const mount = () => {
      view.innerHTML = bsHtml(ctx.bar('Game review', { cnt: `${i + 1} / ${known().length}`, close: 'games' }));
      view.querySelector('.topbar').dataset.kr = i; el = view.querySelector('.bs');
      ctx.newBoard($('#b'), { fen: before, orientation: me, onMove: uci => attempt(uci) });
      prev();
      // "Analyze from here": only once he has answered (before, it would give the answer away)
      ctx.anaHere(() => {
        if (!finished) return null;
        const b = ctx.board(), on = solvedWith && b && b.fen && b.fen().split(' ')[0] === after(solvedWith).split(' ')[0];
        return { start: ctx.startFen, moves: on ? [...g.uci.slice(0, ply), solvedWith] : g.uci.slice(0, ply), color: me };
      });
    };
    // tried: after a "Closer" try "Show me" stands beside Hint (the answer, played out; after a hint it is the only one: both would give the move)
    const ask = (tried = false) => {
      bsSet(view, 'ask', { prompt: `Find a better move than ${played}.`, msg: '', say: '', small, act: btns(tried && ['show', 'Show me', 'alt'], !(tried && hinted) && ['hint', hinted ? 'Show move' : 'Hint', tried ? '' : 'alt']) });
      menuAdd(view, menuRows([])); wireMenu();
      if (tried) $('#show').onclick = () => giveUp();
      if ($('#hint')) $('#hint').onclick = () => {
        if (finished) return;
        if (hinted) return giveUp(); // the second tap shows the answer
        hinted = true; ctx.board().mark(best.slice(0, 2), 'hint'); hintNext();
        bsSet(view, 'ask', { prompt: '', msg: 'The marked piece moves. It counts as a miss.' });
      };
    };
    const answered = (right = false) => { // right: he found it, with no hint (rev.right: Fix my mistakes does not ask it as unfixed)
      finished = true; const b = ctx.board(); b.disable(); b.clearMarks();
      if (markAnswered(rev, known(), ply, right) && ctx.tracked()) ctx.save();
    };
    // "Show me" and the second Hint: the answer at once. uci: his wrong try (its arrow in red, as after a second wrong try)
    const giveUp = (uci = null) => { if (finished) return; answered(); answer(false, uci); };
    // the board back at the position, his to move again
    const again = async () => {
      const b = ctx.board(); if (!here() || finished || !b) return;
      await b.set(before, false); if (!here() || finished || ctx.board() !== b) return;
      prev(); if (hinted) b.mark(best.slice(0, 2), 'hint'); b.enable(me);
    };
    // right by what is stored, or graded by the engine as Retry grades it (a quiet "Checking…", the board locked). right: null = not known
    const grade = async uci => {
      const s = gradeStored(g, ply, before, uci, ctx.depth().floor);
      if (s.right != null && settled(g, ply, uci, s)) return s;
      checking = true; ctx.board().disable();
      bsSet(view, 'checking', { prompt: 'Checking…', msg: '', say: '', act: btns(['hint', hinted ? 'Show move' : 'Hint', 'alt', ' disabled']) });
      ctx.drop();
      const gr = await slowCheck(gradeKey(g, ply, before, uci, { search: ctx.grading(), ...ctx.depth(), start: Date.now() }), { row: $('#act'), drop: ctx.drop });
      checking = false;
      return gr;
    };
    async function attempt(uci) {
      if (finished || checking) return;
      if ($('#retry')) ask();
      const gr = await grade(uci);
      if (!here() || finished) return;
      if (gr.shown) return giveUp(); // "Show me" while the check ran long: the answer, his move not judged
      if (gr.right == null) { // not a try: nothing is called wrong
        ask(); bsSet(view, 'ask', { prompt: "Couldn't check that move. Try again." });
        offerShow($('#act'), () => giveUp());
        return again();
      }
      // better than the game's move, not good enough (retry.js closer): no try and nothing called wrong, he looks on
      if (closer(gr, { uci, played: g.uci[ply], me, lines: ev.l, next: g.ev[ply + 1] && g.ev[ply + 1].l && g.ev[ply + 1].l[0] })) {
        ask(true); bsSet(view, 'ask', { prompt: '', msg: T.retryCloser, say: T.retryCloserSay(played) });
        return setTimeout(again, 500);
      }
      tries++;
      if (gr.right) {
        stronger = gr.better ? best : null;
        sfx.good(); answered(!hinted); solvedWith = uci;
        solvedLine = gr.after && !ev.l.some(l => l.pv[0] === uci) ? { ...gr.after, pv: [uci, ...gr.after.pv] } : null;
        answer(true, uci); return;
      }
      sfx.bad();
      if (tries > 1) { answered(); answer(false, uci); return; }
      const own = !!gr.own; // the move of the game: said plainly, and "Show me" plays what happens after it
      bsSet(view, 'wrong', { prompt: '', say: own ? 'That is the move you played.' : 'There is a better move.', small, act: btns(['show', 'Show me', 'alt'], ['retry', 'Try again']) });
      $('#retry').onclick = ask;
      $('#show').onclick = () => giveUp(uci);
      // why another move is wrong takes over as soon as the engine has his reply (the screen may have moved on by then)
      const mark = $('#retry');
      if (!own) ctx.whyWrong(before, uci, me, ev).then(why => { if (why && here() && mark.isConnected) $('#say').textContent = why; });
      setTimeout(again, 500);
    }
    const next = () => advance(i);
    // one word, one sentence, Next. "Show me" plays the move of the game and his answer to it, then the better move and its line
    function answer(solved, uci) {
      // (a repair: what is named, said and played is the stronger move; his own stays on the board. The move he found is never "better was")
      const own = solved && !stronger, shown = own ? uci : best, r = reason(g, ply, shown, own ? solvedLine : null), pun = punishOf(g, ply);
      const legal = moves => { const c = new Chess(before), out = []; for (const u of moves) { try { c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); out.push(u); } catch (e) { break; } } return out; };
      const line = (own && solvedLine) || ev.l.find(l => l.pv[0] === shown), reply = g.ev[ply + 1] && g.ev[ply + 1].l && g.ev[ply + 1].l[0];
      // the stored line, as far as the sentence looks (a mate: to its end)
      const better = legal([shown, ...(line ? line.pv.slice(1, line.t === 'm' ? 20 : 7) : [])]);
      const inGame = `In the game you played ${played}.`;
      // his moves say what they take, check or attack; my own are not praised
      const facts = moves => { const c = new Chess(before); return moves.map((u, k) => { const at = c.fen(); c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); return k % 2 ? moveSay(at, u, false) : ''; }); };
      // the move of the game and the reply that punishes it, as far as it takes to see it
      const bad = legal([g.uci[ply], ...(pun ? reply.pv.slice(0, pun.plies) : reply && reply.pv ? reply.pv.slice(0, 1) : [])]);
      const badSays = facts(bad); badSays[0] = inGame; if (pun && pun.cap) badSays[1] = pun.cap;
      // what was really played next
      const real = legal(g.uci.slice(ply, ply + 6)), realSays = facts(real); realSays[0] = inGame;
      const show = which => {
        const b = ctx.board(); b.disable(); b.clearArrows();
        const opts = { demo: ctx.demo, start: before, me, onBack: paint, leave: ['cont', 'Next', next] };
        showLine(view, which === 'bad' ? { ...opts, moves: bad, says: badSays, done: ['better', 'Better move'], onDone: () => show('better') }
          : which === 'real' ? { ...opts, moves: real, says: realSays, done: ['cont', 'Next'], onDone: next }
            : { ...opts, moves: better, done: ['cont', 'Next'], onDone: next, first: own ? r.say : captionSay(r) });
      };
      const paint = async () => {
        const b = ctx.board(); b.disable(); b.clearArrows(); b.clearMarks();
        bsSet(view, solved ? 'right' : 'wrong', { msg: solved ? (stronger ? 'Good' : 'Right') : uci ? 'Not this' : 'Answer', prompt: '', say: own ? r.say : solved ? T.evenStronger(r.m) : betterSay(r), why: '', small: `In the game: ${esc(played)}`, act: btns(['show', 'Show me', 'alt'], ['cont', 'Next']) });
        $('#cont').onclick = next;
        $('#show').onclick = () => show('bad');
        menuAdd(view, menuRows([['whatline', `What happened after ${esc(played)}`]])); wireMenu();
        $('#whatline').onclick = () => show('real');
        if (solved) { if (b.fen && b.fen().split(' ')[0] !== after(uci).split(' ')[0]) { await b.set(after(uci), false); b.lastMove(uci); } return; }
        await b.set(before, false);
        if (!here() || ctx.board() !== b || !$('#cont') || $('.bs').dataset.bs !== 'wrong') return;
        prev(); b.arrow(best, 'good'); if (uci) b.arrow(uci, 'bad');
      };
      paint();
    }
    mount(); ctx.board().enable(me); ask();
    asked = { ply, i, ev, open: unchecked(ply, ctx.pending()), idle: () => !tries && !hinted && !finished && !checking, here };
    if (window.__ct) window.__ct.krNow = { ply, i, plies: run.plies, accepted: ev.l.map(l => l.pv[0]).filter(u => accepted(g, ply, before, u, ctx.depth().floor)), best };
    window.scrollTo(0, 0);
  }

  /* ----- the end: one thing to remember, on its board ----- */
  function end() {
    ctx.mode('end');
    // his biggest slip: a general lesson to take along, the fact of that board under it
    const { ply, say, ex } = rememberPick(g, ctx.labels(), run.plies), best = g.ev[ply].l[0].pv[0];
    view.innerHTML = bsHtml(ctx.bar('Game review', { close: 'games' }));
    view.querySelector('.topbar').dataset.kr = 'end';
    stop = () => ({ ply: ply + 1, end: true });
    ctx.newBoard($('#b'), { fen: fens[ply], orientation: me });
    const b = ctx.board(); if (ply > 0) b.lastMove(g.uci[ply - 1]); b.arrow(best, 'good'); b.arrow(g.uci[ply], 'bad');
    ctx.anaHere(() => ({ start: ctx.startFen, moves: g.uci.slice(0, ply), color: me }));
    $('.bs').classList.add('krend');
    bsSet(view, 'show', { msg: 'Remember this', prompt: '', say, why: (ex ? `<p class="bsmall">${esc(ex)}</p>` : '') + leftLine() + (ctx.fixNote ? ctx.fixNote(ply) : ''), small: `Move ${moveNo(fens, ply)}`, act: btns(['krall', 'Full game', 'alt'], ['krdone', 'Done']) });
    structLine(`${say} ${ex}`);
    menuAdd(view, menuRows([])); wireMenu(); wireLeft();
    $('#krall').onclick = full;
    $('#krdone').onclick = ctx.leave;
    window.scrollTo(0, 0);
  }

  // Back from the full game he opened on the end screen: that screen again
  function again() { run = { plies: sure(), again: true }; return run.plies.length ? end() : start(); }

  return { start, checked, again };
}
