// Games, Learn and Profile (docs/specs/2026-12-22-ui-plan.md, step 5): a phone and a 3440 computer, English and Hebrew, a new empty
// profile and (with CT_BACKUP) his. On every page: at most one main button and one quiet one beside it, text sizes 28/20/17/14, no sideways
// scroll, no English in Hebrew. Games: a main button only when a game waits for review, 15 rows and "Show more", at most 2 phone screens
// before it, filters and search behind one button, a reviewed and an unreviewed game, one tap opens the review. Learn: five rows, each page
// back to Learn. Profile: the order, a weak spot opens for training. Every old address lands on its page. Shots: e2e/shots/p5-*.
//   CT_BACKUP=... CT_E2E=pages5 node e2e/run.mjs      (CT_ONLY=phone-en picks a variant)
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
// every old address of these pages -> the page it lands on (data-page of js/gamesui.js pageHtml), or a selector
const OLD = {
  train: 'learn', puzzles: 'puzzles', tactics: 'puzzles', 'tr-tactics': 'puzzles', 'tr-calc': 'puzzles', 'tr-see': 'puzzles', 'tr-mine': 'puzzles',
  'tr-endgames': 'endgames', 'tr-lessons': 'lessons', endgames: 'endgames', lessons: 'lessons', models: 'mastergames', games: 'games', me: 'profile',
  progress: 'profile', 'tr-play': '.pagehead h1', extras: '.pagehead h1', trades: '.topbar', rookend: '.topbar', villains: '.topbar', analysis: '.board',
  import: '#view input', 'me-weeks': '.topbar', 'me-ratings': '#me-ratings', 'me-level': '.topbar', 'me-lines': '.topbar', 'me-spots': '.topbar',
  'me-data': 'settings-data', settings: 'settings', 'me-skills': '.topbar', week: '#view h1, #view h2', structure: 'structure',
};

const measure = page => page.evaluate(() => {
  const root = document.querySelector('#view .p5'); if (!root) return null;
  const vis = e => e.checkVisibility({ checkVisibilityCSS: true }) && e.getBoundingClientRect().width > 0;
  const scale = parseFloat(getComputedStyle(root).getPropertyValue('--desk-scale')) || 1;
  const sizes = new Set(), badSize = [], walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const n = walk.currentNode, el = n.parentElement;
    if (!n.textContent.trim() || el.closest('svg') || !vis(el)) continue;
    const px = parseFloat(getComputedStyle(el).fontSize); sizes.add(Math.round(px * 10) / 10);
    if (![28, 20, 17, 14].some(s => Math.abs(px - s * scale) < 0.6)) badSize.push(`${px}px "${n.textContent.trim().slice(0, 24)}" .${el.className}`);
  }
  // buttons that are not rows: a row (.item), a filter chip, the back arrow and the Profile / light-dark buttons are not the page's buttons
  const buttons = [...root.querySelectorAll('button, a.btn')].filter(b => vis(b) && !b.matches('.item, .t2back, .probtn, .modebtn') && !b.closest('.chips, .syncpill, .chk, .fprow, .banner, summary'));
  return { main: buttons.filter(b => !b.matches('.alt, .ghost')).map(b => b.textContent.trim()), quiet: buttons.filter(b => b.matches('.alt, .ghost')).map(b => b.textContent.trim()), sizes: [...sizes].sort((a, b) => b - a), badSize: badSize.slice(0, 4) };
});

export async function pages5({ url, browser: given } = {}) {
  const browser = given || await chromium.launch(), failures = [], rows = [];
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) console.log('pages5: no CT_BACKUP, only the empty profile is checked');
  for (const phone of [true, false]) for (const lang of ['en', 'he']) for (const who of ['new', 'his']) {
    const name = `${phone ? 'phone' : 'computer'}-${lang}-${who}`;
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').some(x => name.startsWith(x))) continue;
    if (who === 'his' && !backup) continue;
    const t0 = Date.now(), check = (cond, msg) => { if (!cond) failures.push(`${name}: ${msg}`); return !!cond; };
    const { page, close } = await launch({ phone, lang, baseURL: url, browser, wide: !phone });
    try {
      const errs = errors(page);
      // a new profile is a stranger's (?dev&fresh: no username, no games, nothing saved)
      if (who === 'new') { await page.goto(`${url}/?dev&fresh#today`); await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 }); await sleep(900); }
      else { await openApp(page, 'today'); await loadBackup(page, backup); }
      // (a new account is spared some drills and pages, js/lite.js: e2e/firstrun.mjs checks that. This sweep is about every row, so the new profile shows everything)
      await page.evaluate(all => Object.assign(window.__ct.S.meta, { introDone: true, noMove: true, rankSeen: 99 }, all ? { showAll: true } : {}), who === 'new');
      const go = async (h, wait = 700) => { await page.evaluate(h => { location.hash = h; }, h); await sleep(wait); };
      const pageName = () => page.evaluate(() => document.querySelector('#view [data-page]')?.dataset.page || '');
      const ignore = who === 'his' ? opponentNames() : [];
      const rules = async label => {
        const m = await measure(page);
        if (check(m, `${label}: the page is one of step 5`)) {
          check(m.main.length <= 1, `${label}: at most one main button (${m.main.join(' | ')})`);
          check(m.quiet.length <= 1, `${label}: at most one quiet button (${m.quiet.join(' | ')})`);
          check(!m.badSize.length, `${label}: text sizes are 28/20/17/14 (${m.badSize.join(', ')})`);
        }
        const h = await noHorizontalScroll(page); check(h.ok, `${label}: no sideways scroll (${h.scrollWidth} > ${h.clientWidth})`);
        if (lang === 'he') { const en = await visibleEnglish(page, ignore, '#view .p5'); check(!en.length, `${label}: no English (${en.slice(0, 4).join(' | ')})`); }
        await shot(page, `p5-${name}-${label}`);
      };

      /* Games */
      await go('games'); check(await pageName() === 'games', 'the Games tab is the games page');
      await rules('games');
      const g = () => page.evaluate(() => {
        const root = document.querySelector('[data-page="games"]'), more = root.querySelector('#gmore'), S = window.__ct.S;
        return { n: root.querySelectorAll('.p5game').length, all: S.games.length, more: !!more, moreAt: more ? Math.round(more.getBoundingClientRect().top + scrollY) : 0, vh: innerHeight,
          review: root.querySelector('#greview')?.dataset.rid || '', first: root.querySelector('.p5game')?.getAttribute('href') || '', reviewed: root.querySelectorAll('.p5side.reviewed').length,
          waiting: root.querySelectorAll('.p5side.review').length, panel: !root.querySelector('#gpanel')?.hidden, analysis: !!root.querySelector('a[href="#analysis"]'), imp: !!root.querySelector('a[href="#import"]'), find: !!root.querySelector('#gfind'),
          res: [...root.querySelectorAll('.p5res')].map(e => e.dataset.res.split(' ')[0]) };
      });
      let v = await g();
      if (who === 'new') {
        check(v.all === 0 && v.n === 0, `an empty profile has no games (${v.all})`);
        check(await page.$('#gimport'), 'an empty profile: the main button imports games');
        check(v.analysis && !v.find, 'an empty profile: the Analysis board row, nothing to filter');
        await page.click('#gimport'); await sleep(600); check(await page.evaluate(() => location.hash) === '#import', 'the button opens the import page');
      } else {
        check(v.n === Math.min(15, v.all), `the first 15 games (${v.n} of ${v.all})`);
        check(v.analysis && v.imp && v.find && !v.panel, 'Analysis board and Import are rows; filters are behind one button');
        check(v.res.every(r => ['win', 'loss', 'draw'].includes(r)), 'every row shows its result');
        if (phone && v.more) check(v.moreAt <= 2 * v.vh, `at most 2 phone screens before "Show more" (${v.moreAt} of ${v.vh})`);
        row.screens = +(v.moreAt / v.vh).toFixed(2);
        if (v.more) { await page.click('#gmore'); await sleep(400); const w = await g(); check(w.n === Math.min(30, w.all), `"Show more" adds 15 (${w.n})`);
          if (!phone) check(await page.evaluate(() => { const a = document.querySelector('.dsk-list'); return !a || !a.dataset.cur || a.querySelectorAll('.dsk-cur').length === 1; }), 'the open game keeps its mark in the list after "Show more"'); }
        // filters and search
        await page.click('#gfind'); await sleep(300); check((await g()).panel, 'the button opens filters and search');
        await rules('games-filters');
        await page.click('#gf [data-f="loss"]'); await sleep(600);
        v = await g(); check(v.res.length > 0 && v.res.every(r => r === 'loss'), `the Losses filter shows losses only (${[...new Set(v.res)]})`);
        check(v.panel, 'the panel stays open with a filter on');
        const opp = await page.evaluate(() => document.querySelector('[data-page="games"] .p5game bdi').textContent);
        await page.fill('#gq', opp); await sleep(500);
        v = await g(); check(v.n >= 1 && v.n < v.all, `the search narrows the list (${v.n})`);
        await page.fill('#gq', 'zzzzzz'); await sleep(400); check((await g()).n === 0, 'a search with no match says so');
        await page.click('#gfind'); await sleep(500); v = await g(); check(!v.panel && v.n === Math.min(15, v.all), 'closing the panel clears the search and the filter');
        // a reviewed and an unreviewed game
        const ids = await page.evaluate(() => { const S = window.__ct.S, top = [...document.querySelectorAll('[data-page="games"] .p5game')].map(a => a.getAttribute('href').slice(6));
          const id = rid => S.games.find(x => x.rid === rid).id; const a = id(top[0]), b = id(top[1]);
          S.imported.add(a); S.reviews[a] = { id: a, flags: {}, done: true, at: Date.now() }; delete S.reviews[b]; return { a: top[0], b: top[1] }; });
        await go('train', 300); await go('games');
        v = await g(); check(v.reviewed >= 1, 'a reviewed game says so on its row');
        check(await page.evaluate(h => document.querySelector(`[data-page="games"] .p5game[href="#game-${h}"] .p5side`)?.classList.contains('reviewed'), ids.a), 'the reviewed game is marked');
        await page.evaluate(() => { const S = window.__ct.S; const g = S.games[0]; S.imported.add(g.id); delete S.reviews[g.id]; });
        await go('train', 300); await go('games'); v = await g();
        check(await page.evaluate(() => { const g = window.__ct.S.games[0]; return document.querySelector('[data-page="games"] #greview')?.dataset.rid === g.rid; }), 'a game that waits: "Review your last game" opens it');
        await rules('games-waiting');
        // on a computer that game is open beside the list already, with its own Start review: the list does not offer it a second time
        const beside = await page.evaluate(() => { const b = document.querySelector('#greview'); return !b.offsetParent && document.querySelector('.dsk-list .dsk-cur')?.getAttribute('href') === '#game-' + b.dataset.rid && !!document.querySelector('main#view > #kr-start'); });
        if (beside) await page.click('.dsk-list .dsk-cur'); else await page.click('#greview');
        await sleep(900); check(await page.evaluate(() => location.hash.startsWith('#game-')), 'the button opens the review');
        await go('games');
        await page.evaluate(() => { const S = window.__ct.S; for (const g of S.games.slice(0, 40)) S.reviews[g.id] = { id: g.id, flags: {}, done: true, at: Date.now() }; });
        await go('train', 300); await go('games');
        check(!(await page.$('[data-page="games"] #greview')), 'nothing waits: no main button');
        await page.click(`[data-page="games"] .p5game[href="#game-${ids.b}"]`); await sleep(900);
        check(await page.evaluate(() => location.hash.startsWith('#game-')), 'one tap on a row opens the game');
      }

      /* Learn: its four pages and the coach */
      await go('train'); check(await pageName() === 'learn', 'the Learn tab');
      const rowsNow = await page.evaluate(() => [...document.querySelectorAll('[data-page="learn"] .p5list a')].map(a => a.getAttribute('href')));
      check(rowsNow.join() === '#puzzles,#structure,#endgames,#lessons,#play', `exactly five rows (${rowsNow})`);
      check(await page.evaluate(() => !!document.querySelector('[data-page="learn"] #p5go, [data-page="learn"] .p5done')), 'the next item or "done"');
      await rules('learn');
      for (const [hash, want] of [['puzzles', 'puzzles'], ['endgames', 'endgames'], ['lessons', 'lessons']]) {
        await go('train', 400);
        await page.click(`[data-page="learn"] a[href="#${hash}"]`); await sleep(900);
        check(await pageName() === want, `the ${want} row opens its page`);
        await rules(want);
        await page.click('#view .t2back'); await sleep(600);
        check(await pageName() === 'learn', `${want}: back goes to Learn`);
      }
      // Structures: the row says how far the week is (also with no Sicilian switched on) and opens the structure of the week, which has
      // the master games as a row; both lead back
      const tile = await page.evaluate(() => document.querySelector('[data-page="learn"] a[href="#structure"]')?.textContent || '');
      check(lang === 'he' ? /\d מתוך 7/.test(tile) : /\d of 7 done/.test(tile), `the Structures row says N of 7 done (${tile})`);
      await page.click('[data-page="learn"] a[href="#structure"]'); await sleep(1200);
      check(await page.$('#view a.item[data-day]'), 'the Structures row opens the structure of the week');
      await page.click('#view a.item[href="#models"]'); await sleep(900);
      check(await pageName() === 'mastergames', 'the master games open from the structure page');
      await rules('mastergames');
      await page.click('#view .t2back'); await sleep(900);
      check(await page.$('#view a.item[data-day]'), 'back from the master games lands on the structure page');
      await page.click('#view .t2back'); await sleep(900);
      check(await pageName() === 'learn', 'closing the structure page lands on Learn');
      // the 5 slow puzzles stay reachable from Puzzles
      await go('puzzles');
      check(await page.$('[data-page="puzzles"] a[href="#slow"]'), 'Puzzles has the 5 slow puzzles');
      // a fold opens, stays open, and a row in it works
      await go('puzzles');
      const folds = await page.evaluate(() => [...document.querySelectorAll('[data-page="puzzles"] details')].map(d => [d.dataset.k, d.open]));
      check(folds.map(f => f[0]).join() === 'tactics,calc,see,mine', `the four groups of drills (${folds.map(f => f[0])})`);
      await page.click('[data-page="puzzles"] details[data-k="calc"] > summary'); await sleep(300);
      check(await page.evaluate(() => document.querySelector('details[data-k="calc"]').open), 'a group opens');
      await rules('puzzles-open');
      await go('tr-see'); check(await page.evaluate(() => document.querySelector('details[data-k="see"]')?.open), '#tr-see opens See it blind');
      await go('puzzles');
      await page.click('[data-page="puzzles"] [data-act="mix"]').catch(async () => { await page.click('[data-page="puzzles"] details[data-k="tactics"] > summary'); await page.click('[data-page="puzzles"] [data-act="mix"]'); });
      await sleep(1500); check(await page.$('#view .board'), 'mixed puzzles open a board');
      // the main button of Learn starts something
      await go('train');
      if (await page.$('[data-page="learn"] #p5go')) { await page.click('[data-page="learn"] #p5go'); await sleep(1800); check(await pageName() !== 'learn', 'the main button of Learn starts the item'); }

      /* Profile */
      await go('games'); await page.click('#view .probtn'); await sleep(700);
      check(await pageName() === 'profile', 'the round button opens Profile');
      await rules('profile');
      const me = await page.evaluate(() => ({ ids: [...document.querySelectorAll('#mepage > section')].map(s => s.id), rows: [...document.querySelectorAll('#me-details a')].map(a => a.getAttribute('href')),
        spots: document.querySelectorAll('#me-focus [data-fz]').length, screens: document.documentElement.scrollHeight / innerHeight }));
      check(me.ids.filter(i => i !== 'me-focus').join() === 'me-top,me-week,me-skill,me-details', `rating, the week, the skills, the rows (${me.ids})`);
      for (const h of ['#me-spots', '#me-weeks', '#me-ratings', '#me-level', '#extras', '#settings']) check(me.rows.includes(h), `Profile has the row ${h}`);
      await go('settings'); check(await page.$('#view a[href="#settings-data"]'), 'Your data is reached through Settings'); await go('me');
      check(me.spots <= 3, `at most 3 weak spots (${me.spots})`);
      row.profile = +me.screens.toFixed(2);
      if (me.spots) {
        const before = await page.evaluate(() => location.hash);
        await page.click('#me-focus [data-fz]'); await sleep(1800);
        check(await page.evaluate(b => location.hash !== b || !document.querySelector('[data-page="profile"]'), before), 'one tap on a weak spot starts training it');
        await go('me');
      }
      await page.click('#me-details a[href="#extras"]'); await sleep(600);
      check(await page.$('#view a.item[href="#play"]'), 'Extras has Play the coach'); check(await page.$('#view a.item[href="#trophies"]'), 'Extras has the trophy wall');

      /* every old address */
      for (const [hash, want] of Object.entries(OLD)) {
        await go('today', 250); await go(hash, 800);
        // a page of Settings: the last page drawn, as on a wide computer Profile's list stands beside it
        const last = () => page.evaluate(() => [...document.querySelectorAll('#view [data-page]')].at(-1)?.dataset.page || '');
        const ok = /^settings(-[a-z]+)?$/.test(want) ? await last() === want : /^[a-z]+$/.test(want) ? await pageName() === want : !!(await page.$(`#view ${want.replace(/^#view /, '')}`)) || !!(await page.$(want));
        check(ok, `#${hash} lands on ${want} (${await page.evaluate(() => document.querySelector('#view [data-page]')?.dataset.page || document.querySelector('#view h1, #view h2, .topbar .tt b')?.textContent || '')})`);
      }
      check(!errs.list.length, `no errors (${errs.list.slice(0, 3).join(' | ')})`);
    } catch (e) { failures.push(`${name}: ${e.message.split('\n').slice(0, 6).join(' / ')}`); }
    await close();
    rows.push({ variant: name, ...row, secs: Math.round((Date.now() - t0) / 1000) });
    Object.keys(row).forEach(k => delete row[k]);
  }
  console.table(rows);
  if (!given) await browser.close();
  for (const f of failures) console.log('FAIL ' + f);
  return failures.length;
}
const row = {};

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await pages5({ url: s.url, browser });
  await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
