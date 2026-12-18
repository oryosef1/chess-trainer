// De-Or (docs/specs/2026-12-19-new-users.md section 0): the app no longer decides anything by Or's or Bini's Chess.com names. Each profile
// has its own config in its saved data, js/legacy.js writes theirs once, and js/repcat.js turns a profile's picks into trees.
// 1 the guard: no file in js/ but js/legacy.js names them or their seed files; 2 the migration gives each of them the config that keeps
// their app as it was, keeps their own later choices and never touches a stranger; 3 their picks give the same trees, lines and on/off as
// before; 4 the lessons' own-game positions ship without opponents' names, and every one is a game of Or's seed (his texts still name them).
// The stranger's walk through every screen is e2e/stranger.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as LEG from '../js/legacy.js';
import { REPCAT, repTrees, hasRep } from '../js/repcat.js';
import { binifyRep } from '../js/rep_bini.js';
import { WPIECES, WORDER } from '../js/white.js';
import { BINI_DRPIECES, BINI_DRORDER } from '../js/dragon.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = f => readFileSync(join(ROOT, f), 'utf8');
const files = dir => readdirSync(join(ROOT, dir)).flatMap(f => statSync(join(ROOT, dir, f)).isDirectory() ? files(join(dir, f)) : [join(dir, f)]);

test('1 guard: oryosef2030, bi-p and their seed files are named only in js/legacy.js', () => {
  const bad = [];
  for (const f of files('js')) {
    if (f === join('js', 'legacy.js')) continue;
    read(f).split('\n').forEach((line, i) => { if (/oryosef2030|(?<![\w-])bi-p(?![\w])|games-seed/i.test(line)) bad.push(`${f}:${i + 1}: ${line.trim().slice(0, 120)}`); });
  }
  assert.deepEqual(bad, [], 'move these into js/legacy.js (a migration) or the profile config');
  assert.match(read('js/legacy.js'), /oryosef2030/); // (the guard looks for the right spelling)
});

test('2 Or\'s profile: his trees, the Najdorf prep, the game rules, his seed, his own positions and the old texts', () => {
  const m = { ccUser: 'oryosef2030', xp: { total: 5 } };
  assert.equal(LEG.migrate(m, m.ccUser), true);
  assert.deepEqual(m.rep, { w: 'white', e4: 'dragon', d: 'gr', prep: ['najdorf'], kept: ['caro', 'd'] });
  assert.equal(m.rules, true); assert.equal(m.games, undefined, 'rapid (the default)');
  assert.equal(LEG.seedUrl(m.seed), 'data/games-seed.json');
  assert.equal(m.owner, 1); assert.equal(m.legacy, 1); assert.equal(m.cfg, LEG.CFG_V);
  assert.deepEqual(m.xp, { total: 5 }, 'the rest of the save is untouched');
  assert.equal(LEG.migrate(m, m.ccUser), false, 'once');
  // his own later choices win: the rules switched off, blitz games
  const m2 = { ccUser: 'oryosef2030', rules: false, games: 'blitz' }; LEG.migrate(m2, 'OrYosef2030');
  assert.equal(m2.rules, false); assert.equal(m2.games, 'blitz'); assert.equal(m2.cfg, LEG.CFG_V);
});

test('2 Bini\'s profile: his own trees, blitz, his seed, no game rules, not the owner of the lessons\' positions', () => {
  const m = { ccUser: 'bi-p' };
  assert.equal(LEG.migrate(m, 'bi-p'), true);
  assert.deepEqual(m.rep, { w: 'white-b', e4: 'dragon-b', d: 'd-b', kept: ['scand'] });
  assert.equal(m.games, 'blitz'); assert.equal(m.rules, undefined, 'off (the default)');
  assert.equal(LEG.seedUrl(m.seed), 'data/games-seed-bi-p.json');
  assert.equal(m.owner, undefined); assert.equal(m.legacy, 1);
  const m2 = { ccUser: 'bi-p', games: 'rapid' }; LEG.migrate(m2, 'bi-p'); assert.equal(m2.games, 'rapid', 'his own choice of games stays');
  for (const k of ['or', 'bini']) assert.ok(existsSync(join(ROOT, LEG.seedUrl(k))), k);
});

test('2 a stranger: nothing is written, the defaults hold (no trees, no seed, rapid, no rules)', () => {
  for (const u of ['bob123', '', undefined, 'constructor', '__proto__', 'bi-p2', 'xoryosef2030']) {
    const m = { ccUser: u, puz: { r: 1200 } }, before = JSON.stringify(m);
    assert.equal(LEG.migrate(m, u), false, String(u)); assert.equal(JSON.stringify(m), before, String(u));
  }
  assert.equal(LEG.seedUrl(undefined), null); assert.equal(LEG.seedUrl('toString'), null);
  assert.equal(hasRep(undefined), false); assert.equal(hasRep({}), false); assert.equal(hasRep({ kept: ['caro'], prep: ['najdorf'] }), false);
  assert.deepEqual(repTrees(undefined), {});
  // a profile that has its config already (a stranger after the first run) is never turned into a legacy one
  const m = { ccUser: 'bi-p', cfg: LEG.CFG_V, rep: { w: 'white' } }; assert.equal(LEG.migrate(m, 'bi-p'), false); assert.deepEqual(m.rep, { w: 'white' });
});

test('3 the picks give the trees each of them had: which are on, which are kept off, and whose lines they hold', () => {
  const on = r => Object.entries(r).filter(([, v]) => v.on).map(([k]) => k).sort(), off = r => Object.entries(r).filter(([, v]) => !v.on).map(([k]) => k).sort();
  const or = { w: 'white', e4: 'dragon', d: 'gr', prep: ['najdorf'], kept: ['caro', 'd'] }, R = repTrees(or);
  assert.deepEqual(on(R), ['dragon', 'gr', 'najdorf', 'white']); assert.deepEqual(off(R), ['caro', 'd']);
  for (const v of Object.values(R)) assert.equal(v.lines, null, 'Or\'s trees keep their own lines');
  assert.ok(hasRep(or));
  const bini = { w: 'white-b', e4: 'dragon-b', d: 'd-b', kept: ['scand'] }, B = repTrees(bini), ref = binifyRep({ WPIECES, WORDER });
  assert.deepEqual(on(B), ['d', 'dragon', 'white']); assert.deepEqual(off(B), ['caro'], 'his Scandinavian, off; the Grünfeld and the prep are not his');
  assert.deepEqual(B.white.lines, ref.white); assert.deepEqual(B.d.lines, ref.d);
  assert.deepEqual(Object.keys(B.caro.lines).sort(), Object.keys(ref.caro).sort()); assert.deepEqual(B.caro.lines.P, ref.caro.P);
  assert.equal(B.dragon.lines.P, BINI_DRPIECES); assert.equal(B.dragon.lines.order, BINI_DRORDER);
  assert.equal(repTrees(bini).white.lines.P, B.white.lines.P, 'his lines are made once: the head start\'s walks are the ones the app uses');
  // a pick wins over a kept tree with the same key; unknown ids are ignored
  const X = repTrees({ e4: 'caro', kept: ['scand'], prep: ['nope'] }); assert.deepEqual(on(X), ['caro']); assert.equal(X.caro.lines, null);
  for (const [id, c] of Object.entries(REPCAT)) assert.ok(['w', 'e4', 'd', 'prep'].includes(c.slot), id);
});

test('4 the lessons\' positions from Or\'s games ship without opponents\' names; each is one of his seed games', () => {
  const seed = JSON.parse(read('data/games-seed.json')), bini = JSON.parse(read('data/games-seed-bi-p.json'));
  const names = [...new Set([...seed, ...bini].map(g => g.opp).filter(n => n && n.length >= 4))];
  const ends = new Set(seed.map(g => g.end));
  const walk = (x, out) => { if (Array.isArray(x)) x.forEach(y => walk(y, out)); else if (x && typeof x === 'object') { if ('fen' in x) out.push(x); else for (const v of Object.values(x)) walk(v, out); } return out; };
  let own = 0;
  for (const f of ['data/lessons2.json', 'data/positional.json', 'data/rookend.json']) {
    const text = read(f), left = names.filter(n => text.includes(n));
    assert.deepEqual(left, [], `${f}: opponents' usernames`);
    for (const x of walk(JSON.parse(text), [])) {
      if (x.src === 'master') { assert.ok(x.title, `${f}: a master game keeps its title`); continue; }
      const end = x.end || (x.game && x.game.end);
      assert.ok(ends.has(end), `${f}: ${x.fen}: its game (end ${end}) is in Or's seed, so his screens name the opponent`);
      own++;
    }
  }
  assert.equal(own, 131 + 95 + 4);
});
