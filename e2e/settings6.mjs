// Settings (docs/specs/2026-12-22-ui-plan.md, step 6): a short first page of rows and one page per group. A phone and a computer (1440 and
// 3440), English and Hebrew, a new empty profile and (with CT_BACKUP) a real one. On every page: at most one main button and one quiet one,
// text sizes 28/20/17/14, no sideways scroll, no English in Hebrew, its height in screens. Every setting is changed through its new place,
// saved with "Save backup file", and is still there after a reload that brings the file back. Every old address lands on its page. The four
// looks, light and dark, on a phone. Shots: e2e/shots/s6-*.
//   CT_BACKUP=... CT_E2E=settings6 node e2e/run.mjs      (CT_ONLY=phone-en picks a variant)
import { chromium } from 'playwright';
import { existsSync, mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, visibleEnglish, opponentNames, SHOTS } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const SUBS = ['training', 'board', 'look', 'sound', 'games', 'language', 'data', 'engine'];
// the address as typed or bookmarked -> data-page it lands on
const OLD = { settings: 'settings', 'me-data': 'settings-data', import: 'import', 'settings-nothing': 'settings', ...Object.fromEntries(SUBS.map(s => ['settings-' + s, 'settings-' + s])) };
const VARIANTS = [
  { name: 'phone-en', phone: true, size: { width: 412, height: 915 }, lang: 'en' },
  { name: 'phone-he', phone: true, size: { width: 412, height: 915 }, lang: 'he' },
  { name: 'computer-en', phone: false, size: { width: 1440, height: 900 }, lang: 'en' },
  { name: 'wide-he', phone: false, size: { width: 3440, height: 1440 }, lang: 'he' },
];

// the page itself (beside the Profile list on a computer): its buttons, text sizes and height
const measure = page => page.evaluate(() => {
  const root = document.querySelector('#view > .p5'); if (!root) return null;
  const vis = e => e.checkVisibility({ checkVisibilityCSS: true }) && e.getBoundingClientRect().width > 0;
  const scale = parseFloat(getComputedStyle(root).getPropertyValue('--desk-scale')) || 1;
  const badSize = [], walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const n = walk.currentNode, el = n.parentElement;
    if (!n.textContent.trim() || el.closest('svg, .board') || !vis(el)) continue;
    const px = parseFloat(getComputedStyle(el).fontSize);
    if (![28, 20, 17, 14].some(s => Math.abs(px - s * scale) < 0.6)) badSize.push(`${px}px "${n.textContent.trim().slice(0, 24)}" .${el.className || el.parentElement.className}`);
  }
  // rows (.item), a choice among a few (.opt, .chips), a switch, the back arrow and a sample's play button are not the page's buttons
  const buttons = [...root.querySelectorAll('button, a.btn')].filter(b => vis(b) && !b.matches('.item, .t2back, .opt, .sndplay, [role="switch"]') && !b.closest('.chips, summary, .board'));
  // every row, switch and choice can be reached and used with the keyboard
  const noKey = [...root.querySelectorAll('.item, .opt, [role="switch"], .chips button, summary, .t2back')].filter(b => vis(b) && !b.disabled && b.tabIndex < 0).map(b => b.textContent.trim().slice(0, 20));
  const noState = [...root.querySelectorAll('.sw')].filter(b => !['true', 'false'].includes(b.getAttribute('aria-checked'))).length;
  return { main: buttons.filter(b => !b.matches('.alt, .ghost')).map(b => b.textContent.trim()), quiet: buttons.filter(b => b.matches('.alt, .ghost')).map(b => b.textContent.trim()),
    badSize: badSize.slice(0, 4), noKey, noState, screens: +(document.documentElement.scrollHeight / innerHeight).toFixed(2) };
});

// the value each setting has now, as the app keeps it
const kept = page => page.evaluate(() => {
  const P = JSON.parse(localStorage.getItem('prefs1') || '{}'), M = window.__ct.S.meta;
  return { prefs: Object.fromEntries(['remindAt', 'leadin', 'speed', 'auto', 'set', 'shape', 'board', 'coords', 'setSkin', 'look', 'mode', 'text', 'sound', 'vibe', 'sounds', 'coach', 'voice'].map(k => [k, P[k] ?? null])),
    meta: Object.fromEntries(['dayHours', 'newMoves', 'rules', 'games', 'fpCount', 'ccUser', 'source', 'liUser', 'mainSite'].map(k => [k, M[k] ?? null])) };
});

export async function settings6({ url, browser: given } = {}) {
  const browser = given || await chromium.launch(), failures = [], table = [];
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) console.log('settings6: no CT_BACKUP, only the empty profile is checked');
  mkdirSync(SHOTS, { recursive: true });
  const dir = mkdtempSync(join(tmpdir(), 's6-'));
  const cases = [...VARIANTS.map(v => ({ ...v, who: backup ? 'his' : 'new' })), { ...VARIANTS[0], name: 'phone-en', who: 'new' }, { ...VARIANTS[1], who: 'new' }];
  for (const v of cases) {
    const name = `${v.name}-${v.who}`;
    if (!backup && v.who === 'new' && table.some(r => r.variant === name)) continue;
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').some(x => name.startsWith(x))) continue;
    const t0 = Date.now(), heights = {}, check = (cond, msg) => { if (!cond) failures.push(`${name}: ${msg}`); return !!cond; };
    const { page, close } = await launch({ phone: v.phone, lang: v.lang, baseURL: url, browser, wide: v.size.width > 2000 });
    try {
      await page.setViewportSize(v.size);
      // no suite reaches the real sites
      await page.route('https://api.chess.com/**', r => r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '{}' }));
      await page.route('https://lichess.org/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"id":"sample"}' }));
      const errs = errors(page);
      const ready = () => page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 });
      const start = async () => {
        if (v.who === 'new') { await page.goto(`${url}/?dev&fresh#today`); await ready(); await sleep(900); }
        else { await openApp(page, 'today'); await loadBackup(page, backup); }
        // (a new account is spared some drills and pages, js/lite.js: e2e/firstrun.mjs checks that. This sweep is about every row, so the new profile shows everything)
        await page.evaluate(all => Object.assign(window.__ct.S.meta, { introDone: true, noMove: true, rankSeen: 99 }, all ? { showAll: true } : {}), v.who === 'new');
      };
      await start();
      const go = async (h, wait = 600) => { await page.evaluate(h => { location.hash = h; }, h); await sleep(wait); };
      const pageName = () => page.evaluate(() => document.querySelector('#view > [data-page]')?.dataset.page || '');
      const back = async () => { await page.click('#view > .p5 .t2back'); await sleep(600); };
      const ignore = v.who === 'his' ? opponentNames() : [];
      const snap = label => page.screenshot({ path: join(SHOTS, `s6-${name}-${label}.png`), fullPage: true, animations: 'disabled' });
      const rules = async (label, { shot = true } = {}) => {
        const m = await measure(page);
        if (check(m, `${label}: the page is one of step 6 (${await pageName()})`)) {
          heights[label] = m.screens;
          check(m.main.length <= 1, `${label}: at most one main button (${m.main.join(' | ')})`);
          check(m.quiet.length <= 1, `${label}: at most one quiet button (${m.quiet.join(' | ')})`);
          check(!m.badSize.length, `${label}: text sizes are 28/20/17/14 (${m.badSize.join(', ')})`);
          check(!m.noKey.length, `${label}: every row is reachable by keyboard (${m.noKey.join(', ')})`);
          check(!m.noState, `${label}: every switch says on or off (${m.noState} do not)`);
        }
        const h = await noHorizontalScroll(page); check(h.ok, `${label}: no sideways scroll (${h.scrollWidth} > ${h.clientWidth})`);
        if (v.lang === 'he') { const en = await visibleEnglish(page, ignore, '#view > .p5'); check(!en.length, `${label}: no English (${en.slice(0, 5).join(' | ')})`); }
        if (shot) await snap(label);
      };

      /* from Profile into Settings, each page and back */
      await go('me'); await page.click('#view a.item[href="#settings"]'); await sleep(700);
      check(await pageName() === 'settings', 'the Settings row of Profile opens Settings');
      await rules('settings');
      const rows = await page.evaluate(() => [...document.querySelectorAll('#view > .p5 .p5list a')].map(a => ({ href: a.getAttribute('href'), title: a.querySelector('b')?.textContent.trim(), value: a.querySelector('small')?.textContent.trim() })));
      check(rows.map(r => r.href).join() === SUBS.map(s => '#settings-' + s).join(), `the rows (${rows.map(r => r.href)})`);
      check(rows.every(r => r.title && r.value), `every row says its value (${rows.filter(r => !r.value).map(r => r.title)})`);
      // the look's row says the look's name as the picker does (a data-notr name, so the English sweep does not see it)
      if (v.lang === 'he') { const look = rows.find(r => r.href === '#settings-look').value; check(!/[A-Za-z]{3}/.test(look), `the look row is Hebrew (${look})`); }
      if (v.phone) check(heights.settings <= 1.5, `the first page is at most 1.5 screens (${heights.settings})`);
      for (const sub of SUBS) {
        await page.click(`#view > .p5 a[href="#settings-${sub}"]`); await sleep(sub === 'board' ? 1800 : 800);
        check(await pageName() === 'settings-' + sub, `the ${sub} row opens its page`);
        await rules(sub);
        if (v.phone) check(heights[sub] <= 2.3, `${sub}: at most about 2 screens (${heights[sub]})`);
        await back(); check(await pageName() === 'settings', `${sub}: back goes to Settings`);
      }
      await back(); // (on a wide screen Profile is the list beside a page of its own)
      const atProfile = await page.evaluate(() => ({ hash: location.hash, shown: !!document.querySelector('#view [data-page="profile"]') }));
      check(atProfile.hash === '#me' && atProfile.shown, `back from Settings goes to Profile (${JSON.stringify(atProfile)})`);

      /* keyboard: Tab reaches a row, Enter opens it, Esc goes back */
      await go('settings'); await page.keyboard.press('Tab');
      for (let i = 0; i < 60 && !(await page.evaluate(() => document.activeElement?.matches('.p5list a[href^="#settings-"]'))); i++) await page.keyboard.press('Tab');
      check(await page.evaluate(() => document.activeElement?.matches('.p5list a[href^="#settings-"]') && (s => s.outlineStyle !== 'none' || s.boxShadow !== 'none')(getComputedStyle(document.activeElement))), 'a focused row shows it');
      await page.keyboard.press('Enter'); await sleep(700);
      check((await pageName()).startsWith('settings-'), 'Enter opens the focused row');
      await page.keyboard.press('Escape'); await sleep(600);
      check(await pageName() === 'settings', 'Esc goes back to Settings');

      /* every old address, as a hash change and as a fresh load */
      for (const [hash, want] of Object.entries(OLD)) {
        await go('today', 250); await go(hash, 700);
        check(await pageName() === want, `#${hash} lands on ${want} (${await pageName()})`);
      }
      await go('today', 250); await go('settings-data', 600); await back();
      check(await pageName() === 'settings', 'a page opened by its address: back goes to Settings');

      /* change every setting through its new place */
      const tap = async sel => { await page.click(`#view > .p5 ${sel}`); await sleep(250); };
      const open = async sub => { await go('settings', 300); await tap(`a[href="#settings-${sub}"]`); await sleep(sub === 'board' ? 1200 : 400); check(await pageName() === 'settings-' + sub, `${sub} opens`); };
      const attr = (sel, a) => page.evaluate(([s, a]) => document.querySelector('#view > .p5 ' + s)?.getAttribute(a) ?? null, [sel, a]);
      const flip = async sel => { const was = await attr(sel, 'aria-checked'); await tap(sel); const now = await attr(sel, 'aria-checked'); check(was !== null && now !== was, `${sel} flips (${was} to ${now})`); return [sel, now]; };
      const picked = [], switches = []; // [page, selector of the chosen control] / [page, selector, state]
      const choose = async (sub, sel) => { if (!(await page.$(`#view > .p5 ${sel}`))) return check(false, `${sub}: ${sel} is missing`); await tap(sel); check(await attr(sel, 'aria-pressed') === 'true', `${sub}: ${sel} is marked`); picked.push([sub, sel]); };
      const sw = async (sub, sel) => switches.push([sub, ...await flip(sel)]);

      await open('training');
      await choose('training', '#hrsset [data-h="0.5"]');
      await page.fill('#view .remindat', '07:30'); await page.evaluate(() => document.querySelector('#view .remindat').dispatchEvent(new Event('change')));
      const hasRep = !(await page.evaluate(() => document.querySelector('#nmcard').hidden));
      if (v.who === 'his') check(hasRep, 'a profile with lines has the opening settings');
      if (hasRep) { await choose('training', '[data-nm="15"]'); await choose('training', '.opt[data-k="leadin"][data-v="me"]'); }
      await choose('training', '.opt[data-k="speed"][data-v="s"]');
      await sw('training', '[data-sw="auto"]'); await sw('training', '#rules');

      await open('board');
      await choose('board', '#setcard [data-set="classic"]');
      check(await page.isVisible('#classicbt'), 'Classic shows its board colours');
      await choose('board', '.opt[data-k="board"][data-v="blue"]');
      await choose('board', '.opt[data-k="shape"][data-v="studio"]');
      await sw('board', '[data-sw="coords"]'); await sw('board', '[data-sw="setSkin"]');
      await snap('board-classic');

      await open('look');
      await choose('look', '.lookopt[data-pick="study"]');
      await choose('look', '.opt[data-k="mode"][data-v="dark"]');
      await choose('look', '.opt[data-k="text"][data-v="l"]');
      await rules('look-large');
      if (v.phone) { await go('settings', 500); await rules('settings-large'); check(heights['settings-large'] <= 1.5, `the first page in large text is at most 1.5 screens (${heights['settings-large']})`); }

      await open('sound');
      await sw('sound', '[data-sw="vibe"]');
      await choose('sound', '.sndrow:nth-child(2) .sndopt');
      await choose('sound', '[data-voice-pick]:nth-child(2)');
      await sw('sound', '[data-sw="coach"]'); await sw('sound', '[data-sw="sound"]');

      await open('games');
      if (v.who === 'new') await page.fill('#ccn', 'sampleplayer');
      check(await page.$('#view > .p5 #ccnsave[data-key="enter"]'), 'Enter saves the username');
      await page.focus('#ccn'); await page.keyboard.press('Enter'); await sleep(900);
      check(await page.$eval('#ccnmsg', e => e.textContent.trim().length > 1), 'Save says it saved');
      await choose('games', '#srcopts [data-src="both"]');
      await page.fill('#liname', 'sample'); await choose('games', '#mainopts [data-main="lichess"]');
      await tap('#srcsave'); await sleep(900);
      await choose('games', '[data-gm="blitz"]');
      await sw('games', '#fpcount');

      await open('engine');
      await choose('engine', '[data-eng="lite"]');
      await tap('#engtest'); await page.waitForFunction(() => !document.querySelector('#engtest')?.disabled, null, { timeout: 120000 }).catch(() => {});
      check(await page.$eval('#engstat', e => e.textContent.trim().length > 10), 'the engine page says how fast it is');

      // the first page says the new values
      await go('settings', 500);
      const vals = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#view > .p5 .p5list a')].map(a => [a.getAttribute('href').slice(10), a.querySelector('small').textContent])));
      const he = v.lang === 'he';
      check(he ? /חצי שעה/.test(vals.training) : /30 min/.test(vals.training), `the Training row says the hours (${vals.training})`);
      check(he ? /קלאסי/.test(vals.board) : /Classic/.test(vals.board), `the Board row says the set (${vals.board})`);
      check(/sample/.test(vals.games), `the accounts row says the usernames (${vals.games})`);
      await rules('settings-changed');
      if (he) { await open('training'); const sp = await page.evaluate(() => [...document.querySelectorAll('#speedcard .aa')].map(e => e.textContent).join(' ')); check(/שנ׳/.test(sp) && !/s/i.test(sp), `the speed chips say seconds in Hebrew (${sp})`); }

      /* save them, reload, bring the file back: everything is still there, and marked in its place */
      const before = await kept(page);
      check(before.prefs.remindAt === '07:30' && before.prefs.look === 'study' && before.prefs.mode === 'dark' && before.meta.dayHours === 0.5, `the values are kept (${JSON.stringify(before)})`);
      await open('data');
      check(await page.$('#view > .p5 #cp') && await page.$('#view > .p5 a[href="#import"]') && await page.$('#view > .p5 #restore') && await page.$('#view > .p5 #sout'), 'the data page has copy, import by hand, restore and sign out');
      const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), tap('#exp')]);
      const file = join(dir, `${name}.json`); await dl.saveAs(file);
      await tap('#sout'); check(await page.$eval('#sout b', e => /again|שוב/.test(e.textContent)), 'sign out asks for a second tap');
      await tap('a[href="#import"]'); await sleep(600);
      check(await pageName() === 'import', 'Import games by hand opens the import page');
      await rules('import');
      check(await page.$('#view > .p5 #fetchcc[data-key="enter"]'), 'Enter checks for new games');
      await page.click('#view #byfile > summary'); await page.click('#view #bypaste > summary'); await sleep(300);
      await rules('import-open');
      await back(); check(await pageName() === 'settings-data', `back from Import goes to the data page (${await pageName()})`);
      await back(); check(await pageName() === 'settings', 'and back again to Settings');
      check(await page.evaluate(l => localStorage.getItem('lang') === l, v.lang), 'the language is kept');

      await page.goto(`${url}/?dev${v.who === 'new' ? '&fresh' : ''}#today`); await page.reload(); await ready(); await sleep(900);
      await go('settings-data', 700);
      await page.evaluate(() => { document.querySelector('#restore').open = true; });
      await page.setInputFiles('#bkin2 input[type=file]', file);
      await page.waitForFunction(() => window.__backupLoaded, null, { timeout: 60000 }); await sleep(900);
      const after = await kept(page);
      check(JSON.stringify(after) === JSON.stringify(before), `after a reload and a restore everything is as it was (${JSON.stringify(after)} / ${JSON.stringify(before)})`);
      for (const sub of [...new Set([...picked.map(p => p[0]), ...switches.map(s => s[0])])]) {
        await open(sub);
        for (const [s, sel] of picked) if (s === sub) check(await attr(sel, 'aria-pressed') === 'true', `after a reload ${sub}: ${sel} is still marked`);
        for (const [s, sel, state] of switches) if (s === sub) check(await attr(sel, 'aria-checked') === state, `after a reload ${sub}: ${sel} is still ${state}`);
      }
      // the other language, from its page, at once
      await open('language');
      const other = v.lang === 'en' ? 'he' : 'en';
      await tap(`[data-l="${other}"]`); await sleep(900);
      check(await page.evaluate(o => localStorage.getItem('lang') === o && document.documentElement.dir === (o === 'he' ? 'rtl' : 'ltr'), other), 'the language changes at once');
      check(await pageName() === 'settings-language', 'and stays on the language page');
      await tap(`[data-l="${v.lang}"]`); await sleep(600);

      /* the four looks, light and dark */
      if (v.name === 'phone-en' && v.who === cases[0].who) {
        for (const look of ['club', 'arcade', 'study', 'classic']) for (const mode of ['light', 'dark']) {
          await open('look'); await tap(`.lookopt[data-pick="${look}"]`); await tap(`.opt[data-k="mode"][data-v="${mode}"]`); await tap('.opt[data-k="text"][data-v="m"]'); await sleep(700);
          await rules(`${look}-${mode}-look`);
          await go('settings', 500); await rules(`${look}-${mode}-settings`);
          await open('board'); await rules(`${look}-${mode}-board`);
          await open('data'); await rules(`${look}-${mode}-data`);
        }
      }
      check(!errs.list.length, `no errors (${errs.list.slice(0, 3).join(' | ')})`);
    } catch (e) { failures.push(`${name}: ${e.message.split('\n').slice(0, 6).join(' / ')}`); }
    await close();
    table.push({ variant: name, ...Object.fromEntries(['settings', ...SUBS, 'import'].map(k => [k, heights[k]])), secs: Math.round((Date.now() - t0) / 1000) });
  }
  console.table(table);
  if (!given) await browser.close();
  for (const f of failures) console.log('FAIL ' + f);
  return failures.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await settings6({ url: s.url, browser });
  await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
