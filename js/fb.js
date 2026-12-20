// Firebase: Google sign-in and Firestore, wrapped in the same small API the app used inside Claude
// (db.doc(path).get/set/delete, doc.collection(name).where().orderBy().limit().get()).
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, signOut as fbSignOut } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, doc as fdoc, collection as fcoll, getDoc, getDocFromServer, setDoc, deleteDoc, query, where, orderBy, limit, getDocs, getDocsFromServer, runTransaction } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';
import { firebaseConfig } from './firebase-config.js';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
let fs = null;
// several windows (the installed app and a browser tab) can share the saved copy without locking each other out
try { fs = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); } catch (e) { fs = initializeFirestore(app, {}); }

// the signed-in user, once known (null when signed out)
export function currentUser() {
  return new Promise(res => { const off = onAuthStateChanged(auth, u => { off(); res(u); }); });
}
export async function signIn() {
  const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
  try { return (await signInWithPopup(auth, p)).user; }
  catch (e) {
    // popups can be blocked (some phones, installed apps): fall back to a full-page redirect
    if (e && /popup|cancelled-popup|operation-not-supported/.test(e.code || '')) { await signInWithRedirect(auth, p); return null; }
    throw e;
  }
}
// never let a slow sign-in check hold the app: after 8 s, go on without it
export async function finishRedirect() { try { await Promise.race([getRedirectResult(auth), new Promise(r => setTimeout(r, 8000))]); } catch (e) { /* shown by the sign-in screen */ } }
export const signOut = () => fbSignOut(auth);

// --- the small API ---
const wrapSnap = s => ({ exists: s.exists(), data: () => s.data(), metadata: { fromCache: s.metadata.fromCache } });
function Doc(path) {
  const ref = fdoc(fs, path);
  return {
    path,
    async get() { let s; try { s = await getDocFromServer(ref); } catch (e) { s = await getDoc(ref); } return wrapSnap(s); },
    set: body => setDoc(ref, body),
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
  };
}
export const db = { doc: path => Doc(path) };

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
