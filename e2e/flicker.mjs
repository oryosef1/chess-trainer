// No flicker on moves (Or, 2026-12-18: "each time I play a move the pieces flicker"). Every piece is a <use> into its set's sprite,
// inlined once per set (js/board.js ensureSprite), never an external file: on the analysis board, 4 moves are played while every
// animation frame is sampled; no frame may show a drawn piece with an empty box, and no sprite file is requested after the first.
// Then a set change and two sets on one page. Phone and computer, English.
import { launch, openApp, errors } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function flicker({ url, browser }) {
  let fails = 0;
  const check = (dev, name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${dev}: ${name}${ok || !extra ? '' : '  <= ' + String(extra).slice(0, 300)}`); if (!ok) fails++; };
  for (const phone of [true, false]) {
    const dev = phone ? 'phone' : 'computer';
    const { page, close } = await launch({ phone, lang: 'en', baseURL: url, browser });
    const errs = errors(page);
    const spriteReqs = [];
    page.on('request', r => { if (/lib\/cm-assets\/pieces\/[^/]+\.svg/.test(r.url())) spriteReqs.push(r.url()); });
    try {
      await openApp(page, 'analysis', { wait: 2500 });
      await page.waitForFunction(() => { const u = document.querySelector('#b svg.cm-chessboard .pieces use'); try { return u && u.getBBox().width > 0; } catch (e) { return false; } }, null, { timeout: 15000 });
      const hrefs = await page.evaluate(() => [...new Set([...document.querySelectorAll('#b svg.cm-chessboard .pieces use')].map(u => u.getAttribute('href').replace(/-[wb][kqrbnp]$/, '')))]);
      check(dev, 'pieces point into an inlined sprite (#ct-<set>-..), not a file', hrefs.length === 1 && /^#ct-[a-z0-9-]+$/.test(hrefs[0]), JSON.stringify(hrefs));
      const before = spriteReqs.length;
      // sample every frame while 4 moves are played: count frames where a piece element exists but draws nothing
      const r = await page.evaluate(async () => {
        const b = window.__tb; let frames = 0, blank = 0, worst = '';
        let on = true;
        const tick = () => {
          if (!on) return; frames++;
          for (const u of document.querySelectorAll('#b svg.cm-chessboard .pieces use')) {
            let w = 0; try { w = u.getBBox().width; } catch (e) { w = 0; }
            if (!(w > 0)) { blank++; worst = u.getAttribute('href'); break; }
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        const moves = ['e2e4', 'e7e5', 'g1f3', 'b8c6'];
        for (const m of moves) {
          const c = b.chess; const mv = c.move({ from: m.slice(0, 2), to: m.slice(2, 4) });
          if (!mv) break; c.undo();
          await b.set((() => { c.move({ from: m.slice(0, 2), to: m.slice(2, 4) }); const f = c.fen(); c.undo(); return f; })(), true);
          await new Promise(res => setTimeout(res, 350));
        }
        on = false;
        return { frames, blank, worst };
      });
      check(dev, `no frame with a blank piece while 4 moves are played (${r.frames} frames)`, r.frames > 20 && r.blank === 0, JSON.stringify(r));
      check(dev, 'no sprite file fetched for the moves', spriteReqs.length === before, JSON.stringify(spriteReqs.slice(before)));
      // two sets on one page keep their own pieces (prefixed ids)
      const two = await page.evaluate(async () => {
        const { Board } = await import('./js/board.js');
        const mk = id => { const d = document.createElement('div'); d.id = 'fl-' + id; d.style.cssText = 'position:fixed;top:10px;left:10px;width:120px;height:120px;z-index:999'; document.body.append(d); return new Board(d, { set: id }); };
        const a = mk('neon'), c = mk('pixel');
        await new Promise(res => setTimeout(res, 1500));
        const href = id => document.querySelector(`#fl-${id} svg .pieces use`)?.getAttribute('href') || '';
        const drawn = id => { try { return document.querySelector(`#fl-${id} svg .pieces use`).getBBox().width > 0; } catch (e) { return false; } };
        const out = { neon: href('neon'), pixel: href('pixel'), dn: drawn('neon'), dp: drawn('pixel') };
        a.destroy?.(); c.destroy?.(); document.getElementById('fl-neon')?.remove(); document.getElementById('fl-pixel')?.remove();
        return out;
      });
      check(dev, 'two sets on one page each draw their own pieces', two.neon.startsWith('#ct-neon-') && two.pixel.startsWith('#ct-pixel-') && two.dn && two.dp, JSON.stringify(two));
      check(dev, 'no page errors', errs.list.length === 0, [...errs.list].join(' | '));
    } catch (e) { check(dev, 'run finished', false, e.message.split('\n')[0]); }
    await close();
  }
  return fails;
}
