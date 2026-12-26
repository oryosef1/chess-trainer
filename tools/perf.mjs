#!/usr/bin/env node
// How fast the app loads and runs with the private save, as one repeatable command (README "Performance"; a report it made: docs/notes/2026-12-18-perf.md).
//
//   CT_BACKUP=~/Downloads/chess-trainer-backup-2026-12-15.json node tools/perf.mjs                 # this checkout: phone, 1440 and 3440, 3 runs
//   node tools/perf.mjs --root /path/to/v42 --label v42 --root . --label branch --runs 3           # several checkouts, run back to back
//   node tools/perf.mjs --budget                                                                    # exit 1 when a target is missed (the last root)
//   options: --devices phone,pc1440,pc3440  --parts cold,idle,warm,nav,mem  --after 60  --idle 120  --use 300  --out DIR  --md FILE  --json FILE
//
// Each run is a fresh Chromium. The checkout is served by tools/perf/server.mjs over HTTP/2 like GitHub Pages (gzip, ETag; Cache-Control
// max-age scaled from Pages' 600 s to --max-age 30 s, so the warm load revalidates like a reopen after 10 minutes), with the backup as the
// signed-in database (tools/perf/fakefb.js): the app runs in its db mode with every background job. The phone is 390x844 with a 4x CPU
// throttle (CDP Emulation.setCPUThrottlingRate, main thread) and Fast 4G (165 ms per request, 9 Mbit/s shared) emulated by the server for the
// page, its service worker and its workers; the computers are 1440 and 3440 wide, unthrottled.
//   cold: empty cache, no service worker -> first paint, first contentful paint, Today usable (its buttons on screen, a frame painted and the
//         main thread free), bytes, the waterfall, what the service worker's install downloads and when.
//   idle: long tasks (trace RunTask >= 50 ms on the page's main thread, with the JS functions from the trace's CPU profile) in the first
//         --after s after Today is usable and the --idle s after that, without input.
//   warm: the same app opened again in a new tab once its service worker is active.
//   nav : from the click to the next frame with content: a tree, a line, back, the games list, a review, the analysis board (and its first
//         engine line), Today again, a move-card run, puzzles, "Is it safe?", Settings with the set gallery.
//   mem : after --use s of use (the screens above, over and over): the page's JS heap after a GC, DOM nodes, renderer memory; the engine workers.
//   fx  : (asked for by name) the art's effects (js/motion.js: sparkle, crack, confetti, flame, slap) with motion on, each fired alone on a quiet
//         screen after nav: the call's own time and the long tasks (trace RunTask >= 50 ms, and the observer) from the call to its end. Target: none.
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync, unlinkSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve, basename, dirname } from 'node:path';
import { loadavg, cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { perfServe, NETS, CACHE } from './perf/server.mjs';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const many = k => argv.flatMap((a, i) => (a === '--' + k ? [argv[i + 1]] : []));
const opt = (k, d) => { const v = many(k); return v.length ? v[v.length - 1] : d; };
const has = k => argv.includes('--' + k);
const ROOTS = (many('root').length ? many('root') : [REPO]).map(r => resolve(r));
const LABELS = ROOTS.map((r, i) => many('label')[i] || basename(r));
const RUNS = +opt('runs', 3), AFTER = +opt('after', 60), IDLE = +opt('idle', 120), USE = +opt('use', 300), MAX_AGE = +opt('max-age', 30);
const DEVICES = opt('devices', 'phone,pc1440,pc3440').split(',');
const PARTS = new Set(opt('parts', 'cold,idle,warm,nav,mem').split(','));
const OUT = resolve(opt('out', join(REPO, 'tools', '.perf-out')));
const BACKUP = opt('backup', process.env.CT_BACKUP || '');
const BUDGET = has('budget'), KEEP = has('keep-traces');
if (!BACKUP || !existsSync(BACKUP)) { console.error('perf: needs the backup (CT_BACKUP=... or --backup FILE)'); process.exit(2); }
mkdirSync(OUT, { recursive: true });

const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const DEV = {
  phone: { ctx: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true, userAgent: ANDROID }, cpu: 4, net: NETS.fast4g },
  pc1440: { ctx: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, cpu: 1, net: null },
  pc3440: { ctx: { viewport: { width: 3440, height: 1440 }, deviceScaleFactor: 1 }, cpu: 1, net: null },
};
// The targets (the brief of 2026-12-18): the phone's, and the computers' three times faster.
const TARGET = { phone: { cold: 3000, warm: 1200, ltAfter: 200, ltIdle: 100, nav: 300, fx: 50 } };
for (const d of ['pc1440', 'pc3440']) TARGET[d] = Object.fromEntries(Object.entries(TARGET.phone).map(([k, v]) => [k, k === 'fx' ? v : Math.round(v / 3)]));

// ---- in the page (every document, top frame only): long tasks, Today usable, navigation timing ----
const INSTR = () => {
  if (window.top !== window || location.href === 'about:blank') return;
  const P = window.__perf = { lt: [], dom: null, paint: null, usable: null };
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) P.lt.push({ s: Math.round(e.startTime), d: Math.round(e.duration) }); }).observe({ type: 'longtask', buffered: true }); } catch (e) { /* none */ }
  performance.mark('__perf_sync');
  // the next frame, then the next task: what a tap needs to be answered
  const after = f => requestAnimationFrame(() => { const paint = performance.now(), ch = new MessageChannel(); ch.port1.onmessage = () => f(paint, performance.now()); ch.port2.postMessage(0); });
  // Today with its buttons, drawn once the start has loaded everything (window.__boot '': a Today drawn earlier by background work does not count)
  P.today = () => { const v = document.getElementById('view'); return window.__boot === '' && !!v && !v.hidden && !v.querySelector('.skel') && !!v.querySelector('.t2head h1, .pagehead h1') && !!v.querySelector('button, a.item') && /^(#today)?$/.test(location.hash); };
  const mo = new MutationObserver(() => { if (P.dom == null && P.today()) { P.dom = performance.now(); mo.disconnect(); after((paint, t) => { P.paint = paint; P.usable = t; }); } });
  mo.observe(document, { childList: true, subtree: true });
  P.nav = (act, ready, timeout = 30000) => new Promise(res => {
    let done = false, to = null; const t0 = performance.now();
    const fin = r => { done = true; m.disconnect(); clearTimeout(to); clearInterval(iv); res(r); };
    const check = () => { if (done) return; let ok = false; try { ok = ready(); } catch (e) { ok = false; } if (ok) { const dom = performance.now() - t0; done = true; m.disconnect(); clearTimeout(to); clearInterval(iv); after((paint, t) => res({ ms: Math.round(t - t0), dom: Math.round(dom), paint: Math.round(paint - t0) })); } };
    const m = new MutationObserver(check); m.observe(document, { childList: true, subtree: true, attributes: true, characterData: true });
    const iv = setInterval(check, 50);
    to = setTimeout(() => { if (!done) fin({ ms: null, timeout: true }); }, timeout);
    try { act(); } catch (e) { fin({ ms: null, err: String(e && e.message || e) }); return; }
    check();
  });
  P.cal = () => { const t = performance.now(); let x = 0; for (let i = 0; i < 3e6; i++) x = (x + i * 7) % 1000003; return Math.round((performance.now() - t) * 10) / 10 + (x < 0 ? 1 : 0); };
};

// ---- the screens, from the click to the next frame with content ----
const BOARD = "!!document.querySelector('#view .cm-chessboard, #view svg.cm-chessboard, #view .board svg')";
const NAV = [
  { id: 'tree', label: 'Today -> a tree (Accelerated Dragon)', from: 'today', act: "location.hash = 'dragon'", ready: "!!document.querySelector('#view a.item[data-p]')" },
  { id: 'line', label: 'tree -> a line', act: "document.querySelectorAll('#view a.item[data-p]')[1].click()", ready: BOARD },
  { id: 'back', label: 'line -> back to the tree', act: 'history.back()', ready: "!!document.querySelector('#view a.item[data-p]')" },
  { id: 'games', label: 'Games list', act: "location.hash = 'games'", ready: "!!document.querySelector('#view a.item[href^=\"#game-\"]')" },
  { id: 'review', label: 'open a game review', act: "document.querySelector('#view a.item[href^=\"#game-\"]').click()", ready: "!!document.querySelector('#view .topbar') && !!document.querySelector('#view i.lb') && (" + BOARD + " || !!document.querySelector('#view .rvsum, #view .hero, #view .card'))" },
  { id: 'analysis', label: 'analysis board', act: "location.hash = 'analysis'", ready: BOARD, engine: "(document.querySelector('#evt') || {}).textContent && document.querySelector('#evt').textContent.trim() !== '…'" },
  { id: 'today', label: 'back to Today', act: "location.hash = 'today'", ready: 'window.__perf.today()' },
  { id: 'cards', label: 'Today -> Openings block (move cards)', act: "document.querySelector('#view button.item[data-blk=\"openings\"], #view button[data-blk=\"openings\"]').click()", ready: BOARD },
  { id: 'puzzles', label: 'Tactics -> Puzzles (first: loads the puzzles)', from: 'tr-tactics', act: "document.querySelector('#view button.item').click()", ready: BOARD },
  { id: 'safe', label: 'Calculation -> "Is it safe?"', from: 'tr-calc', act: "document.querySelector('#view a.item[href=\"#bcdrill\"]').click()", ready: "!!document.querySelector('#view .topbar') && (" + BOARD + " || !!document.querySelector('#view .actions button, #view .hero button'))" },
  { id: 'settings', label: 'Settings with the set gallery', from: 'today', act: "location.hash = 'settings'", ready: "document.querySelectorAll('#view .settile').length >= 20" },
];

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const med = xs => { const v = xs.filter(x => typeof x === 'number' && isFinite(x)).sort((a, b) => a - b); if (!v.length) return null; const m = v.length >> 1; return v.length % 2 ? v[m] : Math.round((v[m - 1] + v[m]) / 2); };
const kb = b => Math.round(b / 1024);

// ---- the trace: long tasks on the page's main thread, with their JS from the CPU profile ----
const CATS = ['-*', 'devtools.timeline', 'disabled-by-default-devtools.timeline', 'disabled-by-default-v8.cpu_profiler', 'blink.user_timing', 'v8.execute'];
function analyzeTrace(file, { origin }) {
  const raw = JSON.parse(readFileSync(file, 'utf8')); const ev = raw.traceEvents || raw;
  const marks = ev.filter(e => e.name === '__perf_sync' && e.args && e.args.data).sort((a, b) => a.ts - b.ts); // (the app's document: about:blank marks nothing)
  if (!marks.length) return { tasks: [], err: 'no sync mark' };
  const mk = marks[0], pid = mk.pid, tid = mk.tid, toMs = ts => (ts - mk.ts) / 1000 + mk.args.data.startTime;
  const prof = ev.find(e => e.name === 'Profile' && e.pid === pid && e.tid === tid);
  const nodes = new Map(), samples = [];
  if (prof) {
    let t = prof.args.data.startTime;
    for (const c of ev) {
      if (c.name !== 'ProfileChunk' || c.id !== prof.id || c.pid !== pid) continue;
      const d = c.args.data || {}, cp = d.cpuProfile || {};
      for (const n of cp.nodes || []) nodes.set(n.id, n);
      const s = cp.samples || [], dt = d.timeDeltas || [];
      for (let i = 0; i < s.length; i++) { t += dt[i] || 0; samples.push([t, s[i]]); }
    }
    samples.sort((a, b) => a[0] - b[0]);
  }
  const short = u => (u || '').replace(origin, '').replace(/^https?:\/\/[^/]+/, '');
  const fname = cf => `${cf.functionName || '(anon)'} ${short(cf.url)}:${(cf.lineNumber || 0) + 1}`;
  const mine = cf => cf.url && cf.url.startsWith(origin);
  const tasks = [];
  const main = ev.filter(e => e.pid === pid && e.tid === tid && e.ph === 'X');
  for (const e of main) {
    if (e.name !== 'RunTask' || e.dur < 50000) continue;
    const end = e.ts + e.dur;
    const inside = main.filter(k => k.ts >= e.ts && k.ts < end && k !== e && k.name !== 'RunTask' && k.name !== 'ThreadControllerImpl::RunTask');
    const entry = inside.filter(k => k.dur > 0).sort((a, b) => a.ts - b.ts || b.dur - a.dur)[0];
    const d = entry && entry.args && entry.args.data || {};
    const what = entry ? entry.name + (d.functionName ? ' ' + d.functionName : '') + (d.url ? ' ' + short(d.url) + (d.lineNumber != null ? ':' + (d.lineNumber + 1) : '') : '') + (d.type ? ' ' + d.type : '') : '';
    const gc = inside.filter(k => k.name === 'MajorGC' || k.name === 'MinorGC').reduce((a, k) => a + k.dur, 0) / 1000;
    const lay = inside.filter(k => k.name === 'Layout' || k.name === 'UpdateLayoutTree').reduce((a, k) => a + k.dur, 0) / 1000;
    const self = new Map(), stacks = new Map(); let n = 0;
    let lo = 0, hi = samples.length; while (lo < hi) { const m = (lo + hi) >> 1; if (samples[m][0] < e.ts) lo = m + 1; else hi = m; }
    for (let i = lo; i < samples.length && samples[i][0] <= end; i++) {
      const nd = nodes.get(samples[i][1]); if (!nd) continue; n++;
      const cf = nd.callFrame; if (['(idle)', '(program)', '(root)'].includes(cf.functionName) && !cf.url) { self.set(cf.functionName, (self.get(cf.functionName) || 0) + 1); continue; }
      self.set(fname(cf), (self.get(fname(cf)) || 0) + 1);
      const fr = []; for (let x = nd; x; x = x.parent != null ? nodes.get(x.parent) : null) if (mine(x.callFrame) && x.callFrame.functionName) fr.push(x.callFrame.functionName + ':' + ((x.callFrame.lineNumber || 0) + 1) + ' ' + short(x.callFrame.url).replace(/^\/js\//, ''));
      const path = fr.reverse().filter((f, j, a) => j === 0 || a[j - 1] !== f);
      const key = path.length > 9 ? [...path.slice(0, 5), '…', ...path.slice(-3)].join(' > ') : path.join(' > ') || '(not app code)';
      stacks.set(key, (stacks.get(key) || 0) + 1);
    }
    const top = (m, k) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, k).map(([f, c]) => ({ f, pct: n ? Math.round(100 * c / n) : 0 }));
    // sync: the task holds the trace's sync mark (a trace started on an open page marks it then: that task is the tracer starting, not the app)
    tasks.push({ s: Math.round(toMs(e.ts)), d: Math.round(e.dur / 1000), what, gc: Math.round(gc), layout: Math.round(lay), self: top(self, 5), stacks: top(stacks, 3), sync: mk.ts >= e.ts && mk.ts <= end });
  }
  return { tasks };
}
async function traced(browser, page, name, fn) {
  const file = join(OUT, name + '.trace.json');
  await browser.startTracing(page, { path: file, categories: CATS });
  // a trace of a page already open gets its own mark (the document's clock); a new document marks itself (INSTR)
  if (page.url() !== 'about:blank') await page.evaluate(() => performance.mark('__perf_sync')).catch(() => {});
  let r; try { r = await fn(); } finally { await browser.stopTracing(); }
  return { r, file };
}
const takeTrace = (file, origin) => { let a; try { a = analyzeTrace(file, { origin }); } catch (e) { a = { tasks: [], err: e.message }; } if (!KEEP) try { unlinkSync(file); } catch (e) { /* gone */ } return a; };

// ---- one run: one checkout, one device, a fresh browser ----
function rss(tag) {
  try {
    const ps = execFileSync('ps', ['-A', '-o', 'pid=,ppid=,rss=,command='], { encoding: 'utf8', maxBuffer: 64 << 20 }).split('\n').map(l => l.trim().match(/^(\d+)\s+(\d+)\s+(\d+)\s+(.*)$/)).filter(Boolean).map(m => ({ pid: +m[1], ppid: +m[2], rss: +m[3], cmd: m[4] }));
    const root = ps.find(p => p.cmd.includes(tag) && !p.cmd.includes('--type=')); if (!root) return null;
    const kids = []; const walk = pid => { for (const p of ps) if (p.ppid === pid) { kids.push(p); walk(p.pid); } }; walk(root.pid);
    const r = kids.filter(p => /--type=renderer/.test(p.cmd)).map(p => p.rss);
    return { rendererMB: Math.round(r.reduce((a, b) => a + b, 0) / 1024), biggestRendererMB: Math.round(Math.max(0, ...r) / 1024), renderers: r.length, allMB: Math.round((root.rss + kids.reduce((a, p) => a + p.rss, 0)) / 1024) };
  } catch (e) { return null; }
}
const cat = e => /\/engine\//.test(e.path) ? 'engine' : /__perffb/.test(e.path) ? 'firebase' : /^\/__perf\/backup/.test(e.path) ? 'save' : /^\/data\//.test(e.path) ? 'data' : /^\/js\/|^\/lib\/.*\.js/.test(e.path) ? 'js' : /\.css/.test(e.path) ? 'css' : /\.(webp|png|svg)/.test(e.path) ? 'img' : /\.wav/.test(e.path) ? 'sound' : 'other';
const who = e => /sw\.js/.test(e.ref) ? 'sw' : /\/engine\//.test(e.ref) ? 'worker' : 'page';
function bytesOf(list, t0, t1) {
  const sel = list.filter(e => e.t0 >= t0 && e.t0 < t1), by = {};
  for (const e of sel) { const k = cat(e); by[k] = (by[k] || 0) + e.bytes; }
  const sw = sel.filter(e => who(e) === 'sw');
  return { total: sel.reduce((a, e) => a + e.bytes, 0), requests: sel.length, byKind: by, sw: { requests: sw.length, bytes: sw.reduce((a, e) => a + e.bytes, 0), from: sw.length ? Math.round(Math.min(...sw.map(e => e.t0))) : null, to: sw.length ? Math.round(Math.max(...sw.map(e => e.tEnd || e.t0))) : null } };
}
// everything downloaded (KB), and the engines' share of it
const dayBytes = list => ({ kb: Math.round(list.reduce((a, e) => a + e.bytes, 0) / 1024), engineKB: Math.round(list.filter(e => /\/engine\//.test(e.path)).reduce((a, e) => a + e.bytes, 0) / 1024) });
const waterfall = (list, t1) => list.filter(e => e.t0 < t1).sort((a, b) => a.t0 - b.t0).map(e => ({ path: e.path, by: who(e), status: e.status, kb: Math.round(e.bytes / 102.4) / 10, start: Math.round(e.t0), first: Math.round(e.tFirst || 0), end: Math.round(e.tEnd || 0) }));

// Chess.com's month file, which the app fetches at every start (fetchNew): his current month as Chess.com has it, less the rapid games the
// backup and the seed do not have (so no new game is analysed during a run: every run sees the same file). Kept in tools/.perf-cache.
async function chessArchive() {
  const file = join(CACHE, 'chesscom-month.pgn');
  if (existsSync(file)) return readFileSync(file, 'utf8');
  try {
    const bk = JSON.parse(readFileSync(BACKUP, 'utf8')), user = String((bk.meta || {}).ccUser || 'oryosef2030').toLowerCase(), d = new Date();
    const r = await fetch(`https://api.chess.com/pub/player/${user}/games/${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/pgn`, { headers: { 'user-agent': 'chess-trainer perf harness' } });
    if (!r.ok) throw new Error('chess.com ' + r.status);
    const ids = new Set([...(bk.games || []), ...JSON.parse(readFileSync(join(REPO, 'data', 'games-seed.json'), 'utf8'))].map(g => g.id));
    const keep = (await r.text()).replace(/\r/g, '').split(/\n(?=\[Event )/).filter(g => ids.has(((/\[Link "([^"]*)"\]/.exec(g) || [])[1] || '').split('/').pop()) || !(parseInt((/\[TimeControl "([^"]*)"\]/.exec(g) || [])[1], 10) >= 600));
    mkdirSync(CACHE, { recursive: true }); writeFileSync(file, keep.join('\n\n') + '\n');
    return readFileSync(file, 'utf8');
  } catch (e) { log('chess.com month file not available (' + e.message + '): the app gets an empty one'); return ''; }
}
const ARCHIVE = await chessArchive(), ARCHIVE_GZ = gzipSync(ARCHIVE).length;
// no page, frame or worker of a run reaches Chess.com or Lichess (a page's api.chess.com requests are answered below, before any lookup)
const BLOCK = '--host-resolver-rules=' + ['chess.com', '*.chess.com', 'lichess.org', '*.lichess.org', '*.lichess.ovh'].map(h => `MAP ${h} ~NOTFOUND`).join(', ');
async function newPage(ctx, dev) {
  const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
  // api.chess.com answers with the month file, and a player's account (fair play, js/fairplay.js) as an open one, after the network profile's
  // latency and transfer time (CDP Fetch: the HTTP cache stays on)
  await cdp.send('Fetch.enable', { patterns: [{ urlPattern: 'https://api.chess.com/*' }] });
  cdp.on('Fetch.requestPaused', async e => {
    const player = /\/pub\/player\/[^/]+\/?$/.test(new URL(e.request.url).pathname), body = player ? JSON.stringify({ status: 'basic' }) : ARCHIVE;
    if (dev.net) await sleep(dev.net.latency + (player ? 300 : ARCHIVE_GZ) / dev.net.down * 1000);
    await cdp.send('Fetch.fulfillRequest', { requestId: e.requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: player ? 'application/json' : 'application/x-chess-pgn' }, { name: 'access-control-allow-origin', value: '*' }], body: Buffer.from(body).toString('base64') }).catch(() => {});
  });
  if (dev.cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: dev.cpu });
  await cdp.send('Performance.enable');
  const errs = []; page.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  return { page, cdp, errs };
}
async function waitUsable(page, ms = 120000) {
  await page.waitForFunction(() => window.__perf && window.__perf.usable != null, null, { timeout: ms, polling: 250 });
  return page.evaluate(() => {
    const p = window.__perf, pt = n => { const e = performance.getEntriesByName(n)[0]; return e ? Math.round(e.startTime) : null; };
    return { fp: pt('first-paint'), fcp: pt('first-contentful-paint'), dom: Math.round(p.dom), paint: Math.round(p.paint), usable: Math.round(p.usable), dcl: Math.round(performance.getEntriesByType('navigation')[0]?.domContentLoadedEventEnd || 0), load: Math.round(performance.getEntriesByType('navigation')[0]?.loadEventEnd || 0) };
  });
}
const metrics = async cdp => { const m = {}; for (const x of (await cdp.send('Performance.getMetrics')).metrics) m[x.name] = x.value; return m; };
async function engineInfo(page) {
  return page.evaluate(async () => { try { const e = await import('/js/engine.js'); const d = e.deviceInfo(); return { ...d, label: e.label(), waiting: e.waiting(), hashMB: d.kind === 'full' ? (d.threads > 1 ? (d.phone ? 128 : 256) : 64) : 32, quickHashMB: 16 }; } catch (err) { return { err: String(err) }; } }).then(async x => ({ ...x, workers: page.workers().map(w => w.url().replace(/^https:\/\/[^/]+/, '')) }));
}
async function closeModals(page) {
  for (let i = 0; i < 3; i++) {
    const did = await page.evaluate(() => { const x = document.querySelector('#roast #rx, #rankup button, .looksheet button'); if (x) { x.click(); return true; } return false; }).catch(() => false);
    if (!did) return; await sleep(600);
  }
}
async function navAll(page, dev, { quiet = false } = {}) {
  const out = {};
  await page.evaluate(() => { location.hash = 'today'; }); await sleep(1500); await closeModals(page);
  for (const s of NAV) {
    if (s.from) { await page.evaluate(h => { if (location.hash !== '#' + h) location.hash = h; }, s.from); await sleep(1500); await closeModals(page); }
    const lt0 = await page.evaluate(() => window.__perf.lt.length);
    const r = await page.evaluate(([a, rd]) => window.__perf.nav(new Function(a), new Function('return (' + rd + ')')), [s.act, s.ready]).catch(e => ({ ms: null, err: e.message.slice(0, 120) }));
    if (s.engine && r.ms != null) {
      const t = Date.now(); const ok = await page.waitForFunction(new Function('return (' + s.engine + ')'), null, { timeout: 60000, polling: 50 }).then(() => true).catch(() => false);
      r.firstEngineLineMs = ok ? r.ms + (Date.now() - t) : null; r.engineWaiting = (await engineInfo(page)).waiting;
    }
    await sleep(dev.cpu > 1 ? 2500 : 1200);
    r.longTasks = await page.evaluate(n => window.__perf.lt.slice(n).map(x => x.d), lt0);
    await closeModals(page);
    out[s.id] = r;
    if (!quiet) log(`   nav ${s.id}: ${r.ms == null ? (r.timeout ? 'timeout' : r.err) : r.ms + ' ms'}${r.firstEngineLineMs ? ` (engine line ${r.firstEngineLineMs} ms)` : ''}${r.longTasks.length ? ' lt ' + r.longTasks.join(',') : ''}`);
  }
  return out;
}

// ---- the art's effects, with motion on (the address gets `motion`: js/motion.js runs under webdriver only then) ----
const FX = [['sparkle', 950], ['crack', 400], ['confetti', 2500], ['flame', 3000], ['slap', 600]];
// Today with motion on, then quiet (what the screen started is done): not traced, so the trace holds the effects only
async function fxPrep(page, dev) {
  await page.evaluate(() => { location.hash = 'today'; }); await sleep(1500); await closeModals(page);
  await page.evaluate(() => { if (!/[?&]motion\b/.test(location.search)) history.replaceState(history.state, '', location.pathname + (location.search ? location.search + '&' : '?') + 'motion' + location.hash); });
  await sleep(dev.cpu > 1 ? 4000 : 2000);
}
async function fxAll(page) {
  const out = [];
  for (const [name, wait] of FX) {
    out.push(await page.evaluate(async ([name, wait]) => {
      const M = await import('/js/motion.js'), host = document.querySelector('#view .hero, #view .card, #view section') || document.body;
      const pic = document.createElement('img'); pic.className = 'pic'; pic.src = 'img/crests/e4.webp'; pic.width = pic.height = 52; host.appendChild(pic);
      await new Promise(r => { if (pic.complete) r(); else { pic.onload = pic.onerror = r; } });
      const k = name + performance.now(), n0 = window.__perf.lt.length, t0 = performance.now();
      if (name === 'sparkle') M.sparkle(pic, k); else if (name === 'crack') M.crack(pic, k); else if (name === 'confetti') M.confetti(k); else if (name === 'flame') M.flame(host, k); else M.slap(pic);
      const spawn = Math.round((performance.now() - t0) * 10) / 10, anims = document.getAnimations().filter(a => /^m-/.test(a.animationName || '') && a.playState === 'running').length;
      await new Promise(r => setTimeout(r, wait));
      pic.remove(); host.querySelector('.m-flame')?.remove();
      return { name, spawn, anims, at: [Math.round(t0), Math.round(performance.now())], lt: window.__perf.lt.slice(n0).filter(x => x.s >= t0 - 1).map(x => x.d) };
    }, [name, wait]).catch(e => ({ name, err: e.message.slice(0, 120), lt: [] })));
    const r = out[out.length - 1]; log(`   fx ${name}: ${r.err || `call ${r.spawn} ms, ${r.anims} animations running, long tasks ${r.lt.length ? r.lt.join(',') : 'none'}`}`);
  }
  return out;
}

async function runOnce({ root, label, server, devName, runNo }) {
  const dev = DEV[devName], tag = `--perf-run=${label}-${devName}-${runNo}-${Date.now()}`;
  const R = { label, device: devName, run: runNo, load: loadavg().map(x => Math.round(x * 10) / 10), cores: cpus().length };
  const browser = await chromium.launch({ args: [`--ignore-certificate-errors-spki-list=${server.spki}`, BLOCK, tag] });
  server.resetDb();
  try {
    const ctx = await browser.newContext({ ...dev.ctx, serviceWorkers: 'allow', locale: 'en-US' });
    await ctx.addInitScript(() => { try { if (!localStorage.getItem('prefs1')) localStorage.setItem('prefs1', JSON.stringify({ lookAsked: true, look: 'club', mode: 'auto' })); localStorage.setItem('lang', 'en'); } catch (e) { /* none */ } });
    await ctx.addInitScript(INSTR);
    server.setNet(dev.net);
    const origin = server.url;
    // ---- cold ----
    let { page, cdp, errs } = await newPage(ctx, dev);
    server.mark();
    const tr = await traced(browser, page, `${label}-${devName}-${runNo}-cold`, async () => {
      await page.goto(origin + '/#today', { waitUntil: 'commit', timeout: 120000 });
      const c = await waitUsable(page);
      if (PARTS.has('idle')) await sleep(Math.max(0, c.usable + AFTER * 1000 - (await page.evaluate(() => performance.now()))));
      return c;
    });
    R.cold = tr.r; R.cold.cal = await page.evaluate(() => window.__perf.cal());
    const swLog = server.log.slice();
    R.cold.bytesToUsable = bytesOf(swLog, -1, R.cold.usable);
    R.cold.bytesFirst60s = bytesOf(swLog, -1, R.cold.usable + AFTER * 1000);
    R.cold.waterfall = waterfall(swLog, R.cold.usable + 3000);
    R.cold.crossOrigin = await page.evaluate(o => performance.getEntriesByType('resource').filter(e => !e.name.startsWith(o)).map(e => ({ url: e.name.slice(0, 90), start: Math.round(e.startTime), end: Math.round(e.responseEnd), kb: Math.round(e.transferSize / 102.4) / 10 })), origin);
    const lt = takeTrace(tr.file, origin);
    const ltObs = await page.evaluate(() => window.__perf.lt);
    R.longTasks = { trace: lt.tasks, err: lt.err, observer: ltObs };
    R.engineAfterLoad = await engineInfo(page);
    R.heapAfterLoad = Math.round((await metrics(cdp)).JSHeapUsedSize / 1048576);
    log(`  ${label} ${devName} #${runNo} cold: fcp ${R.cold.fcp} usable ${R.cold.usable} ms, ${kb(R.cold.bytesToUsable.total)} KB to usable (sw ${kb(R.cold.bytesToUsable.sw.bytes)} KB), cal ${R.cold.cal} ms`);
    if (PARTS.has('idle')) {
      const tri = await traced(browser, page, `${label}-${devName}-${runNo}-idle`, () => sleep(IDLE * 1000));
      const li = takeTrace(tri.file, origin);
      R.longTasksIdle = { trace: li.tasks, err: li.err, observer: (await page.evaluate(() => window.__perf.lt)).filter(x => x.s >= R.cold.usable + AFTER * 1000) };
      R.engineAfterIdle = await engineInfo(page);
    }
    const LT = R.longTasks.observer.filter(x => x.s >= R.cold.usable && x.s < R.cold.usable + AFTER * 1000);
    R.cold.ltAfterMax = LT.length ? Math.max(...LT.map(x => x.d)) : 0;
    R.cold.ltAfterCount = LT.length;
    if (R.longTasksIdle) { const I = R.longTasksIdle.observer; R.cold.ltIdleMax = I.length ? Math.max(...I.map(x => x.d)) : 0; R.cold.ltIdleCount = I.length; }
    log(`   long tasks after usable: ${R.cold.ltAfterCount} (max ${R.cold.ltAfterMax} ms)${R.longTasksIdle ? `; idle: ${R.cold.ltIdleCount} (max ${R.cold.ltIdleMax} ms)` : ''}`);
    R.errors = errs.slice(0, 10);
    // ---- warm ----
    if (PARTS.has('warm') || PARTS.has('nav') || PARTS.has('mem') || PARTS.has('fx')) {
      // a later day: the service worker installed and the engine downloaded (the network is let go meanwhile, so the 100 MB full engine of a
      // phone that has 6 GB or more is in its cache as on a real phone), then the app opened again in a new tab
      server.setNet(null);
      await Promise.race([page.evaluate(() => navigator.serviceWorker && navigator.serviceWorker.ready).catch(() => null), sleep(60000)]);
      for (let i = 0; i < 240; i++) { const busy = server.log.some(e => !e.tEnd && !e.aborted), last = server.log.reduce((m, e) => Math.max(m, e.tEnd || e.t0), 0); if ((!busy && server.now() - last > 3000) || i === 239) break; await sleep(1000); }
      R.swControlled = await page.evaluate(() => !!(navigator.serviceWorker && navigator.serviceWorker.controller));
      await page.close();
      // the first load is not cross-origin isolated (no service worker yet), so its engine is the one-thread build; a later start (isolated)
      // uses the threaded one, another download: one start with the network let go fetches it (and keeps what a start keeps), as on a real phone
      ({ page, cdp, errs } = await newPage(ctx, { ...dev, cpu: 1 }));
      await page.goto(origin + '/#today', { waitUntil: 'commit', timeout: 120000 }); await waitUsable(page).catch(() => null);
      await Promise.race([page.evaluate(async () => { const e = await import('/js/engine.js'); await e.start(); }).catch(() => null), sleep(180000)]);
      await sleep(26000); // the derived data is kept 20 s after the first screen (js/app.js dcKeep)
      for (let i = 0; i < 240; i++) { const busy = server.log.some(e => !e.tEnd && !e.aborted), last = server.log.reduce((m, e) => Math.max(m, e.tEnd || e.t0), 0); if ((!busy && server.now() - last > 3000) || i === 239) break; await sleep(1000); }
      R.engineBeforeWarm = await engineInfo(page);
      await page.close();
      await sleep(MAX_AGE * 1000 + 1500); // every HTTP cache entry stale again: the warm start revalidates, as a start 10 minutes after the last
      server.setNet(dev.net);
      ({ page, cdp, errs } = await newPage(ctx, dev));
      R.day1 = dayBytes(server.log); // the first visit, its background work, and one start that needed the engine
      server.mark();
      const tw = await traced(browser, page, `${label}-${devName}-${runNo}-warm`, async () => {
        await page.goto(origin + '/#today', { waitUntil: 'commit', timeout: 120000 });
        const w = await waitUsable(page); await sleep(3000); return w;
      });
      R.warm = tw.r; R.warm.controlled = await page.evaluate(() => !!(navigator.serviceWorker && navigator.serviceWorker.controller));
      R.warm.bytesToUsable = bytesOf(server.log, -1, R.warm.usable);
      R.warm.waterfall = waterfall(server.log, R.warm.usable + 1000);
      R.warm.longTasks = takeTrace(tw.file, origin).tasks;
      log(`  ${label} ${devName} #${runNo} warm: fcp ${R.warm.fcp} usable ${R.warm.usable} ms, ${kb(R.warm.bytesToUsable.total)} KB, ${R.warm.bytesToUsable.requests} requests, sw ${R.warm.controlled}`);
      const tUse = Date.now();
      if (PARTS.has('nav') || PARTS.has('mem')) { await sleep(dev.cpu > 1 ? 4000 : 1500); R.nav = await navAll(page, dev); }
      if (PARTS.has('fx')) { await fxPrep(page, dev); const tf = await traced(browser, page, `${label}-${devName}-${runNo}-fx`, () => fxAll(page)); R.fx = tf.r; const tt = takeTrace(tf.file, origin).tasks; R.fxTrace = tt.filter(t => !t.sync); R.fxTraceStart = tt.filter(t => t.sync); }
      R.engineAfterNav = await engineInfo(page);
      R.day2 = dayBytes(server.log); // a later start and the screens
      if (PARTS.has('mem')) {
        let rounds = 1; while (Date.now() - tUse < USE * 1000) { await navAll(page, dev, { quiet: true }); rounds++; }
        await page.evaluate(() => { location.hash = 'today'; }); await sleep(3000);
        await cdp.send('HeapProfiler.collectGarbage');
        const m = await metrics(cdp), hu = await cdp.send('Runtime.getHeapUsage');
        R.mem = { minutes: Math.round((Date.now() - tUse) / 6000) / 10, rounds, heapMB: Math.round(hu.usedSize / 1048576), heapTotalMB: Math.round(hu.totalSize / 1048576), nodes: m.Nodes, listeners: m.JSEventListeners, documents: m.Documents, ...(rss(tag) || {}), engine: await engineInfo(page) };
        log(`   memory after ${R.mem.minutes} min: heap ${R.mem.heapMB} MB, ${R.mem.nodes} nodes, renderers ${R.mem.rendererMB} MB`);
      }
      R.errors.push(...errs.slice(0, 10));
    }
  } catch (e) { R.crash = String(e && e.stack || e).slice(0, 600); log('  CRASH', R.crash); }
  finally { await browser.close().catch(() => {}); }
  return R;
}

// ---- the report ----
function summarize(results) {
  const S = {};
  for (const r of results) {
    const k = r.label + '|' + r.device; const s = S[k] ||= { label: r.label, device: r.device, runs: [] }; s.runs.push(r);
  }
  for (const s of Object.values(S)) {
    const g = f => med(s.runs.map(r => { try { return f(r); } catch (e) { return null; } }));
    s.med = {
      coldFcp: g(r => r.cold.fcp), coldUsable: g(r => r.cold.usable), coldKB: g(r => kb(r.cold.bytesToUsable.total)), coldSwKB: g(r => kb(r.cold.bytesToUsable.sw.bytes)), cold60KB: g(r => kb(r.cold.bytesFirst60s.total)),
      warmFcp: g(r => r.warm.fcp), warmUsable: g(r => r.warm.usable), warmKB: g(r => kb(r.warm.bytesToUsable.total)), warmReq: g(r => r.warm.bytesToUsable.requests),
      ltAfterMax: g(r => r.cold.ltAfterMax), ltAfterCount: g(r => r.cold.ltAfterCount), ltIdleMax: g(r => r.cold.ltIdleMax), ltIdleCount: g(r => r.cold.ltIdleCount),
      dayMB: g(r => Math.round((r.day1.kb + r.day2.kb) / 1024)), engineMB: g(r => Math.round((r.day1.engineKB + r.day2.engineKB) / 1024)),
      heapMB: g(r => r.mem.heapMB), nodes: g(r => r.mem.nodes), rendererMB: g(r => r.mem.rendererMB), cal: g(r => r.cold.cal),
      nav: Object.fromEntries(NAV.map(n => [n.id, g(r => r.nav[n.id].ms)])), engineLine: g(r => r.nav.analysis.firstEngineLineMs),
      fx: Object.fromEntries(FX.map(([n]) => [n, g(r => Math.max(0, ...r.fx.find(x => x.name === n).lt))])), fxCall: g(r => Math.max(...r.fx.map(x => x.spawn || 0))), fxTrace: g(r => Math.max(0, ...r.fxTrace.map(t => t.d))),
    };
    s.load = s.runs.map(r => r.load[0]);
  }
  return Object.values(S);
}
function budgetOf(s) {
  const T = TARGET[s.device], m = s.med, miss = [];
  const chk = (name, v, lim) => { if (v == null) return; if (v > lim) miss.push(`${name} ${v} > ${lim}`); };
  if (PARTS.has('cold')) chk('cold usable', m.coldUsable, T.cold);
  if (PARTS.has('warm')) chk('warm usable', m.warmUsable, T.warm);
  if (PARTS.has('idle')) { chk('long task after usable', m.ltAfterMax, T.ltAfter); chk('long task while idle', m.ltIdleMax, T.ltIdle); }
  if (PARTS.has('nav')) for (const n of NAV) chk('nav ' + n.id, m.nav[n.id], T.nav);
  if (PARTS.has('fx')) { for (const [n] of FX) chk('effect ' + n + ': longest task', m.fx[n] || null, T.fx - 1); chk('effects: longest task in the trace', m.fxTrace || null, T.fx - 1); }
  return miss;
}
function markdown(results, sums) {
  const L = [];
  const by = (dev) => sums.filter(s => s.device === dev);
  L.push(`Runs: ${RUNS} per checkout and device, back to back; medians. Host: ${cpus().length} cores; load (1 min) at each run: ${[...new Set(sums.flatMap(s => s.load))].join(', ')}.`, '');
  const row = (name, f, unit = '') => `| ${name} | ${sums.map(s => { const v = f(s.med); return v == null ? '-' : v + unit; }).join(' | ')} |`;
  L.push(`| | ${sums.map(s => `${s.label} ${s.device}`).join(' | ')} |`, `|---|${sums.map(() => '---').join('|')}|`);
  L.push(row('cold: first contentful paint', m => m.coldFcp, ' ms'), row('cold: Today usable', m => m.coldUsable, ' ms'), row('cold: KB to usable (service worker)', m => m.coldKB == null ? null : `${m.coldKB} (${m.coldSwKB})`), row('cold: KB in the first 60 s', m => m.cold60KB));
  L.push(row('warm: first contentful paint', m => m.warmFcp, ' ms'), row('warm: Today usable', m => m.warmUsable, ' ms'), row('warm: KB / requests to usable', m => m.warmKB == null ? null : `${m.warmKB} / ${m.warmReq}`));
  L.push(row(`longest task, ${AFTER} s after usable (count)`, m => m.ltAfterMax == null ? null : `${m.ltAfterMax} ms (${m.ltAfterCount})`), row(`longest task, ${IDLE} s idle (count)`, m => m.ltIdleMax == null ? null : `${m.ltIdleMax} ms (${m.ltIdleCount})`));
  for (const n of NAV) L.push(row('nav: ' + n.label, m => m.nav[n.id], ' ms'));
  if (PARTS.has('fx')) { for (const [n] of FX) L.push(row(`effect ${n}: longest task (0: none over 50 ms)`, m => m.fx[n], ' ms')); L.push(row('effects: the longest call', m => m.fxCall, ' ms'), row('effects: longest task in the trace', m => m.fxTrace, ' ms')); }
  L.push(row('first day: MB downloaded (the engines)', m => m.dayMB == null ? null : `${m.dayMB} (${m.engineMB})`), row('analysis board: first engine line', m => m.engineLine, ' ms'), row(`memory after ${Math.round(USE / 60)} min: JS heap`, m => m.heapMB, ' MB'), row('memory: DOM nodes', m => m.nodes), row('memory: renderer processes', m => m.rendererMB, ' MB'), row('CPU check (3M-step loop)', m => m.cal, ' ms'));
  L.push('');
  for (const s of sums) { const miss = budgetOf(s); L.push(`- **${s.label} ${s.device}** budget: ${miss.length ? 'missed: ' + miss.join('; ') : 'met'}`); }
  L.push('');
  // the long tasks of the last root's first run per device, with their JS
  for (const s of sums) {
    const r = s.runs[0]; if (!r.longTasks) continue;
    const all = [...(r.longTasks.trace || []).map(t => ({ ...t, w: 'load+' + AFTER + 's' })), ...((r.longTasksIdle || {}).trace || []).map(t => ({ ...t, w: 'idle' }))].sort((a, b) => b.d - a.d).slice(0, 12);
    if (!all.length) continue;
    L.push(`### Long tasks: ${s.label} ${s.device} (run 1, cold load; trace, >= 50 ms)`, '', '| at (ms) | ms | window | task | top JS (self) | app stack |', '|---|---|---|---|---|---|');
    for (const t of all) L.push(`| ${t.s} | ${t.d} | ${t.w} | ${(t.what || '').replace(/\|/g, '/').slice(0, 70)}${t.gc ? ` (GC ${t.gc})` : ''}${t.layout ? ` (layout ${t.layout})` : ''} | ${t.self.slice(0, 3).map(x => `${x.f.replace(/\|/g, '/')} ${x.pct}%`).join('<br>')} | ${t.stacks.slice(0, 2).map(x => `${x.f.replace(/\|/g, '/')} (${x.pct}%)`).join('<br>')} |`);
    L.push('');
  }
  for (const s of sums) {
    const r = s.runs[0]; if (!r.cold) continue;
    const b = r.cold.bytesToUsable, w = r.cold.waterfall.filter(e => e.kb >= 20 || e.by === 'sw' && e.start < r.cold.usable).slice(0, 30);
    L.push(`### Cold waterfall: ${s.label} ${s.device} (run 1; usable at ${r.cold.usable} ms; ${kb(b.total)} KB in ${b.requests} requests, by kind ${Object.entries(b.byKind).map(([k, v]) => k + ' ' + kb(v)).join(', ')}; service worker install ${b.sw.requests} requests, ${kb(r.cold.bytesFirst60s.sw.bytes)} KB from ${r.cold.bytesFirst60s.sw.from} to ${r.cold.bytesFirst60s.sw.to} ms)`, '');
    L.push('| start | first byte | end | KB | by | path |', '|---|---|---|---|---|---|');
    for (const e of w) L.push(`| ${e.start} | ${e.first} | ${e.end} | ${e.kb} | ${e.by} | ${e.path} |`);
    L.push('');
  }
  for (const s of sums) {
    const r = s.runs[0], e = r.mem && r.mem.engine || r.engineAfterNav || r.engineAfterLoad; if (!e) continue;
    L.push(`- engine ${s.label} ${s.device}: ${e.label || e.err}; kind ${e.kind}, threads ${e.threads}, hash ${e.hashMB} MB (+ the quick-label engine ${e.quickHashMB} MB when it runs); workers: ${(e.workers || []).join(', ') || 'none'}; queue after load ${JSON.stringify((r.engineAfterLoad || {}).waiting)}${r.engineAfterIdle ? `, after idle ${JSON.stringify(r.engineAfterIdle.waiting)}` : ''}`);
  }
  return L.join('\n');
}

// ---- main: every run, roots interleaved ----
const servers = [];
for (const root of ROOTS) servers.push(await perfServe({ root, backup: BACKUP, maxAge: MAX_AGE }));
const results = [];
const t0 = Date.now();
try {
  for (let run = 1; run <= RUNS; run++) for (const devName of DEVICES) for (let i = 0; i < ROOTS.length; i++) {
    log(`run ${run}/${RUNS} ${LABELS[i]} ${devName} (load ${loadavg()[0].toFixed(1)})`);
    results.push(await runOnce({ root: ROOTS[i], label: LABELS[i], server: servers[i], devName, runNo: run }));
  }
} finally { for (const s of servers) await s.close(); }
const sums = summarize(results);
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const jsonFile = opt('json', join(OUT, `perf-${stamp}.json`)), mdFile = opt('md', join(OUT, `perf-${stamp}.md`));
writeFileSync(jsonFile, JSON.stringify({ at: new Date().toISOString(), roots: ROOTS, labels: LABELS, runs: RUNS, devices: DEVICES, parts: [...PARTS], after: AFTER, idle: IDLE, use: USE, minutes: Math.round((Date.now() - t0) / 6000) / 10, summary: sums.map(s => ({ label: s.label, device: s.device, med: s.med, load: s.load, budget: budgetOf(s) })), results }, null, 1));
const md = markdown(results, sums);
writeFileSync(mdFile, md + '\n');
console.log('\n' + md + `\n\nJSON: ${jsonFile}\nMarkdown: ${mdFile}`);
if (BUDGET) {
  const last = sums.filter(s => s.label === LABELS[LABELS.length - 1]), miss = last.flatMap(s => budgetOf(s).map(x => `${s.device}: ${x}`));
  if (results.some(r => r.crash)) miss.push('a run crashed');
  console.log(miss.length ? `\nBUDGET MISSED (${LABELS[LABELS.length - 1]}):\n  ${miss.join('\n  ')}` : `\nBudget met (${LABELS[LABELS.length - 1]}).`);
  process.exit(miss.length ? 1 : 0);
}
