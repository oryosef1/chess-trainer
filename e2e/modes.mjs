// Light and dark for every look and every set skin (docs/specs/2026-12-17-looks.md, "Modes for set skins"): PREF.mode decides, a skin has both variants.
//  - for each of the 20 skins, light and dark: the page background, the text colour and the phone's status-bar colour (theme-color) are that variant's
//  - switching the mode (Settings -> Colours, and the labelled mode button on Me: Auto -> Dark -> Light -> Auto, its word and aria-label follow the language) restyles the page at once, with no reload (a window marker survives)
//  - Auto follows an emulated prefers-color-scheme change, live
//  - the migration: a profile with a skin on gets the skin's old mode once, whatever mode it stored (Auto or Light with Neon: still dark Neon)
//  - no flash: the first paint (app.js blocked) has the variant's background, its mode and the status-bar colour
//  - no console errors; no horizontal scroll on the screens shot
//  Shots (e2e/shots): mode-<skin>-<light|dark>-phone for neon, lava, space, marble, candy, ice, chalk, pixel, club (Today beside the review's step-through with its board; the
//  review alone and Today alone are mode-<skin>-<mode>-phone-review / -today), mode-toggle-{phone,computer}-{en,he} (Me with the button).
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json node e2e/modes.mjs     (CT_SKINS=neon,marble narrows the colour sweep)
import { chromium } from 'playwright';
import { existsSync, readFileSync } from 'node:fs';
import { serve } from './serve.mjs';
import { launch, openApp, errors, noHorizontalScroll, shot, SHOTS } from './helpers.mjs';
import { SKINS, SKIN_IDS } from '../js/looks.js';
import { join } from 'node:path';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const rgb = hex => `rgb(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
const CSS = readFileSync(new URL('../css/set-skins.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
// a skin's colour token in a mode (light-dark(l,d) or plain)
const token = (id, name, mode) => {
  for (const m of CSS.matchAll(/html\[data-skin=(\w+)\]\{([^{}]*)\}/g)) if (m[1] === id) for (const d of m[2].split(';')) {
    const i = d.indexOf(':'); if (d.slice(0, i).trim() !== name) continue; const v = d.slice(i + 1).trim(), ld = v.match(/^light-dark\(([^,]+),([^)]+)\)$/);
    return ld ? (mode === 'light' ? ld[1] : ld[2]).trim() : v;
  }
};
const SHOT_SKINS = ['neon', 'lava', 'space', 'marble', 'candy', 'ice', 'chalk', 'pixel', 'club'];
const state = page => page.evaluate(() => { const h = document.documentElement, cs = getComputedStyle(document.body); return { skin: h.dataset.skin || '', theme: h.dataset.theme || '', scheme: getComputedStyle(h).colorScheme, bg: cs.backgroundColor, ink: cs.color, meta: document.querySelector('meta[name=theme-color]')?.content, pref: JSON.parse(localStorage.getItem('prefs1') || '{}'), mark: window.__mk }; });

async function composite(browser, files, name) { // two PNGs side by side in one image (Today beside the review)
  const imgs = files.map(f => 'data:image/png;base64,' + readFileSync(f).toString('base64'));
  const c = await browser.newContext({ viewport: { width: 780, height: 844 }, deviceScaleFactor: 2 }), p = await c.newPage();
  await p.setContent(`<body style="margin:0;display:flex;gap:0;background:#888">${imgs.map(s => `<img src="${s}" style="width:390px;height:844px;display:block">`).join('')}</body>`);
  await sleep(200); await p.screenshot({ path: join(SHOTS, name + '.png') }); await c.close();
}

export async function modes({ url, browser }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) console.log('modes: CT_BACKUP not set or not found: the review shots are skipped');
  let fails = 0;
  const check = (dev, name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${dev}: ${name}${ok || !extra ? '' : '  <= ' + String(extra).slice(0, 300)}`); if (!ok) fails++; };

  // ---------- 1. the colours of every skin in both modes, switching without a reload, Auto, the sun/moon button
  for (const [phone, lang] of [[true, 'en'], [false, 'en']]) {
    const dev = (phone ? 'phone' : 'computer') + '-' + lang;
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(dev)) continue;
    console.log(`\n-- ${dev}: every skin, both modes --`);
    const { page, close } = await launch({ phone, lang, baseURL: url, browser, scheme: 'light' }); const errs = errors(page);
    try {
      await openApp(page, 'settings-board', { wait: 1200 });
      await page.evaluate(() => { window.__mk = 1; });
      const at = async sub => { await page.evaluate(h => { location.hash = h; }, 'settings-' + sub); await sleep(700); }; // the sets are on Board and pieces, the colours on Look and text
      const ids = process.env.CT_SKINS ? process.env.CT_SKINS.split(',') : SKIN_IDS;
      for (const id of ids) {
        await at('board'); await page.click(`#setcard [data-set="${id}"]`); await sleep(250); await at('look');
        for (const mode of ['light', 'dark', 'light']) {
          await page.click(`#modeopts .opt[data-v="${mode}"]`); await sleep(120); // no waiting for a reload: the page restyles at once
          const s = await state(page);
          check(dev, `${id} ${mode}: background, text and status bar are the variant's`, s.skin === id && s.theme === mode && s.scheme === mode && s.bg === rgb(token(id, '--bg', mode)) && s.ink === rgb(token(id, '--ink', mode)) && s.meta === token(id, '--bg', mode) && s.mark === 1, JSON.stringify({ ...s, pref: undefined, want: [token(id, '--bg', mode), token(id, '--ink', mode)] }));
        }
      }
      // the mode applies to the looks too (no skin): look sets stay as they were
      await at('board'); await page.click('#setcard [data-set="look"]'); await sleep(250); await at('look');
      for (const mode of ['dark', 'light']) { await page.click(`#modeopts .opt[data-v="${mode}"]`); await sleep(120); const s = await state(page); check(dev, `the look's own set, ${mode}: no skin, the mode follows`, !s.skin && s.theme === mode && s.scheme === mode, JSON.stringify(s)); }
      // Settings -> Colours is enabled with a skin on, and shows the mode (no "Set by")
      await at('board'); await page.click('#setcard [data-set="neon"]'); await sleep(250); await at('look'); await page.click('#modeopts .opt[data-v="auto"]'); await sleep(150);
      const col = await page.evaluate(() => ({ dis: [...document.querySelectorAll('#modeopts .opt')].map(o => o.disabled), on: document.querySelector('#modeopts .opt.on')?.dataset.v, by: !!document.getElementById('modeby') }));
      check(dev, 'Colours: Auto / Light / Dark all enabled under a skin, Auto marked, no "Set by"', col.dis.length === 3 && col.dis.every(d => !d) && col.on === 'auto' && !col.by, JSON.stringify(col));
      // Auto follows the system, live
      for (const [scheme, mode] of [['dark', 'dark'], ['light', 'light'], ['dark', 'dark']]) {
        await page.emulateMedia({ colorScheme: scheme }); await sleep(250); const s = await state(page);
        check(dev, `Auto follows the system (${scheme}) live: Neon ${mode}, no reload`, s.pref.mode === 'auto' && s.bg === rgb(token('neon', '--bg', mode)) && s.meta === token('neon', '--bg', mode) && s.mark === 1, JSON.stringify({ ...s, pref: s.pref.mode }));
      }
      // the labelled mode button on Me cycles Auto -> Dark -> Light -> Auto; the icon is the mode in effect, the word is the setting
      await page.emulateMedia({ colorScheme: 'light' }); await page.evaluate(() => { location.hash = 'me'; }); await sleep(1500);
      const btn = () => page.evaluate(() => { const b = document.getElementById('modebtn'); return b && { word: b.querySelector('span')?.textContent.trim(), aria: b.getAttribute('aria-label'), title: b.title, now: b.dataset.now, icon: b.querySelector('svg path')?.getAttribute('d')?.slice(0, 8) }; });
      const b0 = await btn(); check(dev, 'Me: the button shows "Auto" and the sun (the browser is light)', b0 && b0.word === 'Auto' && b0.now === 'light' && /Auto/.test(b0.aria) && b0.title === b0.aria, JSON.stringify(b0));
      for (const [word, want] of [['Dark', 'dark'], ['Light', 'light'], ['Auto', 'light']]) {
        const before = await state(page); await page.click('#modebtn'); await sleep(150); const s = await state(page), b = await btn();
        check(dev, `Me: a tap -> ${word}, restyled at once (the page is ${want}), the label says ${word}`, b.word === word && b.now === want && b.aria.includes(word) && s.pref.mode === word.toLowerCase() && s.bg === rgb(token('neon', '--bg', want)) && (word === 'Auto' || s.theme === want) && s.mark === 1 && (await noHorizontalScroll(page)).ok && (word !== 'Dark' || s.bg !== before.bg), JSON.stringify({ ...s, pref: s.pref.mode, b }));
      }
      await page.emulateMedia({ colorScheme: 'dark' }); await sleep(250); const bd = await btn(), sd = await state(page);
      check(dev, 'Me, Auto: the icon follows the system live (moon in a dark browser), the word stays Auto', bd.word === 'Auto' && bd.now === 'dark' && sd.bg === rgb(token('neon', '--bg', 'dark')), JSON.stringify(bd));
      // the label follows the language while Me is open: the app's own setLang (the same module the language buttons call), whatever applies the language
      await page.evaluate(() => { location.hash = 'me'; }); await sleep(1500);
      const had = await btn(); await page.evaluate(async () => { const m = await import('/js/i18n.js'); m.setLang('he'); }); await sleep(2500); const he = await btn();
      check(dev, 'language en -> he with Me open: the button word, aria-label and title are Hebrew', had && he && /[֐-׿]/.test(he.word) && /[֐-׿]/.test(he.aria) && /[֐-׿]/.test(he.title), JSON.stringify({ had, he }));
      await page.evaluate(async () => { const m = await import('/js/i18n.js'); m.setLang('en'); }); await sleep(1500); const en = await btn();
      check(dev, 'language he -> en: the label is English again', en && en.word === 'Auto' && /Colours/.test(en.aria) && en.title === en.aria, JSON.stringify(en));
    } catch (e) { check(dev, 'run finished', false, e.stack || e); }
    check(dev, 'no console errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
    await close();
  }

  // ---------- 2. the migration, and the first paint
  {
    const dev = 'boot'; console.log('\n-- boot: migration and first paint --');
    const mk = async (scheme, prefs) => { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', baseURL: url, colorScheme: scheme });
      await ctx.addInitScript(p => { try { if (!localStorage.getItem('prefs1')) localStorage.setItem('prefs1', JSON.stringify(p)); localStorage.setItem('lang', 'en'); } catch (e) { /* none */ } }, { lookAsked: true, look: 'club', ...prefs }); return ctx; };
    const errs = [];
    for (const [id, scheme, stored] of [['neon', 'light', 'auto'], ['marble', 'dark', 'auto'], ['lava', 'light', 'auto'], ['ocean', 'dark', 'auto'], ['gameboy', 'dark', 'auto'], ['steam', 'light', 'auto'], ['neon', 'light', 'light'], ['marble', 'dark', 'dark']]) {
      const ctx = await mk(scheme, { set: id, setSkin: true, mode: stored }); const page = await ctx.newPage(); errs.push(errors(page));
      await openApp(page, 'today', { wait: 900 }); const s = await state(page), old = SKINS[id].mode;
      check(dev, `migration: ${id} stored as ${stored} in a ${scheme} browser keeps its old mode (${old})`, s.pref.mode === old && s.pref.modeMig === true && s.theme === old && s.bg === rgb(token(id, '--bg', old)), JSON.stringify({ ...s, pref: s.pref }));
      // once: choose Auto again and reload: it stays Auto and follows the browser
      await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('prefs1')); p.mode = 'auto'; localStorage.setItem('prefs1', JSON.stringify(p)); });
      await page.reload(); await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 }); await sleep(500);
      const r = await state(page);
      check(dev, `migration runs once: ${id} set to Auto again follows the ${scheme} browser (${stored})`, r.pref.mode === 'auto' && r.bg === rgb(token(id, '--bg', scheme)), JSON.stringify({ ...r, pref: r.pref.mode }));
      await ctx.close();
    }
    // no flash: with app.js blocked, the head script's first paint is the variant's
    for (const id of SKIN_IDS) for (const mode of ['light', 'dark']) {
      const ctx = await mk(mode === 'light' ? 'dark' : 'light', { set: id, setSkin: true, mode, modeMig: true }); // the browser says the other one: the pref wins
      await ctx.route(/\/js\/app\.js/, r => r.abort()); const page = await ctx.newPage(); await page.goto('/?dev#today'); await sleep(250);
      const fp = await page.evaluate(() => ({ theme: document.documentElement.dataset.theme, bg: getComputedStyle(document.documentElement).backgroundColor, meta: document.querySelector('meta[name=theme-color]').content }));
      check(dev, `first paint: ${id} ${mode} has its background before the app runs`, fp.theme === mode && fp.bg === rgb(token(id, '--bg', mode)) && fp.meta === token(id, '--bg', mode), JSON.stringify(fp));
      await ctx.close();
    }
    // a look without a skin: the head script's old behaviour
    for (const [mode, bg] of [['dark', '#121413'], ['light', '#eef0ec']]) {
      const ctx = await mk('light', { mode, modeMig: true }); await ctx.route(/\/js\/app\.js/, r => r.abort()); const page = await ctx.newPage(); await page.goto('/?dev#today'); await sleep(250);
      check(dev, `first paint: Club Night ${mode}`, await page.evaluate(b => getComputedStyle(document.documentElement).backgroundColor === b, rgb(bg)), '');
      await ctx.close();
    }
    check(dev, 'no console errors', errs.every(e => e.list.length === 0), errs.flatMap(e => e.list).slice(0, 2).join(' | '));
  }

  // ---------- 3. the shots: nine skins in both modes, Today beside the review's board (phone); the button on Me, phone and computer, English and Hebrew
  for (const [phone, lang] of [[true, 'en'], [false, 'en'], [true, 'he'], [false, 'he']]) {
    const vp = phone ? 'phone' : 'computer', dev = `shots-${vp}-${lang}`;
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(dev)) continue;
    console.log(`\n-- ${dev} --`);
    const { page, close } = await launch({ phone, lang, baseURL: url, browser, scheme: 'light' }); const errs = errors(page);
    try {
      await openApp(page, 'today', { wait: 1500 });
      if (backup) {
        await (await page.$('#bkin3 input[type=file]')).setInputFiles(backup);
        await page.waitForFunction(() => window.__backupLoaded, null, { timeout: 90000 }); await sleep(1500);
        if (await page.$('#rx')) { await page.click('#rx'); await sleep(700); }
      }
      const go = async (h, ms = 1500) => { await page.evaluate(x => { location.hash = x; }, h); await sleep(ms); };
      const setMode = async mode => { await go('settings-look', 1000); await page.click(`#modeopts .opt[data-v="${mode}"]`); await sleep(300); };
      for (const mode of ['light', 'dark']) {
        await setMode(mode); await go('me', 1600);
        const b = await page.$('#modebtn'), box = b && await b.boundingBox();
        check(dev, `Me, ${mode}: the mode button is on screen, 44px tall, labelled with the word and an outline`, !!box && box.height >= 44 && !!(await b.getAttribute('aria-label')) && !!(await b.innerText()).trim() && (await noHorizontalScroll(page)).ok && (await b.evaluate(e => getComputedStyle(e).boxShadow)) !== 'none', JSON.stringify(box));
        if (lang === 'he') check(dev, `Me, ${mode}: its word and label are Hebrew`, /[֐-׿]/.test(await b.getAttribute('aria-label')) && /[֐-׿]/.test(await b.innerText()), await b.innerText());
        await shot(page, `mode-toggle-${vp}-${lang}${mode === 'dark' ? '-dark' : ''}`);
        if (mode === 'light') { await shot(page, `mode-toggle-${vp}-${lang}`); }
      }
      if (phone && lang === 'en' && backup) {
        for (const id of SHOT_SKINS) {
          await go('settings-board', 1000);
          if (id !== 'club') await page.click(`#setcard [data-set="${id}"]`); else await page.click('#setcard [data-set="look"]');
          for (const mode of ['light', 'dark']) {
            await setMode(mode);
            await go('today', 1800); await page.evaluate(() => document.fonts.ready); await sleep(300); const t = await shot(page, `mode-${id}-${mode}-phone-today`);
            await go('games', 1500);
            const h = await page.$eval('main a[href^="#game-"]', a => a.getAttribute('href').slice(1)).catch(() => null);
            check(dev, `${id} ${mode}: a game to review`, !!h, '');
            if (h) { await go(h + '-full', 3500); await page.click('#rv-start').catch(() => {}); await sleep(800); for (let k = 0; k < 2; k++) { await page.click('#rv-next').catch(() => {}); await sleep(900); } } // the step-through at the second key moment: board, arrows, move label
            const hs = (await noHorizontalScroll(page)).ok, r = await shot(page, `mode-${id}-${mode}-phone-review`);
            check(dev, `${id} ${mode}: the review has a board and no horizontal scroll`, hs && !!(await page.$('main .board, .board')), '');
            await composite(browser, [t, r], `mode-${id}-${mode}-phone`);
          }
        }
      }
    } catch (e) { check(dev, 'run finished', false, e.stack || e); }
    check(dev, 'no console errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
    await close();
  }
  console.log(fails ? `\nmodes: ${fails} FAILED` : '\nmodes: all passed');
  return fails;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const s = await serve(); const browser = await chromium.launch();
  const n = await modes({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
