// Structure of the week: the screens (docs/specs/2026-12-22-structures.md). The days are built on the screens the app already has: a course
// (day 1, the plan questions of day 4, the check), the master games' guess screen (days 2 and 3) and Play it out (days 5 and 6). The pure
// part is js/struct.js, the words js/structtext.js and data/struct-sicilian.json. app.js gives what it needs (makeStructUI(env)).
import * as ST from './struct.js';
import { Chess } from '../lib/chess.js';
import { T, PER } from './structtext.js';
import { contentId } from './resume.js';
import { listHtml, rowHtml, PAGE } from './gamesui.js';
import { gamesWith } from './gamestruct.js';
import * as OWN from './ownstruct.js';
import { slicer, idleWait } from './idle.js';
import { fetchIdle } from './neterr.js';
import { oppName } from './i18n.js';

export function makeStructUI(env) {
  const { S, view, $, esc, topbar, go } = env;
  const dev = f => { if (window.__ct) f(window.__ct); };   // dev only: the e2e reads what the screen is asking
  const DATA = {};
  const load = async id => {
    if (!DATA[id]) { const r = await fetchIdle(ST.STRUCTS.find(s => s.id === id).file); if (!r.ok) throw new Error('struct ' + r.status); DATA[id] = await r.json(); }
    return DATA[id];
  };
  // the structures of this player, the one on screen, and its words
  const ids = () => ST.idsFor(env.sicilian());
  let cur = ST.CURRENT;
  const P = () => PER[cur];
  const link = d => (cur === ST.currentId(S.meta, ids()) ? `structure-d${d}` : `structure-${cur}-d${d}`);   // a day of the current structure keeps the short address
  const back = () => (cur === ST.currentId(S.meta, ids()) ? 'structure' : `structure-${cur}`);
  const sideText = me => (me === 'w' ? T.playAs : T.playAsB);
  const others = d => d === 4 && !S.meta.owner;   // day 4 holds the owner's games: anyone else reads that they are real games
  const title = d => (others(d) ? T.day4Other.title : P().days[d - 1]), whyOf = d => (others(d) ? T.day4Other.why : P().why[d - 1]);
  const bar = d => `${T.day} ${d}`;   // the top bar on a phone has room for the day's number only; the day's name is on the page

  let ended = false;   // the running day was finished (its pace sample)
  let began = '';   // the date the running day was started: it counts for that date, also when it ends after midnight
  const startKey = () => 'start:' + location.hash;
  // a day reopened where he left it (js/resume.js) keeps the date it was begun on; one opened with no kept place begins now
  const startOf = day => {
    const flow = startKey(), id = `d${day}`, left = ['course:', 'games:', 'play:'].some(f => env.at.has(f + location.hash));
    const at = left ? env.at.load(flow, id) : null, date = at ? at.date : env.localDate();
    env.at.save(flow, id, 0, { date });
    return date;
  };
  const finished = (day, score = null) => { ended = true; env.at.clear(startKey()); ST.finishDay(S.meta, day, began, score, cur); env.addXP(30, 'structure'); env.saveMeta(); };
  const result = (day, headline, body, actions = '') => {
    env.resultScreen(title(day), 'structure', headline, `<p>${esc(body)}</p>`, `${actions}<button type="button" id="back">${esc(T.back)}</button>`);
    const to = back();   // read now: finishing the last day makes the next structure the current one
    $('#back').onclick = () => go(to);
  };

  /* ---------- the page ---------- */
  // `id`: the structure asked for by its own address, else the current one (null when all are finished). `models`: the master games
  function home(id, models) {
    const meta = S.meta, today = env.localDate(), mine = ids(), now = ST.currentId(meta, mine);
    const shown = id || now, due = id ? [] : ST.dueReviews(S.deck, today), next = shown ? ST.nextDay(meta, shown) : 0;
    if (shown) cur = shown;
    // a structure not yet begun waits for the next date when a day of another one was finished today
    const wait = !!shown && shown === now && !id && !ST.doneCount(meta, shown) && ST.lastDate(meta) === today;
    // Master games with these pawns. `from`: where the game returns to (app.js vModel)
    const masters = x => ST.mastersState(ST.mastersOf(models, x), meta.models);
    const count = s => `${s.played} of ${s.total} played`;
    const address = s => `model-${s.open}-${id || 'week'}`;
    const vs = i => env.vs(`${models[i].w} vs ${models[i].b}`);
    // The suggestion: the next unplayed one of a finished structure, on its own page, or here until the next structure's first day is done
    const finished = ST.finishedIds(meta, mine);
    const from = id ? (shown && !next ? shown : null) : !shown ? finished.find(x => masters(x).fresh != null) || null : !ST.doneCount(meta, shown) ? finished[0] || null : null;
    const found = from ? masters(from) : null, hint = found && found.fresh != null ? found : null;
    // the main button only when nothing else is next: no review due, and no day of this page's structure to start
    const offer = !!hint && !due.length && (!!id || !shown || wait);
    const game = offer ? { btn: 'Play the next master game', attrs: 'id="gomaster"', to: address(hint), why: `<span>${vs(hint.fresh)}</span><i class="opdot" data-notr> · </i><span>${esc(count(hint))}</span>` } : null;
    // one main button for the next thing, and one line that says what it is (the same frame as every page under Learn)
    const act = offer && wait ? { h: PER[from].name, p: T.weekMaster, ...game }
      : offer && !shown ? { h: T.allStructs, p: T.allStructsSub, ...game }
      : offer ? { h: T.weekDone, p: T.allDone, ...game }
      : due.length ? { h: T.reviewTitle, p: T.reviewSub, btn: T.review, to: 'structure-review' }
      : !shown ? { h: T.allStructs, p: T.allStructsSub }
        : wait ? { h: P().name, p: T.tomorrow }
          : next ? { h: P().name, p: whyOf(next), btn: `${T.start} ${next}`, to: link(next), sub: [title(next), T.minutes] }
            : { h: T.weekDone, p: T.allDone, btn: T.again, to: link(7) };
    // the other structures he has finished, in one quiet list
    const done = ST.STRUCTS.map(s => s.id).filter(x => x !== shown && !ST.nextDay(meta, x));
    const spans = a => a.map(t => `<span>${esc(t)}</span>`).join('<i class="opdot" data-notr> · </i>');
    const side = d => (ST.dayDone(meta, d, shown) ? T.done : d === next && !wait ? T.next : '');
    // a suggestion that is not the main button: one quiet row over the days
    const early = hint && !offer && from !== shown ? listHtml([rowHtml({ href: '#' + address(hint), attrs: 'data-suggest', title: `<span>Master games</span><i class="opdot" data-notr> · </i><span>${esc(PER[from].name)}</span>`, sub: esc(count(hint)) })]) : '';
    const own = shown && !(offer && from === shown) ? masters(shown) : null;
    const rows = [
      own && own.total ? rowHtml({ href: '#' + address(own), attrs: 'data-masters', title: esc(T.masters), sub: esc(count(own)) }) : '',
      id ? '' : rowHtml({ href: '#models', title: own && own.total ? 'All master games' : 'Master games', sub: 'Guess the master\'s move' }),
    ].filter(Boolean);
    env.page({
      page: 'structure', title: T.title, backLabel: id ? env.backToWeek() : env.backLabel(),
      top: `<div class="p5lead"><h2>${esc(act.h)}</h2><p>${esc(act.p)}</p></div>`,
      main: act.btn ? { label: act.btn, attrs: act.attrs || 'id="go"', why: act.why || (act.sub ? spans(act.sub) : '') } : null,
      body: `${early}${shown ? `${offer && wait ? `<h2>${esc(P().name)}</h2><p class="note">${esc(T.tomorrow)}</p>` : `<h2>${esc(T.daysCard)}</h2>`}${listHtml(P().days.map((_, i) => rowHtml({ href: '#' + link(i + 1), attrs: `data-day="${i + 1}"`, title: esc(title(i + 1)), sub: `${esc(T.day)} ${i + 1}`, side: esc(side(i + 1)) })))}` : ''}
      <div id="mygames" hidden></div>
      ${rows.length ? listHtml(rows) : ''}
      ${done.length ? `<h2>${esc(T.other)}</h2>${listHtml(done.map(x => rowHtml({ href: `#structure-${x}`, attrs: `data-struct="${x}"`, title: esc(PER[x].name), side: esc(T.done) })))}` : ''}
      <p class="note">${esc(T.source)}</p>`,
    }, id ? 'structure' : 'train');
    if (act.btn) $(offer ? '#gomaster' : '#go').onclick = () => go(act.to);
    dev(x => { x.structHome = { id: shown, next, due: due.length }; });
    if (shown) gamesRow(shown);
  }

  /* ---------- his own games with the structure (js/gamestruct.js): one row on its page, then the list. Nothing when there are none ---------- */
  const mineOf = id => gamesWith(env.games(), id, { sicilian: env.sicilian() });
  async function gamesRow(id) {
    const box = $('#mygames'), list = await mineOf(id);
    if (!box.isConnected || !list.length) return;
    box.innerHTML = listHtml([rowHtml({ href: `#structure-${id}-games`, attrs: 'data-mygames', title: `<span>${esc(T.myGames)}: ${list.length}</span>`, sub: esc(T.window) })]);
    box.hidden = false;
  }
  let paged = null; // how far the list was opened: { id, shown }
  async function myGames(id) {
    if (!paged || paged.id !== id) paged = { id, shown: PAGE };
    env.page({ page: 'structure-games', title: PER[id].name, backLabel: env.backToWeek(),
      body: `<p class="note"><span>${esc(T.myGames)}</span><i class="opdot" data-notr> · </i><span>${esc(T.window)}</span></p><div id="mylist"></div>` }, `structure-${id}`);
    const box = $('#mylist'), list = await mineOf(id);
    if (!box.isConnected) return;
    const draw = () => { box.innerHTML = env.gameList(list, paged.shown); const m = box.querySelector('#gmore'); if (m) m.onclick = () => { paged.shown += PAGE; draw(); }; };
    draw();
  }

  /* ---------- day 1: the pawns, one fact at a time, then four questions (the course screen) ---------- */
  function day1(D) {
    env.course({
      name: bar(1), track: P().name, close: 'structure', steps: D.day1.steps,
      onFinish: score => {
        const by = Object.values(score.by), right = by.reduce((n, x) => n + x.f, 0);
        finished(1); result(1, `${right} of ${by.length} solved`, P().take);
      },
    });
  }

  /* ---------- days 2 and 3: guess the master's moves (the master games screen) ---------- */
  function games(D, day, k, total) {
    const list = D.games['d' + day], flow = 'games:' + location.hash, cid = contentId(list.map(x => x.san.join(' ')));
    let kept = null;
    if (k === undefined) {   // opened (or reloaded): at the game and the move he was on
      const at = env.at.load(flow, cid);
      k = at ? at.step : 0; total = at ? at.total : { found: 0, asked: 0 }; kept = at && at.screen;
    }
    const m = list[k];
    env.modelScreen(m, { name: P().name, idea: m.plan }, {
      close: 'structure', bar: bar(day), sub: `${m.w} vs ${m.b}`,   // two long surnames do not fit a phone's top bar as its title
      kept, onState: screen => env.at.save(flow, cid, k, { total, screen }),
      extra: m.url ? `<p class="note"><a href="${esc(m.url)}" target="_blank" rel="noopener" data-notr>${esc(m.white)} - ${esc(m.black)}, ${esc(m.event)}</a></p>` : '',
      onFinish: (found, asked) => {
        const sum = { found: total.found + found, asked: total.asked + asked };
        if (k + 1 < list.length) { env.at.save(flow, cid, k + 1, { total: sum }); return { label: T.nextGame, go: () => games(D, day, k + 1, sum) }; }
        env.at.clear(flow); finished(day);
        return { label: T.finishDay, go: () => result(day, `${sum.found} of ${sum.asked} solved`, P().take) };
      },
    });
    // whose moves he guesses, said once above the question (days 2 and 3 are played from either side)
    view.querySelector('#prompt').insertAdjacentHTML('beforebegin', `<p class="note" id="stside">${esc(sideText(m.winner))}</p>`);
  }

  /* ---------- day 4: his own positions: the plan in words, then the move ---------- */
  // His own positions of a practice day (js/ownstruct.js): kept with the day when it starts, so the day's steps stay the same until it
  // ends. Looked for in slices, only when that day is opened.
  async function ownFor(D, day) {
    const at = env.at.peek('course:' + location.hash);   // his place in this day's course: has he begun it?
    const state = ST.stateOf(S.meta, cur), was = OWN.kept(state, day, began, { begun: !!at && (at.step > 0 || !!Object.keys(at.by || {}).length) });
    if (was) return was;
    const used = [...D.day4.map(x => x.fen), ...D.check.map(x => x.fen), ...OWN.otherDay(state, day)];
    const items = await OWN.ownPositions(env.games(), cur, { sicilian: env.sicilian(), max: OWN.OWN_MAX['d' + day], used, pause: slicer(30) });
    OWN.keep(S.meta, cur, day, began, items); env.saveMeta();
    await idleWait(100);   // (the scan's last slice and the drawing of the lesson are two tasks)
    return items;
  }
  const ownSrc = x => `From your game against <span data-notr>${esc(oppName(OWN.oppOf(x, env.games())))}</span>`;
  // a find-the-move step of one of his own positions
  const ownStep = (x, n) => ({ t: 'find', fen: x.fen, last: x.last, title: `${T.pos} ${n}`, src: ownSrc(x), accept: x.accept, why: OWN.whyOf(x), once: true, noHint: true, any: true, own: { played: OWN.playedOf(x) } });   // (any: whatever is as good as accept[0] is right, js/played.js)

  function day4(D, own) {
    const steps = [], base = OWN.planned(D.day4, own);
    base.forEach((x, i) => {
      const head = `${T.pos} ${i + 1}`, src = env.srcLine(x);
      steps.push({ t: 'pick', fen: x.fen, last: x.last, title: head, src, text: [x.note], q: T.wrongPlanQ, options: x.plans.map(p => ({ t: p.t, ok: !!p.ok, why: p.why })) });
      steps.push({ t: 'find', fen: x.fen, last: x.last, title: head, ask: T.nowMove, accept: x.accept, why: x.why, plan: true, once: true, noHint: true });
    });
    own.forEach((x, i) => steps.push(ownStep(x, base.length + i + 1)));
    env.course({
      name: bar(4), track: P().name, close: 'structure', steps,
      onFinish: score => {
        const by = Object.values(score.by).filter(x => !x.skip), right = by.reduce((n, x) => n + x.f, 0);   // (skip: a move of his the engine could not judge)
        finished(4); result(4, `${right} of ${by.length} solved`, P().take);
      },
    });
  }

  /* ---------- days 5 and 6: play it out, with one goal ---------- */
  function play(D, day) {
    const x = D['day' + day], mem = { done: false, missed: false };
    const flow = 'play:' + location.hash, cid = contentId([x.fen]), at = env.at.load(flow, cid);   // his moves, for a reload
    const mark = () => { if (mem.done) return; mem.done = true; env.at.clear(flow); finished(day); };
    const to = back();
    // an outpost goal: while his knight stands on the square and can be taken it does not count, and the screen says by what
    const live = moves => {
      const line = view.querySelector('#stlive');
      if (!line) return;
      const c = new Chess(x.fen);
      for (const u of moves) c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
      const t = ST.takerOf(c.fen(), x.goal.square, x.me);
      line.hidden = !t;
      line.textContent = t ? (t.legal ? T.onSquare : T.onSquarePinned)(x.goal.square, { p: 'pawn', n: 'knight', b: 'bishop' }[t.type], t.square) : '';
    };
    // only a reached goal marks the day by itself. After a miss: Undo is the one main button, and "Move on" (quiet) marks the day as done
    const buttons = won => {
      const exit = view.querySelector('#exit'), undo = view.querySelector('#undo');
      if (exit) { exit.textContent = won ? 'Done' : T.moveOn; exit.classList.toggle('alt', !won); }
      if (undo && !won) undo.classList.remove('alt');
    };
    env.playScreen({
      title: title(day), bar: bar(day), sub: sideText(x.me), close: 'structure', fen: x.fen, me: x.me,
      note: [x.text, x.src], goalText: x.goalText,
      goal: {
        type: 'judge', hint: x.goalText, drawText: T.goalDraw,
        judge: a => {
          const r = ST.judgeGoal(x.goal, x.me, a);
          return r ? { won: r.won, text: r.won ? P().goalWon[r.why] : T.goalLost[ST.lostKey(r.why, a.win)] } : null;
        },
        onEnd: won => {
          if (won) { mem.missed = false; mark(); const h = view.querySelector('#help'); if (h) h.innerHTML = `<p>${esc(P().take)}</p>`; } else mem.missed = !mem.done;
          if (won || mem.missed) buttons(won);
        },
      },
      saved: at ? at.moves : [], onMoves: moves => { if (x.goal.type === 'outpost') live(moves); if (!mem.done) env.at.save(flow, cid, moves.length, { moves }); },
      onExit: () => { if (mem.missed) mark(); return mem.done && env.fromPlan() ? env.nextInPlan() : go(to); },
    });
    // the move limit, next to the goal: without it "did not happen in time" is a surprise
    const line = view.querySelector('.panel p b');
    if (line) {
      line.parentNode.insertAdjacentHTML('beforeend', ` <span>${esc(T.movesLimit(x.goal.max || 25))}</span>`);
      line.parentNode.insertAdjacentHTML('afterend', '<p class="msg warn" id="stlive" hidden></p>');
    }
    if (x.goal.type === 'outpost') live(at ? at.moves : []);
    dev(c => { c.structPlay = { day, fen: x.fen, goal: x.goal }; });
  }

  /* ---------- day 7: eight new positions; a miss becomes a review ---------- */
  const checkStep = (x, i, n) => ({ t: 'find', fen: x.fen, last: x.last, title: `${T.pos} ${i + 1}`, src: x.k ? ownSrc(x) : env.srcLine(x), accept: x.accept, why: x.k ? OWN.whyOf(x) : x.why, once: true, noHint: true, any: true, key: x.key, ...(x.k ? { own: { played: OWN.playedOf(x) } } : {}) });   // (x.k: a position of his own)
  function day7(D, own) {
    const base = OWN.planned(D.check, own), mine = new Map(own.map(x => [`own-${x.k.replace(':', '-')}`, x]));
    const steps = [...base.map((x, i) => checkStep(x, i)), ...[...mine].map(([key, x], i) => ({ ...ownStep(x, base.length + i + 1), key }))];
    env.course({
      name: bar(7), track: P().name, close: 'structure', steps,
      onFinish: score => {
        const today = env.localDate();
        let right = 0, missed = 0, skipped = 0;
        steps.forEach((s, i) => {
          if (!score.by[i]) return;
          if (score.by[i].skip) { skipped++; return; }
          if (score.by[i].f) { right++; return; }
          const id = ST.reviewId(s.key, cur), pos = mine.get(s.key);
          if (pos && pos.rv !== ST.OWN_RULE) return;   // (one of an earlier rule, in a day begun before it: it does not come back)
          // (a position of his own is not in the structure's file: the review item carries it)
          const item = S.deck[id] || ST.newReview(s.key, today, cur);
          if (pos) item.pos = pos;
          S.deck[id] = item; env.grade(item, false); missed++;
        });
        finished(7, right);
        result(7, `${right} of ${steps.length - skipped} solved`, missed ? T.missedAdded : skipped || right < steps.length ? T.dayDoneBody : T.allRight);
      },
    });
  }

  /* ---------- the misses of every structure, back on the app's schedule ---------- */
  async function reviewList() {
    const due = ST.dueReviews(S.deck, env.localDate()), sets = {};
    for (const id of new Set(due.map(it => it.struct))) sets[id] = new Map((await load(id)).check.map(x => [x.key, x]));
    return due.map(it => ({ it, x: it.pos || sets[it.struct].get(it.key) })).filter(q => q.x);
  }
  function runReview(list) {
    if (!list.length) return go('structure');
    const names = new Set(list.map(q => q.it.struct));
    let answered = 0; env.paceCount(() => answered); // each counts when he answers it (the course keeps its place: after a reload only the new ones)
    env.course({
      name: T.review, track: names.size === 1 ? PER[list[0].it.struct].name : T.title, close: 'structure', steps: list.map((q, i) => checkStep(q.x, i, list.length)),
      onAnswer: () => { answered++; env.paceTick(); },
      onFinish: score => {
        let right = 0, skipped = 0;   // (one the engine could not judge is not graded: it stays due)
        list.forEach((q, i) => { const s = score.by[i]; if (!s) return; if (s.skip) { skipped++; return; } if (s.f) right++; env.grade(q.it, !!s.f); });
        env.addXP(right * 6, 'structure'); env.saveMeta();
        const total = list.length - skipped, body = right < total ? T.missedAdded : skipped ? "Couldn't check that move." : T.allRight;
        env.resultScreen(T.review, 'structure', total ? `${right} of ${total} solved` : T.review, `<p>${esc(body)}</p>`, `<button type="button" id="back">${esc(T.back)}</button>`);
        $('#back').onclick = () => go('structure');
      },
    });
  }

  // the page waits for the master games' file; without it (offline, never fetched) it is drawn without them
  async function showHome(id) {
    const hash = location.hash, models = await env.masters().catch(() => []);
    if (location.hash === hash) home(id, models);
  }

  // #structure, #structure-d1 … -d7, #structure-review; #structure-<id>, #structure-<id>-d<n> and #structure-<id>-games for one structure by name
  async function route(a, b) {
    const named = ST.STRUCTS.some(s => s.id === a), id = named ? a : null, arg = named ? b : a;
    if (!arg) return showHome(id);
    if (id && arg === 'games') return myGames(id);
    const mine = ids(), day = +String(arg).slice(1), valid = day >= 1 && day <= ST.DAYS;
    if (arg !== 'review' && !valid) return showHome(id);
    cur = id || ST.currentId(S.meta, mine) || mine[mine.length - 1];
    const bare = sub => { view.innerHTML = `${topbar(T.title, { sub, close: 'structure' })}`; };
    bare(arg === 'review' ? '' : P().name);
    const hash = location.hash;
    let D, list;
    try { if (arg === 'review') list = await reviewList(); else D = await load(cur); await env.ready(); }
    catch (e) { if (location.hash === hash) view.innerHTML = `${topbar(T.title, { close: 'structure' })}<p class="soft">${esc(T.load)}</p>`; return; }
    if (location.hash !== hash) return;
    ended = false;
    if (arg === 'review') { env.paceStart('structrev', 0); return runReview(list); }
    began = startOf(day);
    env.paceStart('struct', 1); env.paceCount(() => (ended ? 1 : 0));   // a day left halfway counts its time only
    if (day === 1) return day1(D);
    if (day === 2 || day === 3) return games(D, day);
    if (day === 5 || day === 6) return play(D, day);
    const own = await ownFor(D, day);
    if (location.hash !== hash) return;
    return day === 4 ? day4(D, own) : day7(D, own);
  }
  return { route };
}
