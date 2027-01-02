// Firebase: Google sign-in and Firestore, wrapped in the same small API the app used inside Claude
// (db.doc(path).get/set/delete, doc.collection(name).where().orderBy().limit().get()).
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, signOut as fbSignOut } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc as fdoc, collection as fcoll, getDoc, getDocFromServer, getDocFromCache, getDocsFromCache, setDoc, deleteDoc, query, where, orderBy, limit, getCountFromServer, getDocs, getDocsFromServer, runTransaction, onSnapshot, waitForPendingWrites as fwait } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js';
import { guardFirstLookup } from './startfetch.js';

const app = initializeApp(firebaseConfig);
const releaseLookup = guardFirstLookup(); // (before getAuth: its first lookup is the one that is guarded; js/startfetch.js)
export const auth = getAuth(app);
{ const off = onAuthStateChanged(auth, () => { off(); releaseLookup(); }); } // (the first answer ends the guard)
let fs = null;
// several windows (the installed app and a browser tab) can share the saved copy without locking each other out
// experimentalAutoDetectLongPolling: some mobile carriers' proxies break or buffer Firestore's streaming channel (WebChannel); the client then waits
// for the stream until its own timeouts and every read hangs. With it, a channel that does not open quickly is replaced by long polling (plain
// requests), which carriers let through (seen on a phone on a mobile link, 2026-12-21).
const FSOPT = { experimentalAutoDetectLongPolling: true };
// cacheSizeBytes -1 (CACHE_SIZE_UNLIMITED): the SDK's default 40 MB limit evicts old documents, and a start from this device's copy needs every
// document it read (js/store.js fromDevice checks the counts). The cache holds only this account's own documents (his games with their analysis,
// reviews, deck: tens of MB at most, which a phone's storage holds easily), so there is nothing for the limit to protect.
try { fs = initializeFirestore(app, { ...FSOPT, localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager(), cacheSizeBytes: -1 }) }); } catch (e) { try { fs = initializeFirestore(app, FSOPT); } catch (e2) { fs = initializeFirestore(app, {}); } }

// the signed-in user, once known (null when signed out)
export function currentUser() {
  return new Promise(res => { const off = onAuthStateChanged(auth, u => { off(); res(u); }); });
}
export async function signIn() {
  const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
  try { return (await signInWithPopup(auth, p)).user; }
  catch (e) {
    // popups can be blocked (some phones, installed apps): fall back to a full-page redirect
    if (e && /popup|cancelled-popup|operation-not-supported/.test(e.code || '')) { try { localStorage.setItem(REDIR, '1'); } catch (e2) { /* no storage */ } await signInWithRedirect(auth, p); return null; }
    throw e;
  }
}
// never let a slow sign-in check hold the app: after 8 s, go on without it
// It only waits when this device started a redirect sign-in (the flag below): any other start has nothing to finish, and getRedirectResult can
// sit on the network (the auth iframe) for the whole 8 s on a bad link. Then it runs on in the background, its errors dropped.
const REDIR = 'ctRedirect';
export async function finishRedirect() {
  let pending = false; try { pending = !!localStorage.getItem(REDIR); localStorage.removeItem(REDIR); } catch (e) { /* no storage */ }
  const p = getRedirectResult(auth).catch(() => null);
  if (!pending) return;
  try { await Promise.race([p, new Promise(r => setTimeout(r, 8000))]); } catch (e) { /* shown by the sign-in screen */ }
}
export const signOut = () => fbSignOut(auth);

// --- the small API ---
// pending: the document as this device's own unsent write has it, laid over what the server or the copy holds
const wrapSnap = s => ({ exists: s.exists(), data: () => s.data(), metadata: { fromCache: s.metadata.fromCache, pending: s.metadata.hasPendingWrites } });
function Doc(path) {
  const ref = fdoc(fs, path);
  return {
    path,
    async get() { let s; try { s = await getDocFromServer(ref); } catch (e) { s = await getDoc(ref); } return wrapSnap(s); },
    // what this device kept of the document (the SDK's local copy: the last server read and this device's own writes); throws when it has none
    async getCached() { return wrapSnap(await getDocFromCache(ref)); },
    set: body => setDoc(ref, body),
    // next(snapshot) at once from the device's copy when it has one, then at every change (metadata too: a write of this device still on its way)
    watch: (next, error) => onSnapshot(ref, { includeMetadataChanges: true }, s => next(wrapSnap(s)), error),
    delete: () => deleteDoc(ref),
    // Read the document and write in one server transaction (it fails offline, and a document written meanwhile makes the SDK run `decide` again):
    // decide(data | null) -> the body to write, or null to write nothing. -> { data: what was there, wrote: boolean }
    async transact(decide) {
      return runTransaction(fs, async tx => {
        const s = await tx.get(ref), data = s.exists() ? s.data() : null, body = decide(data);
        if (body) tx.set(ref, body);
        return { data, wrote: !!body };
      });
    },
    collection: name => Coll(path + '/' + name),
  };
}
function Coll(path, cons = []) {
  const base = fcoll(fs, path);
  const q = () => query(base, ...cons);
  return {
    doc: id => Doc(path + '/' + id),
    where: (f, op, v) => Coll(path, [...cons, where(f, op, v)]),
    orderBy: f => Coll(path, [...cons, orderBy(f)]),
    limit: n => Coll(path, [...cons, limit(n)]),
    async get() {
      let s; try { s = await getDocsFromServer(q()); } catch (e) { s = await getDocs(q()); }
      return { docs: s.docs.map(d => ({ data: () => d.data(), id: d.id })), metadata: { fromCache: s.metadata.fromCache } };
    },
    // how many documents the server has here (one read for each 1000)
    async count() { return (await getCountFromServer(q())).data().count; },
    // the documents this device kept (no network; empty when it has none)
    async getCached() { const s = await getDocsFromCache(q()); return { docs: s.docs.map(d => ({ data: () => d.data(), id: d.id })), metadata: { fromCache: true } }; },
  };
}
export const db = { doc: path => Doc(path) };
// resolves when the server has every write handed to the SDK so far (also by an earlier page of this device)
export const waitForPendingWrites = () => fwait(fs);

// many documents at once (for bringing over a backup): batches of 400
import { writeBatch } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
export async function bulkSet(collPath, items, onStep) {
  for (let i = 0; i < items.length; i += 400) {
    const b = writeBatch(fs);
    for (const [id, body] of items.slice(i, i + 400)) b.set(fdoc(fs, collPath + '/' + id), body);
    await b.commit();
    if (onStep) onStep(Math.min(items.length, i + 400), items.length);
  }
}
