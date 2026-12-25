// A first visit: the language the app starts in, and what he may paste where a Chess.com name is asked (js/i18n.js, js/sites.js). Pure.
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { startLang } = await import('../js/i18n.js');
const { ccName } = await import('../js/sites.js');

test('a brand new visitor with a Hebrew browser starts in Hebrew', () => {
  for (const nav of ['he', 'he-IL', 'iw', 'iw-IL', 'HE-il']) assert.equal(startLang(null, false, nav), 'he', nav);
  for (const nav of ['en-US', 'en', 'heb', 'fr-FR', '', undefined]) assert.equal(startLang(null, false, nav), 'en', String(nav));
});

test('who used the app on this device before stays in English until he chooses', () => {
  assert.equal(startLang(null, true, 'he-IL'), 'en');
});

test('what he chose before stays', () => {
  assert.equal(startLang('en', false, 'he-IL'), 'en');
  assert.equal(startLang('he', true, 'en-US'), 'he');
});

test('a pasted Chess.com profile link is the name', () => {
  for (const link of ['https://www.chess.com/member/New_Friend-1', 'http://chess.com/member/New_Friend-1', 'www.chess.com/member/New_Friend-1', 'chess.com/member/New_Friend-1/',
    ' https://www.chess.com/member/New_Friend-1?ref_id=1 ', 'https://www.chess.com/de/member/New_Friend-1', 'https://www.chess.com/member/New_Friend-1/stats', 'https://www.chess.com/stats/overview/New_Friend-1',
    'https://www.chess.com/stats/live/rapid/New_Friend-1', 'chess.com/stats/live/rapid/New_Friend-1/0', 'https://www.chess.com/stats/daily/chess/New_Friend-1', 'https://www.chess.com/stats/puzzles/New_Friend-1#top'])
    assert.equal(ccName(link), 'New_Friend-1', link);
});

test('anything else is left as he typed it', () => {
  for (const s of ['newfriend_demo', 'https://www.chess.com/', 'chess.com/member/', 'https://www.chess.com/game/live/123456', 'https://lichess.org/@/newfriend_demo', 'https://example.com/member/x', 'notchess.com/member/x'])
    assert.equal(ccName(s), s, s);
  assert.equal(ccName('  newfriend_demo '), 'newfriend_demo');
});
