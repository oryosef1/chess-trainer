// The skill facts of a game, off the main thread (docs/specs/2026-12-18-skills.md: a phone can spend 200 ms on one game). A module worker:
// it imports only pure modules (js/skills.js and what it reads: core.js, review.js, pv.js). One message is one game: { id, g } with the game's
// moves, clocks, result and analysis; the answer is { id, f } (its facts, js/skills.js factsOfGame) or { id, err }.
import { factsOfGame } from './skills.js';

self.onmessage = e => {
  const { id, g } = e.data || {};
  try { self.postMessage({ id, f: factsOfGame(g) }); } catch (err) { self.postMessage({ id, err: String((err && err.message) || err) }); }
};
