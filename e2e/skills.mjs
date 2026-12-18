// Skill ratings and insights (docs/specs/2026-12-18-skills.md, e2e tests 9 to 13), on Or's backup (CT_BACKUP) with the clock at Tuesday Dec 15 2026
// 13:00. The new Me (one truth) has no "Mistakes you repeat" or "Blunders a game, by week" cards any more (they moved to Details), so the skills card
// goes on Me between Your focus and This week, compact, and every row lives on its Details page #me-skills:
//  9. Me: the card in its place, its summary; #me-skills: 9 rows in the fixed order with words and no numbers, Converting as a rate, one insight and
//     the one sentence; a row opens #skill-<id> with the chart, the record, the games (a row opens the review at its stored ply), what moves it
//     (no drill-rating number) and Train it now; Back returns to the Skills page, and from it to Me.
// 10. Me's height at 390 px: at most the baseline measured on the integration branch (42b8c23) before the card, plus the compact card (it adds one
//     card where the spec's replaced two), and within one truth's 2.2 phone screens.
// 11. With a fixture pick (the dev hook sets S.meta.skillWeek): Today shows "Skill of the week" first in its block without the Must tag; the
//     Rated games row waits for nothing new; finishing its session marks it done.
// 12. The phone's first pass: CPU 4x slower at 390 px, the facts cleared: every game gets its facts with no main-thread long task over 200 ms,
//     and the card fills.
// 13. Phone and computer, English and Hebrew: no console errors, no horizontal scroll, no English in Hebrew; reduced motion: no slide-in.
// Shots in e2e/shots/: skills-me-phone, skills-me-phone-he, skills-page-phone(-he), skills-detail-phone(-he), skills-computer(-he), skills-today-phone.
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json CT_E2E=skills node e2e/run.mjs   (CT_ONLY=phone-en,computer-he picks variants)
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames, SHOTS, openBlock, startBlock } from './helpers.mjs';

// Me's scroll height at 390 px on the integration branch before this lane (Or's backup, the clock at Dec 15 13:00): 1715 px in English, 1697 in Hebrew
export const ME_H_PHONE = { en: 1715, he: 1697 };
const CARD_MAX = 130; // the compact card (its margin apart)
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ORDER = ['all', 'openings', 'tactics', 'threats', 'calculation', 'positional', 'endgames', 'converting', 'time'];

export async function skills({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('skills: CT_BACKUP not set or not found, skipped'); return 0; }
  const data = JSON.parse(readFileSync(backup, 'utf8')), ign = [...opponentNames(), ...data.games.map(g => String(g.opp).toLowerCase()), 'chess.com'];
  let fails = 0;
  const check = (dev, name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${dev}: ${name}${ok || !extra ? '' : '  <= ' + String(extra).slice(0, 300)}`); if (!ok) fails++; return ok; };
  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const dev = `${phone ? 'phone' : 'computer'}-${lang}`, en = lang === 'en', sfx = (phone ? 'phone' : 'computer') + (en ? '' : '-he');
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(dev)) continue;
    console.log(`\n-- skills: ${dev} --`);
    const { page, ctx, close } = await launch({ phone, lang, baseURL: url, browser });
    const errs = errors(page);
    const go = async (h, ms = 1300) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(ms); };
    const english = async what => { if (en) return; const t = await visibleEnglish(page, ign, '#view'); check(dev, `no English on ${what}`, t.length === 0, t.slice(0, 4).join(' | ')); };
    const noScroll = async what => { const r = await noHorizontalScroll(page); check(dev, `no horizontal scroll on ${what}`, r.ok, `${r.scrollWidth}>${r.clientWidth}`); };
    try {
      await page.clock.setFixedTime(new Date(2026, 11, 15, 13, 0, 0));
      await page.emulateMedia({ reducedMotion: 'reduce' });
      // 13: under reduced motion, with the animations on (?motion), no page slides in
      await openApp(page, 'today', { motion: dev === 'phone-en' }); await loadBackup(page, backup);
      if (await page.$('#roast')) { await page.click('#rx'); await sleep(500); }
      await page.waitForFunction(() => !__ct.SKQ.running && !__ct.SKQ.q.length && __ct.S.meta.skillWeek, null, { timeout: 180000 });
      const D = await page.evaluate(() => { const R = __ct.skillData(); return { n: R.n, total: R.total, read: R.read, recheck: R.recheck, rows: Object.fromEntries(Object.entries(R.rows).map(([k, r]) => [k, { word: r.word, n: r.n }])), conv: { won: R.conv.won, n: R.conv.n }, week: __ct.S.meta.skillWeek }; });
      check(dev, `every game has its facts (${D.read} of ${D.total}), the week is computed (pick ${D.week.pick}, insights ${D.week.insights.map(x => x.key)})`, D.read === D.total && D.total >= 220 && D.week.week === '2026-12-13', JSON.stringify(D).slice(0, 300));
      // 9. Me: the card between Your focus and This week
      await go('me', 1800);
      const me = await page.evaluate(() => { const c = document.querySelector('#me-skill'); return { h: document.documentElement.scrollHeight, vh: innerHeight, ids: [...document.querySelectorAll('#mepage > section')].map(x => x.id), card: c && Math.round(c.getBoundingClientRect().height), txt: c ? c.innerText : '', href: c && c.querySelector('a.item')?.getAttribute('href') }; });
      check(dev, 'Me: the skills card between Your focus and This week', me.ids.join() === 'me-top,me-focus,me-skill,me-week,me-details', me.ids.join());
      check(dev, `Me: the card is compact (${me.card}px) and opens the Skills page`, me.card <= CARD_MAX && me.href === '#me-skills', JSON.stringify(me));
      if (en) check(dev, 'Me: the card says every skill is at his level, with the re-check count', /Every skill at your level/.test(me.txt) && /Re-checking 2 games|Converting: won/.test(me.txt), me.txt);
      if (phone) {
        // 10. Me's height
        const base = ME_H_PHONE[lang];
        check(dev, `Me's height ${me.h}px: at most the baseline ${base} + the card (${me.card} + 22), and within 2.2 screens (${Math.round(2.2 * me.vh)})`, me.h <= base + me.card + 22 && me.h <= 2.2 * me.vh, me.h);
        await page.evaluate(() => document.querySelector('#me-skill').scrollIntoView({ block: 'center' })); await sleep(300);
        await shot(page, `skills-me-${sfx}`); await page.evaluate(() => scrollTo(0, 0));
      }
      await noScroll('Me'); await english('Me');
      // the Skills page
      await page.click('#me-skill a.item'); await sleep(1300);
      const pg = await page.evaluate(() => ({ hash: location.hash, rows: [...document.querySelectorAll('#skills-all a.skrow')].map(a => ({ id: a.dataset.sk, word: a.dataset.word, txt: a.innerText.replace(/\s+/g, ' ').trim(), w: (a.querySelector('.skw')?.innerText || '').trim(), conv: (a.querySelector('.skconv')?.innerText || '').trim(), href: a.getAttribute('href') })), ins: document.querySelectorAll('#skills-ins .skins').length, all: !!document.querySelector('#skills-ins details'), relate: document.querySelector('#skills-relate')?.innerText || '', legend: [...document.querySelectorAll('.sklegend span')].map(s => Math.round(s.getBoundingClientRect().left)) }));
      check(dev, 'the Skills page: 9 rows in the fixed order, each opens its detail', pg.hash === '#me-skills' && pg.rows.map(r => r.id).join() === ORDER.join() && pg.rows.every(r => r.href === '#skill-' + r.id), JSON.stringify(pg.rows.map(r => r.id)));
      check(dev, 'the rows: words and no numbers; Converting is a rate', pg.rows.filter(r => r.id !== 'converting').every(r => !/\d/.test(r.txt) && r.word) && /\d+\D+\d+/.test(pg.rows.find(r => r.id === 'converting').txt), JSON.stringify(pg.rows.map(r => r.txt)));
      if (en) check(dev, 'the words: every row "Your level" (Or\'s save), Converting "won 79 of 99"', pg.rows.filter(r => r.id !== 'converting').every(r => r.w === 'Your level') && pg.rows.find(r => r.id === 'converting').conv === 'won 79 of 99', JSON.stringify(pg.rows.map(r => [r.w, r.conv])));
      check(dev, 'one insight and the one sentence', pg.ins === 1 && pg.relate.length > 60, JSON.stringify([pg.ins, pg.relate]));
      check(dev, 'the legend reads below, your level, above from left to right in both languages', pg.legend.length === 3 && pg.legend[0] < pg.legend[1] && pg.legend[1] < pg.legend[2], JSON.stringify(pg.legend));
      await noScroll('the Skills page'); await english('the Skills page');
      if (phone) await page.screenshot({ path: join(SHOTS, `skills-page-${sfx}.png`), fullPage: true });
      else await shot(page, `skills-${sfx}`);
      // a skill's detail: Time use (the lowest row)
      await page.click('#skills-all a[data-sk="time"]'); await sleep(1300);
      const dt = await page.evaluate(() => ({ hash: location.hash, chart: !!document.querySelector('#skill-chart .skchart'), rec: document.querySelector('#skill-how .skrec')?.innerText || '', games: [...document.querySelectorAll('#skill-games a.item')].map(a => ({ href: a.getAttribute('href'), ply: a.dataset.ply })), moves: document.querySelector('#skill-moves')?.innerText || '', train: !!document.querySelector('#sktrain'), head: document.querySelector('#skill-head')?.innerText || '' }));
      check(dev, 'the detail: the chart, the record, the games, what moves it, Train it now', dt.hash === '#skill-time' && dt.chart && /\d/.test(dt.rec) && dt.games.length > 0 && dt.train && dt.moves.length > 20, JSON.stringify(dt).slice(0, 300));
      if (en) check(dev, 'the detail: "74 below your level, ±49", "plays like 1636", the window', /74 below your level, ±49/.test(dt.head) && /plays like 1636/.test(dt.head) && /Last 4 weeks: 52 games/.test(dt.head), dt.head);
      check(dev, 'what moves it shows no drill-rating number', !/\b[12]\d{3}\b/.test(dt.moves), dt.moves);
      await noScroll('the detail'); await english('the detail');
      if (phone) await page.screenshot({ path: join(SHOTS, `skills-detail-${sfx}.png`), fullPage: true });
      else if (en) await shot(page, 'skills-detail-computer');
      // 13: no slide-in under reduced motion
      if (dev === 'phone-en') {
        const anim = await page.evaluate(async () => { location.hash = 'me-skills'; await new Promise(r => setTimeout(r, 60)); const a = document.getAnimations().filter(x => x.effect && x.effect.target && document.querySelector('#view').contains(x.effect.target)).length; history.back(); await new Promise(r => setTimeout(r, 600)); return a; });
        check(dev, 'reduced motion: no slide-in', anim === 0, anim);
      }
      // Back returns to the Skills page, then to Me
      await page.click('#view .topbar .x'); await sleep(1000);
      const b1 = await page.evaluate(() => location.hash);
      await page.click('#view .topbar .x'); await sleep(1000);
      const b2 = await page.evaluate(() => location.hash);
      check(dev, 'Back: the Skills page, then Me', b1 === '#me-skills' && b2 === '#me', JSON.stringify([b1, b2]));
      // a games row opens the review at its stored ply
      await go('skill-time'); const row = dt.games[0];
      await page.click(`#skill-games a.item[href="${row.href}"]`); await sleep(2500);
      const rv = await page.evaluate(async r => { const rid = r.href.split('-')[1], ply = +r.ply, g = __ct.S.byRid[rid], { fensOf } = await import('./js/core.js'), f = fensOf(g); return { hash: location.hash, fen: window.__tb && window.__tb.fen(), want: [f[ply], f[ply + 1]] }; }, row);
      check(dev, 'a games row opens the review at its stored ply', rv.hash === row.href && /-\d+$/.test(rv.hash) && rv.want.includes(rv.fen), JSON.stringify(rv));
      // Converting's detail: its rate, the thrown wins
      await go('skill-converting');
      const cv = await page.evaluate(() => ({ head: document.querySelector('#skill-head')?.innerText || '', games: document.querySelectorAll('#skill-games a.item').length, chart: !!document.querySelector('#skill-chart .skchart') }));
      check(dev, 'Converting: the rate, the thrown wins and its chart', /\d/.test(cv.head) && cv.games > 0 && cv.chart, JSON.stringify(cv));
      if (en) check(dev, 'Converting: "Won 79 of 99 winning games (drew 4)"', /Won 79 of 99 winning games \(drew 4\)/.test(cv.head), cv.head);
      await noScroll('Converting'); await english('Converting');
      // 11. a fixture pick: Positional play (its block, the lesson, has no must-do on this save)
      if (phone) {
        await go('today', 1500);
        const before = await page.evaluate(() => { const r = [...document.querySelectorAll('.plan a.item, .plan button.item')].find(x => x.getAttribute('href') === '#import'); return r ? { t: r.innerText.replace(/\s+/g, ' '), wait: r.classList.contains('wait') } : null; });
        await page.evaluate(() => __ct.skillSetWeek({ week: '2026-12-13', at: new Date(2026, 11, 13).getTime(), pick: 'positional', z: -2.4, prevZ: -1.7, insights: [], fresh: [], zs: {} }));
        await go('me'); await go('today', 1800);
        const td = await page.evaluate(() => {
          const b = document.querySelector('.plan .pblock[data-block="lesson"]'), plan = __ct.lastPlan, e = plan.blocks.find(x => x.id === 'lesson').entries[0];   // (a block's line and its tasks, docs/specs/2026-12-19-today-plan.md)
          const r = [...document.querySelectorAll('.plan a.item, .plan button.item')].find(x => x.getAttribute('href') === '#import');
          return { chips: b ? [...b.querySelectorAll('.sub > span')].map(s => s.className + ':' + s.textContent.trim()) : null, must: b ? !!b.querySelector('.musttag') : null, entry: e, rated: r ? { t: r.innerText.replace(/\s+/g, ' '), wait: r.classList.contains('wait') } : null };
        });
        check(dev, 'Today: "Skill of the week" first in its block, without the Must tag', !!td.chips && /^skc:/.test(td.chips[0]) && (!en || /Skill of the week: Positional play/.test(td.chips[0])) && td.must === false, JSON.stringify(td.chips));
        check(dev, 'the plan: the entry is first, funded, not a must-do', td.entry.id === 'skill' && td.entry.first === true && !td.entry.must && td.entry.planned === 1 && td.entry.kind === 'lesson', JSON.stringify(td.entry));
        check(dev, 'the Rated games row does not wait for it (as it was without a pick)', JSON.stringify(td.rated) === JSON.stringify(before), JSON.stringify([before, td.rated]));
        if (en) { await page.evaluate(() => document.querySelector('.plan [data-blk="lesson"]')?.scrollIntoView({ block: 'center' })); await sleep(300); await shot(page, 'skills-today-phone'); await page.evaluate(() => scrollTo(0, 0)); }
        await openBlock(page, 'lesson'); await english('Today with the skill of the week');
        // its session: started from the block's Start, one item answered, then it is done
        await startBlock(page, 'lesson'); await sleep(2000);
        const ses = await page.evaluate(() => ({ hash: location.hash, run: __ct.S.skillRun }));
        await page.clock.setFixedTime(new Date(2026, 11, 15, 13, 3, 0)); // (the clock is fixed: the session lasts 3 minutes)
        await page.evaluate(() => __ct.paceStop(1)); await sleep(200);
        const done = await page.evaluate(() => ({ done: __ct.daily().skillDone, log: (__ct.S.meta.skillLog || []).slice(-1)[0] }));
        await go('today', 1500);
        const after = await page.evaluate(() => ({ chip: !!document.querySelector('.plan .skc'), entry: __ct.lastPlan.blocks.find(x => x.id === 'lesson').entries.find(e => e.id === 'skill') }));
        check(dev, 'finishing its session marks it done', /^#lesson-/.test(ses.hash) && done.done === 'positional' && done.log && done.log.entryDone === true && !after.chip && (!after.entry || after.entry.planned === 0), JSON.stringify([ses, done, after]));
        await page.evaluate(() => __ct.skillSetWeek(null)); await page.evaluate(() => { __ct.S.meta.daily.skillDone = null; });
      }
      check(dev, 'no console or page errors', errs.list.length === 0, errs.list.slice(0, 3).join(' | '));
      // 12. the phone's first pass, 4x slower, the facts cleared
      if (dev === 'phone-en') {
        await go('me', 1500);
        const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
        await page.evaluate(() => { window.__lt = []; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)); }).observe({ type: 'longtask', buffered: false }); });
        const t0 = Date.now();
        await page.evaluate(() => __ct.skillClear());
        const mid = await page.evaluate(() => new Promise(r => setTimeout(() => r(document.querySelector('#me-skill')?.innerText || ''), 2500)));
        await page.waitForFunction(() => !__ct.SKQ.running && !__ct.SKQ.q.length, null, { timeout: 600000 });
        await sleep(2500);
        const lt = await page.evaluate(() => ({ lt: window.__lt.slice(), read: __ct.skillData().read, total: __ct.skillData().total, dead: __ct.SKQ.dead, card: document.querySelector('#me-skill')?.innerText || '' }));
        // the observer works: an 80 ms task of our own is seen
        const seen = await page.evaluate(async () => { const n = window.__lt.length; setTimeout(() => { const t = performance.now(); while (performance.now() - t < 80); }, 0); await new Promise(r => setTimeout(r, 800)); return window.__lt.slice(n); });
        check(dev, 'the long-task observer sees a long task of 80 ms', seen.some(d => d >= 70), JSON.stringify(seen));
        // a worker that does not answer in time: those games are made in idle slices, the pass ends; an idle worker stops
        const late = await page.evaluate(async () => {
          const Q = __ct.SKQ, F = __ct.skillFacts(), ids = __ct.S.games.slice(0, 2).map(g => g.id); Q.ms = 1; Q.idleMs = 400;
          for (const id of ids) delete F[id];
          for (const g of __ct.S.games.slice(0, 2)) __ct.setSkill(g);
          const t0 = Date.now(); while ((Q.running || Q.q.length) && Date.now() - t0 < 120000) await new Promise(r => setTimeout(r, 100));
          const got = ids.every(id => !!F[id]), running = !!Q.running; await new Promise(r => setTimeout(r, 1200));
          const out = { got, running, worker: !!Q.worker, dead: Q.dead, card: document.querySelector('#me-skill')?.innerText || '' }; Q.ms = 10000; Q.idleMs = 30000; return out;
        });
        check(dev, 'a worker that does not answer in 10 s: the game is made in idle slices, the pass ends, the card leaves "Reading"; an idle worker stops', late.got && !late.running && !late.worker && !late.dead && !/Reading/.test(late.card), JSON.stringify(late));
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
        check(dev, `the first pass at 4x: ${lt.read} of ${lt.total} games in ${Math.round((Date.now() - t0) / 1000)} s in the worker, the card filled; the longest main-thread task ${Math.max(0, ...lt.lt)} ms (${lt.lt.length} over 50)`,
          !lt.dead && lt.read === lt.total && Math.max(0, ...lt.lt) <= 200 && /Every skill at your level/.test(lt.card) && /Reading your games/.test(mid), JSON.stringify({ lt: lt.lt.slice(0, 20), mid, card: lt.card }));
      }
    } catch (e) { check(dev, 'ran to the end', false, e.message.split('\n')[0]); }
    await close();
  }
  return fails;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { chromium } = await import('playwright');
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await skills({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
