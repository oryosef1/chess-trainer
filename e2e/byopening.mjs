// Games by opening (docs/specs/2027-01-01-games-by-opening.md): phone and computer, English and Hebrew. No games, the seed games (named), three
// games and one: the two views and the last one remembered, filters, search, an opening's page and back, a game opened from it, the usual
// mistake on a board and practised. With CT_BACKUP also the list of a backup. Shots (light and dark): e2e/shots/op-*, or CT_SHOTS.
//   CT_E2E=byopening node e2e/run.mjs      (CT_ONLY=phone-en picks a variant)
import { chromium } from 'playwright';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { hebrewLtrLines } from './hecheck.mjs';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, visibleEnglish, opponentNames, namedSeed, SHOTS } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = process.env.CT_SHOTS || SHOTS;
// no test reaches a chess site
const offline = ctx => ctx.route(/^https?:\/\/([\w.-]+\.)?(chess\.com|lichess\.org|lichess\.ovh)\//, r => r.abort());

// The seed's games, named, and two of them a second time: a repeated slip the deck would take (the seed has none). The Scandinavian one is then
// the most frequent and the dearest there ("Practise this"); the Scotch one comes after an inaccuracy played three times ("... repeated mistakes").
const AGAIN = ['0d52f1cf-f26e-11f1-aaa1-70a42501000f', '0ae5b566-f239-11f1-ac27-aeef6201000f'];
const seeds = page => page.route(/\/data\/games-seed\.json/, route => {
  const games = namedSeed(JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8')), 'rival');
  const again = AGAIN.map((id, i) => { const g = games.find(x => x.id === id); return { ...g, id: `again-${i}`, end: g.end - 1000 }; });
  return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([...games, ...again]) });
});

// one page at a time: on a computer the list and an opening's page stand side by side, each with its own rules
const measure = (page, name) => page.evaluate(name => {
  const root = document.querySelector(`.p5[data-page="${name}"]`); if (!root) return null;
  const vis = e => e.checkVisibility({ checkVisibilityCSS: true }) && e.getBoundingClientRect().width > 0;
  const scale = parseFloat(getComputedStyle(root).getPropertyValue('--desk-scale')) || 1, badSize = [];
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const n = walk.currentNode, el = n.parentElement;
    if (!n.textContent.trim() || el.closest('svg, .board') || !vis(el)) continue;
    const px = parseFloat(getComputedStyle(el).fontSize);
    if (![28, 20, 17, 14].some(s => Math.abs(px - s * scale) < 0.6)) badSize.push(`${px}px "${n.textContent.trim().slice(0, 24)}" .${el.className}`);
  }
  const small = [...root.querySelectorAll('button, a, summary')].filter(b => vis(b) && b.getBoundingClientRect().height < 43.5).map(b => `${b.textContent.trim().slice(0, 20)} ${Math.round(b.getBoundingClientRect().height)}`);
  const main = [...root.querySelectorAll('.t2main')].filter(b => vis(b) && !b.classList.contains('alt')).length;
  return { main, badSize: badSize.slice(0, 4), small: small.slice(0, 4) };
}, name);

export async function byopening({ url, browser: given } = {}) {
  const browser = given || await chromium.launch(), failures = [];
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  mkdirSync(OUT, { recursive: true });
  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const name = `${phone ? 'phone' : 'computer'}-${lang}`;
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').some(x => name.startsWith(x))) continue;
    const t0 = Date.now(), check = (cond, msg) => { if (!cond) failures.push(`${name}: ${msg}`); return !!cond; };
    const open = async (prefs = {}) => {
      const l = await launch({ phone, lang, baseURL: url, browser, prefs });
      await offline(l.ctx);
      if (!phone) await l.page.setViewportSize({ width: 1920, height: 1080 });
      return { ...l, errs: errors(l.page) };
    };
    const tools = page => {
      const go = async (h, wait = 700) => { await page.evaluate(h => { location.hash = h; }, h); await sleep(wait); };
      const hash = () => page.evaluate(() => location.hash);
      const pic = async label => {
        for (const scheme of ['light', 'dark']) { await page.emulateMedia({ colorScheme: scheme }); await sleep(350); await page.screenshot({ path: join(OUT, `op-${name}-${label}-${scheme}.png`), fullPage: phone }); }
        await page.emulateMedia({ colorScheme: 'light' }); await sleep(150);
      };
      // listPage false: the exercise's own screens (the deck's), which have their own rules (e2e/uirules.mjs)
      const rules = async (label, ignore = [], listPage = true) => {
        const m = listPage && await measure(page, /^(opening|one|his-opening)/.test(label) ? 'gamesopening' : 'games');
        if (listPage && check(m, `${label}: a page`)) {
          check(m.main <= 1, `${label}: at most one main button (${m.main})`);
          check(!m.badSize.length, `${label}: text sizes are 28/20/17/14 (${m.badSize.join(', ')})`);
          check(!m.small.length, `${label}: targets of 44 px (${m.small.join(', ')})`);
        }
        const h = await noHorizontalScroll(page); check(h.ok, `${label}: no sideways scroll (${h.scrollWidth} > ${h.clientWidth})`);
        if (lang === 'he' && listPage) { const ltr = await page.evaluate(hebrewLtrLines); check(!ltr.length, `${label}: Hebrew lines run right to left (${ltr.slice(0, 3).join(' | ')})`); }
        if (lang === 'he') { const en = await visibleEnglish(page, ignore, '#view'); check(!en.length, `${label}: no English (${en.slice(0, 4).join(' | ')})`); }
      };
      return { go, hash, pic, rules };
    };
    // what the list says: every row with its count, whether it is folded, its percentage
    const listOf = page => page.evaluate(() => {
      const root = document.querySelector('[data-page="games"] #glist'), S = window.__ct.S;
      return { rows: [...root.querySelectorAll('.p5op')].map(a => ({ href: a.getAttribute('href'), name: a.querySelector('b').textContent, n: +a.querySelector('small').textContent.match(/\d+/)?.[0] || 1,
        folded: !!a.closest('details'), pct: a.querySelector('.oppct')?.textContent || '', few: !!a.querySelector('.oppct.few'), bar: !!a.querySelector('.opbar') })),
        sides: [...root.querySelectorAll('.opside')].map(s => s.dataset.color), say: root.querySelector('#opsay')?.textContent || '', all: S.games.length };
    });

    /* no games */
    let l = await open({ gamesView: 'opening' });
    try {
      const { page } = l, { pic, rules } = tools(page);
      await page.goto(`${url}/?dev&fresh#games`); await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 }); await sleep(900);
      check(await page.$('#gimport') && !(await page.$('#gview')) && !(await page.$('.p5op')), 'no games: the import button, no views, no rows');
      await rules('none'); await pic('nogames');
      check(!l.errs.list.length, `no games: no errors (${l.errs.list.slice(0, 3).join(' | ')})`);
    } catch (e) { failures.push(`${name} no games: ${e.message.split('\n').slice(0, 6).join(' / ')}`); }
    await l.close();

    l = await open();
    try {
      const { page } = l, { go, hash, pic, rules } = tools(page);
      await seeds(page);
      await openApp(page, 'today');
      await page.evaluate(() => Object.assign(window.__ct.S.meta, { introDone: true, noMove: true, rankSeen: 99 }));
      await go('games');
      check(await page.evaluate(() => document.querySelector('#gview .on')?.dataset.v === 'day' && !!document.querySelector('.p5game') && !document.querySelector('.p5op')), 'By day is the view until he picks');
      await page.click('#gview [data-v="opening"]'); await sleep(900);
      let v = await listOf(page);
      check(v.sides.join() === 'w,b', `As White, then As Black (${v.sides})`);
      check(v.rows.reduce((a, r) => a + r.n, 0) === v.all, `every game is in one row (${v.rows.reduce((a, r) => a + r.n, 0)} of ${v.all})`);
      check(v.rows.every(r => r.folded ? r.n < 3 : r.n >= 3), 'under 3 games: folded');
      check(v.rows.every(r => /^\d+%$/.test(r.pct) && r.bar && r.few === r.n < 8), 'every row: a bar and a score, grey under 8 games');
      const scotch = await page.evaluate(() => window.__ct.S.games.filter(g => g.color === 'w' && /^Scotch-Game/.test(g.eco || '')).length);
      check(v.rows.find(r => r.href === '#games-opening-w-scotch_game')?.n === scotch, `the Scotch Game has its ${scotch} games`);
      check(v.say.includes('%'), `the sentence on the best and the weakest (${v.say})`);
      await rules('list', opponentNames()); await pic('list');
      await page.reload(); await page.waitForFunction(() => window.__boot === '' && document.querySelector('[data-page="games"]'), null, { timeout: 30000 }); await sleep(1200);
      check(await page.evaluate(() => document.querySelector('#gview .on')?.dataset.v === 'opening' && !!document.querySelector('.p5op')), 'the view is remembered');
      await page.evaluate(() => Object.assign(window.__ct.S.meta, { introDone: true, noMove: true, rankSeen: 99 }));
      // a fold stays open through an opening's page and Back
      await page.click('#glist .opside details > summary'); await sleep(300);
      await page.click('#glist .opside details .p5op'); await sleep(900);
      check((await hash()).startsWith('#games-opening-'), 'a folded opening opens');
      await page.click('#view [data-page="gamesopening"] .t2back'); await sleep(900);
      check(await page.evaluate(() => location.hash === '#games' && document.querySelector('#glist details')?.open), 'Back to the list, the fold still open');

      /* filters and search */
      await page.click('#gfind'); await sleep(300);
      await page.click('#gf [data-f="loss"]'); await sleep(700);
      let w = await listOf(page);
      const losses = await page.evaluate(() => window.__ct.S.games.filter(g => window.__ct.S.cls[g.id].score === 0).length);
      check(w.rows.reduce((a, r) => a + r.n, 0) === losses && w.rows.every(r => !r.pct && !r.bar) && !w.say, `Losses: the counts alone (${losses})`);
      await page.click('#gf [data-f="all"]'); await sleep(700);
      await page.fill('#gq', 'scotch'); await sleep(600);
      w = await listOf(page);
      check(w.rows.length === 1 && w.rows[0].n === scotch && !w.say && !!w.rows[0].pct, `a search for an opening leaves its row (${w.rows.map(r => r.name)})`);
      await page.fill('#gq', 'rival_3'); await sleep(600);
      const named = await page.evaluate(() => window.__ct.S.games.filter(g => g.opp.includes('rival_3')).length);
      w = await listOf(page); check(w.rows.reduce((a, r) => a + r.n, 0) === named, `a search for an opponent (${named})`);
      await page.fill('#gq', 'zzzzzz'); await sleep(500);
      check(await page.evaluate(() => !document.querySelector('.p5op') && !!document.querySelector('#glist .note')), 'a search with no match says so');
      await page.click('#gfind'); await sleep(700);
      w = await listOf(page); check(w.rows.reduce((a, r) => a + r.n, 0) === w.all, 'closing the panel brings all back');

      /* an opening's page */
      await page.click('.p5op[href="#games-opening-w-scotch_game"]'); await sleep(1500);
      const pageNow = () => page.evaluate(() => {
        const root = document.querySelector('[data-page="gamesopening"]');
        return root && { title: root.querySelector('h1').textContent, sum: root.querySelector('.opsum').textContent, out: root.querySelector('#opout')?.textContent || '', slip: root.querySelector('#opslip').textContent,
          board: !!root.querySelector('#opboard svg'), main: root.querySelector('#p5go')?.textContent || '', vars: root.querySelectorAll('.p5var').length, games: root.querySelectorAll('.p5game').length,
          more: !!root.querySelector('#opmoregames'), beside: !!document.querySelector('.dsk-list .p5op.dsk-cur') };
      });
      let o = await pageNow();
      check(o && o.title === 'Scotch Game', `the opening's page (${o?.title})`);
      check(o.sum.includes(`${scotch}`) && /%/.test(o.sum), `its score over ${scotch} games`);
      check(/[+−]\d/.test(o.out), `how he comes out of it (${o.out})`);
      check(o.board && /7\.Bxf7\+/.test(o.slip) && /7\.c3/.test(o.slip), `the usual mistake: the move, the better one, the board (${o.slip})`);
      check(o.main, 'the repeated mistakes have the main button');
      check(o.vars >= 2 && o.games === Math.min(15, scotch) && o.more === scotch > 15, `variations and the games (${o.vars}, ${o.games})`);
      if (!phone) check(o.beside, 'on a computer it opens beside the list, its row marked');
      await rules('opening', opponentNames()); await pic('opening');
      if (o.more) { await page.click('#opmoregames'); await sleep(500); check((await pageNow()).games === scotch, 'Show more: the rest of its games'); }
      // a game opened from it, and back
      const game = await page.evaluate(() => document.querySelector('[data-page="gamesopening"] .p5game').getAttribute('href'));
      await page.click(`[data-page="gamesopening"] .p5game[href="${game}"]`); await sleep(1300);
      check((await hash()) === game, 'a game opens from the page');
      await page.goBack(); await sleep(1500);
      check((await hash()) === '#games-opening-w-scotch_game' && !!(await pageNow()), 'Back returns to the opening');
      // the position on the board
      await page.click('#opsee'); await sleep(1800);
      check((await hash()) === '#analysis' && await page.evaluate(() => window.__tb.chess.fen().startsWith('r1bqk2r/pppp1ppp/2n5/2b1P3/2Bp2n1/5N2/PPP2PPP/RNBQ1RK1 w')), 'Open on the board shows that position');
      await page.goBack(); await sleep(1500);
      check(!!(await pageNow()), 'and Back returns');

      /* practise this: in the Scotch Game the repeated inaccuracy has no exercise, the repeated blunder after it has one */
      const cards = () => page.evaluate(() => Object.values(window.__ct.S.deck).filter(x => x.kind === 'pos').map(x => ({ id: x.id, due: x.due, step: x.step, reps: x.reps })));
      const atPos = start => page.evaluate(f => window.__tb.chess.fen().startsWith(f), start);
      const playBest = async () => {
        const best = await page.evaluate(() => window.__ct.fixNow.best);
        await page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [best.slice(0, 2), best.slice(2, 4)]);
        await page.waitForSelector('#cont', { timeout: 30000 }); await sleep(500);
        await page.click('#cont'); await sleep(900);
      };
      const run = async (label, shot) => {
        const before = await cards();
        await page.click('#p5go'); await sleep(1500);
        check((await hash()).startsWith('#games-practise-') && !!(await page.$('#view .board')), `${label}: the exercise opens`);
        if (shot) { await rules('practise', opponentNames(), false); await pic('practise'); }
        const total = await page.evaluate(() => +(document.querySelector('.topbar .cnt')?.textContent.split('/')[1] || 1));
        for (let i = 0; i < total; i++) await playBest();
        const after = await cards(), made = after.filter(c => !before.some(b => b.id === c.id));
        check(made.length === total && made.every(c => /^p-/.test(c.id) && c.step >= 0 && c.due > new Date().toISOString().slice(0, 10)), `${label}: each position is a card that comes back (${total}: ${JSON.stringify(made)})`);
        check(await page.$('#opdone'), `${label}: the end of the exercise`);
        if (shot) { await rules('practised', opponentNames(), false); await pic('practised'); }
        await page.click('#opdone'); await sleep(1500);
        check(!!(await pageNow()), `${label}: Done returns to the opening`);
      };
      const others = await page.evaluate(() => document.querySelector('#p5go').textContent);
      check(lang === 'he' ? /החוזרות/.test(others) : others === 'Practise your repeated mistakes', `the button says the shown one is not in it (${others})`);
      await run('Scotch', false);
      await page.click('#view [data-page="gamesopening"] .t2back'); await sleep(900);
      check(await page.evaluate(() => location.hash === '#games' && !!document.querySelector('.p5op')), 'Back to the list, by opening');
      await page.click('.p5op[href="#games-opening-b-scandinavian_defense"]'); await sleep(1500);
      const label = await page.evaluate(() => document.querySelector('#p5go')?.textContent || '');
      check(lang === 'he' ? label === 'תרגל את זה' : label === 'Practise this', `"Practise this" (${label})`);
      await rules('opening2', opponentNames()); await pic('opening-practise');
      await page.click('#opsee'); await sleep(1500);
      const shown = await page.evaluate(() => window.__tb.chess.fen().split(' ').slice(0, 2).join(' '));
      await page.goBack(); await sleep(1500);
      await page.click('#p5go'); await sleep(1500);
      check(await atPos(shown), 'the position on the page is asked first');
      // leaving before an answer makes no card
      const had = (await cards()).length;
      await page.click('.topbar .x'); await sleep(1500);
      check((await cards()).length === had && !!(await pageNow()), 'Back from the exercise: the opening, and no card');
      await run('Scandinavian', true);
      await page.click('#view [data-page="gamesopening"] .t2back'); await sleep(900);
      // an address of no opening
      await go('games-opening-w-nothing', 900); check((await hash()) === '#games', 'an unknown opening lands on Games');

      /* few games, one game */
      await page.evaluate(() => { const S = window.__ct.S; window.__all = S.games.slice(); const s = S.games.filter(g => g.color === 'w' && /^Scotch-Game/.test(g.eco || '')).slice(0, 2), b = S.games.filter(g => g.color === 'b' && /^Alekhines/.test(g.eco || '')).slice(0, 4); S.games.splice(0, S.games.length, ...[...s, ...b].sort((x, y) => y.end - x.end)); });
      await go('train', 400); await go('games', 900);
      w = await listOf(page);
      check(w.rows.length === 2 && w.rows.every(r => r.few && !r.folded) && !w.say, `few games: grey, nothing folded, no sentence (${JSON.stringify(w.rows.map(r => [r.n, r.few, r.folded]))})`);
      await rules('few', opponentNames()); await pic('few');
      await page.evaluate(() => { const S = window.__ct.S; S.games.splice(0, S.games.length, window.__all.find(g => g.color === 'w' && /^Scotch-Game/.test(g.eco || ''))); });
      await go('train', 400); await go('games', 900);
      w = await listOf(page); check(w.rows.length === 1 && w.rows[0].n === 1 && w.sides.join() === 'w', 'one game: one row');
      await page.click('.p5op'); await sleep(1500);
      o = await pageNow(); check(o && !o.out && !o.slip && !o.main && o.games === 1, 'one game: its score and itself, no claim');
      await rules('one', opponentNames()); await pic('one');
      check(!l.errs.list.length, `no errors (${l.errs.list.slice(0, 3).join(' | ')})`);
    } catch (e) { failures.push(`${name}: ${e.message.split('\n').slice(0, 6).join(' / ')}`); }
    await l.close();

    if (backup) {
      l = await open({ gamesView: 'opening' });
      try {
        const { page } = l, { go, pic, rules } = tools(page);
        await openApp(page, 'today'); await loadBackup(page, backup);
        await page.evaluate(() => Object.assign(window.__ct.S.meta, { introDone: true, noMove: true, rankSeen: 99 }));
        await go('games', 1200);
        const v = await listOf(page); check(v.rows.reduce((a, r) => a + r.n, 0) === v.all, `backup: every game in one row (${v.all})`);
        await rules('his', opponentNames()); await pic('his-list');
        await page.click('.p5op'); await sleep(1500);
        await rules('his-opening', opponentNames()); await pic('his-opening');
        check(!l.errs.list.length, `backup: no errors (${l.errs.list.slice(0, 3).join(' | ')})`);
      } catch (e) { failures.push(`${name} backup: ${e.message.split('\n').slice(0, 6).join(' / ')}`); }
      await l.close();
    }
    console.log(`${name}: ${Math.round((Date.now() - t0) / 1000)} s`);
  }
  if (!given) await browser.close();
  for (const f of failures) console.log('FAIL ' + f);
  return failures.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await byopening({ url: s.url, browser });
  await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
