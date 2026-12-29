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
};
export const causeArgs = k => { const [fenBefore, uci, m, r] = CAUSES[k], l = ([t, v, pv]) => ({ t, v, pv: pv.split(' ') }); return { fenBefore, uci, me: fenBefore.split(' ')[1], mine: l(m), reply: l(r) }; };
