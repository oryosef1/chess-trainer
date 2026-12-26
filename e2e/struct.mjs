// Structure of the week (docs/specs/2026-12-22-structures.md) on the private backup (CT_BACKUP): all seven days of the first structure in order and the
// review of the check's misses, then the move to the second one and its seven days (not on desk-he). The later ones are played in full
// once (phone-he); the other variants look at their screens by their own addresses. Phone 390 px and a 1280 px screen, English and
// Hebrew. Shots in e2e/shots/: struct-<screen>-<dev>, struct-iqp-<screen>-<dev>, struct-<id>-<screen>-<dev> for the later
// ones (dev = phone, desk, phone-he, desk-he).
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json CT_E2E=struct node e2e/run.mjs   (CT_ONLY=phone-en,desk-he picks variants)
import { existsSync, readFileSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames } from './helpers.mjs';

const read = id => JSON.parse(readFileSync(new URL(`../data/struct-${id}.json`, import.meta.url), 'utf8'));
const DATA = { sicilian: read('sicilian'), iqp: read('iqp'), caro: read('caro'), chain: read('chain'), sicblack: read('sicblack'), carlsbad: read('carlsbad') };
// the ones after the second, in the order taught, with a word of each Hebrew name
const LATER = [['caro', /קארו/], ['chain', /שרשרת/], ['sicblack', /דרקון/], ['carlsbad', /קרלסבאד/]];
const FULL = 'phone-he';
// days 5 and 6: his moves to the goal and the bot's fixed replies
const LINES = {
  sicilian: {
    5: { mine: ['c1g5', 'g5f6', 'c3d5', 'e4f5', 'e1g1'], his: ['c8f5', 'd8f6', 'f6d8', 'h7h6', 'a6a5'] },
    6: { mine: ['g7g6', 'f8g7', 'b5a4', 'd6d5', 'e8g8', 'a8c8'], his: ['a3a4', 'a1a3', 'c3a4', 'e1g1', 'g1h1', 'h2h3'] },
  },
  iqp: {
    5: { mine: ['d2e3', 'd1a4', 'a1c1', 'f1d1', 'a4c2', 'd4d5', 'd3f5', 'c3d5'], his: ['b7b6', 'c8b7', 'a7a6', 'b6b5', 'a8c8', 'e6d5', 'c8b8', 'f6d5'] },
    6: { mine: ['e4d5', 'b4d5', 'c7c6', 'f8e8'], his: ['c4d5', 'f4g3', 'd1c2', 'a2a3'] },
  },
  caro: {
    5: { mine: ['f3e5', 'f1d3', 'd1d3', 'c1d2', 'e1c1', 'c1b1', 'd3e2'], his: ['g6h7', 'h7d3', 'g8f6', 'f8e7', 'e8g8', 'b8d7', 'd8b6'] },
    6: { mine: ['g8f6', 'f8e7', 'e8g8', 'c6c5', 'd7c5', 'e7f6', 'f8d8'], his: ['e1c1', 'c1b1', 'g3e4', 'd4c5', 'e4f6', 'd3d8', 'd2e3'] },
  },
  chain: {
    5: { mine: ['c3a4', 'c2c3', 'f4f5', 'a2a3', 'b2b4'], his: ['b6a5', 'b7b6', 'e6f5', 'c5c4', 'a5a6'] },
    6: { mine: ['f8e7', 'e8g8', 'f7f6', 'f6e5', 'a8c8', 'd7c6'], his: ['e1g1', 'e2d3', 'c1f4', 'f3e5', 'e5c6', 'h2h3'] },
  },
  sicblack: {
    5: { mine: ['a8b8', 'e7e6', 'd7f6', 'd6d5', 'f6d5', 'c6e7'], his: ['a1a2', 'd5e3', 'e3c4', 'e4d5', 'c4e3', 'f1c4'] },
    6: { mine: ['e8g8', 'd7b6', 'd8c7', 'b5b4', 'e6a2', 'd6d5'], his: ['g1h1', 'b3a5', 'a2a4', 'c3a2', 'a1a2', 'e2d3'] },
  },
  carlsbad: {
    5: { mine: ['b2b4', 'b4b5', 'b5c6', 'a1c1'], his: ['e8g8', 'f6d6', 'b7c6', 'a8b8'] },
    6: { mine: ['b6b5', 'a7a5', 'd8b6', 'e7f8', 'b5b4', 'c6c5', 'e6c5', 'c5e6'], his: ['a4b3', 'c3e2', 'g2h3', 'b3c2', 'c2f5', 'd4c5', 'f5c2', 'f1d1'] },
  },
};
const go = async (page, h, wait = 900) => { await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(wait); };
const text = page => page.evaluate(() => document.querySelector('#view')?.innerText || '');
async function waitFor(page, fn, ms = 20000, arg) { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } }
// his move on the board on screen, by SAN or by from-to
const play = (page, m) => page.evaluate(m => {
  const tb = window.__tb, x = tb.chess.moves({ verbose: true }).find(x => x.san === m || x.from + x.to === m);
  return x ? (tb.handle({ type: 'validateMoveInput', squareFrom: x.from, squareTo: x.to }), true) : false;
}, m);
const poReady = page => waitFor(page, () => document.body.dataset.poReady === '1', 60000);

export async function struct({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('struct: CT_BACKUP not set or not found, skipped'); return 0; }
  const failures = [], rows = [], englishLeft = [];
  // names of players and events are left as they are
  // the players and events are names; the game's title line is "A vs B" (the sweep matches in lower case)
    const ign = [...opponentNames(), ...Object.values(DATA).flatMap(D => [...D.games.d2, ...D.games.d3]).flatMap(m => [`${m.w} vs ${m.b}`, m.white, m.black, m.event].map(x => x.toLowerCase())),
      ...JSON.parse(readFileSync(new URL('../data/models.json', import.meta.url), 'utf8')).map(m => `${m.w} vs ${m.b}`.toLowerCase())];
  const check = (cond, msg) => { if (!cond) failures.push(msg); return cond; };
  for (const wide of [false, true]) for (const lang of ['en', 'he']) {
    const name = `${wide ? 'desk' : 'phone'}-${lang}`, sfx = (wide ? 'desk' : 'phone') + (lang === 'he' ? '-he' : '');
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(name)) continue;
    const en = lang === 'en', tag = s => `${name}: ${s}`, row = { variant: name }, t0 = Date.now();
    const { page, close } = await launch({ phone: !wide, lang, baseURL: url, browser });
    const errs = errors(page);
    // the XP of three weeks can bring a new rank: its card is closed, it is not what is tested here
    const calm = () => page.evaluate(() => document.querySelector('#ru-x')?.click());
    await page.addLocatorHandler(page.locator('#ru-x'), x => x.click());
    let id = 'sicilian';   // the structure being played
    const look = async (where, shotName = null) => {
      await calm();
      if (!en) for (const s of await visibleEnglish(page, ign)) englishLeft.push(`${name} ${where}: ${s}`);
      const s = await noHorizontalScroll(page); check(s.ok, tag(`horizontal scroll at ${where}: ${s.scrollWidth}>${s.clientWidth}`));
      if (shotName) await shot(page, `struct-${id === 'sicilian' ? '' : id + '-'}${shotName}-${sfx}`);
    };
    // the master games of a structure on the week's page: where the suggestion (main button, quiet row) and the current structure's row lead
    const masters = () => page.evaluate(() => Object.fromEntries(Object.entries({ main: '#gomaster', early: '#view a[data-suggest]', row: '#view a[data-masters]' })
      .map(([k, q]) => { const e = document.querySelector(q); return [k, e ? e.getAttribute('href') || e.innerText : null]; })));
    // a master game to its end: the next question each time, answered with the master's move
    const playMaster = async () => {
      const moments = await page.evaluate(async () => (await (await fetch('data/models.json')).json())[+location.hash.split('-')[1]].moments);
      for (let i = 0; i < 3 * moments.length + 3; i++) {
        if (await page.$('#why .helpbox b')) return true;
        await page.click('#nextq'); await page.waitForTimeout(700);
        const mom = await page.evaluate(all => (window.__tb.inputOn ? all.find(x => x.ply === document.querySelectorAll('#lm span').length) : null), moments);
        if (mom) { await play(page, mom.uci.slice(0, 4)); await page.waitForTimeout(1200); }
      }
      return false;
    };
    const state = () => page.evaluate(id => __ct.S.meta.struct?.[id] || {}, id);
    const home = () => page.evaluate(() => __ct.structHome);
    const backHome = async day => {
      check(await waitFor(page, () => !!document.querySelector('#view .actions #back'), 15000), tag(`${id} day ${day} ends on its result screen`));
      await look(`day ${day} end`, `day${day}-end`);
      check(!!(await state())['d' + day], tag(`day ${day} is marked done`));
      await page.click('#back'); await page.waitForTimeout(700);
    };
    // the course screen (days 1, 4, 7 and the review): answer the step that is on screen. right: give the right answer. -> false at the end
    const step = async (k, right = true) => {
      const st = await page.evaluate(() => { const s = __ct.step; return s && { t: s.t, options: s.options && s.options.map(o => !!o.ok), accept: s.accept, key: s.key }; });
      // the answer comes under the options: the page scrolls only by what the answer lacks above the bar, so they stay near his finger
      if (st.t === 'pick') {
        const y0 = right ? await page.evaluate(() => scrollY) : 0;
        await page.click(`#qopts [data-k="${st.options.indexOf(right)}"]`);
        if (right) {
          await page.waitForTimeout(700);
          const m = await page.evaluate(() => ({ y: scrollY, why: document.querySelector('#why').getBoundingClientRect().bottom, bar: document.querySelector('#view .actions').getBoundingClientRect().top }));
          check(m.why <= m.bar + 1, tag(`step ${k + 1}: the answer is above the bar`));
          check(m.y - y0 <= Math.max(0, m.why + m.y - y0 - m.bar) + 10, tag(`step ${k + 1}: the options move no more than the answer needs (${Math.round(m.y - y0)} px)`));
        }
      }
      if (st.t === 'pick' && !right) await page.click(`#qopts [data-k="${st.options.indexOf(true)}"]`);
      if (st.t === 'find') {
        const m = right ? st.accept[0] : await page.evaluate(ok => window.__tb.chess.moves().find(m => !ok.includes(m) && !/[x+#=]/.test(m)), st.accept);
        check(await play(page, m), tag(`step ${k + 1}: ${m} can be played`));
      }
      check(await waitFor(page, () => !document.querySelector('#cnext').disabled, 30000), tag(`step ${k + 1} opens the next one`));
      return st;
    };
    const next = async () => { await page.click('#cnext'); await page.waitForTimeout(350); };
    // the seven days of the structure `id`, from its page (day 7: two of the eight missed)
    const week = async () => {
      const D = DATA[id];
        /* day 1: facts, then four questions */
        await page.click('#go'); await page.waitForTimeout(900);
        for (let k = 0; k < D.day1.steps.length; k++) {
          const s = D.day1.steps[k];
          if (s.t === 'show') { if (k === 0 || k === 2) await look(`day 1 fact ${k + 1}`, `day1-fact${k + 1}`); else await look(`day 1 fact ${k + 1}`); await next(); continue; }
          await step(k, true); await look(`day 1 question at step ${k + 1}`, k === D.day1.steps.length - 1 ? 'day1-quiz' : null); await next();
        }
        await backHome(1);
        check((await home()).next === 2, tag('day 2 is next'));

        /* days 2 and 3: the master games */
        for (const day of [2, 3]) {
          await go(page, `structure-d${day}`, 1200);
          const list = D.games['d' + day];
          for (let g = 0; g < list.length; g++) {
            const m = list[g];
            for (let q = 0; q < m.moments.length; q++) {
              await page.click('#nextq'); await page.waitForTimeout(500);
              check(await play(page, m.moments[q].uci), tag(`day ${day} game ${g + 1}: ${m.moments[q].san} can be played`));
              check(await waitFor(page, () => document.querySelector('#msg').classList.contains('ok')), tag(`day ${day} game ${g + 1}: the master's move counts`));
              if (q === 0) { await page.waitForTimeout(700); await look(`day ${day} game ${g + 1}`, `day${day}-game${g + 1}`); }
              await page.waitForTimeout(900);
            }
            await page.click('#nextq'); await page.waitForTimeout(1200);   // on to the last move
            await look(`day ${day} game ${g + 1} over`);
            await page.click('#nextq'); await page.waitForTimeout(1200);   // next game, or finish the day
          }
          await backHome(day);
        }

        /* day 4: the plan in words, then the move */
        await go(page, 'structure-d4', 1200);
        // (up to two of the positions come from the backup's own games: they close the day, a move only, in place of the last written ones)
        const own = await page.evaluate(id => (__ct.S.meta.struct?.[id]?.own?.d4?.items || []).length, id);
        check(own <= 2, tag(`day 4 takes at most two of his positions (${own})`));
        const written = (D.day4.length - own) * 2;
        for (let k = 0; k < written + own; k++) {
          const st = await step(k, k !== 0);
          if (k === 0) await look('day 4 plan', 'day4-plan');
          if (k === 1) await look('day 4 move', 'day4-move');
          if (k === written) await look('day 4 own move', 'day4-own');
          const want = k < written && !(k % 2) ? 'pick' : 'find';
          check(st.t === want, tag(`day 4 step ${k + 1} is a ${want === 'find' ? 'move' : 'plan'}`));
          await next();
        }
        await backHome(4);

        /* days 5 and 6: play it out. The bot's replies are seeded, so the goal is reached the same way every time */
        const lines = LINES[id];
        for (const day of [5, 6]) {
          await page.evaluate(his => { __ct.fixedReply = [...his]; }, lines[day].his);
          await go(page, `structure-d${day}`, 1200);
          check(await poReady(page), tag(`day ${day}: the board waits for his move`));
          check((await page.evaluate(() => __ct.structPlay?.day)) === day, tag(`day ${day}: the play-out is set up`));
          await look(`day ${day} start`, `day${day}-start`);
          // the explanation is on the first screen, and the strengths are one line that names the chosen one
          const fold = await page.evaluate(() => { const n = document.querySelector('#stnote'), d = document.querySelector('#exp details.oppfold');
            return { bottom: n?.getBoundingClientRect().bottom, vh: innerHeight, open: d?.open, chips: d?.querySelectorAll('[data-lv]').length, now: document.querySelector('#oppnow')?.textContent }; });
          check(fold.bottom > 0 && fold.bottom <= fold.vh, tag(`day ${day}: the explanation shows without scrolling (${Math.round(fold.bottom)} of ${fold.vh})`));
          check(fold.open === false && fold.chips >= 9 && /1800/.test(fold.now), tag(`day ${day}: the strengths are folded behind the chosen one (${fold.now})`));
          if (day === 5) {
            await page.click('#exp details.oppfold summary'); await page.click('#exp [data-lv="2100"]');
            const picked = await page.evaluate(() => ({ now: document.querySelector('#oppnow').textContent, open: document.querySelector('#exp details.oppfold').open, line: document.querySelector('#pmoves').textContent }));
            check(picked.now === '2100' && !picked.open && /2100/.test(picked.line), tag(`day ${day}: a picked strength is named and the fold closes: ${picked.line}`));
            await page.click('#exp details.oppfold summary'); await page.click('#exp [data-lv="1800"]');
          }
          let reached = false;
          for (const m of lines[day].mine) {
            if (!(await poReady(page))) break;
            await page.evaluate(() => { delete document.body.dataset.poReady; });   // set again once the bot has replied and the goal is judged
            if (!check(await play(page, m), tag(`day ${day}: ${m} can be played`))) break;
            const r = await waitFor(page, ([i, d]) => !!__ct.S.meta.struct?.[i]?.['d' + d] || document.body.dataset.poReady === '1', 60000, [id, day]);
            check(r, tag(`day ${day}: the game goes on after ${m}`));
            if ((await state())['d' + day]) { reached = true; break; }
          }
          check(reached, tag(`day ${day}: the goal is judged and the day is done: ` + (await page.evaluate(() => document.querySelector('#msg')?.textContent))));
          check(await page.evaluate(() => !!document.querySelector('#msg.ok')?.textContent), tag(`day ${day}: the goal is reached, and the screen says so`));
          await look(`day ${day} goal`, `day${day}-goal`);
          await page.click('#exit'); await page.waitForTimeout(900);
          check((await page.evaluate(() => location.hash)) === '#structure', tag(`day ${day}: Done goes back to the structure`));
          await page.evaluate(() => { delete __ct.fixedReply; });
        }

        /* day 7: eight positions, two of them missed */
        check((await home()).next === 7, tag('day 7 is next'));
        await go(page, 'structure-d7', 1200);
        for (let k = 0; k < 8; k++) {
          await look(`check position ${k + 1}`, k === 0 ? 'day7-q' : null);
          await step(k, !(k === 1 || k === 4));
          if (k === 1) await look('check miss', 'day7-miss'); else await look(`check answer ${k + 1}`, k === 0 ? 'day7-right' : null);
          await next();
        }
        await backHome(7);
        const s7 = await state(); check(s7.best === 6, tag('the check counts 6 of 8: ' + JSON.stringify(s7)));
        const missed = await page.evaluate(id => Object.values(__ct.S.deck).filter(x => x.kind === 'struct' && x.struct === id).map(x => ({ id: x.id, later: x.due > __ct.localDate() })), id);
        check(missed.length === 2 && missed.every(x => x.later) && missed.map(x => x.id).sort().join() === `st-${id}-c2,st-${id}-c5`, tag('the two misses are due later: ' + JSON.stringify(missed)));
        check((await home()).next === 0, tag('the week is done'));
        await look('week done', 'home-done');
    };
    // the screens of a later structure by its own address, nothing finished
    const peek = async sid => {
      id = sid;
      await go(page, `structure-${sid}`);
      check((await home()).id === sid, tag(`${sid} opens by its address`));
      check(await page.evaluate(() => document.querySelectorAll('#view a.item[data-day]').length) === 7, tag('seven days are listed'));
      await look(`${sid} home`, 'home');
      await go(page, `structure-${sid}-d1`, 1200);
      await look(`${sid} day 1`, 'day1-fact1');
      for (let k = 0; k < 4; k++) await next();
      await look(`${sid} day 1, fifth step`, 'day1-fact5');
      await go(page, `structure-${sid}-d2`, 1200);
      await page.click('#nextq'); await page.waitForTimeout(900);
      await look(`${sid} day 2`, 'day2-game1');
      await go(page, `structure-${sid}-d4`, 1200);
      await look(`${sid} day 4 plan`, 'day4-plan');
      const wrong = await page.evaluate(() => __ct.step.options.findIndex(o => !o.ok));
      await page.click(`#qopts [data-k="${wrong}"]`); await page.waitForTimeout(700);
      await look(`${sid} day 4 wrong plan`, 'day4-wrong');
      for (const day of [5, 6]) {
        await go(page, `structure-${sid}-d${day}`, 1200);
        check(await poReady(page), tag(`${sid} day ${day}: the board waits for his move`));
        await look(`${sid} day ${day} start`, `day${day}-start`);
      }
      await go(page, `structure-${sid}-d7`, 1200);
      await look(`${sid} day 7`, 'day7-q');
      check(!(await state()).n, tag('looking marks nothing done'));
    };
    try {
      await openApp(page, 'today'); await loadBackup(page, backup);
      await page.evaluate(() => { delete __ct.S.meta.struct; for (const [k, v] of Object.entries(__ct.S.deck)) if (v.kind === 'struct') delete __ct.S.deck[k]; });
      /* the way in: Learn's Structures row, which says how far the week is */
      await go(page, 'train');
      const tile = await page.evaluate(() => document.querySelector('#view a[href="#structure"]')?.textContent || '');
      check(en ? /Structures\s*0 of 7 done/.test(tile) : /0 מתוך 7/.test(tile), tag(`Learn lists Structures with the week's progress (${tile})`));
      await look('train', 'train');
      await page.click('#view a[href="#structure"]'); await page.waitForTimeout(900);
      const tr = await text(page); check(en ? /Structure of the week/.test(tr) : /מבנה השבוע/.test(tr), tag('the page is Structure of the week'));
      check((await home()).next === 1, tag('a new week starts at day 1'));
      check(await page.evaluate(() => document.querySelectorAll('#view a.item[data-day]').length) === 7, tag('seven days are listed'));
      await look('home', 'home');

      await week();

      /* the misses come back */
      await page.evaluate(() => { for (const x of Object.values(__ct.S.deck)) if (x.kind === 'struct') x.due = __ct.localDate(); });
      await go(page, 'today', 500); await go(page, 'structure');
      check((await home()).due === 2, tag('the two misses are due'));
      await look('home with a review', 'home-review');
      await page.click('#go'); await page.waitForTimeout(900);
      for (let k = 0; k < 2; k++) { await step(k, true); await next(); }
      check(await waitFor(page, () => !!document.querySelector('#view .actions #back'), 15000), tag('the review ends on its result screen'));
      await look('review end');
      const after = await page.evaluate(() => Object.values(__ct.S.deck).filter(x => x.kind === 'struct').every(x => x.due > __ct.localDate() && x.step >= 0));
      check(after, tag('both move up the ladder'));

      /* the next structure: it starts the day after, the finished one stays in a quiet list */
      await go(page, 'structure');
      let h = await home();
      check(h.id === 'iqp' && h.next === 1 && !h.due, tag('the second structure is the current one: ' + JSON.stringify(h)));
      check(await page.evaluate(() => !document.querySelector('#go')), tag('it does not start on the day the first one was finished'));
      check(await page.evaluate(() => !!document.querySelector('#view a[data-struct="sicilian"]')), tag('the finished structure is listed'));
      await look('next starts tomorrow', 'iqp-wait');
      await page.click('a[data-struct="sicilian"]'); await page.waitForTimeout(700);
      check((await home()).id === 'sicilian', tag('the finished structure opens'));
      check(await page.evaluate(() => !!document.querySelector('#view a.item[href="#structure-sicilian-d3"]')), tag('its days have their own address'));
      await look('finished structure', 'finished');
      await page.click('a[href="#structure-sicilian-d3"]'); await page.waitForTimeout(1200);
      check(await page.evaluate(() => !!document.querySelector('#nextq')), tag('a day of a finished structure opens'));
      if (name !== 'desk-he') {
        await page.evaluate(() => { __ct.S.meta.struct.sicilian.last = '2026-01-01'; });   // as if the last day was done on an earlier date
        id = 'iqp';
        await go(page, 'train');
        check((await text(page)).includes(en ? '0 of 7 done' : '0 מתוך 7'), tag('the Learn tile counts the current structure'));
        await go(page, 'today');
        check(en ? /The isolated pawn/.test(await text(page)) : /המבודד/.test(await text(page)), tag('Today names the current structure'));
        await look('today', 'today');
        await go(page, 'structure');
        h = await home();
        check(h.id === 'iqp' && h.next === 1 && await page.evaluate(() => !!document.querySelector('#go')), tag('the next day it can start'));
        check(await page.evaluate(() => document.querySelectorAll('#view a.item[data-day]').length) === 7, tag('seven days are listed'));
        await look('home', 'home');
        // its master games: one row, opening one that returns here. The Sicilian week finished before has one too: a second, quiet row
        let mg = await masters();
        check(/^#model-\d+-week$/.test(mg.row || '') && !mg.main && /^#model-\d+-week$/.test(mg.early || '') && mg.early !== mg.row, tag('a row for the master games of the current structure: ' + JSON.stringify(mg)));
        await page.click('#view a[data-masters]'); await page.waitForTimeout(1500);
        check(await page.evaluate(() => !!document.querySelector('#nextq')), tag('the master game opens'));
        await page.click('.topbar .x'); await page.waitForTimeout(900);
        check(await page.evaluate(() => location.hash === '#structure' && !!document.querySelector('#view a[data-masters]')), tag('closing it returns to the week'));
        const sicilian = await page.evaluate(() => JSON.stringify(__ct.S.meta.struct.sicilian));
        await week();
        check((await page.evaluate(() => JSON.stringify(__ct.S.meta.struct.sicilian))) === sicilian, tag('the first structure is not touched'));
        await go(page, 'structure');
        h = await home();
        check(h.id === 'caro' && h.next === 1, tag('the third structure is the current one: ' + JSON.stringify(h)));
        check(await page.evaluate(() => !document.querySelector('#go')), tag('it does not start on the day the second one was finished'));
        check(await page.evaluate(() => document.querySelectorAll('#view a[data-struct]').length) === 2, tag('the two finished ones are listed'));
        // the finished week has a master game not played yet: the page's main button while the next structure waits
        mg = await masters();
        check(!!mg.main && !mg.early && /^#model-\d+-week$/.test(mg.row || ''), tag('the finished week suggests its master game, above the current one\'s row: ' + JSON.stringify(mg)));
        const suggested = mg.main;   // (how many games a structure has is the data's business: nothing here counts on it)
        await look('master game suggested', 'master-wait');
        await page.click('#gomaster'); await page.waitForTimeout(1500);
        check(await page.evaluate(() => /^#model-\d+-week$/.test(location.hash)), tag('the suggested game opens from the week'));
        check(await playMaster(), tag('the master game is played to its end'));
        await look('master game end', 'master-end');
        await page.click('#nextq'); await page.waitForTimeout(900);
        check(await page.evaluate(() => location.hash === '#structure'), tag('its end button returns to the week'));
        mg = await masters();
        check(mg.main !== suggested && !mg.early, tag('a played game is not suggested again: ' + JSON.stringify(mg)));
        // the finished structure's own page counts it
        await go(page, 'structure-iqp');
        const count = await page.evaluate(() => (document.querySelector('#view a[data-masters]') || document.querySelector('#view .p5act'))?.innerText || '');
        check(/(^|\D)1\D+\d+/.test(count), tag('the finished page counts the played one'));
      }
      if (name === FULL) {
        // the later ones: each can start the day after the one before it was finished
        const done = ['sicilian', 'iqp'];
        for (const [i, [sid, heName]] of LATER.entries()) {
          const before = await page.evaluate(([last, done]) => { __ct.S.meta.struct[last].last = '2026-01-01'; return JSON.stringify(done.map(x => __ct.S.meta.struct[x])); }, [done[done.length - 1], done]);
          id = sid;
          await go(page, 'today');
          check(heName.test(await text(page)), tag(`Today names ${sid}`));
          await look('today', 'today');
          await go(page, 'structure');
          let h = await home();
          check(h.id === sid && h.next === 1 && await page.evaluate(() => !!document.querySelector('#go')), tag(`${sid} can start the next day`));
          await look('home', 'home');
          if (sid === 'sicblack') {   // the day after the chain week: its master game is a quiet row, Start stays the main button
            const mg = await masters();
            check(/^#model-\d+-week$/.test(mg.early || '') && !mg.main, tag('the quiet suggestion of the week before: ' + JSON.stringify(mg)));
            await look('suggestion row', 'master-row');
          }
          await week();
          check((await page.evaluate(done => JSON.stringify(done.map(x => __ct.S.meta.struct[x])), done)) === before, tag('the finished ones are not touched'));
          done.push(sid);
          await go(page, 'structure');
          h = await home();
          if (LATER[i + 1]) {
            check(h.id === LATER[i + 1][0] && h.next === 1, tag(`${LATER[i + 1][0]} is the current one: ` + JSON.stringify(h)));
            check(await page.evaluate(() => !document.querySelector('#go')), tag(`it does not start on the day ${sid} was finished`));
            check(await page.evaluate(() => document.querySelectorAll('#view a[data-struct]').length) === done.length, tag(`the ${done.length} finished ones are listed`));
          }
        }
        const h = await home();
        check(h.id === null, tag('every structure is finished: ' + JSON.stringify(h)));
        check(await page.evaluate(() => document.querySelectorAll('#view a[data-struct]').length) === done.length, tag('all are listed to do again'));
        check(!!(await masters()).main, tag('with all finished a master game is still offered'));
        await look('all finished', 'all-done');
      } else for (const [sid] of LATER) await peek(sid);
      check(errs.list.length === 0, tag('console errors: ' + [...new Set(errs.list)].slice(0, 4).join(' | ')));
      if (!en) check(await page.evaluate(() => document.documentElement.dir === 'rtl' || document.documentElement.classList.contains('rtl')), tag('Hebrew is right to left'));
    } catch (e) { failures.push(tag('crashed: ' + e.message.split('\n').slice(0, 3).join(' / '))); try { await shot(page, `struct-crash-${name}`); } catch (e2) { /* none */ } }
    row.seconds = Math.round((Date.now() - t0) / 1000);
    await close(); rows.push(row);
  }
  const uniq = [...new Set(englishLeft)];
  check(uniq.length === 0, `English left in the Hebrew sweep (${uniq.length}): ` + uniq.slice(0, 20).join(' || '));
  console.table(rows);
  for (const f of failures) console.log('FAIL ' + f);
  if (!failures.length) console.log('struct: all checks passed');
  return failures.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { chromium } = await import('playwright'), { serve } = await import('./serve.mjs');
  const s = await serve(), b = await chromium.launch(); const n = await struct({ url: s.url, browser: b }); await b.close(); await s.close(); process.exit(n ? 1 : 0);
}
