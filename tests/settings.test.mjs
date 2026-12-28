// Settings, the pure part (js/settingsui.js; docs/specs/2026-12-22-ui-plan.md, step 6): the first page's rows, what each page holds, and its Hebrew
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SUBS, subOf, hrefOf, parentOf, mainHtml, subHtml } from '../js/settingsui.js';
import { hasHebrew } from '../js/i18n.js';

const prefs = { leadin: 'me', speed: 'n', mode: 'auto', text: 'm', sound: true, vibe: false, coords: true, coach: true, auto: false };
// what js/app.js gives each page, with every branch that says something of its own
const DATA = {
  training: { prefs, hours: [{ h: 1, on: false, label: '1' }, { h: 5, on: true, label: '5' }], remind: '', hasRep: true, newLimit: 25, rules: true },
  board: { prefs, setCard: '' },
  look: { prefs, looks: '' },
  sound: { prefs, sounds: '', voices: '' },
  games: { username: 'a"<b>', src: '', gamesMode: 'rapid', gmNote: 'Which of your games are imported and arrive by themselves. Bullet never comes in. Games already in your list stay.', fp: { on: true, label: '', sub: '' } },
  language: { lang: 'en' },
  data: { acct: '', gameCount: 5, importedCount: 2, email: 'x@example.com', delData: true,
    profiles: { signedIn: true, on: true, addIcon: '', acct: '', list: [{ id: '', name: 'Me', active: true, icon: '' }, { id: 'p2', name: 'Two', active: false, icon: '' }] } },
  engine: { wanted: 'full', credits: '' },
};
const page = (sub, more = {}) => subHtml(sub, { backLabel: 'Back', ...DATA[sub], ...more });
const values = Object.fromEntries(SUBS.map(([k]) => [k, `<span data-notr>${k}</span>`]));

test('the addresses: a row per page, each back to Settings, Settings back to Profile', () => {
  const html = mainHtml({ values, backLabel: 'Back' });
  assert.deepEqual(SUBS.map(([k]) => k), ['training', 'board', 'look', 'sound', 'games', 'language', 'data', 'engine']);
  for (const [k, title] of SUBS) {
    assert.ok(html.includes(`href="#settings-${k}"`), `a row opens ${k}`);
    assert.ok(html.includes(`<b>${title}</b><small><span data-notr>${k}</span></small>`), `the row of ${k} says its value`);
    assert.equal(parentOf(k), 'settings');
    assert.equal(hrefOf(subOf(k)), `#settings-${k}`);
  }
  assert.equal(parentOf(''), 'me');
  assert.equal(hrefOf(''), '#settings');
  assert.equal(subOf('nothing'), '');
  assert.equal(subOf(undefined), '');
  assert.ok(html.includes('data-page="settings"') && html.includes('t2back'));
});

test('at most one main button a page; Enter presses it (the username)', () => {
  assert.equal((mainHtml({ values, backLabel: 'Back' }).match(/t2main/g) || []).length, 0);
  for (const [k] of SUBS) assert.ok((page(k).match(/t2main/g) || []).length <= 1, k);
  assert.match(page('games'), /<button type="button" class="t2main" id="ccnsave" data-key="enter">Save<\/button>/);
  assert.ok(page('games').includes('value="a&quot;&lt;b&gt;"'), 'the username is escaped');
});

test('every setting has its control, on one page only', () => {
  const where = {
    training: ['id="hrsset"', 'id="remindcard"', 'data-nm="15"', 'data-k="leadin"', 'data-k="speed"', 'data-sw="auto"', 'id="rules"'],
    board: ['id="b"', 'data-sw="coords"'],
    look: ['id="lookcard"', 'id="modeopts"', 'data-k="mode"', 'data-k="text"'],
    sound: ['data-sw="sound"', 'data-sw="vibe"', 'data-sw="coach"'],
    games: ['id="ccn"', 'id="gmopts"', 'data-gm="blitz"', 'id="fpcount"'],
    language: ['data-l="en"', 'data-l="he"'],
    data: ['id="profs"', 'id="addprof"', 'id="exp"', 'id="cp"', 'href="#import"', 'id="bkin2"', 'id="sout"', 'id="deldata"'],
    engine: ['data-eng="full"', 'data-eng="lite"', 'id="engtest"'],
  };
  for (const [k, marks] of Object.entries(where)) for (const m of marks) {
    const on = SUBS.map(([s]) => s).filter(s => page(s).includes(m));
    assert.deepEqual(on, [k], m);
  }
  // switches say their state
  for (const [k] of SUBS) for (const b of page(k).match(/<button[^>]*class="item nochev sw"[^>]*>/g) || []) assert.match(b, /role="switch" aria-checked="(true|false)"/, k);
});

test('what shows only to some: the repertoire cards, delete, profiles', () => {
  assert.match(page('training', { hasRep: false }), /id="nmcard" hidden/);
  assert.match(page('training', { hasRep: false }), /id="leadcard" hidden/);
  assert.ok(!page('data', { delData: false }).includes('delcard'));
  const out = page('data', { profiles: { ...DATA.data.profiles, on: false, signedIn: false } });
  assert.ok(out.includes('Profiles need you to be signed in.') && !out.includes('id="profs"'));
});

// the text a reader sees: what stands between the tags, without what is never translated (data-notr)
const texts = html => html.replace(/<(\w+)[^>]*\sdata-notr[^>]*>[^<]*<\/\1>/g, '<x>').replace(/<div class="opts two" id="langs" data-notr>[\s\S]*?<\/div>/, '')
  .split(/<[^>]*>/).map(s => s.trim()).filter(s => /[A-Za-z]{2}/.test(s));

test('every English line of the pages has its Hebrew', () => {
  const all = [mainHtml({ values, backLabel: 'Back' }), ...SUBS.map(([k]) => page(k)),
    page('data', { profiles: { ...DATA.data.profiles, on: false, signedIn: false } }), page('data', { profiles: { ...DATA.data.profiles, on: false, signedIn: true } })];
  const miss = [...new Set(all.flatMap(texts))].filter(s => !hasHebrew(s) && !['Me', 'Two'].includes(s));
  assert.deepEqual(miss, []);
  // the values the first page's rows say (js/app.js settingsValues) and the rows that lead here
  for (const s of ["The look's own", 'Auto', 'Light', 'Dark', 'Large text', 'Sounds on', 'Sounds off', 'Coach', 'No username yet', 'Rapid only', 'Rapid and blitz', 'Not signed in', 'Full engine', 'Lite engine',
    'Training, board, look, account and your data']) assert.ok(hasHebrew(s), s);
});

test('js/app.js: the old addresses still land, and the shell has the module', () => {
  const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  assert.match(read('js/app.js'), /else if \(h === 'me-data'\) \(FROM === 'settings-data' \? history\.back\(\) : swapTo\('#settings-data'\)\)/);
  assert.match(read('js/app.js'), /function swapTo\(hash\) \{[^}]*location\.replace\(hash\); \}/); // (in place: no second entry in the history)
  assert.ok(read('sw.js').includes("'./js/settingsui.js'"));
  assert.match(read('index.html'), /href="js\/settingsui\.js\?v=ct-v\d+"/);
});
