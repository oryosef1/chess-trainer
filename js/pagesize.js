// How many documents one page of a big read asks for (js/store.js readColl). A page of 1000 games is a 15 MB answer a slow link cannot finish inside
// any timeout, so each collection starts small. But every page costs a round trip and makes the Firestore SDK go through its whole local copy of the
// collection (about a second of a frozen screen on a phone, 2026-12-24), so the next page is as large as the link brings in about TARGET_MS, and half
// as large after a page that timed out. Pure: tests/pagesize.test.mjs.
export const PAGE_START = 40, PAGE_MIN = 20, PAGE_MAX = 1000, TARGET_MS = 10000;
// size: the page just read; ms: how long it took; timedOut: it did not come -> the size of the next page
export function nextPageSize(size, ms, timedOut = false) {
  if (timedOut) return Math.max(PAGE_MIN, Math.floor(size / 2));
  return Math.min(PAGE_MAX, Math.max(size, Math.floor(size * TARGET_MS / Math.max(1, ms))));
}
