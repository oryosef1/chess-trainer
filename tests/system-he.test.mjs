// Hebrew for what the app says about itself: the save note, the not-synced note, the error bar, the screen when saved progress did not load,
// and what the Import screen says after it added games. An error code or an engine's own message stands in its own <bdi data-notr>.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const { hasHebrew, mask, unmaskHe } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');

// [a sentence as it is shown, the text the source must hold]
const SAID = [
  'Saved', 'Saving…', "Couldn't save. Send Claude a screenshot.", "Couldn't save. Try again later.", "Couldn't save just now. Retrying by itself…",
  'Not saving: tap to load your progress', 'Progress loaded', 'Still not loading: tap to try again',
  'Syncing…', 'Not synced yet: using the copy on this device',
  'Something went wrong. Send Claude a screenshot of this.', 'Something went wrong. Try again, or reload the app.',
  "Your saved progress didn't load", 'Your progress is safe: the app saves nothing until it has loaded it.', 'Train without saving',
  'Nothing you do now will be saved.', 'Reason:', 'It failed again. Check your connection and try again in a moment.',
  "This Google account can't use the app yet. Sign in with another account.",
  'The engine stopped.', 'Review the newest game', 'Learn the answer', 'Learn the answers', "Your opponent played a move your lines don't cover.",
];
const FILLED = ['1 game added.', '3 games added.', '2 of 3 without a clear blunder.', 'Blunders to fix: 4.',
  "Your opponents played 3 moves your lines don't cover.", '1 of 3 games are added; the rest are waiting and go on when it is back.'];

test('the app says these in Hebrew', () => {
  for (const s of SAID) { assert.ok(hasHebrew(s), 'no Hebrew: ' + s); assert.ok(app.includes(s.replace(/'/g, "'")), 'not the words the app uses: ' + s); }
  for (const s of FILLED) {
    const { t, keep } = mask(s);
    assert.ok(HE[t], 'no Hebrew: ' + s);
    const he = unmaskHe(HE[t], keep);
    assert.ok(/[א-ת]/.test(he) && !/[A-Za-z]{2}/.test(he), he);
    for (const n of s.match(/\d+/g) || []) if (!/^1 game/.test(s)) assert.ok(he.includes(n), s + ' -> ' + he);
  }
});

test('no Hebrew entry is keyed with a number the lookup has already masked', () => {
  const dead = Object.keys(HE).filter(k => !k.includes('⟦') && /\d/.test(k) && mask(k).t !== k && !HE[mask(k).t]);
  assert.deepEqual(dead, []);
});
