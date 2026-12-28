// The words of Prep for an opponent (docs/specs/2026-12-18-prep.md). Pure: no DOM. tests/prep.test.mjs checks that every sentence of
// allSamples() has Hebrew (js/i18n-he-prep.js) with its placeholders. Names (his, his openings', the trees') are never inside a sentence
// here: the screens put them in their own element (data-notr).
const s = (n, one, many) => (n === 1 ? one : many);
export const T = {
  // the entries
  prepForSub: 'The lines he is likely to reach against yours, how ready you are, a drill of exactly those moves, and spars against his moves.',
  dateLabel: 'Game date (optional)',
  imWhite: "I'm White", imBlack: "I'm Black", both: 'Both',
  making: 'Making the prep…',
  byHead: 'No username? Tell me what he plays',
  bySub: 'For a club game: his name, your colour and his openings, as your teacher or he told you.',
  byName: 'His name',
  byOpening: 'His opening, e.g. Najdorf',
  byPicked: 'His openings:',
  remove: 'Remove',
  byLoading: 'Loading the openings…',
  byLoadFail: 'The list of openings could not load. Try again when you are online.',
  byNone: 'No opening with that name.',
  byNeed: 'Type his name and pick at least one opening.',
  byGo: 'Make the prep',
  // the page
  title: 'Prep for an opponent',
  against: 'Against',
  gameToday: 'The game is today',
  gameTomorrow: 'The game is tomorrow',
  daysLeft: n => `The game is in ${n} days`,
  gamePast: 'The game day has passed',
  fromGames: (n, slow) => (n === 1 ? 'From his one game' : slow ? `From his ${n} slow games (rapid and classical)` : `From all his ${n} games`),
  fromOpenings: 'From his openings:',
  why: ms => (ms.length === 1 ? `Its players like ${ms[0]}, so that line comes first.` : `Its players like ${ms[0]} and ${ms[1]}, so those lines come first.`),
  head: (n, r) => s(n, `1 line · readiness ${r}%`, `${n} lines · readiness ${r}%`),
  spar: 'Spar',
  drillSub: "The practice: exactly these lines' moves, due or not, until each is right once.",
  sparSub: 'Spar: three games from the first move against his own moves.',
  whenWhite: 'When you have White', whenBlack: 'When you have Black',
  linesHead: 'The lines he is likely to reach',
  linesNote: 'The % is how likely he is to reach each line.',
  reached: (n, p) => `${n} of his games got here · he scored ${p}%`,
  stopsAt: (mv, n, p) => s(n, `His games stop at ${mv}: 1 game, he scored ${p}%`, `His games stop at ${mv}: ${n} games, he scored ${p}%`),
  noneReached: 'None of his games got this far.',
  readyRow: (p, known, total, due) => `Readiness ${p}% · ${known} of ${total} ${total === 1 ? 'move' : 'moves'} known${due ? ` · ${due} due` : ''}`,
  notLearned: n => s(n, "1 move is not learned yet: its opening's page has it.", `${n} moves are not learned yet: their opening's page has them.`),
  prepTree: 'You have a prep tree for this:',
  habitWarn: (prep, usual, n, tot) => `Against him, play your prepared ${prep}. In your games you usually play ${usual} here (${n} of ${tot}).`,
  habitIntoOpening: 'That walks into his opening:',
  habitInto: (mv, p) => `He answers it with ${mv} in ${p}% of his games.`,
  habitScore: (line, p, n) => `In your games (against anyone), after ${line} you scored ${p}% in ${n} games.`,
  gapsHead: 'Moves outside your tree',
  surNote: 'Add one to your surprises to learn the answer: it comes back on a schedule until you know it.',
  gapGames: (mv, p) => `He plays ${mv} in ${p}% of games: not in your tree`,
  gapOpening: mv => `His opening plays ${mv} here: not in your tree`,
  finding: 'Finding your best answer…',
  best: mv => `Your best answer: ${mv}`,
  noBest: 'No engine answer yet: open it on the board.',
  addSur: 'Add to my surprises', inSur: 'In your surprises',
  openBoard: 'Open on the board',
  wrongHead: 'Where he goes wrong',
  wrongWait: 'Checking his moves in the background…',
  wrongChecking: (k, n) => `Checking his moves in the background: ${k} of ${n}…`,
  wrongRow: (mv, n, p) => `He often plays ${mv} here (${n} games, he scored ${p}%).`,
  wrongNone: 'No clear weak move of his in these lines.',
  wrongOffline: 'His games are not on this device. Scout him again to check his moves.',
  moreLines: n => s(n, '1 more line', `${n} more lines`),
  noLines: 'Your trees for this colour have no lines against what he plays.',
  dismiss: 'Hide this prep',
  // after the game's date: one question on Openings, and the folded row of the preps put away
  askYour: 'Your game against', askWas: 'was on', askKeep: 'Keep reviewing these lines?',
  keep: 'Keep reviewing', away: 'Put away', back: 'Bring back',
  awayHead: n => `Put away (${n})`, awayFact: 'Put away for now',
  del: 'Delete this prep', delSure: 'Tap again to delete',
  // the drill
  drillTitle: 'Drill the prep',
  drillNone: "No learned moves in these lines yet. Learn them on the opening's page first.",
  drillHead: (r, t) => `${r} of ${t} right first time`,
  drillAll: 'Every move of these lines answered right today.',
  drillShown: 'While looking again at the ones you missed, a move was shown before yours could be checked.',
  reviewedToday: 'Already reviewed today: this answer is not counted again.',
  backPrep: 'Back to the prep',
  // the spar
  sparTitle: 'Spar against him',
  sparPromptGames: 'From the first move. He plays his own moves, as often as in his games.',
  sparPromptOpening: 'From the first move. He plays his openings.',
  sparMove: (k, n) => (n === Infinity ? `Move ${k} · against his moves` : `Move ${k} of ${n} · against his moves`),
  sparRow: k => `Game ${k}`,
  sparStopped: 'Stopped before a move of yours',
  sparHead: (k, n) => `${k} of ${n} games without a mistake`,
  sparTap: 'Tap a game to open it on the board.',
  sparAgain: 'Three more',
  xpWhy: 'prep', // the XP toast: "+5 XP · prep"
};

// every sentence the screens can show, for the Hebrew test
export function allSamples() {
  const out = [];
  const add = (...a) => out.push(...a);
  for (const [k, v] of Object.entries(T)) {
    if (k === 'xpWhy') { add(`+5 XP · ${v}`); continue; }
    if (typeof v === 'string') { add(v); continue; }
    switch (k) {
      case 'daysLeft': case 'notLearned': case 'sparRow': case 'awayHead': case 'moreLines': add(v(1), v(3), v(12)); break;
      case 'fromGames': add(v(1, false), v(20, false), v(16, true)); break;
      case 'why': add(v(['...d6']), v(['...d6', '...Nf6'])); break;
      case 'head': add(v(1, 54), v(6, 54), v(3, 0)); break;
      case 'reached': add(v(1, 100), v(6, 42)); break;
      case 'stopsAt': add(v('6...e6', 1, 100), v('6...e6', 6, 50)); break;
      case 'readyRow': add(v(67, 4, 6, 0), v(43, 3, 7, 1), v(100, 1, 1, 0), v(0, 0, 1, 1)); break;
      case 'habitWarn': add(v('2.c3', '2.Nf3', 27, 33), v('3...e6', '3...Nf6', 6, 8)); break;
      case 'habitInto': add(v('2...d6', 80)); break;
      case 'habitScore': add(v('2.Nf3 d6', 35, 12)); break;
      case 'gapGames': add(v('2...a6', 12), v('6...Nc6', 33)); break;
      case 'gapOpening': add(v('2...a6'), v('7...Be7')); break;
      case 'best': add(v('3.d4'), v('7...Nf6')); break;
      case 'wrongChecking': add(v(1, 10), v(10, 10)); break;
      case 'wrongRow': add(v('9...Be7', 5, 20), v('3.Nf3', 2, 0)); break;
      case 'drillHead': case 'sparHead': add(v(2, 3), v(10, 10)); break;
      case 'sparMove': add(v(3, 12), v(13, Infinity)); break;
      default: throw new Error('allSamples: no sample for ' + k);
    }
  }
  return out;
}
