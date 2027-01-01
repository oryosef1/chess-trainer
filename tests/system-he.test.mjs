// Hebrew for what the app says about itself: the save note, the not-synced note, the error bar, the screen when saved progress did not load,
// and what the Import screen says after it added games. An error code or an engine's own message stands in its own <bdi data-notr>.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const { hasHebrew, heLine, mask, unmaskHe } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');
// the screens' words: app.js, and the set-up screen (its title lives there)
const app = ['app', 'setupview'].map(f => readFileSync(new URL(`../js/${f}.js`, import.meta.url), 'utf8')).join('\n');

// [a sentence as it is shown, the text the source must hold]
const SAID = [
  'Saved', 'Saving…', "Couldn't save. Send Claude a screenshot.", "Couldn't save. Try again later.", "Couldn't save just now. Retrying by itself…",
  'Not saving: tap to load your progress', 'Progress loaded', 'Still not loading: tap to try again',
  'Syncing…', 'Not synced yet: using the copy on this device',
  'Something went wrong. Send Claude a screenshot of this.', 'Something went wrong. Try again, or reload the app.',
  "Your saved progress didn't load", 'Your progress is safe: the app saves nothing until it has loaded it.', 'Train without saving',
  'Nothing you do now will be saved.', 'Reason:', 'It failed again. Check your connection and try again in a moment.',
  "This Google account can't use the app yet. Ask the person who invited you to add it, or sign in with another account.",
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

// the pages with nothing on them, the drills' results, play the coach and the import's paste errors, as the source writes them
const PAGES = [
  'No surprises yet', 'Nothing due right now', 'No boss today', 'A boss is a winning position from a game you did not win. None is waiting now.', 'Nothing to do',
  'None of your games has a position like this yet: clearly better for you, then slipped away.', 'None yet', 'When you find the only good move in one of your games, it shows up here.',
  'Not loaded', 'Could not load this page. Check the connection and try again.',
  'No blunders from your games are waiting. Import more games, or come back when reviews are due.', 'Before you press Play', 'Preparing your positions…',
  'Your weak spot', 'Nothing left here', 'Time is up.', 'Three mistakes.', 'No more puzzles at this level.', 'Nothing left here right now', 'Stay', 'Leave',
  'Blunder check first.', 'Checking your line…', 'Unfinished game', 'Continue it', 'Discard', 'He threatens something. Tap the piece in danger.', 'Questions are off, in this game and in new ones.',
  'Play it anyway', 'Your biggest swings', 'Your clock', 'Loading puzzles…', 'Coming soon', 'No endgame mistakes yet', 'All endgames', 'Set up a position',
  'No weeks yet. Each week shows here after you import its games.', 'No game found in this text.', 'An import is already running. Wait for it to finish.', 'Loading your games…', 'Opening offline…',
];

test('the empty pages, the drills and play the coach have Hebrew', () => {
  for (const s of PAGES) { assert.ok(hasHebrew(s), 'no Hebrew: ' + s); assert.ok(app.includes(s), 'not the words the app uses: ' + s); }
});

test('the trade drill says each sentence on its own, so each has Hebrew', () => {
  for (const s of ['After the trade you are a pawn up.', 'After the trade you are 2 pawns down.', 'After the trade the pawns are equal.', 'The engine\'s line shows how to win it.',
    'The pawn ending is lost for you.', 'The pawn ending is only a draw, even a pawn up.', 'Not yet: if you trade now, the pawn ending is only a draw.', 'Qd4+ is much stronger.', 'The line: Rxd4 cxd4 Kf3.', 'Line: Rxd4 cxd4 Kf3.']) assert.ok(hasHebrew(s), 'no Hebrew: ' + s);
});

// index.html says the loading screen in Hebrew before any code is in: its words are the dictionary's, and they are the words on that screen
test('the loading screen of index.html has the dictionary\'s Hebrew', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const words = [.../var he = \{(.*)\};/.exec(html)[1].matchAll(/'([^']+)': '([^']+)'/g)];
  const screen = /<nav class="tabs"[\s\S]*?<\/main>/.exec(html)[0];
  const shown = [...screen.matchAll(/(?:<\/svg>|<h1>|id="bootnote"[^>]*>)([^<]+)</g)].map(m => m[1]);
  assert.deepEqual(words.map(w => w[1]).sort(), [...new Set(shown)].sort(), 'every word on the screen, and no other');
  for (const [, en, he] of words) assert.equal(heLine(en), he, en);
});
