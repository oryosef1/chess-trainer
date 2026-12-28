// STAND-IN until branch lines90 has the real file: replaced by the merge.
import { piece as p } from './starter-make.js';
export const SQ_PIECES = [
  p({ id: 'sq-trunk', group: 'Stand-in', name: 'sq-trunk', req: [], moves: 'd4 d5 c4', from: 0,
    why: Object.fromEntries('d4 d5 c4'.split(' ').filter((m, i) => i >= 0 && i % 2 === 0).map(m => [m, 'Stand-in.'])),
    quiz: { before: 'c4', q: 'Stand-in?', ok: ['c4', 'Right.'], bad: [['e4', 'e4', 'No.'], ['Nc3', 'Nc3', 'No.']] },
    plan: { text: 'Stand-in.', q: 'Stand-in?', a: ['a', 'b', 'c'] } }),
  p({ id: 'sq-qgd', group: 'Stand-in', name: 'sq-qgd', req: ["sq-trunk"], moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3', from: 4,
    why: Object.fromEntries('d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3'.split(' ').filter((m, i) => i >= 4 && i % 2 === 0).map(m => [m, 'Stand-in.'])),
    quiz: { before: 'Bg5', q: 'Stand-in?', ok: ['Bg5', 'Right.'], bad: [['e3', 'e3', 'No.'], ['Bf4', 'Bf4', 'No.']] },
    plan: { text: 'Stand-in.', q: 'Stand-in?', a: ['a', 'b', 'c'] } }),
];
export const SQ_ORDER = SQ_PIECES.map(x => x.id);
