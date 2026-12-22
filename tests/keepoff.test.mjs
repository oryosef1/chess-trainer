// Where a toast goes (js/keepoff.js): it stays where the stylesheet puts it unless that covers what it must not, then the nearest free spot.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freeSpot } from '../js/keepoff.js';

const rect = (left, top, width, height) => ({ left, top, right: left + width, bottom: top + height });
const covers = (s, t, b) => s.x < b.right && s.x + s.w > b.left && s.y < b.bottom && s.y + t.h > b.top;

test('a free place is kept', () => {
  assert.equal(freeSpot({ x: 10, y: 800, w: 100, h: 26 }, [rect(0, 100, 390, 390)], [], { w: 390, h: 844 }), null);
});

test('computer: a board in the bottom left corner sends it beside the board, above the buttons', () => {
  const t = { x: 10, y: 790, w: 160, h: 26 }, board = rect(24, 16, 868, 868), button = rect(916, 836, 340, 48);
  const s = freeSpot(t, [board], [button], { w: 1280, h: 900 });
  assert.ok(!covers(s, t, board) && !covers(s, t, button));
  assert.deepEqual([s.x, s.y, s.w], [898, 790, 160]);
});

test('phone: a board across the whole width sends it below or above', () => {
  const t = { x: 10, y: 400, w: 200, h: 26 }, board = rect(0, 60, 390, 390);
  const s = freeSpot(t, [board], [], { w: 390, h: 844 });
  assert.ok(!covers(s, t, board));
  assert.equal(s.y, 456);
});

test('a narrow column beside the board: a wrapping toast takes it, a one-line toast does not', () => {
  const t = { x: 10, y: 500, w: 300, h: 26 }, board = rect(0, 0, 600, 600), view = { w: 780, h: 600 };
  const s = freeSpot(t, [board], [], view);
  assert.ok(!covers(s, { h: 52 }, board) && s.w === 170, JSON.stringify(s));
  assert.equal(freeSpot(t, [board], [], view, { wraps: false }), false);
});

test('two things to keep off: it clears both', () => {
  const t = { x: 540, y: 60, w: 200, h: 32 }, title = rect(300, 66, 600, 30), button = rect(300, 110, 600, 44);
  const s = freeSpot(t, [title, button], [], { w: 1280, h: 900 }, { wraps: false });
  assert.ok(!covers(s, t, title) && !covers(s, t, button), JSON.stringify(s));
});
