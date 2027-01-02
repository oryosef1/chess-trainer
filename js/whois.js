// "Is this you?" and a wrong name put right (docs/specs/2027-01-01-first-run.md). Two halves, both without the DOM's state or the store:
// what a site says about a typed name (its public name, rating and recent games, asked before anything is imported), and which games a
// name brought, so that a wrong one can take them away again.
import { siteRating } from './slowpz.js';
import { playerUrl } from './fairplay.js';
import * as LI from './sites.js';
import { failKind } from './neterr.js';
import { mergeMarks } from './merge.js';

export const RECENT_MONTHS = 3;
export const RECENT_MAX = 100; // (what Lichess is asked for at most: more is "100 or more")
const DAY = 86400000;

/* ---------- what the site says ---------- */
const CC_KINDS = [['chess_rapid', 'rapid'], ['chess_blitz', 'blitz'], ['chess_bullet', 'bullet'], ['chess_daily', 'daily']];
// the kind of the rating siteRating took (the first of these that has one)
function kindOf(data, li) {
  if (li) return ['rapid', 'blitz', 'bullet', 'classical', 'correspondence'].find(k => { const p = data && data.perfs && data.perfs[k]; return p && p.games > 0 && p.rating > 0; }) || '';
  const hit = CC_KINDS.find(([k]) => data && data[k] && data[k].last && data[k].last.rating > 0);
  return hit ? hit[1] : '';
}
// the month files of the last RECENT_MONTHS months, newest first
export function monthsOf(u, now = new Date()) {
  return Array.from({ length: RECENT_MONTHS }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    return `${playerUrl(u)}/games/${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}`;
  });
}
// the public name a profile shows beside the username ('' when none)
const ccPublic = p => String((p && p.name) || '').trim().slice(0, 60);
const liPublic = p => { const x = (p && p.profile) || {}; return String(x.realName || [x.firstName, x.lastName].filter(Boolean).join(' ') || '').trim().slice(0, 60); };

// li: the name is a Lichess one. get(url) -> a Response (Chess.com); liRun(url, opts, read) -> Lichess's one-at-a-time queue.
// -> { missing } | { closed } | { unchecked: 'offline' | 'busy' | 'other' } | { shown, real, rating, kind, games: number | null, more }
export async function lookUp(li, u, { get = fetch, liRun = LI.LIQ.run, timeout = 8000, now = new Date(), online = () => (typeof navigator === 'undefined' ? true : navigator.onLine) } = {}) {
  const timed = async f => { const ac = new AbortController(), t = setTimeout(() => ac.abort(), timeout); try { return await f(ac.signal); } finally { clearTimeout(t); } };
  const why = e => { const k = failKind(e, online()); return { unchecked: k === 'offline' || k === 'busy' ? k : 'other' }; };
  const out = { shown: u, real: '', rating: 0, kind: '', games: null, more: false };
  if (li) {
    const head = { Accept: 'application/json' };
    let p = null;
    try { p = await timed(signal => liRun(LI.userUrl(u), { headers: head, signal }, async r => { if (r.status === 404) return { missing: true }; if (r.ok) return r.json(); throw Object.assign(new Error('Lichess answered ' + r.status), { status: r.status }); })); }
    catch (e) { return why(e); }
    if (!p) return { unchecked: 'other' };
    if (p.missing) return { missing: true };
    if (p.disabled || p.closed) return { closed: true };
    out.shown = String(p.username || u); out.real = liPublic(p); out.rating = siteRating(p, true); out.kind = kindOf(p, true);
    const q = new URLSearchParams({ max: String(RECENT_MAX), since: String(now.getTime() - RECENT_MONTHS * 30 * DAY), perfType: 'blitz,rapid,classical', moves: 'false' });
    try {
      const text = await timed(signal => liRun(`${LI.LI}/api/games/user/${encodeURIComponent(u)}?${q}`, { headers: { Accept: 'application/x-ndjson' }, signal }, r => (r.ok ? r.text() : null)));
      if (typeof text === 'string') { out.games = text.split('\n').filter(l => l.trim()).length; out.more = out.games >= RECENT_MAX; }
    } catch (e) { /* the card does without the count */ }
    return out;
  }
  const json = url => timed(async signal => { const r = await get(url, { signal }); if (r.status === 404) return { status: 404 }; if (!r.ok) throw Object.assign(new Error('Chess.com answered ' + r.status), { status: r.status }); return { status: r.status, body: await r.json() }; });
  let p = null;
  try { p = await json(playerUrl(u)); } catch (e) { return why(e); }
  if (p.status === 404) return { missing: true };
  const url = String((p.body && p.body.url) || ''), last = url.split('/').filter(Boolean).pop() || '';
  out.shown = last.toLowerCase() === u.toLowerCase() ? last : u; out.real = ccPublic(p.body);
  try { const s = await json(`${playerUrl(u)}/stats`); if (s.body) { out.rating = siteRating(s.body, false); out.kind = kindOf(s.body, false); } } catch (e) { out.rating = null; } // (null: not known, which is not "none")
  try {
    let n = 0;
    for (const m of monthsOf(u, now)) { const r = await json(m); if (r.body) n += (r.body.games || []).filter(g => g.time_class === 'rapid' || g.time_class === 'blitz').length; }
    out.games = n;
  } catch (e) { /* without the count */ }
  return out;
}

/* ---------- the card ---------- */
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KIND = { rapid: 'Rapid rating', blitz: 'Blitz rating', bullet: 'Bullet rating', daily: 'Daily rating', classical: 'Classical rating', correspondence: 'Correspondence rating' };
// info: lookUp's answer (a found player, or { unchecked }); name: what was typed. The buttons are #isyes (main) and #isno (quiet).
export function whoHtml(info, name) {
  const found = !info.unchecked;
  const facts = !found ? '<p class="soft">Could not look this name up now.</p>' : [
    info.real ? `<p class="soft" data-notr dir="auto">${esc(info.real)}</p>` : '',
    info.rating ? `<p><span>${KIND[info.kind] || 'Rating'}</span>: <b data-notr>${info.rating}</b></p>` : info.rating === 0 ? '<p>No rating yet.</p>' : '',
    info.games == null ? '' : info.games === 0 ? '<p>No rapid or blitz games in the last 3 months.</p>' : `<p><span>Rapid and blitz games in the last 3 months</span>: <b data-notr>${info.more ? `${info.games}+` : info.games}</b></p>`,
  ].join('');
  return `<div class="isyou" id="isyou" role="group" aria-labelledby="isyou-h"><p id="isyou-h"><b>Is this you?</b></p><p class="isname" data-notr><bdi>${esc(found ? info.shown : name)}</bdi></p>${facts}
    <div class="row"><button type="button" id="isyes">That's me</button><button type="button" class="alt" id="isno">No, change it</button></div></div>`;
}

/* ---------- what a name brought ---------- */
// meta.entries[site] = { u, e, dev }: the name as it was saved last on a device (e: this entry, carried as `via` by the games the app
// fetches from that site under it; dev: the device it was typed on).
export const SITES = ['chesscom', 'lichess'];
const rand = () => Math.random().toString(36).slice(2, 10);
export function enterName(meta, site, u, dev, e = rand()) {
  const name = String(u).toLowerCase(), was = meta.entries && meta.entries[site];
  if (was && was.u === name) return was;
  const entry = { u: name, e, dev };
  meta.entries = { ...(meta.entries || {}), [site]: entry };
  return entry;
}
// the games a fetch from `site` under `user` brought: marked with that name's entry (none: nothing to mark)
export function stamp(meta, site, user, games) {
  const x = meta && meta.entries && meta.entries[site];
  if (x && x.u === String(user).toLowerCase()) for (const g of games) g.via ??= x.e;
  return games;
}
// the names in force of the sites the games come from
export function inForce(meta) {
  const on = LI.sitesOf(meta);
  return { chesscom: on.includes('chesscom') ? String(meta.ccUser || '').toLowerCase() : '', lichess: on.includes('lichess') ? String(meta.liUser || '').toLowerCase() : '' };
}
// A change of names on this device: the entries that are no longer in force and were typed here -> [{ site, u, e }]
export function dropped(entries, meta, dev) {
  const now = inForce(meta);
  return SITES.filter(s => entries && entries[s] && entries[s].dev === dev && entries[s].u !== now[s]).map(s => ({ site: s, u: entries[s].u, e: entries[s].e }));
}
// has he done anything with this game's review
export const reviewed = r => !!(r && (r.done || r.km || (r.kp && r.kp.length) || (r.seen && r.seen.length) || (r.flags && Object.keys(r.flags).length)));
// the games a wrong entry brought that may go: never one he reviewed, typed by hand or played against the coach
export function removable(games, reviews, e) {
  return games.filter(g => g.via === e && !g.otb && !g.coach && !reviewed(reviews[g.id]));
}
// the mark of a removed game (meta.wrongDel, as otbDel: js/merge.js), so that a device that still holds it does not bring it back
export const isWrong = (meta, id) => { const m = meta && meta.wrongDel && meta.wrongDel[id]; return !!m && !m.off; };
export function markWrong(meta, ids, off, now = Date.now()) {
  const marks = {};
  for (const id of ids) {
    const was = meta.wrongDel && meta.wrongDel[id];
    if (off && !was) continue;
    marks[id] = { at: Math.max(now, was ? was.at + 1 : 0), off };
  }
  if (Object.keys(marks).length) meta.wrongDel = mergeMarks(meta.wrongDel, marks);
}
