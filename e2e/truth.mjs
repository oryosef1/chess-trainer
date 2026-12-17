// What the app says is true on the board (2026-12-17 bug hunt "chess truth"): OP-2 the line page shows the position of the quiz, not another one.
// No backup needed: a fresh profile has every line locked, which is exactly the case that went wrong.
import { chromium } from 'playwright';
import { launch, openApp, errors } from './helpers.mjs';

export async function truth({ url, browser }) {
  const rows = [], fails = [];
  const check = (name, ok, info = '') => { rows.push({ check: name, ok: ok ? 'yes' : 'NO', info: String(info).slice(0, 120) }); if (!ok) fails.push(`${name}: ${info}`); };
  const { page, close } = await launch({ phone: true, lang: 'en', baseURL: url, browser });
  const errs = errors(page);
  try {
    await openApp(page, 'today');
    // OP-2: tap each "natural move that is wrong"; the board shows the position before the move the line plays there, with my side to move
    for (const [hash, label] of [['dragonline-ad-bc4-f3', 'Accelerated Dragon bc4-f3'], ['whiteline-w-ml-nxe5', 'White ml-nxe5'], ['grline-gd-london-d5', 'Grunfeld london-d5'], ['whiteline-w-sc-nf6-exd5', 'White sc-nf6-exd5']]) {
      await page.evaluate(h => { location.hash = h; }, hash); await page.waitForTimeout(1200);
      const n = await page.evaluate(() => document.querySelectorAll('[data-w]').length);
      check(`${label}: has wrong-move buttons`, n > 0, n);
      for (let i = 0; i < n; i++) {
        await page.evaluate(k => document.querySelectorAll('[data-w]')[k].click(), i); await page.waitForTimeout(700);
        const r = await page.evaluate(async () => {
          const { Chess } = await import('./lib/chess.js');
          const txt = document.querySelector('#wwhy')?.innerText || '', fen = window.__tb.fen(), c = new Chess(fen);
          const opt = document.querySelectorAll('[data-w]'); // the option's san is in the button text: "...h5", "Re1"
          return { txt, fen, turn: c.turn(), btn: [...opt].map(b => b.innerText.trim()) };
        });
        const san = r.btn[i].replace(/^\.+/, '').split(/[,\s]/)[0]; // "Re1, pinning the knight" -> Re1
        const legal = await page.evaluate(([f, s]) => import('./lib/chess.js').then(({ Chess }) => { try { return !!new Chess(f).move(s); } catch (e) { return false; } }), [r.fen, san]);
        check(`${label}: after tapping ${r.btn[i]} the board is the position before it (the move is playable there)`, legal, `${r.fen} :: ${r.txt.replace(/\s+/g, ' ').slice(0, 60)}`);
      }
    }
    check('no page errors', errs.list.length === 0, errs.list.join(' | '));
  } catch (e) { check('ran to the end', false, e.message.split('\n')[0]); }
  await close();
  console.table(rows); for (const f of fails) console.log('FAIL ' + f);
  return fails.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { serve } = await import('./serve.mjs');
  const s = await serve(); const browser = await chromium.launch();
  const n = await truth({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
