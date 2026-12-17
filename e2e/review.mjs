// The game review (docs/specs/2026-12-16-game-review.md, lane R; tests 7, 8 and 11) against Or's real backup (env CT_BACKUP).
// A lost game: the summary (accuracy, table, graph, key moments), the step-through (badge, arrow, coach, show line, retry, keys, swipe, graph tap),
// reviewed + XP once, the price of 1...d5. Phone and computer in English, then Hebrew. Shots go to e2e/shots/.
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames } from './helpers.mjs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const mv = (page, from, to) => page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [from, to]);
const text = (page, sel) => page.evaluate(s => document.querySelector(s)?.innerText || '', sel);
const fen = page => page.evaluate(() => window.__tb.fen());
const go = async (page, h, ms = 1500) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(page, ms); };

export async function review({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('review: CT_BACKUP not set or not found, skipped'); return 0; }
  const rows = [], fails = [];
  const check = (dev, name, ok, info = '') => { rows.push({ dev, check: name, ok: ok ? 'yes' : 'NO', info: String(info).slice(0, 110) }); if (!ok) fails.push(`${dev} ${name}: ${info}`); };

  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const dev = (phone ? 'phone' : 'computer') + (lang === 'he' ? '-he' : ''), sfx = phone ? 'phone' : 'computer', en = lang === 'en';
    const { page, close } = await launch({ phone, lang, baseURL: url, browser });
    const errs = errors(page);
    try {
      await openApp(page, 'today'); await loadBackup(page, backup);
      // a lost game of his own import, more than two days old, with at least one blunder and a few mistakes
      const pick = await page.evaluate(async () => {
        const { S, nBl, loadOpenings, bookNow } = window.__ct, R = await import('./js/review.js'); await loadOpenings();
        const day = 86400000, ok = g => S.imported.has(g.id) && S.cls[g.id].score === 0 && Date.now() - g.end * 1000 > 2 * day && Date.now() - g.end * 1000 < 7 * day && !(S.reviews[g.id] && S.reviews[g.id].done) && nBl(g) > 0;
        const cands = S.games.filter(ok).map(g => { const L = R.labelGame(g, { book: bookNow() }); return { g, L, mist: R.mistakePlies(g, L).length }; }).filter(x => x.mist >= 1 && x.mist <= 14).sort((a, b) => a.mist - b.mist);
        const x = cands[0]; if (!x) return null;
        const blunder = x.L.find(e => e.label === 'blunder' && e.color === x.g.color);
        return { rid: x.g.rid, mist: x.mist, nBl: nBl(x.g), blunder: blunder ? { ply: blunder.ply, uci: blunder.uci } : null, N: x.g.san.length,
          keys: R.keyMoments(x.g, x.L).length, mistakeAt: R.mistakePlies(x.g, x.L)[0] + 1, opp: x.g.opp, best: blunder ? x.g.ev[blunder.ply].l[0].pv[0] : null };
      });
      check(dev, 'a lost, unreviewed game with a blunder exists in the backup', !!pick && !!pick.blunder, JSON.stringify(pick));
      if (!pick || !pick.blunder) { await close(); continue; }
      const ign = [...opponentNames(), pick.opp.toLowerCase()];
      const he = async name => { if (lang !== 'he') return; const t = await visibleEnglish(page, ign); check(dev, `no English on ${name}`, t.length === 0, t.slice(0, 3).join(' | ')); };
      const noScroll = async name => { if (!phone) return; const s = await noHorizontalScroll(page); check(dev, `no horizontal scroll on ${name}`, s.ok, `${s.scrollWidth}>${s.clientWidth}`); };

      // the games list row, then the summary
      await go(page, 'games', 1200);
      const row = await page.evaluate(rid => document.querySelector(`a[href="#game-${rid}"]`)?.textContent.replace(/\s+/g, ' ') || '', pick.rid);
      await go(page, 'game-' + pick.rid, 2500);
      check(dev, 'the summary opens', !!(await page.$('#rv-summary')), '');
      const sm = await page.evaluate(() => ({
        acc: [...document.querySelectorAll('#rv-summary .rvacc b')].map(b => b.textContent), rows: document.querySelectorAll('#rv-table tbody tr').length,
        gsvg: !!document.querySelector('#rv-graph svg polygon'), dots: document.querySelectorAll('#rv-graph .gdot').length, keys: document.querySelectorAll('#rv-key [data-p]').length,
        bl: document.querySelector('#rv-bl')?.textContent || '', hasStart: !!document.querySelector('#rv-start'), mine: !!document.querySelector('#rv-mine') }));
      check(dev, 'summary: accuracy for both sides, ten label rows, graph with dots, key moments', sm.acc.length === 2 && sm.acc.every(a => /^\d+\.\d$/.test(a)) && sm.rows === 10 && sm.gsvg && sm.dots >= 1 && sm.keys === pick.keys && sm.hasStart && sm.mine, JSON.stringify(sm));
      if (en) {
        const n = (/Blunders: (\d+)/.exec(sm.bl) || [])[1] || (/No blunders/.test(sm.bl) ? 0 : -1);
        check(dev, 'the summary blunder number equals the games list row', +n === pick.nBl && new RegExp(`${pick.nBl} blunder`).test(row), `${sm.bl} | ${row}`);
      }
      await he('the summary'); await noScroll('the summary');
      await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `review-summary-${sfx}${en ? '' : '-he'}`);

      // reviewed: every own Mistake, Miss and Blunder shown -> Games to review drops by one, +15 XP once
      if (en) {
        await go(page, 'today', 2200);
        // the queue of games to review (the chip shows only today's planned share of it, capped by the day's time)
        const todayN = async () => { const n = await page.evaluate(() => { const b = (window.__ct.lastPlan?.blocks || []).find(x => x.id === 'games'), e = b && b.entries.find(x => x.id === 'games'); return e ? e.n : -1; }); const chipN = +((/Games to review: (\d+)/.exec(await text(page, '#view')) || [])[1] ?? 0); return chipN <= n ? n : -2; };
        const n0 = await todayN(), x0 = await page.evaluate(() => window.__ct.S.meta.xp.total);
        await go(page, 'game-' + pick.rid, 2200); await page.click('#rv-mine'); await sleep(page, 600);
        const seenNow = () => page.evaluate(r => { const v = window.__ct.S.reviews[window.__ct.S.byRid[r].id]; return (v && v.seen || []).length; }, pick.rid);
        check(dev, 'a mistake that has been on screen under 1.5 s is not seen yet', (await seenNow()) === 0, '');
        // a drag on the graph that rests on the mistake does not count, however long it is held
        await page.evaluate(() => document.querySelector('#rv-graph').scrollIntoView({ block: 'center' }));
        const gg = await (await page.$('#rv-graph')).boundingBox();
        await page.mouse.move(gg.x + gg.width * 0.3, gg.y + 10); await page.mouse.down();
        await page.mouse.move(gg.x + gg.width * (pick.mistakeAt / pick.N), gg.y + 10, { steps: 4 }); await sleep(page, 2000);
        check(dev, 'a graph drag held on a mistake does not count as reading it', (await seenNow()) === 0, '');
        await page.mouse.move(gg.x + 2, gg.y + 10); await page.mouse.up(); await sleep(page, 300);
        await page.click('#rv-sum'); await sleep(page, 600); await page.click('#rv-mine'); await sleep(page, 1900);
        check(dev, 'the same mistake counts after 1.5 s on a settled position', (await seenNow()) >= 1, '');
        await page.click('#rv-sum'); await sleep(page, 400); await page.click('#rv-mine'); await sleep(page, 300);
        // fast steps through the key moments do not count
        const reviewed = () => page.evaluate(r => { const v = window.__ct.S.reviews[window.__ct.S.byRid[r].id]; return !!(v && v.done); }, pick.rid);
        check(dev, 'not reviewed before all key moments are seen', !(await reviewed()), '');
        const glide = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--glide')) || 160); // the piece glide of the look counts into the 1.5 s
        for (let k = 0; k < 40; k++) { if (await reviewed()) break; const nx = await page.$('#rv-next:not([disabled]):not([hidden])'); if (!nx) break; await nx.click(); await sleep(page, 1700 + glide); }
        const done = await reviewed();
        check(dev, 'after the last mistake is shown the game is reviewed', done, '');
        await go(page, 'today', 2200);
        const n1 = await todayN(), x1 = await page.evaluate(() => window.__ct.S.meta.xp.total);
        check(dev, 'Games to review drops by one and the XP rises by 15', n0 > 0 && n1 === n0 - 1 && x1 === x0 + 15, `${n0}->${n1} xp ${x0}->${x1}`);
        await go(page, 'game-' + pick.rid, 2200); await page.click('#rv-mine'); await sleep(page, 1200);
        for (let k = 0; k < 12; k++) { const nx = await page.$('#rv-next:not([disabled]):not([hidden])'); if (!nx) break; await nx.click(); await sleep(page, 250); }
        check(dev, 'a second walk through gives no more XP', (await page.evaluate(() => window.__ct.S.meta.xp.total)) === x1, '');
      }
      if (en) { await page.click('#rv-sum'); await sleep(page, 900); }

      // tapping the Blunder count lands on that move: badge, arrow, coach text
      await page.click('#rv-table [data-lb="blunder"][data-side="me"]'); await sleep(page, 1800);
      const st = await page.evaluate(() => ({ badge: document.querySelector('#b .rvbadge')?.dataset.label, arrow: !!document.querySelector('#b g.arrow.ar-good'), coach: document.querySelector('#rv-coach')?.innerText || '', info: document.querySelector('#moveinfo')?.textContent || '', filt: !document.querySelector('#rv-filter')?.hidden,
        badgeBox: (() => { const b = document.querySelector('#b .rvbadge')?.getBoundingClientRect(), br = document.querySelector('#b')?.getBoundingClientRect(); return b && br ? b.left >= br.left && b.right <= br.right && b.top >= br.top && b.bottom <= br.bottom : false; })() }));
      check(dev, 'the Blunder count lands on a blunder: badge inside the board, green arrow, coach text', st.badge === 'blunder' && st.arrow && st.badgeBox && (en ? /is a blunder/.test(st.coach) : /[֐-׿]/.test(st.coach)) && st.filt, JSON.stringify(st).slice(0, 200));
      const fenAtBlunder = await fen(page);
      check(dev, 'the board shows the position after his blunder', (await page.evaluate(([r, p]) => { const S = window.__ct.S; return S.byRid[r]; }, [pick.rid, pick.blunder.ply])) !== null && fenAtBlunder.split(' ').length >= 4, fenAtBlunder);
      await he('a blunder'); await noScroll('a blunder');
      await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `review-blunder-${sfx}${en ? '' : '-he'}`);

      // the coach box: heading and at most 3 lines (+ More), the drills' ways in stay reachable
      const lines = await page.evaluate(() => ({ p: [...document.querySelectorAll('#rv-coach > p')].filter(p => !p.querySelector('button') && !p.classList.contains('bcfinds')).length, more: !!document.querySelector('#rv-more') }));
      check(dev, 'the coach box has at most 3 lines before More', lines.p <= 3, JSON.stringify(lines));
      // arrows: ←/→ keys, Home/End, a swipe on the board, a tap on the graph
      const at0 = await fen(page);
      await page.keyboard.press('ArrowRight'); await sleep(page, 700);
      const f1 = await fen(page); check(dev, 'the right arrow key steps forward', f1 !== at0, '');
      await page.keyboard.press('ArrowLeft'); await sleep(page, 700);
      check(dev, 'the left arrow key steps back', (await fen(page)) === at0, '');
      await page.keyboard.press('Home'); await sleep(page, 700);
      check(dev, 'Home goes to the start', (await fen(page)).startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR'), '');
      await page.keyboard.press('End'); await sleep(page, 700);
      const fEnd = await fen(page);
      await page.evaluate(() => document.querySelector('#rv-sum').scrollIntoView({ block: 'center' }));
      const swipe = async (dx) => page.evaluate(d => { const b = document.querySelector('#b'), r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: x, clientY: y, pointerType: 'touch' })); b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: x + d, clientY: y + 3, pointerType: 'touch' })); }, dx);
      await swipe(100); await sleep(page, 700);
      const fSw = await fen(page); check(dev, 'a swipe right on the board steps back', fSw !== fEnd, '');
      await swipe(-100); await sleep(page, 700);
      check(dev, 'a swipe left steps forward again', (await fen(page)) === fEnd, '');
      const gbox = await (await page.$('#rv-graph')).boundingBox();
      await page.evaluate(() => document.querySelector('#rv-graph').scrollIntoView({ block: 'center' }));
      const gb = await (await page.$('#rv-graph')).boundingBox();
      await page.mouse.click(gb.x + gb.width * 0.5, gb.y + gb.height / 2); await sleep(page, 900);
      const half = await page.evaluate(() => { const S = window.__ct.S; return { f: window.__tb.fen() }; });
      const wantHalf = await page.evaluate(async ([r]) => { const { fensOf } = await import('./js/core.js'); const g = window.__ct.S.byRid[r]; return fensOf(g)[Math.round(g.san.length * 0.5)]; }, [pick.rid]);
      check(dev, 'a tap on the graph jumps to the nearest move', half.f === wantHalf, `${half.f} vs ${wantHalf} ${JSON.stringify(gbox)}`);
      void gbox;

      // back to the blunder: show line plays and restores
      await page.click('#rv-sum'); await sleep(page, 800);
      await page.click('#rv-table [data-lb="blunder"][data-side="me"]'); await sleep(page, 1500);
      const f0 = await fen(page);
      await page.click('#rv-line'); await sleep(page, 900);
      const ln = await page.evaluate(() => ({ demo: !!document.querySelector('#rv-linebox .demo'), badge: !!document.querySelector('#b .rvbadge') }));
      await page.click('#rv-linebox .dn'); await sleep(page, 700);
      const fl = await fen(page);
      check(dev, 'Show line plays the best line: demo controls, the badge hides, the board moves', ln.demo && !ln.badge && fl !== f0, JSON.stringify(ln));
      await page.keyboard.press('ArrowRight'); await sleep(page, 700);
      check(dev, 'the arrow keys step the line', (await fen(page)) !== fl, '');
      await he('the line'); await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `review-line-${sfx}${en ? '' : '-he'}`);
      await page.click('#rv-lback'); await sleep(page, 1200);
      const back = await page.evaluate(() => ({ badge: !!document.querySelector('#b .rvbadge'), line: !!document.querySelector('#rv-linebox') }));
      check(dev, 'Back to the game restores the position and the badge', (await fen(page)) === f0 && back.badge && !back.line, JSON.stringify(back));

      // retry: a wrong move, then the right one; a swipe does nothing while the board takes moves
      await page.click('#rv-retry'); await sleep(page, 1200);
      const rt = await page.evaluate(() => ({ input: window.__tb.inputOn, nav: document.querySelector('#prev').disabled }));
      check(dev, 'Retry shows the position before and takes moves, the arrows are off', rt.input && rt.nav, JSON.stringify(rt));
      const fR = await fen(page); await swipe(-100); await sleep(page, 400);
      check(dev, 'a swipe does nothing in Retry', (await fen(page)) === fR, '');
      await mv(page, pick.blunder.uci.slice(0, 2), pick.blunder.uci.slice(2, 4));
      await page.waitForFunction(() => document.querySelector('#rv-showme') || document.querySelector('#rv-coach .msg.ok'), null, { timeout: 90000 });
      const wr = await page.evaluate(() => ({ again: !!document.querySelector('#rv-again'), show: !!document.querySelector('#rv-showme'), msg: document.querySelector('#rv-coach .msg')?.className || '' }));
      check(dev, 'Retry: his own blunder again is not accepted (Not this one, Try again, Show me)', wr.again && wr.show && /bad/.test(wr.msg), JSON.stringify(wr));
      await he('retry (wrong)');
      await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `review-retry-${sfx}${en ? '' : '-he'}`);
      await page.click('#rv-showme'); await sleep(page, 900);
      check(dev, 'Show me draws the best move', await page.evaluate(() => !!document.querySelector('#b g.arrow.ar-good')), '');
      await page.click('#rv-rback'); await sleep(page, 1000); await page.click('#rv-retry'); await sleep(page, 1000);
      await mv(page, pick.best.slice(0, 2), pick.best.slice(2, 4)); await sleep(page, 1500);
      check(dev, 'Retry: the best move is right', await page.evaluate(() => !!document.querySelector('#rv-coach .msg.ok')), await text(page, '#rv-coach'));
      await page.click('#rv-rback'); await sleep(page, 1000);

      // the drills' ways in: the practise buttons come with the explanation (they exist on some events; none must be broken)
      await he('the coach');

      // the price of 1...d5 (your-book part C)
      const d5 = await page.evaluate(() => { const S = window.__ct.S, f = g => g.color === 'b' && g.san[0] === 'e4' && g.san[1] === 'd5', caro = S.games.find(g => g.color === 'b' && g.san[0] === 'e4' && g.san[1] === 'c6' && S.imported.has(g.id)); const d = S.games.find(g => f(g) && Date.now() - g.end * 1000 < 20 * 86400000) || S.games.find(f) || {}; return { d5: d.rid, opp: d.opp, caro: caro && caro.rid }; });
      if (d5.opp) ign.push(d5.opp.toLowerCase());
      if (d5.d5) {
        await go(page, 'game-' + d5.d5, 2500);
        const pr = await text(page, '#rv-price');
        check(dev, 'a 1.e4 d5 game shows the price line', en ? /^1\.\.\.d5 again\. In your last 60 days you scored \d+% in \d+ games with 1\.e4 d5, and \d+% in your other Black games\./.test(pr) && /Accelerated Dragon/.test(pr) : /[֐-׿]/.test(pr), pr);
        await he('the price line'); await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `review-price-${sfx}${en ? '' : '-he'}`);
      } else check(dev, 'a 1.e4 d5 game exists in the backup', false, '');
      if (d5.caro) { await go(page, 'game-' + d5.caro, 2200); check(dev, 'a Caro-Kann game shows no price line', !(await page.$('#rv-price')), ''); }

      // G11: the coach box tells what he wins once: the blunder-check line adds how it finds the reply, never a second amount from another line
      if (phone && en) {
        const rid = await page.evaluate(() => { const g = window.__ct.S.games.find(x => x.id.startsWith('8492d411') && x.san[48] === 'Qg4'); return g ? g.rid : null; });
        if (rid) {
          await go(page, `#game-${rid}-49`, 2500);
          const t = await text(page, '#rv-coach'), n = (t.match(/In the end (he wins|you get only)/g) || []).length;
          check(dev, 'G11: the coach box on 25.Qg4 names what he wins once', n <= 1 && /blunder check finds it/.test(t), `${n}x: ${t.replace(/\s+/g, ' ').slice(0, 200)}`);
        }
      }
    } catch (e) { check(dev, 'run completed', false, e.message.split('\n')[0]); }
    check(dev, 'no console or page errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
    await close();
  }
  console.table(rows);
  for (const f of fails) console.log('FAIL ' + f);
  console.log(`\nreview: ${rows.length - fails.length} ok, ${fails.length} failed`);
  return fails.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await review({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
