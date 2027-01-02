// Saved progress in Firestore (private to the signed-in Google account), with an in-memory fallback.
// Layout: users/<uid>/data/app (meta doc) with subcollections games, reviews, deck (the deck also holds one 'cards-<tree>' document per opening tree).
//
// Safety rules:
// - Nothing is written until a load has fully succeeded (`ready`). If loading fails, the app
//   must not save, or fresh defaults would overwrite the real progress.
// - One write at a time per document, always with the newest body; a failed write is kept and
//   retried (with backoff, and when the page comes back online or into view).
export const SCHEMA = 1;
let db = null, base = null, cloudDoc = null, openDoc = null, mem = null, mode = 'loading', ready = false, profDoc = null;

// Profiles: several people on one Claude account (for example on a shared phone). The first profile
// keeps the original document 'app'; each other one has its own document 'p-<id>' with the same layout.
// The chosen profile is remembered per device.
export const currentProfile = () => { try { return localStorage.getItem('profile1') || ''; } catch (e) { return ''; } };
export function switchProfile(id) { try { localStorage.setItem('profile1', id); } catch (e) { /* no storage */ } }
import * as fb from './fb.js';
import { PAGE_START, nextPageSize } from './pagesize.js';
import { ANALYSIS, apartFrom, coachBeats, deeperThan, equalDoc, mergeCards, mergeMeta, same, withDeeper } from './merge.js';
import { mergeOwn, isOwnDoc } from './own.js';
import { otherGame } from './coachopen.js';
import { addAside, checkDoc, checkMeta, checkProfiles, goodCard } from './shape.js';
export let user = null;
// Signed in with Google: progress lives in Firestore under users/<uid>/data/...
// Not signed in: nothing is saved (the sign-in screen comes first, so this is only a fallback).
// Who is signed in, for the start. Firebase's own answer can take long on a bad link (its first call checks the saved sign-in with the server, up to
// 30 s when the link hangs), so a device that has signed in before (`hint`: the uid it kept, ctUid) goes on after AUTH_WAIT_MS with that uid, as
// `{ uid, provisional: true }`, and the real answer is checked meanwhile: a sign-in that is gone calls the onAuthLost handler. Anything else waits.
export const AUTH_WAIT_MS = 1500;
let userP = null, authLost = null, gaveUp = false;
const giveUpWaiters = new Set();
const delay = ms => new Promise(r => setTimeout(r, ms));
// "Open offline" on the stuck screen: stop waiting for the network now (the sign-in check, the saved data) and go on with what this device has
export function giveUp() { gaveUp = true; for (const f of [...giveUpWaiters]) f(); }
const gaveUpP = () => (gaveUp ? Promise.resolve() : new Promise(r => giveUpWaiters.add(r)));
export const onAuthLost = f => { authLost = f; };
export function bootUser(hint = '') {
  return (userP ||= (async () => {
    const real = fb.currentUser();
    if (!hint) return real;
    const u = await Promise.race([real, delay(AUTH_WAIT_MS).then(() => 0), gaveUpP().then(() => 0)]);
    if (u !== 0) return u;
    const prov = { uid: hint, provisional: true, email: '', displayName: '' };
    // the real answer, when it comes: the same account fills in the user (its email), another account or none is a lost sign-in
    real.then(r => { if (r && r.uid === hint) Object.assign(prov, { email: r.email || '', displayName: r.displayName || '', provisional: false }); else if (authLost) authLost(); }, () => {});
    return prov;
  })());
}
export async function open(hint = '') {
  try {
    user = await bootUser(hint);
    if (user) {
      db = fb.db;
      const pid = currentProfile(), root = 'users/' + user.uid + '/data/';
      base = db.doc(root + (pid ? 'p-' + pid : 'app'));
      metaRef = base;
      profDoc = db.doc(root + 'profiles');
      cloudDoc = db.doc(root + 'cloud-' + (pid ? 'p-' + pid : 'app')); // (what the cloud job keeps beside this profile)
      openDoc = db.doc(root + 'coach-' + (pid ? 'p-' + pid : 'app')); // (its unfinished games, js/coachopen.js)
      mode = 'db'; return mode;
    }
  } catch (e) { /* fall through */ }
  mem = { meta: null, games: {}, reviews: {}, deck: {} }; mode = 'memory'; ready = true;
  return mode;
}
export const storageMode = () => mode;
// ---- damaged documents (js/shape.js) ----
// What is wrong in the database is not lost: a document noted here as `true` is never written or deleted from this page; one noted otherwise is written
// in a way that keeps what was wrong ('part': moved to its setAside; 'own', 'settings': by a transaction or a spare document). coll/id -> how
const aside = new Map();
export const asideList = () => [...aside.keys()];
export const setAside = (coll, id, how = true) => {
  const key = coll + '/' + id; aside.set(key, how);
  // (a write of it that still waits would go over the damaged one; cards are written in a transaction, which looks for itself)
  if (how === true && !/^deck\/cards-/.test(key)) { const q = queue.get(key); if (q && !q.running) { q.body = null; journal.delete(key); } }
};
const protectedDoc = (coll, id) => aside.get(coll + '/' + id) === true;
// a stored document, checked: `raw` as the database has it -> { doc (null: nothing of it can be used), bad }. Never throws.
const look = (coll, id, raw) => { try { return checkDoc(coll, id, adopt(raw)); } catch (e) { return { doc: null, bad: true }; } };
// the same, and noted
function take(coll, id, raw) {
  const r = look(coll, id, raw);
  if (r.bad) setAside(coll, id, !r.doc || r.protect ? true : r.kept ? 'own' : 'part'); else aside.delete(coll + '/' + id);
  return r.doc;
}
// The settings are one document, `base`. When the one there cannot be read at all, it stays and a spare beside it ('app~2', then '~3') takes its
// place: `metaRef` is the document the settings are read from and written to (the games, reviews and deck stay under `base`).
let metaRef = null;
const SPARES = 9;
// the settings of a stored document, every field of a kind the app can use (the others in setAside, js/shape.js); null: nothing can be read
const readable = raw => { try { return checkMeta(migrate(raw)).doc; } catch (e) { return null; } };
const spare = n => { setAside('settings', base.path.split('/').pop(), 'settings'); metaRef = db.doc(base.path + '~' + n); };
// `read(ref)` -> the snapshot of the settings: of the document that can be read (or of the first that is not there)
async function settingsSnap(read) {
  for (let n = 2; ; n++) {
    const m = await read(metaRef);
    if (!m.exists || readable(m.data()) || n > SPARES) return m;
    spare(n);
  }
}
const MOVED = { code: 'moved' }; // a write found the document it goes to damaged: it goes to another
export const cleanMeta = m => readable(m || {}) || {};
// how many saved things were left aside: documents, and fields of the settings
export const asideCount = meta => aside.size + Object.keys((meta && meta.setAside) || {}).length;
// one stored document, read now (null when there is none): to see whether another device already finished a game
export async function getDoc(coll, id) {
  if (mode !== 'db') return peek(coll, id);
  const s = await withTimeout(base.collection(coll).doc(id).get(), 15000, 'Reading ' + id);
  return s.exists ? take(coll, id, s.data()) : null;
}
// Many stored documents of one collection, read together in queries of 30 ids (`in`). -> { found: Map id -> doc, complete }. It never throws and
// never waits long: at the first query that fails or takes more than 15 s it stops (complete: false, found has what came before), so a big first
// import is not held up by a slow link and the caller goes on as if the rest were not stored.
export const MANY = 30;
export async function getMany(coll, ids, { server = false } = {}) {
  const found = new Map(), want = [...new Set(ids.map(String))];
  if (mode !== 'db') { for (const id of want) { const d = peek(coll, id); if (d) found.set(id, d); } return { found, complete: true }; }
  for (let i = 0; i < want.length; i += MANY) {
    try {
      const snap = await withTimeout(base.collection(coll).where('__name__', 'in', want.slice(i, i + MANY)).get(), 15000, 'Reading games');
      if (server && snap.metadata && snap.metadata.fromCache) return { found, complete: false }; // (offline: the SDK answers with its copy)
      for (const d of snap.docs) { const doc = take(coll, d.id, d.data()); if (doc) found.set(String(d.id), doc); }
    } catch (e) { return { found, complete: false }; }
  }
  return { found, complete: true };
}
// dev only (memory mode): the saved copy of a document, for the browser tests
export const peek = (coll, id) => (mode !== 'db' && mem && mem[coll] && mem[coll][id] ? JSON.parse(JSON.stringify(mem[coll][id])) : null);
export const canSave = () => ready;

// A document from the database is the caller's own, deep and editable. The SDK's data() makes a new object at every call (it converts its stored
// value each time), so what it has just handed over needs no second copy (adopt): that copy took seconds of the start with 3,000 saved games on a
// slow CPU. Only a frozen one is copied. Objects this app keeps (the journal's bodies) are always copied (unpackDoc).
// Firestore can't hold an array inside an array: such a document is kept as JSON text instead.
// What Firestore refuses in a document (invalid-argument, on every try): a list inside a list, an empty field name, a name like __x__, and a field that
// is undefined. Such a document is kept as one JSON text; the settings have no id, and an `id: undefined` beside the text is refused too, which kept
// every settings save of one phone from the server (S.meta.convOk, 2026-12-23).
const nested = x => Array.isArray(x) ? x.some(y => Array.isArray(y) || nested(y)) : (x && typeof x === 'object' ? Object.entries(x).some(([k, y]) => !k || /^__.*__$/.test(k) || nested(y)) : false);
export const pack = b => nested(b) ? { ...(b.id === undefined ? {} : { id: b.id }), v: b.v, __json: JSON.stringify(b) } : b;
// A player's own opening changes (js/own.js) are many small entries in one document: written as one text too, as the move cards are. Field by field each
// would get index entries of its own, of which one document may have 40,000. Both forms are read (adopt).
export const packDoc = b => (isOwnDoc(b) && !b.__json ? { id: b.id, kind: b.kind, v: b.v, __json: JSON.stringify(b) } : pack(b));
export const unpackDoc = doc => migrate(doc);
// a new object from data(), made for this call and held by nobody else
function adopt(doc) {
  if (!doc) return doc;
  const d = doc.__json ? JSON.parse(doc.__json) : Object.isFrozen(doc) ? JSON.parse(JSON.stringify(doc)) : doc;
  if (!d.v) d.v = 1;
  if (doc.__json && doc.wt !== undefined) d.wt = doc.wt; // (a card document is packed before it gets its write number, which sits beside the text)
  return d;
}
// the same for an object something else still holds: a deep copy of it
const migrate = doc => adopt(doc && !doc.__json ? JSON.parse(JSON.stringify(doc)) : doc);
// The documents of one answer, unpacked in slices: after SLICE_MS of work the page gets a turn (a tap, a frame). A message, not a timer: a
// hidden tab's timers run once a second.
export const SLICE_MS = 30;
export const turn = () => new Promise(res => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); res(); }; c.port2.postMessage(0); });
async function unpackAll(coll, snaps) {
  const out = []; let t0 = performance.now();
  for (const s of snaps) {
    if (performance.now() - t0 >= SLICE_MS) { await turn(); t0 = performance.now(); }
    const d = take(coll, s.id, s.data()); if (d) out.push(d);
  }
  return out;
}
const withTimeout = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej({ code: 'timeout', message: `${what} took too long` }), ms))]);
// Read a whole collection in pages by the `id` field every document carries. A page of 1000 games is a 15 MB answer that a slow link cannot finish
// inside any timeout (and every try would start it again), a page of 40 costs a round trip, and every page makes the SDK go through its whole local copy
// of the collection (a second of a frozen screen on a phone, 2026-12-24): the size starts at 40, then grows to what the link brings in about 10 s
// and halves after a timeout (js/pagesize.js). A page that fails or times out is tried again (PAGE_TRIES); onProgress(name, docs so far) says how far it is.
export const PAGE_TRIES = 3, PAGE_MS = 45000;
async function readColl(name, onProgress, names = false) { // (names: the documents' names, damaged ones too; the erase)
  if (mode !== 'db') return Object.values(mem[name]);
  const out = []; let last = null, size = PAGE_START;
  if (onProgress) try { onProgress(name, 0); } catch (e) { /* only a display */ }
  for (let page = 0; page < 2000; page++) {
    let q = base.collection(name);
    if (last !== null) q = q.where('id', '>', last);
    let snap, got = size;
    for (let t = 1; ; t++) {
      const t0 = Date.now(); got = size;
      try { snap = await withTimeout(q.orderBy('id').limit(size).get(), PAGE_MS, 'Loading ' + name); size = nextPageSize(size, Date.now() - t0); break; }
      catch (e) { if (t >= PAGE_TRIES || fatal(e) || (e && e.code === 'permission-denied')) throw e; size = nextPageSize(size, 0, !!(e && e.code === 'timeout')); await delay(500 * t); }
    }
    if (snap.metadata && snap.metadata.fromCache) throw { code: 'unavailable', message: 'only an old copy of ' + name + ' was available' };
    out.push(...(names ? snap.docs.map(d => d.id) : await unpackAll(name, snap.docs)));
    if (onProgress) try { onProgress(name, out.length); } catch (e) { /* only a display */ }
    if (snap.docs.length < got) break;
    last = snap.docs[snap.docs.length - 1].data().id;
    // (a damaged one's id is no text, and `>` compares only values of one kind: numbers sort before every text, lists and maps after)
    if (typeof last !== 'string') { if (last !== null && typeof last === 'object') break; last = ''; }
  }
  return out;
}
// ---- a deeper analysis made elsewhere is never written over (js/merge.js deeperThan) ----
// A finished game given from this device's copy (`copied`) may be older than the server's: before its first whole write of this session that one
// document is read, unless the start read it already (`readNow`). The games written in one turn, or listed by the app before it writes them, are asked
// for in queries of 30. `deeperCopies`: id -> a stored copy's analysis, deeper than what the page may hold: it goes into every later write of the game.
const copied = new Set(), readNow = new Set(), deeperCopies = new Map(), checking = new Map();
const unseen = id => copied.has(id) && !readNow.has(id);
let deeperHook = () => {};
export const onDeeper = f => { deeperHook = f; }; // f(the stored game): a read found it analysed; the app takes that if its own is less
export function keepDeeper(g) {
  if (!g || !g.deep || (deeperCopies.has(g.id) && !deeperThan(g, deeperCopies.get(g.id)))) return;
  deeperCopies.set(g.id, JSON.parse(JSON.stringify(Object.fromEntries(['id', 'uci', 'san', 'thr', ...ANALYSIS].map(k => [k, g[k]])))));
}
async function readStored(ids) {
  const { found, complete } = await getMany('games', ids, { server: true });
  for (const id of ids) {
    const g = found.get(String(id));
    if (!g && !complete) continue; // (not answered: still unseen)
    readNow.add(id);
    if (g && g.deep) { keepDeeper(g); try { deeperHook(g); } catch (e) { console.error('deeper', e); } }
  }
}
let batch = null;
export function checkStored(ids) {
  return Promise.all(ids.filter(unseen).map(id => {
    if (!checking.has(id)) {
      if (!batch) { const b = batch = { ids: [] }; b.done = Promise.resolve().then(() => { batch = null; return readStored(b.ids); }); }
      batch.ids.push(id);
      checking.set(id, batch.done.finally(() => checking.delete(id)));
    }
    return checking.get(id);
  }));
}
// a finished game's whole write. Not read (offline, no answer): it waits and is tried again, since what this device worked out can be worked out again,
// and another device's deeper check may be under it. A coach game goes at once: its moves may be nowhere else.
const gameRef = (ref, id) => ({
  delete: () => { dropWaiting(id); return ref.delete(); },
  async set(body) {
    if (unseen(id)) {
      if (!unpackDoc(body).coach) keepWaiting(unpackDoc(body)); // (kept on the device until written: closing the app before it is read must not lose it)
      await checkStored([id]);
      if (unseen(id) && !unpackDoc(body).coach) throw { code: 'unavailable', quiet: true, message: 'the saved game could not be read first' };
      if (leaving || shut) throw { code: 'unavailable', quiet: true, message: 'the profile is being erased or restored' };
      if (removed.has('games/' + id) || protectedDoc('games', id)) return;
    }
    const theirs = deeperCopies.get(id);
    if (theirs) { const mine = unpackDoc(body), out = withDeeper(mine, theirs); if (out !== mine) body = packDoc(out); }
    await ref.set(body);
    if (waits.has(id)) dropWaiting(id, unpackDoc(body)); // (sent: a start that finds it still waiting would write it again)
  },
});
const at = st => { try { (globalThis.__stage ||= []).push([Math.round(performance.now()), st]); } catch (e) { /* none */ } }; // the stuck screen says where it waits (index.html)
// the whole saved profile from the server: meta (`meta`, when it was just read), then games, reviews and deck read together
async function fromServer(onMeta, onProgress, asked) {
  if (!asked) { at('settings'); asked = await readMeta(); }
  const { meta, mark } = asked;
  at('games');
  const colls = Promise.all([readColl('games', onProgress), readColl('reviews', onProgress), readColl('deck', onProgress)]).then(r => { at('games read'); return r; });
  colls.catch(() => {});
  if (onMeta) try { onMeta(migrate(meta)); } catch (e) { /* only a head start */ }
  const [games, reviews, deck] = await colls;
  // this device now holds every document: the next start may begin from them. The counts say how many (fromDevice: a copy with fewer is not one)
  // (another tab that asked for the settings after this one did has not read the rest yet: its mark stays)
  const p = (fullRec() || {}).part;
  for (const g of games) readNow.add(g.id);
  putRec({ r: FULL_REC, at: Date.now(), n: { games: games.length, reviews: reviews.length, deck: deck.length }, del: {}, s: stampsOf(meta), ...(p && p !== mark ? { part: p } : {}) });
  return { meta, games, reviews, deck };
}
// The settings alone, from the server: { meta (null: none saved), own, mark, was }. Reading them also puts them in this device's copy, beside games and
// cards that may be older: so the copy is marked `part` before the read (each read its own mark, two tabs share one copy), until a full read, or until
// the device turns out to have what the server has (unmark). A marked copy is never taken for the server's, however the app is closed in between.
// own: this device's own write of them is still on its way, and the answer is that write laid over the server's: it says nothing about other devices.
async function readMeta() {
  const was = (fullRec() || {}).part, mark = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  setPart(mark);
  // (while the settings are listened to, a plain read is answered by the listener, also by one that hears nothing: a transaction asks the server)
  const ask = async ref => {
    const m = await withTimeout(live && live.off && ref.transact ? ref.transact(() => null).then(r => ({ exists: r.data !== null, data: () => r.data })) : ref.get(), 30000, 'Loading your progress');
    if (m.metadata && m.metadata.fromCache) throw { code: 'unavailable', message: 'only an old copy of your progress was available' };
    return m;
  };
  const m = await settingsSnap(ask);
  return { meta: m.exists ? readable(m.data()) : null, own: !!(m.metadata && m.metadata.pending), mark, was };
}
const setPart = v => { const r = fullRec(); if (!r) return; if (v) r.part = v; else delete r.part; putRec(r); };
const unmark = a => { if ((fullRec() || {}).part === a.mark) setPart(a.was); };
// Does this device hold every card the server has, as late or later? `mine`: Map tree -> its cards. One small document per opening, read by its name
// (no look through the copy). The settings alone do not prove it: two devices can write them over each other's stamp, and a card map is written
// whole, so one stale map would take the other device's reviews with it.
async function holdsCards(mine) {
  const all = await Promise.all([...mine].map(async ([k, cards]) => {
    const id = cardsDocId(k), s = await withTimeout(base.collection('deck').doc(id).get(), 30000, 'Loading your cards');
    if (s.metadata && (s.metadata.fromCache || s.metadata.pending)) return false;
    if (!s.exists) return true;
    const d = take('deck', id, s.data()); if (!d || protectedDoc('deck', id)) return false; // (damaged since: a full read sorts it out)
    const o = cards || {}; return same(mergeCards(o, d.cards || {}), o);
  }));
  return all.every(Boolean);
}
// Has nothing been saved elsewhere since this device had the settings `known` and the cards `mine` ({ tree: map })? Every save of the settings changes
// them, a deck or review write stamps them (onDeckSave), and the cards are looked at themselves. (A game stored without touching the settings, or an item
// whose stamp was written over, is seen at the next full read: within FULL_MS.)
export async function nothingNew(known, mine) {
  const a = await readMeta(); if (a.own || !equalDoc(a.meta || {}, known || {}) || !await holdsCards(new Map(Object.entries(mine)))) return false;
  unmark(a); return true;
}
// A device that read the whole profile once keeps it (the SDK's persistent cache, which also holds this device's own writes). The next start
// begins from that copy when the server is slow to answer, then looks at the server in the background (loadAll's `refresh`). When the settings there
// are the copy's own, the card maps hold nothing later (holdsCards) and the last full read is not older than FULL_MS, nothing more is read.
export const FULL_MS = 6 * 3600 * 1000;
// Older than that, or with other settings on the server, a start reads what changed (changedSince) instead of everything, until the last full read
// is FULL_MAX_MS old. RECENT_S: how far behind the newest game it keeps the games are asked for again.
export const FULL_MAX_MS = 7 * 864e5, RECENT_S = 3 * 86400;
// what of the settings says that another device wrote: the stamps of reviews, deck items and card maps (every version stamps deckAt), the writes
// each page has had taken (acks: a stamp can be older than one already there, and then changes nothing), and the epoch
const stampsOf = m => ({ d: (m && m.deckAt) || 0, i: (m && m.itemsAt) || 0, c: (m && m.cardsAt) || {}, a: (m && m.acks) || {}, e: epochOf(m) });
const FULL_REC = 2; // (a record an older version wrote may stand beside settings newer than its games and cards: `part` was not kept then)
const young = (t, ms) => Date.now() - t >= 0 && Date.now() - t < ms;
const recent = r => !!r && r.r === FULL_REC && !r.part && (young(r.at, FULL_MS) || (young(r.seen, FULL_MS) && young(r.at, FULL_MAX_MS)));
// may this start read only what changed since `r`? (not over settings that are this device's own unsent write, nor after an erase or a restore)
const lightFrom = (r, a) => !!r && r.r === FULL_REC && !!r.s && young(r.at, FULL_MAX_MS) && !!a.meta && !a.own && epochOf(a.meta) === r.s.e;
const fullKey = () => `ctFull:${user ? user.uid : ''}:${currentProfile()}`;
export const returning = () => hasFull();
const fullRec = () => { try { const r = JSON.parse(localStorage.getItem(fullKey()) || 'null'); return r && typeof r === 'object' && r.n ? r : null; } catch (e) { return null; } };
const putRec = r => { try { localStorage.setItem(fullKey(), JSON.stringify(r)); } catch (e) { /* no storage */ } };
const hasFull = () => !!fullRec();
// a document this device deleted: the copy is allowed to hold one fewer of that collection
function noteDeleted(coll) { const r = fullRec(); if (!r) return; r.del = r.del || {}; r.del[coll] = (r.del[coll] || 0) + 1; putRec(r); }
// this device's copy (null: none, or not a whole one), with its settings, already read
async function fromDevice(meta) {
  try {
    if (!meta) return null;
    const names = {};
    const rd = async n => { const { docs } = await withTimeout(base.collection(n).getCached(), COPY_MAX_MS, 'Reading this device'); names[n] = docs.map(d => d.id); return unpackAll(n, docs); };
    const [games, reviews, deck] = await Promise.all([rd('games'), rd('reviews'), rd('deck')]);
    at('copy read');
    // Firestore's cache may have dropped documents (its size limit, a cleared store): the copy must hold as many as the full read found, less what this
    // device deleted since. Fewer: it is no copy (the start waits for the server as a new device does).
    const r = fullRec(), got = { games: games.length, reviews: reviews.length, deck: deck.length };
    for (const k of ['games', 'reviews', 'deck']) if (!r || got[k] < ((r.n || {})[k] || 0) - ((r.del || {})[k] || 0)) return null;
    for (const g of games) if (!g.pending) copied.add(g.id);
    return { meta, games, reviews, deck, names };
  } catch (e) { return null; }
}
// ---- what changed since the last read, not everything ----
// The settings say whether another device wrote (their stamps against the ones this copy goes with): then reviews and deck are read whole. Games carry
// no stamp, and the cloud job writes them without touching the settings: so the games still waiting and the newest ones are asked for, and then each
// collection is counted (a count costs one read per 1000 documents). A count that is not what the copy and the answers add up to (a game added
// earlier, one deleted) reads that collection whole. What this cannot see, until the full read: a finished game written again by another device
// (its analysis and labels, which each device works out itself), and a review or item whose stamp never arrived.
// -> { meta, games, reviews, deck } (null: the copy and the settings are what the server has); undefined: it cannot tell, read everything
async function changedSince(a, copy, known, trees) {
  const now = stampsOf(a.meta), foreign = !equalDoc(now, fullRec().s), col = n => base.collection(n);
  if (!col('games').count) return undefined;
  const ask = p => withTimeout(p, 30000, 'Looking for changes');
  const live = snap => { if (snap.metadata && snap.metadata.fromCache) throw { code: 'unavailable', message: 'only an old copy was available' }; return snap.docs; };
  const newest = copy.games.reduce((m, g) => (!g.pending && g.end > m ? g.end : m), 0);
  if (!newest) return undefined;
  const [counts, waiting, late, deepened] = await Promise.all([Promise.all(['games', 'reviews', 'deck'].map(n => ask(col(n).count()))),
    ask(col('games').where('pending', '==', true).get()).then(live), ask(col('games').where('end', '>=', newest - RECENT_S).get()).then(live),
    ask(col('games').where('deep.at', '>=', fullRec().at - 864e5).get()).then(live)]);
  const got = new Map([...waiting, ...late, ...deepened].map(d => [d.id, d])), gone = new Set();
  for (const g of copy.games) { // one this device has as waiting that is not any more: finished elsewhere (read by its name), or deleted
    if (!g.pending || got.has(g.id)) continue;
    const s = await ask(col('games').doc(g.id).get());
    if (s.metadata && s.metadata.fromCache) return undefined;
    if (s.exists) got.set(g.id, { id: g.id, data: () => s.data() }); else gone.add(g.id);
  }
  const names = new Set(copy.names.games.filter(id => !gone.has(id))); for (const id of got.keys()) names.add(id);
  let changed = gone.size > 0, games, reviews = copy.reviews, deck = copy.deck;
  if (names.size !== counts[0]) { games = await readColl('games'); changed = true; }
  else {
    const byId = new Map(copy.games.map(g => [g.id, g]));
    for (const g of await unpackAll('games', [...got.values()])) { if (!byId.has(g.id) || !equalDoc(byId.get(g.id), g)) changed = true; byId.set(g.id, g); }
    games = [...byId.values()].filter(g => !gone.has(g.id));
  }
  if (foreign || counts[1] !== copy.names.reviews.length) { reviews = await readColl('reviews'); changed = true; }
  if (foreign || counts[2] !== copy.names.deck.length || !await holdsCards(everyTree(trees, copyCards(copy)))) { deck = await readColl('deck'); changed = true; }
  for (const id of names.size !== counts[0] ? games.map(g => g.id) : got.keys()) readNow.add(id);
  const r = fullRec(), p = r.part;
  putRec({ r: FULL_REC, at: r.at, seen: Date.now(), n: { games: games.length, reviews: reviews.length, deck: deck.length }, del: {}, s: now, ...(p && p !== a.mark ? { part: p } : {}) });
  return !changed && known && equalDoc(a.meta, known) ? null : { meta: a.meta, games, reviews, deck };
}
// -> { meta, own } (own: with a write of this device that the server has not acknowledged)
const keptMeta = async () => { try { const m = await settingsSnap(ref => withTimeout(ref.getCached(), COPY_MS, 'Reading this device')), meta = m.exists && readable(m.data()); return meta ? { meta, own: !!(m.metadata && m.metadata.pending) } : null; } catch (e) { return null; } };
// How long the server may take before the start goes on from this device's copy: until 1.6 s after the page began (at least 0.25 s from now), so
// the first screen is up in about 3 s on any link (the app's other waits at the start end at about the same moments: app.js bootLeft)
export const LOCAL_WAIT_AT = 1600;
const localWait = () => Math.max(250, LOCAL_WAIT_AT - (typeof performance !== 'undefined' ? performance.now() : 0));
// onMeta(meta): called with the saved settings as soon as they are read, while the games, reviews and cards still load; onProgress(coll, n).
// -> { meta, games, reviews, deck }; from this device's copy (when the server did not answer in LOCAL_WAIT_MS or the person chose Open offline)
// also { fromCache: true, refresh: Promise of the server's copy, or of null when it has nothing this device lacks }: the caller merges that when it
// comes (and asks `reload` again if it fails).
// The order matters on a phone: the SDK does one thing at a time, so pages asked from the server while the copy is being read hold it up for many
// seconds (17 s of frozen screen in place of 3, measured with the real SDK, 2026-12-24). So the copy is read first; the server's settings, one
// document, are asked for meanwhile, and its games, reviews and deck only when they are needed. A slow copy is not given up: after COPY_MS the
// server is read too, and whichever comes first is used. Except when the server's settings are the copy's own and the last full read is recent:
// then the copy is all that stands between the start and reading nothing more, and it is waited for as long as it may take (COPY_MAX_MS; the server
// is read only if it then turns out to be none, or its cards or the settings, asked for once more, to be behind). A copy that takes more than COPY_MS is a large one, and reading the
// whole server beside it took minutes.
export const COPY_MS = 8000, COPY_MAX_MS = 60000; // (a copy that never answers is no copy)
// `trees` () -> the key of every opening there is: one this device holds no cards of may have them on the server
export async function loadAll(onMeta, onProgress, trees = () => []) {
  if (mode !== 'db') { ready = true; return { meta: mem.meta, games: [], reviews: [], deck: [] }; }
  ready = false;
  let metaGiven = false;
  const once = m => { if (!metaGiven) { metaGiven = true; if (onMeta) onMeta(m); } };
  if (!hasFull()) {
    const r = await Promise.race([fromServer(once, onProgress), gaveUpP().then(() => null)]);
    if (!r) throw NOCOPY;
    ready = true; return r;
  }
  const kept = await keptMeta(), known = kept && !kept.own && JSON.parse(JSON.stringify(kept.meta)); // (before the server's are asked for: its answer replaces them in the copy)
  const copy = fromDevice(kept && kept.meta), soon = Promise.race([copy, delay(COPY_MS).then(() => null)]);
  // (as the copy is before the app takes its documents and works on them: what a read of the changes is laid over. A start within FULL_MS mostly
  // reads nothing and makes no second copy; if the settings turn out to differ, the device's copy is read again)
  const pristine = recent(fullRec()) ? null : copy.then(l => { try { return l && structuredClone(l); } catch (e) { return null; } });
  const server = (async () => {
    const usable = recent(fullRec());
    at('settings');
    const own = m => usable && !!known && !m.own && equalDoc(m.meta || {}, known);
    let a = await readMeta(), equal = own(a), local = await soon;
    const light = () => !!base.collection('games').count && lightFrom(fullRec(), a);
    // a slow copy: waited for, then the settings are asked for again (one document), since another device may have saved while it was being read
    // (also when the copy turns out to be none: the read that follows goes by these. A mark another tab set meanwhile stays: only our own is passed over)
    if ((equal || light()) && !local) { local = await copy; const b = await readMeta(); a = { ...b, was: b.was === a.mark ? a.was : b.was }; equal = own(a); }
    // (what the app has meanwhile changed in these cards is later still, and held until this is known)
    if (local && equal && await holdsCards(everyTree(trees(), copyCards(local)))) { unmark(a); return null; }
    // (with the settings equal within FULL_MS it is a card map that is behind, a stamp was lost: everything is read)
    const base0 = local && !equal && light() ? await (pristine || fromDevice(kept && kept.meta)) : null;
    if (base0) {
      let r; try { r = await changedSince(a, base0, known, trees()); } catch (e) { console.warn('reading the changes', e); }
      if (r !== undefined) { if (r) once(migrate(r.meta)); return r; }
    }
    return fromServer(once, onProgress, a);
  })();
  server.catch(() => {});
  const denied = e => e && (e.code === 'permission-denied' || e.code === 'unauthenticated');
  // the copy, or the whole server read when that is there first; a server that cannot be read leaves the copy to be waited for
  const early = await Promise.race([copy.then(local => ({ local })), server.then(v => (v ? { v } : copy.then(local => ({ local }))), e => (denied(e) ? { e } : copy.then(local => ({ local })))),
    gaveUpP().then(() => Promise.race([copy, delay(COPY_MS).then(() => null)])).then(local => ({ local }))]);
  if (early.e) throw early.e;
  if (early.v) { ready = true; return early.v; }
  const local = early.local;
  if (!local) { const r = await Promise.race([server, gaveUpP().then(() => null)]); if (!r) throw NOCOPY; ready = true; return r; }
  const first = await Promise.race([server.then(v => ({ v }), e => ({ e })), delay(localWait()).then(() => null), gaveUpP().then(() => null)]);
  if (first && denied(first.e)) throw first.e;
  if (first && !first.e) { ready = true; if (!first.v) once(local.meta); return first.v || local; }
  at('device copy');
  once(local.meta);
  ready = true;
  return { ...local, fromCache: true, refresh: server };
}
const everyTree = (keys, cards) => new Map([...keys.map(k => [k, {}]), ...Object.entries(cards)]);
const copyCards = local => splitCards(local.deck.filter(d => d.kind === 'cards')).cards;
const NOCOPY = { code: 'unavailable', message: 'You chose to open offline, and this device has no copy of your progress yet' };
// the server's copy again (after a failed or stalled one), same rules
export const reload = onProgress => fromServer(null, onProgress);
const removed = new Set();
export const wasRemoved = (coll, id) => removed.has(coll + '/' + id); // deleted on this device since the start: a server copy read earlier must not bring it back

// ---- writes ----
const queue = new Map(); // key -> { ref, body, running, tries, timer }
const listeners = new Set();
let lastError = null;
export function onSaveState(f) { listeners.add(f); }
// (a write only waiting for its turn under the limit below is not "saving": it is kept on the device, and can wait a quarter of an hour. One that has
// failed counts as before)
const pendingCount = () => [...queue.entries()].filter(([k, q]) => (q.running || (q.body && (!q.paced || q.tries > 0))) && !(holding && heldKey(k))).length;
// (his own lines refused stays said: the stamp that goes after them succeeds, and would leave "Saving" on the screen for a write that never lands)
const stuckOwn = () => { for (const q of queue.values()) if (q.err && q.ref.own) return q.err; return null; };
function emit() { for (const f of listeners) f(pendingCount(), lastError || stuckOwn()); }
const fatal = e => e && ['invalid_argument', 'quota_exceeded', 'revoked', 'not_granted', 'permission-denied', 'invalid-argument', 'resource-exhausted'].includes(e.code);
// ---- held writes and the device's journal ----
// While the start runs from this device's copy (loadAll's fromCache) the documents a stale copy could overwrite on the server (the settings, every deck
// document: the review items and the move-card maps) are not written: the server's copy is merged in first (js/merge.js, app.js mergeServer) and the
// writes that follow carry the merged state. They are held until that merge is done, never by a timer: on a link that hangs, yesterday's copy must
// not be queued by Firestore to overwrite the server's when the link returns. Every write of those documents is also kept on this device (the
// journal, in the kv store below, keyed by account and profile) from the moment it is made until the server has it, so closing the app offline loses
// nothing: the next start merges the journal with what it loads (journalLoad; app.js applyJournal) and writes the result.
// Each page (tab, session) keeps its own layer of that record, `{ n, base, docs }`, and changes the record only inside one database transaction:
// a database that answers late, or a second tab, never writes over another page's changes. A layer goes away when the page's own writes are
// acknowledged, or when a later start has merged it and written the result (journalTaken), in the same transaction that keeps that result.
// The settings' part is kept twice, one entry per page in each: in localStorage, one key per page (keepMeta), written at once, in the turn of the save,
// so it is there also when the database is late or never answers; and in the database under its own key, `{ sid: entry }`, changed in the same
// transaction as the layers. Chromium puts localStorage on disk late (a browser that is killed loses its last seconds), and the database can be late
// or broken, so neither is enough: a start reads both and takes what they say together (bothKept). An entry is
//   { n, base, body, sent, taken }  what the page has not seen acknowledged, up to its write n
//   { took: n }                     another page merged and wrote its changes up to n (a body with `took` has later ones too)
//   { gone: n }                     (database) nothing of it is unsent up to n: an older localStorage entry does not count
let holding = false, journalBase = null, jTimer = null;
const heldKey = k => k === 'meta' || k.startsWith('deck/');
const journal = new Map(); // key -> { key, coll, id, body, sid, n }: written or held, not yet acknowledged
// A change the server has, but never acknowledged to this device, must not be merged a second time (it would count twice, or put an old value over a
// newer one). So every page has a name, and its writes numbers that only rise (the time): the settings say in `acks` the number of each page's latest
// write (js/merge.js keeps the highest), a deck document in `wt` the number of the write that made it, `dels` the deck documents deleted lately.
const rand = () => Math.random().toString(36).slice(2, 8);
const DEVICE = (() => { try { let d = localStorage.getItem('ctDevice'); if (!d) localStorage.setItem('ctDevice', d = rand()); return d; } catch (e) { return rand(); } })();
export const SESSION = DEVICE + '.' + rand();
let lastN = 0;
const writeNo = () => (lastN = Math.max(Date.now(), lastN + 1));
export const ACK_SESSIONS = 16, ACK_DEVICES = 8, DELS_KEPT = 100;
const latest = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);
// the latest ACK_SESSIONS pages, and the latest page of each of ACK_DEVICES devices (a phone left alone keeps its proof while the computer is in use)
export function pruneAcks(acks) {
  const all = latest(acks, Infinity), keep = new Map(all.slice(0, ACK_SESSIONS)), seen = new Set();
  for (const [s, n] of all) { const d = s.split('.')[0]; if (!seen.has(d) && seen.size < ACK_DEVICES) { seen.add(d); keep.set(s, n); } }
  if (acks[SESSION]) keep.set(SESSION, acks[SESSION]); // (this page's own stays, also when the clock went back and it looks the oldest)
  return Object.fromEntries(keep);
}
let hist = []; // this page's settings writes not yet acknowledged: { n, raw (the body), sent (handed to the database) }
let dels = {}; // the deck documents this page deleted: id -> the write's number, written with the next settings
export function holdWrites(baseMeta) { holding = true; journalBase = baseMeta ? JSON.parse(JSON.stringify(baseMeta)) : null; persistSoon(); emit(); }
export const holdingWrites = () => holding;
// the settings as the server last had them (what this device's changes to them are measured against, in the next start's three-way merge)
export function setBase(meta) { journalBase = meta ? JSON.parse(JSON.stringify(meta)) : null; if (journalBase) know(journalBase); persistSoon(); }
export const serverBase = () => (journalBase ? unpackDoc(journalBase) : null);
export const heldDeck = () => [...queue].some(([k, q]) => STAMPED.includes(k.split('/')[0]) && q.body);
// Waits until no settings or deck write is on its way to the server (held ones are not). Rejects after `ms`: offline, a write is not acknowledged
// until the network is back.
export const SETTLE_MS = 10000;
export async function writesSettled(ms = SETTLE_MS) {
  for (const t0 = Date.now(); [...queue].some(([k, q]) => q.running && heldKey(k));) {
    if (Date.now() - t0 > ms) throw { code: 'timeout', message: 'A save is still on its way' };
    await delay(100);
  }
}
// fix(coll, id, body) -> the body to write, or null to write nothing (the server already has it)
export function releaseWrites(fix) {
  if (!holding) return;
  holding = false;
  const keys = [...queue.keys()].filter(heldKey).sort((a, b) => (a === 'meta') - (b === 'meta')); // (the settings, with the deck's stamp, last)
  for (const key of keys) {
    const q = queue.get(key), j = journal.get(key); if (!q || !q.body) continue;
    let nb = q.body; try { nb = fix(j ? j.coll : null, j ? j.id : null, q.body); } catch (e) { nb = q.body; }
    if (nb === null) { q.body = null; journal.delete(key); continue; }
    if (j && nb !== q.body && !nb.__delete) { // (another body: a deck document gets a new number, the settings carry their own)
      if (j.coll === 'deck') { j.n = writeNo(); nb = nb.__json ? { ...nb, wt: j.n } : packDoc({ ...nb, wt: j.n }); } // (a packed document stays packed)
      else { j.n = (unpackDoc(nb).acks || {})[SESSION] || j.n; remember(j.n, nb); }
    }
    q.body = nb; if (j) j.body = nb;
  }
  for (const key of keys) { const q = queue.get(key); if (q && !q.body && !q.running) queue.delete(key); else pump(key); }
  persistSoon(); emit();
  if (live && live.skipped) { live.skipped = false; watchOff(); watchOn(); } // (something was saved elsewhere during the merge: asked for again, as it stands now)
}
// ('journal:' is the record older versions of the app kept: one for all tabs, { base, docs, older })
const jKeys = () => { const u = user ? user.uid : ''; return [cacheKey('journal2:' + u), cacheKey('journal:' + u), cacheKey('journal2s:' + u)]; };
function persistSoon() { clearTimeout(jTimer); jTimer = setTimeout(persistNow, 300); }
let claims = [], claimed = false; // the layers journalLoad gave to the app; claimed: the app has merged them (journalTaken)
const TOMBS = 20;
let metaKept = false; // keepMeta's last answer: this page's unsent settings are in localStorage (or it has none)
let keptN = 0; // the latest write of the settings this page has put on the device
const keptPrefix = () => `ctJ:${jKeys()[0]}|`;
const keptGet = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
const keptPut = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
const drop = k => { try { localStorage.removeItem(k); return true; } catch (e) { return false; } };
function keptKeys(prefix = keptPrefix()) {
  try {
    const out = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(prefix)) out.push(k); }
    return out;
  } catch (e) { return []; }
}
// (a few that were never sent stay too: another page may have taken one over, persistNow)
const remember = (n, raw) => { hist = [...[...hist.filter(h => h.sent).slice(-8), ...hist.filter(h => !h.sent).slice(-8)].sort((a, b) => a.n - b.n), { n, raw, sent: false }]; };
let written = Promise.resolve();
// another page merged and wrote what this one had kept, up to the write `n`: those changes are its now, and this page's next ones are measured from
// there. What was taken counts as sent: the server may get it (from the other page), `acks` in its version say when, and this page's next changes are
// then measured from it (hist, kept on top of the base by meet). The base stays: until then these changes are in what this page writes.
function takenFrom(n, here) {
  for (const [k, d] of journal) if (d.n <= n && here(d)) journal.delete(k);
  handed(n);
}
// that save of ours may be on the server without our having sent it
const handed = n => { for (const h of hist) if (h.n === n) h.sent = true; };
// what a page that merges this one's kept settings must know: the saves that may be on the server, and (`taken`) which saves of pages before this one
// they hold, as long as the base does not
function unsent() {
  const all = [...new Map(taken.map(c => [`${c.sid} ${c.saves.map(x => x.n)}`, c])).values()]; // (two layers can bring the same one)
  let held = all.filter(c => (acksOf(journalBase)[c.sid] || 0) < c.saves[c.saves.length - 1].n).slice(-TAKEN);
  // and those whose work the saves of these took over: without them withTaken cannot rebuild what both hold, and would count it twice
  const took = (h, c) => h.saves.some(s => (acksOf(s.body)[c.sid] || 0) > (acksOf(h.base)[c.sid] || 0));
  for (let n = -1; n !== held.length;) { n = held.length; held = all.filter(c => held.includes(c) || held.some(h => h.sid !== c.sid && took(h, c))); }
  return { sent: hist.filter(h => h.sent).map(h => ({ n: h.n, body: unpackDoc(h.raw) })), ...(held.length ? { taken: held } : {}) };
}
// this page's unsent settings, as they are kept (null: none)
function metaEntry() {
  const j = journal.get('meta');
  if (!j || j.body.__delete) return null;
  keptN = Math.max(keptN, j.n);
  return { n: j.n, base: journalBase, body: j.body, ...unsent() };
}
// -> true: this page's unsent settings are in localStorage, or it has none
function keepMeta() {
  const key = keptPrefix() + SESSION, was = keptGet(key);
  if (was && was.took) takenFrom(was.took, d => d.key === 'meta');
  const e = metaEntry();
  if (!e) return drop(key);
  if (keptPut(key, e)) return true;
  if (was) handed(was.n); // (what it held may have been taken over, with the word of it left there: it counts as sent)
  drop(key); // (an older one must not stay as if it were what this page has)
  return false;
}
const doneUpTo = e => (e ? Math.max(e.took || 0, e.gone || 0) : 0);
// what the two entries of a page `sid` say together, as one: the unsent settings of the later one, unless either says they are not unsent any more
function bothKept(sid, a, b) {
  const done = Math.max(doneUpTo(a), doneUpTo(b));
  const [x, y] = b && b.body && !(a && a.body && a.n >= b.n) ? [b, a] : [a, b];
  if (!x || !x.body || x.n <= done) return { n: done };
  // (a save only the other one says may be on the server: what a page that took this one over put there for it)
  const has = acksOf(x.base)[sid] || 0;
  const more = ((y && y.sent && same(y.base, x.base) && y.sent) || []).filter(s => s.n > has && !(x.sent || []).some(t => t.n === s.n));
  return more.length ? { ...x, sent: [...(x.sent || []), ...more].sort((p, q) => p.n - q.n) } : x;
}
// another page has merged and written what the claim `c` says this entry's page had kept: what is left of the entry. A page that wrote again meanwhile
// keeps its changes, with what was taken counted as a save of its own; else only { took } stays, for that page if it is still open.
function takenOf(e, c) {
  if (e && e.took >= c.n) return e;
  if (!e || !e.body || e.n <= c.n) return { took: c.n, ...(e && e.gone > c.n ? { gone: e.gone } : {}) };
  return { ...e, took: c.n, sent: [...(c.base && same(e.base, c.from) ? [{ n: c.n, body: c.base }] : []), ...(e.sent || []).filter(x => x.n > c.n)] };
}
function takeKept(list = claims) {
  for (const c of list.filter(c => c.key && !c.ls)) {
    const e = keptGet(c.key);
    if (e && e.body) keptPut(c.key, takenOf(e, c));
    c.ls = true;
  }
  const left = keptKeys().map(k => [k, keptGet(k)]).filter(([, e]) => e && !e.body).sort((a, b) => doneUpTo(b[1]) - doneUpTo(a[1]));
  for (const [k] of left.slice(TOMBS)) drop(k);
}
function persistNow() {
  clearTimeout(jTimer); jTimer = null;
  const keys = jKeys(), [key, oldKey, bothKey] = keys;
  metaKept = keepMeta();
  if (claimed && metaKept) takeKept(); // (only once ours, which holds theirs now, is there)
  let carried = []; // the localStorage claims whose work this transaction puts into the database
  return (written = dbUpdate(keys, ([kept, old, both]) => {
    const rec = kept || { layers: {}, took: {} }, set = both || {}, out = [];
    // the layers this start merged: what it wrote from them is in this page's now, in this same transaction
    if (claimed) {
      for (const c of claims) {
        if (c.old !== undefined) { if (JSON.stringify(old) === c.old) out.push([oldKey, null]); continue; } // (an older version's tab wrote it since: it stays)
        if (c.key) { set[c.sid] = takenOf(set[c.sid], c); if (!c.ls) carried.push(c); continue; }
        const l = rec.layers[c.sid]; if (!l) continue;
        l.docs = l.docs.filter(d => d.n > c.n); // (that page is still open and wrote again meanwhile)
        // (its base stays the server version it was: the server may not have the taken work yet. What was taken counts as a save of that page's)
        if (l.docs.length) l.sent = [...(c.base && same(l.base, c.from) ? [{ n: c.n, body: c.base }] : []), ...(l.sent || []).filter(x => x.n > c.n)]; else delete rec.layers[c.sid];
        rec.took[c.sid] = { n: c.n };
      }
      claims = claims.filter(c => c.key && !c.ls); claimed = claims.length > 0; // (localStorage's wait while ours could not be kept there)
    }
    if (set[SESSION] && set[SESSION].took) { takenFrom(set[SESSION].took, d => d.key === 'meta'); metaKept = keepMeta(); }
    const took = rec.took[SESSION];
    if (took) {
      takenFrom(took.n, d => d.key !== 'meta');
      delete rec.took[SESSION];
    }
    const docs = [...journal.values()].filter(d => d.key !== 'meta');
    if (docs.length) rec.layers[SESSION] = { n: Math.max(...docs.map(d => d.n)), base: journalBase, docs };
    else delete rec.layers[SESSION];
    rec.took = Object.fromEntries(Object.entries(rec.took).sort((a, b) => b[1].n - a[1].n).slice(0, TOMBS));
    const mine = metaEntry();
    if (mine) set[SESSION] = mine; else if (keptN) set[SESSION] = { gone: keptN }; else delete set[SESSION];
    for (const gone of [true, false]) { // (the two kinds of mark apart: many of the first must not push out the second)
      const marks = Object.entries(set).filter(([, e]) => !e.body && !!e.gone === gone).sort((a, b) => doneUpTo(b[1]) - doneUpTo(a[1]));
      for (const [sid] of marks.slice(TOMBS)) delete set[sid];
    }
    out.push([key, Object.keys(rec.layers).length || Object.keys(rec.took).length ? rec : null], [bothKey, Object.keys(set).length ? set : null]);
    return out;
  // (localStorage refuses ours, but once the database holds it their word there can be taken back: a shorter one always fits. Left as it was, a
  // later start whose database is silent would apply it again.)
  }).then(ok => { if (ok && idbWorks && !metaKept) takeKept(carried); return ok; }).catch(() => false));
}
// the journal is on the device (or the database did not answer in time): for a reload the app makes itself
export const journalFlush = (ms = IDB_MS) => within(jTimer ? persistNow() : written, ms, false);
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && jTimer) persistNow(); });
// what other pages of this device kept, as layers [{ base, docs, sent }], oldest first (null when none). The database's are missing when it has not
// answered within `ms`: they then stay on the device and a later start merges them. All stay until journalTaken says the app has merged and written them.
// An entry that cannot be read, or that the app's merge threw on (applyJournal: layer.bad), is not tried at every start and is not thrown away: it is
// kept beside the journal on this device (the last 20).
let unread = [], given = [];
const badKey = () => `ctJbad:${jKeys()[0]}`;
const readableEntry = d => { try { return !!(d && d.body && unpackDoc(d.body)); } catch (e) { return false; } };
const readableOnes = docs => docs.filter(d => { if (readableEntry(d)) return true; unread.push(d); return false; });
export async function journalLoad(ms = IDB_MS) {
  const got = await within(dbRead(jKeys()).catch(() => null), ms, null);
  const [rec, old, both] = got || [], found = [], layers = [];
  claims = []; claimed = false; taken = []; unread = []; given = found;
  if (old) {
    for (const l of [...(old.older || []), old]) if (l.docs && l.docs.length) found.push({ base: l.base, docs: readableOnes(l.docs) });
    claims.push({ old: JSON.stringify(old) });
  }
  for (const [sid, l] of Object.entries((rec && rec.layers) || {})) if (sid !== SESSION && l.docs && l.docs.length) layers.push({ sid, l: { ...l, docs: readableOnes(l.docs) } });
  const prefix = keptPrefix();
  for (const sid of new Set([...keptKeys().map(k => k.slice(prefix.length)), ...Object.keys(both || {})])) {
    if (sid === SESSION) continue;
    const key = prefix + sid, a = keptGet(key), b = both && both[sid], e = bothKept(sid, a, b);
    if (e.body && !readableEntry(e)) { unread.push({ key: 'meta', sid, n: e.n, body: e.body }); claims.push({ key, sid, n: e.n, base: null, from: null }); }
    else if (e.body) layers.push({ sid, key, l: { n: e.n, base: e.base, docs: [{ key: 'meta', coll: null, id: 'meta', body: e.body, sid, n: e.n }], sent: e.sent, taken: e.taken } });
    else if ((a && a.body) || (b && b.body)) claims.push({ key, sid, n: e.n, base: null, from: null }); // (the other of the two still says unsent: put right)
  }
  const inOthers = layers.flatMap(x => x.l.taken || []);
  for (const { sid, key, l } of layers.sort((a, b) => a.l.n - b.l.n)) {
    const m = l.docs.find(d => d.key === 'meta' && !d.body.__delete);
    // (a page does not always learn that another took its save over: what the others hold of it is in its own work, so it is told too)
    found.push({ base: l.base, docs: l.docs, sent: l.sent || [], taken: [...(l.taken || []), ...inOthers.filter(c => c.sid === sid)] });
    claims.push({ key, sid, n: l.n, base: m ? unpackDoc(m.body) : null, from: l.base });
    const saves = [...(l.sent || []).filter(x => !m || x.n < m.n), ...(m ? [{ n: m.n, body: unpackDoc(m.body) }] : [])];
    taken.push(...(l.taken || []), ...(saves.length ? [{ sid, base: l.base || {}, saves }] : [])); // (what it took over is in its saves too)
  }
  return found.length ? found : null;
}
// The newest server version there is: the one the start loaded, or one a layer stands on. This device's copy can be the older of the two (a
// transaction does not update it), and a kept change merged onto that would be counted again when the server's version is heard.
export function newestMeta(meta, layers) {
  let out = meta;
  for (const l of layers || []) if (l.base && covers(acksOf(l.base), acksOf(out)) && !covers(acksOf(out), acksOf(l.base))) out = l.base;
  return out;
}
// called by the app right after it has merged the layers and written the result (the same turn)
export function journalTaken() {
  const bad = [...unread, ...given.flatMap(l => l.bad || [])];
  if (bad.length) {
    const all = [...new Map([...(keptGet(badKey()) || []), ...bad].map(x => [JSON.stringify(x), x])).values()].slice(-20);
    if (!keptPut(badKey(), all)) return; // (nowhere to keep it: the journal stays as it is)
    for (const x of bad) aside.set(`journal/${x && x.sid}/${x && x.key}`, 'part'); // (counted in the note that says something was set aside)
  }
  if (claims.length) { claimed = true; persistNow(); }
}
// ---- the settings are saved in a transaction ----
// They are one document, written whole, so a write made without seeing what another device saved would replace it. Every save therefore reads the
// server's settings T in the same transaction: T the version this page last had (`journalBase`) -> ours are written as they are; else ours are merged
// onto T (js/merge.js, three ways from the version both grew from). The server's settings are one line of versions and nothing has to be put back.
// An answer that was lost does not count the write twice: T's `acks` say that it is there. Offline, or with no answer, the save stays in the journal
// and in the queue and goes the same way later. Only with neither localStorage nor the device's database is it a plain write, as older versions of the
// app make it: then only the SDK's queue can keep it.
const TX_MS = 15000, SDK_MS = 5000;
const json = o => JSON.parse(JSON.stringify(o));
// writes the SDK still has (an older version's, or a page's without its database) land first, else they would land on top of ours. Until they have,
// nothing goes (no answer in SDK_MS -> tried again; the journal has ours meanwhile). Twice: also what came in during the first wait
async function sdkFlushed() {
  if (!fb.waitForPendingWrites) return;
  for (let i = 0; i < 2; i++) await withTimeout(fb.waitForPendingWrites(), SDK_MS, 'Sending your progress');
}
// -> null: not now (a merge holds the writes). Else { n: this page's latest write the server has, doc: the server's settings as read or written }
async function commitMeta(ref) {
  await sdkFlushed();
  let wrote = null, there = null, over = null;
  const r = await withTimeout(ref.transact(cur => { // (runs again when the document was written meanwhile)
    wrote = there = over = null;
    if (!ready || holding) return null;
    const t = cur ? readable(cur) : null;
    if (cur && !t) { // (damaged since it was read: it stays. The next number; after the last, not saved, and said so)
      if (ref.path === metaRef.path) {
        const next = Number((/~(\d+)$/.exec(metaRef.path) || [0, 1])[1]) + 1;
        if (next > SPARES) throw { code: 'invalid-argument', message: 'no copy of the settings can be read' };
        spare(next);
      }
      throw MOVED;
    }
    const mine = hist[hist.length - 1];
    if (!mine) { there = { n: lastN, doc: t }; return null; } // (nothing of ours is left to send)
    if (t && (epochOf(t) > epochOf(journalBase) || (acksOf(t)[SESSION] || 0) >= mine.n)) { there = { n: acksOf(t)[SESSION] || 0, doc: t }; return null; }
    let out = unpackDoc(mine.raw);
    // (a version of an older epoch is what a page that does not know of the erase or restore wrote back: ours replace it, unmerged)
    if (t && epochOf(t) === epochOf(out) && !(journalBase && equalDoc(t, journalBase))) out = rebaser(t, commonOf(t))(out);
    if (out.acks) out.acks = pruneAcks(out.acks);
    if (out.dels) out.dels = Object.fromEntries(latest(out.dels, DELS_KEPT));
    mine.sent = true; persistNow();
    over = stampsOf(t);
    wrote = { n: mine.n, doc: json(out) };
    return pack(wrote.doc);
  }), TX_MS, 'Saving your progress');
  // this device's own stamps are no news to its next start; ones another device had put there meanwhile stay news
  if (r.wrote && wrote) { const rec = fullRec(); if (rec && rec.s && equalDoc(rec.s, over)) putRec({ ...rec, s: stampsOf(wrote.doc) }); }
  return r.wrote && wrote ? { ...wrote, sent: true } : there; // (sent: it cost a write)
}
// ---- a limit on settings writes nobody asked for ----
// Every account of the app shares one day's allowance of writes, and a page that writes in answer to what it hears, with nobody there, can use all of it
// (two open devices answering each other). So the settings writes made since the player last did something (a tap, a key, an answer) go FREE_WRITES at
// once, and after that each waits longer after the one before (IDLE_WAITS, the last from then on). Meanwhile the change is an unsent one like any other,
// in the journal and the queue with the newest body: it goes at the next input, the next turn, when the page is put away (sendHeld) or at the next start.
// Without a place on the device to keep it, it does not wait.
export const FREE_WRITES = 5, IDLE_WAITS = [60e3, 120e3, 300e3, 900e3];
let idleWrites = 0, idleAt = 0;
function idleWait() {
  if (idleWrites < FREE_WRITES) return 0;
  const w = IDLE_WAITS[Math.min(idleWrites - FREE_WRITES, IDLE_WAITS.length - 1)];
  return Math.max(0, Math.min(w, idleAt + w - Date.now())); // (a clock set back does not make it longer)
}
export function touched() {
  idleWrites = 0;
  const q = queue.get('meta');
  if (q && q.paced) { clearTimeout(q.timer); pump('meta'); }
}
const leaveHooks = new Set(); // what else goes when the page is hidden, closed or signed out: f() -> Promise
export const onLeave = f => { leaveHooks.add(f); };
// The page is hidden or closing: the settings waiting now go, this once (what is saved after it waits as before, so a page that loops while hidden stays
// limited). On a close the server may not be reached in time: the journal still has it.
export function sendHeld() {
  for (const f of leaveHooks) f();
  const q = queue.get('meta');
  if (!q || !q.body) return;
  q.now = true; clearTimeout(q.timer); pump('meta');
}
// Before the account is left (sign-out): everything waiting goes now; given up after `ms` (no network), and then the journal has it.
export async function sendAll(ms = 5000) {
  touched(); retryAll();
  await Promise.race([Promise.all([...leaveHooks].map(f => f())), delay(ms)]);
  const going = () => [...queue].some(([k, q]) => q.running || (q.body && !q.tries && !(holding && heldKey(k))));
  for (const t0 = Date.now(); going() && Date.now() - t0 < ms;) await delay(100);
}
if (typeof window !== 'undefined') for (const e of ['pointerdown', 'keydown']) window.addEventListener?.(e, touched, true);
async function pump(key) {
  const q = queue.get(key);
  if (!q || q.running || !q.body) return;
  if (holding && heldKey(key)) return;
  const wait = key === 'meta' && onDevice(key) && !q.now ? idleWait() : 0;
  q.paced = wait > 0;
  if (wait) { clearTimeout(q.timer); q.timer = setTimeout(() => pump(key), wait); wakeMeta(); return; }
  q.running = true; q.now = false; q.back = false; clearTimeout(q.timer);
  const body = q.body; q.body = null; emit();
  const inTx = key === 'meta' && !body.__delete && !!q.ref.transact && onDevice(key);
  if (key === 'meta' && !inTx) for (const h of hist) if (h.raw === body) h.sent = true;
  const at = moves;
  try {
    let got = null;
    if (inTx) got = await commitMeta(q.ref);
    else if (body.__delete) await q.ref.delete(); else await q.ref.set(body);
    if (inTx && !got) { keep(key, q, body); q.running = false; emit(); return; } // (releaseWrites sends it)
    if (key === 'meta' && (!inTx || got.sent)) { idleWrites++; idleAt = Date.now(); }
    q.tries = 0; q.err = null; lastError = null;
    if (inTx) {
      if (got.doc) meet(got.doc);
      metaDone = Math.max(metaDone, got.n);
      hist = hist.filter(h => h.n > got.n);
      const j = journal.get(key); if (j && j.n <= got.n && !holding) { journal.delete(key); if (q.body === j.body) q.body = null; }
      persistSoon();
      // a transaction leaves the SDK's local copy as it was: the listener brings it up to date, without one it is read
      if (!(live && live.off) && ready) q.ref.get?.().catch(() => {});
    } else {
      const j = journal.get(key); if (j && j.body === body) { journal.delete(key); persistSoon(); }
      if (key === 'meta' && !body.__delete) {
        const sent = unpackDoc(body), n = (sent.acks || {})[SESSION] || 0;
        if (moves === at && !(((journalBase || {}).acks || {})[SESSION] > n)) { journalBase = sent; know(sent); } // (only forward)
        hist = hist.filter(h => h.n > n); persistSoon();
      }
    }
  } catch (e) {
    // (tree cards whose settings are waiting for their turn: they wait with them, and are sent after them)
    if (e === HELD) { keep(key, q, body); q.paced = true; q.running = false; emit(); return; }
    if (e === MOVED) { keep(key, q, body); q.ref = metaRef; q.running = false; pump(key); return; }
    // a transaction that found no server is tried again and says nothing: the screen shows Saving, as for a plain write that has not arrived
    if (!(inTx || q.ref.quiet || (e && e.quiet)) || !e || !e.code || fatal(e)) lastError = q.err = e;
    keep(key, q, body);
    q.tries++;
    if (q.back) q.now = true; // (back online or in front while this try ran: the next one is now)
    if (!fatal(e)) q.timer = setTimeout(() => pump(key), q.back ? 0 : Math.min(60000, 2000 * 2 ** q.tries));
  }
  q.running = false;
  if (q.body && q.tries === 0) { if (q.back) q.now = true; pump(key); }
  if (!q.body && !q.running) queue.delete(key);
  if (key === 'meta') { wakeMeta(); for (const [k, o] of queue) if (k !== 'meta' && o.paced && o.body) pump(k); }
  emit();
}
// a write that did not go: kept, unless a newer body already replaced it (the journal's is the one merged onto what was heard meanwhile)
function keep(key, q, body) { if (!q.body) { const j = key === 'meta' && journal.get(key); q.body = j ? j.body : body; } }
const onDevice = key => idbWorks || (key === 'meta' && metaKept);
function enqueue(key, ref, body, jr, n) {
  if (jr && heldKey(key)) { journal.set(key, { key, coll: jr[0], id: jr[1], body, sid: SESSION, n }); if (key === 'meta') persistNow(); else persistSoon(); }
  let q = queue.get(key);
  if (!q) queue.set(key, q = { ref, body: null, running: false, tries: 0, timer: null });
  // The SDK keeps a write it was handed (its persistent cache outlives the page), not one still waiting here behind another; offline that other one
  // does not return until the network does. Settings and deck writes are in the journal above; a newer game or review is handed over at once too,
  // so closing the app offline does not lose it (it is written again in turn). The settings and deck writes as well, while the journal does not have
  // them (the database late or broken, and for the settings localStorage too): only the SDK can keep them then.
  if (q.running && (!heldKey(key) || (!onDevice(key) && !holding))) {
    if (key === 'meta') for (const h of hist) if (h.raw === body) h.sent = true;
    (body.__delete ? ref.delete() : ref.set(body)).catch(() => {});
  }
  q.ref = ref; q.body = body;
  pump(key);
  return Promise.resolve();
}
export function retryAll() { for (const [k, q] of queue) if (q.body && !q.running) { if (q.tries) q.now = true; q.tries = 0; pump(k); } } // (one that failed does not wait under the limit)
// Back online, or back to the front: what is not in the account is tried at once, also what waits under the limit on writes nobody asked for, and a try
// that is running now and fails is followed by another
function cameBack() {
  for (const q of queue.values()) if (q.running) q.back = true;
  const m = queue.get('meta');
  if (m && m.body) { m.now = true; clearTimeout(m.timer); }
  retryAll();
}
if (typeof window !== 'undefined') {
  window.addEventListener('online', cameBack);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') cameBack(); });
}
// called at every write of a deck document to the database: the app stamps the settings, so that reading them alone tells another device that the
// deck changed
const STAMPED = ['deck', 'reviews']; // (a review holds what he stepped through: written whole too)
let deckSaved = () => {};
export const onDeckSave = f => { deckSaved = f; }; // f(cards): the document written is a tree's move cards
// (`meta` is the app's own object: it gets this write's number in `acks`, so that later merges carry it)
export function saveMeta(meta) {
  if (!ready) return Promise.resolve();
  if (mode !== 'db') { mem.meta = JSON.parse(JSON.stringify({ ...meta, v: SCHEMA })); return Promise.resolve(); }
  const n = writeNo();
  meta.acks = pruneAcks({ ...meta.acks, [SESSION]: n });
  if (meta.dels || Object.keys(dels).length) meta.dels = Object.fromEntries(latest({ ...meta.dels, ...dels }, DELS_KEPT));
  const raw = pack(JSON.parse(JSON.stringify({ ...meta, v: SCHEMA })));
  remember(n, raw);
  return enqueue('meta', metaRef, raw, [null, 'meta'], n);
}
// ---- what the server has, and ours on top of it ----
// `journalBase` is the server version that everything of ours (the app's settings, the queued write, the journal's, the saves not yet answered) stands
// on. meet(T) moves it to a version T the server has: from a transaction, from the listener, from a full read. Ours are merged over from the version
// both grew from: our own write when T holds it, else the base, when T holds every write the base does (`acks`). Only a version written without
// reading (an older version of the app, a plain write the SDK had kept) does not: then the newest version here that it holds all of.
const KNOWN = 24, TAKEN = 6;
let known = []; // server versions this page has had, oldest first; the first one stays
let taken = []; // the saves of other pages of this device that this one (or one it took over) merged at its start: [{ sid, base, saves: [{ n, body }] }]
let moves = 0; // how often meet moved the base
function know(doc) { known.push(doc); if (known.length > KNOWN) known.splice(1, 1); }
const acksOf = d => (d && d.acks) || {};
// does a version with the proofs `t` hold every write that one with the proofs `v` holds? An entry missing from `t` was dropped by pruneAcks or
// never got there. pruneAcks drops one only when ACK_SESSIONS later ones are there, and those are kept (or give way to later ones): so fewer than
// that many later entries in `t` mean it never got there. This holds for the page's own entry too (a tab left open while the app was started many
// times), and the oldest entry in `t` says nothing: it can be an idle device's, kept for that device.
const covers = (t, v) => {
  const times = Object.values(t);
  return Object.entries(v).every(([s, n]) => (t[s] !== undefined ? t[s] >= n : times.filter(x => x > n).length >= ACK_SESSIONS));
};
// a save of another page that this one took over and the server (proofs `has`) has too: ours and theirs both hold it, so the common version does
export function withTaken(doc, has, list = taken) {
  for (const c of list || []) {
    const t = has[c.sid] || 0, had = acksOf(doc)[c.sid] || 0;
    // (a save that also holds more of yet another page than is shared would take that out of the count: another version of it may be in the list)
    const upTo = { ...acksOf(doc) }; for (const [k, n] of Object.entries(has)) upTo[k] = Math.max(n, upTo[k] || 0);
    const s = t > had && c.saves.filter(x => x.n <= t && covers(upTo, acksOf(x.body))).pop();
    if (!s || s.n <= had) continue;
    if (covers(acksOf(s.body), acksOf(doc))) { doc = s.body; continue; }
    // what both hold already: that save of c, and the saves of yet other pages that the two took over
    const from = c.saves.filter(x => x.n <= had).pop(), mine = acksOf(doc);
    const both = Object.fromEntries(Object.entries(acksOf(s.body)).filter(([k]) => k !== c.sid && mine[k]).map(([k, n]) => [k, Math.min(n, mine[k])]));
    doc = mergeMeta(withTaken(from ? from.body : c.base, both, list.filter(x => x !== c)), doc, s.body, true);
  }
  return doc;
}
// -> { doc: the version ours and `t` grew from, exact: every write it lacks is one side's only }
function commonOf(t) {
  const b = journalBase, has = acksOf(t), mine = has[SESSION] || 0;
  if (mine > (acksOf(b)[SESSION] || 0)) { const h = hist.find(x => x.n === mine); if (h) return { doc: unpackDoc(h.raw), exact: true }; }
  if (!b) return { doc: {}, exact: false };
  if (covers(has, acksOf(b))) return { doc: withTaken(b, has), exact: true };
  for (let i = known.length - 1; i >= 0; i--) if (covers(has, acksOf(known[i]))) return { doc: withTaken(known[i], has), exact: false };
  return { doc: withTaken(known[0] || b, has), exact: false };
}
let movedHook = null, tidy = m => m;
// f(rebase, { theirs, base }): the base moved, rebase(settings) -> the app's settings on top of the new one. fix(merged, sides): applied to every such merge
export const onMetaMoved = (f, fix) => { movedHook = f; if (fix) tidy = fix; };
// (a copy of t goes in: the merge may hand it back as it is, and tidy changes what it is given)
const rebaser = (t, common) => local => (equalDoc(t, common.doc) ? local : tidy(mergeMeta(common.doc, local, json(t), common.exact || apartFrom(common.doc, local, t, SESSION)), [local, t]));
// (`whole`: t came with everything else in a full read, so this device's games and cards are as new as it)
function meet(t, whole) {
  if (!ready) return;
  const b = journalBase;
  if (epochOf(t) > epochOf(b)) return newEpoch();
  if (epochOf(t) < epochOf(b) || (b && equalDoc(t, b))) return;
  if (b && covers(acksOf(b), acksOf(t)) && !covers(acksOf(t), acksOf(b))) return; // (older than what we have)
  const common = commonOf(t), rebase = rebaser(t, common), done = acksOf(t)[SESSION] || 0, moved = new Map();
  const over = raw => { if (!moved.has(raw)) moved.set(raw, pack(json(rebase(unpackDoc(raw))))); return moved.get(raw); };
  hist = hist.filter(h => h.n > done);
  for (const h of hist) h.raw = over(h.raw);
  const q = queue.get('meta'), j = journal.get('meta');
  if (j && j.body && !j.body.__delete) {
    if (j.n <= done && !holding) { journal.delete('meta'); if (q && q.body === j.body) q.body = null; }
    else { const body = over(j.body); if (q && q.body === j.body) q.body = body; j.body = body; }
  }
  journalBase = t; know(t); moves++; persistSoon();
  const { acks: a1, dels: d1, ...was } = common.doc, { acks: a2, dels: d2, ...now } = t;
  if (!whole && !equalDoc(was, now)) setPart('heard' + Date.now().toString(36)); // (the settings are now newer than this device's games and cards: the next start reads all)
  if (movedHook) try { movedHook(rebase, { theirs: json(t), base: json(common.doc) }); } catch (e) { console.error('merge', e); }
}
// the settings of a full read, when the app merges it in
export const meetServer = meta => { if (meta) meet(unpackDoc(meta), true); };
// ---- erase and restore ----
// They stamp the settings with a new `epoch`. A page that meets a newer one than its base's holds progress that was erased or replaced: it drops what
// it has not saved (its journal too) and loads again. Nothing is merged across epochs. (An older version of the app does not know the stamp.)
const epochOf = d => (d && d.epoch) || 0;
const newEpochAfter = at => Math.max(Date.now(), at + 1); // (later than the one there, also when a device whose clock is ahead wrote it)
export const layerEpoch = l => Math.max(epochOf(l.base), ...l.docs.filter(d => d.key === 'meta' && !d.body.__delete).map(d => epochOf(unpackDoc(d.body))));
let leaving = false, reloadPage = () => globalThis.location?.reload?.();
export const onNewEpoch = f => { reloadPage = f; };
// nothing more of this page is written (-> the journal's layers of this page are the caller's to remove)
function dropWrites() {
  deferred.clear(); clearTimeout(flushTimer); flushTimer = null;
  for (const q of queue.values()) { q.body = null; clearTimeout(q.timer); }
  queue.clear(); journal.clear(); hist = []; dels = {}; claims = []; taken = []; holding = false; keptN = 0; clearTimeout(jTimer); jTimer = null; wakeMeta(); emit();
}
function newEpoch() {
  if (leaving) return;
  leaving = true; ready = false; unlisten(); dropWrites(); drop(keptPrefix() + SESSION);
  try { localStorage.removeItem(fullKey()); } catch (e) { /* no storage */ } // (the copy on this device is of what was erased: the server is read)
  const [key, , bothKey] = jKeys();
  written = dbUpdate([key, bothKey], ([rec, both]) => {
    if (rec) delete rec.layers[SESSION];
    if (both) delete both[SESSION];
    return [...(rec ? [[key, rec]] : []), ...(both ? [[bothKey, both]] : [])];
  }).catch(() => false);
  within(written, IDB_MS, false).then(() => reloadPage());
}
// ---- the settings are listened to, to show what another device did ----
// The listener never writes: what it hears is merged into the page (meet), and the page's next save is measured against it.
let live = null; // { off, skipped }
let shut = false; // unlisten: an erase or a restore is under way, and the page loads again after it
const fresh = s => !(s.metadata && (s.metadata.fromCache || s.metadata.pending));
function hear(data) {
  if (holding) { live.skipped = true; return; } // (a merge is on its way and reads the server itself)
  const t = readable(data); if (t) meet(t);
}
function watchOn() {
  if (!live || live.off || !base.watch || (typeof document !== 'undefined' && document.visibilityState === 'hidden')) return;
  live.off = metaRef.watch(s => { if (live && fresh(s) && s.exists) try { hear(s.data()); } catch (e) { console.error('heard', e); } },
    () => { if (live) live.off = null; }); // (the listener ended: asked again when the page is shown)
}
function watchOff() { if (live && live.off) { live.off(); live.off = null; } }
export function listen() {
  if (shut || mode !== 'db' || !base || !base.watch || live) return;
  live = { off: null, skipped: false };
  watchOn();
}
export function unlisten() { shut = true; watchOff(); live = null; }
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') watchOff(); else watchOn(); });
// ---- the unfinished games against the coach (js/coachopen.js) ----
// One document beside the profile, `coach-<app|p-id>`, written only in a transaction that joins what the server has. It carries the settings' epoch: one
// of an older epoch is of a profile erased since, and counts for nothing (after a restored backup, `movedIn`, the games go on).
const openMin = () => (journalBase && !journalBase.movedIn ? epochOf(journalBase) : 0);
const openText = d => { try { const v = JSON.parse(d.__json || '{}'); return v && typeof v === 'object' ? v : null; } catch (e) { setAside('coach', 'open', 'settings'); return null; } };
const openData = d => (d && epochOf(d) >= openMin() ? openText(d) : null);
export const openGames = {
  ready: () => (mode === 'db' ? ready && !holding && !shut && !leaving : null),
  epoch: () => (journalBase ? { now: epochOf(journalBase), min: openMin() } : null),
  // (a page still on an erased profile writes nothing over the new one's games: its own stay on this device, and its next start drops them)
  transact: decide => withTimeout(openDoc.transact(cur => { if (cur && epochOf(cur) > epochOf(journalBase)) throw Object.assign(new Error('the profile was erased since'), { code: 'erased' }); if (cur && epochOf(cur) >= openMin() && !openText(cur)) return null; const next = decide(openData(cur)); return next && { v: SCHEMA, epoch: epochOf(journalBase), __json: JSON.stringify(next) }; }), 15000, 'Saving the open game'),
  // heard while a page shows them and is itself shown
  watch(next) {
    if (mode !== 'db' || !openDoc.watch) return () => {};
    let off = null;
    const on = () => { if (!off && document.visibilityState !== 'hidden') off = openDoc.watch(s => { if (fresh(s) && ready && !holding) next(openData(s.exists ? s.data() : null)); }, () => { off = null; }); };
    const stop = () => { if (off) { off(); off = null; } }, turned = () => (document.visibilityState === 'hidden' ? stop() : on());
    document.addEventListener('visibilitychange', turned); on();
    return () => { document.removeEventListener('visibilitychange', turned); stop(); };
  },
};
// A player's own opening changes (js/own.js) are one document two devices write to. It is written in a transaction that keeps what the server has
// and this write lacks, so neither device's change is lost. Offline the transaction fails and is tried again, as any write is.
let ownMerged = () => {};
export const onOwnMerged = f => { ownMerged = f; }; // f(id, doc): the server held changes the app does not have yet
const ownRef = (ref, id, quiet = false) => ({ // (quiet: a restore, which writes the settings itself and reloads)
  own: true,
  delete: () => ref.delete(),
  async set(body) {
    const mine = unpackDoc(body);
    let merged = mine;
    const r = await ref.transact(cur => {
      const c = cur ? look('deck', id, JSON.parse(JSON.stringify(cur))) : null;
      if (c && !c.doc) { merged = mine; setAside('deck', id); return null; } // (the whole of it is damaged: it stays)
      const theirs = c && c.doc;
      merged = mergeOwn(theirs, mine);
      // (what of the server's could not be used is kept beside what is written)
      const kept = addAside(addAside(theirs && theirs.setAside, merged.setAside), c && c.kept); // (what was set aside, on either side and now)
      return theirs && merged === theirs ? null : packDoc(JSON.parse(JSON.stringify({ ...merged, wt: mine.wt, ...(Object.keys(kept).length ? { setAside: kept } : {}) })));
    });
    try { await ref.get(); } catch (e) { /* the device's copy catches up at its next read */ } // (a transaction leaves the SDK's local copy as it was)
    if (quiet) return;
    if (r.wrote) deckSaved(); // (the stamp that came with the write may have reached another device before the document did)
    if (merged !== mine) ownMerged(id, merged);
  },
});
// A tree's move cards are one document two devices write to. It is written in a transaction that keeps the later state of every card the server
// has (js/merge.js mergeCards), so one device's reviews never replace the other's. The settings go first (every card write stamps them, onDeckSave):
// their transaction is what finds an erase or a restore made elsewhere, and brings the openings started over there, whose old cards `prune` takes
// out of both sides. Offline the write fails, stays in the journal (written at once with the settings' stamp), and is tried again. -> a write costs
// two reads more than a plain one.
let cardHooks = { prune: (tree, map) => map, merged: () => {}, late: () => {} };
export const onCards = hooks => { cardHooks = { ...cardHooks, ...hooks }; }; // merged(tree, map): the server held cards the app does not have yet
// Another open page reads the document a moment after the settings say it was saved (js/app.js heardCards). One that arrives later than this is said again.
const LATE_MS = 3000;
let metaDone = 0; // this page's latest write that a settings transaction has taken to the server
let metaTried = []; // woken after each try of a settings write
const wakeMeta = () => { for (const f of metaTried.splice(0)) f(); };
// resolves when the settings stamped with a card write have gone (put() stamps them right after it handed the document over)
const HELD = { code: 'held' };
function settingsFirst(n) {
  return new Promise((done, fail) => {
    let timer = null;
    const look = () => {
      const q = queue.get('meta');
      if (leaving || shut || metaDone > n || !q || (!q.running && !q.body)) { clearTimeout(timer); return done(); }
      if (q.paced && !q.running) { clearTimeout(timer); return fail(HELD); }
      metaTried.push(look);
      timer ??= setTimeout(() => { metaTried = metaTried.filter(f => f !== look); fail({ code: 'unavailable', message: 'the settings are not saved yet' }); }, TX_MS);
    };
    Promise.resolve().then(look);
  });
}
const cardsRef = (ref, key) => ({
  quiet: true, // (no server: said as "saving", not as an error, as for the settings)
  delete: () => ref.delete(),
  async set(body) {
    if (!idbWorks || !ref.transact) return ref.set(body); // (no database on the device: only the SDK's queue can keep it, as before)
    const mine = unpackDoc(body), tree = mine.tree;
    const gone = () => { if (leaving || shut) throw { code: 'unavailable', message: 'the profile is being erased or restored' }; }; // (kept until the page loads again, where the new epoch drops it)
    await settingsFirst(mine.wt);
    gone();
    let merged = mine.cards || {}, ours = merged, doc = ref, id = cardsDocId(tree), r;
    if (id !== mine.id) doc = base.collection('deck').doc(id); // (the one it was meant for is damaged)
    for (let tries = 0; !r; tries++) {
      try {
        r = await withTimeout(doc.transact(cur => {
          gone();
          const c = cur ? look('deck', id, JSON.parse(JSON.stringify(cur))) : null;
          if (c && c.bad) { setAside('deck', id); ours = mergeCards(ours, (c.doc && c.doc.cards) || {}); throw MOVED; }
          const theirs = c ? c.doc.cards || {} : null;
          merged = mergeCards(cardHooks.prune(tree, ours), cardHooks.prune(tree, theirs || {}));
          return theirs && equalDoc(merged, theirs) ? null : { ...packCards(tree, merged), v: SCHEMA, wt: mine.wt };
        }), TX_MS, 'Saving your cards');
      } catch (e) {
        if (e !== MOVED || tries >= SPARES) throw e;
        id = cardsDocId(tree); doc = base.collection('deck').doc(id);
      }
    }
    // (a transaction leaves the SDK's local copy as it was, and the next start would take the server to be ahead and read everything)
    if (!(queue.get(key) || {}).body) try { await doc.get?.(); } catch (e) { /* the next read brings it */ }
    if (leaving || shut) return;
    if (r.wrote && Date.now() - mine.wt > LATE_MS) cardHooks.late(tree);
    if (!equalDoc(merged, mine.cards || {})) cardHooks.merged(tree, merged);
  },
});
// one tree's cards as the server has them now (null: none, or no answer): another device said it saved them
export async function readCards(tree) {
  if (!ready || mode !== 'db') return null;
  for (let tries = 0; tries < SPARES; tries++) {
    const id = cardsDocId(tree), s = await withTimeout(base.collection('deck').doc(id).get(), 30000, 'Loading your cards');
    if (!s.exists || (s.metadata && s.metadata.fromCache)) return null;
    const d = take('deck', id, s.data());
    if (!protectedDoc('deck', id)) return d ? d.cards || {} : null;
  }
  return null;
}
// ---- typed games (js/otb.js) ----
// The app's say on what must not be written again (a typed game he deleted, on this device or another): true -> the write is dropped.
let refuses = () => false;
export const refuseWrites = f => { refuses = f; };
// No site can give a typed game again, so until it is finished this device keeps it. That is not a write to the database: putPending sends it, which
// never replaces a finished copy. (id -> { e, g }; one of a profile erased or restored since, another epoch, does not count)
const waitKey = () => cacheKey('otbwait:' + (user ? user.uid : ''));
const waitChange = change => dbUpdate([waitKey()], ([r]) => { const m = r || {}; change(m); return [[waitKey(), m]]; }).catch(() => false);
// (the other tab may wait with a longer ending of the same coach game: that one stays, and a write of the shorter one does not take it off the list)
const waits = new Set(); // ids this page knows to wait
export const keepWaiting = g => waits.add(g.id) && waitChange(m => { const e = epochOf(journalBase); if (m[g.id]?.e === e && coachBeats(m[g.id].g, g)) return; m[g.id] = { e, g: JSON.parse(JSON.stringify(g)) }; });
export const dropWaiting = (id, sent = null) => waitChange(m => { if (!(sent && coachBeats(m[id]?.g, sent))) delete m[id]; });
export async function waitingGames() {
  // (the start waits for this: a database that does not answer in IDB_MS counts as none this time. They stay on the device for a later start)
  try { const [r] = (await within(dbRead([waitKey()]), IDB_MS, null)) || []; return Object.values(r || {}).filter(x => x.e === epochOf(journalBase)).map(x => { waits.add(x.g.id); return x.g; }); } catch (e) { return []; }
}
export function put(coll, id, body) {
  if (!ready || refuses(coll, id) || protectedDoc(coll, id)) return Promise.resolve();
  let b = JSON.parse(JSON.stringify({ ...body, v: SCHEMA }));
  if (mode !== 'db') { if (!(coll === 'games' && coachBeats(mem[coll][id], b))) mem[coll][id] = b; return Promise.resolve(); }
  removed.delete(coll + '/' + id);
  const finished = coll === 'games' && !b.pending;
  if (finished && deeperCopies.has(id)) b = withDeeper(b, deeperCopies.get(id));
  if (coll === 'games' && b.otb && !b.pending) return hold(coll + '/' + id, id, b);
  if (!b.pending) deferred.delete(coll + '/' + id); // (a checkpoint kept here is older than this)
  const n = writeNo(); if (coll === 'deck') b.wt = n;
  const key = coll + '/' + id, ref = base.collection(coll).doc(id);
  const p = enqueue(key, finished ? gameRef(ref, id) : isOwnDoc(b) ? ownRef(ref, id) : b.kind === 'cards' ? cardsRef(ref, key) : ref, packDoc(b), [coll, id], n);
  if (STAMPED.includes(coll)) deckSaved(b.kind === 'cards'); // (after the document: a stamp that came first would tell another device it has everything)
  return p;
}
// A game saved part way (pending: true) never replaces a finished copy: another device or the cloud job may have finished it (docs/cloud-analysis.md).
// Online it is read and written in one transaction. When that cannot be done (offline, slow) the checkpoint stays on this device only, in `deferred`
// (the newest per document), and goes to the database the same way, transaction and all, when the page is online again: so a finished document is
// never replaced by a checkpoint, however long this device was away. A deferred checkpoint is lost when the page closes (the game is queued again).
// -> { finished: the stored finished copy } or { gone: true } (refused: nothing written), { saved: true } or { deferred: true }
// A finished typed game goes the same way (put -> hold): another device may have typed and finished it. Only a finished copy with the same side,
// result, name and time counts as this device's own and is replaced. Until the server has it, it is in the device's waiting list too.
// Both wait for the writes the SDK still holds: a delete sent after them would remove what they wrote.
// A coach game ended twice (merge.js coachBeats): the longer ending replaces the shorter, finished or not, and never the other way -> { longer: true }
// when the stored longer one is still being analysed. Two endings that went different ways are two games: nothing is written, and the app gives this
// one its own name (onOtherGame) -> { apart: its new id, stored }
const isPend = d => !!(d && (d.__json ? JSON.parse(d.__json).pending : d.pending));
const deferred = new Map(), staleHooks = new Set();
let flushTimer = null, flushing = false;
let partHook = () => {};
export const onOtherGame = f => { partHook = f; }; // f(id, its own id, the stored game of the old one)
export const deferredCount = () => deferred.size;
export function onFinishedElsewhere(f) { staleHooks.add(f); } // f(coll, id, doc): a deferred checkpoint found its document finished
async function transactPending(coll, id, body) {
  if (refuses(coll, id)) return { gone: true };
  if (body.otb && fb.waitForPendingWrites) await withTimeout(fb.waitForPendingWrites(), 15000, 'Saving ' + id);
  const own = d => !body.pending && body.otb && ['color', 'result', 'opp', 'end'].every(k => unpackDoc(d)[k] === body[k]);
  const keeps = d => { if (body.coach) { const o = unpackDoc(d); if (coachBeats(body, o)) return false; if (coachBeats(o, body)) return true; } return !isPend(d) && !own(d); };
  let apart = null, broken = false;
  const r = await withTimeout(base.collection(coll).doc(id).transact(d => {
    broken = !!d && !look(coll, id, JSON.parse(JSON.stringify(d))).doc; if (broken) return null; // (one that cannot be used stays as it is)
    apart = d && body.coach ? otherGame(body, unpackDoc(d)) : null; return apart || refuses(coll, id) || (d && keeps(d)) ? null : packDoc(d && !body.pending ? withDeeper(body, unpackDoc(d)) : body);
  }), 15000, 'Saving ' + id);
  if (broken) { setAside(coll, id); return { gone: true }; }
  if (apart) return { apart, stored: adopt(r.data) };
  if (r.wrote) return { saved: true };
  if (refuses(coll, id)) return { gone: true };
  const stored = adopt(r.data);
  return stored.pending ? { longer: true } : { finished: stored };
}
function hold(key, id, b) {
  deferred.set(key, b); keepWaiting(b); flushDeferred();
  return Promise.resolve();
}
let flushAgain = false;
async function flushDeferred() {
  if (flushing) { flushAgain = true; return; }
  if (!deferred.size || mode !== 'db') return;
  flushing = true; flushAgain = false; clearTimeout(flushTimer); flushTimer = null;
  try {
    for (const [key, body] of [...deferred]) {
      const [coll, id] = [key.slice(0, key.indexOf('/')), key.slice(key.indexOf('/') + 1)];
      let r; try { r = await transactPending(coll, id, body); } catch (e) { if (fatal(e)) deferred.delete(key); break; } // (still away: the rest wait too)
      if (deferred.get(key) === body) { deferred.delete(key); if (body.otb && !body.pending && !r.apart) dropWaiting(id, body); }
      if (r.apart) partHook(id, r.apart, r.stored);
      if (r.saved && body.otb) base.collection(coll).doc(id).get?.().catch(() => {}); // (a transaction leaves the SDK's local copy as it was)
      if (r.finished) for (const f of staleHooks) { try { f(coll, id, r.finished); } catch (e) { /* a hook must not stop the flush */ } }
    }
  } finally { flushing = false; if (flushAgain) flushDeferred(); else if (deferred.size) flushTimer = setTimeout(flushDeferred, 30000); }
}
if (typeof window !== 'undefined') {
  window.addEventListener('online', flushDeferred);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') flushDeferred(); });
}
export async function putPending(coll, id, body) {
  if (!ready) return { saved: false };
  if (refuses(coll, id) || protectedDoc(coll, id)) return { gone: true };
  removed.delete(coll + '/' + id);
  const b = JSON.parse(JSON.stringify({ ...body, v: SCHEMA, pending: true }));
  if (mode !== 'db') { const d = mem[coll][id]; if (d && !isPend(d) && !coachBeats(b, d)) return { finished: JSON.parse(JSON.stringify(d)) }; mem[coll][id] = b; return { saved: true }; }
  const key = coll + '/' + id;
  const older = () => !deferred.has(key) || deferred.get(key).pending; // (a finished copy held meanwhile is newer: it stays)
  try {
    const r = await transactPending(coll, id, b);
    if (older()) deferred.delete(key);
    if (r.apart) partHook(id, r.apart, r.stored);
    return r;
  } catch (e) {
    if (fatal(e)) throw e;
    if (older()) deferred.set(key, b); if (!flushTimer) flushTimer = setTimeout(flushDeferred, 30000);
    return { deferred: true };
  }
}
// remove a document (queued like a write, so a later put of the same id still wins)
export function remove(coll, id) {
  if (!ready || protectedDoc(coll, id)) return Promise.resolve();
  if (mode !== 'db') { delete mem[coll][id]; return Promise.resolve(); }
  deferred.delete(coll + '/' + id); removed.add(coll + '/' + id); noteDeleted(coll);
  const n = writeNo(); if (coll === 'deck') dels[id] = n;
  const p = enqueue(coll + '/' + id, base.collection(coll).doc(id), { __delete: true }, [coll, id], n);
  if (STAMPED.includes(coll)) deckSaved();
  return p;
}
// The move cards of one tree live in the deck collection as one document, id 'cards-<tree>', kind 'cards', the map packed as JSON text.
// The app splits them off the deck on load (splitCards), so they are never review items.
// (a damaged one is passed over: 'cards-<tree>~2' stands beside it, and the two are read as one)
export const cardsDocId = key => { let id = 'cards-' + key; for (let n = 2; n <= SPARES && protectedDoc('deck', id); n++) id = `cards-${key}~${n}`; return id; };
export const packCards = (key, map) => ({ id: cardsDocId(key), kind: 'cards', tree: key, __json: JSON.stringify({ id: cardsDocId(key), kind: 'cards', tree: key, cards: map }) });
export const unpackCards = doc => (doc && doc.__json ? JSON.parse(doc.__json) : doc);
export function putCards(key, map) { return put('deck', cardsDocId(key), packCards(key, map)); }
// a list of deck documents -> { deck: the review items, cards: { treeKey: map } }
export function splitCards(docs) {
  const deck = [], cards = {};
  for (const d of docs) {
    if (d && d.kind === 'cards') { const u = unpackCards(d), k = u.tree || String(u.id).slice(6).replace(/~\d+$/, ''); cards[k] = cards[k] ? mergeCards(cards[k], u.cards || {}) : u.cards || {}; }
    else deck.push(d);
  }
  return { deck, cards };
}
// ---- a backup file, checked: what is damaged in it is not brought over (it stays in the file) ----
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const values = v => (v && typeof v === 'object' ? Object.values(v) : []);
const named = id => typeof id === 'string' && !!id && !id.includes('/') && !/^(\.\.?|__.*__)$/.test(id);
const opened = d => { try { const u = unpackCards(d); return isObj(u) ? u : null; } catch (e) { return null; } };
// -> the documents of a list of the file that can be used, each unpacked
const usable = (coll, list) => values(list).map(d => (isObj(d) && named(d.id) ? look(coll, d.id, JSON.parse(JSON.stringify(d))).doc : null)).filter(Boolean);
// (`playable` (js/sync.js), passed in by the app: a finished game whose moves cannot be played is not brought over either)
const usableGames = (list, playable) => usable('games', list).filter(g => g.pending || playable({ ...g }));
// -> the file's settings (null: they cannot be used)
const backupMeta = m => (isObj(m) ? readable(m) : null);
// the card documents of a backup file: kind 'cards' deck documents, plus the top-level `cards` field of the first version ({ tree: map } or a list of { id: tree, cards })
function backupCardDocs(data) {
  const out = new Map(), seen = new Set();
  const add = (tree, map) => { if (named(tree) && isObj(map)) out.set(tree, mergeCards(out.get(tree) || {}, Object.fromEntries(Object.entries(map).filter(([, c]) => goodCard(c))))); };
  for (const d of values(data.deck)) if (d && d.kind === 'cards') { const u = opened(d); if (u) { add(u.tree, u.cards || {}); seen.add(u.tree); } }
  const old = (Array.isArray(data.cards) ? data.cards.map(opened).filter(Boolean).map(u => [u.id, u.cards || {}]) : Object.entries(data.cards || {})).filter(([k]) => !seen.has(k));
  for (const [k, m] of old) add(k, m);
  return [...out].map(([k, m]) => packCards(k, m));
}
const backupDeck = data => usable('deck', values(data.deck).filter(d => d && d.kind !== 'cards'));
export const unsaved = () => pendingCount();
// the list of profiles on this account: [{ id, name }]; the first profile has id ''
let profAside = null; // what of the stored list could not be used: kept beside it
const profiles = (list, had) => { const c = checkProfiles(list); profAside = c.aside || had || null; if (c.aside) setAside('profiles', 'list', 'settings'); return c.list; };
export async function loadProfiles() {
  // null means "couldn't read it" (not "no profiles"), so nobody saves a short list over the real one
  if (mode === 'db' && profDoc) { try { const s = await withTimeout(profDoc.get(), 15000, 'Loading profiles'); if (s.metadata && s.metadata.fromCache) return null; if (s.exists) return profiles(JSON.parse(JSON.stringify(s.data().list || [])), s.data().aside); } catch (e) { return null; } return []; }
  try { return profiles(JSON.parse(localStorage.getItem('profiles1') || '[]')); } catch (e) { return []; }
}
export async function saveProfiles(list) {
  const body = { list: JSON.parse(JSON.stringify(list)), v: SCHEMA, ...(profAside ? { aside: JSON.parse(JSON.stringify(profAside)) } : {}) };
  if (mode === 'db' && profDoc) return profDoc.set(body);
  try { localStorage.setItem('profiles1', JSON.stringify(list)); } catch (e) { /* no storage */ }
}

// Delete everything saved for this profile: every game, review and deck document (the opening cards too); of the profile's meta document only the
// new epoch stays.
// Pending writes are dropped first and nothing is saved after (ready = false), so a late write cannot bring a document back. The account's profile
// list and other profiles are not touched. -> how many documents went, per collection. Throws when a delete fails (the rest may be gone: run it again).
export async function eraseProfile(onStep) {
  const COLLS = ['games', 'reviews', 'deck'];
  ready = false; unlisten(); // (what is erased here is not heard as another device's)
  for (const q of queue.values()) { q.body = null; clearTimeout(q.timer); }
  for (let i = 0; i < 100 && [...queue.values()].some(q => q.running); i++) await new Promise(r => setTimeout(r, 50));
  dropWrites(); keptKeys().forEach(drop); drop(badKey());
  written = dbUpdate(jKeys(), () => jKeys().map(k => [k, null])).catch(() => false);
  if (mode !== 'db') {
    const n = Object.fromEntries(COLLS.map(c => [c, Object.keys((mem && mem[c]) || {}).length])); n.meta = mem && mem.meta ? 1 : 0;
    mem = { meta: null, games: {}, reviews: {}, deck: {} };
    return n;
  }
  // the settings stay, empty, with a new epoch: written first, so that other open pages let go, and again at the end for one that loaded meanwhile
  const cur = await base.get(), spared = await settingsSnap(ref => ref.get()), had = cur.exists || spared.exists;
  let at = Math.max(...[cur, spared].map(m => epochOf(m.exists ? readable(m.data()) : null)));
  const stamp = () => base.set(packDoc({ v: SCHEMA, epoch: (at = newEpochAfter(at)) }));
  if (had) await stamp();
  const n = { meta: 0 };
  for (const c of COLLS) {
    const drop = async ids => { for (let i = 0; i < ids.length; i += 10) { await Promise.all(ids.slice(i, i + 10).map(id => base.collection(c).doc(id).delete())); if (onStep) onStep(c, Math.min(ids.length, i + 10), ids.length); } };
    const ids = await readColl(c, undefined, true);
    await drop(ids);
    const left = (await base.collection(c).get()).docs.map(d => d.id); // (a damaged one without an id is in no page)
    await drop(left);
    n[c] = ids.length + left.length;
  }
  if (metaRef !== base) { await metaRef.delete(); metaRef = base; } // (the spare of settings that could not be read)
  aside.clear();
  if (had) { await stamp(); n.meta = 1; }
  // what the cloud job keeps beside the profile (tools/cloud/analyze.mjs seenOf): the month's game ids and its failure counts
  if (cloudDoc) { const c = await cloudDoc.get(); if (c.exists) { await cloudDoc.delete(); n.cloud = 1; } }
  if (openDoc) { const c = await openDoc.get(); if (c.exists) await openDoc.delete(); }
  return n;
}

// bring over a whole backup (from the Claude version): meta, then every game, review and deck item
// (the proofs of delivery belong to the writes of the account the backup was made from, not to these)
const unproven = d => { const { acks, dels: gone, wt, ...rest } = d; return rest; };
export async function importBackup(data, onStep, playable = () => true) {
  if (mode !== 'db') throw new Error('Sign in first');
  unlisten(); // (the page reloads after: the restored settings are not merged with this page's)
  const root = base.path;
  const clean = o => packDoc(JSON.parse(JSON.stringify({ ...o, v: SCHEMA })));
  const games = usableGames(data.games, playable).map(g => [g.id, clean(g)]);
  const reviews = usable('reviews', data.reviews).map(r => [r.id, clean(r)]);
  const items = backupDeck(data), own = items.filter(isOwnDoc);
  const deck = [...items.filter(d => !isOwnDoc(d)), ...backupCardDocs(data)].map(d => [d.id, clean(unproven(d))]);
  const total = games.length + reviews.length + deck.length + own.length; let done = 0;
  const step = n => { if (onStep) onStep(done + n, total); };
  // (opening changes made since the backup stay: merged entry by entry. First, so that a failure leaves nothing half done)
  for (const d of own) { await ownRef(base.collection('deck').doc(d.id), d.id, true).set(clean(unproven(d))); step(1); done++; }
  await fb.bulkSet(root + '/games', games, n => step(n)); done += games.length;
  await fb.bulkSet(root + '/reviews', reviews, n => step(n)); done += reviews.length;
  await fb.bulkSet(root + '/deck', deck, n => step(n)); done += deck.length;
  const cur = await settingsSnap(ref => ref.get()), had = cur.exists ? readable(cur.data()) : null, meta = backupMeta(data.meta);
  // (a file whose settings cannot be read leaves the account's)
  await metaRef.set(clean({ ...unproven(meta || had || {}), movedIn: Date.now(), epoch: newEpochAfter(epochOf(had)) })); // (a new epoch: open pages load again, unmerged)
}
// dev only (localhost ?dev, memory mode): put a backup into the in-memory store, so a page can load it without Firestore
export function importBackupMemory(data, playable = () => true) {
  if (mode === 'db') throw new Error('Memory mode only');
  const clean = o => JSON.parse(JSON.stringify({ ...o, v: SCHEMA }));
  const had = Object.values((mem && mem.deck) || {}).filter(isOwnDoc);
  mem = { meta: clean({ ...unproven(backupMeta(data.meta) || {}), movedIn: Date.now() }), games: {}, reviews: {}, deck: {} };
  for (const g of usableGames(data.games, playable)) mem.games[g.id] = clean(g);
  for (const r of usable('reviews', data.reviews)) mem.reviews[r.id] = clean(r);
  for (const d of backupDeck(data)) mem.deck[d.id] = clean(unproven(d));
  for (const d of backupCardDocs(data)) mem.deck[d.id] = clean(d);
  for (const d of had) mem.deck[d.id] = clean(mergeOwn(mem.deck[d.id], d));
  ready = true;
  return { meta: JSON.parse(JSON.stringify(mem.meta)), games: Object.values(mem.games).map(x => JSON.parse(JSON.stringify(x))), reviews: Object.values(mem.reviews), deck: Object.values(mem.deck) };
}
export const signOut = () => fb.signOut();
export const signIn = () => fb.signIn();
export const finishRedirect = () => fb.finishRedirect();

/* ---- a small cache on this device (IndexedDB 'ct-cache', object store 'kv'), per profile ----
   For data that can be fetched or computed again (a scouted player's games, engine checks): never synced, never part of a backup.
   A read keeps the value in memory; a write changes the memory copy only once IndexedDB has it, so the two never disagree. Without
   IndexedDB (a private window, node) it keeps the values in memory for the session. A database that does not answer holds nobody: after
   IDB_MS a read answers null and a write false (the work itself goes on, and lands if the database answers later). */
let cdb = null, idbWorks = false; // (idbWorks: the database on the device has answered a journal read or write)
const cmem = new Map();
const cacheKey = k => `${currentProfile() || 'app'}:${k}`;
function cacheDb() {
  if (!cdb) cdb = new Promise(res => {
    try {
      if (typeof indexedDB === 'undefined') return res(null);
      const r = indexedDB.open('ct-cache', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result); r.onerror = () => res(null); r.onblocked = () => res(null);
    } catch (e) { res(null); }
  });
  return cdb;
}
export const IDB_MS = 3000;
function within(p, ms, late) {
  let t;
  return Promise.race([p, new Promise(res => { t = setTimeout(() => res(late), ms); })]).finally(() => clearTimeout(t));
}
// -> the value kept under k for this profile, or null
export const cacheGet = (k, ms = IDB_MS) => within(dbGet(cacheKey(k)), ms, null);
async function dbGet(key) {
  if (cmem.has(key)) return cmem.get(key);
  const db = await cacheDb(); if (!db) return null;
  const v = await new Promise(res => { try { const q = db.transaction('kv').objectStore('kv').get(key); q.onsuccess = () => res(q.result ?? null); q.onerror = () => res(null); } catch (e) { res(null); } });
  if (!cmem.has(key)) cmem.set(key, v);
  return cmem.get(key);
}
// -> true when kept. On a failed write the memory copy stays as it was.
export const cachePut = (k, v, ms = IDB_MS) => within(dbPut(cacheKey(k), v), ms, false);
async function dbPut(key, v) {
  const db = await cacheDb();
  if (!db) { cmem.set(key, v); return true; }
  const ok = await new Promise(res => { try { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, key); tx.oncomplete = () => res(true); tx.onerror = tx.onabort = () => res(false); } catch (e) { res(false); } });
  if (ok) cmem.set(key, v);
  return ok;
}
// the journal is read past the memory copy (another tab writes it too), and changed in one transaction: change(values) -> [[key, value]] to write
async function dbRead(keys) {
  const db = await cacheDb();
  if (!db) return keys.map(k => structuredClone(cmem.get(k) ?? null));
  const store = db.transaction('kv').objectStore('kv');
  const got = await Promise.all(keys.map(k => new Promise((res, rej) => { const q = store.get(k); q.onsuccess = () => res(q.result ?? null); q.onerror = () => rej(q.error); })));
  idbWorks = true;
  return got;
}
async function dbUpdate(keys, change) {
  const db = await cacheDb();
  if (!db) { for (const [k, v] of change(keys.map(k => structuredClone(cmem.get(k) ?? null)))) cmem.set(k, structuredClone(v)); return true; }
  return new Promise(res => {
    try {
      const tx = db.transaction('kv', 'readwrite'), store = tx.objectStore('kv'), got = [];
      let left = keys.length;
      tx.oncomplete = () => { idbWorks = true; res(true); }; tx.onerror = tx.onabort = () => { idbWorks = false; res(false); };
      keys.forEach((k, i) => { const q = store.get(k); q.onsuccess = () => { got[i] = q.result ?? null; if (!--left) for (const [key, v] of change(got)) store.put(v, key); }; });
    } catch (e) { res(false); }
  });
}

// Delete what this device kept for this profile (the cache above, and the derived-data cache 'ct-derived' of js/dcache.js: positions of his games).
// Best effort, never throws. The settings (prefs1) and the language stay: they hold nothing about his games.
export async function eraseLocal() {
  const prefix = `${currentProfile() || 'app'}:`;
  for (const k of [...cmem.keys()]) if (k.startsWith(prefix)) cmem.delete(k);
  keptKeys(`ctJ:${prefix}`).forEach(drop); keptKeys(`ctJbad:${prefix}`).forEach(drop);
  // (a database that answers late still gets the delete)
  const gone = cacheDb().then(db => db && new Promise(res => { try { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').delete(IDBKeyRange.bound(prefix, prefix + '￿')); tx.oncomplete = tx.onerror = tx.onabort = () => res(); } catch (e) { res(); } }));
  await within(gone.catch(() => {}), IDB_MS);
  try { if (typeof indexedDB !== 'undefined') await new Promise(res => { const r = indexedDB.deleteDatabase('ct-derived'); r.onsuccess = r.onerror = r.onblocked = () => res(); setTimeout(res, 1500); }); } catch (e) { /* none */ }
}
