// The scheduled cloud analysis of new games (docs/cloud-analysis.md; .github/workflows/analyze.yml runs it every 30 minutes).
// For every profile of the app's users that brings in Chess.com games: fetch this month's games (last month's too in a month's first 3 days),
// find the ones the profile has not got (js/sync.js pickNew: by id, or the same game under another id), and the games still queued
// (pending: true), analyse them as the app does (tools/cloud/game.mjs) and write them as finished game documents, the format and ids the app
// writes (js/store.js: users/<uid>/data/app | p-<profile> / games / <id>). So when the app opens they are there, analysed.
//
//   FIREBASE_SA                 the service account key (JSON) of the Firebase project, from a GitHub secret. Not set: "skipping", exit 0.
//   FIRESTORE_EMULATOR_HOST     host:port of the Firestore emulator (tests): used instead of the key, which is then never read.
//   CT_STOCKFISH                the native Stockfish (default /opt/homebrew/bin/stockfish; the workflow: /usr/games/stockfish)
//   CT_CLOUD_MAX_GAMES (150)    games analysed per run          CT_CLOUD_MAX_MIN (17)   no new game is started after this many minutes
//   CT_CLOUD_RETRY_MS (6 h)     how long a game that failed 3 times waits before it is tried again (after 6 failures it is never tried again)
//   CT_CLOUD_PARALLEL (3)       games analysed at once          CT_CLOUD_NODES / CT_CLOUD_DEEP_NODES (100000 / 2000000)  the app's budgets
//   CT_CLOUD_SEARCH_MS (2 min)  the most one search may take: then the engine is stopped and the game counts as failed
//   CT_CLOUD_CC_BASE, CT_CLOUD_NOW, CT_CLOUD_BACKOFF_MS, CT_CLOUD_PAUSE_MS   tests: a local Chess.com, a fixed date, the 429 wait, the pause between requests
// Logs are public: they say counts, never a uid, an email, a username, a game id or the key. Errors go through redact().
import { fileURLToPath } from 'node:url';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { monthUrls, pickNew, pickFresh, keyIndex, findSame, deepAuto, playable } from '../../js/sync.js';
import { parseGame } from '../seedlib.mjs';
import { haveNative } from '../sfnode.mjs';
import { makeEngines, finishedGame, toDoc, unpack } from './game.mjs';
import { fetchMonth, redact, secrets, sleep, wanted, attempt, writeFinished } from './lib.mjs';

/* ---- the app's users and profiles ---- */
// -> [{ uid, id: 'app' | 'p-<profile>', base: the profile's document }]: users/<uid>/data/app and p-<id> (not `profiles`, the list of names)
export async function listProfiles(db) {
  const out = [];
  for (const u of await db.collection('users').listDocuments()) {
    secrets.add(u.id);
    for (const d of await u.collection('data').listDocuments()) if (d.id === 'app' || /^p-[^~]*$/.test(d.id)) out.push({ uid: u.id, id: d.id, base: d });
  }
  return out;
}
/* ---- what a profile has ---- */
const SLIM = ['id', 'end', 'opp', 'san', 'pending', 'coach', 'v', '__json'];
// a damaged document (unreadable text) is passed over, and counts as stored: it is never written over
const readable = d => { try { const u = unpack(d); return u && typeof u === 'object' ? u : null; } catch (e) { return null; } };
const isPending = d => !!(readable(d) || {}).pending;
const slim = docs => docs.map(s => readable(s.data())).filter(Boolean);
// every pending game of the profile (whole: its analysis goes on from where it ends)
export const pendingGames = async base => slim((await base.collection('games').where('pending', '==', true).get()).docs).filter(d => d.pending);
// the finished games stored since `since` (seconds), slim: what the matching of the same game under another id needs
export const finishedSince = async (base, since) => slim((await base.collection('games').where('end', '>=', since).select(...SLIM).get()).docs).filter(d => !d.pending);
// What the cloud has seen of a profile, so a quiet run costs two reads and not a whole month of documents: users/<uid>/data/cloud-<profile>
// { ids: this month's games that are finished in the profile, fails: { <game id>: { n: failures so far, at: when the last one was } } }.
// Only this job reads or writes it (the app lists no `data` documents but its own; it deletes it with the profile, js/store.js eraseProfile).
export async function seenOf(base, id) {
  const ref = base.parent.doc('cloud-' + id), s = await ref.get(), d = s.exists ? s.data() : {};
  const fails = {};
  if (d.fails && typeof d.fails === 'object') for (const [k, f] of Object.entries(d.fails)) if (f && f.n > 0) fails[k] = { n: +f.n, at: +f.at || 0 };
  return { ref, ids: new Set(Array.isArray(d.ids) ? d.ids.map(String) : []), fails, dirty: false };
}
// keep only the failure counts of games still around (the month's, or still queued in the profile): the rest are history
export const saveSeen = (st, monthIds) => {
  const ids = [...st.ids].filter(i => monthIds.has(i)), fails = {};
  for (const [k, f] of Object.entries(st.fails)) if (monthIds.has(k) || (st.queuedIds && st.queuedIds.has(k))) fails[k] = f;
  return st.ref.set({ v: 1, ids, fails, at: Date.now() });
};

/* ---- one run ---- */
// The database: the emulator when FIRESTORE_EMULATOR_HOST is set (the key is then never read), else the project of the service account key.
export function openDb(env = process.env) {
  const name = 'cloud-' + Date.now() + '-' + Math.random().toString(36).slice(2);
  if (env.FIRESTORE_EMULATOR_HOST) return getFirestore(initializeApp({ projectId: env.GCLOUD_PROJECT || 'demo-chess-trainer' }, name));
  let key; try { key = JSON.parse(env.FIREBASE_SA); } catch (e) { throw new Error('FIREBASE_SA is not valid JSON'); }
  return getFirestore(initializeApp({ credential: cert(key) }, name));
}
export async function run(env = process.env, log = console.log) {
  const emu = !!env.FIRESTORE_EMULATOR_HOST;
  if (!emu && !(env.FIREBASE_SA || '').trim()) { log('FIREBASE_SA not set: skipping'); return { skipped: true, failed: 0 }; }
  const db = openDb(env);
  const num = (k, d) => (+env[k] > 0 ? +env[k] : d);
  const cap = num('CT_CLOUD_MAX_GAMES', 150), deadline = Date.now() + num('CT_CLOUD_MAX_MIN', 17) * 60000, par = num('CT_CLOUD_PARALLEL', 3);
  const nodes = num('CT_CLOUD_NODES', 100000), deepNodes = num('CT_CLOUD_DEEP_NODES', 2000000);
  const base = (env.CT_CLOUD_CC_BASE || 'https://api.chess.com').replace(/\/$/, ''), backoff = num('CT_CLOUD_BACKOFF_MS', 5000), pause = env.CT_CLOUD_PAUSE_MS != null ? +env.CT_CLOUD_PAUSE_MS : 400, retryWait = num('CT_CLOUD_RETRY_MS', 6 * 3600e3);
  const now = env.CT_CLOUD_NOW ? new Date(env.CT_CLOUD_NOW) : new Date();
  const searchMs = num('CT_CLOUD_SEARCH_MS', 120000);
  const t0 = Date.now(), stat = { profiles: 0, chesscom: 0, fetched: 0, fresh: 0, queued: 0, analysed: 0, written: 0, doneElsewhere: 0, deleted: 0, failed: 0, waiting: 0, gaveUp: 0, profileErrors: 0 };

  // 1. what each profile is missing
  const jobs = [], months = new Map(), states = [];
  const urls = u => monthUrls(u, now).map(x => x.replace('https://api.chess.com', base));
  const since = Math.floor((now.getDate() <= 3 ? Date.UTC(now.getFullYear(), now.getMonth() - 1, 1) : Date.UTC(now.getFullYear(), now.getMonth(), 1)) / 1000) - 2 * 86400;
  const profiles = await listProfiles(db);
  let first = true;
  for (const P of profiles) {
    stat.profiles++;
    if (!first && pause) await sleep(pause); // (a pause between profiles too: one profile's reads of Firestore and Chess.com do not run into the next one's)
    first = false;
    try {
      const m = await P.base.get(), w = wanted(m.exists ? unpack(m.data()) : null);
      if (!w) continue;
      secrets.add(w.user); stat.chesscom++;
      let text = months.get(w.user);
      if (text == null) { text = ''; for (const u of urls(w.user)) { text += (await fetchMonth(u, { backoff })) + '\n\n'; if (pause) await sleep(pause); } months.set(w.user, text); }
      const seedIds = new Set(w.seed.map(g => g.id)), seedIdx = keyIndex(w.seed);
      const covered = g => seedIds.has(g.id) || !!(g.san && findSame(seedIdx, g)); // (a game the seed has: the app takes it over when the seed loads, js/app.js loadSeed)
      const month = pickNew(text, b => parseGame(b, w.user, w.mode), [], []), monthIds = new Set(month.fresh.map(g => g.id));
      stat.fetched += month.read;
      const seen = await seenOf(P.base, P.id); seen.monthIds = monthIds; states.push(seen);
      const queued = await pendingGames(P.base); seen.queuedIds = new Set(queued.map(g => String(g.id)));
      // (a game against the coach or a bot, js/otb.js makeCoachGame, is analysed on the device only)
      const queue = queued.filter(g => !g.coach && !covered(g) && Array.isArray(g.san) && Array.isArray(g.uci) && g.color && playable(g));
      let fresh = [], done = [];
      const unseen = month.fresh.filter(g => !seen.ids.has(g.id));
      if (unseen.length) {
        done = await finishedSince(P.base, since);
        const r = pickFresh(unseen, [...done, ...w.seed], queued);
        // a game stored since (by the app, or a phone) that the window missed: a document read by id settles it
        const refs = r.fresh.map(g => P.base.collection('games').doc(String(g.id)));
        const there = refs.length ? await db.getAll(...refs) : [];
        fresh = r.fresh.filter((g, i) => !(there[i].exists && !isPending(there[i].data())) && !covered(g));
        const fid = new Set(fresh.map(g => g.id)), qid = new Set(queued.map(g => g.id));
        for (const g of unseen) if (!fid.has(g.id) && !qid.has(g.id)) { seen.ids.add(g.id); seen.dirty = true; } // finished already (or the seed's): not looked up again
      }
      const all = [...fresh.map(g => ({ ...g, ev: [] })), ...queue].filter(g => { // (not a game that keeps failing: see attempt())
        const a = attempt(seen.fails, String(g.id), Date.now(), retryWait);
        if (a === 'wait') stat.waiting++; else if (a === 'gone') stat.gaveUp++;
        return a === 'try';
      });
      stat.fresh += fresh.length; stat.queued += queue.length;
      const known = [...done, ...w.seed];
      for (const g of all) jobs.push({ P, g, seen, deep: !!g.otb || deepAuto(g, known, all, 30) });
    } catch (e) { stat.profileErrors++; log('a profile could not be read: ' + redact(e)); }
  }
  jobs.sort((a, b) => b.g.end - a.g.end); // newest first, as the app queues them
  const todo = jobs.slice(0, cap);
  log(`profiles ${stat.profiles}, with Chess.com ${stat.chesscom}; games read ${stat.fetched}; new ${stat.fresh}, queued ${stat.queued}; analysing ${todo.length} (cap ${cap})`);

  // 2. analyse and write
  if (todo.length) {
    if (!haveNative()) throw new Error('native Stockfish not found (CT_STOCKFISH)');
    let next = 0;
    const worker = async () => {
      let E = null;
      try {
        while (next < todo.length && Date.now() < deadline) {
          const job = todo[next++];
          try {
            E ||= await makeEngines({ limit: searchMs });
            const g = await finishedGame(job.g, E, { deep: job.deep, nodes, deepNodes });
            stat.analysed++;
            const ref = job.P.base.collection('games').doc(String(g.id)), doc = toDoc(g);
            // never over a finished game (the app or a phone may have finished it meanwhile): read and written in one transaction
            const res = await writeFinished(db, ref, doc, { queued: job.seen.queuedIds.has(String(g.id)), isPending });
            if (res === 'written') stat.written++; else if (res === 'gone') stat.deleted++; else stat.doneElsewhere++;
            if (res !== 'gone') job.seen.ids.add(String(g.id)); // (finished, by this job or by the app first)
            delete job.seen.fails[String(g.id)]; job.seen.dirty = true;
          } catch (e) {
            stat.failed++; log('a game failed: ' + redact(e));
            if (E) { // (the game's own failure, not the engines that could not start: that one is the run's, not the game's)
              const k = String(job.g.id), f = job.seen.fails[k]; job.seen.fails[k] = { n: (f ? f.n : 0) + 1, at: Date.now() }; job.seen.dirty = true;
              E.quit(); E = null; // (new engines for the next game: a stuck one must not fail them all)
            }
          }
        }
      } finally { if (E) E.quit(); }
    };
    await Promise.all(Array.from({ length: Math.min(par, todo.length) }, worker));
    const left = todo.length - Math.min(next, todo.length);
    if (left) log(`time is up: ${left} games wait for the next run`);
  }
  for (const st of states) if (st.dirty) try { await saveSeen(st, st.monthIds); } catch (e) { log('what was seen could not be kept: ' + redact(e)); } // (a run that cannot keep it only looks again)
  log(`written ${stat.written}, finished elsewhere ${stat.doneElsewhere}, deleted meanwhile ${stat.deleted}, failed ${stat.failed}, waiting after failures ${stat.waiting}, given up ${stat.gaveUp}, profile errors ${stat.profileErrors}; ${((Date.now() - t0) / 60000).toFixed(1)} min`);
  return stat;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    const s = await run();
    // a red run when it could do nothing (every game failed, or no profile could be read): one slow Chess.com or one bad game is only a count
    process.exit((s.failed && !s.written) || (s.profileErrors && s.profileErrors === s.profiles) ? 1 : 0);
  } catch (e) { console.error('analysis stopped: ' + redact(e)); process.exit(1); }
}
