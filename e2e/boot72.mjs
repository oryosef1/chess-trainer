// The app always starts from one complete saved version (sw.js, index.html, tools/stamp.mjs). Its own server can stall, half-send, refuse,
// answer with a portal page, drop every request and swap releases; a release is the repo's files under another V, with its own shell.json and a
// mark in js/app.js and css/base.css, so a mix of two releases is seen. The released workers it replaces come from git (RELEASED below).
// The worker runs with the strict check (no localhost leniency) and shorter time limits. Google's two hosts are stand-ins of this test's own, and
// no other host answers. The app runs on the real load path (signed in, Firestore faked: e2e/fakefb.mjs).
//   CT_E2E=boot72 node e2e/run.mjs        CT_ONLY=first,faults,fix,tabs,together,mend,apply,broken,sdk,data,step narrows it
import http from 'node:http';
import https from 'node:https';
import { readFileSync, readdirSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { dbServer, buildDb, FAKES } from './fakefb.mjs';
import { shot } from './helpers.mjs';
import { readWorker, fileOf, sha, text, pageText, PAGES } from '../tools/stamp.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
// the released workers before this one (network first, skipWaiting at once), each with the commit it was released from
const RELEASED = [['ct-v70', 'fb833ae'], ['ct-v71', '0674816']];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.wasm': 'application/wasm', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.wav': 'audio/wav' };
const PORTAL = '<!doctype html><title>Wi-Fi</title><h1>Please sign in to use this network</h1>';
const sleep = ms => new Promise(r => setTimeout(r, ms));

const kept = new Map();
const fromGit = (ref, p) => {
  const k = ref + ':' + p;
  if (!kept.has(k)) { let b = null; try { b = execFileSync('git', ['-C', ROOT, 'show', k], { maxBuffer: 2 ** 28, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { /* not there */ } kept.set(k, b); }
  return kept.get(k);
};
const swap = (s, from, to) => { if (!s.includes(from)) throw new Error(`boot72: sw.js no longer says "${from}"`); return s.replace(from, to); };

// one release: the repo's files (or a commit's, with `ref`) under the version v. patch: { path: text => text }
export function release(v, { ref = null, patch = {} } = {}) {
  const made = new Map();
  const body = p => {
    if (made.has(p)) return made.get(p);
    let b = null;
    if (p === 'shell.json' && !ref) {
      const shell = readWorker(String(body('sw.js'))).shell, hashes = some => Object.fromEntries(some.map(e => [e, sha(body(fileOf(e)))]));
      const data = readdirSync(join(ROOT, 'data')).filter(f => f.endsWith('.json')).map(f => './data/' + f).filter(e => !shell.includes(e));
      b = Buffer.from(text({ v, files: hashes(shell), data: hashes(data) }));
    }
    else { if (ref) b = fromGit(ref, p); else try { b = readFileSync(join(ROOT, p)); } catch (e) { /* not there */ } }
    const edit = f => { if (b) b = Buffer.from(f(String(b))); };
    if (p === 'sw.js' || p === 'js/version.js') edit(s => s.replace(/V = 'ct-v\d+'/, `V = '${v}'`));
    if (PAGES.includes(p)) edit(s => pageText(s, v, readWorker(String(body('sw.js'))).shell));
    if (p === 'sw.js' && !ref) edit(s => {
      s = swap(s, "const LENIENT = /^(localhost|127\\.0\\.0\\.1)$/.test(location.hostname);", 'const LENIENT = false;');
      s = swap(s, 'const PAGE_STALL = 20000, PAGE_TOTAL = 120000;', 'const PAGE_STALL = 4000, PAGE_TOTAL = 20000;');
      return swap(s, 'const FILE_STALL = 30000, FILE_TOTAL = 280000;', 'const FILE_STALL = 4000, FILE_TOTAL = 20000;');
    });
    if (p === 'js/app.js') edit(s => `${s}\nwindow.__rel = '${v}';\n`);
    if (p === 'css/base.css') edit(s => `${s}\n:root{--rel:${v}}\n`);
    if (patch[p]) edit(patch[p]);
    made.set(p, b);
    return b;
  };
  return { v, body, shell: () => readWorker(String(body('sw.js'))).shell };
}

// st.rel: the release served now. st.fault(path, req) -> null | 'hang' | 'half' | 'html' | {status} | {delay} | {body}. st.down: no request is answered.
export async function site(rel) {
  const st = { rel, fault: null, down: false, log: [], held: [], open: [] };
  const srv = http.createServer(async (req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
    st.log.push({ p, cc: req.headers['cache-control'] || '' });
    if (st.down) return req.socket.destroy();
    let f = st.fault && st.fault(p, req);
    if (f && f.delay) { await sleep(f.delay); if (st.down) return req.socket.destroy(); f = null; }
    const answer = body => {
      if (body == null) { res.writeHead(404).end('not found'); return; }
      const etag = `"${sha(body).slice(0, 20)}"`, h = { 'content-type': MIME[extname(p)] || 'application/octet-stream', 'cache-control': 'max-age=0', etag };
      if (req.headers['if-none-match'] === etag) { res.writeHead(304, h).end(); return; }
      res.writeHead(200, { ...h, 'content-length': body.length }).end(body);
    };
    if (f === 'hang') { st.held.push(() => answer(st.rel.body(p))); st.open.push(res); return; }
    if (f === 'html') return res.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' }).end(PORTAL);
    if (f && f.status) return res.writeHead(f.status, { 'content-type': 'text/html' }).end(`<h1>${f.status}</h1>`);
    const body = f && f.body !== undefined ? f.body : st.rel.body(p);
    if (f === 'half' && body) { res.writeHead(200, { 'content-type': MIME[extname(p)] || 'application/octet-stream', 'content-length': body.length, 'cache-control': 'no-store' }); res.write(body.subarray(0, body.length >> 1)); st.open.push(res); return; }
    answer(body);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  st.url = `http://localhost:${srv.address().port}`;
  st.release = () => st.held.splice(0).forEach(f => f());
  // the link gives up on what it left unanswered (the browser queues its next check of sw.js behind one still open)
  st.drop = () => { st.held.length = 0; st.open.splice(0).forEach(r => r.destroy()); };
  st.close = () => new Promise(r => { srv.closeAllConnections(); srv.close(r); });
  return st;
}

// gstatic's Firebase files and Auth's one request, over https with a certificate made for this run
export async function google() {
  const dir = mkdtempSync(join(tmpdir(), 'boot72-'));
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=www.gstatic.com', '-keyout', join(dir, 'k'), '-out', join(dir, 'c')], { stdio: 'ignore' });
  // g.down: drops every request, g.hang: never answers for an SDK file, g.fresh: nothing may be kept by the browser's own HTTP cache
  const g = { down: false, hang: false, fresh: false }, F = FAKES();
  const srv = https.createServer({ key: readFileSync(join(dir, 'k')), cert: readFileSync(join(dir, 'c')) }, (req, res) => {
    if (g.down) return req.socket.destroy();
    const h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'cache-control': 'max-age=31536000' };
    const name = req.url.split('?')[0].split('/').pop();
    if (g.fresh) h['cache-control'] = 'no-store';
    if (F[name] && g.hang) return;
    if (F[name]) return res.writeHead(200, { ...h, 'content-type': 'text/javascript' }).end(F[name]);
    res.writeHead(200, { ...h, 'content-type': 'application/json' }).end('{"users":[{"localId":"u1"}]}');
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  rmSync(dir, { recursive: true, force: true });
  g.port = srv.address().port; g.close = () => { srv.closeAllConnections(); srv.close(); };
  return g;
}
export const launchArgs = g => ['--ignore-certificate-errors', `--host-resolver-rules=MAP www.gstatic.com:443 127.0.0.1:${g.port},MAP identitytoolkit.googleapis.com:443 127.0.0.1:${g.port},MAP * ~NOTFOUND,EXCLUDE localhost,EXCLUDE 127.0.0.1`];

export const context = async (br, { lang = 'en', init } = {}) => {
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'allow', ignoreHTTPSErrors: true });
  await ctx.addInitScript(l => { try { if (!localStorage.getItem('prefs1')) localStorage.setItem('prefs1', JSON.stringify({ lookAsked: true, look: 'club', mode: 'auto', leadin: 'auto' })); localStorage.setItem('lang', l); } catch (e) { /* none */ } }, lang);
  await ctx.addInitScript(() => { try { if (window === top) sessionStorage.setItem('t_loads', 1 + (+sessionStorage.getItem('t_loads') || 0)); } catch (e) { /* none */ } }); // (documents this tab has had)
  if (init) await ctx.addInitScript(init);
  return ctx;
};

const STATE = () => {
  const v = document.querySelector('#view');
  return { drawn: window.__boot === '' && !!v && v.children.length > 0 && !v.querySelector('.skel'), rel: window.__rel || '', css: getComputedStyle(document.documentElement).getPropertyValue('--rel').trim(),
    card: ['#stuckcard', '#netcard'].map(s => document.querySelector(s)?.innerText || '').join(' ').replace(/\s+/g, ' ').trim(), boot: window.__boot, err: window.__bootErr, hash: location.hash, text: (document.body?.innerText || '').replace(/\s+/g, ' ').slice(0, 200) };
};
const state = page => page.evaluate(STATE).catch(e => ({ gone: e.message.split('\n')[0] }));
export async function until(f, ms = 30000, every = 100) {
  const end = Date.now() + ms;
  for (;;) { const got = await f().catch(() => false); if (got || Date.now() > end) return got; await sleep(every); }
}
const drawn = (page, ms = 30000) => until(async () => { const s = await state(page); return s.drawn && s; }, ms);
// a whole release on screen: its code and its styles
const on = (s, v) => !!s && s.drawn && s.rel === v && s.css === v;
const workers = page => page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return { active: !!r?.active, waiting: !!r?.waiting, installing: !!r?.installing, controlled: !!navigator.serviceWorker.controller, caches: (await caches.keys()).filter(k => /^(stage-)?ct-v|^pins/.test(k)).sort() }; });
const count = (page, name) => page.evaluate(async n => (await (await caches.open(n)).keys()).length, name);
const install = async page => {
  await page.evaluate(() => navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready));
  await until(async () => (await workers(page)).controlled, 60000);
};
// asks the browser for a newer worker and waits for how its install ends: 'installed' | 'failed' | 'none'
const update = page => page.evaluate(() => navigator.serviceWorker.getRegistration().then(async reg => {
  let done;
  const end = new Promise(r => { done = r; });
  const watch = w => { if (!w) return; const look = () => { if (w.state === 'installed' || w.state === 'activated') done('installed'); else if (w.state === 'redundant') done('failed'); }; w.addEventListener('statechange', look); look(); };
  reg.addEventListener('updatefound', () => watch(reg.installing));
  watch(reg.installing || reg.waiting);
  await reg.update().catch(() => {});
  if (!reg.installing && !reg.waiting) setTimeout(() => done('none'), 1500);
  setTimeout(() => done('none'), 60000);
  return end;
}));
const documents = page => page.evaluate(() => +sessionStorage.getItem('t_loads') || 0).catch(() => -1);
async function openPage(ctx, st, db, { hash = 'today', wait = true, ms = 30000 } = {}) {
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  const t = Date.now();
  await page.goto(`${st.url}/?fsurl=${encodeURIComponent(db.url)}&fscache=1&dev=1#${hash}`, { waitUntil: 'commit' });
  if (wait) page.first = await drawn(page, ms);
  page.ms = Date.now() - t;
  return page;
}
// a change of tab page (not counted as a load), then whatever it sets off
const go = async (page, hash) => { await page.evaluate(h => { location.hash = h; }, hash); await sleep(400); };
// the loads of the page from here on
const loads = async page => { const from = await documents(page); return async () => { const now = await documents(page); return now < 0 ? 0 : now - from; }; };

export async function boot72() {
  const failures = [], t0 = Date.now();
  const check = (cond, msg, detail) => { if (cond) console.log('  ok   ' + msg); else { failures.push(msg); console.log('  FAIL ' + msg + (detail !== undefined ? '  ' + JSON.stringify(detail) : '')); } return !!cond; };
  const g = await google(), db = await dbServer(0, buildDb(12));
  const br = await chromium.launch({ args: launchArgs(g) });
  const only = process.env.CT_ONLY ? process.env.CT_ONLY.split(',') : null;
  const v72 = release('ct-v72'), v73 = release('ct-v73'), v74 = release('ct-v74');
  const N = v72.shell().length;
  async function part(name, fn) {
    if (only && !only.includes(name)) return;
    console.log(`-- ${name}`);
    const t = Date.now(), open = [];
    g.down = g.hang = g.fresh = false;
    const kit = async (rel, o) => { const st = await site(rel), ctx = await context(br, o); open.push(ctx, st); return { st, ctx }; };
    const installed = async (rel, o) => { const k = await kit(rel, o); k.page = await openPage(k.ctx, k.st, db); await install(k.page); return k; };
    try { await fn({ kit, installed }); } catch (e) { check(false, `${name}: stopped: ${e.message.split('\n')[0]}`, e.stack.split('\n').slice(1, 4)); }
    for (const x of open) await x.close().catch(() => {});
    console.log(`   (${name}: ${Math.round((Date.now() - t) / 1000)} s)`);
  }

  // ---------- a first visit (no worker) on a bad link ----------
  await part('first', async ({ kit }) => {
    let { st, ctx } = await kit(v72, { lang: 'he' });
    st.fault = p => (p === 'css/look-club.css' ? 'hang' : null);
    let page = await openPage(ctx, st, db, { wait: false });
    const card = await until(() => page.evaluate(() => { const c = document.querySelector('#netcard button'); return !!c && c.getBoundingClientRect().height > 0 && performance.getEntriesByType('paint').length > 0 && document.querySelector('#netcard').innerText; }), 14000);
    check(card && /[א-ת]/.test(card), '5: first visit, a stylesheet that never answers: a message with a button, in Hebrew, on a painted page', card || await state(page));
    check(await drawn(page, 12000), '5: and the app goes on to start under it', await state(page));
    await shot(page, 'boot72-first-css-he');
    await ctx.close();

    ({ st, ctx } = await kit(v72));
    st.fault = p => (p === 'js/app.js' ? 'hang' : null);
    page = await openPage(ctx, st, db, { wait: false });
    const stuck = await until(async () => (await state(page)).card, 14000);
    check(stuck && /Try again/.test(stuck), 'first visit, a script that never answers: the card with Try again', stuck);
    await shot(page, 'boot72-first-js-en');
    await ctx.close();

    ({ st, ctx } = await kit(v72, { lang: 'he' }));
    st.fault = p => (p === 'js/i18n-he.js' ? 'hang' : null);
    page = await openPage(ctx, st, db, { ms: 14000 });
    check(page.first && st.held.length > 0, `6: the Hebrew dictionary never answers: the app starts anyway (${page.ms} ms)`, await state(page));
    st.release();
    check(await until(() => page.evaluate(() => /[א-ת]{3}/.test(document.querySelector('#view').innerText)), 10000), '6: when the dictionary comes, the screen is drawn again in Hebrew');
    await ctx.close();

    ({ st, ctx } = await kit(v72, { init: () => { const open = indexedDB.open.bind(indexedDB); indexedDB.open = (n, ...a) => (/^ct-/.test(n) ? {} : open(n, ...a)); } }));
    page = await openPage(ctx, st, db, { ms: 25000 });
    check(on(page.first, 'ct-v72') && page.ms < 15000, `7: the device database never answers: the start goes on (${page.ms} ms)`, await state(page));
  });

  // ---------- the installed app: bad links, offline, installs that fail ----------
  await part('faults', async ({ installed }) => {
    const { st, ctx, page } = await installed(v72);
    let w = await workers(page);
    check(w.caches.join() === 'ct-v72,pins-ct' && await count(page, 'ct-v72') >= N, `installed: one version cache, whole (${await count(page, 'ct-v72')}/${N})`, w);
    const shellPaths = new Set(v72.shell().map(fileOf));
    const starts = async (msg, limit = 8000) => {
      const t = Date.now(); await page.reload({ waitUntil: 'commit' });
      const s = await drawn(page, 20000), ms = Date.now() - t;
      return check(on(s, 'ct-v72') && ms < limit, `${msg} (${ms} ms)`, s || await state(page));
    };
    for (const how of ['half', 'hang', { status: 503 }, 'html']) {
      st.log.length = 0;
      st.fault = () => how;
      await starts(`1: installed, every answer is ${JSON.stringify(how)}: starts from the saved version`);
      check(!st.log.some(r => shellPaths.has(r.p)), '1: no file of the app was asked of the network', st.log.filter(r => shellPaths.has(r.p)).slice(0, 5));
    }
    st.fault = null; st.drop(); st.down = true; g.down = true;
    await starts('offline: the second start works with no server at all');
    await go(page, 'openings');
    check((await state(page)).drawn, 'offline: another tab opens');
    // Try again on a dead link (the browser believes it is online), then with the browser offline
    for (const [how, off] of [['a dead link', false], ['the browser offline', true]]) {
      if (off) await ctx.setOffline(true);
      const n = await loads(page);
      await page.evaluate(() => window.__fixCode()).catch(() => {});
      await until(async () => await n() > 0, 20000);
      const s = await drawn(page, 20000);
      check(on(s, 'ct-v72') && (await workers(page)).caches.includes('ct-v72'), `2: Try again with ${how}: the saved copy is kept and starts`, s || await state(page));
      if (off) await ctx.setOffline(false);
    }
    st.down = false; g.down = false;

    // releases whose install must fail, each time the old version stays whole (the faults are on files the release changes: an unchanged
    // file is taken from the old cache, not downloaded)
    st.rel = v73;
    for (const [what, fault] of [
      ['one file refused (503)', p => (p === 'js/app.js' ? { status: 503 } : null)],
      ['one file half sent', p => (p === 'css/base.css' ? 'half' : null)],
      ['one file never answered', p => (p === 'js/app.js' ? 'hang' : null)],
      ['a portal page in place of a file', p => (p === 'js/version.js' ? 'html' : null)],
      ['one file still the old one (Pages just after a push)', p => (p === 'css/base.css' ? { body: v72.body(p) } : null)],
      ['the old release list beside the new worker', p => (p === 'shell.json' ? { body: v72.body(p) } : null)],
    ]) {
      st.fault = fault;
      await page.evaluate(() => caches.delete('stage-ct-v73')); // (each fault meets an install that has gathered nothing yet)
      const end = await update(page);
      w = await workers(page);
      check(end === 'failed' && !w.waiting && !w.caches.includes('ct-v73') && w.caches.includes('ct-v72') && await count(page, 'ct-v72') >= N, `4: ${what}: the install fails and the old cache stays whole`, { end, ...w });
    }
    const portal = await page.evaluate(async () => { const out = []; for (const k of await caches.keys()) { const c = await caches.open(k); for (const r of await c.keys()) if (/\.(js|css)$/.test(new URL(r.url).pathname) && /text\/html/.test((await c.match(r)).headers.get('content-type') || '')) out.push(k + ' ' + r.url); } return out; });
    check(!portal.length, '8: no HTML page was kept as a script or a style', portal.slice(0, 3));
    st.fault = null; st.down = true;
    await starts('4: offline after the failed installs: the old version starts');
    st.down = false;
    await page.evaluate(() => sessionStorage.removeItem('ctSwap'));
    st.log.length = 0;
    const end = await update(page);
    check(end === 'installed', 'the same release, served whole, installs', { end, ...await workers(page) });
    check(st.log.filter(r => shellPaths.has(r.p)).length < 40, `an install downloads only what it does not hold (${st.log.filter(r => shellPaths.has(r.p)).length} files)`);
    check(on(await state(page), 'ct-v72'), 'the new version waits: the page under it is unchanged');
  });

  // ---------- a slow link during a release, and Try again while a version installs ----------
  await part('fix', async ({ installed }) => {
    const { st, page } = await installed(v72);
    st.rel = v73;
    st.fault = () => ({ delay: 3000 });
    let t = Date.now(); await page.reload({ waitUntil: 'commit' });
    let s = await drawn(page, 40000);
    check(on(s, 'ct-v72') && Date.now() - t < 8000, `3: a release on a slow link: the start is the whole old version, not a mix (${Date.now() - t} ms)`, s || await state(page));
    // the same release, installing slowly: Try again waits for it
    const slow = new Set(v73.shell().map(fileOf).filter(p => p.startsWith('js/i18n-he')).slice(0, 24));
    st.fault = p => (slow.has(p) ? { delay: 1500 } : null);
    await update(page).catch(() => {}); // (in case the slow page load already installed it)
    await freeSwap(page);
    st.rel = v74;
    page.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update())).catch(() => {});
    const seen = await until(async () => (await workers(page)).installing, 10000, 50);
    const n = await loads(page);
    await page.evaluate(() => window.__fixCode());
    await until(async () => await n() > 0, 45000);
    s = await drawn(page, 30000);
    check(seen && on(s, 'ct-v74'), '3: Try again while a version installs: it waits for that one and starts on it', { seen, s: s || await state(page) });
    const w = await workers(page);
    check(w.caches.includes('ct-v74') && await count(page, 'ct-v74') >= N, '3: and its cache is whole', w);
  });

  // ---------- an update with the app open, with it closed, and with two tabs ----------
  await part('apply', async ({ installed }) => {
    const { st, ctx, page } = await installed(v72);
    // closed: released while the app is shut
    await page.close();
    st.rel = v73;
    let p = await openPage(ctx, st, db);
    check(p.first && p.first.drawn && await documents(p) === 1, 'closed update: the first open after the release starts at once', p.first);
    check(await until(async () => (await workers(p)).waiting || (await workers(p)).caches.join() === 'ct-v73', 30000), 'closed update: the new version downloads by itself', await workers(p));
    await p.close();
    p = await openPage(ctx, st, db);
    check(on(p.first, 'ct-v73') && await documents(p) <= 2, `closed update: the next open runs it, at most one reload (${await documents(p)})`, p.first);
    check(await until(async () => (await workers(p)).caches.join() === 'ct-v73,pins-ct' || (await workers(p)).caches.join() === 'ct-v73', 10000), 'closed update: the old cache is gone', (await workers(p)).caches);

    // open: the app comes back to the front half an hour later
    st.rel = v74;
    await freeSwap(p);
    await p.evaluate(() => { const now = Date.now; Date.now = () => now() + 31 * 60e3; document.dispatchEvent(new Event('visibilitychange')); Date.now = now; });
    check(await until(async () => (await workers(p)).waiting, 30000), 'open update: back at the front, the app asks and the new version downloads', await workers(p));
    let n = await loads(p);
    await go(p, 'calc');
    await until(async () => /Calculation/.test((await state(p)).text), 15000);
    await sleep(1000);
    check(/Calculation/.test((await state(p)).text) && await n() === 0 && on(await state(p), 'ct-v73'), 'open update: not on the way into an exercise', await state(p));
    await go(p, 'today');
    await sleep(1500);
    check(await n() === 0 && (await workers(p)).waiting && on(await state(p), 'ct-v73'), 'open update: not on the way out of an exercise', await state(p));
    await go(p, 'openings');
    await until(async () => await n() > 0, 20000);
    let s = await drawn(p);
    check(on(s, 'ct-v74') && s.hash === '#openings' && await n() === 1, `open update: applied at the next tab change, on the page asked for, one load (${await n()})`, s || await state(p));
    await sleep(1500);
    check(await n() === 1, 'open update: no second load');
  });

  await part('tabs', async ({ installed }) => {
    const { st, ctx, page: a } = await installed(v72);
    const b = await openPage(ctx, st, db);
    st.rel = v73;
    check(await update(a) === 'installed', 'two tabs: the new version installs and waits', await workers(a));
    const na = await loads(a), nb = await loads(b);
    await go(a, 'openings');
    await until(async () => await na() > 0, 20000);
    check(on(await drawn(a), 'ct-v73'), 'two tabs: the tab that changed page runs the new version', await state(a));
    await sleep(1000);
    check(await nb() === 0 && on(await state(b), 'ct-v72'), 'two tabs: the other one is not touched', await state(b));
    const late = await b.evaluate(async () => (await (await fetch('css/base.css')).text()).slice(-30));
    check(/--rel:ct-v72/.test(late), 'two tabs: what the older tab asks for later is of its own version', late);
    check((await workers(b)).caches.includes('ct-v72'), 'two tabs: the older cache stays while a tab uses it', await workers(b));
    await go(b, 'games');
    await until(async () => await nb() > 0, 20000);
    const s = await drawn(b);
    check(on(s, 'ct-v73') && s.hash === '#games' && await nb() === 1, 'two tabs: at its next tab change the older tab moves to the new version, one load', s || await state(b));
    await a.reload(); await drawn(a);
    check(await until(async () => !(await workers(a)).caches.includes('ct-v72'), 10000), 'two tabs: then the older cache goes', await workers(a));
  });

  // ---------- two tabs reload at once (a computer restoring them) while a newer version waits ----------
  await part('together', async ({ installed }) => {
    // what of the app's own did not come through a worker: asked of the server under a running page
    const straight = p => p.evaluate(() => performance.getEntriesByType('resource').filter(e => e.name.startsWith(location.origin) && !e.workerStart && !/ct-net|\/sw\.js/.test(e.name)).map(e => e.name.slice(location.origin.length)).slice(0, 5));
    const bad = [];
    let last;
    for (let i = 0; i < 8; i++) { // (a fresh install each time: a version that got in is not waiting any more)
      const { st, ctx, page: a } = await installed(v72);
      const b = await openPage(ctx, st, db);
      st.rel = v73;
      if (await update(a) !== 'installed') bad.push({ try: i, no: 'waiting version' });
      const first = a.reload({ waitUntil: 'commit' });
      await sleep(60 + 10 * (i % 5));
      await Promise.all([first, b.reload({ waitUntil: 'commit' })]);
      for (const [name, p] of [['a', a], ['b', b]]) {
        const s = await drawn(p), net = s ? await straight(p) : [];
        if (!s || s.rel !== s.css || net.length) bad.push({ try: i, tab: name, rel: s && s.rel, css: s && s.css, net });
      }
      last = [a, b];
      if (bad.length) break;
    }
    check(!bad.length, 'together: in 8 tries each tab drew one version, all of it through a worker', bad.slice(0, 3));
    for (const p of last) await freeSwap(p);
    for (const p of last) {
      await go(p, 'today'); await go(p, 'openings');
      check(await until(async () => on(await state(p), 'ct-v73'), 20000), 'together: and the new version gets in at a later tab change', await state(p));
    }
  });

  // ---------- a version's cache that lost files ----------
  await part('mend', async ({ installed }) => {
    const { st, page } = await installed(v72);
    const lost = ['js/app.js', 'css/base.css', 'game.html'];
    const held = () => page.evaluate(async fs => { const c = await caches.open('ct-v72'); return Promise.all(fs.map(async f => !!await c.match(f))); }, lost);
    const whole = () => page.evaluate(async es => { const c = await caches.open('ct-v72'); return (await Promise.all(es.map(e => c.match(e)))).filter(r => !r).length; }, v72.shell());
    await page.evaluate(async fs => { const c = await caches.open('ct-v72'); for (const f of fs) await c.delete(f); }, lost);
    await page.reload();
    check(on(await drawn(page), 'ct-v72'), 'mend: with files gone from the cache, a start with a network draws', await state(page));
    check(await until(async () => (await held()).every(Boolean), 20000), 'mend: and they are back, also the one no page asked for', await held());
    await page.evaluate(() => caches.delete('ct-v72'));
    await page.reload(); await drawn(page);
    check(await until(async () => await whole() === 0, 30000), 'mend: the whole cache gone: every file of the version is back after one start', { missing: await whole() });
    st.down = true;
    await page.reload();
    check(on(await drawn(page), 'ct-v72'), 'mend: and the next start is there with no server', await state(page));
  });

  // ---------- a broken release is cured by the next one ----------
  await part('broken', async ({ installed }) => {
    for (const [what, patch] of [
      ['app.js throws at once', { 'js/app.js': s => `throw new Error('broken release');\n${s}` }],
      ['the start script of the page is broken too', { 'js/app.js': s => `throw new Error('broken release');\n${s}`, 'index.html': s => swap(s, 'var sw = navigator.serviceWorker, started', 'throw 0; var sw = navigator.serviceWorker, started') }],
    ]) {
      const { st, ctx, page } = await installed(v72);
      await page.close();
      st.rel = release('ct-v73', { patch });
      let p = await openPage(ctx, st, db);
      check(await arrived(p, 'ct-v72'), `broken release (${what}): it installs`, await workers(p));
      await p.close();
      p = await openPage(ctx, st, db, { wait: false });
      await sleep(3000);
      let s = await state(p);
      check(!s.drawn && await documents(p) <= 2, `broken release (${what}): the app does not start, and does not loop (${await documents(p)} loads)`, s);
      st.rel = v74;
      await p.reload({ waitUntil: 'load' }).catch(() => {}); // (the browser asks for sw.js at a page load, whatever the page's code does)
      check(await until(async () => (await workers(p)).caches.includes('ct-v74') && await arrived(p, 'ct-v72'), 40000), `broken release (${what}): the next release downloads under the broken page`, await workers(p));
      await p.close();
      p = await openPage(ctx, st, db);
      check(on(p.first, 'ct-v74') && await documents(p) <= 2, `broken release (${what}): the next open runs the good one (${await documents(p)} loads)`, p.first || await state(p));
      await ctx.close();
    }
  });

  // ---------- without Google's part of the app (the sign-in code) ----------
  const SDK = 'https://www.gstatic.com/';
  const sdkKept = page => page.evaluate(async from => (await (await caches.open('firebase-ct')).keys()).filter(r => r.url.startsWith(from)).length, SDK);
  const googleCard = (page, ms = 25000) => until(async () => { const c = (await state(page)).card; return /gstatic/.test(c) && c; }, ms);
  await part('sdk', async ({ kit, installed }) => {
    g.fresh = true;
    let { st, ctx, page } = await installed(v72);
    check(await sdkKept(page) === 3, 'sdk: a finished install has the three sign-in files saved', await sdkKept(page));
    // a release while Google cannot be reached and the files are gone
    st.rel = v73;
    for (const [what, set] of [['refused', () => { g.down = true; }], ['never answered', () => { g.hang = true; }]]) {
      await page.evaluate(() => caches.delete('firebase-ct'));
      set();
      const end = await update(page), w = await workers(page);
      check(end === 'failed' && !w.waiting && w.caches.includes('ct-v72') && !w.caches.includes('ct-v73'), `sdk: Google ${what}: the new version does not count as installed, the old one stays`, { end, ...w });
      g.down = g.hang = false;
    }
    // Try again with nothing to sign in with: the saved copy is not thrown away
    g.down = true;
    const n = await loads(page);
    await page.evaluate(() => window.__fixCode()).catch(() => {});
    await until(async () => await n() > 0, 25000);
    await sleep(500);
    check((await workers(page)).caches.includes('ct-v72'), 'sdk: Try again while Google cannot be reached keeps the saved copy', await workers(page));
    const card = await googleCard(page);
    check(card && /Try again/.test(card), 'sdk: installed, the files missing and Google blocked: the card says what is missing', card || await state(page));
    await ctx.close();

    for (const [what, set, lang, words] of [['refused', () => { g.down = true; }, 'he', /[א-ת]{3}.*gstatic/], ['silent', () => { g.hang = true; }, 'en', /sign-in code from Google/]]) {
      g.down = g.hang = false; set();
      ({ st, ctx } = await kit(v72, { lang }));
      page = await openPage(ctx, st, db, { wait: false });
      const got = await googleCard(page);
      check(got && words.test(got), `sdk: first visit, Google ${what}: a plain message with a button, in ${lang === 'he' ? 'Hebrew' : 'English'}`, got || await state(page));
      await shot(page, `boot72-first-sdk-${lang}`);
      g.down = g.hang = false;
      await page.click('#stuckcard button').catch(() => {});
      check(await drawn(page, 30000), `sdk: first visit, Google ${what}, then back: Try again starts the app`, await state(page));
      await ctx.close();
    }
  });

  // ---------- an offline start right after an update still has the data files ----------
  await part('data', async ({ installed }) => {
    // data files a phone has fetched when idle (js/warm.js): one the next release changes, one it does not, one that will not arrive
    const FILES = ['data/models.json', 'data/lessons2.json', 'data/puzzles.json'];
    const next = release('ct-v73', { patch: { 'data/models.json': s => s + '\n \n', 'data/puzzles.json': s => s + '\n' } });
    for (const lost of [false, true]) {
      const what = lost ? 'data, one file not arriving' : 'data';
      const { st, ctx, page } = await installed(v72);
      await page.evaluate(files => Promise.all(files.map(f => fetch(f).then(r => r.arrayBuffer()))), FILES);
      const held = () => page.evaluate(files => caches.keys().then(async ks => { const out = {}; for (const f of files) for (const k of ks.filter(x => /^ct-v/.test(x))) { const hit = await (await caches.open(k)).match(f, { ignoreSearch: true }); if (hit) out[k + ' ' + f] = (await hit.arrayBuffer()).byteLength; } return out; }), FILES);
      check(await until(async () => Object.keys(await held()).length === 3, 15000), `${what}: they are saved with the version`, await held());
      st.rel = next;
      st.fault = lost ? p => (p === 'data/puzzles.json' ? { status: 503 } : null) : null;
      st.log.length = 0;
      check(await update(page) === 'installed', `${what}: the new version installs`, await workers(page));
      check(!st.log.some(r => r.p === 'data/lessons2.json' && r.cc === 'max-age=0'), `${what}: the unchanged file is not downloaded again`);
      st.fault = null; st.down = true; g.down = true;
      await page.evaluate(() => sessionStorage.removeItem('ctSwap'));
      await page.reload({ waitUntil: 'commit' });
      let s = await drawn(page, 30000);
      check(on(s, 'ct-v73'), `${what}: offline right after the update, the new version starts`, s || await state(page));
      const now = await held(), size = f => next.body(f).length;
      check(now['ct-v73 data/models.json'] === size('data/models.json') && now['ct-v73 data/lessons2.json'] === size('data/lessons2.json') && now['ct-v73 data/puzzles.json'] === (lost ? undefined : size('data/puzzles.json')),
        `${what}: it holds the release's own data files${lost ? ', and no older copy of the one that did not arrive' : ''}`, now);
      for (const hash of ['openings', 'games', 'train', 'today']) {
        await go(page, hash);
        s = await drawn(page, 15000);
        check(s && s.text.length > 60 && !s.card && !page.errors.length, `${what}: offline, ${hash} opens`, s ? { card: s.card, errors: page.errors.slice(0, 2), text: s.text.slice(0, 80) } : await state(page));
      }
      st.down = false; g.down = false;
      await ctx.close();
    }
  });

  // ---------- from the released worker (network first, skipWaiting) to this one ----------
  await part('step', async ({ kit }) => {
    for (const [was, commit] of RELEASED) await from(kit, was, release(was, { ref: commit }));
  });
  async function from(kit, was, released) {
    const old = async () => {
      const k = await kit(released);
      k.page = await openPage(k.ctx, k.st, db);
      await install(k.page);
      await k.page.reload(); await drawn(k.page);
      return k;
    };
    // a slow link: the page's own files take longer than the old worker's 2.5 s. The new worker's install is not slowed (it would take minutes):
    // it asks with no-cache, the old worker passes the page's requests on as they are
    const slowly = (p, req) => (p !== 'sw.js' && (p === 'index.html' || req.headers['cache-control'] !== 'max-age=0') ? { delay: 3200 } : null);
    const settled = p => until(async () => { const w = await workers(p); return !w.installing && (w.waiting || w.caches.includes('ct-v72')); }, 90000, 500);
    for (const [link, fault] of [['fast', null], ['slow', slowly]]) {
      // closed: the app was shut when the release came
      const { st, ctx, page } = await old();
      await page.close();
      st.rel = v72; st.fault = fault;
      let p = await openPage(ctx, st, db, { ms: 90000 });
      let s = p.first || await state(p);
      check(p.first && await documents(p) <= 2, `${was} to new, closed, ${link}: the first open starts (${s.rel}, ${p.ms} ms, ${await documents(p)} loads)`, s);
      check(s.rel === s.css, `${was} to new, closed, ${link}: code and styles are of one version`, s);
      st.fault = null; // (the slow link was for the start; over one connection pool the old page's own requests would hold the install for minutes)
      check(await settled(p), `${was} to new, closed, ${link}: the new version installs`, await workers(p));
      await p.close();
      p = await openPage(ctx, st, db);
      check(on(p.first, 'ct-v72') && await documents(p) <= 2, `${was} to new, closed, ${link}: the next open runs the new version (${await documents(p)} loads)`, p.first || await state(p));
      check(await until(async () => !(await workers(p)).caches.includes(was), 10000), `${was} to new, closed, ${link}: the old cache is gone`, await workers(p));
      await ctx.close();
    }
    for (const [tabs, link, fault] of [[1, 'fast', null], [1, 'slow', slowly], [2, 'fast', null], [2, 'slow', slowly]]) {
      const name = `${was} to new, ${tabs} tab${tabs > 1 ? 's' : ''} open, ${link}`;
      const { st, ctx, page: a } = await old();
      const b = tabs > 1 ? await openPage(ctx, st, db) : null;
      st.rel = v72; st.fault = fault;
      let n = await loads(a);
      await a.reload({ waitUntil: 'commit' });
      let s = await drawn(a, 90000);
      check(s && s.rel === s.css && await n() <= 2, `${name}: a reload starts, one version (${s && s.rel}, ${await n()} loads)`, s || await state(a));
      st.fault = null; // (as above)
      check(await settled(a), `${name}: the new version installs`, await workers(a));
      // one more start of this tab is all it takes, with the other tab still open
      await sleep(s && s.rel === 'ct-v72' ? 0 : 500);
      n = await loads(a);
      if (!on(await state(a), 'ct-v72') || (await workers(a)).waiting) await a.reload({ waitUntil: 'commit' });
      await sleep(1500);
      s = await drawn(a, 30000);
      check(on(s, 'ct-v72') && await n() <= 3, `${name}: the next start is the new version (${await n()} loads)`, s || await state(a));
      check(!(await workers(a)).waiting, `${name}: the new worker has taken over`, await workers(a));
      if (b) {
        const before = await state(b);
        const got = await b.evaluate(async () => { const t = await (await fetch('css/base.css')).text(); return (/--rel:(ct-v\d+)/.exec(t) || [])[1]; });
        // (what it asks for later is what the released worker had already given it: that one wrote every new file it fetched into its cache)
        await go(b, 'openings');
        await sleep(1000);
        const after = await state(b);
        check(before.rel === was && after.rel === was && after.drawn && !b.errors.length, `${name}: the other tab goes on working, not reloaded`, { before: before.rel, got, after, errors: b.errors });
        await b.reload(); s = await drawn(b);
        check(on(s, 'ct-v72'), `${name}: and its next load is the new one`, s || await state(b));
      }
      await ctx.close();
    }
  }

  await br.close(); await db.close(); g.close();
  console.log(failures.length ? `\nboot72: ${failures.length} FAILED\n  ${failures.join('\n  ')}` : '\nboot72: all passed');
  console.log(`boot72: ${Math.round((Date.now() - t0) / 1000)} s`);
  return failures.length;
}
// the newer version is installed: it waits, or it has taken the older one's place already
const arrived = (page, older, ms = 30000) => until(async () => { const w = await workers(page); return !w.installing && (w.waiting || !w.caches.includes(older)); }, ms);
// (a swap done less than 20 s ago holds the next one back: index.html)
async function freeSwap(page) { await page.evaluate(() => sessionStorage.removeItem('ctSwap')); }
