// The words of the Structure of the week screens. The positions, games and their sentences are data/struct-<id>.json.
// Every string here and in the data file has a Hebrew one in js/i18n-he-struct.js (tests/struct.test.mjs).

export const T = {
  title: 'Structure of the week',
  name: 'The Open Sicilian',
  row: 'Structure of the week',
  rowSub: 'The Open Sicilian, seven short days',
  days: ['Read the pawns', 'A master game: play White', 'Two master games: play Black', 'Your own games', 'Play it out as White', 'Play it out as Black', 'Check: eight new positions'],
  why: ['Every plan here comes from where the pawns stand. Learn to read them first.',
    'See how a strong player uses the White side, and guess the moves.',
    'The same pawns from the other side. Black won both games.',
    'Positions from your games where the plan went wrong.',
    'Use the plan yourself, against the bot.',
    'Now you have the other side of the same pawns.',
    'No hints. What you miss comes back later.'],
  // day 4 for anyone but the player whose games these are (S.meta.owner)
  day4Other: { title: 'Positions from real games', why: 'Positions from real games where the plan went wrong.' },
  done: 'Done',
  next: 'Next',
  start: 'Start day',
  again: 'Take the check again',
  review: 'Review your misses',
  reviewSub: 'Positions you missed in the check, back on schedule.',
  allDone: 'All seven days are done. Missed positions come back on their own.',
  minutes: 'About 25 minutes',
  daysCard: 'The seven days',
  day: 'Day',
  dayDone: 'Day done',
  dayDoneBody: 'The next day is ready when you are.',
  weekDone: 'The week is done. Your misses come back as reviews.',
  back: 'Back to the structure',
  nextGame: 'Next game',
  finishDay: 'Finish the day',
  goalPrefix: 'Goal:',
  goalWon: { outpost: 'Goal reached: your knight stands on d5 and no black knight, bishop or pawn can take it.', break: 'Goal reached: you played the break and you are not worse.' },
  goalLost: { worse: 'Your position got clearly worse. Undo, or restart and try the plan again.', slow: 'The goal did not happen in time. Restart and try a faster way.' },
  goalDraw: 'The game ended in a draw before you reached the goal.',
  playAs: 'You play White.',
  playAsB: 'You play Black.',
  missedAdded: 'Missed positions come back as reviews, starting tomorrow.',
  allRight: 'You found every one.',
  reviewTitle: 'Review',
  wrongPlanQ: 'Which plan fits this structure here?',
  nowMove: 'Now play the first move of that plan.',
  pos: 'Position',
  source: 'Master games from the Lichess broadcast database (CC BY-SA 4.0).',
  load: 'The lesson could not be loaded. Check your connection and try again.',
};

export const allSamples = () => {
  const out = [];
  const walk = x => { if (typeof x === 'string') out.push(x); else if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') Object.values(x).forEach(walk); };
  walk(T);
  return out;
};
