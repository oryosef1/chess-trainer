// The new game review (docs/specs/2026-12-22-ui-plan.md, step 3; js/keyrev.js, js/keyrevui.js) against a backup (env CT_BACKUP): the start,
// the key moments on the board screen (wrong, right, another move that is as good, a move the engine grades as Retry does, a check that fails
// or is left, Hint and its second tap, Show me), leaving halfway and
// coming back, the end, "Full game", a clean win, a missed win, an old saved review and a deep link. The plan's rules are measured on every
// state with e2e/uirules.mjs. Phone 390x844 and computer 3440x1440, English and Hebrew.   CT_BACKUP=... CT_E2E=keyrev node e2e/run.mjs
// (CT_ONLY=phone-en picks one device). The games are picked at run time: nothing of the backup is written here.
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, shot, barClick } from './helpers.mjs';
import { measure, faults } from './uirules.mjs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const MAX = { ask: 15, after: 25, step: 40 }; // the plan's word limits (rule 2)

// The games the run needs, found in the loaded backup: analysed already (no deeper or quick search left, so the labels stay as they are).
const pickGames = page => page.evaluate(async () => {
  const { S, loadOpenings, bookNow } = window.__ct, R = await import('./js/review.js'), K = await import('./js/keyrev.js'), C = await import('./js/core.js'); await loadOpenings();
  // (mine: a game he imported, the only kind a review is tracked on; a screen to look at may be any analysed game)
  const all = S.games.filter(g => g.ev && g.ev.length === g.san.length + 1 && !C.recheckPlies(g).length && !g.pending).map(g => {
    const L = R.labelGame(g, { book: bookNow() });
    return { g, L, p: K.momentPlies(g, L), fens: C.fensOf(g), mine: S.imported.has(g.id), done: !!(S.reviews[g.id] && S.reviews[g.id].done), score: S.cls[g.id].score };
  }).filter(x => !R.quickPlies(x.L).length);
  const out = x => x && { id: x.g.id, rid: x.g.rid, me: x.g.color, lesson: (K.rememberPick(x.g, x.L, x.p) || {}).say || '', pick: (K.rememberPick(x.g, x.L, x.p) || {}).ply, next: x.p.length ? x.g.san[x.p[0] + 1] : '', plies: x.p, fens: x.p.map(p => x.fens[p]), uci: x.p.map(p => x.g.uci[p]), san: x.p.map(p => x.g.san[p]), best: x.p.map(p => x.g.ev[p].l[0].pv[0]) };
  const alt = x => x.p.length && x.g.ev[x.p[0]].l.some(l => l.pv[0] !== x.g.ev[x.p[0]].l[0].pv[0] && K.accepted(x.g, x.p[0], x.fens[x.p[0]], l.pv[0]));
  const losses = all.filter(x => x.mine && !x.done && x.score === 0 && x.p.length === 3);
  const missed = p => x => x.p.some(q => x.L[q].label === 'miss' && x.L[q].wb >= p);
  const win = all.find(x => x.mine && !x.done && x.score === 1 && !x.p.length && !R.mistakePlies(x.g, x.L).length);
  const miss = all.find(x => !x.done && x !== losses[0] && missed(75)(x));
  const old = all.find(x => x.mine && x.done && !S.reviews[x.g.id].km && x.p.length) || all.find(x => x.mine && x.done && !S.reviews[x.g.id].km);
  const deep = all.find(x => !x.done && x.g.san.length > 30 && x !== losses[0]);
  return {
    lost: out(losses.find(alt) || losses[0]), hasAlt: !!losses.find(alt), win: out(win), miss: miss ? { ...out(miss), at: miss.p.findIndex(q => miss.L[q].label === 'miss') } : null,
    old: out(old), deep: deep ? { rid: deep.g.rid, ply: 25, fen: deep.fens[25] } : null,
  };
});

export async function keyrev({ url, browser: given } = {}) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('keyrev: CT_BACKUP not set or not found, skipped'); return 0; }
  const browser = given || await chromium.launch(), rows = [], fails = [];
  const check = (dev, name, ok, info = '') => { rows.push({ dev, check: name, ok: ok ? 'yes' : 'NO', info: ok ? '' : String(info).slice(0, 160) }); if (!ok) { fails.push(`${dev} ${name}: ${info}`); console.log(`FAIL ${dev} ${name}: ${info}`); } };

  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const dev = `${phone ? 'phone' : 'wide'}-${lang}`;
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(dev)) continue;
    const L = await launch({ phone, wide: !phone, lang, baseURL: url, browser });
    const { page } = L, errs = errors(page);
    // nothing of the run reaches chess.com or lichess
    await L.ctx.route(/^https?:\/\/([^/]*\.)?(chess\.com|lichess\.org|lichess\.ovh)\//, r => r.fulfill({ status: 200, contentType: 'application/x-chess-pgn', headers: { 'access-control-allow-origin': '*' }, body: '' }));
    let board = '', fullBoard = ''; // (the full game's step screen has its arrows under the board: it keeps its own place, the same from state to state)
    // one state: the plan's rules measured, then a picture. max: its word limit
    const state = async (name, max, full = false) => {
      await sleep(page, 450);
      const m = await measure(page);
      const f = faults(m, { max, board: full ? fullBoard : board });
      check(dev, `the rules on ${name}`, !f.length, f.join(' ; '));
      if (full) fullBoard ||= m.board; else board ||= m.board;
      await shot(page, `keyrev-${dev}-${name}`);
    };
    const go = async (hash, sel) => { await page.evaluate(() => { location.hash = 'games'; }); await sleep(page, 500); await page.evaluate(h => { location.hash = h; }, hash); await page.waitForSelector(sel, { timeout: 60000 }); await sleep(page, 900); };
    const start = rid => go(`game-${rid}`, '#kr-start'); // the start page: a game reviewed already, or one with no moment
    const open = rid => go(`game-${rid}`, '#hint'); // a game not reviewed yet: the first question at once
    const has = sel => page.waitForSelector(sel, { timeout: 30000 });
    const tap = u => page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t, promotion: 'q' }), [u.slice(0, 2), u.slice(2, 4)]);
    const ready = async () => { await has('#hint'); await page.waitForFunction(() => window.__tb && window.__tb.inputOn, null, { timeout: 30000 }); };
    const text = sel => page.evaluate(s => [...document.querySelectorAll(s)].map(e => e.textContent.trim()).join(' | '), sel);
    const at = () => page.evaluate(() => document.querySelector('#view .topbar')?.dataset.kr);
    // the sentence of a wrong move names a square or a move: the plain "There is a better move." does not
    const why = () => page.waitForFunction(() => /[a-h][1-8]/.test(document.querySelector('#say')?.textContent || ''), null, { timeout: 30000 }).then(() => true).catch(() => false);
    // a legal move the "find better" screen does not accept, other than those given
    const wrongMove = not => page.evaluate(async not => { const { Chess } = await import('./lib/chess.js'), c = new Chess(window.__tb.fen()), no = [...not, ...window.__ct.fixNow.accepted];
      return c.moves({ verbose: true }).map(m => m.from + m.to).find(u => !no.some(a => a.slice(0, 4) === u)); }, not);
    const rev = id => page.evaluate(i => JSON.stringify(window.__ct.S.reviews[i] || null), id);
    const giveUp = async () => { await ready(); await page.click('#hint'); await sleep(page, 200); await page.click('#hint'); await has('#cont'); await sleep(page, 700); };
    const startBtn = async () => { await has('#krgo:not([disabled])'); return text('#krgo'); };
    const menu = async id => { await page.click('#view .topbar .tmb'); await page.click(id); };
    try {
      await openApp(page, 'today'); await loadBackup(page, backup);
      const g = await pickGames(page);
      for (const k of ['lost', 'win', 'miss', 'old', 'deep']) check(dev, `the backup has a game for: ${k}`, !!g[k]);

      /* a lost game: the first question, three moments, the end */
      if (g.lost) {
        const x = g.lost;
        await open(x.rid); await ready();
        check(dev, 'a game not reviewed opens on its first question, number 1 of 3: no start page', !(await page.$('#kr-start')) && (await at()) === '0' && (await text('#view .topbar .cnt')) === '1 / 3', await text('#view .topbar .cnt'));
        check(dev, 'opening a game marks nothing as reviewed', !JSON.parse(await rev(x.id))?.done);
        await page.goBack(); await sleep(page, 900);
        check(dev, 'the browser Back from it is Games', (await page.evaluate(() => location.hash)) === '#games', await page.evaluate(() => location.hash));
        await open(x.rid); await ready();
        check(dev, 'a question: only Hint, and nothing of what he played', await page.evaluate(() => [...document.querySelectorAll('#act button')].map(b => b.id).join() === 'hint' && !document.querySelector('#whatline') && !document.querySelector('#bsmall').textContent.includes(':')));
        await state('ask', MAX.ask);
        check(dev, 'the question names the move to beat', (await text('#prompt')).includes(x.san[0]), await text('#prompt'));
        await tap(x.uci[0]); await has('#retry');
        check(dev, 'the move he played in the game is not accepted, and it says so plainly', !!(await page.$('.bs[data-bs="wrong"]')) && (lang === 'en' ? (await text('#say')) === 'That is the move you played.' : /ששיחקת/.test(await text('#say'))), await text('#say'));
        await state('wrong', MAX.after);
        await sleep(page, 900);
        const other = await page.evaluate(() => { const n = window.__ct.krNow; return n.accepted.find(u => u !== n.best) || n.best; });
        check(dev, 'another move the stored lines accept is offered to the test', !g.hasAlt || other !== x.best[0], other);
        await tap(other); await has('#cont'); await sleep(page, 700);
        check(dev, g.hasAlt ? 'a move as good as the best counts as right' : 'the best move counts as right', !!(await page.$('.bs[data-bs="right"]')));
        check(dev, 'after the answer: one word, one sentence, Next and Show me', await page.evaluate(() => !!document.querySelector('#msg').textContent && !!document.querySelector('#say').textContent && [...document.querySelectorAll('#act button')].map(b => b.id).join() === 'show,cont'));
        check(dev, 'the move he played is named under the answer', (await text('#bsmall')).includes(x.san[0]), await text('#bsmall'));
        await state('right', MAX.after);
        check(dev, 'the move he found is not called "better"', !/^(Better was|עדיף היה)/.test(await page.$eval('#say', e => e.textContent.trim())));
        // Show me: the move of the game and his answer to it, then the better move and its line; one move a tap, then Next
        await page.click('#show'); await has('#shownext, #better'); await sleep(page, 500);
        check(dev, 'Show me starts with the move of the game', (await text('#bsmall')).includes(x.san[0]) && (lang === 'en' ? (await text('#say')) === `In the game you played ${x.san[0]}.` : /שיחקת/.test(await text('#say'))), `${await text('#bsmall')} / ${await text('#say')}`);
        await state('line', MAX.after);
        const leave = () => page.evaluate(() => !!document.querySelector('#act #cont:not([class])') && document.querySelectorAll('#act button').length === 2 && !!document.querySelector('#act button.alt'));
        check(dev, 'Next is there from the first step of the shown line, beside one quiet button', await leave(), await text('#act'));
        const first = await text('#bsmall');
        await page.click('#shownext'); await sleep(page, 400); await page.keyboard.press('ArrowLeft'); await sleep(page, 500);
        check(dev, 'a step back is still there mid-line (the menu row, and the left arrow)', (await text('#bsmall')) === first && !!(await page.$('.tsheet #showback')), `${first} -> ${await text('#bsmall')}`);
        let taps = 0, stepped = true, halves = 0, always = true;
        while (await page.$('#shownext, #better')) {
          always = always && await leave();
          const a = await text('#bsmall');
          if (await page.$('#better')) { halves++; await state('line-bad', MAX.after); await page.click('#better'); } else await page.click('#shownext');
          await sleep(page, 400); taps++; const b = await text('#bsmall'); stepped = stepped && a !== b; if (taps > 30) break;
        }
        check(dev, 'Show me plays one move a tap, goes on to the better move and ends on Next', stepped && halves === 1 && !!(await page.$('#cont')), `${taps} taps, ${halves} halves`);
        check(dev, 'Next stays through both halves; the last step goes back with the quiet button', always && await leave() && !!(await page.$('#act #showback.alt')), await text('#act'));
        await state('line-end', MAX.after);
        await page.click('#cont'); await ready();
        check(dev, 'the second moment follows', (await at()) === '1', await at());
        check(dev, 'one moment answered is not yet a review', !JSON.parse(await rev(x.id))?.done);

        /* leave halfway, come back */
        await open(x.rid); await ready();
        check(dev, 'coming back, it goes on from the moment he had not answered', (await at()) === '1' && (await text('#view .topbar .cnt')) === '2 / 3', await at());
        await page.click('#hint'); await sleep(page, 400);
        await state('hint', MAX.ask);
        await page.click('#hint'); await has('#cont'); await sleep(page, 900);
        check(dev, 'a second tap on Hint shows the answer', !!(await page.$('#cont')) && !(await page.$('#hint')));
        await state('answer', MAX.after);
        await page.click('#cont'); await ready();
        await tap(x.best[2]); await has('#cont'); await sleep(page, 700); await page.dblclick('#cont'); // (Done comes up where Next was)
        await has('#krdone'); await sleep(page, 700);
        check(dev, 'the end: the lesson of his biggest slip, Done and Full game', (await at()) === 'end' && (await text('#msg')) !== '' && (dev.endsWith('-he') || (await text('#say')) === x.lesson) && (await text('#say')).length > 5 && await page.evaluate(() => [...document.querySelectorAll('#act button')].map(b => b.id).join() === 'krall,krdone'));
        await state('end', MAX.step);
        const saved = JSON.parse(await rev(x.id));
        check(dev, 'finishing the key moments is a review', !!saved?.done && !!saved.km && x.plies.every(p => saved.kp.includes(p)), JSON.stringify(saved));

        /* Full game, from the end: the board itself, at the move on screen; Back is the end screen; the summary is a row of its menu */
        const last = x.pick + 1; // (the end screen shows his biggest slip)
        await page.click('#krall'); await has('#rv-panel'); await sleep(page, 1200);
        check(dev, 'Full game from the end opens the board at the move on the end screen', (await page.evaluate(() => location.hash)) === `#game-${x.rid}-${last}` && !(await page.$('#rv-summary')), await page.evaluate(() => location.hash));
        // the move was asked: its answer is on the board and in words, Show line in the bar, Retry a row of the menu
        const told = await page.evaluate(async () => ({ best: document.querySelector('#rv-coach')?.textContent || '', arrows: document.querySelectorAll('#b g.arrow').length,
          line: !!document.querySelector('#gameact #rv-line:not([hidden])'), retry: !!document.querySelector('.topbar .tsheet #rv-retry:not([hidden])') }));
        check(dev, 'an asked mistake in the full game: the better move is told, Show line in the bar, Retry in the menu', /Best was |Better was |הטוב ביותר היה|עדיף היה/.test(told.best) && told.arrows > 0 && told.line && told.retry, JSON.stringify(told));
        await state('full-asked', MAX.step, true);
        await page.goBack(); await has('#krdone'); await sleep(page, 700);
        check(dev, 'Back from the full game is the end screen again', (await page.evaluate(() => location.hash)) === `#game-${x.rid}` && !!(await page.$('#krall')));
        await page.click('#krall'); await has('#rv-panel'); await sleep(page, 900);
        await barClick(page, '#rv-sum'); await has('#rv-summary'); await sleep(page, 900);
        check(dev, 'its Game summary opens the whole review', (await page.evaluate(() => location.hash)) === `#game-${x.rid}-full` && !!(await page.$('#rv-start')) && !!(await page.$('#rv-fix, #rv-mine')));
        check(dev, 'after a review the button says what it does', /Go through the game|לעבור על המשחק/.test(await text('#rv-start')), await text('#rv-start'));
        await state('full', MAX.step);
        const bar = await page.evaluate(async id => {
          const R = await import('./js/review.js'), { S, bookNow } = window.__ct, g = S.games.find(x => x.id === id), kp = (S.reviews[id] || {}).kp || [];
          const b = s => document.querySelector(s);
          return { asked: R.fixMoments(g, R.labelGame(g, { book: bookNow() })).every(e => kp.includes(e.ply)), main: b('#view > .actions button:not(.alt)')?.id || '', quiet: b('#view > .actions button.alt')?.id || '' };
        }, x.id);
        check(dev, 'after the review the main button steps through the game; Fix my mistakes is the quiet one when those moments were just asked', bar.asked ? bar.main === 'rv-start' && bar.quiet === 'rv-fix' : bar.main === 'rv-fix' && bar.quiet === 'rv-start', JSON.stringify(bar));
        if (bar.asked) await shot(page, `keyrev-full-after-${dev}`);
        await page.click('#rv-start'); await has('#rv-panel'); await sleep(page, 900);
        await state('full-step', MAX.step, true);

        await start(x.rid);
        const again = await startBtn();
        check(dev, 'a reviewed game offers the review again and the full game', again.length > 3 && !!(await page.$('#krall.alt')), again);
        const summed = await text('.krsay');
        check(dev, 'and says what decided the game, without the move he played', summed.length > 10 && !x.san.some(sn => summed.split(/\s+/).includes(sn)), summed);
        await state('reviewed', MAX.step);
        await page.click('#krgo'); await ready();
        check(dev, 'the second run starts at the first moment', (await at()) === '0');
        /* Back from a moment is the start; Done at the end is the screen he came from */
        await page.goBack(); await has('#kr-start'); await sleep(page, 500);
        check(dev, 'the browser Back from a moment is the start of the review', (await page.evaluate(() => location.hash)) === `#game-${x.rid}` && !!(await page.$('#krgo')));
        await page.evaluate(() => { location.hash = 'games'; }); await sleep(page, 900);
        await page.evaluate(h => { location.hash = h; }, `game-${x.rid}`); await has('#krgo:not([disabled])'); await sleep(page, 400);
        await page.click('#krgo'); await ready();
        await page.click('.topbar .x'); await has('#kr-start'); await sleep(page, 500);
        check(dev, 'the header arrow from a moment is the start too', !!(await page.$('#krgo')));
        await page.click('#krgo'); await ready();
        for (let k = 0; k < x.plies.length; k++) { await giveUp(); await page.click('#cont'); }
        await has('#krdone'); await sleep(page, 500); await page.click('#krdone'); await sleep(page, 1200);
        check(dev, 'Done at the end is the screen he came from', (await page.evaluate(() => location.hash)) === '#games', await page.evaluate(() => location.hash));
        await start(x.rid); await startBtn(); await page.click('#krgo'); await ready();
        await menu('#krfull'); await has('#rv-panel'); await sleep(page, 700);
        check(dev, 'Full game is in the menu of a moment: the board at that move', (await page.evaluate(() => location.hash)) === `#game-${x.rid}-${x.plies[0]}`, await page.evaluate(() => location.hash));
        await page.goBack(); await has('#kr-start'); await sleep(page, 500);
        check(dev, 'and Back is the start of the review', (await page.evaluate(() => location.hash)) === `#game-${x.rid}`);
      }

      /* a move the stored lines do not settle: graded by the engine, as the full game's Retry grades it (retrySearch stands in for it) */
      if (g.lost) {
        const x = g.lost;
        const moment = async () => { await start(x.rid); await startBtn(); await page.click('#krgo'); await ready(); };
        // a legal move the stored lines say nothing about
        const unstored = () => page.evaluate(async ([id, ply]) => {
          const { Chess } = await import('./lib/chess.js'), g = window.__ct.S.games.find(x => x.id === id), c = new Chess(window.__tb.fen());
          const no = new Set([g.uci[ply], ...g.ev[ply].l.map(l => l.pv[0])].map(u => u.slice(0, 4)));
          return c.moves({ verbose: true }).filter(m => !/[#=]/.test(m.san) && !no.has(m.from + m.to)).map(m => m.from + m.to)[0];
        }, [x.id, x.plies[0]]);
        // an engine that answers after `ms` with his move `worse` centipawns below the best one (0: as good)
        const stand = (worse, ms) => page.evaluate(([worse, ms, me]) => { window.__ct.retrySearch = (f, o) => new Promise(r => setTimeout(() => r({
          l: (o.only || []).map((u, i) => ({ t: 'cp', v: (me === 'w' ? 1 : -1) * (i ? 300 - worse : 300), dp: o.depth, pv: [u] })) }), ms)); }, [worse, ms, x.me]);
        await moment();
        const u = await unstored();
        await page.evaluate(() => { window.__ct.retrySearch = async () => { throw new Error('no engine'); }; });
        await tap(u); await page.waitForFunction(() => /Couldn't check|לא הצלחתי/.test(document.querySelector('#prompt')?.textContent || ''), null, { timeout: 30000 });
        await page.waitForFunction(() => window.__tb.inputOn, null, { timeout: 30000 }); await sleep(page, 500); // (Show me stands where Hint did)
        check(dev, 'a check that fails says so, never wrong, and he may move again', !!(await page.$('.bs[data-bs="ask"]')) && (await text('#msg')) === '', await text('.bsay'));
        await state('couldnt', MAX.ask);
        check(dev, 'and Show me stands beside trying again', !!(await page.$('#checkshow')) && !!(await page.$('.bs[data-bs="ask"]')), await text('.bsay'));
        await page.click('#checkshow'); await has('#cont'); await sleep(page, 500);
        check(dev, 'it shows the answer: "Answer", Next', (await page.$eval('#msg', e => e.textContent)) !== '' && !!(await page.$('#cont')) && !(await page.$('#checkshow')), await text('.bsay'));
        /* a slow engine is no error: past 4 s it still checks, Show me is there, and the verdict comes */
        await moment(); await stand(0, 8000); await tap(u); await has('.bs[data-bs="checking"]');
        check(dev, 'a check just begun offers nothing', !(await page.$('#checkshow')));
        await sleep(page, 4500);
        check(dev, 'after 4.5 s: still Checking…, his move on the board, Show me at hand', !!(await page.$('.bs[data-bs="checking"]')) && !!(await page.$('#checkshow')) && await page.evaluate(([f, t]) => !window.__tb.inputOn && !!document.querySelector(`#b [data-square="${t}"][data-piece]`), [u.slice(0, 2), u.slice(2, 4)]), await text('.bsay'));
        await state('slow', MAX.ask);
        await has('#cont'); await sleep(page, 500);
        check(dev, 'and the search that takes 8 s ends in a verdict', !!(await page.$('.bs[data-bs="right"]')) && !(await page.$('#checkshow')), await text('.bsay'));
        /* Show me while it checks works at once, and the late result changes nothing */
        await moment(); await stand(400, 7000); await tap(u); await has('#checkshow');
        await page.click('#checkshow'); await has('#cont'); const given = await text('.bsay'); await sleep(page, 5000);
        check(dev, 'Show me during a long check: the answer at once, and the late result changes nothing', (await text('.bsay')) === given && !(await page.$('#retry')), `${given} -> ${await text('.bsay')}`);
        /* an engine that fails once: the same move is checked again by itself */
        await moment();
        await page.evaluate(me => { let n = 0; window.__ct.retrySearch = async (f, o) => { if (!n++) throw new Error('died'); return { l: (o.only || []).map(x => ({ t: 'cp', v: me === 'w' ? 300 : -300, dp: o.depth, pv: [x] })) }; }; }, x.me);
        await tap(u); await has('#cont'); await sleep(page, 500);
        check(dev, 'a search that dies once ends in a verdict', !!(await page.$('.bs[data-bs="right"]')), await text('.bsay'));
        await moment();
        await stand(0, 2500);
        await tap(u); await has('.bs[data-bs="checking"]');
        check(dev, 'while it checks: Checking…, the board locked, Hint off', await page.evaluate(() => !window.__tb.inputOn && !!document.querySelector('#hint[disabled]')) && /Checking…|בודק/.test(await text('#prompt')), await text('.bsay'));
        await state('checking', MAX.ask);
        await has('#cont'); await sleep(page, 700);
        check(dev, 'a good move the stored lines do not hold counts as right', !!(await page.$('.bs[data-bs="right"]')), await text('.bsay'));
        await state('graded-right', MAX.after);
        await menu('#whatline'); await has('#shownext, #cont'); await sleep(page, 500);
        await state('real', MAX.after);
        if (await page.$('#shownext')) { await page.click('#shownext'); await sleep(page, 400); check(dev, 'what happened after it plays the moves of the game', (await text('#bsmall')).includes(x.next), `${x.next} in ${await text('#bsmall')}`); }
        /* leaving while it checks drops the answer */
        await moment(); await stand(0, 1500); await tap(await unstored()); await has('.bs[data-bs="checking"]');
        await page.click('.topbar .x'); await has('#kr-start'); await sleep(page, 2200);
        check(dev, 'leaving the moment while it checks drops the check', !!(await page.$('#kr-start')) && !(await page.$('#cont')));
        /* a worse move is wrong; the move of the game is said to be his, and Show me plays what follows it */
        await moment(); await stand(400, 100); await tap(await unstored()); await has('#retry');
        check(dev, 'a worse move the engine grades is wrong', !!(await page.$('.bs[data-bs="wrong"]')), await text('.bsay'));
        await state('graded-wrong', MAX.after);
        /* a move not good enough, yet clearly better than the one he played: not wrong and no try spent (his own move after it is still the first try) */
        await moment();
        const san = await page.evaluate(async ([id, ply]) => {
          const { winFor } = await import('./js/core.js'), g = window.__ct.S.games.find(x => x.id === id), me = g.color, sign = me === 'w' ? 1 : -1;
          const old = Math.max(...[g.ev[ply].l.find(l => l.pv[0] === g.uci[ply]), g.ev[ply + 1].l[0]].filter(Boolean).map(l => winFor(l, me)));
          let cp = -1000; while (cp < 1000 && winFor({ t: 'cp', v: sign * cp }, me) < old + 10) cp += 5;
          window.__ct.retrySearch = async (f, o) => ({ l: o.only.map((u, i) => ({ t: 'cp', v: sign * (i ? cp : 1000), dp: o.depth, pv: [u] })) });
          return g.san[ply];
        }, [x.id, x.plies[0]]);
        await tap(await unstored()); await page.waitForFunction(() => { const s = document.querySelector('.bs')?.dataset.bs; return s === 'wrong' || s === 'right' || !!document.querySelector('.bs #msg')?.textContent; }, null, { timeout: 30000 });
        const said = [await text('#msg'), await text('#say')];
        check(dev, 'a move better than the game\'s but not good enough: "Closer", one sentence, not wrong',
          !!(await page.$('.bs[data-bs="ask"]')) && !(await page.$('#retry')) && !!(await page.$('#show')) && !!(await page.$('#hint')) && (lang === 'en' ? said[0] === 'Closer' && said[1] === `Better than ${san}, but there is a stronger move.` : said[0] === 'קרוב יותר' && /^עדיף .*אבל יש מסע חזק יותר\.$/.test(said[1])), JSON.stringify(said));
        await state('closer', MAX.after);
        await page.evaluate(() => { delete window.__ct.retrySearch; });
        await ready(); await tap(x.uci[0]); await has('#retry, #cont');
        check(dev, 'and it cost no try: the wrong move after it is the first', !!(await page.$('#retry')) && !(await page.$('#cont')), await text('.bsay'));
        await moment(); await tap(x.uci[0]); await has('#retry'); await sleep(page, 900);
        await page.click('#show'); await has('#cont'); await sleep(page, 700);
        check(dev, 'Show me after a wrong try gives the answer at once, no replay first', !!(await page.$('.bs[data-bs="wrong"]')) && !(await page.$('#shownext, #better')) && /^(Better was|עדיף היה)/.test((await page.$eval('#say', e => e.textContent)).trim()), await text('.bsay'));
        await state('shown', MAX.after);
        await page.click('#show'); await has('#shownext, #better'); await sleep(page, 600);
        check(dev, 'the answer\'s Show me plays it first', (await text('#bsmall')).includes(x.san[0]), await text('#bsmall'));
        if (await page.$('#shownext')) { await page.click('#shownext'); await sleep(page, 500); check(dev, 'and then the reply, with a caption', (await text('#say')).length > 5, await text('.bsay')); await state('punish', MAX.after); }
        const n = await at(); await page.click('#cont'); await ready();
        check(dev, 'Next in the middle of a shown line goes to the next moment, and the step row is gone', (await at()) !== n && !(await page.$('.tsheet #showback')), `${n} -> ${await at()}`);
        /* the real engine grades a move the stored lines do not settle */
        await moment(); await tap(await unstored()); await page.waitForFunction(() => /right|wrong/.test(document.querySelector('.bs')?.dataset.bs) || /Couldn't check|לא הצלחתי/.test(document.querySelector('#prompt')?.textContent || ''), null, { timeout: 60000 });
        check(dev, 'the real engine gives a verdict on an unstored move', !!(await page.$('.bs:is([data-bs="right"],[data-bs="wrong"])')), await text('.bsay'));
      }

      /* what a reload in the middle of a review leaves: its history entry, on top of the start. (A reload loses the backup here, so the entry is made by hand.) */
      if (g.lost) {
        const x = g.lost, left = () => page.evaluate(() => history.pushState({ s: 'gone:1', d: history.state.d + 1 }, '', location.href));
        await start(x.rid); await left(); await startBtn(); await page.click('#krgo'); await ready();
        for (let k = 0; k < x.plies.length; k++) { await giveUp(); await page.click('#cont'); }
        await has('#krdone'); await sleep(page, 500); await page.click('#krdone'); await sleep(page, 1200);
        check(dev, 'after a reload in a review, Done at the end still leaves', (await page.evaluate(() => location.hash)) === '#games' && !(await page.$('#krdone')), await page.evaluate(() => location.hash));
      }

      /* a clean win */
      if (g.win) {
        await start(g.win.rid);
        check(dev, 'a clean win says so and offers the full game', !!(await page.$('#kr-none')) && !!(await page.$('#krall')) && !(await page.$('#krgo')), await text('#kr-start'));
        await state('clean', MAX.step);
        check(dev, 'opening it is its review', !!JSON.parse(await rev(g.win.id))?.done);
        await page.click('#krall'); await has('#rv-panel'); await sleep(page, 700);
        check(dev, 'its full game opens on the board, at the first move', (await page.evaluate(() => location.hash)) === `#game-${g.win.rid}-1`, await page.evaluate(() => location.hash));
      }

      /* a missed win */
      if (g.miss) {
        await go(`game-${g.miss.rid}`, '#kr-start, #hint');
        if (await page.$('#kr-start')) { await startBtn(); await page.click('#krgo'); }
        for (let k = 0; k < g.miss.at; k++) { await giveUp(); await page.click('#cont'); }
        await ready();
        check(dev, 'the missed win is one of the moments', (await at()) === String(g.miss.at), `${await at()} of ${g.miss.at}`);
        await state('miss-ask', MAX.ask);
        await tap(g.miss.best[g.miss.at]); await has('#cont'); await sleep(page, 900);
        check(dev, 'finding the win is right, with a reason', !!(await page.$('.bs[data-bs="right"]')) && (await text('#say')).length > 5, await text('#say'));
        await state('miss-right', MAX.after);
      }

      /* "find better" on one mistake (the same screen as your mistakes and the warm-up): both wrong tries say why */
      if (g.lost) {
        const x = g.lost;
        await go(`fix-${x.rid}-${x.plies[0]}`, '#hint'); await ready();
        await tap(x.uci[0]); await has('#retry');
        check(dev, 'find better, a first wrong try: why it is wrong', !!(await why()), await text('#say'));
        await state('fix-wrong', MAX.after);
        await page.click('#retry'); await ready(); await sleep(page, 600);
        await tap(await wrongMove([x.uci[0]])); await has('#cont');
        check(dev, 'find better, the second wrong try: still why that move is wrong, not only the best one', !!(await why()) && !/The best move was/.test(await text('#say')) && !!(await page.$('.bs[data-bs="wrong"]')), await text('#say'));
        await state('fix-answer', MAX.after);
      }

      /* a review saved before this screen existed */
      if (g.old) {
        const before = await rev(g.old.id);
        await start(g.old.rid);
        if (g.old.plies.length) await startBtn();
        check(dev, 'an old review still reads as reviewed', !!(await page.$('#krall')), await text('#view > .actions'));
        await state('old', MAX.step);
        await page.click('#krall'); await has('#rv-panel'); await sleep(page, 900);
        const after = JSON.parse(await rev(g.old.id)), was = JSON.parse(before);
        check(dev, 'and nothing saved in it is lost', after.done === true && Object.keys(was).every(k => JSON.stringify(after[k]) === JSON.stringify(was[k])), `${before} -> ${JSON.stringify(after)}`);
      }

      /* a deep link to a move */
      if (g.deep) {
        await go(`game-${g.deep.rid}-${g.deep.ply}`, '#rv-panel');
        await sleep(page, 900);
        check(dev, 'a link to a move opens the full game at it', !(await page.$('#kr-start')) && (await page.evaluate(() => window.__tb.fen())).split(' ')[0] === g.deep.fen.split(' ')[0]);
        await state('deeplink', MAX.step, true);
      }
      /* where he left his own line: one line at the end of the review, a tap to that line; nothing when the opponent left first */
      const lines = await page.evaluate(async () => {
        const R = await import('./js/review.js'), K = await import('./js/keyrev.js'), { S, caroMatch, loadOpenings, bookNow } = window.__ct; await loadOpenings();
        const all = S.games.filter(g => g.san && !g.startFen && S.imported.has(g.id) && !g.pending && S.cls[g.id] && g.ev).map(g => ({ g, r: caroMatch(g) })).filter(x => x.r);
        const out = x => x && { rid: x.g.rid, n: K.momentPlies(x.g, R.labelGame(x.g, { book: bookNow() })).length, played: x.r.played, hash: `#${x.r.T.line}-${x.r.P.id}` };
        return { me: out(all.find(x => x.r.who === 'me' && x.r.L >= 2)), him: out(all.find(x => x.r.who === 'him')), seen: all.map(x => x.r.who + x.r.L).join(' ') };
      });
      const toEnd = async x => {
        await go(`game-${x.rid}`, '#hint, #kr-start');
        if (x.n && await page.$('#krgo')) await page.click('#krgo');
        await has('#hint, #krdone');
        for (let k = 0; k < 4 && !(await page.$('#krdone')); k++) { await giveUp(); await page.click('#cont'); await has('#hint, #krdone'); }
        await sleep(page, 600);
      };
      check(dev, 'the backup has a game he left his line in', !!lines.me, lines.seen);
      if (lines.him) { await toEnd(lines.him); check(dev, 'the opponent left first: the end says nothing of it', !(await page.$('#krleft'))); }
      if (lines.me) {
        await toEnd(lines.me);
        const got = await page.evaluate(() => ({ say: document.querySelector('#krleft')?.textContent || '', hash: document.querySelector('#krleft a')?.getAttribute('href') }));
        check(dev, 'he left his line: the end says where, and links that line', got.say.includes(lines.me.played) && got.hash === lines.me.hash && (dev.endsWith('-he') ? /[א-ת]/.test(got.say) : /^You left your line at .+ \(your line: .+\)\.$/.test(got.say)), JSON.stringify(got));
        const m = await measure(page), f = faults(m, { max: MAX.step });
        check(dev, 'the rules on the end with that line', !f.length, f.join(' ; '));
        await shot(page, `keyrev-${dev}-end-left`);
        await page.click('#krleft a'); await sleep(page, 1500);
        check(dev, 'a tap on it opens the line', (await page.evaluate(() => location.hash)) === lines.me.hash && !(await page.$('#kr-start, #krleft')) && !!(await page.$('#view .topbar, #view h1')), await page.evaluate(() => location.hash));
        await shot(page, `keyrev-${dev}-end-line`);
      }
      /* last (the reload drops the backup): one Back leaves a page whose session a reload ended */
      if (g.lost) {
        await go('train', '#view .t2, #view h1, #view .topbar');
        await page.evaluate(() => history.pushState({ s: 'gone:1', d: history.state.d + 1 }, '', location.href));
        await page.reload(); await page.waitForFunction(() => window.__boot === '', null, { timeout: 30000 }); await sleep(page, 900);
        const was = await page.evaluate(() => location.hash);
        await page.goBack(); await sleep(page, 1200);
        check(dev, 'after a reload in a session, one Back leaves the page', (await page.evaluate(() => location.hash)) !== was, `${was} stayed`);
      }
    } catch (e) {
      check(dev, 'the run', false, e.message.split('\n')[0]);
      await shot(page, `keyrev-${dev}-fail`).catch(() => {});
    }
    check(dev, 'no page errors', !errs.list.length, errs.list.slice(0, 2).join(' | '));
    await L.close();
    if (phone) await fromToday(dev, lang);
  }

  // the app as it opens, on Today with nothing under it: the review begun there, left halfway with Back, taken up again through Today. Done is Today
  async function fromToday(dev, lang) {
    const L = await launch({ phone: true, lang, baseURL: url, browser }), { page } = L, errs = errors(page);
    await L.ctx.route(/^https?:\/\/([^/]*\.)?(chess\.com|lichess\.org|lichess\.ovh)\//, r => r.fulfill({ status: 200, contentType: 'application/x-chess-pgn', headers: { 'access-control-allow-origin': '*' }, body: '' }));
    const has = sel => page.waitForSelector(sel, { timeout: 60000 }), hash = () => page.evaluate(() => location.hash);
    const review = async () => { await page.click('#daygo'); await has('#hint'); await sleep(page, 600); };
    const answer = async () => { await has('#hint'); await sleep(page, 300); await page.click('#hint'); await sleep(page, 200); await page.click('#hint'); await has('#cont'); await sleep(page, 600); await page.click('#cont'); await sleep(page, 600); };
    try {
      await openApp(page, 'today'); await loadBackup(page, backup);
      await page.evaluate(() => { const d = window.__ct.S.navDepth; if (d) history.go(-d); }); await sleep(page, 900);
      await review(); await answer();
      await page.click('#view .topbar .x'); await has('#daygo'); await sleep(page, 900);
      await review();
      for (let k = 0; k < 3 && !(await page.$('#krdone')); k++) await answer();
      await has('#krdone'); await sleep(page, 500); await page.click('#krdone'); await sleep(page, 1200);
      check(dev, 'a review from Today, left with Back and taken up again: Done is Today', (await hash()) === '#today', await hash());
    } catch (e) {
      check(dev, 'the run from Today', false, e.message.split('\n')[0]);
      await shot(page, `keyrev-${dev}-today-fail`).catch(() => {});
    }
    check(dev, 'no page errors (from Today)', !errs.list.length, errs.list.slice(0, 2).join(' | '));
    await L.close();
  }
  console.table(rows);
  for (const f of fails) console.log('FAIL ' + f);
  console.log(`keyrev: ${rows.length} checks, ${fails.length} failed`);
  if (!given) await browser.close();
  return fails.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve();
  const n = await keyrev({ url: s.url });
  await s.close(); process.exit(n ? 1 : 0);
}
