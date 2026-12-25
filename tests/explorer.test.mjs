// The opening explorer (js/explorer.js, data/explorer/, tools/explorer/): the key, the shard of a position, the decoder, the bands, and the shipped data against the build's raw aggregate.
// tests/fixtures/explorer-known.json is made by tools/explorer/known.mjs from the build's aggregate before it was pruned and sharded, so a lookup through the hash, the shard and the decoder
// must give those same counts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { posKey } from '../js/cards.js';
import * as X from '../js/explorer.js';
import { Board } from '../tools/explorer/board.mjs';

const dir = new URL('../data/explorer/', import.meta.url);
X.setLoader(async file => JSON.parse(readFileSync(new URL(file, dir), 'utf8')));
const manifest = JSON.parse(readFileSync(new URL('manifest.json', dir), 'utf8'));
const known = JSON.parse(readFileSync(new URL('./fixtures/explorer-known.json', import.meta.url), 'utf8'));
const START = new Chess().fen();

test('the key is the posKey of the app, and a position has one shard', () => {
  const c = new Chess(); let n = 0;
  for (const san of 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6'.split(' ')) { assert.equal(X.keyOf(c.fen()), posKey(c)); c.move(san); n++; }
  assert.equal(X.keyOf(c.fen()), posKey(c));
  assert.equal(X.keyOf(START), 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq');
  const a = X.shardOf(X.keyOf(START)), b = X.shardOf(X.keyOf(START));
  assert.deepEqual(a, b); assert.match(a.file, /^s[0-9a-f]{3}\.json$/); assert.match(a.id, /^[0-9a-z]{6,11}$/);
  assert.deepEqual(a, { id: '1u9rnj12qm', file: 's31e.json' }); // fixed: the build and the app must keep agreeing on it
  assert.ok(X.cyrb53('a') !== X.cyrb53('b') && X.cyrb53('x') < 2 ** 53);
});

test('the bands: a rating falls in 1000-1400, 1400-1800 or 1800-2300; no rating means all', () => {
  assert.equal(X.bandFor(1000), 0); assert.equal(X.bandFor(1399), 0); assert.equal(X.bandFor(1400), 1); assert.equal(X.bandFor(1799), 1); assert.equal(X.bandFor(1800), 2); assert.equal(X.bandFor(2300), 2);
  assert.equal(X.bandFor(null), X.ALL); assert.equal(X.bandFor(undefined), X.ALL); assert.equal(X.bandFor(0), X.ALL);
});

test('wdl: whole percentages that add up to 100', () => {
  for (const [w, d, l] of [[1, 1, 1], [10, 0, 0], [0, 0, 7], [333, 334, 333], [1, 2, 997], [5, 3, 4]]) { const p = X.wdl(w, d, l); assert.equal(p[0] + p[1] + p[2], 100, `${w} ${d} ${l}`); }
  assert.deepEqual(X.wdl(5, 3, 2), [50, 30, 20]); assert.deepEqual(X.wdl(0, 0, 0), [0, 0, 0]);
});

test('decode: a band takes its own counts, all is the sum of the bands, rows are sorted and the shares are of the position\'s games', () => {
  // totals per band include a rare move that is not listed (band 0 has 10 games more than its listed moves)
  const e = [[110, 100, 50], ['d4', 1600, 10, 5, 5, 20, 10, 10, 5, 5, 5], ['e4', 1500, 50, 10, 20, 30, 10, 20, 10, 5, 5], ['c4', 1700, 0, 0, 0, 2, 1, 1, 1, 0, 0]];
  const b0 = X.decode(e, 0), b1 = X.decode(e, 1), b2 = X.decode(e, 2), all = X.decode(e);
  assert.deepEqual(b0.moves.map(m => m.san), ['e4', 'd4']); assert.equal(b0.n, 110); // c4 has no game in band 0: not listed
  assert.deepEqual(b0.moves.map(m => m.n), [80, 20]); assert.equal(b0.moves[0].share, 72.7); assert.deepEqual([b0.moves[0].w, b0.moves[0].d, b0.moves[0].l], [63, 12, 25]);
  assert.equal(b1.n, 100); assert.deepEqual(b1.moves.map(m => m.san), ['e4', 'd4', 'c4']);
  assert.equal(b2.n, 50); assert.deepEqual(b2.moves.map(m => [m.san, m.n]), [['e4', 20], ['d4', 15], ['c4', 1]]);
  assert.equal(all.n, 260); assert.deepEqual(all.moves.map(m => [m.san, m.n]), [['e4', 160], ['d4', 75], ['c4', 5]]);
  for (const m of all.moves) { assert.equal(m.w + m.d + m.l, 100); assert.equal(m.wn + m.dn + m.ln, m.n); }
  assert.equal(all.moves[0].avg, 1500);
  // the data holds one mean rating a move, over every band together: it is no number of one band
  assert.deepEqual([b0, b1, b2].flatMap(b => b.moves.map(m => m.avg)).filter(Boolean), []);
  assert.deepEqual(X.decode(null), { n: 0, moves: [] }); assert.deepEqual(X.decode([]), { n: 0, moves: [] });
});

test('the shipped data: a manifest that matches the app, 1024 small shards, the credit text', () => {
  assert.equal(manifest.shards, X.SHARDS); assert.equal(manifest.v, 1);
  assert.match(manifest.licence, /CC0/); assert.match(manifest.source.sha256, /^[0-9a-f]{64}$/); assert.ok(manifest.counts.positions > 1000);
  const files = readdirSync(dir).filter(f => /^s[0-9a-f]{3}\.json$/.test(f)); assert.equal(files.length, X.SHARDS);
  const sizes = files.map(f => statSync(new URL(f, dir)).size).sort((a, b) => a - b);
  assert.equal(sizes.reduce((a, b) => a + b, 0), manifest.counts.bytes);
  assert.ok(sizes[sizes.length - 1] < 150000, 'no shard over 150 KB: ' + sizes[sizes.length - 1]);
  // every entry sits in the shard its id says, and its moves are most-played-first with SAN names
  let n = 0;
  for (const f of files.slice(0, 40)) {
    const d = JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
    for (const [id, e] of Object.entries(d)) { n++; assert.equal(parseInt(f.slice(1, 4), 16), parseInt(id, 36) % X.SHARDS); assert.equal(e[0].length, 3); assert.ok(e.length >= 2);
      const tot = e.slice(1).map(m => m.slice(2).reduce((a, b) => a + b, 0)); assert.ok(tot.every((t, i) => !i || tot[i - 1] >= t)); assert.ok(e.slice(1).every(m => /^(O-O|O-O-O|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](=[QRBN])?)[+#]?$/.test(m[0]))); }
  }
  assert.ok(n > 10);
  const month = new Date(manifest.month + '-01T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
  assert.match(readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), new RegExp(`'lichess\\.org database, ${month}', 'CC0'`));
  assert.match(readFileSync(new URL('../LICENSES.md', import.meta.url), 'utf8'), new RegExp(`lichess_db_standard_rated_${manifest.month}`));
});

test('lookup gives the build\'s counts for known positions (the raw aggregate of the month)', async () => {
  let moves = 0;
  for (const k of known) {
    const r = await X.lookup(k.fen); assert.equal(r.key, posKey(new Chess(k.fen)));
    assert.equal(r.all, k.bands[0] + k.bands[1] + k.bands[2], k.line);
    for (const b of [0, 1, 2, X.ALL]) {
      const q = await X.lookup(k.fen, { band: b }); assert.equal(q.n, b === X.ALL ? r.all : k.bands[b], `${k.line} band ${b}`);
      for (const m of q.moves) {
        const f = k.moves.find(x => x.san === m.san); if (!f) continue; moves++;
        const own = b === X.ALL ? [0, 1, 2].map(i => f.c.slice(i * 3, i * 3 + 3)).reduce((a, c) => a.map((v, i) => v + c[i]), [0, 0, 0]) : f.c.slice(b * 3, b * 3 + 3);
        assert.deepEqual([m.wn, m.dn, m.ln], own, `${k.line} ${m.san} band ${b}`);
        if (b === X.ALL) assert.equal(m.avg, f.avg, `${k.line} ${m.san} avg`);
      }
    }
    // the most played move of the position is the one the aggregate says (when the position has enough games to be shown)
    if (r.all >= X.MIN_SHOWN) assert.equal(r.moves[0].san, k.moves[0].san, `${k.line}: top move`);
  }
  assert.ok(moves > 60, 'moves compared: ' + moves);
});

test('after 1.e4 c5 the most played move is 2.Nf3 (and 1.e4 is the most played first move)', async () => {
  const c = new Chess(); const first = await X.lookup(c.fen()); assert.equal(first.moves[0].san, 'e4'); assert.ok(first.n > 100000);
  c.move('e4'); const e4 = await X.lookup(c.fen()); assert.ok(e4.moves.some(m => m.san === 'c5') && e4.moves.some(m => m.san === 'e5'));
  c.move('c5'); const r = await X.lookup(c.fen());
  assert.equal(r.moves[0].san, 'Nf3'); assert.ok(r.moves[0].share > 50, 'Nf3 share ' + r.moves[0].share);
  const f = known.find(k => k.line === 'e4 c5'); assert.equal(f.moves[0].san, 'Nf3'); assert.equal(f.moves[0].n, r.moves[0].n);
});

test('a position past the data has no moves; a failed fetch is reported and tried again next time', async () => {
  const r = await X.lookup('8/8/4k3/8/8/4K3/4P3/8 w - - 0 1'); assert.equal(r.n, 0); assert.deepEqual(r.moves, []); assert.equal(r.all, 0);
  let calls = 0; const keep = X.loaded();
  X.setLoader(async f => { calls++; if (calls === 1) throw new Error('offline'); return {}; });
  await assert.rejects(X.lookup(START), /offline/);
  const again = await X.lookup(START); assert.equal(again.n, 0); assert.equal(calls, 2);
  await X.lookup(START); assert.equal(calls, 2, 'cached after one good fetch');
  X.setLoader(async file => JSON.parse(readFileSync(new URL(file, dir), 'utf8')));
});

test('tools/explorer/board.mjs plays real games to the same positions as lib/chess.js (castling, en passant, promotion, pinned pieces)', () => {
  const games = JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8')).filter(g => Array.isArray(g.san) && !g.startFen).slice(0, 150);
  let plies = 0;
  for (const g of games) {
    const c = new Chess(), b = new Board();
    for (const san of g.san) {
      assert.equal(b.key(), posKey(c)); try { c.move(san); } catch (e) { break; }
      assert.ok(b.play(san.replace(/[+#?!]+$/, '')) >= 0, san); plies++;
    }
  }
  assert.ok(plies > 5000);
});
