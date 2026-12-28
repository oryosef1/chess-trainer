// The Queen's Gambit for White, for a player of about 400 to 1200 (docs/specs/2026-12-28-more-openings.md): 1.d4 and 2.c4 with one set-up
// against everything (Nc3, Nf3, e3, the bishop to d3 or c4, castle, then e3-e4). One tree. Every move, wrong quiz option and line end is
// checked with Stockfish (tools/check.py js/starter-qg.js SQ_PIECES w --sf --depth 18 --ends).
import { piece as P } from './starter-make.js';

const G_SET = 'The start: your set-up';

export const SQ_PIECES = [
  P({
    id: 'sq-trunk', group: G_SET, name: 'The start: 1.d4 d5 2.c4 and your set-up', moves: 'd4 d5 c4 e6 Nc3 Nf6 Nf3 Be7 e3 O-O Bd3', from: 0,
    why: {
      d4: 'Take space in the centre. The queen already guards this pawn.',
      c4: 'Attack the d5 pawn from the side. This is the Queen\'s Gambit.',
      Nc3: 'Develop a knight and attack d5 once more.',
      Nf3: 'Develop the other knight. It guards d4 and gets you closer to castling.',
      e3: 'Guard c4 and d4, and open the way for your bishop.',
      Bd3: 'Develop the bishop. Now you can castle, and the bishop helps you to push e4 later.',
    },
    quiz: {
      before: 'c4', q: 'Black played 1...d5. Which move attacks that pawn?', mark: ['d5'],
      ok: ['c4, attacking d5 from the side', 'Right. If Black takes on c4, his pawn leaves the centre and you win it back with e3 and Bxc4.'],
      bad: [['e4', 'e4, attacking d5 from the other side', 'Nothing guards the pawn on e4. Black takes it and you are a pawn down.'],
        ['b4', 'b4, taking space on the side', 'It does nothing to d5. After ...e6 the bishop on f8 attacks your pawn on b4, and you must spend time to guard it.']],
    },
    plan: {
      text: 'This is your set-up in almost every game: pawns on d4, c4 and e3, knights on c3 and f3, a bishop on d3, and a castled king. Then push the pawn from e3 to e4. A push like this, which opens the centre for your pieces, is called a pawn break. When the moves you know end, castle first, then prepare e4 with Qe2 or Re1. The typical mistake is to push e4 before you have castled.',
      q: 'What do you want to do after you castle?', a: ['Prepare the pawn break e4', 'Push the pawns in front of your king', 'Trade queens as fast as you can'],
    },
  }),
];

export const SQ_ORDER = SQ_PIECES.map(p => p.id);
