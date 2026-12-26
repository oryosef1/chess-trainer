// Hebrew for the bug hunt of 2026-12-17 (js/i18n-he-fxhe.js): placeholders match their key, the sentences the hunters found in English now have Hebrew,
// and opponents' names and short dates are placeholders, so one sentence serves every game.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
globalThis.document = { documentElement: { classList: { toggle() {} } }, addEventListener() {} };
const { mask, setNames, hasHebrew } = await import('../js/i18n.js');
const { HE_FXHE } = await import('../js/i18n-he-fxhe.js');

const { keepsPlaceholders } = await import('./he-ph.mjs');
test('every Hebrew string keeps the placeholders of its key and has Hebrew letters', () => {
  for (const [k, v] of Object.entries(HE_FXHE)) { assert.ok(keepsPlaceholders(k, v), k); assert.match(v, /[֐-׿]/, k); }
});
test('opponent names and short dates are placeholders', () => {
  setNames(['Zorvanu', 'Demos_mini', 'demox1963']);
  assert.deepEqual(mask('Against Zorvanu, Dec 15').t, 'Against ⟦0⟧, ⟦1⟧');
  assert.deepEqual(mask('Your game against Demos_mini, move 14').t, 'Your game against ⟦0⟧, move ⟦1⟧');
  assert.deepEqual(mask('vs demox1963 (1742)').t, 'vs ⟦0⟧ (⟦1⟧)');
  assert.deepEqual(mask('Last game: Zorvanu, 15 Dec').t, 'Last game: ⟦0⟧, ⟦1⟧');
  assert.equal(mask('Mark 5 may 5').t, 'Mark ⟦0⟧ may ⟦1⟧');
});
test('a player named like a word-list button (Hint, Next) is not made a placeholder', () => {
  setNames(['Hint', 'Next', 'demoxyz']); assert.equal(mask('Hint').t, 'Hint'); assert.equal(mask('Next').t, 'Next'); assert.equal(mask('Against demoxyz').t, 'Against ⟦0⟧');
  setNames(['aaa1', 'bbb22', 'ccc333']); setNames(['aaa1', 'xyz22', 'ccc333']); assert.equal(mask('Against xyz22').t, 'Against ⟦0⟧', 'a new middle name is picked up');
});
test('a name that Hebrew keys already use (Maroczy) is not made a placeholder', () => {
  setNames(['Maroczy']); assert.equal(mask('Maroczy Bind').t, 'Maroczy Bind');
});
test('the sentences the hunters found in English have Hebrew', () => {
  setNames(['Zorvanu']);
  for (const s of [
    'You play White', 'vs Zorvanu (1742)', 'From your game against Zorvanu', 'Against Zorvanu, Dec 15', 'Your game against Zorvanu, Dec 11', 'Coached · engine about 1750',
    'Your move: this is in your repertoire.', 'Score 0', 'White to move', 'Tap e6 (you are Black)', 'Your move. The engine plays at about 1800.', 'You are White. Play your line.',
    'Resign…', 'Next question', 'Meet your villains', 'Weak-spot puzzles', 'Forks, pins, mates…', '3 min, 5 min or Survival', 'Best 20', 'Back on schedule', 'Move freely, the coach explains', 'Scouted before',
    "You take where the swap loses material. 4 in the last 7 days: 0.10 a game, 0.06 before that.", '9 times in your last 40 games a winning position slipped away.', '13 times in your last 40 games he had a tactic against you.',
    ". You don't save a piece that is already attacked. Do its villain drill every day, and the \"Find his reply\" drill.", 'Last game: Zorvanu, Dec 15',
    'Step 2 of 3: play it from memory.', 'White played 1.e4. Play c5 (green arrow).', 'Now play it again.', 'Not this one. The move is c5.', 'From memory: 0 of 2 clean in a row.',
    'Step 2 of 3: the ones you missed.', 'Step 2 of 3: the last run.', 'Now only the move you missed.', 'Now only the 2 moves you missed.', 'One last run, then the plan.', 'The moves you missed will be asked more often.', 'The move you missed will be asked more often.', 'You got it.', 'Also good. Your line plays another move here.', 'But Re1+ is stronger.', 'Start again', 'Clean! 1 of 2 in a row.', 'Step 3 of 3: the plan.', 'Clean from memory!', 'Check the plan', 'Try another answer.', 'The right move is c5.',
    'Out of your repertoire', 'Blunder check: a4', 'Mistake: one retry', 'Keep my move', 'Your game, played on from here', "Why Ba6 doesn't work", 'Try another move', 'Play the book move',
    'Your games, analyzed move by move', 'Your villains', 'Fix your most painful one', 'Your first trophy', 'Start training', 'Safe', "Na6 isn't your line. Here you play Nf6.", "Na6 isn't your line. Here you play Nf6 or Nc6.",
    '3 key moments left. Step through, or jump to the next question.', 'The plan in this structure', 'c2: light or dark?', 'Knight from a1 to d1: how many moves?', 'How many white pieces attack the pawn on g6?', '8 right, 4 wrong', 'New best!',
    'You ended the run. Your best: 20.', 'Endgame lessons', 'Win or hold against the engine', "Guess the master's move",
  ]) assert.ok(hasHebrew(s), mask(s).t);
});

// OP-7: the second profile's own White lines (js/rep_bini.js) have Hebrew for every name, reason, question, answer and plan
const { HE_BINI } = await import('../js/i18n-he-bini.js');
const { HE } = await import('../js/i18n-he.js');
test('second profile: every Hebrew string keeps the placeholders of its key', () => {
  for (const [k, v] of Object.entries(HE_BINI)) { assert.ok(keepsPlaceholders(k, v), k); assert.match(v, /[֐-׿]/, k); }
});
test("the second profile's White tree is fully translated: names, reasons, quizzes, plans and the tree texts", async () => {
  const { WPIECES, WORDER } = await import('../js/white.js');
  const { binifyRep } = await import('../js/rep_bini.js');
  const R = binifyRep({ WPIECES, WORDER });
  const miss = [], need = s => { if (s && !hasHebrew(s)) miss.push(s.slice(0, 80)); };
  for (const p of R.white.P) {
    need(p.name); need(p.group);
    for (const w of Object.values(p.why || {})) need(w);
    if (p.quiz) { need(p.quiz.q); for (const o of p.quiz.options) typeof o === 'string' ? need(o) : (need(o.t), need(o.why)); }
    if (p.plan) { need(p.plan.text); need(p.plan.q); for (const o of p.plan.options || []) typeof o === 'string' ? need(o) : (need(o.t), need(o.why)); }
    if (p.trap) need(p.trap.text);
  }
  for (const s of [R.white.name, R.white.sub, R.d.name, R.d.sub, R.caro.name, R.caro.sub]) need(s);
  assert.deepEqual([...new Set(miss)], []);
  void HE;
});

// ---- Hebrew review 2 (2026-12-17): grammar and one term per concept in every dictionary (js/i18n-he*.js) ----
const { readdirSync } = await import('node:fs');
const { ones } = await import('./he-ph.mjs');
const ALL = [];   // [file, key, Hebrew] for every entry of every dictionary, the ones a later dictionary overrides included
for (const f of readdirSync(new URL('../js/', import.meta.url)).filter(f => /^i18n-he(-.+)?\.js$/.test(f)).sort()) {
  const m = await import(`../js/${f}`);
  for (const D of Object.values(m)) if (D && typeof D === 'object') for (const [k, v] of Object.entries(D)) if (typeof v === 'string') ALL.push([f, k, v]);
}
const offenders = re => ALL.filter(([, , v]) => re.test(v)).map(([f, k, v]) => `${f}: ${k.slice(0, 60)} => ${v.slice(0, 90)}`);
test('a piece placeholder never takes a Hebrew ending ("ה⟦0⟧ים" shows "הרגליים"): the plural is written out', () => {
  // a maqaf after a placeholder joins two moves ("⟦0⟧־⟦1⟧", b2־b4) and is not an ending
  assert.ok(ALL.length > 5000, `only ${ALL.length} entries read`);
  assert.deepEqual(offenders(/⟦\d+⟧(?!־)[֐-׿]/), []);
});
test('a square never stands before its piece ("הd4 רגלי"): the piece comes first, then ב־ and the square', () => {
  assert.deepEqual(offenders(/(?:^|[^⟧])ה⟦\d+⟧ ⟦\d+⟧|ברגל ה⟦/), []);
});
test('one word per concept: pin is ריתוק (not הצמדה, נעיצה or כבילה), file is טור (not עמודה), blunder is טעות גסה, a discovered attack is התקפה נגלית', () => {
  assert.deepEqual(offenders(/הצמד|מצמיד|נעיצ|נעוצ|נעוץ|נועץ|לנעוץ|מוצמד|כביל|כבול/), [], 'pin');
  assert.deepEqual(offenders(/עמוד(?:ה|ת|ות)(?![א-ת])/), [], 'file');
  assert.deepEqual(offenders(/טעות חמורה|טעויות חמורות/), [], 'blunder');
  assert.deepEqual(offenders(/מגול/), [], 'discovered attack');
});
test('the position states read the same in the review card and the truth line', () => {
  assert.deepEqual(offenders(/עדיפה קצת|עדיף קצת|קצת פחות טובה|פחות טובה בבירור|שווה בערך|בערך שוויון|בערך שקול/), []);
});
test('a number the English says is one is written as a word ("שעה אחת", not "שעה 1")', () => {
  const bad = ALL.filter(([, k, v]) => ones(k).some(p => v.includes(p)) || (ones(k).length && !/אחד|אחת/.test(v))).map(([f, k, v]) => `${f}: ${k} => ${v}`);
  assert.deepEqual(bad, []);
});
test('a sentence about any piece reads right for the queen too (feminine)', async () => {
  const { unmaskHe } = await import('../js/i18n.js');
  for (const k of ["Your ⟦0⟧ on ⟦1⟧ was already under attack, and ⟦2⟧ didn't deal with it.", 'Your ⟦0⟧ on ⟦1⟧ is now safe: taking it no longer wins anything.']) {
    const he = unmaskHe(HE[k], ['queen', 'd4', 'Nf3']);
    assert.ok(!/מלכה[^.:]*(?:היה|מותקף|בטוח|אותו)/.test(he), he);
  }
});
test('a line is וריאנט on the review button too, as in the text under it', () => {
  assert.match(HE['Show line'], /וריאנט/); assert.match(HE['Line'], /וריאנט/);
  assert.deepEqual(offenders(/(?<![א-ת])ווריאנט/), [], 'וריאנט takes a double vav only after a prefix');
});
