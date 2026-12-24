// Fixes of the games hunt (G1-G10): the Games list shows each game once; Play on from the review; coach repetition and the Blunder check;
// the analysis board's move numbers and "Show the better move"; the plan after Keep my move. Needs CT_BACKUP for G1 and G2.
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { launch, openApp, loadBackup, errors, barClick } from './helpers.mjs';

const sleep = (page, ms) => page.waitForTimeout(ms);
const go = async (page, h, ms = 1500) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(page, ms); };
const mv = (page, from, to) => page.evaluate(([f, t]) => window.__tb.handle({ type: 'validateMoveInput', squareFrom: f, squareTo: t }), [from, to]);

export async function gfix({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  const rows = [], fails = [];
  const check = (name, ok, info = '') => { rows.push({ check: name, ok: ok ? 'yes' : 'NO', info: String(info).slice(0, 110) }); if (!ok) fails.push(`${name}: ${info}`); };
  const only = process.env.CT_G ? process.env.CT_G.split(',') : null; const on = k => !only || only.includes(k);
  const { page, close } = await launch({ phone: false, lang: 'en', baseURL: url, browser });
  const errs = errors(page);
  try {
    await openApp(page, 'today');
    if (backup) await loadBackup(page, backup);
    if (backup && on('G1')) {
      const r = await page.evaluate(() => { const { S } = window.__ct; const k = g => g.opp + '|' + g.san.join(' '); return { total: S.games.length, unique: new Set(S.games.map(k)).size }; });
      check('G1 every game once in the list', r.total === r.unique && r.total > 200, JSON.stringify(r));
      await go(page, 'games', 1200);
      const n = await page.evaluate(() => [...document.querySelectorAll('#view a.item')].length);
      // (the seed names no opponent, so a game is told by its moves and its time, not by who it was against)
      const twice = await page.evaluate(() => { const g = window.__ct.S.games; return g.filter((a, i) => g.slice(i + 1).some(b => a.color === b.color && Math.abs(a.end - b.end) < 3600 && a.san.join(' ') === b.san.join(' '))).length; });
      check('G1 no game shows twice on the Games screen', twice === 0 && n > 0, `twice ${twice}, rows ${n}`);
    }
    if (backup && on('G2')) {
      const rid = await page.evaluate(() => window.__ct.S.games[0].rid);
      await go(page, 'game-' + rid + '-20', 3000);
      await barClick(page, '#playhere');
      await page.waitForFunction(() => document.body.dataset.poReady === '1', null, { timeout: 90000 });
      const fen = () => page.evaluate(() => window.__tb.fen());
      const f0 = await fen();
      await page.keyboard.press('End'); await sleep(page, 1200);
      check('G2 End leaves the played-on game alone', (await fen()) === f0 && await page.evaluate(() => window.__tb.inputOn), await fen());
      await page.keyboard.press('Home'); await sleep(page, 1200);
      check('G2 Home leaves the played-on game alone', (await fen()) === f0 && await page.evaluate(() => window.__tb.inputOn));
      const bb = await (await page.$('#b')).boundingBox();
      await page.evaluate(([x, y]) => { const b = document.querySelector('#b'); const ev = (t, cx) => b.dispatchEvent(new PointerEvent(t, { clientX: cx, clientY: y, bubbles: true })); ev('pointerdown', x + 200); ev('pointerup', x + 20); }, [bb.x, bb.y + 50]);
      await sleep(page, 1200);
      check('G2 a swipe on the board leaves the played-on game alone', (await fen()) === f0 && await page.evaluate(() => window.__tb.inputOn));
    }
    if (on('G4')) {
      await go(page, 'play', 1500);
      await page.evaluate(() => { const cl = (g, v) => document.querySelector(`.chips[data-g="${g}"] [data-v="${v}"]`).click(); cl('color', 'w'); cl('mode', 'exam'); cl('routine', 'on'); cl('clock', 'off'); document.querySelector('#go').click(); });
      await sleep(page, 600);
      await page.evaluate(() => { window.__msgs = []; const o = new MutationObserver(() => { const t = document.getElementById('msg')?.textContent || ''; if (t && window.__msgs[window.__msgs.length - 1] !== t) window.__msgs.push(t); }); o.observe(document.querySelector('#view'), { subtree: true, childList: true, characterData: true }); });
      // play quiet moves (answering his threat questions) until the Blunder check asks; then tap Safe
      const idle = () => page.waitForFunction(() => window.__tb.inputOn || document.querySelector('#nothing, #safe, #keepit, #cont'), null, { timeout: 120000 });
      const quiet = fen => page.evaluate(async f => { const { Chess } = await import('./lib/chess.js'); const c = new Chess(f); const ms = c.moves({ verbose: true }).filter(m => !m.captured && m.piece === 'p' && ['a', 'h', 'b', 'g'].includes(m.from[0])); const m = ms[0] || c.moves({ verbose: true })[0]; return m.from + m.to; }, fen);
      let asked = false;
      for (let k = 0; k < 8 && !asked; k++) {
        await idle();
        if (await page.$('#nothing')) { await page.click('#nothing'); await sleep(page, 600); await page.click('#cont'); await idle(); }
        if (await page.$('#keepit')) { await page.click('#keepit'); await idle(); }
        const u = await quiet(await page.evaluate(() => window.__tb.fen()));
        await mv(page, u.slice(0, 2), u.slice(2, 4)); await sleep(page, 700);
        if (await page.$('#safe')) { asked = true; await page.click('#safe'); }
      }
      if (!asked) throw new Error('the Blunder check never asked');
      await page.waitForFunction(() => !document.querySelector('#safe') && window.__tb.inputOn, null, { timeout: 120000 }).catch(() => {});
      await sleep(page, 300);
      const msgs = await page.evaluate(() => window.__msgs), now = await page.evaluate(() => document.querySelector('#msg')?.textContent);
      check('G4 the Safe verdict shows ("Right: nothing of yours hangs.")', msgs.some(m => /^Right: nothing of yours hangs\.$/.test(m)) && /nothing of yours hangs/.test(now), JSON.stringify(msgs.slice(-3)));
    }
    if (on('G8')) {
      // 3...Nf6 is the 3rd move of the game's FEN below (Black to move, move 3): the list numbers from there
      await go(page, 'analysis', 1500);
      await page.click('#apos'); await sleep(page, 300);
      await page.fill('#pfen', 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3'); await page.click('#pset'); await sleep(page, 800);
      await mv(page, 'g8', 'f6'); await sleep(page, 400); await mv(page, 'h5', 'f7'); await sleep(page, 400);
      const t = await page.evaluate(() => document.querySelector('#mv').innerText.replace(/\s+/g, ' ').trim());
      check('G8 the analysis move list starts at the position\'s move number', /^3\.\.\. Nf6/.test(t) && /4\. Qxf7/.test(t), t);
    }
    if (on('G9')) {
      await go(page, 'analysis', 2500);
      await page.click('#apos'); await sleep(page, 300); await page.click('#pstart'); await page.click('#pset'); await sleep(page, 800);
      await page.waitForSelector('#lines [data-l="0"]', { timeout: 90000 });
      await mv(page, 'g1', 'h3');
      await page.waitForSelector('#b .rvbadge', { timeout: 90000 }); await sleep(page, 1500);
      await mv(page, 'f7', 'f6');
      await page.waitForFunction(() => document.querySelector('#coach [data-best]'), null, { timeout: 90000 }).catch(() => {});
      await sleep(page, 1500);
      const before = await page.evaluate(() => document.querySelector('#coach .rvhead b')?.textContent);
      await page.evaluate(() => document.querySelector('#coach [data-best]')?.click()); await sleep(page, 3000);
      const st = await page.evaluate(() => ({ arrows: document.querySelectorAll('#b g.arrow').length, head: document.querySelector('#coach .rvhead b')?.textContent, badge: !!document.querySelector('#b .rvbadge') }));
      check('G9 Show the better move: one arrow, no old badge, the coach still on his move', st.arrows === 1 && st.head === before && /f6/.test(before) && !st.badge, JSON.stringify({ before, ...st }));
    }
    if (on('G10')) {
      await go(page, 'play', 1500);
      await page.evaluate(() => { const cl = (g, v) => document.querySelector(`.chips[data-g="${g}"] [data-v="${v}"]`).click(); cl('color', 'b'); cl('mode', 'coached'); cl('routine', 'off'); cl('clock', 'off'); document.querySelector('#go').click(); });
      await sleep(page, 600);
      await page.waitForFunction(() => window.__tb && window.__tb.inputOn, null, { timeout: 120000 });
      const first = await page.evaluate(() => document.querySelector('#pmoves')?.textContent);
      await mv(page, 'h7', 'h6'); // not in any line of his repertoire
      await page.waitForSelector('#keepit', { timeout: 120000 }); await page.click('#keepit');
      await page.waitForFunction(() => window.__tb.inputOn, null, { timeout: 120000 }); await sleep(page, 500);
      const exp = await page.evaluate(() => document.querySelector('#exp')?.innerText || '');
      check('G10 after Keep my move off the book, no plan of the line he did not play', !/Out of the book/.test(exp), first + ' | ' + exp.slice(0, 80));
    }
  } catch (e) { check('crash', false, e.message.split('\n')[0]); }
  if (errs.list.length) check('no page errors', false, errs.list[0]);
  await close();
  console.table(rows); for (const f of fails) console.log('FAIL ' + f);
  return fails.length;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await gfix({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
