// STAND-IN until branch lines90 has the real file: replaced by the merge.
import { piece as p } from './starter-make.js';
export const SS_PIECES = [
  p({ id: 'ss-trunk', group: 'Stand-in', name: 'ss-trunk', req: [], moves: 'e4 c5 Nf3 d6 d4 cxd4', from: 0,
    why: Object.fromEntries('e4 c5 Nf3 d6 d4 cxd4'.split(' ').filter((m, i) => i >= 0 && i % 2 === 1).map(m => [m, 'Stand-in.'])),
    quiz: { before: 'c5', q: 'Stand-in?', ok: ['c5', 'Right.'], bad: [['e5', 'e5', 'No.'], ['e6', 'e6', 'No.']] },
    plan: { text: 'Stand-in.', q: 'Stand-in?', a: ['a', 'b', 'c'] } }),
  p({ id: 'ss-main', group: 'Stand-in', name: 'ss-main', req: ["ss-trunk"], moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6', from: 6,
    why: Object.fromEntries('e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6'.split(' ').filter((m, i) => i >= 6 && i % 2 === 1).map(m => [m, 'Stand-in.'])),
    quiz: { before: 'Nf6', q: 'Stand-in?', ok: ['Nf6', 'Right.'], bad: [['e5', 'e5', 'No.'], ['Nc6', 'Nc6', 'No.']] },
    plan: { text: 'Stand-in.', q: 'Stand-in?', a: ['a', 'b', 'c'] } }),
];
export const SS_ORDER = SS_PIECES.map(x => x.id);
