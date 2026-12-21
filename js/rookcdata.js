// The rook-endgame course: ten lessons, from the ideas every rook ending needs to the mistakes that cost the most (Endgames > Rook endgames).
// Each lesson: a short idea (3 to 6 sentences), one to three demos to step through, and three to six positions he plays out against the engine.
// Every position's verdict is checked by tools/rookc_build.py (tablebase for 7 pieces or fewer, Stockfish at depth 24+ for more) and kept in
// data/rookc-tb.json; tests/rookc.test.mjs fails if a stored verdict and a position here disagree.
//   demo      { fen, me, verdict: 'win' | 'draw', moves: 'uci uci ...', notes: [one per move, '' for none], marks?: [squares], src?: 'sf' }
//   practice  { fen, me, verdict: 'win' | 'draw', goal?: { type: 'promote' | 'hold' | 'holdsf', moves?, max?, floor? }, src?: 'sf' }
//             no goal: a win is played to a queen (or a mate) in 40 moves, a draw is held for 12 moves
//   card      (lesson 'mine') { fen, me, played, ok: [moves that keep the result], loss, src: 'tb' | 'sf' }
import { CARDS } from './rookccards.js';

export const CARDS_LESSON = 'mine';

export const LESSONS = [
  {
    id: 'cut', level: 'essential', name: 'Cutting off the king',
    hint: 'put your rook on the line next to his king, between it and the pawn, then push the pawn and bring your king.',
    idea: [
      'A rook can wall the enemy king off along a file or a rank, and the king cannot cross the line.',
      'Put the rook on the line next to his king, far enough away that the king cannot take it, or next to your own king so that it is protected.',
      'With his king cut off from the pawn, you push the pawn and bring your own king up, and his rook has to watch alone.',
      'Before every move ask where his king wants to go, and put your rook in its way.',
    ],
    demos: [
      { fen: '8/5R2/3r4/k7/3P4/4K3/8/8 w - - 0 1', me: 'w', verdict: 'win', moves: 'f7b7 d6d8 b7b2 d8e8 e3d3 e8d8 b2b1 d8d7 d3c4 d7c7',
        notes: ['Rb7: the rook stands one file from his king and cuts it off from the pawn.', '', 'Rb2: the cut stays, and the rook is safe far from his king.', 'His rook checks, but the cut holds.', 'Kd3: your king steps out of the check and comes closer to the pawn.', '', '', '', 'Kc4: your king walks up with the pawn, and his king is still stuck on the a-file.', ''],
        marks: ['b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'b8'] },
      { fen: '1R6/8/8/2P5/K7/2k5/7r/8 w - - 0 1', me: 'w', verdict: 'win', moves: 'b8b4 h2h8 b4f4 h8a8 a4b5 a8b8',
        notes: ['Rb4: the rook cuts his king off along the fourth rank, and your king protects it.', '', 'Rf4: the wall stays on the fourth rank, far from his king.', 'His rook checks from the side.', 'Kb5: your king steps up in front of the pawn.', ''],
        marks: ['a4', 'b4', 'c4', 'd4', 'e4', 'f4', 'g4', 'h4'] },
    ],
    practice: [
      { fen: '8/5R2/3r4/k7/3P4/4K3/8/8 w - - 0 1', me: 'w', verdict: 'win' },
      { fen: '1R6/8/8/2P5/K7/2k5/7r/8 w - - 0 1', me: 'w', verdict: 'win' },
      { fen: '8/8/4k3/3p4/K7/3R4/5r2/8 b - - 0 1', me: 'b', verdict: 'win' },
      { fen: '6R1/8/8/5P2/7K/5k2/r7/8 w - - 0 1', me: 'w', verdict: 'win' },
    ],
  },
  {
    id: 'lucena', level: 'essential', name: 'The Lucena position: build the bridge',
    hint: 'check his king one file further away, put your rook on the fourth rank, walk your king out, then block a check with the rook.',
    idea: [
      'In the Lucena position your pawn is on the seventh rank, your king stands in front of it, and his king is cut off by at least one file.',
      'The way to win is called building a bridge.',
      'First check his king away with your rook, so that it stays cut off.',
      'Then put your rook on the fourth rank, and walk your king out of the pawn’s way, while his checks send it down the board.',
      'When your king stands next to the rook’s file, block the next check with the rook: your king protects it, and the pawn promotes.',
    ],
    demos: [
      { fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1', me: 'w', verdict: 'win', moves: 'c1d1 d8e7 d1d4 e7e6 b8c7 a2c2 c7b6 c2b2 b6c6 b2c2 c6b5 c2b2 d4b4',
        notes: ['Rd1+: a check, driving his king one more file away.', '', 'Rd4: the bridge. The rook stands on the fourth rank.', '', 'Kc7: your king leaves the pawn’s way.', 'His rook checks.', 'Kb6: down, towards the bridge.', 'Another check.', 'Kc6: do not block yet: on b4 the rook would hang.', '', 'Kb5: now your king stands next to the fourth rank.', '', 'Rb4: block the check. The king protects the rook, and the pawn is free.'],
        marks: ['d4'] },
      { fen: '1K6/1P6/4k3/8/3R4/8/r7/8 w - - 0 1', me: 'w', verdict: 'win', moves: 'b8c7 a2c2 c7b6 c2b2 b6c6 b2c2 c6b5 c2b2 d4b4',
        notes: ['Kc7: the king steps out of the pawn’s way, and the rook already stands on the fourth rank.', 'His rook checks.', 'Kb6: down the board.', '', 'Kc6: the king keeps walking towards the rook’s file.', '', 'Kb5: next to the rook’s rank.', '', 'Rb4: the bridge is built.'],
        marks: ['d4'] },
    ],
    practice: [
      { fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1', me: 'w', verdict: 'win' },
      { fen: '1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1', me: 'w', verdict: 'win' },
      { fen: '4k1K1/6P1/8/8/8/8/7r/5R2 w - - 0 1', me: 'w', verdict: 'win' },
      { fen: '2r5/R7/8/8/8/8/1p6/1k1K4 b - - 0 1', me: 'b', verdict: 'win' },
      { fen: '1K6/1P6/4k3/8/3R4/8/r7/8 w - - 0 1', me: 'w', verdict: 'win' },
    ],
  },
  {
    id: 'philidor', level: 'essential', name: 'The Philidor position: the third-rank defence',
    hint: 'keep your rook on your third rank until the pawn steps onto it, then go all the way back and check from behind.',
    idea: [
      'You defend with a rook against a rook and a pawn, and your king stays in front of the pawn as long as it can.',
      'Keep your rook on your own third rank, the sixth rank from his side. From there it stops his king from stepping forward.',
      'The moment the pawn steps onto that rank, or his king gets in front of yours, move your rook all the way back and check from behind.',
      'His king cannot hide from checks that come from far away, so he cannot make progress, and the game is a draw.',
    ],
    demos: [
      { fen: '4k3/7R/4PK2/8/8/8/8/r7 b - - 0 1', me: 'b', verdict: 'draw', moves: 'a1f1 f6e5 f1e1 e5f6 e1f1 f6e5 f1e1',
        notes: ['Rf1+: the pawn is on the sixth rank, so you check from behind.', 'His king steps aside.', 'Re1+: and another check.', 'His king goes back.', 'Rf1+: again.', '', 'The checks never end: his king has nowhere to hide.'] },
    ],
    practice: [
      { fen: '4k3/7R/4PK2/8/8/8/8/r7 b - - 0 1', me: 'b', verdict: 'draw' },
      { fen: '4k3/8/r3P3/4K3/8/8/7R/8 b - - 0 1', me: 'b', verdict: 'draw' },
      { fen: '8/5k2/3K4/4P2r/8/8/R7/8 b - - 0 1', me: 'b', verdict: 'draw' },
      { fen: '3k4/8/3K4/4P3/8/8/R7/7r b - - 0 1', me: 'b', verdict: 'draw' },
      { fen: 'R7/8/8/8/8/4pk2/7r/4K3 w - - 0 1', me: 'w', verdict: 'draw' },
    ],
  },
  {
    id: 'longside', level: 'key', name: 'Back-rank defence: check from the long side',
    hint: 'check from the long side, where your rook has room, so that his king finds no shelter.',
    idea: [
      'Sometimes his king is in front of the pawn and yours cannot get back. Then your only defence is checks from behind.',
      'The side you check from matters. Check from the long side, the side of the pawn with more files, so that your rook has room to keep checking from far away.',
      'On the short side his king can hide next to the pawn, your rook runs out of room, and the position is lost.',
      'So when you cannot get your king back, put your rook on the long side before the pawn goes any further.',
    ],
    demos: [
      { fen: '3k4/8/3K4/2P5/8/8/6R1/7r b - - 0 1', me: 'b', verdict: 'draw', moves: 'h1h6 d6d5 d8c7 g2g7 c7c8 d5c4 h6h1',
        notes: ['Rh6+: a check from the long side of the c-pawn.', 'His king steps forward.', 'Kc7: your king is not cut off for good.', 'He checks you.', '', '', 'Rh1: the rook goes back to the far side and waits there.'] },
    ],
    practice: [
      { fen: '3k4/8/3K4/2P5/8/8/6R1/7r b - - 0 1', me: 'b', verdict: 'draw' },
      { fen: '4k3/8/4K3/5P2/8/8/1R6/r7 b - - 0 1', me: 'b', verdict: 'draw' },
      { fen: '7R/6r1/8/8/2p5/3k4/8/3K4 w - - 0 1', me: 'w', verdict: 'draw' },
    ],
  },
  {
    id: 'vancura', level: 'key', name: 'The Vancura position: rook against the a-pawn',
    hint: 'attack the pawn from the side and keep checking his king; when the pawn reaches the seventh rank, put your rook in front of it and your king next to it.',
    idea: [
      'A pawn on the edge of the board is the hardest pawn to win with, because the edge takes away its king’s shelter.',
      'In the Vancura position his pawn is on the sixth rank, his rook protects it from behind, and your rook attacks it from the side.',
      'Keep your king away from the edge, and check his king from the side whenever it tries to step up.',
      'When the pawn reaches the seventh rank, put your rook in front of it and your king next to it: then he cannot make progress.',
    ],
    demos: [
      { fen: '8/3k4/P2r4/4K3/8/8/8/R7 b - - 0 1', me: 'b', verdict: 'draw', moves: 'd6e6 e5d5 e6e8 a6a7 e8a8 d5c5 d7c7 a1a3 c7b7 a3b3 b7c7 b3a3 c7b7',
        notes: ['Re6+: you check his king from the side, so it cannot step up.', 'His king goes to the side.', 'Re8: your rook goes to the back rank.', 'The pawn moves up.', 'Ra8: your rook stands in front of the pawn.', '', 'Kc7: your king comes close.', '', 'Kb7: next to the pawn: it cannot move.', 'He checks.', 'You step back.', '', 'No progress: a draw.'] },
    ],
    practice: [
      { fen: '8/3k4/P4r2/4K3/8/8/8/R7 b - - 0 1', me: 'b', verdict: 'draw' },
      { fen: '8/3k4/P2r4/4K3/8/8/8/R7 b - - 0 1', me: 'b', verdict: 'draw' },
      { fen: '8/3k4/P6r/3K4/8/8/8/R7 b - - 0 1', me: 'b', verdict: 'draw' },
    ],
  },
  {
    id: 'tarrasch', level: 'key', name: 'Rook behind passed pawns: Tarrasch’s rule',
    hint: 'put your rook behind the passed pawn, yours or his, then push the pawn or attack it.',
    idea: [
      'Tarrasch’s rule: put your rook behind a passed pawn, yours or his.',
      'Behind your own pawn the rook gets more room with every step the pawn takes.',
      'In front of the pawn it gets less and less room, and it can only wait.',
      'Behind his pawn your rook attacks it from behind, and his rook has to stay tied to it.',
      'So when a passed pawn appears, ask first where your rook should stand.',
    ],
    demos: [
      { fen: 'r7/8/8/3K3P/8/8/3R4/2k5 w - - 0 1', me: 'w', verdict: 'win', moves: 'd2h2 a8a5 d5c4 a5a4 c4b3 a4a7 h5h6 a7h7 b3c3',
        notes: ['Rh2: your rook goes behind the pawn.', 'His rook checks from the side.', 'Kc4: your king steps out and comes closer to the pawn.', '', 'Kb3: and again.', 'His rook runs to the far side.', 'h6: the pawn goes forward, and the rook behind it still covers the whole file.', 'His rook can only chase.', ''] },
      { fen: '8/r7/8/8/P2K4/8/5k2/6R1 w - - 0 1', me: 'w', verdict: 'win', moves: 'g1a1 a7a5 d4c3 a5c5 c3b4 c5c8 a4a5',
        notes: ['Ra1: behind the pawn, even though his rook stands in front of it.', 'His rook attacks the pawn.', 'Kc3: your king comes to the pawn’s side.', 'His rook checks.', 'Kb4: your king protects the pawn.', '', 'a5: the pawn walks up, and the rook behind it stays safe.'] },
    ],
    practice: [
      { fen: 'r7/8/8/3K3P/8/8/3R4/2k5 w - - 0 1', me: 'w', verdict: 'win' },
      { fen: '8/r7/8/8/P2K4/8/5k2/6R1 w - - 0 1', me: 'w', verdict: 'win' },
      { fen: '2K5/3r4/8/8/3k3p/8/8/R7 b - - 0 1', me: 'b', verdict: 'win' },
      { fen: '6r1/5K2/8/p2k4/8/8/R7/8 b - - 0 1', me: 'b', verdict: 'win' },
    ],
  },
  {
    id: 'active', level: 'key', name: 'An active rook beats material: the seventh rank',
    hint: 'put your rook on the seventh rank, where it attacks pawns and keeps his king cut off; a passive rook is worth less than a pawn.',
    idea: [
      'In a rook ending, activity matters more than material: an active rook can be worth a whole pawn.',
      'The best square is the seventh rank: from there your rook attacks his pawns from the side and keeps his king shut in on the back rank.',
      'A passive rook that only guards a pawn gives all of that away.',
      'So when you can win a pawn with a passive rook, or put your rook on the seventh rank, look at the seventh rank first.',
      'The same goes when you are a pawn down: active play is your best defence.',
    ],
    demos: [
      { fen: '8/5k1p/2r3p1/8/7R/8/1K3P2/8 w - - 0 1', me: 'w', verdict: 'draw', moves: 'h4h7 f7f6 b2b3 c6c5 h7h8 g6g5',
        notes: ['Rxh7+: your rook takes a pawn with check. You were a pawn down, and now the pawns are level.', 'His king has to step aside.', '', '', 'Rh8: your rook stays active, far from his king.', ''] },
    ],
    practice: [
      { fen: '8/5k1p/2r3p1/8/7R/8/1K3P2/8 w - - 0 1', me: 'w', verdict: 'draw' },
      { fen: '8/1k3p2/8/7r/8/2R3P1/5K1P/8 b - - 0 1', me: 'b', verdict: 'draw' },
      { fen: '8/p1k5/1p3r2/8/R7/8/2P3K1/8 w - - 0 1', me: 'w', verdict: 'draw' },
    ],
  },
  {
    id: 'fourthree', level: 'practical', name: 'Rook and four against rook and three: how to hold',
    hint: 'keep your rook active, your king near your pawns, and do not push pawns or trade rooks.',
    idea: [
      'Rook and four pawns against rook and three, all on the same side, is usually a draw, and you hold it with activity.',
      'Keep your rook active: on the second rank, checking from the side or from behind, never tied to a pawn.',
      'Keep your king close to your pawns, and do not push them: a pawn that moves is a pawn that can be attacked.',
      'When he offers a trade of a pair of pawns, take it: with fewer pawns left, his extra pawn counts for less.',
      'Do not trade rooks: with fewer pieces his extra pawn counts for more.',
    ],
    demos: [
      { fen: '3r4/5pk1/6p1/7p/4P2P/5PP1/6K1/R7 w - - 0 1', me: 'b', verdict: 'draw', src: 'sf', moves: 'a1a3 d8d2 g2h3 d2e2 g3g4 h5g4 h3g4 e2g2 g4h3 g2g1',
        notes: ['His rook goes to the third rank to attack your pawn.', 'Rd2+: your rook jumps to the second rank with check. It is active.', 'His king steps forward.', 'Re2: your rook attacks the pawns from the side.', 'g4: he tries to break through.', 'hxg4+: take the pair of pawns: fewer pawns, fewer chances for him.', '', 'Rg2+: your rook keeps checking from the side.', '', 'Rg1: the rook stays active, and the game is a draw.'] },
    ],
    practice: [
      { fen: '8/5pk1/6p1/7p/4P2P/r4PP1/6K1/1R6 w - - 0 1', me: 'b', verdict: 'draw', src: 'sf', goal: { type: 'holdsf', moves: 15, floor: -120 } },
      { fen: '3r4/5pk1/6p1/7p/4P2P/5PP1/6K1/R7 w - - 0 1', me: 'b', verdict: 'draw', src: 'sf', goal: { type: 'holdsf', moves: 15, floor: -120 } },
      { fen: '5r2/6k1/5pp1/7p/4P2P/5PP1/5K2/2R5 w - - 0 1', me: 'b', verdict: 'draw', src: 'sf', goal: { type: 'holdsf', moves: 15, floor: -120 } },
      { fen: '2r5/5pk1/6p1/7p/4P2P/5PP1/R5K1/8 w - - 0 1', me: 'b', verdict: 'draw', src: 'sf', goal: { type: 'holdsf', moves: 15, floor: -120 } },
    ],
  },
  {
    id: 'trade', level: 'practical', name: 'When to trade into a pawn ending: count first',
    hint: 'count the pawn’s square and the opposition before you trade, and when it is close, keep the rooks.',
    idea: [
      'Before you trade rooks into a pawn ending, count it to the end: a pawn ending leaves no second chances.',
      'First count the pawns: can his king catch your pawn, or can yours catch his? Count the steps each king needs.',
      'Then count the kings: who has the opposition, and who reaches the key squares first?',
      'Count the other choice too, keeping the rooks: what do you really have there?',
      'If you cannot count it to the end, keep the rooks.',
    ],
    task: 'The rooks can be traded here. Count first, then find the move that keeps the win.',
    demos: [
      { fen: '8/8/8/3P4/2kr2p1/3R4/4K3/8 w - - 0 1', me: 'w', verdict: 'win', moves: 'd3d4 c4d4 d5d6 d4c3 d6d7 c3b4 d7d8q b4c4 d8h4',
        notes: ['Rxd4+: the trade. It is the only move that keeps the win.', 'He has to take back.', 'd6: the pawn runs, and his king is too far to catch it.', '', 'd7: one step from the queen.', '', 'd8=Q: a new queen, and his pawn is still far from queening.', '', 'Qh4: the queen picks up his pawn.'] },
      { fen: '8/8/7k/7r/7R/6PK/8/8 w - - 0 1', me: 'w', verdict: 'win', moves: 'h3g4 h5h4 g4h4 h6g6 h4g4 g6f6 g4h5 f6g7',
        notes: ['Kg4: do not trade at once. Trading on h5 here is only a draw.', 'He trades rooks.', 'Kxh4: now the pawn ending is won: you counted it, and the move order made the difference.', '', '', '', 'Kh5: your king reaches the key square in front of the pawn.', ''] },
    ],
    practice: [
      { fen: '8/8/8/3P4/2kr2p1/3R4/4K3/8 w - - 0 1', me: 'w', verdict: 'win' },
      { fen: '8/8/8/5p2/8/6kr/2P4R/6K1 w - - 0 1', me: 'w', verdict: 'win' },
      { fen: '8/8/7k/7r/7R/6PK/8/8 w - - 0 1', me: 'w', verdict: 'win' },
      { fen: '8/4k3/3r4/2KR2P1/3p4/8/8/8 b - - 0 1', me: 'b', verdict: 'win' },
      { fen: '8/p7/8/P7/6kr/4P2R/6K1/8 w - - 0 1', me: 'w', verdict: 'win' },
    ],
  },
  {
    id: CARDS_LESSON, level: 'practical', name: 'Rook-ending mistakes: find the move',
    hint: 'look at his king and his passed pawn first, then at the best square for your rook.',
    idea: [
      'These are real moments from rook endings, where one move changed the result.',
      'Each card shows the position before the move. Find the move that keeps the result.',
      'Every card is checked by the tablebase, or by Stockfish at depth twenty-four or more.',
      'Look for the same things every time: his checks, his passed pawn, where his king wants to go, and the best square for your rook.',
    ],
    demos: [
      { fen: '8/8/5k2/2r2pRK/7P/6P1/8/8 w - - 3 49', me: 'w', verdict: 'win', moves: 'g3g4 c5a5 g5g6 f6e5 g4g5 a5a8',
        notes: ['g4 is the move that keeps the win. The tablebase has checked every other move.', 'His rook looks for checks.', 'Rg6+: a check along the sixth rank.', '', 'g5: the pawn goes on, and your king stands next to it.', ''] },
    ],
    practice: CARDS.map(c => ({ ...c, card: true })),
  },
];
