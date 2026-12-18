// Memoised pure functions (the perf pass, docs/notes/2026-12-18-perf.md). For a function whose answer depends only on its string arguments
// (a FEN, a move): the same arguments give the answer computed the first time, from a bounded cache (the oldest entry goes first). Every caller
// gets its own copy of an object answer (structuredClone), so a caller that changes it never changes what the next caller gets. A call that
// throws is not kept. Pure: no DOM, no store.
const copy = v => (v !== null && typeof v === 'object' ? structuredClone(v) : v);
const REG = new Map(); // id -> { cache, max }: the caches js/dcache.js keeps across starts
export function memo(fn, { id = null, max = 20000, key = (...a) => a.map(x => (x == null ? '' : String(x))).join('\u0001') } = {}) {
  const cache = new Map();
  if (id) REG.set(id, { cache, max });
  const f = (...a) => {
    const k = key(...a);
    if (cache.has(k)) return copy(cache.get(k));
    const v = fn(...a);
    if (cache.size >= max) cache.delete(cache.keys().next().value);
    cache.set(k, v);
    return copy(v);
  };
  f.cache = cache;
  f.clear = () => cache.clear();
  return f;
}
// the kept answers of the named caches, the most recent `per` of each -> { id: [[key, answer], ...] }
export function memoDump(per = 5000) { const out = {}; for (const [id, { cache }] of REG) out[id] = [...cache].slice(-per); return out; }
// put kept answers back (from memoDump, an earlier start of the same code): an answer already worked out here stays
export function memoFill(dump) {
  for (const [id, entries] of Object.entries(dump || {})) {
    const r = REG.get(id); if (!r || !Array.isArray(entries)) continue;
    for (const [k, v] of entries) { if (r.cache.size >= r.max) break; if (!r.cache.has(k)) r.cache.set(k, v); }
  }
}
