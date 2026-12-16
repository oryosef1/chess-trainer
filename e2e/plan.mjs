// The day plan (docs/specs/2026-12-16-day-plan.md, acceptance tests 6 and 7): Today at 5 hours and at 30 minutes, phone and computer,
// English and Hebrew, with Or's backup (CT_BACKUP). Shots: e2e/shots/plan-5h.png, plan-30m.png, plan-phone-he.png (and plan-phone-5h, plan-30m-he).
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json node e2e/plan.mjs      (CT_ONLY=phone-en,computer-he picks devices)
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, SHOTS, visibleEnglish, opponentNames } from './helpers.mjs';
import { join } from 'node:path';

export async function plan({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) console.log('CT_BACKUP not set or not found: the plan runs on the small starter data, not on Or\'s games');
  let fails = 0;
  const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !extra ? '' : '  <= ' + extra}`); if (!ok) fails++; };
  const full = async (page, name) => { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, name + '.png'), fullPage: true }); };
  const click = async (page, h) => { await page.click(`#hrs button[data-v="${h}"]`); await page.waitForTimeout(500); };
  const rows = page => page.evaluate(() => [...document.querySelectorAll('.plancard .list.plan > .item')].map(r => ({
    blk: r.dataset.blk || '', must: !!r.querySelector('.musttag'), tag: r.querySelector('.tag')?.textContent.trim() || '', text: r.innerText.replace(/\s+/g, ' ').trim(),
    sub: [...r.querySelectorAll('.sub > span')].map(s => ({ t: s.textContent.trim(), urg: s.classList.contains('urg'), must: s.classList.contains('mustc') })), wrapsTag: r.querySelector('.tag').getBoundingClientRect().height > 40 })));

  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const dev = `${phone ? 'phone' : 'computer'}-${lang}`;
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(dev)) continue;
    console.log(`\n-- ${dev} --`);
    const { page, close } = await launch({ phone, lang, baseURL: url, browser });
    const errs = errors(page);
    await openApp(page, 'today');
    // a fresh profile: the hours default to 5 and the shape is saved safely
    check(`${dev}: no saved hours yet, the 5 h chip is on`, await page.evaluate(() => !('dayHours' in __ct.S.meta) || __ct.S.meta.dayHours == null) && await page.$eval('#hrs button.on', b => b.dataset.v) === '5');
    if (backup) await loadBackup(page, backup);
    // the test state: a lost game not reviewed yet, and three missed puzzles due
    const setup = await page.evaluate(() => {
      const { S, localDate } = __ct, g = S.games[0];
      S.meta.startedAt = 1; if (g) { S.cls[g.id].score = 0; S.reviews[g.id] = { id: g.id, flags: {}, done: false }; }
      for (let i = 0; i < 3; i++) S.deck['z-e2e' + i] = { id: 'z-e2e' + i, kind: 'puz', pid: 'e2e' + i, due: localDate(), step: -1, reps: 0, lapses: 1 };
      location.hash = 'train'; return { games: S.games.length, opp: g && g.opp };
    });
    await page.waitForTimeout(500);
    await page.evaluate(() => { location.hash = 'today'; }); await page.waitForTimeout(1500);
    errs.clear();

    for (const h of [5, 0.5]) {
      await click(page, h);
      const tag = h === 5 ? '5h' : '30m';
      const R = await rows(page);
      check(`${dev} ${tag}: the saved choice is ${h}`, await page.evaluate(() => __ct.S.meta.dayHours) === h);
      check(`${dev} ${tag}: the plan has rows (${R.map(r => r.blk || 'extra').join(',')})`, R.length > 0);
      check(`${dev} ${tag}: every row shows minutes`, R.every(r => /\d/.test(r.tag) && (lang === 'he' || /min/.test(r.tag))), JSON.stringify(R.filter(r => !/\d/.test(r.tag)).map(r => r.text.slice(0, 60))));
      check(`${dev} ${tag}: no wrapped minutes tag`, R.every(r => !r.wrapsTag), JSON.stringify(R.filter(r => r.wrapsTag).map(r => r.tag)));
      check(`${dev} ${tag}: no Missed puzzles row of its own (they are in Tactics)`, !R.some(r => !r.blk && /Missed puzzles|חידות שפספסת/.test(r.text.slice(0, 40))));
      if (h === 5) {
        const t = R.find(r => r.blk === 'tactics'), g = R.find(r => r.blk === 'games');
        check(`${dev} 5h: Tactics holds the missed puzzles`, !!t && t.sub.some(s => /\d/.test(s.t)) && (lang === 'he' || t.sub.some(s => /^Missed puzzles: \d+$/.test(s.t) && Number(s.t.match(/\d+/)[0]) >= 3)), JSON.stringify(t && t.sub));
        check(`${dev} 5h: the last-loss review is first in Your games`, !!g && g.sub.length > 0 && g.sub[0].urg && (lang === 'he' || /^Review your last loss/.test(g.sub[0].t)), JSON.stringify(g && g.sub));
        const blocks = R.filter(r => r.blk).map(r => r.blk), order = ['openings', 'calc', 'tactics', 'games', 'lesson', 'endgames', 'play'];
        check(`${dev} 5h: the blocks are in order (${blocks})`, blocks.every((b, i) => i === 0 || order.indexOf(b) > order.indexOf(blocks[i - 1])));
        const mins = R.filter(r => r.blk).map(r => Number((r.tag.match(/\d+/) || [0])[0])), total = mins.reduce((a, b) => a + b, 0);
        console.log(`   blocks: ${R.filter(r => r.blk).map((r, i) => r.blk + ' ' + mins[i]).join(', ')}  = ${total} min` + (await page.$('.lighter') ? '  (a lighter day)' : ''));
        const lp = await page.evaluate(() => __ct.lastPlan.blocks.reduce((a, b) => a + b.minutes, 0) + __ct.lastPlan.free);
        check(`${dev} 5h: the plan (minutes + free) is 300 +- 15 (${lp}); the shown tags add to ${total}`, Math.abs(lp - 300) <= 15 && total >= 285 && total <= 315);
        check(`${dev} 5h: breaks between blocks`, await page.$$eval('.plan .brk', b => b.length) >= Math.max(0, mins.length - 1) - 0);
        await page.evaluate(() => window.scrollTo(0, 0));
        if (!phone && lang === 'en') await full(page, 'plan-5h');
        if (phone && lang === 'en') await full(page, 'plan-phone-5h');
        if (phone && lang === 'he') await full(page, 'plan-phone-he');
      } else {
        const blk = R.filter(r => r.blk);
        const ok = blk.every(r => r.blk === 'openings' || r.sub.some(s => s.must));
        check(`${dev} 30m: only Openings and must-do blocks (${blk.map(r => r.blk)})`, ok, JSON.stringify(blk.map(r => [r.blk, r.sub.map(s => s.must)])));
        const lp = await page.evaluate(() => __ct.lastPlan.blocks.map(b => ({ id: b.id, minutes: b.minutes, cards: b.entries.filter(e => !e.must).reduce((a, e) => a + e.minutes, 0), must: b.entries.filter(e => e.must).reduce((a, e) => a + e.minutes, 0) })));
        const cards = lp.reduce((a, b) => a + b.cards, 0), mustMin = lp.reduce((a, b) => a + b.must, 0);
        check(`${dev} 30m: Openings <= 15 min (${cards}) and must-dos <= 15 min in all (${mustMin})`, cards <= 15 + 1e-9 && mustMin <= 15 + 1e-9);
        check(`${dev} 30m: only the openings block has non-must time; no shown block under 5 min`, lp.every(b => (b.id === 'openings' || b.cards === 0) && (b.minutes === 0 || b.minutes >= 5)), JSON.stringify(lp));
        if (!phone && lang === 'en') await full(page, 'plan-30m');
        if (phone && lang === 'he') await full(page, 'plan-30m-he');
      }
      if (phone) { const s = await noHorizontalScroll(page); check(`${dev} ${tag}: no horizontal scroll`, s.ok, JSON.stringify(s)); }
      if (lang === 'he') {
        const left = (await visibleEnglish(page, [])).filter((s, i, a) => a.indexOf(s) === i);
        check(`${dev} ${tag}: the Hebrew sweep finds no English sentence (${left.length})`, left.length === 0, left.slice(0, 6).join(' | '));
      }
      check(`${dev} ${tag}: no console errors`, errs.list.length === 0, errs.list.slice(0, 3).join(' | '));
    }

    // the pace and the time done in a block (the hooks every session calls)
    if (dev === 'computer-en') {
      await click(page, 5);
      const r = await page.evaluate(async () => {
        const { paceStart, paceStop, daily } = __ct; const dl = daily(); const before = (dl.blockSecs || {}).openings || 0;
        paceStart('card', 3); await new Promise(r => setTimeout(r, 2200)); paceStop();
        return { secs: dl.blockSecs.openings - before, items: dl.blockItems.openings, pace: __ct.S.meta.pace || {} };
      });
      check('pace: a session adds its seconds and items to its block', r.secs >= 2 && r.items === 3, JSON.stringify(r));
      check('pace: a sample far from the usual pace is ignored (0.7 s an item against a usual 20)', r.pace.card === undefined, JSON.stringify(r.pace));
      const inb = await page.evaluate(async () => {
        const { paceStart, paceStop, S } = __ct; S.meta.pace = { card: 20 };
        paceStart('card', 1); await new Promise(r => setTimeout(r, 3500)); paceStop(1);
        const a = S.meta.pace.card;
        paceStart('card', 100); await new Promise(r => setTimeout(r, 2000)); paceStop();
        return { a, b: S.meta.pace.card };
      });
      check('pace: a sample inside the band (3.5 s an item) moves the pace, one outside (0.02 s) does not', inb.a > 15 && inb.a < 20 && inb.b === inb.a, JSON.stringify(inb));
      await page.evaluate(() => { __ct.S.meta.pace = { card: 20 }; const dl = __ct.daily(); dl.blockSecs = { openings: 3000 }; location.hash = 'today'; });
      await page.waitForTimeout(800); await page.evaluate(() => { location.hash = 'train'; }); await page.waitForTimeout(300); await page.evaluate(() => { location.hash = 'today'; }); await page.waitForTimeout(1000);
      const R = await rows(page);
      check('a block whose time is used is done: it leaves the plan (Keep going in the Done box)', !R.some(r => r.blk === 'openings') && (await page.$eval('.donebox', d => d.textContent)).includes('Keep going'), JSON.stringify(R.map(r => r.blk)));
      await page.evaluate(() => { __ct.daily().blockSecs = {}; });
      // tapping a block starts its work
      await page.evaluate(() => { location.hash = 'train'; }); await page.waitForTimeout(300); await page.evaluate(() => { location.hash = 'today'; }); await page.waitForTimeout(1000);
      const les = await page.$('.plan [data-blk="lesson"]');
      if (les) { await les.click(); await page.waitForTimeout(1200); check('tapping the Lesson block opens the lesson', /^#(lesson|eg)-/.test(await page.evaluate(() => location.hash)) || /^#lesson/.test(await page.evaluate(() => location.hash))); }
      check(`${dev}: no console errors after starting a block`, errs.list.length === 0, errs.list.slice(0, 3).join(' | '));
    }
    await close();
  }
  console.log(fails ? `\n${fails} plan checks FAILED` : '\nall plan checks passed');
  return fails;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await plan({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
