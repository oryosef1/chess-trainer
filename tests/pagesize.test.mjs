// The page size rule of a big read (js/pagesize.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { nextPageSize, PAGE_START, PAGE_MIN, PAGE_MAX, TARGET_MS } from '../js/pagesize.js';

test('grows to what the link brings in ten seconds, up to 1000', () => {
  assert.equal(nextPageSize(PAGE_START, 200), PAGE_MAX); assert.equal(nextPageSize(PAGE_START, 1000), 400); assert.equal(nextPageSize(PAGE_START, 0), PAGE_MAX);
  assert.equal(nextPageSize(400, 5000), 800);
});
test('a slow page keeps the size, a timeout halves it, never under 20', () => {
  assert.equal(nextPageSize(160, TARGET_MS), 160); assert.equal(nextPageSize(160, 20000), 160);
  assert.equal(nextPageSize(160, 45000, true), 80); assert.equal(nextPageSize(30, 45000, true), PAGE_MIN); assert.equal(nextPageSize(PAGE_MIN, 0, true), PAGE_MIN);
});
test('a deck of 2000 is read in few pages, and a page never outgrows a slow link', () => {
  // perDoc: ms a document takes on the link, plus a round trip
  const read = (total, perDoc, rtt) => { let n = PAGE_START, got = 0, p = 0, worst = 0; while (got < total) { const ms = rtt + n * perDoc; worst = Math.max(worst, ms); got += n; p++; n = nextPageSize(n, ms); } return { p, worst }; };
  assert.ok(read(2000, 2, 100).p <= 4, 'fast: ' + read(2000, 2, 100).p);
  assert.ok(read(2000, 25, 400).p <= 8, 'middling: ' + read(2000, 25, 400).p);
  assert.ok(read(600, 300, 400).worst < 15000, 'slow 4G, 15 kB a game: ' + read(600, 300, 400).worst);
});
