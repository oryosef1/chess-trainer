// Two devices, two accounts and random days on them (js/coachopen.js, docs/specs/2026-12-29-coach-sync.md): moves, endings, new games, no network, tabs closed at
// once, a second tab, sign-outs, another account, the data deleted, clocks that differ. Whatever happened, once every device has been online again:
// no kept move is gone, every ended game is in the games list once, no ended game is open, nothing of one account is seen by the other.
// One seed again: CT_SEED=<n> node --test tests/coachsim.test.mjs. More of them: CT_SEEDS=<n>.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeOpenGames, otherGame, holds, begun, ownPart, COACH_ID } from '../js/coachopen.js';
import { coachBeats } from '../js/merge.js';

const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const cut = start => { const a = app.indexOf(start), eol = app.indexOf('\n', a), line = app.slice(a, eol); assert.ok(a >= 0, start); return line.endsWith('{') ? app.slice(a, app.indexOf('\n}\n', a) + 3) : line; };
const FNS = ['function forgetAccount(', 'function coachAway(', 'function forgetOtherAccount('].map(cut).join('\n');
const json = x => JSON.parse(JSON.stringify(x)), MIN = 60e3, KEEP = 5; // (KEEP: js/otb.js COACH_MIN)
const settle = async () => { for (let i = 0; i < 12; i++) await null; };
const rng = seed => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const own = g => ownPart(g.sans, g.color).length;

async function days(seed, steps = 70) {
  const R = rng(seed), pick = a => a[Math.floor(R() * a.length)], w = { t: 1.8e12, timers: [], docs: {}, epoch: { u1: 0, u2: 0 }, lists: { u1: {}, u2: {} } };
  const kept = [], ends = [], log = [];
  const at = (f, ms) => { const x = { f, at: w.t + ms }; w.timers.push(x); return x; }, off = x => { const i = w.timers.indexOf(x); if (i >= 0) w.timers.splice(i, 1); };
  const run = async ms => { const end = w.t + ms; for (;;) { const x = w.timers.filter(y => y.at <= end).sort((a, b) => a.at - b.at)[0]; if (!x) break; off(x); w.t = Math.max(w.t, x.at); x.f(); await settle(); } w.t = end; };
  const machine = (name, skew) => ({ name, skew, offline: false, disk: {}, tabs: [] });
  const M = [machine('A', 0), machine('B', pick([0, 0, 3 * MIN, -7 * MIN, 86400e3, -86400e3]))];

  function open(m, uid) { // a page of the app on this device, with this account
    const d = m.disk, ls = new Proxy(d, { get: (o, k) => (k === 'getItem' ? x => (x in o ? o[x] : null) : k === 'setItem' ? (x, v) => { o[x] = String(v); } : k === 'removeItem' ? x => { delete o[x]; } : o[k]) });
    const p = { m, uid, live: true, screen: null, hears: null, epoch: m.offline ? +(d['ep:' + uid] ?? 0) : w.epoch[uid], list: json(m.offline ? JSON.parse(d['list:' + uid] || '{}') : w.lists[uid]) };
    d['ep:' + uid] = p.epoch;
    for (const g of JSON.parse(d[`wait:${uid}:${p.epoch}`] || '[]')) p.list[g.id] ||= g;
    const net = () => { if (m.offline) throw Object.assign(new Error('offline'), { code: 'unavailable' }); };
    const wait = () => new Promise(r => at(r, 100 + R() * 3000));
    const data = c => (c && c.epoch >= p.epoch ? c.st : null);
    p.o = makeOpenGames({
      storage: () => ls, key: (id = p.uid, prof = 'app') => `ctCoach:${id}:${prof}`, uid: () => p.uid, mirror: () => 'coachSave:app', now: () => w.t + m.skew,
      later: (f, ms) => at(() => p.live && f(), ms), cancel: x => x && off(x), finished: gid => (p.list[COACH_ID + gid] ? [p.list[COACH_ID + gid].san] : []),
      remote: { ready: () => (p.uid ? true : null), epoch: () => ({ now: p.epoch, min: p.epoch }),
        transact: async decide => { net(); await wait(); net(); const cur = w.docs[p.uid]; // (as js/store.js openGames.transact)
          if (cur && cur.epoch > p.epoch) throw Object.assign(new Error('erased since'), { code: 'unavailable' });
          const st = decide(json(data(cur) ?? null)); if (st) w.docs[p.uid] = json({ epoch: p.epoch, st }); if (!p.live) await new Promise(() => {}); return { wrote: !!st }; },
        watch: next => { p.hears = () => { const c = w.docs[p.uid]; if (!m.offline && p.live && !(c && c.epoch > p.epoch)) next(json(data(c) ?? null)); }; p.hears(); return () => { p.hears = null; }; } } });
    Object.assign(p, new Function('OPEN', 'uidNow', 'localStorage', 'store', `let PACE = null;\n${FNS}\nreturn { coachAway, forgetAccount, forgetOtherAccount };`)(p.o, () => p.uid, ls, { currentProfile: () => 'app' }));
    p.coachAway(p.uid); p.forgetOtherAccount(); m.tabs.push(p); p.o.absorb(); p.o.send(); flush(p);
    p.off = p.o.listen(() => {});
    return p;
  }
  // the games list, as js/store.js transactPending and js/app.js partGame have it
  const waiting = p => JSON.parse(p.m.disk[`wait:${p.uid}:${p.epoch}`] || '[]'), keepWaiting = (p, l) => { p.m.disk[`wait:${p.uid}:${p.epoch}`] = JSON.stringify(l); };
  function flush(p) {
    if (p.m.offline || w.epoch[p.uid] !== p.epoch) return;
    const L = w.lists[p.uid];
    for (const g of waiting(p)) { const other = otherGame(g, L[g.id]), id = other || g.id; if (!L[id] || coachBeats(g, L[id])) L[id] = { ...g, id }; }
    keepWaiting(p, []); p.list = json(L); p.m.disk['list:' + p.uid] = JSON.stringify(L);
  }
  const say = (p, ...x) => log.push([p.m.name, p.m.tabs.indexOf(p), p.uid, ...x].join(' '));
  const keep = p => { // js/app.js keepGame
    const g = { ...p.screen, sans: [...p.screen.sans], at: w.t + p.m.skew };
    p.screen.gid = p.o.put(g);
    if (p.o.keepOld) p.o.keepOld({ ...g, gid: p.screen.gid }); else if (!p.o.ended(g)) p.m.disk['coachSave:app'] = JSON.stringify({ ...g, gid: p.screen.gid });
    if (begun(g)) kept.push({ ...g, uid: p.uid, epoch: p.epoch });
  };
  const newer = p => { const more = p.o.ahead(p.screen); if (more) p.screen = json({ gid: more.gid, color: more.color, sans: more.sans }); };
  const token = (p, mine) => p.uid + pick(mine ? ['a', 'b', 'c'] : ['x', 'y']);
  const act = {
    move(p) { if (!p.screen) return; for (let n = 1 + Math.floor(R() * 4); n--;) { newer(p); const s = p.screen; if ((s.sans.length % 2 === 0) !== (s.color === 'w')) { s.sans.push(token(p, false)); keep(p); } s.sans.push(token(p, true)); keep(p); if (R() < 0.9) { s.sans.push(token(p, false)); keep(p); } } say(p, 'move', p.screen.gid, p.screen.sans.join(',')); },
    start(p) { if (p.screen) return; const color = pick(['w', 'b']); p.screen = { gid: 'g' + kept.length + 'n' + Math.floor(R() * 1e6), color, sans: [] }; say(p, 'new', p.screen.gid); if (color === 'b') { p.screen.sans.push(token(p, false)); keep(p); } },
    cont(p) { if (p.screen) return; const g = pick(p.o.list().filter(x => !x.unsure)); if (g) { p.screen = json({ gid: g.gid, color: g.color, sans: g.sans }); say(p, 'continue', g.gid); } },
    end(p) { const s = p.screen; if (!s || !begun(s)) return; const score = pick([0, 0.5, 1]); // js/app.js end
      s.gid = p.o.endName(s); say(p, 'end', s.gid, s.sans.join(','));
      if (own(s) >= KEEP) { const g = { id: COACH_ID + s.gid, coach: {}, color: s.color, san: [...s.sans], end: w.t / 1000 }, have = p.list[g.id]; if (!have || coachBeats(g, have)) { p.list[g.id] = g; keepWaiting(p, [...waiting(p).filter(x => x.id !== g.id), g]); } }
      p.o.end(json(s), score); ends.push({ ...json(s), uid: p.uid, epoch: p.epoch }); p.screen = null; flush(p); },
    discard(p) { if (p.screen) return; const g = pick(p.o.list().filter(x => !x.unsure)); if (g) { say(p, 'discard', g.gid); p.o.end(g); ends.push({ ...json(g), uid: p.uid, epoch: p.epoch, thrown: true }); } },
    leave(p) { if (p.screen) { if (p.screen.sans.length) keep(p); p.screen = null; p.o.send(); } },
    net(p) { const m = p.m; m.offline = !m.offline; log.push(m.name + (m.offline ? ' offline' : ' online')); if (!m.offline) for (const t of m.tabs) { t.o.send(); flush(t); if (t.hears) t.hears(); } },
    crash(p) { say(p, 'closed at once'); gone(p); },
    async close(p) { say(p, 'closed'); act.leave(p); p.o.send(); await run(R() * 4000); gone(p); },
    tab(p) { if (p.m.tabs.length < 2) { say(p, 'second tab'); open(p.m, p.uid); } },
    async signout(p) { const { m } = p; say(p, 'signs out'); act.leave(p); p.o.send(); await run(5000); if (!p.live) return; p.coachAway(''); p.o.leave(); p.forgetAccount(); gone(p); // js/app.js, the button in the settings
      const late = m.tabs[0]; if (late && late.screen) { if (R() < 0.5 && late.screen.sans.length) act.move(late); gone(late); } for (const t of [...m.tabs]) gone(t); // (the other tab loses its sign-in a moment later)
      m.next = pick(['u1', 'u2']); },
    erase(p) { const { m, uid } = p; if (m.offline || p.epoch !== w.epoch[uid] || R() > 0.25) return; say(p, 'deletes the data'); p.screen = null; w.epoch[uid]++; w.lists[uid] = {}; delete w.docs[uid]; p.o.wipe(); for (const t of [...m.tabs]) gone(t); p.forgetAccount(); m.next = uid; },
    hear(p) { if (p.hears) p.hears(); },
    old(p) { const { m, uid } = p; if (R() > 0.3) return; say(p, 'signs out in version 104, its game stays without a name on it'); for (const t of [...m.tabs]) gone(t); p.forgetAccount();
      m.disk['coachSave:app'] = JSON.stringify({ gid: 'old' + Math.floor(R() * 1e6), color: 'w', sans: [uid + 'a', uid + 'x', uid + 'b'], at: w.t + m.skew }); m.next = pick(['u1', 'u2']); },
  };
  const gone = p => { p.live = false; if (p.off) p.off(); const i = p.m.tabs.indexOf(p); if (i >= 0) p.m.tabs.splice(i, 1); p.m.next = p.uid; };
  const ODDS = ['move', 'move', 'move', 'move', 'move', 'start', 'start', 'cont', 'cont', 'end', 'discard', 'leave', 'net', 'net', 'crash', 'close', 'tab', 'signout', 'erase', 'old', 'hear', 'hear'];
  for (let i = 0; i < steps; i++) {
    const m = pick(M), p = m.tabs.length ? pick(m.tabs) : open(m, m.next || 'u1');
    if (!m.offline && p.epoch !== w.epoch[p.uid] && R() < 0.5) { gone(p); continue; } // (the page hears of the erased profile and loads again)
    await act[pick(ODDS)](p); await settle(); await run(pick([0, 500, 5e3, 30e3, 4 * MIN, 40 * MIN]));
  }
  // every device online again, with each account in turn
  for (const m of M) { m.offline = false; for (const t of [...m.tabs]) { if (t.screen && t.screen.sans.length && t.epoch === w.epoch[t.uid]) act.leave(t); } }
  await run(20 * MIN);
  const seen = {};
  for (let round = 0; round < 3; round++) for (const uid of ['u1', 'u2']) for (const m of M) {
    for (const t of [...m.tabs]) { t.o.send(); await run(MIN); t.coachAway(''); t.o.leave(); t.forgetAccount(); gone(t); }
    const p = open(m, uid); await run(20 * MIN); p.hears(); p.o.send(); await run(MIN); seen[uid + m.name] = p.o.list().filter(g => !g.unsure);
  }
  const why = `seed ${seed}\n${log.join('\n')}`;
  for (const uid of ['u1', 'u2']) {
    const st = (w.docs[uid] && w.docs[uid].epoch === w.epoch[uid] && w.docs[uid].st) || { games: {}, done: {} }, open = Object.values(st.games), list = Object.values(w.lists[uid]), now = x => x.uid === uid && x.epoch === w.epoch[uid];
    const texts = Object.values(st.done).flatMap(d => d.e.map(([t]) => t.split(' ')));
    const all = JSON.stringify([w.docs[uid] || null, w.lists[uid], seen[uid + 'A'], seen[uid + 'B']]), other = uid === 'u1' ? 'u2' : 'u1';
    assert.ok(!all.includes(`"${other}`) && !all.includes(` ${other}`), `${uid} sees a game of ${other}, ${why}`);
    for (const m of 'AB') assert.deepEqual(seen[uid + m].filter(begun).map(g => g.gid + g.sans).sort(), open.map(g => g.gid + g.sans).sort(), `device ${m} of ${uid} has other games than the account, ${why}`);
    for (const g of kept.filter(now)) assert.ok(open.some(o => holds(o.sans, g)) || texts.some(t => holds(t, g)), `${uid}: ${g.gid} ${g.sans} is gone, ${why}`);
    for (const e of ends.filter(now)) {
      assert.ok(!open.some(o => o.color === e.color && o.gid.split('_')[0] === e.gid.split('_')[0] && holds(e.sans, o)), `${uid}: ${e.gid} ${e.sans} ended and is open, ${why}`);
      if (!e.thrown && own(e) >= KEEP) { const n = list.filter(g => g.id.slice(COACH_ID.length).split('_')[0] === e.gid.split('_')[0] && holds(g.san, e)).length; assert.equal(n, 1, `${uid}: ${e.gid} ${e.sans} is ${n} times in the list, ${why}`); }
    }
  }
  return { kept: kept.length, ends: ends.length };
}

const only = process.env.CT_SEED, N = +(process.env.CT_SEEDS || 150);
test('random days on two devices with two accounts: nothing kept is lost, doubled, opened again or seen by the other account', async () => {
  const bad = []; let k = 0, e = 0;
  for (let s = only ? +only : 1; s <= (only ? +only : N); s++) try { const r = await days(s); k += r.kept; e += r.ends; } catch (err) { bad.push(err); if (!process.env.CT_ALL) break; }
  if (process.env.CT_ALL) { const c = {}; for (const b of bad) { const m = b.message.split('\n')[0].replace(/g\w+n\d+\S* \S+/, 'G').replace(/seed (\d+)/, '').trim(); (c[m] ||= []).push(/seed (\d+)/.exec(b.message)?.[1]); } console.log(Object.entries(c).map(([m, l]) => `${l.length} x ${m}: ${l.slice(0, 8)}`).join('\n')); }
  assert.ok(!bad.length, bad.length ? bad[0].message : '');
  console.log(`     ${k} kept places, ${e} endings`);
});
