// See it blind (docs/specs/2026-12-19-visualise.md), with Or's backup (CT_BACKUP) in memory mode: a round of each drill and a short blind game on the
// phone in English and Hebrew and on a 3440 screen, with right and wrong answers, an illegal try, a peek, the summary and Home.
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json node e2e/blind.mjs      (CT_ONLY=phone-en,phone-he,wide-en picks devices)
// Shots: blind-<squares|paths|follow|puzzles|lines|game>-phone-{en,he}, blind-train-3440, blind-squares-3440.
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames } from './helpers.mjs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const go = async (page, h, ms = 1200) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(page, ms); };
const HE = /[֐-׿]/;
const SHOT_NAME = { sq: 'squares', pa: 'paths', fm: 'follow', bp: 'puzzles', ln: 'lines' };

export async function blind({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('blind: CT_BACKUP is not set'); return 1; }
  const rows = [], fails = [];
  const check = (dev, name, ok, info = '') => { if (process.env.CT_DEBUG) console.log(ok ? 'ok  ' : 'FAIL', dev, name, String(info).slice(0, 120)); rows.push({ dev, check: name.slice(0, 70), ok: ok ? 'yes' : 'NO', info: String(info).replace(/\n/g, ' | ').slice(0, 100) }); if (!ok) fails.push(`${dev} ${name}: ${String(info).replace(/\n/g, ' | ').slice(0, 200)}`); };
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null;
  const ign = opponentNames();
  const DEVICES = [['phone-en', { phone: true, lang: 'en' }], ['phone-he', { phone: true, lang: 'he' }], ['wide-en', { phone: false, lang: 'en', wide: true }]];
  for (const [dev, o] of DEVICES) {
    if (only && !only.includes(dev)) continue;
    const { page, close } = await launch({ phone: o.phone, lang: o.lang, baseURL: url, browser });
    if (o.wide) await page.setViewportSize({ width: 3440, height: 1440 });
    const errs = errors(page), en = o.lang === 'en', phone = o.phone, sfx = phone ? `phone-${o.lang}` : '3440';
    const english = new Set();
    const noEnglish = async () => { if (!en) for (const s of await visibleEnglish(page, ign)) english.add(s); };
    try {
      await openApp(page, 'today'); await loadBackup(page, backup); errs.clear();
      await page.evaluate(() => { window.__ct.S.meta.see = undefined; });

      /* ---- the Train card and the drills' page ---- */
      await go(page, 'train', 1500);
      const grp = await page.evaluate(() => ({ n: document.querySelectorAll('.groups .group').length, see: !!document.querySelector('.group[href="#tr-see"]'), txt: document.querySelector('.group[href="#tr-see"]')?.textContent || '' }));
      check(dev, 'Train has the See it blind card (7 cards)', grp.n === 7 && grp.see, JSON.stringify(grp));
      if (!phone) await shot(page, 'blind-train-3440');
      await noEnglish();
      await go(page, 'tr-see', 900);
      const rowsN = await page.evaluate(() => [...document.querySelectorAll('.list a.item[href^="#see-"]')].map(a => a.getAttribute('href')));
      check(dev, 'the page lists the five drills and the game', rowsN.join() === '#see-sq,#see-pa,#see-fm,#see-bp,#see-ln,#see-gm', rowsN.join());
      if (phone) { const s = await noHorizontalScroll(page); check(dev, 'drills page: no sideways scroll', s.ok, `${s.scrollWidth}>${s.clientWidth}`); }
      await noEnglish();
      // the plan switch
      await page.click('[data-act="seeplan"]'); await sleep(page, 300);
      check(dev, 'the plan switch saves per profile', await page.evaluate(() => window.__ct.S.meta.see.plan === true));
      await page.click('[data-act="seeplan"]'); await sleep(page, 200);

      /* ---- a round of each drill ---- */
      for (const d of ['sq', 'pa', 'fm', 'bp', 'ln']) {
        await go(page, 'see-' + d, 1200);
        const start = await page.evaluate(() => ({ h: document.querySelector('.hero h2')?.textContent, lvl: document.querySelector('.seelevel')?.textContent, home: !!document.querySelector('.topbar .home'), go: !!document.querySelector('#go') }));
        check(dev, `${d}: start screen has its level and the Home button`, start.go && start.home && /\d/.test(start.lvl || ''), JSON.stringify(start));
        await noEnglish();
        await page.click('#go'); await sleep(page, 700);
        const res = await drive(page, { d, en, phone, noEnglish, sfx, wrongAt: 2, peekAt: 1, shotName: `blind-${SHOT_NAME[d]}-${sfx}`, check: (n, ok, i) => check(dev, `${d}: ${n}`, ok, i) });
        check(dev, `${d}: reaches the summary`, res.done, JSON.stringify(res));
        if (!res.done) break;
        const sum = await page.evaluate(() => ({ h: document.querySelector('.hero h2')?.textContent || '', body: document.querySelector('.hero')?.innerText || '', again: !!document.querySelector('#again'), hub: !!document.querySelector('#hub') }));
        check(dev, `${d}: the summary says right of total, the score and the level`, /\d/.test(sum.h) && /\d/.test(sum.body) && sum.again && sum.hub, sum.h + ' / ' + sum.body.replace(/\n/g, ' ').slice(0, 80));
        check(dev, `${d}: it was saved (rounds, level, best)`, await page.evaluate(k => { const x = window.__ct.S.meta.see.d[k]; return x.rounds === 1 && x.lvl >= 1 && x.best > 0; }, d));
        if (phone) { const s = await noHorizontalScroll(page); check(dev, `${d}: summary: no sideways scroll`, s.ok, `${s.scrollWidth}>${s.clientWidth}`); }
        await noEnglish();
        if (d === 'sq') await shot(page, `blind-squares-summary-${sfx}`);
        if (d !== 'ln') { await page.click('#hub'); await sleep(page, 700); check(dev, `${d}: Other drills goes to the page`, await page.evaluate(() => location.hash === '#tr-see')); }
      }

      /* ---- the blind game: an illegal try, a peek, two moves, a resignation ---- */
      await go(page, 'see-gm', 900);
      await page.evaluate(() => { window.__ct.fixedReply = ['e7e5', 'b8c6']; });
      await noEnglish();
      await page.click('.opt[data-g=color][data-v=w]'); await page.click('.opt[data-g=strength][data-v="1500"]');
      check(dev, 'game: setup remembers the choice (pressed)', await page.evaluate(() => document.querySelector('.opt[data-g=strength][data-v="1500"]').getAttribute('aria-pressed') === 'true'));
      await page.click('#go'); await page.waitForSelector('#sanin', { timeout: 20000 }); await sleep(page, 300);
      await page.fill('#sanin', 'Qh5'); await page.click('#pkplay'); await sleep(page, 200);
      check(dev, 'game: an illegal move says so and stays his turn', await page.evaluate(() => /\S/.test(document.querySelector('#msg').textContent) && document.querySelector('#msg').classList.contains('bad') && !!document.querySelector('#sanin')));
      await noEnglish();
      await page.click('#peek'); await sleep(page, 300);
      check(dev, 'game: the peek shows a board, then it goes', await page.evaluate(() => !!document.querySelector('#peekov #peekb')));
      await page.waitForFunction(() => !document.querySelector('#peekov'), null, { timeout: 5000 });
      await page.click('.pkkey[data-k="clear"]');
      for (const k of ['e', '4']) await page.click(`.pkkey[data-k="${k}"]`);
      check(dev, 'game: the picker buttons write the move', await page.evaluate(() => document.querySelector('#sanin').value === 'e4'));
      await page.click('#pkplay');
      await page.waitForFunction(() => /e5/.test(document.querySelector('#bgml')?.textContent || ''), null, { timeout: 20000 });
      await sleep(page, 400);
      const ml = await page.evaluate(() => document.querySelector('#bgml').textContent.trim());
      check(dev, 'game: the running move list has both sides', /1\.e4/.test(ml) && /e5/.test(ml), ml);
      await page.fill('#sanin', 'Nf3'); await page.click('#pkplay');
      await page.waitForFunction(() => /Nc6/.test(document.querySelector('#bgml')?.textContent || ''), null, { timeout: 20000 });
      await sleep(page, 300);
      if (phone) { const s = await noHorizontalScroll(page); check(dev, 'game: no sideways scroll', s.ok, `${s.scrollWidth}>${s.clientWidth}`); }
      await noEnglish();
      await shot(page, `blind-game-${sfx}`);
      await page.click('#give'); await sleep(page, 700);
      const gend = await page.evaluate(() => ({ h: document.querySelector('.hero h2')?.textContent || '', board: !!document.querySelector('.hero #sb .board, #sb'), txt: document.querySelector('.hero')?.innerText || '', rev: !!document.querySelector('#rev'), again: !!document.querySelector('#again'), saved: window.__ct.S.meta.see.game }));
      check(dev, 'game: the end reveals the board, the game, the result, peeks and tries', gend.board && /e4/.test(gend.txt) && gend.rev && gend.again && gend.saved.played === 1 && gend.saved.peeks === 1 && gend.saved.illegals >= 1, JSON.stringify(gend).slice(0, 160));
      await noEnglish();
      await shot(page, `blind-game-end-${sfx}`);
      await page.click('#rev'); await sleep(page, 1200);
      check(dev, 'game: Review the game opens the analysis board', await page.evaluate(() => location.hash === '#analysis' && !!document.querySelector('#view .board, #view .boardwrap')));
      await go(page, 'see-gm', 600);

      /* ---- Home from a screen of the module ---- */
      await go(page, 'see-sq', 800); await page.click('#go'); await sleep(page, 500);
      await page.click('.topbar .home'); await sleep(page, 900);
      check(dev, 'Home leaves the round for Today', await page.evaluate(() => /^#?(today)?$/.test(location.hash)));
      if (!en) check(dev, 'no English or loose moves in Hebrew', english.size === 0, [...english].slice(0, 6).join(' | '));
    } catch (e) { check(dev, 'ran without crashing', false, e.message.split('\n').slice(0, 3).join(' / ')); await shot(page, `blind-crash-${dev}`).catch(() => {}); }
    check(dev, 'no console errors', errs.list.length === 0, [...new Set(errs.list)].slice(0, 3).join(' | '));
    await close();
  }
  console.table(rows.filter(r => r.ok !== 'yes').length ? rows.filter(r => r.ok !== 'yes') : rows.slice(-6));
  console.log(fails.length ? `blind: ${fails.length} failed\n` + fails.join('\n') : `blind: all ${rows.length} checks passed`);
  return fails.length;
}

// plays a round: answers by what the screen is asking (window.__ct.seeNow, dev only). A question or move number `wrongAt` is answered wrongly,
// the question `peekAt` is peeked at, the first move screen gets an illegal try. -> { done, steps }
async function drive(page, { d, en, phone, noEnglish, sfx, wrongAt, peekAt, shotName, check }) {
  let q = 0, peeked = false, shot1 = false, illegal = false, steps = 0, wrongDone = false;
  const t0 = Date.now();
  while (Date.now() - t0 < 150000) {
    steps++;
    if (await page.$('#again')) return { done: true, steps };
    const st = await page.evaluate(() => {
      const o = window.__ct.seeNow, enabled = [...document.querySelectorAll('.seeopt:not([disabled])')].map(b => b.dataset.v);
      return { rdy: !!document.querySelector('#rdy'), nx: !!document.querySelector('#nx'), opts: enabled.length, move: !!document.querySelector('#sanin') && !!document.querySelector('#pkplay') && !document.querySelector('#picker')?.hidden, now: o || null, prompt: document.querySelector('#prompt')?.textContent || '' };
    });
    if (st.rdy) { await noEnglish(); await page.click('#rdy'); await sleep(page, 250); continue; }
    if (st.opts && st.now && st.now.kind === 'choose') {
      if (!shot1) { shot1 = true; await noEnglish(); if (phone) { const s = await noHorizontalScroll(page); check('question screen: no sideways scroll', s.ok, `${s.scrollWidth}>${s.clientWidth}`); } await shot(page, shotName); }
      if (q === peekAt && !peeked) { peeked = true; await page.click('#peek'); await sleep(page, 300); check('a peek opens the board', await page.evaluate(() => !!document.querySelector('#peekov #peekb .board, #peekov #peekb')) ); await page.waitForFunction(() => !document.querySelector('#peekov'), null, { timeout: 5000 }); }
      const wrong = q === wrongAt ? st.now.opts.find(o => o !== st.now.answer) : null;
      const pick = wrong ?? st.now.answer;
      await page.click(`.seeopt:not([disabled])[data-v="${pick.replace(/"/g, '\\"')}"]`); q++;
      if (wrong) wrongDone = true;
      await sleep(page, 150); await noEnglish();
      continue;
    }
    if (st.move && st.now && st.now.kind === 'move') {
      if (!shot1) { shot1 = true; await noEnglish(); if (phone) { const s = await noHorizontalScroll(page); check('move screen: no sideways scroll', s.ok, `${s.scrollWidth}>${s.clientWidth}`); } await shot(page, shotName); }
      if (!illegal) {
        illegal = true; await page.fill('#sanin', 'Zz9'); await page.click('#pkplay'); await sleep(page, 200);
        check('an illegal move is refused with a message', await page.evaluate(() => document.querySelector('#msg').classList.contains('bad') && /\S/.test(document.querySelector('#msg').textContent)));
        if (q === 0 && !peeked) { peeked = true; await page.click('#peek'); await sleep(page, 300); await page.waitForFunction(() => !document.querySelector('#peekov'), null, { timeout: 5000 }); }
        // the picker's buttons write a move too
        await page.click('.pkkey[data-k="clear"]');
        const exp = st.now.expect; const keys = /^[KQRBN]/.test(exp) ? [exp[0], ...exp.replace(/[x+#]/g, '').slice(1).split('')] : exp.replace(/[x+#]/g, '').split('');
        if (/^[a-hKQRBN][a-h]?[1-8]?[a-h]?[1-8]?$/.test(exp.replace(/[x+#]/g, '')) && !/=/.test(exp)) { for (const k of keys) await page.click(`.pkkey[data-k="${k}"]`); const v = await page.evaluate(() => document.querySelector('#sanin').value); check('the picker buttons write the move', v === exp.replace(/[x+#]/g, ''), v + ' vs ' + exp); }
        else await page.fill('#sanin', exp.replace(/[+#]/g, ''));
        await page.click('#pkplay'); q++; await sleep(page, 300); continue;
      }
      const mv = d === 'ln' && q === wrongAt && !wrongDone ? (st.now.legal.find(m => m !== st.now.expect && !/[+#]/.test(m)) || st.now.expect) : st.now.expect;
      if (mv !== st.now.expect) wrongDone = true;
      await page.fill('#sanin', mv.replace(/[+#]/g, '')); await page.click('#pkplay'); q++; await sleep(page, 350); continue;
    }
    if (st.nx) { await noEnglish(); await page.click('#nx'); await sleep(page, 250); continue; }
    await sleep(page, 150);
  }
  return { done: false, steps, q };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await blind({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
