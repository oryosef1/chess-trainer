// The Sicilian for Black, for a player of about 400 to 1200 (docs/specs/2026-12-28-more-openings.md): the Accelerated Dragon set-up (...c5, ...Nc6,
// ...g6, ...Bg7, ...Nf6 and castle), with a line for each early bishop or queen move that players meet at this level. One tree. Every move, wrong
// quiz option and line end is checked with Stockfish (tools/check.py js/starter-sic.js SS_PIECES b --sf --depth 18 --ends).
import { piece as P } from './starter-make.js';

const G_SET = 'The start: your set-up';

export const SS_PIECES = [
  P({
    id: 'ss-trunk', group: G_SET, name: 'The start: 1...c5 and your set-up', moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6', from: 0,
    why: {
      c5: 'Fight for the d4 square from the side. This is the Sicilian Defence.',
      Nc6: 'Develop a knight and look at d4 once more.',
      cxd4: 'Trade your side pawn for a centre pawn. That is a good deal for you.',
      g6: 'Make room for your bishop on g7.',
      Bg7: 'Put the bishop on the long diagonal. It attacks the knight on d4.',
      Nf6: 'Develop the last knight and attack e4. Now you can castle.',
    },
    quiz: {
      before: 'cxd4', q: 'White pushed d4. What do you do?', mark: ['d4', 'c5'],
      ok: ['...cxd4, taking the pawn', 'Right. You give a side pawn and get a centre pawn, and the c-file is open for your rook.'],
      bad: [['b6', '...b6, guarding c5', 'White pushes d5 and chases your knight, and White has much more space in the centre.'],
        ['e5', '...e5, blocking the centre', 'White takes a pawn: dxe5 or dxc5. You do not get it back easily.']],
    },
    plan: {
      text: 'This is your set-up in almost every game: a pawn on g6, a bishop on g7, knights on c6 and f6, and a castled king.',
      q: 'Where does your dark-squared bishop belong?', a: ['On g7', 'On b4', 'On e7'],
    },
  }),
];

export const SS_ORDER = SS_PIECES.map(p => p.id);
