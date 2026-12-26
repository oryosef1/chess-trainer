// Parts of a day's plan in Hebrew on a phone, pressing only what a user presses (the main button, answers, "Show me", Next), with every
// screen read for English, moves not isolated, lines laid out left to right, cut text and a second main button. It also keeps fixed what a
// walk of a whole day found: the count of a "Show me" line read backwards, a plan counter left on a result page, the list of moves to
// come back aligned away from its heading, a cut button in the endgame trainer, "Right. Right." in a lesson quiz, two main buttons (a
// finished lesson, a failed endgame move), "you learned before the game" on a day with no game.
//   CT_BACKUP=... CT_E2E=heday node e2e/run.mjs   (CT_FLOW=lines,lesson,slow,endgame,done picks parts; CT_SHOTS=<dir> saves every screen)
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch, openApp, loadBackup, errors, noHorizontalScroll } from './helpers.mjs';
import { readScreen, hebrewLtrLines } from './hecheck.mjs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const USED = 6 * 3600; // (a block with this much time today is used up, as the other day tests set it)

// the blocks named are used up, every game is reviewed, and the day is half an hour (no rated game in it)
const setDay = (page, used) => page.evaluate(([ids, secs]) => {
  const ct = window.__ct, S = ct.S;
  Object.assign(S.meta, { dayHours: 0.5, introDone: true, noMove: true }); if (!S.meta.rankSeen) S.meta.rankSeen = 99;
  for (const g of S.games) S.reviews[g.id] = { done: true };
  const dl = ct.daily(); dl.blockSecs = { ...(dl.blockSecs || {}), ...Object.fromEntries(ids.map(k => [k, secs])) };
  ct.todayAgain();
}, [used, USED]);

const move = (page, uci) => page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [uci.slice(0, 2), uci.slice(2, 4)]);
const inputOn = page => page.evaluate(() => !!window.__tb?.inputOn && !!document.querySelector('#view .cm-chessboard'));

export async function heday({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('CT_BACKUP not set: the Hebrew day needs his games and cards'); return 0; }
  const shots = process.env.CT_SHOTS;
  if (shots) mkdirSync(shots, { recursive: true });
  const parts = process.env.CT_FLOW ? process.env.CT_FLOW.split(',') : ['lines', 'lesson', 'slow', 'endgame', 'done'];
  const failures = new Set();
  let page, close, errs, id, shotN;
  const check = (ok, msg) => { if (!ok) failures.add(`heday ${id}: ${msg}`); return !!ok; };

  // one screen: what a Hebrew reader would trip on
  const see = async () => {
    if (shots) await page.screenshot({ path: join(shots, `${id}-${String(++shotN).padStart(2, '0')}.png`) });
    const r = await readScreen(page);
    for (const s of r.english) check(false, `English left: "${s.slice(0, 80)}"`);
    for (const s of r.bare) check(false, `move not isolated: "${s.slice(0, 80)}"`);
    for (const s of await page.evaluate(hebrewLtrLines)) check(false, `line laid out left to right: ${s.slice(0, 100)}`);
    const f = await page.evaluate(() => {
      const view = document.querySelector('#view'), vis = e => e.checkVisibility() && e.getBoundingClientRect().width > 0;
      return {
        cut: [...view.querySelectorAll('.actions button, #act button')].filter(e => vis(e) && [e, ...e.querySelectorAll('.lbl')].some(x => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).overflowX !== 'visible')).map(e => e.textContent.trim()),
        mains: [...view.querySelectorAll('.actions button, #act button, .explain .row button')].filter(e => vis(e) && !e.matches('.alt, .ghost')).map(e => e.textContent.trim()),
      };
    });
    check(!f.cut.length, `cut button: ${f.cut.join(', ')}`);
    check(f.mains.length < 2, `two main buttons: ${f.mains.join(', ')}`);
    const side = await noHorizontalScroll(page);
    check(side.ok, `sideways scroll ${side.culprit}`);
  };

  // opening lines from Today: one wrong move, then the right ones, to the result page
  const lines = async () => {
    await setDay(page, ['calc', 'tactics', 'games', 'endgames', 'lesson']);
    await page.waitForSelector('#view #daygo', { timeout: 30000 }); await see();
    await page.click('#view #daygo'); await sleep(page, 1500);
    let slipped = false, seen = 0;
    for (let k = 0; k < 120; k++) {
      if (await page.$('#view #plannext')) break;
      const s = await page.evaluate(async wrong => {
        const ct = window.__ct, tb = window.__tb, L = ct.run && { k: ct.run.k, moves: ct.run.moves };
        let uci = null;
        if (L && tb?.inputOn) {
          const { Chess } = await import('/lib/chess.js'), c = new Chess(); for (let i = 0; i < L.k(); i++) c.move(L.moves[i]);
          if (c.fen().split(' ')[0] === tb.chess.fen().split(' ')[0] && L.moves[L.k()]) {
            const m = c.move(L.moves[L.k()]); uci = m.from + m.to;
            // a piece a smaller one can take at once: not another good move, which the line would only ask him to change
            const worth = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 99 };
            if (wrong) { const o = new Chess(tb.chess.fen()).moves({ verbose: true }).find(x => x.from + x.to !== uci && !x.promotion && new Chess(x.after).moves({ verbose: true }).some(y => y.to === x.to && worth[y.piece] < worth[x.piece])); if (o) return { uci: o.from + o.to, wrong: true }; }
          }
        }
        return { uci };
      }, !slipped);
      if (s.uci) { await move(page, s.uci); if (s.wrong) slipped = true; await sleep(page, s.wrong ? 2500 : 900); if (seen++ < 6) await see(); continue; }
      const fwd = await page.$('#view .actions button:not(.alt):not(.ghost):not([disabled]), #view #act button:not(.alt):not(.ghost):not([disabled])');
      if (fwd) await fwd.click({ timeout: 3000 }).catch(() => {});
      await sleep(page, 600);
    }
    if (!check(await page.$('#view #plannext'), 'the opening lines did not reach their result page')) return;
    await see();
    check(slipped, 'no wrong move was made');
    check(!(await page.$('#view .topbar .plancap')), 'the plan counter is still on the result page');
    const list = await page.$$eval('#view p.endmoves', ps => ps.map(p => `${getComputedStyle(p).direction} ${getComputedStyle(p).unicodeBidi}`));
    check(list.length && list.every(x => x === 'rtl normal'), `the moves to come back are not on the side of their heading: ${list.join(', ') || 'no list'}`);
  };

  // a lesson with questions, answered to its end
  const lesson = async () => {
    await page.evaluate(() => { location.hash = 'lesson-histhreats'; });
    await page.waitForSelector('#view #cnext', { timeout: 30000 });
    let reasons = 0;
    for (let k = 0; k < 30; k++) {
      if (!(await page.$('#view #cnext'))) break;
      if (await page.$('#view #qopts')) {
        const n = await page.$$eval('#qopts button', b => b.length);
        for (let j = 0; j < n; j++) { if (await page.$eval('#cnext', b => !b.disabled)) break; await page.click(`#qopts button >> nth=${j}`); await sleep(page, 200); }
        reasons++;
      } else if (await page.$('#view #chint')) {
        const u = await page.evaluate(async () => { const { Chess } = await import('/lib/chess.js'), st = window.__ct.step, m = new Chess(st.fen).move(st.accept[0]); return m.from + m.to; });
        await move(page, u); await sleep(page, 900);
      }
      await see();
      const text = await page.$eval('#view', v => v.innerText);
      const twice = text.match(/(?<![\p{L}])(נכון|לא)\. \1(?![\p{L}])/u);
      check(!twice, `the answer's word twice: "${twice?.[0]}"`);
      await page.click('#view #cnext'); await sleep(page, 500);
    }
    check(reasons > 0, 'the lesson asked no question');
    await see();
  };

  // a slow position of his own: a wrong move, "Show me", the line
  const slow = async () => {
    await page.evaluate(() => { location.hash = 'slow'; });
    await page.waitForFunction(() => window.__tb?.inputOn && window.__ct.slowNow, null, { timeout: 30000 });
    await see();
    for (let k = 0; k < 3 && !(await page.$('#view #show')); k++) {
      if (await page.$('#view #retry')) await page.click('#view #retry');
      await sleep(page, 500);
      if (!(await inputOn(page))) break;
      const u = await page.evaluate(() => { const right = window.__ct.slowNow.moves, m = window.__tb.chess.moves({ verbose: true }).find(x => !x.promotion && !right.includes(x.from + x.to)); return m.from + m.to; });
      await move(page, u); await sleep(page, 1500);
    }
    if (!check(await page.$('#view #show'), 'no "Show me" after a wrong move')) return;
    await see();
    await page.click('#view #show'); await sleep(page, 1200);
    for (let k = 0; k < 3; k++) {
      await see();
      const small = await page.$$eval('#view #bsmall > span', s => s.map(x => ({ t: x.textContent, dir: getComputedStyle(x).direction })));
      check(small.some(x => /\d/.test(x.t) && x.dir === 'ltr'), `the line's move and count are not read left to right: ${JSON.stringify(small)}`);
      if (!(await page.$('#view #shownext'))) break;
      await page.click('#view #shownext'); await sleep(page, 700);
    }
  };

  // queen mate: give the queen away (one main button under the reason), try again with the king, take it back; every button fits
  const endgame = async () => {
    await page.evaluate(() => { location.hash = 'eg-qmate'; });
    await page.waitForSelector('#view .actions button:not(.alt)', { timeout: 30000 }); await see(); // the idea, then the positions
    await page.click('#view .actions button:not(.alt)');
    const myTurn = () => page.waitForFunction(() => window.__tb?.inputOn && document.querySelector('#view #undo'), null, { timeout: 45000 });
    const pick = piece => page.evaluate(async p => {
      const { Chess } = await import('/lib/chess.js'), all = new Chess(window.__tb.chess.fen()).moves({ verbose: true }).filter(x => x.piece === p);
      const lost = x => new Chess(x.after).moves({ verbose: true }).some(y => y.to === x.to);
      const m = p === 'q' ? all.find(lost) : all.find(x => !new Chess(x.after).isStalemate()); return m && m.from + m.to;
    }, piece);
    await myTurn(); await see();
    const give = await pick('q');
    if (!check(give, 'no move gives the queen away')) return;
    await move(page, give);
    await page.waitForSelector('#view #tryagain', { timeout: 45000 }); await sleep(page, 800); await see();
    await page.click('#view #tryagain'); await myTurn(); await see();
    await move(page, await pick('k'));
    await page.waitForFunction(() => window.__tb.inputOn && !document.querySelector('#view #undo').disabled, null, { timeout: 45000 });
    await page.click('#view #undo'); await sleep(page, 1500);
    await see();
  };

  // everything used: Today says so, the day-done page, and back
  const done = async () => {
    await setDay(page, ['calc', 'tactics', 'games', 'endgames', 'lesson', 'openings']);
    await page.waitForFunction(() => window.__ct.lastDay?.done && document.querySelector('#view #daygo'), null, { timeout: 30000 });
    await see();
    await page.click('#view #daygo'); await page.waitForSelector('#view #ddclose', { timeout: 10000 });
    await sleep(page, 500); await see();
    check(!(await page.$eval('#view .t2ticks', u => u.textContent.includes('לפני המשחק'))), 'it says he learned before the game on a day with no game');
    await page.click('#view #ddclose'); await sleep(page, 1500);
    check(await page.evaluate(() => !location.hash.includes('daydone')), 'the day-done page did not close');
    await see();
  };

  for (const [name, fn] of Object.entries({ lines, lesson, slow, endgame, done })) {
    if (!parts.includes(name)) continue;
    id = name; shotN = 0;
    ({ page, close } = await launch({ phone: true, lang: 'he', baseURL: url, browser }));
    errs = errors(page);
    await page.context().route(/lichess|api\.chess\.com/, r => r.abort());
    await page.addLocatorHandler(page.locator('#ru-x'), x => x.click()); // (a new rank's card is not what is tested here)
    try {
      await openApp(page, 'today', { wait: 1500 });
      await loadBackup(page, backup);
      await fn();
    } catch (e) { check(false, e.message.split('\n')[0]); if (shots) await page.screenshot({ path: join(shots, `${name}-failed.png`) }).catch(() => {}); }
    for (const e of errs.list) if (!/ERR_FAILED/.test(e)) check(false, e); // (ERR_FAILED: the requests blocked above)
    await close();
    console.log(`${[...failures].some(f => f.startsWith(`heday ${name}:`)) ? 'FAIL' : 'ok  '} heday ${name}`);
  }
  for (const f of failures) console.log('FAIL ' + f);
  return failures.size;
}
