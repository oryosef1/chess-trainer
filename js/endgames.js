// Endgame lessons. Each has the idea in a few sentences, a demo line to step through,
// and positions to win or hold against the engine at full strength.
// goal.type: 'mate' (deliver mate within max moves), 'promote' (make a queen and keep the win),
// 'draw' (survive max moves without losing). Every position and demo line was checked with Stockfish.
export const ENDGAMES = [
  {
    id: 'qmate', hint: "keep the queen a knight's jump from his king, bring your own king, and never take away his last legal move.", track: 'Basic mates', name: 'Mate with king and queen',
    idea: [
      "You have king and queen. The queen pushes his king to the edge of the board, but it can't mate alone.",
      "Keep your queen a knight's jump away from his king: every move he has less room.",
      "When he is on the edge, bring your king close, then mate. Careful: always leave him a legal move, or it is stalemate, a draw.",
    ],
    marks: [],
    demo: { fen: '8/8/8/8/2k5/8/8/4K2Q w - - 0 1', moves: 'h1c6 c4d4 e1d2 d4e5 d2e3 e5f5 c6d6 f5g5 d6e6 g5h4 e3f4 h4h5 e6b6 h5h4 b6h6', notes: ["Qc6+: the queen cuts the board in two.", "", "Kd2: bring your king.", "", "Ke3: closer.", "", "Qd6: the queen keeps a knight's jump away and takes more squares.", "", "Qe6: his king is pushed to the edge.", "", "Kf4: now bring your king close to his.", "", "Qb6: a quiet move far away. It keeps him on the h-file, and he still has a move (no stalemate).", "", "Qh6#: check down the h-file, and your king takes g3, g4 and g5: mate."] },
    positions: [
      { fen: '8/8/8/4k3/8/8/8/K6Q w - - 0 1', task: 'Checkmate him within 15 moves.', goal: { type: 'mate', max: 15 } },
      { fen: '8/8/8/8/2k5/8/8/4K2Q w - - 0 1', task: 'Checkmate him within 15 moves.', goal: { type: 'mate', max: 15 } },
    ],
  },
  {
    id: 'rmate', hint: 'cut him off with the rook, bring your king opposite his, and check along the edge.', track: 'Basic mates', name: 'Mate with king and rook',
    idea: [
      "King and rook against king is a win. The method has three rules.",
      "1. The rook makes a wall: his king can't cross its rank or file. Keep the rook far from his king, so he can't attack it.",
      "2. Walk your king up to his. When the two kings stand face to face (same file or rank, one square between them), check with the rook: he must go back one rank.",
      "3. When he is not face to face and your king can't get closer, make a waiting move with the rook along the wall. Then he has to move. On the edge, face to face plus a check is mate.",
    ],
    marks: [],
    demo: { fen: '8/8/3k4/7R/8/3K4/8/8 w - - 0 1', moves: 'h5a5 d6e6 d3d4 e6f6 d4e4 f6e6 a5a6 e6e7 e4d5 e7f7 d5e5 f7g7 a6e6 g7f7 e5f5 f7g7 e6d6 g7f7 d6d7 f7e8 f5e6 e8f8 d7b7 f8g8 e6f6 g8h8 f6g6 h8g8 b7b8', notes: ['Ra5: move the rook far away, so his king can never attack it. The wall on the 5th rank stays.', '', 'Kd4: walk your king up.', '', 'Ke4: follow him.', 'Ke6: he steps in front of your king: the kings are face to face.', 'Ra6+: face to face, so check! He must go back a rank.', '', 'Kd5: king up again.', '', 'Ke5: follow him.', '', 'Re6: a waiting move. The wall on the 6th rank stays; now he has to move.', '', 'Kf5: follow him.', '', 'Rd6: not face to face, so a waiting move along the wall.', 'Kf7: now the kings are face to face.', 'Rd7+: face to face, so check! He must go back to the last rank.', '', 'Ke6: walk your king up to his.', '', 'Rb7: another waiting move, far from his king. The wall on the 7th rank stays.', '', 'Kf6: follow him.', '', 'Kg6: your king takes g7 and h7 away.', 'Kg8: face to face again.', 'Rb8#: face to face, a check along the edge: mate.'] },
    positions: [
      { fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1', task: 'Checkmate him within 30 moves.', goal: { type: 'mate', max: 30 } },
      { fen: '8/8/3k4/8/8/8/8/4K2R w - - 0 1', task: 'Checkmate him within 30 moves.', goal: { type: 'mate', max: 30 } },
    ],
  },
  {
    id: 'keysq', hint: "get your king onto a key square first; push the pawn only when it can't be stopped.", track: 'King and pawn', name: 'Key squares',
    idea: [
      "With king and pawn against king, your king does the work, not the pawn.",
      "The blue squares are the key squares for your pawn on e5. If your king reaches one of them, the pawn will become a queen, whatever Black does.",
      "Your king is already on one (d6). So: keep the king in front, and push the pawn only when it is safe.",
    ],
    marks: ["d6", "e6", "f6", "d7", "e7", "f7"],
    demo: { fen: '4k3/8/3K4/4P3/8/8/8/8 w - - 0 1', moves: 'd6e6 e8d8 e6f7 d8d7 e5e6 d7c6 e6e7 c6d5 e7e8q' , notes: ["Ke6: the king stays in front of its pawn.", "Black tries to stay close.", "Kf7: now your king guards e7 and e8, the squares the pawn needs.", "Black can't get back in front of the pawn.", "e6+: the pawn moves only now, when it is safe.", "Black's king steps away.", "e7.", "Nothing can stop it now.", "e8=Q: a new queen."] },
    positions: [
      { fen: '4k3/8/3K4/4P3/8/8/8/8 w - - 0 1', task: 'Make a queen and keep the win.', goal: { type: 'promote', max: 15 } },
      { fen: '3k4/8/8/3KP3/8/8/8/8 w - - 0 1', task: 'Make a queen and keep the win.', goal: { type: 'promote', max: 15 } },
    ],
  },
  {
    id: 'opposition', hint: 'take the opposition with your king; keep the pawn back as a spare move.', track: 'King and pawn', name: 'The opposition',
    idea: [
      "When the two kings stand face to face with one square between them, it's called the opposition.",
      "The side that has to move must step aside, and the other king walks forward.",
      "The blue squares are the key squares for your e2 pawn. Ke4 puts your king on one, face to face with Black's king, and Black has to give way.",
    ],
    marks: ["d4", "e4", "f4"],
    demo: { fen: '8/8/4k3/8/8/4K3/4P3/8 w - - 0 1', moves: 'e3e4 e6d6 e4f5 d6e7 f5e5 e7d7 e5f6 d7e8 e2e4' , notes: ["Ke4: the kings face each other with one square between them. Black must move.", "Black steps aside.", "Kf5: your king walks past him.", "Black tries to come back.", "Ke5: face to face again. Black must give way again.", "Black steps aside.", "Kf6: your king is now far in front of the pawn.", "Black goes back.", "Only now does the pawn start moving. Your king already controls its path."] },
    positions: [
      { fen: '8/8/4k3/8/8/4K3/4P3/8 w - - 0 1', task: 'Make a queen and keep the win.', goal: { type: 'promote', max: 20 } },
      { fen: '8/8/8/3k4/8/8/3PK3/8 w - - 0 1', task: 'Make a queen and keep the win.', goal: { type: 'promote', max: 20 } },
    ],
  },
  {
    id: 'hold', hint: 'stay right in front of the pawn, take the opposition when his king comes up, and go straight back when pushed.', track: 'King and pawn', name: 'Holding the draw',
    idea: [
      "Now you defend, with Black. White has king and pawn, you have only your king. You can make a draw.",
      "Keep your king right in front of the pawn (the blue squares).",
      "When White's king comes forward, stand face to face with it, even if that takes you off the blue squares. When you are pushed back, go straight back, not to the side.",
    ],
    marks: ["e6", "e7", "e8"],
    demo: { fen: '4k3/8/8/8/4P3/4K3/8/8 b - - 0 1', moves: 'e8e7 e3f4 e7f6 e4e5 f6e6 f4e4 e6e7 e4d5 e7d7 e5e6 d7e7 d5e5 e7e8 e5d6 e8d8 e6e7 d8e8 d6e6', notes: ['Ke7: your king stays in front of the pawn.', 'White\'s king comes forward.', 'Kf6: stand face to face with his king, even off the blue squares.', 'e5+: he pushes, with check.', 'Ke6: back in front of the pawn.', '', 'Ke7: straight back, still in front of the pawn.', 'White\'s king comes again.', 'Kd7: face to face again.', 'e6+: he pushes, with check.', 'Ke7: back in front of the pawn.', '', 'Ke8: straight back.', '', 'Kd8: face to face again.', 'e7+: the last push.', 'Ke8: in front of the pawn once more.', 'Ke6: now you have no legal move and you are not in check: stalemate, a draw.'] },
    positions: [
      { fen: '4k3/8/6K1/4P3/8/8/8/8 b - - 0 1', color: 'b', task: 'You are Black. Get in front of the pawn, then hold the draw.', goal: { type: 'draw', max: 12, tests: 4 } },
      { fen: '8/8/4k3/8/3KP3/8/8/8 b - - 0 1', color: 'b', task: 'You are Black. His king has come forward: stand face to face with it, then hold the draw.', goal: { type: 'draw', max: 12, tests: 4 } },
      { fen: '8/4k3/4P3/3K4/8/8/8/8 b - - 0 1', color: 'b', task: 'You are Black. The pawn has pushed you back: go straight back, then hold the draw.', goal: { type: 'draw', max: 12, tests: 4 } },
    ],
  },
  {
    id: 'square', hint: 'count the square of the pawn before you move: can your king still step inside it?', track: 'King and pawn', name: 'The square of the pawn',
    idea: [
      "Can your king catch a pawn that is running to become a queen? Use the square of the pawn.",
      "Count from the pawn to its last square and make a square of that size: here the blue squares, from a1 to d4.",
      "If your king can step inside the square, it catches the pawn. Your king on e2 steps in with Kd3.",
    ],
    marks: ["a1", "a2", "a3", "a4", "b1", "b2", "b3", "b4", "c1", "c2", "c3", "c4", "d1", "d2", "d3", "d4"],
    demo: { fen: '8/8/8/8/p7/8/4K3/7k w - - 0 1', moves: 'e2d3 a4a3 d3c3 a3a2 c3b2 h1g2 b2a2', notes: ['Kd3: your king steps inside the square.', 'a3: the pawn runs.', 'Kc3: closer.', 'a2: one step from a new queen.', 'Kb2: your king is right next to it.', '', 'Kxa2: the pawn is caught. A draw.'] },
    positions: [
      { fen: '8/8/8/8/p7/8/4K3/7k w - - 0 1', task: 'Stop the pawn: hold the draw for 8 moves.', goal: { type: 'draw', max: 8 } },
      {"fen": "8/8/8/6k1/1P6/8/8/7K w - - 0 1", "task": "Count the square: his king is outside it. Push the pawn and make a queen.", "goal": {"type": "promote", "max": 10}},
    ],
  },
  {
    id: "breakthrough", hint: "push the middle pawn as a sacrifice, then sacrifice the next one: one pawn gets through.", track: "King and pawn", name: "Pawn breakthrough",
    idea: [
      "Three pawns against three, face to face, with both kings far away. You can break through with sacrifices.",
      "Push the middle pawn first. If Black takes it, push the next pawn as another sacrifice. One of your pawns gets through and becomes a queen.",
      "Count first: it only works when his king is too far away to stop the last pawn.",
    ],
    marks: ["a5", "b5", "c5"],
    demo: { fen: "8/ppp5/8/PPP5/8/8/8/k5K1 w - - 0 1", moves: "b5b6 a7b6 c5c6 b7c6 a5a6 c6c5 a6a7 c5c4 a7a8q", notes: ["b6: a pawn sacrifice. It attacks a7 and c7.", "...axb6 (...cxb6 is the same idea on the other side).", "c6: a second sacrifice.", "...bxc6.", "a6: now nothing can stop this pawn.", "Black's pawn runs too, but it is too slow.", "a7.", "...c4.", "a8=Q: a new queen. Black's pawn is too slow to make a queen."] },
    positions: [
      {"fen": "8/ppp5/8/PPP5/8/8/8/k5K1 w - - 0 1", "task": "Break through: make a queen and keep the win.", "goal": {"type": "promote", "max": 12}},
      {"fen": "8/5ppp/8/5PPP/8/8/8/K5k1 w - - 0 1", "task": "Same idea on the other side: make a queen.", "goal": {"type": "promote", "max": 12}},
    ],
  },
  {
    id: "outside", hint: "use your far-away passed pawn to pull his king to one side, then take his pawns on the other side.", track: "King and pawn", name: "The outside passed pawn",
    idea: [
      "An outside passed pawn is a passed pawn far away from the other pawns (the blue square).",
      "It pulls his king to one side of the board. While his king chases it, your king goes to the other side and takes his pawns.",
      "Then your remaining pawn becomes a queen before his king can come back.",
    ],
    marks: ["a4"],
    demo: { fen: "8/8/3k4/6p1/P5P1/5K2/8/8 w - - 0 1", moves: "f3e4 d6c5 e4f5 c5b4 f5g5 b4a4 g5f6 a4b5 g4g5", notes: ["Ke4: your king heads for his g5 pawn.", "Black's king must go after your a-pawn.", "Kf5.", "Black's king keeps chasing the a-pawn.", "Kxg5: you take his pawn, far away from his king.", "...Kxa4: he takes your a-pawn, but now his king is far from your g-pawn.", "Kf6: step aside, so your pawn can run.", "His king runs back.", "g5: the pawn runs, and his king can't catch it."] },
    positions: [
      {"fen": "8/8/3k4/6p1/P5P1/5K2/8/8 w - - 0 1", "task": "Make a queen and keep the win.", "goal": {"type": "promote", "max": 30}},
      {"fen": "8/8/4k3/p4pp1/6P1/5PK1/8/8 b - - 0 1", "color": "b", "task": "You are Black, with the outside a-pawn. Make a queen.", "goal": {"type": "promote", "max": 30}},
    ],
  },
  {
    id: 'lucena', hint: 'check his king one file further away, put your rook on the 4th rank, then walk your king out and block a check with the rook.', track: 'Rook endings', name: 'Lucena: build a bridge',
    idea: [
      "Rook endgame: your pawn is on the 7th rank, your king is in front of it, and Black's rook checks your king from behind.",
      "The way to win is called building a bridge, in three steps.",
      "1. Check Black's king one more file away. 2. Put your rook on the 4th rank (the blue square). 3. Walk your king out and down until it stands next to the 4th rank. Then, when Black checks, your rook blocks the check with the king protecting it, and the pawn becomes a queen.",
    ],
    marks: ["d4"],
    demo: { fen: '1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1', moves: 'c1d1 d7e6 d1d4 a2a1 b8c7 a1c1 c7b6 c1b1 b6c6 b1c1 c6b5 c1b1 d4b4', notes: ["Rd1+: check, pushing Black's king one more file away.", "Black's king steps away.", "Rd4: the rook goes to the 4th rank. This is the bridge.", "Black's rook waits.", "Kc7: your king comes out from in front of the pawn.", "Rc1+: Black checks.", "Kb6: your king walks down, away from the checks.", "Rb1+: another check.", "Kc6! Don't block yet: on b4 your rook would hang (Rxb4+).", "Rc1+: another check.", "Kb5: now your king stands next to the 4th rank.", "Rb1+: the last check.", "Rb4: the rook blocks the check, and your king protects it. Next the pawn becomes a queen."] },
    positions: [
      { fen: '1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1', task: 'Make a queen and keep the win.', goal: { type: 'promote', max: 20 } },
      { fen: '2K5/2P1k3/8/8/8/8/1r6/3R4 w - - 0 1', task: 'Make a queen and keep the win.', goal: { type: 'promote', max: 20 } },
    ],
  },
  {
    id: 'philidor', hint: 'keep your rook on the 6th rank until the pawn steps onto it, then go to the back rank and check from behind.', track: 'Rook endings', name: 'Philidor: the 6th-rank defence',
    idea: [
      "Rook endgame, and you defend with Black: White has rook and pawn, you have a rook.",
      "Keep your king in front of the pawn, and your rook on the 6th rank (the blue row). From there it stops White's king from coming forward.",
      "When the pawn steps onto the 6th rank, or his king gets in front of yours, move your rook all the way back and check from behind. White's king has nowhere to hide.",
    ],
    marks: ["a6", "b6", "c6", "d6", "e6", "f6", "g6", "h6"],
    demo: { fen: '4k3/8/1r2P3/5K2/8/8/R7/8 b - - 0 1', moves: 'b6b1 a2a8 e8e7 a8a7 e7e8 f5f6 b1f1 f6e5 f1b1' , notes: ["Rb1: the pawn stepped onto the 6th rank, so your rook goes all the way back.", "Ra8+: White checks.", "Ke7: your king steps out of check.", "Ra7+: another check.", "Ke8: back in front of the pawn.", "Kf6: White's king comes forward.", "Rf1+: now you check from behind.", "White's king steps back: the pawn can't give it shelter.", "Rb1: your rook goes back to the far side, ready to check again. A draw."] },
    positions: [
      { fen: '8/5k2/3K4/4P2r/8/8/R7/8 b - - 0 1', color: 'b', task: 'You are Black. His king is on the 6th rank: put your rook there too, with check, then hold the draw for 15 moves.', goal: { type: 'draw', max: 15 } },
      { fen: '3k4/8/3K4/4P3/8/8/R7/7r b - - 0 1', color: 'b', task: 'You are Black. His king has come in front of yours: check from behind with your rook, then hold the draw for 15 moves.', goal: { type: 'draw', max: 15 } },
    ],
  },
  {
    id: "rookbehind", hint: "keep your rook behind the passed pawn and push; then bring your king.", track: "Rook endings", name: "Rook behind the passed pawn",
    idea: [
      "Rooks belong behind passed pawns: behind your own, to push it, and behind his, to stop it.",
      "Behind the pawn, your rook gets more room with every step the pawn takes. In front of the pawn, his rook gets less and can only wait.",
      "Here your rook is behind your a-pawn, and Black's rook is stuck in front of it (the blue squares).",
    ],
    marks: ["a1", "a5", "a8"],
    demo: { fen: "r5k1/5ppp/8/P7/8/8/5PPP/R5K1 w - - 0 1", moves: "a5a6 a8a7 h2h4 g8f8 g1h2 f8e7 h2g3 g7g6 g3g4 f7f6", notes: ["a6: the pawn moves up, and your rook behind it stays active.", "Black's rook in front of the pawn can only wait.", "h4: make room for your king.", "Black's king comes over.", "Kh2: your king walks out.", "Black's king tries to help.", "Kg3.", "...g6.", "Kg4: your king goes after his pawns, while his rook is stuck.", "...f6."] },
    positions: [
      {"fen": "r5k1/5ppp/8/P7/8/8/5PPP/R5K1 w - - 0 1", "task": "Win it: reach a clearly won position (+6) within 40 moves.", "goal": {"type": "convert", "max": 40}},
    ],
  },
  {
    id: "rookpawn", hint: "bring your king towards the pawn, stop the pawn with your rook, then take it.", track: "Rook endings", name: "Rook against pawn",
    idea: [
      "Rook against a pawn: the rook wins if your king can come back in time.",
      "Bring your king towards the pawn, stop the pawn with your rook, and take it.",
      "If his king is next to the pawn and yours is far away, first cut his king off with the rook.",
    ],
    marks: ["d2"],
    demo: { fen: '8/6K1/8/8/2kp4/8/8/7R w - - 0 1', moves: 'g7f6 d4d3 f6e5 c4c3 e5e4 d3d2 e4e3 c3c2 h1h2 c2b3 h2d2', notes: ['Kf6: your king runs to the pawn. Only this or Kg6 wins.', 'The pawn runs, with his king beside it.', 'Ke5: your king keeps coming.', 'His king helps the pawn forward.', 'Ke4: your king is close enough to stop the pawn.', 'The pawn is one step from a new queen.', 'Ke3: your king attacks the pawn.', 'His king defends it.', 'Rh2: the rook pins the pawn to his king, so it cannot queen.', 'His king steps away, and nothing guards the pawn.', 'Rxd2: the pawn falls. King and rook against king is a win.'] },
    positions: [
      {"fen": "8/8/8/8/4k3/8/3p4/R5K1 w - - 0 1", "task": "Win his pawn and keep the win.", "goal": {"type": "take", "max": 20}},
      {"fen": "8/8/8/8/2k5/3p4/8/6KR w - - 0 1", "task": "Win his pawn and keep the win.", "goal": {"type": "take", "max": 20}},
    ],
  },
  {
    id: "qpawn", hint: "check his king until it has to stand in front of the pawn, and use that move to bring your king closer.", track: "Other endings", name: "Queen against pawn",
    idea: [
      "Queen against a pawn on the 7th rank: use checks to force his king in front of the pawn.",
      "Each time his king blocks the pawn, you get a free move to bring your own king closer.",
      "Then the pawn falls. A rook pawn or a bishop pawn can be a draw, but a centre pawn like this one loses.",
    ],
    marks: ["e1"],
    demo: { fen: '8/8/8/1K6/8/8/3kp3/6Q1 w - - 0 1', moves: 'g1d4 d2c2 d4e3 c2d1 e3d3 d1e1 b5c4 e1f2 d3d2 f2f1 d2f4 f1g2 f4e3 g2f1 e3f3 f1e1 c4d3 e1d1 f3e2 d1c1 e2c2', notes: ['Qd4+: check, and the queen comes closer.', '', 'Qe3: the queen watches the pawn and its queening square.', '', 'Qd3+: check. His king can\'t leave the pawn, so it must step in front of it.', 'Ke1: his own king blocks the pawn.', 'Kc4: a free move! Bring your king closer.', '', 'Qd2: the pawn is pinned to his king, so it cannot move.', '', 'Qf4+: check.', '', 'Qe3: the queen watches the pawn and its queening square.', '', 'Qf3+: check. He steps back in front of the pawn.', '', 'Kd3: another free move, and your king arrives.', '', 'Qxe2+: the pawn falls.', '', 'Qc2#: mate.'] },
    positions: [
      {"fen": "8/8/8/8/8/2Q5/4pk2/K7 w - - 0 1", "task": "Win his pawn and keep the win.", "goal": {"type": "take", "max": 20}},
      {"fen": "Q7/8/8/8/8/8/4p3/K2k4 w - - 0 1", "task": "Win his pawn and keep the win.", "goal": {"type": "take", "max": 20}},
    ],
  },
  {
    id: "ocb", hint: "put your king in front of his pawn, guard with your bishop from a distance, and just wait.", track: "Other endings", name: "Opposite-coloured bishops",
    idea: [
      "Opposite-coloured bishops: one bishop moves on light squares, the other on dark squares, so they can never fight each other.",
      "That makes these endings very drawish: you can often hold even a pawn or two down.",
      "Put your king in front of his pawn (the blue square) and let your bishop guard from a distance. Then just wait.",
    ],
    marks: ["e6"],
    demo: { fen: '8/3bk3/8/4PP2/8/4BK2/8/8 b - - 0 1', moves: 'd7f5 e3c5 e7e6 f3f4 f5g6 c5d4 g6h5 d4c3 h5g6 f4g4 g6d3 c3d4 d3g6', notes: ['...Bxf5: first, take the loose pawn. Your bishop now guards the light squares.', 'Bc5+: White checks. His bishop can never touch the light squares.', '...Ke6: your king stands in front of the pawn, on a blue square.', 'White\'s king comes up.', '...Bg6: your bishop just waits.', 'White\'s bishop tries another way.', '...Bh5: your bishop waits on another square.', 'His bishop cannot touch your light squares.', '...Bg6: just wait.', 'His king tries the other side.', '...Bd3: your bishop goes far away and keeps watching.', 'His pawn cannot move: your king stands in front of it.', '...Bg6: White can\'t make progress. It is a draw.'] },
    positions: [
      {"fen": "8/3bk3/8/4PP2/8/4BK2/8/8 b - - 0 1", "color": "b", "task": "You are Black. Take the loose pawn, then hold the draw for 15 moves.", "goal": {"type": "draw", "max": 15}},
    ],
  },
];

// Within one day the plan never gives a third lesson of one kind (`track`) in a row: the next of that kind comes another day. run: today's last
// kind and how many of it in a row ({ t, n }), none before the day's first lesson.
export const egRunAfter = (run, L) => ({ t: L.track, n: run && run.t === L.track ? run.n + 1 : 1 });
// A lesson's finish. results[k]: true done on the first try, false played and not done, 'skip' left without a move.
// grade: false a fail, true a clean pass, null none: nothing was played, or all that was played is done but a position was left out
export function egOutcome(results) {
  const played = results.filter(r => r === true || r === false).length, wins = results.filter(r => r === true).length;
  return { played, wins, grade: wins < played ? false : played && played === results.length ? true : null };
}
export const egAllowed = (L, run) => !(run && run.t === L.track && run.n >= 2);
