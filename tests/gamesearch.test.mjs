// The search of Games finds an opening however it is spelled: the app's own names carry hyphens, accents and apostrophes that
// the site's names do not, and a Hebrew player types the Hebrew name.
import test from 'node:test';
import assert from 'node:assert/strict';
import { searchGames } from '../js/gamesui.js';

const games = [
  { id: 'a', opp: 'Alpha', op: 'Caro Kann Defense Exchange Variation' },
  { id: 'b', opp: 'Beta', op: 'Grunfeld Defense Exchange Variation' },
  { id: 'c', opp: 'Gamma', op: 'Queens Gambit Declined' },
  { id: 'd', opp: 'Delta-One', op: 'Sicilian Defense Open Accelerated Dragon' },
  { id: 'e', opp: 'Epsilon', op: "Petrov's Defense" },
  { id: 'f', opp: 'Zeta', op: 'Dutch Defense' },
];
const ids = q => searchGames(games, q, g => g.op).map(g => g.id).join('');

test('hyphens, accents, apostrophes, case and double spaces do not matter', () => {
  assert.equal(ids('Caro-Kann'), 'a');
  assert.equal(ids('caro  kann'), 'a');
  assert.equal(ids('Grünfeld'), 'b');
  assert.equal(ids("Queen's Gambit"), 'c');
  assert.equal(ids('Queen’s gambit'), 'c');
  assert.equal(ids('petrov’s defence'), 'e');
  assert.equal(ids('Delta One'), 'd');
  assert.equal(ids('Caro Kann Defense: Exchange'), 'a');
  assert.equal(ids(''), 'abcdef');
  assert.equal(ids('nothing like it'), '');
});

test('the Hebrew names of the openings find the games too', () => {
  assert.equal(ids('קארו-קאן'), 'a');
  assert.equal(ids('קארו קאן'), 'a');
  assert.equal(ids('גרינפלד'), 'b');
  assert.equal(ids('גמביט המלכה'), 'c');
  assert.equal(ids('סיציליאנית'), 'd');
  assert.equal(ids('הדרקון המואץ'), 'd');
  assert.equal(ids('דרקון'), 'd');
  assert.equal(ids('פטרוב'), 'e');
  assert.equal(ids('הולנדית'), 'f');
  assert.equal(ids('הול'), 'f');
  assert.equal(ids('ספרדית'), '');
});
