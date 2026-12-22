// The day plan (docs/specs/2026-12-16-day-plan.md, acceptance tests 6 and 7) behind the four steps of Today
// (docs/specs/2026-12-22-ui-plan.md): the planner's work at 5 hours and at 30 minutes, phone and computer, English and Hebrew, with a
// backup (CT_BACKUP). A session from the plan stops at its count and offers Next in plan, the prep tree's new moves open Openings,
// the next rated game waits for the last review. What fits is read from the app (__ct.lastPlan, __ct.lastDay).
// Shots: e2e/shots/today-phone.png, today-phone-he.png, today-computer.png (and plan-5h, plan-30m, plan-phone-he, plan-phone-5h,
// plan-30m-he, today-plan-session-phone).
//   CT_BACKUP=<backup.json> node e2e/plan.mjs      (CT_ONLY=phone-en,computer-he picks devices)
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, SHOTS, visibleEnglish, startBlock, setHours } from './helpers.mjs';
import { join } from 'node:path';

export async function plan({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) console.log('CT_BACKUP not set or not found: the plan runs on the small starter data, not on a real player\'s games');
  let fails = 0;
  const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !extra ? '' : '  <= ' + extra}`); if (!ok) fails++; };
  const full = async (page, name) => { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, name + '.png'), fullPage: true }); };
  const view = async (page, name, top = true) => { mkdirSync(SHOTS, { recursive: true }); if (top) { await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(150); } await page.screenshot({ path: join(SHOTS, name + '.png'), fullPage: false }); };
  const go = async (page, h, wait = 900) => { await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(wait); };
  const redraw = async page => { await go(page, 'train', 400); await go(page, 'today', 1500); };
  const day = page => page.evaluate(() => { const D = __ct.lastDay, n = D.next; return { shape: D.shape, steps: D.steps.map(x => x.id), kind: n.kind, step: n.step, game: n.game && n.game.id, part: n.part && n.part.id, entry: n.entry && n.entry.id,
    parts: Object.fromEntries(Object.entries(D.parts).filter(([, p]) => p).map(([k, p]) => [k, { budget: p.budget, used: p.used, done: p.done, blocks: p.plan.map(b => ({ id: b.id, minutes: b.minutes, ids: b.entries.map(e => e.id) })) }])) }; });
  const mainText = page => page.$eval('#daygo', e => e.textContent.trim());

  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const dev = `${phone ? 'phone' : 'computer'}-${lang}`;
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(dev)) continue;
    console.log(`\n-- ${dev} --`);
    const { page, close } = await launch({ phone, lang, baseURL: url, browser });
    const errs = errors(page);
    await openApp(page, 'today');
    // a fresh profile: the hours default to 5 (the chip in Settings), nothing is saved until one is picked
    await go(page, 'settings', 900);
    check(`${dev}: no saved hours yet, the 5 h chip is the chosen one`, await page.evaluate(() => __ct.S.meta.dayHours == null) && await page.$eval('#hrsset button.on', b => b.dataset.h) === '5');
    await go(page, 'today', 900);
    if (backup) await loadBackup(page, backup);
    // the test state: a lost game not reviewed yet, and three missed puzzles due
    await page.evaluate(() => {
      const { S, localDate } = __ct, g = S.games[0];
      S.meta.startedAt = 1; if (g) { S.cls[g.id].score = 0; S.reviews[g.id] = { id: g.id, flags: {}, done: false }; S.imported.add(g.id); }
      for (let i = 0; i < 3; i++) S.deck['z-e2e' + i] = { id: 'z-e2e' + i, kind: 'puz', pid: 'e2e' + i, due: localDate(), step: -1, reps: 0, lapses: 1 };
      location.hash = 'train';
    });
    await page.waitForTimeout(500);
    await page.evaluate(() => { location.hash = 'today'; }); await page.waitForTimeout(1500);
    errs.clear();

    const lastId = backup ? await page.evaluate(() => __ct.S.games[0].id) : null;
    for (const h of [5, 0.5]) {
      await setHours(page, h);
      const tag = h === 5 ? '5h' : '30m';
      const D = await day(page);
      check(`${dev} ${tag}: the saved choice is ${h}`, await page.evaluate(() => __ct.S.meta.dayHours) === h);
      const shape = h === 5 ? { learn1: 75, games1: 2, learn2: 75, games2: 1 } : { learn1: 30, games1: 0, learn2: 0, games2: 0 };
      check(`${dev} ${tag}: the day has that shape`, JSON.stringify(D.shape) === JSON.stringify(shape), JSON.stringify(D.shape));
      check(`${dev} ${tag}: a box for every step (${D.steps})`, (await page.$$eval('.t2 .t2step', x => x.map(e => e.dataset.step))).join() === D.steps.join() && D.steps.join() === (h === 5 ? 'learn1,games1,learn2,games2' : 'learn1'));
      check(`${dev} ${tag}: one main button`, await page.$$eval('.t2 .t2main', x => x.length) === 1);
      const learn1 = ['warm', 'tactics', 'openings'].map(k => D.parts[k]).reduce((a, p) => a + p.used, 0);
      console.log(`   ${tag}: ` + Object.entries(D.parts).map(([k, p]) => `${k} ${Math.round(p.used)}/${p.budget}`).join(', '));
      check(`${dev} ${tag}: Learn 1 holds about ${shape.learn1} minutes (${Math.round(learn1)})`, Math.abs(learn1 - shape.learn1) <= 15);
      check(`${dev} ${tag}: no block with less than 5 minutes`, Object.values(D.parts).every(p => p.blocks.every(b => b.minutes === 0 || b.minutes >= 5)), JSON.stringify(D.parts));
      if (backup) {
        check(`${dev} ${tag}: the review of the last lost game comes before anything (${D.kind})`, D.kind === 'review' && D.game === lastId, JSON.stringify([D.kind, D.game, lastId]));
        check(`${dev} ${tag}: the main button says so (${await mainText(page)})`, lang === 'en' ? /^Review/.test(await mainText(page)) : /^תסקור/.test(await mainText(page)));
      }
      if (h === 5) {
        const ids = Object.values(D.parts).flatMap(p => p.blocks.flatMap(b => b.ids));
        const missed = await page.evaluate(() => (__ct.lastPlan.blocks.find(b => b.id === 'tactics')?.entries.find(e => e.id === 'missed') || { n: 0 }).n);
        check(`${dev} 5h: the missed puzzles are in Tactics (${missed})`, !backup || missed >= 3, JSON.stringify(ids));
        const want = { warm: ['games'], tactics: ['calc', 'tactics'], openings: ['openings'], learn2: ['endgames', 'lesson'] };
        check(`${dev} 5h: each part holds its own blocks only`, Object.entries(D.parts).every(([k, p]) => p.blocks.every(b => want[k].includes(b.id))), JSON.stringify(D.parts));
        if (phone) {
          const box = await page.evaluate(() => ({ btn: document.querySelector('#daygo').getBoundingClientRect().bottom, h: innerHeight }));
          check(`${dev} 5h: the main button is on the first screen`, box.btn <= box.h, JSON.stringify(box));
        }
        await page.evaluate(() => window.scrollTo(0, 0));
        if (!phone && lang === 'en') { await full(page, 'plan-5h'); await view(page, 'today-computer'); }
        if (phone && lang === 'en') { await full(page, 'plan-phone-5h'); await view(page, 'today-phone'); }
        if (phone && lang === 'he') { await full(page, 'plan-phone-he'); await view(page, 'today-phone-he'); }
      } else {
        if (!phone && lang === 'en') await full(page, 'plan-30m');
        if (phone && lang === 'he') await full(page, 'plan-30m-he');
      }
      if (phone) { const s = await noHorizontalScroll(page); check(`${dev} ${tag}: no horizontal scroll`, s.ok, JSON.stringify(s)); }
      if (lang === 'he') {
        const left = await visibleEnglish(page, []);
        check(`${dev} ${tag}: the Hebrew sweep finds no English sentence (${left.length})`, left.length === 0, left.slice(0, 6).join(' | '));
      }
      check(`${dev} ${tag}: no console errors`, errs.list.length === 0, errs.list.slice(0, 3).join(' | '));
    }
    await setHours(page, 5);

    // the prep tree (D4): while it is on and has a line to learn, its new moves open Openings. Undated, it takes its 10 first and the other
    // trees share the rest of the day's new-move limit (only a dated prep with its game ahead holds them back)
    if (backup) {
      const pr = await page.evaluate(() => { const o = __ct.lastPlan.blocks.find(b => b.id === 'openings'), T = __ct.TREES.najdorf; return { on: !!T && !T.off && __ct.prepOn(T) && !!__ct.treeNext(T), ids: o.entries.map(e => e.id), first: o.entries[0], newE: o.entries.find(e => e.id === 'new'), minutes: o.minutes, eff: __ct.dayNewLimit(), done: __ct.daily().newMoves || 0 }; });
      if (pr.on) {
        check(`${dev}: the prep tree's new moves open Openings, its 10 first (${pr.ids})`, pr.ids[0] === 'prepnew' && pr.first.n > 0 && pr.first.n <= 10, JSON.stringify(pr));
        check(`${dev}: the other trees share the rest of the day's limit (${pr.newE ? pr.newE.n : 0} + ${pr.first.n} of ${pr.eff})`, !pr.newE || pr.newE.n + pr.first.n + pr.done <= pr.eff, JSON.stringify(pr));
        await go(page, 'openings', 1200);
        const note = await page.evaluate(() => document.querySelector('#view .pnote')?.textContent.trim() || '');
        await go(page, 'today', 1200);
        check(`${dev}: the Openings page says "Prep: N new today" (${note})`, pr.minutes === 0 || (lang === 'en' ? /^Prep: \d+ new today/.test(note) : /^הכנה: \d+ /.test(note)), note);
        if (pr.minutes > 0 && phone) {
          await startBlock(page, 'openings'); await page.waitForTimeout(2000);
          const w = await page.evaluate(() => ({ title: document.querySelector('.topbar .tt b')?.textContent || '', names: __ct.TREES.najdorf.P.map(P => P.name), tree: __ct.TREES.najdorf.name }));
          // (in Hebrew the line's name is translated: its moves stay, so they must all be in the title)
          const bare = w.title.replace(/[\u2066-\u2069]/g, ''), movesOf = n => n.match(/\d+\.[^\s,]+(?: [^\s,\d][^\s,]*)*/g) || [];
          check(`${dev}: starting Openings learns the prep tree's next line (${w.title})`, w.names.some(n => bare.includes(n) || (movesOf(n).length > 0 && movesOf(n).every(m => bare.includes(m)))) || bare.includes(w.tree), JSON.stringify(w.title));
          await redraw(page);
        }
      } else console.log('   (the prep tree is off or learned: its check is skipped)');
    }

    // a session from the plan stops at its count and offers Next in plan (D2); then "Continue · N left" (UX 17)
    if (backup && phone) {
      const st = await page.evaluate(() => {
        const c = __ct, S = c.S, d = c.localDate(); c.forceSpots([]); S.meta.focus = null;   // no must-do this week: drill A opens the Calculation block
        S.deck['l-bcheck'] = { id: 'l-bcheck', kind: 'lesson', lesson: 'bcheck', due: c.addDays(d, 5), step: 1, reps: 1, lapses: 0 };
        for (const it of c.bcPoolNow().blunders.filter(x => !S.deck[x.id]).slice(0, 15)) S.deck[it.id] = { id: it.id, kind: 'bc', gameId: it.gameId, ply: it.ply, due: d, step: -1, reps: 0, lapses: 0 };   // 15 of his own blunders due
        S.meta.pace = { ...(S.meta.pace || {}), bc: 900 };   // 15 minutes an item: the 60 minutes of the block hold 4 of the 15
        return { due: c.dueItems('bc').length };
      });
      await redraw(page);
      const e = await page.evaluate(() => { const b = __ct.lastPlan.blocks.find(x => x.id === 'calc'); return b.entries.find(x => x.id === 'bc'); });
      check(`${dev} plan session: the plan holds some of the due, not all (${e && e.planned} of ${st.due})`, !!e && e.planned > 0 && e.planned < e.n, JSON.stringify(e && { n: e.n, planned: e.planned }));
      const items0 = await page.evaluate(() => (__ct.daily().blockItems || {}).calc || 0);
      await startBlock(page, 'calc');
      await page.waitForFunction(() => /bcdrill-due/.test(location.hash) && !!document.querySelector('.topbar .cnt'), null, { timeout: 20000 });
      const top = await page.evaluate(() => ({ cnt: document.querySelector('.topbar .cnt')?.textContent, note: document.querySelector('.topbar .plancap')?.textContent || '' }));
      check(`${dev} plan session: the session counts 1 / ${e.planned} and says "${e.planned} for today (${e.n - e.planned} waiting)"`, top.cnt === `1 / ${e.planned}` && (lang === 'en' ? top.note === `${e.planned} for today (${e.n - e.planned} waiting)` : top.note.includes(String(e.planned)) && top.note.includes(String(e.n - e.planned)) && /[א-ת]/.test(top.note)), JSON.stringify(top));
      await view(page, lang === 'en' ? 'today-plan-session-phone' : 'today-plan-session-phone-he');
      for (let k = 0; k < 30; k++) {
        if (await page.$('#plannext')) break;
        const nx = await page.$('#nx'); if (nx) { await nx.click(); await page.waitForTimeout(500); continue; }
        const sf = await page.$('#safe'); if (sf) { await sf.click(); await page.waitForTimeout(600); continue; }
        await page.waitForTimeout(500);
      }
      const end = await page.evaluate(() => ({ next: !!document.querySelector('#plannext'), nextAlt: document.querySelector('#plannext')?.classList.contains('alt'), others: [...document.querySelectorAll('.actions button:not(#plannext)')].map(b => b.classList.contains('alt')), last: document.querySelector('.actions button:last-child')?.id }));
      const items1 = await page.evaluate(() => (__ct.daily().blockItems || {}).calc || 0);
      check(`${dev} plan session: it stops at its count (${items1 - items0} answered)`, items1 - items0 === e.planned, `${items0} -> ${items1}`);
      check(`${dev} plan session: its end offers Next in plan, the primary (last) button; the others are secondary`, end.next && !end.nextAlt && end.others.length > 0 && end.others.every(Boolean) && end.last === 'plannext', JSON.stringify(end));
      await page.click('#plannext'); await page.waitForTimeout(2500);
      const w = await page.evaluate(() => ({ hash: location.hash, topbar: !!document.querySelector('.topbar') }));
      check(`${dev} plan session: Next in plan opens the next task of the plan (${w.hash})`, w.topbar, JSON.stringify(w));
      await page.click('.topbar .x'); await page.waitForTimeout(1500);
      if (!/#today/.test(await page.evaluate(() => location.hash))) await go(page, 'today', 1500);
      const nxt = await day(page);
      // what he left halfway is what the button offers: that game's review, or a learning session
      const rid = await page.evaluate(() => __ct.lastDay.next.game?.rid || null), left = (w.hash.match(/^#game-(.+)$/) || [])[1];
      const same = left ? nxt.kind === 'review' && rid === left : nxt.kind === 'learn' && !!nxt.entry;
      check(`${dev} plan session: left halfway, the main button goes on with the plan (${nxt.kind})`, same && !!(await page.$('#daygo')), JSON.stringify([w.hash, nxt.kind, rid, nxt.part, nxt.entry]));
      await page.evaluate(() => { __ct.forceSpots(null); __ct.S.meta.focus = null; __ct.daily().blockSecs = {}; });
      check(`${dev}: no console errors in the plan session`, errs.list.length === 0, errs.list.slice(0, 3).join(' | '));
    }

    // the review gate (D3 (10)): the next rated game waits for the review of the newest imported game; a review left halfway still holds
    // it, and finishing that review frees it. (The newest imported game here: the newest one with two or more mistakes of his.)
    if (backup && dev === 'phone-en') {
      const g = await page.evaluate(() => {
        const c = __ct, S = c.S; c.forceSpots([]); S.meta.focus = null;
        const i = S.games.findIndex(x => S.cls[x.id] && S.cls[x.id].events.filter(e => e.sev === 'blunder' || e.sev === 'mistake').length >= 2 && x.san.length >= 30);
        window.__keptImp = S.games.slice(0, i).filter(x => S.imported.has(x.id)).map(x => x.id); for (const id of window.__keptImp) S.imported.delete(id);
        const x = S.games[i]; S.imported.add(x.id); S.reviews[x.id] = { id: x.id, flags: {}, done: false }; S.meta.startedAt = 1;
        return { id: x.id, rid: x.rid, i };
      });
      const gate = async () => { const D = await day(page); return { kind: D.kind, game: D.game, text: await mainText(page), note: await page.evaluate(() => document.querySelector('.t2 .why')?.textContent.replace(/\s+/g, ' ').trim() || '') }; };
      await redraw(page);
      const r0 = await gate();
      check(`review gate: the newest imported game not reviewed holds the next rated game (${r0.text}; ${r0.note})`, r0.kind === 'review' && r0.game === g.id && /^Review/.test(r0.text), JSON.stringify(r0));
      // open its review from the main button, see one key moment, leave: the review is halfway
      await page.click('#daygo'); await page.waitForTimeout(2500);
      check('review gate: the main button opens that game', await page.evaluate(rid => location.hash === '#game-' + rid, g.rid));
      await page.waitForSelector('#rv-key [data-p]', { timeout: 30000 }).catch(() => {});
      const firstKey = await page.$('#rv-key [data-p]');
      if (firstKey) { await firstKey.click(); await page.waitForTimeout(2200); }
      const half = await page.evaluate(id => { const v = __ct.S.reviews[id] || {}; return { seen: (v.seen || []).length, done: !!v.done }; }, g.id);
      await page.click('.topbar .x').catch(() => {}); await page.waitForTimeout(1000); await redraw(page);
      const r1 = await gate();
      check(`review gate: a review left halfway (${half.seen} seen) still holds it`, half.seen >= 1 && !half.done && r1.kind === 'review' && r1.game === g.id, JSON.stringify([half, r1]));
      // finish it: every key moment shown; then the next rated game is free
      await page.click('#daygo'); await page.waitForTimeout(2500);
      await page.waitForSelector('#rv-key [data-p]', { timeout: 30000 }).catch(() => {});
      { const k = await page.$('#rv-key [data-p]'); if (k) { await k.click(); await page.waitForTimeout(1900); } }
      const reviewed = () => page.evaluate(id => !!(__ct.S.reviews[id] && __ct.S.reviews[id].done), g.id);
      for (let k = 0; k < 40; k++) { if (await reviewed()) break; const nx = await page.$('#rv-next:not([disabled]):not([hidden])'); if (!nx) break; await nx.click(); await page.waitForTimeout(1900); }
      check('review gate: the review can be finished (every key moment shown)', await reviewed());
      await page.click('.topbar .x').catch(() => {}); await page.waitForTimeout(1000); await redraw(page);
      const r2 = await gate();
      check(`review gate: once it is reviewed the next rated game is free (${r2.text})`, r2.kind !== 'review' && r2.game !== g.id, JSON.stringify(r2));
      await page.evaluate(() => { const S = __ct.S; for (const id of window.__keptImp || []) S.imported.add(id); __ct.forceSpots(null); S.meta.focus = null; });
      check(`${dev}: no console errors in the review gate`, errs.list.length === 0, errs.list.slice(0, 3).join(' | '));
    }

    // the pace and the time done in a block (the hooks every session calls)
    if (dev === 'computer-en') {
      await setHours(page, 5);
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
      await page.waitForTimeout(800); await redraw(page);
      const D = await day(page);
      check('a part whose time is used is done: the main button goes on elsewhere', D.parts.openings.done && D.part !== 'openings', JSON.stringify([D.part, D.entry, D.parts.openings]));
      await page.evaluate(() => { __ct.daily().blockSecs = {}; });
      // starting a block starts its work: the Lesson block opens its placement test (while 5 lessons of puzzles are untouched) or its lesson
      await redraw(page);
      const first = await page.evaluate(() => { const b = __ct.lastPlan.blocks.find(x => x.id === 'lesson'); const e = b && b.entries.find(x => x.planned > 0); return e ? { id: e.id, planned: e.planned } : null; });
      if (first && await startBlock(page, 'lesson')) {
        await page.waitForTimeout(4000);
        const w = await page.evaluate(() => ({ hash: location.hash, title: document.querySelector('.topbar .tt b')?.textContent || '', cnt: document.querySelector('.topbar .cnt')?.textContent || '' }));
        check(`starting the Lesson block opens its first task (${first.id})`, first.id === 'place' ? w.title === 'Placement test' && w.cnt === `1 / ${first.planned}` : /^#lesson-/.test(w.hash), JSON.stringify([first, w]));
        if (await page.$('.topbar .x')) { await page.click('.topbar .x'); await page.waitForTimeout(1200); }
      }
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
