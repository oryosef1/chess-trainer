// Looks (docs/specs/2026-12-17-looks.md; e2e tests 6, 7, 8, 9 and the shots of test 10).
//  6  Settings -> Look switches at once (data-look, the body font, the board squares); after a reload the look and mode stay and the first paint has the look's colour.
//  7  Today, a game review, a drill, the roast cover, Settings under every look, light and dark, phone / computer / wide, English and Hebrew: no console errors, no
//     horizontal scroll, no new ellipsis truncation, the board as wide as Classic's, no text under 12px, buttons 44px tall on the phone.
//  8  The picker shows once, applies a pick, never again.
//  9  (CT_NET=1, needs the internet) every look's fonts load; offline after one online open, the look's font still loads from fonts-ct.
//  Shots: looks-<id>-<mode>-<screen>-<phone|computer|wide>[-he] in e2e/shots/ (Study adds openings and me, with Classic as their baseline).
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json node e2e/looks.mjs     (CT_LOOKS=club,classic  CT_ONLY=phone-en,wide-en  CT_MODES=dark  narrow the matrix)
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { serve } from './serve.mjs';
import { seedLook, errors, shot } from './helpers.mjs';
import { readFileSync } from 'node:fs';
import { LOOKS, LOOK_IDS, bootBg, fontHref, LOOK_SET } from '../js/looks.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const SUNDAY = new Date(2026, 11, 13, 10, 0, 0);
const VPS = { phone: { w: 390, h: 844, phone: true }, computer: { w: 1440, h: 900 }, wide: { w: 3440, h: 1440 } };
const FIRST_FONT = { club: 'Assistant', arcade: 'Rubik', study: 'IBM Plex Sans Hebrew', classic: 'Figtree' };
const FAMILIES = { club: ['Frank Ruhl Libre', 'Assistant'], arcade: ['Fredoka', 'Rubik'], study: ['IBM Plex Sans Hebrew', 'Cascadia Mono'], classic: ['Figtree', 'Heebo'] };
const rgbOf = hex => { const h = hex.replace('#', ''); return `rgb(${[0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)).join(', ')})`; };
const SETS = JSON.parse(readFileSync(new URL('../img/sets/sets.json', import.meta.url), 'utf8'));

async function newCtx(browser, url, { vp, lang = 'en', look, mode = 'dark', sw = 'block' }) {
  const v = VPS[vp];
  const ctx = await browser.newContext({ viewport: { width: v.w, height: v.h }, serviceWorkers: sw, baseURL: url, colorScheme: mode === 'light' ? 'light' : 'dark', ...(v.phone ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}) });
  await ctx.addInitScript(l => { try { localStorage.setItem('lang', l); } catch (e) { /* none */ } }, lang);
  await seedLook(ctx, { look, mode, prefs: { shape: SHAPE } }); // the sprites checked are those of the shape under test; the shapes' own checks are e2e/shapes.mjs
  return ctx;
}
const boot = async (page, hash = 'today', q = '?dev') => { await page.goto(`${q}#${hash}`); await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 }); await sleep(700); };

// what each screen measures (per look; the Classic numbers are the baseline for the others)
const measure = page => page.evaluate(() => {
  const vis = e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !e.closest('[hidden]'); };
  const trunc = [...document.querySelectorAll('body *')].filter(e => vis(e) && getComputedStyle(e).textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1).map(e => (e.textContent || '').trim().slice(0, 40));
  const small = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { const n = w.currentNode, el = n.parentElement; if (!el || !n.nodeValue.trim() || el.closest('svg,script,style,[aria-hidden=true],.board,.lb,.rvbadge,.rvlayer,[hidden]') || !vis(el)) continue; const fs = parseFloat(getComputedStyle(el).fontSize); if (fs < 12) small.push(`${fs}px ${n.nodeValue.trim().slice(0, 24)}`); }
  const btns = [...document.querySelectorAll('button')].filter(b => vis(b) && !b.closest('.board,.moves')).map(b => ({ h: Math.round(b.getBoundingClientRect().height * 10) / 10, t: (b.textContent || b.getAttribute('aria-label') || b.className).trim().slice(0, 24) })).filter(b => b.h < 44);
  const bd = document.querySelector('main .board, .board'); const d = document.documentElement;
  return { trunc, small, btns, board: bd ? Math.round(bd.getBoundingClientRect().width) : 0, hscroll: d.scrollWidth > d.clientWidth + 1 || document.body.scrollWidth > d.clientWidth + 1 };
});

let SHAPE = 'studio'; // looks({ shape }): run under one piece shape (run.mjs runs it under both)
export async function looks({ url, browser, shape = 'studio' }) {
  SHAPE = shape;
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  let fails = 0;
  const check = (dev, name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${dev}: ${name}${ok || !extra ? '' : '  <= ' + String(extra).slice(0, 220)}`); if (!ok) fails++; };
  const ids = process.env.CT_NET_ONLY ? [] : process.env.CT_LOOKS ? process.env.CT_LOOKS.split(',') : ['classic', 'club', 'arcade', 'study']; // classic first: it is the baseline
  const modes = process.env.CT_MODES ? process.env.CT_MODES.split(',') : ['dark', 'light'];

  const netOnly = !!process.env.CT_NET_ONLY; // CT_NET=1 CT_NET_ONLY=1: just test 9
  // ---------- 6. Settings -> Look switches at once; the choice and the first paint survive a reload
  console.log('\n-- test 6: switching the look --');
  for (const vp of netOnly ? [] : ['phone', 'computer']) {
    const dev = 'switch-' + vp;
    const ctx = await newCtx(browser, url, { vp, look: 'classic', mode: 'dark' }); const page = await ctx.newPage(); const errs = errors(page);
    try {
      await boot(page, 'settings-look');
      const at = async sub => { await page.evaluate(h => { location.hash = h; }, 'settings-' + sub); await sleep(700); }; // the look and its colours on one page, the board and its sets on another
      check(dev, 'the Look card is the first card on Look and text', await page.evaluate(() => document.querySelector('main .card')?.id === 'lookcard'));
      check(dev, 'four live previews, each with its own data-look', JSON.stringify(await page.$$eval('#lookcard .lp', e => e.map(x => x.dataset.look))) === JSON.stringify(LOOK_IDS), '');
      for (const id of ['arcade', 'study', 'club', 'classic']) {
        await at('look');
        await page.click(`#lookcard [data-pick="${id}"]`); await sleep(500);
        const picked = await page.evaluate(() => document.querySelector('#lookcard .lookopt.on')?.dataset.pick);
        await at('board');
        const own = LOOK_SET[id], file = own === 'classic' ? 'pieces/standard.svg' : `pieces/${own}${SHAPE === 'classic' ? '-classic' : ''}.svg`, set = SETS.find(s => s.id === own);
        await page.waitForFunction(f => (h => { const m = /^#ct-(.+)-[wb][kqrbnp]$/.exec(h || ''); return m ? 'pieces/' + m[1] + '.svg' : (h || '').split('#')[0].replace(/^\.\/lib\/cm-assets\//, ''); })(document.querySelector('.setprev svg .pieces use')?.getAttribute('href')).includes(f), file, { timeout: 15000 }).catch(() => {});
        const r = await page.evaluate(() => {
          const probe = document.createElement('div'); probe.style.cssText = 'position:absolute;background:var(--sq-light);color:var(--sq-dark)'; document.body.append(probe);
          const cs = getComputedStyle(probe), want = { l: cs.backgroundColor, d: cs.color }; probe.remove();
          const svg = document.querySelector('.setprev svg.cm-chessboard'), sq = document.querySelector('.setprev .square.white'), sd = document.querySelector('.setprev .square.black');
          return { look: document.documentElement.dataset.look, font: getComputedStyle(document.body).fontFamily, set: JSON.parse(localStorage.getItem('prefs1')).set, href: (h => { const m = /^#ct-(.+)-[wb][kqrbnp]$/.exec(h || ''); return m ? 'pieces/' + m[1] + '.svg' : (h || '').split('#')[0].replace(/^\.\/lib\/cm-assets\//, ''); })(svg?.querySelector('.pieces use')?.getAttribute('href')), bg: svg ? getComputedStyle(svg).backgroundImage : '', l: sq && getComputedStyle(sq).fill, d: sd && getComputedStyle(sd).fill, want };
        });
        check(dev, `${id}: data-look changes at once`, r.look === id && picked === id, JSON.stringify({ ...r, picked }));
        check(dev, `${id}: the body font starts with the look's font`, r.font.replace(/"/g, '').startsWith(FIRST_FONT[id]), r.font);
        // the board follows the look: its own set (Our own art: club, arcade with their board images, study in its colours, classic on the green board = Classic's --sq-*)
        const boardOk = r.set === 'look' && r.href.includes(file) && (set && set.board ? r.bg.includes(`img/boards/${own}.webp`) : set ? r.l === rgbOf(set.light) && r.d === rgbOf(set.dark) : r.l === r.want.l && r.d === r.want.d);
        check(dev, `${id}: the board shows the look's own set`, boardOk, JSON.stringify({ href: r.href, bg: r.bg, l: r.l, d: r.d, want: r.want }));
      }
      // colours: Light, Dark
      await at('look');
      await page.click('#lookcard [data-pick="club"]'); await sleep(300);
      await page.click('#modeopts [data-v="light"]'); await sleep(400);
      let t = await page.evaluate(() => ({ th: document.documentElement.dataset.theme, bg: getComputedStyle(document.body).backgroundColor }));
      check(dev, 'Colours: Light applies at once', t.th === 'light' && t.bg === rgbOf(bootBg('club', 'light')), JSON.stringify(t));
      await page.click('#modeopts [data-v="dark"]'); await sleep(400);
      t = await page.evaluate(() => ({ th: document.documentElement.dataset.theme, bg: getComputedStyle(document.body).backgroundColor }));
      check(dev, 'Colours: Dark applies at once', t.th === 'dark' && t.bg === rgbOf(bootBg('club', 'dark')), JSON.stringify(t));
      // a Classic board colour is still at hand (Board and pieces -> Classic -> Wood), then back to the look's own
      await at('board');
      await page.click('#setcard [data-set="classic"]'); await sleep(300); await page.click('#classicbt .opt[data-k="board"][data-v="brown"]'); await sleep(300);
      check(dev, 'a classic board colour is still at hand', await page.evaluate(() => document.body.classList.contains('bt-brown') && getComputedStyle(document.querySelector('.setprev .square.white')).fill === 'rgb(240, 217, 181)'));
      await page.click('#classicbt .opt[data-k="board"][data-v="green"]'); await sleep(200); await page.click('#setcard [data-set="look"]'); await sleep(200);
      // arcade + dark persist across a reload, and the first paint (before app.js runs) already has the look's colour
      await at('look');
      await page.click('#lookcard [data-pick="arcade"]'); await sleep(300);
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('prefs1')));
      check(dev, 'prefs1 holds look, mode and lookAsked (and the look\'s own set)', saved.look === 'arcade' && saved.mode === 'dark' && saved.lookAsked === true && saved.set === 'look', JSON.stringify(saved));
      const log = await page.evaluate(() => window.__ct.S.meta.lookLog);
      check(dev, 'S.meta.lookLog has the changes (date, from, to)', Array.isArray(log) && log.length >= 4 && log.every(x => x.date && x.from && x.to) && log.length <= 20, JSON.stringify(log).slice(0, 160));
      await page.reload(); await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0); await sleep(500);
      const after = await page.evaluate(() => ({ look: document.documentElement.dataset.look, theme: document.documentElement.dataset.theme, font: getComputedStyle(document.body).fontFamily }));
      check(dev, 'after a reload the look and the mode stay', after.look === 'arcade' && after.theme === 'dark' && /Rubik/.test(after.font), JSON.stringify(after));
      await ctx.route(/\/js\/app\.js/, r => r.abort()); // the page before any module runs
      const p2 = await ctx.newPage(); await p2.goto('/?dev#today'); await sleep(400);
      const first = await p2.evaluate(() => ({ look: document.documentElement.dataset.look, theme: document.documentElement.dataset.theme, bg: getComputedStyle(document.documentElement).backgroundColor, font: !!document.getElementById('lookfont') && document.getElementById('lookfont').crossOrigin }));
      check(dev, 'the first paint (before the app runs) has the look, the mode, its background and its font link', first.look === 'arcade' && first.theme === 'dark' && first.bg === rgbOf(bootBg('arcade', 'dark')) && first.font === 'anonymous', JSON.stringify(first));
      const href = await p2.evaluate(() => document.getElementById('lookfont').href);
      check(dev, "the head script's font link is the look's", href === fontHref('arcade'), href);
    } catch (e) { check(dev, 'run finished', false, e.stack || e); }
    check(dev, 'no console errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
    await ctx.close();
  }

  // ---------- 8. the picker
  console.log('\n-- test 8: the picker --');
  for (const pick of netOnly ? [] : ['study', null]) {
    const dev = 'picker-' + (pick || 'close');
    const ctx = await newCtx(browser, url, { vp: 'phone', look: null }); const page = await ctx.newPage(); const errs = errors(page);
    try {
      await boot(page, 'today');
      const sheet = () => page.evaluate(() => ({ n: document.querySelectorAll('#looksheet').length, opts: [...document.querySelectorAll('#looksheet .lookopt')].map(o => o.dataset.pick), look: document.documentElement.dataset.look, h: document.querySelector('#looksheet .sheet')?.textContent || '' }));
      let s = await sheet();
      check(dev, 'nothing covers Today on arrival: the looks are a line on the page', s.n === 0 && !!(await page.$('#lookoffer')), JSON.stringify(s));
      await page.click('#lookoffer'); await sleep(400); s = await sheet();
      check(dev, 'the sheet shows on Today, once, with the four looks and its text', s.n === 1 && JSON.stringify(s.opts) === JSON.stringify(LOOK_IDS) && /Pick your look/.test(s.h) && /change it any time in Settings/.test(s.h) && s.look === 'club', JSON.stringify(s));
      await page.evaluate(() => { location.hash = 'train'; }); await sleep(300); await page.evaluate(() => { location.hash = 'today'; }); await sleep(900);
      s = await sheet(); check(dev, 'still one sheet after leaving Today and coming back without choosing', s.n === 1, s.n);
      if (pick) await page.click(`#looksheet [data-pick="${pick}"]`); else await page.click('#lsh-x');
      await sleep(500); s = await sheet();
      check(dev, 'the sheet closes' + (pick ? ' and the pick applies' : ' and Club Night stays'), s.n === 0 && s.look === (pick || 'club') && !(await page.$('#lookoffer')), JSON.stringify(s));
      const sv = await page.evaluate(() => JSON.parse(localStorage.getItem('prefs1')));
      check(dev, 'lookAsked is saved', sv.lookAsked === true && sv.look === (pick || 'club'), JSON.stringify(sv));
      const lg = await page.evaluate(() => window.__ct.S.meta.lookLog || []);
      check(dev, pick ? 'the pick is in S.meta.lookLog' : 'closing logs nothing', pick ? lg.length === 1 && lg[0].from === 'club' && lg[0].to === pick : lg.length === 0, JSON.stringify(lg));
      await page.reload(); await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0); await sleep(900);
      s = await sheet(); check(dev, 'never again after a reload', s.n === 0 && s.look === (pick || 'club'), JSON.stringify(s));
    } catch (e) { check(dev, 'run finished', false, e.stack || e); }
    check(dev, 'no console errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
    await ctx.close();
  }
  { // the migration, in the browser: an old prefs1 with board green becomes "look"; brown stays
    for (const [board, want] of netOnly ? [] : [['green', 'look'], ['brown', 'brown']]) {
      const dev = 'migrate-' + board;
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', baseURL: url });
      await ctx.addInitScript(b => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('prefs1', JSON.stringify({ board: b, pieces: 'staunty', text: 'm', sound: true })); } } catch (e) { /* none */ } }, board);
      const page = await ctx.newPage();
      try { await boot(page, 'today'); const p = await page.evaluate(() => JSON.parse(localStorage.getItem('prefs1'))); check(dev, `an old prefs1 with board ${board} becomes ${want}; the looks are offered`, p.board === want && !p.lookAsked && p.look === 'club' && !!(await page.$('#lookoffer')) && !(await page.$('#looksheet')), JSON.stringify(p)); }
      catch (e) { check(dev, 'run finished', false, e.stack || e); }
      await ctx.close();
    }
  }

  // ---------- 7 and 10. every look, mode, device and language on five screens; the shots
  if (!backup) console.log('\ntest 7: CT_BACKUP not set, the screens that need games (review, roast, drill) are skipped');
  const base = {}; // Classic's numbers per device|lang|screen
  for (const id of ids) for (const mode of modes) for (const vp of ['phone', 'computer', 'wide']) for (const lang of vp === 'phone' ? ['en', 'he'] : vp === 'computer' ? ['en', 'he'] : ['en']) {
    const dev = `${id}-${mode}-${vp}-${lang}`, sfx = vp + (lang === 'he' ? '-he' : '');
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(`${vp}-${lang}`)) continue;
    console.log(`\n-- ${dev} --`);
    const ctx = await newCtx(browser, url, { vp, lang, look: id, mode }); const page = await ctx.newPage(); const errs = errors(page);
    const screen = async name => {
      await sleep(500);
      const m = await measure(page), key = `${vp}|${lang}|${name}`;
      if (id === 'classic' && mode === modes[0]) base[key] = m;
      const b = base[key];
      check(dev, `${name}: no horizontal scroll`, !m.hscroll, '');
      check(dev, `${name}: no text under 12px`, m.small.length === 0, m.small.slice(0, 3).join(' | '));
      if (vp === 'phone') check(dev, `${name}: every button is 44px tall or more`, m.btns.length === 0, m.btns.slice(0, 3).map(x => `${x.h} ${x.t}`).join(' | '));
      if (b && id !== 'classic') {
        check(dev, `${name}: no text cut off with an ellipsis that Classic does not have`, m.trunc.every(t => b.trunc.includes(t)), m.trunc.filter(t => !b.trunc.includes(t)).slice(0, 3).join(' | '));
        check(dev, `${name}: the board is as wide as Classic's`, m.board === b.board, `${m.board} vs ${b.board}`);
      }
      await shot(page, `looks-${id}-${mode}-${name}-${sfx}`);
    };
    try {
      await page.clock.setFixedTime(SUNDAY);
      await page.goto('/?dev&roast#today'); await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 }); await sleep(900);
      if (backup) {
        await (await page.$('#bkin3 input[type=file]')).setInputFiles(backup);
        await page.waitForFunction(() => window.__backupLoaded, null, { timeout: 60000 });
        const roastUp = await page.waitForSelector('#roast[data-card="cover"]', { timeout: 120000 }).then(() => true, () => false);
        check(dev, 'the roast cover opens', roastUp);
        if (roastUp) { await sleep(1500); await screen('roast'); await page.click('#rx'); await sleep(900); }
      }
      await page.evaluate(() => { location.hash = 'today'; }); await sleep(1800); await screen('today');
      if (backup) {
        await page.evaluate(() => { location.hash = 'games'; }); await sleep(1500);
        const h = await page.$eval('main a[href^="#game-"]', a => a.getAttribute('href').slice(1)).catch(() => null);
        if (h) { await page.evaluate(x => { location.hash = x + '-full'; }, h); await sleep(3500); await page.click('#rv-mine').catch(() => {}); await sleep(1200); await screen('review'); }
        else check(dev, 'a game to review', false, 'no game link');
        await page.evaluate(() => { location.hash = 'deck'; }); await sleep(1800); await screen('drill');
      }
      for (const r of ['settings', 'settings-look', 'settings-board']) { await page.evaluate(x => { location.hash = x; }, r); await sleep(1500); await screen(r); }
      // Study's lane also checks the Openings tab and Me (Classic measures them as the baseline when Study runs)
      if (id === 'study' || (id === 'classic' && ids.includes('study'))) for (const r of ['openings', 'me']) { await page.evaluate(x => { location.hash = x; }, r); await sleep(1500); await screen(r); }
    } catch (e) { check(dev, 'run finished', false, e.stack || e); }
    check(dev, 'no console errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
    await ctx.close();
  }

  // ---------- 9. fonts (needs the internet)
  if (process.env.CT_NET) {
    console.log('\n-- test 9: fonts (network) --');
    const fontsLoaded = (page, fams, hebrew) => page.evaluate(async ([fams, hebrew]) => {
      await document.fonts.ready; await new Promise(r => setTimeout(r, 1500));
      const faces = [...document.fonts].map(f => ({ fam: f.family.replace(/"/g, ''), st: f.status, ur: f.unicodeRange }));
      return fams.map(fam => ({ fam, loaded: faces.some(f => f.fam === fam && f.st === 'loaded'), heb: faces.some(f => f.fam === fam && f.st === 'loaded' && /590-5FF/i.test(f.ur)) }));
    }, [fams, hebrew]);
    for (const id of ['club', 'arcade', 'study', 'classic']) {
      const dev = 'fonts-' + id;
      for (const lang of ['en', 'he']) {
        const ctx = await newCtx(browser, url, { vp: 'phone', look: id, lang }); const page = await ctx.newPage();
        try { await boot(page, 'today'); await sleep(2500); const r = await fontsLoaded(page, FAMILIES[id], lang === 'he');
          // the body family always renders text; the head family renders headings; Cascadia/Heebo may stay unused on a screen without their glyphs, so require the first family and the one in use
          const first = await page.evaluate(() => [getComputedStyle(document.body), getComputedStyle(document.querySelector('h1,h2')), getComputedStyle(document.querySelector('.num') || document.body)].map(c => c.fontFamily.split(',')[0].replace(/"/g, '').trim()));
          check(dev, `${lang}: the look's first fonts are loaded${lang === 'he' ? ', one with its Hebrew subset' : ''} (${r.map(x => x.fam + ':' + x.loaded + (lang === 'he' ? '/he:' + x.heb : '')).join(' ')})`, r.filter(x => first.includes(x.fam)).every(x => x.loaded) && (lang === 'en' || r.some(x => x.loaded && x.heb)), first.join(','));
        } catch (e) { check(dev, 'run finished', false, e.stack || e); }
        await ctx.close();
      }
    }
    { const id = 'club', dev = 'fonts-offline'; // with the service worker: one online open, then offline
      const ctx = await newCtx(browser, url, { vp: 'phone', look: id, sw: 'allow' }); const page = await ctx.newPage();
      try {
        await boot(page, 'settings'); await page.evaluate(() => navigator.serviceWorker.ready); await sleep(1500);
        await page.reload(); await page.waitForFunction(() => window.__boot === '' && !!navigator.serviceWorker.controller, null, { timeout: 30000 }); await sleep(3500);
        const cached = await page.evaluate(async () => { const c = await caches.open('fonts-ct'); return (await c.keys()).map(r => r.url).filter(u => /fonts\.g(oogleapis|static)\.com/.test(u)).length; });
        check(dev, 'fonts-ct holds the look\'s font css and files after one online open', cached >= 2, cached);
        await ctx.setOffline(true); await page.reload(); await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 }); await sleep(2500);
        const r = await fontsLoaded(page, FAMILIES[id], false);
        check(dev, 'offline, after a reload, the look\'s font still loads from fonts-ct', r.every(x => x.loaded), JSON.stringify(r));
      } catch (e) { check(dev, 'run finished', false, e.stack || e); }
      await ctx.close(); }
  } else console.log('\ntest 9 skipped (CT_NET=1 runs it; needs the internet)');

  console.log(fails ? `\nlooks: ${fails} FAILED` : '\nlooks: all passed');
  return fails;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const s = await serve(); const browser = await chromium.launch();
  const n = await looks({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
