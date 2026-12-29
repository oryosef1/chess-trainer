// Choose your openings (docs/specs/2026-12-28-choose-openings.md): which of the starter's sets a player learns. The switches and what they leave on;
// two devices and an older version; the trees they fill; two White openings at the first move; the Hebrew.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { hasHebrew } = await import('../js/i18n.js');
const ST = await import('../js/starter.js');
const RC = await import('../js/repcat.js');
const PF = await import('../js/profile.js');
const { mergeMeta } = await import('../js/merge.js');
const { otherOpening } = await import('../js/truth.js');
const { leftAt, repAt } = await import('../js/opening.js');
const { chooseHtml, openingsHtml } = await import('../js/openui.js');

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const NEW = ['starter-qg', 'starter-sic', 'starter-kid'];
const DEFAULT = { w: ['starter-w'], e4: 'starter-e4', d: 'starter-d' };
const pick = (g, id, on = true, at = 1000) => ST.choose(g, id, on, at);
const all = (at = 1000) => NEW.reduce((g, id, i) => pick(g, id, true, at + i), undefined);

test('nothing chosen is the starter as it was', () => {
  assert.deepEqual(ST.chosen(undefined), DEFAULT);
  assert.deepEqual(ST.effRep({ rep: {} }), { w: 'starter-w', e4: 'starter-e4', d: 'starter-d', prep: [], kept: [] });
  const T = RC.repTrees(ST.effRep({}));
  assert.ok(!T.qg && !T.dragon && !T.kid, 'the new trees are not filled');
});

test('White: either or both, never none; against 1.e4 and 1.d4: one of two', () => {
  assert.deepEqual(ST.chosen(pick(undefined, 'starter-qg')).w, ['starter-w', 'starter-qg']);
  assert.equal(pick(undefined, 'starter-w', false), null, 'the only White opening stays on');
  const qg = pick(pick(undefined, 'starter-qg'), 'starter-w', false, 2000);
  assert.deepEqual(ST.chosen(qg).w, ['starter-qg']);
  assert.equal(pick(qg, 'starter-qg', false, 3000), null);
  assert.deepEqual(ST.chosen(pick(qg, 'starter-w', true, 3000)).w, ['starter-w', 'starter-qg']);
  const sic = pick(undefined, 'starter-sic');
  assert.equal(ST.chosen(sic).e4, 'starter-sic');
  assert.equal(pick(sic, 'starter-sic', false), null, 'one of the two is always chosen');
  assert.equal(pick(sic, 'starter-sic', true), null, 'no change');
  assert.equal(ST.chosen(pick(sic, 'starter-e4', true, 2000)).e4, 'starter-e4');
  assert.equal(ST.chosen(pick(undefined, 'starter-kid')).d, 'starter-kid');
  assert.equal(pick(undefined, 'starter-zzz'), null);
});

test('what is switched off keeps its lines, in a tree that is off', () => {
  let g = all();
  let T = RC.repTrees(ST.effRep({ gambits: g }));
  for (const k of ['white', 'qg', 'dragon', 'kid']) assert.ok(T[k] && T[k].on && T[k].lines.starter, `${k} on`);
  assert.ok(!T.caro.on && !T.d.on, 'the two answers he left are off');
  assert.ok(T.caro.lines && T.d.lines, 'and have their lines');
  g = pick(pick(g, 'starter-e4', true, 5000), 'starter-d', true, 5001);
  g = pick(g, 'starter-qg', false, 5002);
  T = RC.repTrees(ST.effRep({ gambits: g }));
  assert.ok(T.white.on && T.caro.on && T.d.on);
  for (const k of ['qg', 'dragon', 'kid']) assert.ok(T[k] && !T[k].on && T[k].lines.starter, `${k} kept, off`);
});

test('a starter player\'s own picks stay where he has them; a profile with its own trees is not looked at', () => {
  const own = { rep: { w: 'white', e4: 'dragon' }, repMode: 'own', gambits: all() };
  assert.equal(ST.effRep(own), own.rep);
  const T = RC.repTrees(ST.effRep({ rep: { e4: 'dragon' }, repMode: 'starter', gambits: pick(pick(undefined, 'starter-sic'), 'starter-e4', true, 2000) }));
  assert.ok(!T.dragon.on && T.dragon.id === 'dragon', 'where both fill one tree, his own is the one kept');
});

test('two devices: switches of different openings are both kept, and each group ends the same on both', () => {
  const base = {};
  const a = { gambits: pick(undefined, 'starter-sic', true, 100) }, b = { gambits: pick(undefined, 'starter-kid', true, 200) };
  for (const [o, t] of [[a, b], [b, a]]) {
    const c = ST.chosen(mergeMeta(base, o, t).gambits);
    assert.deepEqual([c.e4, c.d], ['starter-sic', 'starter-kid']);
  }
  // the same group: the later switch wins
  const s = pick(undefined, 'starter-sic', true, 100), back = { gambits: pick(s, 'starter-e4', true, 300) }, again = { gambits: pick(undefined, 'starter-sic', true, 200) };
  for (const [o, t] of [[back, again], [again, back]]) assert.equal(ST.chosen(mergeMeta({ gambits: s }, o, t).gambits).e4, 'starter-e4');
  // each switched another White opening off: the one switched off first comes back, on both
  const both = pick(undefined, 'starter-qg', true, 100);
  const x = { gambits: pick(both, 'starter-w', false, 200) }, y = { gambits: pick(both, 'starter-qg', false, 300) };
  for (const [o, t] of [[x, y], [y, x]]) assert.deepEqual(ST.chosen(mergeMeta({ gambits: both }, o, t).gambits).w, ['starter-w']);
});

test('an older version that saves the settings keeps the choice', () => {
  const chosen = all();
  // it merges what it saved (a sound switch, a gambit it knows: the same setGambit) with what is there
  const base = { gambits: chosen, sound: true };
  const old = { gambits: RC.setGambit(chosen, 'evans', true, 9000), sound: false };
  const m = mergeMeta(base, old, base);
  assert.deepEqual(ST.chosen(m.gambits), ST.chosen(chosen));
  assert.equal(m.gambits.evans.on, true);
  assert.deepEqual(PF.cfgRestore({}, PF.cfgCopy({ ccUser: 'someone', gambits: chosen })).gambits, chosen);
});

test('a set this version does not know does not break anything', () => {
  const g = { 'starter-zzz': { on: true, at: 9 }, 'starter-sic': { on: true, at: 5 } };
  const rep = ST.effRep({ gambits: g });
  assert.equal(rep.w, 'starter-w'); assert.equal(rep.e4, 'starter-sic');
  assert.ok(RC.repTrees(rep).dragon.on);
  assert.ok(RC.repTrees({ ...rep, also: ['starter-zzz'], kept: [...rep.kept, 'starter-zzz'] }).white.on);
});

test('the lines of the new sets are under their own ids, and play from their side', () => {
  for (const [id, tree, prefix] of [['starter-qg', 'qg', /^sq-/], ['starter-sic', 'dragon', /^ss-/], ['starter-kid', 'kid', /^sk-/]]) {
    const L = RC.REPCAT[id].lines();
    assert.equal(RC.REPCAT[id].tree, tree); assert.equal(L.starter, true);
    assert.ok(L.P.length && L.P.every(p => prefix.test(p.id)), `${id}: ids`);
    assert.deepEqual([...L.order].sort(), L.P.map(p => p.id).sort(), `${id}: order`);
    for (const p of L.P) { const c = new Chess(); for (const san of p.moves.split(' ')) assert.ok(c.move(san), `${p.id}: ${san}`); }
  }
  assert.ok(RC.REPCAT['starter-qg'].lines().P.every(p => p.moves.startsWith('d4 ')));
  assert.ok(RC.REPCAT['starter-sic'].lines().P.every(p => p.moves.startsWith('e4 c5')));
  assert.ok(RC.REPCAT['starter-kid'].lines().P.every(p => !p.moves.startsWith('e4 ')));
});

test('with both White openings on, 1.e4 and 1.d4 are both right at the first move', () => {
  const white = { key: 'white', side: 'w', P: RC.REPCAT['starter-w'].lines().P };
  const qg = { key: 'qg', side: 'w', alt: true, P: RC.REPCAT['starter-qg'].lines().P };
  const start = new Chess().fen();
  assert.equal(otherOpening([white, qg], white, start, 'd4'), qg);
  assert.equal(otherOpening([white, qg], qg, start, 'e4'), white);
  assert.equal(otherOpening([white, qg], white, start, 'h4'), null, 'a move of neither is a miss');
  assert.equal(leftAt([white, qg], ['d4', 'd5'], 'w'), null);
  assert.equal(leftAt([white, qg], ['e4', 'e5'], 'w'), null);
  const off = leftAt([white, qg], ['h4'], 'w');
  assert.equal(off.ply, 0); assert.deepEqual(off.book.slice().sort(), ['d4', 'e4']);
  assert.equal(leftAt([white], ['d4'], 'w').ply, 0, 'with 1.e4 alone, 1.d4 is out of the book');
  const r = repAt([white, qg], [], null, 'w');
  assert.equal(r.ourMove, 'e4'); assert.deepEqual(r.also.map(a => [a.tree.key, a.ourMove]), [['qg', 'd4']]);
  assert.match(read('js/app.js'), /if \(!TREES\.white\.off && !TREES\.qg\.off\) TREES\.qg\.alt = true;/);
});

test('the page: the row, the three groups, the only White opening', () => {
  const app = read('js/app.js');
  assert.match(app, /choose: SR\.useStarter\(S\.meta\)/);
  const page = { rows: [], gambits: [], preps: [], away: [], reason: '', more: '' };
  assert.match(openingsHtml({ ...page, choose: true }), /href="#choose"/);
  assert.doesNotMatch(openingsHtml(page), /href="#choose"/);
  // the gambits come after both White openings, not between them
  const row = key => ({ key, route: key, name: `tree-${key}`, total: 1, learned: 0, due: 0, more: 0 });
  const both = openingsHtml({ ...page, rows: ['white', 'qg', 'dragon'].map(row), gambits: [{ key: 'evans', route: 'evans', name: 'Evans Gambit', line: '1.e4', row: null }] });
  const at = x => both.indexOf(x);
  assert.ok(at('tree-white') < at('tree-qg') && at('tree-qg') < at('id="opgambits"') && at('id="opgambits"') < at('tree-dragon'));
  const c = (id, on) => ({ id, name: 'N', moves: '1.e4', line: 'L', on });
  const html = chooseHtml({ backLabel: 'Back', groups: [{ key: 'w', title: 'As White', many: true, choices: [c('starter-w', true), c('starter-qg', false)] }] });
  assert.match(html, /aria-checked="true" aria-disabled="true" data-pick="starter-w"/);
  assert.match(html, /aria-checked="false" data-pick="starter-qg"/);
});

test('below 1000 a gambit not started is not suggested: listed after all his openings; a started one stays where it was', () => {
  const page = { rows: [], gambits: [], preps: [], away: [], reason: '', more: '' };
  const row = key => ({ key, route: key, name: `tree-${key}`, total: 1, learned: 0, due: 0, more: 0 });
  const rows = ['white', 'caro', 'd'].map(row), evans = { key: 'evans', route: 'evans', name: 'Evans Gambit', line: '1.e4', row: null };
  const low = openingsHtml({ ...page, rows, gambits: [evans], gambitsLater: true });
  assert.ok(low.indexOf('tree-d') < low.indexOf('data-gambit="evans"'), 'still on the page, after his openings');
  assert.doesNotMatch(low, /Gambits to try/);
  assert.match(low, /<h3>Gambits<\/h3>/);
  assert.ok(hasHebrew('Gambits'));
  const started = openingsHtml({ ...page, rows, gambits: [{ ...evans, row: row('evans') }], gambitsLater: true });
  assert.ok(started.indexOf('tree-evans') < started.indexOf('tree-caro'), 'one he started stays under White');
  const up = openingsHtml({ ...page, rows, gambits: [evans] });
  assert.ok(up.indexOf('Gambits to try') > 0 && up.indexOf('data-gambit="evans"') < up.indexOf('tree-caro'), 'from 1000 as before');
  assert.match(read('js/app.js'), /gambitsLater: weakCoach\(knownLevel\(\) \?\? myLevel\(\)\)/);
});

test('every new string has Hebrew', () => {
  const app = read('js/app.js'), block = app.slice(app.indexOf('const PICKS'), app.indexOf('function vChoose'));
  const strings = [...block.matchAll(/'((?:[^'\\]|\\.)*)'|"([^"]*)"/g)].map(m => (m[1] ?? m[2]).replace(/\\'/g, "'")).filter(s => /[A-Za-z]{3}/.test(s) && !s.startsWith('starter-'));
  assert.ok(strings.length >= 14, `${strings.length} strings`);
  for (const s of strings) assert.ok(hasHebrew(s), s);
  for (const id of NEW) { const L = RC.REPCAT[id].lines(); assert.ok(hasHebrew(L.name), L.name); assert.ok(hasHebrew(L.sub), L.sub); }
  for (const s of ['Choose your openings', 'An opening you switch off keeps its lines and progress.', 'At least one stays on.', "Queen's Gambit", "King's Indian", '1.d4 and 2.c4', "Queen's Gambit lines", "King's Indian lines", 'Sicilian lines', 'When you have White: 1.e4', 'When you have White: 1.d4']) assert.ok(hasHebrew(s), s);
  for (const line of block.matchAll(/'[^']*', '1\.[^']*', '([^']+)'\]/g)) assert.ok(line[1].split(' ').length <= 10, line[1]);
});

test('the new files are in the service worker\'s SHELL and preloaded', () => {
  const sw = read('sw.js'), shell = sw.slice(sw.indexOf('const SHELL'), sw.indexOf('];', sw.indexOf('const SHELL')));
  for (const f of ['starter-qg', 'starter-sic', 'starter-kid', 'i18n-he-pick']) {
    assert.ok(shell.includes(`'./js/${f}.js'`), `${f} is in SHELL`);
    if (f !== 'i18n-he-pick') assert.match(read('index.html'), new RegExp(`<link rel="modulepreload" href="js/${f}\\.js(\\?v=ct-v\\d+)?">`), `${f} is preloaded`); // (the Hebrew loads only in Hebrew)
  }
});
