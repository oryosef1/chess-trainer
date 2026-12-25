// The rook-endgame course (Endgames > Rook endgames: js/rookcui.js, js/rookcdata.js, data/rookc-tb.json): the hub card, the course list, a lesson with its demo stepped,
// a Lucena practice played to the win with the cached best moves, a Philidor failed (the engine wins) with its retry and then held, the Today plan and the Skills
// evidence. Phone and the 3440 monitor, English and Hebrew. Shots rookend-{phone,3440}-{en,he}-*.
//   CT_E2E=rookend node e2e/run.mjs     (CT_ONLY=phone-en for one device)
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { launch, openApp, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames } from './helpers.mjs';
import { hebrewLtrLines } from './hecheck.mjs';

const DB = JSON.parse(readFileSync(new URL('../data/rookc-tb.json', import.meta.url), 'utf8'));
const key4 = fen => fen.split(' ').slice(0, 4).join(' ');
const sleep = (page, ms) => page.waitForTimeout(ms);
const go = async (page, h, ms = 1200) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(page, ms); };
const waitFor = async (page, fn, ms = 30000, arg) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };
// a move on the board (a promotion through the board's own handler)
const playUci = (page, u) => page.evaluate(([f, t, pr]) => {
  const tb = window.__tb, m = tb.chess.moves({ verbose: true }).find(x => x.from === f && x.to === t && (!x.promotion || x.promotion === (pr || 'q')));
  if (m && m.promotion) { const mv = tb.chess.move({ from: f, to: t, promotion: m.promotion }); tb.onMove(mv.lan, mv.san, mv); return true; }
  return tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t });
}, [u.slice(0, 2), u.slice(2, 4), u[4]]);
const state = page => page.evaluate(() => document.body.dataset.rcState || '');
const ready = page => waitFor(page, () => document.body.dataset.poReady === '1' || ['won', 'lost', 'fail'].includes(document.body.dataset.rcState), 60000);
const msg = page => page.evaluate(() => document.querySelector('#msg')?.textContent.trim() || '');
const HE = /[֐-׿]/;

export async function rookend({ url, browser }) {
  const rows = [], fails = [];
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null;
  const check = (dev, name, ok, info = '') => { rows.push({ dev, check: name, ok: ok ? 'yes' : 'NO', info: String(info).slice(0, 130) }); if (!ok) fails.push(`${dev} ${name}: ${info}`); };
  for (const wide of [false, true]) for (const lang of ['en', 'he']) {
    const phone = !wide, dev = `${phone ? 'phone' : '3440'}-${lang}`, en = lang === 'en';
    if (only && !only.includes(dev)) continue;
    const { page, close } = await launch({ phone, wide, lang, baseURL: url, browser });
    const errs = errors(page);
    try {
      await openApp(page, 'endgames'); await sleep(page, 1200);
      // 1. the hub card, and the course list with its progress
      check(dev, 'the Endgames page has the Rook endgames card', !!(await page.$('#rookc-card a[href="#rookc"]')));
      await page.click('#rookc-card a[href="#rookc"]'); await sleep(page, 1200);
      const list = await page.evaluate(() => [...document.querySelectorAll('#rclist a.item')].map(a => ({ href: a.getAttribute('href'), name: a.querySelector('b')?.textContent, tag: a.querySelector('.tag')?.textContent })));
      check(dev, 'the course lists ten lessons, each with a progress tag (new)', list.length === 10 && list.every(x => x.tag && /^#rookc-\w+$/.test(x.href)), list.map(x => x.tag).join(','));
      check(dev, 'the first lessons are the essentials (cut, Lucena, Philidor)', list.slice(0, 3).map(x => x.href).join() === '#rookc-cut,#rookc-lucena,#rookc-philidor', list.map(x => x.href).join());
      check(dev, en ? 'English: the course title and its trust line' : 'Hebrew: the course is in Hebrew', en ? /Rook endgames/.test(await page.innerText('#view')) && /tablebase/.test(await page.innerText('#view')) : HE.test(await page.innerText('.topbar')));
      if (!en) check(dev, 'no English left on the course list', (await visibleEnglish(page, opponentNames())).length === 0, (await visibleEnglish(page, opponentNames())).join(' | '));
      if (phone) { const s = await noHorizontalScroll(page); check(dev, 'the course list: no horizontal scroll', s.ok, `${s.scrollWidth}>${s.clientWidth}`); }
      await shot(page, `rookend-${dev}-list`);
      if (!en) { const l = await page.evaluate(hebrewLtrLines); check(dev, 'every Hebrew line of the course list is laid out right to left', l.length === 0, l.slice(0, 3).join(' | ')); }
      // Today's plan: with the Endgames skill low, one rook lesson (the next, Cutting off the king) is in the Endgames block
      await page.evaluate(() => { window.__ct.rookcLow = true; });
      await go(page, 'today', 2200);
      const plan = await page.evaluate(() => { const P = window.__ct.lastPlan; const b = P && P.blocks.find(x => x.id === 'endgames'); return b ? b.entries.filter(e => e.id === 'rookc').map(e => ({ n: e.n, planned: e.planned, href: e.href })) : null; });
      check(dev, 'Today\'s Endgames block holds the next rook lesson when the Endgames skill is low', plan && plan.length === 1 && plan[0].n === 1 && plan[0].planned > 0 && plan[0].href === '#rookc-cut', JSON.stringify(plan));
      await page.evaluate(() => { window.__ct.rookcLow = false; });
      await go(page, 'rookc', 1200);
      // 2. a lesson: the idea, the demo stepped
      await page.click('#rclist a[href="#rookc-lucena"]'); await sleep(page, 1500);
      const les = await page.evaluate(() => ({ demo: !!document.querySelector('#demo .demo'), n: document.querySelector('#demo .di')?.textContent, ps: document.querySelectorAll('.panel p').length, start: document.querySelector('#start')?.textContent.trim() }));
      check(dev, 'a lesson shows the board, the demo stepper, the idea and the practice button', les.demo && les.ps >= 4 && !!les.start, JSON.stringify(les));
      const f0 = await page.evaluate(() => window.__tb.fen());
      for (let i = 0; i < 3; i++) { await page.click('#demo .dn'); await sleep(page, 450); }
      const f3 = await page.evaluate(() => window.__tb.fen()), n3 = await page.innerText('#demo .di'), note = await page.innerText('#demo .dt');
      check(dev, 'three steps of the demo move the board (Rd1+, Ke7, Rd4) and the note speaks', f3 !== f0 && /3/.test(n3) && note.length > 10, `${n3} | ${note.slice(0, 60)}`);
      check(dev, 'the demo\'s third position is the bridge: the rook on the fourth rank', f3.split(' ')[0].split('/')[4].includes('R'), f3);
      if (!en) { const e = await visibleEnglish(page, opponentNames()); check(dev, 'no English left in the lesson', e.length === 0, e.join(' | ')); }
      if (phone) { const s = await noHorizontalScroll(page); check(dev, 'the lesson: no horizontal scroll', s.ok, `${s.scrollWidth}>${s.clientWidth}`); }
      await shot(page, `rookend-${dev}-lesson`);
      // 3. a Lucena practice, won with the cached best moves
      await page.click('#start'); await sleep(page, 1200);
      const bar = () => page.evaluate(() => [...document.querySelectorAll('#act button')].map(b => `${b.id}${b.classList.contains('alt') ? ':alt' : ''}`).join());
      check(dev, 'a question has only Hint, the quiet button', (await bar()) === 'hintb:alt', await bar());
      check(dev, 'the practice shows its count and its task', /1 \/ 5/.test(await page.innerText('.topbar .cnt')) && (await page.innerText('#prompt')).length > 15);
      let moves = 0, st = '';
      for (let i = 0; i < 60; i++) {
        if (!(await ready(page))) break;
        st = await state(page); if (st === 'won' || st === 'lost' || st === 'fail') break;
        const fen = await page.evaluate(() => window.__tb.fen()), n = DB.nodes[key4(fen)];
        if (!n || !n.b) { check(dev, 'the cache has a best move at every step', false, fen); break; }
        await playUci(page, n.b); moves++;
        await sleep(page, 250);
      }
      st = await state(page);
      check(dev, 'the Lucena position is won with the cached best moves (a queen), in under 40 moves', st === 'won' && moves > 4 && moves < 40, `${st} after ${moves} moves, ${await msg(page)}`);
      await shot(page, `rookend-${dev}-won`);
      const saved = await page.evaluate(() => (window.__ct.S.meta.rookc || {}).lucena);
      check(dev, 'the win is saved: position 1 of Lucena is solved on the first try', saved && saved.ok.includes(0) && saved.first.includes(0), JSON.stringify(saved));
      check(dev, 'the exit button now reads Next', /Next|הבא/.test(await page.innerText('#exit')));
      check(dev, 'after a win there is one button, the main one (Next)', (await bar()) === 'exit', await bar());
      if (!en) { const e = await visibleEnglish(page, opponentNames()); check(dev, 'no English left on the practice screen', e.length === 0, e.join(' | ')); }
      if (phone) { const s = await noHorizontalScroll(page); check(dev, 'the practice: no horizontal scroll', s.ok, `${s.scrollWidth}>${s.clientWidth}`); }
      // 4. a Philidor practice failed (the engine wins), the retry, then held
      await go(page, 'rookc-philidor-1', 1800);
      await ready(page);
      const fenP = await page.evaluate(() => window.__tb.fen()), nodeP = DB.nodes[key4(fenP)];
      const losing = nodeP.m.split(' ').map(t => ({ u: t.slice(0, -1), c: t.slice(-1) })).find(m => m.c === 'l');
      await playUci(page, losing.u);
      const failed = await waitFor(page, () => document.body.dataset.rcState === 'fail', 20000);
      const why = await page.innerText('#say');
      check(dev, 'a losing move in the Philidor position fails: the engine wins, and the screen says so', failed && /Not this|לא זה/.test(await msg(page)) && /force a win|לכפות/.test(why), `${await msg(page)} | ${why}`);
      check(dev, 'Show me beside Try again, the main button', (await bar()) === 'showme:alt,retry', await bar());
      if (!en) { const e = await visibleEnglish(page, opponentNames()); check(dev, 'no English left on the failed-move screen', e.length === 0, e.join(' | ')); }
      const under = await page.innerText('#bsmall');
      const { mask } = await import('../js/i18n.js'), { LESSONS } = await import('../js/rookcdata.js');
      const rule = LESSONS.find(l => l.id === 'philidor').rule, he = (await import('../js/i18n-he-rookc.js')).HE_ROOKC;
      check(dev, "under the reason: what his reply wins, or the lesson's rule when it wins nothing", / (takes|attacks) your /.test(under) || under.trim() === (en ? rule : he[mask(rule).t]), under);
      await shot(page, `rookend-${dev}-fail`);
      await page.click('#retry'); await sleep(page, 700);
      const fenR = await page.evaluate(() => window.__tb.fen());
      check(dev, 'Retry puts the position back, and your move is on', fenR === fenP && await page.evaluate(() => window.__tb.inputOn), fenR);
      await page.click('#hintb'); await sleep(page, 300);
      const tip = await page.innerText('#why');
      check(dev, 'Hint gives the lesson\'s hint', tip.length > 30, tip);
      if (!en) { const e = await visibleEnglish(page, opponentNames()); check(dev, 'no English left in the lesson\'s hint', e.length === 0, e.join(' | ')); }
      await page.click('#hintb'); await sleep(page, 700);
      const ans = await page.innerText('#say');
      check(dev, 'the second Hint shows the best move', /The best move was|המסע הכי טוב/.test(ans) && (await bar()) === '', `${ans} | ${await bar()}`);
      let held = '';
      for (let i = 0; i < 40; i++) {
        if (!(await ready(page))) break;
        held = await state(page); if (held === 'won' || held === 'lost') break;
        const fen = await page.evaluate(() => window.__tb.fen()), n = DB.nodes[key4(fen)];
        if (!n || !n.b) break;
        await playUci(page, n.b); await sleep(page, 250);
      }
      held = await state(page);
      check(dev, 'the Philidor draw is held with the cached best moves', held === 'won', `${held} ${await msg(page)}`);
      const sp = await page.evaluate(() => (window.__ct.S.meta.rookc || {}).philidor);
      check(dev, 'it is saved, but not as a first try (there was a failed move)', sp && sp.ok.includes(0) && !sp.first.includes(0), JSON.stringify(sp));
      // 4b. rook and four against rook and three has no tablebase: the app's own Stockfish answers and judges (its best move is accepted)
      await go(page, 'rookc-fourthree-1', 1500);
      const sfReady = await waitFor(page, () => document.body.dataset.poReady === '1', 150000);
      const fenS = await page.evaluate(() => window.__tb.fen());
      check(dev, 'the Stockfish position: the engine moved first (White), and it is the player\'s turn', sfReady && fenS.split(' ')[1] === 'b' && !fenS.startsWith('8/5pk1/6p1/7p/4P2P/r4PP1/6K1/1R6'), fenS);
      const best = await page.evaluate(async f => { const E = await import('/js/engine.js'); const r = await E.search(f, { nodes: 150000, multipv: 1 }); return r.l[0].pv[0]; }, fenS);
      await playUci(page, best);
      const okS = await waitFor(page, () => window.__ct.rookcPlay && window.__ct.rookcPlay.moves() === 1 && document.body.dataset.poReady === '1', 150000);
      check(dev, 'the engine\'s own best move is accepted (the position stays held), and it answers', okS && (await state(page)) === 'play', `${best} ${await msg(page)}`);
      // 5. Today and Skills
      await page.evaluate(() => { window.__ct.rookcLow = true; });
      await go(page, 'today', 2200);
      const plan2 = await page.evaluate(() => { const P = window.__ct.lastPlan; const b = P && P.blocks.find(x => x.id === 'endgames'); return b ? b.entries.filter(e => e.id === 'rookc').map(e => e.n) : null; });
      check(dev, 'once a position is played today the rook lesson is off Today\'s plan (one lesson a day)', plan2 && plan2.length === 1 && plan2[0] === 0, JSON.stringify(plan2));
      await page.evaluate(() => { window.__ct.rookcLow = false; });
      await go(page, 'skill-endgames', 1800);
      const ev = await page.evaluate(() => document.querySelector('#sk-rookc')?.textContent || '');
      check(dev, 'the Endgames skill shows the course as evidence: lessons done and positions solved', /2/.test(ev) && ev.length > 20 && !!(await page.$('#sk-rookc a[href="#rookc"]')), ev);
      if (!en) { const e = await visibleEnglish(page, opponentNames()); check(dev, 'no English left on the skill page', e.length === 0, e.join(' | ')); }
      // 5b. a real rook ending from the plan: before a result the way out is a quiet Skip that counts nothing; after one it is Next
      const exitBtn = () => page.evaluate(() => { const b = document.querySelector('#exit'); return b ? `${b.textContent.trim()}${b.classList.contains('alt') ? ':alt' : ''}` : ''; });
      await page.evaluate(() => { window.__ct.S.fromPlan = true; });
      await go(page, 'rookend-18', 1500);
      const skip = await exitBtn();
      check(dev, 'before a result the rook ending\'s way out is a quiet Skip', skip === (en ? 'Skip:alt' : 'דלג:alt'), skip);
      await page.click('#exit'); await sleep(page, 1800);
      const after = await page.evaluate(() => ({ hash: location.hash, d: window.__ct.S.meta.daily, done: window.__ct.S.meta.rookDone || [] }));
      check(dev, 'Skip counts nothing and does not open the same position again', !after.d.rookend && after.d.rookSkip === 1 && !after.done.includes(18) && after.hash !== '#rookend-18', JSON.stringify({ hash: after.hash, rookend: after.d.rookend, done: after.done }));
      // 5c. in Hebrew the list and the top bar name the player's own game in Hebrew, and every line reads right to left
      if (!en) {
        await page.evaluate(async () => { const all = await (await fetch('data/rookend.json')).json(), S = window.__ct.S; window.__keep = [S.meta.owner, S.seedOpp]; S.meta.owner = 'test'; S.seedOpp = new Map(all.map(x => [x.end || (x.game && x.game.end), 'testrival'])); S.gamesV = (S.gamesV || 0) + 1; });
        await go(page, 'rookend', 1500);
        const mine = await page.evaluate(() => [...document.querySelectorAll('#view a.item')].find(a => a.textContent.includes('testrival'))?.getAttribute('href') || '');
        const e = await visibleEnglish(page, [...opponentNames(), 'testrival']), l = await page.evaluate(hebrewLtrLines);
        check(dev, 'the real rook endings list: a row from his own game is in Hebrew, every line right to left', !!mine && e.length === 0 && l.length === 0, `${mine} ${[...e, ...l].slice(0, 3).join(' | ')}`);
        await shot(page, `rookend-${dev}-real`);
        if (mine) { await go(page, mine.slice(1), 1500); const t = await visibleEnglish(page, [...opponentNames(), 'testrival']); check(dev, 'the top bar of that ending is in Hebrew', t.length === 0, t.join(' | ')); }
        await page.evaluate(() => { const S = window.__ct.S; [S.meta.owner, S.seedOpp] = window.__keep; S.gamesV = (S.gamesV || 0) + 1; });
      }
      await go(page, 'rookend-1', 1500); // a "keep the win" position: hanging the rook ends it
      await waitFor(page, () => document.body.dataset.poReady === '1', 150000);
      const fenE = await page.evaluate(() => window.__tb.fen()), side = fenE.split(' ')[1];
      const hang = new Chess(fenE).moves({ verbose: true }).find(m => { if (m.piece !== 'r' || m.captured) return false; const c = new Chess(fenE); c.move(m.san); return c.moves({ verbose: true }).some(r => r.to === m.to) && !c.isAttacked(m.to, side); });
      await playUci(page, hang.from + hang.to);
      const judged = await waitFor(page, () => /\bbad\b/.test(document.querySelector('#msg')?.className || ''), 150000);
      const nx = await exitBtn();
      check(dev, 'after a result it is the main button, Next in plan', judged && !nx.endsWith(':alt') && (en ? nx === 'Next in plan' : HE.test(nx) && nx !== 'דלג'), `${hang.san} ${nx} ${await msg(page)}`);
      // 6. a card from a game: a wrong move is told why, and on the last try the reason stays with the answer under it
      await go(page, 'rookc-mine-1', 1500);
      const cardUp = await waitFor(page, () => !!window.__ct.rookcPlay?.card && window.__tb.inputOn, 30000);
      const C = await page.evaluate(() => ({ fen: window.__tb.fen(), ok: window.__ct.rookcPlay.card.ok }));
      const bad = new Chess(C.fen).moves({ verbose: true }).map(m => m.from + m.to + (m.promotion || '')).find(u => !C.ok.includes(u));
      const general = /Look at both kings|הסתכל/;
      await playUci(page, bad);
      const told = await waitFor(page, () => /[a-h][1-8]|O-O/.test(document.querySelector('#say')?.textContent || ''), 30000);
      const one = await page.innerText('#say');
      check(dev, 'a wrong card move is told why, in place of the general line', cardUp && told && !general.test(one), one);
      if (!en) { const e = await visibleEnglish(page, opponentNames()); check(dev, 'no English left on the card\'s wrong answer', e.length === 0, e.join(' | ')); }
      await shot(page, `rookend-${dev}-card-wrong`);
      await page.click('#retry'); await waitFor(page, () => window.__tb.inputOn, 10000);
      await playUci(page, bad);
      const last = await waitFor(page, () => !!document.querySelector('#showme') && /[a-h][1-8]|O-O/.test(document.querySelector('#bsmall')?.textContent || '') && !/^(The move was|המסע היה)/.test(document.querySelector('#say')?.textContent || 'The move was'), 30000);
      check(dev, 'the last try keeps the reason, with the answer under it', last, `${await page.innerText('#say')} | ${await page.innerText('#bsmall')}`);
      check(dev, 'no page errors', errs.list.length === 0, errs.list.join(' | '));
    } catch (e) { check(dev, 'the run did not crash', false, e.stack || e.message); }
    finally { await close(); }
  }
  console.table(rows); if (fails.length) console.log('FAILED:\n' + fails.join('\n'));
  return fails.length;
}
