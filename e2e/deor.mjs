// The de-personalisation edges (docs/specs/2026-12-19-new-users.md section 0), phone, English:
// A  his saved data does not load (?dev&loadfail stands for offline or "only an old copy") and he trains without saving: the profile comes
//    back as this device kept its config (keepCfg), so the owner has his trees and his seed games, not a stranger's empty app;
// B  the same on a device that never opened a profile: the welcome, no errors, no seed;
// C  a backup from before usernames (no ccUser), brought over on the welcome card: its games name him, the welcome asks once ("Is this
//    your Chess.com username?"), and on his yes the owner's backup is the owner's again (his trees and seed) and Today is his plan;
// D  the same for anyone, in Hebrew: a made-up player's backup without a username, asked in Hebrew, becomes his profile with the defaults;
// E  "bi-p" typed into the welcome: the second profile's trees, blitz and its seed games (as many as data/games-seed-bi-p.json holds), nothing of the owner's (no owner seed request, not the owner);
// F  a typo fixed in Settings: "bip" gets the defaults, "bi-p" in Settings then gives the second profile's config; a non-legacy name keeps what it has;
// G  two Google accounts on one device (?dev&uid=a, then b): b's failed load gets nothing of a's; signing out clears what the device kept.
// C and D need CT_BACKUP.   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json CT_E2E=deor npm run e2e
import { chromium } from 'playwright';
import { existsSync, readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, openApp, errors } from './helpers.mjs';

// how many games the second profile's shipped seed holds (the file is the truth: a re-made seed changes the count, not this test)
const BINI_SEED = JSON.parse(readFileSync(new URL('../data/games-seed-bi-p.json', import.meta.url), 'utf8')).length;
const booted = page => page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 60000 });
const state = page => page.evaluate(() => {
  const c = window.__ct, S = c.S;
  return { user: S.meta.ccUser || '', cfg: S.meta.cfg || 0, trees: c.activeTrees().map(T => T.key).join(','), starter: c.activeTrees().length === 3 && c.activeTrees().every(T => T.P.every(P => /^(sw|sb|sbd)-/.test(P.id))), preps: c.prepTrees().map(T => T.key).join(','), seed: S.seedCount, games: S.games.length,
    welcome: !!document.querySelector('#welcome'), plan: !!document.querySelector('#view .t2 .t2steps'), hash: location.hash };
});

export async function deor({ url, browser }) {
  let fails = 0;
  const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !extra ? '' : '  <= ' + extra}`); if (!ok) fails++; };
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;

  /* A: the owner's device, then a start whose saved data does not load */
  {
    const { page, close } = await launch({ phone: true, baseURL: url, browser });
    const errs = errors(page);
    try {
      await openApp(page, 'today', { wait: 1500 });
      const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('ctCfg:dev:') || 'null'));
      check('A: the device keeps a copy of the profile\'s config when its saved data loads', kept && kept.ccUser === 'oryosef2030' && kept.rep && kept.rep.e4 === 'dragon' && kept.seed === 'or' && kept.cfg === 1 && !('xp' in kept), JSON.stringify(kept));
      await page.goto(`${url}/?dev&loadfail#today`);
      await page.waitForSelector('#nosave', { timeout: 30000 });
      check('A: the load failed: "Your saved progress didn\'t load"', /didn't load/.test(await page.textContent('#view')));
      await page.click('#nosave'); await booted(page); await page.waitForTimeout(1500);
      const s = await state(page);
      check('A: training without saving, he is the owner with his trees and his seed games (no welcome)', s.user === 'oryosef2030' && s.cfg === 1 && s.trees === 'white,najdorf,dragon,gr' && s.preps === '' && s.seed > 200 && s.games > 200 && !s.welcome && s.plan, JSON.stringify(s));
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
      check('B: nothing kept on this device: the welcome, only the starter lines, no seed', s.welcome && !s.user && !s.cfg && s.starter && s.seed === 0 && !seeds.length, JSON.stringify({ ...s, seeds }));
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
    const lang = k === 'D' ? 'he' : 'en';
    const { page, close } = await launch({ phone: true, lang, baseURL: url, browser });
    const errs = errors(page), seeds = [];
    page.on('request', r => { if (/\/data\/games-seed/.test(r.url())) seeds.push(r.url()); });
    try {
      await page.goto(`${url}/?dev&fresh#today`); await booted(page); await page.waitForTimeout(1000);
      const input = await page.$('#welcome #bkin input[type=file]');
      check(`${k}: the welcome card offers the backup file`, !!input);
      await input.setInputFiles(file);
      await page.waitForFunction(() => window.__backupLoaded, null, { timeout: 60000 }); await page.waitForTimeout(1500);
      await page.evaluate(() => { location.hash = 'today'; }); await page.waitForTimeout(1500);
      const ask = await page.evaluate(() => { const a = document.querySelector('#whoask'); return a && !a.hidden ? { q: a.querySelector('b').textContent, name: a.querySelector('.big').textContent, yes: document.querySelector('#whoyes').textContent, user: window.__ct.S.meta.ccUser || '', cfg: window.__ct.S.meta.cfg || 0 } : null; });
      check(`${k}: the welcome asks once, in ${lang === 'he' ? 'Hebrew' : 'English'}, before anything is saved: is ${name} his Chess.com username?`, ask && ask.name === name && !ask.user && !ask.cfg && (lang === 'he' ? /[֐-׿]/.test(ask.q) && /[֐-׿]/.test(ask.yes) : ask.q === 'Is this your Chess.com username?'), JSON.stringify(ask));
      await page.click('#whoyes'); await page.waitForTimeout(2000);
      const s = await state(page);
      if (k === 'C') check('C: the owner\'s old backup (no username) is his again: his name from his games, his trees and seed, Today his plan', s.user === name && s.cfg === 1 && s.trees === 'white,najdorf,dragon,gr' && s.preps === '' && s.seed > 200 && !s.welcome && s.plan, JSON.stringify(s));
      else check('D: a made-up player\'s old backup: his name from his games, the defaults (only the starter lines, no seed request), Today his plan', s.user === name && s.cfg === 1 && s.starter && s.seed === 0 && !seeds.length && !s.welcome && s.plan, JSON.stringify({ ...s, seeds }));
      check(`${k}: no errors`, errs.list.length === 0, errs.list.join(' | '));
    } catch (e) { check(`${k}: ran`, false, e.message.split('\n')[0]); }
    await close();
  }
  /* E: the second player types his username into the welcome */
  {
    const { page, close } = await launch({ phone: true, baseURL: url, browser });
    const errs = errors(page), seeds = [];
    page.on('request', r => { if (/\/data\/games-seed/.test(r.url())) seeds.push(r.url().replace(/^.*\/data\//, '')); });
    try {
      await page.goto(`${url}/?dev&fresh#today`); await booted(page); await page.waitForTimeout(1000);
      await page.fill('#ccu', 'bi-p'); await page.click('#ccgo'); await page.waitForTimeout(4000);
      const b = await page.evaluate(() => { const c = window.__ct, S = c.S; return { user: S.meta.ccUser, trees: c.activeTrees().map(T => T.key).join(','), white: c.TREES.white.sub, dragon: c.TREES.dragon.P.some(P => P.id.startsWith('adg-')), preps: c.prepTrees().length, games: S.meta.games, seed: S.seedCount, owner: !!S.meta.owner, legacy: !!S.meta.legacy, rules: !!S.meta.rules }; });
      check('E: "bi-p" in the welcome: the second profile\'s trees (his White, his 2...g6 Dragon, his d tree), no prep, blitz, his seed games (every one of the shipped file), no rules, not the owner', b.user === 'bi-p' && b.trees === 'white,dragon,d' && /Italian/.test(b.white) && b.dragon && b.preps === 0 && b.games === 'blitz' && BINI_SEED > 0 && b.seed === BINI_SEED && !b.owner && b.legacy && !b.rules, JSON.stringify(b));
      check('E: only his seed file was asked for, never the owner\'s', seeds.length > 0 && seeds.every(u => u === 'games-seed-bi-p.json'), seeds.join(' '));
      check('E: no errors', errs.list.length === 0, errs.list.join(' | '));
    } catch (e) { check('E: ran', false, e.message.split('\n')[0]); }
    await close();
  }
  /* F: a typo fixed in Settings */
  for (const lang of ['en', 'he']) {
    const { page, close } = await launch({ phone: true, lang, baseURL: url, browser });
    const errs = errors(page);
    try {
      await page.goto(`${url}/?dev&fresh#today`); await booted(page); await page.waitForTimeout(1000);
      await page.fill('#ccu', 'bip'); await page.click('#ccgo'); await page.waitForTimeout(2000);
      const t = await page.evaluate(() => ({ user: window.__ct.S.meta.ccUser, cfg: window.__ct.S.meta.cfg, trees: window.__ct.activeTrees().length, starter: window.__ct.activeTrees().every(T => T.P.every(P => /^(sw|sb|sbd)-/.test(P.id))) }));
      check(`F ${lang}: "bip" (a typo) gets the defaults`, t.user === 'bip' && t.cfg === 1 && t.trees === 3 && t.starter, JSON.stringify(t));
      await page.evaluate(() => { location.hash = 'settings-games'; }); await page.waitForTimeout(1500);
      const card = await page.evaluate(() => { const c = document.querySelector('#namecard'); return c && { h: c.querySelector('h2').textContent, save: c.querySelector('#ccnsave').textContent, v: c.querySelector('#ccn').value }; });
      check(`F ${lang}: Settings has the Chess.com username, in ${lang === 'he' ? 'Hebrew' : 'English'}`, card && card.v === 'bip' && (lang === 'he' ? /[֐-׿]/.test(card.h) && /[֐-׿]/.test(card.save) : card.h === 'Chess.com username'), JSON.stringify(card));
      await page.fill('#ccn', 'bi-p'); await page.click('#ccnsave'); await page.waitForTimeout(4000);
      const f = await page.evaluate(() => { const c = window.__ct, S = c.S; return { user: S.meta.ccUser, trees: c.activeTrees().map(T => T.key).join(','), games: S.meta.games, seed: S.seedCount, msg: document.querySelector('#ccnmsg').textContent }; });
      check(`F ${lang}: corrected to "bi-p": the second profile's trees, blitz and his seed; the saved note in his language`, f.user === 'bi-p' && f.trees === 'white,dragon,d' && f.games === 'blitz' && BINI_SEED > 0 && f.seed === BINI_SEED && (lang === 'he' ? /[֐-׿]/.test(f.msg) : f.msg === 'Saved.'), JSON.stringify(f));
      await page.fill('#ccn', 'bob_tester123'); await page.click('#ccnsave'); await page.waitForTimeout(1500);
      const g = await page.evaluate(() => { const c = window.__ct, S = c.S; return { user: S.meta.ccUser, trees: c.activeTrees().map(T => T.key).join(','), games: S.meta.games }; });
      check(`F ${lang}: then a non-legacy name keeps what the profile has`, g.user === 'bob_tester123' && g.trees === 'white,dragon,d' && g.games === 'blitz', JSON.stringify(g));
      check(`F ${lang}: no errors`, errs.list.length === 0, errs.list.join(' | '));
    } catch (e) { check(`F ${lang}: ran`, false, e.message.split('\n')[0]); }
    await close();
  }
  /* G: two accounts on one device */
  {
    const { page, close } = await launch({ phone: true, baseURL: url, browser });
    const errs = errors(page), seeds = [];
    try {
      await page.goto(`${url}/?dev&uid=acct-a#today`); await booted(page); await page.waitForTimeout(1500);
      const kept = await page.evaluate(() => Object.keys(localStorage).filter(k => /^(ctCfg|ccUser):/.test(k)).sort());
      check('G: account a (the owner) leaves its copy under its own key', kept.join() === 'ccUser:acct-a:,ctCfg:acct-a:', kept.join());
      page.on('request', r => { if (/\/data\/games-seed/.test(r.url())) seeds.push(r.url()); });
      await page.goto(`${url}/?dev&uid=acct-b&loadfail#today`);
      await page.waitForSelector('#nosave', { timeout: 30000 });
      const legacyB = await page.evaluate(() => /Ask Or|Claude/.test(document.body.innerText));
      await page.click('#nosave'); await booted(page); await page.waitForTimeout(1500);
      const s = await state(page), left = await page.evaluate(() => Object.keys(localStorage).filter(k => /^(ctCfg|ccUser):/.test(k)));
      check('G: account b, its saved data not loading, gets nothing of a\'s: no name, only the starter lines, no seed, no legacy texts; a\'s copy is gone', !s.user && !s.cfg && s.starter && s.seed === 0 && !seeds.length && s.welcome && !legacyB && !left.length, JSON.stringify({ ...s, seeds, legacyB, left }));
      await page.goto(`${url}/?dev&uid=acct-b#settings-data`); await booted(page); await page.waitForTimeout(1200);
      await page.evaluate(() => { localStorage.setItem('ctCfg:acct-b:', '{"ccUser":"x"}'); localStorage.setItem('ccUser:acct-b:', 'x'); window.addEventListener('beforeunload', () => sessionStorage.setItem('keysAtUnload', JSON.stringify(Object.keys(localStorage).filter(k => /^(ctCfg|ccUser):/.test(k))))); });
      await page.click('#sout'); await page.click('#sout'); await page.waitForTimeout(3000); // (Sign out asks for a second tap)
      const atUnload = await page.evaluate(() => sessionStorage.getItem('keysAtUnload'));
      check('G: signing out clears what this device kept of the account', atUnload === '[]', String(atUnload));
      check('G: no errors', errs.list.length === 0, errs.list.join(' | '));
    } catch (e) { check('G: ran', false, e.message.split('\n')[0]); }
    await close();
  }
  return fails;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await deor({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
