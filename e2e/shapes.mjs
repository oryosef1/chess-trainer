// Piece shapes (the `shape` pref: 'classic' = the diagram pieces painted in each set's style, <set>-classic.svg; 'studio' = the set's own turned pieces, <set>.svg).
//  - the default is classic (a profile with no shape), every board follows it: analysis, the Settings preview, tactics, endgames, a board of its own
//  - switching the shape in Settings restyles the boards on screen in place (same svg, no reload), the sprite file is fetched at most once, never on moves
//  - two boards on one page, one classic and one studio, keep their own sprites
//  - the "Piece shape" row: two chips (Standard, Drawn) with four pieces each in the current set's paint, marked, saved, credit line, English and Hebrew, phone and computer
//  - the chips fetch each sprite once (opening Settings again, or a set already seen, fetches none) and show placeholders, never empty boxes, while it loads
//  Shots: shape-classic-<set>-phone (all 23 sets: the analysis board at the start, a middlegame under it at 35 css px a square = 70 px on the phone),
//  shape-row-{phone,computer}-{en,he}.
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json node e2e/shapes.mjs
import { chromium } from 'playwright';
import { serve } from './serve.mjs';
import { readFileSync } from 'node:fs';
import { launch, openApp, errors, noHorizontalScroll, shot, visibleEnglish } from './helpers.mjs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const MID = 'r1bq1rk1/pp2bppp/2n1pn2/2pp4/3P1B2/2P1PN2/PP1NBPPP/R2Q1RK1 w - - 0 9';
const SHOT_SETS = JSON.parse(readFileSync(new URL('../img/sets/sets.json', import.meta.url), 'utf8')).map(s => s.id); // all 23
const hrefsOf = (page, sel) => page.evaluate(s => [...new Set([...document.querySelectorAll(s + ' svg.cm-chessboard .pieces use')].map(u => u.getAttribute('href').replace(/-[wb][kqrbnp]$/, '')))], sel);
const waitDrawn = (page, sel) => page.waitForFunction(s => { const u = document.querySelector(s + ' svg.cm-chessboard .pieces use'); try { return u && u.getBBox().width > 0; } catch (e) { return false; } }, sel, { timeout: 15000 });

export async function shapes({ url, browser }) {
  let fails = 0;
  const check = (dev, name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${dev}: ${name}${ok || !extra ? '' : '  <= ' + String(extra).slice(0, 300)}`); if (!ok) fails++; };
  const he = (await import('../js/i18n-he.js').catch(() => ({ HE: {} }))).HE || {};

  // ---- the boards: default classic, a switch in place, no fetch on moves, two shapes on one page
  for (const phone of [true, false]) {
    const dev = phone ? 'phone' : 'computer';
    const { page, close } = await launch({ phone, lang: 'en', baseURL: url, browser, look: 'club' });
    const errs = errors(page), reqs = [];
    page.on('request', r => { if (/lib\/cm-assets\/pieces\/[^/]+\.svg/.test(r.url())) reqs.push(r.url().replace(/^.*pieces\//, '')); });
    try {
      await openApp(page, 'settings-board', { wait: 1500 });
      check(dev, 'a profile with no shape: the body says classic, prefs1 has none (the default applies)', await page.evaluate(() => document.body.dataset.shape === 'classic'), '');
      await waitDrawn(page, '.setprev .board');
      let h = await hrefsOf(page, '.setprev .board');
      check(dev, "the preview board's pieces are the club set's classic sprite", JSON.stringify(h) === '["#ct-club-classic"]', JSON.stringify(h));
      await page.evaluate(() => { document.querySelector('.setprev svg.cm-chessboard').__tag = 'same'; });
      // pick Neon, then the Studio chip: the same svg, restyled
      await page.click('#setcard [data-set="neon"]'); await sleep(500);
      h = await hrefsOf(page, '.setprev .board');
      check(dev, 'Neon, classic shape: its pieces are ct-neon-classic', JSON.stringify(h) === '["#ct-neon-classic"]', JSON.stringify(h));
      const before = reqs.filter(f => f !== 'standard.svg').length, sprites = () => reqs.filter(f => f !== 'standard.svg').length; // (the Classic set's own tile draws from standard.svg)
      await page.click('#shapeopts [data-v="studio"]'); await sleep(700);
      h = await hrefsOf(page, '.setprev .board');
      const st = await page.evaluate(() => ({ tag: document.querySelector('.setprev svg.cm-chessboard').__tag, body: document.body.dataset.shape, saved: JSON.parse(localStorage.getItem('prefs1')).shape,
        on: document.querySelector('#shapeopts .on').dataset.v, n: document.querySelectorAll('#shapeopts .on').length }));
      await waitDrawn(page, '.setprev .board');
      check(dev, 'the Studio chip restyles the board in place (same svg, no reload): ct-neon, drawn, saved, marked', JSON.stringify(h) === '["#ct-neon"]' && st.tag === 'same' && st.body === 'studio' && st.saved === 'studio' && st.on === 'studio' && st.n === 1, JSON.stringify({ h, st }));
      check(dev, 'the new sprite is fetched at most once on the switch', sprites() - before <= 1, reqs.slice(before).join(','));
      await page.click('#shapeopts [data-v="classic"]'); await sleep(500);
      h = await hrefsOf(page, '.setprev .board');
      check(dev, 'back to Classic: ct-neon-classic again, with no new file (inlined once)', JSON.stringify(h) === '["#ct-neon-classic"]' && sprites() - before <= 1, reqs.join(','));
      // the chips: each sprite once. Settings was opened with Club (its two sprites: the board's and the other chip's), a set picked fetches its two, a pick seen again none
      {
        const c0 = sprites();
        await openApp(page, 'settings-board', { wait: 1500 });
        check(dev, 'opening Settings again (Neon already seen) fetches no sprite', sprites() === c0, reqs.slice(c0).join(','));
        await page.click('#setcard [data-set="candy"]'); await sleep(1200);
        const c1 = reqs.filter(f => /candy/.test(f));
        check(dev, 'picking Candy fetches its two sprites once each (the other shape\'s only for the chip)', c1.length <= 2 && new Set(c1).size === c1.length, c1.join(','));
        await page.click('#setcard [data-set="neon"]'); await sleep(500); await page.click('#setcard [data-set="candy"]'); await sleep(500);
        check(dev, 'picking Neon and Candy again fetches nothing more', reqs.filter(f => /candy/.test(f)).length === c1.length, reqs.filter(f => /candy/.test(f)).join(','));
        await page.click('#setcard [data-set="neon"]'); await sleep(500);
      }
      // a slow line: the sprite of a set not seen yet takes 2.5 s; the chips show placeholders meanwhile, never an empty <use>
      {
        await page.route(/pieces\/marble(-classic)?\.svg/, async route => { await sleep(2500); route.continue(); });
        await page.click('#setcard [data-set="marble"]'); await sleep(500);
        const mid = await page.evaluate(() => [...document.querySelectorAll('#shapeopts .shapeprev')].map(s => ({ ph: s.querySelectorAll('.ph').length, uses: [...s.querySelectorAll('use')].filter(u => { try { return !(u.getBBox().width > 0); } catch (e) { return true; } }).length })));
        check(dev, 'while the sprite loads the chips show four placeholders and no empty box', mid.length === 2 && mid.every(m => m.ph === 4 && m.uses === 0), JSON.stringify(mid));
        await sleep(4500);
        const done = await page.evaluate(() => [...document.querySelectorAll('#shapeopts .shapeprev')].map(s => ({ ph: s.querySelectorAll('.ph').length, uses: s.querySelectorAll('use').length })));
        check(dev, 'once it is in, the chips draw the four pieces', done.every(m => m.ph === 0 && m.uses === 4), JSON.stringify(done));
        await page.unroute(/pieces\/marble(-classic)?\.svg/);
        await page.click('#setcard [data-set="neon"]'); await sleep(600);
      }
      // other screens: every board follows the shape
      for (const route of ['analysis', 'tactics', 'endgames', 'lessons', 'spar']) {
        await openApp(page, route, { wait: 1500 });
        const r = await page.evaluate(() => [...new Set([...document.querySelectorAll('svg.cm-chessboard .pieces use')].map(u => u.getAttribute('href').replace(/-[wb][kqrbnp]$/, '')))]);
        if (r.length) check(dev, `${route}: its board follows the shape (neon, classic)`, JSON.stringify(r) === '["#ct-neon-classic"]', JSON.stringify(r));
      }
      // analysis: moves fetch no sprite file
      await openApp(page, 'analysis', { wait: 1500 }); await waitDrawn(page, '#b');
      const n0 = reqs.length;
      await page.evaluate(async () => { const b = window.__tb; for (const m of ['e2e4', 'e7e5', 'g1f3']) { b.chess.move({ from: m.slice(0, 2), to: m.slice(2, 4) }); await b.set(b.chess.fen(), true); await new Promise(r => setTimeout(r, 300)); } });
      check(dev, 'no sprite file fetched for moves (classic)', reqs.length === n0, reqs.slice(n0).join(','));
      // two boards on one page, each its own shape
      const two = await page.evaluate(async () => {
        const { Board } = await import('./js/board.js');
        const mk = (id, shape) => { const d = document.createElement('div'); d.id = 'sh-' + id; d.style.cssText = 'position:fixed;top:10px;left:10px;width:120px;height:120px;z-index:999'; document.body.append(d); return new Board(d, { set: 'pixel', shape }); };
        const a = mk('a', 'classic'), c = mk('c', 'studio');
        await new Promise(res => setTimeout(res, 1500));
        const href = id => document.querySelector(`#sh-${id} svg .pieces use`)?.getAttribute('href') || '';
        const drawn = id => { try { return document.querySelector(`#sh-${id} svg .pieces use`).getBBox().width > 0; } catch (e) { return false; } };
        const out = { a: href('a'), c: href('c'), da: drawn('a'), dc: drawn('c') };
        a.destroy?.(); c.destroy?.(); document.getElementById('sh-a')?.remove(); document.getElementById('sh-c')?.remove();
        return out;
      });
      check(dev, 'two boards on one page: Pixel classic and Pixel studio each draw their own sprite', two.a.startsWith('#ct-pixel-classic-') && two.c.startsWith('#ct-pixel-') && !two.c.startsWith('#ct-pixel-classic-') && two.da && two.dc, JSON.stringify(two));
      check(dev, 'no page errors', errs.list.length === 0, [...errs.list].join(' | '));
    } catch (e) { check(dev, 'run finished', false, e.message.split('\n')[0]); }
    await close();
  }

  // ---- the shots: each set's classic shape on the analysis board (start) with a middlegame under it, phone
  for (const [shape, id] of [...SHOT_SETS.map(i => ['classic', i]), ...['ice', 'club', 'blueprint', 'steam', 'ocean'].map(i => ['studio', i])]) {
    const sfx = shape === 'classic' ? '-classic' : '';
    const { page, close } = await launch({ phone: true, lang: 'en', baseURL: url, browser, look: 'club', prefs: { set: id, shape } });
    const errs = errors(page);
    try {
      await openApp(page, 'analysis', { wait: 1500 }); await waitDrawn(page, '#b'); await sleep(500);
      await page.evaluate(async fen => {
        const { Board } = await import('./js/board.js'); const d = document.createElement('div'); d.id = 'sh-mid';
        d.style.cssText = 'position:fixed;left:55px;bottom:6px;width:280px;height:280px;z-index:9999;box-shadow:0 0 0 6px var(--bg)'; document.body.append(d);
        window.__mid = new Board(d, { fen, orientation: 'w', coords: false }); window.__mid.lastMove('d2d4');
      }, MID);
      await waitDrawn(page, '#sh-mid'); await sleep(700);
      const h = [...await hrefsOf(page, '#b'), ...await hrefsOf(page, '#sh-mid')];
      check('phone', `${id}: both boards draw the sprite of the set in its shape`, h.length === 2 && h.every(x => x === `#ct-${id}${sfx}`), JSON.stringify(h));
      await shot(page, `shape-${shape}-${id}-phone`);
      check('phone', `${id}: no page errors`, errs.list.length === 0, [...errs.list].join(' | '));
    } catch (e) { check('phone', `${id}: shot finished`, false, e.message.split('\n')[0]); }
    await close();
  }

  // ---- the row, English and Hebrew, phone and computer
  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const en = lang === 'en', dev = (phone ? 'phone' : 'computer') + '-' + lang;
    const { page, close } = await launch({ phone, lang, baseURL: url, browser, look: 'club' });
    const errs = errors(page);
    try {
      await openApp(page, 'settings-board', { wait: 1800 });
      const r = await page.evaluate(() => {
        const o = document.getElementById('shapeopts'); if (!o) return null;
        const chips = [...o.querySelectorAll('.shapeopt')].map(c => ({ v: c.dataset.v, on: c.classList.contains('on'), pressed: c.getAttribute('aria-pressed'), name: c.querySelector('b').textContent.trim(),
          hrefs: [...c.querySelectorAll('use')].map(u => u.getAttribute('href')), drawn: [...c.querySelectorAll('use')].every(u => { try { return u.getBBox().width > 0; } catch (e) { return false; } }), h: c.getBoundingClientRect().height }));
        const t = [...document.querySelectorAll('#setcard h3')].map(x => x.textContent.trim());
        return { chips, titles: t, credit: document.querySelector('.shapecredit')?.textContent.trim() || '', creditHref: document.querySelector('.shapecredit a')?.href || '', creditBdi: document.querySelectorAll('.shapecredit bdi[dir=ltr]').length, creditNbsp: /CC\u00a0BY-SA\u00a03\.0/.test(document.querySelector('.shapecredit a')?.textContent || ''), cols: getComputedStyle(o).gridTemplateColumns.split(' ').length };
      });
      check(dev, 'the Piece shape row is there with two chips', !!r && r.chips.length === 2, JSON.stringify(r));
      if (!r) throw new Error('no row');
      check(dev, `its title is "${en ? 'Piece shape' : he['Piece shape']}", the chips are Standard and Drawn, Standard marked`, r.titles.includes(en ? 'Piece shape' : he['Piece shape']) && r.chips[0].v === 'classic' && r.chips[0].on && r.chips[0].pressed === 'true' && !r.chips[1].on
        && r.chips[0].name === (en ? 'Standard' : he.Standard) && r.chips[1].name === (en ? 'Drawn' : he.Drawn), JSON.stringify(r.chips.map(c => [c.v, c.on, c.name])) + r.titles);
      check(dev, "each chip shows 4 pieces of the current set (club) in its shape: ct-club-classic, ct-club", r.chips[0].hrefs.length === 4 && r.chips[0].hrefs.every(x => /^#ct-club-classic-[wb][kqrbnp]$/.test(x)) && r.chips[1].hrefs.every(x => /^#ct-club-[wb][kqrbnp]$/.test(x)), JSON.stringify(r.chips.map(c => c.hrefs)));
      check(dev, 'the pieces in the chips are drawn', r.chips.every(c => c.drawn), '');
      check(dev, 'chips are tall enough to tap (>= 44px)', r.chips.every(c => c.h >= 44), r.chips.map(c => c.h).join());
      check(dev, `the credit line names both authors and the licence, linked (${en ? 'English' : 'Hebrew'}), the Latin parts isolated left-to-right`, /Colin M\.L\. Burnett/.test(r.credit) && /Rfc1394/.test(r.credit) && /CC\sBY-SA\s3\.0/.test(r.credit) && r.creditHref === 'https://creativecommons.org/licenses/by-sa/3.0/' && r.creditBdi >= 3 && r.creditNbsp && (en ? /^Standard shapes/.test(r.credit) : /[א-ת]/.test(r.credit)), JSON.stringify([r.credit, r.creditHref, r.creditBdi, r.creditNbsp]));
      if (phone) { const s = await noHorizontalScroll(page); check(dev, 'no horizontal scroll at 390 px', s.ok, `${s.scrollWidth}>${s.clientWidth}`); }
      if (!en) { const t = await visibleEnglish(page, [], '#shapeopts'); check(dev, 'no English in the row', t.length === 0, t.slice(0, 4).join(' | ')); }
      // a pick from the row: marked, saved, the card's set tiles stay; picking a set repaints the chips
      await page.click('#shapeopts [data-v="studio"]'); await sleep(400);
      check(dev, 'Studio picked: marked and saved', await page.evaluate(() => JSON.parse(localStorage.getItem('prefs1')).shape === 'studio' && document.querySelector('#shapeopts .on').dataset.v === 'studio'), '');
      await page.click('#setcard [data-set="candy"]'); await sleep(500);
      const hc = await page.evaluate(() => [...document.querySelectorAll('#shapeopts .shapeopt')].map(c => c.querySelector('use').getAttribute('href')));
      check(dev, 'picking Candy repaints the chips with Candy', hc[0].startsWith('#ct-candy-classic-') && hc[1].startsWith('#ct-candy-') && !hc[1].includes('classic'), hc.join());
      await page.click('#shapeopts [data-v="classic"]'); await sleep(300);
      await page.click('#setcard [data-set="look"]'); await sleep(400);
      await page.evaluate(() => { const c = document.getElementById('shapeopts'); c.scrollIntoView({ block: 'center' }); }); await sleep(500);
      await shot(page, `shape-row-${phone ? 'phone' : 'computer'}-${lang}`);
      check(dev, 'no page errors', errs.list.length === 0, [...errs.list].join(' | '));
    } catch (e) { check(dev, 'run finished', false, e.message.split('\n')[0]); }
    await close();
  }
  console.log(fails ? `\nshapes: ${fails} FAILED` : '\nshapes: all passed');
  return fails;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const s = await serve(); const browser = await chromium.launch();
  const n = await shapes({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
