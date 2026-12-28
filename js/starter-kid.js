// The King's Indian set-up for Black against 1.d4, 1.c4 and 1.Nf3, for a player of about 400 to 1200 (docs/specs/2026-12-28-more-openings.md):
// ...Nf6, ...g6, ...Bg7, castle, ...d6, and then ...c5 or ...e5. One tree. Every move, wrong quiz option and line end is checked with Stockfish
// (tools/check.py js/starter-kid.js SK_PIECES b --sf --depth 18 --ends; the limit for a line end is -0.8, the spec says why).
import { piece as P } from './starter-make.js';

const G_SET = 'The start: your set-up';

export const SK_PIECES = [
  P({
    id: 'sk-trunk', group: G_SET, name: 'The start: 1...Nf6 and your set-up', moves: 'd4 Nf6 Nf3 g6 e3 Bg7 Be2 O-O O-O d6', from: 0,
    why: {
      Nf6: 'Develop a knight and stop White from pushing e4 for free.',
      g6: 'Make room for your bishop on g7.',
      Bg7: 'Put the bishop on the long diagonal. It looks at the centre and guards your king.',
      'O-O': 'Castle. Your king is safe behind the bishop.',
      d6: 'Guard e5, so that White cannot chase your knight with a pawn. It also opens the way for your bishop on c8.',
    },
    quiz: {
      before: 'Bg7', q: 'You played ...g6. Where does your bishop go?', mark: ['f8'],
      ok: ['...Bg7, onto the long diagonal', 'Right. From g7 it looks at the centre, and it guards the squares near your king.'],
      bad: [['Bh6', '...Bh6, attacking e3', 'The pawn on e3 is guarded, and nothing guards your bishop\'s long diagonal.'],
        ['e6', '...e6, opening another way out', 'You weakened f6 and h6 with ...g6, and now no bishop comes to g7 to guard them.']],
    },
    plan: {
      text: 'This is your set-up in almost every game: a knight on f6, pawns on g6 and d6, a bishop on g7, and a castled king.',
      q: 'What do you do first, before you attack anything?', a: ['Build the set-up and castle', 'Bring the queen out', 'Push the pawns in front of your king'],
    },
  }),
];

export const SK_ORDER = SK_PIECES.map(p => p.id);
