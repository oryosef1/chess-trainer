// The weekly roast (docs/specs/2026-12-16-weekly-roast.md, acceptance tests 5 and 6) against the real private backup (env CT_BACKUP), the clock fixed to a Sunday.
// It pops up once on the first open of the week and not again; not while a game of that week is queued; tap, swipe and keys go forward and back (mirrored in
// Hebrew); the close button and the phone's Back leave it; the Me page reopens it and lists past weeks; the fix button opens its drill; no English in Hebrew;
// no horizontal scroll; no console errors. Shots: roast-cover, roast-worst, roast-tilt, roast-fix (-phone, -computer; -he for Hebrew).
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json node e2e/roast.mjs      (CT_ONLY=phone-en,computer-he picks variants)
import { chromium } from 'playwright';
import { existsSync, readFileSync } from 'node:fs';
import { launch, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames } from './helpers.mjs';

const SUNDAY = new Date(2026, 11, 13, 10, 0, 0); // the week that just ended is Dec 6 to Dec 12
const WEEK = '#roast-20261206';
const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function roast({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('roast: CT_BACKUP not set or not found, skipped'); return 0; }
  const data = JSON.parse(readFileSync(backup, 'utf8')), oppNames = [...opponentNames(), ...data.games.map(g => String(g.opp).toLowerCase())];
  let fails = 0;
  const check = (dev, name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${dev}: ${name}${ok || !extra ? '' : '  <= ' + String(extra).slice(0, 200)}`); if (!ok) fails++; };

  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const dev = `${phone ? 'phone' : 'computer'}-${lang}`, sfx = (phone ? 'phone' : 'computer') + (lang === 'he' ? '-he' : ''), en = lang === 'en';
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(dev)) continue;
    console.log(`\n-- ${dev} --`);
    const { page, close } = await launch({ phone, lang, baseURL: url, browser });
    const errs = errors(page);
    try {
      await page.clock.setFixedTime(SUNDAY);
      if (!(phone && en)) await page.emulateMedia({ reducedMotion: 'reduce' }); // the numbers count up (phone-en checks that they do)
      await page.goto(`${url}/?dev&roast#today`);
      await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 });
      await sleep(900);
      const roastUp = () => page.evaluate(() => { const r = document.querySelector('#roast[data-card]'); return r ? r.dataset.card : null; });
      const cardOf = () => page.evaluate(() => +(document.querySelector('#roast')?.dataset.idx ?? -1));
      const hash = () => page.evaluate(() => location.hash);
      const noScroll = async what => { if (!phone) return; const s = await noHorizontalScroll(page); check(dev, `no horizontal scroll on ${what}`, s.ok, `${s.scrollWidth}>${s.clientWidth}`); };
      const english = async (what, root) => { if (en) return; const t = await visibleEnglish(page, oppNames, root); check(dev, `no English on ${what}`, t.length === 0, t.slice(0, 3).join(' | ')); };
      const ov = () => page.evaluate(() => { const r = document.querySelector('#roast').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
      const tapAt = async f => { const b = await ov(); await page.mouse.click(b.x + b.w * f, b.y + b.h * 0.55); await sleep(350); };
      const swipe = async dx => page.evaluate(d => {
        const el = document.querySelector('#roast'), mk = (x, type) => new TouchEvent(type, { bubbles: true, cancelable: true, changedTouches: [new Touch({ identifier: 7, target: el, clientX: x, clientY: 300 })] });
        el.dispatchEvent(mk(200, 'touchstart')); el.dispatchEvent(mk(200 + d, 'touchend'));
      }, dx);
      const toCard = async id => { for (let k = 0; k < 14; k++) { if (await page.evaluate(i => document.querySelector('#roast')?.dataset.card === i, id)) return true; await page.keyboard.press(en ? 'ArrowRight' : 'ArrowLeft'); await sleep(250); } return false; };

      // 1. the backup is loaded: the first sync "finished" at once (no database here), so the roast of Dec 6-12 pops up, once
      const input = await page.$('#bkin3 input[type=file]');
      check(dev, 'Today offers the backup file input', !!input);
      let cdp0 = null;
      if (phone && en) { cdp0 = await page.context().newCDPSession(page); await cdp0.send('Emulation.setCPUThrottlingRate', { rate: 4 });
        await page.evaluate(() => { window.__lt = []; const o = new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lt.push(e.entryType === 'mark' ? { mark: e.name } : { d: Math.round(e.duration) }); }); o.observe({ type: 'longtask' }); o.observe({ type: 'mark' }); }); }
      await input.setInputFiles(backup);
      await page.waitForFunction(() => window.__backupLoaded, null, { timeout: 60000 });
      check(dev, 'the roast opens by itself', await page.waitForSelector('#roast[data-card="cover"]', { timeout: 120000 }).then(() => true, () => false));
      check(dev, 'it is the roast of the week that ended: ' + WEEK, (await hash()) === WEEK, await hash());
      await sleep(900);
      if (cdp0) { // the cover's first open (cold) on the phone at the perf harness's 4x CPU throttle: no main-thread task over 80 ms from the roast's start (the import before it is not the roast)
        const lt = await page.evaluate(() => { const at = window.__lt.findIndex(e => e.mark === 'roast-open'); return window.__lt.slice(at + 1).filter(e => e.d).map(e => e.d).slice(1); }); // the tasks after the one that holds the roast's own mark (the end of the backup import, which opens it)
        await cdp0.send('Emulation.setCPUThrottlingRate', { rate: 1 });
        check(dev, `no long task over 80 ms when the roast cover first opens at 4x CPU throttle (longest ${Math.max(0, ...lt)} ms)`, Math.max(0, ...lt) <= 80, JSON.stringify(lt)); }
      const cover = await page.innerText('#rbody');
      check(dev, 'the cover has the week, the games and the line', en ? /Dec 6–Dec 12/i.test(cover) && /games/.test(cover) && /won/.test(cover) : /6.*12/.test(cover), cover.replace(/\n/g, ' | '));
      const bars = await page.evaluate(() => document.querySelectorAll('#roast .rbars i').length);
      check(dev, 'a progress bar per card (8 to 10)', bars >= 8 && bars <= 10, bars);
      check(dev, 'the tabs are hidden', await page.evaluate(() => getComputedStyle(document.querySelector('.tabs')).display === 'none'));
      if (phone && en) { // the numbers count up once, then show their final value
        await sleep(1200);
        check(dev, 'the numbers reach their value', await page.evaluate(() => [...document.querySelectorAll('#roast .rnum')].every(e => e.textContent === e.dataset.to)));
      }
      await noScroll('the cover'); await english('the cover'); await shot(page, `roast-cover-${sfx}`);

      // 2. forward and back: tap, swipe and the arrow keys (mirrored in Hebrew)
      const next = en ? 0.93 : 0.07, prev = en ? 0.07 : 0.93;
      await tapAt(next); check(dev, 'a tap on the next side goes forward', (await cardOf()) === 1, await cardOf());
      await tapAt(prev); check(dev, 'a tap on the other side goes back', (await cardOf()) === 0, await cardOf());
      await tapAt(prev); check(dev, 'back on the first card stays', (await cardOf()) === 0);
      await page.keyboard.press(en ? 'ArrowRight' : 'ArrowLeft'); await sleep(300); check(dev, 'the arrow key goes forward', (await cardOf()) === 1);
      await page.keyboard.press(en ? 'ArrowLeft' : 'ArrowRight'); await sleep(300); check(dev, 'the other arrow key goes back', (await cardOf()) === 0);
      if (phone) {
        await swipe(en ? -140 : 140); await sleep(350); check(dev, 'a swipe goes forward', (await cardOf()) === 1, await cardOf());
        await swipe(en ? 140 : -140); await sleep(350); check(dev, 'a swipe the other way goes back', (await cardOf()) === 0, await cardOf());
      }

      // 3. every card: a board where the card has one (with two arrows on the worst move), no English in Hebrew, no scroll
      // on a computer the sticker (the cover's flame) never lies on a card's words, numbers, board or button, and stays on screen
      const seen = [], covered = [];
      for (let k = 0; k < 14; k++) {
        const info = await page.evaluate(() => { const r = document.querySelector('#roast'); return { id: r.dataset.card, idx: +r.dataset.idx, board: !!r.querySelector('#rboard svg'), arrows: r.querySelectorAll('#rboard .arrow').length, text: r.querySelector('#rbody').innerText.replace(/\s+/g, ' ') }; });
        seen.push(info.id);
        await sleep(450);
        if (!phone) covered.push(...await page.evaluate(() => {
          const r = document.querySelector('#roast'), st = r.querySelector('.rstk'); if (!st) return [];
          const A = st.getBoundingClientRect(), out = A.left < 0 || A.right > innerWidth ? [`${r.dataset.card}: the sticker is off screen`] : [];
          for (const e of r.querySelectorAll('.rbody *:not(.rstk)')) {
            const solid = e.matches('button, a, .cm-chessboard');
            if (!solid && (e.children.length || !e.textContent.trim() || e.closest('button, a, .cm-chessboard'))) continue;
            const g = document.createRange(); g.selectNodeContents(e);
            const hit = (solid ? [e.getBoundingClientRect()] : [...g.getClientRects()]).some(B => Math.min(A.right, B.right) - Math.max(A.left, B.left) > 1 && Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top) > 1);
            if (hit) out.push(`${r.dataset.card}: ${e.textContent.trim().slice(0, 30) || e.tagName}`);
          }
          return out;
        }));
        if (['worst', 'fast', 'thrown', 'miss', 'good'].includes(info.id)) check(dev, `${info.id}: a board with its arrows`, info.board && info.arrows >= (info.id === 'good' ? 1 : 1), JSON.stringify(info));
        if (info.id === 'worst') { check(dev, 'worst: the move, its best answer and its facts', info.arrows >= 2 && (en ? /win chance/.test(info.text) : /סיכוי ניצחון/.test(info.text)), info.text); await noScroll('the worst move'); await english('the worst move'); await shot(page, `roast-worst-${sfx}`); }
        if (info.id === 'tilt') { await noScroll('the tilt card'); await english('the tilt card'); await shot(page, `roast-tilt-${sfx}`); }
        if (info.id === 'fix') { await noScroll('the fix'); await english('the fix'); await shot(page, `roast-fix-${sfx}`); break; }
        if (!['worst', 'tilt'].includes(info.id)) { await noScroll('card ' + info.id); await english('card ' + info.id); }
        await page.keyboard.press(en ? 'ArrowRight' : 'ArrowLeft'); await sleep(300);
      }
      check(dev, 'the cards come in order: cover, worst move first, fix last', seen[0] === 'cover' && seen[1] === 'worst' && seen[seen.length - 1] === 'fix', seen.join(','));
      check(dev, 'no card repeats', new Set(seen).size === seen.length, seen.join(','));
      if (!phone) check(dev, 'the sticker covers nothing on any card', !covered.length, covered.join(' | '));
      await tapAt(next); check(dev, 'forward on the last card stays', (await cardOf()) === seen.length - 1);

      // 4. the fix button closes the roast and starts its drill
      const label = await page.innerText('#rfix');
      await page.click('#rfix'); await sleep(1500);
      check(dev, 'the fix button leaves the roast and starts a drill', (await roastUp()) === null && !(await page.evaluate(() => document.body.classList.contains('roasting'))), await hash());
      check(dev, 'a drill is on screen (' + label.slice(0, 30) + ')', await page.evaluate(() => !!document.querySelector('.topbar, .hero, #view .actions')));
      const log = await page.evaluate(() => ({ seen: __ct.S.meta.roastSeen, log: __ct.S.meta.roastLog }));
      check(dev, 'roastSeen and roastLog are kept (opened once, every card seen, fix tapped)', log.seen && log.seen.includes('2026-12-06') && log.log && log.log[0].week === '2026-12-06' && log.log[0].opened === 1 && log.log[0].seen === seen.length && log.log[0].fix === true, JSON.stringify(log));

      // 5. not again in the same page; the Me row and the past weeks
      await page.evaluate(() => { location.hash = 'today'; }); await sleep(900);
      await page.evaluate(() => { __ct.syncKick(); __ct.roastCheck(); }); await sleep(700);
      check(dev, 'it does not pop up again in the same page', (await roastUp()) === null);
      // Changed 2026-12-19 (docs/specs/2026-12-19-one-truth.md D6): the roast row is in Me's This week card, the past weeks are Me › Details › Past weeks
      await page.evaluate(() => { location.hash = 'me'; }); await sleep(1500);
      const top = await page.evaluate(() => document.querySelector('#me-week a[href="#roast"]')?.innerText || '');
      await page.evaluate(() => { location.hash = 'me-weeks'; }); await sleep(1200);
      const me = await page.evaluate(() => ({ card: !!document.querySelector('#roastcard'), past: [...document.querySelectorAll('#roastcard a[href^="#roast-"]')].map(a => ({ h: a.getAttribute('href'), t: a.innerText.replace(/\s+/g, ' ') })) }));
      check(dev, 'the Me page has the Weekly roast row and Past weeks lists the weeks', me.card && !!top && me.past.length >= 2 && me.past.length <= 8, JSON.stringify({ top, ...me }));
      await noScroll('Past weeks'); await english('the past weeks', '#roastcard');
      await page.click(`#roastcard a[href^="#roast-"]:not([href="${WEEK}"])`); await page.waitForSelector('#roast[data-card="cover"]', { timeout: 120000 }); await sleep(600);
      const h1 = await hash();
      check(dev, 'a past week opens from the list', /^#roast-\d{8}$/.test(h1) && h1 !== WEEK, h1);
      // × goes back to where he was (Past weeks), then Me's row opens the latest week
      await page.click('#rx'); await sleep(700);
      check(dev, '× goes back to Past weeks', (await roastUp()) === null && (await hash()) === '#me-weeks', await hash());
      await page.evaluate(() => { location.hash = 'me'; }); await sleep(1200);
      await noScroll('the Me page'); await english('the roast row on the Me page', '#me-week');
      await page.click('#me-week a[href="#roast"]'); await page.waitForSelector('#roast[data-card="cover"]', { timeout: 120000 }); await sleep(500);
      check(dev, 'the row opens the latest week', (await hash()) === '#roast', await hash());
      await page.keyboard.press('Escape'); await sleep(600);
      check(dev, 'Escape closes it', (await roastUp()) === null && (await hash()) === '#me', await hash());
      await page.goto(`${url}/?dev&roast${WEEK}`).catch(() => {}); // a direct link opens the week too (memory mode has lost the data, so it only has to be calm)
      await sleep(1500);
      check(dev, 'no console or page errors', errs.list.length === 0, errs.list.slice(0, 3).join(' | '));
    } catch (e) { check(dev, 'ran to the end', false, e.message.split('\n')[0]); }
    await close();
  }

  // the roast waits while a game of that week is still queued, and the phone's Back leaves it (phone, English)
  if (!process.env.CT_ONLY || process.env.CT_ONLY.split(',').includes('phone-en')) {
    const dev = 'phone-en-queue';
    console.log(`\n-- ${dev} --`);
    const { page, close } = await launch({ phone: true, lang: 'en', baseURL: url, browser });
    const errs = errors(page);
    try {
      await page.clock.setFixedTime(SUNDAY);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(`${url}/?dev#today`);
      await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 });
      await sleep(800);
      await (await page.$('#bkin3 input[type=file]')).setInputFiles(backup);
      await page.waitForFunction(() => window.__backupLoaded, null, { timeout: 60000 }); await sleep(800);
      check(dev, 'without &roast in the address (the browser tests) it never pops up', (await page.evaluate(() => location.hash)) === '#today');
      await page.evaluate(() => { history.replaceState(null, '', '/?dev&roast#today'); const { S } = __ct; S.meta.roastSeen = []; S.queue.push({ id: 'queued-1', pending: true, end: Math.round(new Date(2026, 11, 10, 12, 0).getTime() / 1000), san: [], uci: [], ev: [], opp: 'queued' }); S.roast = { sync: true, popped: false }; __ct.roastCheck(); });
      await sleep(800);
      check(dev, 'not while a game of that week is queued', (await page.evaluate(() => location.hash)) === '#today');
      await page.evaluate(() => { __ct.S.queue.length = 0; __ct.roastCheck(); });
      check(dev, 'after the queue is empty it opens', await page.waitForSelector('#roast[data-card="cover"]', { timeout: 120000 }).then(() => true, () => false));
      await sleep(500);
      await page.goBack(); await sleep(800);
      check(dev, "the phone's Back leaves it", (await page.evaluate(() => !document.querySelector('#roast'))) && (await page.evaluate(() => location.hash)) === '#today', await page.evaluate(() => location.hash));
      check(dev, 'no console or page errors', errs.list.length === 0, errs.list.slice(0, 3).join(' | '));
    } catch (e) { check(dev, 'ran to the end', false, e.message.split('\n')[0]); }
    await close();
  }
  console.log(fails ? `\n${fails} FAILED` : '\nroast: all passed');
  return fails;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await roast({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
