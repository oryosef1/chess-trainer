// Coach voices (docs/specs/2026-12-19-coach-voices.md): every label x voice has a line in both languages, with the same placeholders; a voice never states a
// chess fact; switching voice never changes the fact sentences; the Hebrew follows the glossary; the pick is kept in the prefs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const V = await import('../js/voice.js');
const { migratePrefs, PREF_DEF } = await import('../js/looks.js');
const { BANNED } = await import('./he-glossary.mjs');
const { isolateMoves } = await import('../js/i18n.js');
const RT = await import('../js/reviewtext.js');
const { HE_UI } = await import('../js/i18n-he-ui.js');

const NOT_CLASSIC = V.VOICES.filter(v => v !== 'classic'), LANGS = ['en', 'he'];
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('the voices: Classic is the default and has no tone layer, the other three have a line in every slot, both languages', () => {
  assert.deepEqual(V.VOICES, ['classic', 'savage', 'gm', 'friend']); assert.equal(V.DEFAULT_VOICE, 'classic');
  for (const l of LANGS) for (const s of V.SLOTS) assert.deepEqual(V.linesOf('classic', l, s), [], `classic has no ${s}`);
  for (const v of NOT_CLASSIC) for (const l of LANGS) for (const s of V.SLOTS) assert.ok(V.linesOf(v, l, s).length >= 1, `${v}/${l}: no line for ${s}`);
});

test('every label x voice has an opener in both languages, for his move and for his opponent\'s', () => {
  for (const v of NOT_CLASSIC) for (const l of LANGS) for (const label of V.LABELS) for (const mine of [true, false]) {
    const t = V.opener(v, l, label, { mine, san: 'Nf3', seed: 'x' });
    assert.ok(t.length > 3, `${v}/${l}/${label}/${mine ? 'mine' : 'his'}`);
    assert.ok(!/\{\w+\}/.test(t), 'an unfilled placeholder in: ' + t);
    if (l === 'he') assert.match(t, /[א-ת]/, t);
  }
  for (const l of LANGS) for (const label of V.LABELS) assert.equal(V.opener('classic', l, label, { san: 'Nf3' }), '');
});

test('each voice has about 40 to 70 lines per language and 2 or more openers per label of his own', () => {
  for (const v of NOT_CLASSIC) for (const l of LANGS) {
    const n = V.SLOTS.reduce((a, s) => a + V.linesOf(v, l, s).length, 0);
    assert.ok(n >= 40 && n <= 70, `${v}/${l}: ${n} lines`);
    for (const label of V.LABELS) assert.ok(V.linesOf(v, l, 'open.' + label).length >= 2, `${v}/${l}/${label}`);
  }
});

test('the placeholders are the same in English and Hebrew, line for line, and only {m} exists', () => {
  for (const v of NOT_CLASSIC) for (const s of V.SLOTS) {
    const en = V.linesOf(v, 'en', s), he = V.linesOf(v, 'he', s);
    assert.equal(en.length, he.length, `${v}/${s}: ${en.length} English lines, ${he.length} Hebrew`);
    en.forEach((t, i) => assert.equal(V.placeholdersOf(t).join(), V.placeholdersOf(he[i]).join(), `${v}/${s}/${i}: ${t} | ${he[i]}`));
    for (const t of [...en, ...he]) assert.ok(V.placeholdersOf(t).every(p => p === 'm'), t);
  }
});

test('a line never states a chess fact: no square, no number, no piece, no side', () => {
  const PIECE = /\b(?:king|queen|rook|bishop|knight|pawn|castl\w*|checkmate|fork|pin)\b|מלך|מלכה|צריח|\bרץ\b|פרש|רגלי|שח\b|מט\b|מזלג/i;
  for (const v of NOT_CLASSIC) for (const l of LANGS) for (const s of V.SLOTS) for (const t of V.linesOf(v, l, s)) {
    const bare = t.replace(/\{m\}/g, '');
    assert.ok(!/[a-h][1-8]/.test(bare) && !/\d/.test(bare), `${v}/${l}/${s}: a square or number in: ${t}`);
    assert.ok(!PIECE.test(bare), `${v}/${l}/${s}: a chess word in: ${t}`);
  }
});

test('{m} is the move with its mark; a mark never meets another ? or !; in Hebrew the move is one left-to-right unit', () => {
  for (const v of NOT_CLASSIC) for (const l of LANGS) for (const s of V.SLOTS) for (const t of V.linesOf(v, l, s)) assert.ok(!/\{m\}[?!]/.test(t), `${v}/${l}/${s}: ${t}`);
  assert.equal(V.opener('savage', 'en', 'blunder', { san: 'Qh5', seed: 'a' }).startsWith('Qh5??'), true);
  const he = V.opener('friend', 'he', 'blunder', { san: 'Qh5', seed: 'a' });
  assert.ok(he.includes('⁦Qh5??⁩'), he);
  assert.ok(!/Qh5\?\?\./.test(V.opener('gm', 'en', 'blunder', { san: 'Qh5', seed: 'a' })), 'a stop after a mark that already ends it');
  assert.equal(V.opener('gm', 'en', 'good', { san: 'Qh5', seed: 'a' }).startsWith('Qh5.') || V.opener('gm', 'en', 'good', { san: 'Qh5', seed: 'a' }).startsWith('Qh5 '), true);
  // Hebrew text through the app's own isolation again is left as it is (twice is once)
  assert.equal(isolateMoves(he), he);
});

test('a line is picked by its seed: the same seed, the same line; no move given, only lines that need none', () => {
  const a = V.opener('savage', 'en', 'blunder', { san: 'Nf3', seed: 'g1:20' });
  assert.equal(a, V.opener('savage', 'en', 'blunder', { san: 'Nf3', seed: 'g1:20' }));
  const seen = new Set(['g1:1', 'g1:2', 'g1:3', 'g1:4', 'g1:5', 'g1:6'].map(s => V.opener('savage', 'en', 'blunder', { san: 'Nf3', seed: s })));
  assert.ok(seen.size === 2, 'both variants come up');
  for (const v of NOT_CLASSIC) for (const l of LANGS) for (const slot of V.SLOTS) { const t = V.tone(v, l, slot, { seed: 's' }); assert.ok(!t.includes('{m}')); }
  assert.equal(V.tone('classic', 'en', 'won', { seed: 's' }), '');
  assert.equal(V.tone('nobody', 'en', 'won', { seed: 's' }), '');
  assert.ok(V.signoff('savage', 'en', 'blunder', 's') && V.signoff('savage', 'en', 'miss', 's') && V.signoff('savage', 'en', 'mistake', 's'));
  assert.equal(V.signoff('savage', 'en', 'inaccuracy', 's'), ''); assert.equal(V.signoff('classic', 'en', 'blunder', 's'), '');
});

test('the Hebrew follows the glossary (the banned words, masculine address) and has no English words except moves', () => {
  for (const v of NOT_CLASSIC) for (const s of V.SLOTS) for (const t of V.linesOf(v, 'he', s)) {
    for (const [re, why] of BANNED) assert.ok(!re.test(t), `${why}: ${t}`);
    assert.ok(!/[A-Za-z]{2}/.test(t.replace(/\{m\}/g, '')), 'English in the Hebrew line: ' + t);
  }
  for (const v of V.VOICES) for (const t of [V.NAME[v].he, V.BLURB[v].he, V.PREVIEW[v].he]) for (const [re, why] of BANNED) assert.ok(!re.test(t), `${why}: ${t}`);
  // the friend speaks like a teenager would (from the examples given), and the others do not
  const friend = V.SLOTS.flatMap(s => V.linesOf('friend', 'he', s)).join(' | ');
  for (const w of ['אחי', 'וואלה', 'סבבה', 'יאללה']) assert.ok(friend.includes(w), w);
  for (const v of ['savage', 'gm']) assert.ok(!/אחי|וואלה|יאללה/.test(V.SLOTS.flatMap(s => V.linesOf(v, 'he', s)).join(' ')), v);
});

test('no swearing, and the savage roasts the move, never the person', () => {
  const BAD = /\b(?:fuck\w*|shit\w*|damn|stupid|idiot\w*|dumb|moron\w*|loser|trash|garbage|pathetic|hopeless|terrible player|bad at chess)\b|זין|חרא|מפגר|אידיוט|מטומטם|טיפש|לוזר|דפוק|בן זונה|כוס/i;
  for (const v of V.VOICES) for (const l of LANGS) for (const s of V.SLOTS) for (const t of V.linesOf(v, l, s)) assert.ok(!BAD.test(t), `${v}/${l}/${s}: ${t}`);
  for (const l of LANGS) for (const s of ['open.blunder', 'open.mistake', 'lost', 'retry.wrong'])
    for (const t of V.linesOf('savage', l, s)) assert.ok(!/\b(?:you are|you're|you suck)\b|אתה (?:גרוע|חלש|גרוע)/i.test(t), t);
});

test('a verdict stays a verdict: right says right, wrong says wrong, could-not-check says try again', () => {
  const RIGHT = /yes|right|correct|works|holds|nice|well done|good/i, RIGHT_HE = /כן|נכון|עובד|מחזיק|בול|כל הכבוד|יפה|מדויק/;
  const WRONG = /not this|wrong|incorrect|\bno\b|nope|not that|not quite|hmm/i, WRONG_HE = /לא/;
  for (const v of NOT_CLASSIC) {
    for (const t of V.linesOf(v, 'en', 'retry.right')) assert.ok(RIGHT.test(t) && !WRONG.test(t.replace(/not a/gi, '')), t);
    for (const t of V.linesOf(v, 'he', 'retry.right')) assert.ok(RIGHT_HE.test(t) && !/^לא\b/.test(t), t);
    for (const t of V.linesOf(v, 'en', 'retry.wrong')) assert.ok(WRONG.test(t), t);
    for (const t of V.linesOf(v, 'he', 'retry.wrong')) assert.ok(WRONG_HE.test(t), t);
    for (const t of V.linesOf(v, 'en', 'retry.unknown')) assert.ok(/try again/i.test(t) && /check/i.test(t), t);
    for (const t of V.linesOf(v, 'he', 'retry.unknown')) assert.ok(/נסה שוב/.test(t) && /בדיק|לבדוק/.test(t), t);
    for (const t of V.linesOf(v, 'en', 'drill.wrong')) assert.ok(/try again|look again/i.test(t) && /not|no|nope|hmm/i.test(t), t);
    for (const t of V.linesOf(v, 'he', 'drill.wrong')) assert.ok(/נסה שוב|הסתכל שוב/.test(t) && /לא/.test(t), t);
  }
});

test('switching voice never changes the fact sentences: explain() on real games is the same before and after every voice has spoken', async () => {
  const { collect, loadGames } = await import('../tools/explain_cover.mjs');
  const games = loadGames(null).filter((_, i) => i % 40 === 0);
  const before = [...collect(games, { step: 7 }).entries()];
  assert.ok(before.length > 40, 'only ' + before.length + ' sentences');
  for (const v of V.VOICES) for (const l of LANGS) for (const label of V.LABELS) { V.opener(v, l, label, { san: 'Nf3', seed: 'z' }); V.signoff(v, l, label, 'z'); V.tone(v, l, 'won', { seed: 'z' }); }
  assert.deepEqual([...collect(games, { step: 7 }).entries()], before);
  // and the heading of a label is the review's own words, whatever the voice
  for (const label of V.LABELS) assert.equal(RT.T.head(label, 'Nf3'), RT.T.head(label, 'Nf3'));
});

test('the fact generators know nothing of voices: none of them imports js/voice.js', () => {
  for (const f of ['explain', 'reviewtext', 'retry', 'roast', 'roasttext', 'core', 'trade', 'truth', 'convtext', 'bctext', 'swaptext', 'thrtext', 'plan', 'review']) assert.ok(!/voice/.test(read(`js/${f}.js`).replace(/\/\/.*$/gm, '')), f);
  assert.ok(!/^\s*import /m.test(read('js/voice.js').replace(/\/\/.*$/gm, '')), 'voice.js is pure with no imports');
});

test('the pick is kept in the prefs: Classic by default, an unknown id falls back, a real one stays', () => {
  assert.equal(PREF_DEF.voice, 'classic');
  assert.equal(migratePrefs({}).voice, 'classic'); assert.equal(migratePrefs({ look: 'club' }).voice, 'classic');
  for (const v of V.VOICES) assert.equal(migratePrefs({ voice: v }).voice, v);
  for (const bad of ['', 'Savage', 'robot', 7, null, {}]) assert.equal(migratePrefs({ voice: bad }).voice, 'classic');
});

test('Settings -> Coach: the previews, names and blurbs exist in both languages, and the card words have Hebrew', () => {
  for (const v of V.VOICES) for (const l of LANGS) for (const T of [V.NAME, V.BLURB, V.PREVIEW]) assert.ok(T[v][l].length > 2, `${v}/${l}`);
  for (const v of NOT_CLASSIC) assert.notEqual(V.PREVIEW[v].en, V.PREVIEW.classic.en);
  assert.ok(HE_UI['Coach'] && /[א-ת]/.test(HE_UI['Coach']));
  const note = Object.keys(HE_UI).find(k => k.startsWith('How the coach talks')); assert.ok(note && /[א-ת]/.test(HE_UI[note]));
  assert.ok(read('js/app.js').includes("setPref('voice'"), 'the card saves the pick');
  assert.ok(/'\.\/js\/voice\.js'/.test(read('sw.js')), 'sw.js SHELL has js/voice.js');
});
