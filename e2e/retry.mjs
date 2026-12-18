// The game review's Retry (Or 2026-12-18: "Retry last move doesn't work well"; js/retry.js, startRetry/retryMove in js/app.js).
// The button is never dead (off his mistakes it is "Retry a mistake" and goes to the nearest one); his own mistake again: his move,
// his opponent's best reply as an arrow, a sentence why, Try again (Enter) / Show me; a move outside the engine's top 3 but within 5 %
// is right ("Yes, that works", "Also good"); Next mistake (N) goes to the next one; with Flip; Hebrew; the check under a 4x CPU throttle.
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json CT_E2E=retry node e2e/run.mjs   (CT_ONLY=phone-en)
import { existsSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { launch, openApp, loadBackup, errors, shot, visibleEnglish, opponentNames } from './helpers.mjs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const go = async (page, h, ms = 1500) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(page, ms); };
const waitFor = async (page, fn, ms = 30000, arg) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };
const playUci = (page, u) => page.evaluate(([f, t, pr]) => {
  const tb = window.__tb, m = tb.chess.moves({ verbose: true }).find(x => x.from === f && x.to === t && (!x.promotion || x.promotion === (pr || 'q')));
  if (m && m.promotion) { const mv = tb.chess.move({ from: f, to: t, promotion: m.promotion }); tb.onMove(mv.lan, mv.san, mv); return true; }
  return tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t });
}, [u.slice(0, 2), u.slice(2, 4), u[4]]);
const tap = async (page, sel, phone) => { await page.evaluate(q => document.querySelector(q)?.scrollIntoView({ block: 'center' }), sel); await sleep(page, 150); if (phone) await page.tap(sel); else await page.click(sel); };
const st = page => page.evaluate(() => { const R = window.__ct.review, r = R.retry(); return { cur: R.cur(), p: r ? r.p : null, state: r ? r.state : null, fen: window.__tb.fen(), input: window.__tb.inputOn,
  coach: document.querySelector('#rv-coach')?.innerText.replace(/\s+/g, ' ').trim() || '', bad: document.querySelectorAll('#b g.arrow.ar-bad').length, good: document.querySelectorAll('#b g.arrow.ar-good').length, last: window.__ct.retry || null }; });
const HE = /[֐-׿]/;

export async function retry({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('retry: CT_BACKUP is not set'); return 1; }
  const rows = [], fails = [];
  const check = (dev, name, ok, info = '') => { rows.push({ dev, check: name.slice(0, 80), ok: ok ? 'yes' : 'NO' }); if (!ok) fails.push(`${dev} ${name}: ${String(info).slice(0, 300)}`); console.log(`${ok ? 'ok  ' : 'FAIL'} ${dev} ${name}${ok ? '' : '  <= ' + String(info).slice(0, 260)}`); };
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null, ign = opponentNames();
  for (const [phone, lang] of [[true, 'en'], [false, 'en'], [true, 'he']]) {
    const dev = `${phone ? 'phone' : 'computer'}-${lang}`, en = lang === 'en';
    if (only && !only.includes(dev)) continue;
    const { page, close } = await launch({ phone, lang, baseURL: url, browser });
    const errs = errors(page);
    try {
      await openApp(page, 'today'); await loadBackup(page, backup); errs.clear();
      // a game of his with three or more retry moments
      const rid = await page.evaluate(() => { const S = window.__ct.S; const g = S.games.find(g => g.ev && g.ev.length > 30 && (S.cls[g.id].events || []).filter(e => e.ply % 2 === (g.color === 'w' ? 0 : 1)).length >= 3) || S.games[0]; return g.rid; });
      await go(page, 'game-' + rid, 2500); await tap(page, '#rv-start', phone); await sleep(page, 1500);
      await waitFor(page, () => !!window.__ct.review, 8000);
      const plies = await page.evaluate(() => window.__ct.review.plies());
      // 0. on his mistake (Retry offered) the best move is not drawn: the coach's hint keeps it back (UX review finding 7)
      // (a moment whose coach gives the hint, "The better move was a ... move", when the game has one; walking forward to it)
      let m0 = null, hp = plies[0];
      for (const q of plies.slice(0, 8)) {
        await page.evaluate(n => document.querySelector(`#mv button[data-i="${n}"]`)?.click(), q + 1); await sleep(page, 900);
        const m = await page.evaluate(() => ({ cur: window.__ct.review.cur(), good: document.querySelectorAll('#b g.arrow.ar-good').length, coach: document.querySelector('#rv-coach')?.innerText.replace(/\s+/g, ' ').trim().slice(0, 160) || '', retry: document.querySelector('#rv-retry')?.textContent || '' }));
        if (!m0) { m0 = m; hp = q; } // the first one, unless a later one has the hint
        if (/better move was a/i.test(m.coach)) { m0 = m; hp = q; break; }
      }
      const hint = /better move was a/i.test(m0.coach);
      check(dev, `on his mistake no green arrow before a try (${hint ? 'the coach with its hint' : 'no hint-form moment in the first ones; the coach'}: "${m0.coach.slice(0, 60)}")`, m0.cur === hp + 1 && m0.good === 0 && (en ? m0.retry === 'Retry' : HE.test(m0.retry)), JSON.stringify(m0));
      await page.evaluate(() => document.querySelector('#first').click()); await sleep(page, 500);
      // 1. never a dead button: on move 1 (not a mistake) it reads "Retry a mistake" and opens the nearest one
      await page.evaluate(() => document.querySelector('#first').click()); await sleep(page, 500); await page.evaluate(() => document.querySelector('#nextm').click()); await sleep(page, 700);
      const b0 = await page.evaluate(() => { const b = document.querySelector('#rv-retry'); return { shown: !!b && !b.hidden && b.getClientRects().length > 0, text: b ? b.textContent : '' }; });
      const onMistake = await page.evaluate(() => window.__ct.review.plies().includes(window.__ct.review.cur() - 1));
      check(dev, 'the Retry button is there on a move that is not his mistake, named for what it does', plies.length > 0 && b0.shown && (onMistake || (en ? b0.text === 'Retry a mistake' : HE.test(b0.text))), JSON.stringify({ b0, plies: plies.length }));
      await tap(page, '#rv-retry', phone); await waitFor(page, () => window.__tb.inputOn, 6000);
      let s = await st(page);
      const fens = await page.evaluate(() => window.__ct.review.fens), gm = await page.evaluate(() => window.__ct.review.g.uci);
      check(dev, '"Retry a mistake" opens his nearest mistake as a retry (the position before it, the board takes his move)', s.state === 'ask' && s.p === plies[0] && s.fen === fens[s.p] && s.input, JSON.stringify(s).slice(0, 200));
      if (!phone) { await page.keyboard.press('f'); await sleep(page, 600); }
      // 2. his own mistake again: wrong, with his move on the board, the reply as an arrow, a sentence why; Try again (Enter)
      const p0 = s.p, after0 = (() => { const c = new Chess(fens[p0]); c.move({ from: gm[p0].slice(0, 2), to: gm[p0].slice(2, 4), promotion: gm[p0][4] || 'q' }); return c.fen(); })();
      await playUci(page, gm[p0]); await waitFor(page, () => window.__ct.review.retry()?.state === 'wrong', 15000); await sleep(page, 800);
      s = await st(page);
      const why = await page.evaluate(() => document.querySelector('#rv-coach .rvwhy')?.textContent || '');
      check(dev, `his own mistake again: Not this one, his move on the board, his opponent's best reply as an arrow, a sentence why${phone ? '' : ' (board flipped)'}`,
        s.state === 'wrong' && s.fen.split(' ')[0] === after0.split(' ')[0] && s.bad >= 1 && why.length > 10 && !!s.last.reply && (await page.$('#rv-again')) && (await page.$('#rv-showme')), JSON.stringify({ ...s, why }).slice(0, 260));
      if (!en) { const e = await visibleEnglish(page, ign, '#rv-coach'); check(dev, 'no English in the wrong answer', e.length === 0, e.join(' | ')); }
      await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `retry-wrong-${dev}`);
      check(dev, 'a failed try: still no green arrow (only his move and the reply)', s.good === 0, JSON.stringify(s).slice(0, 120));
      if (!phone) { await page.keyboard.press('Enter'); } else await tap(page, '#rv-again', phone);
      await waitFor(page, () => window.__tb.inputOn, 5000); s = await st(page);
      check(dev, `Try again${phone ? '' : ' (Enter)'}: the position before his move, his move waited for`, s.state === 'ask' && s.fen === fens[p0] && s.input, JSON.stringify(s).slice(0, 160));
      // his mistake once more, then Show me: now the best move is drawn, and it stays when he goes back to the game
      await playUci(page, gm[p0]); await waitFor(page, () => window.__ct.review.retry()?.state === 'wrong', 15000); await sleep(page, 500);
      await tap(page, '#rv-showme', phone); await sleep(page, 900); s = await st(page);
      await tap(page, '#rv-rback', phone); await sleep(page, 1200);
      const back = await page.evaluate(() => document.querySelectorAll('#b g.arrow.ar-good').length);
      check(dev, 'Show me draws the best move, and back in the game it stays drawn', s.state === 'shown' && s.good >= 1 && back >= 1, JSON.stringify({ shown: s.good, back }));
      await tap(page, '#rv-retry', phone); await waitFor(page, () => window.__tb.inputOn, 6000);
      // 3. a move outside the engine's top 3 but within 5 % is right: found with the app's engine (5 lines), then tried
      let cand = null;
      for (const p of plies.slice(0, 6)) {
        cand = await page.evaluate(async ([fen, p]) => {
          const E = await import('./js/engine.js'), { winFor } = await import('./js/core.js'), R = window.__ct.review, me = R.me;
          const r = await E.search(fen, { nodes: 600000, multipv: 5 }); if (r.l.length < 5) return null;
          const top = winFor(r.l[0], me), stored = (R.g.ev[p] && R.g.ev[p].l || []).map(l => l.pv[0].slice(0, 4));
          for (const l of r.l.slice(3)) { const u = l.pv[0]; if (top - winFor(l, me) > 3 || stored.includes(u.slice(0, 4)) || u.slice(0, 4) === R.g.uci[p].slice(0, 4)) continue;
            const f = await E.search(fen, { nodes: E.budget('retry'), multipv: 1, only: [u] }); const bestStored = R.g.ev[p] && R.g.ev[p].l.length ? winFor(R.g.ev[p].l[0], me) : top;
            if (f.l.length && f.l[0].pv[0] === u && bestStored - winFor(f.l[0], me) <= 4) return { p, uci: u, rank: r.l.indexOf(l) + 1, gap: +(top - winFor(l, me)).toFixed(1) }; }
          return null;
        }, [fens[p], p]);
        if (cand) break;
      }
      if (!cand) check(dev, 'a retry moment with a good move outside the top 3', false, 'none in the first 6 moments');
      else {
        if (cand.p !== p0) { await page.evaluate(() => document.querySelector('#rv-rback')?.click()); await sleep(page, 600); await page.evaluate(n => window.__ct.review && document.querySelector(`#mv button[data-i="${n}"]`)?.click(), cand.p + 1); await sleep(page, 900); await tap(page, '#rv-retry', phone); await waitFor(page, () => window.__tb.inputOn, 6000); }
        await playUci(page, cand.uci); await waitFor(page, () => ['right', 'wrong'].includes(window.__ct.review.retry()?.state), 15000); await sleep(page, 500);
        s = await st(page);
        check(dev, `a good move outside the engine's top 3 (rank ${cand.rank}, ${cand.gap} % below) is right: "Yes, that works", the engine's move as "Also good", Next mistake`,
          s.state === 'right' && s.last.from === 'search' && (en ? /Yes, that works\./.test(s.coach) && /Also good: \S+\./.test(s.coach) : HE.test(s.coach)) && (!(await page.evaluate(n => window.__ct.review.plies().some(x => x > n), cand.p)) || !!(await page.$('#rv-rnext'))), JSON.stringify({ cand, s }).slice(0, 300));
        if (!en) { const e = await visibleEnglish(page, ign, '#rv-coach'); check(dev, 'no English in the right answer', e.length === 0, e.join(' | ')); }
        await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `retry-right-${dev}`);
        // 4. Next mistake (N on a computer): the next one, as a retry
        const nx = await page.evaluate(n => window.__ct.review.plies().find(x => x > n) ?? null, cand.p);
        if (nx != null) {
          if (!phone) await page.keyboard.press('n'); else await tap(page, '#rv-rnext', phone);
          await waitFor(page, n => window.__ct.review.retry()?.p === n && window.__tb.inputOn, 6000, nx); s = await st(page);
          check(dev, `Next mistake${phone ? '' : ' (N)'} opens the next one as a retry`, s.state === 'ask' && s.p === nx && s.fen === fens[nx] && s.input, JSON.stringify(s).slice(0, 160));
        }
      }
      // 5. under a 4x CPU throttle, a move the stored lines do not know is checked within 2 s
      if (phone && en) {
        s = await st(page); if (s.state !== 'ask') { await tap(page, '#rv-retry', phone); await waitFor(page, () => window.__tb.inputOn, 6000); s = await st(page); }
        const p = s.p, stored = await page.evaluate(p => (window.__ct.review.g.ev[p].l || []).map(l => l.pv[0].slice(0, 4)), p);
        const mv = new Chess(fens[p]).moves({ verbose: true }).map(m => m.from + m.to + (m.promotion || '')).find(u => !stored.includes(u.slice(0, 4)) && u.slice(0, 4) !== gm[p].slice(0, 4));
        const cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
        const t0 = Date.now(); await playUci(page, mv); await waitFor(page, () => ['right', 'wrong'].includes(window.__ct.review.retry()?.state), 15000); const wall = Date.now() - t0;
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
        s = await st(page);
        check(dev, `under a 4x CPU throttle a move outside the stored lines is checked in ${wall} ms (≤ 2000), by a search of that move alone`, wall <= 2000 && s.last.from === 'search', JSON.stringify({ wall, ms: s.last.ms, from: s.last.from }));
      }
      check(dev, 'no console errors', errs.list.length === 0, [...new Set(errs.list)].slice(0, 3).join(' | '));
    } catch (e) { check(dev, 'ran without crashing', false, e.message.split('\n').slice(0, 3).join(' / ')); await shot(page, `retry-crash-${dev}`).catch(() => {}); }
    await close();
  }
  console.table(rows);
  if (fails.length) console.log('FAILED:\n' + fails.join('\n'));
  return fails.length;
}
