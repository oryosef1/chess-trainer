// Navigation, daily flow and sessions (hunt fixes T1-T12, D1, D6, D7, G12, G13): Back never restarts or closes a drill, a background
// analysis never wipes a drill, and so on. Phone, English, Or's backup (CT_BACKUP) for the parts that need games.
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json CT_E2E=flow npm run e2e
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { launch, openApp, loadBackup, errors, startBlock, setHours, todayRows } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const go = async (page, h, wait = 900) => { await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(wait); };
const where = page => page.evaluate(() => ({ hash: location.hash, topbar: !!document.querySelector('.topbar'), title: document.querySelector('.topbar .tt b')?.textContent || '', cnt: document.querySelector('.topbar .cnt')?.textContent || '', len: history.length }));

export async function flow({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  let fails = 0;
  const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !extra ? '' : '  <= ' + extra}`); if (!ok) fails++; };
  const { page, close } = await launch({ phone: true, baseURL: url, browser });
  const errs = errors(page);
  await openApp(page, 'today');
  if (backup) await loadBackup(page, backup);
  const only = process.env.CT_FLOW ? process.env.CT_FLOW.split(',') : null, on = k => !only || only.includes(k);

  // D1: Back leaves the four drills, it does not restart them
  if (on('D1') && backup) for (const [from, sel] of [['tr-calc', 'bcdrill'], ['tr-calc', 'swapdrill'], ['tr-calc', 'bforce'], ['tr-mine', 'pundrill']]) {
    await go(page, 'today', 600); await go(page, from, 900);
    const a = await page.$(`a[href="#${sel}"]`);
    if (!a) { check(`D1 ${sel}: the row is on ${from}`, false); continue; }
    await a.click(); await sleep(3500);
    check(`D1 ${sel}: the drill opened`, (await where(page)).hash.startsWith('#' + sel));
    await page.click('.topbar .x'); await sleep(2000);
    const w = await where(page);
    check(`D1 ${sel}: the top-bar back leaves the drill`, w.hash === '#' + from && !w.topbar, JSON.stringify(w));
    await page.goBack(); await sleep(2000);
    const w1 = await where(page);
    check(`D1 ${sel}: Back after leaving by a button does not open the drill again`, !w1.hash.startsWith('#' + sel) && !w1.topbar, JSON.stringify(w1));
    await go(page, from, 900);
    await page.click(`a[href="#${sel}"]`); await sleep(3000);
    await page.goBack(); await sleep(2000);
    const w2 = await where(page);
    check(`D1 ${sel}: the phone back leaves the drill`, w2.hash === '#' + from && !w2.topbar, JSON.stringify(w2));
  }

  // T1: the screen drawn again by a finished background job (routeIdle) never wipes a drill opened from Today
  if (on('T1') && backup) {
    const mark = () => page.evaluate(() => { const v = document.querySelector('#view'); v.firstElementChild.dataset.mk = '1'; });
    const kept = () => page.evaluate(() => !!document.querySelector('#view [data-mk]'));
    await go(page, 'today', 1500); await mark(); await page.evaluate(() => __ct.routeIdle()); await sleep(500);
    check('T1: an idle Today is drawn again', !(await kept()));
    for (const blk of ['openings', 'tactics']) {
      if (await page.$('.topbar .x')) { await page.click('.topbar .x'); await sleep(1200); } else await go(page, 'today', 1500);
      if (!(await startBlock(page, blk))) { check(`T1 ${blk}: the row is on Today`, false, await page.evaluate(() => location.hash + ' ' + [...document.querySelectorAll('[data-blk]')].map(r => r.dataset.blk))); continue; }
      await sleep(2500);
      const w = await where(page); await mark();
      await page.evaluate(() => __ct.routeIdle()); await sleep(600);
      check(`T1 ${blk}: the drill stays open after a background redraw`, w.topbar && await kept() && (await where(page)).topbar, JSON.stringify(w));
    }
    if (await page.$('.topbar .x')) { await page.click('.topbar .x'); await sleep(1200); }
  }

  // T4, T6: Today's counts are what is planned, "+N tomorrow" counts only rows with a chip; the last-loss review is on the 1- and 2-hour days
  if ((on('T4') || on('T6')) && backup) {
    await go(page, 'today', 1500);
    const rows = () => todayRows(page);
    const pl = () => page.evaluate(() => __ct.lastPlan.blocks.map(b => ({ id: b.id, entries: b.entries.map(e => ({ id: e.id, n: e.n, planned: e.planned, over: e.over })) })));
    for (const h of [5, 1, 2]) {
      await setHours(page, h); await sleep(300);
      const R = await rows(), P = await pl();
      if (h === 5) {
        const g = R.find(r => r.blk === 'games'), pg = P.find(b => b.id === 'games').entries.find(e => e.id === 'games'), c = g && g.chips.find(x => /^Games to review: \d+/.test(x));
        check('T4: Games to review shows the planned count', !c || Number(c.match(/\d+/)[0]) === pg.planned, JSON.stringify([c, pg]));
        const l = R.find(r => r.blk === 'lesson'), pe = P.find(b => b.id === 'lesson').entries.find(e => e.id === 'lesson') || { planned: 0 }, lc = l && l.chips.find(x => /^Lessons due: \d+/.test(x));
        check('T4: Lessons due shows the planned count', !lc || Number(lc.match(/\d+/)[0]) === pe.planned, JSON.stringify([lc, pe]));
        for (const b of P) { const row = R.find(r => r.blk === b.id); if (!row) continue; const want = b.entries.reduce((a, e) => a + (e.planned > 0 ? e.over : 0), 0), got = Number((row.over.match(/\d+/) || [0])[0]);
          check(`T4: ${b.id}: "+N tomorrow" counts only the rows with a chip (${want})`, got === want, row.over); }
      } else {
        const g = R.find(r => r.blk === 'games');
        check(`T6 ${h} h: the review of the last game is in Your games`, !!g && g.chips.some(x => /^Review your last (loss|game)/.test(x)), JSON.stringify(g));
        const rated = R.find(r => /Rated games/.test(r.text));
        check(`T6 ${h} h: rated games wait for it`, !!rated && /after/i.test(rated.text), rated && rated.text);
      }
    }
  }

  // T3: the intro's detour ends when it is left: a later "find better" screen goes back to its game, not to the trophy page
  if (on('T3') && backup) {
    await go(page, 'today', 1000);
    await page.evaluate(() => { __ct.S.introNext = 'intro-4'; }); await go(page, 'games', 800);
    check('T3: introNext is cleared by leaving to another screen', await page.evaluate(() => __ct.S.introNext == null));
    const g = await page.evaluate(() => { const x = __ct.S.games.find(q => __ct.S.cls[q.id].events.length); return { rid: x.rid, ply: __ct.S.cls[x.id].events[0].ply }; });
    await go(page, `fix-${g.rid}-${g.ply}`, 1200);
    check('T3: the fix screen goes back to its game', await page.$eval('.topbar .x', x => x.dataset.close) === 'game-' + g.rid);
  }

  // T9: Import's "Check for new games" gives up when Chess.com never answers (the timeout is shortened here)
  if (on('T9')) {
    await go(page, 'import', 900);
    await page.evaluate(() => { __ct.S.fetchMs = 1500; });
    await page.route('https://api.chess.com/**', () => { /* never answers */ });
    await page.click('#fetchcc'); await sleep(4000);
    const r = await page.evaluate(() => ({ btn: document.querySelector('#fetchcc')?.textContent, off: document.querySelector('#fetchcc')?.disabled, msg: document.querySelector('#prog')?.innerText || '' }));
    check('T9: the button is back and a message says Chess.com did not answer', r.btn === 'Check for new games' && !r.off && /did not answer/.test(r.msg), JSON.stringify(r));
    await page.unroute('https://api.chess.com/**');
  }

  // T10, T12: Me's "This week" is today and the 6 days before, its dates shown; a blitz profile never sees "rapid" alone.
  // Changed 2026-12-19 (docs/specs/2026-12-19-one-truth.md D2): it was the Sunday week; the Sunday weeks are now Past weeks, named only by their dates.
  if ((on('T10') || on('T12')) && backup) {
    await go(page, 'me', 1500);
    const card = () => page.evaluate(() => { const c = document.querySelector('#me-week'); return c ? c.innerText.replace(/\s+/g, ' ') : ''; });
    const want = await page.evaluate(() => { const d = new Date(), s = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 6).getTime(); return __ct.S.games.filter(g => g.end * 1000 >= s && g.end * 1000 < s + 7 * 864e5).length; });
    const t = await card();
    const dates = await page.evaluate(() => { const d = new Date(), f = x => x.toLocaleDateString('en-US', { day: 'numeric', month: 'short' }); return `${f(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 6))}–${f(d)}`; });
    check(`T10: This week counts today and the 6 days before (${want} games, ${dates})`, new RegExp(`\\b${want} rapid games`).test(t) && t.includes(dates), t);
    await page.evaluate(() => { __ct.S.meta.games = 'blitz'; }); await go(page, 'today', 1200); await go(page, 'me', 1200);
    const t2 = await card(), me = await page.evaluate(() => document.querySelector('#view').innerText);
    check('T12: Me says rapid and blitz games for a blitz profile', /\d+ rapid and blitz games/.test(t2) && !/\brapid games\b/.test(t2), t2);
    check('T12: the rating card says rapid and blitz', !/\d{3,4}\s+rapid(?! and)/i.test(me.replace(/\n/g, ' ')), me.slice(0, 200));
    await go(page, 'today', 1500);
    const rated = await page.evaluate(() => [...document.querySelectorAll('#view .item')].map(x => x.innerText).filter(x => /Rated games/.test(x)).join(' | '));
    check('T12: the Rated games row on Today names rapid or blitz', !/Rapid on Chess\.com/.test(rated), rated);
    await page.evaluate(() => { __ct.S.meta.games = 'rapid'; });
  }

  // T5: a session left before its end counts the items answered (Today's "Done: X of Y", the pace)
  if (on('T5') && backup) {
    await go(page, 'today', 800); await go(page, 'bcdrill', 3500);
    const before = await page.evaluate(() => (__ct.daily().blockItems || {}).calc || 0);
    for (let k = 0; k < 3; k++) { await page.click('#safe'); await sleep(500); await page.click('#nx'); await sleep(600); }
    await sleep(1500);
    await page.click('.topbar .x'); await sleep(1500);
    const after = await page.evaluate(() => (__ct.daily().blockItems || {}).calc || 0);
    check(`T5: three answered items of a session left early are counted (${before} -> ${after})`, after - before === 3);
  }

  // D6: every live check times out: no "0 of 0 right", and the waiting is not counted as training time
  if (on('D6') && backup) {
    await go(page, 'tr-mine', 900);
    const n = await page.evaluate(() => { const P = __ct.convPoolNow(); window.__live = P.punish.filter(x => !__ct.convRecSync(x)); __ct.convSearchFn = () => new Promise(() => {}); __ct.convTimeout = 800; return window.__live.length; });
    if (n < 2) check('D6: the backup has positions that need a live check', false, String(n));
    else {
      const secs0 = await page.evaluate(() => (__ct.daily().blockSecs || {}).games || 0);
      await page.evaluate(() => { location.hash = 'pundrill'; }); await sleep(400);
      await page.evaluate(() => __ct.punRun({ list: window.__live.slice(0, 2), title: 'Punish his mistake', close: 'tr-mine', again: () => {} }));
      await page.waitForSelector('#again', { timeout: 20000 });
      const r = await page.evaluate(() => ({ text: document.querySelector('#view').innerText, secs: (__ct.daily().blockSecs || {}).games || 0 }));
      check('D6: the end screen says the positions could not be checked', !/0 of 0/.test(r.text) && /could not be checked|Could not check/.test(r.text), r.text.slice(0, 160));
      check('D6: the waiting does not count as training time', r.secs === secs0, `${secs0} -> ${r.secs}`);
    }
  }

  // G13, G12: Back during a coach game asks first; after the game, New game and one Back leaves
  if (on('G12') || on('G13')) {
    await go(page, 'train', 800); await go(page, 'play', 1000);
    await page.click('#go'); await page.waitForFunction(() => window.__tb && !!document.querySelector('#resign'), null, { timeout: 20000 }); await sleep(800);
    check('G13: the leave guard is set before the first move', await page.evaluate(() => !!__ct.S.guard));
    // his turn may come first (Black): wait until the board takes a move, make the first legal one, wait for his reply (a new turn of ours)
    await page.waitForFunction(() => window.__tb.inputOn, null, { timeout: 60000 });
    const f0 = await page.evaluate(() => window.__tb.fen()), mv = new Chess(f0).moves({ verbose: true })[0];
    await page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [mv.from, mv.to]);
    // a move outside his repertoire is only a move once he keeps it (the coach asks first: "Keep my move" / "Play the book move"); Back asks "Leave this game?" only after one of his own moves
    await sleep(1500); { const keep = await page.$('#keepit'); if (keep) { await keep.click(); await sleep(400); } }
    await page.waitForFunction(() => window.__tb.inputOn, null, { timeout: 90000 }).catch(() => {}); await sleep(800);
    check('G13: the leave guard stays after a move', await page.evaluate(() => !!__ct.S.guard));
    await page.goBack(); await sleep(800);
    check('G13: Back during the game asks "Leave this game?"', !!(await page.$('#leavebar')) && (await where(page)).hash === '#play');
    await page.click('#lstay'); await sleep(300);
    for (let k = 0; k < 8; k++) {   // coaching questions and moves outside his repertoire ask first: answer them away until the plain Resign bar is back
      if (await page.$('#resign') && await page.evaluate(() => window.__tb.inputOn)) break;
      for (const q of ['#keepit', '#nothing', '#nx', '#cont']) { const b = await page.$(q); if (b) { await b.click().catch(() => {}); break; } }
      await sleep(1500);
    }
    // resign, then New game, then one Back
    await page.click('#resign'); await page.click('#resign'); await sleep(800);
    await page.waitForSelector('#again', { timeout: 10000 });
    await page.click('#again'); await sleep(800);
    const w = await where(page);
    check('G12: New game shows the setup', w.hash === '#play' && !!(await page.$('#go')), JSON.stringify(w));
    await page.goBack(); await sleep(900);
    const w2 = await where(page);
    check('G12: one Back after New game leaves Play the coach', w2.hash !== '#play', JSON.stringify(w2));
  }

  // T2: the top-bar back after a Back does not close the app (deep link, ‹, phone Back, ‹ again)
  if (on('T2')) {
    for (const first of ['settings', 'week']) {
      await page.goto('about:blank'); await page.goto(`${url}/?dev#${first}`); await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 }); await sleep(800);
      await page.click('.topbar .x'); await sleep(900);
      const a = await where(page);
      await page.goBack(); await sleep(900);
      const b = await where(page);
      await page.click('.topbar .x'); await sleep(900);
      const c = await where(page);
      check(`T2 #${first}: ‹ goes to Me, Back returns, ‹ again goes to Me and the app stays open`, a.hash === '#me' && b.hash === '#' + first && c.hash === '#me' && page.url().startsWith(url), JSON.stringify([a.hash, b.hash, c.hash, page.url()]));
    }
  }

  check('no page errors', errs.list.length === 0, errs.list.join(' | '));
  await close();
  return fails;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await flow({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
