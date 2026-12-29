// An unfinished game against the coach on two devices (js/coachopen.js, docs/specs/2026-12-29-coach-sync.md). Each device here has its own storage and
// clock timers; the account is one document, written only in a transaction, as js/store.js openGames does. The games are made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeOpenGames, join, apartId, otherGame, KEEP_MS } from '../js/coachopen.js';
import { countCoach } from '../js/merge.js';

const T0 = 1.8e12, MIN = 60e3;
const LINE = 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6 Bb3 Ba7 h3 h6 Nbd2 Be6'.split(' ');
const json = x => JSON.parse(JSON.stringify(x));
const settle = async () => { for (let i = 0; i < 20; i++) await null; };

function world() {
  const w = { t: T0, timers: [], docs: {}, writes: 0, reads: 0 };
  w.run = async ms => {
    const end = w.t + ms;
    for (;;) {
      const next = w.timers.filter(x => x.at <= end).sort((a, b) => a.at - b.at)[0]; if (!next) break;
      w.timers.splice(w.timers.indexOf(next), 1); w.t = Math.max(w.t, next.at); next.f(); await settle();
    }
    w.t = end;
  };
  return w;
}
// a device: `disk` is its localStorage; reopen(uid) is a new page on it
function device(w, disk = new Map(), uid = 'u1', list = {}) {
  const d = { disk, list, offline: false, uid, ready: true, epoch: { now: 0, min: 0 }, hears: null, said: 0 };
  const storage = { getItem: k => (disk.has(k) ? disk.get(k) : null), setItem: (k, v) => disk.set(k, String(v)), removeItem: k => disk.delete(k) };
  const doc = () => w.docs[d.uid];
  d.o = makeOpenGames({
    storage: () => storage, uid: () => d.uid, key: (id = d.uid) => `ctCoach:${id}:app`, mirror: () => 'coachSave:app', now: () => w.t,
    later: (f, ms) => { const t = { f, at: w.t + ms }; w.timers.push(t); return t; }, cancel: t => { const i = w.timers.indexOf(t); if (i >= 0) w.timers.splice(i, 1); },
    finished: gid => (d.list[gid] ? [d.list[gid]] : []),
    remote: { ready: () => (d.uid ? d.ready : null), epoch: () => d.epoch,
      transact: async decide => { if (d.offline) throw Object.assign(new Error('offline'), { code: 'unavailable' }); w.reads++; const body = decide(json(doc() ?? null)); if (!body) return { wrote: false }; w.docs[d.uid] = json(body); w.writes++; return { wrote: true }; },
      watch: next => { d.hears = () => next(json(doc() ?? null)); return () => { d.hears = null; }; } },
  });
  d.look = async () => { const off = d.o.listen(() => d.said++); if (!d.offline) d.hears(); await settle(); return off; }; // (a page that shows the games is opened)
  d.play = (gid, n, more = {}) => { const g = { gid, color: 'w', mode: 'coached', sans: LINE.slice(0, n), at: ++w.t, ...more }; return d.o.put(g); };
  d.lens = () => d.o.list().map(g => [g.gid, g.sans.length]);
  d.reopen = (id = uid) => device(w, disk, id, list);
  return d;
}
const fork = (n, ...own) => [...LINE.slice(0, n), ...own];

test('started on one device, continued on the other: same move, settings, mistakes and clock', async () => {
  const w = world(), a = device(w), b = device(w);
  const more = { clock: '10', myTime: 431000, hisTime: 500000, curSpent: 7000, spent: [3, 4], strength: { weak: 900, window: 12 }, asked: 2, spotted: 1, swings: [{ ply: 6, drop: 22 }], left: { ply: 4, san: 'Bc4', bk: 'Bb5' } };
  a.play('g1', 8, more); await a.o.send();
  await b.look();
  const [g] = b.o.list(), { gid, color, mode, sans, at, ...rest } = g;
  assert.deepEqual([gid, color, mode, sans], ['g1', 'w', 'coached', LINE.slice(0, 8)]);
  assert.deepEqual(rest, more);
  b.play('g1', 12, more); await b.o.send(); await a.look();
  assert.deepEqual(a.lens(), [['g1', 12]]);
  assert.equal(a.said, 1);
});

test('the game on the screen: the longer copy comes in, never the shorter one', async () => {
  const w = world(), a = device(w), b = device(w);
  a.play('g1', 4); await a.o.send(); await b.look();
  b.play('g1', 8); await b.o.send(); await a.look();
  const here = n => ({ gid: 'g1', color: 'w', sans: LINE.slice(0, n) });
  assert.equal(a.o.ahead(here(4)).sans.length, 8);
  assert.equal(b.o.ahead(here(8)), null);
  a.play('g1', 4); await a.o.send(); // (an old page saves its shorter place again)
  assert.equal(w.docs.u1.games.g1.sans.length, 8);
});

test('both moved offline from the same position: both games stay, on both devices, under the same names', async () => {
  const w = world(), a = device(w), b = device(w);
  a.play('g1', 6); await a.o.send(); await b.look();
  a.offline = b.offline = true;
  a.play('g1', 0, { sans: fork(6, 'c3', 'Nf6') }); b.play('g1', 0, { sans: fork(6, 'b4', 'Bxb4', 'c3', 'Ba5') });
  await a.o.send(); await b.o.send();
  a.offline = b.offline = false;
  await a.o.send(); await b.o.send(); await a.look(); await b.look();
  assert.equal(a.lens().length, 2);
  assert.deepEqual(a.lens(), b.lens());
  assert.deepEqual(a.o.list().map(g => g.sans[6]).sort(), ['b4', 'c3']);
  // each goes on under its own name
  const other = b.o.list().find(g => g.sans[6] === 'b4');
  assert.match(other.gid, /^g1_/);
  const gid = b.o.put({ ...other, gid: 'g1', sans: [...other.sans, 'd4'], at: ++w.t });
  assert.equal(gid, other.gid);
  await b.o.send(); await a.look();
  assert.deepEqual(a.o.list().map(g => g.sans.length).sort((x, y) => x - y), [8, 11]);
});

test('only the reply after his last move differs: one game, not two', async () => {
  const w = world(), a = device(w), b = device(w);
  a.play('g1', 0, { sans: fork(6, 'c3', 'Nf6') }); await a.o.send();
  b.play('g1', 0, { sans: fork(6, 'c3', 'Qe7') }); await b.o.send(); await a.look();
  assert.equal(a.lens().length, 1);
});

test('finished on one device while the other still has it open: gone there too, and it does not come back', async () => {
  const w = world(), a = device(w), b = device(w);
  a.play('g1', 8); await a.o.send(); await b.look();
  assert.equal(b.lens().length, 1);
  a.play('g1', 10); await a.o.end({ gid: 'g1', color: 'w', sans: LINE.slice(0, 10) }, 1);
  await b.look();
  assert.deepEqual(b.lens(), []);
  assert.equal(b.o.ended({ gid: 'g1', color: 'w', sans: LINE.slice(0, 8) }), true);
  b.play('g1', 8); await b.o.send(); await a.look(); // (b's open page saves its old place once more)
  assert.deepEqual([a.lens(), b.lens(), w.docs.u1.games], [[], [], {}]);
});

test('resigned on one device, b was away the whole time: its old copy is not offered again', async () => {
  const w = world(), a = device(w), b = device(w);
  a.play('g1', 8); await a.o.send(); await b.look(); b.offline = true;
  await a.o.end({ gid: 'g1', color: 'w', sans: LINE.slice(0, 8) }, 0);
  b.play('g1', 8); await w.run(20 * MIN); b.offline = false;
  await b.reopen().o.send(); await b.look(); await a.look();
  assert.deepEqual([a.lens(), b.lens()], [[], []]);
});

test('ended on one device, played on from there offline on the other: the longer game stays open', async () => {
  const w = world(), a = device(w), b = device(w);
  a.play('g1', 8); await a.o.send(); await b.look(); b.offline = true;
  await a.o.end({ gid: 'g1', color: 'w', sans: LINE.slice(0, 8) }, 0);
  b.play('g1', 12); b.offline = false; await b.o.send(); await a.look();
  assert.deepEqual(a.lens(), [['g1', 12]]);
});

test('one game ended on two devices is counted once', async () => {
  const w = world(), a = device(w), b = device(w), sans = LINE.slice(0, 12);
  a.play('g1', 12); await a.o.send(); await b.look();
  await a.o.end({ gid: 'g1', color: 'w', sans }, 1); await b.look();
  const e = b.o.scoreOf('g1');
  assert.deepEqual([e.sans, e.score], [sans, 1]);
  const now = { games: 5, wins: 3, draws: 0, losses: 2 }; // (the settings, a's game in them already)
  const out = countCoach(now, [{ id: 'g1', coach: true, san: e.sans, end: Math.floor(e.at / 1000), score: e.score, rec: now }], { id: 'g1', san: sans, end: Math.floor(w.t / 1000) + 5, score: 1, mine: 6 });
  assert.equal(out.first, false);
  assert.equal(out.rec.games, 5);
  assert.equal(b.o.scoreOf('other'), null);
});

test('one game ended in two ways offline: the second gets its own name', () => {
  const x = { id: 'otb-coach-g1', coach: {}, color: 'w', san: fork(6, 'c3', 'Nf6') }, y = { ...x, san: fork(6, 'b4', 'Bxb4') };
  assert.match(otherGame(y, x), /^otb-coach-g1_\w+$/);
  assert.equal(otherGame(y, x), otherGame(y, x));
  assert.equal(otherGame({ ...x, san: LINE.slice(0, 6) }, x), null, 'the beginning of it: one game');
  assert.equal(otherGame({ ...x, coach: undefined }, y), null, 'not a coach game');
  assert.equal(apartId({ gid: 'g1', color: 'w', sans: fork(6, 'c3', 'Qe7') }, { sans: x.san }), null, 'only the reply differs');
});

test('a new game on one device while an old one is open on the other: both are there', async () => {
  const w = world(), a = device(w), b = device(w);
  a.play('g1', 8); await a.o.send();
  b.play('g2', 2); await b.o.send(); await a.look();
  assert.deepEqual(a.lens(), [['g2', 2], ['g1', 8]]);
  assert.deepEqual(b.lens(), a.lens());
  await b.o.end(b.o.list()[1]); await a.look(); // Discard drops that one alone
  assert.deepEqual(a.lens(), [['g2', 2]]);
});

test('a game with no move of his is not sent and does not pile up', async () => {
  const w = world(), a = device(w);
  a.play('g1', 1, { color: 'b' }); await w.run(5 * MIN); await a.o.send();
  assert.equal(w.writes, 0);
  a.play('g2', 1, { color: 'b' });
  assert.deepEqual(a.lens(), [['g2', 1]]);
});

test('an older version on the other device: its own game is not touched, comes along at the update, and its finished game closes ours', async () => {
  const w = world(), a = device(w), old = new Map();
  a.play('g1', 8); await a.o.send();
  old.set('coachSave:app', JSON.stringify({ gid: 'g7', color: 'w', mode: 'exam', sans: LINE.slice(0, 6), at: w.t })); // (version 104 wrote this, and reads nothing else)
  const b = device(w, old); await b.look();
  assert.deepEqual(b.lens().map(x => x[0]).sort(), ['g1', 'g7']);
  await b.o.send(); await a.look();
  assert.equal(a.lens().length, 2);
  // version 101 to 104 ended g7: only the games list says so
  a.list.g7 = LINE.slice(0, 10);
  assert.deepEqual(a.lens(), [['g1', 8]]);
  await a.o.send(); await b.look();
  assert.deepEqual(b.lens(), [['g1', 8]]);
  assert.equal(old.has('coachSave:app'), false, 'the old copy of the ended game is gone');
});

test('a place from before games had names still opens', () => {
  const w = world(), b = device(w, new Map([['coachSave:app', JSON.stringify({ color: 'w', mode: 'exam', sans: LINE.slice(0, 6) })]]));
  assert.equal(b.lens().length, 1);
  assert.deepEqual(b.lens(), b.lens());
});

test('signed out: kept on the device, nothing is sent', async () => {
  const w = world(), a = device(w, new Map(), '');
  a.play('g1', 8); await w.run(30 * MIN); await a.o.send();
  assert.deepEqual([a.lens(), w.writes, w.reads, w.timers.length], [[['g1', 8]], 0, 0, 0]);
});

test('offline: nothing is lost through a reload, and it goes when the network is back', async () => {
  const w = world(), a = device(w); a.offline = true;
  for (let n = 2; n <= 12; n += 2) { a.play('g1', n); await w.run(30e3); }
  const again = a.reopen(); again.offline = true;
  assert.deepEqual(again.lens(), [['g1', 12]]);
  assert.equal(again.o.unsent(), true);
  again.offline = false; await again.o.send();
  assert.equal(w.docs.u1.games.g1.sans.length, 12);
  assert.equal(again.o.unsent(), false);
});

test('a failed write is tried again by itself', async () => {
  const w = world(), a = device(w); a.offline = true;
  a.play('g1', 4); await w.run(MIN); a.offline = false; await w.run(10 * MIN);
  assert.equal(w.docs.u1.games.g1.sans.length, 4);
});

test('a move made while a write is on its way is sent after it', async () => {
  const w = world(), a = device(w);
  a.play('g1', 4); const p = a.o.send(); a.play('g1', 6); await p;
  assert.equal(a.o.unsent(), true);
  await w.run(10 * MIN);
  assert.equal(w.docs.u1.games.g1.sans.length, 6);
});

test('a second account on the same device sees nothing of the first, and the first finds its unsent game again', async () => {
  const w = world(), a = device(w); a.offline = true;
  a.play('g1', 8); a.disk.set('coachSave:app', JSON.stringify({ gid: 'g1', color: 'w', sans: LINE.slice(0, 8), at: w.t }));
  a.o.leave();
  const b = a.reopen('u2');
  assert.deepEqual(b.lens(), []);
  b.play('g2', 4); await b.o.send(); b.o.leave();
  assert.deepEqual(Object.keys(w.docs.u2.games), ['g2']);
  assert.equal(a.disk.has('ctCoach:u2:app'), false, 'all of it was sent: nothing stays');
  const back = a.reopen('u1'); await back.o.send();
  assert.deepEqual([back.lens(), Object.keys(w.docs.u1.games)], [[['g1', 8]], ['g1']]);
});

test('a second tab still open on the account before: its game goes to that account, not to the next one', async () => {
  const w = world(), a = device(w), tab = a.reopen('u1'), g = { gid: 'g1', color: 'w', sans: LINE.slice(0, 8), at: w.t };
  await a.o.send(); a.o.leave(); // (signed out in the first tab)
  tab.o.keepOld({ ...g, gid: tab.o.put(g) }); // (a move in the second one)
  const b = a.reopen('u2');
  assert.deepEqual(b.lens(), []);
  b.play('g2', 4); await b.o.send();
  assert.deepEqual(Object.keys(w.docs.u2.games), ['g2']);
  a.disk.delete('ctCoach:u1:app'); tab.o.keepOld(g); b.o.list(); // (only the copy for older versions is there: it is kept too)
  assert.deepEqual(a.reopen('u1').lens(), [['g1', 8]]);
});

test('a game an older version\'s sign-out left here: offered on this device, sent to no account until he goes on with it', async () => {
  const w = world(), a = device(w, new Map(), 'u2'), left = { gid: 'g1', color: 'w', sans: LINE.slice(0, 8), at: w.t };
  a.disk.set('coachSave:app', JSON.stringify(left)); a.o.unowned('coachSave:app');
  assert.deepEqual(a.lens(), [['g1', 8]]);
  a.play('g2', 4); a.o.keepOld({ gid: 'g2', color: 'w', sans: LINE.slice(0, 4), at: w.t }); await a.o.send(); a.o.leave();
  assert.deepEqual(Object.keys(w.docs.u2.games), ['g2']);
  const b = a.reopen('u1');
  assert.deepEqual(b.lens(), [['g1', 8]], 'still there for the one who left it');
  b.play('g1', 10); b.o.keepOld({ ...left, sans: LINE.slice(0, 10) }); await b.o.send();
  assert.deepEqual([b.lens(), w.docs.u1.games.g1.sans.length], [[['g1', 10]], 10]);
  // thrown away: gone here, and no account hears of it
  const c = device(w, new Map(), 'u3'); c.disk.set('coachSave:app', JSON.stringify(left)); c.o.unowned('coachSave:app');
  await c.o.end(c.o.list()[0]);
  assert.deepEqual([c.lens(), w.docs.u3], [[], undefined]);
});

test('a device whose clock is behind goes on: its clock and "play on" count, not the older copy\'s', async () => {
  const w = world(), a = device(w), b = device(w);
  a.play('g1', 8, { at: w.t + 86400e3, curSpent: 1000 }); await a.o.send(); await b.look();
  b.play('g1', 8, { curSpent: 60000, playOn: true }); await b.o.send(); await a.look();
  assert.deepEqual([a, b].map(d => [d.o.list()[0].curSpent, d.o.list()[0].playOn]), [[60000, true], [60000, true]]);
});

test('an erased profile: a device that was away does not bring its games back', async () => {
  const w = world(), a = device(w), b = device(w);
  a.play('g1', 8); await a.o.send(); await b.look();
  a.o.wipe(); delete w.docs.u1; b.epoch = { now: 1, min: 1 };
  assert.deepEqual([a.lens(), b.lens()], [[], []]);
  await b.o.send();
  assert.equal(w.docs.u1, undefined);
});

test('a week-old game is no longer offered', () => {
  const w = world(), a = device(w); a.play('g1', 8); w.t += KEEP_MS + 1;
  assert.deepEqual(a.lens(), []);
});

test('joining is the same in any order and again', () => {
  const g = (gid, sans, at) => ({ gid, color: 'w', sans, at });
  const s = [
    { games: { g1: g('g1', fork(6, 'c3', 'Nf6'), T0) }, done: {} },
    { games: { g1: g('g1', LINE.slice(0, 6), T0 + 1), g2: g('g2', LINE.slice(0, 2), T0) }, done: {} },
    { games: {}, done: { g2: { at: T0, e: [[LINE.slice(0, 4).join(' '), 1]] } } },
  ];
  const j = (a, b) => join(a, b, T0 + 5), all = j(j(s[0], s[1]), s[2]);
  assert.deepEqual(j(all, all), all);
  for (const [a, b, c] of [[0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) assert.deepEqual(j(j(s[a], s[b]), s[c]), all);
  assert.deepEqual(Object.keys(all.games), ['g1']);
});

// 40 moves of his; the document is written a handful of times, not 40
for (const [name, secs, hides, max] of [['30 seconds a move', 30, 0, 8], ['10 seconds a move', 10, 0, 6], ['5 to 60 seconds, the phone put away 3 times', null, 3, 8]]) test(`writes of a 40-move game: ${name}`, async () => {
  const w = world(), a = device(w), sans = []; let hid = 0;
  for (let k = 0; k < 40; k++) {
    sans.push(`m${2 * k}`, `m${2 * k + 1}`); a.o.put({ gid: 'g1', color: 'w', mode: 'exam', sans: [...sans], at: ++w.t }); await settle();
    if (hides && k % 13 === 12 && hid < hides) { hid++; await a.o.send(); }
    await w.run((secs ?? [5, 12, 60, 20, 8, 35][k % 6]) * 1000);
  }
  await a.o.end({ gid: 'g1', color: 'w', sans }, 1);
  console.log(`     ${name}: ${w.writes} writes`);
  assert.deepEqual(w.docs.u1.games, {});
  assert.ok(w.writes <= max, `${w.writes} writes`);
});
