// The opponents' names: none in the public files, read from Chess.com at run time and kept on the device alone (js/oppnames.js).
// Every name here is invented. No list of real names belongs in this file: the guard below goes by the shape of what a seed may hold.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lookUp, nameAll, nameGame, ownName, asStored, wanting, monthsOf, monthUrl, readMonth, namesIn } from '../js/oppnames.js';
import { gameKey, keyIndex, findSame, seedFresh, giveName } from '../js/sync.js';
import { nameless, writeSeed, NEUTRAL } from '../tools/seedlib.mjs';

const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const SEEDS = [['../data/games-seed.json', 'oryosef2030'], ['../data/games-seed-bi-p.json', 'bi-p']];
const FIELDS = new Set('id url end tc color result opp myElo oppElo eco term site san uci clk ev engine nodes v deep cls clsv lab labv labm anav thr skf skfv'.split(' '));

test('guard: a seed file names no opponent', () => {
  for (const [file, owner] of SEEDS) {
    const games = read(file);
    assert.ok(games.length > 200, file);
    const term = new RegExp(`^(Game drawn [a-z ]+|(${owner}|${NEUTRAL}) won( on time| by (resignation|checkmate)| - game abandoned))$`);
    for (const g of games) {
      // (no message quotes what it found: a failure must not print a name)
      assert.ok(g.opp === '', `${file} ${g.id}: opp is not empty`);
      assert.ok(term.test(g.term), `${file} ${g.id}: term names someone`);
      assert.ok(g.result === 'win' ? !g.term.startsWith(NEUTRAL) : !g.term.startsWith(owner), `${file} ${g.id}: term and result disagree`);
      const other = Object.keys(g).filter(k => !FIELDS.has(k));
      assert.equal(other.length, 0, `${file} ${g.id}: a new field (${other}): check that it names nobody, then list it here`);
    }
  }
});

test('guard: the tools write a seed without names, whatever they were handed', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ct-seed-'));
  try {
    const p = join(dir, 's.json');
    writeSeed(p, [{ id: '1', opp: 'Rival_One', result: 'resigned', term: 'Rival_One won by resignation' }, { id: '2', opp: 'rival2', result: 'win', term: 'me won on time' }, { id: '3', opp: 'x-y', result: 'agreed', term: 'Game drawn by agreement' }]);
    assert.deepEqual(JSON.parse(readFileSync(p, 'utf8')), [{ id: '1', opp: '', result: 'resigned', term: `${NEUTRAL} won by resignation` }, { id: '2', opp: '', result: 'win', term: 'me won on time' }, { id: '3', opp: '', result: 'agreed', term: 'Game drawn by agreement' }]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
  for (const t of ['seedgen', 'reclassify_seeds', 'repair_pv', 'quick_labels']) {
    const src = readFileSync(new URL(`../tools/${t}.mjs`, import.meta.url), 'utf8');
    assert.match(src, /writeSeed\((path|SEED|f\.path)\b/, t);
  }
});

/* ---------- reading the names ---------- */
const SEC = s => Math.round(Date.parse(s) / 1000);
const game = (id, at, more = {}) => ({ id, url: 'https://www.chess.com/game/live/' + id, end: SEC(at), color: 'w', result: 'resigned', opp: '', oppElo: 1500, term: `${NEUTRAL} won by resignation`, site: 'chess.com', san: ['e4', 'e5'], ...more });
const block = (id, at, white, black, term) => {
  const d = new Date(at * 1000).toISOString();
  return `[Event "Live Chess"]\n[Site "Chess.com"]\n[White "${white}"]\n[Black "${black}"]\n[EndDate "${d.slice(0, 10).replace(/-/g, '.')}"]\n[EndTime "${d.slice(11, 19)}"]\n[Termination "${term}"]\n[Link "https://www.chess.com/game/live/${id}"]\n\n1. e4 e5 0-1\n`;
};
const server = months => { const calls = []; return { calls, fetchText: async url => { calls.push(url); const m = url.match(/games\/(\d{4}\/\d{2})\/pgn$/)[1]; if (months[m] === 'down') throw new Error('status 503'); return months[m] || ''; } }; };
const run = async (games, months, kept = {}, more = {}) => { const s = server(months), saved = []; await lookUp({ games, user: 'me', fetchText: s.fetchText, kept, keep: k => saved.push(JSON.stringify(k)), ...more }); return { kept, calls: s.calls.map(u => u.slice(-11, -4)), saved }; };

test('a month file is read by its headers: his colour, the other name, the Termination', () => {
  const at = SEC('2026-12-05T10:00:00Z');
  const list = readMonth(block('11', at, 'Me', 'Rival_One', 'Rival_One won by resignation') + '\n' + block('12', at + 60, 'rival-two', 'me', 'me won on time') + '\n' + block('13', at + 90, 'a', 'b', 'a won on time'), 'me');
  assert.deepEqual(list.map(r => [r.id, r.color, r.opp, r.term]), [['11', 'w', 'Rival_One', 'Rival_One won by resignation'], ['12', 'b', 'rival-two', 'me won on time']]);
  // by id, by address, else by the second it ended and his colour; never by the time alone for the other colour
  const got = namesIn(list, [game('11', '2026-12-05T10:00:00Z'), game('p9', '2026-12-05T10:01:00Z', { color: 'b', url: '' }), game('p8', '2026-12-05T10:01:00Z', { color: 'w', url: '' })]);
  assert.deepEqual(Object.keys(got), ['11', 'p9']);
  assert.equal(monthUrl('a b', '2026/12'), 'https://api.chess.com/pub/player/a%20b/games/2026/12/pgn');
});

test('asked: one request a month, newest first, only the months with a nameless game; kept, and not asked again', async () => {
  const games = [game('1', '2026-10-10T10:00:00Z'), game('2', '2026-12-10T10:00:00Z'), game('3', '2026-12-11T10:00:00Z'), game('4', '2026-11-10T10:00:00Z', { opp: 'Known' }), game('li-5', '2026-09-10T10:00:00Z', { site: 'lichess' })];
  const months = Object.fromEntries([['2026/10', '1'], ['2026/12', '2 3']].map(([m, ids]) => [m, ids.split(' ').map(id => block(id, games.find(g => g.id === id).end, 'me', 'rival' + id, `rival${id} won by resignation`)).join('\n')]));
  const a = await run(games, months);
  assert.deepEqual(a.calls, ['2026/12', '2026/10']);
  assert.deepEqual(a.kept.n['2'], ['rival2', 'rival2 won by resignation']);
  assert.deepEqual(Object.keys(a.kept.n).sort(), ['1', '2', '3']);
  const b = await run(games, months, a.kept);
  assert.deepEqual(b.calls, []);
  assert.deepEqual(b.saved, []);
});

test('asked: a game at the turn of a month is looked for in the next file over; one that is nowhere is not asked about again', async () => {
  const games = [game('1', '2026-11-30T23:30:00Z'), game('2', '2026-11-15T10:00:00Z')];
  assert.deepEqual(monthsOf(games[0]), ['2026/11', '2026/11', '2026/12']);
  const a = await run(games, { '2026/12': block('1', games[0].end, 'me', 'rival1', 'rival1 won on time') });
  assert.deepEqual(a.calls, ['2026/11', '2026/12']);
  assert.deepEqual(a.kept.x, { 2: 1 });
  assert.deepEqual((await run(games, {}, a.kept)).calls, []);
  const other = await run(games, {}, a.kept, { user: 'someone-else' }); // another username: what was not found is asked about again
  assert.ok(other.calls.length > 0);
});

test('asked: a failed request stops the run, keeps what was read, and is tried again', async () => {
  const games = [game('1', '2026-12-10T10:00:00Z'), game('2', '2026-10-10T10:00:00Z')];
  const dec = block('1', games[0].end, 'me', 'rival1', 'rival1 won on time'), oct = block('2', games[1].end, 'me', 'rival2', 'rival2 won on time');
  const kept = {};
  await assert.rejects(run(games, { '2026/12': dec, '2026/10': 'down' }, kept), /503/);
  assert.deepEqual(Object.keys(kept.n), ['1']);
  assert.deepEqual(kept.x, {}); // nothing is given up on
  const again = await run(games, { '2026/10': oct }, kept);
  assert.deepEqual(again.calls, ['2026/10']);
  assert.deepEqual(Object.keys(kept.n).sort(), ['1', '2']);
});

test('a name read at run time is shown and never stored; one the game came with is the game\'s own', () => {
  const g = game('1', '2026-12-10T10:00:00Z'), own = game('2', '2026-12-10T11:00:00Z', { opp: 'Own_Name', term: 'Own_Name won on time' });
  assert.ok(wanting(g)); assert.ok(!wanting(own));
  assert.equal(nameAll([g, own], { 1: ['Read_Name', 'Read_Name won by resignation'], 2: ['Wrong', 'Wrong won on time'] }), 1);
  assert.deepEqual([g.opp, g.term, own.opp], ['Read_Name', 'Read_Name won by resignation', 'Own_Name']);
  assert.equal(ownName(g), ''); assert.equal(ownName(own), 'Own_Name');
  assert.deepEqual([asStored(g).opp, asStored(g).term], ['', `${NEUTRAL} won by resignation`]);
  assert.equal(asStored(own), own);
  assert.ok(!nameGame(g, 'Again'));
  assert.equal(g.opp, 'Read_Name');
});

/* ---------- the same game ---------- */
test('a copy with no name is the same game by its moves, its time, its colour and the opponent\'s rating', () => {
  const stored = game('p1', '2026-12-10T10:00:00Z', { opp: 'Rival_One' }), seed = game('1', '2026-12-10T10:20:00Z');
  assert.equal(findSame(keyIndex([stored]), seed), stored);
  assert.equal(findSame(keyIndex([seed]), stored), seed);
  for (const [why, more] of [['another hour', { end: seed.end + 3600 }], ['the other colour', { color: 'b' }], ['another rating', { oppElo: 1501 }], ['other moves', { san: ['d4'] }], ['no time', { end: 0 }]])
    assert.ok(!findSame(keyIndex([stored]), { ...seed, ...more }), why);
  // with a name on both sides, the name decides, as before
  assert.ok(!findSame(keyIndex([stored]), { ...seed, opp: 'Rival_Two' }));
  assert.ok(findSame(keyIndex([stored]), { ...seed, opp: 'Rival_One', oppElo: 1 }));
  assert.equal(gameKey(stored), gameKey(seed));
  const s = { ...seed };
  assert.ok(giveName(s, stored)); assert.equal(s.opp, 'Rival_One'); assert.equal(ownName(s), 'Rival_One');
  assert.ok(!giveName({ ...stored }, seed));
});

test('the real seeds: no game is there twice, and a named copy under another id finds its own game and no other', () => {
  for (const [file] of SEEDS) {
    const games = read(file);
    assert.equal(seedFresh(games, []).length, games.length, file);
    const idx = keyIndex(games);
    for (const g of games) assert.equal(findSame(idx, { ...g, id: 'p' + g.id, opp: 'Named_Copy', end: g.end + 300 })?.id, g.id, `${file} ${g.id}`);
    for (let i = 0; i < games.length; i++) assert.ok(!findSame(keyIndex(games.slice(0, i)), games[i]), `${file} ${games[i].id}`);
  }
});

const BACKUP = process.env.CT_BACKUP;
test('the backup over the seed: every stored game shows once', { skip: !BACKUP && 'CT_BACKUP is not set' }, () => {
  const seed = read('../data/games-seed.json'), mine = JSON.parse(readFileSync(BACKUP, 'utf8')).games.filter(g => !g.pending && g.san);
  const all = [...mine, ...seedFresh(seed, mine).filter(g => !mine.some(m => m.id === g.id))];
  let twice = 0;
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j];
    if (a.color === b.color && Math.abs(a.end - b.end) < 3600 && a.san.join(' ') === b.san.join(' ')) twice++;
  }
  assert.equal(twice, 0);
});

test('nameless keeps a name out of the term of a game the owner did not win, and leaves his own', () => {
  assert.equal(nameless({ result: 'loss', term: 'Some-One_1 won - game abandoned' }).term, `${NEUTRAL} won - game abandoned`);
  assert.equal(nameless({ result: 'win', term: 'owner won by checkmate' }).term, 'owner won by checkmate');
});
