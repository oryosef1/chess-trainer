// A finished game against the coach or a bot, kept for review (docs/specs/2026-12-30-coach-games-kept.md): what is saved, and that no count
// of his play takes it. app.js's own functions run over stand-ins. The games here are made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as OTB from '../js/otb.js';
import { deepAuto, quickBatch, runState, pastFirstRun, threatsFirst, pickFresh, exportable, splitSaved } from '../js/sync.js';
import * as PGN from '../js/pgn.js';
import { gameLink, read as readLink } from '../js/gamelink.js';
import { addNote } from '../js/cards.js';
import { coachBeats, countCoach } from '../js/merge.js';
import { gameHeaders } from '../js/pgn.js';
import { Chess } from '../lib/chess.js';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const app = read('js/app.js');
const ucis = text => { const c = new Chess(); return text.split(' ').map(s => c.move(s).lan); };
const MOVES = ucis('e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Nf6 O-O d6');
const coachGame = (more = {}) => OTB.makeCoachGame({ gid: 'g1', ucis: MOVES, color: 'w', score: 0, said: 'You resigned.', level: 900, mode: 'coach', now: 2000, ...more });

test('the record: a typed game with the coach fields, one id for one game', () => {
  const g = coachGame({ clock: '600', mode: 'exam' });
  assert.deepEqual([g.id, g.otb, g.opp, g.oppElo, g.myElo, g.color, g.result, g.term, g.end, g.url, g.tc], ['otb-coach-g1', true, 'Coach', 900, 0, 'w', 'loss', 'resigned', 2000, '', '']);
  assert.deepEqual(g.coach, { mode: 'exam', clock: '600' });
  assert.deepEqual([g.san.length, g.uci.length, g.ev.length], [10, 10, 0]);
  assert.equal(coachGame({ now: 9999 }).id, g.id, 'ending the same game again writes the same document');
  assert.notEqual(coachGame({ gid: 'g2' }).id, g.id, 'the same moves in another game are another game');
  assert.deepEqual(coachGame({ bot: 'weak', opp: 'Name', full: true }).coach, { mode: 'coach', clock: null, full: true, bot: 'weak' });
});

test('how it ended: the board first, else what was said', () => {
  const mate = ucis('e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#');
  assert.equal(coachGame({ ucis: ucis('f3 e5 g3 d6 a3 a6 h3 h6 g4 Qh4#'), score: 0 }).term, 'checkmate');
  assert.equal(coachGame({ said: 'Black is out of time: you win on time.', score: 1 }).term, 'time');
  assert.equal(coachGame({ said: 'Draw by repetition.', score: 0.5 }).result, 'agreed');
  assert.equal(coachGame({ said: 'Draw by repetition.', score: 0.5 }).term, 'repetition');
  assert.equal(coachGame({ score: 1, said: '' }).result, 'win');
  assert.equal(coachGame({ ucis: mate, score: 1 }), null, 'four moves of his');
});

test('under five moves of his it is not kept, for either colour', () => {
  assert.equal(coachGame({ ucis: MOVES.slice(0, 8), color: 'w' }), null);
  assert.ok(coachGame({ ucis: MOVES.slice(0, 9), color: 'w' }));
  assert.equal(coachGame({ ucis: MOVES.slice(0, 9), color: 'b' }), null);
  assert.ok(coachGame({ ucis: MOVES, color: 'b' }));
});

// games the site brought, and one against the coach, the newest of all
const real = (id, end, more = {}) => ({ id, end, color: 'w', result: 'loss', tc: '600', url: 'https://example.org/' + id, san: ['e4', id], uci: ['e2e4'], ...more });
const COACH = coachGame();

test('the waiting queue: a coach game takes no place in an import', () => {
  const games = Array.from({ length: 3 }, (_, i) => real('r' + i, 100 + i)), coach = Array.from({ length: 60 }, (_, i) => ({ ...COACH, id: 'otb-coach-' + i, end: 3000 + i }));
  assert.equal(deepAuto(games[0], games, coach, 3), true, 'sixty newer coach games do not push his game out of the deep check');
  assert.equal(pastFirstRun(games[0], games, coach), false);
  assert.equal(threatsFirst(games[0], games, coach), false);
  assert.equal(quickBatch([...coach, ...games], []), null, 'and do not make a long import');
  const long = Array.from({ length: 12 }, (_, i) => real('q' + i, 500 - i));
  assert.ok(![...quickBatch([COACH, ...long], [])].includes(COACH.id));
  assert.equal(runState(games, [COACH]), null);
  assert.deepEqual(runState([real('n', 9000)], [COACH, real('w', 200)]), { ready: 1, later: 1 });
});

test('a game a site brings is never taken for a coach game with the same moves', () => {
  const site = real('s1', COACH.end, { san: COACH.san, uci: COACH.uci, opp: 'someone' });
  assert.deepEqual(pickFresh([site], [COACH], []).fresh.map(g => g.id), ['s1']);
  assert.deepEqual(pickFresh([site], [], [COACH]).fresh.map(g => g.id), ['s1']);
});

test('the backup file keeps it, and the shared PGN names what it was', () => {
  assert.deepEqual(exportable([COACH], new Set()), []);
  assert.match(app, /games: \[\.\.\.exportable\(S\.games, S\.imported\), \.\.\.S\.coachGames\.filter\(g => !g\.pending\)\]/);
  assert.equal(Object.fromEntries(gameHeaders({ ...COACH, rid: 'x' })).Event, 'Coach game');
  assert.deepEqual(splitSaved([{ ...COACH, pending: true }]).queue.map(g => g.id), [COACH.id], 'a waiting one is analysed after a reload');
});

/* ---- app.js ---- */
function cut(start) {
  const a = app.indexOf(start);
  assert.ok(a >= 0, start);
  const eol = app.indexOf('\n', a), line = app.slice(a, eol);
  return line.endsWith('{') ? app.slice(a, app.indexOf('\n}\n', a) + 3) : app.slice(a, eol + 1);
}
function page() {
  const S = { games: [], coachGames: [], queue: [], byId: {}, byRid: {}, cls: {}, labels: {}, labm: {}, skf: {}, imported: new Set(), meta: {}, gamesV: 0 };
  const xp = [];
  const names = { S, LABV: 1, LABELS: [], QK: { todo: new Set() }, classifyGame: () => ({ score: 0, events: [] }), setLabels: () => {}, setSkill: () => {}, nBl: () => 0, addXP: n => xp.push(n),
    SX: { SK: { factsFresh: () => false } }, PL: { reviewsItself: () => false }, wantGame: () => true, gamesMode: () => null };
  const fns = ['function addGame(', 'const beforeProfile', 'const isRated', 'const ratedGames', 'const siteGames', 'function weekPool(', 'const unfinished', 'const finishXP'];
  const api = new Function(...Object.keys(names), `${fns.map(cut).join('\n')}\nreturn { addGame, ratedGames, siteGames, weekPool, unfinished, finishXP };`)(...Object.values(names));
  return { S, xp, ...api };
}

test('in the app it is held apart from his games, and the queue readers leave it out', () => {
  const p = page(), mine = real('r1', 1000);
  p.addGame(mine); p.S.imported.add('r1');
  const done = coachGame();
  p.addGame(done);
  p.S.imported.add(done.id); // (even if something marked it as imported)
  p.S.queue.push({ ...coachGame({ gid: 'w' }), pending: true });
  assert.deepEqual(p.S.games.map(g => g.id), ['r1']);
  assert.deepEqual(p.S.coachGames.map(g => g.id), [done.id]);
  assert.equal(p.S.byId[done.id], done, 'its review finds it');
  assert.deepEqual(p.ratedGames().map(g => g.id), ['r1']);
  assert.deepEqual(p.siteGames().map(g => g.id), ['r1']);
  assert.deepEqual(p.weekPool().map(g => g.id), ['r1']);
  assert.deepEqual(p.unfinished(), [], 'the weekly report does not wait for it');
  p.finishXP(done);
  assert.deepEqual(p.xp, []);
  p.finishXP(mine);
  assert.equal(p.xp.length, 1);
});

// Every count of his play (rating, results, time and tilt, usual mistakes, weekly report, openings, personal bot, scouting, the day's games)
// reads S.games, so the guards are: nothing else puts a coach game there, and only these functions ever look at the coach's list.
test('nothing puts a coach game among his games', () => {
  const writes = [...app.matchAll(/S\.games(?:\.(push|unshift|splice|concat)\(| = (?!=)([^;\n]*))/g)];
  for (const [all, method, value] of writes) {
    assert.equal(method, undefined, all);
    assert.match(value, /^(\[\]|S\.games\.filter\()/, all);
  }
  assert.equal(app.split('(g.coach ? S.coachGames : S.games).push(g)').length, 2);
});

test('only these read the coach games', () => {
  let fn = '';
  const readers = new Set();
  for (const line of app.split('\n')) {
    fn = /^(?:export )?(?:async )?(?:function|const|let) (\w+)/.exec(line)?.[1] || fn;
    if (/S\.coachGames/.test(line)) readers.add(fn);
  }
  assert.deepEqual([...readers].sort(), [
    'addGame', 'anaBoard', 'backupJson', 'dropBroken', 'forgetTyped', 'gameList', // (keeping, taking a damaged one out, the file, delete, the Games list)
    'loadBackupMemory', 'mergeServer', 'restResume', 'reviewTyped', // (loading, the check left half done, "already kept")
    'forgetCopy', 'thrCatchUp', 'vGames', // (forgetCopy: a game another tab or device ended takes this page's copy's place)
  ].sort());
  for (const f of ['js/stats.js', 'js/weekly.js', 'js/persbot.js', 'js/scout.js', 'js/day.js', 'js/plan.js', 'js/roast.js']) assert.doesNotMatch(read(f), /coachGames/, f);
});

test('the cloud job does not analyse it', () => {
  const job = read('tools/cloud/analyze.mjs');
  assert.match(job, /!g\.coach && /);
  assert.match(job, /SLIM = \[[^\]]*'coach'/);
});

// Shared, it says what it was: never the name of the player a bot copies, never a rating (the sheet, the link, the PGN, the file name).
test('shared: a game against a bot is against "Bot", a coach game against "Coach"', () => {
  const he = { Bot: 'בוט', Coach: 'מאמן' };
  const fns = new Function('PGN', 'trNow', 'oppName', `${cut('const shareWho')}${cut('const linkHeaders')}return { shareWho, linkHeaders };`);
  for (const [bot, name] of [['cc', 'Bot'], ['weak', 'Bot'], [null, 'Coach']]) {
    for (const color of ['w', 'b']) {
      const g = coachGame({ color, opp: bot ? 'some_real_user' : 'Coach', level: 1234, bot }), head = PGN.gameHeaders(g, { me: 'me_user', score: 0 }), h = Object.fromEntries(head);
      assert.deepEqual([h.White, h.Black], color === 'w' ? ['me_user', name] : [name, 'me_user']);
      assert.equal(h.WhiteElo ?? h.BlackElo, undefined, 'no rating');
      assert.equal(h.Event, `${name} game`);
      assert.equal(PGN.fileName(g, 'me_user').replace(/-\d{4}.*$/, ''), `me_user-vs-${name}`);
      for (const tr of [s => s, s => he[s] || s]) assert.equal(fns(PGN, tr, x => x).shareWho(g, 'me_user'), `me_user vs ${tr(name)}`);
      const link = gameLink({ headers: fns(PGN, s => s, x => x).linkHeaders(g, 'me_user', head), san: g.san }, 'https://example.org/'), back = readLink(link.split('#g=')[1]);
      assert.deepEqual([back.white, back.black, back.whiteElo, back.blackElo], [...(color === 'w' ? ['me_user', name] : [name, 'me_user']), '', '']);
      assert.doesNotMatch(JSON.stringify([head, back, PGN.fileName(g, 'me_user')]), /some_real_user|1234/);
    }
  }
  const real1 = { ...real('r1', 100), opp: 'someone', oppElo: 900 };
  assert.equal(Object.fromEntries(PGN.gameHeaders(real1, { me: 'me_user' })).BlackElo, 900, 'a game of his keeps its names and ratings');
});

test('a note an older version made from a coach game is not shown, is dropped, and counts for nothing', () => {
  const S = { meta: { devs: { a: { gid: 'otb-coach-x', end: 5, n: 3 }, b: { gid: '123', end: 4, n: 1 } } } };
  const api = new Function('S', 'isCoachId', 'typedGone', `${cut('const noteOf')}${cut('function dropCoachNotes(')}return { noteOf, dropCoachNotes };`)(S, OTB.isCoachId, () => false);
  const reg = { cards: new Set(['a', 'b']) };
  assert.equal(api.noteOf(reg, 'a', {}), null);
  assert.equal(api.noteOf(reg, 'b', {}).gid, '123');
  const devs = structuredClone(S.meta.devs);
  assert.equal(addNote(devs, 'a', { gid: '456', end: 3 }), true);
  assert.deepEqual([devs.a.gid, devs.a.n], ['456', 1], 'a game of his after it: one game, shown as new');
  assert.equal(api.dropCoachNotes(), true);
  assert.deepEqual(Object.keys(S.meta.devs), ['b']);
  assert.equal(api.dropCoachNotes(), false, 'nothing to save the next time');
});

test('one game ended twice: the longer ending is the game, and the record counts it once', () => {
  const short = coachGame(), long = coachGame({ ucis: [...MOVES, ...ucis('e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Nf6 O-O d6 c3 a6').slice(10)], score: 1, now: 2100 });
  assert.equal(long.id, short.id);
  assert.deepEqual([coachBeats(long, short), coachBeats(short, long), coachBeats(short, { ...short }), coachBeats({ ...short, end: 9999 }, short)], [true, false, false, false]);
  assert.equal(coachBeats({ ...short, san: [...short.san.slice(0, -1), 'a6'], end: 2001 }, short), true, 'other moves of one length: the later');
  const zero = { games: 0, wins: 0, draws: 0, losses: 0 }, loss = { id: 'g1', san: short.san, end: 2000, score: 0 }, win = { id: 'g1', san: long.san, end: 2100, score: 1 };
  const a = countCoach(zero, [], loss);
  assert.deepEqual([a.first, a.rec.games, a.rec.losses], [true, 1, 1]);
  for (const meta of [a.rec, zero]) { // (the other tab's settings, or settings that have not heard of it yet)
    const b = countCoach(meta, a.seen, win);
    assert.deepEqual([b.first, b.rec.games, b.rec.wins, b.rec.losses], [false, 1, 1, 0]);
    assert.deepEqual(countCoach(b.rec, b.seen, loss).rec, b.rec, 'the shorter one after it changes nothing');
  }
  assert.deepEqual(countCoach(a.rec, a.seen, loss).rec, a.rec, 'the same ending again (a page closed in between)');
  assert.deepEqual(countCoach(zero, [], { ...loss, mine: false }).rec, zero, 'a bot of a player is not on the coach\'s record');
  const next = countCoach(a.rec, a.seen, { ...loss, id: 'g2' });
  assert.equal(next.rec.games, 2);
});

test('app.js imports every function of the modules this feature touches that it calls', async () => {
  const src = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const imported = new Set([...src.matchAll(/^import (?:\* as \w+|\{([^}]*)\}|\w+) from/gm)].flatMap(m => (m[1] || '').split(',').map(x => x.trim().split(/\s+as\s+/).pop())));
  const code = src.replace(/\/\/.*$/gm, '');
  for (const mod of ['otb', 'merge', 'pgn']) for (const [name, v] of Object.entries(await import(`../js/${mod}.js`))) {
    if (typeof v !== 'function' || imported.has(name) || new RegExp(`(function|const|let) ${name}\\b`).test(code)) continue;
    assert.doesNotMatch(code, new RegExp(`(?<![.\\w$])${name}\\(`), `js/app.js calls ${name} (js/${mod}.js) without importing it`);
  }
});
