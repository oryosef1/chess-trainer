// De-Or's edges (docs/specs/2026-12-19-new-users.md section 0), phone, English:
// A  his saved data does not load (?dev&loadfail stands for offline or "only an old copy") and he trains without saving: the profile comes
//    back as this device kept its config (keepCfg), so Or has his trees, his prep and his seed games, not a stranger's empty app;
// B  the same on a device that never opened a profile: the welcome, no errors, no seed;
// C  a backup from before usernames (no ccUser), brought over on the welcome card: its games name him, so Or's backup is Or's again
//    (his trees and seed) and Today is his plan;
// D  the same for anyone: a made-up player's backup without a username becomes his profile with the defaults (no trees, no seed request).
// C and D need CT_BACKUP.   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json CT_E2E=deor npm run e2e
import { chromium } from 'playwright';
import { existsSync, readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, openApp, errors } from './helpers.mjs';

const booted = page => page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 60000 });
const state = page => page.evaluate(() => {
  const c = window.__ct, S = c.S;
  return { user: S.meta.ccUser || '', cfg: S.meta.cfg || 0, trees: c.activeTrees().map(T => T.key).join(','), preps: c.prepTrees().map(T => T.key).join(','), seed: S.seedCount, games: S.games.length,
    welcome: !!document.querySelector('#welcome'), plan: !!document.querySelector('#view .todaygrid'), hash: location.hash };
});

export async function deor({ url, browser }) {
  let fails = 0;
  const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !extra ? '' : '  <= ' + extra}`); if (!ok) fails++; };
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;

  /* A: Or's device, then a start whose saved data does not load */
  {
    const { page, close } = await launch({ phone: true, baseURL: url, browser });
    const errs = errors(page);
    try {
      await openApp(page, 'today', { wait: 1500 });
      const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('ctCfg:') || 'null'));
      check('A: the device keeps a copy of the profile\'s config when its saved data loads', kept && kept.ccUser === 'oryosef2030' && kept.rep && kept.rep.e4 === 'dragon' && kept.seed === 'or' && kept.cfg === 1 && !('xp' in kept), JSON.stringify(kept));
      await page.goto(`${url}/?dev&loadfail#today`);
      await page.waitForSelector('#nosave', { timeout: 30000 });
      check('A: the load failed: "Your saved progress didn\'t load"', /didn't load/.test(await page.textContent('#view')));
      await page.click('#nosave'); await booted(page); await page.waitForTimeout(1500);
      const s = await state(page);
      check('A: training without saving, he is Or with his trees, his prep and his seed games (no welcome)', s.user === 'oryosef2030' && s.cfg === 1 && s.trees === 'white,dragon,gr' && s.preps === 'najdorf' && s.seed > 200 && s.games > 200 && !s.welcome && s.plan, JSON.stringify(s));
      check('A: no errors', errs.list.length === 0, errs.list.join(' | '));
    } catch (e) { check('A: ran', false, e.message.split('\n')[0]); }
    await close();
  }
  /* B: a device with nothing kept */
  {
    const { page, close } = await launch({ phone: true, baseURL: url, browser });
    const errs = errors(page), seeds = [];
    page.on('request', r => { if (/\/data\/games-seed/.test(r.url())) seeds.push(r.url()); });
    try {
      await page.goto(`${url}/?dev&loadfail#today`);
      await page.waitForSelector('#nosave', { timeout: 30000 }); await page.click('#nosave'); await booted(page); await page.waitForTimeout(1200);
      const s = await state(page);
      check('B: nothing kept on this device: the welcome, no trees, no seed', s.welcome && !s.user && !s.cfg && s.trees === '' && s.seed === 0 && !seeds.length, JSON.stringify({ ...s, seeds }));
      check('B: no errors', errs.list.length === 0, errs.list.join(' | '));
    } catch (e) { check('B: ran', false, e.message.split('\n')[0]); }
    await close();
  }
  /* C and D: a backup without a username, through the welcome card */
  if (!backup) console.log('CT_BACKUP not set: C and D skipped');
  else for (const [k, name] of [['C', 'oryosef2030'], ['D', 'bob_tester123']]) {
    const dir = mkdtempSync(join(tmpdir(), 'ct-deor-')), file = join(dir, `old-${k}.json`);
    const data = JSON.parse(readFileSync(backup, 'utf8')); delete data.meta.ccUser;
    if (k === 'D') for (const g of data.games) { g.term = String(g.term || '').replace(/oryosef2030/g, name); g.url = ''; }
    writeFileSync(file, JSON.stringify(data));
    const { page, close } = await launch({ phone: true, baseURL: url, browser });
    const errs = errors(page), seeds = [];
    page.on('request', r => { if (/\/data\/games-seed/.test(r.url())) seeds.push(r.url()); });
    try {
      await page.goto(`${url}/?dev&fresh#today`); await booted(page); await page.waitForTimeout(1000);
      const input = await page.$('#welcome #bkin input[type=file]');
      check(`${k}: the welcome card offers the backup file`, !!input);
      await input.setInputFiles(file);
      await page.waitForFunction(() => window.__backupLoaded, null, { timeout: 60000 }); await page.waitForTimeout(1500);
      await page.evaluate(() => { location.hash = 'today'; }); await page.waitForTimeout(1500);
      const s = await state(page);
      if (k === 'C') check('C: Or\'s old backup (no username) is his again: his name from his games, his trees, prep and seed, Today his plan', s.user === name && s.cfg === 1 && s.trees === 'white,dragon,gr' && s.preps === 'najdorf' && s.seed > 200 && !s.welcome && s.plan, JSON.stringify(s));
      else check('D: a made-up player\'s old backup: his name from his games, the defaults (no trees, no seed request), Today his plan', s.user === name && s.cfg === 1 && s.trees === '' && s.seed === 0 && !seeds.length && !s.welcome && s.plan, JSON.stringify({ ...s, seeds }));
      check(`${k}: no errors`, errs.list.length === 0, errs.list.join(' | '));
    } catch (e) { check(`${k}: ran`, false, e.message.split('\n')[0]); }
    await close();
  }
  return fails;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await deor({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
