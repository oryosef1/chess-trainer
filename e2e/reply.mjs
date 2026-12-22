// Check his reply (docs/specs/2026-12-21-check-his-reply.md), on Or's backup (CT_BACKUP): the pool is not empty, a right answer scores, a wrong one shows the arrow and the
// explanation, Safe or not? works both ways (his blunder and the safe move), a miss comes back tomorrow, Today and Train list it, the strip of three questions is above the board;
// phone 390 px and the 3440 px monitor, English and Hebrew. Shots in e2e/shots/: reply-name-<dev>, reply-wrong-<dev>, reply-safe-<dev>, reply-end-<dev> (dev = phone, wide, phone-he, wide-he).
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json CT_E2E=reply node e2e/run.mjs   (CT_ONLY=phone-en,wide-he picks variants)
import { existsSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames, openBlock, todayEnglish } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const go = async (page, h, wait = 900) => { await page.evaluate(h => { location.hash = h; }, h); await page.waitForTimeout(wait); };
const text = page => page.evaluate(() => document.querySelector('#view')?.innerText || '');
async function waitFor(page, fn, ms = 20000, arg) { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } }
const play = (page, u) => page.evaluate(([f, t]) => {
  const tb = window.__tb, m = tb.chess.moves({ verbose: true }).find(x => x.from === f && x.to === t);
  if (m && m.promotion) { const mv = tb.chess.move({ from: f, to: t, promotion: 'q' }); tb.onMove(mv.lan, mv.san, mv); return true; }
  return tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t });
}, [u.slice(0, 2), u.slice(2, 4)]);
const asking = page => page.evaluate(() => window.__ct.rcAsking);
const ready = page => waitFor(page, () => document.body.dataset.rcReady === '1', 20000);
const done = page => waitFor(page, () => !!document.body.dataset.rcDone, 20000);
const arrows = page => page.evaluate(() => document.querySelectorAll('#b g.arrow').length);

export async function reply({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('reply: CT_BACKUP not set or not found, skipped'); return 0; }
  const failures = [], rows = [], englishLeft = [], ign = opponentNames();
  const check = (cond, msg) => { if (!cond) failures.push(msg); return cond; };
  for (const wide of [false, true]) for (const lang of ['en', 'he']) {
    const name = `${wide ? 'wide' : 'phone'}-${lang}`, sfx = (wide ? 'wide' : 'phone') + (lang === 'he' ? '-he' : '');
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(name)) continue;
    const en = lang === 'en', tag = s => `${name}: ${s}`, row = { variant: name }, t0 = Date.now();
    const { page, close } = await launch({ phone: !wide, wide, lang, baseURL: url, browser });
    const errs = errors(page);
    const he = async where => { if (!en) for (const s of (await page.evaluate(() => location.hash)) === '#today' && await page.$('.plan .pbh') ? await todayEnglish(page, ign) : await visibleEnglish(page, ign)) englishLeft.push(`${name} ${where}: ${s}`); };
    const scroll = async where => { const s = await noHorizontalScroll(page); check(s.ok, tag(`horizontal scroll at ${where}: ${s.scrollWidth}>${s.clientWidth}`)); };
    const look = async (where, shotName = null) => { await he(where); await scroll(where); if (shotName) await shot(page, shotName); };
    // the sentences in both languages
    const S_ = en ? { wrongSafe: /It was not safe\./, back: /The ones you missed come back tomorrow\./, rightSafe: /Yes, it is safe\./, wrongNot: /It was safe: he has no answer that punishes it/, of: /3 of 6 right/, strip: /My checks\s*·\s*My captures\s*·\s*His checks & captures/ }
      : { wrongSafe: /זה לא היה בטוח/, back: /את מה שפספסת תראה שוב מחר/, rightSafe: /נכון: זה בטוח|זה בטוח/, wrongNot: /זה היה בטוח: אין לו תשובה/, of: /3 מתוך 6 נכונות/, strip: /השחים שלי\s*·\s*הלקיחות שלי\s*·\s*השחים והלקיחות שלו/ };
    try {
      await openApp(page, 'today'); await loadBackup(page, backup);
      /* 1. the pool is not empty, and Today, Train and the Skills page know the drill */
      const pool = await page.evaluate(() => { const P = __ct.RC.pool(); return { n: P.length, games: new Set(P.map(x => x.gameId)).size, kinds: [...new Set(P.map(x => x.label))].sort().join() }; });
      check(pool.n >= 50 && pool.games >= 20 && /capture/.test(pool.kinds), tag('the pool is not empty: ' + JSON.stringify(pool)));
      row.pool = pool.n;
      check(await waitFor(page, () => __ct.S.meta.rcPoolN > 0, 30000), tag('the background count of the pool fills S.meta.rcPoolN'));
      await go(page, 'today', 1800); await openBlock(page, 'calc');
      const calcE = await page.evaluate(() => (__ct.lastPlan.blocks.find(b => b.id === 'calc') || { entries: [] }).entries.map(e => `${e.id}:${e.n}`).join(','));
      check(/,rc:0,rcnew:5,/.test(calcE), tag(`Today's Calculation block holds 5 new positions of the drill (${calcE})`));
      const td = await text(page);
      if (en) check(/Check his reply, new: 5/.test(td), tag('Today shows the row "Check his reply, new: 5"')); else check(/בדוק את התשובה שלו, חדשים: 5/.test(td), tag('Today shows the Hebrew row'));
      await look('today');
      await go(page, 'tr-calc', 900);
      const tr = await text(page); check(en ? /Check his reply/.test(tr) && /Find his punishing answer before you move/.test(tr) : /בדוק את התשובה שלו/.test(tr), tag('the Calculation hub lists the drill'));
      await look('calc hub');
      await go(page, 'skill-threats', 1500);
      const sk = await text(page); check(en ? /Check his reply/.test(sk) : /בדוק את התשובה שלו/.test(sk), tag('the skill Seeing his threats lists the drill among its trainers'));
      /* 2. a session of six items with chosen modes: name right, name wrong, Not safe on his blunder then his reply, Safe on the safe move, Safe on his blunder, Not safe on the safe move */
      const list = await page.evaluate(async () => {
        const R = await import('/js/reply.js'), P = __ct.RC.pool(), by = new Map(), out = [];
        for (const it of P) { if (by.has(it.gameId)) continue; by.set(it.gameId, 1); }
        const safe = P.filter(it => R.safeAlt(__ct.S.byId[it.gameId], it)), plain = P.filter(it => !safe.includes(it) || true);
        const used = new Set(), take = (arr, f) => { const it = arr.find(x => !used.has(x.gameId)); used.add(it.gameId); out.push({ ...it, force: f }); };
        take(plain, { mode: 'name', cand: 'blunder' }); take(plain, { mode: 'name', cand: 'blunder' }); take(safe, { mode: 'safe', cand: 'blunder' });
        take(safe, { mode: 'safe', cand: 'alt' }); take(safe, { mode: 'safe', cand: 'blunder' }); take(safe, { mode: 'safe', cand: 'alt' });
        __ct.S.rcList = out; return out.map(x => x.id);
      });
      row.items = list.length;
      await go(page, 'rcdrill-list', 700);
      const step = async (k, fn) => {
        check(await waitFor(page, i => document.body.dataset.rc === i, 20000, list[k]), tag(`question ${k + 1} is asked`));
        const a = await asking(page);
        check(a && a.mode === ['name', 'name', 'safe', 'safe', 'safe', 'safe'][k] && a.cand === (k === 3 || k === 5 ? 'alt' : 'blunder'), tag(`question ${k + 1} has its mode: ${a && a.mode}/${a && a.cand}`));
        await fn(a);
        check(await done(page), tag(`question ${k + 1} is answered`));
        const t = await text(page); return { t, a };
      };
      const next = async () => { await page.click('#nx'); await sleep(500); };
      // the strip, the ghost arrow, the prompt (question 1)
      check(await waitFor(page, i => document.body.dataset.rc === i, 20000, list[0]), tag('the first question is asked'));
      const st = await page.evaluate(() => { const s = document.querySelector('.rcstrip'), b = document.querySelector('#b'); return { has: !!s, text: s ? s.innerText.replace(/\s+/g, ' ') : '', sBottom: s ? Math.round(s.getBoundingClientRect().bottom) : 0, bTop: b ? Math.round(b.getBoundingClientRect().top) : 0, vis: s ? s.getBoundingClientRect().height > 8 : false }; });
      check(st.has && S_.strip.test(st.text) && st.vis, tag('the strip of three questions is shown: ' + JSON.stringify(st)));
      if (!wide) check(st.sBottom <= st.bTop + 1, tag(`the strip is above the board: ${st.sBottom} <= ${st.bTop}`));
      const prompt0 = await page.evaluate(() => document.querySelector('#prompt').textContent);
      check(en ? /^You want .+\. What is his best answer\?$/.test(prompt0) : /אתה רוצה .+ מה תשובתו הטובה/.test(prompt0), tag('the prompt asks "You want to play X": ' + prompt0));
      check(await arrows(page) >= 1, tag('the ghost arrow of his played move is drawn'));
      check(await ready(page), tag('the move is played and his answer can be moved'));
      const after = await page.evaluate(() => { const a = __ct.rcAsking, g = __ct.S.byId[a.gameId]; return { turn: __tb.chess.turn(), me: g.color, last: __tb.chess.history({ verbose: true }).length }; });
      check(after.turn !== after.me, tag('the board played his move: the opponent is to move ' + JSON.stringify(after)));
      await look('question 1', `reply-name-${sfx}`);
      // 1: right
      let r = await step(0, async a => { await play(page, a.reply); });
      const told = () => page.evaluate(() => ({ ok: document.querySelector('#msg').classList.contains('ok'), bad: document.querySelector('#msg').classList.contains('bad'), say: document.querySelector('#say').textContent, small: document.querySelector('#bsmall').textContent, san: __ct.rcAsking.replySan }));
      let y = await told();
      check(y.ok && y.say.includes(y.san), tag('a right answer scores and one sentence names his best answer: ' + JSON.stringify(y)));
      check(y.small.length > 8 && await arrows(page) >= 1, tag('the right answer shows the better move (the small line and an arrow)'));
      check(!!(await page.$('#more')), tag('Show me plays his answer'));
      check(!!(await page.$('#rcalt')), tag('a button toggles the better move and his answer'));
      await look('question 1 answered'); await next();
      // 2: wrong (a quiet move the game has no line for)
      check(await ready(page), tag('question 2 is ready'));
      const wrongMv = await page.evaluate(() => { const a = __ct.rcAsking, g = __ct.S.byId[a.gameId], lines = g.ev[a.ply + 1].l.map(l => l.pv[0].slice(0, 4));
        const m = __tb.chess.moves({ verbose: true }).find(m => !m.captured && !/[+#]/.test(m.san) && !lines.includes(m.from + m.to)); return m ? m.from + m.to : null; });
      // (the engine is asked about a quiet move too: here it says three other moves are better and this one is far below; then, asked again, that it is as good)
      const quiet = await page.evaluate(async uci => {
        const a = __ct.rcAsking, g = __ct.S.byId[a.gameId], him = g.color === 'w' ? -1 : 1, asked = [];
        const ln = (v, u) => ({ t: 'c', v: v * him, pv: [u] }), eng = far => async (fen, o) => { asked.push(o.only ? 'only' : 'three'); return o.only ? { l: [ln(far ? -300 : 290, o.only[0])] } : { l: [ln(300, a.reply), ln(295, 'a1a1'), ln(290, 'b1b1')] }; };
        __ct.rcEngine = eng(false); const good = await __ct.RC.judge(g, a, uci); __ct.rcEngine = eng(true); const bad = await __ct.RC.judge(g, a, uci); return { good, bad, asked: asked.join() };
      }, wrongMv);
      check(quiet.good === true && quiet.bad === false && quiet.asked === 'three,only,three,only', tag('a quiet move is judged by the engine, not refused: ' + JSON.stringify(quiet)));
      r = await step(1, async a => { await play(page, wrongMv); }); await page.evaluate(() => { delete __ct.rcEngine; });
      y = await told();
      check(y.bad && y.say.includes(y.san), tag('a wrong answer says so and gives his best answer: ' + JSON.stringify(y)));
      check(y.say.length > 8 && !/undefined|NaN/.test(y.say + y.small), tag('a one-line explanation of the punishment is shown: ' + y.say));
      check(await arrows(page) >= 1, tag('the wrong answer shows his reply as an arrow'));
      await look('question 2 wrong', `reply-wrong-${sfx}`); await next();
      // 3: Safe or not? on his blunder: Not safe, then his reply
      check(!!(await page.$('#rcsafe')) && !!(await page.$('#rcnot')), tag('Safe / Not safe buttons are shown'));
      const btn = await page.evaluate(() => [document.querySelector('#rcsafe').textContent.trim(), document.querySelector('#rcnot').textContent.trim()]);
      check(en ? btn[0] === 'Safe' && btn[1] === 'Not safe' : btn[0] === 'בטוח' && btn[1] === 'לא בטוח', tag('the buttons read Safe / Not safe: ' + btn));
      await look('safe question', `reply-safe-${sfx}`);
      r = await step(2, async a => { await page.click('#rcnot'); check(await ready(page), tag('Not safe: the board plays his move and waits for his answer')); await play(page, a.reply); });
      y = await told(); check(y.ok && y.say.includes(y.san), tag('Not safe on his blunder, then showing the refutation, scores: ' + JSON.stringify(y))); await next();
      // 4: the safe move, Safe
      r = await step(3, async () => { await page.click('#rcsafe'); });
      check(S_.rightSafe.test(r.t) && await page.evaluate(() => document.querySelector('#msg').classList.contains('ok')), tag('Safe on the safe move scores: ' + r.t.slice(0, 120)));
      check(await arrows(page) >= 1, tag('the safe move shows his tempting reply as an arrow')); await next();
      // 5: his blunder called safe
      r = await step(4, async () => { await page.click('#rcsafe'); });
      check(S_.wrongSafe.test(r.t) && await page.evaluate(() => document.querySelector('#msg').classList.contains('bad')), tag('Safe on his blunder is wrong and names the punishment: ' + r.t.slice(0, 120))); await next();
      // 6: the safe move called not safe
      r = await step(5, async () => { await page.click('#rcnot'); });
      check(S_.wrongNot.test(r.t), tag('Not safe on the safe move is wrong: ' + r.t.slice(0, 120)));
      await look('question 6 wrong');
      await next();
      /* 3. the end: 3 of 6, and the spaced repetition: a right one is due in 1 day or more and a miss is due tomorrow */
      check(await waitFor(page, () => /\d/.test(document.querySelector('.hero h2')?.textContent || ''), 10000), tag('the end screen shows'));
      const end = await text(page); check(S_.of.test(end), tag('the end screen counts 3 of 6: ' + end.slice(0, 100)));
      check(S_.back.test(end), tag('the end screen says the misses come back tomorrow'));
      await look('end', `reply-end-${sfx}`);
      const deck = await page.evaluate(ids => { const d = __ct.S.deck, tm = __ct.addDays(__ct.localDate(), 1); return ids.map(i => d[i] ? { due: d[i].due, tm, step: d[i].step, lapses: d[i].lapses, kind: d[i].kind } : null); }, list);
      check(deck.every(x => x && x.kind === 'rc'), tag('every answered item is in the deck: ' + JSON.stringify(deck)));
      check(deck[1] && deck[1].due === deck[1].tm && deck[1].step === -1 && deck[1].lapses === 1, tag('a miss is due tomorrow: ' + JSON.stringify(deck[1])));
      check(deck[0] && deck[0].due >= deck[0].tm && deck[0].step >= 0, tag('a right answer moves up the ladder: ' + JSON.stringify(deck[0])));
      const dueN = await page.evaluate(() => __ct.RC.dueCount()); check(dueN === 0, tag('nothing is due yet today: ' + dueN));
      // tomorrow: the misses are due, and the free session puts them first
      const tmr = await page.evaluate(async () => { __ct.daily().rc = 0; for (const d of Object.values(__ct.S.deck)) if (d.kind === 'rc') d.due = __ct.addDays(__ct.localDate(), -1); return { due: __ct.RC.dueCount(), first: __ct.RC.due().length, day: __ct.RC.day() }; });
      check(tmr.due === 6 && tmr.day.due === 5 && tmr.day.new === 0, tag('the next day the due items fill the 5 of the day: ' + JSON.stringify(tmr)));
      check(errs.list.length === 0, tag('console errors: ' + [...new Set(errs.list)].slice(0, 4).join(' | ')));
      if (!en) check(await page.evaluate(() => document.documentElement.dir === 'rtl' || document.documentElement.classList.contains('rtl')), tag('Hebrew is right to left'));
      row.seconds = Math.round((Date.now() - t0) / 1000);
    } catch (e) { failures.push(tag('crashed: ' + e.message.split('\n').slice(0, 3).join(' / '))); try { await shot(page, `reply-crash-${name}`); } catch (e2) { /* none */ } }
    await close(); rows.push(row);
  }
  const uniq = [...new Set(englishLeft)];
  check(uniq.length === 0, `English left in the Hebrew sweep (${uniq.length}): ` + uniq.slice(0, 12).join(' || '));
  console.table(rows);
  for (const f of failures) console.log('FAIL ' + f);
  if (!failures.length) console.log('reply: all checks passed');
  return failures.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { chromium } = await import('playwright'), { serve } = await import('./serve.mjs');
  const s = await serve(), b = await chromium.launch(); const n = await reply({ url: s.url, browser: b }); await b.close(); await s.close(); process.exit(n ? 1 : 0);
}
