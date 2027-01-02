// The "app is stuck" card (index.html, stuckCard): any stranger can meet it, so it says what to do in plain words and names nobody to write to.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const src = html.slice(html.indexOf('function stuckCard('), html.indexOf('\n(function () {\n  var QUIET ='));
// the card as the page draws it: -> its HTML
function card(he, mixed, boot = 'code') {
  let made = null;
  const view = { querySelector: () => (mixed ? null : { children: [], insertBefore: () => {} }), parentNode: { insertBefore: () => {} } };
  const document = { getElementById: id => (id === 'view' ? view : null), createElement: () => (made = { innerHTML: '' }) };
  const window = { __he: () => he, __boot: boot, __stage: [], __bootErr: '', __sdkThere: () => new Promise(() => {}) };
  new Function('window', 'document', 'navigator', src + '\nreturn stuckCard;')(window, document, { userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/140.0 Mobile Safari/537.36' })(mixed);
  return made.innerHTML;
}

test('the stuck card: try again, close the browser, Open offline if it is offered; no name and no address to write to', () => {
  for (const [he, mixed] of [[false, false], [false, true], [true, false], [true, true]]) {
    const t = card(he, mixed);
    assert.ok(!/Claude|screenshot|צילום מסך|@[a-z]|mailto:/i.test(t), t);
    assert.ok(t.includes('__fixCode()'), 'the button that reloads and repairs');
    assert.ok(t.includes(he ? 'פתח בלי רשת' : 'Open offline'), t);
  }
  // the name it points to is the button's own, on the card that has it
  for (const he of [false, true]) assert.ok(card(he, false, 'data').includes(`id="openoffline">${he ? 'פתח בלי רשת' : 'Open offline'}</button>`));
});
