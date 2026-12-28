// An update never runs two releases' modules together. WebKit (Safari, every browser on an iPhone) hands the next page the modules it still has
// in memory without asking the worker; so each release asks for its modules under its own addresses (?v=, tools/stamp.mjs), sw.js answers them
// with that release's files, and index.html repairs a mix that happens all the same. Here every module of every release ends with a line that
// marks which release it is of, so what is checked is what RAN, not what was asked for. The releases, server and Google stand-ins are boot72's.
//   CT_E2E=relmix node e2e/run.mjs      CT_ONLY=pairs,mixed,linkerr,oldsafari,card narrows it
//   CT_ENGINE=chromium                  the same in Chromium (WebKit is the default; skipped where Playwright's WebKit is not installed)
//   CT_PAIRS=v88-new,...                only these updates     CT_NEW=<commit>  "new" is that commit's files, not these (to see them fail)
import http from 'node:http';
import net from 'node:net';
import { existsSync } from 'node:fs';
import { chromium, webkit } from 'playwright';
import { release, site, google, launchArgs, until } from './boot72.mjs';
import { dbServer, buildDb } from './fakefb.mjs';
import { shot } from './helpers.mjs';
import { modulesOf, num, readWorker } from '../tools/stamp.mjs';
import { readFileSync } from 'node:fs';

const sleep = ms => new Promise(r => setTimeout(r, ms));
const HERE = readWorker(readFileSync(new URL('../sw.js', import.meta.url), 'utf8')).v;
const NEW = `ct-v${num(HERE) + 1}`, LATER = `ct-v${num(HERE) + 2}`;
// the releases out there that an update can start from: their commits
const OLD = { v77: ['ct-v77', '8cc8d44'], v87: ['ct-v87', '913d325'], v88: ['ct-v88', 'f76ae26'] };
const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';

// a release whose every module says which it is. The two worker entry points also answer when asked what they ran.
function marked(v, ref = null, extra = {}) {
  const patch = { ...extra };
  for (const e of modulesOf(release(v, { ref }).shell())) {
    const f = e.slice(2);
    patch[f] = s => `${s}\n;(globalThis.__m ||= {})['${f}'] = '${v}';\n` + (/worker\.js$|skillwork\.js$/.test(f) ? `self.addEventListener('message', e => { if (e.data === 'marks') self.postMessage({ marks: self.__m }); });\n` : '');
  }
  return release(v, { ref, patch });
}

// WebKit has no host rules: a proxy sends gstatic and identitytoolkit to the stand-in and refuses every other host
const proxyTo = port => new Promise(ok => {
  const s = http.createServer((q, r) => { r.writeHead(502).end(); });
  s.on('connect', (q, c, head) => {
    c.on('error', () => c.destroy()); // (a browser drops connections when its page goes)
    if (!/^(www\.gstatic|identitytoolkit\.googleapis)\.com:/.test(q.url)) { c.end('HTTP/1.1 502 no\r\n\r\n'); return; }
    const u = net.connect(port, '127.0.0.1', () => { c.write('HTTP/1.1 200 ok\r\n\r\n'); u.write(head); u.pipe(c); c.pipe(u); });
    u.on('error', () => c.destroy()); c.on('error', () => u.destroy()); c.on('close', () => u.destroy()); u.on('close', () => c.destroy());
  });
  s.listen(0, '127.0.0.1', () => { s.unref(); ok(s); });
});

const LOOK = () => {
  const by = {};
  for (const v of Object.values(globalThis.__m || {})) by[v] = (by[v] || 0) + 1;
  const view = document.querySelector('#view');
  return { by, rel: window.__rel || '', drawn: window.__boot === '' && !!view && view.children.length > 0 && !view.querySelector('.skel'), card: (document.querySelector('#stuckcard')?.innerText || '').replace(/\s+/g, ' '), err: window.__bootErr || '', loads: +sessionStorage.getItem('t_loads') || 0 };
};

export async function relmix({ only = process.env.CT_ONLY } = {}) {
  const engine = process.env.CT_ENGINE === 'chromium' ? chromium : webkit;
  if (!existsSync(engine.executablePath())) { console.log(`  SKIPPED: Playwright's ${engine.name()} is not installed here (npx playwright install ${engine.name()}): an update in Safari is NOT checked`); return 0; }
  const failures = [];
  const check = (cond, msg, detail) => { if (cond) console.log('  ok   ' + msg); else { failures.push(msg); console.log('  FAIL ' + msg + (detail !== undefined ? '  ' + JSON.stringify(detail) : '')); } return cond; };
  const g = await google(), db = await dbServer(0, buildDb(12));
  const proxy = engine === webkit ? await proxyTo(g.port) : null;
  const br = await engine.launch(proxy ? { proxy: { server: `http://127.0.0.1:${proxy.address().port}`, bypass: 'localhost,127.0.0.1' } } : { args: launchArgs(g) });
  const parts = only && only.split(',').filter(p => ['pairs', 'mixed', 'linkerr', 'oldsafari', 'card'].includes(p));
  const open = [];
  const kit = async (rel, { lang = 'en', ua = PHONE, init } = {}) => {
    const st = await site(rel);
    const ctx = await br.newContext({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true, serviceWorkers: 'allow', ignoreHTTPSErrors: true, userAgent: ua });
    await ctx.addInitScript(l => { try { if (!localStorage.getItem('prefs1')) localStorage.setItem('prefs1', JSON.stringify({ lookAsked: true, look: 'club', mode: 'auto', leadin: 'auto' })); localStorage.setItem('lang', l); if (window === top) sessionStorage.setItem('t_loads', 1 + (+sessionStorage.getItem('t_loads') || 0)); } catch (e) { /* none */ } }, lang);
    if (init) await ctx.addInitScript(init);
    open.push(ctx, st);
    return { st, ctx };
  };
  const look = p => p.evaluate(LOOK).catch(e => ({ gone: e.message.split('\n')[0] }));
  const drawn = (p, ms = 40000) => until(async () => { const s = await look(p); return s.drawn && s; }, ms);
  const page = async (ctx, st, hash = 'today') => {
    const p = await ctx.newPage();
    await p.goto(`${st.url}/?fsurl=${encodeURIComponent(db.url)}&fscache=1&dev=1#${hash}`, { waitUntil: 'commit' });
    return p;
  };
  const installed = async (rel, o) => {
    const k = await kit(rel, o);
    k.page = await page(k.ctx, k.st);
    await drawn(k.page);
    await k.page.evaluate(() => navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready));
    await until(() => k.page.evaluate(() => !!navigator.serviceWorker.controller), 60000);
    await k.page.reload();
    await drawn(k.page);
    return k;
  };
  // everything a release can load later (a lazy screen, the two workers): loaded too, and marked
  const everything = (p, rel) => p.evaluate(async files => {
    for (const f of files) await import('/' + f).catch(() => {});
    const inWorker = f => new Promise(res => {
      const w = new Worker('/' + f, { type: 'module' });
      const t = setTimeout(res, 8000, null);
      w.onmessage = e => { if (e.data && e.data.marks) { clearTimeout(t); w.terminate(); res(e.data.marks); } };
      w.onerror = () => { clearTimeout(t); res(null); };
      w.postMessage('marks');
    });
    const by = {}, workers = {};
    for (const v of Object.values(globalThis.__m || {})) by[v] = (by[v] || 0) + 1;
    for (const f of ['js/skillwork.js', 'js/maia-worker.js']) for (const v of Object.values((await inWorker(f)) || { none: 'no answer' })) workers[v] = (workers[v] || 0) + 1;
    return { by, workers };
  }, modulesOf(rel.shell()).map(e => e.slice(2)).filter(f => !/worker\.js$|skillwork\.js$|gamepage\.js$/.test(f)));
  const onlyOf = (by, v) => Object.keys(by).length === 1 && by[v] > 0;
  async function part(name, fn) {
    if (parts && parts.length && !parts.includes(name)) return;
    console.log(`-- ${name} (${engine.name()})`);
    const t = Date.now();
    try { await fn(); } catch (e) { check(false, `${name}: stopped: ${e.message.split('\n')[0]}`, e.stack.split('\n').slice(1, 4)); }
    for (const x of open.splice(0)) await x.close().catch(() => {});
    console.log(`   (${name}: ${Math.round((Date.now() - t) / 1000)} s)`);
  }

  // ---------- an open page takes an update ----------
  await part('pairs', async () => {
    const make = key => (key === 'new' ? (process.env.CT_NEW ? marked(NEW, process.env.CT_NEW) : marked(NEW)) : key === 'later' ? marked(LATER) : marked(...OLD[key]));
    const want = process.env.CT_PAIRS ? process.env.CT_PAIRS.split(',') : ['v87-new', 'v88-new', 'v77-new', 'new-later'];
    for (const pair of want) {
      const [from, to] = pair.split('-'), a = make(from), b = make(to);
      for (const flow of ['page change', 'start with it waiting', 'two tabs']) {
        const { st, ctx, page: p } = await installed(a);
        const tabs = [p];
        if (flow === 'two tabs') { tabs.push(await page(ctx, st, 'games')); await drawn(tabs[1]); }
        for (const t of tabs) await everything(t, a); // (the worst case: all of the old release is in the browser's memory)
        st.rel = b;
        await p.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()));
        if (!check(await until(() => p.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()).waiting), 60000), `${pair}, ${flow}: the new release is installed and waiting`)) continue;
        for (const [i, t] of tabs.entries()) {
          const name = `${pair}, ${flow}${tabs.length > 1 ? `, tab ${i + 1}` : ''}`;
          const before = (await look(t)).loads;
          await t.evaluate(([how]) => { sessionStorage.removeItem('ctSwap'); if (how === 'start with it waiting') location.reload(); else location.hash = location.hash === '#openings' ? 'today' : 'openings'; }, [flow]);
          const s = await until(async () => { const x = await look(t); return x.drawn && x.loads > before && x.rel === b.v && x; }, 40000) || await look(t);
          await sleep(1500);
          const now = await look(t), all = now.drawn ? await everything(t, b) : { by: {}, workers: {} };
          console.log(`       ${name}: ran ${JSON.stringify(now.by)}, with every lazy module ${JSON.stringify(all.by)}, in the workers ${JSON.stringify(all.workers)}, loads ${now.loads - before}`);
          check(s.drawn && onlyOf(now.by, b.v) && onlyOf(all.by, b.v) && onlyOf(all.workers, b.v), `${name}: only ${b.v} modules run`, now.card || now.err || now.by);
          check(!now.card && now.loads - before <= 2, `${name}: drawn, no card, no loop`, now);
        }
        await ctx.close(); await st.close();
      }
    }
  });

  // ---------- a mix that happens all the same: noticed, repaired once, then the card ----------
  await part('mixed', async () => {
    // a worker's cache has lost a module that did not change its exports, and the server has moved on: the files fit, nothing fails to import
    const a = marked(NEW), b = marked(LATER);
    for (const again of [false, true]) {
      const { st, ctx, page: first } = await installed(a);
      await first.evaluate(async v => (await caches.open(v)).delete('./js/day.js'), a.v);
      await first.close(); // (a new tab: nothing of the app in its memory)
      st.rel = b;
      const p = await ctx.newPage();
      if (again) { await p.goto(`${st.url}/manifest.json`); await p.evaluate(() => sessionStorage.setItem('ctFixed', '1')); }
      const before = +(await p.evaluate(() => sessionStorage.getItem('t_loads')).catch(() => 0)) || 0;
      await p.goto(`${st.url}/?fsurl=${encodeURIComponent(db.url)}&fscache=1&dev=1#today`, { waitUntil: 'commit' });
      if (!again) {
        const s = await until(async () => { const x = await look(p); return x.drawn && x.rel === b.v && x; }, 90000) || await look(p);
        await sleep(3000);
        const now = await look(p);
        check(s.drawn && onlyOf(now.by, b.v), 'a file of another release from the server: the page repairs itself and runs one release', now);
        check(now.loads - before === 2 && await p.evaluate(() => sessionStorage.getItem('ctFixed') === '1'), `... once, without looping (${now.loads - before} loads)`, now);
      } else {
        const s = await until(async () => { const x = await look(p); return /Try again/.test(x.card) && x; }, 30000) || await look(p);
        await sleep(3000);
        const now = await look(p);
        check(/Try again/.test(s.card) && now.loads - before === 1, `the same in a tab that already repaired itself: the card, and no more loads (${now.loads - before})`, now);
        check(!now.rel && !now.by[b.v], '... and none of the app ran beside the other release', now);
      }
    }
    // no worker (a first visit while the site is being updated): an older page beside newer files, for good
    const old = marked(NEW), stale = await kit(marked(LATER));
    stale.st.fault = f => (f === 'index.html' ? { body: old.body('index.html') } : null);
    const q = await page(stale.ctx, stale.st);
    await until(async () => (await look(q)).card, 20000);
    await sleep(4000);
    const s = await look(q);
    check(/Try again/.test(s.card) && s.loads === 2 && !s.rel, `no worker, a page older than js/version.js: one reload, then the card, and the app never starts (${s.loads} loads)`, s);
  });

  // ---------- an import that does not fit, in this browser's words ----------
  await part('linkerr', async () => {
    const a = marked(NEW);
    const { st, ctx } = await kit(a);
    let served = 0;
    st.fault = f => (f === 'js/day.js' && !served++ ? { body: Buffer.from(String(a.body(f)).replace(/^export /gm, '')) } : null);
    const p = await page(ctx, st);
    const s = await until(async () => { const x = await look(p); return x.drawn && x; }, 40000) || await look(p);
    check(s.drawn && s.loads === 2, `a module that lacks an export: noticed, the page loads once more and starts (${s.loads} loads)`, s);
  });

  // ---------- Safari before 16.4: no import maps, so the old addresses, emptied from memory before the app starts ----------
  await part('oldsafari', async () => {
    if (engine !== webkit) return console.log('       (WebKit only)');
    const bare = s => s.replace('type="importmap"', 'type="importmap-unknown"').replace('script[type="importmap"]', 'script[type="importmap-unknown"]');
    const init = () => { if (window.HTMLScriptElement) HTMLScriptElement.supports = t => t !== 'importmap'; };
    const a = marked(...OLD.v88), b = marked(NEW, null, { 'index.html': bare });
    const { st, page: p } = await installed(a, { init });
    await everything(p, a);
    st.rel = b;
    await p.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()));
    check(await until(() => p.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()).waiting), 60000), 'without import maps: the new release is installed and waiting');
    await p.evaluate(() => { sessionStorage.removeItem('ctSwap'); location.hash = 'openings'; });
    const s = await until(async () => { const x = await look(p); return x.drawn && x.rel === b.v && x; }, 60000) || await look(p);
    await sleep(1500);
    const now = await look(p);
    check(s.drawn && onlyOf(now.by, b.v), 'without import maps, a page change after v88: only new modules run', now);
  });

  // ---------- the card: its button on the first screen, the player's own browser ----------
  await part('card', async () => {
    const a = marked(NEW);
    for (const [ua, lang, names, never] of [[PHONE, 'en', /close Safari fully \(swipe it away/, /Chrome/], [PHONE, 'he', /תסגור את Safari לגמרי/, /Chrome/], [ANDROID, 'en', /close Chrome fully \(phone Settings, Apps, Chrome, Force stop\)/, /Safari/], [ANDROID, 'he', /תסגור את Chrome לגמרי/, /Safari/], ['Mozilla/5.0 (Android 14; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0', 'en', /close the browser fully,/, /Safari|Chrome/]]) {
      const { st, ctx } = await kit(a, { ua, lang });
      st.fault = f => (f === 'js/app.js' ? 'hang' : null);
      const p = await page(ctx, st);
      await until(async () => (await look(p)).card, 14000);
      await sleep(500);
      const at = await p.evaluate(() => {
        const b = document.querySelector('#stuckcard button'), r = b.getBoundingClientRect(), bar = document.querySelector('.tabs').getBoundingClientRect();
        const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return { text: document.querySelector('#stuckcard').innerText.replace(/\s+/g, ' '), first: b.textContent, bottom: r.bottom, limit: bar.top > innerHeight / 2 ? bar.top : innerHeight, top: r.top, under: bar.top > innerHeight / 2 ? 0 : bar.bottom, seen: hit === b, scroll: scrollY };
      });
      const who = `${/iPhone/.test(ua) ? 'Safari' : /Firefox/.test(ua) ? 'another browser' : 'Chrome'}, ${lang}`;
      check(/Try again|נסה שוב/.test(at.first) && at.seen && !at.scroll && at.top >= at.under && at.bottom <= at.limit, `card (${who}): Try again is its first button, on the first screen`, at);
      check(names.test(at.text) && !never.test(at.text), `card (${who}): names that browser`, at.text);
      await shot(p, `relmix-card-${who.replace(/\W+/g, '-')}`);
    }
  });

  await br.close(); g.close(); db.close?.(); proxy?.close();
  console.log(failures.length ? `relmix: ${failures.length} failed` : 'relmix: all passed');
  return failures.length;
}
