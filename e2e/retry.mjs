// The game review's Retry (2026-12-18: retrying the last move did not work well; js/retry.js, startRetry/retryMove in js/app.js).
// The button is never dead (off his mistakes it is "Retry a mistake" and goes to the nearest one); his own mistake again: his move,
// his opponent's best reply as an arrow, a sentence why, Try again (Enter) / Show me; a move outside the engine's top 3 but within 5 %
// is right ("Yes, that works", "Also good"); Next mistake (N) goes to the next one; with Flip; Hebrew; the check under a 4x CPU throttle.
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json CT_E2E=retry node e2e/run.mjs   (CT_ONLY=phone-en)
import { existsSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { launch, openApp, loadBackup, errors, shot, visibleEnglish, opponentNames, barClick, openRvMore } from './helpers.mjs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const go = async (page, h, ms = 1500) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(page, ms); };
const waitFor = async (page, fn, ms = 30000, arg) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch (e) { return false; } };
const playUci = (page, u) => page.evaluate(([f, t, pr]) => {
  const tb = window.__tb, m = tb.chess.moves({ verbose: true }).find(x => x.from === f && x.to === t && (!x.promotion || x.promotion === (pr || 'q')));
  if (m && m.promotion) { const mv = tb.chess.move({ from: f, to: t, promotion: m.promotion }); tb.onMove(mv.lan, mv.san, mv); return true; }
  return tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t });
}, [u.slice(0, 2), u.slice(2, 4), u[4]]);
// (on a phone the board is pinned with its clocks over the top 575 px and the action bar over the bottom 76: the button goes between them, not to the centre)
const tap = async (page, sel, phone) => { if (await page.evaluate(q => !!document.querySelector(q)?.closest('.tmenu'), sel)) return barClick(page, sel, { tap: phone }); await page.evaluate(([q, ph]) => { const e = document.querySelector(q); if (!e) return; if (ph) window.scrollBy(0, e.getBoundingClientRect().top - Math.round(innerHeight * 0.72)); else e.scrollIntoView({ block: 'center' }); }, [sel, phone]); await sleep(page, 150); if (phone) await page.tap(sel); else await page.click(sel); };
const st = page => page.evaluate(() => { const R = window.__ct.review, r = R.retry(); return { cur: R.cur(), p: r ? r.p : null, state: r ? r.state : null, fen: window.__tb.fen(), input: window.__tb.inputOn,
  coach: document.querySelector('#rv-coach')?.innerText.replace(/\s+/g, ' ').trim() || '', bad: document.querySelectorAll('#b g.arrow.ar-bad').length, good: document.querySelectorAll('#b g.arrow.ar-good').length, last: window.__ct.retry || null }; });
const HE = /[֐-׿]/;
// a legal move at ply p outside the stored lines and his game move (graded by a search of it and the best move together)
const outside = (page, fens, gm, p, k = 0) => page.evaluate(p => (window.__ct.review.g.ev[p].l || []).map(l => l.pv[0].slice(0, 4)), p)
  .then(stored => new Chess(fens[p]).moves({ verbose: true }).map(m => m.from + m.to + (m.promotion || '')).filter(u => !stored.includes(u.slice(0, 4)) && u.slice(0, 4) !== gm[p].slice(0, 4))[k]);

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
    await page.context().route(/^https?:\/\/([^/]*\.)?(chess\.com|lichess\.org|lichess\.ovh)\//, r => r.abort()); // no outside service from a test
    const errs = errors(page);
    try {
      await openApp(page, 'today'); await loadBackup(page, backup); errs.clear();
      // 0. on his mistake (Retry offered) the best move is not drawn: the coach's hint keeps it back (UX review finding 7). A fixed moment of
      // his whose coach gives the hint ("The better move was a ... move"): game 8492d411 (2026-12, Qf3?? at ply 28, the private backup)
      const HINT = { id: '8492d411-f86b-11f1-9f97-6cffbd01000f', ply: 28 };
      const hrid = await page.evaluate(id => (window.__ct.S.games.find(g => g.id === id) || {}).rid || null, HINT.id);
      if (!hrid) check(dev, 'the hint-form moment\'s game is in the backup', false, HINT.id);
      else {
        await go(page, 'game-' + hrid + '-full', 2500); await tap(page, '#rv-start', phone); await sleep(page, 1200);
        await waitFor(page, () => !!window.__ct.review, 8000);
        await page.evaluate(n => document.querySelector(`#mv button[data-i="${n}"]`)?.click(), HINT.ply + 1); await sleep(page, 1200);
        await openRvMore(page); // (the hint is the coach's second line: under More)
        const m0 = await page.evaluate(() => ({ cur: window.__ct.review.cur(), plies: window.__ct.review.plies(), good: document.querySelectorAll('#b g.arrow.ar-good').length,
          coach: document.querySelector('#rv-coach')?.innerText.replace(/\s+/g, ' ').trim() || '', retry: document.querySelector('#rv-retry:not([hidden])')?.textContent || '' }));
        check(dev, 'on his mistake no green arrow before a try (game 8492d411 ply 28: the coach with its hint, "The better move was a ... move")',
          m0.cur === HINT.ply + 1 && m0.plies.includes(HINT.ply) && m0.good === 0 && (en ? /The better move was a .+ move\./.test(m0.coach) && m0.retry === 'Retry' : /המסע הטוב יותר היה/.test(m0.coach) && HE.test(m0.retry)),
          JSON.stringify(m0).slice(0, 300));
        // ...but it is one tap away: Show line is in the bar (Retry a row of the menu), and after the line the arrow and "Best was X." stay
        const way = await page.evaluate(() => ({ line: !!document.querySelector('#gameact #rv-line:not([hidden])'), menu: !!document.querySelector('.topbar .tsheet #rv-retry:not([hidden])'), best: document.querySelector('#rv-coach .rvbest')?.textContent || '' }));
        check(dev, 'on his mistake Show line is in the bar, Retry in the menu, and nothing names the best move yet', way.line && way.menu && !way.best, JSON.stringify(way));
        await barClick(page, '#rv-line', { tap: phone }); await sleep(page, 1200);
        await barClick(page, '#rv-lback', { tap: phone }); await sleep(page, 1200);
        const seen = await page.evaluate(() => ({ good: document.querySelectorAll('#b g.arrow.ar-good').length, coach: document.querySelector('#rv-coach')?.innerText.replace(/\s+/g, ' ').trim() || '' }));
        check(dev, 'after Show line the move is no secret: its arrow and the words "Best was X."', seen.good === 1 && (en ? /Best was \S+\.|Better was \S+\./.test(seen.coach) : /הטוב ביותר היה|עדיף היה/.test(seen.coach)), JSON.stringify(seen).slice(0, 300));
        await shot(page, `retry-told-${dev}`);
        await page.evaluate(() => { delete (window.__ct.S.folds || {})['rv-more']; }); // (the rest of this walk has More as he first meets it)
        await go(page, 'today', 800);
      }
      // a game of his with three or more retry moments
      const rid = await page.evaluate(() => { const S = window.__ct.S; const g = S.games.find(g => g.ev && g.ev.length > 30 && (S.cls[g.id].events || []).filter(e => e.ply % 2 === (g.color === 'w' ? 0 : 1)).length >= 3) || S.games[0]; return g.rid; });
      await go(page, 'game-' + rid + '-full', 2500); await tap(page, '#rv-start', phone); await sleep(page, 1500);
      await waitFor(page, () => !!window.__ct.review, 8000);
      const plies = await page.evaluate(() => window.__ct.review.plies());
      await page.evaluate(() => document.querySelector('#first').click()); await sleep(page, 500);
      // 1. never a dead button: on move 1 (not a mistake) it reads "Retry a mistake" and opens the nearest one
      await page.evaluate(() => document.querySelector('#first').click()); await sleep(page, 500); await page.evaluate(() => document.querySelector('#nextm').click()); await sleep(page, 700);
      const b0 = await page.evaluate(() => { const b = document.querySelector('#rv-retry'); return { shown: !!b && !b.hidden && (b.getClientRects().length > 0 || !!b.closest('.topbar .tsheet')), text: b ? b.textContent : '' }; }); // (in the bar, or a row of the top bar's menu)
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
      // an engine failure is never "wrong": a search that throws, or comes back with no lines (cancelled), says it couldn't check, with Try again
      for (const [how, fake] of [['throws', 'throw'], ['comes back empty', 'empty']]) {
        await page.evaluate(k => { window.__ct.retrySearch = k === 'throw' ? async () => { throw new Error('forced'); } : async () => ({ b: null, l: [] }); }, fake);
        await playUci(page, await outside(page, fens, gm, p0)); await waitFor(page, () => !['ask', 'check'].includes(window.__ct.review.retry()?.state), 15000); await sleep(page, 400);
        s = await st(page);
        const txt = await page.evaluate(() => document.querySelector('#rv-unknown')?.textContent || '');
        check(dev, `a search that ${how}: "Couldn't check that move. Try again." (not "Not this one"), no arrow, Try again and Show me`,
          s.state === 'unknown' && (en ? txt === "Couldn't check that move. Try again." && !/Not this one/.test(s.coach) : /^לא הצלחתי לבדוק את המסע הזה\. ת?נסה שוב\.$/.test(txt)) && s.bad === 0 && s.good === 0 && !!(await page.$('#rv-again')) && !!(await page.$('#rv-showme')),
          JSON.stringify({ ...s, txt }).slice(0, 260));
        if (!en && how === 'throws') { const e = await visibleEnglish(page, ign, '#rv-coach'); check(dev, 'no English in "couldn\'t check"', e.length === 0, e.join(' | ')); }
        if (how === 'throws') { await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `retry-unknown-${dev}`); }
        await page.evaluate(() => { delete window.__ct.retrySearch; });
        await tap(page, '#rv-again', phone); await waitFor(page, () => window.__tb.inputOn, 5000); s = await st(page);
        check(dev, `after "couldn't check" (${how}), Try again: the position before his move, waiting`, s.state === 'ask' && s.fen === fens[p0] && s.input, JSON.stringify(s).slice(0, 160));
      }
      // a check still under way when he goes back and asks again: its answer belongs to that try, never to the new one
      {
        // two searches held by hand: the first move would be right, the second is not
        const hold = (name, cp) => page.evaluate(([name, cp]) => {
          const sign = window.__ct.review.me === 'w' ? 1 : -1; window.__ct[name] = [];
          window.__ct.retrySearch = (f, o) => new Promise(res => window.__ct[name].push(() => res({ l: (o.only || []).map((u, i) => ({ t: 'cp', v: sign * (i ? cp : 200), dp: o.depth, pv: [u] })) })));
        }, [name, cp]);
        const release = async name => { for (let i = 0; i < 4; i++) { await page.evaluate(n => window.__ct[n].splice(0).forEach(f => f()), name); await sleep(page, 250); } };
        const first = await outside(page, fens, gm, p0), second = await outside(page, fens, gm, p0, 1);
        const afresh = async () => { await tap(page, '#rv-retry', phone); await waitFor(page, () => window.__ct.review.retry()?.state === 'ask' && window.__tb.inputOn, 6000); };
        await tap(page, '#rv-rback', phone); await sleep(page, 700); await afresh(); // (his first try of a Retry just opened, as the next one is)
        await hold('heldA', 200); await playUci(page, first); await waitFor(page, () => window.__ct.heldA.length > 0, 8000);
        await tap(page, '#rv-rback', phone); await sleep(page, 700);
        await afresh();
        await hold('heldB', -900); await playUci(page, second); await waitFor(page, () => window.__ct.heldB.length > 0, 8000);
        await release('heldA'); s = await st(page);
        check(dev, 'the answer of a try he left does not land on the new one: still checking', s.p === p0 && s.state === 'check', JSON.stringify(s).slice(0, 220));
        await release('heldB'); await waitFor(page, () => window.__ct.review.retry()?.state === 'wrong', 8000); s = await st(page);
        check(dev, 'the new try gets its own verdict', s.state === 'wrong' && s.last && s.last.uci === second, JSON.stringify({ ...s, second }).slice(0, 260));
        await page.evaluate(() => { delete window.__ct.retrySearch; });
        await tap(page, '#rv-again', phone); await waitFor(page, () => window.__tb.inputOn, 5000); s = await st(page);
      }
      // a move not good enough, yet clearly better than the one he played: not "Not this one", one word and one sentence, and he looks on
      {
        const san = await page.evaluate(async p => {
          const { winFor } = await import('./js/core.js'), R = window.__ct.review, g = R.g, me = R.me, sign = me === 'w' ? 1 : -1;
          const old = Math.max(...[g.ev[p].l.find(l => l.pv[0] === g.uci[p]), g.ev[p + 1].l[0]].filter(Boolean).map(l => winFor(l, me)));
          let cp = -1000; while (cp < 1000 && winFor({ t: 'cp', v: sign * cp }, me) < old + 10) cp += 5;
          window.__ct.retrySearch = async (f, o) => ({ l: o.only.map((u, i) => ({ t: 'cp', v: sign * (i ? cp : 1000), dp: o.depth, pv: [u] })) }); // (the best far ahead, his 10 % above the game's move)
          return g.san[p];
        }, p0);
        await playUci(page, await outside(page, fens, gm, p0)); await waitFor(page, () => !['ask', 'check'].includes(window.__ct.review.retry()?.state) || window.__ct.retry?.closer, 15000); await sleep(page, 900);
        await waitFor(page, () => window.__tb.inputOn, 5000); s = await st(page);
        const txt = await page.evaluate(() => [document.querySelector('#rv-closer')?.textContent || '', document.querySelector('#rv-closer + p')?.textContent || '']);
        check(dev, 'a move better than the game\'s but not good enough: "Closer", "Better than ..., but there is a stronger move.", not wrong, the position again, his to move',
          (en ? txt[0] === 'Closer' && txt[1] === `Better than ${san}, but there is a stronger move.` : txt[0] === 'קרוב יותר' && /^עדיף .*אבל יש מסע חזק יותר\.$/.test(txt[1])) && s.state === 'ask' && s.fen === fens[p0] && s.input && s.bad === 0 && s.good === 0 && !!(await page.$('#rv-showme')),
          JSON.stringify({ txt, ...s }).slice(0, 300));
        await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `retry-closer-${dev}`);
        await page.evaluate(() => { delete window.__ct.retrySearch; });
      }
      // his mistake once more, then Show me: now the best move is drawn, and it stays when he goes back to the game
      await playUci(page, gm[p0]); await waitFor(page, () => window.__ct.review.retry()?.state === 'wrong', 15000); await sleep(page, 500);
      await tap(page, '#rv-showme', phone); await sleep(page, 900); s = await st(page);
      await tap(page, '#rv-rback', phone); await sleep(page, 1200);
      const back = await page.evaluate(() => document.querySelectorAll('#b g.arrow.ar-good').length);
      check(dev, 'Show me draws the best move, and back in the game it stays drawn', s.state === 'shown' && s.good >= 1 && back >= 1, JSON.stringify({ shown: s.good, back }));
      await tap(page, '#rv-retry', phone); await waitFor(page, () => window.__tb.inputOn, 6000);
      // the move he was just shown is no find: right, yet the moment is not counted as fixed (rev.right: Fix my mistakes asks it again)
      {
        const best = await page.evaluate(p => { const R = window.__ct.review, r = window.__ct.S.reviews[R.g.id]; if (r && r.right) r.right = r.right.filter(x => x !== p); return R.g.ev[p].l[0].pv[0]; }, p0);
        await playUci(page, best); await waitFor(page, () => ['right', 'wrong'].includes(window.__ct.review.retry()?.state), 15000); await sleep(page, 500); s = await st(page);
        const kept = await page.evaluate(() => (window.__ct.S.reviews[window.__ct.review.g.id] || {}).right || []);
        check(dev, 'the best move played after Show me is right, yet not counted as fixed', s.p === p0 && s.state === 'right' && !kept.includes(p0), JSON.stringify({ state: s.state, p: s.p, p0, kept }));
        await tap(page, '#rv-rback', phone); await sleep(page, 900); await tap(page, '#rv-retry', phone); await waitFor(page, () => window.__tb.inputOn, 6000);
      }
      // 3. a move outside the engine's top 3 but within 5 % is right: found with the app's engine (5 lines), then tried
      let cand = null;
      // (looked for among all the moves his Retry button grades: his inaccuracies too, which are opened by hand only)
      const byHand = await page.evaluate(() => { const R = window.__ct.review, L = R.labels(); return L.map((x, p) => (x && x.color === R.me && ['inaccuracy', 'mistake', 'miss', 'blunder'].includes(x.label) ? p : -1)).filter(p => p >= 0); });
      check(dev, 'the review takes him to no inaccuracy and to nothing made from under 20%', await page.evaluate(() => { const R = window.__ct.review, L = R.labels(); return R.plies().every(p => ['mistake', 'miss', 'blunder'].includes(L[p].label) && !(L[p].wb < 20)); }), JSON.stringify(plies));
      for (const p of byHand.slice(0, 6)) {
        cand = await page.evaluate(async ([fen, p]) => {
          const E = await import('./js/engine.js'), { winFor } = await import('./js/core.js'), R = window.__ct.review, me = R.me;
          const r = await E.search(fen, { nodes: 600000, multipv: 5 }); if (r.l.length < 5) return null;
          const top = winFor(r.l[0], me), stored = (R.g.ev[p] && R.g.ev[p].l || []).map(l => l.pv[0].slice(0, 4));
          for (const l of r.l.slice(3)) { const u = l.pv[0]; if (top - winFor(l, me) > 3 || stored.includes(u.slice(0, 4)) || u.slice(0, 4) === R.g.uci[p].slice(0, 4)) continue;
            const best = R.g.ev[p] && R.g.ev[p].l.length ? R.g.ev[p].l[0].pv[0] : r.l[0].pv[0], D = E.retryDepth();
            const f = await E.search(fen, { depth: D.depth, movetime: D.movetime, multipv: 2, only: [best, u] }), t = f.l.find(x => x.pv[0] === u), b = f.l.find(x => x.pv[0] !== u);
            if (t && b && winFor(b, me) - winFor(t, me) <= 4) return { p, uci: u, rank: r.l.indexOf(l) + 1, gap: +(top - winFor(l, me)).toFixed(1) }; }
          return null;
        }, [fens[p], p]);
        if (cand) break;
      }
      if (!cand) check(dev, 'a retry moment with a good move outside the top 3', false, 'none in the first 6 moments');
      else {
        if (cand.p !== p0) { await page.evaluate(() => document.querySelector('#rv-rback')?.click()); await sleep(page, 600); await page.evaluate(n => window.__ct.review && document.querySelector(`#mv button[data-i="${n}"]`)?.click(), cand.p + 1); await sleep(page, 900); await tap(page, '#rv-retry', phone); await waitFor(page, () => window.__tb.inputOn, 6000); }
        await playUci(page, cand.uci); await waitFor(page, () => ['right', 'wrong'].includes(window.__ct.review.retry()?.state), 15000); await sleep(page, 500);
        s = await st(page);
        check(dev, `a good move outside the engine's top 3 (rank ${cand.rank}, ${cand.gap} % below) is right (depth ${s.last.depth}): "Yes, that works", the engine's move as "Also good", Next mistake`,
          s.state === 'right' && s.last.from === 'search' && s.last.depth >= (await page.evaluate(async () => (await import('./js/engine.js')).retryDepth().floor)) && (en ? /Yes, that works\./.test(s.coach) && /Also good: \S+\./.test(s.coach) : HE.test(s.coach)) && (!(await page.evaluate(n => window.__ct.review.plies().some(x => x > n), cand.p)) || !!(await page.$('#rv-rnext'))), JSON.stringify({ cand, s }).slice(0, 300));
        if (!en) { const e = await visibleEnglish(page, ign, '#rv-coach'); check(dev, 'no English in the right answer', e.length === 0, e.join(' | ')); }
        await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `retry-right-${dev}`);
        // 4. Next mistake (N on a computer): the next one, as a retry
        const nx = await page.evaluate(n => window.__ct.review.plies().find(x => x > n) ?? null, cand.p);
        if (nx != null) {
          if (!phone) { // N is left alone when a key handler took it, while he types in a field, and under an open dialog (as js/keys.js)
            const p1 = (await st(page)).p;
            await page.evaluate(() => { const e = new KeyboardEvent('keydown', { key: 'n', code: 'KeyN', bubbles: true, cancelable: true }); e.preventDefault(); document.body.dispatchEvent(e); });
            await page.evaluate(() => { const i = document.createElement('input'); i.id = 'e2e-typing'; document.body.append(i); i.focus(); }); await page.keyboard.press('n');
            await page.evaluate(() => { document.querySelector('#e2e-typing').remove(); const d = document.createElement('div'); d.id = 'e2e-dialog'; d.setAttribute('role', 'dialog'); d.textContent = 'x'; document.body.append(d); });
            await page.keyboard.press('n'); await sleep(page, 600);
            const q = await st(page); await page.evaluate(() => document.querySelector('#e2e-dialog').remove());
            check(dev, 'N does nothing when already handled, while typing in a field, or under an open dialog', q.p === p1 && q.state === 'right', JSON.stringify(q).slice(0, 160));
          }
          if (!phone) await page.keyboard.press('n'); else await tap(page, '#rv-rnext', phone);
          await waitFor(page, n => window.__ct.review.retry()?.p === n && window.__tb.inputOn, 6000, nx); s = await st(page);
          check(dev, `Next mistake${phone ? '' : ' (N)'} opens the next one as a retry`, s.state === 'ask' && s.p === nx && s.fen === fens[nx] && s.input, JSON.stringify(s).slice(0, 160));
        }
      }
      // 5. under a 4x CPU throttle, a move the stored lines do not know is checked within 2 s
      if (phone && en) {
        s = await st(page); if (s.state !== 'ask') { await tap(page, '#rv-retry', phone); await waitFor(page, () => window.__tb.inputOn, 6000); s = await st(page); }
        const p = s.p, mv = await outside(page, fens, gm, p, 1);
        const cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
        const t0 = Date.now(); await playUci(page, mv); await waitFor(page, () => ['right', 'wrong'].includes(window.__ct.review.retry()?.state), 15000); const wall = Date.now() - t0;
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
        s = await st(page);
        const fl = await page.evaluate(async () => (await import('./js/engine.js')).retryDepth().floor);
        check(dev, `under a 4x CPU throttle a move outside the stored lines is checked in ${wall} ms (≤ 2000), by one search of it and the best move, depth ${s.last.depth} (≥ ${fl})`, wall <= 2000 && s.last.from === 'search' && s.last.depth >= fl, JSON.stringify({ wall, ms: s.last.ms, from: s.last.from, depth: s.last.depth }));
      }
      // 6. the review's deep check goes on through a Retry: stopped for the search of his move, it resumes where it stopped (not from the
      // start), and its late result never redraws the Retry panel; the new labels come when the Retry ends. (A game of his whose key moments
      // are not double-checked yet, g.deep removed: the one with the fewest to check, so the check ends within the test.)
      if (phone && en) {
        const pick = await page.evaluate(async cur => {
          const { recheckPlies } = await import('./js/core.js'), S = window.__ct.S; let best = null;
          for (const g of S.games) {
            if (!g.ev || g.ev.length < 20 || g.rid === cur || !(S.cls[g.id].events || []).some(e => e.ply % 2 === (g.color === 'w' ? 0 : 1))) continue;
            const keep = g.deep; delete g.deep; const n = recheckPlies(g).length; g.deep = keep;
            if (n >= 2 && (!best || n < best.n)) best = { rid: g.rid, id: g.id, n };
          }
          if (best) delete S.games.find(g => g.id === best.id).deep;
          return best;
        }, rid);
        if (!pick) check(dev, 'a game to double-check during a Retry', false, 'none');
        else {
          await go(page, 'today', 800); await go(page, 'game-' + pick.rid + '-full', 2500); await tap(page, '#rv-start', phone); await sleep(page, 800);
          const busy = await waitFor(page, () => !!window.__ct.review && window.__ct.engineWaiting().progress?.resume === true, 20000);
          const c0 = await page.evaluate(() => window.__ct.engineWaiting().resumes); // (a count that only grows)
          await tap(page, '#rv-retry', phone); await waitFor(page, () => window.__tb.inputOn, 6000);
          let q = await st(page);
          const mv = await outside(page, await page.evaluate(() => window.__ct.review.fens), await page.evaluate(() => window.__ct.review.g.uci), q.p);
          // his move is played when the deep search running has done about half its nodes (40-70 %): its search stops it there
          const at = await waitFor(page, () => { const p = window.__ct.engineWaiting().progress; return !!p && p.resume && p.est >= 0.45 * p.nodes && p.at < 0.7 * p.nodes; }, 60000);
          const stopped = await page.evaluate(() => window.__ct.engineWaiting().progress);
          await playUci(page, mv);
          await waitFor(page, () => ['right', 'wrong', 'unknown'].includes(window.__ct.review.retry()?.state), 15000); await sleep(page, 1200);
          q = await st(page);
          // from here the Retry panel and the board are watched while the deep check finishes
          await page.evaluate(() => { window.__lb0 = window.__ct.review.labels(); const W = window.__rw = { n: 0, what: [] }; const o = new MutationObserver(ms => { W.n += ms.length; W.what.push(...ms.slice(0, 3).map(m => m.type + ':' + (m.target.id || m.target.className || m.target.nodeName))); });
            o.observe(document.querySelector('#rv-coach'), { subtree: true, childList: true, characterData: true, attributes: true }); W.stop = () => o.disconnect(); });
          const late = await waitFor(page, () => window.__ct.review.lateDeep(), 240000);
          await sleep(page, 600);
          const after = await st(page), W = await page.evaluate(() => { window.__rw.stop(); return { n: window.__rw.n, what: window.__rw.what.slice(0, 6), same: window.__ct.review.labels() === window.__lb0 }; });
          // not restarted: the last run was given less than all its nodes again (at most 1.25x in all), the answer is at least as deep as
          // the first run reached, and all its runs together search at most 1.3x the nodes of the same search run once without a stop (the
          // same engine file, hash and threads, a fresh hash, beside the app). The two depths are only printed: after a timed stop they differ
          // by several plies either way (tests/resumesearch.test.mjs compares them where every run ends at a node count)
          const w1 = await page.evaluate(() => window.__ct.engineWaiting()), rec = w1.resumed.filter(x => stopped && x.fen === stopped.fen).sort((a, b) => b.first - a.first)[0] || null;
          const once = rec ? await page.evaluate(async ([rec, sp]) => {
            const w = new Worker(sp.file); let ls = []; w.onmessage = e => { const l = String(e.data); for (const f of [...ls]) f(l); };
            const until = p => new Promise(r => { const f = l => { if (p(l)) { ls = ls.filter(x => x !== f); r(l); } }; ls.push(f); });
            w.postMessage('uci'); await until(l => l === 'uciok');
            if (sp.threads > 1) w.postMessage('setoption name Threads value ' + sp.threads);
            w.postMessage('setoption name Hash value ' + sp.hash); w.postMessage('ucinewgame'); w.postMessage('isready'); await until(l => l === 'readyok');
            const infos = []; ls.push(l => { if (l.startsWith('info') && l.includes(' pv ') && l.includes(' score ')) infos.push(l); });
            const done = until(l => l.startsWith('bestmove'));
            w.postMessage('setoption name MultiPV value ' + rec.multipv); w.postMessage('position fen ' + rec.fen); w.postMessage('go nodes ' + rec.nodes);
            await done; w.terminate();
            const E = await import('./js/engine.js');
            return { depth: E.infoDepth(infos), nodes: +(/ nodes (\d+) /.exec(infos[infos.length - 1] || '') || [0, 0])[1] };
          }, [rec, await page.evaluate(async () => (await import('./js/engine.js')).spec())]) : null;
          check(dev, `the deep check, stopped at ${rec ? Math.round(rec.first / rec.nodes * 100) : '?'} % of its nodes for his move's search, went on where it stopped: then given ${rec?.asked} of ${rec?.nodes} nodes, depth ${rec?.firstDepth} → ${rec?.depth} (once, without a stop: ${once?.depth}), ${rec?.spent} nodes in all (once: ${once?.nodes}; ≤ 1.3x)`,
            busy && at && w1.resumes > c0 && !!rec && rec.runs >= 2 && rec.first >= 0.3 * rec.nodes && rec.asked < rec.nodes && rec.asked <= Math.max(0.2 * rec.nodes, 1.25 * rec.nodes - rec.first) + 1 && rec.depth >= rec.firstDepth && !!once && rec.spent <= 1.3 * once.nodes,
            JSON.stringify({ busy, at, c0, resumes: w1.resumes, stopped, rec, once }));
          check(dev, `its result came while the Retry was open (${pick.n} key moments) and did not redraw the Retry panel, the board or the labels`,
            late && W.n === 0 && W.same && after.state === q.state && after.p === q.p && after.fen === q.fen && after.coach === q.coach, JSON.stringify({ late, W, q: q.state, after: after.state }).slice(0, 300));
          await tap(page, '#rv-rback', phone); await sleep(page, 1200);
          const done = await page.evaluate(() => ({ late: window.__ct.review.lateDeep(), deep: document.querySelector('#deepnote')?.textContent || '', retry: window.__ct.review.retry(), taken: window.__ct.review.labels() !== window.__lb0 }));
          check(dev, 'back in the game, the double-checked labels are taken', !done.late && !done.retry && done.taken && /Double-checked deeper/.test(done.deep), JSON.stringify(done).slice(0, 200));
        }
      }
      check(dev, 'no console errors', errs.list.length === 0, [...new Set(errs.list)].slice(0, 3).join(' | '));
    } catch (e) { check(dev, 'ran without crashing', false, e.message.split('\n').slice(0, 3).join(' / ')); await shot(page, `retry-crash-${dev}`).catch(() => {}); }
    await close();
  }
  console.table(rows);
  if (fails.length) console.log('FAILED:\n' + fails.join('\n'));
  return fails.length;
}
