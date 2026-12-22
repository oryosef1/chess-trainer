// The pure parts of Games and Learn (js/gamesui.js, js/learnui.js; docs/specs/2026-12-22-ui-plan.md, step 5)
import test from 'node:test';
import assert from 'node:assert/strict';
import { PAGE, shortOpening, searchGames, byDay, gamesHtml } from '../js/gamesui.js';
import { nextLearn } from '../js/learnui.js';
import { day } from '../js/day.js';

test('an opening in short: the family and up to two words of the variation, no moves', () => {
  assert.equal(shortOpening('Caro Kann Defense Exchange Variation 3...cxd5'), 'Caro Kann Defense: Exchange');
  assert.equal(shortOpening('Sicilian Defense Open Accelerated Dragon Modern Variation'), 'Sicilian Defense: Open Accelerated');
  assert.equal(shortOpening('Italian Game'), 'Italian Game');
  assert.equal(shortOpening('Ruy Lopez Opening with 3 Bb5'), 'Ruy Lopez Opening');
  assert.equal(shortOpening('Bird Opening 1...d5 2.Nf3'), 'Bird Opening');
  assert.equal(shortOpening(''), '');
  assert.equal(shortOpening(null), '');
});

const games = [
  { id: 'a', d: '2026-12-22', opp: 'Alpha', op: 'Italian Game' },
  { id: 'b', d: '2026-12-22', opp: 'Beta', op: 'Caro Kann Defense' },
  { id: 'c', d: '2026-12-21', opp: 'Gamma', op: 'Italian Game' },
  { id: 'd', d: '2026-12-21', opp: 'Delta', op: 'French Defense' },
  { id: 'e', d: '2026-12-20', opp: 'Epsilon', op: 'French Defense' },
];

test('search finds by the opponent or the opening, any case', () => {
  const ids = q => searchGames(games, q, g => g.op).map(g => g.id).join('');
  assert.equal(ids(''), 'abcde');
  assert.equal(ids('  '), 'abcde');
  assert.equal(ids('GAMM'), 'c');
  assert.equal(ids('french'), 'de');
  assert.equal(ids('zzz'), '');
});

test('the games by day, the newest first, a page at a time; a cut day keeps all its games for its score', () => {
  const r = byDay(games, 3, g => g.d);
  assert.deepEqual(r.groups.map(G => [G.d, G.gs.map(g => g.id).join(''), G.all.length]), [['2026-12-22', 'ab', 2], ['2026-12-21', 'c', 2]]);
  assert.equal(r.more, true);
  const all = byDay(games, PAGE, g => g.d);
  assert.equal(all.groups.length, 3);
  assert.equal(all.more, false);
  assert.deepEqual(byDay([], PAGE, g => g.d), { groups: [], more: false });
});

test('Games has one main button only when a game waits for review', () => {
  const html = (more = {}) => gamesHtml({ notices: '', review: null, panel: false, f: 'all', q: '', qLabel: 'Opponent or opening', list: '', empty: false, ...more });
  assert.equal((html().match(/t2main/g) || []).length, 0);
  assert.equal((html({ review: { rid: 'r1', opp: '<x>' } }).match(/t2main/g) || []).length, 1);
  assert.ok(html({ review: { rid: 'r1', opp: '<x>' } }).includes('&lt;x&gt;'));
  assert.ok(html({ empty: true }).includes('id="gimport"'));
  assert.ok(html({ empty: true }).includes('href="#analysis"') && !html({ empty: true }).includes('id="gfind"'));
});

const queues = () => ({
  calc: [{ id: 'calc', kind: 'calc', n: 3, act: 'calc' }],
  tactics: [{ id: 'missed', kind: 'missed', n: 4, act: 'rev' }],
  games: [{ id: 'last', kind: 'review', n: 1, urgent: true, first: true, href: '#game-x' }],
  endgames: [{ id: 'trd', kind: 'trd', n: 5, href: '#trades' }],
  lesson: [], openings: [{ id: 'cards', kind: 'card', n: 30, act: 'cards' }],
});

test('Learn asks the planner of Today, with the games left out: the next item is always a learning one', () => {
  const input = { hours: 5, queues: queues() };
  const n = nextLearn(input);
  assert.equal(n.kind, 'learn');
  assert.ok(n.label && n.why && n.entry);
  // a game that waits for review does not turn Learn's button into a review
  const at = Date.UTC(2026, 11, 22, 9);
  const waiting = { ...input, games: [{ id: 'g', rid: 'g', start: at, end: at + 1000, reviewed: false }] };
  assert.equal(day(waiting).next.kind, 'review');
  assert.equal(nextLearn(waiting).kind, 'learn');
});

test('Learn says done when the day has no learning left', () => {
  const input = { hours: 5, queues: queues(), done: { calc: 36000, tactics: 36000, games: 36000, openings: 36000, endgames: 36000, lesson: 36000 } };
  assert.equal(nextLearn(input), null);
});
