// The page size rule of a big read (js/pagesize.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { nextPageSize, PAGE_START, PAGE_MIN, PAGE_MAX, FAST_MS } from '../js/pagesize.js';

test('doubles while pages come fast, up to 1000', () => {
  let n = PAGE_START; const seen = [n];
  for (let i = 0; i < 8; i++) { n = nextPageSize(n, 200); seen.push(n); }
  assert.deepEqual(seen.slice(0, 6), [40, 80, 160, 320, 640, 1000]); assert.equal(n, PAGE_MAX);
});
test('a slow page keeps the size, a timeout halves it, never under 20', () => {
  assert.equal(nextPageSize(160, FAST_MS), 160); assert.equal(nextPageSize(160, 9000), 160);
  assert.equal(nextPageSize(160, 45000, true), 80); assert.equal(nextPageSize(30, 45000, true), PAGE_MIN); assert.equal(nextPageSize(PAGE_MIN, 0, true), PAGE_MIN);
});
test('a deck of 2000 is read in a handful of pages on a fast link, in many small ones on a slow one', () => {
  const pages = (total, ms) => { let n = PAGE_START, read = 0, p = 0; while (read < total) { read += n; p++; n = nextPageSize(n, ms); } return p; };
  assert.ok(pages(2000, 300) <= 8, 'fast: ' + pages(2000, 300));
  assert.equal(pages(2000, 5000), 50, 'a link that needs 5 s a page stays at 40');
});
