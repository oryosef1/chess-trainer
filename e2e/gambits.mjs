// The two gambits to try (docs/specs/2026-12-24-gambits.md) on a backup (CT_BACKUP, memory mode), phone and computer, English and Hebrew: the
// quiet place on the Openings page, nothing added before one is started, the Evans started there, its first line learned, a review where the
// move of the other opening is played (not a miss) in both directions, put away, and started again with the progress kept.
//   CT_BACKUP=... CT_E2E=gambits node e2e/run.mjs   (CT_ONLY=phone-en picks devices; CT_SHOTS=<dir> saves the screens)
import { existsSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { launch, openApp, loadBackup, errors, visibleEnglish, opponentNames } from './helpers.mjs';

const DEVICES = [['phone-en', true, 'en'], ['phone-he', true, 'he'], ['wide-en', false, 'en'], ['wide-he', false, 'he']];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const posOf = fen => fen.split(' ').slice(0, 3).join(' ');

export async function gambits({ url, browser }) {
  let fails = 0;
  const check = (name, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !extra ? '' : '  <= ' + String(extra).replace(/\n/g, ' | ').slice(0, 400)}`); };
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('gambits: CT_BACKUP is not set'); return 1; }
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null, shots = process.env.CT_SHOTS;
  for (const [dev, phone, lang] of DEVICES) {
    if (only && !only.includes(dev)) continue;
    const en = lang === 'en', { page, close } = await launch({ phone, wide: !phone, lang, baseURL: url, browser }), errs = errors(page), ign = [...opponentNames(), 'chess.com', 'lichess'];
    const go = async (h, ms = 900) => { await page.evaluate(() => { location.hash = 'today'; }); await sleep(350); await page.evaluate(x => { location.hash = x; }, h); await sleep(ms); await page.evaluate(() => window.scrollTo(0, 0)); };
    const tap = async sel => { await page.waitForSelector(sel, { timeout: 8000 }); await page.evaluate(q => document.querySelector(q)?.scrollIntoView({ block: 'center' }), sel); await sleep(150); if (phone) await page.tap(sel); else await page.click(sel); };
    const snap = async (name, fullPage = true) => { if (shots) await page.screenshot({ path: `${shots}/gambits-${dev}-${name}.png`, fullPage }); };
    const noEnglish = async (what, root = '#view') => { if (en) return; const left = (await visibleEnglish(page, ign, root)).filter(x => !/^[\w-]+$/.test(x)); check(`${dev} ${what}: no English left`, !left.length, JSON.stringify(left.slice(0, 6))); };
    const sideways = () => page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
    const mains = () => page.$$eval('#view .t2main', a => a.length);
    const state = () => page.evaluate(() => { const c = window.__ct; return { off: { evans: c.TREES.evans.off, vienna: c.TREES.vienna.off }, meta: c.S.meta.gambits || null, due: c.allDueN(), plan: c.planTrees().map(t => t.key).join(), cards: JSON.stringify(c.S.cards.evans || {}), white: JSON.stringify(c.S.cards.white || {}) }; });
    // the cards of one tree at a position
    const cardsAt = (key, pos) => page.evaluate(([key, pos]) => { const c = window.__ct, T = c.TREES[key], reg = c.regOf(T); return (reg.byPos.get(pos) || []).map(id => ({ id, san: reg.cards.get(id).san })); }, [key, pos]);
    const playSan = async (fen, san) => { const m = new Chess(fen).move(san); await page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [m.from, m.to]); };
    const board = () => page.evaluate(() => { const tb = window.__tb; return { on: !!tb && tb.inputOn, fen: tb ? tb.fen() : '', msg: document.querySelector('#msg')?.textContent || '', warn: !!document.querySelector('#msg.warn') }; });
    // every card of one tree is due today, the others tomorrow
    const dueOnly = key => page.evaluate(key => { const c = window.__ct, today = c.nowCtx().today, y = c.CD.addDays(today, -1), t = c.CD.addDays(today, 1); for (const T of c.allTrees().filter(x => !x.prep)) for (const k of Object.values(c.cardsOf(T))) { k.due = T.key === key ? y : t; delete k.at; } }, key);
    try {
      await openApp(page, 'today'); await loadBackup(page, backup); errs.clear();
      await go('today'); const s0 = await state(), today0 = await page.$eval('#view', v => v.innerText);
      check(`${dev} neither gambit is on to begin with`, s0.off.evans && s0.off.vienna && !s0.meta, JSON.stringify([s0.off, s0.meta]));

      // 1. the quiet place on Openings
      await go('openings'); await snap('openings');
      const rows = await page.$$eval('#opgambits a[data-gambit]', a => a.map(x => [x.dataset.gambit, x.innerText.replace(/\n/g, ' ')]));
      check(`${dev} Openings lists the one gambit to try that keeps 2.Nf3`, rows.map(r => r[0]).join() === 'evans' && (!en || /Evans/.test(rows[0][1])), JSON.stringify(rows));
      check(`${dev} they are no rows of his openings, and add no main button`, !(await page.$('#oprows a[data-tree="evans"], #oprows a[data-tree="vienna"]')) && (await mains()) <= 1 && !(await sideways()));
      await noEnglish('Openings with the gambits');

      // 2. looking adds nothing
      await tap('#opgambits a[data-gambit="evans"]'); await page.waitForSelector('#gstart'); await sleep(400); await snap('start');
      check(`${dev} the start page has one button`, (await mains()) === 1 && !(await sideways()));
      await noEnglish('the start page');
      await go('today'); const s1 = await state();
      check(`${dev} looking added nothing to the plan or Today`, s1.plan === s0.plan && s1.due === s0.due && s1.white === s0.white && (await page.$eval('#view', v => v.innerText)) === today0);

      // 3. start the Evans, learn its first line
      await go('evans'); await tap('#gstart'); await sleep(700);
      const s2 = await state();
      check(`${dev} only the Evans is started`, !s2.off.evans && s2.off.vienna && s2.meta.evans.on && !s2.meta.vienna && s2.plan.split(',').includes('evans'), JSON.stringify([s2.off, s2.meta, s2.plan]));
      await snap('page'); await noEnglish('the Evans page'); check(`${dev} the Evans page: no sideways scroll`, !(await sideways()));
      check(`${dev} it offers the first line`, !!(await page.$('#learn')), await page.$eval('#view', v => v.innerText));
      await tap('#learn'); await sleep(800); await snap('learn', false);
      let learnShot = false, otherInLearn = false;
      for (let i = 0; i < 200; i++) {
        if (await page.$('#nx')) { const done = await page.evaluate(() => Object.keys(window.__ct.S.cards.evans || {}).length); if (done) break; }
        if (await page.$('#qopts')) { for (const b of await page.$$('#qopts button')) { if (await page.$('#qnext')) break; await b.click().catch(() => {}); await sleep(150); } if (await page.$('#qnext')) await page.click('#qnext'); await sleep(300); continue; }
        if (await page.$('#pq')) { await page.click('#pq'); await sleep(300); continue; }
        if (await page.$('#go2')) { await page.click('#go2'); await sleep(300); continue; }
        const b = await board();
        if (b.on) {
          // (the first moves are White's own: the Evans has no card there, they are the ones he knows)
          const own = await cardsAt('evans', posOf(b.fen)), cs = own.length ? own : await cardsAt('white', posOf(b.fen));
          if (cs.length) {
            // at the fork, the move of the White lines: told apart, and he moves again
            const white = await cardsAt('white', posOf(b.fen));
            if (cs[0].san === 'b4' && !otherInLearn && white.some(x => x.san === 'O-O')) {
              otherInLearn = true; await playSan(b.fen, 'O-O'); await sleep(900);
              const after = await board();
              check(`${dev} learning: castling there is named as his other opening, and it is still his move`, after.warn && after.on && posOf(after.fen) === posOf(b.fen), JSON.stringify(after));
              if (!learnShot) { learnShot = true; await snap('learn-other', false); await noEnglish('the other-opening message'); }
              continue;
            }
            await playSan(b.fen, cs[0].san); await sleep(500); continue;
          }
        }
        await sleep(300);
      }
      const s3 = await state(), n3 = Object.keys(JSON.parse(s3.cards)).length;
      check(`${dev} the first line was learned as Evans cards`, n3 >= 1, s3.cards);
      check(`${dev} the move of the other opening was tried while learning`, otherInLearn);
      check(`${dev} White's cards are untouched`, s3.white === s0.white);

      // 4. a review: castle at the fork (not a miss), then the Evans move
      await dueOnly('evans'); await go('evans'); await tap('#rev'); await sleep(900);
      let seen = false, asked = 0;
      for (let i = 0; i < 60 && asked < 8; i++) {
        if (await page.$('#nx')) { await page.click('#nx'); await sleep(500); continue; }
        const b = await board(); if (!b.on) { if (!(await page.$('#msg'))) break; await sleep(300); continue; }
        const cs = await cardsAt('evans', posOf(b.fen)); if (!cs.length) break;
        if (cs[0].san === 'b4' && !seen) {
          seen = true;
          check(`${dev} review: the opening that is asked is on the screen before he moves`, en ? /Evans Gambit/.test(await page.$eval('#view', v => v.innerText)) : /אוונס/.test(await page.$eval('#view', v => v.innerText)));
          const before = await page.evaluate(() => JSON.stringify(window.__ct.S.cards.evans));
          await playSan(b.fen, 'O-O'); await sleep(900);
          const after = await board();
          check(`${dev} review: castling is not a miss, and it is still his move`, after.warn && after.on && posOf(after.fen) === posOf(b.fen) && before === await page.evaluate(() => JSON.stringify(window.__ct.S.cards.evans)), JSON.stringify(after));
          await snap('review-other', false); await noEnglish('the review');
        }
        await playSan(b.fen, cs[0].san); asked++; await sleep(900);
      }
      check(`${dev} review: the fork was asked`, seen);
      const s4 = await state();
      check(`${dev} review: no lapse was counted`, Object.values(JSON.parse(s4.cards)).every(c => !c.lapses), s4.cards);

      // 5. put it away: out of the plan, progress kept
      await go('evans'); await tap('#opmore > summary'); await sleep(300); await tap('#gaway'); await sleep(900);
      const s5 = await state();
      check(`${dev} put away: out of the plan, the cards stay`, s5.off.evans && !s5.meta.evans.on && !s5.plan.split(',').includes('evans') && s5.cards === s4.cards, JSON.stringify([s5.off, s5.meta, s5.plan]));
      await go('openings'); await snap('openings-away');
      check(`${dev} it is back among the gambits to try`, !!(await page.$('#opgambits a[data-gambit="evans"]')) && !(await page.$('#oprows a[data-tree="evans"]')));
      await tap('#opgambits a[data-gambit="evans"]'); await page.waitForSelector('#gstart'); await sleep(400); await snap('start-again');
      await noEnglish('the start page again');
      await tap('#gstart'); await sleep(700);
      const s6 = await state();
      check(`${dev} started again with its progress`, !s6.off.evans && s6.meta.evans.on && s6.cards === s4.cards && s6.off.vienna, JSON.stringify([s6.off, s6.meta]));
      await go('openings'); await snap('openings-on');
      check(`${dev} started: it is a row of his openings`, !!(await page.$('#oprows a[data-tree="evans"]')) && !(await page.$('#opgambits a[data-gambit="evans"]')));
      await noEnglish('Openings with the Evans on');

      // 6. the Vienna: not offered in the list, its own page starts it (then it is listed), and the Evans stays as it is
      await go('vienna', 400); await page.waitForSelector('#gstart'); await sleep(400); await snap('vienna-start'); await noEnglish('the Vienna start page');
      await tap('#gstart'); await sleep(700);
      const s7 = await state();
      check(`${dev} the Vienna starts by itself`, !s7.off.vienna && !s7.off.evans && s7.cards === s4.cards && s7.meta.vienna.on, JSON.stringify([s7.off, s7.meta]));
      await snap('vienna-page'); await noEnglish('the Vienna page'); check(`${dev} the Vienna page: no sideways scroll`, !(await sideways()));
      await go('viennaline-vi-trunk', 1200); await snap('vienna-line'); await noEnglish('a Vienna line page'); check(`${dev} the line page: no sideways scroll`, !(await sideways()));
      await go('evansline-ev-ba5', 1200); await snap('evans-line'); await noEnglish('an Evans line page');
      check(`${dev} no errors`, !errs.list.length, errs.list.join(' | '));
    } catch (e) {
      check(`${dev} ran to its end`, false, e.stack || e.message); await snap('broke', false);
    } finally { await close(); }
  }
  console.log(fails ? `gambits: ${fails} FAILED` : 'gambits: all passed');
  return fails ? 1 : 0;
}
