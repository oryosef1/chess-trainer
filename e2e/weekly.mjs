// Your week (docs/specs/2026-12-22-weekly.md) with a fixed clock and the seed games: Today's one quiet line (there once, gone when opened or
// after 3 days), the screen (at most 60 words, one main and one quiet button), its drill, the link in the weekly report, a week of one game and
// no games at all. A 360x740 phone in English and Hebrew, and a computer. Memory mode (?dev&sync: the seed games ship with that player, so a
// case with fewer games drops them in the page), Chess.com mocked. Shots: e2e/shots/wk-*.
//   node e2e/weekly.mjs      (CT_ONLY=phone-en picks variants)
import { chromium } from 'playwright';
import { launch, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const at = (m, d, h = 9) => new Date(2026, m - 1, d, h).getTime();
const MONDAY = at(11, 30);   // the week Nov 22-28 has just ended; the seed has its games and the week before it
// Monday, Dec 21: the week of Dec 13 had fewer walked-into tactics than usual and no mistake that came in two games
const KINDS = ['hung', 'ignored', 'miscount', 'tactic', 'missed', 'punish', 'slip', 'endgame'];

export async function weekly({ url, browser }) {
  const failures = [], rows = [], english = new Set();
  for (const [name, phone, lang] of [['phone-en', true, 'en'], ['phone-he', true, 'he'], ['computer', false, 'en']]) {
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(name)) continue;
    const t0 = Date.now(), row = { variant: name, today: 0, week: 0 };
    let page, close, errs;
    const check = (cond, msg) => { if (!cond) failures.push(`${name}: ${msg}`); return !!cond; };
    const L = (en, he) => (lang === 'he' ? he : en);
    const ready = () => page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 });
    const go = async (h, wait = 700) => { await page.evaluate(h => { location.hash = h; }, h); await sleep(wait); };
    const hash = () => page.evaluate(() => location.hash);
    // a new page at a moment, with these day records; keep: which of the player's games stay (null = all)
    const fresh = async (now, learnDays = {}, keep = null) => {
      if (close) await close();
      ({ page, close } = await launch({ phone, lang, baseURL: url, browser }));
      if (phone) await page.setViewportSize({ width: 360, height: 740 });
      await page.clock.install({ time: now });
      errs = errors(page);
      await page.route('https://api.chess.com/**', r => r.fulfill({ status: 200, contentType: 'application/x-chess-pgn', headers: { 'access-control-allow-origin': '*' }, body: '' }));
      await page.goto(`${url}/?dev&sync#today`); await ready();
      await page.waitForFunction(() => __ct.S.games.length > 100 && Object.keys(__ct.S.cls).length > 100, null, { timeout: 30000 }); await sleep(600);
      await page.evaluate(({ learnDays, keep }) => {
        Object.assign(__ct.S.meta, { introDone: true, noMove: true, rankSeen: 99, learnDays });
        if (keep) __ct.S.games = __ct.S.games.filter(g => g.end * 1000 < keep.before).concat(__ct.S.games.filter(g => g.end * 1000 >= keep.before).sort((a, b) => a.end - b.end).slice(0, keep.first));
      }, { learnDays, keep });
      await go('train', 300); await go('today', 900);
    };
    const look = () => page.evaluate(() => {
      const t = document.querySelector('#view .t2'); if (!t) return null;
      const vis = e => e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden';
      const text = e => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
      const offers = [...document.querySelectorAll('#view a.t2week')].filter(vis), steps = t.querySelector('.t2steps');
      return { page: t.dataset.page, head: text(t.querySelector('h1')), offers: offers.map(text),
        // above the plan: before the week's focus line (on a phone that is above the steps, on a computer the top of the side column)
        offerBox: offers[0] ? { h: offers[0].getBoundingClientRect().height, above: offers[0].getBoundingClientRect().top < (t.querySelector('.t2focus') || steps).getBoundingClientRect().top } : null,
        mainIn: [...t.querySelectorAll('.t2main')].filter(vis).every(e => e.getBoundingClientRect().bottom <= innerHeight + 1),
        main: [...t.querySelectorAll('.t2main')].filter(vis).map(text), quiet: [...t.querySelectorAll('.t2quiet')].filter(vis).map(text),
        lines: [...t.querySelectorAll('.wklines li')].map(li => [li.dataset.part, text(li)]), dates: text(t.querySelector('.wkdates')),
        words: t.innerText.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length,
        filled: (() => { const brand = getComputedStyle(t.querySelector('.t2main') || t).backgroundColor;
          return [...document.querySelectorAll('#view button, #view a')].filter(e => vis(e) && getComputedStyle(e).backgroundColor === brand).length; })(),
        sizes: [...new Set([...t.querySelectorAll('*')].filter(e => vis(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(e => Math.round(parseFloat(getComputedStyle(e).fontSize))))],
        small: [...t.querySelectorAll('button, a')].filter(e => vis(e) && e.getBoundingClientRect().height < 43.5).map(e => text(e) || e.className),
        tabs: (() => { const n = document.querySelector('nav.tabs'); return !!n && getComputedStyle(n).display !== 'none'; })() };
    });
    const screen = async state => {
      await page.evaluate(() => { document.querySelectorAll('.toast, #toast').forEach(e => e.remove()); window.scrollTo(0, 0); });
      const v = await look();
      if (!check(v, `${state}: the page is there`)) return { offers: [], main: [], quiet: [], lines: [] };
      check(v.main.length === 1 && v.filled === 1, `${state}: one main button (${JSON.stringify(v.main)}, filled ${v.filled})`);
      check(!v.small.length, `${state}: targets 44 px (${v.small.join(', ')})`);
      const s = await noHorizontalScroll(page); check(s.ok, `${state}: no sideways scroll (${s.scrollWidth}>${s.clientWidth})`);
      await shot(page, `wk-${state}-${name}`);
      if (lang === 'he') for (const s of await visibleEnglish(page, opponentNames(), '#view .t2')) english.add(`${state}: ${s}`);
      return v;
    };

    try {
      // his games on those days start at 21:54 (Nov 23), 00:25 (Nov 24) and 02:38 (Nov 26)
      const learnDays = { '2026-11-17': at(11, 17, 6), '2026-11-23': at(11, 23, 6), '2026-11-24': at(11, 24, 0), '2026-11-26': at(11, 26, 23) };
      await fresh(MONDAY, learnDays);
      let v = await screen('1-today');
      row.today = v.words;
      check(v.offers.join() === L('Your week is ready›', 'השבוע שלך מוכן›'), `Today offers the week once (${v.offers})`);
      check(v.offerBox && v.offerBox.h >= 43.5 && v.offerBox.above, `the line is above the plan and 44 px (${JSON.stringify(v.offerBox)})`);
      check(v.words <= 45, `Today stays within 45 words (${v.words})`);
      check(v.mainIn, 'the main button stays on the screen');
      check(!(await page.evaluate(() => __ct.S.meta.weekSeen)), 'seeing Today does not mark the week as seen');

      await page.click('#view a.t2week'); await sleep(900);
      check(await hash() === '#weekly', `the line opens the week (${await hash()})`);
      v = await screen('2-week');
      row.week = v.words;
      check(v.page === 'weekly' && v.head === L('Your week', 'השבוע שלך'), `the screen (${v.page} ${v.head})`);
      check(v.words <= 60, `at most 60 words (${v.words})`);
      check(v.sizes.every(s => [28, 20, 17, 14].includes(s) || !phone), `text sizes 28, 20, 17, 14 (${v.sizes})`);
      check(v.lines.map(l => l[0]).join() === 'learned,cost', `two lines (${JSON.stringify(v.lines)})`);
      // Nov 23 and 24 were learned before the first game, Nov 26 after it; he played on all seven days
      check(v.lines[0][1] === L('You learned before playing on 2 of 7 days.', 'ב־2 מתוך 7 ימים למדת לפני ששיחקת.'), `learned line (${v.lines[0][1]})`);
      check(/11/.test(v.lines[1]?.[1]), `the cost line has its number of games (${v.lines[1]?.[1]})`);
      check(v.main[0] === L('Practise spotting tactics', 'תרגל לזהות טקטיקות'), `the button names the focus (${v.main[0]})`);
      check(v.quiet.join() === L('All numbers', 'כל המספרים'), `one quiet button (${v.quiet})`);
      check(!phone || !v.tabs, 'the tabs are hidden on a phone');
      const meta = await page.evaluate(() => ({ seen: __ct.S.meta.weekSeen, goal: __ct.S.meta.weekGoal }));
      check(meta.seen === 20261122 && meta.goal && meta.goal.kind === 'tactic' && meta.goal.week === '2026-11-29', `remembered (${JSON.stringify(meta)})`);

      await page.click('#wkgo'); await sleep(1800);
      // the tactics drill runs in place, others have their own address
      const h = await hash(), left = await page.evaluate(() => !document.querySelector('#view .t2[data-page=weekly]') && !!document.querySelector('#view .board, #view [data-sq]'));
      check(h !== '#today' && left, `the button opens the drill, on a board (${h})`);
      await shot(page, `wk-3-drill-${name}`);
      await go('today', 900);
      v = await screen('4-today-after');
      check(!v.offers.length, `the line is gone once opened (${v.offers})`);
      await go('weekly', 900);
      await page.click('#wkall'); await sleep(900);
      check(await hash() === '#week', `"All numbers" opens the weekly report (${await hash()})`);
      check(await page.$('#wk-short'), 'the weekly report links back');
      await shot(page, `wk-5-report-${name}`);
      await page.click('#wk-short'); await sleep(900);
      check(await hash() === '#weekly', 'the link opens the week');
      await page.click('#view .t2back'); await sleep(900);
      check(/^#(today)?$/.test(await hash()), `back goes to Today (${await hash()})`);

      // every kind's drill opens from where the button is, when it has something
      const opened = [];
      for (const k of KINDS) {
        await go('weekly', 700);
        const has = await page.evaluate(k => !!__ct.weekDrill(k), k);
        if (!has) continue;
        await page.evaluate(k => __ct.weekDrill(k)(), k); await sleep(1500);
        const to = await hash(), inPlace = await page.evaluate(() => !document.querySelector('#view .t2[data-page=weekly]'));
        check(to !== '#weekly' || inPlace, `${k}: its drill opens (${to})`);
        opened.push(k);
        await go('today', 500);
      }
      row.drills = opened.join(' ');
      check(opened.length >= 4, `drills with something to practise (${opened})`);
      check(!errs.list.length, `no errors (${[...new Set(errs.list)].slice(0, 4).join(' | ')})`);

      /* ---- three days later, never opened: no line ---- */
      await fresh(at(12, 2), learnDays);
      v = await look();
      check(v && !v.offers.length, `after 3 days there is no line (${v && v.offers})`);

      /* ---- something got better, nothing kept costing: the plain button ---- */
      await fresh(at(12, 21));
      await go('weekly', 900);
      v = await screen('6-better');
      check(v.lines.map(l => l[0]).join() === 'learned,better', `learned and better (${JSON.stringify(v.lines)})`);
      check(v.main[0] === L("Start today's practice", 'התחל את התרגול של היום'), `no cost: the plain button (${v.main[0]})`);
      await page.click('#wkgo'); await sleep(900);
      check(/^#(today)?$/.test(await hash()), `it goes to Today (${await hash()})`);

      /* ---- the longest screen (the words only: drawn from a made-up summary) ---- */
      await go('weekly', 900);
      await page.evaluate(async lang => {
        const { weeklyHtml } = await import('./js/weeklyui.js');
        const s = { key: '2026-12-13', from: new Date(2026, 11, 13).getTime(), last: new Date(2026, 11, 19).getTime(), learned: { n: 6, m: 7 }, better: 'punish', cost: { kind: 'endgame', games: 12, top: false }, focus: 'slip' };
        document.querySelector('#view').innerHTML = weeklyHtml(s, { lang, backLabel: 'Back' });
      }, lang);
      await sleep(600);
      v = await screen('7-longest');
      check(v.lines.length === 3 && v.words <= 60, `the longest: three lines, at most 60 words (${v.lines.length}, ${v.words})`);

      /* ---- one game in the week: the first line and the plain button ---- */
      await fresh(MONDAY, {}, { before: at(11, 22, 0), first: 1 });
      await go('weekly', 900);
      v = await screen('8-one-game');
      check(v.lines.length === 1 && v.lines[0][1] === L('This week, learn first, then play.', 'השבוע תלמד קודם, ואז תשחק.'), `one game: one line (${JSON.stringify(v.lines)})`);
      check(v.main[0] === L("Start today's practice", 'התחל את התרגול של היום'), `one game: the plain button (${v.main[0]})`);

      /* ---- no games in the week: nothing is offered ---- */
      await fresh(MONDAY, {}, { before: at(11, 1, 0), first: 0 });
      await page.evaluate(() => { __ct.S.games = []; });
      await go('train', 300); await go('today', 900);
      v = await look();
      check(v && !v.offers.length, 'no games: no line');
      await go('weekly', 900);
      check(/^#(today)?$/.test(await hash()), `no games: #weekly goes to Today (${await hash()})`);
      check(!errs.list.length, `no errors (${[...new Set(errs.list)].slice(0, 4).join(' | ')})`);
    } catch (e) {
      failures.push(`${name}: stopped: ${e.message.split('\n').slice(0, 3).join(' ')}`);
      if (page) await shot(page, `wk-stopped-${name}`).catch(() => {});
    }
    if (close) await close();
    row.secs = Math.round((Date.now() - t0) / 1000);
    rows.push(row);
  }
  console.table(rows);
  for (const s of english) failures.push('English on a Hebrew screen: ' + s);
  for (const f of failures) console.log('FAIL ' + f);
  return failures.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await weekly({ url: s.url, browser });
  await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
