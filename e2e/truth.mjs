// What the app says is true on the board (2026-12-17 bug hunt "chess truth"): OP-2 the line page shows the position of the quiz, not another one.
// No backup needed: a fresh profile has every line locked, which is exactly the case that went wrong.
// Part 2, one truth about him (docs/specs/2026-12-19-one-truth.md), with the private backup (CT_BACKUP), the clock at Tuesday 2026-12-15 22:00: Me, the weekly
// report, the roast, Past weeks and Today show the same numbers and focus names, on a phone and a computer, in English and Hebrew; Me is
// 2 phone screens; no English in Hebrew. Shots: me-phone, me-phone-full, me-phone-he, me-computer (and -he). CT_ONLY=phone-en,computer-he picks variants.
import { chromium } from 'playwright';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, openApp, errors, loadBackup, shot, noHorizontalScroll, visibleEnglish, opponentNames, SHOTS } from './helpers.mjs';

export async function truth({ url, browser }) {
  const rows = [], fails = [];
  const check = (name, ok, info = '') => { rows.push({ check: name, ok: ok ? 'yes' : 'NO', info: String(info).slice(0, 120) }); if (!ok) fails.push(`${name}: ${info}`); };
  const { page, close } = await launch({ phone: true, lang: 'en', baseURL: url, browser });
  const errs = errors(page);
  try {
    await openApp(page, 'today');
    // OP-2: tap each "natural move that is wrong"; the board shows the position before the move the line plays there, with my side to move
    for (const [hash, label] of [['dragonline-ad-bb3-oo', 'Accelerated Dragon bb3-oo'], ['whiteline-w-ml-nxe5', 'White ml-nxe5'], ['grline-gd-london-d5', 'Grunfeld london-d5'], ['whiteline-w-sc-nf6-exd5', 'White sc-nf6-exd5']]) {
      await page.evaluate(h => { location.hash = h; }, hash); await page.waitForTimeout(1200);
      await page.evaluate(() => { const d = document.querySelector('#lmore'); if (d) d.open = true; }); await page.waitForTimeout(300); // (the wrong moves sit behind "More")
      const n = await page.evaluate(() => document.querySelectorAll('[data-w]').length);
      check(`${label}: has wrong-move buttons`, n > 0, n);
      for (let i = 0; i < n; i++) {
        await page.evaluate(k => document.querySelectorAll('[data-w]')[k].click(), i); await page.waitForTimeout(700);
        const r = await page.evaluate(async () => {
          const { Chess } = await import('./lib/chess.js');
          const txt = document.querySelector('#wwhy')?.innerText || '', fen = window.__tb.fen(), c = new Chess(fen);
          const opt = document.querySelectorAll('[data-w]'); // the option's san is in the button text: "...h5", "Re1"
          return { txt, fen, turn: c.turn(), btn: [...opt].map(b => b.innerText.trim()) };
        });
        const san = r.btn[i].replace(/^\.+/, '').split(/[,\s]/)[0]; // "Re1, pinning the knight" -> Re1
        const legal = await page.evaluate(([f, s]) => import('./lib/chess.js').then(({ Chess }) => { try { return !!new Chess(f).move(s); } catch (e) { return false; } }), [r.fen, san]);
        check(`${label}: after tapping ${r.btn[i]} the board is the position before it (the move is playable there)`, legal, `${r.fen} :: ${r.txt.replace(/\s+/g, ' ').slice(0, 60)}`);
      }
    }
    check('no page errors', errs.list.length === 0, errs.list.join(' | '));
  } catch (e) { check('ran to the end', false, e.message.split('\n')[0]); }
  await close();
  console.table(rows); for (const f of fails) console.log('FAIL ' + f);
  return fails.length + await oneTruth({ url, browser });
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function oneTruth({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('one truth: CT_BACKUP not set or not found, skipped'); return 0; }
  const data = JSON.parse(readFileSync(backup, 'utf8')), oppNames = [...opponentNames(), ...data.games.map(g => String(g.opp).toLowerCase())];
  let fails = 0;
  const check = (dev, name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${dev}: ${name}${ok || !extra ? '' : '  <= ' + String(extra).slice(0, 300)}`); if (!ok) fails++; };
  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const dev = `${phone ? 'phone' : 'computer'}-${lang}`, sfx = (phone ? 'phone' : 'computer') + (lang === 'he' ? '-he' : ''), en = lang === 'en';
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(dev)) continue;
    console.log(`\n-- one truth: ${dev} --`);
    const { page, close } = await launch({ phone, lang, baseURL: url, browser });
    const errs = errors(page);
    const go = async (h, ms = 1300) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(ms); };
    const vals = () => page.evaluate(() => { const o = {}; for (const el of document.querySelectorAll('#view [data-st]')) { const k = el.dataset.st; (o[k] ||= []).push({ t: el.textContent.replace(/\s+/g, ' ').trim(), v: el.dataset.v ?? null }); } return o; });
    const english = async (what, root = '#view') => { if (en) return; const t = await visibleEnglish(page, [...oppNames, 'chess.com'], root); check(dev, `no English on ${what}`, t.length === 0, t.slice(0, 3).join(' | ')); };
    const noScroll = async what => { if (!phone) return; const r = await noHorizontalScroll(page); check(dev, `no horizontal scroll on ${what}`, r.ok, `${r.scrollWidth}>${r.clientWidth}`); };
    try {
      await page.clock.setFixedTime(new Date(2026, 11, 15, 22, 0, 0));
      await page.emulateMedia({ reducedMotion: 'reduce' }); // the numbers are read at once (no count-up)
      await openApp(page, 'today'); await loadBackup(page, backup);
      if (await page.$('#roast')) { await page.click('#rx'); await sleep(500); }
      // the module's numbers (js/stats.js snapshot) and the focus
      const want = await page.evaluate(() => {
        const sn = __ct.snapshot(), SX = __ct.SX, f = SX.perGameText, w = sn.weeks[0];
        const span = SX.ratingSpan(__ct.S.games, w.start, w.end, __ct.saveOf().voided);
        return { n: sn.week.n, bpg: f(sn.week.perGame), prevBpg: f(sn.prev.perGame), pct: sn.week.pct, rating: sn.week.rating.from != null ? `${sn.week.rating.from}>${sn.week.rating.to}` : '',
          now: sn.recent.now, diff: sn.recent.diff, focus: __ct.focusSpots().map(x => x.key), focusEn: __ct.focusSpots().map(x => x.title), wk: { key: w.key, n: w.n, wins: w.wins, bpg: f(w.perGame), bpg1: (Math.round(w.perGame * 10) / 10).toFixed(1), rating: `${span.from} → ${span.to}` } };
      });
      check(dev, 'the save is the private backup\'s: 35 games this week, 1.34 blunders a game, 1650 → 1710, rating 1710 (+95 in your last 40 games)', want.n === 35 && want.bpg === '1.34' && want.rating === '1650>1710' && want.now === 1710 && want.diff === 95, JSON.stringify(want));
      check(dev, 'three focus spots', want.focus.length === 3, JSON.stringify(want.focus));
      // Me
      await go('me', 1800);
      const me = await vals(), meH = await page.evaluate(() => ({ h: document.documentElement.scrollHeight, vh: innerHeight, ids: [...document.querySelectorAll('#mepage > section')].map(x => x.id) }));
      const one = (o, k, f = 't') => (o[k] && o[k][0] ? o[k][0][f] : null);
      // Profile (docs/specs/2026-12-22-ui-plan.md, step 5): rating, this week, your focus, the skills card, the rows
      check(dev, 'Me: one container per card, in order (top, this week, focus, skills, details)', meH.ids.join() === 'me-top,me-week,me-focus,me-skill,me-details', meH.ids.join());
      if (phone) check(dev, `Me fits in 2.2 phone screens (${meH.h}px of ${meH.vh})`, meH.h <= 2.2 * meH.vh, meH.h);
      check(dev, 'Me: rating now and +N are the module\'s', +one(me, 'rating-now', 'v') === want.now && +one(me, 'recent-diff', 'v') === want.diff && one(me, 'rating-now') === String(want.now), JSON.stringify([me['rating-now'], me['recent-diff']]));
      check(dev, 'Me: This week is the module\'s (games, blunders a game, score, rating)', +one(me, 'week-n', 'v') === want.n && one(me, 'week-bpg') === want.bpg && one(me, 'week-pct') === `${want.pct}%` && one(me, 'week-rating', 'v') === want.rating, JSON.stringify(me));
      const meFocus = (me.focus || []).map(x => x.t);
      if (en) check(dev, 'Me: the focus names are the glossary\'s, in the focus order', meFocus.join('|') === want.focusEn.join('|'), meFocus.join('|') + ' vs ' + want.focusEn.join('|'));
      const lv = one(me, 'lv', 'v');
      await noScroll('Me'); await english('Me');
      await shot(page, `me-${sfx}`);
      if (phone) await page.screenshot({ path: join(SHOTS, `me-${sfx}-full.png`), fullPage: true });
      // the report
      await go('week', 1500);
      const rp = await vals();
      check(dev, 'the report: the same games, blunders a game (this and last week) and rating as Me', +one(rp, 'week-n', 'v') === want.n && one(rp, 'week-bpg') === one(me, 'week-bpg') && one(rp, 'prev-bpg') === want.prevBpg && one(rp, 'week-rating', 'v') === one(me, 'week-rating', 'v'), JSON.stringify(rp));
      check(dev, 'the report: its rating line ends at Me\'s rating now', new RegExp(`\\b${want.now}\\D*$`).test(one(rp, 'recent-line') || ''), one(rp, 'recent-line'));
      check(dev, 'the report: the same 3 focus names as Me, in order', (rp.focus || []).map(x => x.t).join('|') === meFocus.join('|'), (rp.focus || []).map(x => x.t).join('|'));
      await noScroll('the report'); await english('the report');
      // Today: its focus line is the first focus spot of Me (a note about a rule takes the line's place); the level: Level and rank = Me
      await go('today', 2000);
      const td = await page.evaluate(() => ({ focus: document.querySelector('.t2focus b')?.textContent.trim() || null, note: !!document.querySelector('.t2note') }));
      check(dev, 'Today: the focus is the first of Me\'s 3 focus names', td.note || td.focus === meFocus[0], JSON.stringify([td, meFocus[0]]));
      await go('me-level', 1200);
      const lvl = await page.evaluate(() => (/(\d+)/.exec(document.querySelector('.xpbar b')?.textContent || '') || [])[1] || null);
      check(dev, 'Level and rank: the same level as Me', lvl === lv, JSON.stringify([lvl, lv]));
      // Past weeks: the roast's week
      await go('me-weeks', 1300);
      const row = await page.evaluate(k => document.querySelector(`#roastcard [data-week="${k}"]`)?.innerText.replace(/\s+/g, ' ') || '', want.wk.key);
      check(dev, `Past weeks: the week of ${want.wk.key} has its games, wins and blunders a game`, row.includes(String(want.wk.n)) && row.includes(String(want.wk.wins)) && row.includes(want.wk.bpg), row);
      await noScroll('Past weeks'); await english('Past weeks');
      // the roast of that week: cover = the row, trend = the row's value, the fix = one of the 3 focus names
      await go('roast', 2500);
      await page.waitForSelector('#roast[data-card="cover"]', { timeout: 120000 }); await sleep(2500);
      const cover = await page.evaluate(() => ({ nums: [...document.querySelectorAll('#rbody .rstat b.rnum')].map(b => +b.dataset.to), rating: document.querySelector('#rbody .rstat b[data-notr]')?.textContent.replace(/[\u2066\u2069]/g, '') || '' }));
      check(dev, 'the roast cover: the same games and wins as Past weeks, and the week\'s rating A → B', cover.nums[0] === want.wk.n && cover.nums[1] === want.wk.wins && cover.rating === want.wk.rating, JSON.stringify([cover, want.wk]));
      let trend = null, fix = null;
      for (let k = 0; k < 14 && !fix; k++) {
        await page.keyboard.press(en ? 'ArrowRight' : 'ArrowLeft'); await sleep(300);
        const c = await page.evaluate(() => { const r = document.querySelector('#roast'); return { id: r.dataset.card, rows: [...r.querySelectorAll('.rtr:not(.rth)')].map(x => [...x.children].map(y => y.textContent.replace(/[▲▼=]/g, '').trim())), fix: r.querySelector('.rbig .rtext')?.textContent.trim() || null, head: [...r.querySelectorAll('.rtr.rth span')].map(x => x.textContent.trim()) }; });
        if (c.id === 'trend') trend = c; if (c.id === 'fix') fix = c.fix;
      }
      check(dev, 'the roast trend: its blunders a game is the Past weeks row, and its columns are the two weeks\' dates', !!trend && trend.rows[1] && trend.rows[1][2] === want.wk.bpg1 && trend.head.length === 3 && trend.head.slice(1).every(t => /\d/.test(t)), JSON.stringify(trend));
      check(dev, 'the roast fix: one of the 3 focus names', !!fix && meFocus.includes(fix), JSON.stringify([fix, meFocus]));
      await english('the roast', '#roast');
      check(dev, 'no console or page errors', errs.list.length === 0, errs.list.slice(0, 3).join(' | '));
    } catch (e) { check(dev, 'ran to the end', false, e.message.split('\n')[0]); }
    await close();
  }
  return fails;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await truth({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
