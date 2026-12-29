// The spec's example positions for each family of causes (docs/specs/2026-12-29-why-a-move-is-bad.md, section 4), with their engine lines: ones that
// must speak and ones that must stay silent. From the games in data/ unless marked. [position, move, best line before, best line after] (white's view).
export const CAUSES = {
  already1: ['rn2kb1r/pp3pp1/2p1pnb1/3q2Bp/3P3P/6N1/PPPQBPP1/2KR2NR b kq - 1 10', 'f8e7', ['c', -384, 'd5a2 d2c3 f6d5 c3b3 a2b3 c2b3 f8d6 e2d3'], ['c', 87, 'c2c4 d5d7 g1h3 b8a6 h3f4 g6h7 a2a3 e8c8']],
  already2: ['3r1rk1/p1p1qppp/4p3/4N3/3p1Q2/1P6/1K4PP/3R1R2 b - - 0 19', 'c7c5', ['c', 30, 'e7d6 d1c1 c7c5 e5d3 d6b6 d3c5 d8d5 c5a4'], ['c', 279, 'e5c6 e7b7 c6d8 f8d8 f4f3 b7c7 d1c1 d8d5']],
  alreadyNot: ['4r1k1/ppp1Rppp/2n5/3q4/3P1B2/P1PQ1P2/6PP/1R4K1 b - - 0 18', 'e8e7', ['c', 169, 'c6e7 f4c7 e7f5 d3b5 d5e6 h2h3 h7h6'], ['c', 281, 'b1b7 f7f6 b7c7 e7c7 f4c7 g8f7 h2h4 h7h6']],
  pinned1: ['r2q1rk1/pp3pp1/2n2bbp/4p3/2B3QP/2NP2N1/PPP2PP1/R3K2R b KQ - 1 12', 'c6d4', ['c', -25, 'g8h8 e1c1 a8c8 c4e6 f7e6 g4g6 c6d4'], ['c', 305, 'g4g6 b7b5 c3b5 d4b5 g3e4 g8h8 c4f7 b5d4']],
  pinned2: ['2krb2r/1p3p1p/p1n1p1p1/8/8/B1R5/P1P1BPPP/1R4K1 b - - 3 18', 'c8b8', ['c', 32, 'd8d4 a3c5 d4a4 e2c4 h7h5 c5b6 e8d7 h2h3'], ['c', 328, 'e2a6 c6a5 a3b4 a5c6 b4c5 d8d7 c3b3 c6d8']],
  pinnedNot: ['r2k2nr/1bq1bQ1p/p1pp1n2/1p2p1B1/1P1PPP2/N1PB4/P5PP/R4RK1 b - - 2 15', 'd8d7', ['c', 50, 'f6e8 d4e5 e7g5 f4g5 c7f7 f1f7 g8e7 a3c2'], ['c', 479, 'f4e5 d6e5 f1f6 g8f6 g5f6 c7d6 f6e5 d6e6']],
  chase1: ['r2qr1k1/pp3pbp/2n1p1p1/8/2BP2b1/BQP2N2/P4PPP/R3R1K1 w - - 0 14', 'd4d5', ['c', 16, 'f3e5 c6a5 b3a4 a5c4 e5c4 d8g5 a3c1 g5d5'], ['c', -280, 'c6a5 b3b4 a5c4 b4c4 g4f3 g2f3 d8g5 g1f1']],
  tradeEqual: ['r1b2rk1/p4ppp/2pPp3/q7/1bP2P2/2NB4/PP1Q2PP/R3K2R b KQ - 0 13', 'b4c3', ['c', -87, 'f8d8 a2a3 b4d6 e1g1 a5c7 d2e3 a7a5 c4c5'], ['c', 102, 'd2c3 a5c3 b2c3 c8a6 e1c1 c6c5 h1e1 f8d8']],
  chaseBlock: ['rnbqkb1r/ppp1pppp/5n2/3P4/8/8/PPPP1PPP/RNBQKBNR w KQkq - 1 3', 'f1b5', ['c', 60, 'd2d4 f6d5 g1f3 g7g6 c2c4 d5b6'], ['c', -20, 'c7c6 d5c6 b8c6 g1f3 e7e5 e1g1']], // (made up: a check he blocks with a gain of time)
  trade1: ['2rq1rk1/1b2bppp/2p1p3/p2n4/2BP4/P1N1B2P/1PPQ1PP1/3R1RK1 w - - 1 18', 'c3d5', ['c', 259, 'c3a4 c8a8 a4c5 b7c8 b2b3 h7h6 f1e1 e7d6'], ['c', 150, 'c6d5 c4d3 d8b6 b2b4 a5b4 d1b1 e6e5 d4e5']],
  trade2: ['r7/5pb1/3kb1p1/2pp1P1p/3P2nN/1PN3P1/P2R4/1K3R2 b - - 0 30', 'g6f5', ['c', 56, 'g4e3 f5e6 e3f1 d2f2 c5d4 c3b5 d6c5 b5c7'], ['c', 372, 'h4f5 e6f5 f1f5 d6c6 f5h5 g4f6 h5f5 f6e4']],
  tradeNot: ['r2q1r1k/2p3pp/1p1p1n2/p5B1/2B1b1P1/7P/PPPQ4/2KR1R2 w - - 2 21', 'f1f6', ['c', 76, 'f1f4 d6d5 g5f6 g7f6 d2c3 d8e7 c4d5 e4d5'], ['c', -104, 'g7f6 g5h6 f8e8 d2c3 e8e5 h6f4 d8e7 f4e5']],
  guard1: ['r1b1k2r/1p3pp1/p2ppb1p/q3n3/2B4P/2NQ1N2/PPP2PP1/2KR3R w kq - 0 13', 'd3d6', ['c', -186, 'f3e5 f6e5 c4b3 c8d7 g2g3 e8g8 f2f4 e5c3'], ['c', -605, 'e5c4 d6f4 a5b4 d1d3 e8g8 c3e4 b4b2 c1d1']],
  guard2: ['2kr1br1/ppp2p2/2n1p3/3q2Np/5B1P/3P4/PPP1QPP1/R4RK1 b - - 0 13', 'f7f6', ['c', -58, 'e6e5 f4g3 f7f6 g5f3 f8c5 g1h1 c6e7 g3h2'], ['c', 300, 'e2e6 d8d7 e6f6 f8e7 f6c3 c6d4 f1e1 e7g5']],
  guardNot: ['6r1/rp2Rppk/1p6/8/P2B1PP1/1b2R2P/8/6K1 b - - 1 36', 'b3a4', ['c', 25, 'b3c4 e3e5 a7a5 d4b6 a5e5 e7e5 g8c8 e5e7'], ['c', 244, 'e7f7 a4c6 e3e7 a7a3 f7g7 g8g7 e7g7 h7h6']],
  square1: ['r3kb1r/pp2pppp/2p3b1/4B3/3P2P1/1B5q/P1P1QP2/R4RK1 w kq - 0 16', 'f2f4', ['c', 0, 'd4d5 h7h5 d5c6 b7c6 b3a4 a8c8 f1b1 f7f6'], ['c', -206, 'h3g3 e2g2 g3g2 g1g2 f7f6 f4f5 g6f7 e5g3']],
  square2: ['1r3rk1/4ppbp/2pp2p1/1q6/pP2P3/2PQ3R/P4PPP/1N3RK1 w - - 1 20', 'd3g3', ['c', -57, 'b1a3 b5d3 h3d3 d6d5 e4d5 c6d5 d3d5 g7c3'], ['c', -193, 'b5c4 g3h4 h7h5 a2a3 g7f6 h4g3 c4e4 h3h5']],
  squareNot: ['r1b2rk1/1p1nppbp/6p1/1N1Pq3/p3P3/B1P5/P2Q1PPP/R3KB1R w KQ - 2 16', 'd2d4', ['c', 331, 'f1d3 e5f6 f2f4 g7h6 e1g1 d7e5 g1h1 e5d3'], ['c', 148, 'e5f4 d4e3 f4e3 f2e3 g7f6 f1e2 b7b6 a1b1']],
  opened1: ['2rq4/1p1r3k/p5p1/4Q2p/2P5/2Nb1R2/PP4PP/3R2K1 b - - 4 27', 'd3c4', ['c', 8, 'c8c4 e5e6 c4c7 e6e5 d3c4 d1d7 c7d7 h2h3'], ['c', 108, 'd1d7 d8d7 c3e4 d7d1 g1f2 c4a2 b2b3 a2b3']],
  openedTakes: ['r3r1k1/1pp2pp1/2Pb1n1p/p7/N1P3q1/P4NPb/1P2BP2/R1BQ1RK1 w - - 1 16', 'f3h2', ['c', 151, 'f3d4 e8e2 d4e2 b7b5 c4b5 h3f1 d1f1 g4a4'], ['c', -141, 'g4e2 d1e2 e8e2 c6b7 a8b8 c4c5 d6g3 f2g3']],
  // (his answer comes after the better move as well, so the move did not give it to him)
  openedAnyway: ['r2r2k1/pp3n1p/6p1/3P1bb1/2BP1Q2/8/P2B1PPP/5RK1 w - - 5 21', 'f4c7', ['c', 100, 'f4f3 g5d2 d5d6 d8f8 f1d1 d2g5 d1e1 a8c8'], ['c', -65, 'g5d2 c7b7 f7d6 b7a6 d6c4 a6c4 a8c8 c4b3']],
  squareAnyway: ['1r3rk1/4ppbp/2pp2p1/1q6/pP2P3/2PQ3R/P4PPP/1N3RK1 w - - 1 20', 'd3g3', ['c', -57, 'b1a3 b5c4 h3d3 d6d5'], ['c', -193, 'b5c4 g3h4 h7h5 a2a3 g7f6 h4g3 c4e4 h3h5']], // (made up: square2, with the same Qc4 in the better line)
  guardAnyway: ['r1b1k2r/1p3pp1/p2ppb1p/q3n3/2B4P/2NQ1N2/PPP2PP1/2KR3R w kq - 0 13', 'd3d6', ['c', -186, 'f3d4 e5c4 g2g3 e8g8'], ['c', -605, 'e5c4 d6f4 a5b4 d1d3 e8g8 c3e4 b4b2 c1d1']], // (made up: guard1, the bishop falling in the better line too)
  attackedBefore: ['r2qkb1r/ppp1pppp/8/8/3n4/2N2P2/PPn1N1PP/1RBQ1RK1 b kq - 1 11', 'd4e2', ['c', -260, 'd8d7 c1f4 e8c8 b1c1 e7e5 f4e5 f8c5 e2d4'], ['c', -24, 'd1e2 c2d4 e2e4 g7g6 c1g5 f8g7 f1e1 f7f6']],
  lostPawn: ['1qr3k1/1Q3pp1/P3p2p/1n1pP3/3P4/1pP4P/5PP1/R4NK1 w - - 1 32', 'b7b8', ['c', 539, 'f1d2 b5c3 d2b3 b8a8 a1a5 c8b8 b7a8 b8a8'], ['c', -26, 'c8b8 a1b1 b5c3 b1b2 b8b4 a6a7 b4a4 f1g3']],
  openedNot: ['rn1r2k1/pp3pp1/1q3n1p/8/1PP2Bb1/5N2/P1Q1BPPP/2R2RK1 w - - 8 20', 'f3e5', ['c', 397, 'b4b5 b6c5 f4e3 c5h5 h2h3 g4h3 g2h3 h5h3'], ['c', 63, 'g4e2 c2e2 b6b4 e2f3 b8d7 c1b1 b4a5 e5d7']],
  // a line of your own shut by your move (the square it looked at, the man it guarded), a skewer, a win that was quiet
  block1: ['rnb1k2r/ppb3pp/1qp5/2Nnpp2/8/3P1NP1/PPQBPPBP/R3K2R b KQkq - 1 11', 'b8d7', ['c', 110, 'c7d6 a1c1 b8a6 c5a6 b6a6 e1g1 a6a2 e2e4'], ['c', 257, 'c5e6 d7f6 e6g7 e8f8 g7f5 c8f5 e2e4 d5b4']],
  block2: ['r1bq1rk1/pp3pbp/2np1np1/4p3/2B1P3/2N1BP2/PPPQN1PP/R3K2R b KQ - 1 11', 'f6d7', ['c', 77, 'c6a5 c4b3 a5b3 c2b3 c8e6 e1c1 f6e8 c3d5'], ['c', 180, 'd2d6 d7b6 d6d8 f8d8 e3b6 a7b6 c3d5 c8e6']],
  skewer1: ['6Q1/8/3k4/5K2/8/8/2q5/8 w - - 1 57', 'f5g4', ['c', 0, 'f5f4 c2f2 f4e4 f2e2 e4f4 e2d2 f4f3 d2d5'], ['c', -992, 'c2g2 g4f4 g2g8 f4e3 d6e5 e3d2 e5e4 d2c3']],
  // (made up: the queen and king stay on the line with either move, so the skewer is not what this move did)
  skewerNot: ['6Q1/8/3k4/8/6K1/8/P1q5/8 w - - 0 57', 'a2a3', ['c', -900, 'a2a4 c2g2 g4f4 g2g8 f4e3 d6e5 e3d2 e5e4'], ['c', -992, 'c2g2 g4f4 g2g8 f4e3 d6e5 e3d2 e5e4 d2c3']],
  missed2: ['rn3rk1/pBp2ppp/6q1/8/8/8/bP1Q1PPP/2KR2NR w - - 0 14', 'd2c2', ['c', 186, 'd2d3 g6b6 b7a8 b8a6 a8f3 a6c5 d3c3 c5b3'], ['c', -86, 'g6b6 b7a8 a2b3 c2d3 b3d1 d3d1 c7c6 g1f3']],
  // a check that takes the castle away is left unsaid (it was never shown to be the point); a pawn that runs through behind the line's count
  castle1: ['rn1qk2r/pp2ppbp/6p1/2p5/2BPP1b1/2P1BN2/P4PPP/R2QK2R b KQkq - 3 9', 'b8c6', ['c', -9, 'g4f3 d1f3 e8g8 e4e5 b8c6 f3e4 a8c8 e1g1'], ['c', 239, 'c4f7 e8f7 f3g5 f7e8 d1g4 c5d4 g5e6 d8a5']],
  castle2: ['r1bqkbnr/pp1p1p1p/2n1p1p1/8/2BNP3/2N5/PPP2PPP/R1BQK2R b KQkq - 0 6', 'f8g7', ['c', 93, 'd7d6 c1e3 g8f6 d1d2 f8e7 c4e2 e6e5 d4b3'], ['c', 222, 'd4b5 a7a6 b5d6 e8f8 c1e3 b7b5 c4e2 h7h5']],
  castle3: ['r2q1rk1/ppp1bpp1/3p4/3P4/3Q1Pn1/1PN5/PBb5/R3K1NR w KQ - 0 16', 'e1d2', ['c', -77, 'c3e4 e7f6 e4f6 d8f6 d4f6 g4f6 b2f6 c2e4'], ['c', -353, 'e7f6 d4c4 f8e8 g1e2 c2g6 a1g1 g4e3 c4a4']],
  runner: ['2k5/5n1p/4R3/2n1P3/4bPP1/3p3P/3K4/8 w - - 1 41', 'e6e7', ['c', -295, 'e6b6 c8d7 d2e3 e4d5 b6b5 d7c6 b5b8 d5c4'], ['c', -582, 'c5b3 d2e1 d3d2 e1e2 e4f3 e2f3 d2d1q f3f2']],
  // (made up: castle1 where the same check comes after the better move too)
  castleNot: ['rn1qk2r/pp2ppbp/6p1/2p5/2BPP1b1/2P1BN2/P4PPP/R2QK2R b KQkq - 3 9', 'b8c6', ['c', -9, 'g4f3 c4f7 e8f7 d1f3 f7e8 e1g1'], ['c', 239, 'c4f7 e8f7 f3g5 f7e8 d1g4 c5d4 g5e6 d8a5']],
  // (from the built-in games: a miss that is not the point, a shut line where the reason is another, a trick on the king that is about the bishop, a hint with one answer)
  missSmall: ['4R3/1Q3ppk/1n5p/8/8/3P3P/rq3PP1/6K1 w - - 2 31', 'b7e4', ['c', 485, 'b7f7 a2a5 f7g8 h7g6 e8e6 g6g5 g8d8 g5f5'], ['c', -536, 'g7g6 e4f4 h7g7 e8d8 a2a7 g2g3 a7d7 d8b8']],
  missLater: ['5Q2/1p1k4/2p5/p7/7K/1P6/P5r1/8 b - - 10 66', 'g2h2', ['c', 136, 'g2a2 f8f5 d7c7 f5f4 c7c8 h4g5 b7b5 b3b4'], ['c', 285, 'h4g4 h2g2 g4f3 g2a2 f8b8 b7b5 f3e4 a2e2']],
  missNow: ['rn3rk1/pB3ppp/2p5/8/5q2/8/bPQR2PP/2K3NR w - - 0 17', 'b7a8', ['c', 223, 'g1e2 f4b4 b7a8 a2b3 d2d4 b4a5 c2b3 a5a1'], ['c', 0, 'f4f1 d2d1 f1f4 c2d2 f4c4 d2c3 c4f4 c3d2']],
  shutOpened: ['2kr3r/p2n2p1/2p3p1/3pb1Pp/7P/2NP1P1q/P1PBQ3/R4RK1 w - - 0 27', 'c3d1', ['c', -150, 'e2f2 d8e8 f3f4 h3g4 f2g2 e5d4 g1h2 g4h4'], ['c', -553, 'e5a1 c2c3 h3g3 e2g2 g3g2 g1g2 h8e8 d3d4']],
  shutSkewer: ['8/4k3/8/7R/3K3p/r7/5r2/8 w - - 2 47', 'd4e5', ['c', -501, 'h5h4 e7f6 h4h1 f2f4 d4d5 a3d3 d5c5 f4f5'], ['c', -921, 'a3a5 e5e4 a5h5 e4d3 f2f7 d3d2 f7f8 d2e3']],
  shutTraded: ['2kr3r/ppp2ppp/4p3/5q2/7N/2N1n1P1/PPn1B1K1/R1B2Q1R w - - 2 16', 'g2g1', ['c', 495, 'c1e3 c2e3 g2g1 f5f1 e2f1 g7g5 h4f3 h7h5'], ['c', -205, 'f5f1 e2f1 e3f1 g1f1 c2a1 h1h2 d8d3 h2f2']],
  castleTrick: ['r1bqk2r/pp2ppbp/2n3p1/2p5/2BPP3/2P1BN2/P4PPP/R2QK2R b KQkq - 3 9', 'c8g4', ['c', 4, 'e8g8 e1g1 c5d4 c3d4 c8g4 d4d5 c6e5 a1c1'], ['c', 183, 'c4f7 e8f7 f3g5 f7e8 d1g4 c5d4 g5e6 d8a5']],
  oneLook: ['4kb1r/1p3ppp/p1q1pn2/2p1N3/2P5/P7/1P3PPP/1QKR3R b k - 1 19', 'c6c7', ['c', 93, 'c6g2 b1d3 f8e7 f2f4 g2e4 h1f1 h7h5 d1d2'], ['c', 297, 'b1d3 f8e7 f2f4 e8g8 h1e1 g7g6 c1b1 f8b8']],
  missAttack: ['r1b5/ppR3rp/5qk1/6p1/2pp4/5Q2/PPP2PPP/RN4K1 w - - 1 16', 'f3e4', ['c', 146, 'f3f6 g6f6 c7c4 g7e7 b1a3 d4d3 c2d3 c8f5 c4d4 e7e2 a3c4 a8e8 g2g4 f5g6 a2a4 e8e6 h2h3 h7h5'], ['c', -102, 'c8f5 c7g7 f6g7 e4d5 d4d3 c2c3 g7f7 d5f7 g6f7 g1f1 a8e8 b1d2 e8e2']],
  quietMiss: ['1r3r2/p1q1bppk/4bn1p/4p3/N2p4/1P5P/P1P1QPPN/2BR1RK1 b - - 1 19', 'f6d5', ['c', -340, 'e6f5 f2f4 f5c2 f4e5 c2d1 e2d3 g7g6 d3d1 f6e4 c1f4 b8d8'], ['c', -99, 'h2f3 e7f6 e2e4 g7g6 c2c4 d5e7 f1e1 e7c6 a4c5']],
  // the review once said these twice, or with two prices
  twiceGuard: ['3qk2r/1bpp2Q1/1p2p1p1/p7/4nP2/4B3/PPP3PP/2KR3R b k - 0 16', 'd8f6', ['c', 467, 'h8f8 g7g6 f8f7 h2h4 d8f6 h4h5 a5a4 a2a3'], ['c', 745, 'g7d7 e8f8 d7c7 b7d5 e3d4 e6e5 d4e5 f6e7']],
  twiceAlready: ['1r2r3/p1pqnk1p/5p2/1p1p2p1/3N4/3Q4/P1P2PPP/1R2R1K1 b - - 3 22', 'a7a6', ['c', -110, 'e7g6 e1e8 f7e8 h2h4 g5h4 d3a3 c7c6 a3f3 e8f7 d4f5 b8e8 f5h6 f7e7'], ['c', 916, 'd3h7 f7f8 d4e6 d7e6 e1e6 e7g8 e6e8 b8e8 h7c7 d5d4 g2g4 a6a5 c7d7 e8e2 d7d4 e2c2']],
  twiceOpened: ['r2qkb1r/ppp4p/2n1b1p1/3pp1P1/5P2/1P2P1n1/PBPPB2R/RN1QK1N1 b Qkq - 2 11', 'e5f4', ['c', -320, 'f8g7 e2g4 d8d7 g4e6 d7e6 b1c3 e5f4 d1f3 c6d4 f3d5 d4c2 e1d1 e6d5 c3d5 g7b2 a1b1 e8c8'], ['c', 143, 'b2h8 d8g5 g1f3 g5e7 b1c3 e8c8 e3f4 g3h5 d2d4 f8h6 h8e5 c6e5 f4e5 e6g4']],
  twiceBetter: ['1r4k1/4pp1p/2p2bp1/p2p1bq1/P6P/1PN2Q2/1P3PP1/K2R3R b - - 0 19', 'g5h6', ['c', -323, 'g5g4 f3g4 f5g4 f2f3 g4e6 c3e2 b8b3 e2d4 b3b4 d4e6 f7e6 d1d2 c6c5 g2g4 g8f7'], ['c', 93, 'g2g4 f5c2 g4g5 c2d1 c3d1 f6g5 h4g5 h6g5 a1a2 e7e5']],
  twiceMiss: ['3kr2r/1p1qb3/p2B1p1p/6p1/2QPp3/P3P3/1P3PPP/R1R3K1 w - - 3 20', 'c4c7', ['c', 730, 'd6c7 d8c8 c7g3 c8d8 d4d5 e7d6 g3d6 d7d6 c4c8 d8e7 c8b7 e7f8 c1c6 d6e5 a1c1 e8e7 b7a6 f8f7 h2h3'], ['c', 109, 'd7c7 d6c7 d8d7 c1c3 e8c8 a1c1 h6h5 f2f3 f6f5 c7e5 c8c3 c1c3 h8c8 c3c8 d7c8 g1f2 b7b5']],
  twiceFork: ['1r2k2r/p1qppp1p/2p3p1/2p1P3/2Nn2P1/3P3P/P1PQ1P2/R4RK1 w k - 1 16', 'c2c3', ['c', -11, 'f2f4 f7f5 e5f6 e7f6 a1e1 e8d8 c2c3 d4e6 g1g2 h8e8 f4f5 g6f5 f1f5 e6f4 g2f3'], ['c', -773, 'd4f3 g1h1 f3d2 c4d2 b8b5 f1b1 e8g8 b1b5 c6b5']],
};
export const causeArgs = k => { const [fenBefore, uci, m, r] = CAUSES[k], l = ([t, v, pv]) => ({ t, v, pv: pv.split(' ') }); return { fenBefore, uci, me: fenBefore.split(' ')[1], mine: l(m), reply: l(r) }; };
