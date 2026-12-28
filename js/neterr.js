// Why a request to Chess.com or Lichess failed, and the one sentence a screen says about it (each has its Hebrew in js/i18n-he-*.js).
// Pure: the caller passes navigator.onLine in.
export const NO_NET = 'No connection. Try again.';
const NET = /failed to fetch|networkerror|load failed|internet connection|network connection was lost/i; // (what each browser's fetch throws)
const SITE = site => (site === 'lichess' ? 'Lichess' : 'Chess.com');
export const busyText = site => `${SITE(site)} is busy. Try again later.`;
// -> 'noname' (404) | 'busy' (429, 5xx) | 'offline' | 'slow' (no answer in time) | 'page' (a web page came) | 'other'
export function failKind(e, online = true) {
  const status = +(e && e.status) || 0, code = e && e.code;
  if (code === 'web-page') return 'page';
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
  if (code === 'auth/account-exists-with-different-credential') return { say: 'This address has a password. Tap "Use email instead".', code: '' };
  return { say: 'Sign-in did not work. Try again.', code };
}

/* ---------- a limit on the wait ---------- */
export const IDLE = 20000; // a request that brings nothing for this long has failed; a slow answer that keeps arriving is not cut
// p, or an error after `ms` without it (code 'li-idle': 'slow' above). The error comes before stop(): a cancel also ends the read it waited for.
export function within(p, ms, stop) {
  let t;
  const late = new Promise((_, no) => { t = setTimeout(() => { no(Object.assign(new Error('nothing arrived in time'), { code: 'li-idle' })); try { if (stop) stop(); } catch (e) { /* gone */ } }, ms); });
  return Promise.race([p, late]).finally(() => clearTimeout(t));
}
// An answer with that limit on its body too: each piece must follow the one before within `idle` ms. -> ok, status, headers, body, text(),
// json(), arrayBuffer(), as the answer's own.
export function limited(r, idle = IDLE, stop = null) {
  const raw = r && r.body && typeof r.body.getReader === 'function' ? r.body : null;
  const body = raw && { getReader() {
    const rd = raw.getReader(), end = () => { Promise.resolve(rd.cancel()).catch(() => {}); if (stop) stop(); };
    return { read: () => within(rd.read(), idle, end), cancel: () => rd.cancel() };
  } };
  const pieces = async each => { const rd = body.getReader(); for (;;) { const { value, done } = await rd.read(); if (done) return; each(value); } };
  const text = async () => {
    if (!body) return within(r.text(), idle, stop);
    const dec = new TextDecoder(); let s = '';
    await pieces(v => { s += typeof v === 'string' ? v : dec.decode(v, { stream: true }); });
    return s + dec.decode();
  };
  const json = async () => (!body && r.json ? within(r.json(), idle, stop) : JSON.parse(await text()));
  const arrayBuffer = async () => {
    if (!body) return within(r.arrayBuffer(), idle, stop);
    const all = []; let n = 0; await pieces(v => { all.push(v); n += v.length; });
    const out = new Uint8Array(n); let at = 0; for (const v of all) { out.set(v, at); at += v.length; }
    return out.buffer;
  };
  return { ...r, ok: r.ok, status: r.status, headers: r.headers, body: body || (r && r.body), text, json, arrayBuffer };
}
// fetch with that limit, on the wait for the answer and on its body
export async function fetchIdle(url, init, { idle = IDLE, fetchFn = null } = {}) {
  const ac = typeof AbortController === 'function' ? new AbortController() : null, stop = () => { if (ac) ac.abort(); };
  const f = fetchFn || ((u, i) => globalThis.fetch(u, i));
  return limited(await within(f(url, ac ? { ...init, signal: ac.signal } : init), idle, stop), idle, stop);
}
// a file of the app, parsed
export const getJson = async url => (await fetchIdle(url)).json();

// A web page in place of the games, sent with status 200 (a Wi-Fi sign-in page, a site's error page): a failure, never "no new games".
export function gamesText(text, site) {
  if (/^\uFEFF?\s*</.test(text)) throw Object.assign(new Error(`${SITE(site)} sent a web page`), { code: 'web-page' });
  return text;
}
export const pageText = site => `${SITE(site)} did not send the games. Try again.`;

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// the message of a scout that could not read his games
export function scoutFailHtml(site, user, e, online = true) {
  const kind = failKind(e, online);
  if (kind === 'noname') return `<span>No ${SITE(site)} player called</span> <b data-notr>${esc(user)}</b>.`;
  const say = { offline: NO_NET, busy: busyText(site), slow: `${SITE(site)} did not answer. Try again.`, page: pageText(site), other: 'His games could not be read. Try again.' }[kind];
  return `<span>${say}</span>`;
}
