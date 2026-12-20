// An in-memory Firestore and Google sign-in for the browser tests of the real load path (store.js db mode): the firebase modules the page
// imports from gstatic are answered by these fakes, and the "documents" are read over HTTP from a small server of the test's own, so a
// throttled link slows them like a real one. Memory mode (?dev on localhost) never reads Firestore, so this is the only way a test sees the
// order and timing of the start: sign-in, the saved settings, the games, the seed file.
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
// Or's profile as the v44 app left it: his saved settings (no config yet), and the stored copy of `n` of his analysed seed games
export function buildDb(n = 200) {
  const seed = JSON.parse(readFileSync(join(ROOT, 'data', 'games-seed.json'), 'utf8'));
  const games = {}; for (const g of seed.slice(0, n)) games[g.id] = { ...g, v: 1 };
  return { meta: { v: 1, ccUser: 'oryosef2030', xp: { total: 900 }, startedAt: Date.now() - 20 * 864e5, introDone: true }, games, reviews: {}, deck: {} };
}
const FS = `
const DB = { 'users/u1/data/app': null }; const FSURL = new URLSearchParams(location.search).get('fsurl'); const load = async n => (await fetch(FSURL + '/' + n + '.json')).json(); const loaded = {}; const need = async n => (loaded[n] ||= load(n).then(j => { DB[n] = j; })); const LAT = +(new URLSearchParams(location.search).get('fslat')||0);
const sleep = ms => new Promise(r => setTimeout(r, ms));
window.__fsCalls = window.__fsCalls || [];
export const initializeFirestore = () => ({}); export const persistentLocalCache = () => ({}); export const persistentMultipleTabManager = () => ({});
export const doc = (fs, path) => ({ path, kind: 'doc' }); export const collection = (fs, path) => ({ path, kind: 'coll', cons: [] });
export const query = (c, ...cons) => ({ ...c, cons });
export const where = (f, op, v) => ({ t: 'where', f, op, v }); export const orderBy = f => ({ t: 'ob', f }); export const limit = n => ({ t: 'lim', n });
const snap = d => ({ exists: () => d != null, data: () => d == null ? undefined : JSON.parse(JSON.stringify(d)), metadata: { fromCache: false } });
export const getDocFromServer = async ref => { window.__fsCalls.push('get ' + ref.path); await sleep(LAT); const p = ref.path.split('/'); const c = p[3]; let d = null; if (p.length === 4) { if (c !== 'profiles') await need('meta'); d = c === 'profiles' ? null : (DB.meta || DB['users/u1/data/app']); } else d = (DB[p[4]] || {})[p[5]] || (await fetch(FSURL + '/' + p[4] + '/' + encodeURIComponent(p[5]) + '.json').then(r => (r.ok ? r.json() : null)).catch(() => null)); return snap(d); }; // (a document the page does not know: another device, or the cloud job, wrote it since the page loaded: the test's server has it)
export const getDoc = getDocFromServer;
export const getDocsFromServer = async q => { window.__fsCalls.push('docs ' + q.path); await sleep(LAT); const name = q.path.split('/').pop(); await need(name); let docs = Object.values(DB[name] || {}); for (const c of q.cons) if (c.t === 'where') docs = docs.filter(d => d[c.f] > c.v); docs.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)); for (const c of q.cons) if (c.t === 'lim') docs = docs.slice(0, c.n); return { docs: docs.map(d => ({ id: String(d.id), data: () => JSON.parse(JSON.stringify(d)) })), metadata: { fromCache: false } }; };
export const getDocs = getDocsFromServer;
const keep = (op, p, body) => fetch(FSURL + '/__' + op + '/' + (p.length === 4 ? 'meta' : p[4] + '/' + p[5]), { method: 'POST', body: JSON.stringify(body || null) }).catch(() => {}); // (the test's server keeps the writes: a reload reads them)
export const setDoc = async (ref, body) => { const p = ref.path.split('/'); if (p.length === 4) DB.meta = body; else (DB[p[4]] ||= {})[p[5]] = body; window.__fsCalls.push('set ' + ref.path); await keep('set', p, body); };
export const deleteDoc = async ref => { const p = ref.path.split('/'); if (p.length > 4 && DB[p[4]]) delete DB[p[4]][p[5]]; window.__fsCalls.push('delete ' + ref.path); await keep('del', p); };
export const writeBatch = () => { const ops = []; return { set: (r, b) => ops.push([r, b]), commit: async () => { for (const [r, b] of ops) await setDoc(r, b); } }; };
`;
const APP = `export const initializeApp = () => ({});`;
const AUTH = `const U = { uid: 'u1', email: 'or@example.com', displayName: 'Or' };
export const getAuth = () => ({ currentUser: U }); export const onAuthStateChanged = (a, cb) => { setTimeout(() => cb(U), 0); return () => {}; };
export class GoogleAuthProvider { setCustomParameters() {} } export const signInWithPopup = async () => ({ user: U }); export const signInWithRedirect = async () => {}; export const getRedirectResult = async () => null; export const signOut = async () => {};`;

// -> { url, close }: the server the fake Firestore reads its collections from (/meta.json, /games.json, /reviews.json, /deck.json)
// `db`: another profile's saved data ({ meta, games: { id: doc }, reviews, deck }); the writes the page makes (/__set/<coll>/<id>, /__del/...) stay in `data`
export async function dbServer(n, db = null) {
  const data = db || buildDb(n);
  const srv = http.createServer((req, res) => {
    const h = { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' };
    if (req.method === 'POST') { let t = ''; req.on('data', c => { t += c; }); req.on('end', () => { const [, op, a, b] = req.url.split('/'); const body = JSON.parse(t || 'null');
      if (op === '__set') { if (a === 'meta') data.meta = body; else (data[a] ||= {})[b] = body; } else if (op === '__del' && data[a]) delete data[a][b];
      res.writeHead(200, h); res.end('{}'); }); return; }
    const k = decodeURIComponent(req.url.slice(1)).replace('.json', ''), one = k.split('/'), b = one.length === 2 ? (data[one[0]] && data[one[0]][one[1]] ? JSON.stringify(data[one[0]][one[1]]) : 'null') : data[k] ? JSON.stringify(data[k]) : '';
    res.writeHead(b ? 200 : 404, h); res.end(b);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  return { url: 'http://127.0.0.1:' + srv.address().port, data, close: () => srv.close() };
}
// answer the page's firebase imports with the fakes
export async function installFake(ctx) {
  await ctx.route('https://www.gstatic.com/firebasejs/**', r => {
    const u = r.request().url(); const body = /firestore/.test(u) ? FS : /auth/.test(u) ? AUTH : APP;
    r.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body });
  });
}
