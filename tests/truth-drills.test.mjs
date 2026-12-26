// The drills tell the truth about their own position (2026-12-17 bug hunt: D3 "Find his reply", D4 the swap play-out).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classifyGame, fensOf } from '../js/core.js';
import { Chess } from '../lib/chess.js';
import { explain } from '../js/explain.js';
import { refuteOk, stillAGame, warmList, replyLine, gameMoveFine, surpriseFine } from '../js/truth.js';
import { playoutNew, playoutStop, playoutRight, playoutPlay, playoutMoves } from '../js/swap.js';
import { T as ST } from '../js/swaptext.js';

const seed = JSON.parse(readFileSync(new URL('../data/games-seed.json', import.meta.url), 'utf8'));

test('D3: no "Find his reply" item is explained by a missed win of the move before (the box is about his reply)', () => {
  let n = 0, missed = 0;
  for (const g of seed) for (const e of classifyGame(g).events) {
    if (e.sev !== 'blunder' || !e.visible) continue;
    if (e.kind === 'missed') { missed++; assert.equal(refuteOk(e), false); continue; }
    assert.equal(refuteOk(e), true);
    const lines = explain(g, e).lines;
    assert.ok(!lines.some(l => /was there for you|punishes it/.test(l)), `${g.id} ply ${e.ply}: ${lines.join(' | ')}`); n++;
  }
  assert.ok(n > 50 && missed > 10, `${n} items, ${missed} missed events kept out`);
});

test('D4: Rxf7 loses 4 points: stopping at once is the best result, so it is right and the text says "The best was even"', () => {
  // White rook takes the pawn on f7, defended by the king: R for P is 4 down
  const fen = '4k3/5p2/8/8/8/8/8/4RK2 w - - 0 1', f7 = '5k2/5p2/8/8/8/8/8/5RK1 w - - 0 1';
  const st = playoutNew(f7, 'f7', -4);
  assert.equal(st.best, 0, 'no target below even: not taking is allowed');
  playoutStop(st);
  assert.equal(st.total, 0); assert.equal(playoutRight(st), true);
  assert.equal(ST.best(st.best), 'The best was even.'); assert.equal(ST.end(st.total), 'You end even.');
  // taking and losing 4 is still not the best result
  const st2 = playoutNew(f7, 'f7', -4);
  assert.ok(playoutMoves(st2).length > 0); playoutPlay(st2, 'f1f7');
  assert.equal(playoutRight(st2), false, `total ${st2.total}`);
  // a start that wins keeps its target
  assert.equal(playoutNew(f7, 'f7', 3).best, 3);
  void fen;
});

test('a position is asked only while there was still a game: over 25% before the move, under 75% after it', () => {
  assert.equal(stillAGame({ wb: 26, wa: 5 }), true); assert.equal(stillAGame({ wb: 90, wa: 74 }), true);
  assert.equal(stillAGame({ wb: 25, wa: 5 }), false, 'lost already'); assert.equal(stillAGame({ wb: 99, wa: 75 }), false, 'still winning');
});

test('the warm-up: one position a game first, only where there was still a game, never one asked before', () => {
  const ev = (ply, over = {}) => ({ ply, sev: 'blunder', kind: 'hung', visible: true, wb: 60, wa: 30, ...over });
  const events = { a: [ev(10), ev(20), ev(30, { wb: 20, wa: 2 }), ev(40, { kind: 'deep' })], b: [ev(11, { wb: 99, wa: 80 }), ev(21), ev(31, { visible: false }), ev(41, { sev: 'mistake' })], c: [ev(12)] };
  const games = [{ id: 'a' }, { id: 'b' }, { id: 'c' }], keys = seen => warmList(games, g => events[g.id], seen).map(x => x.key);
  assert.deepEqual(keys(), ['a-10', 'b-21', 'c-12', 'a-20']);
  assert.deepEqual(keys(new Set(['a-10'])), ['a-20', 'b-21', 'c-12']);
});

test('"Find his reply": the missed ones that are back, then new ones, then right ones (longest ago first); one answered today waits', () => {
  const day = ms => new Date(ms).toISOString().slice(0, 10), at = d => Date.parse(d + 'T12:00:00Z'), today = '2030-05-10';
  const recs = {
    right2: { step: 2, last: at('2030-05-05'), due: '2030-05-20' }, right1: { step: 1, last: at('2030-05-01'), due: '2030-05-02' },
    missed2: { step: -1, last: at('2030-05-09'), due: '2030-05-10' }, missed1: { step: -1, last: at('2030-05-07'), due: '2030-05-08' },
    today: { step: -1, last: at('2030-05-10'), due: '2030-05-11' }, todayRight: { step: 1, last: at('2030-05-10'), due: '2030-05-11' },
  };
  const cands = ['right2', 'new1', 'missed2', 'today', 'right1', 'new2', 'missed1', 'todayRight'].map(id => ({ id }));
  const { list, due } = replyLine(cands, c => recs[c.id], today, day);
  assert.deepEqual(list.map(c => c.id), ['missed1', 'missed2', 'new1', 'new2', 'right1', 'right2']);
  assert.equal(due, 2);
  // the day after: what was answered on the 10th is back in the line, the missed one with the other missed ones
  assert.deepEqual(replyLine(cands, c => recs[c.id], '2030-05-11', day).list.map(c => c.id), ['missed1', 'missed2', 'today', 'new1', 'new2', 'right1', 'right2', 'todayRight']);
});

test('an opening surprise is fine only when the stored analysis of its game says so', () => {
  const c = new Chess(), san = ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4'], uci = [];
  for (const s of san) { const m = c.move(s); uci.push(m.from + m.to); }
  const line = v => ({ l: [{ t: 'c', v, pv: ['a2a3'] }] });
  const game = (before, after) => { const ev = san.map(() => line(30)); ev.push(line(30)); ev[4] = before == null ? { l: [] } : line(before); ev[5] = after == null ? { l: [] } : line(after); return { id: 'fx', color: 'w', san, uci, ev }; };
  const g = game(30, 20), fen = fensOf(g)[4], item = { kind: 'sur', fen, mine: 'd4' };
  assert.equal(gameMoveFine(g, 4, 3), true); assert.equal(surpriseFine(item, g, 3), true);
  assert.equal(surpriseFine({ ...item, fen: fen.replace(/\d+ \d+$/, '7 30') }, g, 3), true, 'the move counters do not matter');
  assert.equal(surpriseFine(item, game(30, -200), 3), false, 'a real mistake stays');
  assert.equal(gameMoveFine(game(30, null), 4, 3), null); assert.equal(surpriseFine(item, game(30, null), 3), false, 'no analysis: left as it is');
  assert.equal(surpriseFine(item, game(null, 20), 3), false, 'no analysis: left as it is');
  assert.equal(surpriseFine({ ...item, mine: null }, g, 3), false, 'no move of his (a prep item)');
  assert.equal(surpriseFine({ ...item, mine: 'Bc4' }, g, 3), false, 'he did not play that in this game');
  assert.equal(surpriseFine(item, { ...g, color: 'b' }, 3), false, 'the position is the other side to move');
  assert.equal(surpriseFine(item, undefined, 3), false, 'the game is gone');
});
