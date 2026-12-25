// His games and the pawn structures (docs/specs/2026-12-22-structures.md, "His games"; js/gamestruct.js) on a backup (CT_BACKUP): the one
// quiet line at the end of a game review (it is there for a game with a structure, not for one without, and the screen still follows the
// rules of the UI plan at 412x915 and 360x640), its link, "Your games with it" on the structure's page, the list and a game opened from it,
// and with 1200 games at a quarter of the CPU speed no piece of the scan holds the main thread for 50 ms. Phone English and Hebrew, and a
// computer. The games are picked at run time: nothing of the backup is written here.
//   CT_BACKUP=... CT_E2E=gamestruct node e2e/run.mjs   (CT_ONLY=phone-en,computer picks variants)
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, shot, visibleEnglish, opponentNames, noHorizontalScroll } from './helpers.mjs';
import { measure, faults } from './uirules.mjs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const PHONES = [[412, 915], [360, 640]];

// a game whose review has key moments and a structure (with: one that also has a fact if there is one), and one without a structure
const pickGames = page => page.evaluate(async () => {
  const { S, loadOpenings, bookNow } = window.__ct, R = await import('./js/review.js'), K = await import('./js/keyrev.js'), C = await import('./js/core.js'), G = await import('./js/gamestruct.js');
  await loadOpenings();
  const all = S.games.filter(g => g.ev && g.ev.length === g.san.length + 1 && !C.recheckPlies(g).length && !g.pending).map(g => {
    const L = R.labelGame(g, { book: bookNow() });
    return { g, L, p: K.momentPlies(g, L) };
  }).filter(x => x.p.length && !R.quickPlies(x.L).length).sort((a, b) => a.p.length - b.p.length);
  const out = x => { if (!x) return null; const r = G.reviewStructure(x.g); return { rid: x.g.rid, id: x.g.id, moments: x.p.length, r, opp: x.g.opp }; };
  const found = all.filter(x => G.reviewStructure(x.g));
  return { has: out(found.find(x => G.reviewStructure(x.g).did) || found[0]), none: out(all.find(x => !G.reviewStructure(x.g))) };
});

export async function gamestruct({ url, browser: given } = {}) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('gamestruct: CT_BACKUP not set or not found, skipped'); return 0; }
  const browser = given || await chromium.launch(), fails = [];
  let checks = 0;
  const check = (dev, name, ok, info = '') => { checks++; if (!ok) { fails.push(`${dev} ${name}: ${info}`); console.log(`FAIL ${dev} ${name}: ${info}`); } };

  for (const [dev, phone, lang] of [['phone-en', true, 'en'], ['phone-he', true, 'he'], ['computer', false, 'en']]) {
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(dev)) continue;
    const L = await launch({ phone, lang, baseURL: url, browser });
    const { page } = L, errs = errors(page), he = lang === 'he';
    if (phone) await page.setViewportSize({ width: 412, height: 915 });
    let ign = opponentNames();
    const has = sel => page.waitForSelector(sel, { timeout: 60000 });
    const hash = () => page.evaluate(() => location.hash);
    const go = async (h, sel) => { await page.evaluate(() => { location.hash = 'games'; }); await sleep(page, 500); await page.evaluate(x => { location.hash = x; }, h); await has(sel); await sleep(page, 900); };
    const noEnglish = async name => { if (!he) return; const t = await visibleEnglish(page, ign); check(dev, `no English on ${name}`, !t.length, t.slice(0, 3).join(' | ')); };
    const noSide = async name => { const s = await noHorizontalScroll(page); check(dev, `no sideways scroll on ${name}`, s.ok, `${s.scrollWidth}>${s.clientWidth}`); };
    // to the end screen of a game's review: every moment answered by asking for it
    const toEnd = async rid => {
      // (a game not reviewed opens on its first question; a reviewed one on its start page)
      await go(`game-${rid}`, '#hint, #krgo:not([disabled])');
      if (await page.$('#krgo')) await page.click('#krgo');
      while (!(await page.$('#krdone'))) {
        await page.waitForSelector('#hint, #cont, #krdone', { timeout: 60000 });
        if (await page.$('#krdone')) break;
        if (await page.$('#hint')) {
          await page.waitForFunction(() => window.__tb && window.__tb.inputOn, null, { timeout: 30000 });
          await page.click('#hint'); await sleep(page, 200); await page.click('#hint');
        }
        await has('#cont'); await sleep(page, 700); await page.click('#cont'); await sleep(page, 700);
      }
      await sleep(page, 900);
    };
    // the rules of the end screen (the review is gone through again on each phone size; the computer has one), with a picture
    const endRules = async (name, rid) => {
      for (const [w, h] of phone ? PHONES : [[0, 0]]) {
        if (phone) await page.setViewportSize({ width: w, height: h });
        await toEnd(rid);
        // (a short phone's review board is smaller than the screen's width with or without this line: the board's rule here is that the line
        // does not move it)
        const m = await measure(page), f = faults({ ...m, edges: h === 640 ? true : m.edges }, { max: 40 });
        check(dev, `the rules on ${name} ${phone ? `${w}x${h}` : ''}`, !f.length, f.join(' ; '));
        check(dev, `one main button on ${name} ${w}`, m.main === 1 && m.quiet === 1, `${m.main} ${m.quiet}`);
        const at = await page.evaluate(() => {
          const a = document.querySelector('#krstruct'), act = document.querySelector('#act'), board = () => { const r = document.querySelector('#b').getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(); };
          if (!a) return null;
          const under = Math.round(a.getBoundingClientRect().bottom - act.getBoundingClientRect().top), withIt = board(), next = a.nextSibling, parent = a.parentNode, text = a.innerText;
          a.remove(); const without = board(); parent.insertBefore(a, next);
          return { under, withIt, without, text };
        });
        check(dev, `the line is above the buttons on ${name} ${w}x${h}`, !!at && (!phone || at.under <= 0), JSON.stringify(at));
        check(dev, `the line does not move the board on ${name} ${w}x${h}`, !!at && at.withIt === at.without, JSON.stringify(at));
        console.log(`gamestruct: ${dev} ${w}x${h}: ${at && at.text.replace(/\s+/g, ' ')}`);
        await shot(page, `gamestruct-${dev}-${name}${phone ? '-' + w : ''}`);
      }
      if (phone) { await page.setViewportSize({ width: 412, height: 915 }); await sleep(page, 600); }
    };
    try {
      await openApp(page, 'today'); await loadBackup(page, backup);
      // (the backup gets older: its games are moved so that the newest ended yesterday)
      await page.evaluate(() => { const { S } = window.__ct, by = Math.floor(Date.now() / 1000) - 86400 - Math.max(...S.games.map(g => g.end)); for (const g of S.games) g.end += by; });
      const g = await pickGames(page);
      check(dev, 'the backup has a reviewable game with a structure', !!g.has);
      check(dev, 'the backup has a reviewable game without one', !!g.none);
      ign = [...ign, ...[g.has, g.none].filter(Boolean).map(x => x.opp.toLowerCase())];

      /* a game without a structure: nothing */
      if (g.none) {
        await toEnd(g.none.rid);
        check(dev, 'no structure: the end shows no line and no apology', !(await page.$('#krstruct')) && !(await page.$('.krstruct')));
        await shot(page, `gamestruct-${dev}-none`);
      }

      /* a game with one */
      if (g.has) {
        const r = g.has.r;
        await endRules('end', g.has.rid);
        const line = await page.evaluate(() => { const a = document.querySelector('#krstruct'); return a ? { href: a.getAttribute('href'), text: a.innerText.replace(/\s+/g, ' ').trim(), n: document.querySelectorAll('.krstruct').length } : null; });
        check(dev, 'the end has one line, a link to the structure', !!line && line.n === 1 && line.href === `#structure-${r.id}`, JSON.stringify(line));
        if (line && !he) check(dev, 'it says the structure and the plan', line.text.startsWith('Pawns: ') && line.text.length > 30, line.text);
        await noEnglish('the end'); await noSide('the end');
        await page.click('#krstruct');
        await has('#mygames [data-mygames]'); await sleep(page, 900);
        check(dev, 'the line opens the structure\'s page', (await hash()) === `#structure-${r.id}`, await hash());
        const row = await page.evaluate(() => document.querySelector('#mygames').innerText.replace(/\s+/g, ' ').trim());
        const n = await page.evaluate(async id => { const G = await import('./js/gamestruct.js'); return (await G.gamesWith(window.__ct.S.games, id)).length; }, r.id);
        check(dev, 'the row counts his games with it and states the window', n > 0 && row.includes(String(n)) && row.includes('60'), `${n}: ${row}`);
        if (!he) check(dev, 'the row\'s words', row.startsWith(`Your games with it: ${n}`) && row.includes('The last 60 days'), row);
        await noEnglish('the structure page'); await noSide('the structure page');
        await page.evaluate(() => document.querySelector('#mygames').scrollIntoView({ block: 'center' }));
        await shot(page, `gamestruct-${dev}-page`);
        await page.goBack(); await has('#kr-start'); await sleep(page, 500);
        check(dev, 'Back from the structure\'s page is the review of the game', (await hash()) === `#game-${g.has.rid}`, await hash());

        await go(`structure-${r.id}`, '#mygames [data-mygames]');
        await page.click('#mygames [data-mygames]'); await has('#mylist a[href^="#game-"]'); await sleep(page, 700);
        const list = await page.evaluate(() => ({ hrefs: [...document.querySelectorAll('#mylist a[href^="#game-"]')].map(a => a.getAttribute('href')), text: document.querySelector('#view').innerText }));
        check(dev, 'the row opens the list of those games', (await hash()) === `#structure-${r.id}-games` && list.hrefs.length === Math.min(n, 15) && list.hrefs.includes(`#game-${g.has.rid}`), `${await hash()} ${list.hrefs.length} of ${n}`);
        check(dev, 'the list states the window', list.text.includes('60'), '');
        await noEnglish('the list'); await noSide('the list');
        await shot(page, `gamestruct-${dev}-list`);
        await page.click(`#mylist a[href="#game-${g.has.rid}"]`); await has('#kr-start'); await sleep(page, 500);
        check(dev, 'a row opens that game\'s review', (await hash()) === `#game-${g.has.rid}`, await hash());
        await page.goBack(); await has('#mylist a'); await sleep(page, 500);
        check(dev, 'and Back is the list again', (await hash()) === `#structure-${r.id}-games`, await hash());
      }

      /* no games in the window: no row */
      if (g.has) {
        await page.evaluate(() => { for (const x of window.__ct.S.games) x.end -= 100 * 86400; });
        await page.evaluate(() => { location.hash = 'games'; }); await sleep(page, 500);
        await page.evaluate(x => { location.hash = x; }, `structure-${g.has.r.id}`);
        await page.waitForSelector('#view #mygames', { state: 'attached', timeout: 60000 }); await sleep(page, 900);
        check(dev, 'no game in the last 60 days: no row', await page.evaluate(() => document.querySelector('#mygames').hidden && !document.querySelector('[data-mygames]')));
        await page.evaluate(() => { for (const x of window.__ct.S.games) x.end += 100 * 86400; });
      }

      /* 1200 games at a quarter of the CPU speed */
      if (g.has && dev === 'phone-en') {
        const total = await page.evaluate(() => {
          const { S } = window.__ct, base = S.games.slice(), more = [];
          for (let k = 1; base.length + more.length < 1200; k++) for (const x of base) { const id = `${x.id}-copy${k}`; S.cls[id] = S.cls[x.id]; more.push({ ...x, id, rid: `${x.rid}c${k}`, end: x.end - k * 600 }); }
          S.games = S.games.concat(more).sort((a, b) => b.end - a.end);
          return S.games.length;
        });
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
        const t = await page.evaluate(async id => {
          const G = await import('./js/gamestruct.js'), { S } = window.__ct, long = [];
          const po = new PerformanceObserver(l => long.push(...l.getEntries().map(e => Math.round(e.duration)))); po.observe({ type: 'longtask' });
          await new Promise(r => setTimeout(r, 300)); long.length = 0;
          let slice = 0, worst = 0, last = performance.now();
          const pause = () => { worst = Math.max(worst, performance.now() - last); slice++; return new Promise(r => setTimeout(() => { last = performance.now(); r(); })); };
          const t0 = performance.now(), list = await G.gamesWith(S.games, id, { pause }), ms = performance.now() - t0;
          worst = Math.max(worst, performance.now() - last);
          const t1 = performance.now(); await G.gamesWith(S.games, id); const again = performance.now() - t1;
          await new Promise(r => setTimeout(r, 300)); po.disconnect();
          return { n: list.length, ms: Math.round(ms), slices: slice + 1, worst: Math.round(worst), again: Math.round(again), long };
        }, g.has.r.id);
        console.log(`gamestruct: ${total} games, CPU 4x slower:`, JSON.stringify(t));
        check(dev, 'with 1200 games no slice of the scan holds the main thread for 50 ms', total >= 1200 && t.worst < 50 && !t.long.length, JSON.stringify(t));
        check(dev, 'the second look is from the cache', t.again < t.ms / 3, `${t.again} of ${t.ms}`);
        // and on the page itself, with nothing cached: every game gets a new id, as on the first visit of a session
        await page.evaluate(() => { location.hash = 'games'; }); await sleep(page, 2500);
        await page.evaluate(() => { const { S } = window.__ct; for (const x of S.games) { S.cls[`${x.id}-new`] = S.cls[x.id]; x.id = `${x.id}-new`; } window.__long = []; new PerformanceObserver(l => window.__long.push(...l.getEntries().map(e => Math.round(e.duration)))).observe({ type: 'longtask' }); });
        await page.evaluate(h => { location.hash = h; }, `structure-${g.has.r.id}-games`);
        await has('#mylist a'); await sleep(page, 1500);
        const long = await page.evaluate(() => window.__long);
        console.log('gamestruct: long tasks opening the list of 1200 games, CPU 4x slower:', JSON.stringify(long));
        check(dev, 'opening the list with 1200 games has no long task', !long.length, JSON.stringify(long));
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      }
    } catch (e) {
      check(dev, 'the run', false, e.message.split('\n')[0]);
      await shot(page, `gamestruct-${dev}-fail`).catch(() => {});
    }
    check(dev, 'no page errors', !errs.list.length, errs.list.slice(0, 2).join(' | '));
    await L.close();
  }
  console.log(`gamestruct: ${checks} checks, ${fails.length} failed`);
  if (!given) await browser.close();
  return fails.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve();
  const n = await gamestruct({ url: s.url });
  await s.close(); process.exit(n ? 1 : 0);
}
