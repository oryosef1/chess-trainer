// Saved progress in Firestore (private to the signed-in Google account), with an in-memory fallback.
// Layout: users/<uid>/data/app (meta doc) with subcollections games, reviews, deck (the deck also holds one 'cards-<tree>' document per opening tree).
//
// Safety rules:
// - Nothing is written until a load has fully succeeded (`ready`). If loading fails, the app
//   must not save, or fresh defaults would overwrite the real progress.
// - One write at a time per document, always with the newest body; a failed write is kept and
//   retried (with backoff, and when the page comes back online or into view).
export const SCHEMA = 1;
let db = null, base = null, cloudDoc = null, mem = null, mode = 'loading', ready = false, profDoc = null;

// Profiles: several people on one Claude account (for example on a shared phone). The first profile
// keeps the original document 'app'; each other one has its own document 'p-<id>' with the same layout.
// The chosen profile is remembered per device.
export const currentProfile = () => { try { return localStorage.getItem('profile1') || ''; } catch (e) { return ''; } };
export function switchProfile(id) { try { localStorage.setItem('profile1', id); } catch (e) { /* no storage */ } }
import * as fb from './fb.js';
import { PAGE_START, nextPageSize } from './pagesize.js';
import { equalDoc, mergeCards, same } from './merge.js';
import { mergeOwn, isOwnDoc } from './own.js';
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
      profDoc = db.doc(root + 'profiles');
      cloudDoc = db.doc(root + 'cloud-' + (pid ? 'p-' + pid : 'app')); // (what the cloud job keeps beside this profile)
      mode = 'db'; return mode;
    }
  } catch (e) { /* fall through */ }
  mem = { meta: null, games: {}, reviews: {}, deck: {} }; mode = 'memory'; ready = true;
  return mode;
}
export const storageMode = () => mode;
// one stored document, read now (null when there is none): to see whether another device already finished a game
export async function getDoc(coll, id) {
  if (mode !== 'db') return peek(coll, id);
  const s = await withTimeout(base.collection(coll).doc(id).get(), 15000, 'Reading ' + id);
  return s.exists ? adopt(s.data()) : null;
}
// Many stored documents of one collection, read together in queries of 30 ids (`in`). -> { found: Map id -> doc, complete }. It never throws and
// never waits long: at the first query that fails or takes more than 15 s it stops (complete: false, found has what came before), so a big first
// import is not held up by a slow link and the caller goes on as if the rest were not stored.
export const MANY = 30;
export async function getMany(coll, ids) {
  const found = new Map(), want = [...new Set(ids.map(String))];
  if (mode !== 'db') { for (const id of want) { const d = peek(coll, id); if (d) found.set(id, d); } return { found, complete: true }; }
  for (let i = 0; i < want.length; i += MANY) {
    try {
      const snap = await withTimeout(base.collection(coll).where('__name__', 'in', want.slice(i, i + MANY)).get(), 15000, 'Reading games');
      for (const d of snap.docs) found.set(String(d.id), adopt(d.data()));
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
async function unpackAll(snaps) {
  const out = []; let t0 = performance.now();
  for (const s of snaps) {
    if (performance.now() - t0 >= SLICE_MS) { await turn(); t0 = performance.now(); }
    out.push(adopt(s.data()));
  }
  return out;
}
const withTimeout = (p, ms, what) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej({ code: 'timeout', message: `${what} took too long` }), ms))]);
// Read a whole collection in pages by the `id` field every document carries. A page of 1000 games is a 15 MB answer that a slow link cannot finish
// inside any timeout (and every try would start it again), a page of 40 costs a round trip, and every page makes the SDK go through its whole local copy
// of the collection (a second of a frozen screen on a phone, 2026-12-24): the size starts at 40, then grows to what the link brings in about 10 s
// and halves after a timeout (js/pagesize.js). A page that fails or times out is tried again (PAGE_TRIES); onProgress(name, docs so far) says how far it is.
export const PAGE_TRIES = 3, PAGE_MS = 45000;
async function readColl(name, onProgress) {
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
    const docs = await unpackAll(snap.docs);
    out.push(...docs);
    if (onProgress) try { onProgress(name, out.length); } catch (e) { /* only a display */ }
    if (docs.length < got) break;
    last = docs[docs.length - 1].id;
    if (last === undefined) break;
  }
  return out;
}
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
  putRec({ r: FULL_REC, at: Date.now(), n: { games: games.length, reviews: reviews.length, deck: deck.length }, del: {}, ...(p && p !== mark ? { part: p } : {}) });
  return { meta, games, reviews, deck };
}
// The settings alone, from the server: { meta (null: none saved), own, mark, was }. Reading them also puts them in this device's copy, beside games and
// cards that may be older: so the copy is marked `part` before the read (each read its own mark, two tabs share one copy), until a full read, or until
// the device turns out to have what the server has (unmark). A marked copy is never taken for the server's, however the app is closed in between.
// own: this device's own write of them is still on its way, and the answer is that write laid over the server's: it says nothing about other devices.
async function readMeta() {
  const was = (fullRec() || {}).part, mark = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  setPart(mark);
  const m = await withTimeout(base.get(), 30000, 'Loading your progress');
  if (m.metadata && m.metadata.fromCache) throw { code: 'unavailable', message: 'only an old copy of your progress was available' };
  if (live && !(m.metadata && m.metadata.pending)) live.at = Date.now(); // (the server's word, to be merged: the writes held for it need not ask again)
  return { meta: m.exists ? adopt(m.data()) : null, own: !!(m.metadata && m.metadata.pending), mark, was };
}
const setPart = v => { const r = fullRec(); if (!r) return; if (v) r.part = v; else delete r.part; putRec(r); };
const unmark = a => { if ((fullRec() || {}).part === a.mark) setPart(a.was); };
// Does this device hold every card the server has, as late or later? `mine`: Map tree -> its cards. One small document per opening, read by its name
// (no look through the copy). The settings alone do not prove it: two devices can write them over each other's stamp, and a card map is written
// whole, so one stale map would take the other device's reviews with it.
async function holdsCards(mine) {
  const all = await Promise.all([...mine].map(async ([k, cards]) => {
    const s = await withTimeout(base.collection('deck').doc(cardsDocId(k)).get(), 30000, 'Loading your cards');
    if (s.metadata && (s.metadata.fromCache || s.metadata.pending)) return false;
    if (!s.exists) return true;
    const o = cards || {}; return same(mergeCards(o, unpackCards(adopt(s.data())).cards || {}), o);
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
const FULL_REC = 2; // (a record an older version wrote may stand beside settings newer than its games and cards: `part` was not kept then)
const recent = r => !!r && r.r === FULL_REC && !r.part && Date.now() - r.at >= 0 && Date.now() - r.at < FULL_MS;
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
    const rd = async n => unpackAll((await withTimeout(base.collection(n).getCached(), COPY_MAX_MS, 'Reading this device')).docs);
    const [games, reviews, deck] = await Promise.all([rd('games'), rd('reviews'), rd('deck')]);
    at('copy read');
    // Firestore's cache may have dropped documents (its size limit, a cleared store): the copy must hold as many as the full read found, less what this
    // device deleted since. Fewer: it is no copy (the start waits for the server as a new device does).
    const r = fullRec(), got = { games: games.length, reviews: reviews.length, deck: deck.length };
    for (const k of ['games', 'reviews', 'deck']) if (!r || got[k] < ((r.n || {})[k] || 0) - ((r.del || {})[k] || 0)) return null;
    return { meta, games, reviews, deck };
  } catch (e) { return null; }
}
// -> { meta, own } (own: with a write of this device that the server has not acknowledged)
const keptMeta = async () => { try { const m = await withTimeout(base.getCached(), COPY_MS, 'Reading this device'); return m.exists ? { meta: adopt(m.data()), own: !!(m.metadata && m.metadata.pending) } : null; } catch (e) { return null; } };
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
  const server = (async () => {
    const usable = recent(fullRec());
    at('settings');
    const own = m => usable && !!known && !m.own && equalDoc(m.meta || {}, known);
    let a = await readMeta(), equal = own(a), local = await soon;
    // a slow copy: waited for, then the settings are asked for again (one document), since another device may have saved while it was being read
    // (also when the copy turns out to be none: the read that follows goes by these. A mark another tab set meanwhile stays: only our own is passed over)
    if (equal && !local) { local = await copy; const b = await readMeta(); a = { ...b, was: b.was === a.mark ? a.was : b.was }; equal = own(a); }
    // (what the app has meanwhile changed in these cards is later still, and held until this is known)
    if (local && equal && await holdsCards(everyTree(trees(), copyCards(local)))) { unmark(a); return null; }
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
const pendingCount = () => [...queue.entries()].filter(([k, q]) => (q.body || q.running) && !(holding && heldKey(k))).length;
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
// Each page (tab, session) keeps its own layer of that record, `{ n, base, docs, sent }`, and changes the record only inside one database transaction:
// a database that answers late, or a second tab, never writes over another page's changes. A layer goes away when the page's own writes are
// acknowledged, or when a later start has merged it and written the result (journalTaken), in the same transaction that keeps that result.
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
const jKeys = () => { const u = user ? user.uid : ''; return [cacheKey('journal2:' + u), cacheKey('journal:' + u)]; };
function persistSoon() { clearTimeout(jTimer); jTimer = setTimeout(persistNow, 300); }
let claims = [], claimed = false; // the layers journalLoad gave to the app; claimed: the app has merged them (journalTaken)
const remember = (n, raw) => { hist = [...hist.filter(h => h.sent).slice(-4), { n, raw, sent: false }]; know(unpackDoc(raw)); };
let written = Promise.resolve();
function persistNow() {
  clearTimeout(jTimer); jTimer = null;
  const [key, oldKey] = jKeys();
  return (written = dbUpdate([key, oldKey], ([kept, old]) => {
    const rec = kept || { layers: {}, took: {} }, out = [];
    // the layers this start merged: what it wrote from them is in this page's layer now, in this same transaction
    if (claimed) {
      for (const c of claims) {
        if (c.old !== undefined) { if (JSON.stringify(old) === c.old) out.push([oldKey, null]); continue; } // (an older version's tab wrote it since: it stays)
        const l = rec.layers[c.sid]; if (!l) continue;
        l.docs = l.docs.filter(d => d.n > c.n); // (that page is still open and wrote again meanwhile)
        if (l.docs.length) { l.base = c.base || l.base; l.sent = (l.sent || []).filter(x => x.n > c.n); } else delete rec.layers[c.sid];
        rec.took[c.sid] = { n: c.n, base: c.base };
      }
      claims = []; claimed = false;
    }
    // another page merged and wrote what this one had kept: those changes are its now, and this page's next ones are measured from there
    const took = rec.took[SESSION];
    if (took) {
      for (const [k, d] of journal) if (d.n <= took.n) journal.delete(k);
      if (took.base && !(((journalBase || {}).acks || {})[SESSION] > took.n)) journalBase = took.base;
      delete rec.took[SESSION];
    }
    const docs = [...journal.values()];
    if (docs.length) rec.layers[SESSION] = { n: Math.max(...docs.map(d => d.n)), base: journalBase, docs, sent: hist.filter(h => h.sent).map(h => ({ n: h.n, body: unpackDoc(h.raw) })) };
    else delete rec.layers[SESSION];
    rec.took = Object.fromEntries(Object.entries(rec.took).sort((a, b) => b[1].n - a[1].n).slice(0, 20));
    out.push([key, Object.keys(rec.layers).length || Object.keys(rec.took).length ? rec : null]);
    return out;
  }).catch(() => false));
}
// the journal is on the device (or the database did not answer in time): for a reload the app makes itself
export const journalFlush = (ms = IDB_MS) => within(jTimer ? persistNow() : written, ms, false);
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && jTimer) persistNow(); });
// what other pages of this device kept, as layers [{ base, docs, sent }], oldest first (null when none, and when the database has not answered within
// `ms`: the layers then stay on the device and a later start merges them). They stay until journalTaken says the app has merged and written them.
export async function journalLoad(ms = IDB_MS) {
  const got = await within(dbRead(jKeys()).catch(() => null), ms, null);
  if (!got) return null;
  const [rec, old] = got, found = [];
  claims = []; claimed = false;
  if (old) {
    for (const l of [...(old.older || []), old]) if (l.docs && l.docs.length) found.push({ base: l.base, docs: l.docs });
    claims.push({ old: JSON.stringify(old) });
  }
  for (const [sid, l] of Object.entries((rec && rec.layers) || {}).sort((a, b) => a[1].n - b[1].n)) {
    if (sid === SESSION || !l.docs || !l.docs.length) continue;
    found.push({ base: l.base, docs: l.docs, sent: l.sent || [] });
    const m = l.docs.find(d => d.key === 'meta' && !d.body.__delete);
    claims.push({ sid, n: l.n, base: m ? unpackDoc(m.body) : null });
  }
  return found.length ? found : null;
}
// called by the app right after it has merged the layers and written the result (the same turn)
export function journalTaken() { if (claims.length) { claimed = true; persistSoon(); } }
async function pump(key) {
  const q = queue.get(key);
  if (!q || q.running || !q.body) return;
  if (holding && heldKey(key)) return;
  q.running = true; clearTimeout(q.timer);
  let body = q.body; q.body = null; emit();
  if (key === 'meta' && !body.__delete && live && idbWorks && Date.now() - live.at > LOOK_AFTER) {
    await look(q.ref);
    if (q.body) { body = q.body; q.body = null; } // (what was heard is merged and saved: that goes in this one's place)
    if (holding) { q.body = body; q.running = false; return; } // (a merge began meanwhile: it releases this)
  }
  if (key === 'meta') for (const h of hist) if (h.raw === body) h.sent = true;
  try {
    if (body.__delete) await q.ref.delete(); else await q.ref.set(body);
    q.tries = 0; q.err = null; lastError = null;
    const j = journal.get(key); if (j && j.body === body) { journal.delete(key); persistSoon(); }
    if (key === 'meta' && !body.__delete) {
      const sent = unpackDoc(body), n = (sent.acks || {})[SESSION] || 0;
      if (!(((journalBase || {}).acks || {})[SESSION] > n)) journalBase = sent; // (only forward)
      hist = hist.filter(h => h.n > n); persistSoon();
    }
  } catch (e) {
    lastError = q.err = e;
    if (!q.body) q.body = body; // keep it, unless a newer body already replaced it
    q.tries++;
    if (!fatal(e)) q.timer = setTimeout(() => pump(key), Math.min(60000, 2000 * 2 ** q.tries));
  }
  q.running = false;
  if (q.body && q.tries === 0) pump(key);
  if (!q.body && !q.running) queue.delete(key);
  emit();
}
function enqueue(key, ref, body, jr, n) {
  if (jr && heldKey(key)) { journal.set(key, { key, coll: jr[0], id: jr[1], body, sid: SESSION, n }); persistSoon(); }
  let q = queue.get(key);
  if (!q) queue.set(key, q = { ref, body: null, running: false, tries: 0, timer: null });
  // The SDK keeps a write it was handed (its persistent cache outlives the page), not one still waiting here behind another; offline that other one
  // does not return until the network does. Settings and deck writes are in the journal above; a newer game or review is handed over at once too,
  // so closing the app offline does not lose it (it is written again in turn). The settings and deck writes as well, while the journal's database has
  // not answered (late or broken): only the SDK can keep them then.
  if (q.running && (!heldKey(key) || (!idbWorks && !holding))) {
    if (key === 'meta') for (const h of hist) if (h.raw === body) h.sent = true;
    (body.__delete ? ref.delete() : ref.set(body)).catch(() => {});
  }
  q.ref = ref; q.body = body;
  pump(key);
  return Promise.resolve();
}
export function retryAll() { for (const [k, q] of queue) if (q.body && !q.running) { q.tries = 0; pump(k); } }
if (typeof window !== 'undefined') {
  window.addEventListener('online', retryAll);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') retryAll(); });
}
// called at every write of a deck document to the database: the app stamps the settings, so that reading them alone tells another device that the
// deck changed
const STAMPED = ['deck', 'reviews']; // (a review holds what he stepped through: written whole too)
let deckSaved = () => {};
export const onDeckSave = f => { deckSaved = f; };
// (`meta` is the app's own object: it gets this write's number in `acks`, so that later merges carry it)
export function saveMeta(meta) {
  if (!ready) return Promise.resolve();
  if (mode !== 'db') { mem.meta = JSON.parse(JSON.stringify({ ...meta, v: SCHEMA })); return Promise.resolve(); }
  const n = writeNo();
  metaN = n;
  meta.acks = pruneAcks({ ...meta.acks, [SESSION]: n });
  if (meta.dels || Object.keys(dels).length) meta.dels = Object.fromEntries(latest({ ...meta.dels, ...dels }, DELS_KEPT));
  const raw = pack(JSON.parse(JSON.stringify({ ...meta, v: SCHEMA })));
  remember(n, raw);
  return enqueue('meta', base, raw, [null, 'meta'], n);
}
// ---- the settings are listened to ----
// They are written whole, so a page that has not seen what another device saved would replace it with its next save. An open page therefore listens
// to them (app.js listen): a version this page has neither written nor merged goes to the app, which merges it three ways against the newest
// version both grew from, so the next save carries both. That version is found by `acks`: the newest one here whose writes the heard one all holds.
// A write of the settings by a page that has heard nothing for LOOK_AFTER (just woken, a poor link) asks the server first, one read. A link that
// gives no answer within LOOK_MS does not hold the write back: offline writing, the journal and held writes are as without all this. Without the
// device's database (idbWorks) it does not ask: there the SDK's queue is all that keeps a write, so it is handed over at once, as ever.
export const LOOK_AFTER = 60000, LOOK_MS = 4000;
const KNOWN = 24;
let known = []; // settings versions this page has had (read, merged or written), oldest first; the first one stays
let live = null; // { heard(theirs, base, info), off, at (the server's word last came), skipped }
let metaN = 0; // the number (acks) of this page's latest settings write
let shut = false; // unlisten: an erase or a restore is under way, and the page loads again after it
function know(doc) { known.push(doc); if (known.length > KNOWN) known.splice(1, 1); }
const acksOf = d => (d && d.acks) || {};
// does a version with the proofs `t` hold every write that one with the proofs `v` holds? (a full list has dropped its oldest)
const covers = (t, v) => {
  const floor = Object.keys(t).length >= ACK_SESSIONS ? Math.min(...Object.values(t)) : 0;
  return Object.entries(v).every(([s, n]) => (t[s] !== undefined ? t[s] >= n : s !== SESSION && n < floor));
};
// a version from the server (not from the device's copy, none of this page's writes still on their way)
function hear(data) {
  const t = unpackDoc(data), acks = acksOf(t);
  if (known.some(k => equalDoc(acksOf(k), acks) && equalDoc(k, t))) return; // (this page's own write coming back, or nothing new)
  if (holding || !ready) { live.skipped = true; return; } // (a merge is on its way and reads the server itself)
  let from = null;
  for (let i = known.length - 1; i >= 0 && !from; i--) if (covers(acks, acksOf(known[i]))) from = known[i];
  from = from || known[0] || null;
  const info = { behind: (acks[SESSION] || 0) < metaN }; // (it lacks a write of ours: written over, or not there yet. The merged settings are to be saved)
  journalBase = t; know(t); persistSoon();
  setPart('heard' + Date.now().toString(36)); // (the settings in this device's copy are now newer than its games and cards: the next start reads all)
  live.heard(JSON.parse(JSON.stringify(t)), from, info);
}
const fresh = s => !(s.metadata && (s.metadata.fromCache || s.metadata.pending));
function watchOn() {
  if (!live || live.off || !base.watch || (typeof document !== 'undefined' && document.visibilityState === 'hidden')) return;
  live.at = 0;
  live.off = base.watch(s => {
    if (!live) return;
    if (!fresh(s)) { if (s.metadata.fromCache) live.at = 0; return; }
    live.at = Date.now();
    if (s.exists) try { hear(s.data()); } catch (e) { console.error('heard', e); }
  }, () => { if (live) { live.off = null; live.at = 0; } }); // (the listener ended: each write looks first; asked again when the page is shown)
}
function watchOff() { if (live && live.off) { live.off(); live.off = null; } }
async function look(ref) {
  const s = await within(ref.get().catch(() => null), LOOK_MS, null);
  if (s && live && fresh(s)) { live.at = Date.now(); if (s.exists) try { hear(s.data()); } catch (e) { console.error('heard', e); } }
}
export function listen(heard) {
  if (shut || mode !== 'db' || !base || !base.watch || live) return;
  live = { heard, off: null, at: 0, skipped: false };
  watchOn();
}
export function unlisten() { shut = true; watchOff(); live = null; }
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') watchOff(); else watchOn(); });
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
      const theirs = cur ? unpackDoc(cur) : null;
      merged = mergeOwn(theirs, mine);
      return theirs && merged === theirs ? null : packDoc(JSON.parse(JSON.stringify({ ...merged, wt: mine.wt })));
    });
    try { await ref.get(); } catch (e) { /* the device's copy catches up at its next read */ } // (a transaction leaves the SDK's local copy as it was)
    if (quiet) return;
    if (r.wrote) deckSaved(); // (the stamp that came with the write may have reached another device before the document did)
    if (merged !== mine) ownMerged(id, merged);
  },
});
export function put(coll, id, body) {
  if (!ready) return Promise.resolve();
  const b = JSON.parse(JSON.stringify({ ...body, v: SCHEMA }));
  if (mode !== 'db') { mem[coll][id] = b; return Promise.resolve(); }
  removed.delete(coll + '/' + id);
  if (!b.pending) deferred.delete(coll + '/' + id); // (a checkpoint kept here is older than this)
  const n = writeNo(); if (coll === 'deck') b.wt = n;
  const ref = base.collection(coll).doc(id), p = enqueue(coll + '/' + id, isOwnDoc(b) ? ownRef(ref, id) : ref, packDoc(b), [coll, id], n);
  if (STAMPED.includes(coll)) deckSaved(); // (after the document: a stamp that came first would tell another device it has everything)
  return p;
}
// A game saved part way (pending: true) never replaces a finished copy: another device or the cloud job may have finished it (docs/cloud-analysis.md).
// Online it is read and written in one transaction. When that cannot be done (offline, slow) the checkpoint stays on this device only, in `deferred`
// (the newest per document), and goes to the database the same way, transaction and all, when the page is online again: so a finished document is
// never replaced by a checkpoint, however long this device was away. A deferred checkpoint is lost when the page closes (the game is queued again).
// -> { finished: the stored finished copy } (nothing written), { saved: true } or { deferred: true }
const isPend = d => !!(d && (d.__json ? JSON.parse(d.__json).pending : d.pending));
const deferred = new Map(), staleHooks = new Set();
let flushTimer = null, flushing = false;
export const deferredCount = () => deferred.size;
export function onFinishedElsewhere(f) { staleHooks.add(f); } // f(coll, id, doc): a deferred checkpoint found its document finished
async function transactPending(coll, id, body) {
  const r = await withTimeout(base.collection(coll).doc(id).transact(d => (d && !isPend(d) ? null : packDoc(body))), 15000, 'Saving ' + id);
  return r.wrote ? { saved: true } : { finished: adopt(r.data) };
}
async function flushDeferred() {
  if (flushing || !deferred.size || mode !== 'db') return;
  flushing = true; clearTimeout(flushTimer); flushTimer = null;
  try {
    for (const [key, body] of [...deferred]) {
      const [coll, id] = [key.slice(0, key.indexOf('/')), key.slice(key.indexOf('/') + 1)];
      let r; try { r = await transactPending(coll, id, body); } catch (e) { if (fatal(e)) deferred.delete(key); break; } // (still away: the rest wait too)
      if (deferred.get(key) === body) deferred.delete(key);
      if (r.finished) for (const f of staleHooks) { try { f(coll, id, r.finished); } catch (e) { /* a hook must not stop the flush */ } }
    }
  } finally { flushing = false; if (deferred.size) flushTimer = setTimeout(flushDeferred, 30000); }
}
if (typeof window !== 'undefined') {
  window.addEventListener('online', flushDeferred);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') flushDeferred(); });
}
export async function putPending(coll, id, body) {
  if (!ready) return { saved: false };
  const b = JSON.parse(JSON.stringify({ ...body, v: SCHEMA, pending: true }));
  if (mode !== 'db') { const d = mem[coll][id]; if (d && !isPend(d)) return { finished: JSON.parse(JSON.stringify(d)) }; mem[coll][id] = b; return { saved: true }; }
  const key = coll + '/' + id;
  try {
    const r = await transactPending(coll, id, b);
    deferred.delete(key);
    return r;
  } catch (e) {
    if (fatal(e)) throw e;
    deferred.set(key, b); if (!flushTimer) flushTimer = setTimeout(flushDeferred, 30000);
    return { deferred: true };
  }
}
// remove a document (queued like a write, so a later put of the same id still wins)
export function remove(coll, id) {
  if (!ready) return Promise.resolve();
  if (mode !== 'db') { delete mem[coll][id]; return Promise.resolve(); }
  deferred.delete(coll + '/' + id); removed.add(coll + '/' + id); noteDeleted(coll);
  const n = writeNo(); if (coll === 'deck') dels[id] = n;
  const p = enqueue(coll + '/' + id, base.collection(coll).doc(id), { __delete: true }, [coll, id], n);
  if (STAMPED.includes(coll)) deckSaved();
  return p;
}
// The move cards of one tree live in the deck collection as one document, id 'cards-<tree>', kind 'cards', the map packed as JSON text.
// The app splits them off the deck on load (splitCards), so they are never review items.
export const cardsDocId = key => 'cards-' + key;
export const packCards = (key, map) => ({ id: cardsDocId(key), kind: 'cards', tree: key, __json: JSON.stringify({ id: cardsDocId(key), kind: 'cards', tree: key, cards: map }) });
export const unpackCards = doc => (doc && doc.__json ? JSON.parse(doc.__json) : doc);
export function putCards(key, map) { return put('deck', cardsDocId(key), packCards(key, map)); }
// a list of deck documents -> { deck: the review items, cards: { treeKey: map } }
export function splitCards(docs) {
  const deck = [], cards = {};
  for (const d of docs) { if (d && d.kind === 'cards') { const u = unpackCards(d); cards[u.tree || String(u.id).slice(6)] = u.cards || {}; } else deck.push(d); }
  return { deck, cards };
}
// the card documents of a backup file: kind 'cards' deck documents, plus the top-level `cards` field of the first version ({ tree: map } or a list of { id: tree, cards })
function backupCardDocs(data) {
  const out = new Map();
  for (const d of Object.values(data.deck || {})) if (d && d.kind === 'cards') { const u = unpackCards(d); out.set(u.tree, packCards(u.tree, u.cards || {})); }
  const old = Array.isArray(data.cards) ? data.cards.map(d => { const u = unpackCards(d); return [u.id, u.cards || {}]; }) : Object.entries(data.cards || {});
  for (const [k, m] of old) if (!out.has(k)) out.set(k, packCards(k, m));
  return [...out.values()];
}
export const unsaved = () => pendingCount();
// the list of profiles on this account: [{ id, name }]; the first profile has id ''
export async function loadProfiles() {
  // null means "couldn't read it" (not "no profiles"), so nobody saves a short list over the real one
  if (mode === 'db' && profDoc) { try { const s = await withTimeout(profDoc.get(), 15000, 'Loading profiles'); if (s.metadata && s.metadata.fromCache) return null; if (s.exists) return JSON.parse(JSON.stringify(s.data().list || [])); } catch (e) { return null; } return []; }
  try { return JSON.parse(localStorage.getItem('profiles1') || '[]'); } catch (e) { return []; }
}
export async function saveProfiles(list) {
  const body = { list: JSON.parse(JSON.stringify(list)), v: SCHEMA };
  if (mode === 'db' && profDoc) return profDoc.set(body);
  try { localStorage.setItem('profiles1', JSON.stringify(list)); } catch (e) { /* no storage */ }
}

// Delete everything saved for this profile: every game, review and deck document (the opening cards too), then the profile's meta document.
// Pending writes are dropped first and nothing is saved after (ready = false), so a late write cannot bring a document back. The account's profile
// list and other profiles are not touched. -> how many documents went, per collection. Throws when a delete fails (the rest may be gone: run it again).
export async function eraseProfile(onStep) {
  const COLLS = ['games', 'reviews', 'deck'];
  ready = false; unlisten(); // (what is erased here is not heard as another device's)
  deferred.clear(); clearTimeout(flushTimer); flushTimer = null;
  for (const q of queue.values()) { q.body = null; clearTimeout(q.timer); }
  for (let i = 0; i < 100 && [...queue.values()].some(q => q.running); i++) await new Promise(r => setTimeout(r, 50));
  queue.clear(); journal.clear(); hist = []; dels = {}; claims = []; holding = false; clearTimeout(jTimer); jTimer = null; emit();
  written = dbUpdate(jKeys(), () => jKeys().map(k => [k, null])).catch(() => false);
  if (mode !== 'db') {
    const n = Object.fromEntries(COLLS.map(c => [c, Object.keys((mem && mem[c]) || {}).length])); n.meta = mem && mem.meta ? 1 : 0;
    mem = { meta: null, games: {}, reviews: {}, deck: {} };
    return n;
  }
  const n = { meta: 0 };
  for (const c of COLLS) {
    const ids = (await readColl(c)).map(d => d.id).filter(id => id !== undefined && id !== null);
    n[c] = ids.length;
    for (let i = 0; i < ids.length; i += 10) { await Promise.all(ids.slice(i, i + 10).map(id => base.collection(c).doc(String(id)).delete())); if (onStep) onStep(c, Math.min(ids.length, i + 10), ids.length); }
  }
  const m = await base.get(); if (m.exists) { await base.delete(); n.meta = 1; }
  // what the cloud job keeps beside the profile (tools/cloud/analyze.mjs seenOf): the month's game ids and its failure counts
  if (cloudDoc) { const c = await cloudDoc.get(); if (c.exists) { await cloudDoc.delete(); n.cloud = 1; } }
  return n;
}

// bring over a whole backup (from the Claude version): meta, then every game, review and deck item
// (the proofs of delivery belong to the writes of the account the backup was made from, not to these)
const unproven = d => { const { acks, dels: gone, wt, ...rest } = d; return rest; };
export async function importBackup(data, onStep) {
  if (mode !== 'db') throw new Error('Sign in first');
  unlisten(); // (the page reloads after: the restored settings are not merged with this page's)
  const root = base.path;
  const clean = o => packDoc(JSON.parse(JSON.stringify({ ...o, v: SCHEMA })));
  const games = (data.games || []).map(g => [g.id, clean(g)]);
  const reviews = Object.values(data.reviews || {}).map(r => [r.id, clean(r)]);
  const own = Object.values(data.deck || {}).filter(isOwnDoc).map(unpackDoc);
  const deck = [...Object.values(data.deck || {}).filter(d => d.kind !== 'cards' && !isOwnDoc(d)), ...backupCardDocs(data)].map(d => [d.id, clean(unproven(d))]);
  const total = games.length + reviews.length + deck.length + own.length; let done = 0;
  const step = n => { if (onStep) onStep(done + n, total); };
  // (opening changes made since the backup stay: merged entry by entry. First, so that a failure leaves nothing half done)
  for (const d of own) { await ownRef(base.collection('deck').doc(d.id), d.id, true).set(clean(unproven(d))); step(1); done++; }
  await fb.bulkSet(root + '/games', games, n => step(n)); done += games.length;
  await fb.bulkSet(root + '/reviews', reviews, n => step(n)); done += reviews.length;
  await fb.bulkSet(root + '/deck', deck, n => step(n)); done += deck.length;
  await base.set(clean({ ...unproven(data.meta || {}), movedIn: Date.now() }));
}
// dev only (localhost ?dev, memory mode): put a backup into the in-memory store, so a page can load it without Firestore
export function importBackupMemory(data) {
  if (mode === 'db') throw new Error('Memory mode only');
  const clean = o => JSON.parse(JSON.stringify({ ...o, v: SCHEMA }));
  const had = Object.values((mem && mem.deck) || {}).filter(isOwnDoc);
  mem = { meta: clean({ ...unproven(data.meta || {}), movedIn: Date.now() }), games: {}, reviews: {}, deck: {} };
  for (const g of data.games || []) mem.games[g.id] = clean(g);
  for (const r of Object.values(data.reviews || {})) mem.reviews[r.id] = clean(r);
  for (const d of Object.values(data.deck || {})) if (d.kind !== 'cards') mem.deck[d.id] = clean(unproven(isOwnDoc(d) ? unpackDoc(d) : d));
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
  // (a database that answers late still gets the delete)
  const gone = cacheDb().then(db => db && new Promise(res => { try { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').delete(IDBKeyRange.bound(prefix, prefix + '￿')); tx.oncomplete = tx.onerror = tx.onabort = () => res(); } catch (e) { res(); } }));
  await within(gone.catch(() => {}), IDB_MS);
  try { if (typeof indexedDB !== 'undefined') await new Promise(res => { const r = indexedDB.deleteDatabase('ct-derived'); r.onsuccess = r.onerror = r.onblocked = () => res(); setTimeout(res, 1500); }); } catch (e) { /* none */ }
}
