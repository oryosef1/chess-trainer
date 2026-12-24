import test from 'node:test';
import assert from 'node:assert/strict';
import { openingHtml, textReason } from '../js/openui.js';

test('on an opening page the sentence under the main button stands before the quiet one', () => {
  const html = openingHtml({ key: 'x', backLabel: 'Back', title: 'X', done: 1, total: 4, due: 2, chapters: [], more: '', moreOpen: false,
    main: { id: 'rev', label: 'Review 2 moves' }, reason: textReason('Each one comes as a position on the board.'), quiet: { id: 'learn', label: 'Learn the next line' } });
  const main = html.indexOf('id="rev"'), why = html.indexOf('class="why"'), quiet = html.indexOf('id="learn"');
  assert.ok(main >= 0 && main < why && why < quiet);
});
