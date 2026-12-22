// Navigation feel (Or 2026-12-22: "navigating doesn't feel good").
// 1. No blink: a tap on a tab, into a page or Back never shows the page empty or see-through (it faded in from nothing on every tap).
// 2. Back returns to the place he left in a list (the browser's own restoring raced the app's jump to the top), by the browser's Back and by
//    the header's arrow; Forward too; a page opened by a tap starts at its top; a tab starts at its top.
// 3. A redraw in the background keeps the place.
// Needs CT_BACKUP.   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json CT_E2E=navfeel npm run e2e
import { existsSync } from 'node:fs';
import { launch, openApp, loadBackup, errors } from './helpers.mjs';

export async function navfeel({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('navfeel: skipped (no CT_BACKUP)'); return 0; }
  const fails = [];
  for (const [dev, phone, lang] of [['phone-en', true, 'en'], ['phone-he', true, 'he'], ['computer-en', false, 'en']]) {
    if (process.env.CT_ONLY && process.env.CT_ONLY !== dev) continue;
    console.log(`\n-- ${dev} --`);
    const check = (what, ok, detail = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${ok ? '' : '  <= ' + JSON.stringify(detail).slice(0, 300)}`); if (!ok) fails.push(`${dev} ${what}`); };
    const { page, close } = await launch({ phone, lang, baseURL: url, browser }), errs = errors(page), sleep = ms => page.waitForTimeout(ms);
    try {
      await openApp(page, 'today', { motion: true }); await loadBackup(page, backup);
      if (await page.$('#roast')) { await page.click('#rx'); await sleep(500); }
      const Y = () => page.evaluate(() => Math.round(scrollY)), at = () => page.evaluate(() => location.hash);
      const settle = () => sleep(700);
      // every frame of the 400 ms after `act`: the lowest opacity of what #view holds, whether it was ever empty, the largest sideways offset
      const watch = async (what, act, want) => {
        await page.evaluate(() => {
          const W = window.__nf = { on: true, op: 1, empty: 0, n: 0, dx: 0 }, v = document.getElementById('view');
          (function loop() {
            if (!W.on) return; W.n++;
            if (!v.children.length || v.getBoundingClientRect().height < 40) W.empty++;
            for (const e of v.children) { const c = getComputedStyle(e); if (c.display === 'none') continue; W.op = Math.min(W.op, +c.opacity); W.dx = Math.max(W.dx, Math.abs(c.transform === 'none' ? 0 : new DOMMatrix(c.transform).m41)); }
            requestAnimationFrame(loop);
          })();
        });
        await act(); await sleep(450);
        const w = await page.evaluate(() => { window.__nf.on = false; return window.__nf; });
        check(`${what}: the page is never blank or see-through`, w.n > 5 && w.op === 1 && !w.empty, w);
        check(`${what}: lands on ${want}`, await at() === want, await at());
        return w;
      };
      const tab = n => () => page.click(`.tabs a[href="#${n}"]`);
      for (const n of ['openings', 'games', 'train', 'today']) { const w = await watch(`tab ${n}`, tab(n), '#' + n); check(`tab ${n}: nothing slides`, w.dx === 0, w.dx); }

      // a list left in the middle (a phone: Games is a page of its own; a computer keeps its list beside the game)
      const list = phone ? { page: 'games', more: '#gmore', row: '#glist a[href^="#game-"]' } : { page: 'skills', more: null, row: null };
      if (phone) {
        await tab(list.page)(); await settle();
        await page.evaluate(q => document.querySelector(q)?.click(), list.more); await sleep(300);
        const leave = async (y, viaArrow) => {
          await page.evaluate(v => scrollTo(0, v), y); await sleep(150);
          const y0 = await Y(), href = await page.evaluate(q => [...document.querySelectorAll(q)].find(a => { const r = a.getBoundingClientRect(); return r.top > 150 && r.bottom < innerHeight - 120; })?.getAttribute('href'), list.row);
          await watch('open a game from the middle of the list', () => page.click(`#glist a[href="${href}"]`), href);
          check('a page opened by a tap starts at its top', await Y() === 0, await Y());
          await watch(viaArrow ? 'the header arrow' : "the browser's Back", () => (viaArrow ? page.click('#view .topbar .x') : page.goBack()), '#games');
          await sleep(200);
          check(`Back to the list: the place he left (${y0})`, y0 > 300 && Math.abs(await Y() - y0) <= 2, { y0, y: await Y() });
          return y0;
        };
        for (const [y, arrow] of [[1100, false], [700, true], [1300, false], [900, true], [500, false]]) await leave(y, arrow);
        const y0 = await Y();
        await page.evaluate(() => __ct.routeIdle()); await sleep(300);
        check('a redraw in the background keeps the place', Math.abs(await Y() - y0) <= 2, { y0, y: await Y() });
        await page.click('.tabs a[href="#games"]'); await sleep(300);
        check('the tab he is on takes him to the top', await Y() === 0, await Y());
        await page.evaluate(() => scrollTo(0, 800)); await sleep(150); await tab('today')(); await settle();
        check('another tab starts at its top', await Y() === 0, await Y());
      }
      // deeper and back: Learn, Lessons, a lesson
      await tab('train')(); await settle();
      const w = await watch('Learn to Lessons', () => page.click('#view a[href="#lessons"]'), '#lessons');
      check('going deeper slides a little', w.dx > 0 && w.dx <= 16, w.dx);
      await page.evaluate(() => { for (const d of document.querySelectorAll('#view details:not([open]) > summary')) d.click(); }); await sleep(300);
      await page.evaluate(() => scrollTo(0, 400)); await sleep(150);
      const yl = await Y(), les = await page.evaluate(() => { const a = [...document.querySelectorAll('#view a[href^="#lesson-"]')].find(e => { const r = e.getBoundingClientRect(); return r.height > 0 && r.top > 120 && r.bottom < innerHeight - 120; }); return a && a.getAttribute('href'); });
      if (les) {
        await watch('open a lesson', () => page.click(`#view a[href="${les}"]`), les);
        await watch('Back to Lessons', () => page.goBack(), '#lessons'); await sleep(200);
        check(`Back to Lessons: the place he left (${yl})`, Math.abs(await Y() - yl) <= 2, { yl, y: await Y() });
        await page.goForward(); await settle(); check('Forward opens the lesson again', await at() === les, await at());
      } else check('a lesson to open', false, 'no lesson link in sight');
      check('no page errors', !errs.list.length, errs.list.slice(0, 3));
    } catch (e) { check('the run finishes', false, e.message); } finally { await close(); }
  }
  console.log(fails.length ? `\nnavfeel: ${fails.length} FAILED\n  ` + fails.join('\n  ') : '\nnavfeel: all passed');
  return fails.length;
}
