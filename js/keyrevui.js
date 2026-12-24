// The new game review's screens (docs/specs/2026-12-22-ui-plan.md, step 3): a short start, up to 3 key moments on the board screen, a short
// end. What is picked and said is js/keyrev.js; the board screen is js/bscreen.js; the app's own things (its board, its step-through board,
// the store) come in as `ctx`. The move he played is named only after he answers.
import { Chess } from '../lib/chess.js';
import { fensOf } from './core.js';
import { bsHtml, bsSet, btns, showLine, menuAdd, hintNext } from './bscreen.js';
import { momentPlies, keyState, nextMoment, markAnswered, accepted, moveNo, resultWord, startLines, reason, biggestOf, rememberSay } from './keyrev.js';
import { reviewStructure, fitWords } from './gamestruct.js';

const WAIT_MAX = 20000; // the deeper check still runs: the start waits for it this long

// ctx: { view, g, rev, labels(), alive(), tracked(), busy() (the deeper check runs), engage(), save() (reviewed? stored), header(), badge(),
//   bar(title, opts), newBoard(el, opts), dropBoard(), board(), demo, anaHere(fn), sfx, esc, startFen, full(), leave(), mode(name), resultKind,
//   sicilian() (does this player have a Sicilian), go(address) }
export function keyReview(ctx) {
  const { view, g, rev, sfx, esc } = ctx, $ = s => view.querySelector(s);
  const fens = fensOf(g), me = g.color;
  let run = null; // the run on screen: { plies, again }
  let waited = false;

  const picks = () => momentPlies(g, ctx.labels());
  const full = () => { ctx.engage(); ctx.full(); };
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

  /* ----- the start: the result, what decided it, one button ----- */
  function start() {
    ctx.mode('start'); ctx.dropBoard(); run = null;
    const labels = ctx.labels(), plies = picks(), st = keyState(plies, rev), busy = ctx.busy() && !waited;
    const done = st.done || !!rev.done, { say, none } = startLines(g, labels, plies);
    // a game with nothing to go through is reviewed by opening it
    const markNone = () => { if (!ctx.tracked() || ctx.busy() || plies.length || rev.km) return; rev.km = true; ctx.save(); };
    markNone();
    const main = plies.length
      ? ['krgo', busy ? 'Checking…' : done ? 'Review again' : st.answered ? 'Continue' : 'Start review', 'main', busy ? ' disabled' : '']
      : ['krall', 'Full game'];
    const quiet = plies.length ? (done && ['krall', 'Full game', 'alt']) : ['krdone', 'Done', 'alt'];
    view.innerHTML = `${ctx.header()}<section class="kr" id="kr-start">${ctx.badge()}<h2 class="krres" data-r="${ctx.resultKind}">${resultWord(g)}</h2>
      ${say ? `<p class="krsay">${esc(say)}</p>` : ''}${none ? `<p class="krsay" id="kr-none">${esc(none)}</p>` : ''}
      <p class="deepnote" id="deepnote" hidden></p></section>
      <div class="actions">${btns(quiet, main)}</div>`;
    menuAdd(view, menuRows([])); wireMenu();
    if ($('#krall')) $('#krall').onclick = () => { ctx.engage(); markNone(); ctx.full(); };
    if ($('#krdone')) $('#krdone').onclick = () => { ctx.engage(); markNone(); ctx.leave(); };
    if ($('#krgo')) $('#krgo').onclick = () => {
      ctx.engage();
      const list = picks(), s = keyState(list, rev), again = s.done || !!rev.done || s.next == null;
      run = { plies: list, again };
      if (!list.length) return start();
      ctx.enter();
      moment(again ? 0 : s.next);
    };
    if (busy) setTimeout(() => { if (waited || !ctx.alive() || !$('#kr-start')) return; waited = true; start(); }, WAIT_MAX);
    window.scrollTo(0, 0);
  }

  /* ----- one moment: find a better move ----- */
  function moment(i) {
    ctx.mode('moment');
    const ply = run.plies[i], before = fens[ply], ev = g.ev[ply], best = ev.l[0].pv[0], played = g.san[ply];
    const small = `Move ${moveNo(fens, ply)}`;
    let tries = 0, finished = false, hinted = false;
    const here = () => i === +(view.querySelector('.topbar')?.dataset.kr ?? -1) && ctx.alive();
    const prev = () => { if (ply > 0) ctx.board().lastMove(g.uci[ply - 1]); };
    const after = uci => { const c = new Chess(before); c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); return c.fen(); };
    let solvedWith = null;
    const mount = () => {
      view.innerHTML = bsHtml(ctx.bar('Game review', { cnt: `${i + 1} / ${run.plies.length}`, close: 'games' }));
      view.querySelector('.topbar').dataset.kr = i;
      ctx.newBoard($('#b'), { fen: before, orientation: me, onMove: uci => attempt(uci) });
      prev();
      // "Analyze from here": only once he has answered (before, it would give the answer away)
      ctx.anaHere(() => {
        if (!finished) return null;
        const b = ctx.board(), on = solvedWith && b && b.fen && b.fen().split(' ')[0] === after(solvedWith).split(' ')[0];
        return { start: ctx.startFen, moves: on ? [...g.uci.slice(0, ply), solvedWith] : g.uci.slice(0, ply), color: me };
      });
    };
    const ask = () => {
      bsSet(view, 'ask', { prompt: 'Find a better move.', msg: '', say: '', small, act: btns(['hint', hinted ? 'Show move' : 'Hint', 'alt']) });
      menuAdd(view, menuRows([])); wireMenu();
      $('#hint').onclick = () => {
        if (finished) return;
        if (hinted) return giveUp(); // the second tap shows the answer
        hinted = true; ctx.board().mark(best.slice(0, 2), 'hint'); hintNext();
        bsSet(view, 'ask', { prompt: '', msg: 'The marked piece moves. It counts as a miss.' });
      };
    };
    const answered = () => {
      finished = true; const b = ctx.board(); b.disable(); b.clearMarks();
      if (markAnswered(rev, run.plies, ply) && ctx.tracked()) ctx.save();
    };
    const giveUp = () => { if (finished) return; answered(); answer(false, null); };
    async function attempt(uci) {
      if (finished) return;
      if ($('#retry')) ask();
      tries++;
      if (accepted(g, ply, before, uci)) { sfx.good(); answered(); solvedWith = uci; answer(true, uci); return; }
      sfx.bad();
      if (tries > 1) { answered(); answer(false, uci); return; }
      bsSet(view, 'wrong', { say: uci === g.uci[ply] ? 'That is what you played in the game.' : 'There is a better move.', small, act: btns(['show', 'Show me', 'alt'], ['retry', 'Try again']) });
      $('#retry').onclick = ask;
      $('#show').onclick = () => { giveUp(); if ($('#show')) $('#show').click(); };
      // why that move is wrong takes over as soon as the engine has his reply (the screen may have moved on by then)
      const mark = $('#retry');
      ctx.whyWrong(before, uci, me, ev).then(why => { if (why && here() && mark.isConnected) $('#say').textContent = why; });
      setTimeout(async () => {
        const b = ctx.board(); if (!here() || finished || !b) return;
        await b.set(before, false); if (!here() || finished || ctx.board() !== b) return;
        prev(); if (hinted) b.mark(best.slice(0, 2), 'hint'); b.enable(me);
      }, 500);
    }
    const next = () => {
      const k = nextMoment(run.plies, rev, i, run.again);
      return k == null ? end() : moment(k);
    };
    // one word, one sentence, Next. "Show me" plays the better line; what happened in the game is in the menu
    function answer(solved, uci) {
      const shown = solved ? uci : best, r = reason(g, ply, shown);
      const legal = moves => { const c = new Chess(before), out = []; for (const u of moves) { try { c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); out.push(u); } catch (e) { break; } } return out; };
      const line = ev.l.find(l => l.pv[0] === shown), reply = g.ev[ply + 1] && g.ev[ply + 1].l && g.ev[ply + 1].l[0];
      // the stored line, as far as the sentence looks (a mate: to its end)
      const lines = { better: legal([shown, ...(line ? line.pv.slice(1, line.t === 'm' ? 20 : 7) : [])]), what: legal([g.uci[ply], ...(reply && reply.pv ? reply.pv.slice(0, 5) : [])]) };
      // after a wrong move the one sentence says why it is wrong (the better move is the green arrow, and "Show me" says what it does)
      const whyBad = !solved && uci ? ctx.soon(ctx.whyWrong(before, uci, me, ev)) : null;
      const show = which => {
        const b = ctx.board(); b.disable(); b.clearArrows();
        showLine(view, { demo: ctx.demo, start: before, moves: lines[which], me, done: ['cont', 'Next'], onDone: next, onBack: paint, first: which === 'better' ? r.say : '' });
      };
      const paint = async () => {
        const b = ctx.board(); b.disable(); b.clearArrows(); b.clearMarks();
        const why = whyBad ? await whyBad : ''; // (no wait otherwise: the first try's "Show me" taps this screen's own button at once)
        if (!here()) return;
        bsSet(view, solved ? 'right' : 'wrong', { msg: solved ? 'Right' : uci ? 'Not this' : 'Answer', say: why || r.say, why: '', small: `In the game: ${esc(played)}`, act: btns(['show', 'Show me', 'alt'], ['cont', 'Next']) });
        $('#cont').onclick = next;
        $('#show').onclick = () => show('better');
        menuAdd(view, menuRows([['whatline', `What happened after ${esc(played)}`]])); wireMenu();
        $('#whatline').onclick = () => show('what');
        if (solved) { if (b.fen && b.fen().split(' ')[0] !== after(uci).split(' ')[0]) { await b.set(after(uci), false); b.lastMove(uci); } return; }
        await b.set(before, false);
        if (!here() || ctx.board() !== b || !$('#cont') || $('.bs').dataset.bs !== 'wrong') return;
        prev(); b.arrow(best, 'good'); if (uci) b.arrow(uci, 'bad');
      };
      paint();
    }
    mount(); ctx.board().enable(me); ask();
    if (window.__ct) window.__ct.krNow = { ply, i, plies: run.plies, accepted: ev.l.map(l => l.pv[0]).filter(u => accepted(g, ply, before, u)), best };
    window.scrollTo(0, 0);
  }

  /* ----- the end: one thing to remember, on its board ----- */
  function end() {
    ctx.mode('end');
    const ply = biggestOf(ctx.labels(), run.plies), best = g.ev[ply].l[0].pv[0];
    view.innerHTML = bsHtml(ctx.bar('Game review', { close: 'games' }));
    view.querySelector('.topbar').dataset.kr = 'end';
    ctx.newBoard($('#b'), { fen: fens[ply], orientation: me });
    const b = ctx.board(); if (ply > 0) b.lastMove(g.uci[ply - 1]); b.arrow(best, 'good'); b.arrow(g.uci[ply], 'bad');
    ctx.anaHere(() => ({ start: ctx.startFen, moves: g.uci.slice(0, ply), color: me }));
    $('.bs').classList.add('krend');
    const say = rememberSay(g, ctx.labels(), run.plies);
    bsSet(view, 'show', { msg: 'Remember this', prompt: '', say, small: `Move ${moveNo(fens, ply)}`, act: btns(['krall', 'Full game', 'alt'], ['krdone', 'Done']) });
    structLine(say);
    menuAdd(view, menuRows([])); wireMenu();
    $('#krall').onclick = full;
    $('#krdone').onclick = ctx.leave;
    window.scrollTo(0, 0);
  }

  return { start };
}
