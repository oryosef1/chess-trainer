// The analysis board gives every move a label like the game review (js/review.js labelMove): badge on the square, heading, best-move arrow, icons in the move list,
// a graph from the 4th move. From a known blunder position, a replaced line, and (with CT_BACKUP) from a review's "Analyze here". Phone and computer, English and Hebrew.
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish, opponentNames, tapMore, clickLine } from './helpers.mjs';
import { existsSync } from 'node:fs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const mv = (page, from, to) => page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [from, to]);
const go = async (page, h, ms = 1500) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(page, ms); };
// 1.e4 e5 2.Qh5 Nc6 3.Bc4, Black to move: 3...Nf6?? loses to Qxf7#
const FEN = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3';
const badge = (page, ms = 90000) => page.waitForSelector('#b .rvbadge', { timeout: ms }).then(() => page.evaluate(() => document.querySelector('#b .rvbadge').dataset.label), () => null);
const state = page => page.evaluate(() => ({ label: document.querySelector('#b .rvbadge')?.dataset.label || null, head: document.querySelector('#coach .rvhead b')?.textContent || '', coach: document.querySelector('#coach')?.innerText || '',
  arrow: !!document.querySelector('#b g.arrow.ar-good'), icons: document.querySelectorAll('#mv .lb').length, moves: document.querySelectorAll('#mv > button').length, vmoves: document.querySelectorAll('#mv .rvvar .rvm').length, cur: (() => { const c = document.querySelector('#mv .cur'); return c ? c.dataset.i || c.dataset.v.split(':')[1] : null; })(),
  graph: !!document.querySelector('#rv-graph:not([hidden]) svg polygon'), badgeIn: (() => { const b = document.querySelector('#b .rvbadge')?.getBoundingClientRect(), r = document.querySelector('#b')?.getBoundingClientRect(); return !!b && !!r && b.left >= r.left && b.right <= r.right + 1 && b.top >= r.top && b.bottom <= r.bottom; })() }));

// where the board and what he reads after every move are, at the top of the page; floor: what the bar at the bottom leaves in view
const spots = page => page.evaluate(() => { window.scrollTo(0, 0);
  const r = q => { const e = document.querySelector(q); if (!e || !e.getClientRects().length) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.bottom)]; };
  return { board: r('#b'), ev: r('#evrow'), mv: r('#mv'), line: r('#lines'), coach: r('#coach'), floor: Math.round(Math.min(innerHeight, document.querySelector('#aact').getBoundingClientRect().top)) }; });
const inView = (s, keys) => keys.every(k => s[k] && s[k][1] >= s.board[1] && s[k][3] <= s.floor);
const same = (...a) => a.every(x => JSON.stringify(x) === JSON.stringify(a[0]));

export async function analysis({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  const rows = [], fails = [], times = [];
  const check = (dev, name, ok, info = '') => { rows.push({ dev, check: name, ok: ok ? 'yes' : 'NO', info: String(info).slice(0, 110) }); if (!ok) fails.push(`${dev} ${name}: ${info}`); };
  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const dev = (phone ? 'phone' : 'computer') + (lang === 'he' ? '-he' : ''), sfx = phone ? 'phone' : 'computer', en = lang === 'en';
    const { page, close } = await launch({ phone, lang, baseURL: url, browser });
    const errs = errors(page);
    try {
      await openApp(page, 'today');
      if (backup) await loadBackup(page, backup);
      await go(page, 'analysis', 1500);
      if (phone) for (const width of [390, 360]) { // "Set up position" stays on one line in the bottom bar
        await page.setViewportSize({ width, height: 844 }); await sleep(page, 200);
        const b = await page.$eval('#apos', el => { const r = document.createRange(); r.selectNodeContents(el); return { lines: new Set([...r.getClientRects()].map(x => Math.round(x.top))).size, over: el.scrollWidth - el.clientWidth }; });
        check(dev, `"Set up position" is one line at ${width} px`, b.lines === 1 && b.over <= 0, JSON.stringify(b));
      }
      if (phone) await page.setViewportSize({ width: 390, height: 844 });
      await page.click('#apos'); await sleep(page, 300); await page.fill('#pfen', FEN); await page.click('#pset'); await sleep(page, 800);
      const info = await page.evaluate(async () => { const E = await import('./js/engine.js'); return { budget: E.budget('quick'), ...E.deviceInfo() }; });
      console.log(dev, 'engine', JSON.stringify(info));
      const at0 = phone ? await spots(page) : null;
      const t0 = Date.now();
      await mv(page, 'g8', 'f6');
      await sleep(page, 300); const at1 = phone ? await spots(page) : null; // (while the engine thinks)
      const l1 = await badge(page); times.push(Date.now() - t0);
      let st = await state(page);
      check(dev, 'a blunder is labelled Blunder: badge in the square, heading, green arrow, icon in the move list', l1 === 'blunder' && st.badgeIn && st.arrow && st.icons === 1 && (en ? /Nf6 is a blunder/.test(st.head) && /Best was/.test(st.coach) : /[֐-׿]/.test(st.head)), JSON.stringify(st).slice(0, 220));
      await sleep(page, 4000); st = await state(page); // (the threat line, if any, comes after its own search)
      check(dev, 'a move that allows mate in 1 says so, and no threat is shown beside it', (en ? /Nf6 allows checkmate: Qxf7#/.test(st.coach) && !/Threat|attack your king/.test(st.coach) : /מאפשר מט/.test(st.coach) && !/איום/.test(st.coach)), st.coach.replace(/\n/g, ' ').slice(0, 200));
      if (!phone || true) { await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `analysis-feedback-${sfx}${en ? '' : '-he'}`); }
      if (!en) { const t = await visibleEnglish(page, opponentNames()); check(dev, 'no English on the analysis board heading and move list', !t.some(x => /Nf6|blunder|Best was/i.test(x) && !/[֐-׿]/.test(x)), t.slice(0, 3).join(' | ')); }
      if (phone) { const s = await noHorizontalScroll(page); check(dev, 'no horizontal scroll', s.ok, `${s.scrollWidth}>${s.clientWidth}`); }
      // the best move: the engine's suggestion for White (Qxf7#)
      await page.waitForSelector('#lines [data-l="0"]', { timeout: 90000 });
      if (phone) { // evaluation, moves and the engine's line stay put under the board; the coach card comes after them
        const at2 = await spots(page);
        check(dev, 'after a long comment the evaluation, the moves and the engine line are in view, above the coach card', inView(at2, ['ev', 'mv', 'line']) && at2.ev[3] <= at2.mv[1] && at2.mv[3] <= at2.line[1] && at2.line[3] <= at2.coach[1], JSON.stringify(at2));
        check(dev, 'the board and the engine line do not move: before the move, while the engine thinks, after the comment', same(at0.board, at1.board, at2.board) && same(at0.line, at1.line, at2.line), JSON.stringify([at0.line, at1.line, at2.line, at0.board, at2.board]));
        const n = await page.$$eval('#lines [data-l]', a => a.length);
        await page.click('#lines [data-l="0"]'); await page.waitForSelector('#lines [data-l="1"]', { timeout: 90000 }).catch(() => {});
        const open = await page.evaluate(() => ({ lines: document.querySelectorAll('#lines [data-l]').length, moves: document.querySelectorAll('#mv > button').length }));
        check(dev, 'the engine line is one line; a tap on it opens the lines and plays nothing', n === 1 && open.lines > 1 && open.moves === 1, JSON.stringify([n, open]));
      }
      const more = await page.evaluate(() => document.querySelector('#morel')?.getBoundingClientRect().height || 0);
      check(dev, 'the show-more-lines button is at least 40 px high', more >= 39.5, String(more));
      if (phone) { await page.click('#morel'); await page.waitForSelector('#lines.one [data-l="0"]', { timeout: 90000 }); }
      const t1 = Date.now(); await clickLine(page);
      await page.waitForFunction(() => document.querySelector('#b .rvbadge')?.dataset.label !== 'blunder', null, { timeout: 90000 }); times.push(Date.now() - t1);
      st = await state(page);
      check(dev, 'playing the best move gives Best, with no arrow', st.label === 'best' && !st.arrow && st.moves === 2 && st.icons === 2 && (en ? /Qxf7# is best/.test(st.head) && /Checkmate\./.test(st.coach) : /[֐-׿]/.test(st.head) && !/Checkmate/.test(st.coach)), JSON.stringify(st).slice(0, 200));
      // back to the start and a different move: the line after it is replaced
      await page.click('#aprev'); await sleep(page, 400); await page.click('#aprev'); await sleep(page, 600);
      await mv(page, 'g7', 'g6'); const l3 = await badge(page); st = await state(page);
      check(dev, 'a different move after a take-back opens a variation (the first line stays) and gets its own label', st.moves === 2 && st.vmoves === 1 && !!l3 && l3 !== 'blunder' && (en ? /Nf6/.test(st.coach) === false : true), JSON.stringify(st).slice(0, 200));
      // a longer line: the graph from the 4th move on, a tap jumps
      for (let k = 0; k < 3; k++) { await page.waitForSelector('#lines [data-l="0"]', { timeout: 90000 }); await clickLine(page); await sleep(page, 700); }
      await badge(page); st = await state(page);
      check(dev, 'the graph shows from the 4th move on of the line he is on', st.moves === 2 && st.vmoves === 4 && st.graph, JSON.stringify(st).slice(0, 160));
      // (the panels above the engine lines made the page longer: bring the graph into the free band under the phone's sticky board before measuring it)
      await page.evaluate(() => { const r = document.querySelector('#rv-graph').getBoundingClientRect(); if (innerWidth < 700) window.scrollTo(0, Math.max(0, scrollY + r.top - 540)); else document.querySelector('#rv-graph').scrollIntoView({ block: 'center' }); }); await sleep(page, 400);
      const gb = await (await page.$('#rv-graph')).boundingBox();
      await page.mouse.click(gb.x + gb.width * 0.25, gb.y + 20); await sleep(page, 900); st = await state(page);
      check(dev, 'a tap on the graph jumps to that move', st.cur === '1', JSON.stringify(st).slice(0, 120));
      // from a review's "Analyze here", then play on
      if (phone) { // a phone on its side: the same order, in the column beside the board
        await page.setViewportSize({ width: 844, height: 390 }); await go(page, 'today', 500); await go(page, 'analysis', 800);
        await page.click('#apos'); await sleep(page, 300); await page.fill('#pfen', FEN); await page.click('#pset'); await sleep(page, 800);
        await mv(page, 'g8', 'f6'); await badge(page); await page.waitForSelector('#lines [data-l="0"]', { timeout: 90000 }); await sleep(page, 500);
        const at = await spots(page);
        check(dev, 'on a phone on its side the evaluation, the moves and the engine line are in view', inView(at, ['ev', 'mv', 'line']), JSON.stringify(at));
        await page.setViewportSize({ width: 390, height: 844 }); await go(page, 'today', 500); await go(page, 'analysis', 800);
      }
      if (backup && en) {
        const rid = await page.evaluate(() => window.__ct.S.games[0].rid);
        await go(page, 'game-' + rid + '-full', 2500); await page.click('#rv-start'); await sleep(page, 900); await tapMore(page, '#analyze'); await sleep(page, 1500);
        await page.waitForSelector('#lines [data-l="0"]', { timeout: 90000 }); await clickLine(page);
        const l4 = await badge(page); st = await state(page);
        check(dev, 'a move played from "Analyze here" is labelled (the whole game is in the list; only the moves up to it have a label, the rest of the game none)', !!l4 && st.moves > 20 && st.icons >= 1 && st.icons <= +st.cur, JSON.stringify(st).slice(0, 160));
        // a game's own moves keep the review's label here (one source): every Miss, Mistake and Blunder of one game, tapped in the list
        const pick = await page.evaluate(async () => {
          const R = await import('./js/review.js');
          for (const g of window.__ct.S.games) {
            if (!g.ev || g.startFen) continue;
            const L = R.labelGame(g), ks = L.map((x, p) => (p >= 14 && x && ['miss', 'mistake', 'blunder'].includes(x.label) ? [p + 1, x.label] : null)).filter(Boolean);
            if (ks.length >= 3 && ks.some(k => k[1] === 'miss')) return { rid: g.rid, ks: ks.slice(0, 6) };
          }
          return null;
        });
        await go(page, 'today', 700); await go(page, 'game-' + pick.rid + '-full', 2500);
        if (await page.$('#rv-start')) { await page.click('#rv-start'); await sleep(page, 900); } // (a game just stepped through opens on its moves)
        await tapMore(page, '#analyze'); await sleep(page, 1500);
        const seen = [];
        for (const [k] of pick.ks) { await page.click(`#mv button[data-i="${k}"]`); await sleep(page, 900); seen.push([k, await badge(page, 30000)]); }
        check(dev, "a game's own moves have the review's label on the analysis board", JSON.stringify(seen) === JSON.stringify(pick.ks), JSON.stringify([pick.ks, seen]));
      }
      check(dev, 'no console errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
    } catch (e) { check(dev, 'the run finished', false, String(e).slice(0, 200)); }
    await close();
  }
  // the engine already up (a warm engine answers at once) and the book (data/openings.json) still loading: the board shows its lines, not
  // "The engine could not start: Cannot read properties of null (reading 'name')" (2026-12-19, found at 3440 after a sweep of the screens)
  { const dev = 'computer-warm'; const { page, close } = await launch({ phone: false, lang: 'en', baseURL: url, browser }); const errs = errors(page);
    try {
      let hold = true; await page.route('**/data/openings.json', async r => { while (hold) await new Promise(ok => setTimeout(ok, 100)); await r.continue().catch(() => {}); });
      await openApp(page, 'today');
      await page.evaluate(async () => { const E = await import('./js/engine.js'); await E.start(); });
      await go(page, 'analysis', 200);
      await page.waitForFunction(() => /\S/.test(document.querySelector('#lines')?.textContent || ''), null, { timeout: 60000 }).catch(() => {});
      const t = await page.evaluate(() => document.querySelector('#lines')?.textContent || '');
      hold = false; await sleep(page, 1500);
      check(dev, 'the analysis board shows its lines while the book still loads', !/could not start/.test(t) && /\S/.test(t), t.slice(0, 100));
      check(dev, 'no console errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
    } catch (e) { check(dev, 'the run finished', false, String(e).slice(0, 200)); }
    await close(); }
  console.table(rows); console.log('seconds per label (first move, second move):', times.map(x => Math.round(x / 100) / 10).join(', '));
  if (fails.length) console.log('FAILED:\n' + fails.join('\n'));
  return fails.length;
}
