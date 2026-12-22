// The review's report card, clocks and move heading (Or 2026-12-18, "make times and stuff look better and more comfortable"), against Or's real
// backup (env CT_BACKUP): the summary (result, accuracy rings, label chips, graph, time), the step (two clock chips, the move chip, the eval pill,
// the time pill), a blunder, a clock in time trouble, a mate eval, a game without clocks; phone and 3440x1440 in English, the phone in Hebrew; club and
// arcade, light and dark. Shots: e2e/shots/rvpolish-{summary,step,blunder,clocks}-{phone,3440}[-arcade][-dark][-he].
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { openApp, loadBackup, errors, noHorizontalScroll, shot, seedLook, visibleEnglish, opponentNames, tapMore, openRvMore, SHOTS } from './helpers.mjs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const go = async (page, h, ms = 1800) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(page, ms); };

async function mk(browser, url, { phone, w = 3440, h = 1440, lang, look, scheme }) {
  const ctx = await browser.newContext(phone
    ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: 'block', baseURL: url, colorScheme: scheme }
    : { viewport: { width: w, height: h }, serviceWorkers: 'block', baseURL: url, colorScheme: scheme });
  await seedLook(ctx, { look });
  await ctx.addInitScript(l => { try { localStorage.setItem('lang', l); } catch (e) { /* none */ } }, lang);
  return { ctx, page: await ctx.newPage() };
}
const fullShot = async (page, name) => { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, name + '.png'), fullPage: true }); };

// the fonts of everything with text in the review: none of them a monospace
const MONO = /mono|consolas|courier|menlo|cascadia|ui-monospace|plex mono/i;
const fontsOf = page => page.evaluate(() => {
  const out = new Set(); const root = document.querySelector('#view');
  for (const e of root.querySelectorAll('*')) {
    if (e.closest('svg,.board,script,style') || !e.childNodes.length) continue;
    const own = [...e.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim()); if (!own) continue;
    const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
    out.add(getComputedStyle(e).fontFamily + ' <- ' + e.tagName.toLowerCase() + (e.className ? '.' + String(e.className).split(' ')[0] : ''));
  }
  return [...out];
});

// The phone's review at a key moment (Or 2026-12-19: the free strip between the pinned board and the bar was 200 px, and Back to the summary / Play on /
// Analyze here sat under one or the other): on 412x915 and 390x844, English and Hebrew, with the clocks showing.
//  - at scroll 0 the coach's heading and first two lines, and every button of the bar, are on screen and hit-testable (nothing covers them)
//  - "⋯ More" opens a sheet above the bar with the three buttons, all hit-testable; a real tap on Analyze here opens the analysis
//  - a scroll down shrinks the pinned board to about 60%, a scroll back up (or a tap on an empty square) restores it, and a move played on the shrunk board by two taps is a move
// Shots: e2e/shots/rvphone-{full,more,small}-{412,390}[-he].
const hit = (page, sel, which = 'all') => page.evaluate(([q, w]) => {
  const els = [...document.querySelectorAll(q)].filter(e => !e.hidden && e.checkVisibility()), out = [];
  for (const e of els) { const r = e.getBoundingClientRect(), top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); out.push({ id: e.id || e.className, ok: r.top >= 0 && r.bottom <= innerHeight && r.width > 8 && !!top && (top === e || e.contains(top)) }); }
  return w === 'n' ? out.length : out;
}, [sel, which]);
export async function phoneStrip({ url, browser, backup, fails, check }) {
  for (const size of [{ w: 412, h: 915 }, { w: 390, h: 844 }]) for (const lang of ['en', 'he']) {
    const dev = `phone-strip ${size.w}x${size.h} ${lang}`, nm = k => `rvphone-${k}-${size.w}${lang === 'he' ? '-he' : ''}`;
    const ctx = await browser.newContext({ viewport: { width: size.w, height: size.h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: 'block', baseURL: url });
    await seedLook(ctx, { look: 'club' }); await ctx.addInitScript(l => { try { localStorage.setItem('lang', l); } catch (e) { /* none */ } }, lang);
    const page = await ctx.newPage(); const errs = errors(page);
    try {
      await openApp(page, 'today'); await loadBackup(page, backup);
      const pick = await page.evaluate(async () => {
        const { S, nBl, loadOpenings, bookNow } = window.__ct, R = await import('./js/review.js'), T = await import('./js/rvtime.js'); await loadOpenings();
        const lost = S.games.filter(g => S.imported.has(g.id) && T.hasClocks(g) && g.ev && g.ev.length === g.san.length + 1 && S.cls[g.id].score === 0 && nBl(g) > 0 && g.san.length > 24 && g.san.length < 90);
        const g = lost[0], L = R.labelGame(g, { book: bookNow() }); return { rid: g.rid, blunder: L.find(e => e.color === g.color && e.label === 'blunder').ply };
      });
      await go(page, `game-${pick.rid}-${pick.blunder + 1}`, 2800);
      await page.evaluate(() => window.scrollTo(0, 0)); await sleep(page, 300);
      // 1. scroll 0, More closed: the move, its one sentence and More under the board, and the bar
      const c0 = await page.evaluate(() => {
        const bar = document.querySelector('#gameact').getBoundingClientRect(), out = [];
        for (const q of ['#moveinfo', '#rv-coach > p.rvone', '#rv-more']) { const e = document.querySelector(q), r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + Math.min(40, r.width / 2), r.top + r.height / 2); out.push({ q, bottom: Math.round(r.bottom), ok: r.bottom <= bar.top - 2 && r.top >= 0 && !!t && e.contains(t) }); }
        const bd = document.querySelector('#b').getBoundingClientRect();
        return { lines: out, barTop: Math.round(bar.top), folded: ['.rvhead', '.rvclk', '#rv-graph', '#mv', '#rv-lower'].filter(q => document.querySelector(q)?.checkVisibility()), edges: [Math.round(bd.left), Math.round(innerWidth - bd.right)], y: scrollY };
      });
      check(dev, 'scroll 0: the move, its sentence and More are on screen and nothing covers them; the rest is folded; the board touches both edges or nearly', c0.lines.every(l => l.ok) && !c0.folded.length && c0.edges.every(x => x <= 20) && c0.y === 0, JSON.stringify(c0));
      const bar0 = await hit(page, '#gameact button'), kinds = await page.evaluate(() => [...document.querySelectorAll('#gameact button')].filter(e => e.checkVisibility()).map(e => e.classList.contains('alt') ? 'quiet' : 'main').sort().join());
      check(dev, 'scroll 0: the bar is one main button and one quiet one, on screen and hit-testable', bar0.length === 2 && bar0.every(b => b.ok) && kinds === 'main,quiet', JSON.stringify([bar0, kinds]));
      check(dev, 'scroll 0: Back to the summary / Play on / Analyze here are not on the screen until the menu is opened', (await hit(page, '#rv-sum,#playhere,#analyze', 'n')) === 0, '');
      await shot(page, nm('full'));
      // 2. the top bar's menu: its rows (the three and the button the bar has no room for); Esc closes it; a tap outside closes it
      const tmbAt = await page.evaluate(() => { const r = document.querySelector('.topbar .tmb').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      const openMenu = async () => { await page.touchscreen.tap(tmbAt.x, tmbAt.y); await sleep(page, 400); };
      await openMenu();
      const sh = await hit(page, '.topbar .tsheet > button'), geo = await page.evaluate(() => ({ h: Math.min(...[...document.querySelectorAll('.topbar .tsheet > button')].filter(e => e.checkVisibility()).map(e => Math.round(e.getBoundingClientRect().height))), ex: document.querySelector('.topbar .tmb').getAttribute('aria-expanded') }));
      check(dev, 'the menu holds Back to the summary, the other of Retry / Show line, Play on and Analyze here: hit-testable rows of 44 px or more, aria-expanded', ['rv-sum', 'playhere', 'analyze'].every(id => sh.some(b => b.id === id)) && sh.some(b => b.id === 'rv-line' || b.id === 'rv-retry') && sh.every(b => b.ok) && geo.h >= 44 && geo.ex === 'true', JSON.stringify([sh, geo]));
      await shot(page, nm('more'));
      await page.keyboard.press('Escape'); await sleep(page, 300);
      check(dev, 'Esc closes the menu and stays in the review', (await hit(page, '#analyze', 'n')) === 0 && /^#game-/.test(await page.evaluate(() => location.hash)), '');
      await openMenu(); await page.touchscreen.tap(20, size.h * 0.2); await sleep(page, 400); // (above the sheet: the menu is a bottom sheet on a phone)
      check(dev, 'a tap outside closes the menu and does nothing else', (await hit(page, '#analyze', 'n')) === 0 && !!(await page.$('#rv-coach .rvmorefold')), '');
      await openMenu(); await openMenu();
      check(dev, 'a second tap where the menu button is closes it', (await hit(page, '#analyze', 'n')) === 0 && /^#game-/.test(await page.evaluate(() => location.hash)), '');
      await openRvMore(page); await page.evaluate(() => window.scrollTo(0, 0)); await sleep(page, 400); // (the rest of the panel, to have something to scroll)
      // 3. the board shrinks when the panel scrolls down and comes back
      const bw = () => page.evaluate(() => Math.round(document.querySelector('#b').getBoundingClientRect().width));
      const w0 = await bw(); await page.mouse.move(size.w / 2, size.h * 0.8); await page.mouse.wheel(0, 140); await sleep(page, 700);
      const w1 = await bw(), cls1 = await page.evaluate(() => document.querySelector('.rvwrap').classList.contains('rvsmall')), sq = await page.evaluate(() => document.querySelector('#b rect[data-square]').getBoundingClientRect().width);
      check(dev, 'a scroll down shrinks the pinned board to about 60%, its squares still 25 px or more', cls1 && Math.abs(w1 / w0 - 0.6) < 0.03 && sq >= 25, JSON.stringify({ w0, w1, sq }));
      const room = await page.evaluate(() => Math.round(document.querySelector('#gameact').getBoundingClientRect().top - document.querySelector('.rvwrap').getBoundingClientRect().bottom));
      check(dev, 'the free strip between the pinned board and the bar is 300 px or more once it is small', room >= 300, room);
      await shot(page, nm('small'));
      await noHorizontalScroll(page).then(r => check(dev, 'no horizontal scroll', r.ok, `${r.scrollWidth}>${r.clientWidth}`));
      // a move on the shrunk board: two taps, a piece of the side to move and a square it can go to (the board takes a move for either side)
      const mvv = await page.evaluate(() => { const c = window.__tb.chess, m = c.moves({ verbose: true }).find(x => !x.captured && !x.promotion && x.piece === 'p') || c.moves({ verbose: true })[0], q = s => { const r = document.querySelector(`#b rect[data-square="${s}"]`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }; return { from: q(m.from), to: q(m.to), fen: c.fen() }; });
      await page.touchscreen.tap(mvv.from.x, mvv.from.y); await sleep(page, 300); await page.touchscreen.tap(mvv.to.x, mvv.to.y); await sleep(page, 900);
      const mo = await page.evaluate(() => ({ inLine: window.__ct.review.rv.inLine(), fen: window.__tb.fen(), small: document.querySelector('.rvwrap').classList.contains('rvsmall') }));
      check(dev, 'a move played by two taps on the shrunk board is made (a line opens) and the board stays small', mo.inLine && mo.fen !== mvv.fen && mo.small, JSON.stringify(mo));
      await page.tap('#rv-lback'); await sleep(page, 900); await page.evaluate(() => window.scrollTo(0, 0)); await sleep(page, 400); // (Back to the game: the bar's two buttons come back)
      check(dev, 'Back to the game from the line brings the two buttons of the bar back', (await hit(page, '#gameact button', 'n')) === 2 && await page.isVisible('.topbar .tmb'), '');
      await page.mouse.move(size.w / 2, size.h * 0.8); await page.mouse.wheel(0, 140); await sleep(page, 700);
      await page.mouse.wheel(0, -120); await sleep(page, 700);
      const w2 = await bw(); check(dev, 'a scroll back up restores the full board', Math.abs(w2 - w0) <= 2, JSON.stringify({ w0, w2 }));
      await page.mouse.wheel(0, 140); await sleep(page, 700);
      const tapAt = await page.evaluate(() => { const c = window.__tb.chess; for (const q of ['d5', 'e5', 'c5', 'd4', 'e4', 'f5']) if (!c.get(q)) { const r = document.querySelector(`#b rect[data-square="${q}"]`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; } return null; });
      await page.touchscreen.tap(tapAt.x, tapAt.y); await sleep(page, 700);
      const w3 = await bw(); check(dev, 'a tap on the shrunk board (an empty square) restores it', Math.abs(w3 - w0) <= 2, JSON.stringify({ w0, w3 }));
      // 4. a real tap on the menu, then Analyze here
      await page.evaluate(() => window.scrollTo(0, 0)); await sleep(page, 600);
      await tapMore(page, '#analyze'); await sleep(page, 1800);
      check(dev, 'the menu, then a real tap on Analyze here, opens the analysis board', await page.evaluate(() => !!document.querySelector('#anaview, #lines') || /analysis/.test(location.hash)), await page.evaluate(() => location.hash));
      check(dev, 'no page errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
    } catch (e) { check(dev, 'run completes', false, e.message.slice(0, 220)); }
    await ctx.close();
  }
}

export async function rvpolish({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('rvpolish: CT_BACKUP not set or not found, skipped'); return 0; }
  const fails = []; const rows = [];
  const check = (dev, name, ok, info = '') => { rows.push({ dev, check: name, ok: ok ? 'yes' : 'NO', info: String(info).slice(0, 110) }); if (!ok) fails.push(`${dev} ${name}: ${info}`); };

  const VARIANTS = [{ sfx: '', look: 'club', scheme: 'light' }, { sfx: '-arcade', look: 'arcade', scheme: 'light' }, { sfx: '-dark', look: 'club', scheme: 'dark' }, { sfx: '-arcade-dark', look: 'arcade', scheme: 'dark' }];
  const RUNS = [{ dev: 'phone', phone: true, lang: 'en', variants: VARIANTS }, { dev: '3440', phone: false, lang: 'en', variants: VARIANTS }, { dev: '1280', phone: false, w: 1280, h: 900, lang: 'en', variants: [VARIANTS[0]] }, { dev: 'phone-he', phone: true, lang: 'he', variants: [VARIANTS[0], VARIANTS[1], VARIANTS[2]] }];
  for (const run of RUNS) for (const v of run.variants) {
    const dev = run.dev + v.sfx, en = run.lang === 'en', first = v === VARIANTS[0];
    const { ctx, page } = await mk(browser, url, { phone: run.phone, w: run.w, h: run.h, lang: run.lang, look: v.look, scheme: v.scheme });
    const errs = errors(page);
    try {
      await openApp(page, 'today'); await loadBackup(page, backup);
      // the games to show: a lost game of his with a blunder; in all games a long think, a clock in time trouble, a mate eval
      const pick = await page.evaluate(async () => {
        const { S, nBl, loadOpenings, bookNow } = window.__ct, R = await import('./js/review.js'), T = await import('./js/rvtime.js'); await loadOpenings();
        const mine = S.games.filter(g => S.imported.has(g.id) && T.hasClocks(g) && g.ev && g.ev.length === g.san.length + 1);
        const lost = mine.filter(g => S.cls[g.id].score === 0 && nBl(g) > 0 && g.san.length > 24 && g.san.length < 90);
        const rate = g => { const L = R.labelGame(g, { book: bookNow() }); return { g, L, bl: L.filter(e => e.color === g.color && e.label === 'blunder').length }; };
        const cand = lost.map(rate).filter(x => x.bl >= 1 && x.bl <= 3).sort((a, b) => a.g.end - b.g.end)[0] || lost.map(rate)[0];
        const g = cand.g, L = cand.L, me = g.color, bl = L.find(e => e.color === me && e.label === 'blunder');
        // a quiet move of his with a time on it
        const stepP = L.findIndex((e, i) => e.color === me && i >= 8 && i < bl.ply && ['best', 'excellent', 'good', 'great'].includes(e.label) && (T.spentAt(g, i) || 0) >= 3);
        // over all his games: a long think, with the clock in time trouble on one side; a mate eval
        let clocks = null, mate = null;
        for (const x of S.games) {
          if (!T.hasClocks(x) || !x.ev) continue;
          for (let i = 3; i < x.san.length - 1; i++) {
            const sp = T.spentAt(x, i), mover = i % 2 === 0 ? 'w' : 'b', oth = mover === 'w' ? 'b' : 'w', lo = T.clockAt(x, oth, i + 1), mine2 = mover === x.color;
            if (!clocks && mine2 && sp >= 35 && sp < 90 && T.clockAt(x, mover, i + 1) > 70 && lo < 55 && lo > 10) clocks = { rid: x.rid, ply: i };
            const e = x.ev[i + 1]; if (!mate && S.imported.has(x.id) && e && e.l.length && e.l[0].t === 'm' && Math.abs(e.l[0].v) <= 4 && i > 20) mate = { rid: x.rid, ply: i };
          }
          if (clocks && mate) break;
        }
        const noClk = S.games.find(x => !T.hasClocks(x));
        return { rid: g.rid, id: g.id, opp: g.opp, me, N: g.san.length, stepP, blunder: bl.ply, clocks, mate, noClk: noClk ? noClk.rid : null };
      });
      check(dev, 'a game with clocks, a blunder and a quiet move is in the backup', !!pick && pick.stepP > 0 && pick.blunder > 0, JSON.stringify(pick));
      if (!pick || pick.blunder == null) { await ctx.close(); continue; }
      const ign = [...opponentNames(), pick.opp.toLowerCase(), 'oryosef2030'];
      const he = async name => { if (en) return; const t = await visibleEnglish(page, ign); check(dev, `no English on ${name}`, t.length === 0, t.slice(0, 4).join(' | ')); };
      const noScroll = async name => { if (!run.phone) return; const s = await noHorizontalScroll(page); check(dev, `no horizontal scroll on ${name}`, s.ok, `${s.scrollWidth}>${s.clientWidth}`); };
      const tag = `rvpolish-%-${run.dev}${v.sfx}`;
      const nm = k => tag.replace('%', k);

      // ---- the summary ----
      await go(page, 'game-' + pick.rid + '-full', 2800);
      const sm = await page.evaluate(() => ({
        res: document.querySelector('#rv-result .rvrp')?.textContent || '', acc: [...document.querySelectorAll('#rv-summary .rvacc b')].map(b => b.textContent), oneLine: (() => { const a = document.querySelector('#rv-acc'); return a.getBoundingClientRect().height < 2 * parseFloat(getComputedStyle(a.querySelector('b')).fontSize) * 1.5; })(),
        names: [...document.querySelectorAll('#rv-summary .rvacc .rvpn')].map(e => e.textContent.trim()), chips: [...document.querySelectorAll('#rv-chips .rvchip')].map(c => c.dataset.lb + ':' + c.querySelector('b').textContent),
        time: [...document.querySelectorAll('#rv-time .rvtr')].map(r => r.textContent.replace(/\s+/g, ' ').trim()), fold: !!document.querySelector('#rv-both:not([open])') && !!document.querySelector('#rv-yours:not([open])'), graph: !!document.querySelector('#rv-graph svg polygon'),
        timeBdi: document.querySelectorAll('#rv-time .rvtv bdi[data-notr]').length, nameNotr: document.querySelectorAll('#rv-summary .rvacc .rvpn bdi[data-notr]').length }));
      check(dev, 'summary: result, both accuracies with names in one small line, graph, label chips and the table of both sides folded', !!sm.res && sm.oneLine && sm.acc.length === 2 && sm.acc.every(a => /^\d+\.\d$/.test(a)) && sm.names.length === 2 && sm.chips.length >= 2 && sm.graph && sm.fold, JSON.stringify(sm).slice(0, 200));
      check(dev, 'summary: time card with the average, the longest think and the clock at the end for both sides; times and names are isolates', sm.time.length === 4 && sm.timeBdi >= 6 && sm.nameNotr >= 1, JSON.stringify(sm.time) + ' ' + sm.timeBdi);
      await he('the summary'); await noScroll('the summary');
      await page.evaluate(() => window.scrollTo(0, 0));
      await fullShot(page, nm('summary')); if (first) check(dev, 'no monospace font on the summary', !(await fontsOf(page)).some(f => MONO.test(f)), (await fontsOf(page)).filter(f => MONO.test(f)).slice(0, 3).join(' | '));
      // the summary's other looks: fonts in all four looks once (phone, English)
      if (first && run.phone && en) for (const look of ['study', 'classic']) {
        await page.evaluate(l => { document.documentElement.dataset.look = l; }, look); await sleep(page, 200);
        const bad = (await fontsOf(page)).filter(f => MONO.test(f)); check(dev, `no monospace font on the summary under ${look}`, bad.length === 0, bad.slice(0, 3).join(' | '));
        await page.evaluate(l => { document.documentElement.dataset.look = l; }, v.look);
      }

      // ---- the step: two clocks, the move chip, the eval pill, the time ----
      const stepInfo = () => page.evaluate(() => {
        // the chips shown: by the board (a phone, a screen 1300 px high or more) or in a row of the text column (a computer under that)
        const vis = [...document.querySelectorAll('.rvclk[data-slot]')].filter(e => e.checkVisibility()), pick = k => vis.find(e => e.dataset.slot === k);
        const r = s => document.querySelector(s)?.getBoundingClientRect(), box = r('#b'), topE = pick('top'), botE = pick('bot'), top = topE?.getBoundingClientRect(), bot = botE?.getBoundingClientRect(), vh = innerHeight;
        const tm = e => e?.querySelector('.rvtm bdi')?.textContent || '', mi = document.querySelector('#moveinfo'), row = topE?.closest('.rvclkrow'), rr = row?.getBoundingClientRect(), pr = r('#rv-panel');
        return { top: tm(topE), bot: tm(botE), inRow: !!row && botE?.closest('.rvclkrow') === row, on: vis.filter(e => e.classList.contains('on')).map(e => e.dataset.c), low: vis.filter(e => e.classList.contains('low')).map(e => e.dataset.c),
          topName: topE?.querySelector('.rvnm bdi[data-notr]')?.textContent || '', botName: botE?.querySelector('.rvnm bdi[data-notr]')?.textContent || '', topC: topE?.dataset.c, botC: botE?.dataset.c,
          mv: mi?.querySelector('.mvno bdi')?.textContent || '', label: mi?.querySelector('.mvlab')?.textContent || '', ev: mi?.querySelector('.evn')?.textContent || '', adv: mi?.querySelector('.evn')?.dataset.adv || '', mate: mi?.querySelector('.evn')?.dataset.mate || '',
          spent: mi?.querySelector('.rvspent bdi')?.textContent || '', tone: mi?.querySelector('.rvspent')?.dataset.tone || '', info: mi?.textContent.replace(/\s+/g, ' ').trim() || '',
          geo: box && top && bot && rr && pr ? { inPanel: [top, bot].every(c => c.left >= pr.left - 1 && c.right <= pr.right + 1 && c.right <= innerWidth), offBoard: [top, bot].every(c => c.top >= box.bottom || c.left >= box.right || c.right <= box.left), whole: vis.every(e => { const n = e.querySelector('.rvnm'); return !n || n.scrollWidth <= n.clientWidth + 1; }), boardBottom: Math.round(box.bottom), vh } : null };
      });
      const clockRe = /^\d+:\d\d(?:\.\d)?$|^\d+:\d\d:\d\d$/;
      await go(page, `game-${pick.rid}-${pick.stepP + 1}`, 2600);
      if (run.phone) { const shut = await stepInfo(); check(dev, 'step: on a phone the clocks are folded under More until it is opened', !shut.top && !shut.bot, JSON.stringify([shut.top, shut.bot])); }
      await openRvMore(page); await page.evaluate(() => window.scrollTo(0, 0)); await sleep(page, 400); // (it stays open from step to step)
      const st = await stepInfo();
      const col = pick.me, ot = col === 'w' ? 'b' : 'w', moverAfter = (pick.stepP + 1) % 2 === 0 ? 'w' : 'b';
      check(dev, 'step: two clock chips, each with a time; the side to move is lit; his side second', clockRe.test(st.top) && clockRe.test(st.bot) && st.on.length === 1 && st.on[0] === moverAfter && st.botC === col && st.topC === ot, JSON.stringify(st).slice(0, 220));
      check(dev, 'step: names are isolates and the move is a chip with its label, an eval pill and a time pill (no "spent" or "left" text line)', !!st.topName && !!st.botName && /^\d+\.(\.\.)? \S+$/.test(st.mv) && !!st.label && /^[+-]\d+\.\d$|^-?M\d+$|^0\.0$/.test(st.ev) && !!st.adv && !!st.spent && !/spent|left/.test(st.info), JSON.stringify(st).slice(0, 220));
      check(dev, 'step: the chips are one row of the panel, whole names, not over the board, and the board fits the screen', st.inRow && !!st.geo && st.geo.inPanel && st.geo.offBoard && st.geo.whole && st.geo.boardBottom <= st.geo.vh, JSON.stringify(st.geo));
      await he('the step'); await noScroll('the step');
      await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, nm('step'));
      if (first) { const f = await fontsOf(page); check(dev, 'no monospace font on the step', !f.some(x => MONO.test(x)), f.filter(x => MONO.test(x)).slice(0, 3).join(' | ')); }
      if (first && run.phone && en) for (const look of ['study', 'classic']) {
        await page.evaluate(l => { document.documentElement.dataset.look = l; }, look); await sleep(page, 200);
        const bad = (await fontsOf(page)).filter(f => MONO.test(f)); check(dev, `no monospace font on the step under ${look}`, bad.length === 0, bad.slice(0, 3).join(' | '));
        await page.evaluate(l => { document.documentElement.dataset.look = l; }, v.look);
      }
      // the clocks follow the moves and the flip: one step on lights the other side, the flip turns the chips with the board
      if (first && en) {
        const on0 = st.on[0]; await page.keyboard.press('ArrowRight'); await sleep(page, 900); const st1 = await stepInfo();
        check(dev, 'step: one move on, the other clock is lit and the numbers changed', st1.on[0] !== on0 && (st1.top !== st.top || st1.bot !== st.bot), JSON.stringify([st.top, st.bot, st1.top, st1.bot, on0, st1.on[0]]));
        await page.keyboard.press('ArrowLeft'); await sleep(page, 700);
        await page.evaluate(() => document.querySelector('.topbar .flip')?.click()); await sleep(page, 900); const st2 = await stepInfo();
        check(dev, 'step: Flip turns the chips with the board', st2.topC === col && st2.botC === ot, JSON.stringify([st2.topC, st2.botC]));
        await page.evaluate(() => document.querySelector('.topbar .flip')?.click()); await sleep(page, 900);
      }

      // ---- a blunder ----
      await go(page, `game-${pick.rid}-${pick.blunder + 1}`, 2600);
      const sb = await stepInfo();
      check(dev, 'blunder: the label chip says Blunder' + (en ? '' : ' in Hebrew'), en ? sb.label === 'Blunder' : /[֐-׿]/.test(sb.label), sb.label);
      await he('a blunder'); await noScroll('a blunder');
      await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, nm('blunder'));

      // ---- a long think with the other clock in time trouble ----
      if (pick.clocks) {
        await go(page, `game-${pick.clocks.rid}-${pick.clocks.ply + 1}`, 2600);
        const sc = await stepInfo();
        check(dev, 'clocks: a long think is an amber pill, a clock under a minute is red', sc.tone === 'long' && sc.low.length >= 1, JSON.stringify([sc.spent, sc.tone, sc.low, sc.top, sc.bot]));
        await he('the clocks'); await noScroll('the clocks');
        await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, nm('clocks'));
      } else check(dev, 'clocks: a long think with the other clock low exists in the backup', false, 'none found');
      // ---- a mate eval ----
      if (pick.mate && first && en) {
        await go(page, `game-${pick.mate.rid}-${pick.mate.ply + 1}`, 2400);
        const sm2 = await stepInfo();
        check(dev, 'eval: a mate reads M3, not a centipawn number', /^-?M\d+$/.test(sm2.ev) && sm2.mate === '1', JSON.stringify([sm2.ev, sm2.adv, sm2.mate]));
        await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, nm('mate'));
      } else if (first && en) check(dev, 'eval: a mate position exists in the backup', false, 'none found');
      // ---- a game without clocks: no clock numbers, no time pill, the names stay ----
      if (first && en && pick.noClk) {
        await go(page, `game-${pick.noClk}-12`, 2400);
        await openRvMore(page);
        const nc = await page.evaluate(() => ({ tm: [...document.querySelectorAll('.rvclk .rvtm')].filter(e => e.checkVisibility()).length, chips: [...document.querySelectorAll('.rvclk[data-slot]')].filter(e => e.checkVisibility()).length, sp: document.querySelectorAll('.rvspent').length }));
        check(dev, 'a game without clocks: no clock numbers and no time pill, the names stay', nc.tm === 0 && nc.sp === 0 && nc.chips === 2, JSON.stringify(nc));
      } else if (first && en) {
        // no such game stored: the same with clk taken from one
        await go(page, `game-${pick.rid}-12`, 2200);
        await page.evaluate(() => { const g = window.__ct.S.byRid[location.hash.split('-')[1]]; if (g) g.clk = []; });
        await go(page, `game-${pick.rid}`, 1200); await go(page, `game-${pick.rid}-12`, 2200);
        await openRvMore(page);
        const nc = await page.evaluate(() => ({ tm: [...document.querySelectorAll('.rvclk .rvtm')].filter(e => e.checkVisibility()).length, chips: [...document.querySelectorAll('.rvclk[data-slot]')].filter(e => e.checkVisibility()).length, sp: document.querySelectorAll('.rvspent').length }));
        check(dev, 'a game without clocks: no clock numbers and no time pill, the names stay', nc.tm === 0 && nc.sp === 0 && nc.chips === 2, JSON.stringify(nc));
      }
      check(dev, 'no page errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
    } catch (e) { check(dev, 'run completes', false, e.message.slice(0, 200)); }
    await ctx.close();
  }
  await phoneStrip({ url, browser, backup, fails, check });
  console.table(rows.filter(r => r.ok !== 'yes').length ? rows.filter(r => r.ok !== 'yes') : [{ all: rows.length + ' checks', ok: 'yes' }]);
  if (fails.length) console.log('FAILED:\n' + fails.join('\n'));
  return fails.length;
}
