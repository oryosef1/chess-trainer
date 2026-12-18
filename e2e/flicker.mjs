// No flicker on moves (Or, 2026-12-18: "each time I play a move the pieces flicker"). Every piece is a <use> into its set's sprite,
// inlined once per set (js/board.js ensureSprite), never an external file: on the analysis board, 4 moves are played while every
// animation frame is sampled; no frame may show a drawn piece with an empty box, and no sprite file is requested after the first.
// The marks too (their sprites inlined once per file, ids "#ct-x-<file>-<slice>"): a piece tapped shows its move dots, 4 moves are played by
// taps with their last-move squares and an arrow each, every frame sampled; no marker <use> may have an empty box, and no sprite file
// (cm-assets/extensions/**.svg or pieces/*.svg) is requested after the first load. Then two sets on one page. Phone and computer, English, under both piece shapes (classic: <set>-classic.svg, studio: <set>.svg).
import { launch, openApp, errors } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function flicker({ url, browser }) {
  let fails = 0;
  const check = (dev, name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${dev}: ${name}${ok || !extra ? '' : '  <= ' + String(extra).slice(0, 300)}`); if (!ok) fails++; };
  for (const [shape, phone] of [['classic', true], ['classic', false], ['studio', true], ['studio', false]]) {
    const dev = (phone ? 'phone' : 'computer') + '-' + shape;
    const { page, close } = await launch({ phone, lang: 'en', baseURL: url, browser, shape });
    const errs = errors(page);
    const spriteReqs = [], markReqs = [];
    page.on('request', r => { if (/lib\/cm-assets\/pieces\/[^/]+\.svg/.test(r.url())) spriteReqs.push(r.url()); else if (/lib\/cm-assets\/extensions\/.+\.svg/.test(r.url())) markReqs.push(r.url()); });
    try {
      await openApp(page, 'analysis', { wait: 2500 });
      await page.waitForFunction(() => { const u = document.querySelector('#b svg.cm-chessboard .pieces use'); try { return u && u.getBBox().width > 0; } catch (e) { return false; } }, null, { timeout: 15000 });
      const hrefs = await page.evaluate(() => [...new Set([...document.querySelectorAll('#b svg.cm-chessboard .pieces use')].map(u => u.getAttribute('href').replace(/-[wb][kqrbnp]$/, '')))]);
      check(dev, 'pieces point into an inlined sprite (#ct-<set>-..), not a file', hrefs.length === 1 && (shape === 'classic' ? /^#ct-[a-z0-9]+-classic$/ : /^#ct-[a-z0-9]+$/).test(hrefs[0]), JSON.stringify(hrefs));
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
      // the marks: dots on a tapped piece, the last move's squares and an arrow on each of 4 moves played by taps
      await page.waitForFunction(() => { const w = [...document.querySelectorAll('[id^="ct-x-"][id$="-sprite"]')]; return w.length >= 2 && w.every(x => x.querySelector('svg')); }, null, { timeout: 15000 });
      const m0 = { pieces: spriteReqs.length, marks: markReqs.length };
      // (a board of its own over the page, so nothing of the analysis screen answers the moves)
      await page.evaluate(async () => { const { Board } = await import('./js/board.js'); const d = document.createElement('div'); d.id = 'fl-mk';
        d.style.cssText = 'position:fixed;top:70px;left:20px;width:320px;height:320px;z-index:9999'; document.body.append(d);
        window.__flb = new Board(d, {}); await new Promise(r => setTimeout(r, 800)); window.__flb.enable('w'); });
      await page.evaluate(() => { const W = window.__mk = { frames: 0, blank: 0, worst: '', on: true, uses: 0 };
        const tick = () => { if (!W.on) return; W.frames++;
          for (const u of document.querySelectorAll('#fl-mk svg.cm-chessboard use.marker')) { W.uses++; let w = 0; try { w = u.getBBox().width; } catch (e) { w = 0; } if (!(w > 0)) { W.blank++; W.worst = u.getAttribute('href'); break; } }
          requestAnimationFrame(tick); };
        requestAnimationFrame(tick); });
      const sqAt = sq => page.evaluate(q => { const r = document.querySelector(`#fl-mk rect[data-square="${q}"]`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sq);
      const tapAt = async sq => { const p = await sqAt(sq); if (phone) await page.touchscreen.tap(p.x, p.y); else await page.mouse.click(p.x, p.y); };
      const seen = [];
      for (const [k, m] of ['e2e4', 'e7e5', 'g1f3', 'b8c6'].entries()) {
        await page.evaluate(c => window.__flb.enable(c), k % 2 ? 'b' : 'w');
        await tapAt(m.slice(0, 2)); await sleep(350);
        const dots = await page.evaluate(() => document.querySelectorAll('#fl-mk svg.cm-chessboard use.marker.mk-dot').length);
        await tapAt(m.slice(2, 4)); await sleep(500);
        const st = await page.evaluate(nx => { const b = window.__flb; b.clearArrows(); b.arrow(nx, 'good');
          const q = s => [...document.querySelectorAll(s)];
          return { fen: b.fen().split(' ')[0], last: q('#fl-mk svg.cm-chessboard use.marker.mk-last').length, arrows: q('#fl-mk svg.cm-chessboard g.arrow').length,
            hrefs: [...new Set([...q('#fl-mk svg.cm-chessboard use.marker'), ...q('#fl-mk svg.cm-chessboard g.arrow .arrow-head use')].map(u => u.getAttribute('href').replace(/(marker|arrow)\w+$/, '')))] }; }, ['e7e5', 'g1f3', 'b8c6', 'f1b5'][k]);
        seen.push({ m, dots, ...st }); await sleep(400);
      }
      const mk = await page.evaluate(() => { const W = window.__mk; W.on = false; window.__flb.destroy?.(); document.getElementById('fl-mk')?.remove(); return { frames: W.frames, uses: W.uses, blank: W.blank, worst: W.worst }; });
      check(dev, 'a tapped piece shows its move dots, each tap move draws its last-move squares, and an arrow is drawn', seen.every(x => x.dots >= 1 && x.last === 2 && x.arrows === 1) && seen[3].fen === 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R', JSON.stringify(seen.map(({ hrefs, ...x }) => x)));
      check(dev, 'the marks and arrowheads point into inlined sprites (#ct-x-<file>-..), not a file', seen.every(x => x.hrefs.length >= 2 && x.hrefs.every(h => /^#ct-x-(marks|heads)[a-z-]*-$/.test(h))), JSON.stringify(seen.map(x => x.hrefs)));
      check(dev, `no frame with a blank marker while 4 moves are tapped (${mk.frames} frames, ${mk.uses} marker draws)`, mk.frames > 20 && mk.uses > 0 && mk.blank === 0, JSON.stringify(mk));
      check(dev, 'no sprite file (cm-assets/extensions/**.svg, pieces/*.svg) fetched after the first load', markReqs.length === m0.marks && spriteReqs.length === m0.pieces, JSON.stringify({ marks: markReqs.slice(m0.marks), pieces: spriteReqs.slice(m0.pieces) }));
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
      check(dev, 'two sets on one page each draw their own pieces', two.neon.startsWith('#ct-neon-' + (shape === 'classic' ? 'classic-' : '')) && two.pixel.startsWith('#ct-pixel-' + (shape === 'classic' ? 'classic-' : '')) && two.dn && two.dp, JSON.stringify(two));
      check(dev, 'no page errors', errs.list.length === 0, [...errs.list].join(' | '));
    } catch (e) { check(dev, 'run finished', false, e.message.split('\n')[0]); }
    await close();
  }
  return fails;
}
