// The second profile's seed (data/games-seed-bi-p.json): the app loads it for 'bi-p' only (js/app.js SEEDS, loadSeed), and every game the Chess.com import
// would pull for him is in it, analysed, so the phone never analyses them. Takeover = the import finds each game already in the list (by its
// Chess.com id, or by opponent and moves), so nothing is queued and no engine runs. The same through the app itself: e2e/seed.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pickNew, seedFresh, splitPgn, keyIndex, findSame, gameKey } from '../js/sync.js';
import { nameless } from '../tools/seedlib.mjs';
import { fensOf, classifyGame, CLSV } from '../js/core.js';
import { LABV } from '../js/review.js';
import { ANAV } from '../js/pv.js';
import { parseGame } from '../tools/seedlib.mjs';

const seed = JSON.parse(readFileSync(new URL('../data/games-seed-bi-p.json', import.meta.url), 'utf8'));
const pgns = splitPgn(readFileSync(new URL('./fixtures/bini-dec-games.pgn', import.meta.url), 'utf8')); // five real games of his, as Chess.com sends them
const parse = b => parseGame(b, 'bi-p', 'blitz');

test('the seed holds every game of his December the import pulls (rapid and blitz), up to the day it was made', () => {
  const ids = new Set(seed.map(g => g.id));
  assert.equal(ids.size, seed.length, 'no id twice');
  assert.ok(seed.length >= 580, 'the old rapid games (Oct to Dec 13) and the December blitz and rapid: ' + seed.length);
  const newest = Math.max(...seed.map(g => g.end));
  assert.ok(newest >= Date.parse('2026-12-18T12:00:00Z') / 1000, 'it reaches the 18th: ' + new Date(newest * 1000).toISOString());
  const dec = seed.filter(g => g.end >= Date.parse('2026-12-01T00:00:00Z') / 1000);
  assert.ok(dec.length >= 380, "December: 384 rapid and blitz games on the day it was made: " + dec.length);
  assert.ok(dec.some(g => parseInt(g.tc, 10) === 180) && dec.some(g => parseInt(g.tc, 10) === 600), 'blitz and rapid');
});
test('takeover: the import of his recent games finds every one already in the list and queues nothing', () => {
  const fresh = parse(pgns[0]); assert.ok(fresh, 'the fixture reads');
  const games = seed.map(g => ({ ...g })); // what the app has after loadSeed (its games, by id)
  const r = pickNew(pgns.join('\n\n'), parse, games, []);
  assert.equal(r.read, pgns.length);
  assert.equal(r.fresh.length, 0, 'nothing new to analyse: ' + r.fresh.map(g => g.id));
  assert.equal(r.dups.length, pgns.length, 'each is a game the app has');
  for (const b of pgns) { const g = parse(b); const have = games.find(x => x.id === g.id); assert.ok(have, 'by its Chess.com id: ' + g.id); assert.equal(gameKey(have), gameKey(g), 'and the same moves'); assert.ok(have.ev.length === have.san.length + 1, 'with its analysis'); }
});
test('takeover: a game stored by an earlier import (its id) is the seed game, whatever the id, when the moves and opponent match', () => {
  const g = parse(pgns[0]), s = seed.find(x => x.id === g.id);
  const other = { ...s, id: 'p' + g.id.slice(0, 6) };           // the same game pasted: its own id
  assert.equal(seedFresh([s], [other]).length, 0, 'loadSeed adds it once');
  assert.ok(findSame(keyIndex([other]), g), 'and an import of it is the same game');
});
test('every seed game is analysed to the end, classified, labelled and stamped with this version of the rules', () => {
  for (const g of seed) {
    assert.equal(g.ev.length, g.san.length + 1, g.id + ' has an evaluation for every position');
    assert.equal(g.anav, ANAV, g.id + ' lines'); assert.equal(g.clsv, CLSV, g.id + ' classification'); assert.equal(g.labv, LABV, g.id + ' labels');
    assert.ok(g.cls && Array.isArray(g.cls.events), g.id + ' has its classification'); assert.ok(typeof g.labm === 'string', g.id + ' has its move labels');
  }
});
test('the games made for this seed have what the import makes, a deep check and his threats', () => {
  const recent = seed.filter(g => g.end >= Date.parse('2026-12-14T00:00:00Z') / 1000);
  assert.ok(recent.length >= 100, 'the days after the old seed: ' + recent.length);
  for (const g of recent) { assert.ok(g.thr && g.thr.done, g.id + ' has its threat searches'); assert.equal(g.site, 'chess.com'); assert.ok(g.url.endsWith(g.id), 'its url is its Chess.com link'); }
  for (const g of seed.slice().sort((a, b) => b.end - a.end).slice(0, 40)) { // the newest games are deep-checked like the app does (DEEP_AUTO 30)
    assert.ok(g.deep && g.deep.r >= 3 && g.deep.nodes >= 2000000, g.id + ' is deep-checked (rule 3, 2M nodes)');
    assert.ok(g.ev.some(e => e && e.d), g.id + ' has deep positions');
  }
  const r = nameless(parse(pgns[0])), s = seed.find(x => x.id === r.id); // (the seed files name no opponent)
  for (const k of ['id', 'url', 'end', 'tc', 'color', 'result', 'opp', 'myElo', 'oppElo', 'eco', 'term', 'site', 'san', 'uci', 'clk']) assert.deepEqual(s[k], r[k], 'the import and the seed agree on ' + k);
});
test('a game of the seed is read back as the moves it has (fensOf, classifyGame run on it)', () => {
  const g = seed.find(x => x.end > Date.parse('2026-12-17T00:00:00Z') / 1000);
  assert.equal(fensOf(g).length, g.san.length + 1);
  assert.ok(classifyGame(g).events.length >= 0);
});
test('a game from a set-up position (an arena game) is left out by the import and by the seed tool: its moves are not from the start', () => {
  const b = pgns[0].replace('[Result', '[SetUp "1"]\n[FEN "rnbqkb1r/pppppppp/5n2/6B1/3P4/8/PPP1PPPP/RN1QKBNR b KQkq - 2 2"]\n[Result');
  assert.equal(parse(b), null);
  const src = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(src.slice(src.indexOf('function parsePgn(pgn)'), src.indexOf('async function runImport(text)')), /\\\[FEN "\/\.test\(pgn\)\) return null/, 'the app reads it the same way');
  assert.ok(!seed.some(g => { try { fensOf(g); return false; } catch (e) { return true; } }), 'every seed game plays from the start');
});
test('a game queued before the seed had it leaves the queue: by id, or as the same game under another id; the others stay', async () => {
  const { seedQueued, queuedOwn } = await import('../js/sync.js');
  const strip = g => ({ ...g, ev: [], pending: true });
  const five = seed.slice(0, 5), other = { ...seed[7], id: 'p' + seed[7].id.slice(0, 6) }, outsider = { ...seed[9], id: 'zz', end: seed[9].end + 3 * 86400 };
  const queue = [...five.map(strip), strip(other), strip(outsider)];
  const m = seedQueued(seed, queue);
  assert.equal(m.size, 6, 'five by id and one as the same game under another id');
  for (const g of five) assert.equal(m.get(g).id, g.id);
  assert.equal(m.get(seed[7]).id, other.id, 'a pasted copy is the seed game');
  assert.ok(![...m.values()].includes(queue[6]), 'a game that is not in the seed stays');
  assert.equal(seedQueued(seed, []).size, 0);
  // what he had of his own on the queued copy is kept, what the import and the analysis made is not
  const q = { ...strip(five[0]), tag: 'kept', engine: 'x', nodes: [1], anav: 1 };
  assert.deepEqual(queuedOwn(q, five[0]), { tag: 'kept' });
});
