// What a new or stronger person is shown (js/app.js needs a browser: its small rules are cut out of the source and run with stand-ins).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COURSES } from '../js/courses.js';

const src = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
// the declaration that starts with `head`: one line, or a function up to its closing brace at the margin
const cut = head => {
  const i = src.indexOf('\n' + head) + 1; assert.ok(i > 0, 'in js/app.js: ' + head);
  const eol = src.indexOf('\n', i), line = src.slice(i, eol);
  return line.startsWith('function') && line.endsWith('{') ? src.slice(i, src.indexOf('\n}', i) + 2) : line;
};
const run = (heads, scope, out) => new Function(...Object.keys(scope), `${heads.map(cut).join('\n')}\nreturn ${out};`)(...Object.values(scope));

test('the tour of your games is offered from 10 analysed games', () => {
  const at = (n, early = 0) => run(['function introReady'], { S: { games: [...Array.from({ length: n }, () => ({})), ...Array.from({ length: early }, () => ({ early: 1 }))] } }, 'introReady()');
  assert.equal(at(1), false); assert.equal(at(9), false); assert.equal(at(10), true);
  assert.equal(at(9, 5), false, 'a game still waiting for its deeper check does not count');
});
test('the tour: a mistake is a villain from two times, a painful game from a 70% peak', () => {
  const villains = run(['const introVillains'], { villainStats: () => [{ key: 'a', total: 0 }, { key: 'b', total: 1 }, { key: 'c', total: 2 }] }, 'introVillains()');
  assert.deepEqual(villains.map(x => x.key), ['c']);
  const painful = peak => run(['function introPainful'], { S: { games: [{ id: 'g' }], cls: { g: { score: 0, peak, events: [{ drop: 30 }] } } } }, 'introPainful()');
  assert.equal(painful(50), undefined); assert.ok(painful(70));
});
test('weak spots: no rows with nothing in them, and under 5 games one line says how many it needs', () => {
  const card = (games, stats) => run(['function villainCard'], { S: { games: Array(games).fill({}) }, villainStats: () => stats, villainRow: v => `<row ${v.key}>` }, 'villainCard()');
  assert.match(card(2, [{ key: 'a', total: 1 }]), /This needs 5 analyzed games; you have 2\./);
  assert.ok(!card(2, [{ key: 'a', total: 1 }]).includes('<row'));
  assert.equal(card(20, [{ key: 'a', total: 0 }]), '');
  const some = card(20, [{ key: 'a', total: 0 }, { key: 'b', total: 3 }]);
  assert.ok(some.includes('<row b>') && !some.includes('<row a>'));
});
test('the blunder check lesson is not put before a 1500 whose games do not ask for it', () => {
  const wanted = ({ level = null, spots = [], deck = {}, at = {} }) => run(['const bcWanted'], { S: { deck, meta: { lessonAt: at } }, myLevel: () => level, focusSpots: () => spots }, 'bcWanted()');
  assert.equal(wanted({ level: 1900 }), false);
  assert.equal(wanted({ level: 1100 }), true);
  assert.equal(wanted({ level: 1900, spots: [{ key: 'hung' }] }), true, 'their own games show the need');
  assert.equal(wanted({ level: 1900, at: { bcheck: 2 } }), true, 'started: it stays');
  assert.equal(wanted({ level: 1900, deck: { 'l-bcheck': {} } }), true, 'finished: it stays');
});
test('a lesson says "your" opening only through the step\'s own words, shown to someone who plays it', () => {
  const yours = /\byour (Caro|Accelerated|Dragon|Scandinavian|Najdorf|Italian|Evans|London)/i;
  let own = 0;
  for (const c of COURSES) {
    const { steps = [], ...head } = c;
    assert.ok(!yours.test(JSON.stringify(head)), c.id);
    for (const s of steps) {
      const { own: o, ...plain } = s;
      assert.ok(!yours.test(JSON.stringify(plain)), `${c.id}: ${JSON.stringify(plain).match(yours)?.[0]}`);
      if (o?.say) own++;
    }
  }
  assert.ok(own >= 3);
  assert.match(src, /if \(st\.own && \(SR\.effRep\(S\.meta\) \|\| \{\}\)\[st\.own\.slot\] === st\.own\.id\) st = \{ \.\.\.st, \.\.\.st\.own\.say \};/);
});
