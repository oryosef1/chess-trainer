// The review ladder (pure, no DOM): days until the next review after each success in a row.
// The first success on a new or failed item (step -1) or at step 0 goes straight to step 1, so the
// real ladder is 1, 3, 7, 14, 30, 60 days as the screens promise.
export const STEPS = [1, 3, 7, 14, 30, 60];

// -> the fields to store after a review: { step, days (until due), reps, lapses }
export function nextStep(item, ok) {
  const step0 = Number.isFinite(item.step) ? item.step : -1;
  if (ok) {
    const step = Math.min(Math.max(step0, 0) + 1, STEPS.length - 1);
    return { step, days: STEPS[step], reps: (item.reps || 0) + 1, lapses: item.lapses || 0 };
  }
  return { step: -1, days: 1, reps: item.reps || 0, lapses: (item.lapses || 0) + 1 };
}
