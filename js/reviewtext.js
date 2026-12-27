// Every sentence of the game review (docs/specs/2026-12-16-game-review.md, lane R) that is not made by js/explain.js, js/convtext.js or js/bctext.js:
// a finite set of templates, each with Hebrew in js/i18n-he-review.js. tests/review-he.test.mjs checks that every sample of allSamples() has Hebrew.
export const LABEL_EN = { brilliant: 'Brilliant', great: 'Great', best: 'Best', excellent: 'Excellent', good: 'Good', book: 'Book', forced: 'Forced', inaccuracy: 'Inaccuracy', mistake: 'Mistake', miss: 'Miss', blunder: 'Blunder' };
const HEAD = {
  brilliant: s => `${s} is brilliant`, great: s => `${s} is a great move: the only one that keeps your chances`, best: s => `${s} is best`, excellent: s => `${s} is excellent`,
  good: s => `${s} is good`, book: s => `${s} is a book move`, forced: s => `${s} is forced`, inaccuracy: s => `${s} is an inaccuracy`, mistake: s => `${s} is a mistake`,
  miss: s => `${s} is a miss`, blunder: s => `${s} is a blunder`,
};
export const T = {
  you: 'You', him: 'Him',
  accuracy: 'Accuracy',
  accuracyHelp: "Accuracy: how close your moves came to the engine's best, worked out the way Lichess does it. Only moves: moves where one move was clearly better than the rest (by 10 points of winning chance or more), and how many of them you found. Great: such a move with a wider gap still, that is not a check or a capture that wins material.",
  onlyMoves: (k, n) => `Only moves found: ${k} of ${n}`, accQ: 'What these numbers mean',
  chesscom: 'Open on chess.com', lichess: 'Open on Lichess',
  graphHint: 'Tap or drag the graph to jump to a move.',
  goThrough: 'Go through the game', gameSummary: 'Game summary', startReview: 'Start review', yourMistakes: 'Your mistakes', backSummary: 'Back to the summary',
  nextKey: 'Next key moment', noMoreKey: 'No more key moments.', showLine: 'Show line', retry: 'Retry', more: 'More',
  stepIntro: 'Tap ▶ to go through the game move by move. Every move gets a label and a short explanation.',
  topLine: 'That was the engine\'s first choice.',
  aboutGame: 'About this game',
  deepWait: 'This moment is being double-checked with a deeper search. Its explanation comes when that is done.',
  deepNote: 'Double-checking this moment with a deeper search…',
  head: (label, san) => HEAD[label](san),
  bestWas: san => `Best was ${san}.`,
  // the engine's first move when a move labelled Brilliant, Great, Best, Excellent or Good is not it: never "Best was" (the label says it was best, or close)
  equalAlt: san => `${san} was just as good.`, slightlyPreferred: san => `The engine slightly preferred ${san}.`,
  altLine: (label, san) => ['best', 'brilliant', 'great'].includes(label) ? T.equalAlt(san) : T.slightlyPreferred(san),
  brilliantLine: 'It gives something up, and it still comes out well.',
  greatLine: 'The only good move: any other was clearly worse.',
  bookLine: 'A move from the opening book.',
  forcedLine: 'It was the only legal move.',
  mateLine: 'Checkmate.', drawLine: 'The game is over: a draw.',
  yourBest: san => `Your best answer was ${san}.`,
  found: 'You found it.', instead: san => `In the game you played ${san} instead.`,
  hisFall: (a, b) => `His chances fell from ${a}% to ${b}%.`,
  retryPrompt: san => `Find a better move than ${san}.`,
  retryRight: 'Yes, that works.', retryNot: 'Not this one.',
  // not good enough, yet clearly better than the move he played (js/retry.js closer): one word, one sentence, no try spent
  retryCloser: 'Closer', retryCloserSay: san => `Better than ${san}, but there is a stronger move.`,
  // right because it is good enough (js/retry.js goodEnough): one word, and the one sentence names the stronger move
  retryGood: 'Good.', evenStronger: san => `${san} is stronger.`,
  inGame: san => `In the game: ${san}`,
  blSplit: (n, b, m) => `Blunders: ${n} (${b} blunder${b === 1 ? '' : 's'} and ${m} miss${m === 1 ? '' : 'es'} that lost 20% or more).`,
  of: (k, n) => `${k} of ${n}`,
  price: (p, n, p2) => `1...d5 again. In your last 60 days you scored ${p}% in ${n} games with 1.e4 d5, and ${p2}% in your other Black games.`,
  priceAns: 'Your answer to 1.e4:',
  // a lost game (UX and learning reviews 2026-12-17): Fix my mistakes retries his biggest moments first, one try each, then the step-through
  fixMine: n => `Fix my mistakes (${n})`, fixOf: (k, n) => `Mistake ${k} of ${n}`, fixOnce: 'One try, then the engine shows its move.',
  skip: 'Skip', nextMistake: 'Next mistake', fixLast: 'Finish',
  fixLastOne: 'That was the last one.',
  fixEnd: 'Done', fixAll: n => n === 1 ? 'That was the only one.' : n === 2 ? 'That was both of them.' : `Those were all ${n}.`,
  // the summary's numbers folded into one line; the key moments
  foldBl: n => n === 0 ? 'No blunders' : n === 1 ? '1 blunder' : `${n} blunders`, foldMi: n => n === 1 ? '1 mistake' : `${n} mistakes`,
  kmRest: 'The rest, in move order',
  // Retry (the review): the button off his mistakes, the answer, the check
  retryAny: 'Retry a mistake', alsoGood: san => `Also good: ${san}.`, checkingMove: 'Checking your move…', retryUnknown: "Couldn't check that move. Try again.",
  // the report card (2026-12-18): the headings of the summary's cards, the time numbers and the tips of the clocks
  yourMovesH: 'Your moves', noLabels: 'No labelled moves.', bothSides: 'Both players', winChances: 'Winning chances',
  timeH: 'Time', avgMove: 'Average per move', longest: 'Longest think', leftEnd: 'Time left at the end',
  tipLeft: 'Time left', tipSpent: 'Time spent on this move', tipLong: 'A long think', tipTrouble: 'Made with under a minute left',
  kmLost: n => n === 1 ? 'Not shown: 1 miss in a position that was already lost.' : `Not shown: ${n} misses in positions that were already lost.`,
};
// how a game ended (app.js endWord), the words under the result of the summary
export const ENDS = ['checkmate', 'he resigned', 'you resigned', 'on time', 'abandoned', 'stalemate', 'repetition', 'agreed', 'not enough material'];
// every sentence the templates can make, for the Hebrew test
export function allSamples() {
  const out = [];
  for (const l of Object.keys(LABEL_EN)) { out.push(LABEL_EN[l], T.head(l, 'Nf3'), T.head(l, 'exd4'), T.head(l, 'O-O')); }
  for (const k of ['you', 'him', 'accuracy', 'accuracyHelp', 'chesscom', 'lichess', 'graphHint', 'startReview', 'goThrough', 'gameSummary', 'yourMistakes', 'backSummary', 'nextKey', 'noMoreKey', 'showLine', 'retry', 'more', 'stepIntro', 'topLine', 'aboutGame',
    'mateLine', 'drawLine', 'brilliantLine', 'greatLine', 'bookLine', 'forcedLine', 'found', 'retryRight', 'retryGood', 'retryNot', 'retryCloser', 'fixLastOne', 'priceAns', 'deepWait',
    'fixOnce', 'skip', 'nextMistake', 'fixLast', 'fixEnd', 'kmRest', 'accQ', 'retryAny', 'checkingMove', 'retryUnknown',
    'yourMovesH', 'noLabels', 'bothSides', 'winChances', 'timeH', 'avgMove', 'longest', 'leftEnd', 'tipLeft', 'tipSpent', 'tipLong', 'tipTrouble']) out.push(T[k]);
  out.push(...ENDS);
  out.push(T.alsoGood('Nf3'), T.evenStronger('Nf3'), T.inGame('Nf3'));
  out.push(T.onlyMoves(2, 5));
  out.push(T.equalAlt('Nf3'), T.slightlyPreferred('Nf3'), T.bestWas('Nf3'), T.yourBest('Qxd4'), T.instead('Bb5+'), T.hisFall(62, 31), ...[[1, 1], [1, 2], [2, 1], [2, 2]].map(([b, m]) => T.blSplit(b + m, b, m)), T.retryPrompt('Qh5'), T.retryCloserSay('Qh5'), T.of(2, 3), T.price(39, 73, 49));
  out.push(T.fixMine(3), T.fixOf(1, 2), T.fixAll(1), T.fixAll(2), T.fixAll(3), ...[0, 1, 2].map(T.foldBl), ...[1, 3].map(T.foldMi), ...[1, 4].map(T.kmLost));
  return out;
}
