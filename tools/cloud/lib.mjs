// The parts of the cloud analysis that need no Firestore (tools/cloud/analyze.mjs uses them; tests/cloud-unit.test.mjs tests them).
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { sitesOf } from '../../js/sites.js';
import { migrate as legacyMigrate, seedUrl } from '../../js/legacy.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const UA = 'chess-trainer-cloud/1.0 (github.com/oryosef1/chess-trainer)';
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const NAME = /^[a-z0-9_-]{3,25}$/;

/* ---- logs: counts only ---- */
export const secrets = new Set();
// a message with every name this run learned (uids, usernames) and every document path made unreadable
export const redact = s => {
  let t = String(s && s.message || s).replace(/users\/[^/\s"'`]+/g, 'users/***').replace(/\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g, '***');
  for (const x of secrets) if (x) t = t.split(x).join('***');
  return t.split('\n')[0].slice(0, 300);
};

/* ---- Chess.com ---- */
// One month file (PGN text, '' when the player has no games that month). Plain User-Agent (never a browser's); a 429 or a server error waits
// (Retry-After, else 5 s, 15 s, 45 s: scaled by CT_CLOUD_BACKOFF_MS) and asks again, up to 4 tries in all (3 retries; a Chess.com that does not answer at all: 3 tries), then gives up on this profile.
export async function fetchMonth(url, { backoff = 5000, fetchFn = fetch } = {}) {
  for (let tries = 0; ; tries++) {
    let r;
    try { r = await fetchFn(url, { headers: { 'User-Agent': UA, Accept: 'application/x-chess-pgn, text/plain, */*' }, signal: AbortSignal.timeout(30000) }); }
    catch (e) { if (tries >= 2) throw new Error('Chess.com did not answer'); await sleep(backoff * 3 ** tries); continue; }
    if (r.ok) return r.text();
    if (r.status === 404) return '';
    if ((r.status === 429 || r.status >= 500) && tries < 3) {
      const ra = +r.headers.get('retry-after');
      await sleep(r.status === 429 && ra > 0 ? Math.min(ra * 1000, 120000) : backoff * 3 ** tries);
      continue;
    }
    throw new Error('Chess.com answered ' + r.status);
  }
}

/* ---- what a profile asks of the cloud ---- */
// What a profile asks of the cloud, from its saved settings as the app reads them (js/app.js metaEarly: a legacy profile's config is made on a
// copy). -> { user, mode, seed: the seed file's games ([] none) } or null (no Chess.com name, or Chess.com is not where its games come from)
export function wanted(meta) {
  if (!meta) return null;
  const m = JSON.parse(JSON.stringify(meta));
  legacyMigrate(m, m.ccUser);
  const user = String(m.ccUser || '').toLowerCase();
  if (!NAME.test(user) || !sitesOf(m).includes('chesscom')) return null;
  const file = seedUrl(m.seed); let seed = [];
  if (file && existsSync(ROOT + file)) { try { seed = JSON.parse(readFileSync(ROOT + file, 'utf8')); } catch (e) { seed = []; } }
  return { user, mode: m.games === 'blitz' ? 'blitz' : 'rapid', seed };
}

/* ---- writing a finished game ---- */
// One transaction: over a waiting (pending) copy or a new document, never over a finished one. A game taken from the queue whose document is gone
// by now was deleted while it was analysed, and stays deleted; a new site game has no document yet. -> 'written' | 'there' | 'gone'
export const writeFinished = (db, ref, doc, { queued, isPending }) => db.runTransaction(async tx => {
  const s = await tx.get(ref);
  if (s.exists && !isPending(s.data())) return 'there';
  if (queued && !s.exists) return 'gone';
  tx.set(ref, doc);
  return 'written';
});

/* ---- games that keep failing ---- */
// A game that always fails (a position the engine chokes on, a bad document) must not be tried every 30 minutes for ever: the first 3 failures retry
// at the next run, then it waits `wait` ms (6 h) between tries, and after 6 failures it is given up for good. -> 'try' | 'wait' | 'gone'
export const BACKOFF_AFTER = 3, GIVE_UP_AFTER = 6;
export function attempt(fails, id, now = Date.now(), wait = 6 * 3600e3) {
  const f = fails[id]; if (!f) return 'try';
  if (f.n >= GIVE_UP_AFTER) return 'gone';
  return f.n >= BACKOFF_AFTER && now - f.at < wait && now >= f.at ? 'wait' : 'try';
}
