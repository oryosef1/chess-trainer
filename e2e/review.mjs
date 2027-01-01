// The game review (docs/specs/2026-12-16-game-review.md, lane R; tests 7, 8 and 11) against the real private backup (env CT_BACKUP).
// A lost game: the summary (the numbers folded into one line, graph, key moments with the biggest drops first and no Miss of a lost game),
// Fix my mistakes (the biggest moments as a retry first: one try or Skip, the engine's arrow only after the try, then its end: "Done" and back to the summary),
// the step-through (badge, arrow, coach, show line, retry, keys, swipe, graph tap), reviewed + XP once, the price of 1...d5, the header's date in Hebrew.
// Phone and computer in English, then Hebrew. Shots go to e2e/shots/.
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames, tapMore, barClick, openFold, openRvMore } from './helpers.mjs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const mv = (page, from, to) => page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [from, to]);
const text = (page, sel) => page.evaluate(s => document.querySelector(s)?.innerText || '', sel);
const fen = page => page.evaluate(() => window.__tb.fen());
// (a phone pins the board with its clocks over the top 575 px and the action bar over the bottom 76: a button is scrolled in between them first)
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
      // a lost game of his own import, more than two days old (no upper limit: the backup file gets older), with at least one blunder and a few mistakes
      const pick = await page.evaluate(async () => {
        const { S, nBl, loadOpenings, bookNow } = window.__ct, R = await import('./js/review.js'); await loadOpenings();
        const day = 86400000, ok = g => S.imported.has(g.id) && S.cls[g.id].score === 0 && Date.now() - g.end * 1000 > 2 * day && !(S.reviews[g.id] && S.reviews[g.id].done) && nBl(g) > 0;
        const cands = S.games.filter(ok).map(g => { const L = R.labelGame(g, { book: bookNow() }); return { g, L, mist: R.mistakePlies(g, L).length }; }).filter(x => x.mist >= 1 && x.mist <= 14 && !R.quickPlies(x.L).length).sort((a, b) => a.mist - b.mist); // (no label waiting on the quick search: it would change the labels while the checks run)
        const x = cands[0]; if (!x) return null;
        const blunder = x.L.find(e => e.label === 'blunder' && e.color === x.g.color);
        // worked out here, not by the app's helpers: a Miss is left out when his chances before his move, or before the slip he missed, were under 30
        const L = x.L, me = x.g.color, lost = e => e.label === 'miss' && Math.min(e.wb, e.ply > 0 && L[e.ply - 1].wb != null ? 100 - L[e.ply - 1].wb : 100) < 30;
        const bad = L.filter(e => e.color === me && ['mistake', 'miss', 'blunder'].includes(e.label) && !lost(e));
        const top = bad.slice().sort((a, b) => b.loss - a.loss || a.ply - b.ply), fixes = top.filter(e => x.g.ev[e.ply] && x.g.ev[e.ply].l.length).slice(0, 2).map(e => e.ply);
        return { rid: x.g.rid, mist: x.mist, nBl: nBl(x.g), blunder: blunder ? { ply: blunder.ply, uci: blunder.uci } : null, N: x.g.san.length,
          keys: R.keyMoments(x.g, x.L).length, mistakeAt: R.mistakePlies(x.g, x.L)[0] + 1, opp: x.g.opp, best: blunder ? x.g.ev[blunder.ply].l[0].pv[0] : null,
          nFix: fixes.length, top3: top.slice(0, 3).map(e => e.ply), lostPlies: L.filter(e => e.color === me && lost(e)).map(e => e.ply), fixes, firstBad: Math.min(...bad.map(e => e.ply)),
          fixUci: fixes.map(p => x.g.uci[p]), only: R.keyMovesFound(x.g, x.L) };
      });
      check(dev, 'a lost, unreviewed game with a blunder exists in the backup', !!pick && !!pick.blunder, JSON.stringify(pick));
      // the cost of the quick search of the labels (js/engine.js quickMove, its own worker): every loaded game with its stored q set aside,
      // the moves that wait on it found and searched (phone, English: once)
      if (phone && en) {
        const qc = await page.evaluate(async () => {
          const { S } = window.__ct, R = await import('./js/review.js'), E = await import('./js/engine.js'), C = await import('./js/core.js');
          let label = 0, search = 0, n = 0, failed = 0; const t0 = performance.now();
          for (const g of S.games) {
            if (!g.ev || g.ev.length !== g.san.length + 1) continue;
            const h = { ...g, ev: g.ev.map(e => (e ? { ...e, q: undefined } : e)) }, t1 = performance.now(), ps = R.quickPlies(R.labelGame(h)); label += performance.now() - t1;
            const fens = C.fensOf(h);
            for (const p of ps) { const t2 = performance.now(); try { await E.quickMove(fens[p], R.QUICK_DEPTH); n++; } catch (e) { failed++; } search += performance.now() - t2; }
          }
          const games = S.games.filter(g => g.ev && g.ev.length === g.san.length + 1).length, total = performance.now() - t0;
          return { games, n, failed, label: Math.round(label), search: Math.round(search), total: Math.round(total), per500: Math.round(total / games * 500) };
        });
        console.log('quick search cost:', JSON.stringify(qc));
        check(dev, 'the quick search of every loaded game runs on its own worker without a failure', qc.games > 100 && qc.n > 0 && qc.failed === 0, JSON.stringify(qc));
      }
      if (!pick || !pick.blunder) { await close(); continue; }
      const ign = [...opponentNames(), pick.opp.toLowerCase()];
      const he = async name => { if (lang !== 'he') return; const t = await visibleEnglish(page, ign); check(dev, `no English on ${name}`, t.length === 0, t.slice(0, 3).join(' | ')); };
      const noScroll = async name => { if (!phone) return; const s = await noHorizontalScroll(page); check(dev, `no horizontal scroll on ${name}`, s.ok, `${s.scrollWidth}>${s.clientWidth}`); };

      // the games list row, then the summary
      await go(page, 'games', 1200);
      const row = await page.evaluate(rid => document.querySelector(`a[href="#game-${rid}"]`)?.textContent.replace(/\s+/g, ' ') || '', pick.rid);
      await go(page, 'game-' + pick.rid + '-full', 2500);
      check(dev, 'the summary opens', !!(await page.$('#rv-summary')), '');
      const sm = await page.evaluate(() => ({
        acc: [...document.querySelectorAll('#rv-summary .rvacc b')].map(b => b.textContent), rows: document.querySelectorAll('#rv-table tbody tr').length,
        gsvg: !!document.querySelector('#rv-graph svg polygon'), dots: document.querySelectorAll('#rv-graph .gdot').length, keys: document.querySelectorAll('#rv-key [data-p]').length,
        bl: document.querySelector('#rv-bl')?.textContent || '', hasStart: !!document.querySelector('#rv-start.alt'), mine: !!document.querySelector('#rv-mine'),
        fix: document.querySelector('.actions #rv-fix:not(.alt)')?.textContent || '', folds: [...document.querySelectorAll('#rv-summary details > summary')].map(e => e.textContent.replace(/\s+/g, ' ').trim()),
        open: document.querySelectorAll('#rv-summary details[open]').length, chips: document.querySelectorAll('#rv-chips .rvchip').length, onlyf: document.querySelector('#rv-onlyf')?.textContent || '',
        shown: ['#rv-chips', '#rv-bl', '#rv-table', '#rv-qn', '#rv-key', '#rv-time', '.rvopen'].filter(q => document.querySelector(q)?.checkVisibility()), bar: [...document.querySelectorAll('#view > .actions button')].filter(b => b.checkVisibility()).map(b => b.classList.contains('alt') ? 'quiet' : 'main').sort().join(),
        order: [...document.querySelectorAll('#rv-key [data-p]')].map(b => +b.dataset.p), lostNote: document.querySelector('#rv-klost')?.textContent || '' }));
      check(dev, 'summary: accuracy for both sides, ten label rows, graph with dots, key moments', sm.acc.length === 2 && sm.acc.every(a => /^\d+\.\d$/.test(a)) && sm.rows === 10 && sm.gsvg && sm.dots >= 1 && sm.keys === pick.keys, JSON.stringify(sm).slice(0, 200));
      check(dev, 'a lost game: the primary button is Fix my mistakes (n), Start review is the grey one, no Your mistakes', !!sm.fix && sm.hasStart && !sm.mine && (en ? sm.fix === `Fix my mistakes (${pick.nFix})` : sm.fix.includes(`(${pick.nFix})`) && /[֐-׿]/.test(sm.fix)), `${sm.fix} (want ${pick.nFix})`);
      const onlyTxt = pick.only.of ? ` · Only moves found: ${pick.only.found} of ${pick.only.of}` : '';
      // (UI plan step 3, the full game: result, accuracy, graph, one main button and at most one quiet one; everything else is folded)
      check(dev, 'the summary has one main button and one quiet one, and everything else is folded and closed', sm.bar === 'main,quiet' && !sm.open && !sm.shown.length && sm.chips > 0 && (en ? /^Your moves\|Both players\|Key moments\|(Time\|)?About this game$/.test(sm.folds.join('|')) && (!pick.only.of || sm.onlyf === `Only moves found: ${pick.only.found} of ${pick.only.of}`) : sm.folds.length >= 4 && sm.folds.every(f => /[֐-׿]/.test(f) && !/[A-Za-z]{3}/.test(f))), `${sm.bar} | ${sm.folds.join('|')} | shown ${sm.shown} | ${sm.onlyf} | chips ${sm.chips} (only ${JSON.stringify(pick.only)})`);
      check(dev, 'key moments: the 3 biggest drops first, then the rest; no Miss of a game already lost', JSON.stringify(sm.order.slice(0, pick.top3.length)) === JSON.stringify(pick.top3) && !sm.order.some(p => pick.lostPlies.includes(p)) && sm.order.length === pick.keys && (pick.lostPlies.length ? !!sm.lostNote : !sm.lostNote),
        `${sm.order.join(',')} want ${pick.top3.join(',')} first; lost ${pick.lostPlies.join(',')}; note "${sm.lostNote}"`);
      // the header: the date is its own node, and in Hebrew it is written the Hebrew way
      const hd = await page.evaluate(() => document.querySelector('.topbar .rvdate')?.textContent.trim() || '');
      check(dev, 'the header date stands alone' + (en ? '' : ' and is Hebrew'), en ? /^[A-Z][a-z]{2} \d{1,2}$/.test(hd) : /[֐-׿]/.test(hd) && !/[A-Za-z]/.test(hd), hd);
      if (en) {
        const n = (/Blunders: (\d+)/.exec(sm.bl) || [])[1] || (/No blunders/.test(sm.bl) ? 0 : -1);
        check(dev, 'the summary counts his blunders, and the games list row says the game is to review', +n === pick.nBl && /To review$/.test(row), `${sm.bl} (want ${pick.nBl}) | ${row}`);
      }
      await he('the summary'); await noScroll('the summary');
      await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `review-summary-${sfx}${en ? '' : '-he'}`);
      const onlyShown = () => page.evaluate(() => document.querySelector('#rv-summary').innerText.split(/Only moves found|מסעים יחידים שמצאת/).length - 1);
      check(dev, 'what the numbers measure and the only moves are folded away until asked', !(await page.isVisible('#rv-qn')) && (await onlyShown()) === 0, '');
      await openFold(page, 'rv-yours'); await openFold(page, 'rv-both');
      check(dev, 'Both players opens the ten label rows of both sides', await page.evaluate(() => !!document.querySelector('#rv-both[open]') && [...document.querySelectorAll('#rv-table tbody tr')].filter(r => r.checkVisibility()).length === 10), '');
      await he('the opened numbers'); await shot(page, `review-summary-open-${sfx}${en ? '' : '-he'}`);
      // one line on what the numbers measure, under the table
      {
        const q = await page.evaluate(() => ({ shown: !!document.querySelector('#rv-qn')?.checkVisibility(), text: document.querySelector('#rv-qn')?.textContent.trim() || '' }));
        check(dev, 'the opened table says what accuracy and only moves measure', q.shown && (en ? /^Accuracy: how close your moves came to the engine's best/.test(q.text) && /clearly better than the rest \(by 10 points of winning chance or more\)/.test(q.text) : /[֐-׿]/.test(q.text) && /דיוק/.test(q.text)), JSON.stringify(q).slice(0, 110));
        check(dev, 'only moves found is shown once', (await onlyShown()) === (pick.only.of ? 1 : 0), String(await onlyShown()));
        await noScroll('the opened folds');
        await page.evaluate(() => { const el = document.querySelector('#rv-both'), top = document.querySelector('.topbar'); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - (top ? top.getBoundingClientRect().height : 0) - 12); });
        await sleep(page, 150); await shot(page, `acc-summary-${sfx}${en ? '' : '-he'}`);
      }
      const keyRow = async p => { await openFold(page, 'rv-kms'); await page.click(`#rv-key [data-p="${p}"]`); };
      // back to the summary: a row of the top bar's menu, and the bar's main button once the last key moment is behind him
      const toSummary = async () => { if (await page.$('#rv-done:not([hidden])')) await page.click('#rv-done'); else await tapMore(page, '#rv-sum'); };
      const blunderCount = async () => { await openFold(page, 'rv-both'); await page.click('#rv-table [data-lb="blunder"][data-side="me"]'); };

      // reviewed: every own Mistake, Miss and Blunder shown -> Games to review drops by one, +15 XP once
      if (en) {
        // the queue of games to review is the Games filter "Losses not reviewed" (Today no longer counts them: its own steps hold today's)
        const queueN = async () => {
          await go(page, 'games', 2200); if (await page.evaluate(() => document.querySelector('#gpanel').hidden)) await page.click('#gfind');
          await page.click('#gf [data-f="unrev"]'); await sleep(page, 600);
          for (let k = 0; k < 40 && await page.$('#gmore'); k++) { await page.click('#gmore'); await sleep(page, 120); } // (the list shows 15 at a time)
          const q = await page.evaluate(rid => ({ n: document.querySelectorAll('#glist a[href^="#game-"]').length, has: !!document.querySelector(`#glist a[href="#game-${rid}"]`) }), pick.rid);
          await page.click('#gf [data-f="all"]'); await sleep(page, 300);
          return q;
        };
        const n0 = await queueN(), x0 = await page.evaluate(() => window.__ct.S.meta.xp.total);
        await go(page, 'game-' + pick.rid + '-full', 2200); await keyRow(pick.mistakeAt - 1); await sleep(page, 600);
        const seenNow = () => page.evaluate(r => { const v = window.__ct.S.reviews[window.__ct.S.byRid[r].id]; return (v && v.seen || []).length; }, pick.rid);
        check(dev, 'a mistake that has been on screen under 1.5 s is not seen yet', (await seenNow()) === 0, '');
        // a drag on the graph that rests on the mistake does not count, however long it is held
        await openRvMore(page);
        await page.evaluate(() => { document.body.style.paddingBottom = '700px'; const r = document.querySelector('#rv-graph').getBoundingClientRect(); window.scrollBy(0, r.top - Math.round(innerHeight * 0.74)); }); // (room to scroll it clear of the pinned board with its clocks, above the action bar)
        const gg = await (await page.$('#rv-graph')).boundingBox();
        await page.mouse.move(gg.x + gg.width * 0.3, gg.y + 10); await page.mouse.down();
        await page.mouse.move(gg.x + gg.width * (pick.mistakeAt / pick.N), gg.y + 10, { steps: 4 }); await sleep(page, 2000);
        check(dev, 'a graph drag held on a mistake does not count as reading it', (await seenNow()) === 0, '');
        await page.mouse.move(gg.x + 2, gg.y + 10); await page.mouse.up(); await sleep(page, 300); await page.evaluate(() => { document.body.style.paddingBottom = ''; });
        await toSummary(); await sleep(page, 600); await keyRow(pick.mistakeAt - 1); await sleep(page, 1900);
        check(dev, 'the same mistake counts after 1.5 s on a settled position', (await seenNow()) >= 1, '');
        await toSummary(); await sleep(page, 400); await keyRow(pick.mistakeAt - 1); await sleep(page, 300);
        // fast steps through the key moments do not count
        const reviewed = () => page.evaluate(r => { const v = window.__ct.S.reviews[window.__ct.S.byRid[r].id]; return !!(v && v.done); }, pick.rid);
        check(dev, 'not reviewed before all key moments are seen', !(await reviewed()), '');
        const glide = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--glide')) || 160); // the piece glide of the look counts into the 1.5 s
        for (let k = 0; k < 40; k++) { if (await reviewed()) break; const nx = await page.$('#rv-next:not([disabled]):not([hidden])'); if (!nx) break; await nx.click(); await sleep(page, 1700 + glide); }
        const done = await reviewed();
        check(dev, 'after the last mistake is shown the game is reviewed', done, '');
        const n1 = await queueN(), x1 = await page.evaluate(() => window.__ct.S.meta.xp.total);
        check(dev, 'Games to review drops by one and the XP rises by 15', n0.has && !n1.has && n1.n === n0.n - 1 && x1 === x0 + 15, `${n0.n}->${n1.n} has ${n0.has}->${n1.has} xp ${x0}->${x1}`);
        await go(page, 'game-' + pick.rid + '-full', 2200); await keyRow(pick.mistakeAt - 1); await sleep(page, 1200);
        for (let k = 0; k < 12; k++) { const nx = await page.$('#rv-next:not([disabled]):not([hidden])'); if (!nx) break; await nx.click(); await sleep(page, 250); }
        check(dev, 'a second walk through gives no more XP', (await page.evaluate(() => window.__ct.S.meta.xp.total)) === x1, '');
      }
      if (en) { await toSummary(); await sleep(page, 900); }

      // tapping the Blunder count lands on that move: badge, arrow, coach text. (The review is opened afresh first, so what was walked
      // through before does not count: his blunder's best move is not drawn yet, e2e/retry.mjs)
      await go(page, 'today', 1200); await page.evaluate(() => { delete (window.__ct.S.folds || {})['rv-more']; }); // (More stays as he left it for the session: here it is as he first meets it)
      await go(page, 'game-' + pick.rid + '-full', 2200);
      await blunderCount(); await sleep(page, 1800);
      // the step screen: one main button and at most one quiet one in the bar; under the board the move, its label and one sentence, the rest under More
      const shut = await page.evaluate(() => ({ bar: [...document.querySelectorAll('#gameact button')].filter(b => b.checkVisibility()).map(b => b.classList.contains('alt') ? 'quiet' : 'main').sort().join(), one: document.querySelectorAll('#rv-coach > p.rvone').length, head: !!document.querySelector('#rv-coach .rvhead')?.checkVisibility(), move: document.querySelector('#moveinfo')?.textContent || '' }));
      check(dev, 'the step screen has one main button and one quiet one, one sentence on screen and the rest folded', shut.bar === 'main,quiet' && shut.one === 1 && !shut.head && !!shut.move, JSON.stringify(shut));
      await openRvMore(page);
      const st = await page.evaluate(() => ({ badge: document.querySelector('#b .rvbadge')?.dataset.label, arrow: !!document.querySelector('#b g.arrow.ar-good'), coach: document.querySelector('#rv-coach')?.innerText || '', info: document.querySelector('#moveinfo')?.textContent || '', filt: !document.querySelector('#rv-filter')?.hidden,
        badgeBox: (() => { const b = document.querySelector('#b .rvbadge')?.getBoundingClientRect(), br = document.querySelector('#b')?.getBoundingClientRect(); return b && br ? b.left >= br.left && b.right <= br.right && b.top >= br.top && b.bottom <= br.bottom : false; })() }));
      // (his blunder is a Retry moment: its best move is drawn only once he has tried it, asked for it, or stepped on past it: UX review
      // finding 7. Not on arrival; after a step on and back it is, below)
      check(dev, 'the Blunder count lands on a blunder: badge inside the board, coach text, no green arrow before he went past it', st.badge === 'blunder' && !st.arrow && st.badgeBox && (en ? /is a blunder/.test(st.coach) : /[֐-׿]/.test(st.coach)) && st.filt, JSON.stringify(st).slice(0, 200));
      const fenAtBlunder = await fen(page);
      check(dev, 'the board shows the position after his blunder', (await page.evaluate(([r, p]) => { const S = window.__ct.S; return S.byRid[r]; }, [pick.rid, pick.blunder.ply])) !== null && fenAtBlunder.split(' ').length >= 4, fenAtBlunder);
      await he('a blunder'); await noScroll('a blunder');
      await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `review-blunder-${sfx}${en ? '' : '-he'}`);

      // the sentence turns with the move: in the frame the arrow is tapped, never the last move's words beside the new board
      const turns = await page.evaluate(async () => {
        const say = () => document.querySelector('#rv-coach').textContent.replace(/\s+/g, ' ').trim(), out = [];
        for (const id of ['nextm', 'prev']) {
          const was = say(); document.querySelector('#' + id).click(); await null; const now = say(); // (await null: Hebrew is put on by a MutationObserver, before the paint)
          await new Promise(r => setTimeout(r, 900));
          out.push({ id, same: now === say(), moved: was !== now });
        }
        return out;
      });
      check(dev, 'the sentence turns in the same frame as the move', turns.every(x => x.same && x.moved), JSON.stringify(turns));

      // the coach box: one sentence (and the note of a deeper search), everything else under More
      const lines = await page.evaluate(() => ({ p: [...document.querySelectorAll('#rv-coach > p')].length, one: document.querySelectorAll('#rv-coach > p.rvone').length, more: !!document.querySelector('#rv-more') }));
      check(dev, 'the coach box has one sentence before More', lines.one === 1 && lines.p <= 2 && lines.more, JSON.stringify(lines));
      // arrows: ←/→ keys, Home/End, a swipe on the board, a tap on the graph
      const at0 = await fen(page);
      await page.keyboard.press('ArrowRight'); await sleep(page, 700);
      const f1 = await fen(page); check(dev, 'the right arrow key steps forward', f1 !== at0, '');
      await page.keyboard.press('ArrowLeft'); await sleep(page, 700);
      check(dev, 'the left arrow key steps back', (await fen(page)) === at0, '');
      check(dev, 'back on his blunder after stepping past it, its best move is drawn (green arrow)', at0 === fenAtBlunder && (await page.evaluate(() => !!document.querySelector('#b g.arrow.ar-good'))), '');
      await page.keyboard.press('Home'); await sleep(page, 700);
      check(dev, 'Home goes to the start', (await fen(page)).startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR'), '');
      await page.keyboard.press('End'); await sleep(page, 700);
      const fEnd = await fen(page);
      await page.evaluate(() => window.scrollTo(0, 0));
      const swipe = async (dx) => page.evaluate(d => { const b = document.querySelector('#b'), r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: x, clientY: y, pointerType: 'touch' })); b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: x + d, clientY: y + 3, pointerType: 'touch' })); }, dx);
      await swipe(100); await sleep(page, 700);
      const fSw = await fen(page); check(dev, 'a swipe right on the board steps back', fSw !== fEnd, '');
      await swipe(-100); await sleep(page, 700);
      check(dev, 'a swipe left steps forward again', (await fen(page)) === fEnd, '');
      const gbox = await (await page.$('#rv-graph')).boundingBox();
      await page.evaluate(() => { document.body.style.paddingBottom = '700px'; const r = document.querySelector('#rv-graph').getBoundingClientRect(); window.scrollBy(0, r.top - Math.round(innerHeight * 0.74)); }); // (room to scroll it clear of the pinned board with its clocks, above the action bar)
      const gb = await (await page.$('#rv-graph')).boundingBox();
      await page.mouse.click(gb.x + gb.width * 0.5, gb.y + gb.height / 2); await sleep(page, 900); await page.evaluate(() => { document.body.style.paddingBottom = ''; });
      const half = await page.evaluate(() => { const S = window.__ct.S; return { f: window.__tb.fen() }; });
      const wantHalf = await page.evaluate(async ([r]) => { const { fensOf } = await import('./js/core.js'); const g = window.__ct.S.byRid[r]; return fensOf(g)[Math.round(g.san.length * 0.5)]; }, [pick.rid]);
      check(dev, 'a tap on the graph jumps to the nearest move', half.f === wantHalf, `${half.f} vs ${wantHalf} ${JSON.stringify(gbox)}`);
      void gbox;

      // back to the blunder: show line plays and restores
      await toSummary(); await sleep(page, 800);
      await blunderCount(); await sleep(page, 1500);
      const f0 = await fen(page);
      await barClick(page, '#rv-line'); await sleep(page, 900);
      const ln = await page.evaluate(() => ({ demo: !!document.querySelector('#rv-linebox .demo'), badge: !!document.querySelector('#b .rvbadge') }));
      await page.click('#nextm'); await sleep(page, 700); // (the ▶ under the board steps a shown line: finding 14)
      const fl = await fen(page);
      check(dev, 'Show line plays the best line: demo controls, the badge hides, the board moves', ln.demo && !ln.badge && fl !== f0, JSON.stringify(ln));
      await page.keyboard.press('ArrowRight'); await sleep(page, 700);
      check(dev, 'the arrow keys step the line', (await fen(page)) !== fl, '');
      await he('the line'); await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `review-line-${sfx}${en ? '' : '-he'}`);
      await page.click('#rv-lback'); await sleep(page, 1200);
      const back = await page.evaluate(() => ({ badge: !!document.querySelector('#b .rvbadge'), line: !!document.querySelector('#rv-linebox') }));
      check(dev, 'Back to the game restores the position and the badge', (await fen(page)) === f0 && back.badge && !back.line, JSON.stringify(back));

      // retry: a wrong move, then the right one; a swipe does nothing while the board takes moves
      await barClick(page, '#rv-retry'); await sleep(page, 1200);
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
      await barClick(page, '#rv-rback'); await sleep(page, 1000); await barClick(page, '#rv-retry'); await sleep(page, 1000);
      await mv(page, pick.best.slice(0, 2), pick.best.slice(2, 4)); await sleep(page, 1500);
      check(dev, 'Retry: the best move is right', await page.evaluate(() => !!document.querySelector('#rv-coach .msg.ok')), await text(page, '#rv-coach'));
      await barClick(page, '#rv-rback'); await sleep(page, 1000);

      // the drills' ways in: the practise buttons come with the explanation (they exist on some events; none must be broken)
      await he('the coach');

      // Fix my mistakes (a lost game): his 1 or 2 biggest moments as a retry first, one try (or Skip), the engine's move and arrow only after the try,
      // then its end. A fresh review, so the moments the retry marks as seen can be read.
      await page.evaluate(r => { const S = window.__ct.S; delete S.reviews[S.byRid[r].id]; }, pick.rid);
      await go(page, 'games', 1000); await go(page, 'game-' + pick.rid + '-full', 2500); // (the same address again would not open it anew)
      const fensOf = async () => page.evaluate(async r => { const { fensOf: f } = await import('./js/core.js'); return f(window.__ct.S.byRid[r]); }, pick.rid);
      const FENS = await fensOf(), n = pick.fixes.length;
      await page.click('#rv-fix');
      await page.waitForFunction(() => window.__tb && window.__tb.inputOn && document.querySelector('#rv-coach .rvfixk'), null, { timeout: 15000 }).catch(() => {});
      await sleep(page, 400);
      const fa = await page.evaluate(() => ({ input: window.__tb.inputOn, fen: window.__tb.fen(), arrows: document.querySelectorAll('#b g.arrow').length, coach: document.querySelector('#rv-coach')?.innerText.replace(/\s+/g, ' ') || '',
        skip: !document.querySelector('#rv-skip').hidden, fnext: !document.querySelector('#rv-fnext').hidden, next: !document.querySelector('#rv-next').hidden, nav: document.querySelector('#prev').disabled }));
      check(dev, 'Fix my mistakes opens his biggest moment as a retry: the position before his move, the board takes a move, no arrow, Skip', n >= 1 && fa.input && fa.fen === FENS[pick.fixes[0]] && fa.arrows === 0 && fa.skip && !fa.fnext && !fa.next && fa.nav
        && (en ? new RegExp(`^Mistake 1 of ${n} Find a better move than \\S+\\. One try, then the engine shows its move\\.$`).test(fa.coach.trim()) && !/Best was/.test(fa.coach) : /[֐-׿]/.test(fa.coach)), JSON.stringify(fa).slice(0, 220));
      if (!phone) { await page.keyboard.press('Enter'); await sleep(page, 500); check(dev, 'Enter does nothing while the board waits for his move', await page.evaluate(() => window.__tb.inputOn && !document.querySelector('#rv-coach .msg')), ''); }
      await he('Fix my mistakes (the retry)'); await noScroll('Fix my mistakes'); await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `review-fix-ask-${sfx}${en ? '' : '-he'}`);
      // a move better than the game's but not good enough ("Closer"): the try is not spent and nothing is shown, so the one-try note is not said
      {
        const uci = await page.evaluate(async p => {
          const { Chess } = await import('./lib/chess.js'), { winFor } = await import('./js/core.js'), R = window.__ct.review, g = R.g, me = R.me, sign = me === 'w' ? 1 : -1;
          const old = Math.max(...[g.ev[p].l.find(l => l.pv[0] === g.uci[p]), g.ev[p + 1] && g.ev[p + 1].l[0]].filter(Boolean).map(l => winFor(l, me)));
          let cp = -1000; while (cp < 1000 && winFor({ t: 'cp', v: sign * cp }, me) < old + 10) cp += 5;
          window.__ct.retrySearch = async (f, o) => ({ l: o.only.map((u, i) => ({ t: 'cp', v: sign * (i ? cp : 1000), dp: o.depth, pv: [u] })) });
          const stored = g.ev[p].l.map(l => l.pv[0].slice(0, 4));
          return new Chess(R.fens[p]).moves({ verbose: true }).map(m => m.from + m.to).find(u => !stored.includes(u) && u !== g.uci[p].slice(0, 4));
        }, pick.fixes[0]);
        await mv(page, uci.slice(0, 2), uci.slice(2, 4));
        await page.waitForFunction(() => document.querySelector('#rv-closer') && window.__tb.inputOn, null, { timeout: 20000 }).catch(() => {});
        await sleep(page, 900);
        const cl = await page.evaluate(() => ({ coach: document.querySelector('#rv-coach')?.innerText.replace(/\s+/g, ' ').trim() || '', input: window.__tb.inputOn, skip: !document.querySelector('#rv-skip').hidden, showme: !!document.querySelector('#rv-showme') }));
        check(dev, 'Fix my mistakes, "Closer": the try is not spent, so no "One try" note; Show me stands where Skip was', cl.input && !cl.skip && cl.showme && (en ? new RegExp(`^Mistake 1 of ${n} Closer Better than \\S+, but there is a stronger move\\.$`).test(cl.coach) : /קרוב יותר/.test(cl.coach) && !/ניסיון אחד/.test(cl.coach)), JSON.stringify(cl));
        await page.evaluate(() => { delete window.__ct.retrySearch; window.scrollTo(0, 0); }); await shot(page, `review-fix-closer-${sfx}${en ? '' : '-he'}`);
      }
      // his own move again: not accepted; one try only (no Try again), the engine's move named and drawn, his try in red; the moment counts as seen
      await mv(page, pick.fixUci[0].slice(0, 2), pick.fixUci[0].slice(2, 4));
      await page.waitForFunction(() => document.querySelector('#rv-coach .msg'), null, { timeout: 90000 }).catch(() => {});
      await sleep(page, 700);
      const fw = await page.evaluate(r => { const S = window.__ct.S, v = S.reviews[S.byRid[r].id]; return { msg: document.querySelector('#rv-coach .msg')?.className || '', coach: document.querySelector('#rv-coach')?.innerText.replace(/\s+/g, ' ') || '',
        good: document.querySelectorAll('#b g.arrow.ar-good').length, bad: document.querySelectorAll('#b g.arrow.ar-bad').length, again: !!document.querySelector('#rv-again, #rv-showme'), input: window.__tb.inputOn,
        fnext: !document.querySelector('#rv-fnext').hidden, fnextT: document.querySelector('#rv-fnext').textContent, skip: !document.querySelector('#rv-skip').hidden, seen: (v && v.seen) || [] }; }, pick.rid);
      check(dev, 'his own move again: Not this one, the best move named and drawn green, his try red, no second try, Next', /bad/.test(fw.msg) && fw.good === 1 && fw.bad === 1 && !fw.again && !fw.input && fw.fnext && !fw.skip
        && (en ? /Not this one\. Best was \S+\./.test(fw.coach) && fw.fnextT === (n > 1 ? 'Next mistake' : 'Finish') : /[֐-׿]/.test(fw.coach)), JSON.stringify(fw).slice(0, 240));
      // nothing above the text reads as the verdict, and the text ends with the move of the game, quietly: no label, no loss figure
      const quiet = () => page.evaluate(() => ({ chip: document.querySelector('#moveinfo').textContent.trim(), coach: document.querySelector('#rv-coach')?.innerText.replace(/\s+/g, ' ').trim() || '',
        bad: !!document.querySelector('#rv-coach .msg.bad'), red: document.querySelectorAll('#b g.arrow.ar-bad').length, green: document.querySelectorAll('#b g.arrow.ar-good').length }));
      const q0 = await quiet();
      check(dev, 'in Fix my mistakes no move chip or label stands above the text, and no loss figure', !q0.chip && !/%|→|[Bb]lunder|[Mm]istake is|is a /.test(q0.coach) && (!en || /In the game: \S+$/.test(q0.coach)), JSON.stringify(q0));
      check(dev, 'the retried moment counts as seen', fw.seen.includes(pick.fixes[0]), JSON.stringify(fw.seen));
      await he('Fix my mistakes (the answer)'); await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `review-fix-answer-${sfx}${en ? '' : '-he'}`);
      if (!phone) { await page.waitForFunction(() => document.querySelector('#rv-fnext')?.title === 'Enter', null, { timeout: 3000 }).catch(() => {}); check(dev, 'the Next button shows its key (Enter) in its title', await page.evaluate(() => document.querySelector('#rv-fnext').title === 'Enter'), ''); await page.keyboard.press('Enter'); }
      else await page.click('#rv-fnext');
      await sleep(page, 1200);
      if (n > 1) {
        const f2 = await page.evaluate(() => ({ fen: window.__tb.fen(), coach: document.querySelector('#rv-coach')?.innerText || '', skip: !document.querySelector('#rv-skip').hidden }));
        check(dev, (phone ? 'Next' : 'Enter') + ' opens the second moment as a retry', f2.fen === FENS[pick.fixes[1]] && f2.skip && (en ? /Mistake 2 of 2/.test(f2.coach) : true), JSON.stringify(f2).slice(0, 160));
        await page.click('#rv-skip'); await sleep(page, 1500);
      }
      // after the last one: one word, one sentence, one main button (back to the summary), never a silent drop into the step view
      const endState = () => page.evaluate(() => ({ coach: document.querySelector('#rv-coach')?.innerText.replace(/\s+/g, ' ').trim() || '', done: !document.querySelector('#rv-done').hidden, input: window.__tb.inputOn, nav: document.querySelector('#prev').disabled,
        bar: [...document.querySelectorAll('#gameact button')].filter(b => b.checkVisibility()).map(b => b.id) }));
      const e1 = await endState();
      check(dev, 'after the last mistake: "Done", "That was both of them.", and one main button, back to the summary', e1.done && e1.bar.join() === 'rv-done' && !e1.input && !e1.nav
        && (en ? e1.coach === (n > 1 ? 'Done That was both of them.' : 'Done That was the only one.') : /[֐-׿]/.test(e1.coach) && !/[A-Za-z]{3}/.test(e1.coach)), JSON.stringify(e1));
      await he('Fix my mistakes (the end)'); await noScroll('Fix my mistakes, the end'); await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `review-fix-end-${sfx}${en ? '' : '-he'}`);
      await page.click('#prev'); await sleep(page, 1500);
      const st2 = await page.evaluate(r => { const S = window.__ct.S, v = S.reviews[S.byRid[r].id]; return { fen: window.__tb.fen(), input: window.__tb.inputOn, free: !!window.__tb.free, want: window.__tb.want, fix: !!document.querySelector('#rv-coach .rvfixk, #rv-fixend'),
        skip: !document.querySelector('#rv-skip').hidden, fnext: !document.querySelector('#rv-fnext').hidden, seen: (v && v.seen) || [] }; }, pick.rid);
      check(dev, 'and the arrows go on through the game from there (no retry buttons, the board takes a move for either side: not a me-only Retry board)' + (n > 1 ? '; a skipped moment is not seen' : ''), st2.fen === FENS[pick.fixes[n - 1]] && st2.input && st2.free && st2.want === 'any' && !st2.fix && !st2.skip && !st2.fnext && (n < 2 || !st2.seen.includes(pick.fixes[1])),
        JSON.stringify(st2).slice(0, 200));
      // again, every one skipped: the same end, and its button is the summary
      await go(page, 'games', 1000); await go(page, 'game-' + pick.rid + '-full', 2500);
      await page.click('#rv-fix'); await sleep(page, 1500);
      for (let k = 0; k < n; k++) { await page.click('#rv-skip'); await sleep(page, 1000); }
      await page.click('#rv-done'); await sleep(page, 1200);
      check(dev, 'skipping to the end and its button: the summary again', !!(await page.$('#rv-summary')), await text(page, '#view'));

      // fixed mistakes count: one answered right (the other shown after a "Closer" try) leaves one to fix, after coming back too; with both right
      // the main button is no longer the drill, which stays in More
      {
        const reopen = async () => { await go(page, 'games', 1000); await go(page, 'game-' + pick.rid + '-full', 2500); };
        const bar = () => page.evaluate(() => ({ main: document.querySelector('.actions button:not(.alt)')?.textContent || '', fix: document.querySelector('.actions #rv-fix')?.textContent || '', more: document.querySelector('.tsheet #rv-fix')?.textContent.trim() || '' }));
        const answerRight = async p => {
          const best = await page.evaluate(([r, ply]) => window.__ct.S.byRid[r].ev[ply].l[0].pv[0], [pick.rid, p]);
          await page.waitForFunction(() => window.__tb.inputOn, null, { timeout: 15000 }).catch(() => {});
          await mv(page, best.slice(0, 2), best.slice(2, 4)); await page.waitForFunction(() => document.querySelector('#rv-coach .msg'), null, { timeout: 90000 }).catch(() => {}); await sleep(page, 600);
        };
        await page.evaluate(r => { const S = window.__ct.S; delete S.reviews[S.byRid[r].id]; }, pick.rid); await reopen();
        await page.click('#rv-fix'); await sleep(page, 600);
        await answerRight(pick.fixes[0]);
        const r1 = await quiet();
        check(dev, 'a right answer: the text is about the move just played; the move of the game is named once, quietly', !r1.chip && !r1.bad && !r1.red && !/%|→|[Bb]lunder/.test(r1.coach) && (en ? new RegExp(`^Mistake 1 of ${n} Yes, that works\\. In the game: \\S+$`).test(r1.coach) : /[֐-׿]/.test(r1.coach)), JSON.stringify(r1));
        await he('Fix my mistakes (right)'); await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `review-fix-right-${sfx}${en ? '' : '-he'}`);
        await page.click('#rv-fnext'); await sleep(page, 1200);
        if (n > 1) {
          // a "Closer" try, then Show me: the best move, and nothing called wrong (he played no move to be judged)
          const uci = await page.evaluate(async p => {
            const { Chess } = await import('./lib/chess.js'), { winFor } = await import('./js/core.js'), R = window.__ct.review, g = R.g, me = R.me, sign = me === 'w' ? 1 : -1;
            const old = Math.max(...[g.ev[p].l.find(l => l.pv[0] === g.uci[p]), g.ev[p + 1] && g.ev[p + 1].l[0]].filter(Boolean).map(l => winFor(l, me)));
            let cp = -1000; while (cp < 1000 && winFor({ t: 'cp', v: sign * cp }, me) < old + 10) cp += 5;
            window.__ct.retrySearch = async (f, o) => ({ l: o.only.map((u, i) => ({ t: 'cp', v: sign * (i ? cp : 1000), dp: o.depth, pv: [u] })) });
            const stored = g.ev[p].l.map(l => l.pv[0].slice(0, 4));
            return new Chess(R.fens[p]).moves({ verbose: true }).map(m => m.from + m.to).find(u => !stored.includes(u) && u !== g.uci[p].slice(0, 4));
          }, pick.fixes[1]);
          await page.waitForFunction(() => window.__tb.inputOn, null, { timeout: 15000 }).catch(() => {});
          await mv(page, uci.slice(0, 2), uci.slice(2, 4));
          await page.waitForFunction(() => document.querySelector('#rv-showme') && window.__tb.inputOn, null, { timeout: 20000 }).catch(() => {}); await sleep(page, 700);
          await page.evaluate(() => { delete window.__ct.retrySearch; });
          await barClick(page, '#rv-showme'); await sleep(page, 1200);
          const sh = await quiet(), next = await page.evaluate(() => !document.querySelector('#rv-fnext').hidden && document.querySelector('#rv-skip').hidden && !document.querySelector('#rv-showme'));
          check(dev, 'Show me after "Closer": the best move, no "Not this one", no red, Next', next && !sh.chip && !sh.bad && !sh.red && sh.green === 1 && (en ? /^Mistake 2 of 2 Best was \S+\. In the game: \S+$/.test(sh.coach) : /[֐-׿]/.test(sh.coach)), JSON.stringify(sh));
          await he('Fix my mistakes (shown)'); await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `review-fix-shown-${sfx}${en ? '' : '-he'}`);
          await page.click('#rv-fnext'); await sleep(page, 900);
          await page.click('#rv-done'); await sleep(page, 1200);
          const b1 = await bar(); await reopen(); const b2 = await bar();
          check(dev, 'one of the two fixed: the button asks the other one only, after coming back too', /\(1\)/.test(b1.fix) && /\(1\)/.test(b2.fix), JSON.stringify([b1, b2]));
          await page.click('#rv-fix'); await sleep(page, 600);
          await answerRight(pick.fixes[1]);
          await page.click('#rv-fnext'); await sleep(page, 900);
          const last = await page.evaluate(() => document.querySelector('#rv-coach')?.innerText.replace(/\s+/g, ' ').trim() || '');
          check(dev, 'the drill asked only the one left, and says it was the last', en ? last === 'Done That was the last one.' : /[֐-׿]/.test(last) && !/[A-Za-z]{3}/.test(last), last);
        }
        await page.click('#rv-done'); await sleep(page, 1200);
        const c1 = await bar(); await reopen(); const c2 = await bar();
        check(dev, 'all fixed: the main button is no longer the drill (More keeps it), after coming back too', [c1, c2].every(b => !b.fix && b.main && !/\(\d\)/.test(b.main) && b.more.includes(`(${n})`)), JSON.stringify([c1, c2]));
        await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `review-fix-fixed-${sfx}${en ? '' : '-he'}`);
      }

      // the button says what the drill asks (at most two), however many mistakes the game holds
      const many = await page.evaluate(async () => {
        const { S, bookNow } = window.__ct, R = await import('./js/review.js');
        for (const g of S.games) { if (!S.cls[g.id] || S.cls[g.id].score !== 0 || !g.ev) continue; const L = R.labelGame(g, { book: bookNow() }); const all = R.mistakePlies(g, L).length, k = R.fixMoments(g, L).length; if (all > k && k) return { rid: g.rid, all, k, opp: g.opp }; }
        return null;
      });
      check(dev, 'a lost game with more mistakes than the drill takes exists', !!many, '');
      if (many) {
        ign.push(many.opp.toLowerCase());
        await go(page, 'games', 1000); await go(page, 'game-' + many.rid + '-full', 2500);
        const b = await text(page, '#rv-fix');
        check(dev, 'Fix my mistakes (n): n is the number it asks, not every mistake of the game', b.includes(`(${many.k})`), `${b} | asks ${many.k}, has ${many.all}`);
      }

      // the price of 1...d5 (your-book part C)
      const d5 = await page.evaluate(() => { const S = window.__ct.S, f = g => g.color === 'b' && g.san[0] === 'e4' && g.san[1] === 'd5', caro = S.games.find(g => g.color === 'b' && g.san[0] === 'e4' && g.san[1] === 'c6' && S.imported.has(g.id)); const d = S.games.find(g => f(g) && Date.now() - g.end * 1000 < 20 * 86400000) || S.games.find(f) || {}; return { d5: d.rid, opp: d.opp, caro: caro && caro.rid }; });
      if (d5.opp) ign.push(d5.opp.toLowerCase());
      if (d5.d5) {
        await go(page, 'games', 1000); await go(page, 'game-' + d5.d5 + '-full', 2500); // (it can be the game open now: the same address would not open it anew)
        await openFold(page, 'rv-about');
        const pr = await text(page, '#rv-price');
        check(dev, 'a 1.e4 d5 game shows the price line', en ? /^1\.\.\.d5 again\. In your last 60 days you scored \d+% in \d+ games with 1\.e4 d5, and \d+% in your other Black games\./.test(pr) && /Accelerated Dragon/.test(pr) : /[֐-׿]/.test(pr), pr);
        await he('the price line'); await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `review-price-${sfx}${en ? '' : '-he'}`);
      } else check(dev, 'a 1.e4 d5 game exists in the backup', false, '');
      if (d5.caro) { await go(page, 'game-' + d5.caro + '-full', 2200); check(dev, 'a Caro-Kann game shows no price line', !(await page.$('#rv-price')), ''); }

      // a loss with Misses in a position already lost (his chances under 30 before his move or before the slip): left out, and a note says how many
      const lg = await page.evaluate(async () => {
        const { S, bookNow } = window.__ct, R = await import('./js/review.js');
        for (const g of S.games) { if (!S.cls[g.id] || S.cls[g.id].score !== 0) continue; const L = R.labelGame(g, { book: bookNow() });
          const lost = L.filter(e => e.color === g.color && e.label === 'miss' && Math.min(e.wb, e.ply > 0 && L[e.ply - 1].wb != null ? 100 - L[e.ply - 1].wb : 100) < 30).map(e => e.ply);
          if (lost.length) return { rid: g.rid, lost, opp: g.opp }; }
        return null;
      });
      if (lg) {
        ign.push(lg.opp.toLowerCase());
        await go(page, 'games', 1000); await go(page, 'game-' + lg.rid + '-full', 2500); await openFold(page, 'rv-kms');
        const kl = await page.evaluate(() => ({ order: [...document.querySelectorAll('#rv-key [data-p]')].map(b => +b.dataset.p), note: document.querySelector('#rv-klost')?.textContent || '' }));
        check(dev, 'a Miss in a position already lost is not a key moment, and the note counts them', !kl.order.some(p => lg.lost.includes(p)) && (en ? kl.note === (lg.lost.length === 1 ? 'Not shown: 1 miss in a position that was already lost.' : `Not shown: ${lg.lost.length} misses in positions that were already lost.`) : /[֐-׿]/.test(kl.note)),
          `${kl.order.join(',')} | lost ${lg.lost.join(',')} | ${kl.note}`);
        await he('a summary with lost Misses');
      } else check(dev, 'a loss with a Miss in a lost position exists in the backup', false, '');

      // G11: the coach box tells what he wins once: the blunder-check line adds how it finds the reply, never a second amount from another line
      if (phone && en) {
        const rid = await page.evaluate(() => { const g = window.__ct.S.games.find(x => x.id.startsWith('8492d411') && x.san[48] === 'Qg4'); return g ? g.rid : null; });
        if (rid) {
          await go(page, `#game-${rid}-49`, 2500);
          await openRvMore(page);
          const t = await text(page, '#rv-coach'), n = (t.match(/In the end (he wins|you get only)/g) || []).length;
          check(dev, 'G11: the coach box on 25.Qg4 names what he wins once', n <= 1 && /Checking his replies would catch this/.test(t), `${n}x: ${t.replace(/\s+/g, ' ').slice(0, 200)}`);
        }
      }

      // a side line tried in the review is kept on the device: there after a reload, and it goes along when the game is shared
      if (phone === en) await keptLine({ page, dev, check, url, backup, rid: pick.rid });
    } catch (e) { check(dev, 'run completed', false, e.message.split('\n')[0]); }
    check(dev, 'no console or page errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
    await close();
  }
  console.table(rows);
  for (const f of fails) console.log('FAIL ' + f);
  console.log(`\nreview: ${rows.length - fails.length} ok, ${fails.length} failed`);
  return fails.length;
}

async function keptLine({ page, dev, check, url, backup, rid }) {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(url).origin }).catch(() => {});
  const open = async () => { await openApp(page, 'today'); await loadBackup(page, backup); await go(page, 'game-' + rid + '-full', 2500); };
  const lines = () => page.evaluate(() => [...document.querySelectorAll('.rvvar')].map(r => [...r.querySelectorAll('[data-v]')].map(b => b.querySelector('bdi').textContent).join(' ')));
  await go(page, 'game-' + rid + '-full', 1500); await go(page, 'game-' + rid + '-5', 2500);
  // a move for the side to move that is not the game's, then the other side's reply
  const off = () => page.evaluate(async () => { const { Chess } = await import('./lib/chess.js'), R = window.__ct.review, c = new Chess(window.__tb.fen()); return c.moves({ verbose: true }).filter(m => !m.captured && !m.promotion && !R.g.uci.includes(m.lan)).map(m => m.lan).sort()[0]; });
  for (let i = 0; i < 2; i++) { const u = await off(); await mv(page, u.slice(0, 2), u.slice(2, 4)); await sleep(page, 900); }
  const before = await lines();
  await page.reload(); await open(); await go(page, 'game-' + rid + '-5', 2500);
  const after = await lines();
  check(dev, 'a side line tried in the review is there after a reload', before.length === 1 && before[0].split(' ').length >= 2 && JSON.stringify(after) === JSON.stringify(before), `${JSON.stringify(before)} / ${JSON.stringify(after)}`);
  await barClick(page, '.topbar .shr'); await page.waitForSelector('#sh-link', { timeout: 5000 }); await page.click('#sh-link'); await sleep(page, 400);
  const sent = await page.evaluate(async () => { const { read } = await import('./js/gamelink.js'); const o = read((await navigator.clipboard.readText()).split('#g=')[1] || ''); return o && o.ana ? o.ana.vars.map(v => [v.at, v.moves.length]) : null; });
  check(dev, 'and it is in the shared link', !!sent && sent.length === 1 && sent[0][1] === 2, JSON.stringify(sent));
  await page.keyboard.press('Escape'); await sleep(page, 300);
  await shot(page, `review-kept-${dev}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await review({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
