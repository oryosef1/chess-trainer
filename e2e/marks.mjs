// Board marks (docs/specs/2026-12-17-looks.md, "Board marks"): every set draws its own marks, from its own tokens.
//  - for Neon, Lava, Game Boy, Chalkboard, Bauhaus and Club Night (the look's own), on the analysis board: the last move, check, a selected piece with
//    its move dot and capture ring, a good and a bad arrow and a right-click circle. The computed colours in the DOM are the set's tokens
//    ([data-marks=<id>] in the CSS), not the Classic palette; the pixel sets draw from the pixel sprites and take a pixelated drag ghost
//  - "Match the app to the set" off keeps the set's board marks (they belong to the board, not to the app's colours)
//  - the promotion dialog takes the set's panel; no console errors
//  Shots (e2e/shots): marks-<id>-phone for those six, marks-grid-computer (all 23 sets, the same position, every mark).
//   node e2e/marks.mjs        (CT_ONLY=phone,grid narrows the runs)
import { chromium } from 'playwright';
import { serve } from './serve.mjs';
import { launch, openApp, errors, shot } from './helpers.mjs';
import { tokensFor, SETS } from '../tools/markcheck.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const rgb = hex => `rgb(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
// black in check by the bishop that just came to b5; the knight on a7 can block on c6 (a dot) or take on b5 (a ring)
const FEN = 'r1bqkbnr/npp2ppp/3p4/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 1 4';
const PHONE = ['neon', 'lava', 'gameboy', 'chalk', 'bauhaus', 'club'];
const PERF_SETS = ['neon', 'lava', 'ice'];
// in the page: put the open position on the app's board, then 9 times: reset the input, tap the queen on d4 (mousedown on its square, mouseup), wait two frames
const TAP = async () => {
  const b = window.__tb, two = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  await b.set('1k6/6p1/8/8/p2Q4/8/8/7K w - - 0 1', false); b.enable(null); await two();
  const t = []; let dots = 0, caps = 0;
  for (let i = 0; i < 9; i++) {
    b.disable(); b.enable(null); await two(); await new Promise(r => setTimeout(r, 60));
    const sq = b.el.querySelector('rect[data-square="d4"]'), r = sq.getBoundingClientRect(), o = { bubbles: true, cancelable: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, button: 0 };
    performance.mark('mk-tap'); const t0 = performance.now();
    sq.dispatchEvent(new MouseEvent('mousedown', o)); window.dispatchEvent(new MouseEvent('mouseup', o));
    await two(); performance.mark('mk-drawn'); performance.measure('mk-redraw', 'mk-tap', 'mk-drawn');
    t.push(performance.now() - t0);
    dots = b.el.querySelectorAll('.marker.mk-dot').length; caps = b.el.querySelectorAll('.marker.mk-cap').length;
  }
  b.disable();
  t.sort((x, y) => x - y);
  return { ms: t[4], all: t.map(x => Math.round(x)), dots, caps };
};
const CLASSIC = tokensFor('[data-marks=classic]');
const OLD = ['#f6f669', '#000000', '#e5383b', '#15803d', '#dc2626', '#5aa2ff', '#3b82f6', '#f59e0b', '#2563eb'].map(rgb); // the one palette every set used before

// draw every mark on a Board (window.__tb or one given): last move, check (from the position), the knight on a7 selected, arrows, a right-click circle
const DRAW = async ({ sel, all }) => {
  const b = sel ? window.__mkBoards[sel] : window.__tb;
  await b.set('r1bqkbnr/npp2ppp/3p4/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 1 4', false);
  b.lastMove('f1b5');
  b.handle({ type: 'moveInputStarted', squareFrom: 'a7' });
  b.arrow('c7c6', 'good'); b.arrow('f3e5', 'bad');
  if (all) { b.arrow('d1e2', 'warning'); b.arrow('b1c3', 'info'); b.mark('h7', 'hint'); b.mark('d6', 'zone'); }
  return true;
};
// the colours the board shows, read from the DOM
const READ = sel => {
  const root = sel ? document.querySelector(sel) : window.__tb.el, svg = root.querySelector('svg.cm-chessboard'), cs = e => e ? getComputedStyle(e) : null;
  const one = q => svg.querySelector(q), f = q => (cs(one(q)) || {}).fill || '', s = q => (cs(one(q)) || {}).stroke || '';
  const href = q => (one(q) && one(q).getAttribute('href')) || '';
  return { marks: root.dataset.marks, from: f('.marker.mk-from'), to: f('.marker.mk-to'), check: f('.marker.mk-check'), sel: f('.marker.mk-sel'), dot: f('.marker.mk-dot'), cap: f('.marker.mk-cap'),
    halo: s('.marker.mk-dot'), good: s('g.arrow.ar-good .arrow-line'), goodHead: (cs(one('g.arrow.ar-good .arrow-head')) || {}).fill || '', bad: s('g.arrow.ar-bad .arrow-line'),
    rc: f('.marker.marker-circle-success'), rcN: svg.querySelectorAll('.marker.marker-circle-success').length, n: { dots: svg.querySelectorAll('.marker.mk-dot').length, caps: svg.querySelectorAll('.marker.mk-cap').length, last: svg.querySelectorAll('.marker.mk-last').length, check: svg.querySelectorAll('.marker.mk-check').length },
    dotHref: href('.marker.mk-dot'), headHref: href('g.arrow .arrow-head use'), ghostIr: document.body.style.getPropertyValue('--mk-ghost-ir'), arrowOp: (cs(one('g.arrow.ar-good')) || {}).opacity };
};

export async function marks({ url, browser }) {
  let fails = 0;
  const check = (dev, name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${dev}: ${name}${ok || !extra ? '' : '  <= ' + String(extra).slice(0, name === 'run finished' ? 900 : 300)}`); if (!ok) fails++; };
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null;
  const SET = Object.fromEntries(SETS().map(s => [s.id, s]));

  // ---- the six sets on a phone, on the analysis board
  if (!only || only.includes('phone')) {
    const dev = 'phone';
    const { page, close } = await launch({ phone: true, baseURL: url, browser, look: 'club' });
    const errs = errors(page);
    const pick = async id => { await page.evaluate(() => { location.hash = 'settings-board'; }); await sleep(1300); await page.click(`#setcard [data-set="${id}"]`); await sleep(500); };
    try {
      await openApp(page, 'settings-board', { wait: 1500 });
      for (const id of PHONE) {
        const T = tokensFor(`[data-marks=${id}]`), name = SET[id].name;
        await pick(id === 'club' ? 'look' : id);
        await page.evaluate(() => { location.hash = 'analysis'; }); await sleep(2200);
        await page.evaluate(DRAW, {}); await sleep(300);
        // a right-click on e5 draws your own circle (the annotator's plain colour)
        const box = await (await page.$('#b svg.cm-chessboard')).boundingBox(), sq = box.width / 8;
        await page.mouse.move(box.x + 4.5 * sq, box.y + 3.5 * sq); await page.mouse.down({ button: 'right' }); await page.mouse.up({ button: 'right' }); await sleep(250);
        const r = await page.evaluate(READ, null);
        check(dev, `${name}: the board carries its set's marks (data-marks=${id})`, r.marks === id, r.marks);
        check(dev, `${name}: every mark is drawn (2 last-move squares, check, a dot, a ring, 2 arrows, a right-click circle)`, r.n.last === 2 && r.n.check === 1 && r.n.dots >= 1 && r.n.caps === 1 && r.rcN === 1 && !!r.good && !!r.bad, JSON.stringify({ ...r.n, rc: r.rcN }));
        const want = { from: T['mk-from'], to: T['mk-to'], check: T['mk-check'], sel: T['mk-sel'], dot: T['mk-dot'], cap: T['mk-cap'], good: T['ar-good'], goodHead: T['ar-good'], bad: T['ar-bad'], rc: T['rc-ok'] };
        const off = Object.entries(want).filter(([k, v]) => r[k] !== rgb(v));
        check(dev, `${name}: last move, check, selection, dot, ring, both arrows and the right-click circle are the set's own colours`, off.length === 0, off.map(([k, v]) => `${k} ${r[k]} != ${v}`).join(' | '));
        const KEY = { from: 'mk-from', good: 'ar-good', bad: 'ar-bad', dot: 'mk-dot', check: 'mk-check', cap: 'mk-cap' };
        const clash = Object.keys(KEY).filter(k => r[k] === rgb(CLASSIC[KEY[k]]) || OLD.includes(r[k]));
        check(dev, `${name}: none of them is the Classic or the old one-for-all palette`, clash.length === 0, clash.map(k => `${k} ${r[k]}`).join(' | '));
        if (+T['mk-halo-w'] > 0) check(dev, `${name}: the dots take the set's outline (${T['mk-halo']})`, r.halo === rgb(T['mk-halo']), r.halo);
        // the sprites are inlined once per file (js/board.js markPrefix): the href's prefix names the file, "#ct-x-marks-px-markerDot"
        const shape = T['mk-shape'], sprite = { pixel: ['#ct-x-marks-px-', '#ct-x-heads-px-'], round: ['#ct-x-marks-', '#ct-x-heads-'], brush: ['#ct-x-marks-', '#ct-x-heads-brush-'] }[shape];
        check(dev, `${name}: ${shape} shapes (dot and arrowhead sprites)`, r.dotHref === sprite[0] + 'markerDot' && r.headHref === sprite[1] + 'arrowDefault', `${r.dotHref} ${r.headHref}`);
        check(dev, `${name}: the drag ghost is ${SET[id].pixel ? 'pixelated' : 'smooth'}`, r.ghostIr === (SET[id].pixel ? 'pixelated' : 'auto'), r.ghostIr);
        check(dev, `${name}: the arrows at the set's opacity (${T['ar-op']})`, Math.abs(+r.arrowOp - +T['ar-op']) < 0.01, r.arrowOp);
        await page.evaluate(() => window.scrollTo(0, 0)); await sleep(150);
        await shot(page, `marks-${id}-phone`);
        if (id === 'neon') {
          // the promotion dialog: the set's panel
          const pr = await page.evaluate(async () => { const b = window.__tb; b.clearSelection(); b.cb.showPromotionDialog('e8', 'w', () => {}); await new Promise(r => setTimeout(r, 400)); const d = b.el.querySelector('rect.promotion-dialog'); return d ? getComputedStyle(d).fill : ''; });
          check(dev, `${name}: the promotion dialog is the set's panel (${T['mk-promo']})`, pr === rgb(T['mk-promo']), pr);
          // a theme change the app does not route through restyleBoards (the system's dark mode, the look attribute): the arrows are drawn again
          const redrawn = async fn => { await page.evaluate(() => { for (const g of document.querySelectorAll('#b g.arrow')) g.__old = 1; }); await fn(); await sleep(400); return page.evaluate(() => { const g = [...document.querySelectorAll('#b g.arrow')]; return g.length > 0 && g.every(x => !x.__old); }); };
          check(dev, 'the system turning dark redraws the arrows (their tokens re-read)', await redrawn(() => page.emulateMedia({ colorScheme: 'dark' })), '');
          const look0 = await page.evaluate(() => document.documentElement.dataset.look);
          check(dev, 'a change of look redraws them too', await redrawn(() => page.evaluate(() => { const h = document.documentElement; h.dataset.look = h.dataset.look === 'club' ? 'study' : 'club'; })), '');
          await page.evaluate(l => { document.documentElement.dataset.look = l; }, look0);
          await page.emulateMedia({ colorScheme: 'light' });
          // "Match the app to the set" off: the app takes the look's colours, the board keeps Neon's marks
          await page.evaluate(() => { location.hash = 'settings-board'; }); await sleep(1300);
          await page.click('[data-sw="setSkin"]'); await sleep(500);
          await page.evaluate(() => { location.hash = 'analysis'; }); await sleep(2200);
          await page.evaluate(DRAW, {}); await sleep(300);
          const o = await page.evaluate(READ, null), sk = await page.evaluate(() => document.documentElement.dataset.skin || '');
          check(dev, 'Neon with "Match the app to the set" off: no skin, the board still draws Neon\'s marks', !sk && o.marks === 'neon' && o.from === rgb(T['mk-from']) && o.good === rgb(T['ar-good']) && o.dot === rgb(T['mk-dot']), JSON.stringify({ sk, marks: o.marks, from: o.from, good: o.good, dot: o.dot }));
          await page.evaluate(() => { location.hash = 'settings-board'; }); await sleep(1300);
          await page.click('[data-sw="setSkin"]'); await sleep(400);
        }
      }
    } catch (e) { check(dev, 'run finished', false, String(e.message || e).replace(/\x1b\[\d+m/g, '').slice(0, 900)); await shot(page, 'marks-fail-phone').catch(() => {}); }
    check(dev, 'no console errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
    await close();
  }

  // ---- all 23 sets side by side on a computer: the same position, every mark
  if (!only || only.includes('grid')) {
    const dev = 'grid';
    const { page, ctx, close } = await launch({ phone: false, baseURL: url, browser, look: 'club' });
    await page.setViewportSize({ width: 1440, height: 1060 });
    const errs = errors(page);
    try {
      await openApp(page, 'today', { wait: 1200 });
      const ids = SETS().map(s => s.id);
      await page.evaluate(async list => {
        const { Board, setsReady } = await import('./js/board.js'); await setsReady;
        const wrap = document.createElement('div'); wrap.id = 'mkgrid';
        wrap.style.cssText = 'position:fixed;inset:0;z-index:999;background:var(--bg);display:grid;grid-template-columns:repeat(6,220px);gap:14px 18px;padding:16px 24px;align-content:start;justify-content:center;overflow:hidden';
        window.__mkBoards = {};
        for (const id of list) {
          const cell = document.createElement('figure'); cell.style.cssText = 'margin:0;display:flex;flex-direction:column;gap:4px';
          const d = document.createElement('div'); d.id = 'mk-' + id; d.style.cssText = 'width:220px;height:220px;position:relative';
          const cap = document.createElement('figcaption'); cap.textContent = id; cap.style.cssText = 'font:600 13px/1.2 var(--f-body);color:var(--ink);text-align:center';
          cell.append(d, cap); wrap.append(cell);
        }
        document.body.append(wrap);
        for (const id of list) window.__mkBoards[id] = new Board(document.getElementById('mk-' + id), { fen: '4k3/8/8/8/8/8/8/4K3 w - - 0 1', set: id, coords: false });
        return true;
      }, ids);
      await sleep(800);
      for (const id of ids) await page.evaluate(DRAW, { sel: id, all: true });
      // the right-click circles, as the annotator draws them (its plain, Shift, Alt and Shift+Alt kinds on four squares)
      await page.evaluate(async () => {
        const { MARKER_TYPE } = await import('./lib/cm-chessboard-src/extensions/right-click-annotator/RightClickAnnotator.js');
        for (const b of Object.values(window.__mkBoards)) { b.cb.addMarker(MARKER_TYPE.success, 'e5'); b.cb.addMarker(MARKER_TYPE.danger, 'h5'); b.cb.addMarker(MARKER_TYPE.info, 'g4'); b.cb.addMarker(MARKER_TYPE.warning, 'a4'); }
      });
      await page.waitForFunction(() => [...document.querySelectorAll('#mkgrid svg.cm-chessboard .pieces use')].every(u => { try { return u.getBBox().width > 0; } catch (e) { return false; } }), null, { timeout: 20000 }).catch(() => {});
      await sleep(500);
      const all = await page.evaluate(list => list.map(id => ({ id, ...(() => { const root = document.getElementById('mk-' + id), svg = root.querySelector('svg'), f = q => { const e = svg.querySelector(q); return e ? getComputedStyle(e).fill : ''; };
        return { marks: root.dataset.marks, from: f('.marker.mk-from'), good: (() => { const e = svg.querySelector('g.arrow.ar-good .arrow-line'); return e ? getComputedStyle(e).stroke : ''; })(), rc: f('.marker.marker-circle-danger') }; })() })), ids);
      const wrong = all.filter(r => { const T = tokensFor(`[data-marks=${r.id}]`); return r.marks !== r.id || r.from !== rgb(T['mk-from']) || r.good !== rgb(T['ar-good']) || r.rc !== rgb(T['rc-bad']); });
      check(dev, 'all 23 sets draw their own last move, good arrow and right-click circle', wrong.length === 0 && all.length === 23, JSON.stringify(wrong.slice(0, 3)));
      const kinds = new Set(all.map(r => r.good)).size;
      check(dev, 'the sets do not share one palette (at least 15 different good-arrow colours)', kinds >= 15, kinds);
      await shot(page, 'marks-grid-computer');
      // a board that is not laid out yet (0 wide, like a hidden panel) takes an arrow without NaN sizes; it gets its outline once shown
      const hidden = await page.evaluate(async () => {
        const { Board } = await import('./js/board.js'); const d = document.createElement('div'); d.style.cssText = 'display:none;width:200px;height:200px'; document.body.append(d);
        const b = new Board(d, { fen: '4k3/8/8/8/8/8/8/4K3 w - - 0 1', set: 'marble' }); b.arrow('e1e2', 'good');
        d.style.display = 'block'; await new Promise(r => setTimeout(r, 400)); window.dispatchEvent(new Event('resize')); await new Promise(r => setTimeout(r, 400));
        const out = { halo: d.querySelectorAll('g.arrow .arrow-halo').length, nan: [...d.querySelectorAll('marker')].some(m => /NaN/.test(m.getAttribute('markerWidth'))) };
        b.destroy(); d.remove(); return out;
      });
      check(dev, 'an arrow on a board not laid out yet: no NaN, its outline drawn once it is shown', !hidden.nan && hidden.halo === 1, JSON.stringify(hidden));
    } catch (e) { check(dev, 'run finished', false, String(e.message || e).replace(/\x1b\[\d+m/g, '').slice(0, 900)); await shot(page, 'marks-fail-grid').catch(() => {}); }
    check(dev, 'no console errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
    await close();
  }

  // ---- Or 2026-12-18 ("the arrows overlap the pieces, they should be transparent, all the signals on the board"): every overlay is see-through
  //  - computed opacity of every arrow kind (and the right-click ones) <= 0.75 in all 23 sets and the look's own, grid board
  //  - square highlights (last move, selection, hint, zone, check, right-click circles) are drawn below the pieces' layer, or at alpha <= 0.6
  //  - dots and rings are translucent (<= 0.8) and the piece under a long arrow stays visible (pixels of the rook with and without the arrow)
  //  Shots: overlay-<set>-phone for comic, pixel, neon, chalk, club, study: a long arrow over a rook, the last move, the move dots of a knight.
  if (!only || only.includes('overlay')) {
    const dev = 'overlay';
    const OV = ['comic', 'pixel', 'neon', 'chalk', 'club', 'study'];
    const FEN_OV = '6k1/5rpp/8/8/8/8/6PP/1N3RK1 w - - 0 1'; // a white rook on f1 faces the black rook on f7; the knight on b1 has three moves
    const { page, close } = await launch({ phone: true, baseURL: url, browser, look: 'club' });
    const errs = errors(page);
    try {
      // computed opacity of every arrow in every set, on the grid boards
      await openApp(page, 'today', { wait: 1200 });
      const ids = SETS().map(s => s.id);
      const grid = await page.evaluate(async list => {
        const { Board, setsReady } = await import('./js/board.js'); await setsReady;
        const { MARKER_TYPE } = await import('./lib/cm-chessboard-src/extensions/right-click-annotator/RightClickAnnotator.js');
        const wrap = document.createElement('div'); wrap.id = 'ovgrid'; wrap.style.cssText = 'position:fixed;left:0;top:0;width:400px;opacity:0;pointer-events:none';
        document.body.append(wrap); const out = [];
        for (const id of list) {
          const d = document.createElement('div'); d.style.cssText = 'width:300px;height:300px;position:relative'; wrap.append(d);
          const b = new Board(d, { fen: '6k1/5rpp/8/8/8/8/6PP/1N3RK1 w - - 0 1', set: id, coords: false });
          for (const k of ['good', 'bad', 'warning', 'info']) b.arrow('f1f7', k);
          b.lastMove('e1f1'); b.mark('d4', 'hint'); b.mark('e4', 'zone'); b.handle({ type: 'moveInputStarted', squareFrom: 'b1' });
          for (const t of ['success', 'danger', 'info', 'warning']) b.cb.addMarker(MARKER_TYPE[t], 'e5');
          await new Promise(r => setTimeout(r, 120));
          const svg = d.querySelector('svg.cm-chessboard'), cs = e => getComputedStyle(e);
          const arrows = [...svg.querySelectorAll('g.arrow')].map(g => +cs(g).opacity);
          const rc = [...d.querySelectorAll('g.arrow'), ...svg.querySelectorAll('.marker[class*=marker-circle]')].map(e => +cs(e).opacity);
          // layers: the pieces' layer comes after the tints' (markersLayer) and before the dots' and arrows' (markersTopLayer)
          const kids = [...svg.children], pieces = svg.querySelector('g.pieces-layer'), pi = kids.indexOf(pieces);
          const under = e => { let n = e; while (n && n.parentNode !== svg) n = n.parentNode; return kids.indexOf(n) < pi; };
          const tints = [...svg.querySelectorAll('.marker.mk-last,.marker.mk-sel,.marker.mk-hint,.marker.mk-zone,.marker.mk-check,.marker[class*=marker-circle]')].map(e => ({ c: e.getAttribute('class'), under: under(e), op: +cs(e).opacity }));
          const dots = [...svg.querySelectorAll('.marker.mk-dot,.marker.mk-cap')].map(e => +cs(e).opacity);
          out.push({ id, arrows, rc, tints, dots, pi, n: kids.length });
          b.destroy(); d.remove();
        }
        wrap.remove(); return out;
      }, ids);
      const worstA = grid.map(g => ({ id: g.id, v: Math.max(...g.arrows, ...g.rc) })).filter(g => !(g.v <= 0.75));
      check(dev, 'every arrow and right-click mark of all 23 sets has a computed opacity <= 0.75', worstA.length === 0 && grid.every(g => g.arrows.length === 4), JSON.stringify(worstA.slice(0, 4)));
      const solid = grid.flatMap(g => g.tints.filter(t => !t.under && !(t.op <= 0.6)).map(t => g.id + ' ' + t.c + ' ' + t.op));
      check(dev, 'square highlights sit under the pieces\' layer or have alpha <= 0.6, in every set', solid.length === 0 && grid.every(g => g.tints.length >= 8), solid.slice(0, 4).join(' | '));
      const thick = grid.flatMap(g => g.dots.filter(o => !(o <= 0.8)).map(o => g.id + ' ' + o));
      check(dev, 'move dots and capture rings are translucent (<= 0.8) in every set', thick.length === 0 && grid.every(g => g.dots.length >= 3), thick.slice(0, 4).join(' | '));
      const kinds = grid.filter(g => new Set(g.arrows.map(o => o)).size).length;
      check(dev, 'the grid drew 4 arrow kinds per set', kinds === 23, kinds);
      // the six sets on a phone: shot + the pixels of the rook under the arrow
      for (const id of OV) {
        const L = await launch({ phone: true, baseURL: url, browser, look: 'club', prefs: { set: id === 'club' ? 'look' : id } }), page = L.page;
        await openApp(page, 'analysis', { wait: 2200 });
        await page.evaluate(async fen => { const b = window.__tb; await b.set(fen, false); b.lastMove('e1f1'); b.handle({ type: 'moveInputStarted', squareFrom: 'b1' }); b.arrow('f1f7', 'bad'); return true; }, FEN_OV);
        await sleep(600);
        const info = await page.evaluate(() => { const b = window.__tb, root = b.el; return { marks: root.dataset.marks, set: document.body.dataset.set }; });
        // the rook on f7 with and without the arrow, and the same square with the rook gone: how much of the rook still shows through the arrow
        const sq = await page.evaluate(() => { const r = window.__tb.el.querySelector('rect[data-square="f7"]').getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; });
        const snap = async (hideArrow, hidePieces) => {
          await page.evaluate(([a, p]) => { const svg = window.__tb.el.querySelector('svg.cm-chessboard'); for (const g of svg.querySelectorAll('g.arrows')) g.style.visibility = a ? 'hidden' : ''; for (const g of svg.querySelectorAll('g.pieces')) g.style.visibility = p ? 'hidden' : ''; }, [hideArrow, hidePieces]);
          await sleep(120); return (await page.screenshot({ clip: sq })).toString('base64');
        };
        const [A, B, C, D] = [await snap(false, false), await snap(true, false), await snap(false, true), await snap(true, true)];
        await snap(false, false);
        const vis = await page.evaluate(async imgs => {
          const px = async b64 => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const cv = new OffscreenCanvas(im.naturalWidth, im.naturalHeight), cx = cv.getContext('2d'); cx.drawImage(im, 0, 0); return cx.getImageData(0, 0, cv.width, cv.height).data; };
          const [a, b, c, d] = await Promise.all(imgs.map(px)); let withA = 0, without = 0, n = 0;
          // only the pixels the arrow covers (they differ with and without it): how much of the rook's own contrast there still shows
          for (let i = 0; i < a.length; i += 4) { let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { x += Math.abs(a[i + k] - c[i + k]); y += Math.abs(b[i + k] - d[i + k]); z += Math.abs(a[i + k] - b[i + k]); } if (z > 30 && y > 60) { withA += x; without += y; n++; } }
          return { kept: withA / Math.max(1, without), pixels: n };
        }, [A, B, C, D]);
        check(dev, `${id}: the rook under the arrow stays visible (${(vis.kept * 100).toFixed(0)}% of its contrast shows through where the arrow covers it, need >= 20%)`, vis.pixels >= 30 && vis.kept >= 0.2, JSON.stringify(vis));
        const op = await page.evaluate(() => +getComputedStyle(window.__tb.el.querySelector('g.arrow')).opacity);
        check(dev, `${id}: the arrow's computed opacity is ${op} (<= 0.75)`, op <= 0.75 && op > 0, op);
        await page.evaluate(() => window.scrollTo(0, 0)); await sleep(150);
        await shot(page, `overlay-${id}-phone`);
        check(dev, `${id}: the board draws ${id === 'club' ? 'club' : id}'s marks`, info.marks === id, JSON.stringify(info));
        await L.close();
      }
    } catch (e) { check(dev, 'run finished', false, String(e.message || e).replace(/\x1b\[\d+m/g, '').slice(0, 900)); await shot(page, 'overlay-fail-phone').catch(() => {}); }
    check(dev, 'no console errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
    await close();
  }
  // ---- the cost of the marks: a phone at 4x CPU throttle taps a queen with 26 moves (2 captures) in an open position; the time from the tap to the
  // frame after it (two animation frames), median of 9, on Club Night (the baseline) and the glowing or outlined sets. Target: <= 16 ms over Club.
  if (!only || only.includes('perf')) {
    const dev = 'perf';
    const { page, close } = await launch({ phone: true, baseURL: url, browser, look: 'club' });
    const errs = errors(page);
    try {
      await openApp(page, 'settings-board', { wait: 1500 });
      const cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      const ms = {};
      for (const id of ['club', ...PERF_SETS]) {
        await page.evaluate(() => { location.hash = 'settings-board'; }); await sleep(1500);
        await page.click(`#setcard [data-set="${id === 'club' ? 'look' : id}"]`); await sleep(600);
        await page.evaluate(() => { location.hash = 'analysis'; }); await sleep(3000);
        ms[id] = await page.evaluate(TAP);
      }
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      console.log('  tap a queen (26 moves), ms from tap to the next frame, median of 9 at 4x throttle: ' + Object.entries(ms).map(([k, v]) => `${k} ${v.ms.toFixed(1)} (${v.dots} dots, ${v.caps} rings)`).join(', '));
      check(dev, 'the tap drew the selection: 24 dots and 2 rings', Object.values(ms).every(v => v.dots === 24 && v.caps === 2), JSON.stringify(ms));
      for (const id of PERF_SETS) check(dev, `${id}: the marks cost at most 16 ms more than Club's (${(ms[id].ms - ms.club.ms).toFixed(1)} ms)`, ms[id].ms - ms.club.ms <= 16, JSON.stringify(ms[id]));
    } catch (e) { check(dev, 'run finished', false, String(e.message || e).replace(/\x1b\[\d+m/g, '').slice(0, 900)); }
    check(dev, 'no console errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
    await close();
  }
  console.log(fails ? `\nmarks: ${fails} FAILED` : '\nmarks: all passed');
  return fails;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const s = await serve(); const browser = await chromium.launch();
  const n = await marks({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
