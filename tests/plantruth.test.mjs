// The plan step is asked on the board at the end of the line: every "<piece> on <square>" in its question,
// right answer and text must be true there, or be listed below as a move still to come, a target or a trade.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from '../lib/chess.js';

const MODS = ['caro', 'dragon', 'dtree', 'evans', 'najdorf', 'rep_bini', 'grunfeld', 'vienna', 'white', 'starter-black', 'starter-white', 'starter-qg', 'starter-sic', 'starter-kid'];
const TYPE = { pawn: 'p', knight: 'n', bishop: 'b', rook: 'r', queen: 'q', king: 'k' };

// "id piece on square": read, and about something other than what stands there now
const NOT_NOW = new Set([
  // where to put a piece next
  'ad-nc3 queen on d2', 'ad-bb3-a4 rook on c8', 'ad-f3-oo rooks on b8', 'ad-be2-nxc6 rook on b8', 'ad-f4-d4 rook on b8',
  'ad-alapin-2 rooks on c8', 'd-slav-ne5 rook on d8', 'nj-e6-nfd7 rook on g1', 's-ice rooks on d8', 'd-reti-g3 rook on d8',
  'gd-reti-g3 rook on d8', 'd-gr-ex-11qd2 rooks on c8', 'gd-gr-ex-11qd2 rooks on c8', 'd-gr-bc4-bb5 rook on c8',
  'gd-gr-bc4-bb5 rook on c8', 'w-cc knight on e5', 'vi-d6-bg4 rook on f1', 'w-qf6 rook on d1', 'w-al-nf6 rooks on c1',
  'w-al-nc6 knight on e5', 'w-fr-c5 rook on e1', 'w-al-g6-d5 rook on d1', 'w-tk-4d6 rook on d1', 'w-phil-a6 king on e2',
  'w-sc-qd8e5 rook on d1', 'w-al-nf6-nc3 rooks on c1', 'w-al-nf6-bg4 rooks on e1', 'w-al-d5-qd6 rooks on c1',
  'sbd-qgd-tart rooks on d8',
  // a line that may follow ("if ...", "say ...")
  'ad-bb3-oo bishop on d4', 'ad-f3-bc4 knight on d5', 'ad-6nxc6-bg5 bishop on g5', 'ad-2bc4 bishop on e7',
  's-nc3-dxc3 king on e8', 'd-colle knight on e4',
  // a square aimed at, a trade, or what stays behind it
  'm-nf3-e6 bishop on h7', 'w-sc-qd6 bishop on c4', 'adv5-bb5-dxc5 bishops on e3', 's-nc3d4 bishops on d3',
  'w-si knight on c6', 'd-2nd2 pawns on c6', 'gd-2nd2 pawns on c6',
]);

test('a plan speaks about the position at the end of its line', async () => {
  const seen = new Set(), used = new Set(), wrong = [];
  for (const m of MODS) {
    const M = await import(`../js/${m}.js`);
    for (const v of Object.values(M)) for (const L of Array.isArray(v) ? [v] : v && typeof v === 'object' ? Object.values(v) : [])
      if (Array.isArray(L)) for (const P of L) {
        if (!P || !P.moves || !P.plan || seen.has(P.id)) continue;
        seen.add(P.id);
        const c = new Chess();
        for (const s of P.moves.split(' ')) c.move(s);
        for (const t of [P.plan.q, P.plan.options[P.plan.answer], P.plan.text]) {
          const str = typeof t === 'string' ? t : t.t;
          for (const [phrase, piece, sq] of str.matchAll(/\b(pawn|knight|bishop|rook|queen|king)s? on ([a-h][1-8])\b/gi)) {
            if (c.get(sq)?.type === TYPE[piece.toLowerCase()]) continue;
            const key = `${P.id} ${phrase}`;
            if (NOT_NOW.has(key)) used.add(key); else wrong.push(`${key}: ${str}`);
          }
        }
      }
  }
  assert.ok(seen.size > 500, `only ${seen.size} plans found`);
  assert.deepEqual(wrong, []);
  assert.deepEqual([...NOT_NOW].filter(k => !used.has(k)), [], 'listed but no longer needed');
});
