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

export const ROUTES = 'today,train,openings,games,me,settings,caro,dragon,white,dtree,grtree,najdorf,spar,scout,surprise,lessons,endgames,tactics,rush,vision,blind,models,trades,rookend,rookc,refute,convert,deck,play,analysis,week,roast,trophies,villains,me-spots,me-weeks,me-ratings,me-level,me-lines,me-data,import,boss,patterns'.split(',');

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
// caro: switch the Caro-Kann tree back on (it is off for Or and Bini), for the tests of its content (?dev&caro)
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
  if (!input) input = await seeIn('settings', '#bkin2');
  if (!input) throw new Error('no backup input found on Today or Settings');
  await input.setInputFiles(file);
  await page.waitForFunction(() => window.__backupLoaded, null, { timeout: 60000 }); // set by loadBackupMemory in app.js
  await page.evaluate(() => { location.hash = 'today'; }); await page.waitForTimeout(800);
  return page.evaluate(() => window.__backupLoaded);
}

// Or's Alapin left the daily plan when the Open Sicilian took its place (2026-12-22): the suites that drill its lines switch it back on, on
// the Openings page, as he would (a profile with no Alapin of its own has no switch, and nothing happens)
export async function alapinOn(page) {
  await page.evaluate(() => { location.hash = 'openings'; }); await page.waitForTimeout(700);
  const off = await page.$('#alapinsw[aria-checked="false"]');
  if (off) { await off.click(); await page.waitForTimeout(300); }
  await page.evaluate(() => { location.hash = 'today'; }); await page.waitForTimeout(800);
}

const IGNORED_ERR = /service ?worker|serviceWorker|sw\.js/i;
// Collect page errors and console errors. -> { list, clear() }
export function errors(page) {
  const list = [];
  page.on('pageerror', e => { if (!IGNORED_ERR.test(e.message)) list.push('pageerror: ' + e.message); });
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

// The English sentences still showing on the current screen in Hebrew mode (moves and numbers masked, board/move lists skipped).
export async function visibleEnglish(page, ignore = [], root = 'body') {
  const list = await page.evaluate(rootSel => {
    const SKIP = '.board, .moves, .linemoves, #seq, #pmoves, #lm, svg, textarea, input, script, style, [data-notr], #lines';
    const out = []; const w = document.createTreeWalker(document.querySelector(rootSel) || document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const n = w.currentNode, el = n.parentElement; if (!el || el.closest(SKIP)) continue;
      const s = n.nodeValue.trim(); if (!s) continue;
      const t = s.replace(/\b(?:O-O(?:-O)?|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|[a-h]x[a-h][1-8][+#]?|[a-h][1-8][+#]?)\b/g, '').replace(/\d+/g, '');
      if (/[A-Za-z]{3}/.test(t) && !/[֐-׿]/.test(s)) out.push(s.slice(0, 120));
    }
    return out;
  }, root);
  return list.filter(s => !ignore.some(n => s.toLowerCase().includes(n)));
}

let oppNames = null;
export function opponentNames() {
  if (!oppNames) {
    try { oppNames = [...new Set(JSON.parse(readFileSync(join(HERE, '..', 'data', 'games-seed.json'), 'utf8')).map(g => String(g.opp || '').toLowerCase()).filter(Boolean))]; } catch (e) { oppNames = []; }
  }
  return oppNames;
}

// Visit each route in a page that is already in Hebrew mode. -> Map(string -> Set(routes)); opponent usernames ignored.
export async function hebrewSweep(page, routes = ROUTES, { wait = 1200 } = {}) {
  const found = new Map(), ign = opponentNames();
  for (const r of routes) {
    await page.evaluate(h => { location.hash = h; }, r); await page.waitForTimeout(r === 'today' ? 2000 : wait);
    for (const s of r === 'today' ? await todayEnglish(page, ign) : await visibleEnglish(page, ign)) { const e = found.get(s) || new Set(); e.add(r); found.set(s, e); }
  }
  return found;
}

// Today (docs/specs/2026-12-19-today-plan.md): each block is one line that opens on a tap (one open at a time, kept open across redraws);
// its Start is inside. The hours are a button in the header with a menu.
// (robust to a redraw: the block is found again by its data-blk each try, and it counts as open only when its tasks are on screen)
export async function openBlock(page, blk) {
  for (let k = 0; k < 4; k++) {
    const st = await page.evaluate(b => { const h = document.querySelector(`.plan .pbh[data-blk="${b}"]`), d = document.getElementById('pbb-' + b); return !h ? 'none' : h.getAttribute('aria-expanded') === 'true' && d && !d.hidden ? 'open' : 'closed'; }, blk);
    if (st === 'none') return false;
    if (st === 'open') return true;
    await page.click(`.plan .pbh[data-blk="${blk}"]`).catch(() => {});
    if (await page.waitForFunction(b => { const d = document.getElementById('pbb-' + b); return !!d && !d.hidden; }, blk, { timeout: 1500 }).then(() => true, () => false)) return true;
  }
  return false;
}
export async function startBlock(page, blk) {
  if (!(await openBlock(page, blk))) return false;
  await page.click(`#pbb-${blk} [data-go="${blk}"]`); return true;
}
export async function setHours(page, h) {
  await page.click('#hrsbtn'); await page.waitForTimeout(100);
  await page.click(`#hrs button[data-v="${h}"]`); await page.waitForTimeout(500);
}
// The English left on Today in Hebrew mode, with every block opened in turn (a closed block's tasks are hidden from a plain sweep).
// The block that was open is opened again at the end.
export async function todayEnglish(page, ignore = []) {
  const was = await page.evaluate(() => document.querySelector('.plan .pbh[aria-expanded="true"]')?.dataset.blk || null);
  const blks = await page.evaluate(() => [...document.querySelectorAll('.plan .pbh')].map(h => h.dataset.blk));
  const out = new Set(await visibleEnglish(page, ignore));
  for (const b of blks) { if (await openBlock(page, b)) for (const s of await visibleEnglish(page, ignore)) out.add(s); }
  if (was) await openBlock(page, was);
  else { const o = await page.$('.plan .pbh[aria-expanded="true"]'); if (o) { await o.click(); await page.waitForTimeout(150); } }
  return [...out];
}
// Today's rows: a block (its line and its tasks, open or not) or a single row (warm-up, rated games)
export const todayRows = page => page.evaluate(() => [...document.querySelectorAll('.plancard .list.plan > .pblock, .plancard .list.plan > .item')].map(r => {
  const h = r.classList.contains('pblock') ? r.querySelector('.pbh') : r;
  return { blk: h.dataset.blk || '', must: !!h.querySelector('.musttag'), tag: h.querySelector('.tag')?.textContent.trim() || '', text: r.textContent.replace(/\s+/g, ' ').trim(),
    sub: [...r.querySelectorAll('.sub > span')].map(s => ({ t: s.textContent.trim(), urg: s.classList.contains('urg'), must: s.classList.contains('mustc') })), chips: [...r.querySelectorAll('.sub > span')].map(c => c.textContent.trim()),
    over: r.querySelector('.over')?.textContent || '', open: h.getAttribute('aria-expanded') === 'true', wrapsTag: (h.querySelector('.tag')?.getBoundingClientRect().height || 0) > 40, lineH: Math.round(h.getBoundingClientRect().height) };
}));

// A button of the review's "⋯ More" sheet (#rv-sum, #playhere, #analyze) with a real, hit-tested tap. On a phone the sheet is closed until the bar's
// #rv-opts opens it; a computer shows the buttons in the text, and is tapped straight.
export async function tapMore(page, sel) {
  const touch = await page.evaluate(() => navigator.maxTouchPoints > 0), press = q => touch ? page.tap(q) : page.click(q); // (a computer context has no touch: a click)
  if (await page.evaluate(q => { const e = document.querySelector(q); return !!e && !e.checkVisibility(); }, sel) && await page.isVisible('#rv-opts')) { await press('#rv-opts'); await page.waitForTimeout(300); }
  await press(sel);
}

// Clicks `sel` as a finger would on a phone whose pinned board covers the top of the page and whose bar covers its bottom: the element is first put at
// two thirds of the screen (the page's own scrolling heuristics of a click try the top and the bottom edge, which are both covered there).
export const clickBand = async (page, sel) => { await page.evaluate(q => { const b = document.querySelector(q); if (b) window.scrollTo(0, b.getBoundingClientRect().top + scrollY - innerHeight * 0.66); }, sel); await page.waitForTimeout(300); await page.click(sel); };
export const clickLine = page => clickBand(page, '#lines [data-l="0"]'); // the analysis board's first engine line

// a top-bar button, wherever it is now: one that sits in the "..." menu gets the menu opened first
export async function barClick(page, sel, { tap = false, ...opt } = {}) {
  const h = await page.evaluateHandle(s => { const b = document.querySelector(s), m = b && b.closest('.tmenu[hidden]'); return m ? m.closest('.topbar').querySelector('.tmb') : null; }, sel);
  const tmb = h.asElement(), how = tap ? 'tap' : 'click';
  if (tmb) await tmb[how](opt);
  await page[how](sel, opt);
}
