// A walk's findings on the structure weeks, on a test profile (CT_BACKUP) in memory mode, phone 390 px, English and Hebrew: days 2 and 3 say
// which side he plays and a wrong try is all Hebrew; an outpost knight that can be taken is named; a missed play-out is not saved as done,
// has one main button (Undo) and a quiet Move on that does mark the day; out of time in a better position does not read as failure.
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json CT_E2E=walkst71 node e2e/run.mjs   (CT_ONLY=phone-en,phone-he)
import { existsSync, readFileSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames } from './helpers.mjs';

const read = id => JSON.parse(readFileSync(new URL(`../data/struct-${id}.json`, import.meta.url), 'utf8'));
const waitFor = async (page, fn, ms = 30000, arg) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };
const go = async (page, h, ms = 900) => { await page.evaluate(x => { location.hash = x; }, h); await page.waitForTimeout(ms); };
const poReady = page => waitFor(page, () => document.body.dataset.poReady === '1', 60000);
const play = (page, m) => page.evaluate(m => {
  const tb = window.__tb, x = tb.chess.moves({ verbose: true }).find(x => x.from + x.to === m);
  return x ? (tb.handle({ type: 'validateMoveInput', squareFrom: x.from, squareTo: x.to }), true) : false;
}, m);

export async function walkst71({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('walkst71: CT_BACKUP is not set'); return 1; }
  let fails = 0;
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null;
  const games = read('iqp').games;
  const names = [...games.d2, ...games.d3].flatMap(m => [`${m.w} vs ${m.b}`, m.white, m.black, m.event, m.w, m.b].map(x => x.toLowerCase()));
  for (const lang of ['en', 'he']) {
    const dev = `phone-${lang}`, en = lang === 'en';
    if (only && !only.includes(dev)) continue;
    const check = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${dev} ${name}${ok ? '' : '  <= ' + String(info).replace(/\n/g, ' | ').slice(0, 300)}`); };
    const { page, close } = await launch({ phone: true, lang, baseURL: url, browser });
    const errs = errors(page), ign = [...opponentNames(), ...names];
    const english = async (what, root) => { if (en) return; const left = await visibleEnglish(page, ign, root); check(`no English: ${what}`, !left.length, left.join(' | ')); };
    const fits = async what => { const s = await noHorizontalScroll(page); check(`${what}: no sideways scroll`, s.ok, `${s.scrollWidth}>${s.clientWidth}`); };
    const text = sel => page.evaluate(q => document.querySelector(q)?.innerText.replace(/\s+/g, ' ').trim() || '', sel);
    const see = sel => page.evaluate(q => document.querySelector(q)?.scrollIntoView({ block: 'center' }), sel);
    // the buttons under the board that look like the main one
    const mains = () => page.evaluate(() => [...document.querySelectorAll('#actions button')].filter(b => !b.classList.contains('alt') && b.offsetParent).map(b => b.id));
    const done = (id, day) => page.evaluate(([i, d]) => !!__ct.S.meta.struct?.[i]?.['d' + d], [id, day]);
    const hebrew = s => /[֐-׿]/.test(s);
    try {
      await openApp(page, 'today'); await loadBackup(page, backup); errs.clear();
      await page.evaluate(() => { __ct.S.meta.struct = {}; });
      await page.addLocatorHandler(page.locator('#ru-x'), x => x.click());

      /* days 2 and 3: which side, and a wrong try */
      for (const day of [2, 3]) {
        const m = games['d' + day][0];
        await go(page, `structure-iqp-d${day}`);
        await page.waitForSelector('#nextq', { timeout: 30000 });
        let t = await text('#stside');
        check(`day ${day} says his side`, en ? t === `You play ${m.winner === 'w' ? 'White' : 'Black'}.` : hebrew(t), t);
        await page.click('#nextq');
        await waitFor(page, () => !!window.__tb && document.querySelector('#fwd')?.disabled, 30000);
        await page.waitForTimeout(600);
        // a legal move that puts the queen, or else any piece, where a pawn takes it
        const bad = await page.evaluate(() => {
          const c = window.__tb.chess, list = c.moves({ verbose: true }), val = { q: 9, r: 5, b: 3, n: 3 };
          const hung = list.filter(x => val[x.piece] && !x.captured).filter(x => { c.move(x); const t = c.moves({ verbose: true }).some(r => r.to === x.to && r.piece === 'p'); c.undo(); return t; });
          const x = hung.sort((a, b) => val[b.piece] - val[a.piece])[0];
          return x ? x.from + x.to : null;
        });
        check(`day ${day}: a losing move exists here`, !!bad);
        if (!bad) continue;
        await play(page, bad);
        await waitFor(page, () => !!document.querySelector('#msg.bad')?.textContent, 60000);
        await page.waitForTimeout(500);
        t = await text('#msg');
        check(`day ${day} wrong try`, en ? /One more try\.$/.test(t) : hebrew(t), t);
        await english(`day ${day} wrong try`, '.panel > #msg'); await see('#msg'); await fits(`day ${day}`); await shot(page, `walkst71-day${day}-wrong-${lang}`);
      }

      /* the outpost: on the square, but it can be taken */
      const start = async (id, day) => {
        await go(page, 'today', 500); await page.evaluate(() => { delete document.body.dataset.poReady; });
        await go(page, `structure-${id}-d${day}`); return poReady(page);
      };
      const move = async (m, reply) => {
        await page.evaluate(r => { __ct.fixedReply = [r]; delete document.body.dataset.poReady; }, reply);
        check(`${m} can be played`, await play(page, m));
        await waitFor(page, () => document.body.dataset.poReady === '1' || !!document.querySelector('#msg.bad')?.textContent, 60000);
        await page.waitForTimeout(400);
      };
      check('caro day 5 opens', await start('caro', 5));
      check('no line at the start', !(await text('#stlive')));
      check('no main button before a result: leaving is a quiet Back', !(await mains()).length && (await text('#exit')) === (en ? 'Back' : 'חזרה'), (await mains()).join());
      await move('f3e5', 'b8d7');
      let t = await text('#stlive');
      check('the taker is named', en ? t === 'On e5, but his knight on d7 can take it.' : hebrew(t) && t.includes('d7'), t);
      await english('the line under the goal', '.panel'); await see('#stlive'); await shot(page, `walkst71-taker-${lang}`);
      await page.click('#undo'); await poReady(page); await page.waitForTimeout(500);
      check('the line goes with the move', !(await text('#stlive')));

      /* a miss: out of moves (the limit set to 1 for the test) after he leaves his bishop to be taken */
      await page.evaluate(() => { __ct.structPlay.goal.max = 1; });
      await move('f3e5', 'g6d3');
      await waitFor(page, () => !!document.querySelector('#msg.bad')?.textContent, 60000);
      t = await text('#msg');
      check('out of time in a better position', en ? /^You did not reach the goal in time\. Your position is still (better|winning)\.$/.test(t) : hebrew(t), t);
      check('a miss is not saved as done', !(await done('caro', 5)));
      check('one main button: Undo', (await mains()).join() === 'undo', (await mains()).join());
      t = await text('#exit');
      check('a quiet Move on', en ? t === 'Move on' : t === 'המשך הלאה', t);
      t = await text('#undo');
      check('Undo names the move', en ? t === 'Undo Ne5' : hebrew(t) && t.includes('Ne5'), t);
      await english('the miss', '.panel'); await see('#msg'); await fits('the miss'); await shot(page, `walkst71-miss-${lang}`);
      await see('#actions'); await shot(page, `walkst71-miss-buttons-${lang}`);
      await page.click('#exit'); await page.waitForTimeout(800);
      check('Move on marks the day', await done('caro', 5));
      check('Move on leaves the day', await page.evaluate(() => !/-d5$/.test(location.hash)));

      /* a miss by a lost position, then Undo: still not saved */
      await page.evaluate(() => { __ct.S.meta.struct = {}; });
      check('iqp day 5 opens', await start('iqp', 5));
      t = await text('.panel p b + span');
      check('the goal says to get ready first', en ? /^Get ready first/.test(t) : /תתכונן/.test(t), t);
      await english('the goal', '.panel'); await shot(page, `walkst71-goal-${lang}`);
      await page.evaluate(() => { __ct.structPlay.goal.floor = 101; });
      await move('a1c1', 'b7b6');
      await waitFor(page, () => !!document.querySelector('#msg.bad')?.textContent, 60000);
      check('one main button after a lost position', (await mains()).join() === 'undo', (await mains()).join());
      check('not saved', !(await done('iqp', 5)));
      await page.evaluate(() => { __ct.structPlay.goal.floor = 30; delete document.body.dataset.poReady; });
      await page.click('#undo'); await poReady(page); await page.waitForTimeout(800);
      check('after Undo no main button competes', (await mains()).length === 0, (await mains()).join());
      check('still not saved after Undo', !(await done('iqp', 5)));

      check('no page errors', !errs.list.length, errs.list.join(' | '));
    } catch (e) { check('ran to the end', false, e.stack || e.message); }
    await close();
  }
  console.log(`walkst71: ${fails} failure(s)`);
  return fails;
}
