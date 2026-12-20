// The words of See it blind (docs/specs/2026-12-19-visualise.md). Pure: no DOM. tests/blind.test.mjs checks that every sentence of allSamples()
// has Hebrew (js/i18n-he-blind.js) with its placeholders. Moves, squares, numbers and piece names are masked by js/i18n.js (a lower-case
// "knight" is a piece placeholder, "Knight" is not), so a sentence is written once for every square. Piece lists and the typed move are
// in elements the translator leaves alone.
export const FILES = [...'abcdefgh'];
export const NAMES = ['Squares', 'Paths', 'Follow the moves', 'Blind puzzles', 'Your lines, blind'];
export const T = {
  group: 'See it blind', groupSub: 'Board visualisation with no board',
  levels: ls => `Levels ${ls.join(' · ')}`,
  planRow: 'In your daily plan', planOn: 'One round a day in Calculation.', planOff: 'Off: it stays here and is not on Today.',
  planChip: 'See it blind:',
  level: n => `Level ${n}`, best: n => `Best ${n}`,
  names: { sq: 'Squares', pa: 'Paths', fm: 'Follow the moves', bp: 'Blind puzzles', ln: 'Your lines, blind', gm: 'Blind game' },
  subs: {
    sq: 'Colours and diagonals. Against the clock.', pa: 'How many moves does a piece need?',
    fm: 'See a position, then follow the moves in your head.', bp: 'Find the move from a list of pieces.',
    ln: 'Recite your opening lines with no board.', gm: 'A whole game against the computer, no board.',
  },
  how: {
    sq: 'Ten questions, against the clock. There is no board.', pa: 'Ten questions about moves on an empty board.',
    fm: 'Look at the position. Then it is hidden and the moves come one by one.', bp: 'Four puzzles. You get the pieces as a list, no board.',
    ln: 'Three of your lines. You get his moves as text and play yours.', gm: 'Play a game against the computer with the board hidden.',
  },
  start: 'Start', again: 'Again', otherDrills: 'Other drills', next: 'Next', ready: 'Ready', home: 'Done',
  streak: n => `Streak ${n}`, bestStreak: n => `Best streak ${n}`, days: n => `Days in a row: ${n}`,
  // the question screen
  lookFirst: 'Look at the position. It will be hidden.', hidden: 'The board is hidden.',
  followIntro: 'Now follow the moves in your head.', nextMove: 'Next move', moveOf: (k, n) => `Move ${k} of ${n}`,
  questionOf: (k, n) => `Question ${k} of ${n}`,
  peek: 'Peek', peekCost: n => `A peek costs ${n} points.`, peeked: n => `Peeked: ${n} points off.`, boardNow: 'The board, for a moment.',
  right: 'Right.', notQuite: 'Not quite.',
  yes: 'Yes', no: 'No', light: 'Light', dark: 'Dark', never: 'Never', empty: 'Empty',
  ask: {
    colour: sq => `What colour is ${sq}?`,
    diag: (a, b) => `Is ${a} on the same diagonal as ${b}?`,
    knonFile: (from, f) => `Which square is a knight's move from ${from} and on the ${f}-file?`,
    knonRank: (from, r) => `Which square is a knight's move from ${from} and on rank ${r}?`,
    kndist: (a, b) => `Knight from ${a} to ${b}: the fewest moves?`,
    kidist: (a, b) => `King from ${a} to ${b}: the fewest moves?`,
    bione: (a, b) => `Can the bishop on ${a} reach ${b} in one move?`,
    bitwo: (a, b) => `Can the bishop on ${a} reach ${b} in two moves?`,
    bimin: (a, b) => `Bishop from ${a} to ${b}: the fewest moves?`,
    kntwo: from => `Which of these squares can the knight on ${from} reach in exactly two moves?`,
    on: sq => `What is on ${sq}?`,
    check: side => `Is ${side === 'w' ? 'White' : 'Black'}'s king in check?`,
    count: color => `How many pieces does ${color === 'w' ? 'White' : 'Black'} have?`,
    attacked: (sq, by) => `Is ${sq} attacked by ${by === 'w' ? 'White' : 'Black'}?`,
    take: sq => `Which piece can take on ${sq}?`,
  },
  pieceOn: (name, sq) => `${name} on ${sq}`,
  coloured: (color, name) => `${color === 'w' ? 'White' : 'Black'} ${name}`,
  answer: { yes: 'The answer is yes.', no: 'The answer is no.', never: 'The answer is never.', light: 'The answer is light.', dark: 'The answer is dark.', empty: 'The answer is empty.', val: v => `The answer is ${v}.`, piece: n => `The answer is the ${n}.`, pieceOn: (n, sq) => `The answer is the ${n} on ${sq}.` },
  // blind puzzles
  toMove: (side, kind) => `${side === 'w' ? 'White' : 'Black'} to move. ${kind === 'mate1' ? 'Mate in 1.' : kind === 'mate2' ? 'Mate in 2.' : 'Find the best move.'}`,
  whiteList: 'White:', blackList: 'Black:',
  yourMove: 'Your move.', yourSecond: 'Your second move.', hePlays: san => `He plays ${san}.`, theMove: san => `The move was ${san}.`, theLine: line => `The line was ${line}.`,
  mated: 'Mate.', nextPuzzle: 'Next puzzle', solved: 'Solved.',
  // lines
  youPlay: side => `You play ${side === 'w' ? 'White' : 'Black'}.`, recite: 'Say your line move by move.',
  giveUp: 'Give up', gaveUp: 'The board is shown. The line goes on from here.', lineDone: 'Line done.', noLines: 'No lines learned yet. Learn a line in Openings first.',
  nextLine: 'Next line', slipNote: 'A slip: it goes on with the right move.',
  xpSee: 'see it blind', xpGame: 'blind game',
  notMove: (san, right) => `Not ${san}. Your line: ${right}.`,
  noPuzzles: 'Not enough puzzles for this level yet.', loading: 'Loading…',
  graded: 'Counts as a review of your moves.',
  // the picker
  typeMove: 'Type a move', play: 'Play', back: 'Back', clear: 'Clear',
  illegal: 'Illegal, try again.', ambiguous: 'Two pieces can do that. Add the file or the rank.', writeFirst: 'Write a move first.',
  // the summary
  headline: (r, n) => `${r} of ${n} right`, score: n => `Score ${n}`, newBest: 'New best!', time: t => `Time ${t}`, peeks: n => `Peeks: ${n}`, illegals: n => `Illegal tries: ${n}`,
  up: n => `Up to level ${n}.`, down: n => `Back to level ${n}.`, stays: n => `Stays at level ${n}.`, missed: 'Missed:',
  // the blind game
  gameTitle: 'Blind game', youAre: 'You play', white: 'White', black: 'Black', strength: 'Opponent', club: 'Like your opponents', startFrom: 'Start from', startNormal: 'The usual start', startGame: 'A position from your games',
  startBtn: 'Start the game', thinking: 'Thinking…', moves: 'Moves', resign: 'Resign', hisMove: san => `He plays ${san}.`, fromGame: label => `The game starts after ${label}.`,
  noGames: 'No games to start from yet.', startsAfter: 'Starts from a position of one of your games.',
  results: { win: 'You won.', loss: 'You lost.', draw: 'Draw.', resign: 'You resigned.', mate: 'Checkmate.', stalemate: 'Stalemate.' },
  boardView: 'Board view', viewHidden: 'Hidden', viewLast: 'Last move only', viewGhost: 'Ghost', pieceStays: 'The piece stays', secs: n => `${n} s`, untilNext: 'Until the next move',
  viewNote: { hidden: 'No board. Moves are text.', last: 'An empty board. Only the piece that just moved shows, and you move by tapping or dragging.', ghost: 'Every piece shows very faintly. You move by tapping or dragging.' },
  typeInstead: 'Type a move instead', noPiece: 'None of your pieces there, try again.', stuck: 'That piece has no move, try again.', promoteTo: 'Promote to', boardLabel: 'The board',
  gameScore: n => `Game score ${n}`, review: 'Review the game', newGame: 'New game', theGame: 'The game', engineFail: 'The computer did not answer. It plays a quick move.',
};
const SQ = ['e4', 'c7', 'h2'];
// every sentence the screens can say, for the Hebrew test (names of pieces are the lower-case words js/i18n.js masks)
export function allSamples() {
  const out = [];
  const add = (...s) => out.push(...s.flat().filter(x => typeof x === 'string'));
  add(T.group, T.groupSub, T.levels([3, 2, 1, 1, 2]), T.planRow, T.planOn, T.planOff, T.planChip, T.level(3), T.best(120), Object.values(T.names), Object.values(T.subs), Object.values(T.how));
  add(T.start, T.again, T.otherDrills, T.next, T.ready, T.home, T.streak(4), T.bestStreak(9), T.days(3), T.lookFirst, T.hidden, T.followIntro, T.nextMove, T.moveOf(2, 5), T.questionOf(1, 3));
  add(T.peek, T.peekCost(3), T.peeked(3), T.boardNow, T.right, T.notQuite, T.yes, T.no, T.light, T.dark, T.never, T.empty);
  add(T.ask.colour('f5'), T.ask.diag('c7', 'h2'), FILES.map(f => T.ask.knonFile('e4', f)), T.ask.knonRank('e4', 3), T.ask.kndist('b1', 'g5'), T.ask.kidist('a1', 'e5'), T.ask.bione('c1', 'h6'), T.ask.bitwo('c1', 'h5'), T.ask.bimin('c1', 'h6'), T.ask.kntwo('b1'));
  add(T.ask.on('e5'), ['w', 'b'].map(s => [T.ask.check(s), T.ask.count(s), T.ask.attacked('e4', s)]), T.ask.take('f7'));
  for (const n of ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king']) { const C = n[0].toUpperCase() + n.slice(1); add(T.coloured('w', C), T.coloured('b', C), T.pieceOn(C, 'e5'), T.answer.piece(n), T.answer.pieceOn(n, 'f7')); }
  add(T.answer.yes, T.answer.no, T.answer.never, T.answer.light, T.answer.dark, T.answer.empty, T.answer.val(3), T.answer.val('e4'));
  for (const s of ['w', 'b']) for (const k of ['mate1', 'mate2', 'tactic']) add(T.toMove(s, k));
  add(T.whiteList, T.blackList, T.yourMove, T.yourSecond, T.hePlays('Qh7'), T.theMove('Qh7#'), T.theLine('Qh7+ Kf8 Qh8#'), T.mated, T.nextPuzzle, T.solved);
  add(`+3 XP · ${T.xpSee}`, `+5 XP · ${T.xpGame}`, T.notMove('Nf3', 'Nc3'), T.youPlay('w'), T.youPlay('b'), T.recite, T.giveUp, T.gaveUp, T.lineDone, T.noLines, T.nextLine, T.slipNote, T.noPuzzles, T.loading, T.graded);
  add(T.typeMove, T.play, T.back, T.clear, T.illegal, T.ambiguous, T.writeFirst);
  add(T.headline(8, 10), T.score(120), T.newBest, T.time('1:23'), T.peeks(2), T.illegals(1), T.up(4), T.down(2), T.stays(3), T.missed);
  add(T.boardView, T.viewHidden, T.viewLast, T.viewGhost, T.pieceStays, T.secs(3), T.untilNext, Object.values(T.viewNote), T.typeInstead, T.noPiece, T.stuck, T.promoteTo, T.boardLabel);
  add(T.gameTitle, T.youAre, T.white, T.black, T.strength, T.club, T.startFrom, T.startNormal, T.startGame, T.startBtn, T.thinking, T.moves, T.resign, T.hisMove('Nf6'), T.fromGame('14.Nf3'), T.noGames, T.startsAfter);
  add(Object.values(T.results), T.gameScore(97), T.review, T.newGame, T.theGame, T.engineFail);
  void SQ;
  return out;
}
