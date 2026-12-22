// How many documents one page of a big read asks for (js/store.js readColl). A page of 1000 games is a 15 MB answer a slow link cannot finish inside
// any timeout, but pages of 40 cost a round trip each: 50 of them for a deck of 2000. So each collection starts small, doubles while the link
// answers fast and halves after a page that timed out. Pure: tests/pagesize.test.mjs.
export const PAGE_START = 40, PAGE_MIN = 20, PAGE_MAX = 1000, FAST_MS = 1500;
// size: the page just read; ms: how long it took; timedOut: it did not come -> the size of the next page
export function nextPageSize(size, ms, timedOut = false) {
  if (timedOut) return Math.max(PAGE_MIN, Math.floor(size / 2));
  if (ms < FAST_MS) return Math.min(PAGE_MAX, size * 2);
  return size;
}
