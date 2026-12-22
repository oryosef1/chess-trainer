// The words of the rook-endgame course screens (English; the Hebrew is js/i18n-he-rookc.js, keyed by these strings with moves, numbers and piece names masked).
// The lessons' own words are in js/rookcdata.js. Sentences use the future in Hebrew, buttons the command form (docs/he-glossary.md).
export const T = {
  title: 'Rook endgames',
  course: 'Rook endgames',
  hub: 'Rook endgames: ten lessons',
  cardSub: 'Ten lessons, with positions you play out against the engine',
  hubSub: 'From the ideas every rook ending needs to the mistakes that cost you most.',
  done: (a, b) => `${a} of ${b} lessons done`,
  nextUp: 'Next lesson',
  review: 'Review it',
  start: 'Start the lesson',
  allDone: 'Course complete',
  allDoneNote: 'Every lesson is done. Come back to any of them, or play the real rook endings.',
  realLink: 'Real rook endings',
  realNote: 'Win or hold rook endings from master games and yours',
  trust: 'Every position is checked against the Syzygy tablebase or by Stockfish at depth 24 or more.',
  levelEssential: 'Essential', levelKey: 'Key position', levelPractical: 'Practical',
  tagNew: 'New', tagDone: 'Done',
  positions: n => (n === 1 ? 'One position against the engine' : `${n} positions against the engine`),
  watch: 'Watch it on the board',
  stepHint: 'Tap ▶ to go through the moves.',
  demoN: (i, n) => `Demo ${i} of ${n}`,
  idea: 'The idea',
  play: n => (n === 1 ? 'Play the position' : `Play ${n} positions`),
  vs: 'Against the engine',
  // practice
  taskWinW: 'Win with White: make a queen, or mate.',
  taskWinB: 'Win with Black: make a queen, or mate.',
  taskHoldW: n => `Hold the draw with White for ${n} moves.`,
  taskHoldB: n => `Hold the draw with Black for ${n} moves.`,
  holdCount: (k, n) => `Move ${k} of ${n}`,
  goodWin: 'Still winning.',
  goodHold: 'Still holding.',
  slowWin: n => `${n} moves and no queen yet: go straight for the pawn.`,
  lossWinToDraw: 'That throws the win away: the tablebase says it is only a draw now.',
  lossToLost: 'That loses: the tablebase says he wins now.',
  lossEngine: 'That is not enough: the engine now stands clearly better.',
  lossEngineDraw: 'The win is gone: the engine says it is only equal now.',
  hisReply: m => `He plays ${m}.`,
  winMate: 'Checkmate!',
  winQueen: 'A new queen, and the win is safe.',
  winBare: 'He has only a king left.',
  heldMoves: n => `Held: ${n} moves, and it is still a draw.`,
  heldDead: 'A dead draw: no pawns are left, so nobody can win.',
  heldStale: 'Stalemate: a draw.',
  heldDraw: 'The game is a draw.',
  notDraw: 'It ended in a draw, and the win is gone.',
  mated: 'He checkmated you.',
  hint: 'Hint',
  retry: 'Try again',
  takeBack: 'Undo',
  restart: 'Restart',
  skip: 'Skip',
  next: 'Next',
  finish: 'Finish',
  remember: 'Remember:',
  bestWas: san => `The best move was ${san}.`,
  // results
  result: (w, n) => `${w} of ${n} on the first try`,
  resultClean: 'Clean. This lesson is done: it will come back as a review.',
  resultOk: 'Every position is solved. The ones that took a retry are worth another look later.',
  resultMore: 'Some positions are still open. Read the idea again, then play them once more.',
  toCourse: 'All rook lessons',
  nextLesson: 'Next lesson',
  nextIs: 'Next:',
  again: 'Play again',
  // find the move cards
  cardTitle: 'Find the move',
  cardAsk: 'You went wrong here: find the move that keeps it.',
  cardAskG: 'Find the move that keeps the result.',
  cardRight: 'That keeps the result.',
  cardWrong: 'Look at both kings, the rook and the pawn again.',
  cardLost: (san, pawns) => `You played ${san}: ${pawns} pawns worse.`,
  cardLostBig: san => `You played ${san} and missed a forced win.`,
  cardAnswer: san => `The move was ${san}.`,
  cardFrom: 'From your game',
  cardFromReal: 'From a real game',
  // Today and Skills
  todayChip: 'Rook lesson:',
  skillRow: (a, b) => `Rook endgame course: ${a} of ${b} lessons done`,
  skillNone: 'Rook endgame course: not started yet',
  skillSolved: n => (n === 1 ? 'One practice position solved' : `${n} practice positions solved`),
  trainer: 'Rook endgame course',
};

// Sample arguments for every function above (tests/rookc.test.mjs and tools/he_missing.mjs-style checks: every sentence a screen can show has Hebrew)
export const SAMPLES = {
  done: [[0, 10], [1, 10], [10, 10]], demoN: [[1, 2], [2, 3]], positions: [[1], [3], [5]], play: [[1], [4]], holdCount: [[1, 12], [12, 12], [1, 15]], taskHoldW: [[12], [15]], taskHoldB: [[12], [15]],
  slowWin: [[40]], hisReply: [['Rb4'], ['Kc7'], ['a8=Q']], heldMoves: [[12], [15]], bestWas: [['Rb4'], ['Rf1+']], result: [[0, 4], [3, 4], [5, 5]],
  cardLost: [['Rb4', '2.3']], cardLostBig: [['Rb4']], cardAnswer: [['Rb4']], skillRow: [[0, 10], [3, 10]], skillSolved: [[1], [4]],
};
export const allTexts = () => {
  const out = [];
  for (const [k, v] of Object.entries(T)) {
    if (typeof v === 'string') out.push(v);
    else if (typeof v === 'function') for (const a of (SAMPLES[k] || [])) out.push(v(...a));
  }
  return out;
};
