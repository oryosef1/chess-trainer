// The UX fixes of 2026-12-17 (lane fix-ux) that are not the game review (e2e/review.mjs has those):
// - keys on a computer: Enter = the screen's primary button, H = hint, Esc = back, each shown in its button's title; nothing while typing in a field,
//   no Enter while the board waits for his move. On Today, a puzzle, Drill A and the game review.
// - Learn (the tab, #train): one row per thing (no Quick start copies; the lesson and the drill of "Count the swap" have different names)
// - the break line on Today in Hebrew under all four looks; the not-signed-in toast leaves after a few seconds (phone)
// Needs CT_BACKUP (the private backup). Shots go to e2e/shots/.
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, shot, visibleEnglish, opponentNames } from './helpers.mjs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const go = async (page, h, ms = 1500) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(page, ms); };
// a move through the board's own input; a promotion picks its piece in the board's dialog with the keys (which the dialog keeps for itself)
const mv = async (page, u) => {
  await page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [u.slice(0, 2), u.slice(2, 4)]);
  if (!u[4]) return;
  await page.waitForFunction(() => document.querySelector('#b .promotion-dialog-group')?.childElementCount > 0, null, { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(300);
  for (let i = 0; i < 'qrbn'.indexOf(u[4]); i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
};
const title = (page, sel) => page.waitForFunction(([s]) => document.querySelector(s)?.title, [sel], { timeout: 3000 }).then(() => page.evaluate(s => document.querySelector(s)?.title || '', sel)).catch(() => '');

export async function keys({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('keys: CT_BACKUP not set or not found, skipped'); return 0; }
  const rows = [], fails = [];
  const check = (dev, name, ok, info = '') => { rows.push({ dev, check: name, ok: ok ? 'yes' : 'NO', info: String(info).slice(0, 110) }); if (!ok) fails.push(`${dev} ${name}: ${info}`); };

  /* ---- the computer, English: the keys ---- */
  {
    const dev = 'computer'; const { page, close } = await launch({ phone: false, lang: 'en', baseURL: url, browser }); const errs = errors(page);
    try {
      await openApp(page, 'today'); await loadBackup(page, backup);

      // Today: Enter is its one main button, Esc comes back
      await go(page, 'today', 2500);
      const t0 = await title(page, '#daygo');
      check(dev, 'Today: the main button shows Enter in its title', t0 === 'Enter', t0);
      await page.keyboard.press('Enter'); await sleep(page, 2500);
      const h1 = await page.evaluate(() => location.hash);
      check(dev, 'Today: Enter does the next thing', h1 !== '#today' || !!(await page.$('.topbar')), h1);
      const backT = await title(page, '.topbar .x, .pagehead a.back');
      await page.keyboard.press('Escape'); await sleep(page, 1800);
      check(dev, 'Esc goes back (the top bar back shows Esc)', backT === 'Esc' && (await page.evaluate(() => location.hash)) === '#today', `${backT} ${await page.evaluate(() => location.hash)}`);

      // a button that turns into another one where it stood ignores the pointer for a moment (js/bscreen.js barGuard); keys do not wait
      const g = await page.evaluate(async () => {
        const d = document.createElement('div'); d.className = 'actions'; document.querySelector('#view').prepend(d);
        const wait = ms => new Promise(r => setTimeout(r, ms));
        const put = async (id, label) => { d.innerHTML = `<button type="button" id="${id}">${label}</button>`; await wait(0); return d.firstChild; };
        const held = b => getComputedStyle(b).pointerEvents === 'none';
        await put('ta', 'One'); await wait(500);
        const b = await put('tb', 'Two'), changed = held(b); let keys = 0; b.onclick = () => keys++; b.click();
        await wait(450); const freed = !held(b);
        const same = held(await put('tb', 'Two'));
        d.remove(); return { changed, keys, freed, same };
      });
      check(dev, 'a button that changed where it stood waits a moment for the pointer; the same one drawn again does not', g.changed && g.keys === 1 && g.freed && !g.same, JSON.stringify(g));

      // a puzzle: Enter is nothing while he is to move, H marks the piece then shows the move, Enter after solving is Next puzzle
      await go(page, 'tr-tactics', 1200); await page.click('[data-act="mix"]');
      await page.waitForFunction(() => document.body.dataset.puzzle && window.__tb && window.__tb.inputOn, null, { timeout: 60000 });
      const pid = await page.evaluate(() => document.body.dataset.puzzle), cnt0 = await page.evaluate(() => document.querySelector('.topbar .cnt')?.textContent || '');
      check(dev, 'puzzle: the Hint button shows H, the back Esc', (await title(page, '#hintb')) === 'H' && (await title(page, '.topbar .x')) === 'Esc', '');
      await page.keyboard.press('Enter'); await sleep(page, 600);
      check(dev, 'puzzle: Enter does nothing while he is to move', await page.evaluate(p => document.body.dataset.puzzle === p && window.__tb.inputOn && !document.querySelector('#nx'), pid), '');
      await page.keyboard.press('h'); await sleep(page, 400);
      const m1 = await page.evaluate(() => document.querySelector('#msg')?.textContent || '');
      await page.keyboard.press('H'); await sleep(page, 400);
      const m2 = await page.evaluate(() => ({ msg: document.querySelector('#msg')?.textContent || '', arrows: document.querySelectorAll('#b g.arrow').length }));
      check(dev, 'puzzle: H marks the piece, H again shows the move', /The marked piece moves/.test(m1) && /Play the move on the arrow/.test(m2.msg) && m2.arrows === 1, `${m1} | ${JSON.stringify(m2)}`);
      const sol = await page.evaluate(id => window.__ct.PZ.byId(id).moves.slice(1), pid);
      for (let k = 0; k < sol.length; k += 2) { await page.waitForFunction(() => window.__tb.inputOn, null, { timeout: 15000 }).catch(() => {}); await mv(page, sol[k]); await sleep(page, 1100); }
      await page.waitForSelector('#nx', { timeout: 15000 }).catch(() => {});
      check(dev, 'puzzle: Next puzzle shows Enter in its title', (await title(page, '#nx')) === 'Enter', '');
      await sleep(page, 500); await page.keyboard.press('Enter'); await sleep(page, 2500);
      const p2 = await page.evaluate(() => ({ pid: document.body.dataset.puzzle, cnt: document.querySelector('.topbar .cnt')?.textContent || '' }));
      check(dev, 'puzzle: Enter after solving opens the next puzzle', p2.pid !== pid && p2.cnt !== cnt0, `${cnt0} -> ${p2.cnt}`);
      await shot(page, 'keys-puzzle-computer');
      await page.keyboard.press('Escape'); await sleep(page, 1500);
      check(dev, 'puzzle: Esc leaves the session', !(await page.$('.topbar')), await page.evaluate(() => location.hash));

      // Drill A (Is it safe?): no Enter while he answers on the board; after the answer Enter is Next
      await go(page, 'bcdrill', 2500);
      await page.waitForFunction(() => document.body.dataset.bc && window.__tb && window.__tb.inputOn && document.querySelector('#safe'), null, { timeout: 60000 }).catch(() => {});
      const b0 = await page.evaluate(() => ({ id: document.body.dataset.bc, cnt: document.querySelector('.topbar .cnt')?.textContent || '' }));
      await page.keyboard.press('Enter'); await sleep(page, 600);
      check(dev, 'Drill A: Enter does not answer for him (not "It\'s safe")', await page.evaluate(() => !document.querySelector('#nx') && window.__tb.inputOn), '');
      await page.click('#safe');
      await page.waitForSelector('#nx', { timeout: 120000 }).catch(() => {});
      await sleep(page, 600); await page.keyboard.press('Enter'); await sleep(page, 2000);
      const b1 = await page.evaluate(() => document.querySelector('.topbar .cnt')?.textContent || '');
      check(dev, 'Drill A: Enter after the answer is Next', b0.cnt && b1 && b1 !== b0.cnt, `${b0.cnt} -> ${b1}`);

      // the game review: Enter on the summary is Fix my mistakes; in the step-through Next key moment; Esc leaves the review
      const rid = await page.evaluate(() => { const S = window.__ct.S; const g = S.games.find(x => S.imported.has(x.id) && S.cls[x.id].score === 0 && window.__ct.nBl(x) > 0); return g && g.rid; });
      // (a game not reviewed opens on its first question: the start page, and Enter on it, is a reviewed game's)
      await page.evaluate(rid => { const S = window.__ct.S, g = S.byRid[rid]; S.reviews[g.id] = { id: g.id, flags: {}, done: true }; }, rid);
      await go(page, 'games', 1200); await go(page, 'game-' + rid, 2500);
      // the start of the review: Enter is its one button, and on a moment the board waits (Enter does nothing), Esc leaves
      check(dev, 'review start: the main button shows Enter in its title', (await title(page, '#krgo')) === 'Enter', '');
      await page.keyboard.press('Enter'); await sleep(page, 1500);
      check(dev, 'review start: Enter starts the key moments', !!(await page.$('.bs #hint')), '');
      await page.keyboard.press('Enter'); await sleep(page, 700);
      check(dev, 'review moment: Enter does nothing while the board waits for his move', !!(await page.$('.bs #hint')) && !(await page.$('.bs #cont')), '');
      await page.keyboard.press('h'); await sleep(page, 400); await page.keyboard.press('h'); await sleep(page, 900);
      check(dev, 'review moment: H twice shows the answer', !!(await page.$('.bs #cont')), '');
      await page.keyboard.press('Escape'); await sleep(page, 1500);
      check(dev, 'review moment: Esc leaves the review', !(await page.$('.bs')), await page.evaluate(() => location.hash));
      await go(page, 'game-' + rid + '-full', 2500);
      check(dev, 'review: Fix my mistakes shows Enter in its title', (await title(page, '#rv-fix')) === 'Enter', '');
      await page.keyboard.press('Enter'); await sleep(page, 2000);
      check(dev, 'review: Enter on the summary starts Fix my mistakes', !!(await page.$('#rv-coach .rvfixk')), '');
      await page.keyboard.press('Escape'); await sleep(page, 1500);
      check(dev, 'review: Esc on the step screen is back to the summary he came from', !(await page.$('#rv-coach')) && !!(await page.$('#rv-summary')), await page.evaluate(() => location.hash));
      await page.keyboard.press('Escape'); await sleep(page, 1500);
      check(dev, 'review: Esc leaves the review', !(await page.$('#rv-coach')) && !(await page.$('#rv-summary')), await page.evaluate(() => location.hash));
      await go(page, 'game-' + rid + '-full', 2500);
      await page.click('#rv-start'); await sleep(page, 1500);
      const i0 = await page.evaluate(() => document.querySelector('#moveinfo')?.textContent || '');
      await page.keyboard.press('Enter'); await sleep(page, 1500);
      const i1 = await page.evaluate(() => document.querySelector('#moveinfo')?.textContent || '');
      check(dev, 'review: Enter in the step-through is Next key moment', i1 && i1 !== i0, `${i0} -> ${i1}`);

      // typing in a field: Enter and H are the field's
      await go(page, 'import', 1500);
      await page.evaluate(() => { const d = document.querySelector('#paste')?.closest('details'); if (d) d.open = true; }); await sleep(page, 300); // "Or paste one game"
      const ta = await page.$('#paste');
      if (ta) {
        await ta.focus(); await page.keyboard.press('h'); await page.keyboard.press('Enter'); await page.keyboard.press('h'); await sleep(page, 400);
        check(dev, 'in a text field Enter and H type, nothing else happens', (await page.evaluate(() => location.hash)) === '#import' && (await page.$eval('#paste', t => t.value)) === 'h\nh', await page.$eval('#paste', t => JSON.stringify(t.value)));
      } else check(dev, 'the import page has its paste field', false, '');

      // Learn: five rows, one per thing, and no drill copied beside them
      await go(page, 'train', 1200);
      const tr = await page.evaluate(() => ({ quick: /Quick start/.test(document.querySelector('#view').innerText), rows: [...document.querySelectorAll('#view .item b')].map(b => b.textContent.trim()) }));
      check(dev, 'Learn: its five rows and no Quick start copies', !tr.quick && tr.rows.join() === 'Puzzles,Structures,Endgames,Lessons,Play the coach', JSON.stringify(tr));
      const dup = [];
      for (const k of ['tactics', 'calc', 'mine', 'endgames', 'lessons', 'play']) {
        await go(page, 'tr-' + k, 900);
        const names = await page.evaluate(() => [...document.querySelectorAll('#view .item b')].map(b => b.textContent.trim()));
        for (const n of names) if (names.filter(x => x === n).length > 1) dup.push(`${k}: ${n}`);
        if (k === 'calc') check(dev, 'Calculation: the lesson and the drill of Count the swap have different names, both there', names.includes('Lesson: Count the swap') && names.includes('Count the swap'), names.join(' | '));
      }
      await go(page, 'extras', 900);
      const ex = await page.evaluate(() => [...document.querySelectorAll('#view .item b')].map(b => b.textContent.trim()));
      for (const n of ex) if (ex.filter(x => x === n).length > 1) dup.push(`extras: ${n}`);
      check(dev, 'Profile > Extras has the coach to play', ex.includes('Play the coach') && ex.includes('Analysis board'), ex.join(' | '));
      check(dev, 'no group of Learn or Extras lists the same name twice', dup.length === 0, [...new Set(dup)].join(' | '));
    } catch (e) { check(dev, 'run completed', false, e.message.split('\n')[0]); }
    check(dev, 'no console or page errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
    await close();
  }

  /* ---- the computer, Hebrew: the break line under the four looks ---- */
  {
    const dev = 'computer-he'; const { page, close } = await launch({ phone: false, lang: 'he', baseURL: url, browser }); const errs = errors(page);
    try {
      await openApp(page, 'today'); await loadBackup(page, backup);
      // his newest game a loss 10 minutes ago, the rules on, nothing left to review: the break line
      await page.evaluate(() => { const { S } = window.__ct, g = S.games[0]; S.meta.rules = true; S.cls[g.id].score = 0; g.end = Math.round(Date.now() / 1000) - 600; for (const x of S.games) S.reviews[x.id] = { ...S.reviews[x.id], done: true }; });
      for (const look of ['club', 'arcade', 'study', 'classic']) {
        await go(page, 'settings-look', 1200);
        const b = await page.$(`#lookcard [data-pick="${look}"]`); if (b) { await b.click(); await sleep(page, 600); }
        await go(page, 'train', 500); await go(page, 'today', 2500);
        const bn = await page.evaluate(() => [...document.querySelectorAll('#view .t2note')].map(p => p.textContent.trim()));
        const now = await page.evaluate(() => document.documentElement.dataset.look || document.body.dataset.look || '');
        check(dev, `the break line is Hebrew, with the time (${look})`, bn.length === 1 && /[֐-׿]/.test(bn[0]) && !/[A-Za-z]/.test(bn[0]) && /\d{1,2}:\d\d/.test(bn[0]), `${now}: ${bn.join(' | ')}`);
        if (look === 'club') await shot(page, 'keys-break-banner-computer-he');
      }
      // two losses today: the other banner
      await page.evaluate(() => { const { S } = window.__ct, [a, b] = S.games; for (const g of [a, b]) { S.cls[g.id].score = 0; } a.end = Math.round(Date.now() / 1000) - 600; b.end = a.end - 1800; });
      await go(page, 'train', 500); await go(page, 'today', 2500);
      const two = await page.evaluate(() => [...document.querySelectorAll('#view .t2note')].map(p => p.textContent.trim()));
      check(dev, 'the two-losses line is Hebrew', two.length === 1 && /[֐-׿]/.test(two[0]) && !/[A-Za-z]/.test(two[0]), two.join(' | '));
      const eng = await visibleEnglish(page, opponentNames(), '#view .t2note');
      check(dev, 'no English in those lines', eng.length === 0, eng.join(' | '));
    } catch (e) { check(dev, 'run completed', false, e.message.split('\n')[0]); }
    check(dev, 'no console or page errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
    await close();
  }

  /* ---- the phone: the not-signed-in toast says it, then leaves the buttons alone ---- */
  for (const lang of ['en', 'he']) {
    const dev = 'phone' + (lang === 'he' ? '-he' : ''); const { page, close } = await launch({ phone: true, lang, baseURL: url, browser }); const errs = errors(page);
    try {
      await openApp(page, 'today', { wait: 300 });
      const s0 = await page.evaluate(() => { const e = document.querySelector('#savestate'); return e ? { t: e.textContent, shown: e.getClientRects().length > 0 } : null; });
      check(dev, 'the not-signed-in note shows at the start', !!s0 && s0.shown && (lang === 'en' ? s0.t === 'Not signed in: nothing is saved.' : /[֐-׿]/.test(s0.t)), JSON.stringify(s0));
      await loadBackup(page, backup); await sleep(page, 5500);
      const s1 = await page.evaluate(() => { const e = document.querySelector('#savestate'); return e ? e.getClientRects().length > 0 : false; });
      check(dev, 'then it leaves (a few seconds)', !s1, '');
      const rid = await page.evaluate(() => { const S = window.__ct.S; const g = S.games.find(x => S.imported.has(x.id) && S.cls[x.id].score === 0 && window.__ct.nBl(x) > 0); return g && g.rid; });
      await go(page, 'game-' + rid + '-full', 2500); await page.click('#rv-start'); await sleep(page, 1500);
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await sleep(page, 400);
      // every button of the step-through can be tapped: nothing fixed lies on it (the bottom bar's own buttons excepted)
      const covered = await page.evaluate(() => [...document.querySelectorAll('#rv-panel button, .actions button')].filter(b => { const r = b.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) return false; const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e && !b.contains(e) && !e.closest('.actions') && !!e.closest('#savestate, .xptoast'); }).map(b => b.id || b.textContent));
      check(dev, 'no button of the review is under the toast', covered.length === 0, covered.join(', '));
      await shot(page, `keys-review-bottom-${dev}`);
    } catch (e) { check(dev, 'run completed', false, e.message.split('\n')[0]); }
    check(dev, 'no console or page errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
    await close();
  }

  console.table(rows);
  for (const f of fails) console.log('FAIL ' + f);
  console.log(`\nkeys: ${rows.length - fails.length} ok, ${fails.length} failed`);
  return fails.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await keys({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
