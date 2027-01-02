// Games by opening (docs/specs/2027-01-01-games-by-opening.md, js/byopening.js), on the seed games.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as BO from '../js/byopening.js';
import { labelsOf, compactLabels } from '../js/roast.js';
import { labelGame } from '../js/review.js';
import { resultScore, cpOf } from '../js/core.js';
import { Chess } from '../lib/chess.js';
import { splitOf } from '../js/desk.js';

const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const seed = () => read('../data/games-seed.json').sort((a, b) => b.end - a.end);
const games = seed();
const openings = read('../data/openings.json');
const scoreOf = g => resultScore(g.result);
const codeOf = g => g.labm || compactLabels(labelsOf(g));
const rows = BO.rowsOf(games, { openings, scoreOf });
const row = (color, name) => rows.find(r => r.color === color && r.name === name);

test('every game is in exactly one row, and the counts and scores are the ones counted by hand', () => {
  const seen = rows.flatMap(r => r.games.map(g => g.id));
  assert.equal(seen.length, games.length);
  assert.equal(new Set(seen).size, games.length);
  assert.ok(rows.every(r => r.games.every(g => g.color === r.color) && r.n === r.games.length && r.counted === r.w + r.d + r.l && r.counted === r.n));
  // counted from the site's own text of the opening, not through byopening.js
  for (const [color, name, slug] of [['b', 'Scandinavian Defense', 'Scandinavian-Defense'], ['w', 'Scotch Game', 'Scotch-Game'], ['b', 'Alekhine\'s Defense', 'Alekhines-Defense'],
    ['w', 'Italian Game', '(Italian|Giuoco-Piano)-Game'], ['w', 'Sicilian Defense', '([A-Za-z]+-)?Sicilian-Defense']]) {
    const mine = games.filter(g => g.color === color && new RegExp(`^${slug}(?=$|-|\\.)`).test(g.eco || ''));
    const r = row(color, name);
    assert.ok(r && mine.length, name);
    const n = s => mine.filter(g => scoreOf(g) === s).length;
    assert.deepEqual([r.n, r.w, r.d, r.l], [mine.length, n(1), n(0.5), n(0)], name);
    assert.equal(r.pct, Math.round((n(1) + n(0.5) / 2) / mine.length * 100), name);
  }
  // most played first
  assert.ok(rows.every((r, i) => !i || rows[i - 1].n >= r.n));
});

test('a game whose result does not count is listed and not scored', () => {
  const gone = row('w', 'Scotch Game').games[0];
  const r = BO.rowsOf(games, { openings, scoreOf, isVoid: g => g === gone }).find(x => x.name === 'Scotch Game' && x.color === 'w');
  assert.equal(r.n, row('w', 'Scotch Game').n);
  assert.equal(r.counted, r.n - 1);
  assert.deepEqual(BO.tally([gone], scoreOf, () => true), { n: 1, counted: 0, w: 0, d: 0, l: 0, pct: null });
});

test('names are written properly, and one opening is one row whatever the site calls it', () => {
  const n = raw => BO.infoOfName(raw).name, k = raw => BO.infoOfName(raw).key;
  assert.equal(n('Alekhines Defense Scandinavian Variation'), 'Alekhine\'s Defense');
  assert.equal(n('Kings Indian Defense Makogonov Variation'), 'King\'s Indian Defense');
  assert.equal(n('Queens Gambit Declined'), 'Queen\'s Gambit');
  assert.equal(n('Caro Kann Defense Advance Short Variation with 4 Nf3...e6'), 'Caro-Kann Defense');
  assert.equal(n('Grunfeld Defense'), 'Grünfeld Defense');
  assert.equal(n('Vant Kruijs Opening'), 'Van \'t Kruijs Opening');
  assert.equal(k('Caro-Kann Defense Exchange Variation'), k('Caro Kann Defense'));
  assert.equal(k('Queen\'s Gambit Declined: Exchange Variation'), k('Queens Gambit Declined'));
  assert.equal(k('King\'s Pawn Game'), k('Kings Pawn Opening'));
  assert.equal(k('Petrov\'s Defense'), k('Petrovs Defense Classical Variation'));
  assert.deepEqual([n('Giuoco Piano Game Center Attack'), BO.infoOfName('Giuoco Piano Game Center Attack').variation], ['Italian Game', 'Giuoco Piano Center Attack']);
  assert.deepEqual([n('Alapin Sicilian Defense...4.d4 cxd4'), BO.infoOfName('Alapin Sicilian Defense...4.d4 cxd4').variation], ['Sicilian Defense', 'Alapin']);
  assert.equal(BO.infoOfName('Sicilian Defense: Najdorf Variation, English Attack').variation, 'Najdorf');
  assert.equal(BO.infoOfName('Scotch Game Dubois Reti Scotch Gambit Janowski Defense').variation, 'Dubois Réti Scotch Gambit');
  assert.equal(BO.infoOfName('Benko Gambit Declined Main Line').variation, 'Declined Main Line');
  assert.equal(BO.infoOfName('').key, 'none');
  assert.equal(BO.infoOfName('Undefined').key, 'none');
  assert.match(BO.infoOfName('Van \'t Kruijs Opening').slug, /^[a-z0-9_]+$/);
});

test('a game with no name of its own is named from data/openings.json, once it is there', () => {
  const g = { color: 'w', san: ['e4', 'c5'], uci: ['e2e4', 'c7c5'], result: 'win' };
  assert.equal(BO.infoOf(g, null).key, 'none');
  assert.ok(BO.needsOpenings([g]));
  assert.equal(BO.infoOf(g, openings).name, 'Sicilian Defense');
});

test('the rare openings are folded, unless nothing else is there', () => {
  const r = (n, key = 'x') => ({ n, key });
  assert.deepEqual(BO.splitRows([r(5), r(2), r(1), r(9, 'none')]), { shown: [r(5)], other: [r(2), r(1), r(9, 'none')] });
  assert.deepEqual(BO.splitRows([r(2), r(1)]), { shown: [r(2), r(1)], other: [] });
});

test('the sentence needs two openings of 8 games and 15 points between them', () => {
  const r = (key, counted, pct) => ({ key, counted, pct });
  assert.equal(BO.verdict([r('a', 8, 70), r('b', 7, 10)]), null);
  assert.equal(BO.verdict([r('a', 20, 60), r('b', 20, 46)]), null);
  assert.equal(BO.verdict([r('a', 20, 60), r('none', 20, 10)]), null);
  assert.deepEqual(BO.verdict([r('a', 8, 60), r('b', 9, 45), r('c', 30, 50)]), { best: r('a', 8, 60), worst: r('b', 9, 45) });
});

test('out of the opening: the median evaluation after move 12, from his side', () => {
  for (const [color, name] of [['b', 'Scandinavian Defense'], ['w', 'Scotch Game']]) {
    const r = row(color, name);
    const v = r.games.filter(g => g.san.length >= 24 && g.ev[24] && g.ev[24].l.length)
      .map(g => Math.max(-1000, Math.min(1000, cpOf(g.ev[24].l[0]))) * (color === 'w' ? 1 : -1)).sort((a, b) => a - b);
    const want = v.length % 2 ? v[(v.length - 1) / 2] : Math.round((v[v.length / 2 - 1] + v[v.length / 2]) / 2);
    assert.deepEqual(BO.outOfOpening(r.games), { cp: want, n: v.length }, name);
  }
  assert.equal(BO.outOfOpening(games.slice(0, 2)), null);
  assert.deepEqual([0, 34, 35, -99, 100, -250, 900].map(BO.outState), ['about equal', 'about equal', 'a bit better', 'a bit worse', 'clearly better', 'losing', 'winning']);
  assert.deepEqual([40, -140, -3].map(BO.pawns), ['+0.4', '−1.4', '0.0']);
});

// the position after p plies, played by lib/chess.js
const posAt = (g, p) => { const c = new Chess(g.startFen || undefined); for (const m of g.san.slice(0, p)) c.move(m); return c.fen().split(' ').slice(0, 3).join(' '); };

test('where it goes wrong: the same position and the same move, his first slip of each of those games', () => {
  let seen = 0;
  for (const r of rows) {
    const list = BO.repeatedSlips(r.games, codeOf);
    assert.deepEqual(BO.usualSlip(r.games, codeOf), list[0] || null);
    assert.ok(list.every((s, i) => !i || list[i - 1].count >= s.count));
    for (const s of list) {
      seen++;
      assert.ok(s.count >= 2 && s.count === s.hits.length);
      assert.notEqual(s.best, s.uci);
      for (const { g, p } of s.hits) {
        assert.equal(posAt(g, p), s.fen.split(' ').slice(0, 3).join(' '));
        assert.equal(g.uci[p], s.uci);
        assert.ok(p < 30);
        const L = labelGame(g);
        assert.equal(L[p].color, g.color);
        assert.ok(['inaccuracy', 'mistake', 'miss', 'blunder'].includes(L[p].label), `${g.id} ${p} ${L[p].label}`);
        assert.ok(L.slice(0, p).every(e => e.color !== g.color || !['inaccuracy', 'mistake', 'miss', 'blunder'].includes(e.label)), 'no earlier slip of his');
      }
      const c = new Chess(s.fen);
      assert.equal(c.move({ from: s.best.slice(0, 2), to: s.best.slice(2, 4), promotion: s.best[4] }).san, s.bestSan);
    }
  }
  assert.ok(seen >= 3, `the seed has repeated slips (${seen})`);
});

test('a single slip is no claim', () => {
  const r = row('w', 'Scotch Game'), s = BO.usualSlip(r.games, codeOf);
  assert.equal(BO.usualSlip([s.game], codeOf), null);
  assert.equal(BO.firstSlip({ color: 'w', san: ['e4', 'e5', 'Nf3'] }, 'b?i'), 2);
  assert.equal(BO.firstSlip({ color: 'b', san: ['e4', 'e5', 'Nf3'] }, '??b'), 1);
  assert.equal(BO.firstSlip({ color: 'w', san: Array(40).fill('x') }, 'b'.repeat(30) + '?'.repeat(10)), -1);
});

test('3,000 games are sorted in under 50 ms', () => {
  const many = () => Array.from({ length: 3000 }, (_, i) => { const g = games[i % games.length]; return { id: `n${i}`, color: g.color, result: g.result, eco: g.eco, san: g.san, uci: g.uci, ev: g.ev, end: g.end - i }; });
  let best = Infinity;
  for (let k = 0; k < 5; k++) {
    const list = many(), t = performance.now();
    const R = BO.rowsOf(list, { openings, scoreOf });
    BO.verdict(R); BO.splitRows(R.filter(r => r.color === 'w')); BO.splitRows(R.filter(r => r.color === 'b'));
    best = Math.min(best, performance.now() - t);
    assert.equal(R.reduce((a, r) => a + r.n, 0), 3000);
  }
  console.log(`# 3,000 games into rows: ${best.toFixed(1)} ms`);
  assert.ok(best < 50, `${best} ms`);
});

test('on a computer an opening\'s page opens beside the list of games', () => {
  assert.deepEqual(splitOf('#games-opening-w-scotch_game'), { list: 'games', detail: ['games', 'opening', 'w', 'scotch_game'] });
  assert.equal(splitOf('#games-practise-w-scotch_game'), null);
});
