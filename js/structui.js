// Structure of the week: the screens (docs/specs/2026-12-22-structures.md). The days are built on the screens the app already has: a course
// (day 1, the plan questions of day 4, the check), the master games' guess screen (days 2 and 3) and Play it out (days 5 and 6). The pure
// part is js/struct.js, the words js/structtext.js and data/struct-sicilian.json. app.js gives what it needs (makeStructUI(env)).
import * as ST from './struct.js';
import { T } from './structtext.js';

export function makeStructUI(env) {
  const { S, view, $, esc, topbar, go } = env;
  const dev = f => { if (window.__ct) f(window.__ct); };   // dev only: the e2e reads what the screen is asking
  let DATA = null;
  const load = async () => { if (!DATA) { const r = await fetch(ST.STRUCTS[0].file); if (!r.ok) throw new Error('struct ' + r.status); DATA = await r.json(); } return DATA; };
  const sideText = me => (me === 'w' ? T.playAs : T.playAsB);
  const others = d => d === 4 && !S.meta.owner;   // day 4 holds the owner's games: anyone else reads that they are real games
  const title = d => (others(d) ? T.day4Other.title : T.days[d - 1]), whyOf = d => (others(d) ? T.day4Other.why : T.why[d - 1]);
  const bar = d => `${T.day} ${d}`;   // the top bar on a phone has room for the day's number only; the day's name is on the page

  let ended = false;   // the running day was finished (its pace sample)
  const finished = (day, score = null) => { ended = true; ST.finishDay(S.meta, day, env.localDate(), score); env.addXP(30, 'structure'); env.saveMeta(); };
  const result = (day, headline, body, actions = '') => {
    env.resultScreen(title(day), 'structure', headline, `<p>${esc(body)}</p>`, `${actions}<button type="button" id="back">${esc(T.back)}</button>`);
    $('#back').onclick = () => go('structure');
  };

  /* ---------- the page ---------- */
  function home() {
    const meta = S.meta, today = env.localDate(), due = ST.dueReviews(S.deck, today), next = ST.nextDay(meta);
    const hero = due.length
      ? { eyebrow: T.reviewTitle, h: T.review, p: T.reviewSub, btn: T.review, to: 'structure-review' }
      : next ? { eyebrow: `${T.day} ${next} / ${ST.DAYS}`, h: title(next), p: whyOf(next), btn: `${T.start} ${next}`, to: 'structure-d' + next, sub: T.minutes }
        : { eyebrow: T.done, h: T.weekDone, p: T.allDone, btn: T.again, to: 'structure-d7' };
    view.innerHTML = `${topbar(T.title, { sub: T.name, close: 'train' })}
      <section class="hero" style="margin-top:8px"><div class="eyebrow">${esc(hero.eyebrow)}</div><h2>${esc(hero.h)}</h2><p>${esc(hero.p)}</p>
      <button type="button" id="go">${esc(hero.btn)}</button>${hero.sub ? `<p class="soft" style="margin-top:8px">${esc(hero.sub)}</p>` : ''}</section>
      <div class="list" style="margin-bottom:12px"><a class="item" href="#models"><span><b>Master games</b><br><small>Guess the master's move</small></span></a></div>
      <section class="card"><h2>${esc(T.daysCard)}</h2><div class="list">${T.days.map((_, i) => `<a class="item" href="#structure-d${i + 1}" data-day="${i + 1}"><span><b>${esc(title(i + 1))}</b><br><small>${esc(T.day)} ${i + 1}</small></span><span class="tag ${ST.dayDone(meta, i + 1) ? 'win' : ''}">${ST.dayDone(meta, i + 1) ? esc(T.done) : i + 1 === next ? esc(T.next) : ''}</span></a>`).join('')}</div></section>
      <p class="note" style="margin-top:14px">${esc(T.source)}</p>`;
    $('#go').onclick = () => go(hero.to);
    dev(x => { x.structHome = { next, due: due.length }; });
  }

  /* ---------- day 1: the pawns, one fact at a time, then four questions (the course screen) ---------- */
  function day1(D) {
    env.course({
      name: bar(1), track: T.name, close: 'structure', steps: D.day1.steps,
      onFinish: score => {
        const by = Object.values(score.by), right = by.reduce((n, x) => n + x.f, 0);
        finished(1); result(1, `${right} of ${by.length} solved`, T.dayDoneBody);
      },
    });
  }

  /* ---------- days 2 and 3: guess the master's moves (the master games screen) ---------- */
  function games(D, day, k = 0, total = { found: 0, asked: 0 }) {
    const list = D.games['d' + day], m = list[k];
    env.modelScreen(m, { name: T.name, idea: m.plan }, {
      close: 'structure', bar: bar(day), sub: `${m.w} vs ${m.b}`,   // two long surnames do not fit a phone's top bar as its title
      extra: m.url ? `<p class="note"><a href="${esc(m.url)}" target="_blank" rel="noopener" data-notr>${esc(m.white)} - ${esc(m.black)}, ${esc(m.event)}</a></p>` : '',
      onFinish: (found, asked) => {
        const sum = { found: total.found + found, asked: total.asked + asked };
        if (k + 1 < list.length) return { label: T.nextGame, go: () => games(D, day, k + 1, sum) };
        finished(day);
        return { label: T.finishDay, go: () => result(day, `${sum.found} of ${sum.asked} solved`, T.dayDoneBody) };
      },
    });
  }

  /* ---------- day 4: his own positions: the plan in words, then the move ---------- */
  function day4(D) {
    const steps = [];
    D.day4.forEach((x, i) => {
      const head = `${T.pos} ${i + 1}`, src = env.srcLine(x);
      steps.push({ t: 'pick', fen: x.fen, last: x.last, title: head, src, text: [x.note], q: T.wrongPlanQ, options: x.plans.map(p => ({ t: p.t, ok: !!p.ok, why: p.why })) });
      steps.push({ t: 'find', fen: x.fen, last: x.last, title: head, ask: T.nowMove, accept: x.accept, why: x.why, once: true, noHint: true });
    });
    env.course({
      name: bar(4), track: T.name, close: 'structure', steps,
      onFinish: score => {
        const by = Object.values(score.by), right = by.reduce((n, x) => n + x.f, 0);
        finished(4); result(4, `${right} of ${by.length} solved`, T.dayDoneBody);
      },
    });
  }

  /* ---------- days 5 and 6: play it out, with one goal ---------- */
  function play(D, day) {
    const x = D['day' + day], mem = { done: false };
    const mark = () => { if (mem.done) return; mem.done = true; finished(day); };
    env.playScreen({
      title: title(day), bar: bar(day), sub: sideText(x.me), close: 'structure', fen: x.fen, me: x.me,
      note: [x.text, x.src], goalText: x.goalText,
      goal: {
        type: 'judge', hint: x.goalText, drawText: T.goalDraw,
        judge: at => {
          const r = ST.judgeGoal(x.goal, x.me, at);
          return r ? { won: r.won, text: r.won ? T.goalWon[x.goal.type] : T.goalLost[r.why] } : null;
        },
        onEnd: () => mark(),
      },
      onExit: () => (mem.done && env.fromPlan() ? env.nextInPlan() : go('structure')),
    });
    dev(c => { c.structPlay = { day, fen: x.fen, goal: x.goal }; });
  }

  /* ---------- day 7: eight new positions; a miss becomes a review ---------- */
  const checkStep = (x, i, n) => ({ t: 'find', fen: x.fen, last: x.last, title: `${T.pos} ${i + 1}`, src: env.srcLine(x), accept: x.accept, why: x.why, once: true, noHint: true, key: x.key });
  function day7(D) {
    const steps = D.check.map((x, i) => checkStep(x, i, D.check.length));
    env.course({
      name: bar(7), track: T.name, close: 'structure', steps,
      onFinish: score => {
        const today = env.localDate();
        let right = 0, missed = 0;
        steps.forEach((s, i) => {
          if (!score.by[i]) return;
          if (score.by[i].f) { right++; return; }
          const id = ST.reviewId(s.key);
          const item = S.deck[id] || ST.newReview(s.key, today);
          S.deck[id] = item; env.grade(item, false); missed++;
        });
        finished(7, right);
        result(7, `${right} of ${steps.length} solved`, missed ? T.missedAdded : T.allRight);
      },
    });
  }

  /* ---------- the misses, back on the app's schedule ---------- */
  function review(D) {
    const due = ST.dueReviews(S.deck, env.localDate()), byKey = new Map(D.check.map(x => [x.key, x]));
    const list = due.map(it => ({ it, x: byKey.get(it.key) })).filter(q => q.x);
    if (!list.length) return go('structure');
    env.course({
      name: T.review, track: T.name, close: 'structure', steps: list.map((q, i) => checkStep(q.x, i, list.length)),
      onFinish: score => {
        let right = 0;
        list.forEach((q, i) => { const s = score.by[i]; if (!s) return; if (s.f) right++; env.grade(q.it, !!s.f); });
        env.addXP(right * 6, 'structure'); env.saveMeta();
        env.resultScreen(T.review, 'structure', `${right} of ${list.length} solved`, `<p>${esc(right === list.length ? T.allRight : T.missedAdded)}</p>`, `<button type="button" id="back">${esc(T.back)}</button>`);
        $('#back').onclick = () => go('structure');
      },
    });
  }

  // #structure, #structure-d1 … -d7, #structure-review
  async function route(arg) {
    if (!arg) { home(); return; }
    view.innerHTML = `${topbar(T.title, { sub: T.name, close: 'structure' })}`;
    const hash = location.hash;
    let D; try { D = await load(); await env.ready(); } catch (e) { if (location.hash === hash) view.innerHTML = `${topbar(T.title, { sub: T.name, close: 'structure' })}<p class="soft">${esc(T.load)}</p>`; return; }
    if (location.hash !== hash) return;
    ended = false;
    if (arg === 'review') { env.paceStart('structrev', ST.dueReviews(S.deck, env.localDate()).length); return review(D); }
    const day = +arg.slice(1);
    if (day >= 1 && day <= ST.DAYS) { env.paceStart('struct', 1); env.paceCount(() => (ended ? 1 : 0)); }   // a day left halfway counts its time only
    if (day === 1) return day1(D);
    if (day === 2 || day === 3) return games(D, day);
    if (day === 4) return day4(D);
    if (day === 5 || day === 6) return play(D, day);
    if (day === 7) return day7(D);
    home();
  }
  return { route };
}
