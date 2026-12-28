// The new Today (docs/specs/2026-12-22-ui-plan.md): the whole day with a fixed clock and made-up games, on a 360x740 phone and a
// computer, in English and Hebrew. Each state of the approved mock-up, both broken rules, the 5-minute day, 1 h and 5 h, a reload
// in the middle of a step, the four tabs. Every Today screen: at most 45 words, one main button, no sideways scroll, nothing under
// the bottom bar. Memory mode (?dev&sync), Chess.com mocked. Shots: e2e/shots/t2-*.
//   node e2e/today2.mjs      (CT_ONLY=phone-en,computer-he picks variants)
import { chromium } from 'playwright';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const pad = n => String(n).padStart(2, '0');
const MOVES = [
  'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6 Bb3 Ba7 h3 h6 Nbd2 Re8 Nf1 Be6',
  'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6 cxd5 Nxd5 Bxe7 Qxe7 Nxd5 exd5 Rc1 Be6',
  'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3 Be7 Qd2 O-O O-O-O Nbd7 g4 b5',
];
const OPPS = ['t2_opp_one', 't2_opp_two', 't2_opp_three'];
// a 15+10 game as Chess.com sends it: he is White and wins; the clocks say about 9 minutes went by
function pgn(i, { user, end }) {
  const d = new Date(end), date = `${d.getUTCFullYear()}.${pad(d.getUTCMonth() + 1)}.${pad(d.getUTCDate())}`, time = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
  const san = MOVES[i].split(' ');
  const moves = san.map((s, p) => { const left = 900 + 10 * (Math.floor(p / 2) + 1) - 26 * (Math.floor(p / 2) + 1); return `${p % 2 ? '' : `${p / 2 + 1}. `}${s} {[%clk 0:${pad(Math.floor(left / 60))}:${pad(left % 60)}]}`; }).join(' ');
  return `[Event "Live Chess"]\n[Site "Chess.com"]\n[Date "${date}"]\n[White "${user}"]\n[Black "${OPPS[i]}"]\n[Result "1-0"]\n[WhiteElo "1500"]\n[BlackElo "1500"]\n[TimeControl "900+10"]\n[EndDate "${date}"]\n[EndTime "${time}"]\n[Termination "${user} won by resignation"]\n[Link "https://www.chess.com/game/live/88001100${i}"]\n\n${moves} 1-0\n`;
}
const DAY = new Date(2026, 11, 16, 9, 0, 0).getTime();   // a Wednesday morning

export async function today2({ url, browser }) {
  const failures = [], rows = [], english = new Set();
  const dir = mkdtempSync(join(tmpdir(), 'ct-t2-'));
  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const name = `${phone ? 'phone' : 'computer'}-${lang}`;
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(name)) continue;
    const sfx = name, t0 = Date.now(), row = { variant: name, words: 0, states: 0 };
    let month = '', page, close, errs;
    const check = (cond, msg) => { if (!cond) failures.push(`${name}: ${msg}`); return !!cond; };
    const L = (en, he) => (lang === 'he' ? he : en);

    const ready = () => page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 });
    const go = async (h, wait = 700) => { await page.evaluate(h => { location.hash = h; }, h); await sleep(wait); };
    const redraw = async () => { await go('train', 300); await go('today', 700); };
    // a fresh morning: a new page, the clock at 9:00, the test player with no intro cards
    const fresh = async () => {
      if (close) await close();
      ({ page, close } = await launch({ phone, lang, baseURL: url, browser }));
      if (phone) await page.setViewportSize({ width: 360, height: 740 });
      await page.clock.install({ time: DAY });
      errs = errors(page); month = '';
      await page.route('https://api.chess.com/**', r => r.fulfill({ status: 200, contentType: 'application/x-chess-pgn', headers: { 'access-control-allow-origin': '*' }, body: month }));
      await page.goto(`${url}/?dev&sync#today`); await ready(); await sleep(600);
      await page.evaluate(() => { Object.assign(__ct.S.meta, { introDone: true, noMove: true, rankSeen: 99 }); });   // (no rank-up card over the page)
      await redraw();
    };
    // what a reload (or another device) has: the saved progress, put back into a new page
    const reload = async () => {
      const data = await page.evaluate(() => ({ meta: __ct.S.meta, games: [...__ct.S.games.filter(g => __ct.S.imported.has(g.id)), ...__ct.S.queue], reviews: __ct.S.reviews, deck: __ct.S.deck }));
      const at = await page.evaluate(() => Date.now()), file = join(dir, `${name}.json`);
      writeFileSync(file, JSON.stringify(data));
      await page.clock.setSystemTime(at + 2000);
      await page.reload(); await ready(); await sleep(600);
      await loadBackup(page, file); await redraw();
    };
    const later = async minutes => page.clock.setSystemTime(await page.evaluate(() => Date.now()) + minutes * 60000);
    // the day's learning time, recorded as the sessions record it
    const learned = blocks => page.evaluate(blocks => { const dl = __ct.daily(); dl.blockSecs = { ...(dl.blockSecs || {}) }; for (const b of blocks) dl.blockSecs[b] = 6 * 3600; }, blocks);
    const LEARN1 = ['games', 'calc', 'tactics', 'openings'], LEARN2 = ['endgames', 'lesson'];
    // game i ended a minute ago on Chess.com
    const played = async i => { const user = await page.evaluate(() => import('/js/legacy.js').then(m => m.DEV_USER)), end = await page.evaluate(() => Date.now()) - 60000; month += pgn(i, { user, end }) + '\n'; };
    const arrived = async n => {
      await page.evaluate(() => __ct.fetchNew({ force: true }));
      const ok = await page.waitForFunction(n => __ct.S.games.filter(g => /^88001100/.test(g.id)).length >= n, n, { timeout: 120000 }).then(() => true, () => false);
      check(ok, `the ${n} game(s) from Chess.com arrive and are analysed`);
      await redraw();
    };
    const reviewGame = async i => { await page.evaluate(id => { __ct.S.reviews[id] = { id, flags: {}, done: true, at: Date.now() }; }, `88001100${i}`); await redraw(); };

    const look = () => page.evaluate(() => {
      const t = document.querySelector('#view .t2'); if (!t) return null;
      const vis = e => e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden';
      const text = e => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
      return { page: t.dataset.page, main: [...t.querySelectorAll('.t2main')].filter(vis).map(text), reason: text(t.querySelector('.why')),
        note: text(t.querySelector('.t2note')), yest: text(t.querySelector('.t2yest')), streak: text(t.querySelector('.t2streak')), head: text(t.querySelector('h1')),
        steps: [...t.querySelectorAll('.t2step')].map(s => s.dataset.step), now: [...t.querySelectorAll('.t2step.now')].map(s => s.dataset.step),
        rows: [...t.querySelectorAll('.t2step.now .t2parts li')].map(text), mins: text(t.querySelector('.t2step.now .t2side')),
        quiet: [...t.querySelectorAll('.t2quiet')].filter(vis).map(text), card: text(t.querySelector('.t2card h2')),
        words: t.innerText.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length,
        // one main button: nothing else on the page is filled like it
        filled: (() => { const brand = getComputedStyle(t.querySelector('.t2main') || t).backgroundColor;
          return [...document.querySelectorAll('#view button, #view a, #view label')].filter(e => vis(e) && getComputedStyle(e).backgroundColor === brand).length; })(),
        small: [...t.querySelectorAll('button, a')].filter(e => vis(e) && e.getBoundingClientRect().height < 43.5).map(e => text(e) || e.className) };
    });
    // the rules of every one of these screens, then its picture
    const screen = async (state, { quietOk = true } = {}) => {
      await page.evaluate(() => { document.querySelectorAll('.toast, #toast').forEach(e => e.remove()); window.scrollTo(0, 0); });
      const v = await look();
      if (!check(v, `${state}: the page is one of Today's`)) return { main: [], steps: [], now: [], rows: [], quiet: [] };
      row.states++;
      if (v.page === 'today') row.words = Math.max(row.words, v.words);
      check(v.words <= 45 || v.page !== 'today', `${state}: at most 45 words on Today (${v.words})`);
      check(v.main.length === 1, `${state}: one main button (${JSON.stringify(v.main)})`);
      check(v.filled === 1, `${state}: nothing else is filled like the main button (${v.filled})`);
      check(!v.small.length, `${state}: targets 44 px (${v.small.join(', ')})`);
      const s = await noHorizontalScroll(page); check(s.ok, `${state}: no sideways scroll (${s.scrollWidth}>${s.clientWidth})`);
      await shot(page, `t2-${state}-${sfx}`);
      if (phone) {
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await sleep(150);
        const under = await page.evaluate(() => {
          const bar = document.querySelector('nav.tabs'), act = document.querySelector('.t2act'), top = bar && bar.offsetParent !== null && getComputedStyle(bar).display !== 'none' ? bar.getBoundingClientRect().top : innerHeight;
          const body = [...document.querySelectorAll('.t2 .t2steps, .t2 .t2quiet, .t2 .t2card, .t2 .t2how, .t2 .t2ticks, .t2 .t2msg')].filter(e => e.getBoundingClientRect().height);
          return { act: act.getBoundingClientRect().bottom - top, over: Math.max(...body.map(e => e.getBoundingClientRect().bottom - act.getBoundingClientRect().top), 0) };
        });
        check(under.act <= 1 && under.over <= 1, `${state}: nothing under the bottom bar (${JSON.stringify(under)})`);
        await page.evaluate(() => window.scrollTo(0, 0));
      }
      if (lang === 'he') for (const s of await visibleEnglish(page, [...opponentNames(), ...OPPS], '#view .t2')) english.add(`${state}: ${s}`);
      return v;
    };

    try {
      /* ---- the morning, the 5-minute day, a session from the button ---- */
      await fresh();
      let v = await screen('1-morning');
      check(v.steps.join() === 'learn1,games1,learn2,games2' && v.now.join() === 'learn1', `morning: four steps, Learn 1 open (${v.steps} / ${v.now})`);
      check(v.main[0] === L('Start warm-up', 'התחל בחימום'), `morning: the button starts the warm-up (${v.main[0]})`);
      check(v.reason.length > 5 && !v.note, `morning: one short reason, no rule line (${v.reason} / ${v.note})`);
      check(v.quiet.join() === L('Only 5 minutes today', 'רק 5 דקות היום'), `morning: the short day is offered (${v.quiet})`);

      await page.click('#dayfive'); await sleep(500);
      v = await screen('2-five');
      check(v.steps.join() === 'five' && v.main[0] === L('Start 5 minutes', 'התחל 5 דקות'), `five: one step, one button (${v.steps} ${v.main[0]})`);
      await page.click('#daygo'); await sleep(1500);
      const s5 = await page.evaluate(() => location.hash);
      check(/^#(deck|calc|warm|session)/.test(s5), `five: the button opens a session (${s5})`);
      await go('today', 900);
      await page.evaluate(() => { const dl = __ct.daily(); dl.blockItems = { ...(dl.blockItems || {}), games: (dl.fiveFrom || 0) + 2 }; }); await redraw();
      v = await screen('3-five-done');
      check(v.main[0] === L('Start the full day', 'התחל יום מלא') && v.quiet.join() === L('See your day', 'ראה את היום שלך'), `five done: the full day is offered, the day can be seen (${v.main[0]} / ${v.quiet})`);
      await page.click('#daysee'); await sleep(600);
      v = await screen('4-five-day-done');
      check(v.page === 'daydone' && v.main[0] === L('Close', 'סגור'), `five: Day done (${v.page})`);
      await page.click('#ddclose'); await sleep(600);
      await page.click('#daygo'); await sleep(600);
      v = await look();
      check(v && v.steps.join() === 'learn1,games1,learn2,games2', `five: "the full day" brings the four steps back (${v && v.steps})`);

      /* ---- a reload in the middle of a step ---- */
      await page.click('#daygo'); await sleep(1500);
      check(!/^#(today)?$/.test(await page.evaluate(() => location.hash)), 'the main button opens a session');
      await go('today', 900);
      await page.evaluate(() => { const dl = __ct.daily(); dl.blockSecs = { ...(dl.blockSecs || {}), games: 60 }; });
      await redraw();
      const before = await look();
      check(before.main[0] === L('Continue warm-up', 'המשך בחימום'), `something done today: the button continues (${before.main[0]})`);
      check(new RegExp(L('^0 of \\d done$', '^0 מתוך \\d בוצעו$')).test(before.mins) && before.rows.length >= 2, `and the step shows the parts left, not its minutes (${before.mins} / ${before.rows})`);
      await reload();
      v = await screen('5-reload-mid-step');
      check(v.main[0] === before.main[0] && v.now.join() === before.now.join() && v.rows.join() === before.rows.join(), `reload mid-step: the same state (${before.main[0]} ${before.rows} / ${v.main[0]} ${v.rows})`);
      check(await page.evaluate(() => __ct.daily().blockSecs.games === 60), 'reload mid-step: the time done is kept');

      /* ---- Learn 1 done, play, wait, review, three times ---- */
      await learned(LEARN1); await redraw();
      v = await screen('6-learned');
      check(v.now.join() === 'games1' && v.main[0] === L('Play game 1', 'שחק את משחק 1'), `learned: game 1 is next (${v.now} ${v.main[0]})`);
      check(v.streak === L('Learned first: 1 day', 'למדת קודם: יום אחד'), `learned: the streak counts today (${v.streak})`);
      check(v.quiet.join() === L('Learn first', 'למד קודם'), `learned: no short day any more; Learn 2 can go first (${v.quiet})`);
      await later(5);
      await page.click('#daygo'); await sleep(600);
      v = await screen('7-play');
      check(v.page === 'dayplay' && v.main[0] === L('I am going to play', 'אני הולך לשחק'), `play: the game's page (${v.page} ${v.main[0]})`);
      check(await page.$$eval('.t2 a[target=_blank]', a => a.length === 1 && /^https:\/\/www\.chess\.com\//.test(a[0].href)), 'play: a plain link to Chess.com');
      await page.click('#dpgo'); await sleep(600);
      v = await screen('8-waiting');
      check(v.main[0] === L('Check for my game', 'תבדוק אם המשחק הגיע') && v.quiet.join() === L('Not playing now', 'לא משחק עכשיו'), `waiting: check, or stop (${v.main[0]} / ${v.quiet})`);
      await page.click('#dpcheck'); await sleep(2500);
      check(await page.$eval('#dpmsg', e => e.textContent.trim().length > 5), 'waiting: nothing found says so');
      await go('today', 700);
      v = await screen('9-today-waiting');
      check(v.main[0] === L('Waiting for your game', 'מחכה למשחק שלך'), `waiting: Today says so (${v.main[0]})`);
      await reload();
      v = await look();
      check(v.main[0] === L('Waiting for your game', 'מחכה למשחק שלך'), `waiting survives a reload (${v.main[0]})`);
      await page.click('#daygo'); await sleep(600);
      await later(25); await played(0);
      await page.click('#dpcheck');
      await page.waitForFunction(() => document.querySelector('#view .t2 #dpreview'), null, { timeout: 120000 }).catch(() => {});
      v = await screen('10-game-in');
      check(v.main[0] === L('Review game 1', 'סקור את משחק 1'), `game in: its review (${v.main[0]})`);
      await go('today', 700);
      v = await screen('11-review');
      check(v.main[0] === L('Review game 1', 'סקור את משחק 1') && v.now.join() === 'games1', `review: the next step is the review (${v.main[0]} ${v.now})`);
      await go('games', 900);   // a won game of today: the list says what Today says
      check(await page.evaluate(() => !!document.querySelector('#view a[href="#game-88001100' + '0"] .p5side.review')), 'the Games list marks the won game of today "To review" too');
      await shot(page, `t2-games-to-review-${sfx}`);
      await go('today', 700);
      await page.click('#daygo'); await sleep(1500);
      check(/^#game-880011000/.test(await page.evaluate(() => location.hash)), 'review: the button opens the game');
      await reviewGame(0);
      v = await screen('12-game-2');
      check(v.main[0] === L('Play game 2', 'שחק את משחק 2') && !v.note, `after a reviewed game: game 2 (${v.main[0]} ${v.note})`);
      await later(30); await played(1);
      await page.evaluate(() => __ct.fetchNew({ force: true })); await sleep(150);   // the game comes in while Today is open
      v = await look();
      check(v.main[0] === L('Checking your game', 'בודק את המשחק שלך') && v.rows.some(r => r.includes(L('Checking', 'בודק'))), `a game arrives: the row and the button say checking at once (${v.main[0]} / ${v.rows})`);
      await arrived(2); await reviewGame(1);
      v = await screen('13-learn-2');
      check(v.now.join() === 'learn2' && v.mins === L('75 min', '75 דק׳'), `after two games: Learn 2 (${v.now} ${v.mins})`);
      await page.click('#daygo'); await sleep(1500);
      check(await page.evaluate(() => !document.querySelector('#view .t2')), 'Learn 2: the button opens a session');   // some sessions open in place
      await learned(LEARN2); await redraw();
      v = await screen('14-game-3');
      check(v.now.join() === 'games2' && v.main[0] === L('Play game 3', 'שחק את משחק 3'), `after Learn 2: the third game (${v.now} ${v.main[0]})`);
      await later(30); await played(2); await arrived(3); await reviewGame(2);
      v = await screen('15-done');
      check(v.note === L('Day done. Good work.', 'סיימת את היום. כל הכבוד.') && v.main[0] === L('See your day', 'ראה את היום שלך'), `the end: day done (${v.note} / ${v.main[0]})`);
      await page.click('#daygo'); await sleep(700);
      v = await screen('16-day-done');
      check(v.page === 'daydone' && v.card === L('Days in a row you learned first', 'ימים ברצף שבהם למדת קודם'), `Day done shows the streak (${v.page} ${v.card})`);
      await reload();
      v = await look();
      check(v.note === L('Day done. Good work.', 'סיימת את היום. כל הכבוד.'), `a reload still shows the day done (${v.note})`);

      /* ---- the next morning: one quiet line about yesterday ---- */
      check(!v.yest, `the day itself has no line about yesterday (${v.yest})`);
      await page.evaluate(() => {   // yesterday's puzzles (the slow 5, 4 right) and one new line, stored as the sessions store them
        __ct.daily().puzzles = 5;
        __ct.S.meta.slow = { days: { '2026-12-16': { round: 0, set: Object.fromEntries([1, 1, 0, 1, 1].map((r, i) => [i, { k: 'z', id: `t2${i}`, r, done: true }])), used: {} } } };
        __ct.S.deck['k-t2line'] = { id: 'k-t2line', kind: 'caro2', piece: 't2line', step: 0, due: '2026-12-30', reps: 1, lapses: 0, learnedAt: Date.now() };
      });
      await page.clock.setSystemTime(DAY + 864e5); await redraw();
      v = await screen('16b-next-morning');
      check(v.yest === L('Yesterday: 4 of 5 puzzles, 1 new line.', 'אתמול: 4 מתוך 5 חידות, וריאנט חדש אחד.'), `next morning: what the stored day shows (${v.yest})`);
      await reload();
      v = await look();
      check(/4\D+5/.test(v.yest), `the line survives a reload (${v.yest})`);
      await page.evaluate(() => { const dl = __ct.daily(); dl.blockItems = { games: 1 }; dl.blockSecs = { games: 30 }; }); await redraw();
      v = await screen('16c-first-task-done');
      check(!v.yest && v.streak, `gone once something is done today, the streak line is back (${v.yest} / ${v.streak})`);
      await page.clock.setSystemTime(DAY + 3 * 864e5); await redraw();
      v = await look();
      check(v && v.page === 'today' && !v.yest, `a day after an empty one: no line (${v && v.yest})`);

      /* ---- the hours: 1 h and 5 h, set in Settings ---- */
      await fresh();
      for (const [h, steps, mins] of [[1, 'learn1,games1', 20], [5, 'learn1,games1,learn2,games2', 75]]) {
        await go('settings-training', 900);
        await page.click(`#hrsset button[data-h="${h}"]`); await sleep(300);
        await go('today', 700);
        v = await screen(`17-hours-${h}`);
        check(v.steps.join() === steps && v.mins === L(`${mins} min`, `${mins} דק׳`), `${h} h: the steps and Learn 1's length (${v.steps} ${v.mins})`);
      }

      /* ---- the tabs, the profile, the old addresses ---- */
      const tabs = await page.$$eval('nav.tabs a', a => a.map(x => x.getAttribute('href')));
      check(tabs.join() === '#today,#openings,#games,#train', `four tabs (${tabs})`);
      for (const [h, tab] of [['today', '#today'], ['openings', '#openings'], ['games', '#games'], ['train', '#train'], ['learn', '#train'], ['puzzles', '#train'], ['me', null], ['extras', null]]) {
        await go(h, 900);
        const on = await page.$$eval('nav.tabs a', a => a.filter(x => x.classList.contains('on') || x.getAttribute('aria-current')).map(x => x.getAttribute('href')));
        if (tab) check(on.join() === tab, `#${h} lands on the ${tab} tab (${on})`);
        if (tab && h !== 'learn' && h !== 'puzzles') check(await page.$('#view a.probtn[href="#me"]'), `#${h} has the profile button`);
        const s = await noHorizontalScroll(page); check(s.ok, `#${h}: no sideways scroll (${s.scrollWidth}>${s.clientWidth})`);
        await shot(page, `t2-tab-${h}-${sfx}`);
        if (lang === 'he' && ['train', 'puzzles', 'extras'].includes(h)) for (const s of await visibleEnglish(page, opponentNames(), '#view')) english.add(`#${h}: ${s}`);
      }
      await go('games', 700); await page.click('#view a.probtn'); await sleep(700);
      check(await page.evaluate(() => location.hash === '#me'), 'the profile button opens the profile');
      await page.click('#view .t2back'); await sleep(700);
      check(await page.evaluate(() => location.hash === '#games'), 'its back button returns to the tab it came from');

      /* ---- broken rule: two games, none reviewed ---- */
      await fresh();
      await learned(LEARN1); await redraw(); await later(5);
      await later(25); await played(0); await later(30); await played(1); await arrived(2);
      v = await screen('18-two-unreviewed');
      check(v.note === L('Two games need a review.', 'שני משחקים מחכים לסקירה.') && v.main[0] === L('Review last game', 'סקור את המשחק האחרון'), `two not reviewed: said, and the review is next (${v.note} / ${v.main[0]})`);
      await later(30); await played(2); await arrived(3);
      v = await screen('18b-three-unreviewed');
      check(v.note === L('3 games need a review.', '3 משחקים מחכים לסקירה.'), `three not reviewed: called three (${v.note})`);
      await reviewGame(2);
      v = await screen('18c-newest-reviewed');
      const cur = await page.$$eval('#view .t2parts li.cur', x => x.map(e => e.querySelector('span').textContent));
      check(v.main[0] === L('Review game 2', 'סקור את משחק 2') && cur.join() === L('Game 2', 'משחק 2'), `the newest reviewed: the button and the highlighted row are the same game (${v.main[0]} / ${cur})`);
      await reviewGame(1);
      v = await look();
      check(v.main[0] === L('Review game 1', 'סקור את משחק 1'), `then the other one (${v.main[0]})`);

      /* ---- broken rule: he played before learning ---- */
      await fresh();
      await later(30); await played(0); await arrived(1);
      v = await screen('19-played-early');
      check(v.note === L('You played early. That is OK.', 'שיחקת מוקדם. זה בסדר.') && v.main[0] === L('Review that game', 'סקור את המשחק הזה'), `played early: said calmly, the review is next (${v.note} / ${v.main[0]})`);
      check(!v.streak || !/: 1|אחד/.test(v.streak), `played early: today does not count (${v.streak})`);
      await reviewGame(0);
      v = await screen('20-early-learn');
      check(v.now.join() === 'learn1' && v.note === L('No streak today. The day still counts.', 'היום לא נספר ברצף. היום עצמו כן נחשב.'), `then learning (${v.now} ${v.note})`);
      check(!errs.list.length, `no errors (${[...new Set(errs.list)].slice(0, 4).join(' | ')})`);
    } catch (e) {
      failures.push(`${name}: stopped: ${e.message.split('\n').slice(0, 3).join(' ')}`);
      if (page) await shot(page, `t2-stopped-${sfx}`).catch(() => {});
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
  const n = await today2({ url: s.url, browser });
  await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
