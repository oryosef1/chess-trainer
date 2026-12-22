// After the date of a game prepared for (and the time control the play pages name) (docs/specs/2026-12-22-ui-plan.md, "After the game"): asked once on Openings, "Keep reviewing" or
// "Put away", kept in the saved data. It runs on the real load path (db mode, Firestore faked: e2e/fakefb.mjs), so a reload and a second
// device read what the first one wrote. No backup needed; the preps and the opponent's names are made up here.
//   CT_E2E=afterprep node e2e/run.mjs   (CT_ONLY=phone-en picks devices)
// Shots: afterprep-ask-*, afterprep-away-*, afterprep-next-*.
import { readFileSync } from 'node:fs';
import { launch, errors, noHorizontalScroll, shot, visibleEnglish } from './helpers.mjs';
import { installFake, dbServer } from './fakefb.mjs';

const SEED = JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ready = page => page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0 && !document.querySelector('#view .skel'), null, { timeout: 90000 });
const NAMES = ['Rival Past', 'Rival Older', 'Rival Soon', 'Rival Nodate', 'Rival Today'];

export async function afterprep({ url, browser }) {
  const failures = [];
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null;
  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const dev = `${phone ? 'phone' : 'computer'}-${lang}`;
    if (only && !only.includes(dev)) continue;
    const check = (name, ok, info = '') => { if (!ok) failures.push(`${dev}: ${name} ${String(info).replace(/\n/g, ' | ').slice(0, 300)}`); console.log(`${ok ? 'ok  ' : 'FAIL'} ${dev} ${name}${ok ? '' : '  <= ' + String(info).slice(0, 300)}`); };
    const games = SEED.slice(0, 6).map(g => ({ ...g, tc: '600+5', v: 1 }));   // (he plays 10+5: the play page must say so)
    const db = await dbServer(0, { meta: { v: 1, ccUser: 'afterprep_fixture', games: 'rapid', cfg: 1, rep: {}, rules: false, xp: { total: 900 }, startedAt: Date.now() - 20 * 864e5, introDone: true }, games: Object.fromEntries(games.map(g => [g.id, g])), reviews: {}, deck: {} });
    const open = async (hash) => {
      const d = await launch({ phone, lang, baseURL: url, browser });
      await installFake(d.ctx);
      await d.page.route('https://api.chess.com/**', r => r.fulfill({ status: 200, contentType: 'application/x-chess-pgn', headers: { 'access-control-allow-origin': '*' }, body: '' }));
      const errs = errors(d.page);
      await d.page.goto(`${url}/?fsurl=${encodeURIComponent(db.url)}&dev=1#${hash}`, { waitUntil: 'commit' });
      await ready(d.page); await sleep(900);
      return { ...d, errs };
    };
    const go = async (page, h) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(900); };
    const reload = async page => { await page.reload({ waitUntil: 'commit' }); await ready(page); await sleep(900); };
    const saved = async (id, f) => { for (let i = 0; i < 100; i++) { const p = (db.data.meta.preps || []).find(x => x.id === id); if (p && f(p)) return p; await sleep(100); } return null; };
    const press = async (page, sel) => { await page.evaluate(q => document.querySelector(q)?.scrollIntoView({ block: 'center' }), sel); await sleep(200); if (phone) await page.tap(sel); else await page.click(sel); await sleep(500); };
    const state = page => page.evaluate(() => ({ ask: document.querySelector('#opask')?.dataset.prep || null, askText: document.querySelector('#opask')?.innerText || '',
      rows: [...document.querySelectorAll('.prept')].map(x => x.innerText), away: document.querySelector('#opaway > summary')?.innerText || null, folded: document.querySelector('#opaway') ? !document.querySelector('#opaway').open : null,
      due: window.__ct.surDue().map(x => x.id) }));
    const screen = async (page, where, root) => {
      const s = await noHorizontalScroll(page); check(`${where}: no sideways scroll`, s.ok, `${s.scrollWidth}>${s.clientWidth}`);
      if (phone) { const low = await page.evaluate(() => [...document.querySelectorAll('.opask button, .opaway-row button, .opaway-row a, #opaway > summary')].filter(b => b.checkVisibility()).map(b => [b.textContent.trim().slice(0, 20), Math.round(b.getBoundingClientRect().height)]).filter(x => x[1] < 44)); check(`${where}: every button at least 44 px high`, !low.length, JSON.stringify(low)); }
      if (lang === 'he' && root && await page.$(root)) { const e = await visibleEnglish(page, NAMES.map(n => n.toLowerCase()), root); check(`${where}: no English`, !e.length, e.join(' | ')); }
    };
    let first = null, second = null;
    try {
      first = await open('today');
      const { page } = first;
      // five preps: two whose game has passed, one ahead, one today, one with no date; and a surprise added from the latest past one
      const dates = await page.evaluate(() => {
        const t = window.__ct, day = n => t.addDays(t.localDate(), n);
        const dates = { past: day(-2), older: day(-20), soon: day(3), today: day(0) };
        const make = (id, name, date, at) => { const p = t.prepMake({ mode: 'opening', name, color: 'w', date, openings: ['Sicilian Defense'], rows: [] }); Object.assign(p, { id, at }); t.prepSave(p); };
        const now = Date.now();
        make('pnodate', 'Rival Nodate', null, now - 5000); make('ptoday', 'Rival Today', dates.today, now - 4000); make('psoon', 'Rival Soon', dates.soon, now - 3000);
        make('polder', 'Rival Older', dates.older, now - 2000); make('ppast', 'Rival Past', dates.past, now - 1000);
        const item = { id: 'sur-afterprep', kind: 'sur', fen: 'rnbqkbnr/1p1ppppp/p7/2p5/4P3/2P5/PP1P1PPP/RNBQKBNR w KQkq - 0 3', his: '2...a6', book: '3.d4', tree: 'white', gameId: null, opp: 'Rival Past', lastUci: 'a7a6', mine: null, prep: 'ppast', due: day(-1), step: 0, reps: 0, lapses: 0 };
        t.S.deck[item.id] = item; t.store.put('deck', item.id, item);
        return dates;
      });
      check('the preps are saved', !!await saved('ppast', p => p.date === dates.past));
      await go(page, 'today'); await reload(page);
      check('Today: no question there and no popup', !(await page.$('#opask')) && !(await page.$('dialog[open], .sheet.open, .modal')));

      await go(page, 'openings');
      let s = await state(page);
      check('Openings asks about the latest passed game, one question', s.ask === 'ppast' && (await page.$$('#opask')).length === 1, s.ask);
      check('the question names him and the date, with two answers', s.askText.includes('Rival Past') && /\d/.test(s.askText) && (await page.$$('#opask [data-ans]')).length === 2
        && (lang === 'en' ? /Your game against\s+Rival Past\s+was on[\s\S]*Keep reviewing these lines\?[\s\S]*Keep reviewing[\s\S]*Put away/ : /המשחק שלך נגד[\s\S]*שים בצד/).test(s.askText), s.askText);
      check('the preps still ahead keep their rows, the passed ones have none', s.rows.length === 2 && s.rows.every(r => /Rival (Soon|Today)/.test(r)), JSON.stringify(s.rows));
      check('nothing is put away yet, and its surprise is still asked', s.away === null && s.due.includes('sur-afterprep'), JSON.stringify(s));
      check('the question has no main button of its own', !(await page.$('#opask button:not(.alt)')));
      await screen(page, 'the question', '#opask'); await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `afterprep-ask-${dev}`);

      await press(page, '#opask [data-ans="away"]');
      s = await state(page);
      check('Put away: the next question is the older game', s.ask === 'polder', s.ask);
      check('Put away: a folded row holds it, at the end of the list', /\(1\)/.test(s.away || '') && s.folded === true, JSON.stringify([s.away, s.folded]));
      check('Put away: its surprise is no longer asked', !s.due.includes('sur-afterprep'), JSON.stringify(s.due));
      const after = await page.evaluate(() => ({ prep: window.__ct.prepById('ppast'), item: window.__ct.S.deck['sur-afterprep'] }));
      check('Put away: nothing is deleted and the review history is untouched', after.prep && after.prep.answer === 'away' && after.prep.date === dates.past && after.item && after.item.reps === 0 && after.item.due && !after.item.off, JSON.stringify([after.prep && after.prep.answer, after.item]));
      check('the answer is in the saved data', !!await saved('ppast', p => p.answer === 'away' && p.answerAt > 0));
      await reload(page);
      s = await state(page);
      check('after a reload: not asked about it again, still put away', s.ask === 'polder' && /\(1\)/.test(s.away || '') && !s.due.includes('sur-afterprep'), JSON.stringify([s.ask, s.away, s.due]));

      await press(page, '#opask [data-ans="keep"]');
      s = await state(page);
      check('Keep reviewing: no more questions', s.ask === null, s.ask);
      check('Keep reviewing: an ordinary set of lines with no date, saved', !!await saved('polder', p => p.answer === 'keep' && p.date === null));
      await reload(page);
      check('after a reload: still no question', (await state(page)).ask === null);

      // the time control named is the one he plays (10+5 here), not 15+10
      const tcOf = async h => { await go(page, h); return page.evaluate(() => document.querySelector('#view').innerText); };
      const onToday = await tcOf('today'), onPlay = await tcOf('dayplay');   // (Today names it only while the games step is the open one)
      check('the game of the day names his time control, Today never 15+10', /10\+5/.test(onPlay) && !/15\+10/.test(onPlay + onToday), onPlay.slice(0, 200));
      await go(page, 'play');
      const chips = await page.evaluate(() => [...document.querySelectorAll('.chips[data-g="clock"] button')].map(b => b.dataset.v));
      check('a bot game offers his time control first, none twice', JSON.stringify(chips) === JSON.stringify(['off', '600+5', '600+0']), JSON.stringify(chips));

      second = await open('openings');
      s = await state(second.page);
      check('another device does not ask again and sees it put away', s.ask === null && /\(1\)/.test(s.away || ''), JSON.stringify([s.ask, s.away]));
      check('another device: no console errors', !second.errs.list.length, second.errs.list.slice(0, 3).join(' | '));
      await second.close(); second = null;

      await go(page, 'scout');
      const list = await page.evaluate(() => [...document.querySelectorAll('a[href^="#prep-p"]')].map(a => [a.getAttribute('href'), a.innerText]));
      const at = list.findIndex(x => x[0] === '#prep-ppast');
      check('Next opponent: the put-away one is marked and comes last', at === list.length - 1 && (lang === 'en' ? /Put away for now/ : /בצד בינתיים/).test(list[at]?.[1] || ''), JSON.stringify(list));
      await screen(page, 'Next opponent', null); await page.evaluate(() => document.querySelector('a[href="#prep-ppast"]')?.scrollIntoView({ block: 'center' })); await sleep(300); await shot(page, `afterprep-next-${dev}`);

      await go(page, 'openings');
      await press(page, '#opaway > summary');
      await screen(page, 'the put-away row, open', '#opaway');
      await page.evaluate(() => document.querySelector('#opaway').scrollIntoView({ block: 'center' })); await sleep(300); await shot(page, `afterprep-away-${dev}`);
      check('the put-away row opens to him with Bring back', await page.evaluate(() => /Rival Past/.test(document.querySelector('#opaway').innerText) && !!document.querySelector('#opaway [data-back="ppast"]')));
      await press(page, '#opaway [data-back="ppast"]');
      s = await state(page);
      check('Bring back: the row is gone, no question, the surprise is asked again', s.away === null && s.ask === null && s.due.includes('sur-afterprep'), JSON.stringify(s));
      check('Bring back is saved', !!await saved('ppast', p => p.answer === 'keep' && p.date === null));
      await reload(page);
      s = await state(page);
      check('after a reload it stays brought back', s.away === null && s.ask === null && s.due.includes('sur-afterprep'), JSON.stringify(s));
      check('no console errors', !first.errs.list.length, [...new Set(first.errs.list)].slice(0, 3).join(' | '));
    } catch (e) { check('ran without crashing', false, e.message.split('\n').slice(0, 3).join(' / ')); if (first) await shot(first.page, `afterprep-crash-${dev}`).catch(() => {}); }
    if (second) await second.close();
    if (first) await first.close();
    db.close();
  }
  console.log(failures.length ? `\n${failures.length} FAILED` : '\nafterprep: all passed');
  return failures.length;
}
