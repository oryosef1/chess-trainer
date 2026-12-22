// Product readiness (2026-12-19): the daily reminder as a calendar download (js/remind.js) and Delete my data (Settings, behind ?deldata).
// Memory mode (?dev); nothing leaves the machine. The Today "plan is complete" card needs CT_BACKUP (his games); without it that part is skipped.
//   CT_E2E=ready npm run e2e
import { existsSync, readFileSync } from 'node:fs';
import { launch, openApp, loadBackup, errors } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const HEB = /[֐-׿]/;
const finishDay = page => page.evaluate(() => { // the same as e2e/artwire.mjs: every block of the plan done
  __ct.S.meta.dayHours = 0.5; // (a day without games: there are none today in the backup)
  const dl = __ct.daily(); dl.bossDone = true; dl.warm = 99; dl.blockSecs ||= {};
  for (const b of (__ct.lastPlan || { blocks: [] }).blocks) dl.blockSecs[b.id] = 6 * 3600;
  for (const id of ['openings', 'calc', 'tactics', 'games', 'lesson', 'endgames', 'play']) dl.blockSecs[id] = 6 * 3600;
  __ct.S.meta.rules = true;
  if (__ct.S.meta.focus) __ct.S.meta.focus.keys = [];
  if (__ct.S.games[0]) __ct.S.games[0].end = Math.floor(Date.now() / 1000) - 7200;
  for (const g of __ct.S.games) { const r = __ct.S.reviews[g.id] ||= {}; r.done = true; }
});
const read = async d => readFileSync(await d.path(), 'utf8');

export async function ready({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  const failures = [];
  const check = (name, ok, detail = '') => { if (!ok) failures.push(`${name}: ${detail}`); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' - ' + detail}`); };

  for (const lang of ['en', 'he']) {
    // ---- the reminder in Settings: the click downloads an .ics, with no request to anywhere ----
    {
      const { page, close } = await launch({ phone: true, lang, baseURL: url, browser }); const errs = errors(page);
      const outside = []; page.on('request', r => { if (!r.url().startsWith(url) && !/^(data|blob):/.test(r.url()) && !/gstatic|googleapis/.test(r.url())) outside.push(r.url()); });
      await openApp(page, 'settings-training');
      check(`${lang} settings: the reminder card and its button are there`, !!(await page.$('#remind-s .remindbtn')) && (await page.inputValue('#remind-s .remindat')) === '18:00', await page.inputValue('#remind-s .remindat').catch(() => 'no input'));
      if (lang === 'he') check('he settings: the button and note are in Hebrew', HEB.test(await page.textContent('#remind-s .remindbtn')) && HEB.test(await page.textContent('#remindcard .note')), await page.textContent('#remindcard'));
      await page.fill('#remind-s .remindat', '07:45'); await page.dispatchEvent('#remind-s .remindat', 'change');
      const before = outside.length;
      const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.click('#remind-s .remindbtn')]);
      const txt = await read(dl);
      check(`${lang} settings: a calendar file is downloaded`, /\.ics$/.test(dl.suggestedFilename()), dl.suggestedFilename());
      check(`${lang} settings: daily, at the picked time, in Asia/Jerusalem`, /RRULE:FREQ=DAILY/.test(txt) && /DTSTART;TZID=Asia\/Jerusalem:\d{8}T074500/.test(txt), txt.slice(0, 400));
      check(`${lang} settings: the title is in his language and the link goes to the app`, (lang === 'he' ? /SUMMARY:.*[֐-׿]/.test(txt) : /SUMMARY:Chess training/.test(txt)) && /URL:http:\/\/localhost:\d+\/(index\.html)?#today/.test(txt), txt.slice(0, 600));
      check(`${lang} settings: the page says the file is saved`, /./.test(await page.textContent('#remind-s .remindmsg')) && (lang !== 'he' || HEB.test(await page.textContent('#remind-s .remindmsg'))), await page.textContent('#remind-s .remindmsg'));
      check(`${lang} settings: the download made no network request`, outside.length === before, outside.slice(before).join(' '));
      await page.reload(); await page.waitForFunction(() => window.__boot === '' && document.querySelector('#remind-s'), null, { timeout: 30000 });
      check(`${lang} settings: the time is remembered`, (await page.inputValue('#remind-s .remindat')) === '07:45', await page.inputValue('#remind-s .remindat'));
      check(`${lang} settings: no page errors`, errs.list.length === 0, errs.list.join(' | '));
      await close();
    }
    // ---- the Day done page ----
    if (backup) {
      const { page, close } = await launch({ phone: true, lang, baseURL: url, browser }); const errs = errors(page);
      await openApp(page, 'today'); await loadBackup(page, backup);
      await finishDay(page); await page.evaluate(() => { location.hash = 'daydone'; }); await sleep(1200);
      check(`${lang} day done: the page offers the reminder`, !!(await page.$('#plandone')) && !!(await page.$('#remind-t .remindbtn')), await page.evaluate(() => location.hash + ' ' + document.querySelector('#view h1')?.textContent));
      if (await page.$('#remind-t .remindbtn')) {
        const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.click('#remind-t .remindbtn')]);
        const txt = await read(dl);
        check(`${lang} today: the download fires with a daily event`, /RRULE:FREQ=DAILY/.test(txt) && /TZID=Asia\/Jerusalem/.test(txt) && /DTSTART;TZID=Asia\/Jerusalem:\d{8}T180000/.test(txt), txt.slice(0, 300));
      }
      check(`${lang} today: no page errors`, errs.list.length === 0, errs.list.join(' | '));
      await close();
    } else console.log(`SKIP ${lang} today: the day-done page needs CT_BACKUP`);

    // ---- Delete my data ----
    {
      const { page, close } = await launch({ phone: true, lang, baseURL: url, browser }); const errs = errors(page);
      const dialogs = []; page.on('dialog', d => { dialogs.push(d.message()); d.dismiss(); });
      await page.goto(`${url}/?dev#settings-data`); await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 }); await sleep(900);
      check(`${lang} delete: without the flag there is no Delete card`, !(await page.$('#delcard')));
      const reload = lang === 'he'; // one language runs the real sign-out and reload
      await page.goto(`${url}/?dev&deldata${reload ? '' : '&nodelreload'}#settings-data`); await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 }); await sleep(900);
      check(`${lang} delete: with ?deldata on localhost the card shows`, !!(await page.$('#deldata')));
      if (lang === 'he') check('he delete: the card is in Hebrew', HEB.test(await page.textContent('#delcard')), await page.textContent('#delcard'));
      await page.evaluate(() => { __ct.store.put('deck', 'ready-1', { id: 'ready-1', kind: 'x' }); __ct.store.put('games', 'ready-g', { id: 'ready-g' }); __ct.store.put('reviews', 'ready-g', { id: 'ready-g' }); });
      const has = () => page.evaluate(() => [!!__ct.store.peek('deck', 'ready-1'), !!__ct.store.peek('games', 'ready-g'), !!__ct.store.peek('reviews', 'ready-g')]);
      check(`${lang} delete: the test documents are stored`, (await has()).every(Boolean), JSON.stringify(await has()));
      await page.click('#deldata');
      check(`${lang} delete: step 1 asks in the page, with two buttons (no browser dialog)`, !!(await page.$('#delyes')) && !!(await page.$('#delno')) && dialogs.length === 0 && (await page.$eval('#delbox [role=alertdialog]', e => e.offsetHeight > 0)));
      check(`${lang} delete: nothing is deleted by the first tap`, (await has()).every(Boolean));
      await page.click('#delno');
      check(`${lang} delete: "keep" closes the question and keeps the data`, !(await page.$('#delyes')) && (await has()).every(Boolean) && (await page.$eval('#deldata', e => !e.hidden)));
      await page.click('#deldata'); await page.click('#delyes');
      await page.waitForFunction(() => window.__deleted, null, { timeout: 15000 });
      const gone = await has();
      check(`${lang} delete: step 2 deletes the profile's documents`, gone.every(x => !x), JSON.stringify(gone));
      check(`${lang} delete: it reports what went`, await page.evaluate(() => window.__deleted.deck >= 1 && window.__deleted.games >= 1 && window.__deleted.reviews >= 1), JSON.stringify(await page.evaluate(() => window.__deleted)));
      check(`${lang} delete: the page says so` + (lang === 'he' ? ' in Hebrew' : ''), /./.test(await page.textContent('#delmsg')) && (lang !== 'he' || HEB.test(await page.textContent('#delmsg'))), await page.textContent('#delmsg'));
      if (reload) { // sign out, then the page reloads
        await page.waitForFunction(() => !window.__deleted, null, { timeout: 8000 }).then(() => check('he delete: after the delete the page signs out and reloads', true), () => check('he delete: after the delete the page signs out and reloads', false, 'no reload within 8 s'));
      }
      check(`${lang} delete: no browser dialog, no page errors`, dialogs.length === 0 && errs.list.length === 0, dialogs.concat(errs.list).join(' | '));
      await close();
    }
  }
  console.log(failures.length ? `\nready: ${failures.length} failures` : '\nready: all passed');
  return failures.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { chromium } = await import('playwright'); const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await ready({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
