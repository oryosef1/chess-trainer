// Background work in slices (the perf pass, docs/notes/2026-12-18-perf.md). A long job awaits pause() between its small steps (a move of a
// game); pause() gives the page back (an idle callback, or a timer where there is none) once `ms` of work has run since the last break, and
// is free otherwise, so no task of the job runs much longer than `ms` and a tap or a frame never waits behind it. Pure: no DOM besides the
// two timers.
export const idleWait = (timeout = 1000) => new Promise(r => (typeof requestIdleCallback === 'function' ? requestIdleCallback(() => r(), { timeout }) : setTimeout(r, 0)));
const clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
// -> pause(): null while the slice has time left, else a promise that waits for the page to be idle (and starts the next slice)
export function slicer(ms = 25, { wait = idleWait, now = clock } = {}) {
  let t0 = now();
  return () => (now() - t0 < ms ? null : wait().then(() => { t0 = now(); }));
}
