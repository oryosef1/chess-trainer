// Our own art (docs/specs/2026-12-17-looks.md, "Our own art", lane D): the "Board and pieces" gallery, the sets on the boards, the move-label badges.
//  - the gallery shows "The look's own", the 23 sets with their tiles, Classic last; the current one marked; no Modern; no horizontal scroll at 390 px
//  - picking Neon, Pixel, Study, Classic changes the board in place (its <use> href, its background, pixelated pieces, flat squares, the Classic colours)
//  - the overlays (last move, arrows, selection and move dots, a right-click arrow, the promotion dialog) draw on top of a board image
//  - two boards with different sets on one page show their own sets (cm-chessboard's sprite cache is off)
//  - the look's own set follows a change of look
//  - (CT_BACKUP) the badge of a blunder in the review is the blunder image, the symbol kept in the DOM, hidden; the table, coach and move list badges too
//  - English and Hebrew (set names stay names, data-notr), phone and computer
//  Shots: art-gallery-phone|computer[-he], art-<id>-phone for club, neon, pixel, bauhaus.
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json node e2e/art.mjs     (CT_ONLY=phone-en,computer-he narrows the runs)
import { chromium } from 'playwright';
import { existsSync, readFileSync } from 'node:fs';
import { serve } from './serve.mjs';
import { launch, openApp, loadBackup, errors, noHorizontalScroll, shot, visibleEnglish } from './helpers.mjs';

const SETS = JSON.parse(readFileSync(new URL('../img/sets/sets.json', import.meta.url), 'utf8'));
// the sets' Hebrew names (js/i18n.js SET_HE): in Hebrew a tile shows its set's Hebrew name, still as a name (data-notr)
const SET_HE = Function('return ' + /const SET_HE = (\{[^}]*\})/.exec(readFileSync(new URL('../js/i18n.js', import.meta.url), 'utf8'))[1])();
const LOOK_SET = { club: 'club', arcade: 'arcade', study: 'study', classic: 'classic' };
const BT = { green: ['#eeeed2', '#769656'], brown: ['#f0d9b5', '#b58863'], blue: ['#dee3e6', '#8ca2ad'], grey: ['#e4e4e0', '#9a9a94'] };
const rgb = hex => `rgb(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let SHAPE = 'studio'; // art({ shape }): the whole file runs under one piece shape (run.mjs runs it under both): the sprite is <set>.svg (studio) or <set>-classic.svg (classic)
const fileOf = id => id === 'classic' ? 'pieces/standard.svg' : `pieces/${id}${SHAPE === 'classic' ? '-classic' : ''}.svg`;
const CLEAR = /^(rgba\(0, 0, 0, 0\)|transparent)$/;

// what a board shows: its sprite files, background, rendering, square colours, and whether a piece is drawn (an external <use> has a box once its sprite loaded)
const boardState = (page, sel) => page.evaluate(s => {
  const svg = document.querySelector(s + ' svg.cm-chessboard'); if (!svg) return null;
  const uses = [...svg.querySelectorAll('.pieces use')], hrefs = uses.map(u => (h => { const m = /^#ct-(.+)-[wb][kqrbnp]$/.exec(h || ''); return m ? 'pieces/' + m[1] + '.svg' : (h || '').split('#')[0].replace(/^\.\/lib\/cm-assets\//, ''); })(u.getAttribute('href')));
  const sq = svg.querySelector('.square.white'), sd = svg.querySelector('.square.black'), cs = getComputedStyle(svg);
  let drawn = 0; try { drawn = uses.length ? uses[0].getBBox().width : 0; } catch (e) { drawn = -1; }
  return { files: [...new Set(hrefs)], n: uses.length, bg: cs.backgroundImage, px: cs.imageRendering, upx: uses[0] ? getComputedStyle(uses[0]).imageRendering : '',
    l: getComputedStyle(sq).fill, d: getComputedStyle(sd).fill, set: svg.dataset.set || '', cache: !!document.getElementById('cm-chessboard-sprite'), drawn, tag: svg.__artTag || '' };
}, sel);
const imgOk = (page, src) => page.evaluate(u => new Promise(res => { const i = new Image(); i.onload = () => res(i.naturalWidth); i.onerror = () => res(0); i.src = u; }), src);
const waitDrawn = (page, sel, file) => page.waitForFunction(([s, f]) => { const u = document.querySelector(s + ' svg.cm-chessboard .pieces use'); if (!u || !(h => { const m = /^#ct-(.+)-[wb][kqrbnp]$/.exec(h || ''); return m ? 'pieces/' + m[1] + '.svg' : (h || '').split('#')[0].replace(/^\.\/lib\/cm-assets\//, ''); })(u.getAttribute('href')).includes(f)) return false; try { return u.getBBox().width > 0; } catch (e) { return false; } }, [sel, file], { timeout: 20000 }).then(() => true, () => false);

export async function art({ url, browser, shape = 'studio' }) {
  SHAPE = shape;
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) console.log('art: CT_BACKUP not set or not found, the review badge checks are skipped');
  let fails = 0;
  const check = (dev, name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${dev}: ${name}${ok || !extra ? '' : '  <= ' + String(extra).slice(0, name === 'run finished' ? 900 : 260)}`); if (!ok) fails++; };
  const he = (await import('../js/i18n-he.js').catch(() => ({ HE: {} }))).HE || {};

  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const dev = (phone ? 'phone' : 'computer') + '-' + lang, en = lang === 'en', vp = phone ? 'phone' : 'computer';
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(dev)) continue;
    console.log(`\n-- ${dev} --`);
    const { page, close } = await launch({ phone, lang, baseURL: url, browser, look: 'club', shape: SHAPE });
    const errs = errors(page), bad = [];
    page.on('response', r => { if (r.status() >= 400 && /\/(lib\/cm-assets|img)\//.test(r.url())) bad.push(r.status() + ' ' + r.url().replace(url, '')); });
    const PV = '.setprev .board';
    const pick = async id => { await page.click(`#setcard [data-set="${id}"]`); await sleep(400); };
    try {
      await openApp(page, 'settings-board', { wait: 1500 });
      // ---- the gallery
      const g = await page.evaluate(() => {
        const card = document.getElementById('setcard'); if (!card) return null;
        const tiles = [...card.querySelectorAll('.setgal [data-set]')].map(t => { const im = t.querySelector('img'); return { id: t.dataset.set, on: t.classList.contains('on'), pressed: t.getAttribute('aria-pressed'), src: im ? im.getAttribute('src') : '', svg: !!t.querySelector('svg'), name: (t.querySelector('.stnm') || {}).textContent || '', notr: !!t.querySelector('.stnm[data-notr]'), h: t.getBoundingClientRect().height }; });
        const cards = [...document.querySelectorAll('main .card h2')].map(h => h.textContent.trim());
        return { title: document.querySelector('main .t2head h1').textContent.trim(), tiles, cards, cols: getComputedStyle(card.querySelector('.setgal')).gridTemplateColumns.split(' ').length, main: document.querySelector('main').innerText, pieceOpts: document.querySelectorAll('.opt[data-k="pieces"]').length, swatches: document.querySelectorAll('#classicbt [data-v]').length, classicShown: !!document.querySelector('#classicbt:not([hidden])') };
      });
      check(dev, 'the "Board and pieces" card is there', !!g, '');
      if (!g) throw new Error('no gallery');
      check(dev, `its title is "${en ? 'Board and pieces' : he['Board and pieces']}"`, g.title === (en ? 'Board and pieces' : he['Board and pieces']), g.title);
      const ids = g.tiles.map(t => t.id);
      check(dev, "the tiles: the look's own first, the 23 sets in sets.json order, Classic last", JSON.stringify(ids) === JSON.stringify(['look', ...SETS.map(s => s.id), 'classic']), ids.join(','));
      check(dev, 'each set tile shows its tile image and its name as a name (data-notr)', SETS.every(s => { const t = g.tiles.find(x => x.id === s.id); return t && t.src === `img/sets/${s.id}.webp` && t.name.trim() === (en ? s.name : SET_HE[s.id] || s.name) && t.notr; }), JSON.stringify(g.tiles.slice(1, 3)));
      const own = g.tiles[0], cl = g.tiles[g.tiles.length - 1];
      check(dev, "\"The look's own\" shows the look's tile (Club Night) and is the current one", own.src === 'img/sets/club.webp' && own.on && own.pressed === 'true' && own.name.trim() === (en ? "The look's own" : he["The look's own"]), JSON.stringify(own));
      check(dev, 'Classic is last, drawn with its own pieces, named in the language', cl.svg && cl.name.trim() === (en ? 'Classic' : he.Classic) && !cl.on, JSON.stringify(cl));
      check(dev, 'exactly one tile is marked', g.tiles.filter(t => t.on).length === 1 && g.tiles.filter(t => t.pressed === 'true').length === 1, '');
      const loaded = await page.evaluate(async () => { const ims = [...document.querySelectorAll('#setcard img')]; await Promise.all(ims.map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))); return ims.filter(i => !(i.naturalWidth > 0)).map(i => i.getAttribute('src')); });
      check(dev, 'every tile image loads', loaded.length === 0, loaded.join(' '));
      check(dev, `${phone ? '3' : 'more than 3'} tiles across`, phone ? g.cols === 3 : g.cols > 3, g.cols);
      check(dev, phone ? 'every tile is at least 44px tall' : 'tiles have room', g.tiles.every(t => t.h >= 44), g.tiles.map(t => Math.round(t.h)).join(','));
      check(dev, 'no separate Board or Pieces card, no Modern anywhere on Settings', !g.cards.includes(en ? 'Pieces' : he.Pieces) && !g.cards.includes(en ? 'Board' : he.Board) && g.pieceOpts === 0 && !/\bModern\b|מודרני/.test(g.main), JSON.stringify(g.cards));
      check(dev, 'no Classic board colours while a set is chosen', !g.classicShown, '');
      if (phone) { const s = await noHorizontalScroll(page); check(dev, 'no horizontal scroll at 390 px', s.ok, `${s.scrollWidth}>${s.clientWidth}`); }
      if (!en) { const t = await visibleEnglish(page, [], '#setcard'); check(dev, 'no English in the gallery (set names are names)', t.length === 0, t.slice(0, 4).join(' | ')); }
      await page.evaluate(() => { document.getElementById('setcard').scrollIntoView({ block: 'start' }); window.scrollBy(0, -(document.querySelector('.topbar')?.getBoundingClientRect().height || 0) - 8); }); await sleep(300);
      await shot(page, `art-gallery-${vp}${en ? '' : '-he'}`);

      // ---- the look's own board (club) under the preview, then picks; the preview board is restyled in place (same svg)
      check(dev, "the preview shows the look's own set: Club Night's pieces and board", await waitDrawn(page, PV, fileOf('club')), JSON.stringify(await boardState(page, PV)));
      await page.evaluate(s => { document.querySelector(s + ' svg.cm-chessboard').__artTag = 'first'; }, PV);
      for (const id of en ? ['neon', 'pixel', 'study', 'bauhaus'] : ['neon']) {
        const s = SETS.find(x => x.id === id);
        await pick(id); const drawn = await waitDrawn(page, PV, fileOf(id)); const b = await boardState(page, PV);
        const tile = await page.evaluate(i => { const t = document.querySelector(`#setcard [data-set="${i}"]`); return t.classList.contains('on') && t.getAttribute('aria-pressed') === 'true' && document.querySelectorAll('#setcard .setgal .on').length === 1; }, id);
        const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('prefs1')).set);
        check(dev, `${s.name}: the tile is marked and saved as the set`, tile && saved === id, saved);
        check(dev, `${s.name}: the board's pieces are ${fileOf(id)}, drawn, the same board restyled in place`, drawn && JSON.stringify(b.files) === JSON.stringify([fileOf(id)]) && b.n > 0 && b.tag === 'first' && !b.cache, JSON.stringify(b));
        if (s.board) {
          check(dev, `${s.name}: its board image under transparent squares`, b.bg.includes(`img/boards/${id}.webp`) && CLEAR.test(b.l) && CLEAR.test(b.d), JSON.stringify({ bg: b.bg, l: b.l, d: b.d }));
          check(dev, `${s.name}: the board image loads (1024 px)`, (await imgOk(page, `img/boards/${id}.webp`)) === 1024, '');
        } else check(dev, `${s.name}: no board image, the squares in its own colours`, b.bg === 'none' && b.l === rgb(s.light) && b.d === rgb(s.dark), JSON.stringify({ bg: b.bg, l: b.l, d: b.d }));
        check(dev, `${s.name}: ${s.pixel ? 'pixelated' : 'smooth'} pieces and board`, s.pixel ? b.px === 'pixelated' && b.upx === 'pixelated' : b.px !== 'pixelated', `${b.px} ${b.upx}`);
        if (en && phone && id === 'neon') { // the overlays draw on top of the image: last move, arrow (the preview has both), coordinates that read
          const ov = await page.evaluate(s => { const svg = document.querySelector(s + ' svg.cm-chessboard'), last = [...svg.querySelectorAll('.markers .marker.mk-last')], ar = svg.querySelector('g.arrow'), co = svg.querySelector('.coordinate.black');
            return { last: last.length, lastFill: last[0] ? getComputedStyle(last[0]).fill : '', lastOp: last[0] ? +getComputedStyle(last[0]).opacity : 0, arrow: !!ar, order: [...svg.children].map(c => c.getAttribute('class')).join(','), co: co ? getComputedStyle(co).fill : '' }; }, PV);
          check(dev, 'Neon: the last move and the arrow draw above the board image', ov.last === 2 && !CLEAR.test(ov.lastFill) && ov.lastOp > 0 && ov.arrow && /^board,coordinates,markers-layer,pieces-layer/.test(ov.order), JSON.stringify(ov));
          check(dev, 'Neon: the coordinates are not the dark square colour', ov.co && ov.co !== rgb(s.dark) && ov.co !== rgb(s.light), ov.co);
        }
      }
      // Classic: the old pieces on green, wood, blue or stone (four swatches, only while Classic is chosen)
      await pick('classic'); await waitDrawn(page, PV, 'pieces/standard.svg');
      let b = await boardState(page, PV);
      const sw = await page.evaluate(() => ({ shown: !!document.querySelector('#classicbt:not([hidden])'), n: document.querySelectorAll('#classicbt [data-v]').length, on: document.querySelector('#classicbt .on')?.dataset.v }));
      check(dev, 'Classic: the old pieces on the green board, four board colours shown, green marked', JSON.stringify(b.files) === '["pieces/standard.svg"]' && b.bg === 'none' && b.l === rgb(BT.green[0]) && b.d === rgb(BT.green[1]) && sw.shown && sw.n === 4 && sw.on === 'green', JSON.stringify({ b, sw }));
      await page.click('#classicbt [data-v="brown"]'); await sleep(400); b = await boardState(page, PV);
      check(dev, 'Classic: Wood colours the squares at once', b.l === rgb(BT.brown[0]) && b.d === rgb(BT.brown[1]) && await page.evaluate(() => document.body.classList.contains('bt-brown') && JSON.parse(localStorage.getItem('prefs1')).board === 'brown'), JSON.stringify(b));
      await page.click('#classicbt [data-v="green"]'); await sleep(300);
      // the look's own follows the look
      await pick('look');
      check(dev, 'back to the look\'s own: the four colours hide', await page.evaluate(() => !document.querySelector('#classicbt:not([hidden])') && JSON.parse(localStorage.getItem('prefs1')).set === 'look'), '');
      for (const look of en ? ['arcade', 'study', 'classic', 'club'] : ['arcade', 'club']) {
        await page.evaluate(() => { location.hash = 'settings-look'; }); await sleep(700);
        await page.click(`#lookcard [data-pick="${look}"]`); await sleep(500);
        await page.evaluate(() => { location.hash = 'settings-board'; }); await sleep(900);
        const id = LOOK_SET[look]; const drawn = await waitDrawn(page, PV, fileOf(id)); const bb = await boardState(page, PV);
        const t = await page.evaluate(() => { const o = document.querySelector('#setcard [data-set="look"]'); return { src: o.querySelector('img')?.getAttribute('src') || '', svg: !!o.querySelector('svg'), on: o.classList.contains('on') }; });
        check(dev, `look ${look}: the look's own board shows ${id === 'classic' ? 'Classic' : id} and its tile follows`, drawn && JSON.stringify(bb.files) === JSON.stringify([fileOf(id)]) && t.on && (id === 'classic' ? t.svg && !t.src : t.src === `img/sets/${id}.webp`), JSON.stringify({ bb, t }));
      }

      if (en) {
        // ---- two boards with different sets on one page show their own sets; overlays on top of an image board
        await page.evaluate(() => { location.hash = 'analysis'; }); await sleep(2200);
        const two = await page.evaluate(async () => {
          const { Board } = await import('./js/board.js');
          const mk = (id, left) => { const d = document.createElement('div'); d.id = 'art-' + id; d.style.cssText = `position:fixed;top:120px;right:${left}px;width:160px;height:160px;z-index:999`; document.body.append(d); return new Board(d, { fen: '4k3/1P6/8/8/8/8/4P3/4K3 w - - 0 1', set: id }); };
          window.__artBoards = [mk('neon', 10), mk('pixel', 200)];
          return true;
        });
        const okN = await waitDrawn(page, '#art-neon', fileOf('neon')), okP = await waitDrawn(page, '#art-pixel', fileOf('pixel'));
        const n = await boardState(page, '#art-neon'), p = await boardState(page, '#art-pixel'), app = await boardState(page, '#b');
        check(dev, 'two boards on one page show their own sets (no sprite cache), the app\'s board keeps the look\'s own', two && okN && okP && JSON.stringify(n.files) === JSON.stringify([fileOf('neon')]) && JSON.stringify(p.files) === JSON.stringify([fileOf('pixel')]) && !n.cache && n.bg.includes('boards/neon.webp') && p.bg.includes('boards/pixel.webp') && (!app || JSON.stringify(app.files) === JSON.stringify([fileOf('club')])), JSON.stringify({ n, p, app }));
        const ov = await page.evaluate(async () => {
          const b = window.__artBoards[0], svg = b.el.querySelector('svg.cm-chessboard');
          b.handle({ type: 'moveInputStarted', squareFrom: 'e2' });
          const sel = svg.querySelectorAll('.marker.mk-sel').length, dots = svg.querySelectorAll('.marker.mk-dot').length;
          const dotFill = svg.querySelector('.marker.mk-dot') ? getComputedStyle(svg.querySelector('.marker.mk-dot')).fill : '';
          b.clearSelection();
          b.cb.showPromotionDialog('b8', 'w', () => {}); await new Promise(r => setTimeout(r, 300));
          const promo = [...svg.querySelectorAll('.promotion-dialog-button-group use')].map(u => (h => { const m = /^#ct-(.+)-[wb][kqrbnp]$/.exec(h || ''); return m ? 'pieces/' + m[1] + '.svg' : (h || '').split('#')[0].replace(/^\.\/lib\/cm-assets\//, ''); })(u.getAttribute('href')));
          const dlg = svg.querySelector('rect.promotion-dialog'); const dlgFill = dlg ? getComputedStyle(dlg).fill : '';
          return { sel, dots, dotFill, promo, dlgFill };
        });
        check(dev, 'a selection and its move dots draw on the image board', ov.sel === 1 && ov.dots >= 2 && !CLEAR.test(ov.dotFill), JSON.stringify(ov));
        check(dev, "the promotion dialog draws on top, with the set's own pieces", ov.promo.length === 4 && ov.promo.every(h => h.endsWith(fileOf('neon'))) && !CLEAR.test(ov.dlgFill), JSON.stringify(ov));
        if (!phone) { // a right-click drag draws your own arrow on the image board
          await page.evaluate(() => { const b = window.__artBoards[1]; try { b.cb.setAnnotations({}); } catch (e) { /* none */ } });
          const box = await (await page.$('#art-pixel svg.cm-chessboard')).boundingBox(), sq = box.width / 8, at = (f, r) => [box.x + (f + 0.5) * sq, box.y + (8 - r + 0.5) * sq];
          await page.mouse.move(...at(4, 2)); await page.mouse.down({ button: 'right' }); await page.mouse.move(...at(4, 4), { steps: 3 }); await page.mouse.up({ button: 'right' }); await sleep(300);
          const ra = await page.evaluate(() => window.__artBoards[1].el.querySelectorAll('svg g.arrow').length);
          check(dev, 'a right-click arrow draws on the image board', ra >= 1, ra);
        }
        await page.evaluate(() => { for (const b of window.__artBoards) { b.destroy(); b.el.remove(); } delete window.__artBoards; });

        // ---- the badges in the review (the private backup) and the set shots
        if (backup) {
          await loadBackup(page, backup);
          const pk = await page.evaluate(async () => {
            const { S, bookNow, loadOpenings } = window.__ct, R = await import('./js/review.js'); await loadOpenings();
            for (const g of S.games) { if (!g.ev || !g.ev.length) continue; let L; try { L = R.labelGame(g, { book: bookNow() }); } catch (e) { continue; } if (L.some(e => e.label === 'blunder' && e.color === g.color)) return g.rid; }
            return null;
          });
          check(dev, 'a game of his with a blunder', !!pk, '');
          // the counts table sits in the summary's fold (closed at first since the folded summary): open it, then tap his blunders
          const toBlunder = async () => { await page.evaluate(r => { location.hash = 'game-' + r + '-full'; }, pk); await sleep(2600); if (!(await page.$('#rv-both[open]'))) { await page.click('#rv-both > summary'); await sleep(300); } await page.click('#rv-table [data-lb="blunder"][data-side="me"]'); await sleep(1800); };
          if (pk) {
            await toBlunder();
            const bd = await page.evaluate(() => {
              const bg = e => e ? getComputedStyle(e).backgroundImage : '', hidden = e => { const c = getComputedStyle(e).color; return /rgba\(.*, 0\)$/.test(c) || c === 'transparent' || parseFloat(getComputedStyle(e).fontSize) === 0; };
              const badge = document.querySelector('#b .rvbadge'), coach = document.querySelector('#rv-coach .lb'), mv = [...document.querySelectorAll('#mv .lb')];
              return { label: badge?.dataset.label, bg: bg(badge), text: badge?.textContent, hid: badge ? hidden(badge) : false, coach: bg(coach), coachText: coach?.textContent, coachHid: coach ? hidden(coach) : false,
                mv: mv.length, mvOk: mv.every(e => bg(e).includes(`img/marks/${e.dataset.label}.webp`) && hidden(e)), noFill: badge ? getComputedStyle(badge).backgroundColor : '' };
            });
            check(dev, 'the blunder badge on the board is the blunder image, "??" kept in the DOM, hidden', bd.label === 'blunder' && bd.bg.includes('img/marks/blunder.webp') && bd.text === '??' && bd.hid && CLEAR.test(bd.noFill), JSON.stringify(bd));
            check(dev, "the coach's badge is the blunder image too", bd.coach.includes('img/marks/blunder.webp') && bd.coachText === '??' && bd.coachHid, JSON.stringify(bd));
            check(dev, 'the move list badges are their labels\' images', bd.mv > 0 && bd.mvOk, JSON.stringify(bd));
            check(dev, 'the blunder image loads (96 px)', (await imgOk(page, 'img/marks/blunder.webp')) === 96, '');
            await page.evaluate(() => document.querySelector('#rv-sum').click()); await sleep(900); // (on a phone the button sits under the fixed action bar)
            const tb = await page.evaluate(() => [...document.querySelectorAll('#rv-table .lb')].map(e => ({ l: e.dataset.label, ok: getComputedStyle(e).backgroundImage.includes(`img/marks/${e.dataset.label}.webp`) })));
            check(dev, 'every badge of the review table is its image', tb.length === 10 && tb.every(x => x.ok), JSON.stringify(tb.filter(x => !x.ok)));
            if (phone) for (const id of ['club', 'neon', 'pixel', 'bauhaus']) { // the set shots: the review at the blunder (board, pieces, badge, arrow, highlights)
              await page.evaluate(() => { location.hash = 'settings-board'; }); await sleep(1500);
              await pick(id === 'club' ? 'look' : id);
              await toBlunder(); await waitDrawn(page, '#b', fileOf(id)); await sleep(600);
              const st = await boardState(page, '#b');
              check(dev, `${id}: the review board shows the set with the badge on it`, JSON.stringify(st.files) === JSON.stringify([fileOf(id)]) && !!(await page.$('#b .rvbadge[data-label="blunder"]')), JSON.stringify(st));
              await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `art-${id}-phone`);
            }
          }
        } else if (phone) for (const id of ['club', 'neon', 'pixel', 'bauhaus']) { // no backup: the shots of the Settings preview
          await page.evaluate(() => { location.hash = 'settings-board'; }); await sleep(1500);
          await pick(id === 'club' ? 'look' : id); await waitDrawn(page, PV, fileOf(id));
          await page.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'center' }), PV); await shot(page, `art-${id}-phone`);
        }
      }
    } catch (e) { check(dev, 'run finished', false, String(e.message || e).replace(/\x1b\[\d+m/g, '').slice(0, 900)); await shot(page, `art-fail-${dev}`).catch(() => {}); }
    check(dev, 'no art file missing (no 4xx for img/ or lib/cm-assets/)', bad.length === 0, bad.slice(0, 4).join(' | '));
    check(dev, 'no console errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
    await close();
  }
  console.log(fails ? `\nart: ${fails} FAILED` : '\nart: all passed');
  return fails;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const s = await serve(); const browser = await chromium.launch();
  const n = await art({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
