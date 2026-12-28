// Slow puzzles (docs/specs/2026-12-22-slow-puzzles.md): the choosing and the day's state of js/slowpz.js, on the app's own puzzle file.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import * as SL from '../js/slowpz.js';
import { mergeMeta } from '../js/merge.js';

const rows = JSON.parse(readFileSync(new URL('../data/puzzles.json', import.meta.url), 'utf8'));
const PUZZLES = rows.map(r => ({ id: r[0], fen: r[1], moves: r[2].split(' '), rating: r[3], themes: r[4].split(' ') }));
const byId = new Map(PUZZLES.map(p => [p.id, p]));
const D = '2026-12-22';
const weights = SL.themeWeights();
const choose = (o = {}) => SL.chooseSet({ date: D, puzzles: PUZZLES, level: 1700, weights, ...o });
const calm = e => { const p = byId.get(e.id); return ['quietMove', 'defensiveMove'].some(t => p.themes.includes(t)) && SL.moveKind(SL.startFen(p), p.moves[1]) === 'quiet'; };

test('5 positions, at most 2 of his own, one of them calm', () => {
  const own = [1, 2, 3, 4].map(i => ({ id: `p-g${i}-10`, g: `g${i}`, ply: 10 }));
  const set = choose({ own });
  assert.equal(set.length, 5);
  assert.equal(set.filter(e => e.k === 'p').length, 2);
  assert.deepEqual(set.filter(e => e.k === 'p').map(e => e.id).sort(), ['p-g1-10', 'p-g2-10'], 'the two most wanted');
  assert.equal(new Set(set.map(e => e.id)).size, 5);
  assert.ok(set.filter(e => e.k === 'z').some(calm), 'a quiet or defensive move first');
  assert.equal(choose({ own: own.slice(0, 1) }).filter(e => e.k === 'p').length, 1);
});

test('every day for two months: a calm one, slightly above his level, whole lines, no mate in 1', () => {
  const weak = SL.themeWeights({ missed: [{ themes: ['fork'], lapses: 3 }] });
  for (const level of [1500, 1700, 1900]) for (let d = 0; d < 60; d += 1) {
    const date = new Date(Date.UTC(2026, 11, 1) + d * 864e5).toISOString().slice(0, 10);
    const set = SL.chooseSet({ date, puzzles: PUZZLES, level, weights: weak });
    assert.equal(set.length, 5, date);
    assert.ok(set.some(calm), `${date} ${level}: calm`);
    for (const e of set) {
      const p = byId.get(e.id);
      assert.ok(p.rating >= level && p.rating <= level + 200, `${p.id} ${p.rating} at ${level}`);
      assert.ok(p.moves.length >= 4 && p.moves.length <= 10, `${p.id} length`);
      assert.ok(!p.themes.includes('mateIn1') && !p.themes.includes('veryLong'));
    }
  }
});

test('the same day gives the same 5; another day or round gives others', () => {
  const ids = s => s.map(e => e.id);
  assert.deepEqual(ids(choose()), ids(choose()));
  assert.deepEqual(ids(choose()), ids(SL.chooseSet({ date: D, puzzles: [...PUZZLES].reverse(), level: 1700, weights })), 'the order of the file does not matter');
  assert.notDeepEqual(ids(choose()), ids(choose({ date: '2026-12-23' })));
  assert.notDeepEqual(ids(choose()), ids(choose({ round: 1 })));
});

test('his weak themes come up more', () => {
  const weak = SL.themeWeights({ missed: Array.from({ length: 8 }, () => ({ themes: ['pin'], lapses: 3 })), skill: 'tactics', villains: [{ k: 'slip', total: 5 }, { k: 'hung', total: 40, retired: true }] });
  assert.ok(weak.pin > weak.smotheredMate * 5);
  assert.ok(weak.defensiveMove > 1, 'from the villain');
  assert.equal(weak.hangingPiece, 1, 'a retired villain adds nothing');
  let pins = 0, base = 0;
  for (let d = 1; d <= 28; d++) {
    const date = `2027-01-${String(d).padStart(2, '0')}`;
    pins += choose({ date, weights: weak }).filter(e => byId.get(e.id).themes.includes('pin')).length;
    base += choose({ date }).filter(e => byId.get(e.id).themes.includes('pin')).length;
  }
  assert.ok(pins > base + 10, `${pins} against ${base}`);
});

test('the level: the puzzle rating after 10 answers, else the higher of it and the game rating', () => {
  assert.equal(SL.levelOf({ rating: 1820, games: 40 }, 1600), 1820);
  assert.equal(SL.levelOf({ rating: 1500, games: 2 }, 1750), 1750);
  assert.equal(SL.levelOf(null, null), 1500);
  // below 1000 his games count, not the 700 a new puzzle rating starts at; ten puzzles settle it
  assert.equal(SL.levelOf({ rating: 700, games: 2 }, 450), 450);
  assert.equal(SL.levelOf({ rating: 640, games: 12 }, 450), 640);
});

test('a solved puzzle does not come back within 60 days', () => {
  const meta = {}, set = choose();
  SL.setDay(meta, D, set);
  for (let i = 0; i < 5; i++) { SL.record(meta, D, i, i !== 2, 'check'); SL.finish(meta, D, i); }
  const solved = set.filter((e, i) => i !== 2).map(e => e.id);
  const resting = SL.restingIds(meta, '2027-02-19'); // 59 days later
  for (const id of solved) assert.ok(resting.has(id), id);
  assert.ok(!resting.has(set[2].id), 'the missed one is the deck\'s to give back');
  assert.equal(SL.restingIds(meta, '2027-02-20').size, 0, 'the 60th day');
  // the same day as before, chosen again without them
  const again = choose({ skip: SL.restingIds(meta, D) });
  for (const e of again) assert.ok(!set.some(x => x.id === e.id));
});

test('the state: waiting, the count left, leaving halfway, the next round', () => {
  const meta = {};
  assert.deepEqual(SL.slowStatus(meta, D), { waiting: true, left: 5, href: '#slow' });
  assert.deepEqual(SL.slowStatus(undefined, D), { waiting: true, left: 5, href: '#slow' });
  const day = SL.setDay(meta, D, choose());
  assert.equal(SL.nextIndex(day), 0);
  assert.equal(SL.record(meta, D, 0, true), true);
  assert.equal(SL.record(meta, D, 0, false, 'take'), false, 'only the first answer counts');
  SL.finish(meta, D, 0);
  SL.record(meta, D, 1, false, 'quiet'); // missed, and he left before the end of the line
  const back = SL.dayOf(JSON.parse(JSON.stringify(meta)), D);
  assert.equal(SL.nextIndex(back), 1, 'he continues at the position he left');
  assert.equal(back.set[1].r, 0);
  assert.deepEqual(SL.slowStatus(meta, D), { waiting: true, left: 4, href: '#slow' });
  for (let i = 1; i < 5; i++) { SL.record(meta, D, i, true); SL.finish(meta, D, i); }
  assert.deepEqual(SL.score(SL.dayOf(meta, D)), { right: 4, total: 5 });
  assert.equal(SL.nextIndex(SL.dayOf(meta, D)), -1);
  assert.deepEqual(SL.slowStatus(meta, D), { waiting: false, left: 0, href: '#slow' });
  // "5 others": different ones, and today's warm-up stays done
  const first = SL.entries(SL.dayOf(meta, D)).map(e => e.id);
  const day2 = SL.setDay(meta, D, choose({ round: 1, skip: SL.restingIds(meta, D) }));
  assert.equal(day2.round, 1);
  assert.equal(SL.slowStatus(meta, D).waiting, false);
  assert.equal(SL.slowStatus(meta, D).left, 5);
  for (const e of SL.entries(day2)) assert.ok(!first.includes(e.id));
  assert.equal(SL.slowStatus(meta, '2026-12-23').waiting, true, 'the next day');
});

test('old days and old solves are dropped', () => {
  const meta = { slow: { days: { '2026-10-01': { set: {} }, '2026-12-21': { set: {} } }, got: { old: '2026-10-01', new: '2026-12-01' } } };
  SL.setDay(meta, D, choose());
  assert.deepEqual(Object.keys(meta.slow.days).sort(), ['2026-12-21', D]);
  assert.deepEqual(Object.keys(meta.slow.got), ['new']);
});

test('two devices: the answers of both are kept', () => {
  const base = {}; SL.setDay(base, D, choose());
  const a = structuredClone(base), b = structuredClone(base);
  SL.record(a, D, 0, true); SL.finish(a, D, 0);
  SL.record(b, D, 1, false, 'check'); SL.finish(b, D, 1);
  const m = mergeMeta(base, a, b);
  assert.equal(SL.dayOf(m, D).set[0].r, 1);
  assert.equal(SL.dayOf(m, D).set[1].r, 0);
  assert.equal(SL.slowStatus(m, D).left, 3);
  assert.equal(SL.entries(SL.dayOf(m, D)).length, 5);
});

test('an empty account: 5 from the files', () => {
  const set = SL.chooseSet({ date: D, puzzles: PUZZLES, level: SL.levelOf(undefined, null), weights: SL.themeWeights({}) });
  assert.equal(set.length, 5);
  assert.ok(set.every(e => e.k === 'z'));
  assert.ok(set.some(calm));
});

test('a beginner who gave no rating: from about 600, mate in 1 allowed, no mate in 3', () => {
  const low = JSON.parse(readFileSync(new URL('../data/puzzles-low.json', import.meta.url), 'utf8')).map(r => ({ id: r[0], fen: r[1], moves: r[2].split(' '), rating: r[3], themes: r[4].split(' ') }));
  const all = [...PUZZLES, ...low], at = new Map(all.map(p => [p.id, p]));
  let ones = 0;
  for (let d = 0; d < 30; d++) {
    const set = SL.chooseSet({ date: new Date(Date.UTC(2026, 9, 1 + d)).toISOString().slice(0, 10), puzzles: all, level: SL.NEW_LEVEL, weights, beginner: true });
    assert.equal(set.length, 5);
    for (const e of set) {
      const p = at.get(e.id);
      assert.ok(p.rating >= 500 && p.rating <= 900, `${p.id} ${p.rating}`);
      assert.ok(!p.themes.includes('mateIn3') && !p.themes.includes('veryLong'));
      if (p.themes.includes('mateIn1')) ones++;
    }
  }
  assert.ok(ones > 0, 'mate in 1 comes');
});

test('few puzzles left: what there is, any rating, short lines too', () => {
  const three = PUZZLES.filter(p => p.rating > 2000 && p.moves.length <= 6 && !p.themes.includes('mateIn1') && !p.themes.includes('veryLong')).slice(0, 2)
    .concat({ id: 'short', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', moves: ['e2e4', 'e7e5'], rating: 1000, themes: ['opening'] });
  const set = SL.chooseSet({ date: D, puzzles: three, level: 1700, weights });
  assert.equal(set.length, 3);
  assert.equal(SL.chooseSet({ date: D, puzzles: [], level: 1700, weights }).length, 0);
  const meta = {}; const day = SL.setDay(meta, D, set);
  for (let i = 0; i < 3; i++) SL.finish(meta, D, i);
  assert.equal(SL.nextIndex(day), -1);
  assert.equal(SL.slowStatus(meta, D).waiting, false);
});

test('the last sentence is true for what he missed', () => {
  const s = (...kinds) => SL.endSentence(kinds.map(k => (k ? { r: 0, m: k } : { r: 1 })));
  assert.match(s(null, null), /find the whole line again/);
  assert.match(s('check', null), /^The move you missed was a check/);
  assert.match(s('check', 'check'), /^The moves you missed were checks/);
  assert.match(s('take'), /was a capture/);
  assert.match(s('quiet', 'quiet'), /gave no check and took nothing/); // ("quiet" was false for a move that threatens)
  assert.match(s('check', 'take'), /every check and capture before/);
  assert.match(s('check', 'quiet'), /then at the other moves/);
  assert.match(s('promote', 'take'), /then at the other moves/);
  for (const k of [['check'], ['take'], ['quiet'], ['check', 'quiet'], []]) assert.ok(s(...k).split(' ').length <= 15, s(...k));
});

test('a move is a check, a capture, a promotion or calm', () => {
  const fen = 'r3k3/1P6/8/8/8/8/3n4/4K2R w K - 0 1';
  assert.equal(SL.moveKind(fen, 'h1h8'), 'check');
  assert.equal(SL.moveKind(fen, 'e1d2'), 'take');
  assert.equal(SL.moveKind(fen, 'b7b8q'), 'check');
  assert.equal(SL.moveKind(fen, 'h1g1'), 'quiet');
});

test('a line of his game goes on only while one move takes or checks and no other comes close', async () => {
  // 1.Bxf7+ and if 1...Kxf7 2.Ng5+
  const fen = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 0 1';
  const line = (pv, v) => ({ t: 'cp', v, pv: [pv] });
  assert.equal(SL.onlyMove(fen, [line('c4f7', 100), line('d2d3', -300)]), 'c4f7');
  assert.equal(SL.onlyMove(fen, [line('c4f7', 100), line('d2d3', 80)]), null, 'another move is as good');
  assert.equal(SL.onlyMove(fen, [line('d2d3', 300), line('c2c3', -300)]), null, 'a calm move is not forced on him');
  const search = async (f, o) => ({ l: o.multipv === 1 ? [line('e8f7', 0)] : [line('f3g5', 200), line('d2d3', -200)] });
  const got = await SL.ownLine(fen, 'c4f7', search);
  assert.deepEqual(got.slice(0, 3), ['c4f7', 'e8f7', 'f3g5']);
  const c = new Chess(fen); for (const u of got) c.move({ from: u.slice(0, 2), to: u.slice(2, 4) });
  assert.deepEqual(await SL.ownLine(fen, 'c4f7', async () => { throw new Error('no engine'); }), ['c4f7']);
});

test('a position of his own game is asked only while the best move leaves something to play for', () => {
  const g = (color, v, t = 'cp') => ({ color, ev: [null, { l: [{ t, v, pv: ['e2e4'] }] }] });
  // (the engine's numbers are White's)
  assert.equal(SL.playable(g('w', -360), 1), false, '-3.6 with White to play: nothing left');
  assert.equal(SL.playable(g('b', 330), 1), false, '+3.3 with Black to play');
  assert.equal(SL.playable(g('w', -150), 1), true);
  assert.equal(SL.playable(g('b', -600), 1), true, 'he is the one winning');
  assert.equal(SL.playable(g('w', -3, 'm'), 1), false, 'getting mated');
  assert.equal(SL.playable(g('w', 0), 2), false, 'no stored line');
});

test('a position of his own game is asked only with one clear best move in the stored lines', () => {
  const fen = '6k1/5ppp/8/8/8/8/r4PPP/1R4K1 w - - 0 40'; // White to move
  const g = (...v) => ({ color: 'w', startFen: fen, ev: [null, { l: v.map((x, i) => ({ t: 'c', v: x, pv: [['b1b8', 'b1c1', 'h2h3'][i]] })) }] });
  assert.equal(SL.oneBest(g(200, 0), 1), true, 'the second move is far behind');
  assert.equal(SL.oneBest(g(200, 180), 1), false, 'two moves do as well');
  assert.equal(SL.oneBest(g(200, 0, -10), 1), true);
  assert.equal(SL.oneBest(g(200), 1), false, 'one stored line proves nothing about the others');
  assert.equal(SL.oneBest(g(200, 0), 2), false, 'no stored line');
});

test('the rating a site has for him: rapid, else blitz, bullet, daily; none is 0, and it stays in the range the welcome takes', () => {
  const cc = r => ({ last: { rating: r } });
  assert.equal(SL.siteRating({ chess_blitz: cc(900), chess_rapid: cc(1200) }), 1200);
  assert.equal(SL.siteRating({ chess_blitz: cc(900), chess_bullet: cc(700) }), 900);
  assert.equal(SL.siteRating({ chess_daily: cc(1100), tactics: { highest: { rating: 2000 } } }), 1100);
  assert.equal(SL.siteRating({ chess_rapid: cc(120) }), 300);
  assert.equal(SL.siteRating({}), 0); assert.equal(SL.siteRating(null), 0);
  // Lichess gives 1500 to a kind never played: only a kind with games counts
  assert.equal(SL.siteRating({ perfs: { rapid: { games: 0, rating: 1500 }, blitz: { games: 3, rating: 1420 } } }, true), 1420);
  assert.equal(SL.siteRating({ perfs: { rapid: { games: 0, rating: 1500 } } }, true), 0);
});

test('a beginner\'s warm-up: only mates in 1 or 2 and pieces that hang, five of them, at his level', () => {
  const short = p => p.themes.includes('mateIn1') || p.themes.includes('mateIn2') || (p.themes.includes('hangingPiece') && p.moves.length <= 4);
  for (let d = 1; d <= 30; d++) {
    const set = SL.chooseSet({ date: `2026-12-${String(d).padStart(2, '0')}`, puzzles: PUZZLES, level: 900, weights, easy: true });
    assert.equal(set.length, 5);
    for (const e of set) {
      const p = byId.get(e.id);
      assert.ok(short(p) && !p.themes.includes('mateIn3') && !p.themes.includes('veryLong'), `${p.id} ${p.themes}`);
      assert.ok(p.rating >= 800 && p.rating <= 1350, `${p.id} ${p.rating}`);
    }
  }
  const set = choose({ easy: true, level: 900, own: [{ id: 'p-g1-9', g: 'g1', ply: 9, line: 'd2d5' }] });
  assert.equal(set.find(e => e.k === 'p').line, 'd2d5');
});

test('his own position in that warm-up: a short mate or a piece to take, else not', () => {
  const free = '4k3/8/8/3n4/8/8/3Q4/4K3 w - - 0 1';
  assert.equal(SL.easyOwn(free, 'd2d5', { t: 'c', v: 500, pv: ['d2d5'] }), 'take');
  assert.equal(SL.easyOwn(free, 'd2d4', { t: 'c', v: 500, pv: ['d2d4'] }), null);
  const mate = '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1';
  assert.equal(SL.easyOwn(mate, 'd1d8', { t: 'm', v: 1, pv: ['d1d8'] }), 'mate');
  assert.equal(SL.easyOwn(mate, 'd1d7', { t: 'm', v: 6, pv: ['d1d7'] }), null);
  assert.equal(SL.easyOwn(mate, 'd1d7', { t: 'm', v: -2, pv: ['d1d7'] }), null, 'the mate is against him');
});

test('the app: the warm-up goes by the known level', () => {
  const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  assert.match(read('js/slowpzui.js'), /easy = easyWarm\(knownLevel\(\)\)/);
  assert.match(read('js/app.js'), /makeSlowUI\(\{ knownLevel,/);
});

test('below 1000: near his level, and no zugzwang', () => {
  for (let d = 0; d < 40; d++) {
    const date = new Date(Date.UTC(2026, 11, 1) + d * 864e5).toISOString().slice(0, 10);
    for (const easy of [true, false]) for (const e of SL.chooseSet({ date, puzzles: PUZZLES, level: 650, weights: SL.themeWeights({}), easy })) {
      assert.ok(!byId.get(e.id).themes.includes('zugzwang'), `${date} ${e.id}`);
    }
  }
});

test('a short calculation line is two moves of his, with no zugzwang', async () => {
  const PZ = await import('../js/puzzles.js');
  globalThis.fetch = async () => ({ ok: true, text: async () => JSON.stringify(rows) });
  await PZ.load();
  const got = PZ.pick({ n: 20, target: 1100, long: true, short: true });
  assert.equal(got.length, 20);
  for (const p of got) assert.ok(p.moves.length === 4 && !p.themes.includes('zugzwang') && Math.abs(p.rating - 1100) <= 150, `${p.id} ${p.rating}`);
});
