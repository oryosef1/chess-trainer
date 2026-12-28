// The words of opening sparring (docs/specs/2026-12-18-sparring.md). Pure: no DOM. tests/spar.test.mjs checks that every sentence of
// allSamples() has Hebrew (js/i18n-he-spar.js) with its placeholders. Names (trees, groups, lines) are never inside a sentence here:
// the screens put them in their own element, and their Hebrew comes from the tree dictionaries. The one exception is the tree name in a
// must-do label (as the other must-dos do), so every tree name is a sample.
export const TREE_NAMES = ['White with 1.e4', 'White repertoire', 'Accelerated Dragon', 'Grünfeld', 'Caro-Kann', 'Black against 1.d4 and the rest', 'Black against 1.e4', 'Grunfeld and the rest', 'Scandinavian (2...Nf6)'];
const s = (n, one, many) => (n === 1 ? one : many);
export const T = {
  // the setup screen
  title: 'Opening sparring',
  pickSub: 'Pick what to practise',
  entrySub: 'Pick a tree, a group or a line, then play it',
  fmtSpar: 'Spar', fmtSparSub: '3 lines, then play on',
  fmtRecall: 'Recall', fmtRecallSub: '10 lines',
  again: 'Again:',
  weakest: 'My weakest lines',
  weakestSub: n => `${n} lines, weakest first`,
  everything: 'Everything',
  startAll: 'Start: everything', // (the picker's one main button)
  everythingSub: n => s(n, '1 line taught', `${n} lines taught`), // ("taught", not "learned": Openings counts the lines he remembers)
  learnedOf: (n, m) => `${n} of ${m} taught`,
  wholeTree: 'The whole tree',
  wholeGroup: 'The whole group',
  toLearn: n => s(n, '1 line to learn', `${n} lines to learn`),
  learnSpar: 'Learn this line, then spar it',
  newMoves: n => s(n, '1 new move', `${n} new moves`),
  noNew: 'No new moves: its moves are known',
  nothingYet: 'Nothing learned here yet. Learn a line first.',
  measure: 'Your sparring',
  bookStay: n => s(n, 'You stay in book for 1 move', `You stay in book for ${n} moves`),
  bookUp: m => `Up from ${m} in the 20 before`,
  bookDown: m => `Down from ${m} in the 20 before`,
  bookSame: 'Same as before',
  bookNone: 'No games with this tree yet.',
  // a round
  youAre: side => `You are ${side === 'w' ? 'White' : 'Black'}. Play your line.`,
  after: moves => `After ${moves}: play your line.`,
  notMove: (san, right) => `Not ${san}. Your line: ${right}.`,
  fineToo: (san, right) => `${san} is fine too. Your line plays ${right}.`,
  fineTakes: (san, sq, right) => `${san} is playable, but he can take on ${sq}. Your line plays ${right}.`,
  fromLine: 'From your line:',
  playGo: 'Play it and go on',
  clean: 'Clean',
  slips: n => s(n, '1 slip', `${n} slips`),
  shown: n => s(n, 'One move shown', `${n} moves shown`),
  planHead: 'The plan from here',
  goesOn: n => s(n, 'Your tree goes on here: 1 more line, not learned yet', `Your tree goes on here: ${n} more lines, not learned yet`),
  learnThen: 'Learn it, then spar it',
  treeMove: san => `${san} is in your tree, not learned yet:`,
  playOn: 'Play on',
  nextLine: 'Next line',
  results: 'See the results',
  // the play-out
  poPrompt: 'The line is over. Play on: he plays like your real opponents.',
  poMove: (k, n) => `Move ${k} of ${n} · like your opponents`,
  poMoveFree: k => `Move ${k} · like your opponents`,
  stop: 'Stop here',
  keep: 'Keep playing',
  analyse: 'Analyse',
  practise: 'Practise it',
  checking: 'Looking at your moves again…',
  noMistakes: n => s(n, 'No mistakes in 1 move', `No mistakes in ${n} moves`),
  noneCounted: 'No mistakes are counted against you.',
  oneMistake: (mv, loss) => `1 mistake: ${mv} (−${loss}%)`,
  nMistakes: (n, mv, loss) => `${n} mistakes; the worst: ${mv} (−${loss}%)`,
  oppNone: 'He made no big error.',
  oppOnce: (mv, loss, punished) => `He erred once (${mv}, −${loss}%): ${punished ? 'you punished it' : 'you let it go'}.`,
  oppMany: (n, k) => `He erred ${n} times: you punished ${k} of them.`,
  winFact: (a, b) => `Your winning chances: ${a}% at the end of the line, ${b}% after your last move`,
  worstHead: 'Your worst move',
  worstArrows: (san, best) => `${san} (red) instead of ${best} (green)`,
  wonMate: 'Checkmate. You won.',
  lostMate: 'He checkmated you.',
  drawn: 'The game ended in a draw.',
  stopped: 'You stopped here.',
  noReview: "Couldn't review this line.",
  noReviewSub: 'Its moves did not replay cleanly, so nothing is counted. Analyse opens at the last good move.',
  // the summary
  headClean: (c, n) => s(n, c ? 'One clean line' : 'One line with a slip', `${c} of ${n} lines clean`),
  headPlay: k => (k === 0 ? 'a mistake in every play-out' : s(k, 'no mistakes in 1 play-out', `no mistakes in ${k} play-outs`)),
  headShown: n => s(n, 'One line with a move shown', `${n} lines with moves shown`),
  rowSlip: (right, played) => `Slip: ${right} (you played ${played})`,
  // (of the play-out: the row's "Clean" beside it is about the line from memory)
  rowMistakes: n => (n === 0 ? 'No mistakes in the play-out' : s(n, '1 mistake in the play-out', `${n} mistakes in the play-out`)),
  rowStopped: 'Not played out',
  allClean: 'Every line from memory.',
  slipsBack: 'The moves you slipped on come back in your reviews tomorrow.',
  someShown: 'A line with no slip, where a move was shown before yours could be checked, is counted neither way.',
  tapRow: 'Tap a line to see its game.',
  againSlipped: 'Again: the slipped lines',
  newLines: 'New lines',
  // links and the plan
  spar: 'Spar',
  planChip: 'Sparring:',
  planLines: n => `· ${n} lines`,
  must: (tree, moves) => `${tree}: spar your lines after ${moves}`,
  noTargets: 'No learned lines here yet.',
  xpWhy: 'opening sparring', // the XP toast: "+3 XP · opening sparring"
};

// every sentence the screens can show, for the Hebrew test
export function allSamples() {
  const out = [];
  const add = (...a) => out.push(...a);
  for (const [k, v] of Object.entries(T)) {
    if (k === 'xpWhy') { add(`+3 XP · ${v}`); continue; }
    if (typeof v === 'string') { add(v); continue; }
    switch (k) {
      case 'weakestSub': case 'everythingSub': case 'toLearn': case 'newMoves': case 'bookStay': case 'slips': case 'shown': case 'headShown': case 'goesOn': case 'noMistakes': case 'rowMistakes': case 'headPlay': case 'planLines': case 'poMoveFree':
        for (const n of [0, 1, 2, 12]) add(v(n)); break;
      case 'learnedOf': case 'poMove': case 'oppMany': add(v(2, 3), v(10, 10)); break;
      case 'headClean': add(v(0, 1), v(1, 1), v(2, 3), v(10, 10)); break;
      case 'bookUp': case 'bookDown': add(v(2), v(3)); break;
      case 'youAre': add(v('w'), v('b')); break;
      case 'after': add(v('1.e4'), v('1.e4 c5 2.Nf3 Nc6 3.d4 cxd4 4.Nxd4 g6')); break;
      case 'notMove': add(v('Nf3', 'c3'), v('9...Na5', '9...Bd7')); break;
      case 'fineToo': add(v('O-O', 'c5'), v('g6', 'e6')); break;
      case 'fineTakes': add(v('Bc4', 'e4', 'Nc3')); break;
      case 'treeMove': add(v('9.f3'), v('5...Nf6')); break;
      case 'oneMistake': add(v('14...Nd4', 12), v('20.Qxe5+', 31)); break;
      case 'nMistakes': add(v(3, '14...Nd4', 12)); break;
      case 'oppOnce': add(v('15.Bxf7', 11, true), v('15...Bxf7', 11, false)); break;
      case 'winFact': add(v(52, 61)); break;
      case 'worstArrows': add(v('14...Nd4', 'Be7')); break;
      case 'rowSlip': add(v('9...Bd7', '9...Na5'), v('2.c3', '2.Nf3')); break;
      case 'must': for (const t of TREE_NAMES) add(v(t, '1.e4 c5'), v(t, '1.d4 Nf6')); break;
      default: throw new Error('allSamples: no sample for ' + k);
    }
  }
  return out;
}
