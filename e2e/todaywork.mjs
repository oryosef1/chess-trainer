// Today counted in slices (js/todaywork.js) is the same Today as counted all at once: the page, the plan and the weak spots, on the shipped
// games, an account with no games, many synthetic games and (CT_BACKUP) a backup. While it is counted there is no main button; a Today already
// shown stays until the new one is ready; leaving it stops the work, and coming back finishes it.
//   CT_E2E=todaywork node e2e/run.mjs   (CT_ONLY=phone-en picks variants)
import { existsSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot } from './helpers.mjs';

export async function todaywork({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  const failures = [];
  const check = (cond, msg) => { if (!cond) failures.push(msg); return cond; };
  for (const wide of [false, true]) for (const lang of ['en', 'he']) {
    const name = `${wide ? 'desk' : 'phone'}-${lang}`;
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(name)) continue;
    const tag = s => `todaywork ${name}: ${s}`;
    const { page, close } = await launch({ phone: !wide, lang, baseURL: url, browser });
    const errs = errors(page);
    await page.addLocatorHandler(page.locator('#ru-x'), x => x.click()); // a new rank's card is not what is tested here
    await openApp(page, 'today', { wait: 2000 });

    const ready = () => page.waitForSelector('#view .t2[data-page=today]:not([data-pending]) #daygo', { timeout: 60000 });
    const read = () => page.evaluate(() => ({
      html: document.querySelector('#view .t2').outerHTML.replace(/ (title="Enter"|aria-keyshortcuts="Enter"|data-keyhint="enter")/g, ''), // (the key hints come a moment after the page)
      plan: JSON.stringify(__ct.lastPlan), next: JSON.stringify({ kind: __ct.lastDay.next.kind, label: __ct.lastDay.next.label }),
      spots: JSON.stringify(__ct.weakSpots().map(x => [x.key, x.score, x.title, x.why, x.task.target, x.task.label || ''])),
      pools: JSON.stringify([__ct.S.meta.punPoolN, __ct.S.meta.swapPoolN]),
    }));
    const again = async o => { await page.evaluate(o => __ct.todayAgain(o), o); };
    const same = async what => {
      await again({}); await ready(); await page.waitForTimeout(300);
      await again({}); await ready(); const all = await read(); // (the second: what a first visit of the day writes is written)
      await again({ sliced: true });
      const waiting = await page.evaluate(() => ({ pending: !!document.querySelector('#view .t2[data-pending]'), button: !!document.querySelector('#view #daygo') }));
      if (await page.evaluate(() => __ct.S.games.length > 20)) check(waiting.pending && !waiting.button, tag(`${what}: while counted, a page with no main button ${JSON.stringify(waiting)}`));
      await ready(); const sliced = await read();
      for (const k of Object.keys(all)) {
        let i = 0; while (i < all[k].length && all[k][i] === sliced[k][i]) i++;
        check(all[k] === sliced[k], tag(`${what}: ${k} differs at ${i}: ${all[k].slice(Math.max(0, i - 150), i + 150).replace(/\s+/g, ' ')} ||| ${sliced[k].slice(Math.max(0, i - 150), i + 150).replace(/\s+/g, ' ')}`));
      }
      return all;
    };

    const seed = await same('shipped games');
    check(JSON.parse(seed.spots).length >= 0 && seed.html.includes('id="daygo"'), tag('a whole page'));
    check((await noHorizontalScroll(page)).ok, tag('no horizontal scroll'));

    // while it is counted: the picture; and a Today already shown stays
    await again({ sliced: true }); await shot(page, `todaywork-waiting-${name}`);
    check((await noHorizontalScroll(page)).ok, tag('no horizontal scroll while counted'));
    await ready();
    await again({ sliced: true, keep: true });
    check(await page.evaluate(() => !document.querySelector('#view .t2[data-pending]') && !!document.querySelector('#view #daygo')), tag('the Today shown stays while the new one is counted'));
    await page.waitForTimeout(1500); await ready();

    // left while counted: nothing draws over the other page; back again it finishes
    await again({ sliced: true });
    await page.evaluate(() => { location.hash = 'games'; }); await page.waitForTimeout(2000);
    check(await page.evaluate(() => !document.querySelector('#view .t2[data-page=today]')), tag('left: Today does not come back by itself'));
    await page.evaluate(() => { location.hash = 'today'; }); await ready();

    // Learn takes its button from the same count: its place is held, nothing under it moves, and the page ends the same
    await page.evaluate(() => { location.hash = 'train'; }); await page.waitForSelector('#view [data-page=learn] #p5go');
    const learn = () => page.evaluate(() => ({ html: document.querySelector('#view .p5').outerHTML.replace(/ (title="Enter"|aria-keyshortcuts="Enter"|data-keyhint="enter")/g, ''), top: Math.round(document.querySelector('#view .p5 .p5row').getBoundingClientRect().top), button: !!document.querySelector('#view #p5go') }));
    await again({}); const atOnce = await learn();
    await again({ sliced: true }); const held = await learn();
    await page.waitForSelector('#view [data-page=learn] #p5go', { timeout: 60000 }); const after = await learn();
    check(!held.button && held.html.includes('data-pending'), tag('Learn: no main button while counted'));
    check(after.html === atOnce.html, tag('Learn: the same page after the count'));
    check(Math.abs(held.top - after.top) <= 2, tag(`Learn: the rows stay where they are (${held.top} then ${after.top})`));
    await page.evaluate(() => { location.hash = 'today'; }); await ready();

    if (backup) { await loadBackup(page, backup); await same('backup'); }

    // many games: the same ones again under other ids
    await page.evaluate(() => {
      const S = __ct.S, base = S.games.slice();
      for (let n = 1; n <= 3; n++) for (const g of base) {
        const c = { ...g, id: `${g.id}-s${n}`, rid: `${g.rid}s${n}`, end: g.end - n * 86400 * 20 };
        S.games.push(c); S.byId[c.id] = c; S.byRid[c.rid] = c; S.cls[c.id] = S.cls[g.id];
      }
      S.games.sort((a, b) => b.end - a.end);
    });
    await same('many games');

    await page.evaluate(() => { const S = __ct.S; S.games = []; S.byId = {}; S.byRid = {}; S.cls = {}; });
    await same('no games');

    for (const e of errs.list) failures.push(tag(e));
    await close();
  }
  for (const f of failures) console.log('FAIL ' + f);
  console.log(failures.length ? `${failures.length} failures` : 'todaywork: all good');
  return failures.length;
}
