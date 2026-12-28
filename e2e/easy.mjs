// The easy questions of "Count the swap", "His threats" and "Punish his mistake" (data/easy-*.json), on the phone in English and Hebrew: a
// player at 450 gets them and can answer them; a player at 1500 gets the usual ones and the easy files are never asked for.
//   CT_E2E=easy node e2e/run.mjs   (CT_ONLY=phone-en picks one, CT_SHOTS=dir keeps the screenshots elsewhere)
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch, openApp, errors, noHorizontalScroll, SHOTS } from './helpers.mjs';
import { measure } from './uirules.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const DRILLS = [['swap', 'swapdrill'], ['thr', 'thrdrill'], ['pun', 'pundrill']];

export async function easy({ url, browser: given } = {}) {
  const browser = given || await chromium.launch(), fails = [], dir = process.env.CT_SHOTS || SHOTS;
  mkdirSync(dir, { recursive: true });
  for (const lang of ['en', 'he']) {
    const dev = `phone-${lang}`;
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(dev)) continue;
    for (const elo of [450, 1500]) {
      const L = await launch({ phone: true, lang, baseURL: url, browser });
      await L.page.context().route(/^https?:\/\/([^/]*\.)?(chess\.com|lichess\.org|lichess\.ovh)\//, r => r.abort()); // no outside service from a test
      const { page } = L, errs = errors(page), asked = [];
      page.on('request', r => { if (/data\/easy-/.test(r.url())) asked.push(r.url().split('/').pop()); });
      const fail = (what, detail = 'is not so') => { fails.push(`${dev} ${elo} ${what}: ${detail}`); console.log(`FAIL ${dev} ${elo} ${what}: ${detail}`); };
      const check = (ok, what, detail) => { if (!ok) fail(what, detail); };
      const rules = async name => {
        await sleep(600); await page.screenshot({ path: join(dir, `easy-${dev}-${elo}-${name}.png`) });
        const m = await measure(page), s = await noHorizontalScroll(page);
        if (m.english.length) fail(name, `English in Hebrew: ${m.english.join(' | ')}`);
        if (m.clipped.length) fail(name, `a button's words are cut: ${m.clipped.join(' | ')}`);
        if (!s.ok) fail(name, 'sideways scroll');
      };
      const move = u => page.evaluate(x => window.__tb.handle({ type: 'validateMoveInput', squareFrom: x.slice(0, 2), squareTo: x.slice(2, 4), promotion: x[4] || 'q' }), u);
      // one answer to the question shown: the right one, or (right false) a wrong one that needs no engine where there is one
      const answer = async (key, right) => {
        const it = await page.evaluate(() => { const a = window.__ct.asking; return { net: a.net, kind: a.kind, move: a.move, answer: a.answer }; });
        if (key === 'swap') return page.evaluate(([net, ok]) => [...document.querySelectorAll('#view button[data-n]')].find(b => (+b.dataset.n === net) === ok).click(), [it.net, right]);
        if (key === 'thr') return !right && it.kind === 'threat' ? page.click('#nothr') : it.kind === 'none' ? page.click('#nothr') : move(it.move);
        return it.kind === 'control' ? page.click('#nothing') : move(it.answer); // (a quiet position from his games stays among them)
      };
      try {
        await openApp(page, 'today', { wait: 1500 });
        await page.evaluate(n => { const c = window.__ct; for (const g of c.S.games) g.myElo = n; Object.assign(c.S.meta, { selfRating: n, unrated: false, swapDrill: {}, thrDrill: {}, convDrill: {} }); delete c.S.meta.puz; }, elo);
        for (const [key, route] of DRILLS) {
          await page.evaluate(x => { location.hash = x; }, route);
          await page.waitForFunction(k => !!document.body.dataset[k], key, { timeout: 90000 }); await sleep(900);
          // the question shown: at 450 an easy one (a quiet position of "Punish his mistake" from his games, a control, stays among them)
          let easyOnes = 0;
          const look = async () => {
            const q = await page.evaluate(() => { const a = window.__ct.asking; return { id: a.id, easy: !!(a.level || a.easy || a.src === 'easy'), rating: a.level || a.rating, kind: a.kind }; });
            console.log(`${dev} ${elo} ${key}: ${JSON.stringify(q)}`);
            if (q.kind === 'control') return;
            check(q.easy === (elo === 450), `${key}: the question`, JSON.stringify(q));
            if (elo === 450) { check(q.rating < 1000, `${key}: near his level`, JSON.stringify(q)); easyOnes += q.easy ? 1 : 0; }
          };
          await look();
          await rules(`${key}-1`);
          if (elo !== 450) continue;
          for (let n = 1; n <= 3; n++) { // two right answers and one wrong: each shows its verdict and Next, and another question follows
            const id = await page.evaluate(k => document.body.dataset[k], key);
            await answer(key, n !== 2 || key === 'pun');
            await page.waitForSelector('#nx', { timeout: 90000 });
            await rules(`${key}-${n}-answered`);
            await page.click('#nx');
            if (n === 3) break;
            await page.waitForFunction(([k, x]) => document.body.dataset[k] && document.body.dataset[k] !== x, [key, id], { timeout: 90000 }); await sleep(900);
            await rules(`${key}-${n + 1}`);
            await look();
          }
          check(easyOnes > 0, `${key}: an easy question among the three`);
        }
        if (elo === 1500) check(!asked.length, 'no easy file is asked for', asked.join(' '));
        if (errs.list.length) fail('page errors', errs.list.slice(0, 3).join(' | '));
      } catch (e) { await page.screenshot({ path: join(dir, `easy-${dev}-${elo}-crash.png`) }).catch(() => {}); fail('crash', e.message.split('\n')[0]); }
      await L.close();
    }
  }
  if (!given) await browser.close();
  return fails.length;
}
