// Side lines kept on the device, so that a reload does not lose them: the lines tried in a game's review (by game id), and the lines a reader
// tries on a shared game's page (by link). Only the moves are kept; labels and evaluations are made again. One localStorage entry each:
// [[id, [[at, 'e2e4 e7e5'], ...]], ...], the one touched last at the end. What is read is never trusted: a line is played move by move from
// the game's own position and dropped when anything is wrong with it. Every storage error is harmless. Pure but for the storage handed in.
import { legal, sameMove } from './linetree.js';

export const REVIEW = { key: 'ct-lines', games: 100, lines: 12, plies: 60 };
export const SHARED = { key: 'ct-shlines', games: 20, lines: 12, plies: 60 };
const MAX_TEXT = 2e6; // a stored entry longer than this is not ours
const device = () => { try { return globalThis.localStorage || null; } catch (e) { return null; } }; // (a browser with storage off throws on the name itself)

function readAll(box, st) {
  try {
    const text = st.getItem(box.key); if (!text || text.length > MAX_TEXT) return [];
    const all = JSON.parse(text);
    return Array.isArray(all) ? all.filter(x => Array.isArray(x) && typeof x[0] === 'string' && Array.isArray(x[1])) : [];
  } catch (e) { return []; }
}

// the lines of `id` for a game whose positions are `fens` (one more than its moves) -> [{ at, moves: [{ uci, san, fen, over }] }]
export function loadLines(box, id, fens, st = device()) {
  if (!st) return [];
  const found = readAll(box, st).find(x => x[0] === String(id)), out = [];
  for (const line of found ? found[1].slice(-box.lines) : []) {
    if (!Array.isArray(line)) continue;
    const [at, words] = line;
    if (!Number.isInteger(at) || at < 0 || at >= fens.length || typeof words !== 'string' || words.length > box.plies * 6) continue;
    const moves = []; let fen = fens[at];
    for (const u of words.split(' ')) {
      const m = /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u) && moves.length < box.plies ? legal(fen, u) : null;
      if (!m || !sameMove(m.uci, u)) { moves.length = 0; break; }
      moves.push(m); fen = m.fen;
    }
    if (moves.length) out.push({ at, moves });
  }
  return out;
}

// keeps the lines of `id` as they are now (none: the entry goes); the last `box.lines` of them, and the `box.games` entries touched last
export function saveLines(box, id, vars, st = device()) {
  if (!st) return;
  const lines = vars.filter(v => v.moves.length).slice(-box.lines).map(v => [v.at, v.moves.slice(0, box.plies).map(m => m.uci).join(' ')]);
  const all = readAll(box, st).filter(x => x[0] !== String(id));
  if (lines.length) all.push([String(id), lines]);
  const write = list => { try { if (list.length) st.setItem(box.key, JSON.stringify(list)); else st.removeItem(box.key); return true; } catch (e) { return false; } };
  if (!write(all.slice(-box.games))) write(all.slice(-Math.ceil(box.games / 4))); // (a full storage: the oldest entries go)
}
