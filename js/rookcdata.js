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
// why the move of a card is right, one sentence a move that keeps the result: keyed by the card's position (checked on the board with the engine)
export const CARD_WHY = {
  '8/8/5k2/2r2pRK/7P/6P1/8/8 w - - 3 49': { g3g4: 'g4 hits his f5 pawn: if it takes on g4, your rook takes his rook.' },
  '8/8/6p1/6P1/2R5/8/1rp2k2/2K5 b - - 1 60': { b2b5: 'Your rook goes after g5, his only pawn, and he cannot keep it.', b2b1: 'Rb1+, and after Kxc2 only Rb5 wins: it hits his g5 pawn.' },
  '8/5k2/5pR1/5P2/4K1pp/7r/8/8 w - - 7 66': { g6g4: 'Your rook takes one of his two passed pawns, and one alone will not beat you.' },
  '8/8/1p6/p3Rkp1/4r1p1/2P1p1P1/PP2R2P/5K2 b - - 0 35': { e4e5: 'Take with the rook: your king can then walk to e4 and d3 and help your e3 pawn.' },
  '7r/8/pp1k4/5p2/1P1P3p/P3PPP1/2R1K3/8 b - - 0 33': { h4g3: 'hxg3 leaves you a passed g-pawn and opens the h-file for your rook.' },
};

export const LESSONS = [
  {
    id: 'cut', level: 'essential', name: 'Cutting off the king',
    hint: 'put your rook on the line next to his king, between it and the pawn, then push the pawn and bring your king.',
    rule: 'Cut his king off, push, then bring your king.',
    take: 'In your games: cut his king off from your pawn with your rook, then bring your own king.',
    idea: [
      'A rook can wall the enemy king off along a file or a rank, and the king cannot cross the line.',
      'Put your rook on the file or rank beside his king: far from him, or protected by your own king, so he cannot take it.',
      'With his king cut off from the pawn, you push the pawn and bring your own king up, and his rook has to watch alone.',
      'Before every move ask where his king wants to go, and put your rook in its way.',
    ],
    demos: [
      { fen: '8/5R2/3r4/k7/3P4/4K3/8/8 w - - 0 1', me: 'w', verdict: 'win', moves: 'f7b7 d6d8 b7b2 d8e8 e3d3 e8d8 b2b1 d8d7 d3c4 d7c7',
        notes: ['Rb7: the rook stands one file from his king and cuts it off from the pawn.', '', 'Rb2: the cut stays, and the rook is safe far from his king.', 'His rook checks, but the cut holds.', 'Kd3: your king steps out of the check and stays beside the pawn.', '', '', '', 'Kc4: your king walks up next to the pawn, and his king is still cut off on the a-file.', ''],
        marks: ['b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'b8'] },
      { fen: '1R6/8/8/2P5/K7/2k5/7r/8 w - - 0 1', me: 'w', verdict: 'win', moves: 'b8b4 h2h8 b4f4 h8a8 a4b5 a8b8',
        notes: ['Rb4: the rook cuts his king off along the fourth rank, and your king protects it.', '', 'Rf4: the wall stays on the fourth rank, far from his king.', 'His rook checks along the a-file.', 'Kb5: your king steps out of the check and stands next to the pawn.', ''],
        marks: ['a4', 'b4', 'c4', 'd4', 'e4', 'f4', 'g4', 'h4'] },
    ],
    practice: [
      { fen: '8/5R2/3r4/k7/3P4/4K3/8/8 w - - 0 1', me: 'w', verdict: 'win' },
      { fen: '7R/8/5K2/1k1P4/4r3/8/8/8 w - - 0 1', me: 'w', verdict: 'win' },
      { fen: '8/2k5/8/4r3/4P3/5K2/8/7R w - - 0 1', me: 'w', verdict: 'win' },
      { fen: '2k5/8/8/5P2/r7/5K2/5R2/8 w - - 0 1', me: 'w', verdict: 'win' },
    ],
  },
  {
    id: 'lucena', level: 'essential', name: 'The Lucena position: build the bridge',
    hint: 'check his king one file further away, put your rook on the fourth rank, walk your king out, then block a check with the rook.',
    rule: 'Rook to the fourth rank, then build the bridge.',
    take: 'In your games: king stuck in front of your pawn on the seventh rank? Cut his king off, then build the bridge.',
    idea: [
      'In the Lucena position your pawn is on the seventh rank, your king stands in front of it, and his king is cut off by at least one file.',
      'The way to win is called building a bridge.',
      'First check his king away with your rook, so that it stays cut off.',
      'Then put your rook on the fourth rank, and walk your king out of the pawn’s way, while his checks send it down the board.',
      'When your king stands right next to the rook’s rank, block the next check with the rook: your king protects it, and the pawn promotes.',
    ],
    demos: [
      { fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1', me: 'w', verdict: 'win', moves: 'c1d1 d8e7 d1d4 e7e6 b8c7 a2c2 c7b6 c2b2 b6c6 b2c2 c6b5 c2b2 d4b4',
        notes: ['Rd1+: a check, driving his king one more file away.', '', 'Rd4: the bridge. The rook stands on the fourth rank.', '', 'Kc7: your king leaves the pawn’s way.', 'His rook checks.', 'Kb6: down, towards the bridge.', 'Another check.', 'Kc6: do not block yet: on b4 the rook would hang.', '', 'Kb5: now your king stands next to the fourth rank.', '', 'Rb4: block the check. The king protects the rook, and the pawn is free.'],
        marks: ['d4'] },
      { fen: '1K6/1P6/4k3/8/3R4/8/r7/8 w - - 0 1', me: 'w', verdict: 'win', moves: 'b8c7 a2c2 c7b6 c2b2 b6c6 b2c2 c6b5 c2b2 d4b4',
        notes: ['Kc7: the king steps out of the pawn’s way, and the rook already stands on the fourth rank.', 'His rook checks.', 'Kb6: down the board.', '', 'Kc6: the king keeps walking towards the rook’s rank.', '', 'Kb5: next to the rook’s rank.', '', 'Rb4: the bridge is built.'],
        marks: ['d4'] },
    ],
    practice: [
      { fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1', me: 'w', verdict: 'win' },
      { fen: '1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1', me: 'w', verdict: 'win' },
      { fen: '4K3/4P1k1/8/8/8/8/r7/5R2 w - - 0 1', me: 'w', verdict: 'win' },
      { fen: '2K5/2P5/4k3/8/3R4/8/r7/8 b - - 0 1', me: 'w', verdict: 'win' },
      { fen: '2K5/2P2k2/8/8/8/8/r7/4R3 w - - 0 1', me: 'w', verdict: 'win' },
    ],
  },
  {
    id: 'philidor', level: 'essential', name: 'The Philidor position: the third-rank defence',
    hint: 'keep your rook on your third rank until the pawn steps onto it, then go all the way back and check from behind.',
    rule: 'Hold your third rank, then check him from behind.',
    take: 'In your games: with your king in front of his pawn, keep your rook on your third rank until the pawn steps onto it.',
    follow: 'philidor',      // the hint holds when followed literally from every practice position (tools/rookc_build.py, tests/rookc.test.mjs)
    idea: [
      'You defend with a rook against a rook and a pawn, and your king stays in front of the pawn as long as it can.',
      'Keep your rook on your own third rank, the sixth rank from his side. From there it stops his king from stepping forward.',
      'The moment the pawn steps onto that rank, move your rook all the way back and check from behind.',
      'His king cannot hide from checks that come from far away, so he cannot make progress, and the game is a draw.',
    ],
    demos: [
      { fen: '4k3/8/r7/3KP3/8/8/7R/8 w - - 0 1', me: 'b', verdict: 'draw', moves: 'h2h7 a6b6 e5e6 b6b1 h7h8 e8e7 h8h7 e7d8 d5d6 b1d1',
        notes: ['His rook comes to the seventh rank, and you wait.', 'Rb6: your rook stays on your third rank.', 'e6: the pawn steps onto the sixth rank.', 'Rb1: now your rook goes all the way back.', 'Rh8+: his rook checks.', 'Ke7: your king steps out of the check.', 'Rh7+: another check.', 'Kd8: your king steps back.', 'Kd6: his king comes forward.', 'Rd1+: now you check from behind.'] },
      { fen: '4k3/7R/4PK2/8/8/8/8/r7 b - - 0 1', me: 'b', verdict: 'draw', moves: 'a1f1 f6e5 f1e1 e5f6 e1f1 f6e5 f1e1',
        notes: ['Rf1+: the pawn is on the sixth rank, so you check from behind.', 'His king steps aside.', 'Re1+: and another check.', 'His king goes back.', 'Rf1+: again.', '', 'The checks never end: his king has nowhere to hide.'] },
    ],
    practice: [
      { fen: '4k3/7R/4PK2/8/8/8/8/r7 b - - 0 1', me: 'b', verdict: 'draw' },
      { fen: '4k3/8/r3P3/4K3/8/8/7R/8 b - - 0 1', me: 'b', verdict: 'draw' },
      { fen: '8/1r6/8/8/4pk2/7R/8/5K2 w - - 0 1', me: 'w', verdict: 'draw' },
      { fen: '8/1r3k2/8/5PK1/8/8/3R4/8 b - - 0 1', me: 'b', verdict: 'draw' },
      { fen: '3k4/R7/3PK3/8/8/8/8/7r b - - 0 1', me: 'b', verdict: 'draw' },
    ],
  },
  {
    id: 'longside', level: 'key', name: 'Side checks: king on the short side, rook on the long side',
    hint: 'keep your king on the short side and your rook far away on the long side, then check along the ranks.',
    rule: 'King on the short side, rook far away.',
    take: 'In your games: when you defend with checks, put your king on the short side and your rook far away.',
    idea: [
      'When his pawn and king are far advanced, you cannot stop them, so you defend with checks.',
      'Put your king on the short side of the pawn, the side with fewer files.',
      'Keep your rook on the long side, far from the pawn: for a c-pawn that is the g-file or the h-file.',
      'From there your rook checks along the ranks, and his king has no shelter from the checks.',
      'If your rook is too close to the pawn, his king hides next to the pawn, the checks run out, and the position is lost.',
    ],
    demos: [
      { title: 'Rook on the long side: a draw', fen: 'k7/3K4/2P5/7r/8/8/8/6R1 b - - 0 1', me: 'b', verdict: 'draw', moves: 'h5h7 d7d6 a8a7 g1e1 a7b6 e1b1 b6a7 c6c7 h7h6 d6d7',
        notes: ['Rh7+: a check along the seventh rank, from the long side, far from the pawn.', 'His king steps back.', 'Ka7: your king stays on the short side of the pawn.', '', 'Kb6: your king attacks the pawn.', 'Rb1+: he checks along the b-file, and your king goes back.', '', 'c7: the pawn steps onto the seventh rank.', 'Rh6+: your rook checks along the sixth rank, from far away.', 'His king steps up.'] },
      { title: 'Rook too close: lost', fen: 'k7/3K4/2P5/8/5r2/8/8/6R1 b - - 0 1', me: 'b', verdict: 'loss', moves: 'f4f7 d7c8 a8a7 g1c1 f7f8 c8d7 f8f7 d7e8 f7c7 e8d8',
        notes: ['Rf7+: the same check, but the rook is only three files from the pawn.', 'His king steps up out of the checks.', '', 'Rc1: his rook goes behind the pawn.', '', '', '', '', '', 'His king comes next to your rook and you run out of safe squares: the position is lost.'] },
    ],
    practice: [
      { fen: 'k7/8/2PK4/7r/8/8/8/6R1 b - - 0 1', me: 'b', verdict: 'draw' },
      { fen: 'k7/3K4/2P5/7r/8/8/8/6R1 b - - 0 1', me: 'b', verdict: 'draw' },
      { fen: '8/k7/2P1K3/7r/8/8/8/6R1 b - - 0 1', me: 'b', verdict: 'draw' },
    ],
  },
  {
    id: 'vancura', level: 'key', name: 'The Vancura position: rook against the a-pawn',
    hint: 'hit the pawn from the side, keep your king on g7 or h7, check when his king comes, and go behind the pawn when it reaches the seventh rank.',
    rule: 'Rook works from the side, king on g7 or h7.',
    take: 'In your games: if his rook is in front of his a-pawn or h-pawn, attack that pawn from the side.',
    idea: [
      'A pawn on the edge of the board is the hardest pawn to win with, because the edge takes away its king’s shelter.',
      'In the Vancura position his pawn is on the sixth rank and his rook stands in front of it, on the back rank.',
      'Your rook attacks the pawn from the side, along the sixth rank, and your king waits on g7 or h7, far from the pawn.',
      'When his king comes to protect the pawn, check it from the side, then come back to the sixth rank.',
      'When the pawn steps onto the seventh rank, put your rook behind it, and keep checking from there.',
    ],
    demos: [
      { title: 'Checks from the side', fen: 'R7/6k1/P4r2/8/4K3/8/8/8 w - - 0 1', me: 'b', verdict: 'draw', moves: 'e4d4 g7h7 d4c5 f6f5 c5b6 f5f6 b6b7 f6f7 b7b6 f7f6 b6b5 f6f5',
        notes: ['His king comes closer.', 'Kh7: your king stays far from the pawn.', 'Kc5: his king heads for the pawn.', 'Rf5+: your rook checks from the side.', 'His king steps next to the pawn.', 'Rf6+: back to the sixth rank, with check.', '', 'Rf7+: a check along the seventh rank.', '', 'Rf6+: again.', '', 'Rf5+: the checks never end, so he has no time to free his rook.'] },
      { title: 'The pawn on the seventh rank', fen: 'R7/6k1/P4r2/2K5/8/8/8/8 w - - 0 1', me: 'b', verdict: 'draw', moves: 'a6a7 f6a6 c5b5 a6a2 b5b6 a2b2 b6a5 b2a2',
        notes: ['a7: the pawn steps onto the seventh rank.', 'Ra6: your rook goes behind the pawn.', 'His king attacks your rook.', 'Ra2: your rook stays behind the pawn, out of reach.', '', 'Rb2+: your rook checks along the b-file.', '', 'Ra2+: and again, from behind the pawn.'] },
    ],
    practice: [
      { fen: 'R7/6k1/P4r2/8/4K3/8/8/8 w - - 0 1', me: 'b', verdict: 'draw' },
      { fen: 'R7/6k1/P4r2/4K3/8/8/8/8 b - - 0 1', me: 'b', verdict: 'draw' },
      { fen: 'R7/6k1/P4r2/2K5/8/8/8/8 b - - 0 1', me: 'b', verdict: 'draw' },
      { fen: 'R7/P5k1/5r2/8/4K3/8/8/8 b - - 0 1', me: 'b', verdict: 'draw' },
    ],
  },
  {
    id: 'tarrasch', level: 'key', name: 'Rook behind passed pawns: Tarrasch’s rule',
    hint: 'put your rook behind the passed pawn, yours or his, then push the pawn or attack it.',
    rule: 'Rook behind the passed pawn, yours or his.',
    take: 'In your games: when a passed pawn appears, try first to get your rook behind it.',
    idea: [
      'Tarrasch’s rule: put your rook behind a passed pawn, yours or his.',
      'Behind your own pawn the rook gets more room with every step the pawn takes.',
      'In front of the pawn it gets less and less room, and it can only wait.',
      'Behind his pawn your rook attacks it from behind, and his rook has to stay tied to it.',
      'So when a passed pawn appears, ask first where your rook should stand.',
    ],
    demos: [
      { fen: 'r7/8/8/3K3P/8/8/3R4/2k5 w - - 0 1', me: 'w', verdict: 'win', moves: 'd2h2 a8a5 d5c4 a5a4 c4b3 a4a7 h5h6 a7h7 b3c3',
        notes: ['Rh2: your rook goes behind the pawn.', 'His rook checks along the fifth rank.', 'Kc4: your king steps out of the check.', 'His rook checks again.', 'Kb3: your king steps out of the check again.', 'His rook goes to the seventh rank.', 'h6: the pawn goes forward, and the rook behind it still protects it all the way.', 'Rh7: his rook attacks the pawn, and your rook behind it protects it.', ''] },
      { fen: '8/8/8/r7/P2K4/8/5k2/R7 w - - 0 1', me: 'w', verdict: 'win', moves: 'd4c3 a5c5 c3b4 c5c8 a4a5',
        notes: ['Kc3: your king comes closer to the pawn. Your rook is behind it, and his rook is in front of it.', 'His rook checks.', 'Kb4: your king protects the pawn and attacks his rook.', '', 'a5: the pawn walks up, and the rook behind it stays safe.'] },
    ],
    practice: [
      { fen: 'r7/8/8/3K3P/8/8/3R4/2k5 w - - 0 1', me: 'w', verdict: 'win' },
      { fen: '8/r7/8/8/P2K4/8/5k2/6R1 w - - 0 1', me: 'w', verdict: 'win' },
      { fen: '8/7P/8/P7/k7/4R3/1K6/7r w - - 0 1', me: 'w', verdict: 'win' },
      { fen: '6k1/8/8/P3p3/4K3/1R6/8/7r w - - 0 1', me: 'w', verdict: 'win' },
    ],
  },
  {
    id: 'active', level: 'key', name: 'An active rook beats material: the seventh rank', bar: 'The active rook',
    hint: 'put your rook on the seventh rank, with check if you can, before you think about pawns.',
    rule: 'Rook to the seventh rank, with check if possible.',
    take: 'In your games: before your rook sits down to guard a pawn, look for an active square.',
    idea: [
      'In a rook ending, activity matters more than material: an active rook can be worth a whole pawn.',
      'The best square is the seventh rank: from there your rook attacks his pawns from the side and keeps his king back.',
      'A passive rook that only guards a pawn gives all of that away.',
      'So when you can guard a pawn with a passive rook, or put your rook on the seventh rank, look at the seventh rank first.',
      'The same goes when you are a pawn down: active play is your best defence.',
    ],
    demos: [
      { fen: '8/5k1p/2r3p1/8/7R/8/1K3P2/8 w - - 0 1', me: 'w', verdict: 'draw', moves: 'h4h7 f7f6 b2b3 c6c5 h7h8 g6g5',
        notes: ['Rxh7+: your rook takes a pawn with check. You were a pawn down, and now the pawns are level.', 'His king has to step aside.', '', '', 'Rh8: your rook stays active, and the draw holds.', ''] },
      { fen: '7r/7k/6pp/8/8/8/PRK5/8 w - - 0 1', me: 'w', verdict: 'win', moves: 'b2b7 h7g8 a2a3 h8h7 b7h7 g8h7 a3a4 g6g5 a4a5 g5g4 c2d1 h7g6',
        notes: ['Rb7+: your rook goes to the seventh rank with check.', 'His king steps back.', 'a3: your a-pawn starts to run.', 'Rh7: he offers a trade of rooks.', 'Rxh7: you take: the pawn ending is won, thanks to your far-away a-pawn.', '', 'a4: the pawn runs on.', '', '', '', 'Kd1: first your king steps back to stop his pawns. a6 at once is only a draw.', ''] },
    ],
    practice: [
      { fen: '7r/7k/6pp/8/8/8/PRK5/8 w - - 0 1', me: 'w', verdict: 'win' },
      { fen: '3r4/7k/6pp/8/4P3/2R5/7K/8 w - - 0 1', me: 'w', verdict: 'draw' },
      { fen: '1r4k1/8/pp6/8/8/3R4/3P4/6K1 w - - 0 1', me: 'w', verdict: 'draw' },
    ],
  },
  {
    id: 'fourthree', level: 'practical', name: 'Rook and four against rook and three: how to hold', bar: 'Four pawns against three',
    hint: 'set up f7, g6 and h5, then leave your pawns alone, keep your rook active and do not trade rooks.',
    rule: 'Active rook, king by your pawns, no rook trade.',
    take: 'In your games: a pawn down with all pawns on one side? Do not trade rooks, and keep yours active.',
    idea: [
      'Rook and four pawns against rook and three, all on the same side, is usually a draw, and you hold it with activity.',
      'Keep your rook active: on his second rank (your seventh), checking from the side or from behind, never tied to a pawn.',
      'Put your pawns on f7, g6 and h5, then leave them alone and keep your king close to them.',
      'When he offers a trade of a pair of pawns, take it: with fewer pawns left, his extra pawn counts for less.',
      'Do not trade rooks: with fewer pieces his extra pawn counts for more.',
    ],
    demos: [
      { fen: '3r4/5pk1/6p1/7p/4P2P/5PP1/6K1/R7 w - - 0 1', me: 'b', verdict: 'draw', src: 'sf', moves: 'a1a3 d8d2 g2h3 d2e2 g3g4 h5g4 h3g4 e2g2 g4h3 g2g1',
        notes: ['Your pawns already stand on f7, g6 and h5. His rook goes to the third rank.', 'Rd2+: your rook jumps to his second rank with check. It is active.', 'His king steps forward.', 'Re2: your rook attacks the pawn on e4.', 'g4: he tries to break through.', 'hxg4+: take the pair of pawns: fewer pawns, fewer chances for him.', 'He takes back with his king.', 'Rg2+: your rook checks along the g-file.', 'His king steps back.', 'Rg1: the rook stays active, and the game is a draw.'] },
    ],
    practice: [
      { fen: '8/5pk1/6p1/7p/4P2P/r4PP1/6K1/1R6 w - - 0 1', me: 'b', verdict: 'draw', src: 'sf', goal: { type: 'holdsf', moves: 15, floor: -120 } },
      { fen: '3r4/5pk1/6p1/7p/4P2P/5PP1/6K1/R7 w - - 0 1', me: 'b', verdict: 'draw', src: 'sf', goal: { type: 'holdsf', moves: 15, floor: -120 } },
      { fen: '5r2/6k1/5pp1/7p/4P2P/5PP1/5K2/2R5 w - - 0 1', me: 'b', verdict: 'draw', src: 'sf', goal: { type: 'holdsf', moves: 15, floor: -120 } },
      { fen: '2r5/5pk1/6p1/7p/4P2P/5PP1/R5K1/8 w - - 0 1', me: 'b', verdict: 'draw', src: 'sf', goal: { type: 'holdsf', moves: 15, floor: -120 } },
    ],
  },
  {
    id: 'trade', level: 'practical', name: 'When to trade into a pawn ending: count first', bar: 'Trade the rooks?',
    hint: 'count the pawn’s square and the opposition before you trade, and when it is close, keep the rooks.',
    rule: 'Count the pawn ending before you trade rooks.',
    take: 'In your games: before you trade rooks, count the pawn ending to the end; if you cannot, keep them.',
    idea: [
      'Before you trade rooks into a pawn ending, count it to the end: a pawn ending leaves no second chances.',
      'First count the pawns: can his king catch your pawn, or can yours catch his? Count the steps each king needs.',
      'Then count the kings: who has the opposition, and who reaches the key squares first?',
      'Opposition: the kings stand with one square between them, and whoever must move gives way. Key squares: while your pawn is in its own half, the three squares two ranks ahead of it (for e2: d4, e4 and f4). If your king gets to one, the pawn will queen. This does not work for an a- or h-pawn.',
      'Count the other choice too, keeping the rooks: what do you really have there?',
      'If you cannot count it to the end, keep the rooks.',
    ],
    task: 'Count before you trade rooks: keep the win.',
    demos: [
      { fen: '8/8/8/3P4/2kr2p1/3R4/4K3/8 w - - 0 1', me: 'w', verdict: 'win', moves: 'd3d4 c4d4 d5d6 d4c3 d6d7 c3b4 d7d8q b4c4 d8h4',
        notes: ['Rxd4+: the trade. It is the only move that keeps the win.', 'He takes back.', 'd6: the pawn runs, and his king is too far to catch it.', '', 'd7: one step from the queen.', '', 'd8=Q: a new queen, and his pawn is still three moves from queening.', '', 'Qh4: the queen attacks his pawn.'] },
      { fen: '8/8/7k/7r/7R/6PK/8/8 w - - 0 1', me: 'w', verdict: 'win', moves: 'h3g4 h5h4 g4h4 h6g6 h4g4 g6f6 g4h5 f6g7',
        notes: ['Kg4: do not trade at once. Trading on h5 here is only a draw.', 'He trades rooks.', 'Kxh4: now the pawn ending is won: you counted it, and the move order made the difference.', '', 'Kg4: your king takes the opposition. It is the only move that still wins.', '', 'Kh5: your king reaches a key square two ranks ahead of the pawn.', ''] },
    ],
    practice: [
      { fen: '8/8/8/5p2/8/6kr/2P4R/6K1 w - - 0 1', me: 'w', verdict: 'win' },
      { fen: '8/8/7k/7r/7R/6PK/8/8 w - - 0 1', me: 'w', verdict: 'win' },
      { fen: '8/8/8/8/2P5/6rk/6R1/6K1 w - - 0 1', me: 'w', verdict: 'win' },
      { fen: '8/p7/8/P7/6kr/4P2R/6K1/8 w - - 0 1', me: 'w', verdict: 'win' },
    ],
  },
  {
    id: CARDS_LESSON, level: 'practical', name: 'Rook-ending mistakes: find the move',
    hint: 'look at his king and his passed pawn first, then at the best square for your rook.',
    take: 'In your games: before a move in a rook ending, look at his checks and his passed pawn.',
    idea: [
      'These are real moments from rook endings, where one move changed the result.',
      'Each card says if you are winning or holding a draw. Find the move that keeps it.',
      'Every card is checked by the tablebase, or by Stockfish at depth twenty-four or more.',
      'Look for the same things every time: his checks, his passed pawn, where his king wants to go, and the best square for your rook.',
    ],
    demos: [
      { fen: '8/5k1p/2r3p1/8/7R/8/1K3P2/8 w - - 0 1', me: 'w', verdict: 'draw', moves: 'h4h7 f7f6 b2b3 c6c5 h7h8 g6g5',
        notes: ['Rxh7+: your rook takes a pawn with check. You were a pawn down, and now the pawns are level.', 'His king has to step aside.', '', '', 'Rh8: your rook stays active, and the draw holds.', ''] },
    ],
    practice: CARDS.map(c => ({ ...c, card: true })),
  },
];
