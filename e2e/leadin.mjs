// Lead-in moves (2026-12-21: playing the known first moves automatically up to the line being learned is faster, but memorises much less).
// The setting PREF.leadin: "I play them" (default) or "Played for me". Needs CT_BACKUP (the private backup); a Caro-Kann card at move 7 is made due on its own.
//   1. default, review: a card at move 7 asks his moves 1-6 first, his replies play themselves quickly; a wrong lead-in move shows the right one and does not fail the card;
//      the second look at a missed move plays the lead-in itself but for his one move before it
//   2. "Played for me": the lead-in plays itself (the first ask is the card); the setting persists (reload); the toggle on the line screen and in the run flips it
//   3. learning (the setting does not rule it): the moves he knows play themselves and are not asked; the line's question comes after the line; the run
//      from memory starts by itself at the first new move; one clean run ends the lesson at the plan
//   4. learning with slips from memory: only the missed moves again, until each is right once without help; no slip on their cards
//      with ONE slip: only that move again, then the plan. A move as good as the line's is no slip ("Also good"). A line he left is gone on with
//      at the same step and move, "Start again" begins it anew; in the guided step too a move as good as the line's is "Also good"
//      (the engine is stood in for with window.__ct.retrySearch)
//   5. review: a right move goes on by itself after a wrong try too (no "Next")
//   6. review with a dead engine: no miss, "Show me", the card as it was
//   7. review with a slow one: the lead-in switch, "Show me" after looking back, and a shown move counted neither way
// Phone, English and Hebrew.   CT_BACKUP=... CT_E2E=leadin node e2e/run.mjs   (CT_ONLY=phone-en picks one)
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames, barClick, watchMsg, msgsSaid } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const ct = (page, fn, arg) => page.evaluate(fn, arg);
const play = (page, from, to) => page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [from, to]);
async function playSan(page, san) { const fen = await page.evaluate(() => window.__tb.fen()); const m = new Chess(fen).move(san); await play(page, m.from, m.to); }
const waitFor = async (page, fn, ms = 20000, arg) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };
const go = async (page, h, ms = 900) => { await page.evaluate(x => { location.hash = x; }, h); await page.waitForTimeout(ms); };
const runState = page => page.evaluate(() => { const r = window.__ct && window.__ct.run; return r ? { k: r.k(), lead: r.lead(), moves: r.moves, first: r.firstAsk, slips: r.leadSlips(), on: !!window.__tb.inputOn, fen: window.__tb.fen(), msg: ['#msg', '#say', '#bsmall'].map(s => document.querySelector(s)?.textContent || '').join(' '), show: !!document.querySelector('#hint') } : null; });
const lineState = page => page.evaluate(() => { const r = window.__ct && window.__ct.line; return r ? { k: r.k(), errors: r.errors(), round: r.round(), redo: r.redo(), asked: r.asked, moves: r.moves, newFirst: r.newFirst, on: !!window.__tb.inputOn, msg: ['#msg', '#say', '#bsmall'].map(s => document.querySelector(s)?.textContent || '').join(' ') } : null; });

// a Caro-Kann card at his move 7 (ply 13) of a learned line becomes the only due card of the profile
async function oneDueCard(page) {
  return ct(page, async () => {
    const { Chess } = await import('/lib/chess.js');
    const { CD, TREES, regOf, cardsOf, nowCtx, pieceItem } = __ct, reg = regOf(TREES.caro), cards = cardsOf(TREES.caro), { today } = nowCtx();
    const tomorrow = CD.addDays(today, 1), yesterday = CD.addDays(today, -1);
    for (const Tr of __ct.activeTrees()) for (const c of Object.values(__ct.cardsOf(Tr))) { c.due = tomorrow; delete c.at; }
    // a card at ply 13, preferably one whose lead-in passes a position where another line of his has a different move
    let pick = null;
    for (const [id, c] of reg.cards) {
      const p = c.pieces.find(x => x.ply === 13 && pieceItem(x.P) && cards[id]); if (!p) continue;
      const g = new Chess(), moves = p.P.moves.split(' '), lead = []; let other = null;
      for (let i = 0; i < 13; i++) {
        if (i % 2 === 1) {
          const pos = CD.posKey(g.fen()), cid = CD.cardIdAt(reg, pos, moves[i]), alt = (reg.byPos.get(pos) || []).find(x => x !== cid);
          lead.push({ ply: i, id: cid });
          if (alt && !other) other = { ply: i, san: reg.cards.get(alt).san };
        }
        g.move(moves[i]);
      }
      if (!pick || (other && !pick.other)) pick = { id, piece: p.P.id, lead, other, moves };
      if (pick.other) break;
    }
    if (!pick) return null;
    Object.assign(cards[pick.id], { due: yesterday, S: 5, D: 5 }); delete cards[pick.id].at;
    pick.before = JSON.parse(JSON.stringify(cards[pick.id])); pick.tomorrow = tomorrow;
    return pick;
  });
}
// a line as new to him as when only the lines before it were learned: its own moves are in no card and no learned line of his (else they
// would count as known and play themselves)
const forgetLine = (page, id) => ct(page, id => {
  const { CD, TREES, S, regOf, cardsOf, activeTrees } = __ct, line = TREES.caro.P.find(p => p.id === id), mine = 1;
  const movesOf = p => { const w = CD.walkPiece(p), m = p.moves.split(' '); return m.map((san, n) => ({ n, key: w.pos[n] + ' ' + san })); };
  const own = new Set(movesOf(line).filter(x => x.n >= line.from && x.n % 2 === mine).map(x => x.key));
  for (const T of activeTrees().filter(T => T.side === 'b')) {
    const reg = regOf(T), cards = cardsOf(T);
    for (const [cid, c] of reg.cards) if (own.has(c.pos + ' ' + c.san)) delete cards[cid];
    for (const p of T.P) if (movesOf(p).some(x => own.has(x.key))) delete S.deck['k-' + p.id];
  }
}, id);
const cardNow = (page, id) => ct(page, id => JSON.parse(JSON.stringify(__ct.cardsOf(__ct.TREES.caro)[id])), id);
const prefNow = page => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('prefs1') || '{}').leadin; } catch (e) { return 'err'; } });
// a legal move that is not the book move
const wrongSan = (fen, avoid) => new Chess(fen).moves().find(m => m !== avoid && !/[+#]/.test(m) && !/^O/.test(m));
// the engine's stand-in for a move from memory that is not the line's: his move is `worse` centipawns below the line's (0: as good)
const judge = (page, worse) => page.evaluate(worse => { window.__ct.retrySearch = async (f, o) => ({ l: (o.only || []).map((u, i) => ({ t: 'cp', v: (f.split(' ')[1] === 'w' ? 1 : -1) * (i ? 300 - worse : 300), dp: o.depth, pv: [u] })) }); }, worse);

export async function leadin({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('leadin: no CT_BACKUP, skipped'); return 0; }
  const fails = [];
  const check = (where, name, ok, info = '') => { if (!ok) fails.push(`${where} ${name}: ${String(info).replace(/\n/g, ' | ').slice(0, 300)}`); console.log(`${ok ? 'ok  ' : 'FAIL'} ${where} ${name}`); return ok; };
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null;

  for (const lang of ['en', 'he']) {
    const where = `phone-${lang}`;
    if (only && !only.includes(where)) continue;
    const { page, close } = await launch({ phone: true, lang, baseURL: url, browser, leadin: null }); // the app's own default
    const errs = errors(page), ign = opponentNames();
    const sweep = async what => {
      const sc = await noHorizontalScroll(page); check(where, `${what}: no horizontal scroll`, sc.ok, `${sc.scrollWidth}>${sc.clientWidth}`);
      if (lang === 'he') { await page.waitForTimeout(500); const en = (await visibleEnglish(page, ign)).filter(x => !/^[\w-]+$/.test(x)); check(where, `${what}: no English left`, !en.length, JSON.stringify(en.slice(0, 6))); }
    };
    try {
      await openApp(page, 'today', { caro: true }); await loadBackup(page, backup);
      check(where, 'the default is "I play them"', await ct(page, () => __ct.PREF.leadin) === 'me');
      await judge(page, 500); // every wrong move below is a bad one, said at once
      const pick = await oneDueCard(page);
      if (!check(where, 'a Caro-Kann card at move 7 exists in the backup', !!pick)) { await close(); continue; }

      /* 1. default review: his moves 1-6 are asked; a forgotten one counts (docs/specs/2026-12-24-remembering-openings.md) */
      await go(page, 'caro', 1200);
      await page.click('#rev');
      check(where, 'the run starts', await waitFor(page, () => !!(window.__ct && window.__ct.run && window.__tb.inputOn)));
      const r0 = await runState(page);
      check(where, 'the first ask is his move 1, not move 7', r0 && r0.k === 1 && r0.lead && r0.first === 13, JSON.stringify(r0 && { k: r0.k, lead: r0.lead, first: r0.first }));
      check(where, 'the board is at move 1 and there is no "Replay from move 1" button', r0 && r0.fen.startsWith('rnbqkbnr/pppppppp/8/8/') && !(await page.$('#rp')), r0 && r0.fen);
      check(where, 'the lead-in prompt', r0 && /you know this part already|אתה כבר מכיר/.test(r0.msg), r0 && r0.msg);
      check(where, 'no "Show me" on a lead-in move', r0 && !r0.show);
      await shot(page, `leadin-ask-${where}`);
      await sweep('lead-in ask');
      const t0 = Date.now(); let wrongDone = false, slow = 0;
      const idAt = ply => pick.lead.find(x => x.ply === ply).id;
      const slipsNow = () => ct(page, () => __ct.run.sess.slips.map(x => x.id));
      const before = {}; for (const ply of [1, 5]) before[ply] = await cardNow(page, idAt(ply));
      for (let n = 0; n < 6; n++) {
        const s = await runState(page);
        if (!(s && s.lead && s.on && s.k === 2 * n + 1)) { check(where, `lead-in move ${n + 1} is asked at ply ${2 * n + 1}`, false, JSON.stringify(s && { k: s.k, lead: s.lead, on: s.on })); break; }
        const book = s.moves[s.k];
        if (n === 2 && !wrongDone) { // a wrong lead-in move: the right one is shown, nothing fails
          wrongDone = true;
          await playSan(page, wrongSan(s.fen, book)); await page.waitForTimeout(500);
          const w = await runState(page), arrow = await page.evaluate(() => !!document.querySelector('.ar-good'));
          check(where, 'a wrong lead-in move shows the right move (message and green arrow)', w && w.k === s.k && w.slips === 1 && arrow && /Not this|לא זה/.test(w.msg) && w.msg.includes(book), JSON.stringify(w && { k: w.k, slips: w.slips, msg: w.msg, arrow }));
          await shot(page, `leadin-wrong-${where}`);
          await sweep('lead-in slip');
          const c1 = await cardNow(page, idAt(5));
          check(where, 'the lead-in slip is a slip of its card: due tomorrow, one more lapse', c1.due === pick.tomorrow && c1.lapses === (before[5].lapses || 0) + 1, JSON.stringify([before[5], c1]));
          check(where, 'and it joins the slips of the session', JSON.stringify(await slipsNow()) === JSON.stringify([idAt(5)]), JSON.stringify(await slipsNow()));
          await playSan(page, wrongSan(w.fen, book)); await page.waitForTimeout(500);
          check(where, 'a second slip on it that day changes nothing', JSON.stringify(await cardNow(page, idAt(5))) === JSON.stringify(c1) && (await slipsNow()).length === 1, JSON.stringify(await cardNow(page, idAt(5))));
        }
        const ts = Date.now();
        await playSan(page, book);
        const ok = await waitFor(page, k => window.__ct.run.k() > k && window.__tb.inputOn, 8000, s.k);
        if (!ok) { check(where, `lead-in move ${n + 1} was accepted`, false, JSON.stringify(await runState(page))); break; }
        if (Date.now() - ts > 1500) slow++;
        if (n === 0) check(where, 'a right lead-in move leaves its card untouched', JSON.stringify(await cardNow(page, idAt(1))) === JSON.stringify(before[1]));
        const a = await runState(page);
        if (n < 5) check(where, `after lead-in move ${n + 1} his reply was played for him`, a.k === 2 * n + 3, `k=${a.k}`);
      }
      check(where, 'no long pause between his lead-in moves', slow === 0 && Date.now() - t0 < 14000, `${Date.now() - t0} ms, ${slow} slow`);
      const a13 = await runState(page);
      check(where, 'then the card itself is asked at move 7 (with "Show me")', a13 && a13.k === 13 && !a13.lead && a13.show, JSON.stringify(a13 && { k: a13.k, lead: a13.lead, show: a13.show }));
      check(where, 'the counter counts the card, not the lead-in', await page.evaluate(() => document.querySelector('.topbar .cnt')?.textContent) === '1 / 1');
      await shot(page, `leadin-card-${where}`);
      await playSan(page, a13.moves[13]);
      // the slipped lead-in move is asked once more at the end
      check(where, 'the second look asks one move of his before the forgotten one (the rest of the lead-in plays itself)', await waitFor(page, () => { const r = window.__ct.run; return r.sess.redo && r.k() === 3 && r.lead() && window.__tb.inputOn; }, 10000), JSON.stringify(await runState(page)));
      await playSan(page, pick.moves[3]); await waitFor(page, () => window.__ct.run.k() > 3 && window.__tb.inputOn, 8000);
      const re = await runState(page);
      check(where, 'the forgotten move is asked, with "Show me"', re && re.k === 5 && !re.lead && re.show, JSON.stringify(re && { k: re.k, lead: re.lead, show: re.show }));
      await shot(page, `leadin-again-${where}`);
      await playSan(page, pick.moves[5]);
      check(where, 'the run ends', await waitFor(page, () => !!document.querySelector('#hub'), 10000));
      const end = await page.innerText('#view');
      check(where, 'the end says 1 of 1 right first time (the card asked was right)', /1 (of|מתוך) 1/.test(end), end.slice(0, 120));
      check(where, 'the forgotten lead-in move is on the list that comes back tomorrow', end.includes(pick.moves[5]) && /back tomorrow|יחזור מחר|מחר/.test(end), end);
      await shot(page, `leadin-end-${where}`);
      const day = await ct(page, () => { const d = __ct.daily(); return [d.runs, d.clean]; });
      check(where, 'the day counts one run, not a clean one', day[0] === 1 && day[1] === 0, JSON.stringify(day));
      const after = await cardNow(page, pick.id);
      check(where, 'the card was graded right: no lapse, one more rep, due later', (after.lapses || 0) === (pick.before.lapses || 0) && after.reps === (pick.before.reps || 0) + 1 && after.due >= pick.tomorrow, JSON.stringify(after));

      /* a run with no slip counts as clean; a move of another line of his is no slip */
      const again = await oneDueCard(page);
      await go(page, 'today', 600); await go(page, 'caro', 1200); await page.click('#rev'); // (from the end screen: the same address would not redraw)
      await waitFor(page, () => !!(window.__ct && window.__ct.run && window.__tb.inputOn));
      let othered = false;
      for (let k = 1; k <= 13; k += 2) {
        if (again.other && again.other.ply === k && k < 13) {
          const s = await runState(page), c = await cardNow(page, again.lead.find(x => x.ply === k).id);
          await playSan(page, again.other.san); await page.waitForTimeout(500);
          const w = await runState(page);
          check(where, "another line's move is no slip", w.k === k && w.slips === 0 && /too|גם/.test(w.msg) && JSON.stringify(await cardNow(page, again.lead.find(x => x.ply === k).id)) === JSON.stringify(c), JSON.stringify({ k: w.k, slips: w.slips, msg: w.msg, s: s.k }));
          othered = true;
        }
        await playSan(page, again.moves[k]);
        if (k < 13) await waitFor(page, k => window.__ct.run.k() > k && window.__tb.inputOn, 8000, k);
      }
      await waitFor(page, () => !!document.querySelector('#hub'), 10000);
      const day2 = await ct(page, () => { const d = __ct.daily(); return [d.runs, d.clean]; });
      check(where, 'a run with no slip is counted as clean', day2[0] === 2 && day2[1] === 1, JSON.stringify(day2));
      console.log(`      ${where} another line's move in the lead-in: ${othered ? 'checked' : 'no such card in this backup'}`);

      /* 2. "Played for me": the lead-in plays itself; the setting persists */
      await go(page, 'settings-training', 900);
      check(where, 'Settings has the Lead-in moves card', await page.evaluate(() => !!document.querySelector('#leadcard') && !document.querySelector('#leadcard').hidden));
      await page.evaluate(() => document.querySelector('#leadcard').scrollIntoView({ block: 'center' })); await page.waitForTimeout(300);
      await sweep('Settings, lead-in'); await shot(page, `leadin-settings-${where}`);
      check(where, 'Settings shows "I play them" on', await page.evaluate(() => document.querySelector('#leadcard .opt[data-v="me"]').getAttribute('aria-pressed')) === 'true');
      await page.tap('#leadcard .opt[data-v="auto"]'); await page.waitForTimeout(300);
      check(where, 'tapping "Played for me" sets it', await ct(page, () => __ct.PREF.leadin) === 'auto' && await prefNow(page) === 'auto');
      await page.reload(); await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 }); await page.waitForTimeout(600);
      check(where, 'the setting persists across a reload', await ct(page, () => __ct.PREF.leadin) === 'auto' && await prefNow(page) === 'auto');
      await loadBackup(page, backup); // (the dev store is memory: a reload empties it)
      await judge(page, 500); // (and the stand-in is gone with it)
      const pick2 = await oneDueCard(page);
      await go(page, 'caro', 1200); await page.click('#rev');
      check(where, 'run 2 starts', await waitFor(page, () => !!(window.__ct && window.__ct.run && window.__tb.inputOn)));
      const q0 = await runState(page);
      check(where, 'Played for me: the first ask is the card (the lead-in played itself)', q0 && !q0.lead && q0.show && q0.k === 13, JSON.stringify(q0 && { k: q0.k, lead: q0.lead, show: q0.show }));
      check(where, 'the toggle in the run shows "Played for me"', /Played for me|משוחקים בשבילי/.test(await page.innerText('#leadtog')));
      await playSan(page, wrongSan(q0.fen, q0.moves[13])); await page.waitForTimeout(900);
      await playSan(page, q0.moves[13]);
      check(where, 'Played for me: the second look asks one move of his before the missed one too', await waitFor(page, () => { const r = window.__ct.run; return r.sess.redo && r.k() === 11 && r.lead() && window.__tb.inputOn; }, 15000), JSON.stringify(await runState(page)));
      await playSan(page, q0.moves[11]); await waitFor(page, () => window.__ct.run.k() === 13 && window.__tb.inputOn, 8000);
      await playSan(page, q0.moves[13]);
      await waitFor(page, () => !!document.querySelector('#hub'), 10000);
      // the toggle on the line screen
      await go(page, `caroline-${pick2.piece}`, 1000);
      await page.tap('#lmore > summary'); await page.waitForTimeout(400); // (the toggle sits behind "More" on the line page)
      check(where, 'the line screen has the toggle, set to "Played for me"', /Played for me|משוחקים בשבילי/.test(await page.innerText('#leadtog')));
      await sweep('line screen');
      await shot(page, `leadin-line-${where}`);
      await barClick(page, '#leadtog', { tap: true }); await page.waitForTimeout(300); // (a row of the "..." menu)
      check(where, 'the line screen toggle flips it to "I play them" and keeps it', await ct(page, () => __ct.PREF.leadin) === 'me' && await prefNow(page) === 'me' && /I play them|אני משחק אותם/.test(await page.innerText('#leadtog')));
      // in a run: switch to "Played for me" at a lead-in move, the rest of the lead-in plays itself
      await oneDueCard(page);
      await go(page, 'caro', 1000); await page.click('#rev');
      await waitFor(page, () => !!(window.__ct && window.__ct.run && window.__tb.inputOn));
      const z0 = await runState(page);
      check(where, 'back on "I play them": the run asks from move 1 again', z0 && z0.lead && z0.k === 1);
      await barClick(page, '#leadtog', { tap: true });
      check(where, 'switching in the run plays the rest of the lead-in itself', await waitFor(page, () => { const r = window.__ct.run; return r.k() === 13 && !r.lead() && window.__tb.inputOn; }, 15000));
      await page.click('.topbar .x').catch(() => {}); await page.waitForTimeout(500);

      /* 3. learning: only what is new to him is asked, and one clean run from memory ends it */
      await ct(page, () => { __ct.PREF.leadin = 'me'; });
      const lp = await ct(page, () => {
        const { CD, S, nowCtx } = __ct, tomorrow = CD.addDays(nowCtx().today, 1);
        for (const Tr of __ct.activeTrees()) for (const c of Object.values(__ct.cardsOf(Tr))) { c.due = tomorrow; delete c.at; }
        __ct.daily().newMoves = 0;
        return 'c-main-nf3';
      });
      await forgetLine(page, lp);
      await go(page, `caroline-${lp}`, 1000);
      const learnBtn = await page.innerText('#rev');
      check(where, 'the unlearned line offers "Learn it"', /Learn it|למד/.test(learnBtn), learnBtn);
      // the guided round: play each of his moves as asked; the line's question must not come before the last of them
      let asked = 0, early = null, sawQuiz = false;
      const guided = async () => {
        await page.click('#rev');
        await waitFor(page, () => !!(window.__ct && window.__ct.line));
        asked = 0; early = null; sawQuiz = false;
        for (let guard = 0; guard < 400; guard++) {
          const L = await lineState(page);
          if (!L) { await sleep(150); continue; }
          if (L.round === 'memory') return true;
          if (await page.$('#qopts')) {
            const all = L.moves.filter((m, i) => i % 2 === 1 && i >= L.newFirst).length; sawQuiz = true; if (asked < all) early = `after ${asked} of ${all} moves`;
            for (const b of await page.$$('#qopts button')) { if (await page.$('#qnext')) break; await b.click().catch(() => {}); await sleep(120); }
            if (await page.$('#qnext')) await page.click('#qnext'); await sleep(250); continue;
          }
          if (L.on && L.k < L.moves.length) { const k0 = L.k; await playSan(page, L.moves[L.k]); asked++; await waitFor(page, k => window.__ct.line.k() > k || !!document.querySelector('#qopts') || window.__ct.line.round() === 'memory', 8000, k0); continue; }
          await sleep(150);
        }
        return false;
      };
      const mem = await guided();
      check(where, 'the guided round ended', mem);
      check(where, "the line's question came after the line, not in the middle of it", sawQuiz && !early, sawQuiz ? early : 'no question');
      const taught = mem ? await lineState(page) : null;
      check(where, 'the guided round asks only the moves he does not know yet (the start plays itself)', mem && taught.newFirst > 1 && taught.newFirst === taught.asked[0] && asked === taught.asked.length, JSON.stringify(taught && { asked, plies: taught.asked, newFirst: taught.newFirst }));
      if (mem) {
        check(where, 'the run from memory starts by itself (no "Start" page)', !(await page.$('#go2')) && await waitFor(page, () => window.__tb.inputOn, 10000));
        const m0 = await lineState(page);
        check(where, 'it starts at the first new move, whatever the lead-in setting', m0 && m0.k === m0.newFirst && m0.errors === 0, JSON.stringify(m0 && { k: m0.k, newFirst: m0.newFirst }));
        check(where, 'a lesson has no lead-in switch', !(await page.$('.topbar #leadtog')));
        await shot(page, `leadin-memory-${where}`); await sweep('memory round');
        const at = [];
        await watchMsg(page);
        for (let g = 0; g < 200 && !(await page.$('#qopts[data-plan]')); g++) {
          const L = await lineState(page);
          if (L && L.on && L.k < L.moves.length) { const k0 = L.k; at.push(k0); await playSan(page, L.moves[k0]); await waitFor(page, k => window.__ct.line.k() !== k || !!document.querySelector('#qopts[data-plan]'), 8000, k0); continue; }
          await sleep(150);
        }
        const praise = await msgsSaid(page, /Clean from memory|נקי מהזיכרון|You got it|הצלחת/), atPlan = (await page.innerText('#msg')).trim();
        check(where, 'one clean run: each new move once, "Clean from memory!" under the last one, then the plan with no praise under it', JSON.stringify(at) === JSON.stringify(taught.asked) && !!(await page.$('#qopts[data-plan]')) && praise.some(m => /Clean|נקי/.test(m[0])) && !praise.some(m => m[1]) && atPlan === '', JSON.stringify({ at, plies: taught.asked, praise, atPlan }));
      }

      /* 4. two slips from memory: the missed moves alone, until each is right once without help */
      await go(page, 'today', 600);
      await ct(page, () => Object.keys(localStorage).filter(k => k.startsWith('ctAt:')).forEach(k => localStorage.removeItem(k))); // (the place kept in part 3 would be gone on with)
      const cardsAt = (moves, plies) => ct(page, ([moves, plies]) => import('/lib/chess.js').then(({ Chess }) => plies.map(n => { const { CD, TREES, regOf, cardsOf } = __ct, g = new Chess(); for (let i = 0; i < n; i++) g.move(moves[i]); const c = cardsOf(TREES.caro)[CD.cardIdAt(regOf(TREES.caro), CD.posKey(g.fen()), moves[n])]; return c ? { lapses: c.lapses, due: c.due, at: !!c.at, today: __ct.nowCtx().today } : null; })), [moves, plies]);
      await go(page, `caroline-${lp}`, 1000);
      if (check(where, 'the line is still to be learned', /Learn it|למד/.test(await page.innerText('#rev'))) && await guided()) {
        let played = asked;
        await waitFor(page, () => window.__tb.inputOn, 10000);
        const L0 = await lineState(page), plies = L0.asked, [A, B] = plies.slice(-2), before = await cardsAt(L0.moves, [A, B]);
        // one run from memory (or the missed moves) up to the next one or the plan; slips: plies with a wrong move first, then the right one
        const run = async (...slips) => {
          const at = [], due = new Set(slips), was = JSON.stringify((await lineState(page)).redo); let errs = 0;
          for (let g = 0; g < 200; g++) {
            const L = await lineState(page);
            if (await page.$('#qopts[data-plan]')) return { at, end: 'plan' };
            if (at.length && L.redo && JSON.stringify(L.redo) !== was) { await waitFor(page, () => window.__tb.inputOn, 10000); return { at, end: 'again', msg: await page.innerText('#msg') }; }
            if (L && L.on && L.k < L.moves.length) {
              if (due.delete(L.k)) { await playSan(page, wrongSan(await page.evaluate(() => window.__tb.fen()), L.moves[L.k])); await page.waitForTimeout(600); const w = await lineState(page); check(where, `a slip shows the move and asks it again on the spot (ply ${L.k})`, w.k === L.k && w.on && w.errors === ++errs, JSON.stringify(w)); continue; }
              const k0 = L.k; at.push(k0); await playSan(page, L.moves[k0]); played++;
              await waitFor(page, k => window.__ct.line.k() !== k || !!document.querySelector('#qopts[data-plan]'), 8000, k0); continue;
            }
            await sleep(150);
          }
          return { at, end: 'stuck' };
        };
        await watchMsg(page);
        const r1 = await run(A, B);
        check(where, 'run 1 goes on to the end after the slips, then only the missed moves start by themselves', r1.end === 'again' && JSON.stringify(r1.at) === JSON.stringify(plies) && /only the 2 moves you missed|המסעים שפספסת/.test(r1.msg) && !(await page.$('#go2')), JSON.stringify(r1));
        await shot(page, `leadin-missed-${where}`); await sweep('after a slip from memory');
        const b = await lineState(page);
        check(where, 'the first missed move is asked from the position just before it', b.k === A && JSON.stringify(b.redo) === JSON.stringify([A, B]), JSON.stringify(b));
        const r2 = await run(B);
        check(where, 'only those moves are asked; the one still wrong comes once more', r2.end === 'again' && JSON.stringify(r2.at) === JSON.stringify([A, B]) && /only the move you missed|רק המסע שפספסת/.test(r2.msg), JSON.stringify(r2));
        await shot(page, `leadin-redo-${where}`);
        const r3 = await run();
        check(where, 'right once without help: the plan', r3.end === 'plan' && JSON.stringify(r3.at) === JSON.stringify([B]), JSON.stringify(r3));
        const said = await msgsSaid(page, /You got it|הצלחת/), clean = await msgsSaid(page, /Clean from memory|נקי מהזיכרון/);
        check(where, 'it says "You got it", not "clean", and not under the plan\'s question', said.length > 0 && !said.some(m => m[1]) && !clean.length && (await page.innerText('#msg')).trim() === '', JSON.stringify({ said, clean, msg: await page.innerText('#msg') }));
        await shot(page, `leadin-plan-after-slip-${where}`); await sweep('the plan after a slip');
        console.log(`      ${where} moves played: ${played} (${plies.length} new moves, two slips in the first run and one in the second)`);
        check(where, 'the moves played: the new moves guided, once from memory, then the missed ones', played === 2 * plies.length + 3, `${played}`);
        for (let i = 0; i < 12 && !(await page.$('#nx')); i++) { await sleep(250); if (await page.$('#qnext')) await page.click('#qnext'); else await page.click('#qopts button:not([hidden])', { timeout: 1000 }).catch(() => {}); }
        const after = await cardsAt(L0.moves, [A, B]);
        const d = i => after[i] && after[i].lapses - (before[i] ? before[i].lapses : 0);
        check(where, 'moves put right in the lesson take no slip', d(0) === 0 && d(1) === 0, JSON.stringify({ before, after }));
      }

      /* 4b. one slip is one move again, not two more runs; an as good move is no slip; a line he left is gone on with (a fresh profile) */
      {
        const two = await launch({ phone: true, lang, baseURL: url, browser, leadin: null });
        const p = two.page, errs2 = errors(p);
        const line = () => lineState(p), fen = () => p.evaluate(() => window.__tb.fen()), inMenu = () => p.evaluate(() => !!document.querySelector('#lnrestart'));
        await openApp(p, 'today', { caro: true }); await loadBackup(p, backup);
        await ct(p, () => { __ct.PREF.leadin = 'me'; __ct.daily().newMoves = 0; });
        await forgetLine(p, lp);
        const open = async () => { await go(p, 'today', 500); await go(p, `caroline-${lp}`, 900); await p.click('#rev'); await waitFor(p, () => !!(window.__ct && window.__ct.line)); await p.waitForTimeout(1500); };
        const answer = async () => { for (const b of await p.$$('#qopts button')) { if (await p.$('#qnext')) break; await b.click().catch(() => {}); await sleep(120); } if (await p.$('#qnext')) await p.click('#qnext'); await sleep(250); };
        // guided, to the run from memory (it starts by itself)
        const learn = async () => {
          for (let g = 0; g < 300; g++) {
            const L = await line();
            if (L && L.round === 'memory') return true;
            if (await p.$('#qopts')) { await answer(); continue; }
            if (L && L.on && L.k < L.moves.length) { const k0 = L.k; await playSan(p, L.moves[k0]); await waitFor(p, k => window.__ct.line.k() > k || !!document.querySelector('#qopts') || window.__ct.line.round() === 'memory', 8000, k0); continue; }
            await sleep(150);
          }
          return false;
        };
        // his moves until `stop` says so; -> the plies asked
        const playOn = async stop => {
          const at = [], was = JSON.stringify((await line() || {}).redo);
          for (let g = 0; g < 200; g++) {
            const L = await line();
            if (await p.$('#qopts[data-plan]') || (at.length && L && JSON.stringify(L.redo) !== was) || stop(L, at)) return at;
            if (L && L.on && L.k < L.moves.length) { const k0 = L.k; at.push(k0); await playSan(p, L.moves[k0]); await waitFor(p, k => window.__ct.line.k() !== k || !!document.querySelector('#qopts[data-plan]'), 8000, k0); continue; }
            await sleep(150);
          }
          return at;
        };
        // the move on the board against the move the strip marks, and whether the board shows the end of the line
        const onBoard = () => p.evaluate(async () => { const { Chess } = await import('/lib/chess.js'), r = window.__ct.line, n = s => { const e = document.querySelector('#lm span.' + s); return e ? +e.dataset.n : -1; }; const c = new Chess(); for (const m of r.moves) c.move(m); return { k: r.k(), len: r.moves.length, now: n('now'), last: n('last'), atEnd: c.fen().split(' ')[0] === window.__tb.fen().split(' ')[0] }; });
        const settled = async () => { await waitFor(p, () => window.__tb.inputOn, 10000); return line(); }; // the reply has played: asked again
        await open();
        const guidedFrom = (await settled()).k; // (the start he knows has played itself)
        check(where, 'a line just opened has no "Start again"', !(await inMenu()));
        // a move as good as the line's in the guided step: said so, the arrow stays, the same move
        await judge(p, 0);
        const gq = await line();
        await playSan(p, wrongSan(await fen(), gq.moves[gq.k])); await sleep(900);
        const ga = await line();
        check(where, 'guided: a move as good as the line\'s gets "Also good", not "Not this"; the arrow stays', ga.round === 'guided' && ga.k === gq.k && ga.on && ga.errors === 0 && /Also good|גם זה מסע טוב/.test(ga.msg) && !!(await p.$('.ar-good')), JSON.stringify(ga));
        await judge(p, 500);
        // leave in the middle of learning it: back to the same move
        await playOn((L, at) => at.length >= 3);
        const g0 = await settled(); await open(); const g1 = await line();
        check(where, 'left while learning: it goes on at the same move', g1.round === 'guided' && g1.k === g0.k && g1.on, JSON.stringify([g0.k, g1.k, g1.round]));
        check(where, 'and the menu offers "Start again"', await inMenu());
        await p.evaluate(() => document.querySelector('#lnrestart').click()); await sleep(1500);
        const g2 = await settled();
        check(where, '"Start again" begins the line anew', g2.round === 'guided' && g2.k === guidedFrom && !(await inMenu()), JSON.stringify([guidedFrom, g2.k]));
        if (check(where, 'the guided round ends again', await learn())) {
          await waitFor(p, () => window.__tb.inputOn, 10000); await sleep(700);
          const mk = await onBoard();
          check(where, 'back at the first new move for the run from memory, the move strip marks the move on the board', mk.now === mk.k && mk.last === mk.k - 1, JSON.stringify(mk));
          const m0 = await line();
          // a move as good as the line's: said so, asked again, no slip
          await judge(p, 0);
          const alsoSan = wrongSan(await fen(), m0.moves[m0.k]);
          await playSan(p, alsoSan); await sleep(900);
          const also = await line();
          check(where, 'an as good move from memory is no slip: "Also good", the same move asked, unnamed', also.k === m0.k && also.on && also.errors === 0 && /Also good|גם זה מסע טוב/.test(also.msg) && !also.msg.includes(m0.moves[m0.k]) && !(await p.$('.ar-good')), JSON.stringify(also));
          await shot(p, `leadin-also-${where}`);
          await judge(p, 500);
          // one slip, then leave in the middle of the run
          await playOn(L => L && L.on && L.k >= m0.newFirst);
          const s0 = await line(), slipPly = s0.k;
          // (another move than the one called good above: a move once called good stays good for the visit, js/openfair.js)
          await playSan(p, new Chess(await fen()).moves().find(m => m !== s0.moves[slipPly] && m !== alsoSan && !/[+#]/.test(m) && !/^O/.test(m))); await sleep(900);
          check(where, 'a worse move from memory is a slip as before', (await line()).errors === 1 && /Not this|לא זה/.test((await line()).msg), JSON.stringify(await line()));
          await playOn((L, at) => at.length >= 1);
          const s1 = await settled(); await open(); const s2 = await line();
          check(where, 'left in the run from memory: same step, same move, the slip still counted', s2.round === 'memory' && s2.k === s1.k && s2.errors === 1 && s2.on && await inMenu(), JSON.stringify([s1.k, s2.k, s2.round, s2.errors]));
          await playOn(() => false);
          await waitFor(p, () => window.__tb.inputOn, 10000);
          check(where, 'the run ends and goes on with only the missed move', JSON.stringify((await line()).redo) === JSON.stringify([slipPly]) && /only the move you missed|רק המסע שפספסת/.test(await p.innerText('#msg')), await p.innerText('#view'));
          await watchMsg(p);
          const again = await playOn(() => false);
          await waitFor(p, () => !!document.querySelector('#qopts[data-plan]'), 8000);
          check(where, 'ONE slip: only that move again, then straight to the plan', JSON.stringify(again) === JSON.stringify([slipPly]) && !!(await p.$('#qopts[data-plan]')), JSON.stringify({ again, slipPly }));
          const got = await msgsSaid(p, /You got it|הצלחת/);
          check(where, 'it says so, not "clean", and the words are gone when the plan is asked', got.length > 0 && !got.some(m => m[1]) && (await p.innerText('#msg')).trim() === '', JSON.stringify(got));
          await sleep(600);
          const pe = await onBoard();
          check(where, 'the plan is asked over the end of the line, not over the missed move', pe.atEnd && pe.k === pe.len, JSON.stringify(pe));
          await shot(p, `leadin-plan-end-${where}`);
          await shot(p, `leadin-oneslip-plan-${where}`);
          await open();
          check(where, 'left at the plan: back at the plan', !!(await p.$('#qopts[data-plan]')), await p.innerText('#view'));
          for (let i = 0; i < 12 && !(await p.$('#nx')); i++) { await sleep(250); if (await p.$('#qnext')) await p.click('#qnext'); else await p.click('#qopts button:not([hidden])', { timeout: 1000 }).catch(() => {}); }
          check(where, 'the finished line leaves no kept place', !(await p.evaluate(id => Object.keys(localStorage).some(k => k.startsWith('ctAt:') && k.endsWith(`:line:${id}`)), lp)));
        }
        check(where, 'no page errors (the fresh profile)', errs2.list.length === 0, errs2.list.join(' | '));
        await two.close();
      }

      /* 5. review: after a wrong try the right move goes on by itself */
      await go(page, 'today', 600);
      const p5 = await oneDueCard(page);
      await ct(page, () => { __ct.PREF.leadin = 'auto'; });
      await go(page, 'caro', 1200); await page.click('#rev');
      await waitFor(page, () => !!(window.__ct && window.__ct.run && window.__tb.inputOn));
      const v = await runState(page);
      await playSan(page, wrongSan(v.fen, p5.moves[13])); await page.waitForTimeout(900);
      await playSan(page, p5.moves[13]); await page.waitForTimeout(150);
      const word = await page.evaluate(() => ({ msg: document.querySelector('#msg')?.textContent || '', next: !!document.querySelector('#nx') }));
      check(where, 'a right move after a wrong try says "Right" and has no "Next"', !word.next && /^(Right|נכון)/.test(word.msg), JSON.stringify(word));
      check(where, 'and the run goes on by itself (the missed card once more)', await waitFor(page, () => window.__ct.run.sess.redo && window.__tb.inputOn, 10000));

      /* 6. review with a slow or dead engine: a move that was not judged is no miss, and the card's schedule stays as it was */
      await go(page, 'today', 600);
      const p6 = await oneDueCard(page);
      await go(page, 'caro', 1200); await page.click('#rev');
      await waitFor(page, () => !!(window.__ct && window.__ct.run && window.__tb.inputOn));
      await page.evaluate(() => { window.__ct.retrySearch = async () => { throw new Error('no engine'); }; });
      const u = await runState(page);
      await playSan(page, wrongSan(u.fen, p6.moves[13]));
      const offered = await waitFor(page, () => !!document.querySelector('#checkshow'), 8000), said = await page.innerText('#view');
      check(where, 'review, no engine: it couldn\'t check, and offers "Show me"; no miss', offered && !/Not this|לא זה/.test(said) && (await runState(page)).slips === u.slips && JSON.stringify(await cardNow(page, p6.id)) === JSON.stringify(p6.before), said);
      await page.click('#checkshow'); await sleep(600);
      await playSan(page, p6.moves[13]); await sleep(900);
      check(where, 'after "Show me" the move is played and the card is as it was (still due)', JSON.stringify(await cardNow(page, p6.id)) === JSON.stringify(p6.before), JSON.stringify([await cardNow(page, p6.id), p6.before]));

      /* 7. a slow check: the lead-in switch takes the unjudged move back, "Show me" answers one tap after he looked back, and a move
         shown that way counts neither way (not for the card, not for the day's clean runs, not as "first time") */
      await go(page, 'today', 600);
      const p7 = await oneDueCard(page);
      await ct(page, () => { __ct.PREF.leadin = 'me'; });
      await go(page, 'caro', 1200); await page.click('#rev');
      await waitFor(page, () => !!(window.__ct && window.__ct.run && window.__tb.inputOn));
      const placed = n => { const g = new Chess(); for (const m of p7.moves.slice(0, n)) g.move(m); return g.fen().split(' ')[0]; };
      const hang = () => page.evaluate(() => { window.__ct.retrySearch = () => new Promise(() => {}); });
      await hang();
      const day0 = await ct(page, () => { const d = __ct.daily(); return [d.runs || 0, d.clean || 0]; });
      const l1 = await runState(page);
      await playSan(page, wrongSan(l1.fen, p7.moves[1])); await sleep(500);
      await barClick(page, '#leadtog', { tap: true });
      const moved = await waitFor(page, () => window.__ct.run.k() === 13 && !window.__ct.run.lead() && window.__tb.inputOn, 15000);
      const l2 = await runState(page);
      check(where, '"Played for me" while a lead-in move is checked: that move is taken back, then the line plays itself', moved && l2.fen.split(' ')[0] === placed(13) && l2.slips === 0, JSON.stringify(l2 && { k: l2.k, fen: l2.fen, slips: l2.slips }));
      await sleep(5000); // (past the time a check waits before it offers "Show me")
      check(where, 'and the check that was dropped offers nothing on the next question', !(await page.$('#checkshow')) && !!(await page.$('#hint')), await page.innerText('#view'));
      await playSan(page, wrongSan(l2.fen, p7.moves[13]));
      await sleep(400);
      await page.click('#nprev');
      check(where, 'looked back during a slow check', await waitFor(page, () => !!document.querySelector('#checkshow') && !document.querySelector('#nnow').hidden, 9000), await page.innerText('#view'));
      await page.click('#checkshow');
      check(where, 'one tap on "Show me" comes back and shows the move', await waitFor(page, () => !document.querySelector('#checkshow') && document.querySelector('#nnow').hidden && !!document.querySelector('.ar-good') && window.__tb.inputOn, 8000), await page.innerText('#view'));
      await judge(page, 500);
      await playSan(page, wrongSan((await runState(page)).fen, p7.moves[13])); await sleep(900);
      check(where, 'after "Show me" a wrong move, judged by now, is graded nowhere', (await ct(page, () => __ct.run.sess.slips.length)) === 0 && JSON.stringify(await cardNow(page, p7.id)) === JSON.stringify(p7.before), JSON.stringify([await cardNow(page, p7.id), p7.before]));
      await playSan(page, p7.moves[13]);
      check(where, 'the run with the shown move ends', await waitFor(page, () => !!document.querySelector('#hub'), 10000), await page.innerText('#view'));
      const end7 = await page.innerText('#view');
      check(where, 'its end claims nothing "first time", and says the move counts neither way', !/first time|בפעם הראשונה/i.test(end7) && /counts neither way|לא נספר לכאן/.test(end7), end7);
      check(where, 'and the day counts no run for it, clean or not', JSON.stringify(await ct(page, () => { const d = __ct.daily(); return [d.runs || 0, d.clean || 0]; })) === JSON.stringify(day0), JSON.stringify(day0));
      await shot(page, `leadin-shown-end-${where}`);
      await sweep('end with a shown move');
      check(where, 'no page errors', errs.list.length === 0, errs.list.join(' | '));
    } catch (e) { fails.push(`${where}: ${e.message.split('\n')[0]} @ ${(e.stack || '').split('\n')[1] || ''}`); }
    await close();
  }
  for (const f of fails) console.log('FAIL ' + f);
  return fails.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await leadin({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
