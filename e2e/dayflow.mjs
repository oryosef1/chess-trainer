// The day's flow, tapped as a player taps it, on the shipped games (no backup needed):
//   next    "Next in plan" several times in a row: each opens the next item in a history entry of its own, never a finished one again;
//           the history does not grow, and the browser's Back goes to Today
//   first   "Learn first" holds: Next in plan opens the next learning item, also after a reload, until he takes the main button
//   count   the drills that ask a missed one again: "1 / 10" to "10 / 10", then "Again: 1 of 4"
//   reload  a reload in the middle of a plan step: the same question, and its end still says "Next in plan"; a rook ending keeps its moves;
//           inside the plan His threats asks 6, started by himself 10
//   ends    (Hebrew) the end screen of an endgame lesson has no English left
//   hold    "Holding the draw", played with drawing moves only: it ends once the draw is shown, before the twelfth move
//   CT_E2E=dayflow node e2e/run.mjs   (CT_ONLY=phone-en,computer-en,phone-he picks variants; CT_FLOW=next,first,count,reload,ends,hold picks parts)
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot } from './helpers.mjs';
import { Chess } from '../lib/chess.js';
import { kpk } from '../js/kpk.js';

// the defender's first move that keeps the draw (from the exact table, js/kpk.js)
const drawing = fen => {
  const c = new Chess(fen);
  const m = c.moves({ verbose: true }).find(m => { c.move(m); const r = kpk(c.fen()); c.undo(); return r !== 'win'; });
  return m && m.from + m.to;
};

const sleep = (page, ms) => page.waitForTimeout(ms);
const where = page => page.evaluate(() => ({ hash: location.hash, len: history.length, own: history.state?.s || null, session: !!document.querySelector('#view .topbar'), today: !!document.querySelector('#view .t2[data-page=today]'), cnt: document.querySelector('.topbar .cnt')?.textContent || '' }));
const move = (page, uci) => page.evaluate(([f, t]) => {
  const tb = window.__tb, m = tb.chess.moves({ verbose: true }).find(x => x.from === f && x.to === t);
  if (m && m.promotion) { const mv = tb.chess.move({ from: f, to: t, promotion: 'q' }); tb.onMove(mv.lan, mv.san, mv); return true; }
  return tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t });
}, [uci.slice(0, 2), uci.slice(2, 4)]);

// a lesson, answered until its end screen
async function lesson(page) {
  for (let k = 0; k < 60; k++) {
    if (await page.$('#plannext')) return true;
    if (await page.$('#qopts')) {
      const n = await page.$$eval('#qopts button', b => b.length);
      for (let j = 0; j < n; j++) { if (await page.$eval('#cnext', b => !b.disabled)) break; await page.click(`#qopts button >> nth=${j}`); await sleep(page, 200); }
    } else if (await page.$('#chint')) {
      const u = await page.evaluate(async () => { const { Chess } = await import('/lib/chess.js'), st = window.__ct.step, m = new Chess(st.fen).move(st.accept[0]); return m.from + m.to; });
      await move(page, u); await sleep(page, 900);
    }
    await page.click('#cnext'); await sleep(page, 400);
  }
  return false;
}
// an opening line, a quiz or a card session, played until its end screen
async function line(page) {
  for (let k = 0; k < 160; k++) {
    if (await page.$('#plannext')) return true;
    const s = await page.evaluate(async () => {
      const ct = window.__ct, L = document.querySelector('#phase') ? ct.line : ct.run && { k: ct.run.k, moves: ct.run.moves }, tb = window.__tb;
      let uci = null;
      if (L && tb && tb.inputOn && !document.querySelector('#view [data-k]')) {
        const { Chess } = await import('/lib/chess.js'), c = new Chess(); for (let i = 0; i < L.k(); i++) c.move(L.moves[i]);
        if (c.fen().split(' ')[0] === tb.chess.fen().split(' ')[0] && L.moves[L.k()]) { const m = c.move(L.moves[L.k()]); uci = m.from + m.to; }
      }
      document.querySelectorAll('#view [data-drv]').forEach(b => delete b.dataset.drv);
      const btn = [...document.querySelectorAll('#view button')].filter(b => !b.disabled && b.offsetParent !== null && !b.closest('.topbar, .bnav, #bnav, .linemoves, .board'))
        .map((b, i) => { b.dataset.drv = i; return { i, id: b.id, opt: !b.closest('.actions, #act'), cls: b.className }; });
      return { uci, btn };
    });
    if (s.uci) { await move(page, s.uci); await sleep(page, 700); continue; }
    const fwd = s.btn.find(b => !b.opt && !/\balt\b/.test(b.cls) && b.id), opt = s.btn.filter(b => b.opt && !/wrong/.test(b.cls));
    if (fwd) await page.click('#view #' + fwd.id);
    else if (opt.length) await page.click(`#view [data-drv="${opt[k % opt.length].i}"]`);
    await sleep(page, 600);
  }
  return false;
}
// one answer of a drill, mostly a wrong one (it is safe, no threat, nothing there, a count); -> the counter it was given under
const answer = page => page.evaluate(() => {
  const c = document.querySelector('.topbar .cnt')?.textContent || '';
  for (const sel of ['#nx', '#nx2', '#safe', '#nothr', '#nothing', '#view button[data-n]', '#stop', '#take', '#srnext', '#next']) {
    const e = document.querySelector(sel); if (e && e.offsetParent && !e.disabled) { e.click(); return { c, did: true }; }
  }
  const tb = window.__tb, ms = tb?.chess?.moves({ verbose: true }) || [], m = ms.find(x => x.captured) || ms[0];
  if (m && tb.inputOn) { tb.handle({ type: 'validateMoveInput', squareFrom: m.from, squareTo: m.to }); return { c, did: true }; }
  return { c, did: false };
});

export async function dayflow({ url, browser }) {
  const failures = [];
  const dir = mkdtempSync(join(tmpdir(), 'ct-dayflow-'));
  const parts = process.env.CT_FLOW ? process.env.CT_FLOW.split(',') : ['next', 'first', 'count', 'reload', 'ends', 'hold'];
  for (const [phone, lang] of [[true, 'en'], [false, 'en'], [true, 'he']]) {
    const name = `${phone ? 'phone' : 'computer'}-${lang}`;
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(name)) continue;
    const check = (cond, msg) => { if (!cond) failures.push(`dayflow ${name}: ${msg}`); return !!cond; };
    let page, close, errs;
    const fresh = async () => {
      ({ page, close } = await launch({ phone, lang, baseURL: url, browser }));
      errs = errors(page);
      await page.addLocatorHandler(page.locator('#ru-x'), x => x.click()); // a new rank's card is not what is tested here
      await openApp(page, 'today', { wait: 1500 });
    };
    const done = async () => { for (const e of errs.list) failures.push(`dayflow ${name}: ${e}`); await close(); };
    const part = async (id, fn) => {
      if (!parts.includes(id)) return;
      await fresh();
      try { await fn(); } catch (e) { failures.push(`dayflow ${name}: ${id}: ${e.message.split('\n')[0]} ${JSON.stringify(await where(page).catch(() => null))}`); await shot(page, `dayflow-failed-${id}-${name}`).catch(() => {}); }
      await done();
    };

    if (lang === 'en') await part('next', async () => {
      // every block but Openings done, the games reviewed, no card due: what the plan has left are opening lines
      await page.evaluate(() => {
        const S = __ct.S; for (const g of S.games.slice(0, 40)) S.reviews[g.id] = { done: true };
        for (const k of Object.keys(S.cards)) for (const c of Object.values(S.cards[k])) { c.due = '2031-01-01'; if (c.dueAt) c.dueAt = 4e12; }
        __ct.daily().blockSecs = { games: 99999, calc: 99999, tactics: 99999, endgames: 99999, lesson: 99999, mustdo: 99999 };
        __ct.todayAgain();
      });
      await page.waitForSelector('#view .t2[data-page=today] #daygo', { timeout: 60000 }); await sleep(page, 800);
      // the first item: the lesson "His threats", opened from Today
      await page.evaluate(() => { __ct.S.fromPlan = true; location.hash = 'lesson-histhreats'; }); await sleep(page, 1500);
      const start = await where(page);
      if (!check(await lesson(page), 'the lesson ends with Next in plan')) return;
      const seen = [start.own];
      // the opening lines follow, one after another, until the plan's next item is the game. How many depends on which lines are due that
      // day (the step ends by its answers, its minutes, or when nothing is left; eight short lines were seen), so only a wide limit is set
      let at = start, n = 0;
      while (at.hash !== '#dayplay' && n < 16) {
        n++; await page.click('#plannext'); await sleep(page, 2500);
        at = await where(page);
        check(at.hash !== '#lesson-histhreats', `Next in plan ${n}: not the finished lesson again ${JSON.stringify(at)}`);
        check(at.len === start.len, `Next in plan ${n}: the history does not grow (${start.len} then ${at.len})`);
        if (at.hash === '#dayplay') break;
        check(at.session && at.own && !seen.includes(at.own), `Next in plan ${n}: a session in a history entry of its own ${JSON.stringify(at)}`);
        seen.push(at.own);
        if (!check(await line(page), `item ${n}: the line ends with Next in plan ${JSON.stringify(await where(page))}`)) return;
      }
      check(n >= 3 && at.hash === '#dayplay', `at least two lines after the lesson, then the game (${n} times Next in plan) ${JSON.stringify(at)}`);
      await page.goBack(); await sleep(page, 1500);
      const back = await where(page);
      check(back.today && !back.session && back.hash === '#today', `Back from a plan session goes to Today ${JSON.stringify(back)}`);
    });

    if (lang === 'en') await part('first', async () => {
      // Learn 1 done and the structure of the week seen, so "Play your game" is next and Learn 2 (endgames) waits behind "Learn first"
      await page.evaluate(() => {
        const S = __ct.S, d = __ct.daily(); d.blockSecs = { games: 99999, calc: 99999, tactics: 99999, openings: 99999 };
        for (const g of S.games.slice(0, 40)) S.reviews[g.id] = { done: true };
        const n = new Date(), today = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
        S.meta.struct = { ...(S.meta.struct || {}), carlsbad: { last: today }, iqp: { last: today } }; S.meta.placeDone = true; S.meta.focus = undefined;
        __ct.todayAgain();
      });
      await page.waitForSelector('#view .t2[data-page=today] #daylater', { timeout: 60000 }); await sleep(page, 800);
      const finish = async what => {
        for (let k = 0; k < 8 && !(await page.$('#plannext')); k++) { if (!(await page.$('#exit'))) break; await page.click('#exit'); await sleep(page, 1500); }
        return check(await page.$('#plannext'), `${what} ends with Next in plan ${JSON.stringify(await where(page))}`);
      };
      const learning = async what => { const at = await where(page); check(at.session && at.hash !== '#dayplay' && !!(await page.$('#exit')), `${what}: the next learning item ${JSON.stringify(at)}`); };
      await page.click('#daylater'); await sleep(page, 2500);
      if (!await finish('the first learning item')) return;
      await page.click('#plannext'); await sleep(page, 2500);
      await learning('Next in plan after Learn first');
      // a reload keeps it: the saved progress put into a new page, then the step "Next in plan" takes
      const data = await page.evaluate(() => ({ meta: __ct.S.meta, games: [], reviews: __ct.S.reviews, deck: __ct.S.deck }));
      const file = join(dir, `${name}.json`); writeFileSync(file, JSON.stringify(data));
      const nextInPlan = async () => {   // the end screen of any session of the plan has this button: the warm-up's way to one, without playing it
        await page.evaluate(() => { __ct.S.autoNext = true; location.hash = 'train'; }); await sleep(page, 500);
        await page.evaluate(() => { location.hash = 'today'; }); await sleep(page, 2500);
      };
      await page.reload(); await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 }); await sleep(page, 1000);
      await loadBackup(page, file); await sleep(page, 2000);
      check((await where(page)).today && !!(await page.$('#daylater')), 'after a reload, Today keeps its two buttons');
      await nextInPlan();
      await learning('after a reload, Next in plan');
      // the main button: he plays, and "Next in plan" goes to the game again
      await page.evaluate(() => { location.hash = 'train'; }); await sleep(page, 500);
      await page.evaluate(() => { location.hash = 'today'; }); await page.waitForSelector('#view .t2[data-page=today] #daylater', { timeout: 60000 }); await sleep(page, 800);
      await page.click('#daygo'); await sleep(page, 1500);
      check((await where(page)).hash === '#dayplay', 'the main button opens the game');
      await nextInPlan();
      check((await where(page)).hash === '#dayplay', `after the main button, Next in plan goes to the game ${JSON.stringify(await where(page))}`);
    });

    if (lang === 'he') await part('ends', async () => {
      // an endgame lesson, one move in the first position and the rest skipped: the end screen's count and its button to the next lesson
      // (with no move at all nothing is graded and there is no next lesson: e2e/credit.mjs)
      await page.evaluate(() => { location.hash = 'eg-opposition'; }); await sleep(page, 1200);
      await page.click('#view #start'); await sleep(page, 1200);
      await page.waitForFunction(() => window.__tb?.inputOn, null, { timeout: 60000 });
      await page.evaluate(() => { const tb = window.__tb, m = tb.chess.move(tb.chess.moves({ verbose: true })[0].lan); tb.onMove(m.lan, m.san, m); }); await sleep(page, 1500);
      for (let k = 0; k < 8 && !(await page.$('#view #back')); k++) { await page.click('#view #exit'); await sleep(page, 1200); }
      await page.waitForSelector('#view #nxl', { timeout: 20000 }); await sleep(page, 600);
      const text = await page.evaluate(() => document.querySelector('#view').innerText);
      check(!/[A-Za-z]{3}/.test(text), `no English on the end of an endgame lesson: ${text.replace(/\n+/g, ' | ')}`);
      await shot(page, `dayflow-egend-${name}`);
    });

    if (lang === 'en') await part('reload', async () => {
      const counter = async () => (await where(page)).cnt;
      const goTo = async (h, fromPlan) => { await page.evaluate(([h, p]) => { location.hash = 'train'; setTimeout(() => { window.__ct.S.fromPlan = p; location.hash = h; }, 100); }, [h, fromPlan]); await sleep(page, 1500); };
      const reload = async () => {
        await page.reload(); await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 }); await sleep(page, 2500);
      };
      const toEnd = async () => { for (let k = 0; k < 250 && !(await page.$('#view #again')); k++) { const s = await answer(page); await sleep(page, s.did ? 450 : 900); } return !!(await page.$('#view #again')); };

      // a drill of the plan: two answered, a reload, the third question is still the third, and the end goes on with the plan
      for (const route of ['thrdrill-fz', 'bcdrill-new', 'swapdrill-new']) {
        await goTo(route, true);
        await page.waitForSelector('.topbar .cnt', { timeout: 30000 }); await sleep(page, 800);
        const first = await counter();
        if (route === 'thrdrill-fz') check(first === '1 / 6', `inside the plan His threats asks 6 positions (${first})`);
        for (let k = 0; k < 60 && !/^3 /.test(await counter()); k++) { const s = await answer(page); await sleep(page, s.did ? 450 : 900); }
        const before = await counter(); await sleep(page, 800);
        const fen = await page.evaluate(() => window.__tb.fen());
        await reload();
        await page.waitForSelector('.topbar .cnt', { timeout: 30000 }); await sleep(page, 800);
        check(/^3 /.test(before) && await counter() === before && await page.evaluate(() => window.__tb.fen()) === fen, `${route}: a reload comes back to the same question (${before} then ${await counter()})`);
        if (!check(await toEnd(), `${route}: the session ends`)) continue;
        check(!!(await page.$('#view #plannext')), `${route}: after a reload its end still says Next in plan`);
      }
      await goTo('thrdrill-fz', false);
      await page.waitForSelector('.topbar .cnt', { timeout: 30000 }); await sleep(page, 800);
      check(await counter() === '1 / 10', `started by himself His threats asks 10 (${await counter()})`);

      // a lesson: no place of its own to keep the plan's mark, so the mark itself is what a reload has to keep
      await goTo('lesson-histhreats', true); await reload();
      check(await page.evaluate(() => window.__ct.S.fromPlan === true), 'a lesson of the plan is still inside the plan after a reload');
      // what he opens himself is not the plan's, before and after a reload
      await goTo('lesson-bcheck', false); await reload();
      check(await page.evaluate(() => !window.__ct.S.fromPlan), 'a lesson he opened himself is not in the plan after a reload');

      // a rook ending: his moves and the answers to them stay
      await goTo('rookend', false); await page.click('#view #go');
      const on = () => page.waitForFunction(() => window.__tb && window.__tb.inputOn, null, { timeout: 120000 });
      await on(); await sleep(page, 800);
      const f0 = await page.evaluate(() => window.__tb.fen());
      const best = await page.evaluate(async f => { const E = await import('/js/engine.js'); const r = await E.search(f, { nodes: 150000, multipv: 1 }); return r.l[0].pv[0]; }, f0);
      await move(page, best);
      await page.waitForFunction(f => window.__tb.inputOn && window.__tb.fen().split(' ')[1] === f.split(' ')[1] && window.__tb.fen() !== f, f0, { timeout: 120000 }); await sleep(page, 800);
      const f2 = await page.evaluate(() => window.__tb.fen());
      await reload();
      check(await page.evaluate(() => window.__tb.fen()) === f2, `a reload keeps the rook ending where it was (${f2} then ${await page.evaluate(() => window.__tb.fen())}, start ${f0})`);
    });

    await part('hold', async () => {
      await page.evaluate(() => { location.hash = 'eg-hold'; }); await sleep(page, 1200);
      await page.click('#view #start');
      const over = /^(Held\.|Draw!|You held|This is now lost|He checkmated|החזקת|תיקו!|עכשיו)/;
      let mine = 0, said = '';
      for (; mine < 14; mine++) {
        await page.waitForFunction(re => document.body.dataset.poReady === '1' || new RegExp(re).test(document.querySelector('#msg')?.textContent || ''), over.source, { timeout: 150000 });
        said = await page.evaluate(() => document.querySelector('#msg')?.textContent || '');
        if (over.test(said)) break;
        const u = drawing(await page.evaluate(() => window.__tb.fen()));
        if (!u) break;
        await move(page, u); await sleep(page, 500);
      }
      const want = lang === 'he' ? /^(החזקת מעמד\. \D*4|תיקו! אותה עמדה)/ : /^(Held\. 4 times|Draw! The same position)/;
      check(mine < 12 && want.test(said), `Holding the draw ends once the draw is shown (${mine} moves): ${said}`);
      await shot(page, `dayflow-hold-${name}`);
    });

    await part('count', async () => {
      for (const route of ['bcdrill-new', 'thrdrill-new', 'swapdrill-new', 'pundrill-new']) {
        await page.evaluate(h => { location.hash = 'train'; location.hash = h; }, route);
        await page.waitForSelector('.topbar .cnt', { timeout: 30000 }); await sleep(page, 800);
        const said = [];
        for (let k = 0; k < 250 && !(await page.$('#view #again')); k++) {
          const s = await answer(page);
          if (s.c && s.c !== said[said.length - 1]) {
            said.push(s.c);
            if (/^(Again|שוב)/.test(s.c) && said.filter(x => /^(Again|שוב)/.test(x)).length === 1) {
              check((await noHorizontalScroll(page)).ok, `${route}: no sideways scroll at "${s.c}"`);
              await shot(page, `dayflow-again-${route}-${name}`);
            }
          }
          await sleep(page, s.did ? 450 : 900);
        }
        const first = said.filter(x => /^\d+ \/ \d+$/.test(x)), rest = said.slice(first.length);
        const total = first.length, again = lang === 'he' ? /^שוב: (\d+) מתוך (\d+)$/ : /^Again: (\d+) of (\d+)$/;
        check(total > 1 && first.every((x, i) => x === `${i + 1} / ${total}`), `${route}: the first round counts to its own end ${said.join(' | ')}`);
        const m = rest.map(x => x.match(again));
        check(rest.length > 0 && m.every((x, i) => x && +x[1] === i + 1 && +x[2] === rest.length), `${route}: then the repeats, counted by themselves ${said.join(' | ')}`);
      }
    });
  }
  for (const f of failures) console.log('FAIL ' + f);
  console.log(failures.length ? `${failures.length} failures` : 'dayflow: all good');
  return failures.length;
}
