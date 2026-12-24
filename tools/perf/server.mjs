// The perf harness's server (tools/perf.mjs): a repo checkout over HTTP/2 + TLS on localhost, as GitHub Pages serves it (gzip, ETag,
// Cache-Control), with the network of a profile emulated here for every request the page, its service worker and its workers make
// (latency before the response, one shared download rate), and the signed-in mode faked: /js/fb.js is tools/perf/fakefb.js (the real
// Firebase SDK, served from a local copy, with the backup file as the database). Every response is logged for the waterfall.
import http2 from 'node:http2';
import { readFile, stat, mkdir, writeFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { extname, join, normalize, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { weekOf, weekAt } from '../../js/stats.js';

const HERE = dirname(fileURLToPath(import.meta.url));
export const CACHE = join(HERE, '..', '.perf-cache');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.wasm': 'application/wasm', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.wav': 'audio/wav' };
const GZ = new Set(['.html', '.js', '.mjs', '.json', '.css', '.svg', '.webmanifest']);
const FB = ['firebase-app', 'firebase-auth', 'firebase-firestore'], FB_VER = '10.12.2';

// The network profiles (Chrome DevTools' presets: latency per request, download in bytes per second).
export const NETS = { fast4g: { latency: 165, down: 9e6 * 0.9 / 8 }, none: null };

async function ensureCert() {
  await mkdir(CACHE, { recursive: true });
  const key = join(CACHE, 'key.pem'), cert = join(CACHE, 'cert.pem');
  if (!existsSync(key) || !existsSync(cert)) execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '3650', '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost,IP:127.0.0.1'], { stdio: 'ignore' });
  // the certificate's public key, for Chromium's --ignore-certificate-errors-spki-list: the page is then a valid https origin, so the HTTP
  // cache and the service worker behave as on GitHub Pages (a certificate error turns the HTTP cache off)
  const spki = execFileSync('sh', ['-c', `openssl x509 -pubkey -noout -in '${cert}' | openssl pkey -pubin -outform der | openssl dgst -sha256 -binary | base64`], { encoding: 'utf8' }).trim();
  return { key: readFileSync(key), cert: readFileSync(cert), spki };
}
// The database the fake Firebase serves (tools/perf/fakefb.js): the backup as importBackup stores it (one document per game, review and deck
// item, the meta document), and every write the app makes after that, so the next load of the same run reads what the last one saved.
const nested = x => Array.isArray(x) ? x.some(y => Array.isArray(y) || nested(y)) : (x && typeof x === 'object' ? Object.values(x).some(nested) : false);
const pack = b => nested(b) ? { id: b.id, v: b.v, __json: JSON.stringify(b) } : b;
const clean = o => pack(JSON.parse(JSON.stringify({ ...o, v: 1 })));
function dbOf(data) {
  const m = {}, root = 'users/perf/data/app';
  // (last week's roast is marked as seen: it opens by itself at the first start, over Today, and Today is what is timed)
  const roastSeen = [...((data.meta || {}).roastSeen || []), weekAt(weekOf(Date.now()).key, -1).key];
  m[root] = clean({ ...(data.meta || {}), roastSeen, movedIn: Date.now() });
  for (const g of data.games || []) m[root + '/games/' + g.id] = clean(g);
  for (const r of Object.values(data.reviews || {})) m[root + '/reviews/' + r.id] = clean(r);
  for (const d of Object.values(data.deck || {})) m[root + '/deck/' + d.id] = clean(d);
  return m;
}
// The Firebase SDK the app imports from gstatic, kept once in tools/.perf-cache with its imports made relative.
async function ensureFirebase() {
  const dir = join(CACHE, 'firebase-' + FB_VER); await mkdir(dir, { recursive: true });
  for (const f of FB) {
    const p = join(dir, f + '.js'); if (existsSync(p)) continue;
    const r = await fetch(`https://www.gstatic.com/firebasejs/${FB_VER}/${f}.js`); if (!r.ok) throw new Error('Firebase SDK: ' + r.status);
    await writeFile(p, (await r.text()).replaceAll(`https://www.gstatic.com/firebasejs/${FB_VER}/`, './'));
  }
  return dir;
}

// -> { url, port, setNet(net), mark(), log, close() }. root: the checkout to serve; backup: the backup file (null: the real fb.js).
export async function perfServe({ root, backup = null, maxAge = 30 }) {
  root = resolve(root);
  const tls = await ensureCert(), fbDir = await ensureFirebase();
  const fake = readFileSync(join(HERE, 'fakefb.js'));
  const backupData = backup ? JSON.parse(readFileSync(backup, 'utf8')) : null;
  let db = backupData ? dbOf(backupData) : {}, writes = 0;
  const files = new Map(); // path -> { body, gz, etag, mtime }
  let net = null, zero = performance.now();
  const log = [];
  async function load(file) {
    const st = await stat(file); if (st.isDirectory()) return load(join(file, 'index.html'));
    const hit = files.get(file); if (hit && hit.mtime === st.mtimeMs) return hit;
    let body = await readFile(file); const ext = extname(file);
    // the page's references to the Firebase SDK on gstatic (a preload) point at the local copy the fake fb.js imports, as the real fb.js imports gstatic's
    if (backup && ext === '.html') body = Buffer.from(body.toString('utf8').replaceAll(`https://www.gstatic.com/firebasejs/${FB_VER}/`, '/data/__perffb/'));
    const e = { body, ext, gz: GZ.has(ext) ? gzipSync(body, { level: 6 }) : null, etag: '"' + createHash('sha1').update(body).digest('hex').slice(0, 16) + '"', mtime: st.mtimeMs };
    files.set(file, e); return e;
  }
  const special = p => {
    if (backup && p === '/js/fb.js') return { body: fake, ext: '.js', gz: gzipSync(fake), etag: '"fake-fb"' };
    if (p.startsWith('/data/__perffb/')) { const f = join(fbDir, p.slice('/data/__perffb/'.length)); return existsSync(f) ? load(f) : null; }
    if (backup && p === '/__perf/db.json') { const body = Buffer.from(JSON.stringify(db)); return { body, ext: '.json', gz: gzipSync(body), etag: '"db"', nostore: true }; }
    if (p === '/__perf/rtt') return { body: Buffer.alloc(0), ext: '.json', gz: null, etag: '"rtt"', nostore: true };
    if (p === '/__perf/blank') return { body: Buffer.from('<!doctype html><title>blank</title>'), ext: '.html', gz: null, etag: '"blank"', nostore: true };
    return undefined;
  };

  // one shared download rate for every stream (the link), sent in small chunks: the most urgent streams first (as an HTTP/2 server that
  // honours the browser's priorities does: the page and its stylesheets, then scripts, then the rest), round-robin among equals
  const gone = res => (res.stream ? res.stream.destroyed || res.stream.closed : res.destroyed);
  const active = []; let credit = 0, last = 0, timer = null;
  function pump() {
    timer = null;
    const now = performance.now();
    if (!net) { for (const s of active.splice(0)) { s.res.end(s.buf.subarray(s.off)); s.done(); } return; }
    credit = Math.min(credit + (now - last) * net.down / 1000, net.down * 0.03); last = now;
    while (credit >= 1 && active.length) {
      const u = Math.min(...active.map(s => s.u));
      for (let i = 0; i < active.length && credit >= 1;) {
        if (active[i].u !== u) { i++; continue; }
        const s = active[i], n = Math.min(16384, s.buf.length - s.off, Math.floor(credit));
        if (gone(s.res)) { active.splice(i, 1); s.done(true); continue; }
        s.res.write(s.buf.subarray(s.off, s.off + n)); s.off += n; credit -= n;
        if (s.off >= s.buf.length) { s.res.end(); active.splice(i, 1); s.done(); } else i++;
      }
    }
    if (active.length) timer = setTimeout(pump, 4);
  }
  function send(res, buf, done, u = 2) {
    if (!net || !buf.length) { res.end(buf); done(); return; }
    if (!active.length && !timer) { last = performance.now(); credit = 0; }
    active.push({ res, buf, off: 0, done, u });
    if (!timer) timer = setTimeout(pump, 0);
  }

  const server = http2.createSecureServer({ ...tls, allowHTTP1: true }, async (req, res) => {
    const t0 = performance.now() - zero;
    const url = new URL(req.url, 'https://x'), p = normalize(decodeURIComponent(url.pathname));
    if (req.method === 'POST' && url.pathname === '/__perf/db') { // a write of the fake database: { path, body } or { path, del: 1 }
      const chunks = []; for await (const c of req) chunks.push(c);
      try { const w = JSON.parse(Buffer.concat(chunks).toString('utf8')); if (w.del) delete db[w.path]; else db[w.path] = w.body; writes++; } catch (err) { /* a bad write */ }
      setTimeout(() => { if (!gone(res)) { res.writeHead(204, { 'cache-control': 'no-store' }); res.end(); } }, net ? net.latency : 0); return;
    }
    const h = req.headers, entry = { path: p + (url.search || ''), t0, ref: String(h.referer || '').replace(/^https:\/\/[^/]+/, ''), dest: h['sec-fetch-dest'] || '', mode: h['sec-fetch-mode'] || '', status: 0, bytes: 0, raw: 0 };
    log.push(entry);
    let e = special(p); if (e && e.then) e = await e;
    if (e === undefined) { const file = join(root, p); if (!file.startsWith(root)) e = null; else e = await load(file).catch(() => null); }
    const head = (status, hd) => { entry.status = status; entry.tFirst = performance.now() - zero; res.writeHead(status, hd); };
    const finish = (abort) => { entry.tEnd = performance.now() - zero; if (abort) entry.aborted = true; };
    setTimeout(() => {
      if (gone(res)) { finish(true); return; }
      if (!e) { head(404, { 'content-type': 'text/plain' }); send(res, Buffer.from('not found'), finish); return; }
      const cache = e.nostore ? 'no-store' : `max-age=${maxAge}`;
      if (!e.nostore && h['if-none-match'] === e.etag) { head(304, { etag: e.etag, 'cache-control': cache }); send(res, Buffer.alloc(0), finish); return; }
      const gz = e.gz && /gzip/.test(h['accept-encoding'] || '');
      const body = gz ? e.gz : e.body;
      entry.bytes = body.length; entry.raw = e.body.length;
      head(200, { 'content-type': MIME[e.ext] || 'application/octet-stream', 'cache-control': cache, etag: e.etag, 'content-length': body.length, ...(gz ? { 'content-encoding': 'gzip' } : {}) });
      const dest = h['sec-fetch-dest'] || '';
      send(res, body, finish, dest === 'document' || dest === 'style' ? 0 : dest === 'script' || dest === 'empty' || dest === 'worker' ? 1 : 2); // (Chrome: CSS highest; scripts and fetch() high; images low)
    }, net ? net.latency : 0);
  });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const port = server.address().port;
  return {
    url: `https://localhost:${port}`, port, log, spki: tls.spki,
    resetDb() { db = backupData ? dbOf(backupData) : {}; writes = 0; },
    dbWrites: () => writes,
    setNet(n) { net = n; },
    mark() { zero = performance.now(); log.length = 0; },
    now: () => performance.now() - zero,
    close: () => new Promise(r => { for (const s of active.splice(0)) { try { s.res.destroy(); } catch (err) { /* gone */ } } server.close(() => r()); setTimeout(r, 2000); }),
  };
}
