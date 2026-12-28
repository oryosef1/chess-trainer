// Set skins (docs/specs/2026-12-17-looks.md, "Set themes", lane F): one of the 20 extra sets colours the whole app.
//  - picking Neon in Settings -> Board and pieces turns the app background, a primary button and the tab bar's active colour to the skin's values
//    on Today, a drill and Settings, in the mode Settings -> Colours has (these runs use Dark: every skin has both variants, e2e/modes.mjs checks them);
//    the headings take the set's display font (h1 starts with it; CT_NET=1: document.fonts has it loaded), body text keeps the look's
//  - "Match the app to the set" off restores the look's colours, mode and fonts (the set's board and pieces stay); on again brings the skin back
//  - after a reload the first paint (before app.js runs) already has the skin: data-skin, its mode, its background, its font link
//  - no horizontal scroll, no text under 12px, the board as wide as without the skin; phone and computer, English and Hebrew
//  Shots (e2e/shots): skin-<id>-today-phone for all 20, skin-<id>-today-phone-he for 6, skin-<id>-today-computer for 4, skin-neon-<screen>-<vp>[-he].
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json node e2e/skins.mjs     (CT_ONLY=phone-en,computer-he narrows the runs; CT_SKINS=neon,ocean the phone-en shots)
import { chromium } from 'playwright';
import { existsSync, readFileSync } from 'node:fs';
import { serve } from './serve.mjs';
import { launch, openApp, errors, noHorizontalScroll, shot, visibleEnglish, curLook } from './helpers.mjs';
import { SKINS, SKIN_IDS, skinFontHref } from '../js/looks.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const rgb = hex => `rgb(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
// a skin's tokens, read from css/set-skins.css (plain hex or light-dark(light,dark) of hex: both modes)
const CSS = readFileSync(new URL('../css/set-skins.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const tokens = (id, mode = 'dark') => { const out = {}; for (const m of CSS.matchAll(/([^{}]+)\{([^{}]*)\}/g)) { if (m[1].trim() !== `html[data-skin=${id}]`) continue; for (const d of m[2].split(';')) { const i = d.indexOf(':'); if (i > 0) { let v = d.slice(i + 1).trim(); const ld = v.match(/^light-dark\(([^,]+),([^)]+)\)$/); if (ld) v = (mode === 'light' ? ld[1] : ld[2]).trim(); out[d.slice(0, i).trim()] = v; } } } return out; };
const LOOK_FONT = { club: ['Frank Ruhl Libre', 'Assistant'], arcade: ['Fredoka', 'Rubik'], study: ['IBM Plex Sans Hebrew', 'IBM Plex Sans Hebrew'], classic: ['Figtree', 'Figtree'] }; // [heading, body]
const first = f => f.split(',')[0].replace(/"/g, '').trim();
const SHOT_HE = ['neon', 'marble', 'pixel', 'chalk', 'cyber', 'spooky'], SHOT_PC = ['neon', 'bauhaus', 'space', 'ocean'];

// what a screen shows: the page and body colours, a primary button, the active tab, the heading font, the board width, text under 12px
const look = page => page.evaluate(() => {
  const vis = e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !e.closest('[hidden]'); };
  const h = document.documentElement, cs = e => getComputedStyle(e);
  // a primary button: a plain button that is not a move-browser arrow, a chip or part of the board (the looks style those as secondary)
  const btn = [...document.querySelectorAll('main button:not([class]), main button.replay, main button.t2main')].find(b => vis(b) && !b.disabled && !b.closest('.board,.moves,.chips,.sheet,.nav,.demo,.rvmore') && /[A-Za-z\u0590-\u05ff]{2}/.test(b.textContent));
  const tab = document.querySelector('.tabs a[aria-current=page]'), track = document.querySelector('[data-sw="setSkin"][aria-checked=true] .switch');
  const h1 = document.querySelector('main h1, main .topbar .tt b');
  const small = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { const n = w.currentNode, el = n.parentElement; if (!el || !n.nodeValue.trim() || el.closest('svg,script,style,[aria-hidden=true],.board,.lb,.rvbadge,.rvlayer,[hidden]') || !vis(el)) continue; const fs = parseFloat(cs(el).fontSize); if (fs < 12) small.push(`${fs}px ${n.nodeValue.trim().slice(0, 24)}`); }
  const bd = document.querySelector('main .board');
  return { skin: h.dataset.skin || '', theme: h.dataset.theme || '', scheme: cs(h).colorScheme, body: cs(document.body).backgroundColor, btn: btn ? cs(btn).backgroundColor : null, btnT: btn ? btn.textContent.trim().slice(0, 20) : '',
    tab: tab && vis(tab) ? cs(tab).color : null, h1: h1 ? cs(h1).fontFamily : '', bodyFont: cs(document.body).fontFamily, board: bd ? Math.round(bd.getBoundingClientRect().width) : 0, small,
    font: (document.getElementById('skinfont') || {}).href || '', track: track && vis(track) ? cs(track).backgroundColor : null };
});

let SHAPE = 'studio'; // skins({ shape }): run under one piece shape (run.mjs runs it under both)
export async function skins({ url, browser, shape = 'studio' }) {
  SHAPE = shape;
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) console.log('skins: CT_BACKUP not set or not found: Today has no plan (no Start button) and the drill is the puzzles screen');
  const L = curLook(); let fails = 0;
  const check = (dev, name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${dev}: ${name}${ok || !extra ? '' : '  <= ' + String(extra).slice(0, name === 'run finished' ? 900 : 260)}`); if (!ok) fails++; };
  const he = (await import('../js/i18n-he.js').catch(() => ({ HE: {} }))).HE || {};
  const N = tokens('neon');

  for (const phone of [true, false]) for (const lang of ['en', 'he']) {
    const vp = phone ? 'phone' : 'computer', dev = vp + '-' + lang, en = lang === 'en', sfx = vp + (en ? '' : '-he');
    if (process.env.CT_ONLY && !process.env.CT_ONLY.split(',').includes(dev)) continue;
    console.log(`\n-- ${dev} (look ${L}) --`);
    // a light browser with the mode set to Dark: the mode decides, not the browser and not the set
    const { page, ctx, close } = await launch({ phone, lang, baseURL: url, browser, look: L, scheme: 'light', mode: 'dark', shape: SHAPE });
    const errs = errors(page);
    const go = async (hash, ms = 1500) => { await page.evaluate(h => { location.hash = h; }, hash); await sleep(ms); };
    const pick = async id => { await go('settings-board', 1300); await page.click(`#setcard [data-set="${id}"]`); await sleep(500); };
    const pickMode = async v => { await go('settings-look', 900); await page.click(`#modeopts .opt[data-v="${v}"]`); await sleep(300); };
    const drill = backup ? 'deck' : 'tactics';
    // Today, a drill (after "Show answer", its primary button), Settings (the switch's track is its brand control; it has no tab bar), Profile, and Learn, which checks the tabs with Today
    const screens = async () => {
      const r = {};
      for (const [k, hash] of [['today', 'today'], ['drill', drill], ['settings', 'settings-board'], ['me', 'me'], ['learn', 'learn']]) {
        await go(hash, k === 'today' ? 2000 : 2200); r[k] = await look(page); r[k].hs = (await noHorizontalScroll(page)).ok;
        if (k === 'drill' && await page.$('#hint')) { await page.click('#hint'); await page.click('#hint'); await sleep(1500); const a = await look(page); r[k].btn = a.btn; r[k].btnT = a.btnT; }
        if (k === 'settings') { await page.evaluate(() => document.querySelector('[data-sw="setSkin"]')?.scrollIntoView({ block: 'center' })); await sleep(200); r[k].track = (await look(page)).track; }
      }
      return r;
    };
    try {
      await openApp(page, 'today', { wait: 1500 });
      if (backup) {
        await (await page.$('#bkin3 input[type=file]')).setInputFiles(backup);
        await page.waitForFunction(() => window.__backupLoaded, null, { timeout: 90000 }); await sleep(1500);
        if (await page.$('#rx')) { await page.click('#rx'); await sleep(700); }
      }
      // ---- the look alone (the baseline)
      const base = await screens();
      check(dev, 'no skin before a set is picked', ['today', 'drill', 'settings', 'me', 'learn'].every(k => !base[k].skin), '');
      // ---- Neon
      await pick('neon');
      const st = await page.evaluate(() => ({ skin: document.documentElement.dataset.skin, theme: document.documentElement.dataset.theme, sw: document.querySelector('[data-sw="setSkin"]')?.getAttribute('aria-checked') }));
      const set = await page.evaluate(() => ({ sw: document.querySelector('[data-sw="setSkin"]')?.getAttribute('aria-checked'), swText: document.querySelector('[data-sw="setSkin"] b')?.textContent.trim() }));
      const galleryEnglish = en ? [] : await visibleEnglish(page, [], '#setcard');
      await go('settings-look', 900); // the colours are on Look and text
      Object.assign(set, await page.evaluate(() => { const b = document.getElementById('modeby'); return { shown: b && !b.hidden, text: b ? b.textContent.trim() : '', dis: [...document.querySelectorAll('#modeopts .opt')].map(o => o.disabled), on: document.querySelector('#modeopts .opt.on')?.dataset.v }; }));
      check(dev, 'picking Neon puts its skin on at once, dark (the mode) in a light browser', st.skin === 'neon' && st.theme === 'dark', JSON.stringify(st));
      check(dev, `the switch "${en ? 'Match the app to the set' : he['Match the app to the set']}" is under the gallery, on`, set.sw === 'true' && set.swText === (en ? 'Match the app to the set' : he['Match the app to the set']), JSON.stringify(set));
      check(dev, 'Colours: Dark marked, the three options on (the set no longer decides the mode)', !set.shown && set.on === 'dark' && set.dis.every(d => !d) && set.dis.length === 3, JSON.stringify(set));
      if (!en) { const t = [...galleryEnglish, ...await visibleEnglish(page, [], '#lookcard')]; check(dev, 'no English in the Look card and the gallery', t.length === 0, t.slice(0, 4).join(' | ')); }
      const sk = await screens();
      for (const k of ['today', 'drill', 'settings', 'me', 'learn']) {
        const s = sk[k], b = base[k];
        check(dev, `${k}: the background is Neon's`, s.skin === 'neon' && s.body === rgb(N['--bg']) && s.scheme === 'dark', `${s.body} vs ${rgb(N['--bg'])} ${s.scheme}`);
        if (s.btn || b.btn) check(dev, `${k}: a primary button ("${s.btnT}") is Neon's brand`, s.btn === rgb(N['--brand']), `${s.btn} vs ${rgb(N['--brand'])}`);
        if (s.tab || b.tab) check(dev, `${k}: the tab bar's active colour is Neon's${L === 'club' ? ' (--ink)' : ''}`, s.tab !== b.tab && (L === 'club' ? s.tab === rgb(N['--ink']) : Object.values(N).some(v => /^#[0-9a-f]{6}$/i.test(v) && rgb(v) === s.tab)), `${s.tab} (without: ${b.tab})`);
        check(dev, `${k}: no horizontal scroll`, s.hs, '');
        check(dev, `${k}: no text under 12px`, s.small.length === 0, s.small.slice(0, 3).join(' | '));
        if (b.board) check(dev, `${k}: the board is as wide as without the skin`, s.board === b.board, `${s.board} vs ${b.board}`);
      }
      check(dev, "settings: the switch's track (its brand control) is Neon's brand", sk.settings.track === rgb(N['--brand']) && sk.settings.track !== base.settings.track, `${sk.settings.track} (without: ${base.settings.track})`);
      check(dev, (backup ? 'Today and the drill' : 'one screen') + ' had a primary button to check', backup ? !!(sk.today.btn && sk.drill.btn) : ['today', 'drill', 'me'].some(k => sk[k].btn), JSON.stringify(['today', 'drill', 'me'].map(k => sk[k].btnT)));
      check(dev, 'the tab bar was checked on Today and Learn', !!(sk.today.tab && sk.learn.tab), '');
      check(dev, `headings take Neon's font ("${SKINS.neon.font}"), body text keeps the look's`, first(sk.today.h1) === SKINS.neon.font && first(sk.today.bodyFont) === LOOK_FONT[L][1] && sk.today.font === skinFontHref('neon'), `${sk.today.h1} | ${sk.today.bodyFont} | ${sk.today.font}`);
      if (process.env.CT_NET) {
        const loaded = await page.evaluate(async f => { await document.fonts.ready; await new Promise(r => setTimeout(r, 1500)); return [...document.fonts].some(x => x.family.replace(/"/g, '') === f && x.status === 'loaded'); }, SKINS.neon.font);
        check(dev, `CT_NET: document.fonts has ${SKINS.neon.font} loaded`, loaded, '');
      }
      await go('today', 1800); await shot(page, `skin-neon-today-${sfx}`); await go(drill, 2200); await shot(page, `skin-neon-drill-${sfx}`);
      await go('settings-board', 1300); await page.evaluate(() => document.querySelector('[data-sw="setSkin"]').scrollIntoView({ block: 'end' })); await sleep(300); await shot(page, `skin-neon-settings-${sfx}`);
      await page.evaluate(() => window.scrollTo(0, 0)); await sleep(200); await shot(page, `skin-neon-colours-${sfx}`);
      // ---- the switch off: the look's colours, mode and fonts; the set's pieces stay
      await page.click('[data-sw="setSkin"]'); await sleep(500);
      const off = await page.evaluate(() => ({ skin: document.documentElement.dataset.skin || '', theme: document.documentElement.dataset.theme || '', set: JSON.parse(localStorage.getItem('prefs1')), font: !!document.getElementById('skinfont'), svg: document.querySelector('.setprev svg.cm-chessboard')?.dataset.set }));
      check(dev, 'switch off: no skin, the mode stays, the set stays on the board', !off.skin && off.theme === 'dark' && off.set.setSkin === false && off.set.set === 'neon' && off.svg === 'neon' && !off.font, JSON.stringify({ ...off, set: undefined }));
      const back = await screens();
      for (const k of ['today', 'drill', 'settings', 'me', 'learn']) {
        const s = back[k], b = base[k];
        check(dev, `${k}: switch off restores the look's colours (background, button, active tab)`, s.body === b.body && s.btn === b.btn && s.tab === b.tab && s.scheme === b.scheme && (k !== 'settings' || !s.track), JSON.stringify({ body: [s.body, b.body], btn: [s.btn, b.btn], tab: [s.tab, b.tab], scheme: [s.scheme, b.scheme] }));
      }
      check(dev, "switch off: the headings take the look's font again", first(back.today.h1) === LOOK_FONT[L][0] || first(back.today.h1) === first(base.today.h1), `${back.today.h1} vs ${base.today.h1}`);
      await go('settings-board', 1300); await page.click('[data-sw="setSkin"]'); await sleep(500);
      check(dev, 'switch on again: Neon is back', await page.evaluate(() => document.documentElement.dataset.skin === 'neon' && document.documentElement.dataset.theme === 'dark'), '');
      // ---- the mode does not follow the set: Marble (drawn light) is dark while the mode is Dark, in this light browser
      await page.click('#setcard [data-set="marble"]'); await sleep(500);
      const mb = await page.evaluate(() => ({ skin: document.documentElement.dataset.skin, theme: document.documentElement.dataset.theme, body: getComputedStyle(document.body).backgroundColor }));
      await go('settings-look', 900); mb.on = await page.evaluate(() => document.querySelector('#modeopts .opt.on')?.dataset.v); await go('settings-board', 900);
      check(dev, 'Marble: dark with the mode on Dark, its dark background', mb.skin === 'marble' && mb.theme === 'dark' && mb.on === 'dark' && mb.body === rgb(tokens('marble', 'dark')['--bg']), JSON.stringify(mb));
      // the look's own set and Classic carry no skin
      for (const id of ['look', 'classic']) { await page.click(`#setcard [data-set="${id}"]`); await sleep(400); check(dev, `"${id}" carries no skin`, await page.evaluate(() => !document.documentElement.dataset.skin), ''); }

      // ---- the shots: every set's Today (phone English: all 20; phone Hebrew: 6; computer English: 4)
      const list = vp === 'phone' && en ? (process.env.CT_SKINS ? process.env.CT_SKINS.split(',') : SKIN_IDS) : vp === 'phone' ? SHOT_HE : en ? SHOT_PC : [];
      for (const id of list) {
        await pick(id); await pickMode(SKINS[id].mode); await go('today', 1800); // its preferred mode (the shots as before)
        const r = await look(page);
        check(dev, `${id}: Today in its skin (${SKINS[id].mode}), no horizontal scroll, no text under 12px`, r.skin === id && r.theme === SKINS[id].mode && r.body === rgb(tokens(id, SKINS[id].mode)['--bg']) && first(r.h1) === SKINS[id].font && (await noHorizontalScroll(page)).ok && r.small.length === 0, JSON.stringify({ skin: r.skin, theme: r.theme, body: r.body, h1: r.h1, small: r.small.slice(0, 2) }));
        await page.evaluate(() => document.fonts.ready); await sleep(300);
        await shot(page, `skin-${id}-today-${sfx}`);
      }

      // ---- a reload keeps the skin, and the first paint (before app.js) already has it (no flash of the look)
      if (vp === 'phone' && en) {
        await pick('neon'); await pickMode('dark');
        await ctx.route(/\/js\/app\.js/, r => r.abort());
        const p2 = await ctx.newPage(); await p2.goto('/?dev#today'); await sleep(500);
        const fp = await p2.evaluate(() => ({ skin: document.documentElement.dataset.skin, theme: document.documentElement.dataset.theme, bg: getComputedStyle(document.documentElement).backgroundColor, meta: document.querySelector('meta[name=theme-color]').content, font: document.getElementById('skinfont')?.href, co: document.getElementById('skinfont')?.crossOrigin }));
        check(dev, 'the first paint (before the app runs) has the skin, its mode, its background and its font link', fp.skin === 'neon' && fp.theme === 'dark' && fp.bg === rgb(SKINS.neon.bg.dark) && fp.meta === SKINS.neon.bg.dark && fp.font === skinFontHref('neon') && fp.co === 'anonymous', JSON.stringify(fp));
        await p2.close(); await ctx.unroute(/\/js\/app\.js/);
        const p3 = await ctx.newPage(); await p3.goto('/?dev#settings'); await p3.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 }); await sleep(900);
        const rl = await p3.evaluate(() => ({ skin: document.documentElement.dataset.skin, theme: document.documentElement.dataset.theme, h: getComputedStyle(document.documentElement).backgroundColor }));
        check(dev, "after a reload the app keeps Neon (and the boot colour gives way to the skin's page colour)", rl.skin === 'neon' && rl.theme === 'dark' && [rgb(N['--band']), rgb(N['--bg'])].includes(rl.h), JSON.stringify(rl));
        await p3.close();
      }
    } catch (e) { check(dev, 'run finished', false, e.stack || e); }
    check(dev, 'no console errors', errs.list.length === 0, errs.list.slice(0, 2).join(' | '));
    await close();
  }
  console.log(fails ? `\nskins: ${fails} FAILED` : '\nskins: all passed');
  return fails;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const s = await serve(); const browser = await chromium.launch();
  const n = await skins({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
