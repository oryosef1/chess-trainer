// A reload comes back to the same place (js/resume.js): a lesson, a structure's days 1, 4, 2 (a master game) and 5 (play it out), the punish
// drill, the key-squares endgame and a rook-course position. Each is left in the middle, the page is reloaded, and the step and the position
// must be the same; XP and grades are not given twice, and finishing forgets the place. Phone and computer, English and Hebrew, on the backup
// (CT_BACKUP). ?dev keeps the app's data in memory, so after a reload the backup is loaded again; only the kept place lives through it.
//   CT_BACKUP=<backup file> CT_E2E=resume node e2e/run.mjs   (CT_ONLY=phone-en picks variants)
import { existsSync, readFileSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot } from './helpers.mjs';

const read = f => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
const SIC = read('struct-sicilian'), ROOK = read('rookc-tb');
const go = async (page, h, wait = 1200) => { await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(wait); };
async function waitFor(page, fn, ms = 30000, arg) { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } }
// his move on the board on screen, by SAN or by from-to (a promotion through the board's own handler)
const play = (page, m) => page.evaluate(m => {
  const tb = window.__tb, x = tb.chess.moves({ verbose: true }).find(x => x.san === m || x.from + x.to + (x.promotion || '') === m || (!x.promotion && x.from + x.to === m));
  if (!x) return false;
  if (x.promotion) { const mv = tb.chess.move({ from: x.from, to: x.to, promotion: x.promotion }); tb.onMove(mv.lan, mv.san, mv); return true; }
  tb.handle({ type: 'validateMoveInput', squareFrom: x.from, squareTo: x.to }); return true;
}, m);
const poReady = page => waitFor(page, () => document.body.dataset.poReady === '1', 90000);

export async function resume({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('resume: CT_BACKUP not set or not found, skipped'); return 0; }
  const failures = [], rows = [];
  const check = (cond, msg) => { if (!cond) failures.push(msg); return cond; };
  for (const wide of [false, true]) for (const lang of ['en', 'he']) {
    const name = `${wide ? 'desk' : 'phone'}-${lang}`;
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(name)) continue;
    const tag = s => `${name}: ${s}`, row = { variant: name }, t0 = Date.now();
    const { page, close } = await launch({ phone: !wide, lang, baseURL: url, browser });
    const errs = errors(page);
    page.on('pageerror', e => console.log(`${name} at #${page.url().split('#')[1]}, ${e.stack}`)); // where an error came from
    await page.addLocatorHandler(page.locator('#ru-x'), x => x.click()); // a new rank's card is not what is tested here

    const reload = async () => {
      await page.reload();
      await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 });
      await page.waitForTimeout(1200);
    };
    // the app's data again (memory mode lost it in the reload), then the screen's address
    const restore = async hash => {
      await loadBackup(page, backup);
      await page.evaluate(() => { delete __ct.S.meta.struct; });
      if (hash) await go(page, hash);
    };
    const cnt = () => page.evaluate(() => document.querySelector('.topbar .cnt')?.textContent.replace(/\s/g, '') || '');
    const fen = () => page.evaluate(() => (document.querySelector('#view .board') ? window.__tb.fen() : ''));
    const xp = () => page.evaluate(() => __ct.S.meta.xp?.total || 0);
    const kept = part => page.evaluate(part => Object.keys(localStorage).filter(k => k.startsWith('ctAt:') && k.includes(part)).map(k => JSON.parse(localStorage.getItem(k))), part);
    const next = async () => { await page.click('#cnext'); await page.waitForTimeout(400); };
    const open = () => waitFor(page, () => !document.querySelector('#cnext').disabled);

    // the step on the course screen, answered; `miss`: a wrong answer first. -> the step's type
    const answer = async (where, miss = false) => {
      const st = await page.evaluate(() => { const s = __ct.step; return { t: s.t, options: s.options && s.options.map(o => !!o.ok), accept: s.accept, once: !!s.once }; });
      if (st.t === 'pick') {
        if (miss) await page.click(`#qopts [data-k="${st.options.indexOf(false)}"]`);
        await page.click(`#qopts [data-k="${st.options.indexOf(true)}"]`);
      }
      if (st.t === 'find') {
        if (miss) {
          // a move that is wrong for sure: it puts a piece where a pawn takes it (a good move that is not the lesson's is no miss: js/played.js)
          const bad = await page.evaluate(ok => {
            const c = window.__tb.chess, quiet = c.moves({ verbose: true }).filter(m => !ok.includes(m.san) && !/[x+#=]/.test(m.san));
            const hangs = m => { c.move(m.san); const r = c.moves({ verbose: true }).some(x => x.to === m.to && x.piece === 'p'); c.undo(); return r; };
            return (quiet.find(m => /[qrbn]/.test(m.piece) && hangs(m)) || quiet[0]).san;
          }, st.accept);
          await play(page, bad);
          check(await waitFor(page, () => !!document.querySelector('#msg.bad') || !document.querySelector('#cnext').disabled, 8000), tag(`${where}: ${bad} gets its verdict`));
          await page.waitForTimeout(500);
        }
        if (!(miss && st.once)) check(await play(page, st.accept[0]), tag(`${where}: ${st.accept[0]} can be played`));
      }
      if (st.t !== 'show' && st.t !== 'sum') check(await open(), tag(`${where}: the next step opens`));
      return st.t;
    };
    // where the course screen is
    const here = async () => ({ cnt: await cnt(), fen: await fen() });
    const same = (a, b) => a.cnt === b.cnt && a.fen === b.fen;

    // a course screen: walk to step `at` (0-based), reload, the same step; Back; finish for `gain` XP, once; a new opening starts at step 1
    const course = async ({ what, hash, n, at, gain, list, result = null }) => {
      await go(page, hash);
      if (typeof n === 'function') { n = await n(); result = result(n); }
      check((await cnt()) === `1/${n}`, tag(`${what} starts at step 1 (${await cnt()})`));
      let missed = false;
      for (let k = 0; k < at; k++) {
        const t = await page.evaluate(() => __ct.step.t);
        await answer(`${what} step ${k + 1}`, !missed && (t === 'find' || t === 'pick'));
        if (t === 'find' || t === 'pick') missed = true;
        await next();
      }
      const before = await here();
      check(before.cnt === `${at + 1}/${n}`, tag(`${what}: at step ${at + 1} (${before.cnt})`));
      await reload();
      let now = await here();
      check(same(before, now), tag(`${what}: a reload keeps the step and the position: ${before.cnt} -> ${now.cnt}`));
      await restore(hash);
      now = await here();
      check(same(before, now), tag(`${what}: opened again it is at the same step: ${before.cnt} -> ${now.cnt}`));
      await shot(page, `resume-${what.replace(/ /g, '-')}-${name}`);
      { const s = await noHorizontalScroll(page); check(s.ok, tag(`${what}: horizontal scroll ${s.scrollWidth}>${s.clientWidth}`)); }
      // Back goes to the earlier step, as before, and that place is kept too
      await page.click('#cprev'); await page.waitForTimeout(400);
      check((await cnt()) === `${at}/${n}`, tag(`${what}: Back goes a step back (${await cnt()})`));
      await reload();
      check((await cnt()) === `${at}/${n}`, tag(`${what}: a reload after Back stays there (${await cnt()})`));
      await restore(hash);
      const x0 = await xp();
      for (let k = at - 1; k < n; k++) { await answer(`${what} step ${k + 1}`); await next(); }
      await page.waitForTimeout(700);
      check((await xp()) === x0 + gain, tag(`${what}: finishing gives ${gain} XP once (${x0} -> ${await xp()})`));
      if (result) check(await page.evaluate(r => new RegExp(r).test(document.querySelector('#view').innerText), result), tag(`${what}: the answer missed before the reload still counts as missed`));
      check((await kept(hash)).length === 0, tag(`${what}: finishing forgets the place`));
      await go(page, list);
      await go(page, hash);
      check((await cnt()) === `1/${n}`, tag(`${what}: opened again after finishing, step 1 (${await cnt()})`));
    };

    try {
      await openApp(page, 'today'); await restore();

      /* a lesson: seven steps, five scored; the first one missed once, before the reload */
      await course({ what: 'lesson', hash: 'lesson-cchain', n: 7, at: 3, gain: 20, list: 'lessons', result: '(^|\\D)4\\D+5(\\D|$)' });

      /* the long warm-up lesson inside the plan: 8 steps a day, on from there the next day; from Lessons it runs in full */
      {
        await page.evaluate(() => { delete __ct.S.deck['l-finish']; delete __ct.S.meta.lessonAt; const d = __ct.S.meta.daily; if (d) { delete d.convTo; delete d.convDone; } });
        const opened = async hash => { await go(page, hash, 2000); await waitFor(page, () => !!document.querySelector('#cnext'), 60000); };
        await opened('lesson-finish-day');
        const n = +(await cnt()).split('/')[1];
        check(n > 16 && (await cnt()) === `1/${n}`, tag(`warm-up part: starts at step 1 (${await cnt()})`));
        for (let k = 0; k < 8; k++) { await answer(`warm-up step ${k + 1}`); await next(); }
        check(!(await page.$('#cnext')) && !!(await page.$('#plannext')), tag('warm-up part: after 8 steps the day is done, with "Next in plan"'));
        check(await page.evaluate(() => __ct.S.meta.lessonAt?.finish?.step === 8 && !__ct.S.deck['l-finish']), tag('warm-up part: the place is kept and the lesson is not finished'));
        await shot(page, `resume-warmup-done-${name}`);
        await page.evaluate(() => { const d = __ct.S.meta.daily; delete d.convTo; delete d.convDone; });   // the next day
        await go(page, 'lessons'); await opened('lesson-finish-day');
        check((await cnt()) === `9/${n}`, tag(`warm-up part: the next day it goes on at step 9 (${await cnt()})`));
        await opened('lesson-finish');
        check((await cnt()) === `1/${n}`, tag(`warm-up part: from Lessons it starts in full (${await cnt()})`));
        await go(page, 'lessons');
      }

      /* structure days 1 and 4 */
      const d1 = SIC.day1.steps, q = d1.findIndex(s => s.t !== 'show');
      await course({ what: 'day 1', hash: 'structure-d1', n: d1.length, at: q + 1, gain: 30, list: 'structure', result: '(^|\\D)3\\D+4(\\D|$)' });
      // (positions of the backup's own games close day 4, a move only, each in place of a written one, which has a plan and a move)
      const steps4 = async () => { const own = await page.evaluate(() => (__ct.S.meta.struct?.sicilian?.own?.d4?.items || []).length); check(own <= 2, tag(`day 4 takes at most two of his positions (${own})`)); row.own4 = own; return (SIC.day4.length - own) * 2 + own; };
      await course({ what: 'day 4', hash: 'structure-d4', n: steps4, at: 3, gain: 30, list: 'structure', result: n => `(^|\\D)${n - 1}\\D+${n}(\\D|$)` });

      /* day 2: a master game, one move guessed; after the reload that moment is not asked again and nothing is counted again */
      {
        const m = SIC.games.d2[0];
        await restore('structure-d2');
        await page.click('#nextq'); await page.waitForTimeout(700);
        check(await play(page, m.moments[0].uci), tag('day 2: the master\'s move can be played'));
        await waitFor(page, () => document.querySelector('#msg').classList.contains('ok'));
        await page.waitForTimeout(1200);
        const before = await fen();
        await reload(); await restore('structure-d2');
        const x0 = await xp(), at = (await kept('games:#structure-d2'))[0];
        check((await fen()) === before, tag('day 2: a reload keeps the position of the game'));
        check(at?.screen?.found === 1 && at.screen.asked === 1, tag('day 2: the count is kept: ' + JSON.stringify(at?.screen)));
        await page.click('#nextq'); await page.waitForTimeout(700);
        const asked = (await kept('games:#structure-d2'))[0]?.screen;
        check(asked?.asked === 2 && asked.found === 1 && asked.k === m.moments[1].ply, tag('day 2: the next moment is the second one: ' + JSON.stringify(asked)));
        await reload(); await restore('structure-d2');
        check((await kept('games:#structure-d2'))[0]?.screen.asked === 2, tag('day 2: a question asked again after a reload is not counted twice'));
        check((await xp()) === x0, tag('day 2: coming back gives no XP'));
        check(await play(page, m.moments[1].uci), tag('day 2: and it can be answered'));
        await waitFor(page, () => document.querySelector('#msg').classList.contains('ok'));
        check((await xp()) === x0 + 6, tag(`day 2: one more found move, one more reward (${x0} -> ${await xp()})`));
      }

      /* day 5: play it out: his move and the reply are still on the board */
      {
        await restore('structure-d5');
        await page.evaluate(() => { __ct.fixedReply = ['c8f5']; });
        check(await poReady(page), tag('day 5: the board waits for his move'));
        await page.evaluate(() => { delete document.body.dataset.poReady; });
        check(await play(page, 'c1g5'), tag('day 5: c1g5 can be played'));
        check(await poReady(page), tag('day 5: the reply comes'));
        const before = await fen(), moves = await page.innerText('#pmoves');
        await reload(); await restore('structure-d5');
        check(await poReady(page), tag('day 5: after the reload the board waits for his move'));
        check((await fen()) === before && (await page.innerText('#pmoves')) === moves, tag(`day 5: the moves are kept: ${moves} -> ${await page.innerText('#pmoves')}`));
      }

      /* the punish drill: two answered, a reload, the third is the same one; graded once, counted once */
      {
        await restore('pundrill');
        await waitFor(page, () => !!document.querySelector('#nothing'), 60000);
        const n = +(await cnt()).split('/')[1];
        let right = 0;
        const nothing = async () => {
          await waitFor(page, () => !!document.querySelector('#nothing') && window.__ct.asking, 60000);
          if (await page.evaluate(() => __ct.asking.kind === 'control')) right++;
          await page.click('#nothing');
          await page.waitForSelector('#nx', { timeout: 30000 }); await page.waitForTimeout(550);
          await page.click('#nx'); await page.waitForTimeout(700);
        };
        await nothing(); await nothing();
        const now = () => page.evaluate(() => ({ id: document.body.dataset.pun, prompt: document.querySelector('#prompt')?.textContent }));
        const before = { ...(await now()), cnt: await cnt(), fen: await fen() };
        // (the reload lands on Today: these pages keep nothing, so a drill opened before the backup is back misses the games only the backup has, and
        // starts a new session over the kept one. In the app his games are read before any screen opens)
        await page.evaluate(() => history.replaceState(null, '', '#today'));
        await reload(); await restore();
        const counts = () => page.evaluate(() => ({ xp: __ct.S.meta.xp?.total || 0, n: __ct.daily().pun || 0, deck: JSON.stringify(Object.values(__ct.S.deck).filter(x => x.kind === 'pun')), rated: __ct.S.meta.convDrill?.pun?.games || 0 }));
        // the background classifies a game again after a start and may see its mistakes differently: the session does not depend on it
        await page.evaluate(id => { const S = __ct.S, g = id.slice(4, id.lastIndexOf('-')); S.cls[g] = { ...S.cls[g], events: [] }; if (S.byId[g].ev) S.byId[g].ev = S.byId[g].ev.map(e => e && ({ ...e, l: e.l.slice(0, 1) })); }, before.id);
        const c0 = await counts();
        await go(page, 'pundrill', 2000);
        const after = { ...(await now()), cnt: await cnt(), fen: await fen() };
        check(JSON.stringify(after) === JSON.stringify(before), tag(`punish: a reload keeps the position: ${before.cnt} ${before.id} -> ${after.cnt} ${after.id}`));
        const c1 = await counts();
        check(JSON.stringify(c1) === JSON.stringify(c0), tag('punish: coming back grades and counts nothing: ' + Object.keys(c0).filter(k => c0[k] !== c1[k]).map(k => `${k} ${String(c0[k]).slice(0, 200)} -> ${String(c1[k]).slice(0, 200)}`).join('; ')));
        await shot(page, `resume-punish-${name}`);
        await page.evaluate(() => { __ct.S.fromPlan = true; }); // (the end as the plan shows it)
        for (let k = 2; k < 20 && !(await page.$('#again')); k++) await nothing();
        check(!!(await page.$('#again')), tag('punish: the session ends'));
        const ends = await page.evaluate(() => ({ bar: [...document.querySelectorAll('.actions button')].map(b => b.id).join(), menu: [...document.querySelectorAll('.tsheet [data-x]')].map(b => b.id).join() }));
        check(ends.bar === 'plannext' && ends.menu === 'hub,again', tag(`punish: inside the plan only Next in plan on the page, Done and Another 6 in the menu (${ends.bar} | ${ends.menu})`));
        const text = await page.evaluate(() => document.querySelector('#view').innerText);
        check(new RegExp(`(^|\\D)${right}\\D+${n}(\\D|$)`).test(text), tag(`punish: ${right} right of ${n}, the two before the reload included, each once`));
        check((await kept('pundrill')).length === 0, tag('punish: finishing forgets the place'));
        await page.click('.topbar .tmb'); await page.click('#again'); await page.waitForTimeout(1500);
        check((await cnt()).startsWith('1/'), tag(`punish: another session starts at 1 (${await cnt()})`));
      }

      /* key squares: moves on the board, a reload, the same moves; the second position, a reload, still the second */
      {
        await restore('eg-keysq');
        await page.click('#start');
        const move = async (mine, his) => {
          check(await poReady(page), tag('key squares: the board waits for his move'));
          await page.evaluate(his => { __ct.fixedReply = his ? [his] : []; delete document.body.dataset.poReady; }, his);
          check(await play(page, mine), tag(`key squares: ${mine} can be played`));
        };
        const screen = async () => ({ cnt: await cnt(), fen: await fen(), moves: await page.innerText('#pmoves') });
        // (the queen on the board: the position is judged in the same step)
        const queened = () => waitFor(page, () => /=Q/.test(document.querySelector('#pmoves')?.textContent || '') && !!document.querySelector('#msg.ok'), 60000);
        await move('d6e6', 'e8d8'); await poReady(page);
        let before = await screen();
        await reload();
        check(await poReady(page), tag('key squares: after the reload it is the play screen'));
        check(JSON.stringify(await screen()) === JSON.stringify(before) && before.cnt === '1/2', tag(`key squares: the same moves: ${before.moves} -> ${(await screen()).moves}`));
        await move('e6f7', 'd8d7'); await poReady(page);
        await move('e5e6', 'd7c6'); await poReady(page);
        await move('e6e7', 'c6d5'); await poReady(page);
        await move('e7e8q', null);
        check(await queened(), tag('key squares: position 1 is solved'));
        // a reload on the solved position goes on to the next one, and position 1 is not rewarded again
        await reload();
        const x0 = await xp();
        check(await poReady(page), tag('key squares: after the reload, position 2 is on the board'));
        check((await cnt()) === '2/2', tag(`key squares: a solved position is not asked again (${await cnt()})`));
        await move('d5d6', 'd8e8'); await poReady(page);
        before = await screen();
        await reload();
        check(await poReady(page), tag('key squares: position 2 again after a reload'));
        check(JSON.stringify(await screen()) === JSON.stringify(before), tag(`key squares: position 2, the same moves: ${before.moves} -> ${(await screen()).moves}`));
        check((await xp()) === x0, tag(`key squares: coming back gives no XP (${x0} -> ${await xp()})`));
        // Back leaves as it always did; the lesson opened again is its page (a reload there stays there), and Play goes on from where he was
        await page.click('.topbar .x'); await page.waitForTimeout(1000);
        await go(page, 'endgames'); await go(page, 'eg-keysq');
        check(!!(await page.$('#start')), tag('key squares: opening the lesson again shows its page'));
        await reload();
        check(!!(await page.$('#start')), tag('key squares: a reload on the lesson stays on the lesson'));
        await page.click('#start'); await poReady(page);
        check(JSON.stringify(await screen()) === JSON.stringify(before), tag('key squares: Play goes on from the position and moves he left'));
        await move('d6e6', 'e8d8'); await poReady(page);
        await move('e6f7', 'd8d7'); await poReady(page);
        await move('e5e6', 'd7c6'); await poReady(page);
        await move('e6e7', 'c6d5'); await poReady(page);
        await move('e7e8q', null);
        check(await queened(), tag('key squares: position 2 is solved'));
        check((await xp()) === x0 + 15, tag(`key squares: one reward for position 2 (${x0} -> ${await xp()})`));
        await page.click('#exit'); await page.waitForTimeout(900);
        check((await kept('eg:keysq')).length === 0, tag('key squares: finishing forgets the place'));
        await go(page, 'endgames'); await go(page, 'eg-keysq');
        await page.click('#start'); await poReady(page);
        check((await cnt()) === '1/2', tag(`key squares: after finishing it starts again (${await cnt()})`));
      }

      /* the rook course: a Lucena position in the middle of being played */
      {
        await go(page, 'endgames'); await go(page, 'rookc-lucena', 1800);
        await page.click('#start');
        const ready = () => waitFor(page, () => document.body.dataset.poReady === '1', 60000);
        check(await ready(), tag('rook course: the board waits for his move'));
        const best = f => ROOK.nodes[f.split(' ').slice(0, 4).join(' ')]?.b;
        await page.evaluate(() => { delete document.body.dataset.poReady; });
        check(await play(page, best(await fen())), tag('rook course: the best move can be played'));
        check(await ready(), tag('rook course: the reply comes'));
        const before = { cnt: await cnt(), fen: await fen(), moves: await page.innerText('#pmoves') };
        await reload();
        check(await ready(), tag('rook course: after the reload it is the play screen'));
        const after = { cnt: await cnt(), fen: await fen(), moves: await page.innerText('#pmoves') };
        check(JSON.stringify(after) === JSON.stringify(before), tag(`rook course: the same position: ${before.moves} -> ${after.moves}`));
      }
      check(errs.list.length === 0, tag('console errors: ' + [...new Set(errs.list)].slice(0, 4).join(' | ')));
    } catch (e) { failures.push(tag('crashed: ' + e.message.split('\n').slice(0, 3).join(' / '))); try { await shot(page, `resume-crash-${name}`); } catch (e2) { /* none */ } }
    row.seconds = Math.round((Date.now() - t0) / 1000);
    await close(); rows.push(row);
  }
  console.table(rows);
  for (const f of failures) console.log('FAIL ' + f);
  if (!failures.length) console.log('resume: all checks passed');
  return failures.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { chromium } = await import('playwright'), { serve } = await import('./serve.mjs');
  const s = await serve(), b = await chromium.launch(); const n = await resume({ url: s.url, browser: b }); await b.close(); await s.close(); process.exit(n ? 1 : 0);
}
