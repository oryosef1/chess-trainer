import { test } from 'node:test';
import assert from 'node:assert/strict';
import { failKind, scoutFailHtml, signInFail, NO_NET } from '../js/neterr.js';
import { failInfo, failText } from '../js/sync.js';

const offline = new TypeError('Failed to fetch');
const status = s => Object.assign(new Error('answered ' + s), { status: s });

test('a failed request is told apart: no connection, no such name, busy, no answer', () => {
  assert.equal(failKind(offline), 'offline');
  assert.equal(failKind(new TypeError('Load failed')), 'offline');
  assert.equal(failKind(new Error('x'), false), 'offline');
  assert.equal(failKind(status(404)), 'noname');
  assert.equal(failKind({ code: 'li-404' }), 'noname');
  assert.equal(failKind(status(429)), 'busy');
  assert.equal(failKind(status(503)), 'busy');
  assert.equal(failKind({ code: 'li-429' }), 'busy');
  assert.equal(failKind(Object.assign(new Error('x'), { name: 'AbortError' })), 'slow');
  assert.equal(failKind(new TypeError('x is not a function')), 'other');
});

test('the scout says which it was, never the raw error', () => {
  assert.match(scoutFailHtml('chesscom', 'demo_user', offline), /No connection\. Try again\./);
  assert.doesNotMatch(scoutFailHtml('chesscom', 'demo_user', offline), /Failed to fetch|username/);
  assert.match(scoutFailHtml('chesscom', 'demo_user', status(404)), /No Chess\.com player called<\/span> <b data-notr>demo_user<\/b>/);
  assert.match(scoutFailHtml('lichess', 'demo_user', status(502)), /Lichess is busy\. Try again later\./);
});

test('a failed sign-in is said in plain words, the code only apart from them', () => {
  const code = c => Object.assign(new Error('Firebase: Error (' + c + ').'), { code: c });
  assert.deepEqual(signInFail(code('auth/network-request-failed')), { say: NO_NET, code: '' });
  assert.deepEqual(signInFail(new TypeError('Failed to fetch')), { say: NO_NET, code: '' });
  assert.deepEqual(signInFail(code('auth/internal-error'), false), { say: NO_NET, code: '' });
  assert.deepEqual(signInFail(code('auth/unauthorized-domain')), { say: 'Sign-in did not work. Try again.', code: 'auth/unauthorized-domain' });
  assert.deepEqual(signInFail(code('auth/account-exists-with-different-credential')), { say: 'This address has a password. Tap "Use email instead".', code: '' });
  assert.deepEqual(signInFail(new Error('boom')), { say: 'Sign-in did not work. Try again.', code: '' });
});

test('a web page instead of the games has its own words', () => {
  const page = Object.assign(new Error('x'), { code: 'web-page' });
  assert.equal(failKind(page), 'page');
  assert.match(scoutFailHtml('chesscom', 'demo_user', page), /Chess\.com did not send the games\. Try again\./);
  assert.match(scoutFailHtml('lichess', 'demo_user', page), /Lichess did not send the games\. Try again\./);
  assert.equal(failText(failInfo('Chess.com', page)), 'Chess.com did not send your games — tap to try again');
});
