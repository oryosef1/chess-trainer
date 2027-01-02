// An in-memory Firestore and Google sign-in for the browser tests of the real load path (store.js db mode): the firebase modules the page
// imports from gstatic are answered by these fakes, and the "documents" are read over HTTP from a small server of the test's own, so a
// throttled link slows them like a real one. Memory mode (?dev on localhost) never reads Firestore, so this is the only way a test sees the
// order and timing of the start: sign-in, the saved settings, the games, the seed file.
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
// The owner's profile as the v44 app left it: his saved settings (no config yet), and the stored copy of `n` of his analysed seed games
export function buildDb(n = 200) {
  const seed = JSON.parse(readFileSync(join(ROOT, 'data', 'games-seed.json'), 'utf8'));
  const games = {}; for (const g of seed.slice(0, n)) games[g.id] = { ...g, v: 1 };
  return { meta: { v: 1, ccUser: 'oryosef2030', xp: { total: 900 }, startedAt: Date.now() - 20 * 864e5, introDone: true }, games, reviews: {}, deck: {} };
}
const FS = `
const DB = { 'users/u1/data/app': null }; const FSURL = new URLSearchParams(location.search).get('fsurl'); const load = async n => (await fetch(FSURL + '/' + n + '.json')).json(); const loaded = {}; const FRESH = new URLSearchParams(location.search).get('fsfresh') === '1'; /* ?fsfresh=1: every read asks the test's server again, so what another device saved is seen */ const need = async n => (loaded[n] = (!FRESH && loaded[n]) || load(n).then(j => { DB[n] = j; }).catch(e => { delete loaded[n]; throw e; })); const LAT = +(new URLSearchParams(location.search).get('fslat')||0);
const sleep = ms => new Promise(r => setTimeout(r, ms));
window.__fsCalls = window.__fsCalls || [];
window.__fsReads = window.__fsReads || 0; // what the server would bill: a document 1, a query its answers (at least 1), a count 1 per 1000
const billed = n => { window.__fsReads += Math.max(1, n); };
// the real SDK's request queue serves nothing, not even a read of its own local copy, until Auth has given its first answer (measured with the real 10.12.2 SDK: e2e/fbreal.mjs)
const authReady = () => window.__authReady || Promise.resolve();
// ?fscache=1: the SDK's persistent local copy (what getDocFromCache / getDocsFromCache read), kept in this origin's localStorage: filled by every server read and every write
const COPYLAT = +(new URLSearchParams(location.search).get('copylat') || 0); // ?copylat=ms: the local copy takes this long to read
const CACHE = new URLSearchParams(location.search).get('fscache') === '1', CK = 'fakefs:cache';
const cget = () => { try { return JSON.parse(localStorage.getItem(CK) || '{}'); } catch (e) { return {}; } };
const cput = (path, body) => { if (!CACHE) return; const c = cget(); if (body == null) delete c[path]; else c[path] = body; try { localStorage.setItem(CK, JSON.stringify(c)); } catch (e) { /* quota */ } };
const cputMany = items => { if (!CACHE) return; const c = cget(); for (const [p, b] of items) c[p] = b; try { localStorage.setItem(CK, JSON.stringify(c)); } catch (e) { /* quota */ } };
export const initializeFirestore = () => ({}); export const persistentLocalCache = () => ({}); export const persistentMultipleTabManager = () => ({});
export const doc = (fs, path) => ({ path, kind: 'doc' }); export const collection = (fs, path) => ({ path, kind: 'coll', cons: [] });
export const query = (c, ...cons) => ({ ...c, cons });
export const where = (f, op, v) => ({ t: 'where', f, op, v }); export const orderBy = f => ({ t: 'ob', f }); export const limit = n => ({ t: 'lim', n });
// window.__fsOffline (a test sets it): reads and transactions fail like an offline client's; a write (or delete) waits (the SDK queues it) and goes through when it is cleared
// window.__fsAckLat (ms, a test sets it): the server has a write at once, the page hears that it did only after this long (a write in flight)
const away = async () => { if (window.__fsOffline) { const e = new Error('Failed to get document because the client is offline.'); e.code = 'unavailable'; throw e; } };
// (the cloud-<profile> document: what the cloud job keeps beside a profile; the test's server may hold it)
const lookup = async p => { const c = p[3]; if (p.length === 4) { if (c === 'profiles') return null; if (/^(cloud|coach)-|~\\d+$/.test(c)) return fetch(FSURL + '/' + c + '.json').then(r => (r.ok ? r.json() : null)).catch(() => null); await need('meta'); return DB.meta || DB['users/u1/data/app']; } return (DB[p[4]] || {})[p[5]] || (await fetch(FSURL + '/' + p[4] + '/' + encodeURIComponent(p[5]) + '.json').then(r => (r.ok ? r.json() : null)).catch(() => null)); }; // (a document the page does not know: another device, or the cloud job, wrote it since the page loaded: the test's server has it)
const snap = d => ({ exists: () => d != null, data: () => d == null ? undefined : JSON.parse(JSON.stringify(d)), metadata: { fromCache: false } });
export const getDocFromServer = async ref => { await authReady(); window.__fsCalls.push('get ' + ref.path);
// (while the document is listened to, the real SDK answers from the listener's view, at once and marked as from the server, also when that view is old)
const heard = [...WATCH].find(w => w.path === ref.path && w.view !== undefined); if (heard) { await away(); const own = CACHE && pget()[ref.path]; return own ? { ...snap(own.body), metadata: { fromCache: false, hasPendingWrites: true } } : snap(heard.view); }
await sleep(LAT); await away(); billed(1); const d = await (FRESH ? server : lookup)(ref.path.split('/')); const own = CACHE && pget()[ref.path]; if (own) return { ...snap(own.body), metadata: { fromCache: false, hasPendingWrites: true } }; if (d != null) cput(ref.path, d); return snap(d); }; // (an unsent write is laid over the server's answer, as the real SDK does)
export const getDocFromCache = async ref => { await authReady(); window.__fsCalls.push('cget ' + ref.path); const d = cget()[ref.path]; if (d == null) { const e = new Error('Failed to get document from cache.'); e.code = 'unavailable'; throw e; } return { ...snap(d), metadata: { fromCache: true, hasPendingWrites: ref.path in pget() } }; };
export const getDocsFromCache = async q => { await authReady(); window.__fsCalls.push('cdocs ' + q.path); await sleep(COPYLAT); const c = cget(), pre = q.path + '/'; const docs = Object.entries(c).filter(([p]) => p.startsWith(pre) && !p.slice(pre.length).includes('/')); return { docs: docs.map(([p, d]) => ({ id: p.slice(pre.length), data: () => JSON.parse(JSON.stringify(d)) })), metadata: { fromCache: true } }; };
export const getDoc = getDocFromServer;
const limbo = (q, docs) => { if (!CACHE || q.cons.some(c => c.op === 'in')) return; const c = cget(), pre = q.path + '/', have = new Set(docs.map(d => d.id)), lim = q.cons.find(x => x.t === 'lim'), end = lim && docs.length >= lim.n ? docs[docs.length - 1].data().id : null; let cut = false; for (const [p, d] of Object.entries(c)) { if (!p.startsWith(pre) || p.slice(pre.length).includes('/') || have.has(p.slice(pre.length)) || pget()[p]) continue; if (!q.cons.every(w => w.t !== 'where' || (w.op === '==' ? d[w.f] === w.v : w.op === '>=' ? d[w.f] >= w.v : d[w.f] > w.v))) continue; if (end !== null && !(d.id <= end)) continue; delete c[p]; cut = true; } if (cut) try { localStorage.setItem(CK, JSON.stringify(c)); } catch (e) { /* quota */ } };
export const getDocsFromServer = async q => { const r = await getDocsServer(q); limbo(q, r.docs); cputMany(r.docs.map(d => [q.path + '/' + d.id, d.data()])); return r; };
const getDocsServer = async q => { await authReady(); window.__fsCalls.push('docs ' + q.path); await sleep(LAT); await away(); const name = q.path.split('/').pop(); const inn = q.cons.find(c => c.t === 'where' && c.op === 'in'); if (inn) { window.__fsCalls.push('docs ' + q.path + ' in ' + inn.v.length); const pp = q.path.split('/'); const got = await Promise.all(inn.v.map(id => lookup([...pp, id]))); billed(got.filter(Boolean).length); return { docs: got.map((d, i) => [String(inn.v[i]), d]).filter(([, d]) => d).map(([id, d]) => ({ id, data: () => JSON.parse(JSON.stringify(d)) })), metadata: { fromCache: false } }; } await need(name); let docs = Object.entries(DB[name] || {}); for (const c of q.cons) if (c.t === 'where') docs = docs.filter(([, d]) => (c.op === '==' ? d[c.f] === c.v : c.op === '>=' ? d[c.f] >= c.v : d[c.f] > c.v)); if (q.cons.some(c => c.t === 'ob')) docs = docs.filter(([, d]) => d.id !== undefined); /* (a real orderBy leaves out documents without the field) */ docs.sort(([, a], [, b]) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)); for (const c of q.cons) if (c.t === 'lim') docs = docs.slice(0, c.n); billed(docs.length); return { docs: docs.map(([id, d]) => ({ id, data: () => JSON.parse(JSON.stringify(d)) })), metadata: { fromCache: false } }; };
export const getDocs = getDocsFromServer;
export const getCountFromServer = async q => { await authReady(); window.__fsCalls.push('count ' + q.path); await sleep(LAT); await away(); const name = q.path.split('/').pop(); await need(name); const n = Object.keys(DB[name] || {}).length; return { data: () => ({ count: n }) }; };
const keep = async (op, p, body) => { for (let i = 0; i < 100; i++) { try { return await fetch(FSURL + '/__' + op + '/' + (p.length === 4 ? (/^(cloud|coach)-|~\\d+$/.test(p[3]) ? p[3] : 'meta') : p[4] + '/' + p[5]), { method: 'POST', body: JSON.stringify(body || null) }); } catch (e) { await sleep(300); } } }; // (a write that fails is sent again, as the real SDK does: the network may be back a moment after the page is told so) // (the test's server keeps the writes: a reload reads them)
// the persistent cache also keeps the writes not yet sent: with ?fscache=1 a write is in the copy at once, outlives a reload and is sent when the network is back
const PK = 'fakefs:pending';
const pget = () => { try { return JSON.parse(localStorage.getItem(PK) || '{}'); } catch (e) { return {}; } };
let pseq = 0;
const pend = (path, body) => { if (!CACHE) return ''; const c = pget(), n = Date.now() + ':' + (++pseq); c[path] = { n, body }; try { localStorage.setItem(PK, JSON.stringify(c)); } catch (e) { /* quota */ } return n; };
const sent = (path, n) => { if (!CACHE) return; const c = pget(); if (!c[path] || c[path].n !== n) return; delete c[path]; try { localStorage.setItem(PK, JSON.stringify(c)); } catch (e) { /* quota */ } };
const send = async (path, body, n) => { while (window.__fsOffline) await sleep(50); const p = path.split('/'); if (body == null) { if (p.length > 4 && DB[p[4]]) delete DB[p[4]][p[5]]; window.__fsCalls.push('delete ' + path); await keep('del', p); } else { if (p.length === 4) { if (!/^coach-|~\\d+$/.test(p[3])) DB.meta = body; } else (DB[p[4]] ||= {})[p[5]] = body; window.__fsCalls.push('set ' + path); await keep('set', p, body); } if (window.__fsAckLat) await sleep(window.__fsAckLat); sent(path, n); };
// what the real SDK refuses, at once and on every try (checked against 10.12.2, 2026-12-23): undefined, a list in a list, an empty or __x__ field name
const refuse = (x, at) => { const bad = m => { const e = new Error('Function setDoc() called with invalid data. ' + m + ' (found in ' + at + ')'); e.code = 'invalid-argument'; window.__fsRefused = [...(window.__fsRefused || []), e.message]; console.error('fake Firestore: ' + e.message); throw e; };
  if (x === undefined) bad('Unsupported field value: undefined'); if (Array.isArray(x)) { for (const y of x) { if (Array.isArray(y)) bad('Nested arrays are not supported'); refuse(y, at); } return; }
  if (x && typeof x === 'object') for (const [k, y] of Object.entries(x)) { if (!k) bad('Document fields must not be empty'); if (/^__.*__$/.test(k)) bad('Document fields cannot begin and end with "__"'); refuse(y, at + '.' + k); } };
const SENDING = new Set(); const track = p => { SENDING.add(p); p.finally(() => SENDING.delete(p)).catch(() => {}); return p; };
export const setDoc = async (ref, body) => { refuse(body, ref.path); await authReady(); const n = pend(ref.path, body); cput(ref.path, body); inflight[ref.path] = (inflight[ref.path] || 0) + 1; for (const w of WATCH) if (w.path === ref.path) w.emit(body, !!window.__fsOffline, true); try { await track(send(ref.path, body, n)); } finally { inflight[ref.path]--; } };
// resolves when the server has every write handed over so far (also the ones an earlier page left)
export const waitForPendingWrites = async () => { await authReady(); await Promise.all([...SENDING]); };
// a listener, as the real SDK's with includeMetadataChanges: first what the local copy holds (fromCache), then the server's version and each change of it;
// this page's own write is told at once (hasPendingWrites) and again once the server has it; offline it says fromCache.
// window.__fsDeaf (a test sets it): no news from the server reaches the listener (a machine just woken, a poor link). __fsCalls: 'heard path' = one billed read
const WATCH = new Set(), inflight = {};
export const onSnapshot = (ref, options, next) => {
  const p = ref.path.split('/'), at = FSURL + '/' + (p.length === 4 ? (/^coach-|~\\d+$/.test(p[3]) ? p[3] : 'meta') : p[4] + '/' + encodeURIComponent(p[5])) + '.json';
  const w = { path: ref.path, on: true, view: undefined, emit: (d, fromCache, pending) => { if (!fromCache && !pending) w.view = d; if (w.on) next({ ...snap(d), metadata: { fromCache, hasPendingWrites: pending } }); } };
  WATCH.add(w);
  (async () => {
    await authReady(); window.__fsCalls.push('listen ' + ref.path);
    const c = cget()[ref.path]; if (c != null) w.emit(c, true, !!inflight[ref.path]);
    let synced = false, last = '';
    while (w.on) {
      if (window.__fsOffline) { if (synced) { synced = false; w.emit(JSON.parse(last || 'null'), true, !!inflight[ref.path]); } }
      else if (!window.__fsDeaf && !inflight[ref.path]) {
        try {
          const r = await fetch(at), t = r.ok ? await r.text() : 'null';
          if (w.on && !window.__fsDeaf && !inflight[ref.path] && (!synced || t !== last)) { if (t !== last) { window.__fsCalls.push('heard ' + ref.path); billed(1); last = t; const d = JSON.parse(t); if (d != null) cput(ref.path, d); } synced = true; w.emit(JSON.parse(t), false, false); }
        } catch (e) { /* asked again */ }
      }
      await sleep(150);
    }
  })();
  return () => { w.on = false; WATCH.delete(w); };
};
export const deleteDoc = async ref => { await authReady(); const n = pend(ref.path, null); cput(ref.path, null); await track(send(ref.path, null, n)); };
// (writes an earlier page left: sent once the sign-in is known and the stream is open, so a read of the copy at the start still finds them unsent)
if (CACHE) { const left = Object.entries(pget()); if (left.length) track(authReady().then(() => sleep(300)).then(() => Promise.all(left.filter(([path, w]) => (pget()[path] || {}).n === w.n).map(([path, w]) => send(path, w.body, w.n))))); }
// A transaction, as the real one: it reads the server itself (never the listener's view or the local copy), commits only if what it read is still
// there (else the function runs again), and leaves the local copy as it was. It fails offline.
// window.__fsTxLost (a number, a test sets it): the next commits are made on the server, and their answer does not come back
const server = async p => { const own = p.length === 6, meta = p.length === 4 && !/^(profiles$|(cloud|coach)-)|~\\d+$/.test(p[3]); if (!own && !meta) return lookup(p); const r = await fetch(FSURL + '/' + (meta ? 'meta' : p[4] + '/' + encodeURIComponent(p[5])) + '.json'); return r.ok ? r.json() : null; };
const unavailable = () => Object.assign(new Error('Failed to commit: the client is offline.'), { code: 'unavailable' });
export const runTransaction = async (fs, fn) => {
  await authReady();
  for (let i = 0; i < 5; i++) {
    await away(); const tx = [], read = {};
    const r = await fn({ get: async ref => { window.__fsCalls.push('tget ' + ref.path); billed(1); await sleep(LAT); const d = await server(ref.path.split('/')); read[ref.path] = JSON.stringify(d ?? null); return snap(d); }, set: (ref, body) => { refuse(body, ref.path); tx.push([ref, body]); } });
    await away();
    let done = true;
    for (const [ref, body] of tx) {
      const p = ref.path.split('/'), key = p.length === 4 ? (/^(cloud|coach)-|~\\d+$/.test(p[3]) ? p[3] : 'meta') : p[4] + '/' + p[5];
      const res = await fetch(FSURL + '/__cas/' + key, { method: 'POST', body: JSON.stringify({ was: read[ref.path] ?? null, body }) });
      if (res.status === 409) { done = false; break; }
      if (p.length === 4) { if (!/^coach-|~\\d+$/.test(p[3])) DB.meta = body; } else (DB[p[4]] ||= {})[p[5]] = body;
      window.__fsCalls.push('set ' + ref.path);
    }
    if (!done) continue;
    if (tx.length && window.__fsTxLost > 0) { window.__fsTxLost--; throw unavailable(); }
    if (tx.length && window.__fsAckLat) await sleep(window.__fsAckLat);
    return r;
  }
  throw Object.assign(new Error('Too much contention on these documents.'), { code: 'aborted' });
};
export const writeBatch = () => { const ops = []; return { set: (r, b) => ops.push([r, b]), commit: async () => { for (const [r, b] of ops) await setDoc(r, b); } }; };
`;
const APP = `export const initializeApp = () => ({});`;
const AUTH = `const Q = new URLSearchParams(location.search), AUTHLAT = +(Q.get('authlat') || 0), RRLAT = +(Q.get('rrlat') || 0);
const U = { uid: Q.get('authuid') || 'u1', email: 'or@example.com', displayName: 'Or' }; // (?authuid=: another account answers)
// Auth's first act, as the real SDK's: POST accounts:lookup (the test's route answers after ?authlat=ms, 0 at once), and nothing is answered, here or by Firestore, before it ends.
// js/fb.js gives that one lookup 1.2 s on a device that signed in before (js/startfetch.js): then it fails and Auth goes on with the stored user.
window.__authReady = new Promise(res => { window.__authGo = res; }); let started = false;
export const getAuth = () => { if (!started) { started = true; fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=fake&lat=' + AUTHLAT, { method: 'POST', body: '{}' }).catch(() => {}).then(() => window.__authGo()); } return { currentUser: U }; };
export const onAuthStateChanged = (a, cb) => { window.__authReady.then(() => setTimeout(() => cb(U), 0)); return () => {}; };
export class GoogleAuthProvider { setCustomParameters() {} } export const signInWithPopup = async () => ({ user: U }); export const signInWithRedirect = async () => {}; export const getRedirectResult = async () => { await new Promise(r => setTimeout(r, RRLAT)); return null; }; export const signOut = async () => {};`;

// -> { url, close }: the server the fake Firestore reads its collections from (/meta.json, /games.json, /reviews.json, /deck.json)
// `db`: another profile's saved data ({ meta, games: { id: doc }, reviews, deck }); the writes the page makes (/__set/<coll>/<id>, /__del/...) stay in `data`
export async function dbServer(n, db = null) {
  const data = db || buildDb(n);
  const srv = http.createServer((req, res) => {
    const h = { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' };
    if (req.method === 'POST') { let t = ''; req.on('data', c => { t += c; }); req.on('end', () => { const [, op, a, b] = req.url.split('/').map(decodeURIComponent); const body = JSON.parse(t || 'null'), own = /^coach-|~\d+$/.test(a); // (own: a document by itself, like meta)
      // (__cas: a transaction's commit, made only if the document is still what it read)
      if (op === '__cas') { const now = JSON.stringify((a === 'meta' || own ? data[a] : (data[a] || {})[b]) ?? null); if (body.was !== null && now !== body.was) { res.writeHead(409, h); res.end('{}'); return; } if (a === 'meta' || own) data[a] = body.body; else (data[a] ||= {})[b] = body.body; }
      else if (op === '__set') { if (a === 'meta' || own) data[a] = body; else (data[a] ||= {})[b] = body; } else if (op === '__del' && data[a]) { if (b === undefined) delete data[a]; else delete data[a][b]; }
      res.writeHead(200, h); res.end('{}'); }); return; }
    const k = decodeURIComponent(req.url.slice(1)).replace('.json', ''), one = k.split('/'), b = one.length === 2 ? (data[one[0]] && data[one[0]][one[1]] ? JSON.stringify(data[one[0]][one[1]]) : 'null') : data[k] ? JSON.stringify(data[k]) : /^(cloud|coach)-/.test(k) ? 'null' : ''; // (a document beside the profile that is not there is an answer, not a 404 the browser logs as an error)
    res.writeHead(b ? 200 : 404, h); res.end(b);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  return { url: 'http://127.0.0.1:' + srv.address().port, data, close: () => srv.close() };
}
// (the fakes by file name: a test with the service worker on puts them in its cache)
export const FAKES = () => ({ 'firebase-app.js': APP, 'firebase-auth.js': AUTH, 'firebase-firestore.js': FS });
// answer the page's firebase imports with the fakes
export async function installFake(ctx) {
  await ctx.route('https://identitytoolkit.googleapis.com/**', async r => { const lat = +(new URL(r.request().url()).searchParams.get('lat') || 0); if (lat) await new Promise(res => setTimeout(res, lat)); r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ users: [{ localId: 'u1' }] }) }).catch(() => {}); });
  await ctx.route('https://www.gstatic.com/firebasejs/**', r => {
    const u = r.request().url(); const body = /firestore/.test(u) ? FS : /auth/.test(u) ? AUTH : APP;
    r.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body });
  });
}
