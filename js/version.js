// The version of the code this page runs: the same as `V` in sw.js (tests/perf.test.mjs checks; bump both together at a release). The
// derived-data cache (js/dcache.js) is taken and saved only while the cache's and the network's copies of this file name it, so a page still
// running old code after an update never writes under the new code's key. Keep the line's form: dcache.js reads V out of the file's text.
export const V = 'ct-v62';
