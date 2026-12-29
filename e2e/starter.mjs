// The starter repertoire (docs/specs/2026-12-22-starter-repertoire.md): English and Hebrew, on the phone and on the 3440 px monitor.
//   1. a fresh profile with no personal tree (?dev&fresh): Openings shows "Starter repertoire — White" and the two Black trees, the switch says Starter
//      (My own is off: he has none), each tree's page lists its lines under their groups, the whole thing has no sideways scroll and in Hebrew no English
//   2. he learns the first line (guided, a quiz, from memory, the plan): the quiz is asked, the piece is learned, its move cards are made
//   3. a line page with a trap card (Legal's mate): the trap is shown
//   4. The owner's profile (CT_BACKUP): his own trees are on Openings, no starter tree; the switch to Starter shows the starter trees and keeps his own picks and
//      progress; the switch back gives his trees again
//   CT_E2E=starter npm run e2e      (shots: e2e/shots/starter-*.png)
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const ct = (page, fn, arg) => page.evaluate(fn, arg);
const HE = /[֐-׿]/;
const go = async (page, h, ms = 900) => { await page.evaluate(x => { location.hash = x; }, h); await page.waitForTimeout(ms); };
const play = (page, from, to) => page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [from, to]);
const playSan = async (page, fen, san) => { const m = new Chess(fen).move(san); await play(page, m.from, m.to); };
const posOf = fen => fen.split(' ').slice(0, 3).join(' ');
const cardsAt = (page, pos) => ct(page, pos => { const out = []; for (const T of __ct.allTrees()) { const reg = __ct.regOf(T); for (const id of reg.byPos.get(pos) || []) out.push({ tree: T.key, id, san: reg.cards.get(id).san }); } return out; }, pos);
const names = page => ct(page, () => __ct.activeTrees().map(T => T.name));

async function learnFirst(page, lang) {
  let quiz = 0, quizHe = true, planAsked = 0;
  for (let i = 0; i < 160; i++) {
    if (await page.$('#nx')) break;
    if (await page.$('#qopts')) {
      if (await page.$('#qopts[data-plan]')) planAsked++; else quiz++; // the plan's question takes one tap
      if (lang === 'he') { const t = await page.innerText('#view'); if (!HE.test(t) || (await visibleEnglish(page, opponentNames())).length) quizHe = false; }
      for (const b of await page.$$('#qopts button')) { if (await page.$('#qnext, #nx')) break; await b.click().catch(() => {}); await sleep(150); }
      if (await page.$('#qnext')) await page.click('#qnext'); await sleep(300); continue;
    }
    if (await page.$('#go2')) { await page.click('#go2'); await sleep(300); continue; }
    const s = await page.evaluate(() => { const tb = window.__tb; return tb && tb.inputOn && document.querySelector('#msg') ? tb.fen() : null; });
    if (s) { const cs = await cardsAt(page, posOf(s)); if (cs.length) { await playSan(page, s, cs[0].san); await sleep(500); continue; } }
    await sleep(300);
  }
  return { done: !!(await page.$('#nx')), quiz, quizHe, planAsked };
}

export async function starter({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  const fails = [];
  const check = (where, name, ok, info = '') => { if (!ok) fails.push(`${where} ${name}: ${String(info).replace(/\n/g, ' | ').slice(0, 300)}`); console.log(`${ok ? 'ok  ' : 'FAIL'} ${where} ${name}`); return ok; };
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null;

  for (const wide of [false, true]) for (const lang of ['en', 'he']) {
    const where = `${wide ? 'wide' : 'phone'}-${lang}`;
    if (only && !only.includes(where)) continue;
    const he = lang === 'he', ign = opponentNames();
    const sweep = async (page, what, sel = 'body') => {
      if (!wide) { const sc = await noHorizontalScroll(page); check(where, `${what}: no horizontal scroll`, sc.ok, `${sc.scrollWidth}>${sc.clientWidth}`); }
      if (he) { await page.waitForTimeout(500); const en = (await visibleEnglish(page, ign, sel)).filter(x => !/^[\w-]+$/.test(x)); check(where, `${what}: no English left`, !en.length, JSON.stringify(en.slice(0, 6))); }
    };

    /* 1 + 2 + 3: a fresh profile */
    {
      const { page, close } = await launch({ phone: !wide, wide, lang, baseURL: url, browser, leadin: null });
      const errs = errors(page);
      try {
        await page.goto(`${url}/?dev&fresh#openings`);
        await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 });
        await page.waitForTimeout(1200);
        const st = await ct(page, () => ({ trees: __ct.activeTrees().map(T => ({ name: T.name, key: T.key, n: T.P.length, side: T.side })), rep: __ct.S.meta.rep || null, mode: __ct.S.meta.repMode || null }));
        check(where, 'a fresh profile has the three starter trees', st.trees.length === 3 && st.trees.every(t => t.name.startsWith('Starter repertoire')) && !st.rep, JSON.stringify(st));
        check(where, 'White: 42 lines, Black vs 1.e4: 11, Black vs 1.d4: 7 (60 in all)', st.trees.map(t => t.n).join() === '42,11,7', JSON.stringify(st.trees.map(t => t.n)));
        check(where, 'the White tree is called "Starter repertoire — White", the Black ones "— Black"', st.trees.some(t => t.name === 'Starter repertoire — White') && st.trees.filter(t => /^Starter repertoire — Black/.test(t.name)).length === 2, JSON.stringify(st.trees.map(t => t.name)));
        const cards = await page.$$eval('#oprows a.oprow', as => as.map(a => a.textContent.replace(/\s+/g, ' ').trim()));
        check(where, 'Openings shows three opening rows', cards.length === 3, JSON.stringify(cards));
        if (he) check(where, 'the cards are in Hebrew', cards.every(c => HE.test(c)) && cards.some(c => /רפרטואר המתחילים/.test(c)), JSON.stringify(cards));
        const sw = await ct(page, () => { const on = document.querySelector('#repmode [data-rm="starter"]'), own = document.querySelector('#repmode [data-rm="own"]'); return on && own ? { starter: on.getAttribute('aria-pressed'), ownDisabled: own.disabled, ownPressed: own.getAttribute('aria-pressed') } : null; });
        check(where, 'the switch on Openings: Starter is on, My own is off (he has none)', !!sw && sw.starter === 'true' && sw.ownPressed === 'false' && sw.ownDisabled, JSON.stringify(sw));
        await sweep(page, 'Openings');
        await shot(page, `starter-openings-${where}`);

        // a word a newcomer may not know: a tap on it says what it means (js/words.js), the next tap closes it. Only for a new
        // profile below 1200: this one is not (no madeAt), so first nothing is drawn, then he becomes one.
        const lines = () => page.evaluate(() => CSS.highlights?.get('word')?.size || 0);
        const before = await ct(page, () => ({ madeAt: __ct.S.meta.madeAt || null, self: __ct.S.meta.selfRating || null }));
        check(where, 'a profile that is not new gets no word help', !before.madeAt && await lines() === 0, `${JSON.stringify(before)} ${await lines()}`);
        await ct(page, () => { __ct.S.meta.madeAt = Date.now(); __ct.S.meta.selfRating = 800; });
        await page.evaluate(() => { const d = document.querySelector('#repmode').closest('details'); if (d) d.open = true; document.querySelector('#repmode h3').scrollIntoView({ block: 'center' }); });
        await page.waitForTimeout(600);
        const at = await page.evaluate(() => {
          const h = document.querySelector('#repmode h3');
          const w = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
          for (let n = w.nextNode(); n; n = w.nextNode()) { const m = n.nodeValue.match(/repertoire|רפרטואר/i); if (!m) continue; const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); const b = r.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, lined: CSS.highlights?.get('word')?.size || 0 }; }
          return null;
        });
        await page.waitForTimeout(300);
        if (at) await page.mouse.click(at.x, at.y);
        const tip = await page.evaluate(() => document.querySelector('#wordtip')?.textContent || '');
        check(where, 'a tap on "repertoire" says what it means', !!at && at.lined > 0 && (he ? /^רפרטואר: / : /^Repertoire: /).test(tip), `${JSON.stringify(at)} ${tip}`);
        await shot(page, `starter-word-${where}`);
        await page.mouse.click(5, 300);
        check(where, 'the next tap closes it', !(await page.$('#wordtip')), '');
        await ct(page, b => { if (b.madeAt) __ct.S.meta.madeAt = b.madeAt; else delete __ct.S.meta.madeAt; if (b.self) __ct.S.meta.selfRating = b.self; else delete __ct.S.meta.selfRating; }, before);

        await go(page, 'week', 800);
        const back = await page.getAttribute('.topbar button.x', 'aria-label');
        check(where, 'the back button is named in the page\'s language', back === (he ? 'חזרה' : 'Back'), back);

        for (const [route, key, expect] of [['white', 'white', /Italian|Petrov|Alapin/], ['caro', 'caro', /Two Knights|Berlin|Scotch/], ['dtree', 'd', /Queen's Gambit|London/]]) {
          await go(page, route, 1000);
          await page.evaluate(() => { for (const d of document.querySelectorAll('#view details.tgroup')) d.open = true; }); // (the chapters are closed rows)
          await page.waitForTimeout(300);
          const t = await page.innerText('#view');
          const lines = await page.$$eval('a[data-p]', as => as.length);
          check(where, `#${route}: the starter lines are listed (${lines})`, lines === (await ct(page, k => __ct.TREES[k].P.length, key)) && (he ? HE.test(t) : expect.test(t)), `${lines} lines; ${t.slice(0, 100).replace(/\n/g, ' | ')}`);
          if (route === 'white') { await sweep(page, `#${route}`); await shot(page, `starter-white-tree-${where}`); }
          else await sweep(page, `#${route}`);
        }

        /* 3 a line with a trap: Legal's mate */
        await go(page, 'whiteline-sw-it-d6', 1400);
        await page.click('#lmore > summary'); await page.waitForTimeout(400); // (the plan and the trap sit behind "More")
        const trap = await page.evaluate(() => ({ has: /trap to know|מלכודת/i.test(document.querySelector('#view').innerText), demo: !!document.querySelector('#trap .dp, #trap button, #trap .demo'), plan: /plan from here|התוכנית מכאן/i.test(document.querySelector('#view').innerText) }));
        check(where, 'the Legal\'s mate line page shows its plan and a trap card', trap.has && trap.plan && trap.demo, JSON.stringify(trap));
        await sweep(page, 'a line page with a trap');
        await shot(page, `starter-trap-${where}`);

        /* 2 learn the first line */
        await go(page, 'white', 900);
        await page.click('#learn');
        const L = await learnFirst(page, lang);
        check(where, 'he learned the first line (guided, a quiz, from memory, the plan)', L.done && L.quiz >= 1 && L.planAsked >= 1, JSON.stringify(L));
        if (he) check(where, 'the quiz is in Hebrew', L.quizHe);
        const after = await ct(page, () => ({ marker: !!__ct.S.deck['k-sw-trunk'], cards: Object.keys(__ct.S.cards.white || {}).length, next: (__ct.treeNext(__ct.TREES.white) || {}).id }));
        check(where, 'the line is learned: its marker and its move cards exist, and the next line is offered', after.marker && after.cards >= 2 && /^sw-/.test(after.next || ''), JSON.stringify(after));
        await shot(page, `starter-learned-${where}`);
        check(where, 'no page or console error', errs.list.length === 0, errs.list.join(' | '));
      } catch (e) { check(where, 'the fresh-profile walk ran', false, e.message.split('\n')[0]); }
      await close();
    }

    /* 4 the owner's profile */
    if (!backup) { if (!wide && lang === 'en') console.log('starter: no CT_BACKUP, the owner\'s profile is not checked'); continue; }
    {
      const { page, close } = await launch({ phone: !wide, wide, lang, baseURL: url, browser, leadin: null });
      const errs = errors(page);
      try {
        await openApp(page, 'today'); await loadBackup(page, backup);
        await go(page, 'openings', 1500);
        const before = await ct(page, () => ({ names: __ct.activeTrees().map(T => T.name), rep: JSON.stringify(__ct.S.meta.rep), cards: Object.fromEntries(Object.entries(__ct.S.cards).map(([k, v]) => [k, Object.keys(v).length]).filter(([, n]) => n)), deck: Object.keys(__ct.S.deck).length }));
        check(where, 'owner: his own trees, no starter tree', before.names.length >= 3 && before.names.every(n => !/Starter/.test(n)) && /dragon/.test(before.rep), JSON.stringify(before.names));
        const sw0 = await ct(page, () => { const s = document.querySelector('#repmode [data-rm="starter"]'), o = document.querySelector('#repmode [data-rm="own"]'); return s && o ? { s: s.getAttribute('aria-pressed'), o: o.getAttribute('aria-pressed'), od: o.disabled } : null; });
        check(where, 'owner: the switch is on My own', !!sw0 && sw0.o === 'true' && sw0.s === 'false' && !sw0.od, JSON.stringify(sw0));
        await sweep(page, 'the owner\'s Openings'); await shot(page, `starter-or-own-${where}`);
        await page.evaluate(() => document.querySelector('#repmode [data-rm="starter"]').click()); await page.waitForTimeout(900);
        const mid = await ct(page, () => ({ names: __ct.activeTrees().map(T => T.name), rep: JSON.stringify(__ct.S.meta.rep), mode: __ct.S.meta.repMode, najdorf: __ct.prepTrees().length }));
        check(where, 'owner: Starter shows the three starter trees, and his own picks are unchanged', mid.names.length === 3 && mid.names.every(n => /^Starter repertoire/.test(n)) && mid.rep === before.rep && mid.mode === 'starter', JSON.stringify(mid));
        check(where, 'owner: the Open Sicilian goes with his own White, so Starter has no prep', mid.najdorf === 0, String(mid.najdorf));
        await sweep(page, 'owner on Starter'); await shot(page, `starter-or-starter-${where}`);
        await go(page, 'white', 900);
        check(where, 'owner: the White tree page lists the starter lines', (await page.$$eval('a[data-p]', as => as.length)) === 42);
        await go(page, 'openings', 900);
        await page.evaluate(() => document.querySelector('#repmode [data-rm="own"]').click()); await page.waitForTimeout(900);
        const back = await ct(page, () => ({ names: __ct.activeTrees().map(T => T.name), cards: Object.fromEntries(Object.entries(__ct.S.cards).map(([k, v]) => [k, Object.keys(v).length]).filter(([, n]) => n)), deck: Object.keys(__ct.S.deck).length, mode: __ct.S.meta.repMode }));
        check(where, 'owner: back on My own his trees are back, with his cards and progress as they were', JSON.stringify(back.names) === JSON.stringify(before.names) && back.mode === 'own' && JSON.stringify(back.cards) === JSON.stringify(before.cards) && back.deck === before.deck, JSON.stringify({ n: back.names, c: back.cards, b: before.cards }));
        check(where, 'no page or console error', errs.list.length === 0, errs.list.join(' | '));
      } catch (e) { check(where, 'the owner\'s walk ran', false, e.message.split('\n')[0]); }
      await close();
    }
  }
  if (fails.length) { console.log(`\nstarter: ${fails.length} failed`); for (const f of fails) console.log('  ' + f); }
  return fails.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await starter({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
