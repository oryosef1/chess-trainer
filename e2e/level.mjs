// A player under 1000 (js/level.js), on the phone in English and Hebrew: the coach names his level, the drills start near it, five misses in a
// row are answered with one sentence, the warm-up is easy. The dev player's games with their rating set to a beginner's.
//   CT_E2E=level node e2e/run.mjs   (CT_ONLY=phone-en picks one, CT_SHOTS=dir keeps the screenshots elsewhere)
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch, openApp, errors, noHorizontalScroll, SHOTS } from './helpers.mjs';
import { measure } from './uirules.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function level({ url, browser: given } = {}) {
  const browser = given || await chromium.launch(), fails = [], dir = process.env.CT_SHOTS || SHOTS;
  mkdirSync(dir, { recursive: true });
  for (const lang of ['en', 'he']) {
    const dev = `phone-${lang}`;
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(dev)) continue;
    const L = await launch({ phone: true, lang, baseURL: url, browser });
    await L.page.context().route(/^https?:\/\/([^/]*\.)?(chess\.com|lichess\.org|lichess\.ovh)\//, r => r.abort()); // no outside service from a test
    const { page } = L, errs = errors(page);
    const fail = (what, detail = 'is not so') => { fails.push(`${dev} ${what}: ${detail}`); console.log(`FAIL ${dev} ${what}: ${detail}`); };
    const check = (ok, what, detail) => { if (!ok) fail(what, detail); };
    const shot = name => page.screenshot({ path: join(dir, `level-${dev}-${name}.png`) });
    const rules = async (name, scrolls = false) => {
      await sleep(600); await shot(name);
      const m = await measure(page), s = await noHorizontalScroll(page);
      console.log(`${dev} ${name}: ${m.words} words`);
      if (m.english.length) fail(name, `English in Hebrew: ${m.english.join(' | ')}`);
      if (m.clipped.length) fail(name, `a button's words are cut: ${m.clipped.join(' | ')}`);
      if (!scrolls && m.under.length) fail(name, `under the bottom bar: ${m.under.join(' | ')}`);
      if (!s.ok) fail(name, 'sideways scroll');
    };
    const hash = async h => { await page.evaluate(x => { location.hash = x; }, h); await sleep(900); };
    const text = () => page.evaluate(() => document.querySelector('#view').textContent);
    // five wrong answers of a drill, then the sixth question carries the sentence. wrong(): give one wrong answer to the question shown
    const fiveMisses = async (key, wrong) => {
      for (let n = 0; n < 5; n++) {
        await page.waitForFunction(k => !!document.body.dataset[k], key, { timeout: 60000 }); await sleep(700);
        check(!(await page.$('#easier')), `${key} miss ${n}: nothing is said before five`);
        const id = await page.evaluate(k => document.body.dataset[k], key);
        await wrong();
        await page.waitForSelector('#nx', { timeout: 90000 });
        await page.click('#nx');
        await page.waitForFunction(([k, x]) => document.body.dataset[k] !== x, [key, id], { timeout: 60000 });
      }
      await page.waitForSelector('#easier', { timeout: 30000 }).catch(() => fail(`${key}: after five misses`, 'nothing is said'));
      await rules(`${key}-easier`);
    };
    try {
      await openApp(page, 'today', { wait: 1500 });
      await page.evaluate(() => { const c = window.__ct; for (const g of c.S.games) g.myElo = 450; c.S.meta.selfRating = 450; c.S.meta.unrated = false; });

      await hash('play');
      await page.waitForSelector('#go', { timeout: 30000 });
      check((await text()).includes('450'), 'the coach names his level', (await text()).slice(0, 200));
      check(!!(await page.$('#estimate')), 'it says the rating is an estimate');
      await rules('play-setup', true); // (a setup page that scrolls)
      await page.click('#go');
      for (let k = 0, moved = 0; k < 20 && moved < 5; k++) { // (a few moves; whatever the coach stops with is answered)
        await page.waitForFunction(() => (window.__tb && window.__tb.inputOn) || document.querySelector('#gact button:not(#resign)'), null, { timeout: 90000 });
        if (await page.$('#showask')) { await shot(`play-threat-${k}`); await page.click('#showask'); await sleep(500); await shot(`play-threat-${k}-said`); continue; }
        if (await page.$('#gact button:not(#resign)')) { await page.click('#gact button:not(#resign)'); await sleep(900); continue; }
        const done = await page.evaluate(() => {
          const tb = window.__tb, ms = tb.chess.moves({ verbose: true }), want = ['e4', 'Nf3', 'Bc4', 'd3', 'Nc3', 'h3'];
          const m = want.map(w => ms.find(x => x.san === w)).find(Boolean) || ms[0];
          if (!m) return false;
          tb.handle({ type: 'validateMoveInput', squareFrom: m.from, squareTo: m.to, promotion: 'q' });
          return true;
        });
        if (!done) break;
        moved++; await sleep(1500);
      }
      await shot('play-game');

      // below 1000 a won game is not taken from him: "Play on" lets him win it (a queen and two pieces up, ten moves in)
      await hash('today');
      await page.evaluate(() => {
        const key = Object.keys(localStorage).find(k => k.startsWith('coachSave:'));
        const sans = 'e4 d5 exd5 Qxd5 Nc3 Qxd2+ Bxd2 Bh3 gxh3 Nc6 Nf3 Nd4 Nxd4 e6 Bg2 a6 Qe2 h6 O-O-O b6'.split(' ');
        localStorage.setItem(key, JSON.stringify({ color: 'w', mode: 'exam', routine: false, clock: null, sans, myTime: 0, hisTime: 0, at: Date.now() }));
      });
      await hash('play');
      await page.click('#resume');
      const turn = () => page.waitForFunction(() => (window.__tb && window.__tb.inputOn) || document.querySelector('#playon, #again'), null, { timeout: 90000 });
      const quiet = () => page.evaluate(() => {
        const tb = window.__tb, ms = tb.chess.moves({ verbose: true });
        const m = ['a3', 'h4', 'b3', 'a4', 'Kb1', 'h5'].map(w => ms.find(x => x.san === w)).find(Boolean) || ms[0];
        tb.handle({ type: 'validateMoveInput', squareFrom: m.from, squareTo: m.to, promotion: 'q' });
      });
      for (let k = 0; k < 4; k++) { await turn(); if (await page.$('#playon, #again')) break; await quiet(); await sleep(1500); }
      check(!!(await page.$('#playon')) && !!(await page.$('#takewin')), 'a won game offers to play on', (await text()).slice(-300));
      if (await page.$('#playon')) {
        await rules('play-on', true);
        await page.click('#playon'); await sleep(500);
        for (let k = 0; k < 4; k++) { await turn(); if (await page.$('#playon, #again')) break; await quiet(); await sleep(1500); }
        check(!(await page.$('#playon, #again')), 'after "Play on" the game goes on to the end', (await text()).slice(-300));
      }

      await hash('bcdrill');
      await page.waitForFunction(() => !!document.body.dataset.bc, null, { timeout: 90000 });
      await rules('bc-first');
      check((await text()).includes('450'), '"Is it safe?" starts at his level', (await text()).slice(0, 120));
      await fiveMisses('bc', async () => {
        const kind = await page.evaluate(() => window.__ct.bcAsking.kind);
        if (kind === 'blunder') return page.click('#safe'); // (it is not)
        await page.evaluate(() => { const tb = window.__tb, m = tb.chess.moves({ verbose: true })[0]; tb.handle({ type: 'validateMoveInput', squareFrom: m.from, squareTo: m.to, promotion: 'q' }); });
      });

      await hash('swapdrill');
      await page.waitForFunction(() => !!document.body.dataset.swap, null, { timeout: 90000 });
      await fiveMisses('swap', async () => {
        await page.evaluate(() => [...document.querySelectorAll('#view button[data-n]')].find(b => +b.dataset.n !== window.__ct.asking.net).click());
      });

      await hash('slow');
      await page.waitForFunction(() => window.__ct.slowNow && window.__tb && window.__tb.inputOn, null, { timeout: 90000 });
      const p = await page.evaluate(() => ({ id: window.__ct.slowNow.id, rating: window.__ct.slowNow.rating, moves: window.__ct.slowNow.moves.length }));
      console.log(`${dev} warm-up first: ${JSON.stringify(p)}`);
      check(!p.rating || p.rating < 1000, 'the warm-up is easy', JSON.stringify(p));
      check(p.moves <= 4, 'at most two moves of his', JSON.stringify(p));
      await rules('slow-first');
      if (errs.list.length) fail('page errors', errs.list.slice(0, 3).join(' | '));
    } catch (e) { await shot('crash').catch(() => {}); fail('crash', e.message.split('\n')[0]); }
    await L.close();
  }
  if (!given) await browser.close();
  return fails.length;
}
