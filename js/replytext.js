// Every sentence of "Check his reply" (docs/specs/2026-12-21-check-his-reply.md), one finite sentence each: the Hebrew is in js/i18n-he-reply.js.
// A sentence with an amount takes the value words of js/trade.js amountWords (a pawn, two pawns, a piece, a rook's worth of material, a queen's worth of material).
// tests/reply-he.test.mjs checks that every sentence of allSamples() has Hebrew.
export const AMOUNTS = ['a pawn', 'two pawns', 'a piece', 'a rook\'s worth of material', 'a queen\'s worth of material'];
const PIECES = ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
export const T = {
  drill: 'Check his reply', sub: 'Before you move: what can he do?', drillRating: r => `Drill rating ${r}`,
  // the three questions, the strip above the board
  habit1: 'My checks', habit2: 'My captures', habit3: 'His checks & captures', habitLabel: 'Before every move, ask three questions',
  // the two modes
  askName: san => `You want to play ${san}. What is his best answer?`,
  askSafe: san => `You want to play ${san}. Is it safe?`,
  youMove: 'Move his pieces and find his best answer.',
  safe: 'Safe', notSafe: 'Not safe',
  showHim: 'It is not safe. Now show his answer on the board.',
  // the answers
  right: 'Yes, that is why it was a mistake.',
  rightAlt: san => `Yes, that works too. His best answer was ${san}.`,
  wrong: san => `Not quite. His best answer is ${san}.`,
  wrongSafe: san => `It was not safe. His answer ${san} punishes it.`,
  rightSafe: 'Yes, it is safe.',
  wrongNotSafe: 'It was safe: he has no answer that punishes it.',
  temptFails: san => `He can play ${san}, but it does not hurt you.`,
  better: san => `The better move was ${san}.`,
  betterNo: san => `${san} is the safe move here.`,
  gameFound: san => `In your game he found ${san}.`,
  gameNot: 'In your game he did not find it.',
  gameMove: san => `In your game you played ${san}.`,
  showBetter: 'Show the better move', showMine: 'Show my move', showHisAnswer: 'Show his answer',
  comesBack: 'This one comes back tomorrow.',
  // why: one line by motif
  mate: san => `${san} is checkmate.`, mateBack: san => `${san} is a back-rank mate.`,
  mateThreat: (san, follow) => `${san} threatens mate with ${follow}.`,
  fork: (san, p1, s1, p2, s2) => `${san} forks your ${p1} on ${s1} and your ${p2} on ${s2}.`,
  pin: (san, piece, sq) => `${san} pins your ${piece} on ${sq} to your king.`,
  discovered: san => `${san} uncovers an attack.`,
  hanging: (san, piece, sq) => `${san} takes your ${piece} on ${sq}, and nothing guards it.`,
  capture: (san, piece, sq) => `${san} takes your ${piece} on ${sq}.`,
  check: san => `${san} gives check.`,
  threatTake: (san, follow, piece, sq) => `${san} threatens ${follow}, which takes your ${piece} on ${sq}.`,
  threat: (san, follow) => `${san} threatens ${follow}.`,
  threatQuiet: san => `${san} is a quiet move with a threat.`,
  wins: a => `It wins ${a}.`,
  // the end of a session and the empty states
  rightOf: (r, n) => `${r} of ${n} right`, done: 'Done', another: n => `Another ${n}`, next: 'Next',
  endLine: 'Before every move: your checks, your captures, then his checks and captures.',
  nothingYet: 'Nothing to practise yet', needGames: 'Import your games first: this drill uses moves from your own games.',
  noneLeft: 'Nothing is due right now. New positions come back on their own schedule.',
  checking: 'Checking…',
  // Train, Today
  dueRow: n => `Check his reply: ${n}`, newRow: n => `Check his reply, new: ${n}`, rowSub: 'Find his punishing answer before you move', xp: 'checked his reply',
};

export function allSamples() {
  const out = [];
  const one = { drillRating: [1450], askName: ['Nf5'], askSafe: ['Nf5'], rightAlt: ['Qxd4'], wrong: ['Qxd4'], wrongSafe: ['Qxd4'], temptFails: ['Qxd4'], better: ['Nd4'], betterNo: ['Nd4'],
    gameFound: ['Qxd4'], gameMove: ['Nf5'], mate: ['Qxf7#'], mateBack: ['Rxe8#'], check: ['Qxf7+'], discovered: ['Bxc4'], threatQuiet: ['Qd5'], rightOf: [7, 10], another: [5], dueRow: [4], newRow: [3] };
  for (const [k, v] of Object.entries(T)) {
    if (k === 'xp') continue; // (only as the toast, below)
    if (typeof v === 'string') { out.push(v); continue; }
    if (k === 'mateThreat') { out.push(v('Qh5', 'Qxf7#')); continue; }
    if (k === 'fork') { out.push(v('Nc5', 'queen', 'd7', 'rook', 'e6')); continue; }
    if (k === 'pin' || k === 'hanging' || k === 'capture') { for (const p of PIECES) out.push(v('Bxc3', p, 'c3')); continue; }
    if (k === 'threatTake') { for (const p of PIECES) out.push(v('Qd5', 'Qxd4', p, 'd4')); continue; }
    if (k === 'threat') { out.push(v('Qd5', 'Qxd4')); continue; }
    if (k === 'wins') { for (const a of AMOUNTS) out.push(v(a)); continue; }
    out.push(v(...(one[k] || [])));
  }
  out.push(`+6 XP · ${T.xp}`); // the toast addXP shows
  return out;
}
