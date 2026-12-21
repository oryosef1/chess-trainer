// The words of the rook-endgame course screens (English; the Hebrew is js/i18n-he-rookc.js, keyed by these strings with moves, numbers and piece names masked).
// The lessons' own words are in js/rookcdata.js. Sentences use the future in Hebrew, buttons the command form (docs/he-glossary.md).
export const T = {
  title: 'Rook endgames',
  course: 'Rook endgames',
  hub: 'Rook endgames: ten lessons',
  cardSub: 'Ten lessons, with positions you play out against a perfect engine',
  hubSub: 'From the ideas every rook ending needs to the mistakes that cost you most.',
  done: (a, b) => `${a} of ${b} lessons done`,
  nextUp: 'Next lesson',
  review: 'Review it',
  start: 'Start the lesson',
  allDone: 'Course complete',
  allDoneNote: 'Every lesson is done. Come back to any of them, or play the real rook endings.',
  realLink: 'Real rook endings',
  realNote: 'Win or hold rook endings from master games and yours',
  trust: 'Every position is checked against the Syzygy tablebase or by Stockfish at depth 24 or more, and the engine plays perfectly.',
  levelEssential: 'Essential', levelKey: 'Key position', levelPractical: 'Practical',
  tagNew: 'New', tagDone: 'Done',
  positions: n => (n === 1 ? 'One position against the engine' : `${n} positions against the engine`),
  watch: 'Watch it on the board',
  stepHint: 'Tap ▶ to go through the moves.',
  demoN: (i, n) => `Demo ${i} of ${n}`,
  idea: 'The idea',
  play: n => (n === 1 ? 'Play the position' : `Play ${n} positions`),
  vs: 'Against the engine with perfect play',
  // practice
  taskWinW: 'You play White and you are winning: make a queen, or mate, and keep the win.',
  taskWinB: 'You play Black and you are winning: make a queen, or mate, and keep the win.',
  taskHoldW: n => `You play White and you are worse: hold the draw for ${n} moves, or reach a dead draw.`,
  taskHoldB: n => `You play Black and you are worse: hold the draw for ${n} moves, or reach a dead draw.`,
  holdCount: (k, n) => `Move ${k} of ${n}`,
  goodWin: 'Still winning.',
  goodHold: 'Still holding.',
  slowWin: n => `${n} moves and no queen yet. Retry, and go straight for the pawn.`,
  lossWinToDraw: 'That throws the win away: the tablebase says it is only a draw now.',
  lossToLost: 'That loses: the tablebase says he wins now.',
  lossEngine: 'That is not enough: the engine now stands clearly better.',
  lossEngineDraw: 'The win is gone: the engine says it is only equal now.',
  hisReply: m => `He plays ${m}.`,
  winMate: 'Checkmate!',
  winQueen: 'A new queen, and the win is safe. Well played!',
  winBare: 'He has only a king left. Well played!',
  heldMoves: n => `Held: ${n} moves, and it is still a draw. Well played!`,
  heldDead: 'A dead draw: no pawns are left, so nobody can win. Held!',
  heldStale: 'Stalemate: a draw. Held!',
  heldDraw: 'The game is a draw. Held!',
  notDraw: 'It ended in a draw, and the win is gone.',
  mated: 'He checkmated you.',
  hint: 'Hint',
  retry: 'Retry',
  takeBack: 'Undo',
  restart: 'Restart',
  skip: 'Skip',
  next: 'Next',
  finish: 'Finish',
  remember: 'Remember:',
  bestWas: san => `The best move was ${san}.`,
  helped: 'Counted as a help: it will not count as a first try.',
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
  cardAsk: 'Your move. In your game you went wrong here: find the move that keeps it.',
  cardAskG: 'Your move. Find the move that keeps the result.',
  cardRight: 'Yes. That keeps it.',
  cardWrong: 'Not that one. Look at the king, the rook and the pawn again, then try another move.',
  cardLost: (san, pawns) => `In the game you played ${san} here and lost about ${pawns} pawns.`,
  cardLostBig: san => `In the game you played ${san} here and let a forced win slip.`,
  cardAnswer: san => `The move was ${san}.`,
  cardWhyTb: 'The tablebase checked this: every other move changes the result.',
  cardWhySf: 'Stockfish checked this at depth 24 or more.',
  cardFrom: 'From one of your games',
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
