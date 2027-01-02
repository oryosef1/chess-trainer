// A profile's config (docs/specs/2026-12-19-new-users.md section 0; the fields are listed at `configured` in js/app.js): written once, kept
// in the saved data (S.meta), with a copy on the device for a start whose saved data does not load. Pure: no DOM, no store.
import { migrate, CFG_V } from './legacy.js';

// the fields that make the config, and the username they belong to
export const CFG_FIELDS = ['cfg', 'rep', 'repMode', 'games', 'rules', 'seed', 'owner', 'legacy', 'source', 'liUser', 'mainSite', 'madeAt', 'noSite', 'gambits', 'simple', 'showAll', 'entries']; // (source, liUser, mainSite: where his games come from, js/sites.js)

// The config of a profile that has none yet. A legacy profile gets its own (js/legacy.js); any other profile that has a
// username or saved progress gets the defaults: no trees, rapid games, no game rules, no seed. A fresh profile (no username, nothing
// saved) gets nothing: Today welcomes it first. Fields it already has are kept. -> true when the meta changed.
export function configure(meta, user, { data = false, now = Date.now() } = {}) {
  if (!meta || (meta.cfg || 0) >= CFG_V) return false;
  if (migrate(meta, user)) return true;
  if (!user && !meta.liUser && !meta.noSite && !data) return false; // (a Lichess username is a username: js/sites.js; noSite: the welcome's "I don't play online")
  meta.rep ??= {}; meta.games ??= 'rapid'; meta.rules ??= false;
  // a new profile (nothing saved from before): madeAt marks it, and its day is 1 hour unless the welcome asked. A profile with no
  // madeAt keeps everything as it was.
  if (!data) { meta.madeAt ??= now; meta.dayHours ??= 1; meta.simple ??= 1; } // (simple: a newcomer's screens, js/lite.js)
  meta.cfg = CFG_V;
  return true;
}

// the device's copy of the config and the profile's username, kept each time the saved data loads
export function cfgCopy(meta, user = '') {
  const out = {}, u = user || (meta && meta.ccUser);
  if (u) out.ccUser = String(u).toLowerCase();
  for (const k of CFG_FIELDS) if (meta && meta[k] != null) out[k] = JSON.parse(JSON.stringify(meta[k]));
  return out;
}
// a start whose saved data did not load (offline, only an old copy): the meta takes the device's copy. Fields it has are kept.
export function cfgRestore(meta, copy) {
  if (!meta || !copy || typeof copy !== 'object') return meta;
  for (const k of ['ccUser', ...CFG_FIELDS]) if (meta[k] == null && copy[k] != null) meta[k] = JSON.parse(JSON.stringify(copy[k]));
  return meta;
}

// The username of a save that lacks one (a backup from before usernames): the winner Chess.com's Termination names ("bob won by
// resignation") in nearly all the games he won. '' when his games do not say: fewer than 3 such games, no name in 80% of them, or the
// name is one of his opponents'.
export function inferUser(games) {
  const n = new Map(); let won = 0;
  for (const g of games || []) {
    if (!g || g.result !== 'win') continue;
    const m = /^(\S+) won\b/.exec(g.term || ''); if (!m) continue;
    won++; const u = m[1].toLowerCase(); n.set(u, (n.get(u) || 0) + 1);
  }
  let best = '', c = 0;
  for (const [u, k] of n) if (k > c) { best = u; c = k; }
  if (won < 3 || c < 0.8 * won || !/^[a-z0-9_-]{3,25}$/.test(best)) return '';
  return (games || []).some(g => g && String(g.opp || '').toLowerCase() === best) ? '' : best;
}
