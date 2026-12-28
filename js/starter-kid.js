// STAND-IN until branch lines90 has the real file: replaced by the merge.
import { piece as p } from './starter-make.js';
export const SK_PIECES = [
  p({ id: 'sk-trunk', group: 'Stand-in', name: 'sk-trunk', req: [], moves: 'd4 Nf6 c4 g6 Nc3 Bg7', from: 0,
    why: Object.fromEntries('d4 Nf6 c4 g6 Nc3 Bg7'.split(' ').filter((m, i) => i >= 0 && i % 2 === 1).map(m => [m, 'Stand-in.'])),
    quiz: { before: 'Nf6', q: 'Stand-in?', ok: ['Nf6', 'Right.'], bad: [['d5', 'd5', 'No.'], ['f5', 'f5', 'No.']] },
    plan: { text: 'Stand-in.', q: 'Stand-in?', a: ['a', 'b', 'c'] } }),
  p({ id: 'sk-main', group: 'Stand-in', name: 'sk-main', req: ["sk-trunk"], moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5', from: 6,
    why: Object.fromEntries('d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5'.split(' ').filter((m, i) => i >= 6 && i % 2 === 1).map(m => [m, 'Stand-in.'])),
    quiz: { before: 'd6', q: 'Stand-in?', ok: ['d6', 'Right.'], bad: [['d5', 'd5', 'No.'], ['c5', 'c5', 'No.']] },
    plan: { text: 'Stand-in.', q: 'Stand-in?', a: ['a', 'b', 'c'] } }),
];
export const SK_ORDER = SK_PIECES.map(x => x.id);
