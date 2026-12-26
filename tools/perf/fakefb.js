// Perf harness only: tools/perf.mjs serves this file as /js/fb.js. The real Firebase SDK (a local copy under data/__perffb/, so the
// harness's network profile covers it) is downloaded, parsed and started as js/fb.js does, but the signed-in user and the database are a
// backup file as importBackup would have stored it, kept by the server with every write since (/__perf/db.json): the app runs in its
// signed-in (db) mode with the private save, so its background jobs (sync, repair, quick labels, threat searches) run as on a real device, and a second
// load reads what the first one saved. Each read costs one request; each write is one POST.
import { initializeApp } from '../data/__perffb/firebase-app.js';
import { getAuth, onAuthStateChanged, getRedirectResult } from '../data/__perffb/firebase-auth.js';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from '../data/__perffb/firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
try { initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); } catch (e) { /* as js/fb.js */ }
const USER = { uid: 'perf', email: 'perf@localhost', displayName: 'Perf' };
export function currentUser() { return new Promise(res => { const off = onAuthStateChanged(auth, () => { off(); res(USER); }); }); }
export async function signIn() { return USER; }
export async function finishRedirect() { try { await Promise.race([getRedirectResult(auth), new Promise(r => setTimeout(r, 8000))]); } catch (e) { /* none */ } }
export const signOut = async () => {};

// ---- the database: path -> document (tools/perf/server.mjs keeps it: the backup as importBackup stores it, and every write since) ----
const rtt = () => fetch('/__perf/rtt', { cache: 'no-store' }).catch(() => null);
const write = w => fetch('/__perf/db', { method: 'POST', body: JSON.stringify(w), cache: 'no-store' }).catch(() => null);
let DOCS = null;
const docs = () => (DOCS ||= fetch('/__perf/db.json', { cache: 'no-store' }).then(r => r.json()).then(o => new Map(Object.entries(o))));
const snap = d => ({ exists: !!d, data: () => (d ? JSON.parse(JSON.stringify(d)) : undefined), metadata: { fromCache: false } });
function Doc(path) {
  return {
    path,
    async get() { const m = await docs(); await rtt(); return snap(m.get(path)); },
    async set(body) { const m = await docs(), b = JSON.parse(JSON.stringify(body)); m.set(path, b); await write({ path, body: b }); },
    async delete() { const m = await docs(); m.delete(path); await write({ path, del: 1 }); },
    collection: name => Coll(path + '/' + name),
  };
}
function Coll(path, cons = {}) {
  return {
    doc: id => Doc(path + '/' + id),
    where: (f, op, v) => Coll(path, { ...cons, after: v }),
    orderBy: () => Coll(path, cons),
    limit: n => Coll(path, { ...cons, limit: n }),
    async get() {
      const m = await docs(); await rtt();
      let list = [...m.entries()].filter(([k]) => k.startsWith(path + '/') && !k.slice(path.length + 1).includes('/')).map(([, d]) => d).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
      if (cons.after !== undefined) list = list.filter(d => d.id > cons.after);
      if (cons.limit) list = list.slice(0, cons.limit);
      return { docs: list.map(d => ({ data: () => JSON.parse(JSON.stringify(d)), id: d.id })), metadata: { fromCache: false } };
    },
  };
}
export const db = { doc: path => Doc(path) };
export async function bulkSet(collPath, items, onStep) { const m = await docs(); for (const [id, body] of items) { m.set(collPath + '/' + id, body); await write({ path: collPath + '/' + id, body }); } if (onStep) onStep(items.length, items.length); }
