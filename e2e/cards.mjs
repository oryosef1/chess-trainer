// Move cards (docs/specs/2026-12-16-move-cards.md, acceptance tests 7-10): the review asks the due moves, a slip costs one card,
// learning stops at the daily budget, new moves come back after 30 minutes, and the new screens hold up on phone and computer in English and Hebrew.
// Needs CT_BACKUP (Or's backup) for the review tests; skips them without it.
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames } from './helpers.mjs';

const posOf = fen => fen.split(' ').slice(0, 3).join(' ');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ct = (page, fn, arg) => page.evaluate(fn, arg);

// every due card now, per tree key
const dueNow = page => ct(page, () => { const o = {}; for (const T of __ct.activeTrees()) o[T.key] = __ct.treeDue(T); return o; });
// make all but the first `keep` due cards of a tree not due (keeps the walk through a screen short)
const trimDue = (page, key, keep) => ct(page, ({ key, keep }) => {
  const T = __ct.TREES[key], ids = __ct.treeDue(T), tomorrow = __ct.CD.addDays(__ct.nowCtx().today, 1);
  for (const id of ids.slice(keep)) __ct.S.cards[key][id].due = tomorrow;
  return ids.slice(0, keep);
}, { key, keep });

// what the screen is waiting for: an ask, the end screen, or nothing yet
async function state(page) {
  return page.evaluate(() => {
    const tb = window.__tb; if (!tb) return { kind: 'none' };
    const txt = document.querySelector('#view')?.innerText || '';
    if (document.querySelector('#hub') && document.querySelector('.hero h2') && !document.querySelector('#show')) return { kind: 'end' };
    if (document.querySelector('#nx') && document.querySelector('#msg.ok')) return { kind: 'continue' };
    if (document.querySelector('#show') && tb.inputOn) return { kind: 'ask', fen: tb.fen(), redo: !!document.querySelector('.topbar.redo'), msg: document.querySelector('#msg')?.textContent || '' };
    if (tb.inputOn && document.querySelector('#msg')) return { kind: 'wait', fen: tb.fen(), msg: document.querySelector('#msg').textContent };
    return { kind: 'none' };
  });
}
async function until(page, kinds, ms = 20000) {
  const t0 = Date.now();
  for (;;) { const s = await state(page); if (kinds.includes(s.kind)) return s; if (Date.now() - t0 > ms) throw new Error(`waited for ${kinds} but the screen is ${JSON.stringify(s)}`); await sleep(120); }
}
const play = (page, from, to) => page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [from, to]);
// the cards at a position: { tree, id, san, due }
const cardsAt = (page, pos) => ct(page, pos => { const out = []; for (const T of __ct.activeTrees()) { const reg = __ct.regOf(T), { today, now } = __ct.nowCtx(); for (const id of reg.byPos.get(pos) || []) { const c = __ct.cardsOf(T)[id]; out.push({ tree: T.key, id, san: reg.cards.get(id).san, due: !!c && __ct.CD.isDue(c, today, now) }); } } return out; }, pos);
async function playSan(page, fen, san) { const m = new Chess(fen).move(san); await play(page, m.from, m.to); }
// a legal move that is none of your cards here
async function wrongSan(page, fen) { const cs = (await cardsAt(page, posOf(fen))).map(c => c.san); return new Chess(fen).moves().find(m => !cs.includes(m) && !/[+#]/.test(m)); }

// answer every ask until the end screen. opts.slipAt: index of the ask to slip on (wrong, hint, wrong, reveal, right).
async function answerAll(page, { slipAt = -1, onSlip = null, onAsk = null, tag = '' } = {}) {
  const asked = [], redo = []; let n = 0, slipped = null;
  for (;;) {
    const s = await until(page, ['ask', 'continue', 'end', 'wait']);
    if (s.kind === 'end') break;
    if (s.kind === 'continue') { await page.click('#nx', { timeout: 5000 }).catch(async e => { await shot(page, 'cards-debug'); throw new Error('Continue did not click: ' + (await page.evaluate(() => document.querySelector('#view').innerText.slice(0, 300))).replace(/\n/g, ' / ')); }); continue; }
    if (s.kind === 'wait') { await sleep(150); continue; }
    const cs = (await cardsAt(page, posOf(s.fen))).filter(c => c.due);
    if (onAsk && n === 0 && !s.redo) await onAsk(s);
    if (n === slipAt && !s.redo) {
      const bad = await wrongSan(page, s.fen); await playSan(page, s.fen, bad); await sleep(500);
      const hint = await page.evaluate(() => !!document.querySelector('.mk-hint') && !!document.querySelector('#msg.bad'));
      if (!hint) throw new Error('no hint after the first wrong move');
      if (onSlip) await onSlip('hint');
      await playSan(page, s.fen, bad); await sleep(600);
      const shown = await page.evaluate(() => !!document.querySelector('.ar-good') && !!document.querySelector('#msg.bad') && !document.querySelector('.mk-hint'));
      if (!shown) throw new Error('the move was not shown after the second wrong move');
      if (onSlip) await onSlip('shown');
      slipped = cs.map(c => c.id);
    }
    // play the due card's move; when two lines share the position, the other one is told to try the other move
    let ok = false;
    for (const c of cs.length ? cs : (await cardsAt(page, posOf(s.fen)))) {
      await playSan(page, s.fen, c.san); await sleep(450);
      if (await page.evaluate(() => !!document.querySelector('#msg.warn'))) continue;
      (s.redo ? redo : asked).push(c.id); ok = true; break;
    }
    if (!ok) throw new Error('no card move was accepted at ' + s.fen);
    n++;
    if (tag && n % 10 === 0) process.stdout.write('.');
  }
  return { asked, redo, slipped };
}

export async function cards({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  const failures = [], rows = [];
  const check = (cond, msg) => { if (!cond) failures.push(msg); return cond; };
  const want = n => !process.env.CT_CARDS || process.env.CT_CARDS.split(',').includes(String(n));

  /* 7. the Openings review asks exactly the due cards; a slip costs one card */
  if (backup && want(7)) {
    const { page, close } = await launch({ phone: false, baseURL: url, browser });
    const errs = errors(page);
    try {
      await openApp(page, 'today'); await loadBackup(page, backup);
      await page.evaluate(() => { location.hash = 'caro'; }); await page.waitForTimeout(1200);
      const due0 = await dueNow(page), caroDue = due0.caro, before = await ct(page, () => JSON.parse(JSON.stringify(__ct.S.cards.caro)));
      check(caroDue.length > 5, 'the Caro-Kann has due cards in the backup, got ' + caroDue.length);
      check(new RegExp(`${caroDue.length} moves? to review`).test(await page.innerText('#view')), 'the tree page says how many moves are due');
      await page.click('#rev'); await until(page, ['ask']);
      const total = await page.evaluate(() => document.querySelector('.topbar .cnt')?.textContent);
      check(total === `1 / ${caroDue.length}`, `the progress counter shows 1 / ${caroDue.length}, got ${total}`);
      let slipId = null;
      const r = await answerAll(page, {
        slipAt: 2,
        onSlip: async k => { if (k === 'shown') await shot(page, 'cards-slip-computer'); else await shot(page, 'cards-slip-hint-computer'); },
        onAsk: async () => shot(page, 'cards-run-ask-computer'),
      });
      slipId = r.slipped && r.slipped[0];
      check(JSON.stringify([...r.asked].sort()) === JSON.stringify([...caroDue].sort()), `the run asked exactly the ${caroDue.length} due cards (asked ${r.asked.length}, ${new Set(r.asked).size} different)`);
      check(r.redo.length === 1 && r.redo[0] === slipId, 'the slipped card was asked once more at the end: ' + JSON.stringify(r.redo));
      await page.waitForTimeout(400);
      const endTxt = await page.innerText('#view');
      check(new RegExp(`${caroDue.length - 1} of ${caroDue.length} right first time`).test(endTxt), 'the end screen says N-1 of N right first time: ' + endTxt.slice(0, 80));
      await shot(page, 'cards-end-computer');
      const after = await ct(page, () => JSON.parse(JSON.stringify(__ct.S.cards.caro))), tomorrow = await ct(page, () => __ct.CD.addDays(__ct.nowCtx().today, 1));
      check(after[slipId].due === tomorrow && after[slipId].lapses === (before[slipId].lapses || 0) + 1, 'the slipped card is due tomorrow with one more lapse');
      const others = caroDue.filter(id => id !== slipId);
      check(others.every(id => after[id].lapses === before[id].lapses && after[id].due >= tomorrow && after[id].reps === before[id].reps + 1), 'the others were graded right (no lapse, reps + 1)');
      check((await dueNow(page)).caro.length === 0, 'nothing in the Caro-Kann is due after the review');
      check(errs.list.length === 0, 'errors in the review run: ' + errs.list.join(' | '));
      rows.push({ test: '7 review run', cards: caroDue.length, asked: r.asked.length, redo: r.redo.length });
    } catch (e) { failures.push('7: ' + e.message); }
    await close();
  }

  /* 8. learning stops at the budget; the new moves come back after 30 minutes */
  if (want(8)) {
    const { page, close, ctx } = await launch({ phone: true, baseURL: url, browser });
    const errs = errors(page);
    try {
      await page.clock.install({ time: new Date(2026, 11, 16, 10, 0, 0) });
      await openApp(page, 'caro'); await page.waitForTimeout(500);
      check((await page.innerText('#view')).includes('Learn it'), 'a fresh Caro-Kann tree offers "Learn it"');
      await page.click('#learn');
      // learn "The start": guided, from memory, the plan
      for (let i = 0; i < 80; i++) {
        if (await page.$('#nx')) break;
        if (await page.$('#qopts')) { for (const b of await page.$$('#qopts button')) { if (await page.$('#qnext')) break; await b.click().catch(() => {}); await sleep(150); } if (await page.$('#qnext')) await page.click('#qnext'); await sleep(300); continue; }
        if (await page.$('#pq')) { await page.click('#pq'); await sleep(300); continue; }
        if (await page.$('#go2')) { await page.click('#go2'); await sleep(300); continue; }
        const s = await state(page);
        if (s.kind === 'wait') { const cs = await cardsAt(page, posOf(s.fen)); await playSan(page, s.fen, cs[0].san); await sleep(500); continue; }
        await sleep(300);
      }
      check(!!(await page.$('#nx')), 'the first piece was learned');
      const txt = await page.innerText('#view');
      check(/new moves?: you see/.test(txt), 'the finish says the new moves come back in 30 minutes: ' + txt.slice(0, 200));
      const made = await ct(page, () => ({ n: Object.keys(__ct.S.cards.caro || {}).length, daily: __ct.daily().newMoves, pending: Object.values(__ct.S.cards.caro).every(c => c.at > Date.now()) }));
      check(made.n === 2 && made.daily === 2 && made.pending, 'two cards were made, waiting for their second look: ' + JSON.stringify(made));
      await page.click('#nx'); await sleep(500);
      await page.click('#totree'); await page.waitForTimeout(900);
      const t1 = await page.innerText('#view');
      check(/2 new moves ready again at 10:3\d/.test(t1) && t1.includes('Check now'), 'the tree page says 2 new moves are ready again at 10:3x: ' + t1.slice(0, 200));
      check(!/moves? to review/.test(t1), 'the waiting moves are not counted as due');
      // the budget: 15 a day, 15 already learned
      await page.evaluate(() => { location.hash = 'settings'; }); await page.waitForTimeout(500);
      await page.click('[data-nm="15"]');
      await page.evaluate(() => { __ct.daily().newMoves = 15; location.hash = 'caro'; }); await page.waitForTimeout(700);
      const t2 = await page.innerText('#view');
      check(t2.includes('Daily limit reached: 15 new moves today. More tomorrow.'), 'the tree page shows the daily limit message: ' + t2.slice(0, 200));
      check(!(await page.$('#learn')), 'no Learn button at the limit');
      await page.click('a[data-p]:not([data-done])').catch(() => {});
      await page.waitForTimeout(400);
      check((await page.innerText('#view')).includes('Daily limit reached'), 'opening an unlearned line at the limit shows the message');
      await shot(page, 'cards-limit-phone');
      // "Check now" starts the review of the waiting moves early (leave it before answering: nothing is graded)
      await page.evaluate(() => { __ct.daily().newMoves = 0; location.hash = 'caro'; }); await page.waitForTimeout(500);
      await page.click('#chk'); await until(page, ['ask']);
      check(await page.evaluate(() => /^1 \/ 2$/.test(document.querySelector('.topbar .cnt').textContent)), 'Check now asks the 2 waiting moves');
      await page.click('.topbar .x'); await page.waitForTimeout(600);
      // 31 minutes later the new moves are due
      await page.clock.fastForward(31 * 60 * 1000);
      await page.evaluate(() => { location.hash = 'openings'; }); await page.waitForTimeout(300);
      await page.evaluate(() => { location.hash = 'caro'; }); await page.waitForTimeout(700);
      const t3 = await page.innerText('#view');
      check(/2 moves to review/.test(t3), 'after 31 minutes the 2 new moves are due: ' + t3.slice(0, 160));
      // and "Check now" works before that: review them
      await page.click('#rev'); await until(page, ['ask']);
      const r = await answerAll(page);
      check(r.asked.length === 2, 'the two new moves were asked: ' + r.asked.length);
      const st = await ct(page, () => { const t = __ct.CD.addDays(__ct.nowCtx().today, 1); return Object.values(__ct.S.cards.caro).map(c => ({ ok: c.due === t && !c.at && c.reps === 1 })); });
      check(st.length === 2 && st.every(c => c.ok), 'after the second look both are due tomorrow');
      check(errs.list.length === 0, 'errors in the learn flow: ' + errs.list.join(' | '));
      rows.push({ test: '8 budget and 30 minutes', ok: failures.length === 0 });
    } catch (e) { failures.push('8: ' + e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 3).join(' ')); }
    await close();
  }

  /* 9 + 10. the new screens, phone and computer, English and Hebrew */
  if (backup && want(9)) {
    for (const phone of [true, false]) for (const lang of ['en', 'he']) {
      const where = `${phone ? 'phone' : 'computer'} ${lang}`, dev = phone ? 'phone' : 'computer';
      const { page, close } = await launch({ phone, lang, baseURL: url, browser });
      const errs = errors(page), ign = opponentNames();
      const sweep = async (what, only = null) => {
        if (phone) { const sc = await noHorizontalScroll(page); check(sc.ok, `${where} ${what}: horizontal scroll ${sc.scrollWidth}>${sc.clientWidth}`); }
        if (lang === 'he') { await page.waitForTimeout(500); const en = (await visibleEnglish(page, ign)).filter(x => (!only || only.test(x)) && !/^[\w-]+$/.test(x) && !/Chess\.com:/.test(x) && !/^Followed /.test(x)); check(!en.length, `${where} ${what}: English left in Hebrew: ${JSON.stringify(en.slice(0, 6))}`); }
      };
      try {
        await openApp(page, 'today'); await loadBackup(page, backup);
        const kept = await trimDue(page, 'caro', 3);
        await page.evaluate(() => { location.hash = 'caro'; }); await page.waitForTimeout(1500);
        if (lang === 'en') await shot(page, `cards-tree-${dev}`);
        await sweep('tree');
        await page.evaluate(() => { location.hash = 'openings'; }); await page.waitForTimeout(800); await sweep('openings hub');
        await page.evaluate(() => { location.hash = 'caro'; }); await page.waitForTimeout(800);
        await page.click('#rev'); const s0 = await until(page, ['ask']);
        if (lang === 'en') await shot(page, `cards-run-ask-${dev}`);
        await sweep('ask');
        const r = await answerAll(page, {
          slipAt: 1,
          onSlip: async k => { await sweep('slip ' + k); if (lang === 'en' && k === 'shown') await shot(page, `cards-slip-${dev}`); },
        });
        check(r.asked.length === kept.length, `${where}: asked ${r.asked.length} of ${kept.length}`);
        await page.waitForTimeout(400);
        if (lang === 'en') await shot(page, `cards-end-${dev}`);
        await sweep('end');
        // the line page of a piece you have not learned: "Learn it"
        const pid = await ct(page, () => { const T = __ct.TREES.caro; return T.P.find(P => !__ct.pieceItem(P) && P.requires.every(q => __ct.pieceItem(T.P.find(x => x.id === q)))).id; });
        await page.evaluate(id => { location.hash = 'caroline-' + id; }, pid); await page.waitForTimeout(1200);
        check(await page.$('#rev').then(b => b && b.innerText()).then(t => /Learn it|למד/.test(t || '')), `${where}: the unlearned line page offers Learn it`);
        if (lang === 'en') await shot(page, `cards-line-${dev}`);
        await sweep('line page');
        const lid = await ct(page, () => __ct.TREES.caro.P.find(P => __ct.pieceItem(P)).id);
        await page.evaluate(id => { location.hash = 'caroline-' + id; }, lid); await page.waitForTimeout(1000); await sweep('learned line page');
        await page.evaluate(() => { location.hash = 'settings'; }); await page.waitForTimeout(800); await sweep('settings');
        await page.evaluate(() => { location.hash = 'today'; }); await page.waitForTimeout(1500); await sweep('today', /Openings|moves? (to|left)/);
        check(errs.list.length === 0, `${where}: errors ${errs.list.join(' | ')}`);
        rows.push({ test: '9/10 screens', where, asked: r.asked.length });
      } catch (e) { failures.push(`${where}: ${e.message.split('\n')[0]}`); }
      await close();
    }
  }
  /* 11. Bini's profile: his trees are swapped in, the Dragon and the Grünfeld are off, and cards are made for his trees only */
  if (backup && want(11)) {
    const { writeFileSync, readFileSync, mkdtempSync } = await import('node:fs'), { tmpdir } = await import('node:os'), { join } = await import('node:path');
    const dir = mkdtempSync(join(tmpdir(), 'ct-bini-')), file = join(dir, 'bini-backup.json');
    const data = JSON.parse(readFileSync(backup, 'utf8')); data.meta.ccUser = 'bi-p'; writeFileSync(file, JSON.stringify(data));
    const { page, close } = await launch({ phone: true, baseURL: url, browser });
    const errs = errors(page);
    try {
      await openApp(page, 'today'); await loadBackup(page, file);
      const info = await ct(page, () => ({ active: __ct.activeTrees().map(T => T.key), off: [__ct.TREES.dragon.off, __ct.TREES.gr.off], cardTrees: Object.keys(__ct.S.cards), bad: Object.entries(__ct.S.cards).flatMap(([k, m]) => Object.keys(m).filter(id => !__ct.regOf(__ct.TREES[k]).cards.has(id))).length, n: Object.values(__ct.S.cards).reduce((a, m) => a + Object.keys(m).length, 0) }));
      check(JSON.stringify(info.active) === '["white","caro","d"]' && info.off.every(Boolean), "Bini's profile has three trees: " + JSON.stringify(info));
      check(!info.cardTrees.includes('dragon') && !info.cardTrees.includes('gr') && info.bad === 0, 'no cards for the trees that are off, none outside his registry: ' + JSON.stringify(info));
      for (const r of ['today', 'openings', 'caro', 'white', 'dtree', 'dragon', 'grtree', 'spar', 'settings']) { await page.evaluate(h => { location.hash = h; }, r); await page.waitForTimeout(900); }
      const sc = await noHorizontalScroll(page); check(sc.ok, 'no horizontal scroll for Bini');
      check(errs.list.length === 0, "errors on Bini's profile: " + errs.list.join(' | '));
      rows.push({ test: '11 Bini', cards: info.n });
    } catch (e) { failures.push('11: ' + e.message.split('\n')[0]); }
    await close();
  }
  console.table(rows);
  for (const f of failures) console.log('FAIL ' + f);
  return failures.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await cards({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
