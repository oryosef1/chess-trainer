// The easy questions of "Count the swap", "His threats" and "Punish his mistake" (data/easy-*.json), on the phone in English and Hebrew: a
// player at 450 gets them and can answer them; a player at 1500 gets the usual ones and the easy files are never asked for. A saved card whose
// position a rebuilt file dropped is not due, not counted and not shown; a card of a kept position still is.
//   CT_E2E=easy node e2e/run.mjs   (CT_ONLY=phone-en picks one, CT_SHOTS=dir keeps the screenshots elsewhere)
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, openApp, errors, noHorizontalScroll, SHOTS } from './helpers.mjs';
import { measure } from './uirules.mjs';
import { thrId } from '../js/threat.js';
import { pzItemId } from '../js/conv.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const DRILLS = [['swap', 'swapdrill'], ['thr', 'thrdrill'], ['pun', 'pundrill']];

// for each drill: the card of a position its file still has, and the card of one it does not (swap: a number the file has given up; the others
// name a puzzle)
function savedCards() {
  const read = f => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
  const swap = read('easy-swap').items, ns = new Set(swap.map(r => r.n));
  let dropped = 100000; while (ns.has(dropped)) dropped++;
  const card = (id, kind, more) => ({ id, kind, due: '2000-01-01', step: 0, reps: 1, lapses: 0, ...more });
  const sw = n => card(`swap-p${n}`, 'swap', { st: n });
  const th = pid => card(thrId(`ez~${pid}`, 1), 'thr', { gameId: `ez~${pid}`, ply: 1 });
  const pu = pid => card(pzItemId(pid), 'pun', { gameId: `pz~${pid}`, ply: 1, ez: 1 });
  return {
    swap: { kept: sw(swap[0].n), gone: sw(dropped) },
    thr: { kept: th(read('easy-threats').items[0].id), gone: th('gone0') },
    pun: { kept: pu(read('easy-punish').items[0][0]), gone: pu('gone0') }
  };
}

async function droppedCards(browser, url, lang, fail) {
  const L = await launch({ phone: true, lang, baseURL: url, browser });
  await L.page.context().route(/^https?:\/\/([^/]*\.)?(chess\.com|lichess\.org|lichess\.ovh)\//, r => r.abort());
  const { page } = L, errs = errors(page), cards = savedCards();
  const check = (ok, what, detail) => { if (!ok) fail(`dropped cards: ${what}`, detail); };
  try {
    await openApp(page, 'today', { wait: 1500 });
    // both cards of each drill are due: only the kept one is counted and asked
    const got = await page.evaluate(async all => {
      const c = window.__ct;
      for (const g of c.S.games) g.myElo = 450;
      Object.assign(c.S.meta, { selfRating: 450, unrated: false, swapDrill: {}, thrDrill: {}, convDrill: {} }); delete c.S.meta.puz;
      for (const d of Object.values(c.S.deck)) if (['swap', 'thr', 'pun'].includes(d.kind)) delete c.S.deck[d.id];
      for (const x of Object.values(all)) for (const d of [x.kept, x.gone]) c.S.deck[d.id] = structuredClone(d);
      await c.ensureCardFiles(); await c.ensureConvOk();
      return { count: c.dueCounts(), due: { swap: c.swapDue().map(i => i.id), thr: c.thrDue().map(i => i.id), pun: c.punDue().map(i => i.id) } };
    }, cards);
    for (const [key, route] of DRILLS) {
      check(got.count[key] === 1, `${key}: one due`, JSON.stringify(got.count));
      check(got.due[key].join() === cards[key].kept.id, `${key}: the kept one is asked`, got.due[key].join());
      await page.evaluate(x => { location.hash = x; }, `${route}-due`);
      await page.waitForFunction(([k, id]) => document.body.dataset[k] === id, [key, cards[key].kept.id], { timeout: 90000 });
    }
    // only the dropped ones left: nothing is due anywhere
    const left = await page.evaluate(ids => { const c = window.__ct; location.hash = 'today'; for (const id of ids) delete c.S.deck[id]; return c.dueCounts(); }, Object.values(cards).map(x => x.kept.id));
    check(!left.swap && !left.thr && !left.pun, 'nothing due when only dropped ones are left', JSON.stringify(left));
    if (errs.list.length) fail('dropped cards: page errors', errs.list.slice(0, 3).join(' | '));
  } catch (e) { fail('dropped cards: crash', e.message.split('\n')[0]); }
  await L.close();
}

export async function easy({ url, browser: given } = {}) {
  const browser = given || await chromium.launch(), fails = [], dir = process.env.CT_SHOTS || SHOTS;
  mkdirSync(dir, { recursive: true });
  for (const lang of ['en', 'he']) {
    const dev = `phone-${lang}`;
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(dev)) continue;
    await droppedCards(browser, url, lang, (what, detail) => { fails.push(`${dev} ${what}: ${detail}`); console.log(`FAIL ${dev} ${what}: ${detail}`); });
    console.log(`${dev} dropped cards: checked`);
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
