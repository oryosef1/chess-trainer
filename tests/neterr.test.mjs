import { test } from 'node:test';
import assert from 'node:assert/strict';
import { failKind, scoutFailHtml } from '../js/neterr.js';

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
