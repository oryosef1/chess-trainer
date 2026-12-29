// The spec's example positions for each family of causes (docs/specs/2026-12-29-why-a-move-is-bad.md, section 4), with their engine lines: two that
// must speak and one that must stay silent. All from the games in data/. [position, move, best line before, best line after] (white's view).
export const CAUSES = {
  already1: ['rn2kb1r/pp3pp1/2p1pnb1/3q2Bp/3P3P/6N1/PPPQBPP1/2KR2NR b kq - 1 10', 'f8e7', ['c', -384, 'd5a2 d2c3 f6d5 c3b3 a2b3 c2b3 f8d6 e2d3'], ['c', 87, 'c2c4 d5d7 g1h3 b8a6 h3f4 g6h7 a2a3 e8c8']],
  already2: ['3r1rk1/p1p1qppp/4p3/4N3/3p1Q2/1P6/1K4PP/3R1R2 b - - 0 19', 'c7c5', ['c', 30, 'e7d6 d1c1 c7c5 e5d3 d6b6 d3c5 d8d5 c5a4'], ['c', 279, 'e5c6 e7b7 c6d8 f8d8 f4f3 b7c7 d1c1 d8d5']],
  alreadyNot: ['4r1k1/ppp1Rppp/2n5/3q4/3P1B2/P1PQ1P2/6PP/1R4K1 b - - 0 18', 'e8e7', ['c', 169, 'c6e7 f4c7 e7f5 d3b5 d5e6 h2h3 h7h6'], ['c', 281, 'b1b7 f7f6 b7c7 e7c7 f4c7 g8f7 h2h4 h7h6']],
  pinned1: ['r2q1rk1/pp3pp1/2n2bbp/4p3/2B3QP/2NP2N1/PPP2PP1/R3K2R b KQ - 1 12', 'c6d4', ['c', -25, 'g8h8 e1c1 a8c8 c4e6 f7e6 g4g6 c6d4'], ['c', 305, 'g4g6 b7b5 c3b5 d4b5 g3e4 g8h8 c4f7 b5d4']],
  pinned2: ['2krb2r/1p3p1p/p1n1p1p1/8/8/B1R5/P1P1BPPP/1R4K1 b - - 3 18', 'c8b8', ['c', 32, 'd8d4 a3c5 d4a4 e2c4 h7h5 c5b6 e8d7 h2h3'], ['c', 328, 'e2a6 c6a5 a3b4 a5c6 b4c5 d8d7 c3b3 c6d8']],
  pinnedNot: ['r2k2nr/1bq1bQ1p/p1pp1n2/1p2p1B1/1P1PPP2/N1PB4/P5PP/R4RK1 b - - 2 15', 'd8d7', ['c', 50, 'f6e8 d4e5 e7g5 f4g5 c7f7 f1f7 g8e7 a3c2'], ['c', 479, 'f4e5 d6e5 f1f6 g8f6 g5f6 c7d6 f6e5 d6e6']],
};
export const causeArgs = k => { const [fenBefore, uci, m, r] = CAUSES[k], l = ([t, v, pv]) => ({ t, v, pv: pv.split(' ') }); return { fenBefore, uci, me: fenBefore.split(' ')[1], mine: l(m), reply: l(r) }; };
