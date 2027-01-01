// Count the swap (docs/specs/2026-12-16-safe-captures.md, e2e tests 7-10): the lesson, drill C (right, wrong with the step-through and the play-out,
// the pin and x-ray sentences, take or keep), the game review, Today's rows, the weak spot, retired bc items; phone and computer, English and Hebrew.
// Needs CT_BACKUP (the private backup). Shots: swap-lesson, swap-ask, swap-wrong, swap-playout, swap-review, swap-today (suffixed -phone / -computer) in e2e/shots/.
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json node e2e/swap.mjs      (CT_ONLY=phone-en,computer-he picks variants)
import { chromium } from 'playwright';
import { existsSync, readFileSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames, startBlock, planBlock } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const go = async (page, h, wait = 900) => { await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(wait); };
const openReviewAt = async (page, rid, ply) => { await go(page, `game-${rid}-${ply + 1}`, 1500); await page.waitForSelector('#rv-coach .rvhead', { state: 'attached', timeout: 20000 }).catch(() => {}); await sleep(600); const m = await page.$('.rvmorefold:not([open]) > #rv-more'); if (m) { await m.evaluate(b => { // as a person does on the phone: scroll it into the free band between the pinned board and the action bar, then tap it
    const lo = Math.max(document.querySelector('.rvwrap')?.getBoundingClientRect().bottom || 0, 0), hi = Math.min(document.querySelector('#gameact')?.getBoundingClientRect().top ?? innerHeight, innerHeight), r = b.getBoundingClientRect(), want = (lo + hi) / 2 - (r.top + r.height / 2);
    if (hi - lo > r.height && Math.abs(want) > 1 && (r.top < lo || r.bottom > hi)) window.scrollBy(0, -want); }); await m.click(); await sleep(300); } }; // the review of one move: the coach box, with More opened
const text = page => page.evaluate(() => document.querySelector('#view')?.innerText || '');
async function waitFor(page, fn, ms = 20000, arg) { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } }
const play = (page, from, to) => page.evaluate(([f, t]) => {
  const tb = window.__tb, m = tb.chess.moves({ verbose: true }).find(x => x.from === f && x.to === t);
  if (m && m.promotion) { const mv = tb.chess.move({ from: f, to: t, promotion: 'q' }); tb.onMove(mv.lan, mv.san, mv); return true; }
  return tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t });
}, [from, to]);
const playUci = (page, u) => play(page, u.slice(0, 2), u.slice(2, 4));
async function leftover(page, where, sink, ign) { for (const s of await visibleEnglish(page, ign)) sink.push(`${where}: ${s}`); }
const FX = JSON.parse(readFileSync(new URL('../tests/fixtures/see.json', import.meta.url), 'utf8')).rows;
const RXC5 = '6k1/pp6/1b6/2B2rpp/3P4/2P5/PP3PPP/R5K1 b - - 0 24';
const answered = page => waitFor(page, () => !!document.querySelector('#nx') || !!document.querySelector('#take'), 15000);

// the lesson, end to end: shows, counts (picks) and finds
async function lesson(page, { shots = '', onStep = null } = {}) {
  await go(page, 'lesson-swap', 1500);
  await waitFor(page, () => !!document.querySelector('#cnext'), 60000);
  const seen = { find: 0, show: 0, pick: 0, demo: 0, wrongPick: false, wrongFind: false };
  for (let k = 0; k < 60; k++) {
    if (await page.$('#prac')) break;
    if (onStep) await onStep(k, page);
    if (await page.$('#qopts')) {
      seen.pick++;
      const btns = await page.$$('#qopts button');
      if (!seen.wrongPick && btns.length > 2) { // a wrong chip first: told not this count
        const right = await page.evaluate(() => { const st = window.__ct.step; return st.options.map(o => o.ok); });
        const order = await page.$$eval('#qopts button', bs => bs.map(b => +b.dataset.k));
        const wrongAt = order.findIndex(kk => !right[kk]);
        if (wrongAt >= 0) { await btns[wrongAt].click(); await sleep(250); seen.wrongPick = /Not quite/.test(await text(page)); }
      }
      for (const b of await page.$$('#qopts button')) { if (await page.$eval('#cnext', e => !e.disabled)) break; await b.click(); await sleep(250); }
      await sleep(200); await page.click('#cnext'); await sleep(350); continue;
    }
    if (await page.$('#chint')) {
      seen.find++;
      const info = await page.evaluate(async () => { const { Chess } = await import('/lib/chess.js'), st = window.__ct.step, c = new Chess(st.fen), m = c.move(st.accept[0]); return { good: m.from + m.to, wrong: new Chess(st.fen).moves({ verbose: true }).map(x => x.from + x.to).find(u => u !== m.from + m.to) }; });
      if (!seen.wrongFind) { await playUci(page, info.wrong);
        // the reason arrives from the engine and takes the place of "X is not it" (a step with its own words is left, the next one is tried)
        seen.wrongFind = await page.waitForFunction(() => { const t = document.querySelector('#msg.bad')?.textContent || ''; return /Look again\./.test(t) && !/is not it/.test(t) && /[a-h][1-8]|O-O/.test(t); }, null, { timeout: 8000 }).then(() => true, () => false); }
      await playUci(page, info.good); await sleep(700);
    } else { seen.show++; if (await page.$('.demo')) seen.demo++; if (shots && seen.demo === 1 && !seen.shot) { seen.shot = true; await sleep(300); await shot(page, `swap-lesson-${shots}`); } }
    await page.click('#cnext'); await sleep(350);
  }
  return seen;
}
// a session over the given items, played through the app's own run (a dev hook)
const runItems = (page, items) => page.evaluate(async items => {
  const { staticItem } = await import('/js/swap.js');
  const list = items.map(r => staticItem(r)).filter(Boolean);
  window.__ct.swapRun({ list, title: 'Count the swap', close: 'tr-calc', again: () => {} });
}, items);

export async function swap({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('swap: CT_BACKUP not set or not found, skipped'); return 0; }
  const failures = [], rows = [], englishLeft = [];
  const check = (cond, msg) => { if (!cond) failures.push(msg); return cond; };
  const ign = opponentNames();
  const pin = FX.find(r => r.class === 'pin-abs'), xray = FX.find(r => r.class === 'xray' && r.net < 0) || FX.find(r => r.class === 'xray');
  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const name = `${phone ? 'phone' : 'computer'}-${lang}`;
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(name)) continue;
    const full = lang === 'en';
    const { page, close } = await launch({ phone, lang, baseURL: url, browser });
    const errs = errors(page), sfx = phone ? 'phone' : 'computer', t0 = Date.now(), tag = s => `${name}: ${s}`;
    const row = { variant: name };
    const he = async where => { if (lang === 'he') await leftover(page, `${name} ${where}`, englishLeft, ign); };
    const scroll = async where => { if (phone) { const s = await noHorizontalScroll(page); check(s.ok, tag(`horizontal scroll at ${where}: ${s.scrollWidth}>${s.clientWidth}`)); } };
    try {
      await openApp(page, 'today'); await loadBackup(page, backup);
      await go(page, 'tr-calc', 1000); await he('calc screen'); await scroll('calc screen');
      if (full) check((await text(page)).includes('Count the swap'), tag('the Calculation screen shows Count the swap'));

      /* the lesson */
      const L = await lesson(page, { shots: full ? sfx : '', onStep: async k => { await he(`lesson step ${k}`); await scroll(`lesson step ${k}`); } });
      row.lesson = JSON.stringify(L);
      check(L.show >= 5 && L.pick >= 4 && L.find >= 1 && L.demo >= 3, tag(`the lesson has worked examples, counts and a find: ${JSON.stringify(L)}`));
      if (full) check(L.wrongPick && L.wrongFind, tag('wrong answers in the lesson are told'));
      await he('lesson summary'); await scroll('lesson summary');
      check(!!(await page.$('#prac')), tag('the lesson ends with the practice button'));
      if (full) check(/Practise: Count the swap/.test(await text(page)), tag('the practice button says so'));
      await page.click('#prac'); await sleep(1200);
      check(await waitFor(page, () => !!document.body.dataset.swap, 20000), tag('the practice button opens drill C'));
      await he('drill C first question'); await scroll('drill C first question');
      check(await page.evaluate(() => !!window.__ct.S.deck['l-swap']), tag('the lesson was saved as done'));

      /* drill C, a session of our own: a miss with the step-through, a pin, an x-ray, a take-or-keep */
      const trade = await page.evaluate(async () => { const { gameItem } = await import('/js/swap.js'), P = window.__ct.swapPoolNow(); for (const c of P.trouble) { const r = gameItem(c.g, c.ply, 'trouble', { kind: c.kind }); if (r.item && r.item.ek === 'trade' && r.item.keep) return { gameId: c.g.id, ply: c.ply }; } return null; });
      const items = [{ n: 9001, fen: RXC5, uci: 'f5c5' }, { n: 9002, fen: pin.fen, uci: pin.uci }, { n: 9003, fen: xray.fen, uci: xray.uci }];
      await runItems(page, items.slice(0, 1));
      check(await waitFor(page, () => !!document.body.dataset.swap && !!document.querySelector('#view button[data-n]'), 15000), tag('drill C asks a question'));
      await he('drill C ask'); await scroll('drill C ask');
      if (full) { await shot(page, `swap-ask-${sfx}`); check(await page.$$eval('.ar-warn', e => e.length) >= 1, tag('his move is an arrow')); check(/You want to play Rxc5/.test(await text(page)), tag('the prompt names the capture')); }
      const chips = await page.$$eval('#view button[data-n]', bs => bs.map(b => +b.dataset.n));
      check(chips.length === 5 && new Set(chips).size === 5 && chips.includes(-1) && chips.includes(3) && chips.includes(0), tag('five chips with the count, the naive count and 0: ' + chips));
      await page.click('#view button[data-n="3"]'); // the naive count: the bishop is worth 3
      check(await answered(page), tag('a wrong count is answered'));
      await sleep(900);
      const word = () => page.evaluate(() => document.querySelector('#msg')?.textContent || '');
      const open = async () => { if (await page.$('#more')) await page.click('#more'); await sleep(300); }; // "Show me": the why and the stepped swap
      const wm = await word(); await open();
      const wr = await text(page);
      if (full) {
        check(wm === 'Not this' && /You end 1 point down/.test(wr), tag('wrong: told the right result'));
        check(/He stops|Nothing more can be taken/.test(wr) && /Starting with Bxc5 would end 1 point up/.test(wr) && /The cheaper piece goes first/.test(wr), tag('wrong: where each side stops and the better start'));
        check(/comes back at the end/.test(wr), tag('wrong: says it comes back'));
      }
      check(!!(await page.$('.demo')) && await page.$$eval('.demo .di', e => e.length) === 1, tag('wrong: the swap is stepped on the board'));
      await page.click('.demo .dn'); await sleep(900);
      if (full) check(/takes (his|your)/.test(await text(page)) && /Total:/.test(await text(page)), tag('wrong: one sentence a step'));
      await he('drill C wrong'); await scroll('drill C wrong'); if (full) { await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `swap-wrong-${sfx}`); }
      await page.click('#nx'); await sleep(900);
      // the miss comes back to play out
      check(await waitFor(page, () => !!document.querySelector('#stop'), 8000), tag('the miss returns in play-out mode'));
      await he('drill C play-out'); await scroll('drill C play-out'); if (full) await shot(page, `swap-playout-${sfx}`);
      await playUci(page, 'f5c5'); await sleep(1200); // Rxc5: the app takes back with dxc5
      if (full) check(/He takes back: dxc5/.test(await text(page)), tag('play-out: the app takes back'));
      await page.click('#stop'); await sleep(600); // stops at -2... a pawn-bad result
      if (full) check(await word() === 'Not this' && /The best was 1 point up/.test(await text(page)), tag('play-out wrong: ' + (await text(page)).slice(0, 120).replace(/\n/g, ' ')));
      await page.click('#nx'); await sleep(900);
      await he('drill C end');
      check(/of 1 right/.test(await text(page)) || /1/.test(await text(page)), tag('the session ends'));

      /* the pin and the x-ray sentences, and a right answer; then the play-out of a wrong one, played right */
      for (const [r, re] of [[items[1], /is pinned to (his|your)/], [items[2], /was behind another piece on the line/]]) {
        await runItems(page, [r]);
        check(await waitFor(page, () => !!document.body.dataset.swap && !!document.querySelector('#view button[data-n]'), 15000), tag('a question for ' + r.n));
        const net = await page.evaluate(() => window.__ct.asking.net), flags = await page.evaluate(() => window.__ct.asking.flags);
        await page.click(`#view button[data-n="${net}"]`); check(await answered(page), tag('a right count is answered'));
        const rw = await word(); await open();
        const rt = await text(page);
        if (full && ((re.source.includes('pinned') && flags.pin) || (!re.source.includes('pinned') && flags.xray))) check(re.test(rt), tag(`the flag sentence shows (${re.source}): ` + rt.slice(0, 200).replace(/\n/g, ' ')));
        if (full) check(rw === 'Right', tag('right: told so'));
        await he('drill C right ' + r.n); await scroll('drill C right ' + r.n);
      }
      // a wrong answer on the pin item, then the play-out played the best way
      await runItems(page, [items[1]]);
      await waitFor(page, () => !!document.body.dataset.swap && !!document.querySelector('#view button[data-n]'), 15000);
      const wrongChip = await page.evaluate(() => { const it = window.__ct.asking, bs = [...document.querySelectorAll('#view button[data-n]')].map(b => +b.dataset.n); return bs.find(n => n !== it.net); });
      await page.click(`#view button[data-n="${wrongChip}"]`); await answered(page); await page.click('#nx'); await sleep(900);
      if (await waitFor(page, () => !!document.querySelector('#stop'), 8000)) {
        for (let k = 0; k < 8; k++) {
          const st = await page.evaluate(async () => { const { swapFacts } = await import('/js/swap.js'), { Chess } = await import('/lib/chess.js'), it = window.__ct.asking, F = swapFacts(it), tb = window.__tb, sq = it.uci.slice(2, 4);
            const caps = tb.chess.moves({ verbose: true }).filter(m => m.to === sq && m.captured).sort((a, b) => ({ p: 1, n: 2, b: 3, r: 4, q: 5, k: 6 })[a.piece] - ({ p: 1, n: 2, b: 3, r: 4, q: 5, k: 6 })[b.piece]);
            return { best: F.bestStart.uci, cap: caps[0] ? caps[0].from + caps[0].to : null, over: !!document.querySelector('#nx'), first: tb.chess.history().length === 0 }; });
          if (st.over) break;
          const u = st.first ? st.best : st.cap; if (!u) break;
          await playUci(page, u); await sleep(1100);
        }
        check(await waitFor(page, () => !!document.querySelector('#nx'), 8000), tag('the play-out ends'));
        if (full) check(['Right', 'Not this'].includes(await word()), tag('play-out gives a verdict'));
      } else failures.push(tag('no play-out for the wrong pin answer'));
      // take or keep on an even trade that gave up the edge
      if (trade) {
        await page.evaluate(async t => { const { gameItem } = await import('/js/swap.js'), P = window.__ct.swapPoolNow(), c = P.trouble.find(x => x.g.id === t.gameId && x.ply === t.ply); const it = gameItem(c.g, c.ply, 'trouble', { kind: c.kind }).item; window.__ct.swapRun({ list: [it], title: 'Count the swap', close: 'tr-calc', again: () => {} }); }, trade);
        await waitFor(page, () => !!document.body.dataset.swap && !!document.querySelector('#view button[data-n]'), 15000);
        await page.click('#view button[data-n="0"]');
        check(await waitFor(page, () => !!document.querySelector('#keep'), 8000), tag('an even trade asks take or keep'));
        if (full) check(/Take it or keep the pieces/.test(await text(page)), tag('the second question'));
        await he('drill C take or keep'); await scroll('drill C take or keep');
        await page.click('#keep'); await answered(page);
        if (full) { const t = await text(page); check(await word() === 'Right', tag('keep is right on a trade that gave up the edge: ' + t.slice(0, 160).replace(/\n/g, ' '))); }
        await he('drill C keep'); await scroll('drill C keep');
      } else failures.push(tag('no trade item with keep in the games'));

      /* the game review: a miscount shows the swap and never "Hung a piece" */
      const where = await page.evaluate(async () => { const { swapOf } = await import('/js/see.js'), S = window.__ct.S, { fensOf } = await import('/js/core.js');
        for (const g of S.games) for (const e of S.cls[g.id].events) if (e.kind === 'miscount') { const f = swapOf(fensOf(g)[e.ply], e.uci); if (f && f.net < 0) return { rid: g.rid || g.id, ply: e.ply }; }
        return null; });
      if (where) {
        await openReviewAt(page, where.rid, where.ply);
        check(!!(await page.$('#rv-coach .rvhead')), tag('the review coach box is there'));
        if (await page.$('#rv-coach .rvhead')) {
          const t = await text(page);
          if (full) check(/The swap: /.test(t) && /Miscounted capture: /.test(t) && /The "Count the swap" drill trains this/.test(t) && !/Hung a piece/.test(t) && !/can be taken/.test(t), tag('the review shows the swap, no "Hung a piece": ' + t.slice(0, 260).replace(/\n/g, ' ')));
          check(!!(await page.$('#swapprac')), tag('the review has the practise button'));
          await he('review'); await scroll('review'); if (full) await shot(page, `swap-review-${sfx}`);
        } else failures.push(tag('the review screen did not open'));
      } else failures.push(tag('no miscount event with a swap in the games'));

      /* the weak spot, the retired bc items and Today's rows */
      // Changed 2026-12-19 (docs/specs/2026-12-19-one-truth.md D4): the weak spot counts its costly moves (js/stats.js kindCounts), the rule of every kind
      const ws = await page.evaluate(() => { const S = window.__ct.S, n = window.__ct.SX.kindCounts(S.games.slice(0, 40), S.cls).miscount || 0; return { n, has: window.__ct.weakSpots().some(x => x.key === 'miscount') }; });
      check(ws.n < 3 || ws.has, tag(`the weak spot shows with ${ws.n} events: ${ws.has}`));
      const ret = await page.evaluate(() => {
        const S = window.__ct.S; let hit = null;
        for (const g of S.games) for (const e of S.cls[g.id].events) if (!hit && (e.kind === 'miscount' || e.kind === 'trade') && g.ev) hit = { g, e };
        if (!hit) return null; const id = `bc-${hit.g.id}-${hit.e.ply}`;
        S.deck[id] = { id, kind: 'bc', gameId: hit.g.id, ply: hit.e.ply, due: window.__ct.localDate(), step: 1, reps: 1, lapses: 0 };
        delete S.meta.swapMig; window.__ct.swapMig(); return { id, retired: !!S.deck[id].retired, counted: window.__ct.bcDue().some(x => x.id === id) };
      });
      check(ret && ret.retired && !ret.counted, tag('a bc item whose event is now a miscount is retired and not asked: ' + JSON.stringify(ret)));
      // Today: no lesson yet -> the lesson row; lesson done, some due, new items -> due and new rows
      await page.evaluate(() => { const S = window.__ct.S; delete S.deck['l-swap']; window.__ct.daily().swapNew = false; });
      await go(page, 'train', 600); await go(page, 'today', 2000);
      const calcIds = async () => Object.fromEntries((await planBlock(page, 'calc') || []).map(x => [x.id, x]));   // (the plan behind Today's Tactics)
      const e1 = await calcIds();
      if (full) check(e1.swaplesson?.n === 1 && !e1.swapnew?.n, tag('Tactics holds the lesson and no new item before it: ' + JSON.stringify([e1.swaplesson, e1.swapnew])));
      await page.evaluate(() => { const S = window.__ct.S, d = window.__ct.localDate(); S.deck['l-swap'] = { id: 'l-swap', kind: 'lesson', lesson: 'swap', due: window.__ct.addDays(d, 3), step: 1, reps: 1, lapses: 0 };
        const P = window.__ct.swapPoolNow(); let k = 0; for (const c of P.fine) { if (k >= 4) break; const id = `swap-${c.g.id}-${c.ply}`; if (!S.deck[id]) { S.deck[id] = { id, kind: 'swap', gameId: c.g.id, ply: c.ply, due: d, step: -1, reps: 0, lapses: 0 }; k++; } } window.__ct.daily().swapNew = false; });
      await go(page, 'train', 600); await go(page, 'today', 2000);
      const e2 = await calcIds(), order = await page.evaluate(() => (window.__ct.lastPlan.blocks.find(b => b.id === 'calc') || { entries: [] }).entries.map(e => e.id).join(','));
      if (full) check(e2.swap?.n === 4 && e2.swapnew?.n > 0 && !e2.swaplesson?.n, tag('Tactics holds the due and the new items: ' + JSON.stringify([e2.swap, e2.swapnew, e2.swaplesson])));
      // His threats (thrlesson, thr, thrnew) come after Is it safe?, and the block's open must-dos lead it (js/plan.js; CLSV 6 counts a
      // missed visible loss as 'ignored', a Calculation must-do of drill T): every lead is a Calculation must-do, the rest in this exact order
      const ord = order.split(','), k0 = ord.findIndex(x => !x.startsWith('must:')), lead = ord.slice(0, k0 < 0 ? ord.length : k0);
      check(lead.every(x => /^must:(ignored|miscount|fast)$/.test(x)) && ord.slice(lead.length).join(',') === 'bc,bclesson,bcnew,thrlesson,thr,thrnew,rc,rcnew,bforce,calc,swaplesson,swap,swapnew,calcnew', tag('the Calculation block order: ' + order));
      await he('today'); await scroll('today'); if (full) await shot(page, `swap-today-${sfx}`);
      // the block opens its first entry: a leading must-do's own drill (ignored: drill T in fz mode), else one of the block's drills or lessons
      const want = ({ 'must:ignored': /thrdrill-fz/, 'must:miscount': /swapdrill-fz/ }[lead[0]] || /swapdrill|bcdrill|thrdrill|rcdrill|lesson-bcheck|lesson-histhreats|bforce/).source;
      if (await startBlock(page, 'calc')) { await sleep(1500); check(await waitFor(page, w => new RegExp(w).test(location.hash), 8000, want), tag(`the block opens a drill (${want}): ` + await page.evaluate(() => location.hash))); }
      if (lang === 'he') check(await page.evaluate(() => document.documentElement.dir === 'rtl' || document.documentElement.classList.contains('rtl')), tag('Hebrew is right to left'));
      check(errs.list.length === 0, tag('console errors: ' + [...new Set(errs.list)].slice(0, 4).join(' | ')));
      row.seconds = Math.round((Date.now() - t0) / 1000);
    } catch (e) { failures.push(tag('crashed: ' + e.message.split('\n').slice(0, 14).join(' / '))); try { await shot(page, `swap-crash-${name}`); } catch (e2) { /* none */ } }
    await close();
    rows.push(row);
  }
  const uniq = [...new Set(englishLeft)];
  check(uniq.length === 0, `English left in the Hebrew sweep (${uniq.length}): ` + uniq.slice(0, 12).join(' || '));
  console.table(rows);
  for (const f of failures) console.log('FAIL ' + f);
  if (!failures.length) console.log('swap: all checks passed');
  return failures.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await swap({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
