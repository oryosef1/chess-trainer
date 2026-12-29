// A finished game against the coach or a bot, kept for review (docs/specs/2026-12-30-coach-games-kept.md): what is saved, and that no count
// of his play takes it. app.js's own functions run over stand-ins. The games here are made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as OTB from '../js/otb.js';
import { deepAuto, quickBatch, runState, pastFirstRun, threatsFirst, pickFresh, exportable, splitSaved } from '../js/sync.js';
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
    'addGame', 'anaBoard', 'backupJson', 'forgetTyped', 'gameList', // (keeping, the file, delete, the Games list)
    'loadBackupMemory', 'mergeServer', 'restResume', 'reviewTyped', // (loading, the check left half done, "already kept")
    'takeTheirs', 'thrCatchUp', 'vGames',
  ].sort());
  for (const f of ['js/stats.js', 'js/weekly.js', 'js/persbot.js', 'js/scout.js', 'js/day.js', 'js/plan.js', 'js/roast.js']) assert.doesNotMatch(read(f), /coachGames/, f);
});

test('the cloud job does not analyse it', () => {
  const job = read('tools/cloud/analyze.mjs');
  assert.match(job, /!g\.coach && /);
  assert.match(job, /SLIM = \[[^\]]*'coach'/);
});
