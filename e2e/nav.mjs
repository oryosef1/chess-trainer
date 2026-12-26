// The navigation crawler. It walks the app the way a player does (taps, the header arrow, the bottom nav, the browser's Back and Forward)
// and checks, on phone (Pixel size) and a 3440x1440 desktop in English and on phone in Hebrew, with the private backup loaded:
//   (a) every screen has a visible way out (the header arrow or the nav) and taking it lands on a screen that is not the same one and not blank
//   (b) the browser's Back returns to the screen before, and Forward returns to this one; never a blank view, never a stale address
//   (c) every visible enabled button does something within 3 s (the address changes, the view changes, a dialog opens)
//   (d) leaving a session leaves the app usable: nothing "in session" at a top-level screen, no analysis board or leave bar left over, the nav works
//   (e) no console errors
// It starts at every top-level route, taps each button once (up to CT_NAV_CAP of a kind) to find the screens within two taps, and tests those too.
// Sparring (Stop, Keep playing, Analyse and back, Next line, Results) and a lesson are played by hand-written flows after the crawl.
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json node e2e/nav.mjs      (CT_NAV=phone-en,desktop-en,phone-he picks devices; CT_NAV_PART=crawl,flows)
// Findings are listed at the end as "device screen: what".
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Chess } from '../lib/chess.js';
import { seedLook, openApp, loadBackup, errors, alapinOn, barClick } from './helpers.mjs';

const PIXEL = { viewport: { width: 412, height: 915 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2.625 };
const DESK = { viewport: { width: 3440, height: 1440 } };
const DEVICES = [{ dev: 'phone-en', phone: true, lang: 'en' }, { dev: 'desktop-en', phone: false, lang: 'en' }, { dev: 'phone-he', phone: true, lang: 'he' }];
const TOP = ['today', 'train', 'openings', 'games', 'me'];
const ROUTES = (process.env.CT_ROUTES || 'today,train,openings,games,me,dayplay,daydone,extras,puzzles,settings,settings-training,settings-board,settings-look,settings-sound,settings-games,settings-language,settings-data,settings-engine,caro,white,dtree,spar,scout,surprise,prep,lessons,endgames,tactics,rush,vision,blind,models,trades,rookend,refute,convert,deck,play,analysis,week,roast,trophies,villains,me-spots,me-weeks,me-ratings,me-level,me-lines,me-data,import,boss,patterns,tr-mine').split(',');
const DESTRUCTIVE = /sign ?out|log ?out|delete|erase|wipe|remove all|clear (all|data|progress)|reset (all|progress|everything|my)|forget|התנתק|מחק|אפס/i;
const SKIP_BTN = '.x, .tmb, .tabs *, #langs *, #engcard *, .lookopt, [data-l], [data-eng], .bsz, .flip, .ana';
const sleep = (page, ms) => page.waitForTimeout(ms);

// ---- in the page ----
// the visible, enabled buttons of the screen (or of the analysis board over it), tagged data-nvi, and what the screen is
const PROBE = skip => {
  const vis = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); const dt = e.closest('details'); if (dt && !dt.open && !e.closest('summary')) return false; return r.width > 1 && r.height > 1 && cs.visibility !== 'hidden' && cs.display !== 'none' && !e.closest('[hidden], [inert]') && cs.pointerEvents !== 'none'; };
  const root = document.querySelector('#anaview') || document.querySelector('#view');
  for (const e of document.querySelectorAll('[data-nvi]')) e.removeAttribute('data-nvi');
  const btns = [...root.querySelectorAll('button, [role="button"], a.item, a.btn')].filter(e => !e.disabled && e.getAttribute('aria-disabled') !== 'true' && vis(e) && !e.matches(skip) && !e.closest('.topbar') && e.getAttribute('aria-pressed') !== 'true' && e.getAttribute('aria-checked') !== 'true' && !e.classList.contains('on') && !e.matches('.sndplay, [data-play]'));
  const seen = new Map(); const list = [];
  btns.forEach((e, i) => {
    const text = (e.getAttribute('aria-label') || e.innerText || e.id || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    const n = seen.get(text) || 0; seen.set(text, n + 1); e.setAttribute('data-nvi', String(i));
    list.push({ i, text, n, id: e.id || '', kind: e.tagName.toLowerCase() + '.' + [...e.classList].filter(c => c !== 'on' && c !== 'alt').join('.') + (e.id ? '#' + e.id : e.dataset.sc ? '[sc]' : '') });
  });
  const title = (document.querySelector('.topbar .tt b') || document.querySelector('#view h1, #view h2, #anaview h1') || {}).textContent || '';
  const x = document.querySelector('.topbar .x') || document.querySelector('#rx') || document.querySelector('#view .t2back'), tabs = document.querySelector('.tabs');
  const tabsVis = !!tabs && vis(tabs) && [...tabs.querySelectorAll('a')].some(a => vis(a));
  const len = (root.innerText || '').trim().length, skel = !!root.querySelector('.skel, .m-skel'); // (.m-skel: js/motion.js, the loading shapes)
  const hb = document.querySelector('.topbar .home, #rhome'), home = !!hb && (vis(hb) || !!hb.closest('.tmenu') && vis(hb.closest('.topbar').querySelector('.tmb')));
  return { home, hash: location.hash, title: title.trim().slice(0, 50), len, skel, btns: list, x: !!x && vis(x), tabs: tabsVis, ana: !!document.querySelector('#anaview'), lang: document.documentElement.lang };
};
// a cheap fingerprint of everything on the page, to see that a tap changed something
const SIG = () => { const s = location.hash + '|' + document.body.innerHTML + '|' + (window.__tb && window.__tb.fen ? window.__tb.fen() : ''); let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h + ':' + s.length; };
const HEALTH = () => {
  const st = window.__ct && window.__ct.navState ? window.__ct.navState() : {};
  return { ...st, leavebar: !!document.getElementById('leavebar'), anaview: !!document.getElementById('anaview'), viewHidden: !!document.getElementById('view').hidden, roasting: document.body.classList.contains('roasting') && !document.getElementById('roast') };
};

// run.mjs: 'nav' is the crawl, 'nav-flows' the hand-played flows; node e2e/nav.mjs runs both
export const navCrawl = a => nav({ ...a, parts: ['crawl'] });
export const navFlows = a => nav({ ...a, parts: ['flows'] });
export async function nav({ url, browser, parts: parts0 = null }) {
  const backup = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
  if (!backup) { console.log('nav: CT_BACKUP is not set'); return 1; }
  const only = process.env.CT_NAV ? process.env.CT_NAV.split(',') : null, parts = process.env.CT_NAV_PART ? process.env.CT_NAV_PART.split(',') : parts0 || ['crawl', 'flows'];
  const cap = +(process.env.CT_NAV_CAP || 1), d0cap = +(process.env.CT_NAV_D0 || 10), d1cap = +(process.env.CT_NAV_D1 || 4);
  const fails = []; let flowTurn = Promise.resolve();
  const report = (dev, where, what) => { fails.push(`${dev} ${where}: ${what}`); console.log(`FAIL ${dev} ${where}: ${what}`); };

  async function device(D) {
    const { dev } = D;
    const ctx = await browser.newContext({ ...(D.phone ? PIXEL : DESK), serviceWorkers: 'block', baseURL: url });
    await seedLook(ctx, {}); await ctx.addInitScript(l => { try { localStorage.setItem('lang', l); } catch (e) { /* none */ } }, D.lang);
    await ctx.addInitScript(() => { Error.stackTraceLimit = 40; });
    const page = await ctx.newPage(); const errs = errors(page);
    let curWhere = '';
    page.on('pageerror', e => { if (!/service ?worker/i.test(e.message)) console.log(`  pageerror at ${dev} ${curWhere}: ${e.message} ${(e.stack || '').split('\n').slice(1, 14).join(' | ')}`); });
    let dialogs = 0, popups = 0, reloads = 0, chooser = 0;
    page.on('dialog', d => { dialogs++; d.dismiss().catch(() => {}); });
    page.on('popup', p => { popups++; p.close().catch(() => {}); });
    page.on('filechooser', () => { chooser++; });
    page.on('load', () => { if (booted) reloads++; });
    let booted = false;
    const boot = async () => { booted = false; await openApp(page, 'today'); await loadBackup(page, backup); await alapinOn(page); booted = true; };
    const probe = () => page.evaluate(PROBE, SKIP_BTN), sig = () => page.evaluate(SIG), health = () => page.evaluate(HEALTH);
    const key = p => p.hash + '|' + p.title;
    const settle = async (ms = 600) => { await sleep(page, ms); for (let k = 0; k < 20; k++) { const p = await probe(); if (!p.skel) return p; await sleep(page, 250); } return probe(); };
    const goHash = async h => { await page.evaluate(x => { if (location.hash === '#' + x) dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = x; }, h); return settle(); }; // (the same address again draws the screen fresh)
    // (a screen that draws itself again, as Today does when its data arrives, drops the tags: find the button again by its text and tap it)
    const tapBtn = async (b, timeout = 3000) => {
      try { return await page.click(`[data-nvi="${b.i}"]`, { timeout: Math.min(timeout, 1500) }); }
      catch (e) { const p = await probe(); const c = p.btns.find(x => x.text === b.text && x.n === b.n); if (!c) throw e; return page.click(`[data-nvi="${c.i}"]`, { timeout }); }
    };
    const findBtn = async (text, n) => { const p = await probe(); return p.btns.filter(b => b.text === text)[n] || null; };
    // a path: the address to start at, then the taps
    async function openPath(path) {
      let p = null;
      for (const st of path) {
        // (an address typed in from inside a step of Today's plan would carry the plan with it: a player passes a tab, so does the walk)
        if (st.hash !== undefined) { if (await page.evaluate(() => !!window.__ct?.S.fromPlan)) await goHash('today'); p = await goHash(st.hash); }
        else {
          p = await probe(); const b = p.btns.find(x => x.text === st.text && x.n === st.n); if (!b) return null;
          await tapBtn(b).catch(() => {}); p = await settle(900);
        }
      }
      return p;
    }
    async function recover() { try { await boot(); } catch (e) { report(dev, 'recover', e.message.split('\n')[0]); } }

    // ---- (d) the app is usable after a session: called on top-level screens ----
    async function checkHealth(where, p) {
      const h = await health(); const bad = [];
      if (TOP.includes(p.hash.slice(1))) {
        if (h.inSession) bad.push('inSession is still ' + h.inSession); if (h.guard) bad.push('a leave guard is still set'); if (h.ana) bad.push('the analysis board is still marked open');
        if (!p.tabs) bad.push('the nav is not visible');
      }
      if (h.leavebar) bad.push('the leave bar is still up'); if (h.anaview) bad.push('an analysis board is still in the page'); if (h.viewHidden) bad.push('the view is hidden'); if (h.roasting) bad.push('the page is still in roast mode');
      if (bad.length) report(dev, where, '(d) ' + bad.join('; '));
    }
    // a tab tap still works from here
    async function tabWorks(where) {
      const p = await probe(); if (!p.tabs) return;
      const to = p.hash === '#train' ? 'games' : 'train';
      await page.click(`.tabs a[href="#${to}"]`, { timeout: 3000 }).catch(() => {}); const q = await settle(500);
      if (q.hash !== '#' + to || q.len < 30) report(dev, where, `(d) the nav tab to ${to} did not work (landed on ${q.hash})`);
    }

    // ---- one screen: (a) a way out, (b) Back and Forward, (c) its buttons ----
    async function testScreen(node, { buttons, cap: bcap }) {
      const where = `${node.name}`; curWhere = where;
      let p = await openPath(node.path); if (!p) { console.log(`skip ${dev} ${where}: could not reopen`); return []; }
      const k0 = key(p), children = [];
      if (p.len < 30 || p.skel) report(dev, where, '(a) the screen is blank');
      // (a) a way out
      if (!p.x && !p.tabs) report(dev, where, '(a) no way out: no header arrow and no nav' + (p.ana ? ' (analysis board)' : ''));
      else {
        const parent = node.parentKey;
        if (p.x) await page.click('.topbar .x, #rx, #view .t2back', { timeout: 3000 }).catch(e => report(dev, where, '(a) the header arrow cannot be tapped: ' + e.message.split('\n')[0]));
        else { const to = p.hash === '#today' ? 'train' : 'today'; await page.click(`.tabs a[href="#${to}"]`, { timeout: 3000 }).catch(() => {}); }
        const q = await settle(900);
        if (key(q) === k0 && !(p.x && node.path.length > 1)) report(dev, where, `(a) the way out lands on the same screen (${q.hash})`);
        else if (q.len < 30 || q.skel) report(dev, where, `(a) the way out lands on a blank view (${q.hash})`);
        else if (p.x && parent && node.strict !== false && key(q) !== parent && node.path.length > 1) report(dev, where, `(a) the header arrow went to "${key(q)}", not to where he came from "${parent}"`);
        await checkHealth(where + ' after its way out', q);
        if (TOP.includes(q.hash.slice(1))) await tabWorks(where + ' after its way out');
      }
      // (h) Home: from here to Today in one tap (the house in the top bar, or the Today tab), with the app usable after it
      if (node.path.length || true) {
        const hp = await openPath(node.path);
        if (hp && hp.hash !== '#today') {
          if (!hp.home && !hp.tabs) report(dev, where, '(h) no Home button and no nav: no way to Today in one tap');
          else {
            if (hp.home) await barClick(page, '.topbar .home, #rhome', { timeout: 3000 }).catch(e => report(dev, where, '(h) Home cannot be tapped: ' + e.message.split('\n')[0]));
            else await page.click('.tabs a[href="#today"]', { timeout: 3000 }).catch(() => {});
            const q = await settle(900);
            if (q.hash !== '#today' || q.len < 30) report(dev, where, `(h) Home landed on ${q.hash} "${q.title}", not on Today`);
            await checkHealth(where + ' after Home', q); await tabWorks(where + ' after Home');
          }
        }
      }
      // (b) browser Back and Forward: from its parent screen, step in, Back, Forward
      {
        const par = node.path.slice(0, -1), last = node.path[node.path.length - 1];
        const pp = par.length ? await openPath(par) : await goHash('today');
        if (pp) {
          const pk = key(pp);
          const into = await openPath([last.hash !== undefined && !par.length ? { hash: last.hash } : last]);
          if (into && last.hash !== undefined && par.length === 0 && pk === key(into)) { /* the same address as the start: nothing to step back to */ }
          else if (into) {
            await page.goBack().catch(() => {}); const back = await settle(800);
            if (key(back) !== pk) report(dev, where, `(b) browser Back from it landed on "${key(back)}", not on the screen before "${pk}"`);
            else if (back.len < 30) report(dev, where, '(b) browser Back shows a blank view');
            else if (back.hash === '#spar-back') report(dev, where, '(b) browser Back shows a stale address ' + back.hash);
            await page.goForward().catch(() => {}); const fwd = await settle(800);
            if (fwd.len < 30 || fwd.skel) report(dev, where, `(b) browser Forward shows a blank view (${fwd.hash})`);
            else if (key(fwd) === pk) { /* Forward into a session that is gone: it stays on the screen he was on */ }
            else if (fwd.hash !== into.hash) report(dev, where, `(b) browser Forward landed on ${fwd.hash}, not on ${into.hash}`);
            else if (fwd.title !== into.title && !/^\d/.test(fwd.title)) report(dev, where, `(b) browser Forward shows "${fwd.title}", not "${into.title}"`);
          }
        }
      }
      // (c) every button does something
      if (buttons) {
        p = await openPath(node.path); if (!p) return children;
        const picked = [], per = new Map();
        for (const b of p.btns) { const c = per.get(b.kind) || 0; if (c >= bcap) continue; per.set(b.kind, c + 1); picked.push(b); }
        let fresh = true;
        for (const b of picked.slice(0, buttons)) {
          const q = fresh ? await openPath(node.path) : await probe(); if (!q) break; fresh = true;
          const bb = q.btns.find(x => x.text === b.text && x.n === b.n); if (!bb) continue;
          const ctl = `"${b.text || b.id || b.kind}"`; curWhere = where + ' / ' + ctl;
          const destructive = DESTRUCTIVE.test(b.text + ' ' + b.id);
          const s0 = await sig(), d0 = dialogs, p0 = popups, c0 = chooser, r0 = reloads;
          try { await tapBtn(bb, 2500); } catch (e) { report(dev, where, `(c) button ${ctl} cannot be tapped: ${(e.message.split('\n').find(l => /intercepts/.test(l)) || e.message.split('\n').find(l => /not visible|outside|detached|Timeout/.test(l)) || e.message.split('\n')[0]).trim()}`); continue; }
          let changed = false, after = null;
          for (let t = 0; t < 20 && !changed; t++) { await sleep(page, 150); if (reloads > r0 || dialogs > d0 || popups > p0 || chooser > c0) { changed = true; break; } if ((await sig()) !== s0) changed = true; }
          if (reloads > r0) { report(dev, where, `(c) button ${ctl} reloaded the page${destructive ? ' with no confirmation' : ''}`); await recover(); continue; }
          if (destructive) {
            if (!changed) { report(dev, where, `(c) destructive button ${ctl} did nothing, it should ask to confirm`); continue; }
            // a confirmation: native (dismissed) or on the page; cancel it, and he must still be here
            await sleep(page, 400);
            const label = await page.$eval(`[data-nvi="${bb.i}"]`, e => e.innerText.replace(/\s+/g, ' ').trim().slice(0, 40)).catch(() => null);
            if (label && label !== b.text) { fresh = true; continue; } // armed: the button now asks for a second tap
            const cx = await page.$$eval('button', bs => bs.filter(b => b.offsetParent && /cancel|stay|keep|no\b|not now|ביטול|הישאר/i.test(b.innerText)).map(b => b.innerText.trim()));
            if (cx.length) await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find(b => b.offsetParent && /cancel|stay|keep|no\b|not now|ביטול|הישאר/i.test(b.innerText)); if (b) b.click(); });
            else if (dialogs === d0) await page.keyboard.press('Escape');
            await sleep(page, 400); const z = await probe();
            if (key(z) !== key(q) && dialogs === d0) report(dev, where, `(c) destructive button ${ctl} acted at once (now on ${z.hash} ${z.title}) instead of asking`);
            continue;
          }
          if (!changed) { report(dev, where, `(c) dead button ${ctl} (${b.kind}): nothing changed in 3 s`); fresh = false; continue; }
          await sleep(page, 500); after = await probe(); if (after.skel) after = await settle(0); // (loading: it gets 5 s to draw, and must)
          if (after.len < 30 || after.skel) report(dev, where, `(c) button ${ctl} led to a blank view (${after.hash})`);
          else if (after.hash === '#spar-back') report(dev, where, `(c) button ${ctl} led to a stale address ${after.hash}`);
          fresh = true; // (anything that changed leaves state behind: a menu open, a toggle: the next button starts from a fresh screen)
          if (key(after) !== key(q)) children.push({ name: `${where} > ${b.text || b.id}`, path: [...node.path, { text: b.text, n: b.n }], parentKey: k0, key: key(after), strict: after.hash !== q.hash || (!q.x && after.x) });
        }
      }
      return children;
    }

    // ---- the crawl ----
    async function crawl() {
      const visited = new Set(), queue = [];
      for (const r of ROUTES) {
        const base = { name: r, path: [{ hash: r }], parentKey: null };
        const p = await goHash(r);
        if (p.len < 30) { report(dev, r, `(a) the route shows a blank view`); continue; }
        base.parentKey = null; visited.add(key(p));
        queue.push({ ...base, depth: 0, key: key(p) });
      }
      const n0 = queue.length; let done = 0;
      while (queue.length) {
        const node = queue.shift(); done++;
        if (TOP.includes(node.path[0].hash) && node.path.length === 1) { const p = await goHash(node.path[0].hash); await checkHealth(node.name + ' (arriving)', p); }
        let kids = [];
        try { kids = await testScreen(node, node.depth === 0 ? { buttons: d0cap, cap } : node.depth === 1 ? { buttons: d1cap, cap: 1 } : { buttons: 0, cap: 1 }); }
        catch (e) { report(dev, node.name, 'crashed: ' + e.message.split('\n')[0]); await recover(); }
        for (const k of kids) { if (node.depth >= 2 || visited.has(k.key)) continue; visited.add(k.key); queue.push({ ...k, depth: node.depth + 1 }); }
        if (done % 10 === 0) console.log(`  ${dev}: ${done} screens tested (${queue.length} waiting)`);
      }
      console.log(`  ${dev}: crawled ${done} screens (${n0} routes)`);
    }

    try {
      await boot(); errs.clear();
      if (parts.includes('crawl')) await crawl();
      if (parts.includes('flows')) { const { flows } = await import('./nav-flows.mjs'); const turn = flowTurn; let done; flowTurn = new Promise(r => { done = r; }); await turn; /* (one device plays at a time: the engine's play-outs are slow on a loaded machine) */ try { await flows({ page, dev, phone: D.phone, lang: D.lang, report, settle, probe, health, checkHealth, tabWorks, boot, Chess, sleep, goHash, errs }); } finally { done(); } }
    } catch (e) { report(dev, 'run', 'crashed: ' + e.stack.split('\n').slice(0, 3).join(' / ')); }
    const eList = [...new Set(errs.list)].filter(e => !/CORS|net::ERR|Failed to load resource|api\.chess\.com|lichess/i.test(e)); // (a network that is not there is not an app error)
    if (eList.length) report(dev, 'console', '(e) ' + eList.slice(0, 4).join(' | '));
    else console.log(`ok   ${dev}: no console errors`);
    await ctx.close();
  }

  const picked = DEVICES.filter(D => !only || only.includes(D.dev));
  await Promise.all(picked.map(device));
  console.log(fails.length ? `\nnav: ${fails.length} findings\n${fails.join('\n')}` : '\nnav: no findings');
  return fails.length;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { serve } = await import('./serve.mjs'); const s = await serve(); const browser = await chromium.launch();
  const n = await nav({ url: s.url, browser }); await browser.close(); await s.close(); process.exit(n ? 1 : 0);
}
