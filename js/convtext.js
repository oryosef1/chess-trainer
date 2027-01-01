// Every sentence of "Finishing a won game" Step A (docs/specs/2026-12-16-converting.md): a finite set, each with Hebrew in js/i18n-he-conv.js.
// The facts come from the board (js/see.js, js/conv.js) and from stored or cached engine lines; no gain is claimed that a line does not show.
// tests/conv-he.test.mjs checks that every sentence of allSamples() has Hebrew.
import { PIECE_NAME } from './core.js';

const name = p => PIECE_NAME[p] || 'piece';

export const T = {
  // drill D
  drillD: 'Punish his mistake', drillDsub: 'When he slips, win material or mate', drillDnew: n => `Punish his mistake: ${n} new`, drillDdue: n => `Punish his mistake: ${n} due`,
  rating: r => `Drill rating ${r}`,
  want: san => `He just played ${san}. Is there a punishment? Find it, or tap Nothing to punish.`,
  nothingBtn: 'Nothing to punish', checking: 'Checking…', checkingSub: 'The engine is getting the position ready.',
  rightPunish: san => `${san} punishes it.`, bestWas: san => `The engine's first choice was ${san}.`,
  rightNothing: 'There was nothing to punish.', rightSound: san => `There was nothing to punish, and ${san} is a sound move.`,
  wrongWeak: san => `${san} is clearly worse than the best moves here.`,
  wrongTempt: san => `${san} is the tempting capture, and it is not the move.`,
  answerIs: san => `The punishment: ${san}.`,
  // after a miss, with what it wins (js/punwin.js proofSays)
  answerWins: (san, w) => `The punishment: ${san}. It wins ${w}.`, answerPiece: (san, piece, sq) => `The punishment: ${san}. It wins the ${name(piece)} on ${sq}.`,
  answerMate: san => `The punishment: ${san}. It is checkmate.`, answerForces: san => `The punishment: ${san}. It forces checkmate.`,
  forcesMate: san => `${san} forces checkmate.`, fromGameWins: (san, best, w) => `${san} is the move from your game. ${best} wins ${w}.`,
  // a right answer: what it wins (js/punwin.js proofSays); `w`: a phrase of js/keyrev.js WON_PHRASES
  winsPiece: (san, piece, sq) => `${san} wins the ${name(piece)} on ${sq}.`, winsWhat: (san, w) => `${san} wins ${w}.`, isMate: san => `${san} is checkmate.`,
  fromGame: (san, best) => `${san} is the move from your game. ${best} is stronger.`,
  stronger: san => `${san} was even stronger.`,
  alsoPiece: best => `Also wins a piece. ${best} is stronger.`, alsoMaterial: best => `Also wins material. ${best} is stronger.`,
  looseFree: (piece, sq, san) => `His last move left the ${name(piece)} on ${sq} loose: ${san} wins it.`,
  looseHalf: (piece, sq, san, net) => `His last move lets you win material on ${sq}: ${san} comes out ${net} point${net === 1 ? '' : 's'} ahead in the exchange.`,
  isCapture: () => 'It is a capture. After his mistake, look at your captures.',
  isCheck: () => 'It is a check. After his mistake, look at your checks first.',
  // only for a move that takes nothing, gives no check, threatens nothing the board shows and wins nothing by the end of its line
  isQuiet: () => 'It is a quiet move: not every punishment is a capture or a check.',
  // what the move does (js/facts.js punFacts), each proved on the board
  savesStill: (san, piece, p2, sq2) => `${san} moves your ${name(piece)} out of danger, and his ${name(p2)} on ${sq2} is still attacked.`,
  savesHits: (san, piece, p2, sq2) => `${san} moves your ${name(piece)} out of danger and attacks his ${name(p2)} on ${sq2}.`,
  keepsStill: (san, piece, sq, p2, sq2) => `${san} keeps your ${name(piece)} on ${sq} safe, and his ${name(p2)} on ${sq2} is still attacked.`,
  keepsHits: (san, piece, sq, p2, sq2) => `${san} keeps your ${name(piece)} on ${sq} safe and attacks his ${name(p2)} on ${sq2}.`,
  saves: (san, piece) => `${san} moves your ${name(piece)} out of danger.`,
  keeps: (san, piece, sq) => `${san} keeps your ${name(piece)} on ${sq} safe.`,
  stillHit: (san, piece, sq) => `After ${san}, his ${name(piece)} on ${sq} is still attacked.`,
  hits: (san, piece, sq) => `${san} attacks his ${name(piece)} on ${sq}.`,
  traps: (san, piece, sq) => `${san} traps his ${name(piece)} on ${sq}.`, // (js/facts.js trapped: no square it can go to is safe)
  pinsKing: (san, piece, sq) => `${san} pins his ${name(piece)} on ${sq} to his king.`,
  hitsTwo: (san, p1, s1, p2, s2) => `${san} attacks two pieces: his ${name(p1)} on ${s1} and his ${name(p2)} on ${s2}.`,
  mates: san => `${san} threatens mate.`,
  stopsMate: san => `${san} stops his mate threat.`,
  endsMate: line => `The line ${line} ends in checkmate.`,
  lineWins: (line, w) => `The line ${line} wins ${w}.`, // w: js/trade.js wonWords (a trade is named, never a bare net count)
  yourMove: (san, a, b) => `In the game you played ${san}: your chances fell from ${a}% to ${b}%.`,
  yourMoveNow: (san, a, b) => `${san} drops your chances from ${a}% to ${b}%.`,
  temptHead: san => `${san} looks tempting, but it does not pay: the exchange comes out even or behind.`,
  temptCost: (san, a, b) => `${san} would drop your chances from ${a}% to ${b}%.`,
  temptCostLow: (san, a, b) => `${san} would drop your chances from ${a}% to ${b}% or lower.`,
  notMistake: (a, b) => `His last move was not a mistake: your chances stayed about the same, ${a}% before it and ${b}% after.`,
  bestHere: san => `Your best move here was ${san}.`, bestLine: 'The best line is on the board. Step through it with the arrows.',
  comesBack: 'This one comes back at the end of the session.',
  nothingYet: 'Nothing to practise yet', needGames: 'Import your games first: this drill uses positions from your own games.',
  noneLeft: 'Nothing is due right now. New positions come back on their own schedule.',
  noneReal: 'No punishment is due or new. New ones come from your next games.', // (only a won piece, the exchange, two pawns or mate is one)
  rightOf: (r, n) => `${r} of ${n} right`, ratingMove: (r, d) => `Drill rating ${r} (${d >= 0 ? '+' : '-'}${Math.abs(d)}).`,
  askEvery: 'When his last move was a mistake, ask first what it left loose or open: your checks, then your captures, then threats against the piece he just moved.',
  done: 'Done', another: n => `Another ${n}`, next: 'Next', practise: 'Practise: Punish his mistake',
  skipped: 'This position could not be checked in time, so it is skipped for now.',
  noCheckH: 'Could not check these now', noCheck: 'None of these positions could be checked in time. Try again in a little while.',
  // the weak spot and Today
  weak: 'You miss his mistakes', weakWhy: (n, g) => `${n} times in your last ${g} games he made a mistake and you did not punish it.`,
  weakLabel: 'Punish his mistake: his blunders in your games', weakUnit: 'positions from your games',
  lesson: 'Finishing a won game', lessonSub: 'Punish mistakes, stop him hitting back, win safely', lessonTrack: 'Converting', lessonRow: 'Lesson: Finishing a won game',
  // the game review
  looseLine: (piece, sq, san) => `His last move left the ${name(piece)} on ${sq} loose: ${san} wins it.`,
  looseLineHalf: (piece, sq, san, net) => `His last move lets you win material on ${sq}: ${san} comes out ${net} point${net === 1 ? '' : 's'} ahead in the exchange.`,
  finds: 'The "Punish his mistake" drill trains this.',
  // the hold goal
  holdTitle: 'Hold the won position', holdTile: 'Hold the won position',
  holdHero: 'Each position is from your games: you were clearly better, then the game slipped away. Keep your advantage for 10 moves: your winning chances must not drop too low.',
  holdRule: 'Play your best moves, and keep your chances above the minimum after every move.', holdWas: n => `You were +${n} here in the game.`,
  holdNote: (start, floor) => `You start at ${start}%. Keep your chances at ${floor}% or more for 10 of your moves. There is no takeback.`,
  holdMove: (k, floor) => `Move ${k} of 10. Keep your chances at ${floor}% or more.`,
  holdFail: (w, floor, san) => `Your chances fell to ${w}%, below the minimum of ${floor}%. Your last move was ${san}.`,
  holdPass: 'You kept the win for 10 moves. This position counts as converted.',
  holdMore: 'Keep playing to finish it', holdMoreNote: 'Reach +6 or mate within 40 moves, and keep your chances above the minimum.',
  holdCost: (san, a, b) => `${san} cost you the most: from ${a}% to ${b}%.`,
  holdRetry: san => `Go back before ${san}`,
  holdPractice: 'This try is practice. Tap Restart for one that counts.',
  holdEndWin: 'You finished it.', holdEndLost: floor => `Your chances fell below the minimum of ${floor}%.`,
  holdLimit: 'Forty moves and still not finished. The position stays converted.',
  holdUnit: 'position from your games',
  rookHero: 'Half of all endings have rooks on the board. Keep the win in the good ones, and hold the bad ones against full-strength Stockfish.',
  rookConvert: 'Keep the win for 10 moves', rookHold: 'Hold the rook ending',
  convertHero: 'Finish what you started',
  convertText: 'Each position is from your games: you were clearly better, then the game slipped away. Keep the win for 10 moves: your chances must stay above a minimum after every move. Then you may play on to finish it.',
  convertTitle: 'Hold the won position', convertSub: 'Keep the win for 10 moves',
  // the lesson
  ideaTitle1: 'Punish the blunder', idea1a: 'When his last move was a mistake, ask first what it left loose or open.', idea1b: 'Look at your checks, then your captures, then threats against the piece he just moved, before any plan.',
  ideaTitle2: 'Remove his counterplay first', idea2a: 'Before you grab something, ask what he would play if it were his move: a check, a capture, a back-rank trick.', idea2b: 'If he has one, stop it first.',
  ideaTitle3: 'No hurry: improve, then strike', idea3a: 'When you are winning, the best move is usually quiet.', idea3b: 'Do not push or grab just because you can.',
  ideaTitle4: 'The safe win over the brilliant one', idea4a: 'When many moves win, pick the one with the fewest ways to go wrong.', idea4b: 'A plain move that keeps everything guarded beats a clever one that needs luck.',
  ideaTitle5: 'Ahead: trade pieces, not pawns', idea5a: 'When you are ahead, trade pieces, not pawns. With fewer pieces left your extra material counts for more.', idea5b: 'Before the last trade, count out the ending with only kings and pawns left: it is often decided by one tempo.',
  exTitle: (i, n) => `Example ${i} of ${n}`,
  exFrom: (moveNo, me) => `From your game, move ${moveNo}. You are ${me === 'w' ? 'White' : 'Black'}.`,
  exFromReal: (moveNo, me) => `From a real game, move ${moveNo}. You are ${me === 'w' ? 'White' : 'Black'}.`, // (for a player who is not the one the examples are from)
  exFind: 'Find the move that keeps the win.', exFindPunish: oppSan => `He just played ${oppSan}. Find the punishment.`,
  exRefute: (san, line) => `After ${san} the engine's line is ${line}.`,
    exBest: (san, w) => `${san} keeps your chances at ${w}%.`, exPlayed: (san, w) => `In the game you played ${san}, and your chances fell to ${w}%.`,
    exPlayedReal: (san, w) => `In that game ${san} was played, and the chances fell to ${w}%.`,
  exHint: 'Look at what his last move left loose, and what he threatens.',
  exNote: {
    loose2: 'Re2+ is check and hits his queen too. After the trades on e2 you have won his queen for a rook.',
    counter1: 'Rxa2 takes a pawn, but it takes your rook off the back rank, and Re8+ comes with check.',
    counter2: 'He threatens Qxb2 along the long diagonal. Nc3 or c3 blocks it.',
    quiet3: 'Ne4 shields your loose e6 bishop from his rook and brings the knight to the centre. If Bxe4, fxe4 opens the f-file for your rook.',
    quiet2: 'Na6 takes nothing and gives no check: it clears b8, so your rook on d8 now attacks his rook on a8. You are a piece ahead, so a trade is good for you.',
    safe1: 'Rff7 puts both rooks on the seventh rank, but then c1=Q+ comes and mate follows: keep a rook on your first rank.',
    safe4: 'Qc6 brings your queen back to guard d5. Ne4 takes the guard off d5: Qxd5+ comes with check, and then he takes your knight.',
    pawns1: 'After the trade only kings and pawns are left, and your king wins both his queenside pawns.',
  },
  choose: {
    counter1: { q: 'You could take the a2 pawn. Which move keeps your win?', yes: 'Yes. g6 gives your king a way out, so a check on the back rank cannot hurt, and your rook stays at home.', no: 'Rxa2 takes your rook off the back rank: Re8+ comes with check, and then Qxf7.', other: 'Nd5', otherWhy: 'Nd5 takes the guard off your a8 rook: Qxa8+ wins it.' },
    safe1: { q: 'You are winning. Which move is safe?', yes: 'Yes. Rxc7 takes a pawn and your other rook stays on the first rank, so a new queen on c1 cannot mate.', no: 'Rff7 leaves your first rank empty: c1=Q+ comes, and mate follows.', other: 'Rg8+', otherWhy: 'Rg8+ just gives the rook away: Kxg8.' },
    safe4: { q: 'You are winning. Which move is safe?', yes: 'Yes. Qc6 brings your queen back to guard d5 and keeps your extra piece.', no: 'Ne4 takes the guard off d5: Qxd5+ comes with check, and then Qxe4 wins your knight.', other: 'Bxb4', otherWhy: 'Bxb4 grabs a pawn and gives your bishop for it: Rxb4.' },
    pawns1: { q: 'You can trade knights. Which move wins most simply?', yes: 'Yes. Only kings and pawns are left, and your active king wins both his queenside pawns.', no: 'Nb3 keeps the knights on, and then most of your advantage is gone.', other: 'Ne6', otherWhy: 'Ne6 also keeps the knights on, so he still has a piece to fight with.' },
  },
  exAfter: 'The line on the board',
  q1: 'His last move was a blunder. What do you look at first?', q1a: 'What it left loose or open', q1b: 'The plan I had before his move', q1c: 'Which pawn move to make next',
  q1a_why: 'Yes. A blunder usually leaves something loose or open: check your checks, then captures, then threats.', q1b_why: 'Your plan can wait. First see what his mistake gives you.', q1c_why: 'A pawn move can wait. His mistake may give you something better right now.',
  q2: 'You are winning. Which move is usually best?', q2a: 'A safe, simple move', q2b: 'The most forcing move I can find', q2c: 'A pawn push towards queening',
  q2a_why: 'Yes. When you are winning, a safe move is enough: stop his counterplay and keep everything guarded.', q2b_why: 'Forcing is not always safe. Check what he can do after it.', q2c_why: 'Pushing without a check of his replies often lets the win slip away.',
  q3: 'Two moves both win. Which do you pick?', q3a: 'The one with the fewest risks', q3b: 'The most brilliant one, if it works', q3c: 'The one that wins fastest on paper',
  q3a_why: 'Yes. The win is the same, so take the safer road.', q3b_why: 'A brilliant move that needs luck only gives him chances.', q3c_why: 'Fast on paper can be risky. A safe win is still a win.',
  sum1: 'After his mistake: your checks, your captures, threats against the piece he moved.', sum2: 'Ask what he would play if it were his move, and stop it.',
  sum3: 'When you are winning, play quiet, safe moves, and trade pieces, not pawns.', sum4: 'Practise it in "Punish his mistake" in My games.',
  // the practice trades
  simplifyAsk: 'You are ahead. Which trade makes the win easier?',
};

// what a punishment is said to win (js/trade.js wonWords)
const WON = ['a queen', 'a rook', 'a piece', 'a pawn', 'two pawns', 'the exchange', "a rook's worth of material", "a queen's worth of material", 'a knight for a pawn', 'a rook and a pawn', 'material worth 2 pawns', 'material'];
// one sample of every sentence, for the Hebrew coverage test
export function allSamples() {
  const out = [];
  const add = (...a) => out.push(...a);
  for (const [k, v] of Object.entries(T)) {
    if (typeof v === 'string') { add(v); continue; }
    if (typeof v === 'object') { add(...Object.values(v).flatMap(x => (typeof x === 'string' ? [x] : Object.values(x)))); continue; }
    switch (k) {
      case 'drillDnew': case 'drillDdue': case 'another': add(v(6)); break;
      case 'rating': add(v(1400)); break;
      case 'want': case 'rightPunish': case 'bestWas': case 'rightSound': case 'wrongWeak': case 'wrongTempt': case 'answerIs': case 'mates': case 'stopsMate': case 'temptHead': case 'bestHere': case 'exFindPunish': add(v('Nxd4')); break;
      case 'fromGame': add(v('Nxd4', 'Bg5')); break;
      case 'isMate': case 'stronger': case 'alsoPiece': case 'alsoMaterial': case 'answerMate': case 'answerForces': case 'forcesMate': add(v('Nxd4')); break;
      case 'answerPiece': for (const p of ['p', 'n', 'b', 'r', 'q']) add(v('Nxd4', p, 'd4')); break;
      case 'answerWins': for (const w of WON) add(v('Nxd4', w)); break;
      case 'fromGameWins': for (const w of WON) add(v('Bg4', 'Nxd4', w)); break;
      case 'winsPiece': for (const p of ['p', 'n', 'b', 'r', 'q']) add(v('Nxd4', p, 'd4')); break;
      case 'winsWhat': for (const w of WON) add(v('Nxd4', w)); break;
      case 'isCapture': case 'isCheck': case 'isQuiet': add(v()); break;
      case 'savesStill': case 'savesHits': for (const p of ['p', 'n', 'b', 'r', 'q']) add(v('Nxd4', p, 'n', 'g4')); break;
      case 'keepsStill': case 'keepsHits': for (const p of ['p', 'n', 'b', 'r', 'q']) add(v('Nxd4', p, 'a1', 'n', 'g4')); break;
      case 'saves': add(v('Nxd4', 'b')); break;
      case 'keeps': case 'stillHit': case 'hits': add(v('Nxd4', 'r', 'a1')); break;
      case 'traps': case 'pinsKing': for (const p of ['n', 'b', 'r', 'q']) add(v('Nxd4', p, 'a1')); break;
      case 'hitsTwo': add(v('Nxd4', 'r', 'a1', 'n', 'g4')); break;
      case 'endsMate': add(v('Bxd4 exd4 Qxd4#')); break;
      case 'looseFree': case 'looseLine': for (const p of ['p', 'n', 'b', 'r', 'q']) add(v(p, 'd4', 'Bxd4')); break;
      case 'looseHalf': case 'looseLineHalf': add(v('n', 'd4', 'exd4', 1), v('n', 'd4', 'exd4', 2)); break;
      case 'lineWins': for (const w of ['a pawn', 'two pawns', 'a piece', "a rook's worth of material", "a queen's worth of material", 'a knight for a pawn', 'the exchange (a rook for a bishop)', 'material']) add(v('Bxd4 exd4 Qxd4', w)); break;
      case 'yourMove': case 'yourMoveNow': case 'temptCost': case 'temptCostLow': add(v('Bg4', 92, 25)); break;
      case 'notMistake': case 'holdNote': case 'holdMove': add(v(84, 75)); break;
      case 'rightOf': add(v(3, 10)); break;
      case 'ratingMove': add(v(1412, 12), v(1388, -12)); break;
      case 'weakWhy': add(v(5, 40)); break;
      case 'holdWas': add(v('5.4')); break;
      case 'holdFail': add(v(58, 67, 'Qh4')); break;
      case 'holdCost': add(v('Bg4', 88, 40)); break;
      case 'holdRetry': add(v('Bg4')); break;
      case 'holdEndLost': add(v(67)); break;
      case 'exTitle': add(v(1, 2)); break;
      case 'exFrom': case 'exFromReal': add(v(18, 'w'), v(18, 'b')); break;
      case 'exBest': case 'exPlayed': case 'exPlayedReal': add(v('Bxd4', 92)); break;
      case 'exRefute': add(v('Rff7', 'c1=R+ Rf1 Rxf1#')); break;
      default: throw new Error('allSamples: no sample for ' + k);
    }
  }
  return out;
}
