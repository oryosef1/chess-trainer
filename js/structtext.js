// The words of the Structure of the week screens. The positions, games and their sentences are data/struct-<id>.json.
// Every string here and in the data file has a Hebrew one in js/i18n-he-struct.js (tests/struct.test.mjs).

// what differs from one structure to the next (ids as in STRUCTS, js/struct.js)
export const PER = {
  sicilian: {
    take: 'In your games: watch d5. White wants a piece there, and Black wants to push a pawn there.',
    name: 'The Open Sicilian',
    rowSub: 'The Open Sicilian, seven short days',
    days: ['Read the pawns', 'A master game: play White', 'Two master games: play Black', 'Your own games', 'Play it out as White', 'Play it out as Black', 'Check: eight new positions'],
    why: ['Every plan here comes from where the pawns stand. Learn to read them first.',
      'See how a strong player uses the White side, and guess the moves.',
      'The same pawns from the other side. Black won both games.',
      'Positions from your games where the plan went wrong.',
      'Use the plan yourself, against the bot.',
      'Now you have the other side of the same pawns.',
      'No hints. What you miss comes back later.'],
    goalWon: {
      outpost: 'Goal reached: your knight stands on d5 and no black knight, bishop or pawn can take it.',
      break: 'Goal reached: you played the break and you are not worse.',
    },
  },
  iqp: {
    take: 'In your games: with an isolated pawn, attack. Against one, block it and swap pieces.',
    name: 'The isolated pawn',
    rowSub: 'The isolated pawn, seven short days',
    days: ['Read the pawns', 'A master game: attack with the pawn', 'Two master games: stop the pawn', 'Your own games', 'Play it out with the pawn', 'Play it out against the pawn', 'Check: eight new positions'],
    why: ['Every plan here comes from where the pawns stand. Learn to read them first.',
      'See how a strong player uses the pawn to attack, and guess the moves.',
      'Now the other side. Black stopped the pawn and won both games.',
      'Positions from your games where the plan went wrong.',
      'Use the pawn yourself, against the bot.',
      'Now stop the pawn yourself, against the bot.',
      'No hints. What you miss comes back later.'],
    goalWon: {
      break: 'Goal reached: you pushed the pawn to d5 and you are not worse.',
      blockade: 'Goal reached: your piece stands on d5 and the pawn cannot move.',
      taken: 'Goal reached: you won the pawn on d4.',
    },
  },
  caro: {
    take: 'In your games: as Black, free yourself with c5 or e5. As White, use your extra room and keep pieces on.',
    name: 'The Caro-Kann pawns',
    rowSub: 'The Caro-Kann pawns, seven short days',
    days: ['Read the pawns', 'A master game: play White', 'Two master games: play Black', 'Your own games', 'Play it out as White', 'Play it out as Black', 'Check: eight new positions'],
    why: ['Every plan here comes from where the pawns stand. Learn to read them first.',
      "See how a strong player uses White's extra room, and guess the moves.",
      'The same pawns from the other side. Black won both games.',
      'Positions from your games where the plan went wrong.',
      'Use the plan yourself, against the bot.',
      'Now you have the other side of the same pawns.',
      'No hints. What you miss comes back later.'],
    goalWon: {
      outpost: 'Goal reached: your knight stands on e5 and no black knight, bishop or pawn can take it.',
      break: 'Goal reached: you played the break and you are not worse.',
    },
  },
  chain: {
    take: 'In your games: hit the chain with a pawn. As Black play c5, and as White play f5.',
    name: 'The pawn chain',
    rowSub: 'The pawn chain, seven short days',
    days: ['Read the pawns', 'A master game: play White', 'Two master games: play Black', 'Your own games', 'Play it out as White', 'Play it out as Black', 'Check: eight new positions'],
    why: ['Every plan here comes from where the pawns stand. Learn to read them first.',
      "See how a strong player uses White's extra room, and guess the moves.",
      'The same pawns from the other side. Black won both games.',
      'Positions from your games where the plan went wrong.',
      'Use the plan yourself, against the bot.',
      'Now you have the other side of the same pawns.',
      'No hints. What you miss comes back later.'],
    goalWon: {
      break: 'Goal reached: you played the break and you are not worse.',
    },
  },
  sicblack: {
    take: 'In your games: as Black, use the c-file for your rooks and keep an eye on d5.',
    name: 'Dragon and Najdorf',
    rowSub: 'Dragon and Najdorf, seven short days',
    days: ['Read the pawns', 'A master game: the Dragon', 'Two master games: the Najdorf', 'Positions from real games', 'Play it out: the Dragon', 'Play it out: the Najdorf', 'Check: eight new positions'],
    why: ['Every plan here comes from where the pawns stand. Learn to read them first.',
      'See how a strong player uses the Dragon bishop and the open file, and guess the moves.',
      'Now the Najdorf pawns. Black won both games.',
      'Positions from real games where the plan went wrong.',
      'Use the plan yourself, against the bot.',
      'Now the other set-up, with the e-pawn on e5.',
      'No hints. What you miss comes back later.'],
    goalWon: {
      break: 'Goal reached: you played the break and you are not worse.',
    },
  },
  carlsbad: {
    take: 'In your games: as White, push b4 and b5. As Black, play on the king side, often with a knight on e4.',
    name: 'The Carlsbad pawns',
    rowSub: 'The Carlsbad pawns, seven short days',
    days: ['Read the pawns', 'A master game: play White', 'Two master games: play Black', 'Positions from real games', 'Play it out as White', 'Play it out as Black', 'Check: eight new positions'],
    why: ['Every plan here comes from where the pawns stand. Learn to read them first.',
      'See how a strong player runs the minority attack, and guess the moves.',
      'The same pawns from the other side. Black won both games.',
      'Positions from real games where the plan went wrong.',
      'Use the plan yourself, against the bot.',
      'Now you have the other side of the same pawns.',
      'No hints. What you miss comes back later.'],
    goalWon: {
      break: 'Goal reached: you played the break and you are not worse.',
    },
  },
};

export const T = {
  title: 'Structure of the week',
  row: 'Structure of the week',
  // day 4 for anyone but the player whose games these are (S.meta.owner)
  day4Other: { title: 'Positions from real games', why: 'Positions from real games where the plan went wrong.' },
  done: 'Done',
  next: 'Next',
  start: 'Start day',
  again: 'Take the check again',
  review: 'Review your misses',
  reviewSub: 'Positions you missed in the check, back on schedule.',
  allDone: 'All seven days are done. Missed positions come back on their own.',
  allStructs: 'You have finished every structure.',
  allStructsSub: 'Open any of them below to do its days again.',
  tomorrow: 'The next structure starts tomorrow.',
  other: 'Finished structures',
  minutes: 'About 25 minutes',
  daysCard: 'The seven days',
  day: 'Day',
  dayDone: 'Day done',
  // the limit of a play-it-out goal, said before he starts (js/struct.js judgeGoal)
  movesLimit: n => `You have ${n} moves.`,
  dayDoneBody: 'The next day is ready when you are.',
  weekDone: 'The week is done. Your misses come back as reviews.',
  back: 'Back to the structure',
  nextGame: 'Next game',
  finishDay: 'Finish the day',
  goalPrefix: 'Goal:',
  goalLost: { worse: 'Your position got clearly worse. Undo, or restart and try the plan again.', slow: 'The goal did not happen in time. Restart and try a faster way.',
    slowBetter: 'You did not reach the goal in time. Your position is still better.', slowWinning: 'You did not reach the goal in time. Your position is still winning.' },
  // under the goal while his knight stands on the goal square and does not count yet (takerOf, js/struct.js)
  onSquare: (square, piece, at) => `On ${square}, but his ${piece} on ${at} can take it.`,
  onSquarePinned: (square, piece, at) => `On ${square}, but his ${piece} on ${at} attacks it.`,
  // after a miss: the day counts and he goes on
  moveOn: 'Move on',
  goalDraw: 'The game ended in a draw before you reached the goal.',
  playAs: 'You play White.',
  playAsB: 'You play Black.',
  missedAdded: 'Missed positions come back as reviews, starting tomorrow.',
  allRight: 'You found every one.',
  reviewTitle: 'Review',
  wrongPlanQ: 'Which plan fits this structure here?',
  nowMove: 'Now play the first move of that plan.',
  pos: 'Position',
  source: 'The master games of the seven days are from the Lichess broadcast database (CC BY-SA 4.0).',
  load: 'The lesson could not be loaded. Check your connection and try again.',
  // his games with the structure (js/gamestruct.js WINDOW_DAYS)
  // the master games of a structure (js/struct.js mastersOf)
  masters: 'Master games with these pawns',
  weekMaster: 'The week is done. Here is a master game with these pawns.',
  myGames: 'Your games with it',
  window: 'The last 60 days',
};

export const allSamples = () => {
  const out = [];
  const walk = x => { if (typeof x === 'string') out.push(x); else if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') Object.values(x).forEach(walk); };
  walk(T); walk(PER);
  out.push(T.movesLimit(25), T.onSquare('e5', 'knight', 'd7'), T.onSquarePinned('e5', 'bishop', 'd7'), T.onSquare('d5', 'pawn', 'e6'));
  return out;
};
