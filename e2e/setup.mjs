// The set-up screen of the analysis board (js/setupview.js): a position by taps and drags, a short FEN, a pasted game with a side line,
// an impossible position, his games, and Back. Phone and computer, English and Hebrew, with real taps and clicks.
//   CT_E2E=setup node e2e/run.mjs   (CT_ONLY=phone-en,phone-he,computer-en; with CT_BACKUP the games list is tested too)
// Shots: e2e/shots/setup-*-{phone,computer}-{en,he}.png
import { existsSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames } from './helpers.mjs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const SHORT = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b';
const PGN = '1. e4 e5 (1... c5 2. Nf3 d6) 2. Nf3 Nc6';

export async function setup({ url, browser }) {
  const fails = [];
  const check = (dev, name, ok, info = '') => { if (!ok) fails.push(`${dev} ${name}: ${String(info).slice(0, 300)}`); console.log(`${ok ? 'ok  ' : 'FAIL'} ${dev} ${name}${ok ? '' : '  <= ' + String(info).slice(0, 300)}`); };
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null;
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  for (const [phone, lang] of [[true, 'en'], [true, 'he'], [false, 'en'], [false, 'he']]) {
    const dev = `${phone ? 'phone' : 'computer'}-${lang}`, en = lang === 'en';
    if (only && !only.includes(dev)) continue;
    const { page, ctx, close } = await launch({ phone, lang, baseURL: url, browser });
    await ctx.route(/^https:\/\/([^/]*\.)?(lichess\.org|lichess\.ovh|chess\.com)\//, r => r.abort());
    const errs = errors(page);
    const press = sel => phone ? page.tap(sel) : page.click(sel);
    const at = async sel => { const r = await page.locator(sel).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
    const tap = async sel => { const p = await at(sel); if (phone) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y); await sleep(page, 80); };
    const sq = s => tap(`.su-board rect[data-square="${s}"]`);
    const pick = p => tap(`.su-p[data-p="${p}"]`);
    const drag = async (a, b) => { const p = await at(a), q = await at(b); await page.mouse.move(p.x, p.y); await page.mouse.down(); await page.mouse.move(q.x, q.y, { steps: 6 }); await page.mouse.up(); await sleep(page, 150); };
    const su = () => page.evaluate(() => { const e = document.querySelector('.su'); return e ? { fen: e.dataset.fen, msg: e.querySelector('#pmsg').textContent, off: e.querySelector('#pset').disabled } : null; });
    const shown = () => page.evaluate(() => window.__tb.cb.getPosition());
    const inView = sel => page.evaluate(q => { const e = document.querySelector(q); if (!e || !e.getClientRects().length) return false; const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }, sel);
    const openSetup = async () => { await press('#apos'); await page.waitForSelector('.su .su-board rect[data-square="e4"]'); await sleep(page, 250); };
    try {
      await openApp(page, 'today');
      if (backup) await loadBackup(page, backup);
      await page.evaluate(() => { location.hash = 'analysis'; }); await sleep(page, 1500); errs.clear();

      await page.evaluate(() => window.scrollTo(0, 500)); // (the finding: the page stayed where he had scrolled it)
      await openSetup();
      let st = await su();
      check(dev, '"Set up position" opens the board with the position he was on', st && st.fen === START && !st.off, JSON.stringify(st));
      check(dev, 'six white and six black pieces and an eraser', await page.locator('.su-pal .su-p').count() === 13);
      const fits = await page.evaluate(() => ['.su-board', '.su-pal', '.su-turn', '#suclear', '#pstart', '#suflip', '#pfen', '#pset'].filter(q => { const r = document.querySelector(q).getBoundingClientRect(); return r.top < 0 || r.bottom > innerHeight + 1; }));
      check(dev, 'the board, the pieces, whose move, the tools, the paste field and Analyse fit without scrolling', !fits.length, fits.join(' '));
      const small = await page.evaluate(() => [...document.querySelectorAll('.su button, .su textarea')].filter(e => e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(); return [e.id || e.dataset.p || e.dataset.turn || e.className, Math.round(r.width), Math.round(r.height)]; }).filter(([, w, h]) => w < 40 || h < 40));
      check(dev, 'every target is at least 40 px', !small.length, JSON.stringify(small));
      let s = await noHorizontalScroll(page); check(dev, 'no horizontal scroll', s.ok, `${s.scrollWidth}>${s.clientWidth}`);
      await shot(page, `setup-start-${dev}`);

      await press('#suclear'); await sleep(page, 200); st = await su();
      check(dev, 'Clear: an empty board, one sentence, Analyse off', st.fen.startsWith('8/8/8/8/8/8/8/8 ') && st.off && st.msg.length > 0 && (en ? st.msg === 'White has no king.' : /[֐-׿]/.test(st.msg)), JSON.stringify(st));
      await pick('wk'); await sq('e1'); await pick('bk'); await sq('e8'); await pick('wr'); await sq('h1'); await sq('a1'); await pick('br'); await sq('h8');
      st = await su();
      check(dev, 'tap a piece, tap squares: placed, castling from the kings and rooks', st.fen === '4k2r/8/8/8/8/8/8/R3K2R w KQk - 0 1' && !st.off && !st.msg, JSON.stringify(st));
      await pick('wr'); await sq('a1'); st = await su();
      check(dev, 'the same piece on its square again takes it off', st.fen === '4k2r/8/8/8/8/8/8/4K2R w Kk - 0 1', st.fen);
      await pick('x'); await sq('h8'); st = await su();
      check(dev, 'the eraser takes a piece off', st.fen === '4k3/8/8/8/8/8/8/4K2R w K - 0 1', st.fen);
      await pick('x'); // (put down)
      await drag('.su-p[data-p="wq"]', '.su-board rect[data-square="d4"]'); st = await su();
      check(dev, 'a piece dragged from the row lands on the square', st.fen === '4k3/8/8/8/3Q4/8/8/4K2R w K - 0 1', st.fen);
      await drag('.su-board rect[data-square="d4"]', '.su-board rect[data-square="b2"]'); st = await su();
      check(dev, 'a piece dragged on the board moves', st.fen === '4k3/8/8/8/8/8/1Q6/4K2R w K - 0 1', st.fen);
      await shot(page, `setup-placed-${dev}`);
      await drag('.su-board rect[data-square="b2"]', '.su-turn [data-turn="w"]'); st = await su();
      check(dev, 'a piece dragged off the board is gone', st.fen === '4k3/8/8/8/8/8/8/4K2R w K - 0 1', st.fen);
      await sq('h1'); await sq('h7'); st = await su();
      check(dev, 'with nothing picked: tap a piece on the board, then its square', st.fen === '4k3/7R/8/8/8/8/8/4K3 w - - 0 1', st.fen);
      await press('.su-turn [data-turn="b"]'); await sleep(page, 150); st = await su();
      check(dev, 'Black to move', st.fen === '4k3/7R/8/8/8/8/8/4K3 b - - 0 1' && !st.off, st.fen);
      await pick('wr'); await sq('e2'); await press('.su-turn [data-turn="w"]'); await sleep(page, 150); st = await su();
      check(dev, 'the side not to move in check: one sentence, Analyse off', st.off && (en ? st.msg === 'Black is in check, so it can\'t be White\'s move.' : /[֐-׿]/.test(st.msg)), JSON.stringify(st));
      await shot(page, `setup-impossible-${dev}`);
      if (!en) { const t = await visibleEnglish(page, opponentNames(), '.su'); check(dev, 'no English on the set-up screen', !t.length, t.slice(0, 4).join(' | ')); }

      // Back: the phone's (the browser's) and the arrow at the top; both leave the analysis board as it was
      await page.goBack(); await sleep(page, 500);
      check(dev, 'Back closes the set-up screen and stays on the analysis board', !(await su()) && await page.evaluate(() => location.hash) === '#analysis' && (await shown()).startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR'), await shown());
      await openSetup(); await press('.su-top .x'); await sleep(page, 500);
      check(dev, 'the arrow at the top does the same', !(await su()) && await page.evaluate(() => location.hash) === '#analysis');

      // a short FEN: completed, analysed, the page at the top with the evaluation and the engine line in view
      await openSetup();
      // the empty box reads the way the page does (the Hebrew hint right to left); what is typed in it (a FEN, a PGN) left to right
      const way = () => page.evaluate(() => getComputedStyle(document.querySelector('#pfen')).direction);
      const emptyWay = await way();
      await page.fill('#pfen', 'not a position'); st = await su();
      check(dev, 'the paste box: the hint reads the page\'s way, the content left to right', emptyWay === (en ? 'ltr' : 'rtl') && await way() === 'ltr', `${emptyWay} ${await way()}`);
      check(dev, 'nonsense in the paste field: one sentence, Analyse off', st.off && st.msg.length > 0, JSON.stringify(st));
      await page.fill('#pfen', SHORT); st = await su();
      check(dev, 'a short FEN is completed', st.fen === SHORT + ' KQkq - 0 1' && !st.off, JSON.stringify(st));
      await page.evaluate(() => window.scrollTo(0, 400));
      await press('#pset'); await sleep(page, 900);
      check(dev, 'Analyse: the position is on the analysis board', !(await su()) && (await shown()).startsWith(SHORT.split(' ')[0]), await shown());
      const lines = await page.waitForSelector('#lines [data-l="0"]', { timeout: 90000 }).then(() => true, () => false);
      check(dev, 'the engine analyses it', lines && !/No position to analyse/.test(await page.evaluate(() => document.querySelector('#view').innerText)));
      await sleep(page, 600);
      check(dev, 'the page is at the top: board, evaluation and engine line in view', await page.evaluate(() => window.scrollY) === 0 && await inView('#evrow') && await inView('#lines [data-l="0"]'), await page.evaluate(() => JSON.stringify([window.scrollY, ...['#evrow', '#lines'].map(q => Math.round(document.querySelector(q).getBoundingClientRect().bottom))])));
      await shot(page, `setup-analysed-${dev}`);

      if (!phone) { // the keys: Esc closes the set-up screen, Enter analyses, the arrows do not reach the board under it
        await openSetup(); await page.keyboard.press('Escape'); await sleep(page, 500);
        check(dev, 'Esc closes the set-up screen and stays on the analysis board', !(await su()) && await page.evaluate(() => location.hash) === '#analysis');
        await openSetup(); await press('#suclear'); await pick('wk'); await sq('a1'); await pick('bk'); await sq('a8'); await page.evaluate(() => document.activeElement.blur());
        const kept = (await su()).fen; // (whose move comes from the board he was on)
        await page.keyboard.press('ArrowLeft'); await page.keyboard.press('f'); await sleep(page, 200); st = await su();
        check(dev, 'the arrows and F leave the set-up screen as it is', st && st.fen === kept && kept.startsWith('k7/8/8/8/8/8/8/K7 '), JSON.stringify(st));
        await page.keyboard.press('Enter'); await sleep(page, 900);
        check(dev, 'Enter analyses', !(await su()) && (await shown()).startsWith('k7/8/8/8/8/8/8/K7'), await shown());
      }

      // a game with a side line: its moves and the side line are in the move list
      await openSetup();
      await page.fill('#pfen', PGN); st = await su();
      check(dev, 'a pasted game says where it opens', !st.off && st.msg.length > 0 && (en ? /side lines/.test(st.msg) : /[֐-׿]/.test(st.msg)), JSON.stringify(st));
      await press('#pset'); await sleep(page, 1500);
      const list = await page.evaluate(() => ({ main: document.querySelectorAll('#mv > button').length, side: [...document.querySelectorAll('#mv .rvvar .rvm')].map(e => e.textContent) }));
      check(dev, 'the game opens at its last move with its side line', list.main === 4 && list.side.length === 3 && (await shown()).startsWith('r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2'), JSON.stringify(list));

      // his games, under their own entry
      if (backup) {
        await openSetup();
        check(dev, 'the games are folded away', !(await inView('.su-games')) && await page.locator('#sugames').count() === 1);
        await press('#sugames'); await sleep(page, 900);
        check(dev, '"Open one of my games" shows the list', await page.locator('.su-games [data-rv]').count() > 0 && await page.locator('.su-games').isVisible());
        await press('.su-games [data-rv] >> nth=0'); await sleep(page, 2000);
        check(dev, 'a game opens its review', !(await su()) && /^#game-/.test(await page.evaluate(() => location.hash)), await page.evaluate(() => location.hash));
      }
    } catch (e) { check(dev, 'ran to the end', false, e.message.split('\n')[0]); }
    const real = errs.list.filter(e => !/Failed to load resource|ERR_FAILED/.test(e));
    check(dev, 'no page errors', !real.length, real.slice(0, 3).join(' | '));
    await close();
  }
  if (fails.length) console.log('\n' + fails.join('\n'));
  return fails.length;
}
