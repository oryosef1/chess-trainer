// Desktop mode (docs/specs/2026-12-19-desktop.md): the pure part (js/desk.js) and the text scale of every stylesheet (tools/desk_scale.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DESK_QUERY, deskScale, ME_PAGES, ME_SUBS, LISTS, splitOf, pickGame, defaultDetail } from '../js/desk.js';
import { scaleCss, cssFiles, jsFiles, JS_PX } from '../tools/desk_scale.mjs';

test('splitOf: Games and its summaries, Me and its sub-pages; everything else is not split', () => {
  assert.deepEqual(splitOf('games'), { list: 'games', detail: null });
  assert.deepEqual(splitOf('#game-abc123'), { list: 'games', detail: ['game', 'abc123'] });
  assert.equal(splitOf('game-abc123-14'), null); // a deep link into the step-through: a board screen
  assert.deepEqual(splitOf('game-abc123-full'), { list: 'games', detail: ['game', 'abc123', 'full'] }); // the whole game, beside the list too
  assert.deepEqual(splitOf('me'), { list: 'me', detail: null });
  assert.deepEqual(splitOf('progress'), { list: 'me', detail: null });
  for (const p of ME_PAGES) assert.deepEqual(splitOf(p), { list: 'me', detail: [p] });
  for (const p of ME_SUBS) assert.deepEqual(splitOf('me-' + p), { list: 'me', detail: ['me', p] }); // the Details pages of Me (one truth)
  assert.equal(splitOf('me-nothing'), null);
  assert.deepEqual(splitOf('settings'), { list: 'me', detail: ['settings'] });
  assert.deepEqual(splitOf('settings-data'), { list: 'me', detail: ['settings', 'data'] }); // a page of Settings, beside Profile too
  for (const h of ['me-skills', 'skill-tactics', 'skill']) assert.equal(splitOf(h), null, h); // the Skills page and a skill take the whole screen (a grid of cards)
  for (const l of ['games', 'me']) assert.ok(Array.isArray(LISTS[l]), l);
  for (const h of ['', 'today', 'train', 'roast', 'roast-2026-12-07', 'analysis', 'import', 'week-x', 'dragon', 'spar', 'game-']) assert.equal(splitOf(h), null, h);
});

test('pickGame: the newest loss not reviewed, else the newest game', () => {
  const gs = [{ rid: 'a', r: 'win' }, { rid: 'b', r: 'loss', rev: true }, { rid: 'c', r: 'loss' }, { rid: 'd', r: 'loss' }];
  const by = { lost: g => g.r === 'loss', reviewed: g => !!g.rev };
  assert.equal(pickGame(gs, by), 'c');
  assert.equal(pickGame(gs.slice(0, 2), by), 'a');
  assert.equal(pickGame([], by), null);
  assert.equal(pickGame(null), null);
});

test('defaultDetail: a game summary for Games, the weekly report for Me', () => {
  assert.deepEqual(defaultDetail('games', 'c'), ['game', 'c']);
  assert.equal(defaultDetail('games', null), null);
  assert.deepEqual(defaultDetail('me'), ['week']);
});

test('deskScale: 1, 1.1 from 1000 px high, 1.4 from 1300; the query and the CSS agree', () => {
  assert.deepEqual([760, 999, 1000, 1080, 1299, 1300, 1440].map(deskScale), [1, 1, 1.1, 1.1, 1.1, 1.4, 1.4]);
  assert.equal(DESK_QUERY, '(min-width:1600px) and (min-height:760px)');
  const css = readFileSync(new URL('../css/base.css', import.meta.url), 'utf8');
  assert.ok(css.includes('@media (min-width:1600px) and (min-height:760px)'), 'the desktop block of css/base.css uses DESK_QUERY');
  assert.match(css, /@media \(min-width:1600px\) and \(min-height:1000px\)\{:root\{--desk-scale:1\.1\}/);
  assert.match(css, /@media \(min-width:1600px\) and \(min-height:1300px\)\{:root\{--desk-scale:1\.4\}/);
});

test('scaleCss: px font sizes take --desk-scale, nothing else changes', () => {
  assert.equal(scaleCss('.a{font-size:14px}.b{color:red;font-size: 13.5px!important}'), '.a{font-size:calc(14px*var(--desk-scale,1))}.b{color:red;font-size:calc(13.5px*var(--desk-scale,1))!important}');
  assert.equal(scaleCss('body{font:16px/1.5 var(--f-body)}.c{font:600 15px/1.35 x}'), 'body{font:calc(16px*var(--desk-scale,1))/1.5 var(--f-body)}.c{font:600 calc(15px*var(--desk-scale,1))/1.35 x}');
  assert.equal(scaleCss('.h{font:12px;color:red}.i{font:12px}'), '.h{font:calc(12px*var(--desk-scale,1));color:red}.i{font:calc(12px*var(--desk-scale,1))}', 'a size alone in font:');
  for (const same of ['.d{font:inherit}', '.e{--sk-font:"Rubik Vinyl",var(--f-head)}', '.f{font-size:clamp(56px,16vw,92px)}', '.g{font-size:1.2em;width:14px}']) assert.equal(scaleCss(same), same);
  const once = scaleCss('.a{font-size:14px}'); assert.equal(scaleCss(once), once);
});

test('every stylesheet scales its font sizes (run node tools/desk_scale.mjs after adding CSS)', () => {
  for (const f of cssFiles()) { const css = readFileSync(f, 'utf8'); assert.equal(scaleCss(css), css, f.split('/').pop() + ': a px font size without --desk-scale'); }
});

test('no literal px font size written by js/*.js (style attributes, .style.fontSize): each takes --desk-scale', () => {
  for (const ok of ['font-size:calc(14px*var(--desk-scale,1))', 'font-size:${Math.round(w * 0.48)}px', "fontSize = 'calc(28px*var(--desk-scale,1))'"]) assert.ok(!JS_PX.test(ok), ok);
  for (const bad of ['style="width:100%;font-size:16px"', "el.style.fontSize = '28px'", 'fontSize: "12px"']) assert.ok(JS_PX.test(bad), bad);
  const found = [];
  for (const f of jsFiles()) readFileSync(f, 'utf8').split('\n').forEach((l, i) => { if (JS_PX.test(l)) found.push(`${f.split('/').pop()}:${i + 1}`); });
  assert.deepEqual(found, []);
});

test('every stylesheet has its braces balanced (a stray } drops the rule after it)', () => {
  for (const f of cssFiles()) {
    const css = readFileSync(f, 'utf8').replace(/\/\*[^]*?\*\//g, ''); let d = 0, min = 0;
    for (const ch of css) { if (ch === '{') d++; else if (ch === '}') { d--; min = Math.min(min, d); } }
    assert.deepEqual([d, min], [0, 0], f.split('/').pop());
  }
});
