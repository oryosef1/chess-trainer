// The unfinished games against the coach and the bots, the same on every device of the account (docs/specs/2026-12-29-coach-sync.md).
// The first half is pure: the state { games: { gid: game }, done: { gid: { at, e: [[moves, score]] } } } and how two copies of it join. The second
// half (makeOpenGames) keeps this device's copy and sends and hears the account's one through `remote` (js/store.js openGames).
// A game's name is its `gid`, made as it starts; `x_y` is a copy of game x that went another way.
export const KEEP_MS = 7 * 86400e3, DONE_MS = 21 * 86400e3; // (an ending is remembered longer than any open copy of its game lives)
const json = x => JSON.parse(JSON.stringify(x));
const text = sans => sans.join(' ');
const rootOf = gid => String(gid).split('_')[0];
// his moves decide what is his work: the reply after his last one can be made again
export const ownPart = (sans, color) => (sans.length && (sans.length % 2 === 1) !== (color === 'w') ? sans.slice(0, -1) : sans);
const starts = (long, short) => long.length >= short.length && short.every((m, i) => long[i] === m);
export const holds = (sans, g) => starts(sans, ownPart(g.sans, g.color)); // every move he made in `g` is in `sans`
export const begun = g => ownPart(g.sans, g.color).length > 0;
const related = (a, b) => holds(a.sans, b) || holds(b.sans, a);
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };

// a state as it can be trusted: what is no game, or too old, is out
export function clean(st, now) {
  const out = { games: {}, done: {} };
  for (const [gid, g] of Object.entries((st && st.games) || {})) if (/^[\w-]+$/.test(gid) && g && Array.isArray(g.sans) && g.sans.length && g.sans.every(s => typeof s === 'string') && (g.color === 'w' || g.color === 'b') && now - g.at < KEEP_MS) out.games[gid] = { ...g, gid };
  for (const [gid, d] of Object.entries((st && st.done) || {})) if (d && Array.isArray(d.e) && now - d.at < DONE_MS) out.done[gid] = { at: d.at, e: d.e.filter(x => Array.isArray(x) && typeof x[0] === 'string') };
  return out;
}
// an ending joins the endings: one that is only the beginning of another says nothing more
function noteDone(done, gid, sans, score, at) {
  const t = text(sans), d = done[gid], e = d ? d.e : [];
  if (e.some(([x, s]) => x === t && (s !== null || score === null))) { if (d.at < at) done[gid] = { at, e }; return; }
  done[gid] = { at: d ? Math.max(d.at, at) : at, e: [...e.filter(([x]) => x !== t && !(t + ' ').startsWith(x + ' ')), ...(e.some(([x]) => x !== t && (x + ' ').startsWith(t + ' ')) ? [] : [[t, score]])].sort((x, y) => (x[0] < y[0] ? -1 : 1)) };
}
const endsOf = (done, gid) => (done[gid] ? done[gid].e.map(([t, score]) => ({ sans: t.split(' '), score })) : []);
const family = (o, gid) => Object.keys(o).filter(k => rootOf(k) === rootOf(gid)).sort((a, b) => (b === gid) - (a === gid));
const over = (done, g) => family(done, g.gid).some(k => endsOf(done, k).some(e => holds(e.sans, g)));

// The name a game goes by: that of the copy it continues (open or ended), its own while no other game has it, else a name made from its first other move
function nameOf(games, done, g) {
  const open = family(games, g.gid).filter(k => related(games[k], g)).sort((a, b) => (b === g.gid) - (a === g.gid) || games[b].sans.length - games[a].sans.length)[0];
  if (open) return open;
  const ended = family(done, g.gid).find(k => !games[k] && endsOf(done, k).some(e => holds(e.sans, g) || starts(g.sans, e.sans)));
  if (ended) return ended;
  if (!games[g.gid] && !done[g.gid]) return g.gid;
  const others = [...family(games, g.gid).map(k => games[k].sans), ...family(done, g.gid).flatMap(k => endsOf(done, k).map(e => e.sans))];
  const parts = Math.max(...others.map(o => { let i = 0; while (i < g.sans.length && o[i] === g.sans[i]) i++; return i; }));
  return `${rootOf(g.gid)}_${hash(text(g.sans.slice(0, parts + 1)))}`;
}
// Two copies of the state. `theirs` (the account's) keeps its names. One game further along on one side: the longer. Two that went different ways:
// both. An ended game is not open, unless he played on from there.
// finished(gid) -> [moves] of a game of that name already in the games list (an older version ended it and says nothing here)
export function join(theirs, ours, now, finished = () => []) {
  const a = clean(theirs, now), b = clean(ours, now), games = {}, done = {};
  for (const s of [a, b]) for (const [gid, d] of Object.entries(s.done)) for (const [t, score] of d.e) noteDone(done, gid, t.split(' '), score, d.at);
  for (const s of [a, b]) for (const g of Object.values(s.games)) for (const sans of finished(g.gid)) noteDone(done, g.gid, sans, null, g.at);
  for (const s of [a, b]) for (const g of Object.values(s.games).sort((x, y) => (x.gid < y.gid ? -1 : 1))) {
    if (over(done, g)) continue;
    const id = nameOf(games, done, g), was = games[id];
    if (!was || g.sans.length > was.sans.length || (g.sans.length === was.sans.length && g.at > was.at)) games[id] = { ...g, gid: id };
  }
  return { games, done };
}
const sorted = o => Object.fromEntries(Object.keys(o).sort().map(k => [k, o[k]]));
const canon = x => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? sorted(v) : v));
export const sameState = (a, b) => canon({ games: a.games, done: a.done }) === canon({ games: b.games, done: b.done });
// what goes to the account: a game with no move of his is nothing yet
const sendable = st => ({ games: Object.fromEntries(Object.entries(st.games).filter(([, g]) => begun(g))), done: st.done });

// Two finished games of one name that went different ways (both ended offline): the name the second one is kept under, or null when they are one game
export function apartId(mine, theirs) {
  const a = { sans: mine.sans, color: mine.color }, b = { sans: theirs.sans, color: mine.color };
  if (related(a, b)) return null;
  let i = 0; while (a.sans[i] === b.sans[i]) i++;
  return `${rootOf(mine.gid)}_${hash(text(a.sans.slice(0, i + 1)))}`;
}

// the same for two games of the games list: -> the second one's id in the list, or null
export const COACH_ID = 'otb-coach-';
export function otherGame(g, have) {
  if (!g || !have || !g.coach || !have.coach || g.id !== have.id || !Array.isArray(g.san) || !Array.isArray(have.san)) return null;
  const gid = apartId({ gid: g.id.slice(COACH_ID.length), sans: g.san, color: g.color }, { sans: have.san });
  return gid && COACH_ID + gid;
}

// ---- this device's copy, and the account's ----
export const QUIET_MS = 20e3; // he has not moved for this long: the game goes to the account
export const GAPS_MS = [180e3, 300e3, 480e3, 600e3]; // and at least this long after the last write of this page (the last one repeats)
export const RETRY_MS = 60e3;
// storage: localStorage; uid(): the account; key(uid, profile): an account's and profile's record; mirror(profile): the one coach game older versions know
// (`coachSave:<profile>`; without arguments both are this page's)
// remote: { ready() (null: this page has no account), epoch() -> { now, min } | null, transact(decide), watch(next) -> off }
export function makeOpenGames({ storage = () => localStorage, uid = () => '', key, mirror, remote, finished = () => [], now = () => Date.now(), later = (f, ms) => setTimeout(f, ms), cancel = t => clearTimeout(t) }) {
  const get = k => { try { return JSON.parse(storage().getItem(k) || 'null'); } catch (e) { return null; } };
  const listeners = new Set();
  const EMPTY = { games: {}, done: {}, rev: 0, sent: 0 };
  // (rev: this device's changes; sent: the last one the account has. A record of an older epoch is of a profile erased since; null: not known yet)
  const stale = r => !!r && typeof r.epoch === 'number' && !!remote.epoch() && r.epoch < remote.epoch().min;
  const read = (k = key()) => { const r = get(k); return r && r.games && !(k === key() && stale(r)) ? { ...EMPTY, ...r } : { ...EMPTY }; };
  const write = (r, k = key()) => { const e = k === key() ? remote.epoch() : null; // (another account's or profile's record keeps its own)
    try { storage().setItem(k, JSON.stringify({ ...r, v: 1, epoch: e ? e.now : r.epoch ?? null })); } catch (err) { /* no storage */ }
  };
  const drop = k => { try { storage().removeItem(k); } catch (e) { /* no storage */ } };
  const joined = (a, b) => join(a, b, now(), finished);
  const unsent = () => { const r = read(); return r.rev !== r.sent; };
  const store = (st, r) => { if (!sameState(st, clean(r, now()))) write({ ...r, ...st, rev: r.rev + 1 }); };

  // The one coach game older versions of the app keep on this device (and this version beside its own record, for them)
  // -- its `uid` says whose it is. One without (an older version wrote it) is this account's, unless that version's sign-out left it here for whoever
  // comes next: `unsure`. Such a game is offered on this device, as it always was, and is no account's until he goes on with it.
  function absorb(k = key(), mk = mirror(), profile) {
    const g = mirrored(mk);
    if (g && g.uid && key(g.uid, profile) !== k) { k = key(g.uid, profile); take(g, k, mk); drop(mk); return; } // (another tab, still open on the account before)
    if (g && g.unsure && !nameIn(read(k), g)) return;
    if (k === key() && stale(get(k))) { drop(k); drop(mk); return; }
    if (g) take(g, k, mk);
  }
  function take({ uid: _, unsure, ...g }, k, mk) {
    const r = read(k), st = joined(r, { games: { [g.gid]: g } });
    if (!sameState(st, clean(r, now()))) write({ ...r, ...st, rev: r.rev + 1 }, k);
    if (over(st.done, g)) drop(mk);
  }
  function mirrored(mk) {
    const m = get(mk); if (!m || !Array.isArray(m.sans) || !m.sans.length) return null;
    return { ...m, gid: m.gid || hash([m.color, ...m.sans].join(' ')), at: m.at || now() };
  }
  const nameIn = (st, g) => family(st.games, g.gid).find(k => related(st.games[k], g)) || null;
  const strange = () => { const g = mirrored(mirror()); return g && g.unsure && now() - g.at < KEEP_MS ? g : null; };
  const list = () => { absorb(); const r = read(), st = joined(r, null), x = strange(); store(st, r); return [...Object.values(st.games), ...(x && !over(st.done, x) ? [x] : [])].sort((a, b) => b.at - a.at); };

  // ---- when it goes to the account ----
  let timer = null, due = 0, writes = 0, lastAt = -Infinity, since = 0, running = null, again = false, tries = 0;
  const gap = () => (writes ? GAPS_MS[Math.min(writes, GAPS_MS.length) - 1] : 0);
  function plan(ms) { cancel(timer); due = now() + ms; timer = later(() => { timer = null; send(); }, ms); }
  // a move was made: after a pause, or (he plays on without one) at a move once the change has waited the whole gap
  function moved() {
    since ||= now();
    if (now() - Math.max(since, lastAt) >= Math.max(gap(), GAPS_MS[0])) { send(); return; }
    plan(Math.max(QUIET_MS, lastAt + gap() - now()));
  }
  function send() {
    cancel(timer); timer = null;
    if (running) { again = true; return running; }
    if (!unsent()) return Promise.resolve(true);
    if (!remote.ready()) { if (remote.ready() !== null) plan(RETRY_MS); return Promise.resolve(false); }
    return (running = (async () => {
      const k = key(), mine = read(k); let out = null;
      try {
        const r = await remote.transact(theirs => { const t = clean(theirs, now()); out = joined(t, sendable(mine)); return sameState(out, t) ? null : json(out); });
        if (r && r.wrote) { writes++; lastAt = now(); }
        since = 0; tries = 0;
        if (k === key()) { const cur = read(k), st = joined(out, cur); write({ ...cur, ...st, sent: mine.rev }, k); if (!sameState(st, clean(cur, now()))) tell(); }
        return true;
      } catch (e) { plan(RETRY_MS * Math.min(10, 2 ** tries++)); return false; }
      finally { running = null; if (again) { again = false; if (unsent()) send(); } }
    })());
  }
  const tell = () => { for (const f of [...listeners]) try { f(); } catch (e) { console.error('open games', e); } };
  // the account's copy, heard
  function hear(theirs) {
    const r = read(), t = clean(theirs, now()), st = joined(t, r), behind = !sameState(joined(t, sendable(r)), t);
    const news = !sameState(st, clean(r, now())), rev = behind && r.rev === r.sent ? r.rev + 1 : r.rev;
    write({ ...r, ...st, rev, sent: behind ? r.sent : rev });
    if (news) tell();
  }

  return {
    list, absorb, unsent, send,
    // for versions before 105: the coach game he plays, with its account's name (a game of no known account is not pushed out by another one)
    keepOld(g) { const x = strange(); if ((x && !(rootOf(x.gid) === rootOf(g.gid) && related(x, g))) || this.ended(g)) return; try { storage().setItem(mirror(), JSON.stringify({ ...g, uid: uid() || undefined })); } catch (e) { /* no storage */ } },
    // no account was left properly on this device: whose the game under `mk` is nobody knows
    unowned(mk) { const g = get(mk); if (g && !g.uid && !g.unsure) try { storage().setItem(mk, JSON.stringify({ ...g, unsure: 1 })); } catch (e) { /* no storage */ } },
    // his place in a game, after every move. -> the name it is kept under now (another one when it went a different way than the account's copy)
    put(g) {
      // (later than the copy it goes on from, whatever this device's clock says: the same moves on two devices, the later one counts)
      const r = read(), was = nameIn(r, g), mine = { ...json(g), at: Math.max(g.at || now(), was && holds(g.sans, r.games[was]) ? r.games[was].at + 1 : 0) }, rest = Object.fromEntries(Object.entries(r.games).filter(([k, x]) => k === g.gid || begun(x)));
      const st = joined({ ...r, games: rest }, { games: { [g.gid]: mine } });
      store(st, r); if (begun(mine) && unsent()) moved();
      return nameIn(st, mine) || g.gid;
    },
    // the name an ending goes by: another game may have this one's
    endName(g) { const r = joined(read(), { games: {} }), done = { ...r.done }; for (const sans of finished(g.gid)) noteDone(done, g.gid, sans, null, now()); return nameOf(r.games, done, g); },
    // The game is over here (ended, or thrown away: score null). It goes to the account at once.
    end(g, score = null) {
      const x = score === null && strange(); if (x && x.gid === g.gid && !nameIn(read(), g)) { drop(mirror()); return Promise.resolve(true); } // (no account's: nothing to tell)
      const r = read(), done = json(r.done), games = { ...r.games }; noteDone(done, g.gid, g.sans, score, now());
      store(joined({ games, done }, null), r); since ||= now();
      const m = mirrored(mirror()); if (m && over(done, m)) drop(mirror());
      return send();
    },
    ended: g => over(joined(read(), { games: { [g.gid]: g } }).done, g), // was this game, as it stands here, ended?
    // the score of an ending of this game made on another device (null: none, or it was thrown away)
    scoreOf(gid) { const e = endsOf(read().done, gid).filter(x => x.score !== null).pop(); return e ? { ...e, at: read().done[gid].at } : null; },
    // the same game with more moves of his than `g` has: played on elsewhere
    ahead(g) { const st = read(), k = family(st.games, g.gid).find(x => holds(st.games[x].sans, g) && ownPart(st.games[x].sans, g.color).length > ownPart(g.sans, g.color).length); return k ? st.games[k] : null; },
    // while a page that shows these games is open: f() when they changed
    listen(f) { listeners.add(f); const off = remote.watch(hear); return () => { listeners.delete(f); if (off) off(); }; },
    // the account is left on this device: what it has not been sent stays for its next sign-in here, the rest goes
    leave() { absorb(); if (!strange()) drop(mirror()); if (!unsent()) drop(key()); },
    wipe() { absorb(); drop(key()); drop(mirror()); }, // (this profile is erased)
  };
}
