// The opening explorer ("what people play here", js/explorer.js, data/explorer/): on the analysis board after 1.e4 the panel lists the moves; a tap plays one; the band chips
// switch the numbers; a position past the data says so; nothing is fetched at app start; and once a shard is fetched the panel works offline (service worker, cache-first).
// Phone and the 3440 monitor, English and Hebrew. Shots explorer-{phone,3440}-{en,he}. With CT_BACKUP also the game review's step-through.
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames, barClick, openRvMore } from './helpers.mjs';
import { existsSync } from 'node:fs';
import { bandFor } from '../js/explorer.js';

const sleep = (page, ms) => page.waitForTimeout(ms);
const mv = (page, from, to) => page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [from, to]);
const go = async (page, h, ms = 1500) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(page, ms); };
const HE = /[֐-׿]/;
// scroll so that the panel sits in the free band between the phone's sticky board and its action bar (on the monitor it is beside the board already)
const band = (page, sel) => page.evaluate(q => { const e = document.querySelector(q); const r = e.getBoundingClientRect(); if (innerWidth < 700) window.scrollTo(0, Math.max(0, scrollY + r.top - 540)); else e.scrollIntoView({ block: 'nearest' }); }, sel).then(() => sleep(page, 350));
const rows = page => page.evaluate(() => [...document.querySelectorAll('#expl .expm')].map(b => ({ san: b.dataset.san, share: parseFloat(b.querySelector('.expsh')?.textContent), w: b.querySelector('.expbar .w')?.style.width, d: b.querySelector('.expbar .d')?.style.width, l: b.querySelector('.expbar .b')?.style.width })));
const foot = page => page.evaluate(() => { const f = document.querySelector('#expl .expfoot bdi'); return f ? +f.textContent.replace(/,/g, '') : 0; });
const shardReqs = (list, page) => page.on('request', r => { if (/\/data\/explorer\//.test(r.url()) || /\/js\/explorer\.js/.test(r.url())) list.push(r.url().replace(/^.*\/(data|js)\//, '$1/')); });

export async function explorer({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  const rowsOut = [], fails = [];
  const check = (dev, name, ok, info = '') => { rowsOut.push({ dev, check: name, ok: ok ? 'yes' : 'NO', info: String(info).slice(0, 110) }); if (!ok) fails.push(`${dev} ${name}: ${info}`); };
  for (const wide of [false, true]) for (const lang of ['en', 'he']) {
    const phone = !wide, dev = (phone ? 'phone' : '3440') + (lang === 'he' ? '-he' : ''), sfx = phone ? 'phone' : '3440', en = lang === 'en';
    const { page, close } = await launch({ phone, wide, lang, baseURL: url, browser });
    const errs = errors(page), reqs = []; shardReqs(reqs, page);
    try {
      await openApp(page, 'today'); await sleep(page, 1200);
      for (const h of ['train', 'games', 'openings', 'today']) await go(page, h, 700);
      check(dev, 'no shard (and no explorer module) is requested at app start or on the other screens', reqs.length === 0, reqs.join(' '));
      // the default band follows the profile's rating: 1250 -> 1000-1400
      // (the dev profile has his games, so the level is the middle of their ratings; with none it would be selfRating)
      const level = await page.evaluate(() => { const e = window.__ct.S.games.slice(0, 30).map(g => g.myElo).filter(Boolean).sort((a, b) => a - b); return e.length ? e[e.length >> 1] : (window.__ct.S.meta.selfRating = 1250); });
      await go(page, 'analysis', 1500);
      check(dev, 'the analysis board alone fetches nothing before the panel is on screen or after it: the start position loads its own shard only', reqs.filter(r => /explorer\/s/.test(r)).length <= 1, reqs.join(' '));
      await mv(page, 'e2', 'e4'); await sleep(page, 700);
      await page.waitForSelector('#expl .expm', { timeout: 20000 });
      await band(page, '#expl');
      let r = await rows(page);
      const bandOn = await page.evaluate(() => document.querySelector('#expl .expbands .on')?.dataset.b);
      check(dev, 'after 1.e4 the panel lists the moves with their share and a W/D/L bar (e5 and c5 among them)', r.length >= 4 && r.some(x => x.san === 'e5') && r.some(x => x.san === 'c5') && r.every(x => x.share > 0 && x.w && x.d && x.l), JSON.stringify(r.slice(0, 4)));
      check(dev, 'the default band is the one around the profile\'s rating (' + level + ')', bandOn === String(bandFor(level)), bandOn);
      check(dev, 'the rows are sorted most played first', r.every((x, i) => !i || r[i - 1].share >= x.share), r.map(x => x.share).join(','));
      const low = await page.evaluate(() => [...document.querySelectorAll('#expl .expbands button')].filter(b => b.getBoundingClientRect().height < 39.5).map(b => b.textContent));
      check(dev, 'the rating chips are at least 40 px high', low.length === 0, low.join(' | '));
      const src = await page.evaluate(() => (document.documentElement.dir === 'rtl' ? document.querySelector('#expl .expsrc')?.textContent || '' : ''));
      check(dev, 'in Hebrew the date of the opening data is in Hebrew', !/\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/.test(src), src);
      const n0 = await foot(page);
      const panel = await page.evaluate(() => document.querySelector('#expl').innerText);
      check(dev, en ? 'English: heading, band chips, games count' : 'Hebrew: heading, band chips, games count', en ? /What people play here/.test(panel) && /1000–1400/.test(panel) && /games reached this position/.test(panel) : HE.test(panel) && /1000–1400/.test(panel), panel.replace(/\n/g, ' | '));
      // SAN stays left-to-right inside the Hebrew page
      const bidi = await page.evaluate(() => [...document.querySelectorAll('#expl .expsan')].every(e => e.tagName === 'BDI' && e.getAttribute('dir') === 'ltr'));
      check(dev, 'every move is a left-to-right <bdi>', bidi);
      await shot(page, `explorer-${sfx}-${en ? 'en' : 'he'}`);
      if (!en) { const e = await visibleEnglish(page, opponentNames(), '#expl'); check(dev, 'no English left in the panel', e.length === 0, e.join(' | ')); }
      if (phone) { const s = await noHorizontalScroll(page); check(dev, 'no horizontal scroll', s.ok, `${s.scrollWidth}>${s.clientWidth}`); }
      // the band switch: another band's numbers
      await page.click('#expl .expbands [data-b="2"]'); await sleep(page, 500);
      const r2 = await rows(page), n2 = await foot(page), on2 = await page.evaluate(() => document.querySelector('#expl .expbands .on')?.dataset.b);
      check(dev, 'the band chips switch the numbers (1800-2300: other counts, its chip pressed)', on2 === '2' && n2 > 0 && n2 !== n0 && r2.length >= 3, `${on2} ${n0} -> ${n2}`);
      await page.click('#expl .expbands [data-b="3"]'); await sleep(page, 500);
      const nAll = await foot(page);
      check(dev, 'All ratings has the most games (more than any one band)', nAll > n0 && nAll > n2, `${n0} ${n2} ${nAll}`);
      // a tap on a move plays it on the board; then the panel is for the new position
      await band(page, '#expl');
      // on the phone he has scrolled on into the list: the panel's heading is behind the board
      if (phone) await page.evaluate(() => window.scrollBy(0, document.querySelector('#expl').getBoundingClientRect().top - document.querySelector('.boardwrap').getBoundingClientRect().bottom + 60));
      await page.click('#expl .expm[data-san="c5"]'); await sleep(page, 900);
      await page.waitForSelector('#expl .expm[data-san="Nf3"]', { timeout: 20000 });
      const st = await page.evaluate(() => ({ moves: [...document.querySelectorAll('#mv button')].map(b => b.textContent.replace(/\s+/g, '')), cur: document.querySelector('#mv .cur')?.textContent.replace(/\s+/g, '') }));
      const r3 = await rows(page);
      check(dev, 'tapping c5 plays it on the analysis board (2 moves in the list, c5 current)', st.moves.length === 2 && /c5/.test(st.cur || ''), JSON.stringify(st));
      check(dev, 'after 1.e4 c5 the panel is for the new position and 2.Nf3 is the most played move', r3[0] && r3[0].san === 'Nf3', JSON.stringify(r3.slice(0, 3)));
      if (phone) {
        const at = await page.evaluate(() => ({ top: Math.round(document.querySelector('#expl').getBoundingClientRect().top), board: Math.round(document.querySelector('.boardwrap').getBoundingClientRect().bottom) }));
        check(dev, 'after the tap the new position\'s moves are read from the top, under the board', at.top >= at.board - 2, JSON.stringify(at));
      }
      // the ⚙ option "Opening explorer": off hides the panel at once, on shows it again
      await page.evaluate(() => window.scrollTo(0, 0)); await barClick(page, '.topbar .aopt'); await sleep(page, 300);
      await page.click('#aopts [data-ao="anaExplorer"]'); await sleep(page, 400);
      const hid = await page.evaluate(() => getComputedStyle(document.querySelector('#expl')).display === 'none');
      await page.click('#aopts [data-ao="anaExplorer"]'); await sleep(page, 800);
      const back = await page.evaluate(() => getComputedStyle(document.querySelector('#expl')).display !== 'none' && !!document.querySelector('#expl .expm'));
      check(dev, 'the Opening explorer option hides the panel at once and shows it again', hid && back, `${hid} ${back}`);
      await page.click('#aoptx'); await sleep(page, 300);
      // past the data: a made-up endgame
      await page.evaluate(() => window.scrollTo(0, 0)); await page.click('#apos'); await sleep(page, 300);
      await page.fill('#pfen', '8/8/4k3/8/8/4K3/4P3/8 w - - 0 1'); await page.click('#pset'); await sleep(page, 1200);
      await page.waitForSelector('#expl .expmsg', { timeout: 20000 });
      const none = await page.evaluate(() => document.querySelector('#expl').innerText);
      check(dev, 'past the data the panel says "Not enough games here"', en ? /Not enough games here/.test(none) : HE.test(none) && !/[A-Za-z]{4}/.test(none.replace(/lichess\.org|\d/g, '')), none.replace(/\n/g, ' | '));
      check(dev, 'no page errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
      errs.clear();
      // the game review's step-through (his backup): a panel at the opening, tapping a move opens it as a line
      if (backup && en && phone) {
        await loadBackup(page, backup);
        const rid = await page.evaluate(() => window.__ct.S.games[0].rid);
        await go(page, 'game-' + rid + '-full', 2500); await page.click('#rv-start'); await sleep(page, 1200);
        await page.click('#next, #nextm').catch(() => {}); await sleep(page, 800);
        await openRvMore(page); // (the panel is under More)
        await page.evaluate(() => document.querySelector('#rv-exp')?.scrollIntoView({ block: 'center' })); // (on a phone the panel stands below the move list, and is fetched when it comes on screen)
        const ok = await page.waitForSelector('#rv-exp .expm', { timeout: 20000 }).then(() => true, () => false);
        check(dev, 'the game review step-through has the panel', ok);
        if (ok) { const before = await page.evaluate(() => document.querySelectorAll('#mv .vline, #mv [data-v]').length); await page.evaluate(() => document.querySelector('#rv-exp .expm').click()); await sleep(page, 1200);
          const after = await page.evaluate(() => ({ line: document.querySelectorAll('#mv .vline, #mv [data-v]').length, cur: document.querySelector('#moveinfo')?.innerText || '' }));
          check(dev, 'tapping a move there plays it (a line opens or the game steps on)', after.line > before || /./.test(after.cur), JSON.stringify(after)); }
      }
    } catch (e) { check(dev, 'run finished', false, e.stack || e); }
    await close();
  }

  // the opening line screen (his tree): the panel marks the line's own move and how popular it is; a tap opens the analysis board with it
  for (const lang of ['en', 'he']) {
    const dev = 'line-' + lang, en = lang === 'en';
    const { page, close } = await launch({ phone: true, lang, baseURL: url, browser });
    const errs = errors(page);
    try {
      await openApp(page, 'today');
      const route = await page.evaluate(async () => { const { DRPIECES } = await import('./js/dragon.js'); return 'dragonline-' + DRPIECES[1].id; });
      await go(page, route, 2000);
      check(dev, 'the panel stands on the line page itself, not under More', await page.evaluate(() => !!document.querySelector('#why > #expl') && !document.querySelector('#lmore #expl') && document.querySelector('#lmore').open === false));
      await page.evaluate(() => { const d = document.querySelector('#lmore'); if (d) d.open = true; }); await sleep(page, 600); // (More open, to see that Back keeps it open)
      await page.evaluate(() => document.querySelector('#expl').scrollIntoView({ block: 'center' })); await sleep(page, 1500);
      await page.waitForSelector('#expl .expm', { timeout: 20000 });
      // back to the start of the line with ◀ until the move marked is the first move
      let marked = await page.evaluate(() => document.querySelector('#expl .expm.mine')?.dataset.san || '');
      for (let k = 0; k < 12 && !marked; k++) { await page.click('#nprev'); await sleep(page, 500); marked = await page.evaluate(() => document.querySelector('#expl .expm.mine')?.dataset.san || ''); }
      const t = await page.evaluate(() => document.querySelector('#expl').innerText);
      check(dev, 'the line screen marks his tree\'s move in the list and says how popular it is', !!marked && /\d+%/.test(t) && (en ? /Your line (plays|expects)/.test(t) && /(Your move|In your line)/.test(t) : HE.test(t)), `${marked} ${t.replace(/\n/g, ' | ').slice(0, 100)}`);
      // the analysis board opens over the page, so Back comes to the same move, with More still open and the page where it was
      const place = () => page.evaluate(() => ({ hash: location.hash, more: document.querySelector('#lmore')?.open, y: Math.round(window.scrollY), fen: window.__tb.fen(), moves: document.querySelector('#view .linemoves') !== null }));
      await page.evaluate(() => document.querySelector('#expl .expm:not(.mine)')?.scrollIntoView({ block: 'center' })); await sleep(page, 400);
      const was = await place();
      await page.evaluate(() => document.querySelector('#expl .expm:not(.mine)')?.click()); await sleep(page, 1800);
      check(dev, 'a tap on a move opens the analysis board with it played', await page.evaluate(() => document.querySelectorAll('#anaview #mv button').length >= 1), await page.evaluate(() => location.hash));
      await page.evaluate(() => history.back()); await sleep(page, 1200);
      const is = await place();
      check(dev, 'Back: the same move on the board, More still open, the same place on the page', !(await page.$('#anaview')) && is.more === true && is.fen === was.fen && is.hash === was.hash && Math.abs(is.y - was.y) <= 2 && was.y > 0, JSON.stringify({ was, is }));
      check(dev, 'no page errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
    } catch (e) { check(dev, 'run finished', false, e.stack || e); }
    await close();
  }

  // offline: the service worker keeps every shard it fetched (cache explorer-ct); with the network cut the panel still answers for those positions
  for (const lang of ['en', 'he']) {
    const dev = 'offline-' + lang, en = lang === 'en';
    const { page, ctx, close } = await launch({ phone: true, lang, baseURL: url, browser, sw: 'allow' });
    const errs = errors(page);
    const boot = async (hash = 'analysis') => { await page.goto(`/?dev#${hash}`); await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 }); await sleep(page, 900); };
    try {
      await boot(); await page.evaluate(() => navigator.serviceWorker.ready); await sleep(page, 1500);
      await page.reload(); await page.waitForFunction(() => window.__boot === '' && !!navigator.serviceWorker.controller, null, { timeout: 30000 }); await sleep(page, 2500);
      await go(page, 'analysis', 1200); await mv(page, 'e2', 'e4'); await sleep(page, 600);
      await page.waitForSelector('#expl .expm', { timeout: 20000 });
      const online = await rows(page);
      await sleep(page, 800);
      const cached = await page.evaluate(async () => { const c = await caches.open('explorer-ct'); return (await c.keys()).map(r => r.url.replace(/^.*\//, '')); });
      check(dev, 'the shards fetched (start position, after 1.e4) are in the explorer-ct cache', cached.length >= 2 && cached.every(u => /^s[0-9a-f]{3}\.json$/.test(u)), cached.join(' '));
      await ctx.setOffline(true);
      await page.reload(); await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 }); await sleep(page, 2500);
      await go(page, 'analysis', 1200); await mv(page, 'e2', 'e4'); await sleep(page, 900);
      const gotRows = await page.waitForSelector('#expl .expm', { timeout: 15000 }).then(() => true, () => false);
      const off = gotRows ? await rows(page) : [];
      check(dev, 'offline, after a reload, the panel still shows the same moves for a position fetched before', gotRows && off.length === online.length && off[0].san === online[0].san && off[0].share === online[0].share, JSON.stringify(off.slice(0, 2)));
      // a position never fetched: it says so, no crash
      await page.click('#expl .expbands [data-b="3"]').catch(() => {}); await sleep(page, 300);
      await page.evaluate(() => window.scrollTo(0, 0));
      await mv(page, 'a7', 'a6'); await sleep(page, 1200);
      const msg = await page.evaluate(() => document.querySelector('#expl')?.innerText || '');
      check(dev, 'offline, a shard that was never fetched shows a calm message', /Can't load|Not enough|\d+%/.test(msg) || HE.test(msg), msg.replace(/\n/g, ' | ').slice(0, 100));
      await ctx.setOffline(false);
      const real = errs.list.filter(e => !/Failed to load resource/.test(e)); // (the browser logs the one shard that could not be fetched offline)
      check(dev, 'no page errors offline', real.length === 0, real.slice(0, 2).join(' | '));
    } catch (e) { check(dev, 'run finished', false, e.stack || e); }
    await close();
  }
  console.table(rowsOut);
  console.log(fails.length ? `\nexplorer: ${fails.length} FAILED\n  ` + fails.join('\n  ') : '\nexplorer: all passed');
  return fails.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { chromium } = await import('playwright'); const { serve } = await import('./serve.mjs');
  const s = await serve(), browser = await chromium.launch();
  const n = await explorer({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
