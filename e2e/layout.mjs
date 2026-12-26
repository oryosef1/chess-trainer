// Hebrew, right-to-left and layout checks (bug hunt layout.md L1-L14, today T8/T13, games G14, learn L8):
// the wide-screen action bar, the selected move's contrast, bidi reading order of counts and dates, row alignment, mirrored cues, tap targets, board size on a huge screen.
// Most checks need the private backup (CT_BACKUP) for real games; the pure-CSS ones run without it.
import { openApp, loadBackup, errors, visibleEnglish, opponentNames, hebrewSweep, seedLook } from './helpers.mjs';
import { existsSync } from 'node:fs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const go = async (page, h, ms = 1400) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(page, ms); };
async function ctxPage(browser, url, { w, h, lang = 'en', scheme = 'dark', phone = false }) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, serviceWorkers: 'block', baseURL: url, ...(phone ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}) });
  await ctx.addInitScript(l => { try { localStorage.setItem('lang', l); } catch (e) { /* none */ } }, lang);
  await seedLook(ctx);
  return { ctx, page: await ctx.newPage() };
}
// WCAG contrast of an element's text colour on an opaque background colour, both read from computed style
const contrast = (page, sel) => page.evaluate(sel => {
  const el = document.querySelector(sel); const cs = getComputedStyle(el);
  const px = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (m) return m[1].split(/[ ,\/]+/).slice(0, 3).map(Number); const o = document.createElement('canvas').getContext('2d'); o.fillStyle = c; const h = o.fillStyle; return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); };
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  let bg = cs.backgroundColor, e = el; while ((bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent') && e.parentElement) { e = e.parentElement; bg = getComputedStyle(e).backgroundColor; }
  const a = lum(px(cs.color)), b = lum(px(bg)); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
}, sel);
// Hebrew text with numbers: does the order a Hebrew reader sees (right to left, top line first) match the order it was written in? Returns the bad ones.
const readingOrder = (page, sels) => page.evaluate(sels => {
  const bad = [], seen = new Set();
  for (const el of document.querySelectorAll(sels)) {
    if (!el.offsetParent) continue;
    const txt = el.textContent.trim().replace(/\s+/g, ' ');
    if (!/[֐-׿]/.test(txt) || !/\d/.test(txt) || seen.has(txt)) continue; seen.add(txt);
    const words = []; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) { const t = w.currentNode, s = t.nodeValue; const re = /\u2066[^\u2069]*\u2069|[^\s\u2066-\u2069]+/g; let m; while ((m = re.exec(s))) { const r = document.createRange(); r.setStart(t, m.index); r.setEnd(t, m.index + m[0].length); const b = r.getBoundingClientRect(); words.push({ w: m[0], x: b.left + b.width / 2, y: Math.round(b.top / 8) }); } }
    const read = words.slice().sort((a, b) => a.y - b.y || b.x - a.x).map(x => x.w).join(' ');
    if (read !== words.map(x => x.w).join(' ')) bad.push(`${txt} => ${read}`);
    // a sign stays on the left of its number
    const w2 = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (w2.nextNode()) { const t = w2.currentNode, re = /[+−](?=\d)/g; let m; while ((m = re.exec(t.nodeValue))) { const a = document.createRange(), b = document.createRange(); a.setStart(t, m.index); a.setEnd(t, m.index + 1); b.setStart(t, m.index + 1); b.setEnd(t, m.index + 2); if (a.getBoundingClientRect().left > b.getBoundingClientRect().left) bad.push(`sign after number: ${txt}`); } }
  }
  return bad;
}, sels);

export async function layout({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  const rows = [], fails = [];
  const check = (dev, name, ok, info = '') => { rows.push({ dev, check: name, ok: ok ? 'yes' : 'NO', info: String(info).slice(0, 110) }); if (!ok) fails.push(`${dev} ${name}: ${info}`); };

  // L1: Hebrew on a computer / landscape phone: the action bar must not sit on the board (hit test the bottom rows)
  for (const [dev, vp] of [['laptop-he', { w: 1280, h: 800 }], ['land-he', { w: 844, h: 390, phone: true }], ['fhd-he', { w: 1920, h: 1080 }]]) {
    const { ctx, page } = await ctxPage(browser, url, { ...vp, lang: 'he' }); const errs = errors(page);
    try {
      await openApp(page, 'analysis');
      for (const r of ['analysis', 'boss', 'refute', 'trades']) {
        await go(page, r, 1800);
        const m = await page.evaluate(() => {
          const b = document.querySelector('main .board'); const bar = [...document.querySelectorAll('#act, #actions, .actions')].find(e => ['fixed', 'sticky'].includes(getComputedStyle(e).position) && e.getBoundingClientRect().height > 0); // (sticky: desktop mode puts it in the text column)
          if (!b) return { none: 'board' }; if (!bar) return { none: 'bar' };
          const br = b.getBoundingClientRect(); const sq = br.width / 8; let hidden = 0;
          for (let f = 0; f < 8; f++) for (let rk = 0; rk < 2; rk++) { const el = document.elementFromPoint(br.left + sq * (f + .5), br.bottom - sq * (rk + .5)); if (el && bar.contains(el)) hidden++; }
          return { hidden };
        });
        if (m.none === 'board') continue;
        check(dev, `${r}: the action bar does not cover the board`, m.hidden === 0, JSON.stringify(m));
      }
    } catch (e) { check(dev, 'run finished', false, String(e).slice(0, 160)); }
    await ctx.close();
  }

  // L2 / L7 / L10 / L14 / L13: colours and sizes that need no games
  for (const scheme of ['dark', 'light']) {
    const dev = 'phone-' + scheme; const { ctx, page } = await ctxPage(browser, url, { w: 390, h: 844, scheme, phone: true });
    try {
      await openApp(page, 'train');
      await page.evaluate(() => { const d = document.createElement('div'); d.id = 'fx'; d.innerHTML = '<div class="moves"><button class="cur mk-b l-blunder" id="fx1">9. Be3?!</button><button class="cur mk-m l-mistake" id="fx2">9. Be3?</button><button class="cur mk-i l-inaccuracy" id="fx3">9. Be3?!</button></div><div class="plan"><div class="pb"><span class="over" id="fx4">+4 tomorrow</span></div></div><span class="tag acc" id="fx5">9 due</span>'; document.querySelector('main').append(d); });
      for (const id of ['fx1', 'fx2', 'fx3']) { const c = await contrast(page, '#' + id); check(dev, `the selected move in a move list is readable (${id})`, c >= 4.5, c.toFixed(2)); }
      if (scheme === 'light') for (const id of ['fx4', 'fx5']) { const c = await contrast(page, '#' + id); check(dev, `yellow text is readable on the light page (${id})`, c >= 4.5, c.toFixed(2)); }
    } catch (e) { check(dev, 'run finished', false, String(e).slice(0, 160)); }
    await ctx.close();
  }

  // L8 (ultra-wide): boards that share their wrapper with a nav or a graph still use the screen
  { const dev = 'uw'; const { ctx, page } = await ctxPage(browser, url, { w: 3440, h: 1440 });
    try {
      await openApp(page, 'deck'); await sleep(page, 1500);
      const w = await page.evaluate(() => document.querySelector('main .board')?.getBoundingClientRect().width || 0);
      check(dev, 'the deck board is big on a 3440x1440 screen', w > 1000, Math.round(w));
      if (backup) {
        await loadBackup(page, backup); await go(page, 'games'); const h = await page.$eval('main a[href^="#game-"]', a => a.getAttribute('href').slice(1)); await go(page, h + '-full', 3500);
        // into the step-through: Your mistakes, or (a lost game, since Fix my mistakes took that slot on 2026-12-17) Start review
        await page.click(await page.$('#rv-mine') ? '#rv-mine' : '#rv-start'); await sleep(page, 1500);
        const r = await page.evaluate(() => { const b = document.querySelector('main .board').getBoundingClientRect(), n = document.querySelector('#rv-panel') ? null : null; return { w: b.width, bottom: b.bottom + 56, vh: innerHeight }; });
        check(dev, 'the game review board is big and the nav under it still fits', r.w > 1000 && r.bottom <= r.vh, JSON.stringify(r));
      }
    } catch (e) { check(dev, 'run finished', false, String(e).slice(0, 160)); }
    await ctx.close(); }

  // Hebrew, phone: structure checks that need no games
  { const dev = 'phone-he'; const { ctx, page } = await ctxPage(browser, url, { w: 390, h: 844, lang: 'he', phone: true });
    try {
      await openApp(page, 'settings-board');
      const d = await page.evaluate(() => { const p = document.querySelector('.setprev'); return p ? getComputedStyle(p).direction : 'none'; });
      check(dev, 'the settings board preview keeps its coordinates (left to right)', d === 'ltr', d);
      await go(page, 'dragon', 1500);
      const t = await page.evaluate(() => { const s = document.querySelector('.tgroup summary .tag'); return s ? getComputedStyle(s).flexShrink : 'none'; });
      check(dev, 'the tree group count does not shrink over the title', t === '0' || t === 'none', t);
    } catch (e) { check(dev, 'run finished', false, String(e).slice(0, 160)); }
    await ctx.close(); }

  if (backup) {
    // Hebrew with games: reading order of counts and dates, row alignment, mirrored cues, sidebar, tap target, the review's chess.com link
    for (const [dev, vp] of [['phone-he', { w: 390, h: 844, phone: true }], ['laptop-he', { w: 1280, h: 800 }]]) {
      const { ctx, page } = await ctxPage(browser, url, { ...vp, lang: 'he' }); const errs = errors(page);
      try {
        await openApp(page, 'today'); await loadBackup(page, backup);
        for (const r of ['today', 'white', 'dragon', 'games', 'openings', 'week', 'me', 'lessons']) {
          await go(page, r, r === 'today' ? 2200 : 1500);
          const bad = await readingOrder(page, 'main .tag, main summary b, main .sectitle, main .card > h2, main .today-time, main .p5wdl, main .pagehead .meta');
          check(dev, `${r}: counts, dates and signs read in order`, bad.length === 0, bad.slice(0, 2).join(' | '));
        }
        await go(page, 'me', 1500);
        const al = await page.evaluate(() => { const it = document.querySelector('main a.item'); if (!it) return null; const ir = it.getBoundingClientRect(), t = it.querySelector('span'); const rg = document.createRange(); rg.selectNodeContents(t.querySelector('b') || t); const tr = rg.getBoundingClientRect(); return { fromRight: Math.round(ir.right - tr.right), ta: getComputedStyle(it).textAlign }; });
        check(dev, 'Me: row text starts at the right edge', al && al.fromRight < 70, JSON.stringify(al));
        const chev = await page.evaluate(() => { const it = document.querySelector('main a.item[href]'); return it ? getComputedStyle(it, '::after').transform : 'none'; });
        check(dev, 'list arrows point left', chev !== 'none' && (() => { const m = chev.match(/matrix\(([^)]+)\)/); if (!m) return false; const [a, b] = m[1].split(',').map(Number); return a < 0 || b > 0.5; })(), chev);
        if (vp.w >= 1000) {
          const tabs = await page.evaluate(() => document.querySelector('.tabs').getBoundingClientRect().left);
          check(dev, 'the sidebar is on the right', tabs > 500, tabs);
        }
        await go(page, 'grtree', 1800);
        const hts = await page.evaluate(() => [...document.querySelectorAll('a.tag[href]')].map(a => a.getBoundingClientRect().height));
        check(dev, 'the Line link is a tap target', hts.length === 0 || hts.every(h => h >= 40), hts.slice(0, 3).join(','));
        await go(page, 'games', 1500); const h = await page.$eval('main a[href^="#game-"]', a => a.getAttribute('href').slice(1)); await go(page, h + '-full', 3500);
        const ub = await page.evaluate(() => { const p = document.querySelector('.rvopen'); return p ? getComputedStyle(p).unicodeBidi : 'none'; });
        check(dev, 'the review\'s "open on chess.com" line is isolated, not plain left to right', ub === 'isolate' || ub === 'none', ub);
        const sub = await page.evaluate(() => [...document.querySelectorAll('.topbar .tt b, .topbar .tt small')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent));
        check(dev, 'no top-bar title or subtitle is cut', sub.length === 0, sub.join(' | '));
      } catch (e) { check(dev, 'run finished', false, String(e).slice(0, 160)); }
      check(dev, 'no console errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
      await ctx.close();
    }
    // the phone's English: the same days read in the app's language, not the phone's
    { const dev = 'phone-he'; const { ctx, page } = await ctxPage(browser, url, { w: 390, h: 844, lang: 'he', phone: true });
      try { await openApp(page, 'today'); await loadBackup(page, backup); await go(page, 'games', 1800);
        const hs = await page.$$eval('main .p5day > h2', e => e.map(x => x.textContent.trim()));
        check(dev, 'day headers on Games carry no English month', hs.length > 0 && !hs.some(t => /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/.test(t)), hs.slice(0, 2).join(' | '));
      } catch (e) { check(dev, 'run finished', false, String(e).slice(0, 160)); }
      await ctx.close(); }
  }

  // English left in Hebrew (L6, T8, G7, OP-6, learn L9): the screens and the first steps of the flows the hunters found half English
  if (backup) {
    const dev = 'phone-he'; const { ctx, page } = await ctxPage(browser, url, { w: 390, h: 844, lang: 'he', phone: true }); const errs = errors(page);
    const BRAND = /^(?:\.\s*)?(?:Chess\.com|Lichess|Chess trainer)(?::.*)?$|^[A-Z][\w.'-]+ vs [A-Z][\w.'-]+(?:, \d{4})?$/;   // brand names and the masters' game titles stay as they are
    const mv = (pick = 0) => page.evaluate(async pick => { const tb = window.__tb; if (!tb || !tb.onMove) return null; const { Chess } = await import('/lib/chess.js'); const ms = new Chess(tb.fen()).moves({ verbose: true }); if (!ms.length) return null; const m = ms[pick % ms.length]; tb.handle({ type: 'validateMoveInput', squareFrom: m.from, squareTo: m.to }); return m.san; }, pick);
    try {
      await openApp(page, 'today'); await loadBackup(page, backup);
      const ign = opponentNames(); ign.push(...(await page.evaluate(() => window.__ct.S.games.map(g => String(g.opp).toLowerCase()))));
      const bad = new Map(); const see = async where => { for (const x of await visibleEnglish(page, ign)) if (!BRAND.test(x)) { const e = bad.get(x) || new Set(); e.add(where); bad.set(x, e); } };
      for (const r of ['today', 'train', 'openings', 'games', 'me', 'settings', 'settings-training', 'settings-board', 'settings-look', 'settings-sound', 'settings-games', 'settings-language', 'settings-data', 'settings-engine', 'week', 'villains', 'intro-1', 'intro-2', 'intro-3', 'intro-4', 'scout', 'rush', 'vision', 'trophies', 'import', 'dragon', 'white', 'warmup', 'tr-mine', 'boss', 'spar', 'models']) { await go(page, r, r === 'today' ? 2200 : 1500); await see(r); }
      // Play the coach: setup, the game, a first move, the resign bar
      await go(page, 'play', 1800); await see('play'); await page.click('#go').catch(() => {}); await sleep(page, 3500); await see('play-game'); await mv(1); await sleep(page, 3500); await see('play-move'); await page.click('#resign').catch(() => {}); await sleep(page, 400); await see('play-resign');
      // learning a line: a wrong move first
      await go(page, 'dragon', 1500); await page.evaluate(() => { const d = document.querySelector('#opchapters details.tgroup'); if (d) d.open = true; }); await page.click('main a.item[data-p]').catch(() => {}); await sleep(page, 1500); await see('learn'); await mv(9); await sleep(page, 900); await see('learn-wrong');
      // Board vision and Rush: a first prompt each
      for (const k of ['sq', 'col', 'kn', 'att', 'loose']) { await go(page, 'vision', 1200); await page.click(`[data-v="${k}"]`).catch(() => {}); await sleep(page, 2500); await see('vision-' + k); }
      await go(page, 'rush', 1200); await page.click('main .list > .item').catch(() => {}); await sleep(page, 2500); await see('rush-run'); await mv(0); await sleep(page, 800); await see('rush-move');
      await go(page, 'endgames', 1500); await see('endgames'); await page.click('#mine').catch(() => {}); await sleep(page, 2500); await see('your-endgames'); await mv(2); await sleep(page, 3000); await see('your-endgames-move');
      await go(page, 'analysis', 2000); await see('analysis');
      const list = [...bad].map(([t, w]) => `${t.slice(0, 90)} @${[...w].slice(0, 2).join(',')}`);
      check(dev, 'no English left on these Hebrew screens and flows', list.length === 0, list.slice(0, 4).join(' | '));
      if (list.length) console.log('English left in Hebrew:\n' + list.join('\n'));
    } catch (e) { check(dev, 'run finished', false, String(e).slice(0, 160)); }
    check(dev, 'no console errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
    await ctx.close();
  }

  console.table(rows);
  if (fails.length) console.log('FAILED:\n' + fails.join('\n'));
  return fails.length;
}
