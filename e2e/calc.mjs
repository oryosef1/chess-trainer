// Calculation and blunder checks (docs/specs/2026-12-16-calculation.md, e2e tests 4-6): the lesson, drill A (right, wrong, "safe" on a blunder),
// drill B (one missed capture shown), the checklist, the warm-up and the review line; phone and computer, English and Hebrew.
// Needs CT_BACKUP (Or's backup). Shots: calc-lesson, drill-a-ask, drill-a-wrong, drill-b-missed (suffixed -phone / -computer) in e2e/shots/.
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json node e2e/calc.mjs      (CT_ONLY=phone-en,computer-he picks variants)
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const go = async (page, h, wait = 900) => { await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(wait); };
const openReviewAt = async (page, rid, ply) => { await go(page, `game-${rid}-${ply + 1}`, 1500); await page.waitForSelector('#rv-coach .rvhead', { timeout: 20000 }).catch(() => {}); await sleep(600); const m = await page.$('#rv-more'); if (m) { await m.click(); await sleep(300); } }; // the review of one move: the coach box, with More opened
const text = page => page.evaluate(() => document.querySelector('#view')?.innerText || '');
async function waitFor(page, fn, ms = 20000, arg) { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } }
// play a move through the board's own handler, the way a tap or drag would
// (a promotion would open the piece dialog: it is played as a queen straight through the board's move callback)
const play = (page, from, to) => page.evaluate(([f, t]) => {
  const tb = window.__tb, m = tb.chess.moves({ verbose: true }).find(x => x.from === f && x.to === t);
  if (m && m.promotion) { const mv = tb.chess.move({ from: f, to: t, promotion: 'q' }); tb.onMove(mv.lan, mv.san, mv); return true; }
  return tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t });
}, [from, to]);
const playUci = (page, u) => play(page, u.slice(0, 2), u.slice(2, 4));

// what drill A is asking: the item and a wrong move for the opponent (legal, and not in the engine's good moves)
const askInfo = page => page.evaluate(async () => {
  const { goodMoves } = await import('/js/core.js'), { fensOf } = await import('/js/core.js');
  const id = document.body.dataset.bc, P = __ct.bcPoolNow(), it = P.blunders.find(x => x.id === id) || P.safe.get(id);
  const g = __ct.S.byId[it.gameId], good = goodMoves(g.ev[it.ply + 1], g.color === 'w' ? 'b' : 'w').map(u => u.slice(0, 4));
  const { Chess } = await import('/lib/chess.js');
  const wrong = new Chess(window.__tb.fen()).moves({ verbose: true }).map(m => m.from + m.to).filter(u => !good.includes(u))[0];
  return { id, kind: it.kind, answer: it.answer, wrong, tempt: it.tempt, fen: window.__tb.fen() };
});
const settled = page => waitFor(page, () => !!document.querySelector('#nx') && !!document.querySelector('#msg.ok, #msg.bad'), 15000);

// the English that is still showing in Hebrew mode (names and moves ignored)
async function leftover(page, where, sink, ign) {
  for (const s of await visibleEnglish(page, ign)) sink.push(`${where}: ${s}`);
}

// the lesson, end to end. -> the lesson ended on the summary and the practice button
async function lesson(page, { shots = '', onStep = null } = {}) {
  await go(page, 'lesson-bcheck', 1200);
  const seen = { find: 0, show: 0, pick: 0, wrongFirst: false };
  for (let k = 0; k < 40; k++) {
    if (await page.$('#prac')) break;
    if (onStep) await onStep(k, page);
    if (await page.$('#qopts')) {
      seen.pick++;
      await page.click('#qopts button[data-k="0"]'); // option 0 is the right one in the lesson (the screen shuffles the order)
      await sleep(250); await page.click('#cnext'); await sleep(350); continue;
    }
    if (await page.$('#chint')) {
      seen.find++;
      const info = await page.evaluate(async () => {
        const { goodMoves, fensOf } = await import('/js/core.js'), { Chess } = await import('/lib/chess.js');
        const fen = window.__tb.fen(), P = __ct.bcPoolNow();
        const it = P.blunders.find(x => { const g = __ct.S.byId[x.gameId]; return fensOf(g)[x.ply + 1] === fen; });
        const g = __ct.S.byId[it.gameId], good = goodMoves(g.ev[it.ply + 1], g.color === 'w' ? 'b' : 'w');
        const wrong = new Chess(fen).moves({ verbose: true }).map(m => m.from + m.to).filter(u => !good.map(v => v.slice(0, 4)).includes(u))[0];
        return { good: good[0], wrong, swing: it.swing };
      });
      if (shots && seen.find === 1) await shot(page, `calc-lesson-${shots}`);
      if (!seen.wrongFirst && info.wrong) { await playUci(page, info.wrong); await sleep(700); seen.wrongFirst = /not it/.test(await text(page)); }
      await playUci(page, info.good); await sleep(700);
    } else if (await page.$('.demo')) seen.show++; else seen.show++;
    await page.click('#cnext'); await sleep(350);
  }
  return seen;
}

export async function calc({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('calc: CT_BACKUP not set or not found, skipped'); return 0; }
  const failures = [], rows = [], englishLeft = [];
  const check = (cond, msg) => { if (!cond) failures.push(msg); return cond; };
  const ign = opponentNames();
  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const name = `${phone ? 'phone' : 'computer'}-${lang}`;
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(name)) continue;
    const full = lang === 'en'; // the whole walk runs in English; Hebrew visits the same screens and looks for English
    const { page, close } = await launch({ phone, lang, baseURL: url, browser });
    const errs = errors(page), sfx = phone ? 'phone' : 'computer', t0 = Date.now(), tag = s => `${name}: ${s}`;
    const row = { variant: name };
    const he = async where => { if (lang === 'he') await leftover(page, `${name} ${where}`, englishLeft, ign); };
    const scroll = async where => { if (phone) { const s = await noHorizontalScroll(page); check(s.ok, tag(`horizontal scroll at ${where}: ${s.scrollWidth}>${s.clientWidth}`)); } };
    try {
      await openApp(page, 'today'); await loadBackup(page, backup);
      check(await page.evaluate(() => document.documentElement.lang) === lang, tag('page language'));

      /* the Calculation screen shows the three new rows, the counts exist and the saved data still has its defaults */
      await go(page, 'tr-calc', 1000); await he('calc screen'); await scroll('calc screen');
      const calcTxt = await text(page);
      if (full) for (const t of ['The blunder check', 'Is it safe?', 'Forcing moves first']) check(calcTxt.includes(t), tag(`the Calculation screen shows "${t}"`));
      const counts = await page.evaluate(() => ({ ...__ct.bcCounts(), drill: __ct.drillState(), solvedOk: Number.isFinite(__ct.S.meta.calc.solved || 0) }));
      check(counts.blunders >= 20, tag(`drill A has at least 20 blunder items in Or's games, got ${counts.blunders}`));
      check(counts.pool === counts.blunders + counts.safeCandidates && counts.due >= 0, tag('bcCounts has due and pool'));
      check(counts.drill.rating >= 700, tag('the drill rating has a default'));
      row.blunders = counts.blunders; row.safeCand = counts.safeCandidates;

      /* the lesson */
      const L = await lesson(page, { shots: full ? sfx : '', onStep: async k => { await he(`lesson step ${k}`); await scroll(`lesson step ${k}`); } });
      check(L.find === 3 && L.pick === 2, tag(`the lesson has 3 worked examples and 2 questions, got ${JSON.stringify(L)}`));
      if (full) check(L.wrongFirst, tag('a wrong answer in a worked example says "not it"'));
      await he('lesson summary'); await scroll('lesson summary');
      check(!!(await page.$('#prac')), tag('the lesson ends with the practice button'));
      if (full) check(/Practise: Is it safe\?/.test(await text(page)), tag('the practice button says so'));
      await page.click('#prac'); await sleep(1000);
      check(await waitFor(page, () => !!document.body.dataset.bc, 10000), tag('the practice button opens drill A'));

      /* drill A: ask 10 (and the ones he gets wrong once more) */
      const plan = { blunder: ['right', 'wrong', 'safe', 'right', 'right'], safe: ['safe', 'tap', 'safe', 'safe', 'tap'] }, used = { blunder: 0, safe: 0 };
      const done = { rightBlunder: 0, wrongBlunder: 0, safeOnBlunder: 0, safeRight: 0, safeWrong: 0 };
      const before = await page.evaluate(() => ({ ...__ct.drillState() }));
      const first = {}; let asked = 0, askShot = false, wrongShot = false, lastCnt = '';
      for (let q = 0; q < 30; q++) {
        if (!await waitFor(page, () => !!document.body.dataset.bc && !!document.querySelector('#safe') || !!document.querySelector('#again'), 20000)) { failures.push(tag('drill A: no question and no end screen')); break; }
        if (await page.$('#again')) break;
        const info = await askInfo(page), cnt = await page.evaluate(() => document.querySelector('.topbar .cnt')?.textContent || '');
        lastCnt = cnt; asked++;
        let how = first[info.id] ? 'repeat' : plan[info.kind][used[info.kind]++ % plan[info.kind].length];
        if (!info.wrong && (how === 'wrong' || how === 'tap')) how = 'safe'; // every legal reply is a good one: nothing wrong to play
        first[info.id] = true;
        if (!askShot && info.kind === 'blunder') { askShot = true; await he('drill A ask'); await scroll('drill A ask'); if (full) await shot(page, `drill-a-ask-${sfx}`); if (full) check(await page.$$eval('.ar-warn', e => e.length) >= 1, tag('the arrow for "You want to play X" is drawn')); }
        if (how === 'right' && info.kind === 'blunder') { await playUci(page, info.answer); done.rightBlunder++; }
        else if (how === 'wrong') { await playUci(page, info.wrong); done.wrongBlunder++; }
        else if (how === 'safe' && info.kind === 'blunder') { await page.click('#safe'); done.safeOnBlunder++; }
        else if (how === 'safe') { await page.click('#safe'); done.safeRight++; }
        else if (how === 'tap') { await playUci(page, info.wrong); done.safeWrong++; }
        else if (info.kind === 'safe') await page.click('#safe'); // a repeat
        else { await playUci(page, info.answer); done.rightBlunder++; }
        check(await settled(page), tag(`drill A: no answer shown for ${info.kind} (${how})`));
        if (!first['he' + info.kind + how]) { first['he' + info.kind + how] = true; await he(`drill A answer ${info.kind} ${how}`); await scroll(`drill A answer ${info.kind} ${how}`); }
        const msg = await page.evaluate(() => document.querySelector('#msg')?.textContent || '');
        if (full) {
          const want = info.kind === 'blunder' ? (how === 'safe' ? /It was not safe/ : how === 'wrong' ? /Not his best reply/ : /^Yes/) : (how === 'safe' ? /^Yes, it is safe/ : /It was safe/);
          if (!first[info.id + 'seen']) { first[info.id + 'seen'] = true; check(want.test(msg), tag(`drill A ${info.kind} ${how}: message "${msg}"`)); }
        }
        if (!wrongShot && (how === 'wrong' || how === 'safe') && info.kind === 'blunder') { wrongShot = true; await he('drill A wrong'); await scroll('drill A wrong'); if (full) await shot(page, `drill-a-wrong-${sfx}`); }
        if (how !== 'right' && info.kind === 'blunder' && !first.comes) { first.comes = true; if (full) check(/comes back at the end/.test(await text(page)), tag('a miss says it comes back')); }
        if (info.kind === 'safe' && !first.safeShot) { first.safeShot = true; await sleep(300); if (full) await shot(page, `drill-a-safe-reveal-${sfx}`); }
        await page.click('#nx'); await sleep(450);
      }
      row.asked = asked;
      check(asked > 10, tag(`the misses came back at the end (asked ${asked}, counter ${lastCnt})`));
      await he('drill A end'); await scroll('drill A end');
      const end = await text(page); if (full) check(/of 10 right/.test(end) && /Drill rating/.test(end), tag('the end screen: ' + end.slice(0, 100).replace(/\n/g, ' ')));
      const after = await page.evaluate(() => { const D = __ct.drillState(), bc = Object.values(__ct.S.deck).filter(x => x.kind === 'bc'); return { D: { ...D }, n: bc.length, lapsed: bc.filter(x => x.lapses > 0).length, today: __ct.localDate(), tomorrow: __ct.addDays(__ct.localDate(), 1), due: bc.filter(x => x.lapses > 0).map(x => x.due) }; });
      check(after.n >= 8 && after.D.games > before.games, tag(`drill A saved its items and moved the rating: ${JSON.stringify(after.D)}, ${after.n} items`));
      check(after.lapsed >= 2 && after.due.every(d => d === after.tomorrow), tag('wrong answers are due tomorrow'));
      row.rating = `${before.rating}->${after.D.rating}`;

      /* drill B: tap all but one of the checks and captures, see the missed one */
      await go(page, 'bforce', 500);
      if (!await waitFor(page, () => !!document.querySelector('#bdone'), 60000)) failures.push(tag('drill B did not open'));
      else {
        await he('drill B'); await scroll('drill B');
        const fen = await page.evaluate(() => window.__tb.fen());
        const pairs = await page.evaluate(async fen => (await import('/js/forcing.js')).forcingPairs(fen), fen);
        check(pairs.length >= 2, tag('drill B position has several forcing moves'));
        const skip = pairs[pairs.length - 1];
        for (const q of pairs.slice(0, -1)) { await play(page, q.slice(0, 2), q.slice(2, 4)); await sleep(500); }
        // a move that is neither a check nor a capture is told so and not counted
        if (full) {
          const quiet = await page.evaluate(async ([fen, pairs]) => { const { Chess } = await import('/lib/chess.js'); return new Chess(fen).moves({ verbose: true }).map(m => m.from + m.to).find(u => !pairs.includes(u)); }, [fen, pairs]);
          if (quiet) { await play(page, quiet.slice(0, 2), quiet.slice(2, 4)); await sleep(500); check(/is not a check or a capture/.test(await text(page)), tag('a quiet move is not counted in drill B')); }
        }
        await page.click('#bdone'); await sleep(900);
        const t = await text(page);
        if (full) check(new RegExp(`You found ${pairs.length - 1} of ${pairs.length}`).test(t) && /You missed .*\. It is a (check|capture)/.test(t), tag('drill B shows the one missed move: ' + t.slice(0, 160).replace(/\n/g, ' ')));
        check((await page.$$eval('.ar-warn', e => e.length)) >= 1 || skip, tag('the missed move has an arrow'));
        await he('drill B missed'); await scroll('drill B missed'); if (full) await shot(page, `drill-b-missed-${sfx}`);
        await page.click('#bsolve'); await sleep(1500);
        check(!!(await page.$('#hintb')) && !!(await page.$('#prompt')), tag('step 2 of drill B is a normal puzzle'));
        await he('drill B puzzle'); await scroll('drill B puzzle');
      }

      /* the checklist before a calculation puzzle (until 20 solved, then behind a button) */
      await page.evaluate(() => { __ct.S.meta.calc.solved = 3; });
      await go(page, 'calc', 3000);
      if (await waitFor(page, () => !!document.querySelector('#seq'), 40000)) {
        const t = await text(page); if (full) check(/Before you move/.test(t) && /List your checks and captures first/.test(t) && !(await page.$('#howto')), tag('the checklist shows before the puzzle while fewer than 20 are solved'));
        await he('calc puzzle'); await scroll('calc puzzle');
        await page.evaluate(() => { __ct.S.meta.calc.solved = 25; });
        await go(page, 'today', 600); await go(page, 'calc', 3000); await waitFor(page, () => !!document.querySelector('#seq'), 40000);
        if (full) { check(!!(await page.$('#howto')) && !(await page.$eval('#howbox', e => !e.hidden)), tag('after 20 the checklist is behind "How to calculate"')); await page.click('#howto'); check(await page.$eval('#howbox', e => !e.hidden), tag('the button opens it')); }
        await he('calc puzzle after 20');
      } else failures.push(tag('the calculation puzzle did not open'));

      /* the review line: "The blunder check finds it" on a blunder drill A would accept (found by the game's own ids) */
      if (full) {
        const where = await page.evaluate(() => { const it = __ct.bcPoolNow().blunders[0], g = __ct.S.byId[it.gameId]; return { rid: g.rid || g.id, ply: it.ply }; });
        await openReviewAt(page, where.rid, where.ply);
        check(!!(await page.$('#rv-coach .rvhead')), tag('the review coach box is there'));
        if (await page.$('#rv-coach .rvhead')) { check(/The blunder check finds it: his reply/.test(await text(page)), tag('the game review shows "The blunder check finds it"')); await shot(page, `review-line-${sfx}`); }
        else failures.push(tag('the review screen did not open'));
      }

      /* the warm-up uses blunder-check items once 10 exist */
      if (full) {
        await page.evaluate(() => { const P = __ct.bcPoolNow(); for (const it of P.blunders.slice(0, 12)) if (!__ct.S.deck[it.id]) __ct.S.deck[it.id] = { id: it.id, kind: 'bc', gameId: it.gameId, ply: it.ply, due: __ct.localDate(), step: -1, reps: 0, lapses: 0 }; });
        await go(page, 'warmup', 1500);
        check(await waitFor(page, () => !!document.body.dataset.bc && !!document.querySelector('#safe'), 8000), tag('the warm-up asks blunder-check items'));
      }
      /* the day plan: due blunder checks sit in the Calculation block, after the due calc items, and starting the block opens drill A */
      {
        const n = await page.evaluate(() => { const P = __ct.bcPoolNow(); for (const it of P.blunders.slice(20, 32)) __ct.S.deck[it.id] = { id: it.id, kind: 'bc', gameId: it.gameId, ply: it.ply, due: __ct.localDate(), step: -1, reps: 0, lapses: 0 }; return __ct.dueItems('bc').filter(d => __ct.S.byId[d.gameId]).length; });
        const ms = await page.evaluate(() => { const t = performance.now(); for (let i = 0; i < 20; i++) __ct.bcCounts; return 0; });
        void ms;
        await go(page, 'train', 600); await go(page, 'today', 1800);
        const t = await text(page);
        if (full) check(new RegExp(`Is it safe\\?: ${n}`).test(t), tag('the Calculation block lists "Is it safe?: ' + n + '"'));
        await he('today with blunder checks'); await scroll('today');
        if (full) await shot(page, `today-calc-block-${sfx}`);
        const cost = await page.evaluate(() => { const t0 = performance.now(); for (let i = 0; i < 50; i++) __ct.dueItems('bc').filter(d => __ct.S.byId[d.gameId]).length; return (performance.now() - t0) / 50; });
        row.bcDueMs = Math.round(cost * 100) / 100;
        check(cost < 5, tag(`counting due blunder checks on Today is cheap (${cost} ms)`));
        const blk = await page.$('[data-blk="calc"]');
        if (blk) { await blk.click(); await sleep(1500); check(await waitFor(page, () => /bcdrill/.test(location.hash) && !!document.body.dataset.bc, 8000), tag('starting the Calculation block opens drill A with the due items')); }
        else failures.push(tag('no Calculation block on Today'));
        /* with nothing due: the lesson row first (once), then one new drill A session a day, in that order */
        await page.evaluate(() => { const t = __ct.addDays(__ct.localDate(), 5); for (const d of Object.values(__ct.S.deck)) if (d.kind === 'bc') d.due = t; delete __ct.S.deck['l-bcheck']; __ct.daily().bcNew = false; });
        await go(page, 'train', 600); await go(page, 'today', 1800);
        const t2 = await text(page);
        if (full) check(/Lesson: The blunder check/.test(t2) && /Is it safe\?: \d+ new/.test(t2) && !/Is it safe\?: \d+\s/.test(t2.replace(/Is it safe\?: \d+ new/, '')), tag('the Calculation block shows the lesson row and the new drill A row'));
        const order = await page.evaluate(() => (__ct.lastPlan.blocks.find(b => b.id === 'calc') || { entries: [] }).entries.map(e => e.id).join(','));
        check(order === 'calc,bc,bclesson,bcnew,thrlesson,thr,thrnew,swaplesson,swap,swapnew,calcnew', tag('the Calculation block order: ' + order)); // His threats after drill A's new row (docs/specs/2026-12-18-his-threats.md)
        await he('today lesson and new rows'); await scroll('today 2');
        if (full) await shot(page, `today-calc-block2-${sfx}`);
        await (await page.$('[data-blk="calc"]')).click(); await sleep(1200);
        check(await page.evaluate(() => location.hash === '#lesson-bcheck'), tag('starting the block opens the lesson first'));
        await page.evaluate(() => { __ct.S.deck['l-bcheck'] = { id: 'l-bcheck', kind: 'lesson', lesson: 'bcheck', due: __ct.addDays(__ct.localDate(), 3), step: 1, reps: 1, lapses: 0 }; });
        await go(page, 'train', 600); await go(page, 'today', 1800);
        await (await page.$('[data-blk="calc"]')).click(); await sleep(1500);
        check(await waitFor(page, () => /bcdrill-new/.test(location.hash) && !!document.body.dataset.bc, 8000), tag('then it opens a new drill A session'));
        check(await page.evaluate(() => !!__ct.daily().bcNew), tag('the new session is counted for today'));
        await go(page, 'train', 600); await go(page, 'today', 1800);
        check(!/new/.test((await text(page)).match(/Is it safe\?: [^\n]*/g)?.join(' ') || ''), tag('after that session the new row is gone for today'));
      }
      if (lang === 'he') check(await page.evaluate(() => document.documentElement.dir === 'rtl' || document.documentElement.classList.contains('rtl')), tag('Hebrew is right to left'));
      check(errs.list.length === 0, tag('console errors: ' + [...new Set(errs.list)].slice(0, 4).join(' | ')));
      row.seconds = Math.round((Date.now() - t0) / 1000);
    } catch (e) { failures.push(tag('crashed: ' + e.message.split('\n').slice(0, 3).join(' / '))); try { await shot(page, `calc-crash-${name}`); } catch (e2) { /* none */ } }
    await close();
    rows.push(row);
  }
  const uniq = [...new Set(englishLeft)];
  check(uniq.length === 0, `English left in the Hebrew sweep (${uniq.length}): ` + uniq.slice(0, 12).join(' || '));
  console.table(rows);
  for (const f of failures) console.log('FAIL ' + f);
  if (!failures.length) console.log('calc: all checks passed');
  return failures.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await calc({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
