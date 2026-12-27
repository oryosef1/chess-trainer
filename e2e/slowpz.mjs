// Slow puzzles (#slow, docs/specs/2026-12-22-slow-puzzles.md): 5 positions taken slowly. Phone 390x844 and the 3440x1440 monitor, English
// and Hebrew. A new account without games (?dev&fresh): right, wrong then right, hint, shown answer, leaving and coming back, the end, the
// done state. An account with games (the dev player's seed games, or CT_BACKUP): his own positions among the five. Every state is held to
// the plan's rules (e2e/uirules.mjs measure).
//   CT_BACKUP=... CT_E2E=slowpz node e2e/run.mjs   (CT_ONLY=phone-en picks one, CT_SHOTS=dir keeps the screenshots elsewhere)
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch, openApp, loadBackup, errors, SHOTS } from './helpers.mjs';
import { measure } from './uirules.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function slowpz({ url, browser: given } = {}) {
  const browser = given || await chromium.launch(), fails = [], dir = process.env.CT_SHOTS || SHOTS;
  mkdirSync(dir, { recursive: true });
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  for (const [device, lang] of [['phone', 'en'], ['phone', 'he'], ['wide', 'en'], ['wide', 'he']]) {
    const dev = `${device}-${lang}`;
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(dev)) continue;
    for (const who of ['new', 'mine']) {
      const file = who === 'mine' ? backup : null;
      const L = await launch({ phone: device === 'phone', wide: device === 'wide', lang, baseURL: url, browser });
      await L.page.context().route(/^https?:\/\/([^/]*\.)?(chess\.com|lichess\.org|lichess\.ovh)\//, r => r.abort()); // no outside service from a test
      const { page } = L, errs = errors(page);
      const fail = (what, detail) => { fails.push(`${dev} ${who} ${what}: ${detail}`); console.log(`FAIL ${dev} ${who} ${what}: ${detail}`); };
      const check = (ok, what, detail = '') => { if (!ok) fail(what, detail || 'is not so'); };
      let board = null;
      const shot = name => page.screenshot({ path: join(dir, `slowpz-${dev}-${who}-${name}.png`) });
      // a board state: the plan's rules (words, one main and one quiet, sizes, the board in one place, nothing hidden or cut)
      const state = async (name, st, after = true) => {
        await sleep(500);
        const m = await measure(page), max = after ? 25 : 15;
        await shot(name);
        if (m.words > max) fail(st, `${m.words} words (max ${max}): ${m.text}`);
        if (m.main > 1 || m.quiet > 1) fail(st, `${m.main} main and ${m.quiet} quiet buttons`);
        if (m.badSize.length) fail(st, `text size: ${m.badSize.join(', ')}`);
        board ||= m.board;
        if (m.board !== board) fail(st, `the board moved: ${board} -> ${m.board}`);
        if (!m.edges) fail(st, `the board does not touch both edges: ${m.board}`);
        if (m.under.length) fail(st, `under the bottom bar: ${m.under.join(' | ')}`);
        if (m.scroll > 1) fail(st, `the page scrolls ${m.scroll}px`);
        if (m.cut) fail(st, 'the title is cut');
        if (m.english.length) fail(st, `English in Hebrew: ${m.english.join(' | ')}`);
        if (m.clipped.length) fail(st, `a button's words are cut: ${m.clipped.join(' | ')}`);
        if (m.side) fail(st, 'sideways scroll');
      };
      const cnt = () => page.evaluate(() => (document.querySelector('#view .topbar .cnt') || {}).textContent || '');
      const id = () => page.evaluate(() => document.body.dataset.puzzle);
      const ready = () => page.waitForFunction(() => window.__tb && window.__tb.inputOn, null, { timeout: 60000 });
      // position n of 5 is asked: -> its solution
      const asked = async n => {
        await page.waitForFunction(x => document.querySelector('#view .topbar .cnt')?.textContent === x && window.__tb && window.__tb.inputOn && document.querySelector('#hintb'), `${n} / 5`, { timeout: 60000 });
        return page.evaluate(() => window.__ct.slowNow.moves.slice(1));
      };
      const tap = u => u[4]
        ? page.evaluate(([f, t, pr]) => { const tb = window.__tb, m = tb.chess.move({ from: f, to: t, promotion: pr }); tb.onMove(m.lan, m.san, m); }, [u.slice(0, 2), u.slice(2, 4), u[4]])
        : page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t, promotion: 'q' }), [u.slice(0, 2), u.slice(2, 4)]);
      // a legal move that is not the answer: a quiet one when there is one, and never a mate
      const other = not => page.evaluate(not => { const ms = window.__tb.chess.moves({ verbose: true }).filter(m => !not.includes(m.lan) && !m.san.includes('#')); return (ms.find(m => !m.captured && !/\+/.test(m.san)) || ms[0]).lan; }, not);
      const solve = async (sol, from = 0) => { for (let k = from; k < sol.length; k += 2) { await ready(); await tap(sol[k]); await sleep(900); } await page.waitForSelector('#nx', { timeout: 30000 }); };
      const step = async () => { while (await page.$('#shownext')) { await page.click('#shownext'); await sleep(300); } };
      const next = () => page.click('#nx');
      const early = () => page.evaluate(() => !!document.querySelector('#act #nx:not([class])') && !!document.querySelector('#act button.alt') && document.querySelectorAll('#act button').length === 2);
      const acts = () => page.evaluate(() => document.querySelector('#act')?.innerHTML || '');
      const hash = async h => { await page.evaluate(x => { location.hash = x; }, h); await sleep(900); };
      const meta = () => page.evaluate(() => JSON.parse(JSON.stringify({ slow: window.__ct.S.meta.slow, z: Object.keys(window.__ct.S.deck).filter(k => k.startsWith('z-')).length })));
      const results = () => page.evaluate(() => ({
        head: document.querySelector('#view .hero h2')?.textContent || '', text: document.querySelector('#view .hero')?.textContent || '',
        main: [...document.querySelectorAll('#view .actions button')].filter(b => !b.matches('.alt, .ghost')).length, quiet: document.querySelectorAll('#view .actions button.alt').length,
        side: document.documentElement.scrollWidth > innerWidth + 1, under: document.documentElement.scrollHeight > innerHeight + 1 }));
      try {
        if (who === 'new') {
          await page.goto(`${url}/?dev&fresh#today`);
          await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 });
          await sleep(900);
          check(await page.evaluate(() => !window.__ct.S.games.length), 'a new account has no games');
        } else await openApp(page, 'today');
        if (file) await loadBackup(page, file);
        await hash('tr-tactics');
        check(await page.$('#view a.item[href="#slow"]'), 'the row on the Tactics page', 'missing');
        await shot('row');
        // the puzzle file does not come: the page says it with a way on, and the next try works
        if (device === 'phone' && who === 'new') {
          await page.route('**/data/puzzles.json', r => r.abort());
          await page.click('#view a.item[href="#slow"]');
          await page.waitForSelector('#pzretry', { timeout: 30000 }).catch(() => fail('no puzzle file', 'the page stays empty'));
          await shot('nofile');
          const said = await page.evaluate(() => document.querySelector('#pzfail')?.textContent || '');
          check(lang === 'he' ? /[֐-׿]/.test(said) : /Could not load the puzzles/.test(said), 'no puzzle file: the page says it', said);
          await page.unroute('**/data/puzzles.json');
          await page.click('#pzretry');
          await page.waitForSelector('#hintb', { timeout: 60000 }).catch(() => fail('try again', 'no position after it'));
          errs.clear(); // the refused request
        } else await page.click('#view a.item[href="#slow"]');
        const ids = [];
        if (who === 'new') {
          // 1: right
          let sol = await asked(1); ids.push(await id());
          const task = await page.evaluate(() => document.querySelector('#view #prompt')?.textContent || '');
          check(lang === 'he' ? /[֐-׿]/.test(task) : /Find the whole line before you move\.$/.test(task), 'the task', task);
          check(!/Pattern|דפוס/.test(await page.evaluate(() => document.querySelector('#view .panel').textContent)), 'no theme before the answer');
          await state('1-ask', 'ask', false);
          await solve(sol); await state('2-right', 'right');
          await sleep(1800); check((await cnt()) === '1 / 5' && await page.$('#nx'), 'it waits for Next');
          if (await page.$('#show')) { await page.click('#show'); await page.waitForSelector('#shownext'); await state('3-show', 'show');
            check(await early(), 'Next is there from the first step, beside the next move', await acts());
            await step(); await state('3-show-end', 'show end');
            check(await page.$eval('#act #showback', e => e.textContent === (document.documentElement.lang === 'he' ? 'המסע הקודם' : 'Previous move')), 'the bar button says where it goes', await page.$eval('#showback', e => e.textContent));
            check(await early(), 'Next on the last step too', await acts()); }
          // (a double tap on Next: the second tap lands on the next position's Hint, which must not take it)
          await page.dblclick('#nx');
          // 2: wrong, then right
          sol = await asked(2); ids.push(await id());
          check(await page.evaluate(() => !document.querySelector('#msg')?.textContent), 'a double tap on Next asks no hint', await page.evaluate(() => document.querySelector('#msg')?.textContent));
          await tap(await other([sol[0]])); await page.waitForSelector('#retry, #nx', { timeout: 60000 });
          check(!!(await page.$('#retry')), 'a wrong first move', 'was accepted');
          await state('4-wrong', 'wrong');
          check((await meta()).slow.days, 'the day is kept');
          await page.click('#retry'); await solve(sol); await state('5-wrong-right', 'right after wrong'); await next();
          // 3: a hint, then the answer
          sol = await asked(3); ids.push(await id());
          await page.click('#hintb'); await state('6-hint', 'hint', false);
          check(await page.$eval('#hintb', e => e.textContent === (document.documentElement.lang === 'he' ? 'הראה את המסע' : 'Show move')), 'the second Hint says it shows the move', await page.$eval('#hintb', e => e.textContent));
          await page.click('#hintb'); await state('7-answer', 'answer', false);
          check(await page.$eval('#hintb', e => e.disabled), 'the move is on the board: Hint is off', 'still alive and does nothing');
          await solve(sol); await next();
          // 4: leave halfway and come back, then the shown answer
          sol = await asked(4); const at = await id(); ids.push(at);
          await hash('today'); await hash('slow');
          sol = await asked(4); check((await id()) === at, 'back on the same position', `${await id()} is not ${at}`);
          await tap(await other([sol[0]])); await page.waitForSelector('#retry, #nx', { timeout: 60000 });
          await page.click('#show'); await page.waitForSelector('#shownext'); await state('8-shown', 'shown');
          check(await early(), 'the shown answer has Next from its first step', await acts()); await next(); // (leaving from the first step)
          // 5: left after a wrong move: still a miss when he comes back and finds it
          sol = await asked(5); const fifth = await id(); ids.push(fifth);
          await tap(await other([sol[0]])); await page.waitForSelector('#retry, #nx', { timeout: 60000 });
          await hash('today'); await hash('slow');
          sol = await asked(5); check((await id()) === fifth, 'back on the last position');
          await solve(sol); await next();
          // the end: only position 1 was right on the first try
          await page.waitForSelector('#view .hero h2'); await sleep(900);
          let r = await results(); await shot('10-end');
          check(lang === 'he' ? r.head.startsWith('1 ') : r.head === '1 of 5 on the first try', 'the end counts first tries', r.head);
          check(r.main === 1 && r.quiet === 0, 'the end has one button', `${r.main} main, ${r.quiet} quiet`);
          check(!r.side, 'the end does not scroll sideways'); check(device !== 'phone' || !r.under, 'the end fits the phone');
          const m = await meta();
          check(m.z === 4, 'the four missed puzzles are in the deck of missed ones', `${m.z}`);
          check(new Set(ids).size === 5, 'five different positions', ids.join(' '));
          // done for today
          await hash('today'); await hash('slow'); await page.waitForSelector('#others');
          r = await results(); await shot('11-done');
          check(r.main === 1 && r.quiet === 1, 'the done screen: one quiet button for more', `${r.main} main, ${r.quiet} quiet`);
          check(!/[0-9] ?\/ ?5/.test(r.text), 'no position is shown when the day is done');
          await hash('tr-tactics'); await shot('12-row-done');
          await hash('slow'); await page.click('#others');
          await asked(1); check(!ids.includes(await id()), 'five others are new ones', await id());
          await state('13-others', 'ask of the second set', false);
          await page.click('#view .topbar .x'); await sleep(900);
          check(!(await page.$('#view .panel.bs')), 'Back leaves the session');
        } else {
          // his own positions: the whole set is solved by its answers
          const own = [];
          for (let n = 1; n <= 5; n++) {
            const sol = await asked(n), pid = await id();
            const mine = pid.startsWith('p-'); if (mine) own.push(pid);
            if (mine) await state(`${n}-own-ask`, 'own ask', false);
            await solve(sol);
            if (mine) await state(`${n}-own-right`, 'own right'); else await shot(`${n}-right`);
            await next();
          }
          await page.waitForSelector('#view .hero h2'); await sleep(900); await shot('end');
          const r = await results(); check(lang === 'he' ? r.head.startsWith('5 ') : r.head === '5 of 5 on the first try', 'the end of a clean set', r.head);
          check(own.length <= 2, 'at most 2 of his own positions', `${own.length}`);
          check(own.length >= 1, 'his own positions come');
          console.log(`  ${dev}: ${own.length} of his own positions`);
        }
      } catch (e) { fail('did not run', e.message.split('\n')[0]); await shot('fail').catch(() => {}); }
      if (errs.list.length) fail('page errors', errs.list.slice(0, 3).join(' | '));
      await L.close();
    }
  }
  console.log(`slowpz: ${fails.length} failed`);
  if (!given) await browser.close();
  return fails.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve();
  const n = await slowpz({ url: s.url });
  await s.close(); process.exit(n ? 1 : 0);
}
