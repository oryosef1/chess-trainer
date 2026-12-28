// Slow puzzles, the screens (docs/specs/2026-12-22-slow-puzzles.md): #slow. Each position is the board screen's puzzle (solvePuzzle in
// app.js); the choosing and the day's state are js/slowpz.js. No clock, no streak, nothing moves on by itself.
import { Chess } from '../lib/chess.js';
import { fensOf, goodMoves, takenOf } from './core.js';
import * as PZ from './puzzles.js';
import { explainBetter } from './explain.js';
import { moveSay, solveSay, oneSentence, concrete } from './bscreen.js';
import * as SL from './slowpz.js';
import { easyWarm } from './level.js';

const TITLE = 'Slow puzzles';
const LINE_MS = 8000; // a line of his own position that the engine has not found by then: the first move is the line

export function makeSlowUI(d) {
  const { S, view, $, esc, topbar, go, cleanup, sfx, saveMeta, addXP, resultScreen, skeleton, ensurePuzzles, solvePuzzle, puzState, markSeen, grade, store, daily, dueItems, positionCandidates, myLevel, knownLevel, villains, localDate, addDays, engine, sid, setTab, paceStart, paceCount, paceStop } = d;

  // a position of his games as the deck and the game keep it; null when the game or its analysis is gone, or nothing is left to play for
  function moment(gameId, ply) {
    const g = S.byId[gameId], e = g && S.cls[gameId] && S.cls[gameId].events.find(x => x.ply === ply);
    return e && ply > 0 && e.best && SL.playable(g, ply) ? { g, e } : null;
  }
  // his positions that may come today: the due ones, then the ones never asked, newest game first
  function ownWanted() {
    const due = dueItems('pos').map(it => ({ id: it.id, g: it.gameId, ply: it.ply }));
    const fresh = positionCandidates().sort((a, b) => b.g.end - a.g.end).map(c => ({ id: c.id, g: c.g.id, ply: c.e.ply }));
    return [...due, ...fresh].filter(o => moment(o.g, o.ply) && SL.oneBest(S.byId[o.g], o.ply)); // (the others still come in Missed positions)
  }
  function build(date, round) {
    const P = puzState();
    const deck = Object.values(S.deck), waiting = deck.filter(x => (x.kind === 'puz' || x.kind === 'calc') && x.pid);
    const skip = SL.restingIds(S.meta, date);
    for (const id of P.seen) skip.add(id);
    for (const x of waiting) skip.add(x.pid);
    const weights = SL.themeWeights({
      missed: waiting.map(x => ({ themes: (PZ.byId(x.pid) || {}).themes || [], lapses: x.lapses })),
      villains: villains(), skill: S.meta.skillWeek && S.meta.skillWeek.pick,
    });
    const level = SL.levelOf(P, myLevel()), beginner = !!S.meta.unrated && level < SL.BEGINNER_UNDER, easy = easyWarm(knownLevel());
    // a beginner's own positions: only a short mate, or a piece to take (then that one move is the whole answer)
    const own = !easy ? ownWanted() : ownWanted().flatMap(o => {
      const m = moment(o.g, o.ply), kind = SL.easyOwn(fensOf(m.g)[o.ply], m.e.best, m.g.ev[o.ply]?.l?.[0]);
      return kind ? [kind === 'take' ? { ...o, line: m.e.best } : o] : [];
    });
    const set = SL.chooseSet({ date, round, puzzles: PZ.allPuzzles(), level, weights, skip, own, beginner, easy });
    const day = SL.setDay(S.meta, date, set);
    saveMeta();
    return day;
  }

  let answered = 0;
  const loading = () => { view.innerHTML = `${topbar(TITLE)}${skeleton()}`; };

  // the first answer of a position: the app's own stores, as a drill does (the puzzle rating, the deck of missed ones). -> the rating change
  function count(e, p, ok) {
    let delta = null;
    if (e.k === 'z') {
      const P = puzState(), id = 'z-' + e.id, it = S.deck[id];
      const replay = P.seen.includes(e.id) || !!it, before = P.rating;
      if (!replay) { P.rating = PZ.rate(P.rating, P.games, p.rating, ok); P.games++; delta = P.rating - before; }
      if (ok) { P.solved++; addXP(p.rating > P.rating ? 8 : 5); }
      daily().puzzles = (daily().puzzles || 0) + 1;
      markSeen(e.id);
      if (it) grade(it, ok);
      else if (!ok) { const item = { id, kind: 'puz', pid: e.id, due: addDays(localDate(), 1), step: -1, reps: 0, lapses: 1 }; S.deck[id] = item; store.put('deck', id, item).catch(() => {}); }
    } else {
      let it = S.deck[e.id];
      if (!it) { it = { id: e.id, kind: 'pos', gameId: e.g, ply: e.ply, due: localDate(), step: -1, reps: 0, lapses: 0 }; S.deck[e.id] = it; }
      if (ok) addXP(5);
      grade(it, ok);
    }
    return delta;
  }

  // the line of his own position, kept on the entry once found
  async function lineOf(e, m) {
    if (e.line) return e.line.split(' ');
    const fen = fensOf(m.g)[e.ply], here = sid();
    const found = await Promise.race([
      SL.ownLine(fen, m.e.best, (f, o) => engine.search(f, o)),
      new Promise(r => setTimeout(() => r([m.e.best]), LINE_MS)),
    ]);
    if (sid() === here) { e.line = found.join(' '); saveMeta(); }
    return found;
  }

  // one position: the board screen's puzzle, told what is different here
  async function step(date) {
    cleanup();
    const day = SL.dayOf(S.meta, date);
    let key = SL.nextIndex(day), e, p = null, m = null;
    // a puzzle or a game that is gone since the set was chosen leaves the set
    while (key >= 0) {
      e = day.set[key];
      if (e.k === 'z' ? PZ.byId(e.id) : moment(e.g, e.ply)) break;
      delete day.set[key]; key = SL.nextIndex(day);
    }
    if (key < 0) return end(date);
    const all = SL.entries(day), at = all.indexOf(e), here = sid(), h0 = location.hash;
    const header = () => topbar(TITLE, { cnt: `${at + 1} / ${all.length}`, pct: at / all.length * 100 });
    let also = [], say = null;
    if (e.k === 'z') p = PZ.byId(e.id);
    else {
      m = moment(e.g, e.ply);
      if (!e.line) loading();
      const line = await lineOf(e, m);
      if (sid() !== here || location.hash !== h0) return;
      const fens = fensOf(m.g), best = m.e.best;
      p = { id: e.id, fen: fens[e.ply - 1], moves: [m.g.uci[e.ply - 1], ...line], rating: null, themes: [] };
      also = goodMoves(m.g.ev[e.ply], m.g.color).filter(u => u !== best);
      say = () => {
        const fen = fens[e.ply];
        if (line.length > 1) return solveSay(fen, line, takenOf(fens[e.ply - 1], m.g.uci[e.ply - 1]));
        const top = m.g.ev[e.ply].l[0];
        const why = explainBetter({ fenBefore: fen, best, betterLine: top.pv && top.pv[0] === best ? top.pv : [best], betterEval: top, me: m.g.color, afterBadLine: null, punishFirst: null, punishSan: null });
        return moveSay(fen, best, true, m.g.uci[e.ply]) || oneSentence(why.filter(concrete), 14) || 'That was the best move.';
      };
    }
    if (window.__ct) window.__ct.slowNow = p; // dev: for the e2e tests
    const c = new Chess(p.fen), u = p.moves[0];
    c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
    let delta = null;
    const answer = (ok, kind) => { if (SL.record(S.meta, date, key, ok, kind)) { answered++; delta = count(e, p, ok); saveMeta(); } };
    solvePuzzle(p, {
      header: header(), showTheme: false, auto: false, also, say,
      task: `${c.turn() === 'w' ? 'White' : 'Black'} to move. Find the whole line before you move.`,
      // missed is kept at once: leaving the position does not undo it
      onFail: (fen, move) => answer(false, SL.moveKind(fen, move)),
      onResult: ok => { answer(ok); SL.finish(S.meta, date, key); saveMeta(); return delta; },
      own: e.k === 'p' ? m.g.uci[e.ply] : null,
      small: change => {
        if (e.k === 'p') return `<span>From your game, move ${m.e.moveNo}.</span>`;
        const theme = PZ.themeWords(p)[0];
        return [change == null ? '' : `<span>Rating ${change >= 0 ? '+' : ''}${change}</span>`, theme ? `<span>Pattern: ${esc(theme)}</span>` : ''].filter(Boolean).join(' · ');
      },
      onNext: () => step(date),
    });
  }

  const leave = () => (S.navDepth > 0 ? history.back() : go('today'));
  const screen = (headline, body, actions, o) => resultScreen(TITLE, 'today', headline, body, actions, o);

  // the end of a set: how many on the first try, what to look for next time, one button
  function end(date) {
    const day = SL.dayOf(S.meta, date), list = SL.entries(day), { right, total } = SL.score(day);
    if (!total) return nothing();
    paceStop(answered);
    screen(`${right} of ${total} on the first try`, `<p>${SL.endSentence(list)}</p>`, '<button type="button" id="hub">Done</button>');
    if (right === total) sfx.good();
    $('#hub').onclick = leave;
  }
  // today's set was done before: it says so, and offers five others quietly
  function doneScreen(date) {
    // (from Today's plan the screen adds "Next in plan": then there is no Done beside it)
    screen('Today’s puzzles are done.', '', `<button type="button" class="alt" id="others">5 others</button>${S.fromPlan ? '' : '<button type="button" id="hub">Done</button>'}`, { cheer: false });
    if ($('#hub')) $('#hub').onclick = leave;
    $('#others').onclick = () => start(date, true);
  }
  function nothing() {
    screen('No new puzzles right now.', '', '<button type="button" id="hub">Done</button>', { cheer: false });
    $('#hub').onclick = leave;
  }

  async function start(date, again = false) {
    const day = SL.dayOf(S.meta, date);
    if (day && !again && SL.nextIndex(day) < 0) return SL.entries(day).length ? doneScreen(date) : nothing();
    const h0 = location.hash, here = sid();
    await ensurePuzzles();
    if (location.hash !== h0 || sid() !== here) return;
    if (!day || again) build(date, day ? day.round + 1 : 0);
    answered = 0; paceStart('slow', 0); paceCount(() => answered);   // the time counts in Today's warm-up; an answer is an item
    step(date);
  }

  return { run: () => { setTab('train'); start(localDate()); } };
}
