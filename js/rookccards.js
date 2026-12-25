// Find-the-move cards for the rook-endgame course (lesson 'mine'): rook endings from his analysed games where his move lost 1.5 pawns or more and changed the result.
// Made by tools/rookc_cards.py (checked by the tablebase or Stockfish at depth 24+). No opponent names: `end` is the game's end time.
export const CARDS = [
 {
  "fen": "8/8/5k2/2r2pRK/7P/6P1/8/8 w - - 3 49",
  "me": "w",
  "played": "h5h6",
  "ok": [
   "g3g4"
  ],
  "loss": 419,
  "src": "tb",
  "verdict": "win",
  "end": 1796972431
 },
 {
  "fen": "8/8/6p1/6P1/2R5/8/1rp2k2/2K5 b - - 1 60",
  "me": "b",
  "played": "b2a2",
  "ok": [
   "b2b1",
   "b2b5"
  ],
  "loss": 254,
  "src": "tb",
  "verdict": "win",
  "end": 1795796914
 },
 {
  "fen": "8/5k2/5pR1/5P2/4K1pp/7r/8/8 w - - 7 66",
  "me": "w",
  "played": "e4f4",
  "ok": [
   "g6g4"
  ],
  "loss": 518,
  "src": "sf",
  "cp": -64,
  "after": -775,
  "depth": 24,
  "end": 1796675183
 },
 {
  "fen": "8/8/1p6/p3Rkp1/4r1p1/2P1p1P1/PP2R2P/5K2 b - - 0 35",
  "me": "b",
  "played": "f5e5",
  "ok": [
   "e4e5"
  ],
  "loss": 308,
  "src": "sf",
  "cp": 556,
  "after": -124,
  "depth": 24,
  "end": 1796551985
 },
 {
  "fen": "7r/8/pp1k4/5p2/1P1P3p/P3PPP1/2R1K3/8 b - - 0 33",
  "me": "b",
  "played": "h4h3",
  "ok": [
   "h4g3"
  ],
  "loss": 278,
  "src": "sf",
  "cp": 0,
  "after": -300,
  "depth": 24,
  "end": 1795495263
 }
];
