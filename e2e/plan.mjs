// The day plan (docs/specs/2026-12-16-day-plan.md, acceptance tests 6 and 7; docs/specs/2026-12-19-today-plan.md): Today at 5 hours and at
// 30 minutes, phone and computer, English and Hebrew, with Or's backup (CT_BACKUP). Today is compact (one line a block, opened on a tap),
// a session from the plan stops at its count and offers Next in plan, the prep tree's new moves open Openings.
// Shots: e2e/shots/today-phone.png, today-phone-he.png, today-block-open-phone.png, today-computer.png (and plan-5h, plan-30m, plan-phone-he,
// plan-phone-5h, plan-30m-he, today-plan-session-phone).
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json node e2e/plan.mjs      (CT_ONLY=phone-en,computer-he picks devices)
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, SHOTS, visibleEnglish, todayEnglish, openBlock, startBlock, setHours, todayRows } from './helpers.mjs';
import { join } from 'node:path';

export async function plan({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) console.log('CT_BACKUP not set or not found: the plan runs on the small starter data, not on Or\'s games');
  let fails = 0;
  const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !extra ? '' : '  <= ' + extra}`); if (!ok) fails++; };
  const full = async (page, name) => { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, name + '.png'), fullPage: true }); };
  const view = async (page, name, top = true) => { mkdirSync(SHOTS, { recursive: true }); if (top) { await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(150); } await page.screenshot({ path: join(SHOTS, name + '.png'), fullPage: false }); };
  const go = async (page, h, wait = 900) => { await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(wait); };
  const redraw = async page => { await go(page, 'train', 400); await go(page, 'today', 1500); };
  const minOf = tag => Number((tag.match(/\d+/g) || [0]).slice(-1)[0]);   // "3 tasks · 45 min": the last number is the minutes

  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const dev = `${phone ? 'phone' : 'computer'}-${lang}`;
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(dev)) continue;
    console.log(`\n-- ${dev} --`);
    const { page, close } = await launch({ phone, lang, baseURL: url, browser });
    const errs = errors(page);
    await openApp(page, 'today');
    // a fresh profile: the hours default to 5 and the shape is saved safely
    check(`${dev}: no saved hours yet, the 5 h button reads 5`, await page.evaluate(() => !('dayHours' in __ct.S.meta) || __ct.S.meta.dayHours == null) && await page.$eval('#hrs button.on', b => b.dataset.v) === '5' && /^5\b/.test(await page.$eval('#hrsbtn', b => b.textContent.trim())));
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

    for (const h of [5, 0.5]) {
      await setHours(page, h);
      const tag = h === 5 ? '5h' : '30m';
      const R = await todayRows(page);
      check(`${dev} ${tag}: the saved choice is ${h}, the header button says so`, await page.evaluate(() => __ct.S.meta.dayHours) === h && (await page.$eval('#hrsbtn', b => b.textContent.trim())).startsWith(h === 5 ? '5' : lang === 'he' ? 'חצי' : '30'));
      check(`${dev} ${tag}: the hours menu is closed again`, await page.$eval('#hrs', m => m.hidden));
      check(`${dev} ${tag}: the plan has rows (${R.map(r => r.blk || 'extra').join(',')})`, R.length > 0);
      check(`${dev} ${tag}: every row shows minutes`, R.every(r => /\d/.test(r.tag) && (lang === 'he' || /min/.test(r.tag))), JSON.stringify(R.filter(r => !/\d/.test(r.tag)).map(r => r.text.slice(0, 60))));
      check(`${dev} ${tag}: no wrapped minutes tag`, R.every(r => !r.wrapsTag), JSON.stringify(R.filter(r => r.wrapsTag).map(r => r.tag)));
      check(`${dev} ${tag}: no Missed puzzles row of its own (they are in Tactics)`, !R.some(r => !r.blk && /Missed puzzles|חידות שפספסת/.test(r.text.slice(0, 40))));
      check(`${dev} ${tag}: no break between the rows`, await page.$$eval('.plan .brk', b => b.length) === 0);
      if (h === 5) {
        const t = R.find(r => r.blk === 'tactics'), g = R.find(r => r.blk === 'games');
        check(`${dev} 5h: Tactics holds the missed puzzles`, !!t && t.sub.some(s => /\d/.test(s.t)) && (lang === 'he' || t.sub.some(s => /^Missed puzzles: \d+$/.test(s.t) && Number(s.t.match(/\d+/)[0]) >= 3)), JSON.stringify(t && t.sub));
        check(`${dev} 5h: the last-game review is first in Your games`, !!g && g.sub.length > 0 && g.sub[0].urg && (lang === 'he' || /^Review your last loss/.test(g.sub[0].t)), JSON.stringify(g && g.sub));
        const blocks = R.filter(r => r.blk).map(r => r.blk), order = ['calc', 'tactics', 'games', 'endgames', 'lesson', 'openings', 'play'];
        check(`${dev} 5h: the blocks are in order (${blocks})`, blocks.every((b, i) => i === 0 || order.indexOf(b) > order.indexOf(blocks[i - 1])));
        const mins = R.filter(r => r.blk).map(r => minOf(r.tag)), total = mins.reduce((a, b) => a + b, 0);
        console.log(`   blocks: ${R.filter(r => r.blk).map((r, i) => r.blk + ' ' + mins[i]).join(', ')}  = ${total} min` + (await page.$('.lighter') ? '  (a lighter day)' : ''));
        const lp = await page.evaluate(() => __ct.lastPlan.blocks.reduce((a, b) => a + b.minutes, 0) + __ct.lastPlan.free);
        check(`${dev} 5h: the plan (minutes + free) is 300 +- 15 (${lp}); the shown tags add to ${total}`, Math.abs(lp - 300) <= 15 && total >= 285 && total <= 315);
        // the block lines count their tasks, and the count is what the plan holds
        const tasks = await page.evaluate(() => __ct.lastPlan.blocks.filter(b => b.minutes > 0).map(b => [b.id, __ct.PL.blockTasks(b)]));
        check(`${dev} 5h: each line counts its tasks (${tasks.map(x => x.join(' ')).join(', ')})`, R.filter(r => r.blk).every(r => { const k = tasks.find(x => x[0] === r.blk); return k && (lang === 'he' && k[1] === 1 ? /אחת/.test(r.tag) : Number(r.tag.match(/\d+/)[0]) === k[1]); }), JSON.stringify(R.map(r => r.tag)));
        // compact: the blocks are closed, one line each; the phone's first screen holds the Next card and 4 lines or more
        const closed = await page.evaluate(() => [...document.querySelectorAll('.plancard .pbh')].map(h => ({ exp: h.getAttribute('aria-expanded'), body: document.getElementById('pbb-' + h.dataset.blk)?.hidden, h: Math.round(h.getBoundingClientRect().height), bottom: Math.round(h.getBoundingClientRect().bottom + window.scrollY) })));
        check(`${dev} 5h: every block is one closed line`, closed.length > 0 && closed.every(c => c.exp === 'false' && c.body === true && c.h <= (phone ? 92 : 80)), JSON.stringify(closed));
        if (phone) {
          const shown = closed.filter(c => c.bottom <= 844).length;
          check(`${dev} 5h: the first phone screen shows the Next card and ${shown} block lines (4 or more)`, shown >= 4 && !!(await page.$('.hero.next')), JSON.stringify(closed.map(c => c.bottom)));
        }
        // a tap opens a block (its tasks and its Start), another tap closes it; one block open at a time
        const bl = R.filter(r => r.blk), blkA = (bl[1] || bl[0]).blk, blkB = bl[2] && bl[2].blk;
        await page.click(`.plan .pbh[data-blk="${blkA}"]`); await page.waitForTimeout(250);
        const o1 = await page.evaluate(k => { const b = document.getElementById('pbb-' + k); return { exp: document.querySelector(`.plan .pbh[data-blk="${k}"]`).getAttribute('aria-expanded'), shown: !!b && !b.hidden && b.getBoundingClientRect().height > 0, start: !!b && !!b.querySelector(`[data-go="${k}"]`), subs: b ? b.querySelectorAll('.sub > span').length : 0 }; }, blkA);
        check(`${dev} 5h: a tap opens ${blkA}: its tasks and its Start`, o1.exp === 'true' && o1.shown && o1.start && o1.subs > 0, JSON.stringify(o1));
        if (blkB) {
          await page.click(`.plan .pbh[data-blk="${blkB}"]`); await page.waitForTimeout(250);
          check(`${dev} 5h: opening ${blkB} closes ${blkA}`, await page.evaluate(([a, b]) => document.getElementById('pbb-' + a).hidden && !document.getElementById('pbb-' + b).hidden, [blkA, blkB]));
          await page.click(`.plan .pbh[data-blk="${blkB}"]`); await page.waitForTimeout(250);
          check(`${dev} 5h: a second tap closes it`, await page.evaluate(b => document.getElementById('pbb-' + b).hidden, blkB));
        }
        await page.evaluate(() => window.scrollTo(0, 0));
        if (!phone && lang === 'en') { await full(page, 'plan-5h'); await view(page, 'today-computer'); }
        if (phone && lang === 'en') { await full(page, 'plan-phone-5h'); await view(page, 'today-phone'); }
        if (phone && lang === 'he') { await full(page, 'plan-phone-he'); await view(page, 'today-phone-he'); }
        if (phone && lang === 'en') {
          await openBlock(page, 'games'); await page.evaluate(() => document.querySelector('.pblock[data-block="games"]').scrollIntoView({ block: 'start' })); await page.waitForTimeout(200);
          await view(page, 'today-block-open-phone', false);
          await page.click('.plan .pbh[data-blk="games"]'); await page.waitForTimeout(200); await page.evaluate(() => window.scrollTo(0, 0));
        }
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
        // every block opened in turn: the tasks of a closed block are checked too
        const left = await todayEnglish(page, []);
        check(`${dev} ${tag}: the Hebrew sweep (every block opened) finds no English sentence (${left.length})`, left.length === 0, left.slice(0, 6).join(' | '));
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
        const note = await page.evaluate(() => document.querySelector('.pblock[data-block="openings"] .pbh .pnote')?.textContent.trim() || '');
        check(`${dev}: the Openings line says "Prep: N new today" (${note})`, pr.minutes === 0 || (lang === 'en' ? /^Prep: \d+ new today/.test(note) : /^הכנה: \d+ /.test(note)), note);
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
      await openBlock(page, 'calc');
      const chips = await page.evaluate(() => [...document.querySelectorAll('#pbb-calc .sub > span')].map(s => s.textContent.trim()));
      const chip = lang === 'en' ? chips.find(t => /^Is it safe\?: \d+$/.test(t)) || '' : chips.find(t => /^האם זה בטוח\?: \d+$/.test(t)) || '';   // (as in i18n-he: "Is it safe?: ⟦0⟧")
      check(`${dev} plan session: Today says "Is it safe?: ${e && e.planned}" (${st.due} due)`, !!e && e.planned === 4 && chip.endsWith(`: ${e.planned}`), JSON.stringify([chips, e && { n: e.n, planned: e.planned }]));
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
      const hero = await page.evaluate(() => { const b = __ct.lastPlan.blocks.find(x => x.id === 'calc'); return { btn: document.querySelector('.hero.next [data-go]')?.textContent.trim() || '', go: document.querySelector('.hero.next [data-go]')?.dataset.go, left: b ? __ct.PL.blockLeft(b) : 0 }; });
      check(`${dev} resume: the Next card reads "Continue · ${hero.left} left"`, hero.go === 'calc' && (lang === 'en' ? hero.btn === `Continue · ${hero.left} left` : hero.btn.includes(String(hero.left)) && /[א-ת]/.test(hero.btn)), JSON.stringify(hero));
      // the break, once: after a block ends, before the next one starts
      await page.evaluate(() => { const dl = __ct.daily(), b = __ct.lastPlan.blocks.find(x => x.id === 'calc'); dl.blockSecs = { ...(dl.blockSecs || {}), calc: b.minutes * 60 }; dl.lastBlk = 'calc'; });
      await redraw(page);
      const brk = await page.evaluate(() => ({ n: document.querySelectorAll('#brk').length, inHero: !!document.querySelector('.hero.next #brk'), between: document.querySelectorAll('.plan .brk').length, next: document.querySelector('.hero.next [data-go]')?.dataset.go }));
      check(`${dev}: the break shows once, in the Next card, after a block ends`, brk.n === 1 && brk.inHero && brk.between === 0 && brk.next !== 'calc', JSON.stringify(brk));
      await page.evaluate(() => { const dl = __ct.daily(), nx = document.querySelector('.hero.next [data-go]')?.dataset.go; if (nx) dl.blockSecs[nx] = 60; });
      await redraw(page);
      check(`${dev}: the break is gone once the next block has started`, await page.$$eval('#brk', b => b.length) === 0);
      await page.evaluate(() => { __ct.forceSpots(null); __ct.S.meta.focus = null; __ct.daily().blockSecs = {}; });
      check(`${dev}: no console errors in the plan session`, errs.list.length === 0, errs.list.slice(0, 3).join(' | '));
    }

    // the review gate (D3 (10)): the next rated game waits for the review of the newest imported game; a review left halfway still holds
    // it, and finishing that review frees it. (The newest imported game here: the newest one with two or more mistakes of his, and so
    // two or more key moments to go through: js/keyrev.js.)
    if (backup && dev === 'phone-en') {
      const g = await page.evaluate(async () => {
        const c = __ct, S = c.S; c.forceSpots([]); S.meta.focus = null;
        const R = await import('./js/review.js'), K = await import('./js/keyrev.js');
        const i = S.games.findIndex(x => S.cls[x.id] && S.cls[x.id].events.filter(e => e.sev === 'blunder' || e.sev === 'mistake').length >= 2 && x.san.length >= 30 && x.ev && !x.pending && K.momentPlies(x, R.labelGame(x, { book: c.bookNow() })).length >= 2);
        window.__keptImp = S.games.slice(0, i).filter(x => S.imported.has(x.id)).map(x => x.id); for (const id of window.__keptImp) S.imported.delete(id);
        const x = S.games[i]; S.imported.add(x.id); S.reviews[x.id] = { id: x.id, flags: {}, done: false }; S.meta.startedAt = 1;
        return { id: x.id, rid: x.rid, i };
      });
      const rated = () => page.evaluate(() => { const a = [...document.querySelectorAll('.plancard .list.plan > a.item')].find(x => /Rated games/.test(x.textContent)); return a ? { href: a.getAttribute('href'), text: a.textContent.replace(/\s+/g, ' ').trim(), wait: a.classList.contains('wait') } : null; });
      await redraw(page);
      const r0 = await rated();
      check(`review gate: the newest imported game not reviewed holds the next rated game (${r0 && r0.text.slice(0, 60)})`, !!r0 && r0.wait && /after your last-(loss|game) review/.test(r0.text) && r0.href === '#game-' + g.rid, JSON.stringify(r0));
      // open its review from that row, answer one key moment, leave: the review is halfway
      const openRow = async () => { await page.click(`.plancard a.item[href="#game-${g.rid}"]`); await page.waitForSelector('#krgo:not([disabled])', { timeout: 30000 }).catch(() => {}); };
      const answer = async () => { await page.click('.bs #hint'); await page.waitForTimeout(400); await page.click('.bs #hint'); await page.waitForSelector('.bs #cont', { timeout: 10000 }).catch(() => {}); };
      await openRow();
      await page.click('#krgo').catch(() => {}); await page.waitForTimeout(1200);
      await answer().catch(() => {});
      const half = await page.evaluate(id => { const v = __ct.S.reviews[id] || {}; return { seen: (v.kp || []).length, done: !!v.done }; }, g.id);
      await page.click('.topbar .x').catch(() => {}); await page.waitForTimeout(1000); await redraw(page);
      const r1 = await rated();
      check(`review gate: a review left halfway (${half.seen} answered) still holds it`, half.seen >= 1 && !half.done && !!r1 && r1.wait && r1.href === '#game-' + g.rid, JSON.stringify([half, r1]));
      // finish it: every key moment answered; then the next rated game is free
      await openRow();
      await page.click('#krgo').catch(() => {}); await page.waitForTimeout(1200);
      const reviewed = () => page.evaluate(id => !!(__ct.S.reviews[id] && __ct.S.reviews[id].done), g.id);
      for (let k = 0; k < 4 && !(await page.$('.bs.krend')); k++) { await answer().catch(() => {}); await page.click('.bs #cont').catch(() => {}); await page.waitForTimeout(1200); }
      check('review gate: the review can be finished (every key moment answered)', await reviewed() && !!(await page.$('.bs.krend')));
      await page.click('.topbar .x').catch(() => {}); await page.waitForTimeout(1000); await redraw(page);
      const r2 = await rated();
      check(`review gate: once it is reviewed the next rated game is free (${r2 && r2.text.slice(0, 50)})`, !!r2 && !r2.wait && r2.href === '#import', JSON.stringify(r2));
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
      const R = await todayRows(page);
      check('a block whose time is used is done: it leaves the plan (Keep going in the Done box)', !R.some(r => r.blk === 'openings') && (await page.$eval('.donebox', d => d.textContent)).includes('Keep going'), JSON.stringify(R.map(r => r.blk)));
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
