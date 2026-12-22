// Firebase Auth's first act at a start is POST identitytoolkit accounts:lookup (does the saved sign-in still hold?), and Firestore's request queue waits
// for Auth's first answer before it serves ANYTHING, even a read of what this device already kept. On a hung mobile link that lookup takes the SDK's
// whole timeout (30 to 60 s), and the start sits on its loading screen. A device that signed in before (its uid kept: ctUid) gives that one lookup
// 1.2 s: after that it fails like a network error (TypeError 'Failed to fetch': the SDK's network-request-failed, which keeps the stored user and
// goes on). Only that lookup, only at a start: never when a sign-in is under way (a popup or redirect calls the same endpoint and needs the whole
// time on a slow link: the ctRedirect flag, and no ctUid, switch the guard off), and `release()` (called at Auth's first answer) puts fetch back.
export const LOOKUP = /identitytoolkit.*accounts:lookup/;
export const LOOKUP_MS = 1200;
export function guardFirstLookup({ ms = LOOKUP_MS, win = globalThis } = {}) {
  let on = false;
  try { on = !!win.localStorage.getItem('ctUid') && !win.localStorage.getItem('ctRedirect'); } catch (e) { /* no storage: no guard */ }
  if (!on || typeof win.fetch !== 'function') return () => {};
  const f0 = win.fetch.bind(win);
  const guarded = (u, o) => {
    const url = String((u && u.url) || u);
    if (!LOOKUP.test(url)) return f0(u, o);
    return Promise.race([f0(u, o), new Promise((_, rej) => setTimeout(() => rej(new TypeError('Failed to fetch')), ms))]);
  };
  win.fetch = guarded;
  return () => { if (win.fetch === guarded) win.fetch = f0; };
}
