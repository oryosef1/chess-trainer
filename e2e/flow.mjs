// Navigation, daily flow and sessions (hunt fixes T1-T12, D1, D6, D7, G12, G13): Back never restarts or closes a drill, a background
// analysis never wipes a drill, and so on. Phone, English, Or's backup (CT_BACKUP) for the parts that need games.
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json CT_E2E=flow npm run e2e
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { launch, openApp, loadBackup, errors } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const go = async (page, h, wait = 900) => { await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(wait); };
const where = page => page.evaluate(() => ({ hash: location.hash, topbar: !!document.querySelector('.topbar'), title: document.querySelector('.topbar .tt b')?.textContent || '', cnt: document.querySelector('.topbar .cnt')?.textContent || '', len: history.length }));

export async function flow({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  let fails = 0;
  const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !extra ? '' : '  <= ' + extra}`); if (!ok) fails++; };
  const { page, close } = await launch({ phone: true, baseURL: url, browser });
  const errs = errors(page);
  await openApp(page, 'today');
  if (backup) await loadBackup(page, backup);
  const only = process.env.CT_FLOW ? process.env.CT_FLOW.split(',') : null, on = k => !only || only.includes(k);

  // D1: Back leaves the four drills, it does not restart them
  if (on('D1') && backup) for (const [from, sel] of [['tr-calc', 'bcdrill'], ['tr-calc', 'swapdrill'], ['tr-calc', 'bforce'], ['tr-mine', 'pundrill']]) {
    await go(page, 'today', 600); await go(page, from, 900);
    const a = await page.$(`a[href="#${sel}"]`);
    if (!a) { check(`D1 ${sel}: the row is on ${from}`, false); continue; }
    await a.click(); await sleep(3500);
    check(`D1 ${sel}: the drill opened`, (await where(page)).hash.startsWith('#' + sel));
    await page.click('.topbar .x'); await sleep(2000);
    const w = await where(page);
    check(`D1 ${sel}: the top-bar back leaves the drill`, w.hash === '#' + from && !w.topbar, JSON.stringify(w));
    await page.click(`a[href="#${sel}"]`); await sleep(3000);
    await page.goBack(); await sleep(2000);
    const w2 = await where(page);
    check(`D1 ${sel}: the phone back leaves the drill`, w2.hash === '#' + from && !w2.topbar, JSON.stringify(w2));
  }

  // T1: the screen drawn again by a finished background job (routeIdle) never wipes a drill opened from Today
  if (on('T1') && backup) {
    const mark = () => page.evaluate(() => { const v = document.querySelector('#view'); v.firstElementChild.dataset.mk = '1'; });
    const kept = () => page.evaluate(() => !!document.querySelector('#view [data-mk]'));
    await go(page, 'today', 1500); await mark(); await page.evaluate(() => __ct.routeIdle()); await sleep(500);
    check('T1: an idle Today is drawn again', !(await kept()));
    for (const blk of ['openings', 'tactics']) {
      if (await page.$('.topbar .x')) { await page.click('.topbar .x'); await sleep(1200); } else await go(page, 'today', 1500);
      const row = await page.$(`.plancard [data-blk="${blk}"]`);
      if (!row) { check(`T1 ${blk}: the row is on Today`, false, await page.evaluate(() => location.hash + ' ' + [...document.querySelectorAll('[data-blk]')].map(r => r.dataset.blk))); continue; }
      await row.click(); await sleep(2500);
      const w = await where(page); await mark();
      await page.evaluate(() => __ct.routeIdle()); await sleep(600);
      check(`T1 ${blk}: the drill stays open after a background redraw`, w.topbar && await kept() && (await where(page)).topbar, JSON.stringify(w));
    }
  }

  // T2: the top-bar back after a Back does not close the app (deep link, ‹, phone Back, ‹ again)
  if (on('T2')) {
    for (const first of ['settings', 'week']) {
      await page.goto('about:blank'); await page.goto(`${url}/?dev#${first}`); await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 }); await sleep(800);
      await page.click('.topbar .x'); await sleep(900);
      const a = await where(page);
      await page.goBack(); await sleep(900);
      const b = await where(page);
      await page.click('.topbar .x'); await sleep(900);
      const c = await where(page);
      check(`T2 #${first}: ‹ goes to Me, Back returns, ‹ again goes to Me and the app stays open`, a.hash === '#me' && b.hash === '#' + first && c.hash === '#me' && page.url().startsWith(url), JSON.stringify([a.hash, b.hash, c.hash, page.url()]));
    }
  }

  check('no page errors', errs.list.length === 0, errs.list.join(' | '));
  await close();
  return fails;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await flow({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
