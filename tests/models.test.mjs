// The master games (data/models.json): every note stands on board facts that hold, names no square those facts do not know about,
// and stays short. The engine side (threats, fair accept lists) is tools/check_models.mjs --engine.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Chess } from '../lib/chess.js';
import { falseFacts, holds, positions, wordFaults } from '../tools/modelfacts.mjs';

const games = JSON.parse(fs.readFileSync(new URL('../data/models.json', import.meta.url), 'utf8'));
const squares = s => String(s).match(/(?<![a-z])[a-h][1-8](?![0-9])/g) || [];
const words = s => s.split(/\s+/).filter(Boolean).length;
const sentences = s => s.split(/[.!?](?:\s+|$)/).filter(Boolean).length;

test('master games: the fact checker says no to what is not on the board', () => {
  const g = { san: ['e4', 'e5', 'Nf3'], moments: [{ ply: 2 }] }, pos = positions(g, 2);
  assert.ok(holds(['attacks', 'f3', 'e5'], pos, g));
  assert.ok(!holds(['attacks', 'f3', 'e4'], pos, g));
  assert.ok(!holds(['nopawn', 'e'], pos, g));
  assert.ok(!holds(['check'], pos, g));
  assert.throws(() => holds(['looks-good'], pos, g));
});

test('master games: every fact behind every note is true', () => {
  assert.deepEqual(games.flatMap(falseFacts), []);
});

test('master games: each moment plays the game move and has a short note with facts', () => {
  for (const g of games) for (const m of g.moments) {
    const at = `${g.w}-${g.b} ply ${m.ply}`;
    const c = new Chess();
    for (const s of g.san.slice(0, m.ply)) c.move(s);
    const legal = c.moves({ verbose: true }).map(x => x.from + x.to + (x.promotion || ''));
    assert.equal(c.move(g.san[m.ply]).san, m.san, at);
    assert.ok(m.accept.includes(m.uci), at);
    assert.ok(m.accept.every(u => legal.includes(u)), `${at}: accept`);
    assert.ok(m.facts && m.facts.length, `${at}: no facts`);
    assert.ok(words(m.note) <= 25 && sentences(m.note) <= 2, `${at}: too long: ${m.note}`);
    assert.doesNotMatch(m.note, /engine/i, at);
    // every square the note names is one its facts looked at, or the move itself
    const known = new Set([m.uci.slice(0, 2), m.uci.slice(2, 4), ...squares(JSON.stringify(m.facts))]);
    for (const sq of squares(m.note)) assert.ok(known.has(sq), `${at}: ${sq} has no fact: ${m.note}`);
  }
});

test('master games: one opening and one closing sentence each', () => {
  for (const g of games) for (const [name, s, max] of [['intro', g.intro, 25], ['outro', g.outro, 25]]) {
    assert.ok(s, `${g.w}-${g.b}: no ${name}`);
    assert.ok(words(s) <= max && sentences(s) <= 2, `${g.w}-${g.b}: ${name} too long: ${s}`);
  }
});

test('master games: no note gives away a later question, or names an aim, pin or mate no fact shows', () => {
  assert.deepEqual(games.flatMap(wordFaults), []);
  const g = { w: 'a', b: 'b', winner: 'w', san: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'], moments: [
    { ply: 2, uci: 'g1f3', san: 'Nf3', note: 'Nf3 aims at the king. Next comes Bc4.', facts: [] }, { ply: 4, uci: 'f1c4', san: 'Bc4', note: 'Bc4 pins a pawn.', facts: [] }] };
  const out = wordFaults(g).join('\n');
  for (const want of [/names Bc4, asked later/, /aims at the king, no fact/, /says it pins, no fact/]) assert.match(out, want);
});
