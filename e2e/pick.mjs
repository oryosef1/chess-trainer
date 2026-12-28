// Choose your openings (docs/specs/2026-12-28-choose-openings.md): a fresh starter profile, phone and computer, English and Hebrew.
//   1. it learns the first line of 1...e5 (there before any choice), then picks the Queen's Gambit, the Sicilian and the King's Indian
//   2. learns the first line of each and reviews it; with both White openings on, 1.e4 where 1.d4 is asked is not a miss
//   3. goes back to the sets it had: the old progress is there, and the new sets' progress is kept; chooses them again
//   CT_E2E=pick npm run e2e      (CT_ONLY=phone-en picks devices; CT_SHOTS=<dir> saves the screens)
import { chromium } from 'playwright';
import { Chess } from '../lib/chess.js';
import { launch, errors, visibleEnglish, opponentNames } from './helpers.mjs';

const DEVICES = [['phone-en', true, 'en'], ['phone-he', true, 'he'], ['wide-en', false, 'en'], ['wide-he', false, 'he']];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const posOf = fen => fen.split(' ').slice(0, 3).join(' ');

export async function pick({ url, browser }) {
  let fails = 0;
  const check = (name, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !extra ? '' : '  <= ' + String(extra).replace(/\n/g, ' | ').slice(0, 400)}`); };
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null, shots = process.env.CT_SHOTS;
  for (const [dev, phone, lang] of DEVICES) {
    if (only && !only.includes(dev)) continue;
    const en = lang === 'en', { page, close } = await launch({ phone, wide: !phone, lang, baseURL: url, browser, leadin: null }), errs = errors(page), ign = opponentNames();
    const go = async (h, ms = 900) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(ms); };
    const tap = async sel => { await page.waitForSelector(sel, { timeout: 8000 }); await page.evaluate(q => document.querySelector(q)?.scrollIntoView({ block: 'center' }), sel); await sleep(150); if (phone) await page.tap(sel); else await page.click(sel); };
    const snap = async (name, fullPage = true) => { if (shots) await page.screenshot({ path: `${shots}/pick-${dev}-${name}.png`, fullPage }); };
    const noEnglish = async what => { if (en) return; await sleep(400); const left = (await visibleEnglish(page, ign, '#view')).filter(x => !/^[\w-]+$/.test(x)); check(`${dev} ${what}: no English left`, !left.length, JSON.stringify(left.slice(0, 6))); };
    const fits = async what => check(`${dev} ${what}: no sideways scroll`, !(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));
    const state = () => page.evaluate(() => { const c = window.__ct; return { on: c.activeTrees().map(T => T.key).sort().join(), gambits: c.S.meta.gambits || null, cards: Object.fromEntries(['white', 'qg', 'caro', 'dragon', 'd', 'kid'].map(k => [k, JSON.stringify(c.S.cards[k] || {})])) }; });
    const rows = () => page.$$eval('#oprows a.oprow', a => a.map(x => x.innerText.replace(/\s+/g, ' ').trim()));
    const checked = () => page.$$eval('button[data-pick]', b => b.filter(x => x.getAttribute('aria-checked') === 'true').map(x => x.dataset.pick).join());
    // the cards of one tree at a position
    const cardsAt = (key, pos) => page.evaluate(([key, pos]) => { const c = window.__ct, reg = c.regOf(c.TREES[key]); return (reg.byPos.get(pos) || []).map(id => ({ id, san: reg.cards.get(id).san })); }, [key, pos]);
    const playSan = async (fen, san) => { const m = new Chess(fen).move(san); await page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [m.from, m.to]); };
    const board = () => page.evaluate(() => { const tb = window.__tb; return { on: !!tb && tb.inputOn && !!document.querySelector('#msg'), fen: tb ? tb.fen() : '', warn: !!document.querySelector('#msg.warn') }; });
    // every card of one tree is due today, the others tomorrow
    const dueOnly = key => page.evaluate(key => { const c = window.__ct, today = c.nowCtx().today, y = c.CD.addDays(today, -1), t = c.CD.addDays(today, 1); for (const T of c.allTrees().filter(x => !x.prep)) for (const k of Object.values(c.cardsOf(T))) { k.due = T.key === key ? y : t; delete k.at; } }, key);
    const FIRST = new Chess().fen();
    // the other White opening's first move, at the start: said, not a miss, still his move
    const other = async (what, key, san) => {
      const b = await board(), before = (await state()).cards[key];
      await playSan(b.fen, san); await sleep(900);
      const a = await board();
      check(`${dev} ${what}: ${san} there is named as the other opening, and it is still his move`, a.warn && a.on && posOf(a.fen) === posOf(b.fen) && before === (await state()).cards[key], JSON.stringify(a));
    };
    const learn = async (key, route, otherSan) => {
      await go(route); await snap(`${key}-page`); await noEnglish(`#${route}`); await fits(`#${route}`);
      await tap('#learn'); await sleep(800);
      let tried = false;
      for (let i = 0; i < 200; i++) {
        if (await page.$('#nx')) break;
        if (await page.$('#qopts')) { for (const b of await page.$$('#qopts button')) { if (await page.$('#qnext, #nx')) break; await b.click().catch(() => {}); await sleep(150); } if (await page.$('#qnext')) await page.click('#qnext'); await sleep(300); continue; }
        if (await page.$('#go2')) { await page.click('#go2'); await sleep(300); continue; }
        const b = await board();
        if (b.on) {
          const cs = await cardsAt(key, posOf(b.fen));
          if (cs.length) {
            if (otherSan && !tried && posOf(b.fen) === posOf(FIRST)) { tried = true; await other(`learning ${key}`, key, otherSan); await snap(`${key}-other`, false); await noEnglish('the other-opening message'); }
            await playSan(b.fen, cs[0].san); await sleep(500); continue;
          }
        }
        await sleep(300);
      }
      const n = Object.keys(JSON.parse((await state()).cards[key])).length;
      check(`${dev} ${key}: the first line was learned as its own cards`, !!(await page.$('#nx')) && n >= 1, String(n));
      if (otherSan) check(`${dev} ${key}: the other opening's move was tried while learning`, tried);
    };
    const review = async (key, route, otherSan) => {
      await dueOnly(key); await go(route); await tap('#rev'); await sleep(900);
      let asked = 0, tried = false;
      for (let i = 0; i < 60 && asked < 8; i++) {
        if (await page.$('#nx')) break;
        const b = await board(); if (!b.on) { await sleep(300); continue; }
        const cs = await cardsAt(key, posOf(b.fen)); if (!cs.length) break;
        if (otherSan && !tried && posOf(b.fen) === posOf(FIRST)) { tried = true; await other(`reviewing ${key}`, key, otherSan); }
        await playSan(b.fen, cs[0].san); asked++; await sleep(900);
      }
      const cards = Object.values(JSON.parse((await state()).cards[key]));
      check(`${dev} ${key}: reviewed, with no lapse`, asked >= 1 && cards.every(c => !c.lapses), `${asked} asked`);
      if (otherSan) check(`${dev} ${key}: the start was asked and the other move tried`, tried);
    };
    // (a wait after the page opens: a second tap at the link's place in the same moment is a double tap, which the app drops)
    const choose = async (...ids) => { await go('openings', 700); await tap('#opchoose a'); await page.waitForSelector('[data-page="choose"]'); await sleep(800); for (const id of ids) { await tap(`button[data-pick="${id}"]`); await sleep(500); } };

    try {
      await page.goto(`${url}/?dev&fresh#openings`);
      await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 });
      await sleep(1200);
      const s0 = await state();
      check(`${dev} a fresh profile: the three starter trees, one quiet row to choose, nothing saved`, s0.on === 'caro,d,white' && !s0.gambits && !!(await page.$('#opchoose a[href="#choose"]')) && !(await page.$('#opchoose .t2main')) && (await rows()).length === 3, JSON.stringify([s0.on, s0.gambits]));
      await snap('openings'); await noEnglish('Openings'); await fits('Openings');

      /* 1: progress in a set that is there before any choice */
      await learn('caro', 'caro');
      const old = (await state()).cards.caro;

      await choose();
      check(`${dev} the page: three groups, the three defaults chosen, no main button`, (await page.$$('section.opgroup')).length === 3 && (await checked()) === 'starter-w,starter-e4,starter-d' && !(await page.$('#view .t2main')), await checked());
      await snap('choose'); await noEnglish('the page'); await fits('the page');
      await page.evaluate(() => document.querySelector('button[data-pick="starter-w"]').click()); await sleep(500); // (aria-disabled: a tap would wait for it)
      check(`${dev} the only White opening stays on`, (await checked()) === 'starter-w,starter-e4,starter-d' && !(await state()).gambits);
      for (const id of ['starter-qg', 'starter-sic', 'starter-kid']) { await tap(`button[data-pick="${id}"]`); await sleep(600); }
      const s1 = await state();
      check(`${dev} all three chosen, at once`, (await checked()) === 'starter-w,starter-qg,starter-sic,starter-kid' && s1.on === 'dragon,kid,qg,white' && s1.cards.caro === old, JSON.stringify([await checked(), s1.on]));
      await snap('choose-all'); await noEnglish('the page with all chosen');
      await go('openings', 900);
      check(`${dev} Openings shows the four openings`, (await rows()).length === 4, JSON.stringify(await rows()));
      await snap('openings-all'); await noEnglish('Openings with all chosen'); await fits('Openings with all chosen');

      /* 2: learn and review each */
      await learn('qg', 'qg', 'e4');
      await learn('dragon', 'dragon');
      await learn('kid', 'kid');
      await review('qg', 'qg', 'e4');
      await review('dragon', 'dragon');
      await review('kid', 'kid');
      const s2 = await state();

      /* 3: back to what it had, and again */
      await choose('starter-e4', 'starter-d', 'starter-qg');
      const s3 = await state();
      check(`${dev} back: the sets it had, with the old progress`, (await checked()) === 'starter-w,starter-e4,starter-d' && s3.on === 'caro,d,white' && s3.cards.caro === old, JSON.stringify([await checked(), s3.on]));
      check(`${dev} back: the new sets keep their cards`, ['qg', 'dragon', 'kid'].every(k => s3.cards[k] === s2.cards[k] && s3.cards[k] !== '{}'));
      await go('openings', 900);
      check(`${dev} back: three openings again`, (await rows()).length === 3, JSON.stringify(await rows()));
      await go('caro');
      check(`${dev} back: the first line of 1...e5 is still learned`, await page.evaluate(() => !!window.__ct.S.deck['k-sb-trunk'] || Object.keys(window.__ct.S.cards.caro || {}).length > 0));
      await choose('starter-sic', 'starter-kid', 'starter-qg');
      const s4 = await state();
      check(`${dev} chosen again: they come back as they were`, s4.on === 'dragon,kid,qg,white' && ['qg', 'dragon', 'kid', 'caro'].every(k => s4.cards[k] === s2.cards[k]), s4.on);
      await go('today', 1200); await snap('today'); await noEnglish('Today'); await fits('Today');
      check(`${dev} no page or console error`, errs.list.length === 0, errs.list.join(' | '));
    } catch (e) { check(`${dev} the walk ran`, false, e.message.split('\n')[0]); await snap('failed'); }
    await close();
  }
  return fails;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await pick({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
