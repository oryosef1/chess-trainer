// Shared Playwright helpers for the e2e files.
import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { watchScript, checkWatched } from './hecheck.mjs';
// what every Hebrew session showed wrong (a move not isolated left-to-right, a banned word, a wrong plural): run.mjs prints it and fails on it
export const HE_WATCH = new Map();

const HERE = fileURLToPath(new URL('.', import.meta.url));
export const SHOTS = join(HERE, 'shots');

export const ROUTES = 'today,train,openings,games,me,settings,settings-training,settings-board,settings-look,settings-sound,settings-games,settings-language,settings-data,settings-engine,caro,dragon,white,dtree,grtree,najdorf,spar,scout,surprise,lessons,endgames,tactics,rush,vision,blind,models,trades,rookend,rookc,refute,convert,deck,play,analysis,week,roast,trophies,villains,me-spots,me-weeks,me-ratings,me-level,me-lines,me-data,import,boss,patterns'.split(',');

// The look every file runs under: CT_LOOK=club|arcade|study|classic (default club). The helpers seed prefs1 before load (only when the page has none yet,
// so a test that changes a setting and reloads keeps it): lookAsked true (no picker) and the look. look: null seeds nothing (the picker tests).
export const curLook = () => process.env.CT_LOOK || 'club';
export const seedLook = (ctx, { look = curLook(), mode = 'auto', prefs = {} } = {}) => look === null ? Promise.resolve()
  : ctx.addInitScript(p => { try { if (!localStorage.getItem('prefs1')) localStorage.setItem('prefs1', JSON.stringify(p)); } catch (e) { /* none */ } }, { lookAsked: true, look, mode, ...prefs });

// -> { browser, ctx, page, close }. phone = 390x844 touch; otherwise 1280x900. lang 'en' | 'he'.
// wide: the 3440x1440 monitor; sw 'allow': the service worker runs (the offline tests)
// leadin: seeds the lead-in pref ('auto' = the known start plays itself, as every older test expects; null = the app's default, "I play them": e2e/leadin.mjs)
// shape: seeds the piece-shape pref ('studio' for the files that check the sets' own sprites; none = the app's default, classic)
export async function launch({ phone = false, lang = 'en', baseURL, browser, look = curLook(), mode = 'auto', scheme, shape, prefs = {}, wide = false, sw = 'block', leadin = 'auto' } = {}) {
  const br = browser || await chromium.launch();
  const ctx = await br.newContext(phone
    ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, serviceWorkers: sw, baseURL, ...(scheme ? { colorScheme: scheme } : {}) }
    : { viewport: wide ? { width: 3440, height: 1440 } : { width: 1280, height: 900 }, serviceWorkers: sw, baseURL, ...(scheme ? { colorScheme: scheme } : {}) });
  await seedLook(ctx, { look, mode, prefs: { ...(leadin ? { leadin } : {}), ...(shape ? { shape } : {}), ...prefs } });
  await ctx.addInitScript(l => { try { localStorage.setItem('lang', l); } catch (e) { /* none */ } }, lang);
  if (lang === 'he') await ctx.addInitScript(watchScript());
  const page = await ctx.newPage();
  return { browser: br, ctx, page, close: async () => {
    if (lang === 'he') { try { for (const m of checkWatched(await page.evaluate(() => window.__hewatch || {}))) HE_WATCH.set(m, (HE_WATCH.get(m) || 0) + 1); } catch (e) { /* page already closed */ } }
    await ctx.close(); if (!browser) await br.close(); } };
}

// Open the app in dev (memory) mode at #hash and wait until the first screen has rendered.
// caro: switch the Caro-Kann tree back on (it is off in both legacy profiles), for the tests of its content (?dev&caro)
// motion: the animations run under webdriver too (?dev&motion), for e2e/motion.mjs
// repair: the one-time repair of short engine lines runs in memory mode too (?dev&repair), for e2e/pvfix.mjs
export async function openApp(page, hash = 'today', { wait = 900, caro = false, motion = false, repair = false } = {}) {
  const base = page.context()._options?.baseURL || '';
  await page.goto(`${base}/?dev${caro ? '&caro' : ''}${motion ? '&motion' : ''}${repair ? '&repair' : ''}#${hash}`);
  await page.waitForFunction(() => window.__boot === '' && document.querySelector('#view')?.children.length > 0, null, { timeout: 30000 });
  await page.waitForTimeout(wait);
}

// Load a backup file through the app's own dev import (the "Bring over your progress" input on Today, else Settings).
export async function loadBackup(page, file) {
  const seeIn = async (hash, sel) => {
    await page.evaluate(h => { location.hash = h; }, hash); await page.waitForTimeout(700);
    const el = await page.$(sel + ' input[type=file]'); return el;
  };
  let input = await seeIn('today', '#bkin3');
  if (!input) input = await seeIn('settings-data', '#bkin2');
  if (!input) throw new Error('no backup input found on Today or the data page of Settings');
  await input.setInputFiles(file);
  await page.waitForFunction(() => window.__backupLoaded, null, { timeout: 60000 }); // set by loadBackupMemory in app.js
  await page.evaluate(() => { location.hash = 'today'; }); await page.waitForTimeout(800);
  return page.evaluate(() => window.__backupLoaded);
}

// The owner's Alapin left the daily plan when the Open Sicilian took its place (2026-12-22): the suites that drill its lines switch it back on, on
// the Openings page, as he would (a profile with no Alapin of its own has no switch, and nothing happens)
export async function alapinOn(page) {
  await page.evaluate(() => { location.hash = 'openings'; }); await page.waitForTimeout(700);
  const off = await page.$('#alapinsw[aria-checked="false"]');
  if (off) {   // (the switch sits behind "More" at the bottom of Openings)
    await page.evaluate(() => { const d = document.querySelector('#opmore'); if (d && !d.open) d.querySelector('summary').click(); }); await page.waitForTimeout(300);
    await off.click(); await page.waitForTimeout(300);
  }
  await page.evaluate(() => { location.hash = 'today'; }); await page.waitForTimeout(800);
}

// ids used by more than one element of the page: a script that looks one up by id finds the wrong one
export const twiceIds = page => page.evaluate(() => { const n = new Map(); for (const e of document.querySelectorAll('[id]')) n.set(e.id, (n.get(e.id) || 0) + 1); return [...n].filter(([, c]) => c > 1).map(([id]) => id); });

const IGNORED_ERR = /service ?worker|serviceWorker|sw\.js/i;
// Collect page errors and console errors. -> { list, clear() }
export function errors(page) {
  const list = [];
  page.on('pageerror', e => { if (!IGNORED_ERR.test(e.message)) list.push('pageerror: ' + e.message + ' at ' + ((e.stack || '').match(/[\w-]+\.js:\d+:\d+/g) || []).slice(0, 3).join(' < ')); });
  page.on('console', m => { if (m.type() === 'error' && !IGNORED_ERR.test(m.text())) list.push('console: ' + m.text().slice(0, 300)); });
  page.on('requestfailed', r => { /* network blips (fonts, CDN) are not app errors */ });
  return { list, clear: () => { list.length = 0; } };
}

export const noHorizontalScroll = async page => {
  const r = await page.evaluate(() => {
    const d = document.documentElement;
    const ok = d.scrollWidth <= d.clientWidth + 1 && document.body.scrollWidth <= d.clientWidth + 1;
    let culprit = '';
    if (!ok) { // the first visible element sticking out on the right (not inside a box that scrolls by itself)
      for (const e of document.querySelectorAll('body *')) {
        const b = e.getBoundingClientRect(); if (b.width === 0 || b.right <= d.clientWidth + 1 || e.closest('svg') ) continue;
        let p = e.parentElement, boxed = false; while (p && p !== document.body) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden' || o === 'clip') { boxed = true; break; } p = p.parentElement; }
        if (!boxed) { culprit = `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}.${String(e.className).split(' ').join('.')} right=${Math.round(b.right)} "${(e.textContent || '').trim().slice(0, 30)}" in ${e.parentElement.tagName.toLowerCase()}.${String(e.parentElement.className).split(' ').join('.')} ${e.parentElement.outerHTML.slice(0, 200).replace(/\n/g, ' ')}`; break; }
      }
    }
    return { ok, scrollWidth: d.scrollWidth, clientWidth: d.clientWidth, culprit };
  });
  if (!r.ok && r.culprit) console.log('  horizontal scroll caused by: ' + r.culprit);
  return r;
};

export async function shot(page, name) {
  mkdirSync(SHOTS, { recursive: true });
  const path = join(SHOTS, name.replace(/[^\w.-]+/g, '_') + '.png');
  await page.screenshot({ path, fullPage: false });
  return path;
}

// A name (an opponent, a site) is cut out of the line and the rest is still read: "Your game against <name>" is an English
// line, not a name. -> true when English words are left (moves and numbers masked).
export function englishLeft(s, ignore = []) {
  let t = s;
  for (const n of [...ignore].filter(Boolean).sort((a, b) => b.length - a.length))
    t = t.replace(new RegExp('(?<![\\p{L}\\p{N}_-])' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}\\p{N}_-])', 'giu'), '');
  t = t.replace(/\b(?:O-O(?:-O)?|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|[a-h]x[a-h][1-8][+#]?|[a-h][1-8][+#]?)\b/g, '').replace(/\d+/g, '');
  return /[A-Za-z]{3}/.test(t);
}

// The names of the opponents in the games the app holds now (a loaded backup has more than the seed file).
export const loadedOpponents = page => page.evaluate(() => [...new Set((window.__ct?.S?.games || []).map(g => String(g.opp || '')).filter(n => n.length >= 3))]);

// The English sentences still showing on the current screen in Hebrew mode (moves and numbers masked, board/move lists skipped).
export async function visibleEnglish(page, ignore = [], root = 'body') {
  const list = await page.evaluate(rootSel => {
    const SKIP = '.board, .moves, .linemoves, #seq, #lm, svg, textarea, input, script, style, [data-notr], #lines';
    const out = []; const w = document.createTreeWalker(document.querySelector(rootSel) || document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const n = w.currentNode, el = n.parentElement; if (!el || el.closest(SKIP)) continue;
      const s = n.nodeValue.trim(); if (!s || /[֐-׿]/.test(s)) continue;
      if (/[A-Za-z]{3}/.test(s)) out.push(s);
    }
    return out;
  }, root);
  if (!list.length) return [];
  const ign = [...ignore, ...await loadedOpponents(page)];
  return list.filter(s => englishLeft(s, ign)).map(s => s.slice(0, 120));
}

// The seed files name no opponent. A test about named games serves them with invented names, which the app takes as the games' own.
export const namedSeed = (games, prefix) => games.map((g, i) => ({ ...g, opp: `${prefix}_${i}`, term: String(g.term || '').replace(/^Opponent(?= won\b)/, `${prefix}_${i}`) }));
export const nameSeeds = target => target.route(/\/data\/games-seed(-bi-p)?\.json/, route => {
  const bini = /-bi-p/.test(route.request().url()), file = join(HERE, '..', 'data', `games-seed${bini ? '-bi-p' : ''}.json`);
  return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(namedSeed(JSON.parse(readFileSync(file, 'utf8')), bini ? 'foe' : 'rival')) });
});

let oppNames = null;
export function opponentNames() {
  if (!oppNames) {
    // (the seed names no opponent: the names on the screen are the ones the backup's own games carry)
    try { oppNames = [...new Set(JSON.parse(readFileSync(process.env.CT_BACKUP, 'utf8')).games.map(g => String(g.opp || '').toLowerCase()).filter(Boolean))]; } catch (e) { oppNames = []; }
  }
  return oppNames;
}

// Visit each route in a page that is already in Hebrew mode. -> Map(string -> Set(routes)); opponent usernames ignored.
export async function hebrewSweep(page, routes = ROUTES, { wait = 1200 } = {}) {
  const found = new Map(), ign = opponentNames();
  for (const r of routes) {
    await page.evaluate(h => { location.hash = h; }, r); await page.waitForTimeout(r === 'today' ? 2000 : wait);
    for (const s of await visibleEnglish(page, ign)) { const e = found.get(s) || new Set(); e.add(r); found.set(s, e); }
  }
  return found;
}

// Today (docs/specs/2026-12-22-ui-plan.md) shows four steps; what of each planner block fits today is read from the app itself
// (?dev: __ct.lastPlan, the parts of js/day.js). planBlock -> that block's entries, or null; startBlock starts its first session,
// as the main button does. The hours are in Settings.
export const planBlock = (page, blk) => page.evaluate(b => { const x = (window.__ct.lastPlan?.blocks || []).find(y => y.id === b);
  return x ? x.entries.map(e => ({ id: e.id, kind: e.kind, n: e.n, planned: e.planned, over: e.over, open: !!e.open, must: !!e.must, minutes: e.minutes })) : null; }, blk);
export async function startBlock(page, blk) {
  const ok = await page.evaluate(b => (window.__ct.lastPlan?.blocks || []).some(x => x.id === b && x.entries.some(e => (e.open || e.planned > 0) && (e.href || e.act))), blk);
  if (ok) await page.evaluate(b => window.__ct.startBlock(b), blk);
  return ok;
}
export async function setHours(page, h) {
  const go = async (to, wait) => { await page.evaluate(x => { location.hash = x; }, to); await page.waitForTimeout(wait); };
  await go('settings-training', 700); await page.click(`#hrsset button[data-h="${h}"]`); await page.waitForTimeout(200); await go('today', 700);
}

// A button of the game screens' top-bar menu (#rv-sum, #playhere, #analyze) with a real, hit-tested press: the menu is opened first when it holds it.
export async function tapMore(page, sel) { await barClick(page, sel, { tap: await page.evaluate(() => navigator.maxTouchPoints > 0) }); }
// A fold of the game screens, opened by a real press on its title (a fold he opened stays open for the session).
export async function openFold(page, id) { if (await page.$(`#${id}:not([open]) > summary`)) { await page.click(`#${id} > summary`); await page.waitForTimeout(300); } }
// The step screen's "More": the coach's heading, further lines and practise buttons; on a phone also the clocks, the graph and the move list.
export async function openRvMore(page) { if (await page.$('.rvmorefold:not([open]) > #rv-more')) { await page.click('#rv-more'); await page.waitForTimeout(400); } }

// Clicks `sel` as a finger would on a phone whose pinned board covers the top of the page and whose bar covers its bottom: the element is first put at
// two thirds of the screen (the page's own scrolling heuristics of a click try the top and the bottom edge, which are both covered there).
export const clickBand = async (page, sel) => { await page.evaluate(q => { const b = document.querySelector(q); if (b) window.scrollTo(0, b.getBoundingClientRect().top + scrollY - innerHeight * 0.66); }, sel); await page.waitForTimeout(300); await page.click(sel); };
// the analysis board's first engine line, played; on a phone the one line first opens the three (a tap on it)
export const clickLine = async page => {
  if (await page.$('#lines.one [data-l="0"]')) { await clickBand(page, '#lines [data-l="0"]'); await page.waitForSelector('#lines:not(.one) [data-l="0"]'); }
  return clickBand(page, '#lines [data-l="0"]');
};

// every text #msg showed from here on, and whether a question's options stood under it (a run's praise never may: e2e/leadin.mjs, cards.mjs)
export const watchMsg = page => page.evaluate(() => {
  window.__mo?.disconnect(); window.__msgs = [];
  window.__mo = new MutationObserver(() => { const t = document.querySelector('#msg')?.textContent || ''; if (t) window.__msgs.push([t, !!document.querySelector('#qopts')]); });
  window.__mo.observe(document.body, { subtree: true, childList: true, characterData: true });
});
export const msgsSaid = (page, re) => page.evaluate(s => (window.__msgs || []).filter(([t]) => new RegExp(s).test(t)), re.source);
// a top-bar button, wherever it is now: one that sits in the "..." menu gets the menu opened first
export async function barClick(page, sel, { tap = false, ...opt } = {}) {
  const h = await page.evaluateHandle(s => { const b = document.querySelector(s), m = b && b.closest('.tmenu[hidden]'); return m ? m.closest('.topbar').querySelector('.tmb') : null; }, sel);
  const tmb = h.asElement(), how = tap ? 'tap' : 'click';
  if (tmb) await tmb[how](opt);
  await page[how](sel, opt);
}
