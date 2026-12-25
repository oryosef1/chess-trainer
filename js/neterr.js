// Why a request to Chess.com or Lichess failed, and the one sentence a screen says about it (each has its Hebrew in js/i18n-he-*.js).
// Pure: the caller passes navigator.onLine in.
export const NO_NET = 'No connection. Try again.';
const NET = /failed to fetch|networkerror|load failed|internet connection|network connection was lost/i; // (what each browser's fetch throws)
const SITE = site => (site === 'lichess' ? 'Lichess' : 'Chess.com');
export const busyText = site => `${SITE(site)} is busy. Try again later.`;
// -> 'noname' (404) | 'busy' (429, 5xx) | 'offline' | 'slow' (no answer in time) | 'other'
export function failKind(e, online = true) {
  const status = +(e && e.status) || 0, code = e && e.code;
  if (code === 'li-404' || status === 404) return 'noname';
  if (code === 'li-429' || status === 429 || status >= 500) return 'busy';
  if (!online || (e && e.name === 'TypeError' && NET.test(e.message))) return 'offline';
  if ((e && (e.name === 'AbortError' || e.name === 'TimeoutError')) || code === 'li-idle') return 'slow';
  return 'other';
}
// a sign-in that failed -> { say: the plain sentence, code: what Firebase called it, for small print ('' when the sentence says it all) }
export function signInFail(e, online = true) {
  const code = (e && e.code) || '';
  if (code === 'auth/network-request-failed' || failKind(e, online) === 'offline') return { say: NO_NET, code: '' };
  return { say: 'Sign-in did not work. Try again.', code };
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// the message of a scout that could not read his games
export function scoutFailHtml(site, user, e, online = true) {
  const kind = failKind(e, online);
  if (kind === 'noname') return `<span>No ${SITE(site)} player called</span> <b data-notr>${esc(user)}</b>.`;
  const say = { offline: NO_NET, busy: busyText(site), slow: `${SITE(site)} did not answer. Try again.`, other: 'His games could not be read. Try again.' }[kind];
  return `<span>${say}</span>`;
}
