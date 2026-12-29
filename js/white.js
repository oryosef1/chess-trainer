// White repertoire after 1.e4. Same shape as PIECES in caro.js, plus group and an optional trap.
// Every move, quiz option and line end checked with Stockfish (see the coach report).
export const WPIECES = [
 {
  "id": "w-trunk",
  "name": "The start: 1.e4 e5 2.Nf3 Nc6 3.Bc4",
  "requires": [],
  "moves": "e4 e5 Nf3 Nc6 Bc4",
  "from": 0,
  "why": {
   "e4": "Take space in the centre and open lines for your queen and your f1 bishop.",
   "Nf3": "Develop with a threat: the knight attacks the e5 pawn, so Black must spend his move defending it.",
   "Bc4": "Put the bishop on its best diagonal. It aims at f7, the weakest square near Black's king."
  },
  "quiz": {
   "before": "Nf3",
   "q": "Black answered 1...e5. His e5 pawn has no defender yet. Which move develops and attacks it?",
   "mark": [
    "e5"
   ],
   "options": [
    {
     "san": "Nf3",
     "t": "Nf3, attacking e5 with the knight",
     "why": "Right. The knight develops towards the centre with a threat, so Black has to use his move to defend e5."
    },
    {
     "san": "Qh5",
     "t": "Qh5, attacking e5 and f7",
     "why": "The queen comes out too early. After ...Nc6 and ...g6 it must move again, and Black develops with gain of time."
    },
    {
     "san": "Qf3",
     "t": "Qf3, getting ready for Bc4 and Qxf7",
     "why": "The queen takes the best square from your g1 knight, and after ...Nf6 it is just in the way. Black is already a little better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Against 3...Nf6 you play 4.d4 (the Two Knights with d4 and the Max Lange). Against 3...Bc5 you castle and play d4, often reaching the same Max Lange position. 3...d6 and 3...Nd4 have their own pieces.",
   "q": "Why is f7 a good target early in the game?",
   "options": [
    "Only the king defends it",
    "Black's queen attacks it",
    "It is a central square"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-tk-d4",
  "name": "Two Knights: 4.d4 exd4 5.O-O",
  "requires": [
   "w-trunk"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O",
  "from": 5,
  "why": {
   "d4": "Open the centre while Black's king is still on e8.",
   "O-O": "Castle first; the rook comes to e1 next. You do not hurry to take back on d4: development comes first."
  },
  "quiz": {
   "before": "O-O",
   "q": "Black took on d4. You can take the pawn back now, or keep developing. What is best?",
   "mark": [
    "d4",
    "e4",
    "e1"
   ],
   "options": [
    {
     "san": "O-O",
     "t": "O-O: king safe, rook ready for e1",
     "why": "Right. If Black grabs e4 with ...Nxe4, Re1 hits the knight on the open e-file and you win your pawn back with a lead in development."
    },
    {
     "san": "Nxd4",
     "t": "Nxd4, taking the pawn back",
     "why": "Black answers ...Nxe4. Your centre pawn is gone and you have no attack for it. Black is a bit better (engine: Black about +0.7)."
    },
    {
     "san": "c3",
     "t": "c3, offering another pawn",
     "why": "Black just takes e4 with ...Nxe4. Now he is a pawn up, and your pieces are not faster than his (engine: Black about +0.9)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Black has two main answers: 5...Nxe4 (you play Re1) and 5...Bc5 (you play e5: the Max Lange Attack). Each has its own pieces. 5...d6 (then take back on d4 with the knight) has its own piece.",
   "q": "After 5.O-O, what do you play against 5...Nxe4?",
   "options": [
    "Re1, attacking the knight on the e-file",
    "Nxd4",
    "Qe2"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml-nxe4",
  "name": "Anderssen Attack: 5...Nxe4 6.Re1 d5 7.Bxd5",
  "requires": [
   "w-tk-d4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Nxe4 Re1 d5 Bxd5 Qxd5 Nc3",
  "from": 9,
  "why": {
   "Re1": "Attack the knight on the e-file. It is pinned to the king and will need help.",
   "Bxd5": "Your bishop was attacked, so take the d5 pawn. If ...Qxd5, Nc3 hits the queen and the e4 knight at the same time.",
   "Nc3": "Attack the queen with a developing move. The e4 knight is now attacked twice and pinned to the king."
  },
  "quiz": {
   "before": "Bxd5",
   "q": "Black hit your bishop with ...d5. Nxd4 looks natural here. What is the right move?",
   "mark": [
    "c4",
    "d5",
    "e4"
   ],
   "options": [
    {
     "san": "Bxd5",
     "t": "Bxd5, taking the pawn",
     "why": "Right. You win the pawn back, and after ...Qxd5 Nc3 comes with a gain of time against the queen and the pinned knight."
    },
    {
     "san": "Nxd4",
     "t": "Nxd4, taking back the d4 pawn first",
     "why": "...Nxd4 Qxd4 Be6: the d5 pawn protects the e4 knight, your bishop is still attacked, and Black is clearly better (engine: Black about +0.8)."
    },
    {
     "san": "Bb5",
     "t": "Bb5, pinning the c6 knight",
     "why": "Black plays ...Bb4 or ...Bc5 and keeps his extra pawn. The d5 pawn holds e4 and your bishop on b5 does nothing (engine: Black about +1.7)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Black's queen must move. The main tries are 8...Qa5, 8...Qh5, 8...Qd8, 8...Qd7 and 8...Qc4. Against each you win the e4 knight back or attack it again; each has its own piece. 8...Qd6 9.Nxe4 Qg6? 10.Nf6+ is a mate in two.",
   "q": "After 8.Nc3, why can't Black keep his knight on e4 easily?",
   "options": [
    "It is attacked twice and pinned to his king on the e-file",
    "Your queen attacks it",
    "Your pawns trap it"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml-qa5",
  "name": "Anderssen Attack: 8...Qa5 9.Nxe4 Be6 10.Neg5",
  "requires": [
   "w-ml-nxe4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Nxe4 Re1 d5 Bxd5 Qxd5 Nc3 Qa5 Nxe4 Be6 Neg5 O-O-O Nxe6 fxe6 Rxe6",
  "from": 15,
  "why": {
   "Nxe4": "Take the knight. Black is still a pawn up (d4), but his king is in the centre and you are ahead in development.",
   "Neg5": "Attack the e6 bishop a second time. The plan is Nxe6 and Rxe6 to win your pawn back.",
   "Nxe6": "Take the bishop. After ...fxe6 the e6 pawn is weak and your rook can take it.",
   "Rxe6": "Win the pawn back. Material is equal and your rook is very active on e6."
  },
  "quiz": {
   "before": "Neg5",
   "q": "Black's bishop on e6 is defended only by the f7 pawn. What is the best way to go after it?",
   "mark": [
    "e6",
    "e4",
    "f3"
   ],
   "options": [
    {
     "san": "Neg5",
     "t": "Neg5, attacking e6 again",
     "why": "Right. Next Nxe6 fxe6 Rxe6 wins your pawn back, and your rook stands great on e6."
    },
    {
     "san": "Bg5",
     "t": "Bg5, developing the bishop",
     "why": "It attacks nothing important. Black plays ...h6 or ...Bb4 and keeps his extra pawn; Black is a bit better (engine: Black about +0.9)."
    },
    {
     "san": "Nxd4",
     "t": "Nxd4, taking the pawn back now",
     "why": "...Nxd4 takes your knight. You can't take back with Qxd4, because ...Qxe1 is mate: the queen on a5 sees your rook on e1. You end up a piece down."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Black usually castles long. Play Qe2 or Bg5 and keep pressing: your rook on e6 and his weak pawns give you easy play. If 12...Bd6, Bg5 hits his rook on d8.",
   "q": "Why did ...fxe6 weaken Black's position?",
   "options": [
    "His e6 pawn became a target and the e-file opened",
    "It lost a bishop",
    "It trapped his queen"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml-qd7",
  "name": "Anderssen Attack: 8...Qd7 9.Nxe4 Be7 10.Bg5",
  "requires": [
   "w-ml-nxe4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Nxe4 Re1 d5 Bxd5 Qxd5 Nc3 Qd7 Nxe4 Be7 Bg5 O-O Bxe7 Qxe7 Nxd4",
  "from": 15,
  "why": {
   "Nxe4": "Take the knight. Black keeps the d4 pawn for now, but he is behind in development.",
   "Bg5": "Develop with pressure on the e7 bishop, the piece that guards Black's king.",
   "Bxe7": "Trade bishops first. Now Black has no time to keep the d4 pawn.",
   "Nxd4": "Win your pawn back. Material is equal and your pieces are well placed."
  },
  "quiz": {
   "before": "Bxe7",
   "q": "Black castled. Qd2 looks natural here. What is the clean move?",
   "mark": [
    "g5",
    "e7",
    "d4"
   ],
   "options": [
    {
     "san": "Bxe7",
     "t": "Bxe7, then Nxd4",
     "why": "Right. After ...Qxe7 Nxd4 you have your pawn back and a comfortable, equal game."
    },
    {
     "san": "Qd2",
     "t": "Qd2, getting ready for Bh6",
     "why": "...f6 hits the bishop and ...g5 follows: your bishop and knight get pushed around and Black wins material (engine: Black about +3.5)."
    },
    {
     "san": "h3",
     "t": "h3, making room for the king",
     "why": "Too slow: ...Bxg5 Nfxg5 and Black stays a pawn up with an easy game (engine: Black about +1)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "With the d4 pawn back the game is equal. Put your rooks on the d- and e-files and look for good squares for your knights, like c5 or f5.",
   "q": "Which pawn do you win back in this line?",
   "options": [
    "The d4 pawn",
    "The f7 pawn",
    "The c7 pawn"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml-qc4",
  "name": "Anderssen Attack: 8...Qc4 9.Nd2",
  "requires": [
   "w-ml-nxe4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Nxe4 Re1 d5 Bxd5 Qxd5 Nc3 Qc4 Nd2 Qb4 Nd5 Qa5 c4",
  "from": 15,
  "why": {
   "Nd2": "Attack the pinned e4 knight again. Nothing defends it: the d4 pawn blocks the queen's path.",
   "Nd5": "Hit the queen and threaten Nxc7+, forking king and rook.",
   "c4": "Protect the d5 knight with a pawn. The e4 knight is still pinned and attacked."
  },
  "quiz": {
   "before": "Nd2",
   "q": "Black's queen went to c4. Rxe4+ looks natural here. Is there something better?",
   "mark": [
    "e4",
    "c4",
    "d2"
   ],
   "options": [
    {
     "san": "Nd2",
     "t": "Nd2, attacking e4 again",
     "why": "Right. The pinned knight on e4 is attacked three times and nothing defends it: the d4 pawn blocks the queen. Black can't save it for free (engine: White about +1)."
    },
    {
     "san": "Rxe4+",
     "t": "Rxe4+ at once",
     "why": "After ...Be6 Black is better: his pieces come out easily (engine: Black about +1)."
    },
    {
     "san": "Nxe4",
     "t": "Nxe4, taking back the knight",
     "why": "Too early. ...Be6 and Black keeps his extra pawn with a solid position."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Keep the pin on e4. Nb3 can hit the queen again. If Black gives his queen for your rook with ...Qxe1+, take back with the queen: you are better (engine: White about +1).",
   "q": "Why is the black knight on e4 in trouble?",
   "options": [
    "It is pinned to the king on the e-file and nothing defends it",
    "It has no squares on the queenside",
    "Your queen attacks it"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml-qh5",
  "name": "Anderssen Attack: 8...Qh5 9.Nxe4 Be6 10.Bg5",
  "requires": [
   "w-ml-nxe4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Nxe4 Re1 d5 Bxd5 Qxd5 Nc3 Qh5 Nxe4 Be6 Bg5 Bd6 Nxd6+ cxd6 Bf4",
  "from": 15,
  "why": {
   "Nxe4": "Take the knight back while it is pinned.",
   "Bg5": "Develop with a purpose: the bishop covers d8, so castling long is not easy for Black.",
   "Nxd6+": "Take the bishop with check. Black gets doubled, isolated d-pawns.",
   "Bf4": "Aim at the weak d6 pawn. Your bishops and Black's loose pawns give you easy play."
  },
  "quiz": {
   "before": "Bg5",
   "q": "Black's queen is on h5 and his king is still in the centre. Which developing move is best?",
   "mark": [
    "h5",
    "e8",
    "c1"
   ],
   "options": [
    {
     "san": "Bg5",
     "t": "Bg5",
     "why": "Right. The bishop covers d8, so ...O-O-O is awkward, and all your pieces stay active."
    },
    {
     "san": "Nxd4",
     "t": "Nxd4, taking back the pawn",
     "why": "Black trades queens with ...Qxd1 and then castles long. Without queens your attack is gone and Black's pieces are more active (engine: Black about +0.5)."
    },
    {
     "san": "c3",
     "t": "c3, attacking d4",
     "why": "Too slow. After ...O-O-O Black's rook joins the game and he is clearly better developed (engine: Black +1)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Black has doubled, isolated d-pawns. Bring your queen and rooks to the d- and e-files (Qd2, Rad1) and win the weak pawns later.",
   "q": "What is Black's weakness after ...cxd6?",
   "options": [
    "Doubled, isolated pawns on d6 and d4",
    "His king is in check",
    "His queen is trapped"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml-qh5-be7",
  "name": "Anderssen Attack: 8...Qh5 9.Nxe4 Be6 10.Bg5 Be7",
  "requires": [
   "w-ml-qh5"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Nxe4 Re1 d5 Bxd5 Qxd5 Nc3 Qh5 Nxe4 Be6 Bg5 Be7 Bxe7 Kxe7 Ng3 Qc5 b4 Qxb4 Nf5+ Kf8 Rb1 Qc4 N5xd4",
  "from": 19,
  "why": {
   "Bxe7": "Trade on e7. If Black takes back with the knight, 12.Nxd4 wins the d4 pawn with a clear edge.",
   "Ng3": "Attack the queen. The knight also aims at f5.",
   "b4": "Offer a pawn to pull the queen off the fifth rank, so it cannot answer Nf5+ with ...Qxf5.",
   "Nf5+": "Check. Your rook pins the bishop on e6, so nothing can take the knight.",
   "Rb1": "The rook takes the half-open b-file and hits the queen.",
   "N5xd4": "Take the d4 pawn. Your knights stand in the centre."
  },
  "quiz": {
   "before": "Bxe7",
   "q": "Black offers a trade with ...Be7. What is best?",
   "mark": [
    "e7",
    "h5"
   ],
   "options": [
    {
     "san": "Bxe7",
     "t": "Bxe7, trading bishops",
     "why": "Right. Black's king has to come to the middle, or his knight takes and you win the d4 pawn (engine: White about +0.8)."
    },
    {
     "san": "Ng3",
     "t": "Ng3, hitting the queen",
     "why": "...Qg6 and after the trades on e7 your edge is almost gone (engine: about equal)."
    },
    {
     "san": "Nxd4",
     "t": "Nxd4, taking the pawn",
     "why": "...Qxd1 trades queens, and your attack is over (engine: about equal)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are a pawn down, but your pieces are much more active and Black's king on f8 can no longer castle (engine: White about +0.7). Look for Nxe6+ to break up his pawns.",
   "q": "Why is White better a pawn down?",
   "options": [
    "Black's king cannot castle and your pieces are active",
    "Black's queen is trapped",
    "Black has no rooks"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml-qd8",
  "name": "Anderssen Attack: 8...Qd8 9.Rxe4+",
  "requires": [
   "w-ml-nxe4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Nxe4 Re1 d5 Bxd5 Qxd5 Nc3 Qd8 Rxe4+ Be7 Nxd4 f5 Rf4 O-O Nxc6 Qxd1+ Nxd1",
  "from": 15,
  "why": {
   "Rxe4+": "Take the knight with check. Black must block and you keep the initiative.",
   "Nxd4": "Win your pawn back. Material is equal and you are ahead in development.",
   "Rf4": "The rook was attacked. On f4 it stays active and looks at the f5 pawn.",
   "Nxc6": "Trade knights. After ...bxc6 Black's queenside pawns are split.",
   "Nxd1": "Take back the queen. The endgame is equal, and after ...bxc6 Black has weak pawns on c6 and c7."
  },
  "quiz": {
   "before": "Rxe4+",
   "q": "Black's queen went back to d8. The e4 knight is pinned. How do you win it back best?",
   "mark": [
    "e4",
    "e1",
    "d4"
   ],
   "options": [
    {
     "san": "Rxe4+",
     "t": "Rxe4+, with check",
     "why": "Right. The check gains time, and next Nxd4 wins back your pawn too."
    },
    {
     "san": "Nxe4",
     "t": "Nxe4",
     "why": "You get the knight, but after ...Be7 Black is solid and still a pawn up (d4) (engine: Black about +0.3)."
    },
    {
     "san": "Nxd4",
     "t": "Nxd4 first",
     "why": "...Nxd4 takes your knight, and Qxd4 fails to ...Qxd4: Black's queen on d8 guards d4. You lose a piece."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "The queens are off and the game is equal. Go after the weak c-pawns: Rc4 or Ra4, Be3, and bring your king to the centre.",
   "q": "In an endgame, where does your king belong?",
   "options": [
    "In the centre, close to the action",
    "In the corner",
    "Behind its pawns"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml5-fxg7",
  "name": "Max Lange: 7...dxc4 8.fxg7 Rg8 9.Bg5",
  "requires": [
   "w-tk-d4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5 d5 exf6 dxc4 fxg7 Rg8 Bg5",
  "from": 9,
  "why": {
   "e5": "Attack the f6 knight. This is the Max Lange Attack: you open lines against Black's king while his pieces are loose.",
   "exf6": "Take the knight. Black takes your bishop, but his kingside opens up.",
   "fxg7": "Take the g7 pawn. It attacks the h8 rook, so Black has only one good answer, and his king is stuck in the centre.",
   "Bg5": "Attack the queen on d8. Your g7 pawn is a thorn: Black cannot take it and also has to save his queen."
  },
  "quiz": {
   "before": "fxg7",
   "q": "Black took your bishop with ...dxc4. Your pawn on f6 can take on g7 and attack the h8 rook. What is the best move?",
   "mark": [
    "f6",
    "g7",
    "h8"
   ],
   "options": [
    {
     "san": "fxg7",
     "t": "fxg7, hitting the rook",
     "why": "Right. The pawn takes with a threat: the h8 rook must move, and Black's king is stuck in the centre. The engine gives you about +0.3."
    },
    {
     "san": "Qe2+",
     "t": "Qe2+, a check first",
     "why": "Black blocks with ...Be6, which develops his bishop with tempo, and the check has gained you nothing. You end up worse (engine: Black about +1.5)."
    },
    {
     "san": "Nxd4",
     "t": "Nxd4, winning the pawn back",
     "why": "...Bxd4 or ...Qxd4 and your knight is lost for a pawn (engine: Black about +6.5)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "After 8...Rg8 9.Bg5 Black has only two good answers: 9...Be7 and 9...f6 (next pieces). Everything else loses fast, for example 9...Qd5, 9...Qd6 and 9...Ne7.",
   "q": "What does 9.Bg5 attack?",
   "options": [
    "The queen on d8",
    "The knight on c6",
    "The h7 pawn"
   ],
   "answer": 0
  },
  "trap": {
   "start": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5 d5 exf6 dxc4 fxg7",
   "moves": "Qf6 gxh8=Q+ Qxh8 Re1+ Be6",
   "text": "If Black ignores the rook and plays ...Qf6?, gxh8=Q+ Qxh8 wins a whole rook for you, and Re1+ comes next (engine: about +7)."
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml5-be7",
  "name": "Max Lange: 9...Be7 10.Bxe7 Kxe7 11.Re1+",
  "requires": [
   "w-ml5-fxg7"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5 d5 exf6 dxc4 fxg7 Rg8 Bg5 Be7 Bxe7 Kxe7 Re1+ Kf6 c3 d3 Nbd2",
  "from": 17,
  "why": {
   "Bxe7": "Take the bishop that blocks the e-file. After ...Kxe7 Black can never castle.",
   "Re1+": "Check on the open e-file. Black has to move the king or block, and his king stays in the open.",
   "c3": "Hit the d4 pawn. Black's extra pawns on c4 and d4 are weak, and you win them back one by one.",
   "Nbd2": "Bring the last piece into the game. Next comes Nxc4 and your pieces are all better than his."
  },
  "quiz": {
   "before": "Bxe7",
   "q": "Black played ...Be7 to hit your bishop on g5. You want to keep your attack going. What do you do?",
   "mark": [
    "g5",
    "e7",
    "g7"
   ],
   "options": [
    {
     "san": "Bxe7",
     "t": "Bxe7, trading bishops",
     "why": "Right. Black's best answer is ...Kxe7, and then he can never castle. Re1+ gives you the initiative."
    },
    {
     "san": "Qd2",
     "t": "Qd2, protecting the bishop",
     "why": "...Bxg5 Nxg5 Rxg7 and your g7 pawn is gone: Black is a pawn up and you have lost your attack (engine: Black about +1.5)."
    },
    {
     "san": "Qc1",
     "t": "Qc1, protecting the bishop",
     "why": "...Rxg7 and the g7 pawn falls. You are worse (engine: Black about +1.8)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "After 11.Re1+ Black's best is 11...Kf6, and you play c3 and Nbd2. If he blocks with 11...Be6, play Re4, hitting the d4 pawn. If 10...Nxe7 instead, Qxd4 Qxd4 Nxd4 Rxg7 and you are fine.",
   "q": "Why is it good that Black's king takes on e7?",
   "options": [
    "He can never castle and his king is in the open",
    "It loses the queen",
    "It wins a pawn for you"
   ],
   "answer": 0
  },
  "trap": {
   "start": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5 d5 exf6 dxc4 fxg7 Rg8 Bg5 Be7 Bxe7",
   "moves": "Qxe7 Nxd4 Be6 Nxc6 bxc6 Nc3",
   "text": "If Black takes back with the queen, Nxd4 wins the d4 pawn back and hits the c6 knight and the e6 square at once. You are clearly better (engine: about +2)."
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml5-f6",
  "name": "Max Lange: 9...f6 10.Re1+ Kf7 11.Bh6",
  "requires": [
   "w-ml5-fxg7"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5 d5 exf6 dxc4 fxg7 Rg8 Bg5 f6 Re1+ Kf7 Bh6 Re8 Nbd2 Rxe1+ Nxe1",
  "from": 17,
  "why": {
   "Re1+": "Check on the e-file before Black can fix his king. If ...Be7, Bxf6 wins a pawn and keeps the attack.",
   "Bh6": "Move the bishop away from the f6 pawn and guard your g7 pawn.",
   "Nbd2": "Bring the knight in. It hits the c4 pawn and, with the e-file open, makes you the one with the play.",
   "Nxe1": "Take back with the knight. Black's king is still stuck, and you will win the c4 pawn next."
  },
  "quiz": {
   "before": "Re1+",
   "q": "Black answered with ...f6, attacking your bishop on g5. How do you keep the initiative?",
   "mark": [
    "g5",
    "f6",
    "e1"
   ],
   "options": [
    {
     "san": "Re1+",
     "t": "Re1+, a check first",
     "why": "Right. The check forces the king to move, and then Bh6 keeps your g7 pawn and your attack."
    },
    {
     "san": "Bh4",
     "t": "Bh4, keeping the bishop",
     "why": "...Rxg7 wins your g7 pawn, and your attack is over (engine: Black about +0.6)."
    },
    {
     "san": "Bxf6",
     "t": "Bxf6, taking the pawn",
     "why": "...Qxf6 and Black has won the bishop for a pawn."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Your g7 pawn and the open e-file are the problem for Black. Win the c4 pawn back with Nxc4 and your pieces will be better. If Black blocks with ...Be7, Bxf6 wins a pawn.",
   "q": "Why play Re1+ before moving the bishop?",
   "options": [
    "The check gains a move, so you can save the bishop next",
    "To win the queen",
    "It stops all of Black's pieces"
   ],
   "answer": 0
  },
  "trap": {
   "start": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5 d5 exf6 dxc4 fxg7 Rg8 Bg5 f6 Re1+",
   "moves": "Be7 Bxf6 Kf7 Bxe7 Nxe7 Re4",
   "text": "If Black blocks with ...Be7?, Bxf6 wins a pawn and keeps the g7 pawn alive: Black's king is naked (engine: about +4)."
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml5-qd5",
  "name": "Max Lange: 9...Qd5? 10.Re1+",
  "requires": [
   "w-ml5-fxg7"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5 d5 exf6 dxc4 fxg7 Rg8 Bg5 Qd5 Re1+ Be6 Nc3 Qf5 Ne4 Be7",
  "from": 17,
  "why": {
   "Re1+": "Check first. Black's queen on d5 attacks your bishop, but the check comes first and forces him to block or move the king.",
   "Nc3": "Hit the queen with tempo. ...dxc3 fails to Qxd5, because the e6 bishop is pinned.",
   "Ne4": "Bring the knight to the centre. It guards your g5 bishop and f6, and it attacks the c5 bishop."
  },
  "quiz": {
   "before": "Re1+",
   "q": "Black put his queen on d5, attacking your g5 bishop. What do you do?",
   "mark": [
    "d5",
    "g5",
    "e1"
   ],
   "options": [
    {
     "san": "Re1+",
     "t": "Re1+, check first",
     "why": "Right. Black has to block, and after ...Be6 Nc3 hits the queen with tempo. You are far ahead (engine: about +5)."
    },
    {
     "san": "Kh1",
     "t": "Kh1, a quiet move",
     "why": "The bishop on g5 is attacked, and you gave Black time to play ...Rxg7 or ...Be6. You throw away your advantage."
    },
    {
     "san": "b3",
     "t": "b3, attacking the c4 pawn",
     "why": "...Be6 and Black has time to bring his pieces out. You gave up your advantage for nothing (engine: about equal)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Black's king has no safe home and you have the open e-file and the g7 pawn. After ...Qd5 you are winning: Re1+ and Nc3 hit with tempo. 9...Qd6 and 9...Ne7 also lose.",
   "q": "After 10.Re1+ Be6 11.Nc3, why can't Black take the knight?",
   "options": [
    "Qxd5 wins the queen, because the bishop on e6 is pinned",
    "The knight is protected twice",
    "It is protected by the king"
   ],
   "answer": 0
  },
  "trap": {
   "start": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5 d5 exf6 dxc4 fxg7 Rg8 Bg5",
   "moves": "Qd6 Re1+ Be6 Nbd2 Qd5 Ne4 Be7 Bf6",
   "text": "9...Qd6? loses too: Re1+ Be6 Nbd2 and the knight jumps to e4 with a winning attack (engine: about +4)."
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml5-ne7",
  "name": "Max Lange: 9...Ne7? 10.Nbd2",
  "requires": [
   "w-ml5-fxg7"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5 d5 exf6 dxc4 fxg7 Rg8 Bg5 Ne7 Nbd2 Bf5 Re1 h6 Bh4 Qd7 Qe2",
  "from": 17,
  "why": {
   "Nbd2": "Bring the last piece out. The e7 knight is pinned to the queen by your g5 bishop, so Black cannot move it.",
   "Re1": "Pile up on the pinned e7 knight. It is attacked twice, and Black's pieces are tied to it.",
   "Bh4": "Keep the pin. The bishop stays on the diagonal and Black's queen and knight are tied up.",
   "Qe2": "Add a third attacker on e7. Black's pieces are tied up and you are winning (engine: about +5)."
  },
  "quiz": {
   "before": "Nbd2",
   "q": "Black blocked with ...Ne7, but your bishop on g5 pins it to the queen. How do you add pressure?",
   "mark": [
    "g5",
    "e7",
    "d8"
   ],
   "options": [
    {
     "san": "Nbd2",
     "t": "Nbd2, a new attacker",
     "why": "Right. The knight comes into play, and Nxc4 and Re1 are coming. The pinned knight on e7 cannot move, so Black is in deep trouble (engine: about +5)."
    },
    {
     "san": "b4",
     "t": "b4, hitting the bishop",
     "why": "...cxb3 e.p. and Black gets time while your pieces are still at home. You throw away most of your advantage (engine: only about +1.2)."
    },
    {
     "san": "c3",
     "t": "c3, hitting d4",
     "why": "...Rxg7 and Black's rook takes your g7 pawn. You are only a little better (engine: about +1.4)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "The knight on e7 is pinned and Black's pieces are tied up. Keep adding attackers: Nbd2, Re1, Qe2. Black cannot hold the e7 knight and his king.",
   "q": "Why can't Black move the e7 knight?",
   "options": [
    "It is pinned to the king",
    "It is protected by a pawn",
    "It is on the edge"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml-ng4",
  "name": "Max Lange: 6...Ng4 7.Bf4",
  "requires": [
   "w-ml5-fxg7"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5 Ng4 Bf4 d6 exd6 Bxd6 Re1+ Kf8 Bxd6+ Qxd6 h3",
  "from": 11,
  "why": {
   "Bf4": "Protect e5 and develop. The g4 knight is offside, and Black's d4 pawn is weak.",
   "exd6": "Take on d6 and open the e-file towards Black's king.",
   "Re1+": "Check while the king is in the centre. After ...Kf8 Black can never castle.",
   "Bxd6+": "Trade bishops with check.",
   "h3": "Kick the knight away from g4. Then you win back d4 and use the open e-file."
  },
  "quiz": {
   "before": "Bf4",
   "q": "Black's knight jumped to g4, attacking e5. Bxf7+ looks tempting here. What is best?",
   "mark": [
    "g4",
    "e5",
    "f7"
   ],
   "options": [
    {
     "san": "Bf4",
     "t": "Bf4, protecting e5",
     "why": "Right. Your pieces are better, Black's knight is offside, and the d4 pawn is weak (engine: White +0.6)."
    },
    {
     "san": "Bxf7+",
     "t": "Bxf7+ Kxf7 Ng5+ and Qxg4",
     "why": "You win back the piece and a pawn, but after ...d5 Black has the centre and two strong bishops. Your advantage is gone."
    },
    {
     "san": "h3",
     "t": "h3, kicking the knight at once",
     "why": "...Ngxe5 Nxe5 Nxe5 and Black has won two pawns, with a good position (engine: Black about +0.9)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Black's king is stuck on f8. Bring the b1 knight into the game (Nbd2-b3 or Nbd2-e4), win back the d4 pawn and use the open e-file.",
   "q": "Why can't Black castle after ...Kf8?",
   "options": [
    "His king has already moved",
    "Your rook attacks f8",
    "His rook has moved"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml-ng4-oo",
  "name": "Max Lange: 6...Ng4 7.Bf4 O-O 8.h3",
  "requires": [
   "w-ml-ng4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5 Ng4 Bf4 O-O h3 Nh6 Bxh6 gxh6 c3 dxc3 Nxc3 d6 Ne4",
  "from": 13,
  "why": {
   "h3": "Ask the g4 knight at once. If it takes on e5 instead of going back, Black loses a knight for a pawn.",
   "Bxh6": "Take the knight. The g-pawn takes back, and the pawns in front of Black's king are broken.",
   "c3": "Challenge the d4 pawn. After ...dxc3 Nxc3 your last knight is out.",
   "Nxc3": "Take back with the knight. Both knights and your bishop are now active.",
   "Ne4": "Bring the knight to the centre: it hits the c5 bishop."
  },
  "quiz": {
   "before": "h3",
   "q": "Black castled, and his knight on g4 hits e5. What is best?",
   "mark": [
    "g4",
    "e5"
   ],
   "options": [
    {
     "san": "h3",
     "t": "h3, attacking the knight",
     "why": "Right. The knight has to choose, and if it goes back to h6 your bishop takes it (engine: White about +0.6)."
    },
    {
     "san": "c3",
     "t": "c3, attacking d4",
     "why": "...d6 hits e5 and the centre opens for Black. Your edge is gone (engine: about equal)."
    },
    {
     "san": "Re1",
     "t": "Re1, guarding e5",
     "why": "...d5 hits your bishop and Black takes over the centre (engine: Black about +0.8)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are a pawn down, but the pawns in front of Black's king are broken and your pieces are active (engine: White about +0.5). If ...Bf5, take the bishop on c5 and play Qb3, hitting b7.",
   "q": "What did you get for the pawn?",
   "options": [
    "Black's king lost its pawn cover and your pieces are active",
    "Black's king is stuck in the centre",
    "Black's queen is trapped"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml-ng4-be7",
  "name": "Max Lange: 6...Ng4 7.Bf4 d6 8.exd6 Bxd6 9.Re1+ Be7",
  "requires": [
   "w-ml-ng4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5 Ng4 Bf4 d6 exd6 Bxd6 Re1+ Be7 h3 Nf6 Bb5 O-O Bxc6 bxc6 Nxd4 Qd7 Nc3",
  "from": 17,
  "why": {
   "h3": "Ask the knight at once. Taking on f2 would cost Black a knight for a pawn.",
   "Bb5": "Pin the c6 knight, which guards d4.",
   "Bxc6": "Take the knight that guards d4. Black gets doubled c-pawns.",
   "Nxd4": "Win the pawn back. The knight also hits the c6 pawn.",
   "Nc3": "Develop the last knight. Black's queenside pawns are weak."
  },
  "quiz": {
   "before": "Bxc6",
   "q": "Black castled. How do you win the d4 pawn back?",
   "mark": [
    "c6",
    "d4"
   ],
   "options": [
    {
     "san": "Bxc6",
     "t": "Bxc6, taking the defender",
     "why": "Right. Black takes back, and Nxd4 wins the pawn back (engine: White about +0.7)."
    },
    {
     "san": "c3",
     "t": "c3, attacking d4",
     "why": "...Bd6 offers a trade of bishops and your edge is gone (engine: about equal)."
    },
    {
     "san": "Bg5",
     "t": "Bg5, hitting the f6 knight",
     "why": "...h6 Bh4 Bd7 and Black is fine (engine: about equal)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Material is level, and Black's pawns on a7, c7 and c6 are weak. Aim your pieces at them (engine: White about +0.7).",
   "q": "Which pawns are weak?",
   "options": [
    "Black's a- and c-pawns",
    "Black's kingside pawns",
    "Your b- and c-pawns"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml-bb4",
  "name": "Two Knights: 5...Bb4 6.e5",
  "requires": [
   "w-tk-d4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bb4 e5 d5 Bb5 Ne4 Nxd4 Bd7 Bxc6 bxc6 f3",
  "from": 9,
  "why": {
   "e5": "Same idea as against ...Bc5: kick the f6 knight.",
   "Bb5": "Pin the c6 knight, which guards d4. Next you take back d4 with the knight.",
   "Nxd4": "Win your pawn back. Material is equal and the c6 knight is pinned.",
   "Bxc6": "Trade on c6 to give Black weak, doubled c-pawns.",
   "f3": "Kick the e4 knight. It has to run, and Black's pieces are tangled."
  },
  "quiz": {
   "before": "Bb5",
   "q": "Black played ...d5, attacking your bishop. What do you play?",
   "mark": [
    "c4",
    "d5",
    "c6"
   ],
   "options": [
    {
     "san": "Bb5",
     "t": "Bb5, pinning the c6 knight",
     "why": "Right. The c6 knight guards d4, so pinning it lets you win the pawn back with Nxd4."
    },
    {
     "san": "exf6",
     "t": "exf6, taking the knight",
     "why": "...dxc4 and Black has two bishops and the d4 pawn. About equal (engine: about 0.0)."
    },
    {
     "san": "Bd3",
     "t": "Bd3, keeping the bishop",
     "why": "...Ne4 and the knight is strong in the centre. The bishop on d3 blocks your queen and Black is comfortable (engine: Black about +0.2)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Black's c-pawns are weak. Play c3, Nd2 and f4, and go after the c6 and c7 pawns later.",
   "q": "Why is f3 strong here?",
   "options": [
    "It kicks the e4 knight, which has to run",
    "It protects your king",
    "It wins the d5 pawn"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-tk-nxe4",
  "name": "Two Knights: 4...Nxe4 5.dxe5",
  "requires": [
   "w-tk-d4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 Nxe4 dxe5 Bc5 Qd5 Bxf2+ Kf1 O-O Qxe4",
  "from": 7,
  "why": {
   "dxe5": "Take back the pawn. Now Black's e4 knight has no pawn to support it.",
   "Qd5": "A triple attack: the queen hits the e4 knight, the c5 bishop and f7 (Qxf7 would be mate).",
   "Kf1": "Step aside. Your king is a little exposed, but you are about to win a piece.",
   "Qxe4": "Take the knight. You are a piece up for a pawn."
  },
  "quiz": {
   "before": "Qd5",
   "q": "Black played ...Bc5. Look at the e4 knight, the c5 bishop and f7. Which move attacks them all?",
   "mark": [
    "e4",
    "c5",
    "f7"
   ],
   "options": [
    {
     "san": "Qd5",
     "t": "Qd5",
     "why": "Right. The queen attacks e4, c5 and f7 together. Black can't hold everything and loses a piece (engine: White about +6)."
    },
    {
     "san": "O-O",
     "t": "O-O, castling first",
     "why": "It is fine, but Black holds on and you only keep an edge (engine: about +1.8, against +5.7). It misses winning a piece."
    },
    {
     "san": "Qe2",
     "t": "Qe2, hitting the knight",
     "why": "...d5 protects the knight and Black is fine (engine: Black about +0.3). Qd5 was much stronger."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are a piece up: develop (Nc3, Be3), tuck your king away and trade pieces. Black's better 5th moves are 5...d5 (then Bxd5 wins a pawn, because ...Qxd5?? Qxd5 loses the queen) and 5...d6 (then Bxf7+ Kxf7 Qd5+ wins the knight back).",
   "q": "What does Qd5 attack?",
   "options": [
    "The e4 knight, the c5 bishop and f7",
    "The a8 rook and the b7 pawn",
    "Only the e4 knight"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-tk-d5",
  "name": "Two Knights: 4...d5 5.exd5",
  "requires": [
   "w-tk-d4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 d5 exd5 Nxd5 O-O Be6 Bb5 exd4 Nxd4 Qd7 Bxc6 bxc6 Nxe6",
  "from": 7,
  "why": {
   "exd5": "Take the pawn. Black opened the centre before he was ready.",
   "O-O": "Castle. Black's king is still in the middle, and the e-file will open soon.",
   "Bb5": "Pin the c6 knight, which defends d4 and e5.",
   "Nxd4": "Take back and hit the e6 bishop and the c6 knight.",
   "Bxc6": "Trade on c6 to break up Black's pawns.",
   "Nxe6": "Take the bishop. Black's pawns are a mess and his king has no safe home."
  },
  "quiz": {
   "before": "O-O",
   "q": "Black's knight took back on d5. dxe5 looks natural here. What is simplest and strongest?",
   "mark": [
    "d5",
    "e8",
    "g1"
   ],
   "options": [
    {
     "san": "O-O",
     "t": "O-O, castling",
     "why": "Right. Your king is safe, and the rook comes to e1 against Black's king in the centre (engine: White +1.2)."
    },
    {
     "san": "Bxd5",
     "t": "Bxd5, taking the knight",
     "why": "...Qxd5 and Black's queen is great in the centre. You traded your best bishop for a knight and lost your edge (engine: Black about +0.6)."
    },
    {
     "san": "Nc3",
     "t": "Nc3, challenging the knight",
     "why": "...Nxc3 bxc3 and your pawns are damaged. Black is fine (engine: only about +0.2)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Black has broken pawns and his king is in the centre. Play Re1, Qe2 or Qh5+, and look for checks on the e-file.",
   "q": "What is the main problem in Black's position?",
   "options": [
    "His king is in the centre and his pawns are broken",
    "He is a rook down",
    "His queen is trapped"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-bc5-ml",
  "name": "3...Bc5: 4.O-O Nf6 5.d4 (the Max Lange again)",
  "requires": [
   "w-trunk"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d4 exd4 e5 d5 exf6 dxc4 fxg7 Rg8 Bg5",
  "from": 5,
  "why": {
   "O-O": "Castle first. Your king is safe and the rook can come to e1.",
   "d4": "Strike in the centre at once. If ...exd4, e5 gives you the Max Lange Attack.",
   "e5": "Kick the f6 knight: the Max Lange.",
   "exf6": "Take the knight. The e-file opens towards Black's king.",
   "fxg7": "Take the g7 pawn and attack the h8 rook. Black has only one good answer, ...Rg8.",
   "Bg5": "Attack the queen. This is exactly the same position as in your Two Knights line: Black's only good moves are now ...Be7 and ...f6."
  },
  "quiz": {
   "before": "O-O",
   "q": "Black played 3...Bc5. Many players try to attack f7 or e5 at once. What is best?",
   "mark": [
    "f7",
    "e5",
    "c5"
   ],
   "options": [
    {
     "san": "O-O",
     "t": "O-O, then d4",
     "why": "Right. Get the king safe first, then open the centre with d4."
    },
    {
     "san": "Ng5",
     "t": "Ng5, attacking f7",
     "why": "...Qxg5. The knight was not protected, and you just lose it."
    },
    {
     "san": "Nxe5",
     "t": "Nxe5, taking the pawn",
     "why": "...Nxe5 and you are a piece down. The d4 fork does not work: ...Bb4+ comes with check, and then the knight takes your c4 bishop."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "After 5...exd4 6.e5 d5 7.exf6 dxc4 8.fxg7 Rg8 9.Bg5 you play the Max Lange pieces. Black's other answers: 5...Bxd4 (next piece). Watch for mistakes: 5...Nxe4? 6.dxc5 wins a piece, and after 5...Nxd4 6.Nxe5 you are better (engine: about +0.9).",
   "q": "After 5.d4 Nxe4?, what wins material?",
   "options": [
    "dxc5, taking the bishop",
    "Bxf7+",
    "Re1"
   ],
   "answer": 0
  },
  "group": "Against 3...Bc5"
 },
 {
  "id": "w-bc5-bxd4",
  "name": "3...Bc5: 5...Bxd4 6.Nxd4 Nxd4 7.Bg5",
  "requires": [
   "w-bc5-ml"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d4 Bxd4 Nxd4 Nxd4 Bg5 d6 f4 Qe7 f5",
  "from": 9,
  "why": {
   "Nxd4": "Take the bishop. Black takes back and is a pawn up, but you get open lines.",
   "Bg5": "Pin the f6 knight to the queen. Next comes f4 and the f-file opens.",
   "f4": "Push the f-pawn to open the f-file against f6 and f7. This is what you gave the pawn for.",
   "f5": "Gain space and keep Black's c8 bishop locked in."
  },
  "quiz": {
   "before": "f4",
   "q": "You are a pawn down. Black's knight sits on d4. How do you get play for the pawn?",
   "mark": [
    "f2",
    "f6",
    "d4"
   ],
   "options": [
    {
     "san": "f4",
     "t": "f4, opening the f-file",
     "why": "Right. Your rook joins the attack on f6 and f7. The game is about equal."
    },
    {
     "san": "Bh4",
     "t": "Bh4, keeping the pin",
     "why": "Too slow: ...Be6 and Black trades your strong c4 bishop. He keeps the extra pawn (engine: Black about +0.7)."
    },
    {
     "san": "c3",
     "t": "c3, kicking the knight",
     "why": "...Ne6 hits your bishop on g5 and Black is comfortable a pawn up (engine: Black about +0.9)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Kick the d4 knight with c3, bring your knight to d2 and f3, and use the f-file. If Black plays 8...Bg4 instead of 8...Qe7, Bxf6 Bxd1 Bxd8 Rxd8 Rxd1 leads to an endgame with two pieces against a rook: about equal.",
   "q": "What do you get for the pawn?",
   "options": [
    "The open f-file, active bishops and pressure on f6 and f7",
    "An extra pawn",
    "A won endgame"
   ],
   "answer": 0
  },
  "group": "Against 3...Bc5"
 },
 {
  "id": "w-bc5-d6",
  "name": "3...Bc5: 4...d6 5.c3",
  "requires": [
   "w-bc5-ml"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Bc5 O-O d6 c3 Nf6 d4 exd4 cxd4 Bb6 Nc3 O-O h3",
  "from": 7,
  "why": {
   "c3": "Prepare d4. With c3 you can take back on d4 with a pawn and keep a big centre.",
   "d4": "Build the centre and hit e5.",
   "cxd4": "Take back with the pawn: two strong centre pawns on d4 and e4.",
   "Nc3": "Develop and protect e4.",
   "h3": "Stop ...Bg4, which would pin your knight and add pressure to d4."
  },
  "quiz": {
   "before": "c3",
   "q": "Black played the quiet 4...d6. What is the best way to prepare d4?",
   "mark": [
    "d4",
    "c5",
    "c3"
   ],
   "options": [
    {
     "san": "c3",
     "t": "c3, then d4",
     "why": "Right. Next d4 builds a big centre, and the c3 pawn will take back on d4."
    },
    {
     "san": "Ng5",
     "t": "Ng5, attacking f7",
     "why": "...Qxg5. You win the piece back with d4, but the trades leave Black's queen active and you have lost time (engine: Black +0.6)."
    },
    {
     "san": "d4",
     "t": "d4 right now",
     "why": "d4 is covered by the c6 knight and the c5 bishop. ...Nxd4 and you have lost a pawn (engine: Black about +1.0)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have the bigger centre. Play Re1 and Be3, and push d5 or e5 when it gains space or wins a piece. If ...Na5, keep your bishop with Bd3 or Bb5. Black's other fifth moves (...h6, ...a6, ...Bb6, ...Qe7, ...Bg4) and the reply 9...Nxe4 have their own pieces.",
   "q": "Why play h3?",
   "options": [
    "To stop ...Bg4 pinning your knight",
    "To start a kingside pawn storm",
    "To make room for the queen"
   ],
   "answer": 0
  },
  "group": "Against 3...Bc5"
 },
 {
  "id": "w-it-d6",
  "name": "3...d6 4.Nc3 Bg4 5.h3 (Legal's trap)",
  "requires": [
   "w-trunk"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 d6 Nc3 Bg4 h3 Bh5 Nxe5 Nxe5 Qxh5 Nxc4 Qb5+ c6 Qxc4",
  "from": 5,
  "why": {
   "Nc3": "Develop and protect e4.",
   "h3": "Ask the bishop a question: take on f3 or go back. If it goes to h5, a trick appears.",
   "Nxe5": "A real tactic. If ...Bxd1, Bxf7+ Ke7 Nd5 is mate. If ...Nxe5, Qxh5 wins the bishop back with an extra pawn.",
   "Qxh5": "Take the bishop. Now the queen and bishop both hit f7.",
   "Qb5+": "Check, and the queen also attacks the knight on c4: a fork.",
   "Qxc4": "Win the knight back. You are a clean pawn up."
  },
  "quiz": {
   "before": "Nxe5",
   "q": "Black's bishop went back to h5. Be2 looks safe here. Is there a tactic?",
   "mark": [
    "e5",
    "h5",
    "f7"
   ],
   "options": [
    {
     "san": "Nxe5",
     "t": "Nxe5!",
     "why": "Right. ...Bxd1 runs into Bxf7+ Ke7 Nd5 mate, and ...Nxe5 Qxh5 leaves you a pawn up (engine: White +2)."
    },
    {
     "san": "Be2",
     "t": "Be2, breaking the pin",
     "why": "It is safe, but it misses winning a pawn with a great position."
    },
    {
     "san": "d3",
     "t": "d3, protecting e4",
     "why": "Solid, but ...Na5 or ...Nf6 and Black is fine (engine: about +0.4). The tactic Nxe5 was much better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are a pawn up with a good position. Castle, play d3 and develop. Trade pieces when you can: one extra pawn is enough to win the endgame.",
   "q": "In Legal's trap, why can White give up the queen?",
   "options": [
    "Bxf7+ and Nd5 give mate first",
    "The queen was attacked anyway",
    "Black has no rooks"
   ],
   "answer": 0
  },
  "trap": {
   "start": "e4 e5 Nf3 Nc6 Bc4 d6 Nc3 Bg4 h3 Bh5 Nxe5",
   "moves": "Bxd1 Bxf7+ Ke7 Nd5#",
   "text": "Legal's trap: if Black grabs your queen with ...Bxd1, Bxf7+ Ke7 Nd5 is mate. Your two knights and bishop do it all."
  },
  "group": "Other replies to 1...e5"
 },
 {
  "id": "w-it-nd4",
  "name": "3...Nd4 4.Nxd4 (never Nxe5)",
  "requires": [
   "w-trunk"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nd4 Nxd4 exd4 O-O Nf6 Re1 d6 c3",
  "from": 5,
  "why": {
   "Nxd4": "Take the knight. Black's pawn comes to d4, where it can be attacked.",
   "O-O": "Castle; the rook comes to e1 to support e4 and e5.",
   "Re1": "Defend e4 and get ready for c3 or e5.",
   "c3": "Attack the d4 pawn. Black's knight trip cost him time, and d4 is weak."
  },
  "quiz": {
   "before": "Nxd4",
   "q": "Black played 3...Nd4 and left e5 unprotected. Which move is best?",
   "mark": [
    "d4",
    "e5",
    "f7"
   ],
   "options": [
    {
     "san": "Nxd4",
     "t": "Nxd4",
     "why": "Right. You trade off the strong knight and Black's d4 pawn becomes a target (engine: White about +1.3)."
    },
    {
     "san": "Nxe5",
     "t": "Nxe5, taking the free pawn",
     "why": "It's a trap: ...Qg5! attacks your e5 knight and g2 at once. After the natural Nxf7?? comes ...Qxg2 and you are lost, and even with the best play you are worse (engine: Black about +0.7)."
    },
    {
     "san": "Bxf7+",
     "t": "Bxf7+ Kxf7 Nxe5+",
     "why": "You get two pawns for your bishop and the king just walks back. A bishop is worth more than two pawns here (engine: Black about +0.9)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Black's d4 pawn is weak and his knight move cost time. Play c3 and take on d4 to get a big centre. Never grab e5 with the knight while ...Qg5 is possible.",
   "q": "Why is Nxe5 bad after 3...Nd4?",
   "options": [
    "...Qg5 attacks the knight and g2 at the same time",
    "It loses the queen at once",
    "It is illegal"
   ],
   "answer": 0
  },
  "trap": {
   "start": "e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5",
   "moves": "Qg5 Nxf7 Qxg2 Rf1 Qxe4+ Be2 Nf3#",
   "text": "The Blackburne Shilling trap: after Nxe5? Qg5 Nxf7?? Qxg2 Rf1 Qxe4+ Be2 Nf3 is mate. Just take on d4 instead."
  },
  "group": "Other replies to 1...e5"
 },
 {
  "id": "w-phil",
  "name": "Philidor: 2...d6 3.d4",
  "requires": [
   "w-trunk"
  ],
  "moves": "e4 e5 Nf3 d6 d4 exd4 Nxd4 Nf6 Nc3 Be7 Bf4 O-O Qd2",
  "from": 3,
  "why": {
   "d4": "Hit e5 at once. ...d6 is passive, so open the centre for your faster pieces.",
   "Nxd4": "Take back with the knight. It stands well in the centre and you keep more space.",
   "Nc3": "Develop and protect e4.",
   "Bf4": "Develop the bishop actively, aiming at d6.",
   "Qd2": "Connect your rooks. Next you can castle long and push your kingside pawns."
  },
  "quiz": {
   "before": "d4",
   "q": "Black played the quiet 2...d6. What is the most active answer?",
   "mark": [
    "e5",
    "d2"
   ],
   "options": [
    {
     "san": "d4",
     "t": "d4, hitting e5",
     "why": "Right. You open the centre while you are ahead in development, and gain space."
    },
    {
     "san": "Nc3",
     "t": "Nc3, just developing",
     "why": "Fine but slow. Black gets ...Nf6, ...Be7 and ...O-O with a solid position. d4 gives you more (engine: about +0.3 against +0.5)."
    },
    {
     "san": "c3",
     "t": "c3, preparing d4",
     "why": "Too slow. After ...Nf6 Black hits e4 at once and you have lost time (engine: about +0.2)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have more space. Castle long and attack with f3, g4 and h4, or castle short and play f4. Black is solid but passive.",
   "q": "What does Black's ...d6 do to his position?",
   "options": [
    "It makes it solid but passive",
    "It wins a pawn",
    "It attacks your king"
   ],
   "answer": 0
  },
  "group": "Other replies to 1...e5"
 },
 {
  "id": "w-phil-bg4",
  "name": "Philidor: 3...Bg4 4.dxe5",
  "requires": [
   "w-phil"
  ],
  "moves": "e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3",
  "from": 5,
  "why": {
   "dxe5": "Take on e5. If ...dxe5, Qxd8+ Kxd8 and Nxe5 wins a pawn.",
   "Qxf3": "Take back with the queen. Now the queen and bishop can aim at f7.",
   "Bc4": "Aim at f7: the threat is Qxf7+.",
   "Qb3": "A double attack on f7 and b7. Black can't defend both."
  },
  "quiz": {
   "before": "Qb3",
   "q": "Black blocked your queen with ...Nf6. Look at f7 and b7. What now?",
   "mark": [
    "f7",
    "b7"
   ],
   "options": [
    {
     "san": "Qb3",
     "t": "Qb3, hitting f7 and b7",
     "why": "Right. Black can defend only one of them. You win a pawn with a big lead (engine: White about +3)."
    },
    {
     "san": "O-O",
     "t": "O-O, castling",
     "why": "Safe, but ...Bc5 and Black develops. You let him off the hook (engine: about +0.9)."
    },
    {
     "san": "Qg3",
     "t": "Qg3, hitting e5 and g7",
     "why": "...Nxe4 and Black takes your centre pawn. You win e5 back, but your big chance is gone (engine: about +0.4)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "After Qb3 Black cannot hold both f7 and b7: take whichever pawn is safe (Qxb7 or Bxf7+), keep developing (Nc3, Bg5, O-O) and don't rush.",
   "q": "Why couldn't Black take back on e5 with the pawn at move 4?",
   "options": [
    "Qxd8+ Kxd8 Nxe5 wins a pawn",
    "It was illegal",
    "It hangs the rook"
   ],
   "answer": 0
  },
  "group": "Other replies to 1...e5"
 },
 {
  "id": "w-phil-nf6",
  "name": "Philidor: 3...Nf6 4.dxe5 Nxe4 5.Qd5",
  "requires": [
   "w-phil"
  ],
  "moves": "e4 e5 Nf3 d6 d4 Nf6 dxe5 Nxe4 Qd5 Nc5 Bg5",
  "from": 5,
  "why": {
   "dxe5": "Take on e5. If ...dxe5, you trade queens and Black loses the right to castle.",
   "Qd5": "Attack the e4 knight. The threat exd6 also hangs over Black.",
   "Bg5": "Hit the queen. Black must deal with it, and you keep the pressure on d6."
  },
  "quiz": {
   "before": "Qd5",
   "q": "Black's knight took on e4. What is the strongest move?",
   "mark": [
    "e4",
    "d6"
   ],
   "options": [
    {
     "san": "Qd5",
     "t": "Qd5, attacking the knight",
     "why": "Right. The knight has to move, and then Bg5 and exd6 leave you better (engine: White about +0.6)."
    },
    {
     "san": "exd6",
     "t": "exd6",
     "why": "...Bxd6 and Black develops with a good game. Qd5 asks harder questions (engine: about +0.1)."
    },
    {
     "san": "Bd3",
     "t": "Bd3, hitting the knight",
     "why": "...Nc5 and Black is fine. The bishop does less on d3 than the queen does on d5 (engine: about +0.2)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "After ...Be7 exd6, you get the better pawns and a lead in development. Castle long or short and use the half-open d-file.",
   "q": "What did Qd5 attack?",
   "options": [
    "The e4 knight",
    "The a8 rook",
    "The h7 pawn"
   ],
   "answer": 0
  },
  "group": "Other replies to 1...e5"
 },
 {
  "id": "w-petrov",
  "name": "Petrov: 2...Nf6 3.Nxe5 d6 4.Nf3",
  "requires": [
   "w-trunk"
  ],
  "moves": "e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 Nc3 Nxc3 dxc3 Be7 Be3 O-O Qd2",
  "from": 3,
  "why": {
   "Nxe5": "Take the pawn. Black usually plays ...d6 first and only then takes e4.",
   "Nf3": "Retreat to the safe square. The knight can't stay on e5.",
   "Nc3": "Offer to trade the e4 knight and develop quickly.",
   "dxc3": "Take back towards the centre: the d-file opens and your c1 bishop is free.",
   "Be3": "Develop. Next Qd2 and O-O-O.",
   "Qd2": "Connect the rooks and get ready to castle long."
  },
  "quiz": {
   "before": "Nf3",
   "q": "Black played ...d6, attacking your knight on e5. What do you play?",
   "mark": [
    "e5",
    "f7"
   ],
   "options": [
    {
     "san": "Nf3",
     "t": "Nf3, back to safety",
     "why": "Right. Then Black takes e4 and you continue with Nc3 or d4. A simple, healthy position."
    },
    {
     "san": "Nxf7",
     "t": "Nxf7, sacrificing",
     "why": "Kxf7 and you have two pawns for a knight. Black's king is fine and he is better (engine: Black about +0.7)."
    },
    {
     "san": "d4",
     "t": "d4, protecting the knight with a pawn",
     "why": "...dxe5 dxe5 Nxe4: you have given a knight for a pawn."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Castle long and push your kingside pawns (h4, g4). The position is simple and your attack comes faster.",
   "q": "With kings on opposite sides, what do you usually do?",
   "options": [
    "Push the pawns in front of his king",
    "Push the pawns in front of your own king",
    "Trade all the pieces"
   ],
   "answer": 0
  },
  "group": "Other replies to 1...e5"
 },
 {
  "id": "w-petrov-nxe4",
  "name": "Petrov: 3...Nxe4? 4.Qe2",
  "requires": [
   "w-petrov"
  ],
  "moves": "e4 e5 Nf3 Nf6 Nxe5 Nxe4 Qe2 Qe7 Qxe4 d6 d4 dxe5 dxe5",
  "from": 5,
  "why": {
   "Qe2": "Attack the knight on the e-file. If it moves, Nc6+ is a discovered check that wins Black's queen.",
   "Qxe4": "Take the knight.",
   "d4": "Protect the knight on e5, which is pinned against your queen.",
   "dxe5": "Take back. You are a clean pawn up."
  },
  "quiz": {
   "before": "Qe2",
   "q": "Black copied you and took e4 at once. How do you punish it?",
   "mark": [
    "e4",
    "e8"
   ],
   "options": [
    {
     "san": "Qe2",
     "t": "Qe2, attacking along the e-file",
     "why": "Right. If the knight runs, Nc6+ (discovered check) wins the queen. Black must give back the pawn."
    },
    {
     "san": "Qf3",
     "t": "Qf3, attacking the knight and f7",
     "why": "...Ng5 and Black's knight gets away with tempo on your queen. You have lost your advantage (engine: Black about +0.3)."
    },
    {
     "san": "d4",
     "t": "d4, taking the centre",
     "why": "...d5 and Black's knight on e4 is strong (engine: about +0.2). Qe2 punishes him much harder."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are a pawn up. Queens may come off; that's fine. Develop (Bb5+, Nc3, Bf4) and trade pieces: an extra pawn wins endgames.",
   "q": "What happens if Black moves his e4 knight after Qe2?",
   "options": [
    "Nc6+ is a discovered check and wins his queen",
    "Nothing",
    "Qxe4 is mate"
   ],
   "answer": 0
  },
  "trap": {
   "start": "e4 e5 Nf3 Nf6 Nxe5 Nxe4 Qe2",
   "moves": "Nf6 Nc6+",
   "text": "If the knight runs (here ...Nf6), Nc6+ is a discovered check from your queen, and the knight also attacks Black's queen on d8: you win the queen."
  },
  "group": "Other replies to 1...e5"
 },
 {
  "id": "w-stafford",
  "name": "Stafford Gambit: 3...Nc6 4.Nxc6",
  "requires": [
   "w-petrov"
  ],
  "moves": "e4 e5 Nf3 Nf6 Nxe5 Nc6 Nxc6 dxc6 d3 Bc5 Be2 h5 c3",
  "from": 5,
  "why": {
   "Nxc6": "Take the knight. Black gives a pawn for quick development and tricks.",
   "d3": "Protect e4 and open your c1 bishop.",
   "Be2": "Stop the ...Ng4 tricks: the bishop covers g4 and protects your king.",
   "c3": "Prepare d4, which kicks the c5 bishop and takes the centre."
  },
  "quiz": {
   "before": "Be2",
   "q": "Black's bishop on c5 looks at f2. Which developing move is safest?",
   "mark": [
    "c5",
    "f2",
    "g4"
   ],
   "options": [
    {
     "san": "Be2",
     "t": "Be2",
     "why": "Right. The bishop covers g4 and protects your king. You stay a healthy pawn up (engine: White about +2.0)."
    },
    {
     "san": "Bg5",
     "t": "Bg5, pinning the knight",
     "why": "A famous trap: ...Nxe4! Bxd8 Bxf2+ Ke2 Bg4 is mate."
    },
    {
     "san": "Nc3",
     "t": "Nc3, developing",
     "why": "...Ng4 hits f2 with knight and bishop. After Be3 Nxe3 fxe3 Bxe3, Black has his pawn back and your king is open."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are a pawn up. Castle, play d4 and Nd2, and be careful with ...Ng4 and ...h5-h4 ideas against your king. Don't take on g4 if it opens the h-file for his rook.",
   "q": "In the Stafford, what is Black's idea?",
   "options": [
    "Quick tricks against f2 and your king",
    "A slow endgame",
    "Winning your queen at once"
   ],
   "answer": 0
  },
  "trap": {
   "start": "e4 e5 Nf3 Nf6 Nxe5 Nc6 Nxc6 dxc6 d3 Bc5 Bg5",
   "moves": "Nxe4 Bxd8 Bxf2+ Ke2 Bg4#",
   "text": "The Stafford trap: Bg5? Nxe4! and if Bxd8, Bxf2+ Ke2 Bg4 is mate. Play Be2 first."
  },
  "group": "Other replies to 1...e5"
 },
 {
  "id": "w-qf6",
  "name": "2...Qf6 3.Nc3",
  "requires": [
   "w-trunk"
  ],
  "moves": "e4 e5 Nf3 Qf6 Nc3 c6 d4 exd4 Bg5 Qd6 Nxd4",
  "from": 3,
  "why": {
   "Nc3": "Develop and threaten Nd5, hitting the queen and c7.",
   "d4": "Open the centre while Black's queen stands on a bad square.",
   "Bg5": "Hit the queen again with a developing move.",
   "Nxd4": "Take back the pawn. You are far ahead in development."
  },
  "quiz": {
   "before": "d4",
   "q": "Black stopped Nd5 with ...c6. His queen is still on f6. What is strongest?",
   "mark": [
    "f6",
    "e5"
   ],
   "options": [
    {
     "san": "d4",
     "t": "d4, opening the centre",
     "why": "Right. Lines open while Black's queen is misplaced and his other pieces are at home (engine: White about +3.0)."
    },
    {
     "san": "Bc4",
     "t": "Bc4, developing",
     "why": "Good, but slower. After ...d6 and d4 Black gets more time. d4 at once hits harder."
    },
    {
     "san": "Be2",
     "t": "Be2, developing",
     "why": "Too quiet. Black gets ...d6 and ...Qe7, and you have let him fix his queen."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Black's queen will be chased again. Castle, put a rook on d1 or e1 and open more lines.",
   "q": "Why is an early queen move often bad?",
   "options": [
    "It gets chased by pieces that develop with gain of time",
    "Queens can't move early",
    "It loses a pawn at once"
   ],
   "answer": 0
  },
  "group": "Other replies to 1...e5"
 },
 {
  "id": "w-al-d5",
  "name": "Sicilian Alapin: 2.c3 d5",
  "requires": [
   "w-trunk"
  ],
  "moves": "e4 c5 c3 d5 exd5 Qxd5 d4 Nf6 Nf3 Bg4 Be2 e6 O-O Nc6 Be3 cxd4 cxd4 Be7 Nc3",
  "from": 1,
  "why": {
   "c3": "The Alapin: prepare d4, so you can take back with a pawn and keep a full centre. It avoids the long Open Sicilian theory.",
   "exd5": "Take. If Black takes back with the queen, it comes out early and can be chased.",
   "d4": "Build the centre. Black's queen on d5 can't stop it.",
   "Nf3": "Develop and defend d4.",
   "Be2": "Break the pin on your knight.",
   "O-O": "Castle.",
   "Be3": "Defend d4 and develop.",
   "cxd4": "Take back with the pawn. You get an isolated d-pawn, but your pieces will be active.",
   "Nc3": "Develop with a gain of time against the queen."
  },
  "quiz": {
   "before": "d4",
   "q": "Black's queen came to d5 early. What is the best way to use that?",
   "mark": [
    "d5",
    "d2"
   ],
   "options": [
    {
     "san": "d4",
     "t": "d4, building the centre",
     "why": "Right. The queen on d5 can't stop d4, and later Nc3 or Na3 will hit it."
    },
    {
     "san": "Bc4",
     "t": "Bc4, attacking the queen",
     "why": "The bishop is not protected: ...Qxc4 just wins it."
    },
    {
     "san": "Be2",
     "t": "Be2, getting ready to castle",
     "why": "It leaves g2 without a guard: ...Qxg2 wins a pawn and attacks your rook, and after Bf3 Black is a bit better (engine: Black about +0.7)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have an isolated d-pawn (IQP). Use it: put pieces on e5 and c5, aim at the king with Bd3 and Qe2, and push d5 when it opens lines. Avoid trading all the pieces.",
   "q": "With an isolated d-pawn, what should you avoid?",
   "options": [
    "Trading all the pieces",
    "Attacking the king",
    "Using the e5 square"
   ],
   "answer": 0
  },
  "group": "Against the Sicilian (1...c5)"
 },
 {
  "id": "w-al-nf6",
  "name": "Sicilian Alapin: 2...Nf6 3.e5",
  "requires": [
   "w-al-d5"
  ],
  "moves": "e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 cxd4 d6 Nf3 Nc6 Bc4 Nb6 Bb5 dxe5 Nxe5 Bd7 Nxd7",
  "from": 3,
  "why": {
   "e5": "Kick the knight. It has to move again. Do not start with d4: after ...Nxe4 Black wins the e4 pawn.",
   "d4": "Build the centre and take space.",
   "cxd4": "Take back with the pawn: the c3 pawn did its job.",
   "Nf3": "Develop and protect d4 and e5.",
   "Bc4": "Hit the d5 knight and push it back again.",
   "Bb5": "Pin the c6 knight, which attacks d4.",
   "Nxe5": "Take back. The knight is strong on e5.",
   "Nxd7": "Trade the knight for Black's bishop. A pleasant position for you."
  },
  "quiz": {
   "before": "e5",
   "q": "Black attacked e4 with 2...Nf6. What is the strongest answer?",
   "mark": [
    "e4",
    "f6"
   ],
   "options": [
    {
     "san": "e5",
     "t": "e5, kicking the knight",
     "why": "Right. The knight must move again and you gain space."
    },
    {
     "san": "Bc4",
     "t": "Bc4, developing",
     "why": "e4 is left unprotected: ...Nxe4. Bxf7+ Kxf7 Qh5+ Kg8 Qd5+ wins the knight back, but Black ends up better (engine: Black about +1.3)."
    },
    {
     "san": "d4",
     "t": "d4, taking the centre at once",
     "why": "...Nxe4! and Black takes the pawn: after Nf3 e6 Bd3 Nf6 you are worse (engine: Black about +0.8). Kick the knight with e5 first."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Against 2...Nf6 you play 3.e5, never 3.d4?: ...Nxe4 wins a pawn. After 3...Nd5 4.d4 cxd4 5.cxd4 d6 6.Nf3 you can end up with an isolated d-pawn but active pieces. Castle, put the rooks on c1 and e1, and use the e5 square.",
   "q": "Why play e5 against ...Nf6?",
   "options": [
    "To gain space and make the knight move again",
    "To win the knight at once",
    "To open the e-file"
   ],
   "answer": 0
  },
  "group": "Against the Sicilian (1...c5)"
 },
 {
  "id": "w-al-nc6",
  "name": "Sicilian Alapin: 2...Nc6 3.d4 d5",
  "requires": [
   "w-al-d5"
  ],
  "moves": "e4 c5 c3 Nc6 d4 d5 exd5 Qxd5 Nf3 Bg4 Be2 cxd4 cxd4 e6 Nc3",
  "from": 3,
  "why": {
   "d4": "Take the centre at once.",
   "exd5": "Take. Black's queen must come out early.",
   "Nf3": "Develop and protect d4.",
   "Be2": "Break the pin.",
   "cxd4": "Take back with the pawn.",
   "Nc3": "Develop with a gain of time against the queen. Next O-O, Be3 and the IQP plans."
  },
  "quiz": {
   "before": "Be2",
   "q": "Black pinned your knight with ...Bg4. How do you answer?",
   "mark": [
    "g4",
    "f3",
    "d4"
   ],
   "options": [
    {
     "san": "Be2",
     "t": "Be2, breaking the pin",
     "why": "Right. Simple and good: the knight is free again and you can castle."
    },
    {
     "san": "h3",
     "t": "h3, asking the bishop",
     "why": "...Bxf3 Qxf3 Qxf3 gxf3 cxd4: the queens are off, your pawns are broken and d4 is lost (engine: Black about +1.0)."
    },
    {
     "san": "Bd3",
     "t": "Bd3, developing",
     "why": "...Bxf3 gxf3: your kingside pawns are wrecked, and d4 is still under fire (engine: Black about +0.7)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Same isolated d-pawn ideas: active pieces, a knight on e5, Bd3 and Qe2 against the king, and d5 when it works.",
   "q": "Where is a good square for your knight in IQP positions?",
   "options": [
    "e5",
    "a3",
    "h1"
   ],
   "answer": 0
  },
  "group": "Against the Sicilian (1...c5)"
 },
 {
  "id": "w-al-d6",
  "name": "Sicilian Alapin: 2...d6 3.d4",
  "requires": [
   "w-al-d5"
  ],
  "moves": "e4 c5 c3 d6 d4 Nf6 Bd3 cxd4 cxd4 Nc6 Ne2 e5 d5",
  "from": 3,
  "why": {
   "d4": "Take the full centre. ...d6 lets you build it for free.",
   "Bd3": "Protect e4.",
   "cxd4": "Take back with the pawn: two big centre pawns.",
   "Ne2": "Develop the knight to e2, not f3: no pin with ...Bg4, and f4 stays possible.",
   "d5": "Push past and kick the c6 knight. You gain space."
  },
  "quiz": {
   "before": "d4",
   "q": "Black played 2...d6. What is the most ambitious move?",
   "mark": [
    "d2",
    "d4"
   ],
   "options": [
    {
     "san": "d4",
     "t": "d4, taking the centre",
     "why": "Right. That is the point of 2.c3: now you can take back on d4 with the c-pawn."
    },
    {
     "san": "Bc4",
     "t": "Bc4, developing",
     "why": "After ...Nf6 and ...e6 the bishop bites on a solid pawn wall, and you forgot your plan (engine: about equal, against +0.6 for d4)."
    },
    {
     "san": "d3",
     "t": "d3, slow and safe",
     "why": "Too passive. You played c3 to play d4. Black is equal at once."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have more space. Castle, play f4 or Nbc3, and keep Black cramped.",
   "q": "Why put the knight on e2 here?",
   "options": [
    "To avoid the ...Bg4 pin and keep f4 possible",
    "Because f3 is attacked",
    "To protect the bishop on d3 only"
   ],
   "answer": 0
  },
  "group": "Against the Sicilian (1...c5)"
 },
 {
  "id": "w-al-e6",
  "name": "Sicilian Alapin: 2...e6 (a French Advance)",
  "requires": [
   "w-al-d5",
   "w-fr-adv"
  ],
  "moves": "e4 c5 c3 e6 d4 d5 e5 Nc6 Nf3 Qb6 a3",
  "from": 3,
  "why": {
   "d4": "Take the centre at once. This is the Alapin: c3 was played to prepare d4. 3.Nf3 is playable, but then ...d5 gives Black an easy game.",
   "e5": "Gain space. This is now a French Advance.",
   "Nf3": "Defend d4 and e5.",
   "a3": "Prepare b4 and stop ...Bb4+ and ...Nb4."
  },
  "quiz": {
   "before": "d4",
   "q": "Black played 2...e6. 3.Nf3 looks natural here. What does the Alapin want?",
   "options": [
    {
     "san": "d4",
     "t": "d4, taking the centre",
     "why": "Right. After ...d5 e5 you have a French Advance with c3 already played."
    },
    {
     "san": "Nf3",
     "t": "Nf3, developing",
     "why": "Playable (the engine rates it the same), but ...d5 gives Black an easy game, and you leave the course line. With 3.d4 you get a French Advance, with clear plans."
    },
    {
     "san": "d3",
     "t": "d3, a quiet setup",
     "why": "Too passive. You played c3 to play d4. Black is equal at once (engine: about equal, against +0.3 for d4)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Play it like a French Advance: b4, Bd3, O-O, and keep the d4-e5 chain. If Black takes ...cxd4, take back with cxd4 and play Nf3 and Nc3, as in the French Advance.",
   "q": "What did this Sicilian turn into?",
   "options": [
    "A French Advance",
    "A Caro-Kann",
    "A Ruy Lopez"
   ],
   "answer": 0
  },
  "group": "Against the Sicilian (1...c5)"
 },
 {
  "id": "w-fr-adv",
  "name": "French Advance: 3.e5 c5 4.c3",
  "requires": [
   "w-trunk"
  ],
  "moves": "e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3",
  "from": 1,
  "why": {
   "d4": "Take the full centre. The French gives you space for free.",
   "e5": "The Advance: gain space and take the f6 square away from Black's knight.",
   "c3": "Support d4 with a pawn, so if ...cxd4 you take back with the pawn and keep the chain.",
   "Nf3": "Defend d4 and e5.",
   "a3": "Prepare b4, and stop ...Bb4+ and ...Nb4."
  },
  "quiz": {
   "before": "a3",
   "q": "Black's queen on b6 hits b2 and d4. Which move is best?",
   "mark": [
    "b6",
    "b2",
    "d4"
   ],
   "options": [
    {
     "san": "a3",
     "t": "a3, preparing b4",
     "why": "Right. b4 will gain space on the queenside, and Black's pieces lose the b4 square."
    },
    {
     "san": "Be3",
     "t": "Be3, protecting d4",
     "why": "The b2 pawn was only guarded by the c1 bishop: ...Qxb2 grabs it, and your queenside is a mess (engine: Black about +1.1)."
    },
    {
     "san": "dxc5",
     "t": "dxc5, taking the pawn",
     "why": "...Bxc5 and Black's bishop is active while your e5 pawn has lost its support (engine: Black about +0.7)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Your plan: b4, Bd3, O-O. Black attacks d4 with ...Qb6, ...Nc6, ...Nge7-f5. Keep d4 protected; the chain d4-e5 gives you space and kingside chances.",
   "q": "Which pawn is the base of your chain?",
   "options": [
    "d4",
    "e5",
    "a3"
   ],
   "answer": 0
  },
  "group": "Against the French (1...e6)"
 },
 {
  "id": "w-fr-c4",
  "name": "French Advance: 6...c4 7.Nbd2",
  "requires": [
   "w-fr-adv"
  ],
  "moves": "e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 c4 Nbd2 Na5 Be2 Bd7 O-O",
  "from": 11,
  "why": {
   "Nbd2": "Black's knight wants b3 (via a5). The d2 knight covers b3 and c4.",
   "Be2": "Develop and get ready to castle.",
   "O-O": "Castle. With the queenside closed, your play is in the centre and on the kingside."
  },
  "quiz": {
   "before": "Nbd2",
   "q": "Black closed the queenside with ...c4. Watch the b3 square. What is best?",
   "mark": [
    "c4",
    "b3",
    "a5"
   ],
   "options": [
    {
     "san": "Nbd2",
     "t": "Nbd2, covering b3",
     "why": "Right. Black's ...Na5-b3 idea is stopped and the knight can later go to f1 or e3."
    },
    {
     "san": "b4",
     "t": "b4, gaining space",
     "why": "...cxb3 en passant and your queenside pawns are weak."
    },
    {
     "san": "Bg5",
     "t": "Bg5, developing",
     "why": "...Qxb2: your b2 pawn was only guarded by the c1 bishop, and now your queenside collapses."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "The queenside is closed, so play where you have space: Re1, Nf1, h4 or g3, and the centre. Keep b3 covered.",
   "q": "After ...c4, where should you play?",
   "options": [
    "The centre and the kingside",
    "The queenside",
    "Nowhere: just wait"
   ],
   "answer": 0
  },
  "group": "Against the French (1...e6)"
 },
 {
  "id": "w-fr-bd7",
  "name": "French Advance: 6...Bd7 7.b4",
  "requires": [
   "w-fr-adv"
  ],
  "moves": "e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 Bd7 b4 cxd4 cxd4 Rc8 Bb2 Na5 Nbd2",
  "from": 11,
  "why": {
   "b4": "Gain space on the queenside and take the c5 square from Black.",
   "cxd4": "Take back with the pawn to keep the chain.",
   "Bb2": "Defend d4 a second time.",
   "Nbd2": "Cover c4 and b3, where the a5 knight wants to land."
  },
  "quiz": {
   "before": "b4",
   "q": "Black played ...Bd7. Now you can carry out your idea. What is it?",
   "mark": [
    "b2",
    "c5"
   ],
   "options": [
    {
     "san": "b4",
     "t": "b4, gaining space",
     "why": "Right. With b4 and Bb2 your d4 is safe and you have more space."
    },
    {
     "san": "Be3",
     "t": "Be3, protecting d4",
     "why": "...Qxb2: the b2 pawn was only guarded by the c1 bishop. Your queenside falls apart."
    },
    {
     "san": "dxc5",
     "t": "dxc5, taking",
     "why": "...Bxc5 and Black's bishop is very active. Your e5 pawn has lost its support."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Your d4 is safe and Black's knight on a5 has few squares. Play Bd3, O-O and Nb3, and keep c4 under control.",
   "q": "Which piece helps protect d4 in this line?",
   "options": [
    "The bishop on b2",
    "The queen on d1 only",
    "The king"
   ],
   "answer": 0
  },
  "group": "Against the French (1...e6)"
 },
 {
  "id": "w-fr-c5",
  "name": "French: 2...c5 3.d5",
  "requires": [
   "w-fr-adv"
  ],
  "moves": "e4 e6 d4 c5 d5 exd5 exd5 d6 Nc3 Nf6 Nf3 Be7 Bb5+",
  "from": 3,
  "why": {
   "d5": "Gain space. The d5 pawn cramps Black's pieces.",
   "exd5": "Take back. Your pawn on d5 is strong.",
   "Nc3": "Defend d5.",
   "Nf3": "Develop.",
   "Bb5+": "Check: Black has to block, and his pieces get in each other's way."
  },
  "quiz": {
   "before": "d5",
   "q": "Black played 2...c5 instead of 2...d5. What is the strongest answer?",
   "mark": [
    "c5",
    "d4",
    "d5"
   ],
   "options": [
    {
     "san": "d5",
     "t": "d5, gaining space",
     "why": "Right. Your pawn on d5 cramps Black (engine: White +0.7)."
    },
    {
     "san": "dxc5",
     "t": "dxc5",
     "why": "...Bxc5 and Black's bishop gets an active square. Your centre is gone and the game is just equal."
    },
    {
     "san": "Be3",
     "t": "Be3, protecting d4",
     "why": "...cxd4 and after Bxd4 or Qxd4, ...Nc6 hits your piece with a gain of time. Your centre is gone."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Castle, put a rook on e1 and use your extra space. Black's pieces have little room.",
   "q": "What does the d5 pawn do?",
   "options": [
    "Takes space and cramps Black's pieces",
    "Attacks Black's king",
    "Wins a pawn"
   ],
   "answer": 0
  },
  "group": "Against the French (1...e6)"
 },
 {
  "id": "w-ck-adv",
  "name": "Caro-Kann Advance: 3.e5 Bf5 4.Nf3 e6 5.Be2",
  "requires": [
   "w-trunk"
  ],
  "moves": "e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 Be3 Nd7 O-O Ne7 c4",
  "from": 1,
  "why": {
   "d4": "Take the centre.",
   "e5": "The Advance: gain space and take f6 away from Black's knight.",
   "Nf3": "Develop and defend d4 and e5. 4.h4 is not better here: ...h5 or ...h6 and the bishop is safe, while your h-pawn is just loose (engine: about +0.3, the same as Nf3).",
   "Be2": "Simple development, ready to castle. This is the Short System: the line you study as Black too.",
   "Be3": "Defend d4 against ...cxd4 and ...Qb6.",
   "O-O": "Castle.",
   "c4": "Hit d5. Black's centre is attacked from two sides."
  },
  "quiz": {
   "before": "Be2",
   "q": "Black's bishop is on f5. Many players try to chase it at once. What is best?",
   "mark": [
    "f5",
    "h4",
    "d8"
   ],
   "options": [
    {
     "san": "Be2",
     "t": "Be2, developing",
     "why": "Right. Simple and good. You castle next, and Be3 and c4 or c3 come later."
    },
    {
     "san": "Nh4",
     "t": "Nh4, chasing the bishop",
     "why": "...Qxh4: the knight on h4 is unprotected and the d8 queen sees it."
    },
    {
     "san": "Bg5",
     "t": "Bg5, hitting the queen",
     "why": "...Qb6! hits b2 and d4 together, and you have to spend time guarding them (engine: Black about +0.4)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Keep d4 strong with Be3, Nbd2 and c3 or c4. If Black takes on d4, take back with the knight and use the d4 square. This is a Caro-Kann Advance: think what Black wants here to guess his plans. Black's other tries (4...h5, 4...Qb6, 5...Ne7, 8...dxc4) have their own pieces.",
   "q": "Why can't the knight go to h4 to chase the bishop here?",
   "options": [
    "The queen on d8 takes it",
    "It would be pinned",
    "It blocks the h-pawn"
   ],
   "answer": 0
  },
  "group": "Against the Caro-Kann (1...c6)"
 },
 {
  "id": "w-ck-nd7",
  "name": "Caro-Kann Advance: 5...Nd7 6.O-O",
  "requires": [
   "w-ck-adv"
  ],
  "moves": "e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 Nd7 O-O Ne7 Nbd2 h6 Nb3",
  "from": 9,
  "why": {
   "O-O": "Castle first.",
   "Nbd2": "Head for b3, where the knight stops ...c5.",
   "Nb3": "The knight controls c5 and a5. Black's main break ...c5 is now hard."
  },
  "quiz": {
   "before": "Nbd2",
   "q": "Black has not played ...c5 yet. How do you make it harder?",
   "mark": [
    "c5",
    "b3"
   ],
   "options": [
    {
     "san": "Nbd2",
     "t": "Nbd2, heading for b3",
     "why": "Right. From b3 the knight controls c5 and Black stays cramped."
    },
    {
     "san": "Bd3",
     "t": "Bd3, offering a trade",
     "why": "...Bxd3 Qxd3 trades off Black's problem bishop. That helps him."
    },
    {
     "san": "c4",
     "t": "c4, hitting d5",
     "why": "...dxc4 Bxc4 Nb6 and Black's knights get the d5 square. He is comfortable."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Your knight on b3 stops ...c5. Follow with c3, a4 and g3, keeping Black cramped.",
   "q": "What is Black's main pawn break in this structure?",
   "options": [
    "...c5",
    "...e5",
    "...g5"
   ],
   "answer": 0
  },
  "group": "Against the Caro-Kann (1...c6)"
 },
 {
  "id": "w-sc-qa5",
  "name": "Scandinavian: 2...Qxd5 3.Nc3 Qa5",
  "requires": [
   "w-trunk"
  ],
  "moves": "e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 Bf5 Bd2 c6 Bc4 e6 Qe2",
  "from": 1,
  "why": {
   "exd5": "Take. If Black takes back with the queen at once, it comes out early.",
   "Nc3": "Develop with a gain of time against the queen.",
   "d4": "Take the centre.",
   "Nf3": "Develop.",
   "Bd2": "Break the pin on c3: Black's queen on a5 lines up with your king.",
   "Bc4": "Develop the bishop on its best diagonal.",
   "Qe2": "Guard the c4 bishop. Next you can castle long, and Nd5 or Ne5 ideas appear."
  },
  "quiz": {
   "before": "Nc3",
   "q": "Black took back on d5 with the queen. How do you use that?",
   "mark": [
    "d5",
    "b1"
   ],
   "options": [
    {
     "san": "Nc3",
     "t": "Nc3, hitting the queen",
     "why": "Right. You develop and gain time. The queen has to move again."
    },
    {
     "san": "Be2",
     "t": "Be2, getting ready to castle",
     "why": "...Qxg2: the g2 pawn was guarded only by the bishop, and now the h1 rook is attacked too."
    },
    {
     "san": "Qf3",
     "t": "Qf3, offering a queen trade",
     "why": "Black can trade or play ...Qd6, and your queen took the knight's best square. You gave up your lead."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Castle (often long) and look for Nd5 or Ne5, hitting Black's queen and f7. Black's queen can be a target for a long time.",
   "q": "Why is Bd2 useful here?",
   "options": [
    "It breaks the pin of the a5 queen on your c3 knight",
    "It attacks the queen",
    "It protects f2"
   ],
   "answer": 0
  },
  "group": "Against the Scandinavian (1...d5)"
 },
 {
  "id": "w-sc-qd6",
  "name": "Scandinavian: 3...Qd6",
  "requires": [
   "w-sc-qa5"
  ],
  "moves": "e4 d5 exd5 Qxd5 Nc3 Qd6 d4 Nf6 Nf3 a6 g3 Bg4 h3 Bxf3 Qxf3",
  "from": 5,
  "why": {
   "d4": "Take the centre.",
   "Nf3": "Develop.",
   "g3": "Fianchetto. From g2 the bishop will hit b7, and Bf4 can hit the queen on d6.",
   "h3": "Ask the bishop: take on f3 or retreat.",
   "Qxf3": "Take back. You have the two bishops and a lead in development."
  },
  "quiz": {
   "before": "g3",
   "q": "Black played ...a6, ready for ...b5. Where should your f1 bishop go?",
   "mark": [
    "a6",
    "b5",
    "f1"
   ],
   "options": [
    {
     "san": "g3",
     "t": "g3 and Bg2",
     "why": "Right. On g2 the bishop is safe from ...b5 and aims at b7 (engine: White +1)."
    },
    {
     "san": "Bc4",
     "t": "Bc4",
     "why": "...b5! chases it with a gain of time. That is why Black played ...a6."
    },
    {
     "san": "Be2",
     "t": "Be2",
     "why": "Passive. Black develops with ...Nc6 and ...Bf5 easily (engine: about +0.4, against +1.0 for g3)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Castle, then Bf4 hits the queen on d6. Your bishops and quick development make your game easy.",
   "q": "Why did Black play ...a6?",
   "options": [
    "To play ...b5 and kick a bishop on c4",
    "To castle",
    "To attack your king"
   ],
   "answer": 0
  },
  "group": "Against the Scandinavian (1...d5)"
 },
 {
  "id": "w-sc-qd8",
  "name": "Scandinavian: 3...Qd8",
  "requires": [
   "w-sc-qa5"
  ],
  "moves": "e4 d5 exd5 Qxd5 Nc3 Qd8 d4 Nf6 Nf3 Bg4 h3 Bxf3 Qxf3 c6 Be3 e6 Bd3",
  "from": 5,
  "why": {
   "d4": "Take the centre.",
   "Nf3": "Develop.",
   "h3": "Ask the bishop at once: take on f3 or go back.",
   "Qxf3": "Take back. You have the two bishops.",
   "Be3": "Develop and protect d4.",
   "Bd3": "Develop. Next you castle, often long."
  },
  "quiz": {
   "before": "h3",
   "q": "Black pinned your knight with ...Bg4. What is best?",
   "mark": [
    "g4",
    "f3"
   ],
   "options": [
    {
     "san": "h3",
     "t": "h3, asking the bishop",
     "why": "Right. If ...Bxf3, you get the two bishops; if ...Bh5, g4 can win space later (engine: White about +0.8)."
    },
    {
     "san": "Be2",
     "t": "Be2",
     "why": "Fine, but passive. You let Black keep his nice bishop (engine: about +0.6)."
    },
    {
     "san": "Be3",
     "t": "Be3",
     "why": "Fine, but slower. h3 first asks the question while it is cheap (engine: about +0.8)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have two bishops and more space. Castle long or short, and push in the centre or on the kingside.",
   "q": "What did you get after ...Bxf3 Qxf3?",
   "options": [
    "The two bishops",
    "An extra pawn",
    "A passed pawn"
   ],
   "answer": 0
  },
  "group": "Against the Scandinavian (1...d5)"
 },
 {
  "id": "w-sc-qe5",
  "name": "Scandinavian: 3...Qe5+",
  "requires": [
   "w-sc-qa5"
  ],
  "moves": "e4 d5 exd5 Qxd5 Nc3 Qe5+ Be2 Bg4 d4 Bxe2 Ngxe2 Qa5 O-O",
  "from": 5,
  "why": {
   "Be2": "Block the check with a developing move. Next Nf3 or d4 hits the queen.",
   "d4": "Hit the queen with a pawn.",
   "Ngxe2": "Take back with the knight: development and protection of d4.",
   "O-O": "Castle. You are well ahead in development."
  },
  "quiz": {
   "before": "Be2",
   "q": "Black's queen gives check on e5. How do you block?",
   "mark": [
    "e5",
    "e1"
   ],
   "options": [
    {
     "san": "Be2",
     "t": "Be2",
     "why": "Right. It develops, and next Nf3 or d4 hits the queen again."
    },
    {
     "san": "Qe2",
     "t": "Qe2",
     "why": "...Qxe2+ and the queens come off. Black's early queen move is not punished at all."
    },
    {
     "san": "Nce2",
     "t": "Nce2",
     "why": "The knight goes backwards and blocks your bishop. You lose most of your lead."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Castle, play Nf4 or Re1, and use your lead in development. Black's queen will be chased again.",
   "q": "What is the best way to block a check?",
   "options": [
    "With a move that also develops a piece",
    "With the queen",
    "With the king"
   ],
   "answer": 0
  },
  "group": "Against the Scandinavian (1...d5)"
 },
 {
  "id": "w-sc-nf6",
  "name": "Scandinavian: 2...Nf6 3.d4",
  "requires": [
   "w-sc-qa5"
  ],
  "moves": "e4 d5 exd5 Nf6 d4 Nxd5 Nf3 Bg4 Be2 e6 O-O Nc6 c4 Nb6 Nc3 Be7 d5",
  "from": 3,
  "why": {
   "d4": "Take the centre at once. You do not need to hold on to the d5 pawn: a bishop check first only trades bishops and gives Black time.",
   "Nf3": "Develop.",
   "Be2": "Break the pin.",
   "O-O": "Castle.",
   "c4": "Kick the knight from d5 and take more space.",
   "Nc3": "Develop and support d5.",
   "d5": "Push! It attacks the c6 knight and opens lines while Black's king is in the centre."
  },
  "quiz": {
   "before": "d4",
   "q": "Black answered 2.exd5 with 2...Nf6. Bb5+ looks natural here. What is best?",
   "options": [
    {
     "san": "d4",
     "t": "d4, taking the centre",
     "why": "Right. You take the centre before Black can bother you, and ...Nxd5 Nf3 gives you an easy game (engine: White +0.7)."
    },
    {
     "san": "Bb5+",
     "t": "Bb5+, checking at once",
     "why": "Playable, but ...Bd7 and ...Bg4: the check gains nothing, and Black develops with ease (engine: about +0.5 against +0.7 for d4)."
    },
    {
     "san": "c4",
     "t": "c4, holding the d5 pawn",
     "why": "...c6 and ...cxd5: Black wins the pawn back and the game is level (engine: about +0.2)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Take the centre first, then develop. Hit the d5 knight with c4, castle, and play against Black's king in the centre: push d5 when the c6 knight becomes a target.",
   "q": "Why is 3.d4 better than 3.Bb5+?",
   "options": [
    "d4 takes the centre at once, while the check only trades bishops",
    "It wins a pawn at once",
    "It stops ...Nxd5"
   ],
   "answer": 0
  },
  "group": "Against the Scandinavian (1...d5)"
 },
 {
  "id": "w-sc-pg",
  "name": "Portuguese Gambit: 3...Bg4 4.f3 Bf5 5.g4!",
  "requires": [
   "w-sc-nf6"
  ],
  "moves": "e4 d5 exd5 Nf6 d4 Bg4 f3 Bf5 g4 Bg6 c4 e6 Nc3 Be7 h4 h6 h5 Bh7 dxe6 fxe6 Bd3 Nc6 Be3",
  "from": 5,
  "why": {
   "f3": "Hit the bishop and keep your extra pawn. This is better than Bb5+ (about +0.7) or Be2 (about +0.4): the bishop has to go and you keep d5.",
   "g4": "Chase the bishop. It has no good square left: ...Bg6 or ...Bc8, and you keep gaining space.",
   "c4": "Keep the d5 pawn. If Black takes it, c4 gives you the better centre.",
   "Nc3": "Develop and guard d5 once more. Now ...exd5 can be met by g5.",
   "h4": "Threaten h5. The bishop on g6 will have nowhere to go.",
   "h5": "Chase the bishop again. On h7 it is shut in behind its own pawns.",
   "dxe6": "Take on e6 before Black plays ...exd5. After ...fxe6 his pawns are split.",
   "Bd3": "Develop and aim at the h7 bishop. A trade on h7 only helps you.",
   "Be3": "Develop the last bishop. Next Qd2 and long castling: your king is safer on the queenside."
  },
  "quiz": {
   "before": "g4",
   "q": "Black answered 4.f3 with 4...Bf5. How do you go on?",
   "mark": [
    "f5",
    "g4"
   ],
   "options": [
    {
     "san": "g4",
     "t": "g4, chasing the bishop",
     "why": "Right. The bishop has to leave f5, and Black has no good way to take the d5 pawn back (engine: White about +1.1)."
    },
    {
     "san": "c4",
     "t": "c4, keeping the d5 pawn",
     "why": "Too passive. ...e6 and the bishop stays on f5 and Black gets his pawn back (engine: about +0.6 against +1.1 for g4)."
    },
    {
     "san": "Nc3",
     "t": "Nc3, developing",
     "why": "...Nxd5 and Black wins the pawn back at once (engine: Black a little better)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Keep the extra pawn with c4 and Nc3. Push g4 and h4 to harass the bishop only when each push is safe. Watch Black's ...e6 and ...c5 breaks and the ...Bb4 pin. Develop and castle, usually long, or keep the king in the centre for a moment. Do not push g5 for nothing if it loosens your king. If Black plays 4...Bxf3, take back and you are a piece up. Black's other tries (...Bd7, ...Bh5, ...Bc8) and the lines ...c5 and ...exd5 have their own pieces.",
   "q": "What is the point of 6.c4?",
   "options": [
    "It guards the d5 pawn, so you keep the extra pawn",
    "It attacks the g6 bishop",
    "It prepares castling"
   ],
   "answer": 0
  },
  "trap": {
   "start": "e4 d5 exd5 Nf6 d4 Bg4 f3 Bf5 g4",
   "moves": "Nxd5 gxf5 e5 Bb5+ Nc6 Bxc6+",
   "text": "If Black takes the pawn with ...Nxd5?, gxf5 wins a piece, and Bb5+ comes next (engine: White about +4)."
  },
  "group": "Against the Scandinavian (1...d5)"
 },
 {
  "id": "w-sc-pg-c5",
  "name": "Portuguese Gambit: 7...c5 breaks the centre",
  "requires": [
   "w-sc-pg"
  ],
  "moves": "e4 d5 exd5 Nf6 d4 Bg4 f3 Bf5 g4 Bg6 c4 e6 Nc3 c5 Be3 cxd4 Bxd4 Nbd7 h4 h6 h5 Bh7 dxe6 fxe6 Bd3",
  "from": 13,
  "why": {
   "Be3": "Develop and guard d4. If ...cxd4, Bxd4 gives you a strong bishop in the centre.",
   "Bxd4": "Take back with the bishop. It looks at f6 and a7.",
   "h4": "Start the push again. The h-pawn drives the bishop away from g6.",
   "h5": "Chase the bishop. On h7 it stays out of play.",
   "dxe6": "Open the position while Black's king is still in the centre and his bishop is shut in.",
   "Bd3": "Develop and aim at the h7 bishop. If ...Bxd3, Qxd3 and Black's king is stuck in the centre (engine: White about +2.1)."
  },
  "quiz": {
   "before": "Be3",
   "q": "Black hit your d4 pawn with 7...c5. What now?",
   "mark": [
    "c5",
    "d4"
   ],
   "options": [
    {
     "san": "Be3",
     "t": "Be3, supporting d4",
     "why": "Right. If ...cxd4 Bxd4 you have a strong bishop and an easy game (engine: White about +1.4)."
    },
    {
     "san": "dxe6",
     "t": "dxe6, taking at once",
     "why": "...cxd4 and your c3 knight is attacked: you have given up your centre (engine: Black about +1.9)."
    },
    {
     "san": "dxc5",
     "t": "dxc5, taking the pawn",
     "why": "...Bxc5 and Black's bishop is active and your extra pawn is gone (engine: about equal)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Meet ...c5 with Be3 and take back on d4 with the bishop. Then h4 and h5 drive the bishop back to h7, and dxe6 opens the lines. Watch your own king: castle long and keep the g-pawn back.",
   "q": "Why do you play Be3 and not dxe6 at once?",
   "options": [
    "dxe6 gives up the centre after ...cxd4, because the c3 knight is attacked",
    "Be3 attacks the c5 pawn",
    "Be3 prepares castling short"
   ],
   "answer": 0
  },
  "group": "Against the Scandinavian (1...d5)"
 },
 {
  "id": "w-sc-pg-exd5",
  "name": "Portuguese Gambit: 7...exd5 8.g5",
  "requires": [
   "w-sc-pg"
  ],
  "moves": "e4 d5 exd5 Nf6 d4 Bg4 f3 Bf5 g4 Bg6 c4 e6 Nc3 exd5 g5 Nfd7 Nxd5 Nc6 h4 Bd6 Ne2",
  "from": 13,
  "why": {
   "g5": "Attack the knight. If it leaves f6, you take back on d5 with a good centre.",
   "Nxd5": "Take the pawn back with a good centre. The knight on d5 is strong and the bishop on g6 cannot do much.",
   "h4": "Threaten h5, which chases the bishop on g6.",
   "Ne2": "Develop the last knight. You are a pawn up and the c4 and d4 pawns hold the centre (engine: White about +2.0)."
  },
  "quiz": {
   "before": "g5",
   "q": "Black took the pawn: 7...exd5. What now?",
   "mark": [
    "d5",
    "f6"
   ],
   "options": [
    {
     "san": "g5",
     "t": "g5, hitting the knight",
     "why": "Right. The knight has no good square and you win the d5 pawn back with interest (engine: White about +1.5)."
    },
    {
     "san": "cxd5",
     "t": "cxd5, taking back at once",
     "why": "...Nxd5 and Black has the pawn back with a good game (engine: Black about +0.4)."
    },
    {
     "san": "h4",
     "t": "h4, starting the push",
     "why": "...dxc4 and Black keeps an extra pawn: you are only about +0.7 against +1.4 for g5."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Hit the knight with g5 and win the d5 pawn back. Then h4 and Ne2: develop, push h5 only if the bishop is shut in, and castle long.",
   "q": "What does 8.g5 win?",
   "options": [
    "It hits the f6 knight and wins back the d5 pawn",
    "It prepares O-O",
    "It protects the d5 pawn"
   ],
   "answer": 0
  },
  "group": "Against the Scandinavian (1...d5)"
 },
 {
  "id": "w-sc-pg-bc8",
  "name": "Portuguese Gambit: 4...Bf5 5.g4 Bc8",
  "requires": [
   "w-sc-pg"
  ],
  "moves": "e4 d5 exd5 Nf6 d4 Bg4 f3 Bf5 g4 Bc8 c4 e6 dxe6 fxe6 g5 Nfd7 Nc3 Bb4 Ne2",
  "from": 9,
  "why": {
   "c4": "Keep the d5 pawn. The bishop went back, and your pawns on g4 and c4 are a big space advantage.",
   "dxe6": "Take before Black can play ...exd5. After ...fxe6 his pawn on e6 is weak.",
   "g5": "Hit the knight and gain space. Here g5 is safe, because Black's bishop went back to c8 (engine: White about +1.7).",
   "Nc3": "Develop and cover d5 and e4. Black's ...Bb4 pin is not dangerous yet.",
   "Ne2": "Guard the c3 knight, so the pin does not matter (engine: White about +1.8)."
  },
  "quiz": {
   "before": "c4",
   "q": "Black retreated the bishop with 5...Bc8. What now?",
   "mark": [
    "c8",
    "d5"
   ],
   "options": [
    {
     "san": "c4",
     "t": "c4, keeping the d5 pawn",
     "why": "Right. The bishop is back and your centre is strong (engine: White about +1.6)."
    },
    {
     "san": "g5",
     "t": "g5, pushing on",
     "why": "...Nxd5 and Black wins the pawn back, and your g-pawn is far from home (engine: about equal)."
    },
    {
     "san": "Nc3",
     "t": "Nc3, developing",
     "why": "...Nxd5 and your d5 pawn is gone with no gain (engine: about equal)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Keep d5 with c4, take on e6 and develop with Nc3 and Ne2. Push g5 only because Black's bishop is back on c8. Castle long, or keep the king in the centre for a moment.",
   "q": "What does 8.g5 do in this line?",
   "options": [
    "It hits the f6 knight and gains space",
    "It wins a pawn",
    "It attacks the c8 bishop"
   ],
   "answer": 0
  },
  "group": "Against the Scandinavian (1...d5)"
 },
 {
  "id": "w-sc-pd7",
  "name": "Portuguese Gambit: 4...Bd7 5.c4 c6",
  "requires": [
   "w-sc-pg"
  ],
  "moves": "e4 d5 exd5 Nf6 d4 Bg4 f3 Bd7 c4 c6 Nc3 cxd5 cxd5 e6 dxe6 Bxe6 Bd3 Nc6 Nge2",
  "from": 7,
  "why": {
   "c4": "Guard the d5 pawn. The bishop on d7 blocks Black's queen, so you have time.",
   "Nc3": "Develop and add a guard to d5.",
   "cxd5": "Take back and keep your pawn on d5. Black's c-pawn is gone.",
   "dxe6": "Take on e6 so the d5 pawn does not become a target.",
   "Bd3": "Develop. Next Nge2 and castle.",
   "Nge2": "Bring the last knight out and think about castling. You keep a small, safe edge (engine: White about +0.7)."
  },
  "quiz": {
   "before": "c4",
   "q": "Black answered 4.f3 with 4...Bd7. How do you keep the pawn?",
   "mark": [
    "d7",
    "d5"
   ],
   "options": [
    {
     "san": "c4",
     "t": "c4, guarding d5",
     "why": "Right. The pawn stays and you reach a good centre (engine: White about +0.7)."
    },
    {
     "san": "Bb5",
     "t": "Bb5, hitting the d7 bishop",
     "why": "...Bxb5 and you lose a bishop for nothing (engine: Black about +6)."
    },
    {
     "san": "Be2",
     "t": "Be2, a quiet move",
     "why": "...Nxd5 and the pawn is gone (engine: about +0.4)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Black has broken with ...c6 and ...e6. Castle and finish developing. Do not push g4 here: it attacks nothing and only weakens your king.",
   "q": "Why do you not play g4 here?",
   "options": [
    "The bishop is not on g4, so g4 only weakens your king",
    "It loses a pawn",
    "It blocks the f1 bishop"
   ],
   "answer": 0
  },
  "group": "Against the Scandinavian (1...d5)"
 },
 {
  "id": "w-sc-pd7-e6",
  "name": "Portuguese Gambit: 4...Bd7 5.c4 e6",
  "requires": [
   "w-sc-pd7"
  ],
  "moves": "e4 d5 exd5 Nf6 d4 Bg4 f3 Bd7 c4 e6 dxe6 fxe6 Ne2 Qe7 Be3 Nc6 Qd2 O-O-O Nbc3",
  "from": 9,
  "why": {
   "dxe6": "Take on e6 before Black can play ...exd5. His pawns are now split.",
   "Ne2": "Develop the knight and keep the c3 square for the b1 knight.",
   "Be3": "Develop. Next Qd2 and long castling.",
   "Qd2": "Connect your pieces and get ready for O-O-O.",
   "Nbc3": "Bring out the last knight (engine: White about +1.4)."
  },
  "quiz": {
   "before": "dxe6",
   "q": "Black played 5...e6. Your pawn on d5 is attacked. What do you do?",
   "mark": [
    "e6",
    "d5"
   ],
   "options": [
    {
     "san": "dxe6",
     "t": "dxe6, taking first",
     "why": "Right. ...fxe6 or ...Bxe6 and Black has split pawns (engine: White about +1.4)."
    },
    {
     "san": "Nc3",
     "t": "Nc3, developing",
     "why": "...exd5 and cxd5: your extra pawn is gone and the lead is only about +0.6."
    },
    {
     "san": "d6",
     "t": "d6, pushing on",
     "why": "...Bc6 and the d6 pawn is a target, not a strength (engine: Black about +0.7)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Take on e6 first, then develop with Ne2, Be3, Qd2 and O-O-O. Your king sits safely on the queenside.",
   "q": "Why take on e6 at once?",
   "options": [
    "Black would take on d5 and your extra pawn is gone",
    "It wins a piece",
    "It protects f3"
   ],
   "answer": 0
  },
  "group": "Against the Scandinavian (1...d5)"
 },
 {
  "id": "w-sc-ph5",
  "name": "Portuguese Gambit: 4...Bh5 5.c4",
  "requires": [
   "w-sc-pg"
  ],
  "moves": "e4 d5 exd5 Nf6 d4 Bg4 f3 Bh5 c4 e6 Nc3 Be7 dxe6 fxe6 Nh3 Nc6 Be3",
  "from": 7,
  "why": {
   "c4": "Guard the d5 pawn. The bishop on h5 is out of play for now. (5.g4 Bg6 6.c4 reaches the main line.)",
   "Nc3": "Develop and guard d5 once more.",
   "dxe6": "Take on e6 before Black plays ...exd5.",
   "Nh3": "Develop the knight and look at f4. It also guards g5.",
   "Be3": "Develop the last bishop. Next Qd2 and long castling (engine: White about +1.4)."
  },
  "quiz": {
   "before": "c4",
   "q": "Black played 4...Bh5. How do you guard the pawn?",
   "mark": [
    "h5",
    "d5"
   ],
   "options": [
    {
     "san": "c4",
     "t": "c4, guarding d5",
     "why": "Right. The pawn stays and you can still play g4 later (engine: White about +1.1)."
    },
    {
     "san": "Nc3",
     "t": "Nc3, developing",
     "why": "...Nxd5 and Black wins the pawn back (engine: about +0.5)."
    },
    {
     "san": "Bd3",
     "t": "Bd3, developing",
     "why": "...Nxd5 and Black wins the pawn back (engine: about equal)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Keep d5 with c4 and Nc3. You can push g4 to chase the bishop at the right moment: 5.g4 Bg6 6.c4 reaches the main line. Develop, trade on e6 and castle long.",
   "q": "What does 5.g4 Bg6 6.c4 reach?",
   "options": [
    "The main line with 4...Bf5 5.g4",
    "A line where you lose a pawn",
    "A drawn endgame"
   ],
   "answer": 0
  },
  "group": "Against the Scandinavian (1...d5)"
 },
 {
  "id": "w-sc-pc8",
  "name": "Portuguese Gambit: 4...Bc8 5.c4 c6",
  "requires": [
   "w-sc-pg"
  ],
  "moves": "e4 d5 exd5 Nf6 d4 Bg4 f3 Bc8 c4 c6 dxc6 Nxc6 d5 Ne5 Qe2 Ng6 h4 h5 Nc3",
  "from": 7,
  "why": {
   "c4": "Keep the d5 pawn. The bishop went back to c8, but your extra pawn is still there.",
   "dxc6": "Take the pawn. Black's knight has to take back.",
   "d5": "Push! The pawn hits the c6 knight and takes the centre.",
   "Qe2": "Hit the e5 knight and get ready to castle (engine: White about +1.0).",
   "h4": "Hit the g6 knight: h5 is coming.",
   "Nc3": "Develop. You keep a clear edge in space (engine: White about +1.3)."
  },
  "quiz": {
   "before": "dxc6",
   "q": "Black played ...c6. What do you do with the d5 pawn?",
   "mark": [
    "c6",
    "d5"
   ],
   "options": [
    {
     "san": "dxc6",
     "t": "dxc6, taking",
     "why": "Right. ...Nxc6 d5 and the pawn hits the knight (engine: White about +1.0)."
    },
    {
     "san": "Nc3",
     "t": "Nc3, developing",
     "why": "...cxd5 and the centre opens for Black (engine: about equal)."
    },
    {
     "san": "Bd3",
     "t": "Bd3, developing",
     "why": "...cxd5 cxd5 Nxd5 and Black has won the pawn back (engine: about equal)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Take on c6, push d5 and chase the knight. Develop with Qe2 and Nc3. Castle short or long, as the game goes.",
   "q": "What does 6.dxc6 Nxc6 7.d5 do?",
   "options": [
    "Hits the knight and takes space in the centre",
    "Wins a piece",
    "Trades queens"
   ],
   "answer": 0
  },
  "group": "Against the Scandinavian (1...d5)"
 },
 {
  "id": "w-pirc",
  "name": "Pirc: 1...d6 2.d4 Nf6 3.Nc3 g6 4.Be3",
  "requires": [
   "w-trunk"
  ],
  "moves": "e4 d6 d4 Nf6 Nc3 g6 Be3 Bg7 Qd2 O-O O-O-O c6 f3",
  "from": 1,
  "why": {
   "d4": "Take the full centre.",
   "Nc3": "Develop and protect e4.",
   "Be3": "Start the attack set-up: Be3, Qd2, then Bh6 to trade Black's best bishop.",
   "Qd2": "Connect queen and bishop. Next Bh6 trades the g7 bishop.",
   "O-O-O": "Castle long: the kings are on opposite sides, so the faster pawn attack wins.",
   "f3": "Protect e4 and take g4 away from Black's knight. Next h4-h5 and Bh6."
  },
  "quiz": {
   "before": "O-O-O",
   "q": "Black castled short. What do you play?",
   "mark": [
    "g8",
    "c1",
    "g4"
   ],
   "options": [
    {
     "san": "O-O-O",
     "t": "O-O-O, to the other side",
     "why": "Right. With the kings on opposite sides you can throw your pawns at his king: f3, h4-h5 and Bh6 (engine: White +1)."
    },
    {
     "san": "Bd3",
     "t": "Bd3, getting ready for O-O",
     "why": "...Ng4 hits your e3 bishop and you lose time or the bishop. Black is fine (engine: Black about +0.4)."
    },
    {
     "san": "e5",
     "t": "e5, kicking the knight",
     "why": "...Ng4 attacks e3 and e5, and after ...dxe5 your centre is gone (engine: Black +0.7)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Attack: h4-h5, Bh6 to trade Black's g7 bishop, and open the h-file. Keep your king safe with Kb1 if needed. If Black ever plays ...Ng4 against your e3 bishop, keep it with Bf4 or Bg5 (not h3, which allows ...Nxe3).",
   "q": "Why trade the g7 bishop with Bh6?",
   "options": [
    "It is the main defender of Black's king",
    "It wins a pawn",
    "It stops ...c5"
   ],
   "answer": 0
  },
  "group": "Against the Pirc and Modern"
 },
 {
  "id": "w-modern",
  "name": "Modern: 1...g6 2.d4 Bg7 3.Nc3",
  "requires": [
   "w-pirc"
  ],
  "moves": "e4 g6 d4 Bg7 Nc3 d6 Be3 a6 Qd2 b5 f3 Nd7 h4",
  "from": 1,
  "why": {
   "d4": "Take the full centre.",
   "Nc3": "Develop and protect e4.",
   "Be3": "Same set-up as against the Pirc.",
   "Qd2": "Get ready for Bh6.",
   "f3": "Protect e4 against ...b4 and ...Bb7, and get ready for h4-h5.",
   "h4": "Start the kingside attack: h5 is next."
  },
  "quiz": {
   "before": "f3",
   "q": "Black started ...b5 on the queenside. What is your next move?",
   "mark": [
    "e4",
    "g8",
    "h6"
   ],
   "options": [
    {
     "san": "f3",
     "t": "f3, protecting e4",
     "why": "Right. e4 is solid against ...b4 and ...Bb7, and you are ready for h4-h5."
    },
    {
     "san": "Bh6",
     "t": "Bh6, trading bishops now",
     "why": "Black's knight is still on g8, so it guards h6: ...Bxh6 Qxh6 Nxh6 and you lose your queen for a bishop."
    },
    {
     "san": "e5",
     "t": "e5, gaining space",
     "why": "...dxe5 dxe5 and the e5 pawn is weak. Black's bishop on g7 attacks it."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Same plan as against the Pirc: h4-h5, Bh6 once the g8 knight has moved, and castle long.",
   "q": "When is Bh6 safe against the Modern?",
   "options": [
    "When the g8 knight no longer guards h6",
    "Always",
    "Never"
   ],
   "answer": 0
  },
  "group": "Against the Pirc and Modern"
 },
 {
  "id": "w-alek",
  "name": "Alekhine: 2.e5 Nd5 3.d4 d6 4.Nf3",
  "requires": [
   "w-trunk"
  ],
  "moves": "e4 Nf6 e5 Nd5 d4 d6 Nf3 Bg4 Be2 e6 O-O Be7 h3 Bh5 c4 Nb6 Nc3 O-O Be3",
  "from": 1,
  "why": {
   "e5": "Kick the knight and gain space.",
   "d4": "Build a big centre.",
   "Nf3": "Develop and protect e5.",
   "Be2": "Break the pin.",
   "O-O": "Castle.",
   "h3": "Ask the bishop to decide.",
   "c4": "Kick the knight again and take more space.",
   "Nc3": "Develop and control d5 and e4.",
   "Be3": "Develop and protect d4. You have a big, safe centre."
  },
  "quiz": {
   "before": "d4",
   "q": "Black's knight is on d5 after you kicked it. What is the most solid plan?",
   "mark": [
    "d5",
    "d4"
   ],
   "options": [
    {
     "san": "d4",
     "t": "d4, building the centre",
     "why": "Right. Big centre, and next Nf3. Simple and strong."
    },
    {
     "san": "Bd3",
     "t": "Bd3, developing",
     "why": "The bishop blocks your d-pawn, so you can't support e5 with d4. After ...d6 Black wins the e5 pawn or trades it off with a good game."
    },
    {
     "san": "Qf3",
     "t": "Qf3, hitting f7 and d5",
     "why": "...e6 defends and your queen stands in the knight's way. Black is fine."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have a big, safe centre. Play Rc1, b3 and d5 or exd6 when it is good for you.",
   "q": "What does Black hope for in the Alekhine?",
   "options": [
    "That your big centre becomes a target",
    "To win the e5 pawn at once",
    "To trade queens"
   ],
   "answer": 0
  },
  "group": "Against the Alekhine (1...Nf6)"
 },
 {
  "id": "w-alek-g6",
  "name": "Alekhine: 4...g6 5.Bc4",
  "requires": [
   "w-alek"
  ],
  "moves": "e4 Nf6 e5 Nd5 d4 d6 Nf3 g6 Bc4 Nb6 Bb3 Bg7 Qe2 Nc6 O-O O-O h3",
  "from": 7,
  "why": {
   "Bc4": "Hit the d5 knight right away.",
   "Bb3": "Keep the bishop on the a2-g8 diagonal, aiming at f7.",
   "Qe2": "Protect e5 and get ready for Rd1 or e6 ideas.",
   "O-O": "Castle.",
   "h3": "Stop ...Bg4, which would pin your knight and hit e5."
  },
  "quiz": {
   "before": "Bb3",
   "q": "The knight was kicked to b6 and your bishop is attacked. Where does it go?",
   "mark": [
    "c4",
    "b6"
   ],
   "options": [
    {
     "san": "Bb3",
     "t": "Bb3",
     "why": "Right. The bishop stays on the good diagonal towards f7."
    },
    {
     "san": "Be2",
     "t": "Be2",
     "why": "Passive: ...dxe5 Nxe5 Bg7 and Black is fine (engine: about +0.1, against +0.7 for Bb3)."
    },
    {
     "san": "Bxf7+",
     "t": "Bxf7+, sacrificing",
     "why": "Kxf7 and you have one pawn for a bishop. Black's king is safe enough (engine: Black about +2.4)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Keep e5 strong (Qe2, Re1), and play a4-a5 to kick the b6 knight again.",
   "q": "Why play h3 here?",
   "options": [
    "To stop ...Bg4",
    "To attack on the kingside",
    "To make room for the queen"
   ],
   "answer": 0
  },
  "group": "Against the Alekhine (1...Nf6)"
 },
 {
  "id": "w-nimzo",
  "name": "1...Nc6 2.Nf3 d5 3.exd5",
  "requires": [
   "w-trunk"
  ],
  "moves": "e4 Nc6 Nf3 d5 exd5 Qxd5 Nc3 Qa5 d4 Bg4 Bb5 O-O-O Bxc6 bxc6 Qe2",
  "from": 1,
  "why": {
   "Nf3": "Develop. If 2...e5 it is your Italian.",
   "exd5": "Take the pawn. Black's queen has to come out.",
   "Nc3": "Hit the queen with a developing move.",
   "d4": "Take the centre.",
   "Bb5": "Pin the c6 knight.",
   "Bxc6": "Break up the pawns in front of Black's king.",
   "Qe2": "Get ready to castle. Black's king on c8 has broken pawns in front of it."
  },
  "quiz": {
   "before": "exd5",
   "q": "Black played ...d5 against your e4. What is best?",
   "mark": [
    "d5",
    "e4"
   ],
   "options": [
    {
     "san": "exd5",
     "t": "exd5",
     "why": "Right. Black's queen has to take back and you gain time against it."
    },
    {
     "san": "Nc3",
     "t": "Nc3",
     "why": "...d4 kicks your knight back. Black gains space."
    },
    {
     "san": "d3",
     "t": "d3",
     "why": "...dxe4 dxe4 Qxd1+ and the queens are off. You lose your advantage."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Black's king castled long behind broken pawns. Castle, then attack with Rb1, Qa6+ or c4 ideas.",
   "q": "What is weak in Black's position?",
   "options": [
    "The pawns in front of his king",
    "His knight",
    "Nothing"
   ],
   "answer": 0
  },
  "group": "Other first moves"
 },
 {
  "id": "w-owen",
  "name": "1...b6 2.d4 Bb7 3.Bd3",
  "requires": [
   "w-trunk"
  ],
  "moves": "e4 b6 d4 Bb7 Bd3 e6 Nf3 c5 c3 Nf6 Qe2 Be7 e5",
  "from": 1,
  "why": {
   "d4": "Take the full centre.",
   "Bd3": "Protect e4 from the b7 bishop.",
   "Nf3": "Develop.",
   "c3": "Keep the centre solid: if ...cxd4, take back with the pawn.",
   "Qe2": "Protect e4 a second time.",
   "e5": "Kick the f6 knight and take space."
  },
  "quiz": {
   "before": "Bd3",
   "q": "Black's bishop on b7 aims at e4. How do you protect it?",
   "mark": [
    "b7",
    "e4"
   ],
   "options": [
    {
     "san": "Bd3",
     "t": "Bd3",
     "why": "Right. It protects e4 and develops a piece."
    },
    {
     "san": "Nf3",
     "t": "Nf3",
     "why": "...Bxe4 just wins your pawn."
    },
    {
     "san": "e5",
     "t": "e5, gaining space",
     "why": "Playable, but it gives Black the d5 square for his pieces. Bd3 is clearly better (engine: about +0.2, against +0.8)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Castle and use your space. Against ...b6 and ...a6 lines, a big centre is a good start.",
   "q": "What is Black's bishop on b7 aiming at?",
   "options": [
    "Your e4 pawn and the long diagonal",
    "Your queen",
    "Your a-pawn"
   ],
   "answer": 0
  },
  "group": "Other first moves"
 },
 {
  "id": "w-al-g6",
  "name": "Sicilian Alapin: 2...g6 3.d4 (Accelerated Dragon)",
  "requires": [
   "w-al-d5"
  ],
  "group": "Against the Sicilian (1...c5)",
  "moves": "e4 c5 c3 g6 d4 cxd4 cxd4 d5 e5 Bg7 Nc3 Nc6 Bb5",
  "from": 3,
  "why": {
   "d4": "Take the centre now, before Black's bishop reaches g7.",
   "cxd4": "Take back with the pawn. Now you have two pawns in the centre.",
   "e5": "Push past. Your pawns on d4 and e5 take space, and Black's g7 bishop will hit a wall on d4.",
   "Nc3": "Develop and put pressure on d5.",
   "Bb5": "Pin the c6 knight, so it can't help attack d4 or e5."
  },
  "quiz": {
   "before": "e5",
   "q": "Black hit your centre with 4...d5. What is the best answer?",
   "mark": [
    "e4",
    "d5"
   ],
   "options": [
    {
     "san": "e5",
     "t": "e5, pushing past",
     "why": "Right. You keep a big centre, and the g7 bishop will bite on your d4 pawn."
    },
    {
     "san": "exd5",
     "t": "exd5, taking",
     "why": "Black gets the pawn back with ...Nf6 and ...Nxd5, and your big centre is gone."
    },
    {
     "san": "Nc3",
     "t": "Nc3, protecting e4",
     "why": "After ...dxe4 your big centre is gone, and Black is fine."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have more space. Guard d4 and e5 with Nf3 and Be3, castle, and watch for ...f6 (hitting e5) and ...Bg4 (hitting the knight that guards d4).",
   "q": "Why is the g7 bishop weak in this line?",
   "options": [
    "It bites on your d4 pawn, which is protected",
    "It is trapped and will be lost",
    "It can be taken at once"
   ],
   "answer": 0
  }
 },
 {
  "id": "w-al-g6-bg7",
  "name": "Sicilian Alapin: 2...g6 3.d4 Bg7",
  "requires": [
   "w-al-g6"
  ],
  "group": "Against the Sicilian (1...c5)",
  "moves": "e4 c5 c3 g6 d4 Bg7 Nf3 cxd4 cxd4 d5 e5 Bg4 Bb5+ Nd7 Nbd2",
  "from": 5,
  "why": {
   "Nf3": "Develop and guard d4. If Black takes on d4, you take back with the pawn and get the same big centre.",
   "cxd4": "Take back with the pawn: two pawns in the centre again.",
   "e5": "Push past, same as before: the g7 bishop hits a wall on d4.",
   "Bb5+": "Check first. Black has to block, and the piece he puts on d7 or c6 gets in the way of his other pieces.",
   "Nbd2": "Protect the f3 knight. If Black takes it with ...Bxf3, you take back with this knight and d4 stays guarded."
  },
  "quiz": {
   "before": "Nf3",
   "q": "Black played 3...Bg7, so his bishop already hits d4. What do you do?",
   "mark": [
    "g7",
    "d4"
   ],
   "options": [
    {
     "san": "Nf3",
     "t": "Nf3, guarding d4",
     "why": "Right. d4 is safe, and after ...cxd4 cxd4 you have the big centre."
    },
    {
     "san": "d5",
     "t": "d5, pushing past",
     "why": "Black is fine: his g7 bishop has the long diagonal, and ...Nf6 hits e4."
    },
    {
     "san": "Bc4",
     "t": "Bc4, developing",
     "why": "Not bad, but d4 has only one guard, so Black can keep hitting it. Guard it with Nf3 first."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Same plan as after 3...cxd4: a big centre with d4 and e5, protected by your pieces. Castle soon. If Black takes on f3, take back with the d2 knight so d4 stays guarded.",
   "q": "If Black plays ...Bxf3, how do you take back?",
   "options": [
    "With the d2 knight, so d4 stays guarded",
    "With the g-pawn",
    "You don't take back"
   ],
   "answer": 0
  }
 },
 {
  "id": "w-al-g6-d5",
  "name": "Sicilian Alapin: 2...g6 3.d4 d5",
  "requires": [
   "w-al-g6"
  ],
  "group": "Against the Sicilian (1...c5)",
  "moves": "e4 c5 c3 g6 d4 d5 dxc5 dxe4 Qxd8+ Kxd8 Na3",
  "from": 5,
  "why": {
   "dxc5": "Take the pawn. If Black takes on e4, the queens come off and his king loses castling.",
   "Qxd8+": "Trade queens with check. Black's king has to take, so it can't castle any more.",
   "Na3": "Head for b5 or c4. From there your knight hits squares near Black's king."
  },
  "quiz": {
   "before": "dxc5",
   "q": "Black played 3...d5 and attacks e4. What is the best answer?",
   "mark": [
    "c5",
    "d5",
    "e4"
   ],
   "options": [
    {
     "san": "dxc5",
     "t": "dxc5, taking",
     "why": "Right. After ...dxe4 Qxd8+ Kxd8 the queens are off and Black's king can't castle."
    },
    {
     "san": "Nd2",
     "t": "Nd2, protecting e4",
     "why": "Your knight blocks your c1 bishop, and after ...cxd4 cxd4 Black is fine."
    },
    {
     "san": "Bd3",
     "t": "Bd3, protecting e4",
     "why": "After ...dxe4 Bxe4 Nf6 Black gains time on your bishop, and his g7 bishop hits d4."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "The queens are off and Black's king is stuck in the centre. Bring pieces quickly: Na3 to b5 or c4, Be3, castle long or put a rook on d1. Black will try to win back c5, so keep an eye on it.",
   "q": "What is your main plus here?",
   "options": [
    "Black's king lost castling and you develop faster",
    "You are a piece up",
    "You can mate quickly"
   ],
   "answer": 0
  }
 },
 {
  "id": "w-al-nc6-g6",
  "name": "Sicilian Alapin: 2...Nc6 3.d4 cxd4 4.cxd4 g6? 5.d5!",
  "requires": [
   "w-al-nc6"
  ],
  "group": "Against the Sicilian (1...c5)",
  "moves": "e4 c5 c3 Nc6 d4 cxd4 cxd4 g6 d5 Nb8 Qd4 Nf6 e5 Ng8 Nf3",
  "from": 5,
  "why": {
   "cxd4": "Take back with the pawn. Two pawns in the centre.",
   "d5": "Kick the knight. It has no good square: if ...Ne5, then f4 traps it, because every square it can go to is covered. This is much stronger than 5.Be3, which lets Black play ...Bg7.",
   "Qd4": "Hit the h8 rook. Black hasn't played ...Bg7 yet, so the long diagonal is open.",
   "e5": "Kick the knight again.",
   "Nf3": "Develop. Both Black knights are back home, and you are far ahead in development."
  },
  "quiz": {
   "before": "d5",
   "q": "Black played 4...g6 before ...Bg7 and ...d5. Be3 looks natural here. How do you punish this move order?",
   "mark": [
    "c6",
    "d4"
   ],
   "options": [
    {
     "san": "d5",
     "t": "d5, kicking the knight",
     "why": "Right. The knight has no good square, and Qd4 hitting h8 comes next (engine: White +1.9)."
    },
    {
     "san": "Nf3",
     "t": "Nf3, developing",
     "why": "Good, but slower. After ...Bg7 the long diagonal is covered, and the chance to hit h8 is gone."
    },
    {
     "san": "Be3",
     "t": "Be3, developing and guarding d4",
     "why": "...Bg7 and Black has caught up: his knight is safe and his bishop is strong. You keep only a small edge (engine: about +1.0 against +1.9 for d5)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Black wasted many moves. Develop fast (Nc3, Bc4 or Bd3, castle), keep d5 and e5 protected, and attack before Black catches up.",
   "q": "Why is 5.d5 so strong here?",
   "options": [
    "The c6 knight has no good square",
    "It wins the queen",
    "It opens a file for your rook"
   ],
   "answer": 0
  }
 },
 {
  "id": "w-elephant",
  "group": "Other replies to 1...e5",
  "name": "Elephant Gambit: 2...d5",
  "requires": [
   "w-trunk"
  ],
  "moves": "e4 e5 Nf3 d5 exd5 e4 Qe2 Nf6 d3 Qxd5 Nbd2",
  "from": 3,
  "why": {
   "exd5": "Take the pawn. Black's e5 pawn is now loose, and Black has given up the centre.",
   "Qe2": "Attack the e4 pawn and pin it: if it moves, your queen looks at the black king on the e-file.",
   "d3": "Hit e4 a second time. Black will not be able to keep this pawn.",
   "Nbd2": "A third attacker on e4. Next dxe4 wins the pawn, and you stay a pawn up."
  },
  "quiz": {
   "before": "Qe2",
   "q": "Black pushed 3...e4 and attacks your knight. Which move saves the knight's tempo and hits e4?",
   "mark": [
    "e4",
    "f3"
   ],
   "options": [
    {
     "san": "Qe2",
     "t": "Qe2, attacking e4",
     "why": "Right. The queen attacks e4 and pins it on the e-file. Black has to spend moves to keep it, and you stay a pawn up."
    },
    {
     "san": "Ne5",
     "t": "Ne5, jumping forward",
     "why": "After ...Qxd5 Black wins the pawn back and his queen is very active. About equal."
    },
    {
     "san": "Nd4",
     "t": "Nd4, to the centre",
     "why": "After ...Qxd5 Black has his pawn back and attacks your knight again. About equal."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Win the e4 pawn with Qe2, d3 and Nbd2, then castle. Against 3...Bd6, play 4.d4. Against 3...Qxd5, play 4.Nc3 and gain time on the queen.",
   "q": "Which black pawn do you go after?",
   "options": [
    "The e4 pawn",
    "The c7 pawn",
    "The h7 pawn"
   ],
   "answer": 0
  }
 },
 {
  "id": "w-2bc5",
  "group": "Other replies to 1...e5",
  "name": "2...Bc5: take the pawn",
  "requires": [
   "w-trunk"
  ],
  "moves": "e4 e5 Nf3 Bc5 Nxe5 d6 Nf3 Nf6 d4 Bb6 Bd3",
  "from": 3,
  "why": {
   "Nxe5": "Black did not defend e5. Take it: you are a pawn up for free.",
   "Nf3": "Go back to a safe square. You keep the extra pawn.",
   "d4": "Take the centre and shut out the c5 bishop.",
   "Bd3": "Develop, defend e4, and get ready to castle."
  },
  "quiz": {
   "before": "Nxe5",
   "q": "Black played 2...Bc5 and left e5 alone. What do you do?",
   "mark": [
    "e5"
   ],
   "options": [
    {
     "san": "Nxe5",
     "t": "Nxe5, taking the pawn",
     "why": "Right. The pawn is free. After 3...Bxf2+ 4.Kxf2 Qh4+ there is no real attack: just play g3 or Kg1 and keep the extra piece."
    },
    {
     "san": "c3",
     "t": "c3, preparing d4",
     "why": "Good, but slower. Black gets time for ...d5, and he did not lose a pawn."
    },
    {
     "san": "Nc3",
     "t": "Nc3, developing",
     "why": "Normal, but you miss a free pawn."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are a pawn up. Castle, play c3 and Nbd2, and keep the centre. Don't fear 3...Bxf2+: after 4.Kxf2 the bishop is gone for one pawn.",
   "q": "After 2...Bc5 3.Nxe5 Bxf2+ 4.Kxf2, who is better?",
   "options": [
    "White: a piece for a pawn",
    "Black: White's king moved",
    "It is equal"
   ],
   "answer": 0
  }
 },
 {
  "id": "w-tk-4d6",
  "group": "The start, and the Max Lange (3...Nf6)",
  "name": "Two Knights: 4.d4 d6",
  "requires": [
   "w-tk-d4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 d6 O-O exd4 Nxd4 Be7 Nc3 O-O h3",
  "from": 7,
  "why": {
   "O-O": "Black's ...d6 holds e5 for now. Castle first and keep the tension; Black usually takes on d4 soon.",
   "Nxd4": "Take back with the knight. It sits in the centre and you have more space.",
   "Nc3": "Develop the last knight and protect e4.",
   "h3": "Take g4 away from Black's knight and bishop. Next comes Be3 or Bf4 and Qd2."
  },
  "quiz": {
   "before": "Nxd4",
   "q": "Black took on d4. What do you play?",
   "mark": [
    "d4"
   ],
   "options": [
    {
     "san": "Nxd4",
     "t": "Nxd4, with the knight",
     "why": "Right. The knight is strong in the centre, and you have a free, comfortable game."
    },
    {
     "san": "e5",
     "t": "e5, attacking the f6 knight",
     "why": "After ...dxe5 you are just a pawn down (engine: Black about +1.4)."
    },
    {
     "san": "Ng5",
     "t": "Ng5, going for f7",
     "why": "f7 is well defended. After ...Ne5 Black hits your bishop and you have lost time (engine: about equal, against +0.4 for Nxd4)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "A normal, slightly better position: more space, easy development. Play Be3 or Bf4, Qd2 and put a rook on d1 or e1.",
   "q": "Why h3 here?",
   "options": [
    "To stop ...Ng4 and ...Bg4",
    "To attack with g4",
    "To make room for the king"
   ],
   "answer": 0
  }
 },
 {
  "id": "w-ml-d6",
  "group": "The start, and the Max Lange (3...Nf6)",
  "name": "5...Nxe4 6.Re1 d6? wins a piece",
  "requires": [
   "w-ml-nxe4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Nxe4 Re1 d6 Rxe4+ Be7 Nxd4",
  "from": 11,
  "why": {
   "Rxe4+": "Black played ...d6, so nothing defends the knight on e4. Take it with check: you win a whole piece.",
   "Nxd4": "Take back the pawn too. You are a piece up with a big lead in development."
  },
  "quiz": {
   "before": "Rxe4+",
   "q": "Black played 6...d6 instead of 6...d5. Look at the knight on e4. What now?",
   "mark": [
    "e4",
    "e1"
   ],
   "options": [
    {
     "san": "Rxe4+",
     "t": "Rxe4+, taking the knight",
     "why": "Right. Nothing defends the knight. You are a piece up."
    },
    {
     "san": "Nxd4",
     "t": "Nxd4, taking the pawn",
     "why": "Good, but Black gets time to defend the knight with ...d5 or ...f5. Take it while nothing defends it."
    },
    {
     "san": "Bd3",
     "t": "Bd3, attacking the knight again",
     "why": "Too slow. Rxe4+ wins the knight at once."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are a piece up and already castled. Develop the rest, and trade pieces when you can: every trade brings you closer to a won endgame.",
   "q": "When you are a piece up, should you trade pieces?",
   "options": [
    "Yes: fewer pieces, fewer chances for Black",
    "No: keep all pieces",
    "Only trade queens"
   ],
   "answer": 0
  }
 },
 {
  "id": "w-ml-f5",
  "group": "The start, and the Max Lange (3...Nf6)",
  "name": "5...Nxe4 6.Re1 f5",
  "requires": [
   "w-ml-nxe4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Nxe4 Re1 f5 Bg5 Be7 Bxe7 Qxe7 Nbd2",
  "from": 11,
  "why": {
   "Bg5": "Develop with a threat: the bishop attacks the queen. Black's best is ...Be7.",
   "Bxe7": "Trade. After ...Qxe7 Black's queen is on the same file as your rook, and the e4 knight is pinned.",
   "Nbd2": "Attack the pinned knight a second time. Black can't move it, and it will fall or Black must give something back."
  },
  "quiz": {
   "before": "Bg5",
   "q": "Black defended his knight with 6...f5. Which developing move comes with a threat?",
   "mark": [
    "d8",
    "g5"
   ],
   "options": [
    {
     "san": "Bg5",
     "t": "Bg5, attacking the queen",
     "why": "Right. After ...Be7 Bxe7 Qxe7 the knight on e4 is pinned against the queen."
    },
    {
     "san": "Bb3",
     "t": "Bb3, a safe square",
     "why": "Too slow. Black plays ...Bb4 or ...d5 and holds everything. About equal (engine: about +0.3)."
    },
    {
     "san": "Nxd4",
     "t": "Nxd4, winning the pawn back",
     "why": "After ...Nxd4 Qxd4 Nf6 Black's king gets away. Much less than after Bg5 (engine: about +0.2, against +1.9)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Pile up on the pinned knight on e4: Nbd2, Bd5, Nxe4. Black's king is stuck in the centre, so open more lines.",
   "q": "Why is the e4 knight in trouble?",
   "options": [
    "It is pinned against the queen on e7",
    "It has no squares",
    "It is attacked by a pawn"
   ],
   "answer": 0
  }
 },
 {
  "id": "w-ml-qd6",
  "group": "The start, and the Max Lange (3...Nf6)",
  "name": "8...Qd6? wins a piece",
  "requires": [
   "w-ml-nxe4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Nxe4 Re1 d5 Bxd5 Qxd5 Nc3 Qd6 Nxe4 Qe6 Neg5",
  "from": 15,
  "why": {
   "Nxe4": "On d6 the queen no longer guards the e4 knight. Take it: a free piece.",
   "Neg5": "Move the knight off the e-file with a threat. Now your rook attacks the queen, and the queen can't leave the file: the black king is behind it."
  },
  "quiz": {
   "before": "Nxe4",
   "q": "Black's queen went to d6. Look at his knight on e4. What do you play?",
   "mark": [
    "e4",
    "d6"
   ],
   "options": [
    {
     "san": "Nxe4",
     "t": "Nxe4, taking the knight",
     "why": "Right. Nobody defends it. You are a piece up."
    },
    {
     "san": "Bf4",
     "t": "Bf4, attacking the queen",
     "why": "Good, but much less (engine: about +1.9, against +7.8 for Nxe4). Take the knight first."
    },
    {
     "san": "Nb5",
     "t": "Nb5, attacking the queen and c7",
     "why": "After ...Qd8 Rxe4+ Be7 you only get about +0.7. Just take the knight now."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "If Black puts the queen on e6 or e7, move your knight off the e-file with tempo (Neg5 or Ng3): the queen is pinned to the king.",
   "q": "Why can't Black's queen on e6 just walk away after Neg5?",
   "options": [
    "It is pinned: the king is behind it on the e-file",
    "It has no squares",
    "It is attacked twice"
   ],
   "answer": 0
  }
 },
 {
  "id": "w-ml-nxe5",
  "group": "The start, and the Max Lange (3...Nf6)",
  "name": "5...Bc5 6.e5 Nxe5? wins a piece",
  "requires": [
   "w-ml5-fxg7"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5 Nxe5 Nxe5 O-O c3",
  "from": 11,
  "why": {
   "Nxe5": "Black's knight took a defended pawn. Take the knight: you win a piece for a pawn (engine: about +3.6).",
   "c3": "Open lines while you are ahead in development. After ...dxc3 Nxc3 all your pieces come out fast."
  },
  "quiz": {
   "before": "Nxe5",
   "q": "Black took your e5 pawn with his knight. What now?",
   "mark": [
    "e5",
    "f3"
   ],
   "options": [
    {
     "san": "Nxe5",
     "t": "Nxe5, taking the knight",
     "why": "Right. A whole knight for the e5 pawn (engine: about +3.8)."
    },
    {
     "san": "Re1",
     "t": "Re1, pinning the knight",
     "why": "After ...d6 Nxe5 dxe5 Rxe5+ Be7 it is only equal. Nxe5 is simply a piece."
    },
    {
     "san": "Qe1",
     "t": "Qe1, attacking the knight",
     "why": "After ...d6 Black is fine, even a little better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are up a knight for two pawns. Develop everything, keep your king safe, and trade pieces.",
   "q": "How many pawns does Black have for the knight?",
   "options": [
    "One pawn",
    "Two pawns",
    "Nothing at all"
   ],
   "answer": 0
  }
 },
 {
  "id": "w-bc5-bg4",
  "group": "Against 3...Bc5",
  "name": "3...Bc5 4.O-O d6 5.c3 Bg4",
  "requires": [
   "w-bc5-d6"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Bc5 O-O d6 c3 Bg4 h3 Bh5 d3 Nf6 Nbd2",
  "from": 9,
  "why": {
   "h3": "Ask the bishop at once. If it takes on f3, you get the bishop pair; if it goes back, g4 is possible later.",
   "d3": "A quiet setup: hold e4 and develop. d4 can come later, when everything is ready.",
   "Nbd2": "The knight goes Nd2-f1-g3, where it fights the h5 bishop and covers f5."
  },
  "quiz": {
   "before": "h3",
   "q": "Black pinned your knight with 5...Bg4. What is the simple answer?",
   "mark": [
    "g4",
    "f3"
   ],
   "options": [
    {
     "san": "h3",
     "t": "h3, asking the bishop",
     "why": "Right. Black must decide now: take on f3 and give you the bishop pair, or retreat."
    },
    {
     "san": "Qb3",
     "t": "Qb3, attacking b7 and f7",
     "why": "After ...Bxf3 gxf3 Qd7 your king is open, and Black is fine."
    },
    {
     "san": "Ng5",
     "t": "Ng5, going for f7",
     "why": "...Bxd1: your knight was in the bishop's way, and you lose your queen."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "A slow game: Re1, Nf1, Ng3, and later d4 or a4-a5 against the c5 bishop. If the bishop stays on h5, Ng3 or g4 can chase or trade it.",
   "q": "Where does your d2 knight go?",
   "options": [
    "f1 and g3",
    "b3",
    "c4"
   ],
   "answer": 0
  }
 },
 {
  "id": "w-phil-be7",
  "group": "Other replies to 1...e5",
  "name": "Philidor: 4...Be7",
  "requires": [
   "w-phil"
  ],
  "moves": "e4 e5 Nf3 d6 d4 exd4 Nxd4 Be7 Nc3 Nf6 Bf4 O-O Qd2",
  "from": 7,
  "why": {
   "Nc3": "Develop and protect e4. Same plan as against 4...Nf6.",
   "Bf4": "Put the bishop on its active diagonal. It looks at d6.",
   "Qd2": "Connect your rooks. Next O-O-O and push the kingside pawns. This is the same position as in 4...Nf6."
  },
  "quiz": {
   "before": "Nc3",
   "q": "Black played 4...Be7 instead of 4...Nf6. Does your plan change?",
   "mark": [
    "e4"
   ],
   "options": [
    {
     "san": "Nc3",
     "t": "Nc3, the same plan",
     "why": "Right. Black usually plays ...Nf6 next, and you are back in the normal position."
    },
    {
     "san": "Nf5",
     "t": "Nf5, attacking the bishop",
     "why": "After ...Bxf5 exf5 your pawns are doubled and e4 is gone from the centre. About equal."
    },
    {
     "san": "f4",
     "t": "f4, a big centre",
     "why": "After ...d5! Black opens the centre while your king is still on e1. About equal."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Same plan as against 4...Nf6: Bf4, Qd2, O-O-O, then f3 and g4. Black's move order does not change it.",
   "q": "Where does your king go in this plan?",
   "options": [
    "Queenside (O-O-O)",
    "Kingside (O-O)",
    "It stays in the centre"
   ],
   "answer": 0
  }
 },
 {
  "id": "w-phil-a6",
  "group": "Other replies to 1...e5",
  "name": "Philidor: 3...a6",
  "requires": [
   "w-phil"
  ],
  "moves": "e4 e5 Nf3 d6 d4 a6 dxe5 dxe5 Qxd8+ Kxd8 Nxe5",
  "from": 5,
  "why": {
   "dxe5": "Take: Black wasted a move with ...a6, and now his e5 pawn falls.",
   "Qxd8+": "Trade queens with check. Black's king loses castling, and the e5 pawn loses its only defender.",
   "Nxe5": "Take the pawn. You are a pawn up."
  },
  "quiz": {
   "before": "Nxe5",
   "q": "Queens are off. One black pawn is now not defended. What do you play?",
   "mark": [
    "e5"
   ],
   "options": [
    {
     "san": "Nxe5",
     "t": "Nxe5, taking the pawn",
     "why": "Right. The queen on d8 was its last defender. A clean extra pawn."
    },
    {
     "san": "Bc4",
     "t": "Bc4, developing",
     "why": "Black plays ...f6 and keeps the pawn."
    },
    {
     "san": "Nc3",
     "t": "Nc3, developing",
     "why": "Black plays ...f6 or ...Bd6 and keeps the pawn."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "A pawn up with queens off. Develop, put your king on e2 or castle, and make a passed pawn later.",
   "q": "Why did Qxd8+ help you win e5?",
   "options": [
    "The queen was e5's last defender",
    "It was check, so Black lost a move",
    "Black's rook was attacked"
   ],
   "answer": 0
  }
 },
 {
  "id": "w-fr-b6",
  "group": "Against the French (1...e6)",
  "name": "French: 2...b6",
  "requires": [
   "w-fr-adv"
  ],
  "moves": "e4 e6 d4 b6 Nf3 Bb7 Bd3 c5 c3 Nf6 Qe2",
  "from": 3,
  "why": {
   "Nf3": "Just develop. Black is slow, so build the ideal centre.",
   "Bd3": "Protect e4 against the b7 bishop.",
   "c3": "Support d4. If Black takes on d4, you take back with the c-pawn and keep two centre pawns.",
   "Qe2": "Protect e4 a second time, so e5 can come when the f6 knight lands."
  },
  "quiz": {
   "before": "Bd3",
   "q": "Black's bishop on b7 attacks e4. How do you protect it?",
   "mark": [
    "e4",
    "b7"
   ],
   "options": [
    {
     "san": "Bd3",
     "t": "Bd3, developing and defending",
     "why": "Right. The bishop protects e4 and points at the black king's side."
    },
    {
     "san": "e5",
     "t": "e5, pushing past",
     "why": "Too early: Black plays ...c5 and ...Nc6 and attacks d4, and the b7 bishop gets the long diagonal."
    },
    {
     "san": "Qe2",
     "t": "Qe2, defending",
     "why": "It works, but it blocks your f1 bishop. Develop the bishop first."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Big centre, then e5 to kick the f6 knight. Castle short and attack on the kingside.",
   "q": "What is the target of Black's b7 bishop?",
   "options": [
    "Your e4 pawn",
    "Your king",
    "Your c3 pawn"
   ],
   "answer": 0
  }
 },
 {
  "id": "w-sc-nc6",
  "group": "Against the Scandinavian (1...d5)",
  "name": "Scandinavian: 2...Nc6? wins a piece",
  "requires": [
   "w-sc-qa5"
  ],
  "moves": "e4 d5 exd5 Nc6 dxc6",
  "from": 3,
  "why": {
   "dxc6": "Black left the knight where your pawn can take it. Take it: a whole piece."
  },
  "quiz": {
   "before": "dxc6",
   "q": "Black played 2...Nc6. Look at your d5 pawn. What can it take?",
   "mark": [
    "d5",
    "c6"
   ],
   "options": [
    {
     "san": "dxc6",
     "t": "dxc6, taking the knight",
     "why": "Right. A free knight."
    },
    {
     "san": "c4",
     "t": "c4, holding d5",
     "why": "Fine, but why? The knight is free."
    },
    {
     "san": "Bc4",
     "t": "Bc4, protecting d5",
     "why": "Fine, but you miss a free knight."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Always check what your pawns can take. Here, a free knight. Then just develop: Nf3, d4, Bd3 and castle.",
   "q": "What should you check first when your opponent makes an odd move?",
   "options": [
    "What you can take for free",
    "Where your king can go",
    "How to trade queens"
   ],
   "answer": 0
  }
 },
 {
  "id": "w-sc-qe5c6",
  "group": "Against the Scandinavian (1...d5)",
  "name": "Scandinavian: 3...Qe5+ 4.Be2 c6",
  "requires": [
   "w-sc-qe5"
  ],
  "moves": "e4 d5 exd5 Qxd5 Nc3 Qe5+ Be2 c6 Nf3 Qc7 d4 Nf6 O-O",
  "from": 7,
  "why": {
   "Nf3": "Develop with tempo: the knight attacks the queen.",
   "d4": "Take the centre. Your bishop on c1 is now free.",
   "O-O": "King to safety. Then Re1, Bd3 and Bg5 or Ne5."
  },
  "quiz": {
   "before": "Nf3",
   "q": "Black's queen is on e5. Which move develops and attacks it?",
   "mark": [
    "e5"
   ],
   "options": [
    {
     "san": "Nf3",
     "t": "Nf3, hitting the queen",
     "why": "Right. The queen must move again. You gain time."
    },
    {
     "san": "d3",
     "t": "d3, protecting e2",
     "why": "Too passive. The pawn blocks your own e2 bishop and you did not gain time (engine: about +0.3, against +0.9 for Nf3)."
    },
    {
     "san": "Kf1",
     "t": "Kf1, running away",
     "why": "No need: the king loses castling for nothing."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Black's queen has moved three times. Develop fast, castle and play in the centre: Re1, Bd3, Ne5.",
   "q": "Why are you better here?",
   "options": [
    "You are ahead in development",
    "You have more pawns",
    "Black's king is in check"
   ],
   "answer": 0
  }
 },
 {
  "id": "w-sc-qe5nc6",
  "group": "Against the Scandinavian (1...d5)",
  "name": "Scandinavian: 3...Qe5+ 4.Be2 Nc6",
  "requires": [
   "w-sc-qe5"
  ],
  "moves": "e4 d5 exd5 Qxd5 Nc3 Qe5+ Be2 Nc6 Nf3 Qa5 d4 Nf6 O-O",
  "from": 7,
  "why": {
   "Nf3": "Develop with tempo: the knight attacks the queen.",
   "d4": "Take the centre and take e5 and c5 away from Black's pieces.",
   "O-O": "King to safety. Next d5 or Bd2 and a3, and the black queen keeps running."
  },
  "quiz": {
   "before": "Nf3",
   "q": "Black's queen is on e5 again. Which move develops and attacks it?",
   "mark": [
    "e5"
   ],
   "options": [
    {
     "san": "Nf3",
     "t": "Nf3, hitting the queen",
     "why": "Right. You gain another tempo. White is clearly better."
    },
    {
     "san": "Nb5",
     "t": "Nb5, going for c7",
     "why": "Not bad, but after ...Nd4 Black is active. Nf3 is simpler and stronger."
    },
    {
     "san": "d3",
     "t": "d3, protecting e2",
     "why": "Passive. You gain no time on the queen."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Same idea as against 4...c6: develop with tempo, castle, take the centre with d4.",
   "q": "Why is Nf3 the first move here?",
   "options": [
    "It develops and attacks the queen",
    "It protects d4",
    "It prepares Ng5"
   ],
   "answer": 0
  }
 },
 {
  "id": "w-sc-qd8e5",
  "group": "Against the Scandinavian (1...d5)",
  "name": "Scandinavian: 3...Qd8 4.d4 e5",
  "requires": [
   "w-sc-qd8"
  ],
  "moves": "e4 d5 exd5 Qxd5 Nc3 Qd8 d4 e5 Nf3 exd4 Qxd4 Nc6 Qe4+ Be7 Bg5",
  "from": 7,
  "why": {
   "Nf3": "Don't take on e5 at once (queens come off). Develop and attack e5.",
   "Qxd4": "Take back with the queen. It is safe in the centre, and Black has nothing that attacks it fast.",
   "Qe4+": "Check, so Black must block with a piece and can't castle at once.",
   "Bg5": "Develop with a pin: the e7 bishop is stuck in front of the queen. Next O-O-O."
  },
  "quiz": {
   "before": "Nf3",
   "q": "Black hit back in the centre with 4...e5. What is best?",
   "mark": [
    "e5",
    "d4"
   ],
   "options": [
    {
     "san": "Nf3",
     "t": "Nf3, developing and attacking e5",
     "why": "Right. After ...exd4 Qxd4 you are well ahead in development."
    },
    {
     "san": "dxe5",
     "t": "dxe5, winning a pawn",
     "why": "After ...Qxd1+ the queens are off and your edge is smaller (engine: about +0.7, against +1.2 for Nf3)."
    },
    {
     "san": "Nb5",
     "t": "Nb5, going for c7",
     "why": "After ...a6 the knight must go back, and Black takes on d4. Black is better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Bg5, O-O-O, and put a rook on d1. Black's king is still in the centre, so play fast.",
   "q": "Where does your king go here?",
   "options": [
    "Queenside, with O-O-O",
    "Kingside",
    "It stays on e1"
   ],
   "answer": 0
  }
 },
// BEGIN-NEW (deep review 2026-12-15)
 {
  "id": "w-bc5-h6",
  "name": "3...Bc5: 5...h6 6.d4",
  "requires": [
   "w-bc5-d6"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Bc5 O-O d6 c3 h6 d4 exd4 cxd4 Bb6 Nc3 Nf6 h3 O-O Re1 Ne7 a4",
  "from": 9,
  "why": {
   "d4": "...h6 is only a waiting move. Hit the centre now.",
   "cxd4": "Take back with the pawn. You get a big centre.",
   "Nc3": "Develop and guard e4. Knight first: do not rush h3 or d5.",
   "h3": "Stop ...Bg4 before it pins your knight.",
   "Re1": "Put the rook behind your e4 pawn.",
   "a4": "Next comes a5, which attacks the b6 bishop."
  },
  "quiz": {
   "before": "Nc3",
   "q": "Black's bishop went back to b6. h3 looks natural here. What is best?",
   "options": [
    {
     "san": "Nc3",
     "t": "Nc3, developing and guarding e4",
     "why": "Right. Your last knight comes out, and h3 and Re1 follow when they are needed."
    },
    {
     "san": "h3",
     "t": "h3, stopping ...Bg4",
     "why": "Not wrong (engine: about +0.9, almost the same), but ...Nge7 is coming and h3 can wait: bring out the knight first."
    },
    {
     "san": "d5",
     "t": "d5, kicking the c6 knight",
     "why": "...Ne5 Nxe5 dxe5 and your d5 pawn is stuck. Your edge shrinks (engine: about +0.6)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have the bigger centre, so keep it safe: Re1, Bb3 or Bd3, Be3. Push d5 only when ...Ne5 is not good for Black.",
   "q": "Why not play d5 at once?",
   "options": [
    "Black's knight gets a strong square on e5",
    "It loses a pawn",
    "It closes your own bishop in"
   ],
   "answer": 0
  },
  "group": "Against 3...Bc5"
 },
 {
  "id": "w-bc5-a6",
  "name": "3...Bc5: 5...a6 6.d4",
  "requires": [
   "w-bc5-d6"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Bc5 O-O d6 c3 a6 d4 Ba7 dxe5 dxe5 Qxd8+ Nxd8 Nxe5 Nf6 Re1",
  "from": 9,
  "why": {
   "d4": "...a6 wastes time. Take the centre at once.",
   "dxe5": "Open the d-file. Black's bishop on a7 does not guard e5, so after the queens come off you win a pawn.",
   "Qxd8+": "Trade queens with check. If ...Nxd8, Nxe5 wins a pawn; if ...Kxd8, Bxf7 does.",
   "Nxe5": "Win the e5 pawn. Nothing on d8 can take it back.",
   "Re1": "Guard the e4 pawn and the knight on e5."
  },
  "quiz": {
   "before": "dxe5",
   "q": "Black's bishop went to a7. How do you win a pawn?",
   "options": [
    {
     "san": "dxe5",
     "t": "dxe5, opening the d-file",
     "why": "Right. After ...dxe5 Qxd8+ Nxd8 Nxe5 you are a pawn up."
    },
    {
     "san": "d5",
     "t": "d5, kicking the c6 knight",
     "why": "...Nce7 and ...f5 close the centre. No pawn is won (engine: about equal)."
    },
    {
     "san": "Re1",
     "t": "Re1, adding to the centre",
     "why": "...Qf6 and the chance to win a pawn is gone (engine: about +0.5, against +1.1 for dxe5)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are a pawn up with an easy game. Finish your development with Nd2 or Bg5 and keep e4 safe. If Black plays 6...exd4 instead, take back with cxd4 and follow the main line with Nc3 and h3.",
   "q": "How do you win the pawn after 6...Ba7?",
   "options": [
    "Trade on e5 and queens, then take with the knight",
    "Play Bxf7+ at once",
    "Play h3 and g4"
   ],
   "answer": 0
  },
  "group": "Against 3...Bc5"
 },
 {
  "id": "w-bc5-bb6",
  "name": "3...Bc5: 5...Bb6 6.d4",
  "requires": [
   "w-bc5-d6"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Bc5 O-O d6 c3 Bb6 d4 Nf6 h3 O-O a4 a5 Re1",
  "from": 9,
  "why": {
   "d4": "Take the centre. After ...exd4 cxd4 you have two big pawns.",
   "h3": "Stop ...Bg4. Black cannot pin your knight now.",
   "a4": "Threaten a5, which would chase the b6 bishop. Black often answers ...a5.",
   "Re1": "Put the rook behind e4 and watch e5."
  },
  "quiz": {
   "before": "d4",
   "q": "Black's bishop went to b6. How do you fight for the centre?",
   "options": [
    {
     "san": "d4",
     "t": "d4, taking the centre",
     "why": "Right. The b6 bishop is out of the centre, so your pawns take space."
    },
    {
     "san": "Ng5",
     "t": "Ng5, going for f7",
     "why": "...Qxg5. The knight was not protected, and you lose it."
    },
    {
     "san": "Bxf7+",
     "t": "Bxf7+, giving the bishop",
     "why": "...Kxf7 and you gave a bishop for one pawn. Black is a piece up."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "An even game, but your pieces are easier to play. Keep the tension: Re1, Nbd2 and maybe Bb3. Black's b6 bishop can be bothered by a4-a5.",
   "q": "Why play a4 here?",
   "options": [
    "To chase the b6 bishop with a5",
    "To attack the king",
    "To free the a1 rook"
   ],
   "answer": 0
  },
  "group": "Against 3...Bc5"
 },
 {
  "id": "w-bc5-qe7",
  "name": "3...Bc5: 5...Qe7 6.d4",
  "requires": [
   "w-bc5-d6"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Bc5 O-O d6 c3 Qe7 d4 Bb6 a4 a6 Re1 Nf6 b4 O-O h3",
  "from": 9,
  "why": {
   "d4": "The queen on e7 blocks Black's own pieces. Hit the centre and the bishop has to go back.",
   "a4": "Threaten a5, to push the bishop back and gain space.",
   "Re1": "Rook behind e4. Your centre is safe.",
   "b4": "Gain space on the queenside and get ready for a5.",
   "h3": "Stop ...Bg4 and ...Ng4."
  },
  "quiz": {
   "before": "d4",
   "q": "Black put the queen on e7. What do you do?",
   "options": [
    {
     "san": "d4",
     "t": "d4, hitting the centre",
     "why": "Right. The bishop must retreat and your pawns take space."
    },
    {
     "san": "Bxf7+",
     "t": "Bxf7+, giving the bishop",
     "why": "...Qxf7 and you lose a bishop for a pawn."
    },
    {
     "san": "Ng5",
     "t": "Ng5, going for f7",
     "why": "...Qxg5 d4 Qe7 dxc5 dxc5 trades your knight for his bishop, but your attack is gone and Black is a little better (engine: Black about +0.3)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "A bit better for you: you have more space. Play a5 when it hits the b6 bishop, add Nbd2 and Nf1-e3 or g3, and keep d4 solid.",
   "q": "What does a4-a5 do against the b6 bishop?",
   "options": [
    "It attacks the bishop and pushes it back",
    "It wins a pawn",
    "It opens the h-file"
   ],
   "answer": 0
  },
  "group": "Against 3...Bc5"
 },
 {
  "id": "w-bc5-bg4-nf1",
  "name": "3...Bc5: 5...Bg4 6.h3 Bh5 7.d3: the Nf1-g3 plan",
  "requires": [
   "w-bc5-bg4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Bc5 O-O d6 c3 Bg4 h3 Bh5 d3 Nf6 Nbd2 O-O Re1 a5 Nf1 h6 g4 Bg6 Ng3",
  "from": 15,
  "why": {
   "Re1": "Rook to the e-file. It guards e4 and helps d4 later.",
   "Nf1": "The knight goes to g3 to hit the bishop on h5.",
   "g4": "Chase the bishop at once. It has only g6 to go to.",
   "Ng3": "Now the knight eyes f5 and h5, and the h3 pawn keeps your g4 pawn safe."
  },
  "quiz": {
   "before": "g4",
   "q": "The bishop on h5 can only go to g6. How do you hit it?",
   "options": [
    {
     "san": "g4",
     "t": "g4, attacking the bishop",
     "why": "Right. The bishop must go to g6, and your knight comes to g3."
    },
    {
     "san": "Nh4",
     "t": "Nh4, going after the bishop",
     "why": "...Bxd1. The knight was blocking the diagonal, and you lose your queen."
    },
    {
     "san": "Qb3",
     "t": "Qb3, attacking f7 and b7",
     "why": "...Bxf3 gxf3 Qd7 and your pawns are broken. Black is better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Your king is safe and the bishop is stuck on the kingside. After g4 Bg6 Ng3, think about Nh4 or Nf5, and about h4-h5 to push the bishop back.",
   "q": "What does the knight do on g3?",
   "options": [
    "It aims at f5 and h5, next to Black's bishop",
    "It guards a2",
    "Nothing, it is on the edge"
   ],
   "answer": 0
  },
  "group": "Against 3...Bc5"
 },
 {
  "id": "w-bc5-nxe4",
  "name": "3...Bc5: 9...Nxe4 10.Nxe4 d5",
  "requires": [
   "w-bc5-d6"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Bc5 O-O d6 c3 Nf6 d4 exd4 cxd4 Bb6 Nc3 O-O h3 Nxe4 Nxe4 d5 Bxd5 Qxd5 Nc3 Qd6 d5 Ne7",
  "from": 17,
  "why": {
   "Nxe4": "Take the knight. It was Black's active piece, so keep it simple.",
   "Bxd5": "Take the pawn. Black's ...d5 hit two pieces, so take first and Black must take back with the queen.",
   "Nc3": "Hit the queen and develop at the same time.",
   "d5": "Push the pawn: it hits the c6 knight and gains space."
  },
  "quiz": {
   "before": "Bxd5",
   "q": "Black hit your bishop and knight with 10...d5. What now?",
   "options": [
    {
     "san": "Bxd5",
     "t": "Bxd5, taking the pawn",
     "why": "Right. After ...Qxd5 Nc3 you gain time against the queen."
    },
    {
     "san": "Bd3",
     "t": "Bd3, saving the bishop",
     "why": "...dxe4 Bxe4 Nxd4 and Black wins the d4 pawn (engine: Black about +0.4)."
    },
    {
     "san": "Bb5",
     "t": "Bb5, attacking the knight",
     "why": "...dxe4 and you have lost your knight: you are a pawn down. Black is clearly better (engine: Black about +1.6)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "The game is level, and that is fine: this is what you get when Black finds the best move. Your pieces are active. Develop with Re1 and Bf4, and use the d5 pawn.",
   "q": "Why take on e4 with the knight, and not play Re1?",
   "options": [
    "After Re1 Nxc3 bxc3 your pawns are damaged",
    "Knights are worth more",
    "The rook is needed on f1"
   ],
   "answer": 0
  },
  "group": "Against 3...Bc5"
 },
 {
  "id": "w-bc5-d6-h6",
  "name": "3...Bc5: 9...h6 10.Re1",
  "requires": [
   "w-bc5-d6"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Bc5 O-O d6 c3 Nf6 d4 exd4 cxd4 Bb6 Nc3 O-O h3 h6 Re1 Ne7 b4 c6 Bd3 a5 b5",
  "from": 17,
  "why": {
   "Re1": "Rook behind the e4 pawn. Now d5 and e5 can come.",
   "b4": "Gain space and take a5 away from the b6 bishop.",
   "Bd3": "Guard e4 and keep the bishop away from ...d5.",
   "b5": "Fix Black's queenside pawns and gain more space."
  },
  "quiz": {
   "before": "b4",
   "q": "Black's knight went to e7. How do you gain space?",
   "options": [
    {
     "san": "b4",
     "t": "b4, gaining space",
     "why": "Right. The b6 bishop loses the a5 square and you gain space on the queenside."
    },
    {
     "san": "d5",
     "t": "d5, gaining space",
     "why": "...Ng6 and your pawn on d5 blocks your own bishop on c4. Your edge shrinks (engine: about +0.6, against +1.2 for b4)."
    },
    {
     "san": "Bg5",
     "t": "Bg5, attacking the knight",
     "why": "...hxg5 and you have simply lost a bishop for nothing."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have more space and an easy plan: b4-b5, Bd3, Bb2 or Be3 and then e5 or d5 when it is safe. Black has few useful moves.",
   "q": "What does b4 do against the b6 bishop?",
   "options": [
    "It takes the a5 square away",
    "It attacks the bishop at once",
    "It wins a pawn"
   ],
   "answer": 0
  },
  "group": "Against 3...Bc5"
 },
 {
  "id": "w-bc5-bxd4-h6",
  "name": "3...Bc5: 5...Bxd4, then 9...h6 10.Bh4",
  "requires": [
   "w-bc5-bxd4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d4 Bxd4 Nxd4 Nxd4 Bg5 d6 f4 Qe7 f5 h6 Bh4 b5 Bd3 a6 a4 Bb7 c3",
  "from": 17,
  "why": {
   "Bh4": "Keep the pin. Do not trade your bishop: it still bothers Black.",
   "Bd3": "Step away from ...b5, and aim the bishop at the kingside.",
   "a4": "Hit the b5 pawn and open the a-file.",
   "c3": "Kick the knight on d4. This is your plan: it must leave the centre."
  },
  "quiz": {
   "before": "Bh4",
   "q": "Black asked your bishop with ...h6. Where does it go?",
   "options": [
    {
     "san": "Bh4",
     "t": "Bh4, keeping the pin",
     "why": "Right. The pin stays and your bishop keeps bothering Black (engine: about +0.4)."
    },
    {
     "san": "Bxf6",
     "t": "Bxf6, taking the knight",
     "why": "...Qxf6 and your pin is gone. The game is level, but you have lost your pressure (engine: about equal)."
    },
    {
     "san": "Bd2",
     "t": "Bd2, retreating",
     "why": "...Nxe4 and Black wins a second pawn."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are a pawn down, but you have the bishops and the initiative. Kick the d4 knight with c3, bring a knight to d2, and aim the pieces at f6 and the king.",
   "q": "What is the point of c3?",
   "options": [
    "To chase the strong knight away from d4",
    "To protect the e4 pawn",
    "To open the c-file"
   ],
   "answer": 0
  },
  "group": "Against 3...Bc5"
 },
 {
  "id": "w-tk-d6",
  "name": "Two Knights: 4.d4 exd4 5.O-O d6 6.Nxd4",
  "requires": [
   "w-tk-d4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O d6 Nxd4 Be7 Nc3 O-O Bf4 Nxd4 Qxd4 Nd7 Qd2 Bf6 Rfe1",
  "from": 9,
  "why": {
   "Nxd4": "Take back at once with the knight. It stands strong in the centre.",
   "Nc3": "Develop and guard e4.",
   "Bf4": "Hit the d6 pawn and develop.",
   "Qxd4": "Take back with the queen. Your queen has a great square in the centre.",
   "Qd2": "Step away from ...Bf6 and connect your rooks.",
   "Rfe1": "Rook behind the e4 pawn, ready for e5."
  },
  "quiz": {
   "before": "Nxd4",
   "q": "Black played 5...d6. h3 looks tempting here. What is best?",
   "options": [
    {
     "san": "Nxd4",
     "t": "Nxd4, taking back",
     "why": "Right. You get your pawn back at once, and your knight is great in the centre."
    },
    {
     "san": "h3",
     "t": "h3, playing a gambit",
     "why": "A pawn gambit. ...Be7 or ...Nxe4 and Black keeps the pawn with an easy game (engine: Black about +0.2)."
    },
    {
     "san": "Bd5",
     "t": "Bd5, hitting the knight",
     "why": "...Bg4 and Black is comfortable: the bishop on d5 does little (engine: about equal)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "A pleasant game for you: you have more space and easy development. Play Bf4 or Bg5, Re1 and Rad1, and watch ...Nxd4 and ...Bf6 against your queen.",
   "q": "Why take on d4 with the knight?",
   "options": [
    "It gets your pawn back and the knight is strong there",
    "It wins a piece",
    "It stops ...d5"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-tk-d6-nxd4",
  "name": "Two Knights: 5...d6 6.Nxd4 Nxd4",
  "requires": [
   "w-tk-d6"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O d6 Nxd4 Nxd4 Qxd4 Be7 Nc3 O-O Bf4 a6 a4 Be6 Rad1",
  "from": 11,
  "why": {
   "Qxd4": "Take back with the queen. You get your piece back, and the queen stands well in the centre.",
   "Nc3": "Develop and guard e4.",
   "Bf4": "Develop: the bishop and the queen both look at d6.",
   "a4": "Stop ...b5, which would hit your bishop.",
   "Rad1": "Put a rook behind your queen, against the d6 pawn."
  },
  "quiz": {
   "before": "Qxd4",
   "q": "Black traded knights on d4. Bxf7+ looks tempting here. What is best?",
   "mark": [
    "d4",
    "f7"
   ],
   "options": [
    {
     "san": "Qxd4",
     "t": "Qxd4, taking back",
     "why": "Right. You have your piece back, and your queen is strong in the centre."
    },
    {
     "san": "Bxf7+",
     "t": "Bxf7+, a check first",
     "why": "...Kxf7 Qxd4 and you have a pawn for a bishop: Black is winning."
    },
    {
     "san": "Be3",
     "t": "Be3, hitting the knight",
     "why": "...Nc6 and you are a knight down: Black is winning."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have more space and the d6 pawn to aim at (engine: White about +0.4). Next, bring your other rook to e1.",
   "q": "What do you aim at?",
   "options": [
    "The d6 pawn",
    "The a8 rook",
    "The h7 pawn"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-tk-4d6-nxd4",
  "name": "Two Knights: 4...d6 5.O-O exd4 6.Nxd4: 8...Nxd4",
  "requires": [
   "w-tk-4d6"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 d6 O-O exd4 Nxd4 Be7 Nc3 O-O h3 Nxd4 Qxd4 Be6 Rd1 Qc8 Bf4 Rd8 Bxe6",
  "from": 15,
  "why": {
   "Qxd4": "Take back with the queen. The knight is gone and the queen has the centre.",
   "Rd1": "Rook to the d-file, ready to hit d6.",
   "Bf4": "Attack the d6 pawn, which is now weak.",
   "Bxe6": "Trade Black's active bishop and keep the pressure on d6."
  },
  "quiz": {
   "before": "Bf4",
   "q": "Black's bishop on e6 hits your bishop on c4. How do you keep the pressure on d6?",
   "options": [
    {
     "san": "Bf4",
     "t": "Bf4, hitting d6",
     "why": "Right. The pawn on d6 is a target and you keep the better pieces."
    },
    {
     "san": "Qxa7",
     "t": "Qxa7, taking a pawn",
     "why": "...Rxa7 and you lose your queen for a pawn."
    },
    {
     "san": "Bb3",
     "t": "Bb3, saving the bishop",
     "why": "...c5 and ...c4 chase the bishop around, and Black gains space (engine: about equal)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "A small but lasting edge: Black's d6 pawn is a target and your pieces are active. Keep trading the bishops that defend it, and put the rooks on d1 and e1.",
   "q": "What is the target?",
   "options": [
    "Black's d6 pawn",
    "Black's king",
    "The h7 pawn"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-tk-nxe4-d5",
  "name": "Two Knights: 4...Nxe4 5.dxe5 d5 6.Qxd5",
  "requires": [
   "w-tk-nxe4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 Nxe4 dxe5 d5 Qxd5 Qxd5 Bxd5 Nc5 Bxc6+ bxc6 Nc3",
  "from": 9,
  "why": {
   "Qxd5": "Take the pawn with the queen. Black should trade queens.",
   "Bxd5": "Take back with the bishop. You are a pawn up.",
   "Bxc6+": "Trade your bishop for the knight to wreck Black's pawns.",
   "Nc3": "Develop. You are a pawn up and Black has doubled pawns."
  },
  "quiz": {
   "before": "Qxd5",
   "q": "Black pushed ...d5, hitting your bishop. What is best?",
   "options": [
    {
     "san": "Qxd5",
     "t": "Qxd5, taking the pawn",
     "why": "Right. After ...Qxd5 Bxd5 you keep the extra pawn, and Bxc6+ will wreck Black's pawns."
    },
    {
     "san": "exd6",
     "t": "exd6, taking en passant",
     "why": "...Bxd6 and Black develops with ease. Your extra pawn is gone (engine: about equal)."
    },
    {
     "san": "Bb5",
     "t": "Bb5, pinning the knight",
     "why": "...Bc5 and ...Bg4. Black is fine, and you missed the chance to win the d5 pawn (engine: Black about +0.3)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are a pawn up in a safe position. Develop with Nc3 and Be3, castle long if you like, and keep the e5 pawn guarded with f4 or Nd4.",
   "q": "What is wrong with Black's pawns?",
   "options": [
    "The c-pawns are doubled",
    "They are all on dark squares",
    "Nothing is wrong"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-tk-nxe4-d6",
  "name": "Two Knights: 4...Nxe4 5.dxe5 d6 6.Bxf7+",
  "requires": [
   "w-tk-nxe4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 Nxe4 dxe5 d6 Bxf7+ Kxf7 Qd5+ Be6 Qxe4 h6 Nc3",
  "from": 9,
  "why": {
   "Bxf7+": "Give the bishop to drag the king out, because the e4 knight is loose.",
   "Qd5+": "Check, and the queen hits the e4 knight at the same time.",
   "Qxe4": "Take the knight. You have won the knight back and Black's king is in the open.",
   "Nc3": "Develop and guard your queen's e4 square."
  },
  "quiz": {
   "before": "Bxf7+",
   "q": "Black played ...d6, and the e4 knight has no pawn to guard it. How do you win it?",
   "options": [
    {
     "san": "Bxf7+",
     "t": "Bxf7+, giving the bishop",
     "why": "Right. After ...Kxf7 Qd5+ the queen forks the king and the e4 knight."
    },
    {
     "san": "exd6",
     "t": "exd6, taking the pawn",
     "why": "...Bxd6 and the e4 knight is safe. The game is level (engine: about equal)."
    },
    {
     "san": "Bd5",
     "t": "Bd5, hitting the knight",
     "why": "...Nc5 and the knight gets away. You are only a little better (engine: about +0.5)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are a pawn up for the moment (...dxe5 will win it back), and Black's king is out in the open (engine: about +0.9). Castle long or short, bring the rooks to the centre and look for checks on the e-file and the diagonal to f7.",
   "q": "How do you win the e4 knight back?",
   "options": [
    "With Bxf7+ and then Qd5+, hitting both",
    "With Re1",
    "You cannot win it"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-hung",
  "name": "Hungarian: 3...Be7 4.d4 exd4 5.Nxd4",
  "requires": [
   "w-trunk"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Be7 d4 exd4 Nxd4 Nf6 Nc3 O-O O-O d6 a4",
  "from": 5,
  "why": {
   "d4": "Black's bishop is passive on e7. Open the centre.",
   "Nxd4": "Take back with the knight. It is strong in the centre.",
   "Nc3": "Develop and guard e4.",
   "O-O": "Castle. Your king is safe, and the rooks come to the centre.",
   "a4": "Stop ...b5 and keep the bishop on its diagonal."
  },
  "quiz": {
   "before": "d4",
   "q": "Black played the quiet 3...Be7. What is best?",
   "options": [
    {
     "san": "d4",
     "t": "d4, opening the centre",
     "why": "Right. Black's bishop is passive, and you develop with a free game."
    },
    {
     "san": "Ng5",
     "t": "Ng5, going for f7",
     "why": "...Bxg5. The knight was not protected, and you lose it."
    },
    {
     "san": "Bxf7+",
     "t": "Bxf7+, giving the bishop",
     "why": "...Kxf7 and Black is a bishop up for a pawn. Your attack is not ready."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "An easy, slightly better game: develop, castle and push when it opens lines. If Black plays 4...d6, answer 5.d5, kicking the knight. If Black takes ...Nxd4, then Bxf7+! wins a pawn (engine: about +1.4).",
   "q": "What if Black plays 4...Nxd4?",
   "options": [
    "Bxf7+ and Nxe5+ wins a pawn",
    "Qxd4 wins a piece",
    "Nothing special"
   ],
   "answer": 0
  },
  "group": "Other replies to 1...e5"
 },
 {
  "id": "w-ml-qg6",
  "name": "Anderssen Attack: 8...Qd6 9.Nxe4 Qg6? 10.Nf6+",
  "requires": [
   "w-ml-nxe4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Nxe4 Re1 d5 Bxd5 Qxd5 Nc3 Qd6 Nxe4 Qg6 Nf6+ Kd8 Re8#",
  "from": 15,
  "why": {
   "Nxe4": "Take the pinned knight. Black's queen is attacked, and the e-file is open.",
   "Nf6+": "A double check: the knight and the rook on e1 both hit the king. He can only move it.",
   "Re8#": "Mate. The rook gives check and the knight guards it."
  },
  "quiz": {
   "before": "Nf6+",
   "q": "Black's queen hit your e4 knight with 9...Qg6. What wins at once?",
   "options": [
    {
     "san": "Nf6+",
     "t": "Nf6+, a double check",
     "why": "Right. The knight moves with check and uncovers the rook. After ...Kd8 Re8 is mate."
    },
    {
     "san": "Nd6+",
     "t": "Nd6+, a check",
     "why": "...Kd7 and the king escapes. You are better, but there is no mate."
    },
    {
     "san": "Nh4",
     "t": "Nh4, hitting the queen",
     "why": "...Qe6 and the queen is safe. You are much better, but you missed the mate."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You won a game with this: a double check ends it in two moves. Remember the idea: when Black's king is on e8 and your rook is on e1 behind a knight, any knight move with check is a double check.",
   "q": "What makes Nf6+ so strong?",
   "options": [
    "It is a double check: the king must move",
    "It wins the queen",
    "It forks two rooks"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml5-be7-bg4",
  "name": "Max Lange: 9...Be7 10.Bxe7 Kxe7 11.Re1+ Kf6 12.c3 d3 13.Nbd2 Bg4",
  "requires": [
   "w-ml5-be7"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5 d5 exf6 dxc4 fxg7 Rg8 Bg5 Be7 Bxe7 Kxe7 Re1+ Kf6 c3 d3 Nbd2 Bg4 Re4 Qd7 h3 Bf5 Rf4 Kxg7 Nh4",
  "from": 25,
  "why": {
   "Re4": "Win the c4 pawn back with tempo. The rook hits the bishop and the pawn.",
   "h3": "Ask the g4 bishop. Black has to decide where it goes.",
   "Rf4": "Pin the f5 bishop to the king. Black has to find answers every move.",
   "Nh4": "Attack the f5 bishop a second time."
  },
  "quiz": {
   "before": "Re4",
   "q": "Black's bishop went to g4. How do you use your open e-file?",
   "options": [
    {
     "san": "Re4",
     "t": "Re4, hitting the c4 pawn and the bishop",
     "why": "Right. The rook comes into play with tempo, and Black cannot keep everything."
    },
    {
     "san": "h3",
     "t": "h3, hitting the bishop",
     "why": "...Be6 and the bishop runs to a safe square. Black keeps the pawn on c4 (engine: about equal)."
    },
    {
     "san": "Qa4",
     "t": "Qa4, hitting c4",
     "why": "...Bxf3 Nxf3 Qd5 and Black keeps his extra pawn (engine: Black about +0.6)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Your pieces are active, and Black's king has no safe place. Keep making threats. Black's pawns on c4 and d3 are weak and you should win one back (engine: about +0.2).",
   "q": "What does Rf4 do?",
   "options": [
    "It pins the bishop on f5 to the king",
    "It attacks the queen",
    "It protects the g7 pawn"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml5-f6-kg6",
  "name": "Max Lange: 9...f6 10.Re1+ Kf7 11.Bh6 Re8 12.Nbd2 Rxe1+ 13.Nxe1 Kg6",
  "requires": [
   "w-ml5-f6"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5 d5 exf6 dxc4 fxg7 Rg8 Bg5 f6 Re1+ Kf7 Bh6 Re8 Nbd2 Rxe1+ Nxe1 Kg6 Bf4 Qd5 Nxc4 Kxg7 b3 b5 Nb2",
  "from": 25,
  "why": {
   "Bf4": "Save the bishop and eye the c7 pawn.",
   "Nxc4": "Take the c4 pawn. After ...Kxg7 the material is level.",
   "b3": "Support the c4 knight and make b2 free for it.",
   "Nb2": "Reroute the knight. It is going to d3."
  },
  "quiz": {
   "before": "Bf4",
   "q": "Black's king went to g6. Your bishop on h6 is attacked. What now?",
   "options": [
    {
     "san": "Bf4",
     "t": "Bf4, keeping the bishop",
     "why": "Right. The bishop stays on a strong diagonal, and you win the c4 pawn next."
    },
    {
     "san": "Bg5",
     "t": "Bg5, hitting f6",
     "why": "...fxg5 and you lost your bishop."
    },
    {
     "san": "Nxc4",
     "t": "Nxc4, taking the pawn",
     "why": "...Kxh6 and you lose the bishop for a pawn."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Material is level, and your pieces are more active. Black's king is out in the open, and his bishop on c8 and rook on a8 are still at home. Bring a knight to d3, and don't rush c3: the d4 pawn guards that square.",
   "q": "Why not take the c4 pawn at once with the knight?",
   "options": [
    "You lose a bishop for a pawn",
    "It is a draw",
    "It loses the queen"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml-ng4-nf6",
  "name": "Max Lange: 6...Ng4 7.Bf4 d6 8.exd6 Bxd6 9.Re1+ Kf8 10.Bxd6+ Qxd6 11.h3 Nf6",
  "requires": [
   "w-ml-ng4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5 Ng4 Bf4 d6 exd6 Bxd6 Re1+ Kf8 Bxd6+ Qxd6 h3 Nf6 Nbd2 Bf5 Bb5 Rd8 Nb3 Bd7 Bxc6 Bxc6 Nfxd4",
  "from": 21,
  "why": {
   "Nbd2": "Bring the last knight to the centre and aim at d4.",
   "Bb5": "Attack the c6 knight, which guards d4.",
   "Nb3": "Go after the d4 pawn. Black cannot hold it.",
   "Bxc6": "Take the knight that guards d4. After ...Bxc6 Nxd4 you win the pawn back.",
   "Nfxd4": "Win the pawn back with the f3 knight: material is level, and Black's king on f8 still cannot castle."
  },
  "quiz": {
   "before": "Bb5",
   "q": "Black has no castling. How do you keep the pressure?",
   "options": [
    {
     "san": "Bb5",
     "t": "Bb5, attacking the knight",
     "why": "Right. The c6 knight guards the d4 pawn, so you win it back (engine: about +0.8)."
    },
    {
     "san": "Qe2",
     "t": "Qe2, bringing the queen",
     "why": "...Re8 hits your queen, and ...Bxc2 wins a pawn (engine: Black about +0.5)."
    },
    {
     "san": "Bd3",
     "t": "Bd3, hitting the bishop",
     "why": "...Bxd3 cxd3 and you have traded your good bishop and spoiled your pawns (engine: about equal)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Black's king is stuck on f8 and he cannot castle. You have won the d4 pawn back and you are better (engine: about +0.8). Now your queen and rooks take over the centre.",
   "q": "Why can't Black castle?",
   "options": [
    "The king has already moved to f8",
    "His rook is gone",
    "There is a check on f1"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml-bb4-ng5",
  "name": "Two Knights: 5...Bb4 6.e5 d5 7.Bb5 Ne4 8.Nxd4 Bd7 9.Bxc6 bxc6 10.f3 Ng5",
  "requires": [
   "w-ml-bb4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bb4 e5 d5 Bb5 Ne4 Nxd4 Bd7 Bxc6 bxc6 f3 Ng5 c3 Bc5 Be3 Bb6 f4 Ne4 Nd2",
  "from": 19,
  "why": {
   "c3": "Kick the bishop on b4 and give the d4 knight support.",
   "Be3": "Develop and support the d4 knight, which the c5 bishop attacks.",
   "f4": "Chase the g5 knight and take space.",
   "Nd2": "Trade or kick the e4 knight. Your centre is strong."
  },
  "quiz": {
   "before": "c3",
   "q": "The knight went to g5. How do you carry on?",
   "options": [
    {
     "san": "c3",
     "t": "c3, hitting the bishop",
     "why": "Right. The b4 bishop must go back, and your pawns hold the centre."
    },
    {
     "san": "h4",
     "t": "h4, hitting the knight",
     "why": "...Ne6 and the h4 pawn did nothing. Black is a bit better (engine: Black about +0.7)."
    },
    {
     "san": "Nxc6",
     "t": "Nxc6, taking the pawn",
     "why": "...Bxc6 and you lost a knight for a pawn."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Black's pawns are broken and his king is slow. Play Be3, f4 and Nd2 and go after the c6 and c7 pawns.",
   "q": "What is wrong with Black's pawns?",
   "options": [
    "The c-pawns are doubled and weak",
    "They are all on one file",
    "Nothing is wrong"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml-qa5-be7",
  "name": "Anderssen Attack: 8...Qa5 9.Nxe4 Be6 10.Neg5 O-O-O 11.Nxe6 fxe6 12.Rxe6 Be7",
  "requires": [
   "w-ml-qa5"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Nxe4 Re1 d5 Bxd5 Qxd5 Nc3 Qa5 Nxe4 Be6 Neg5 O-O-O Nxe6 fxe6 Rxe6 Be7 Ne5 Nxe5 Rxe7 Rhe8 Bd2 Qb6 Rxg7",
  "from": 23,
  "why": {
   "Ne5": "Bring the knight into play. It also hits f7 and gives the e7 bishop a problem.",
   "Rxe7": "Take the bishop, which just lost its defender.",
   "Bd2": "Develop with a gain of time against the queen.",
   "Rxg7": "Take the g7 pawn. You are a pawn up, but Black's pieces are active, so the game is about equal (engine: about 0.0)."
  },
  "quiz": {
   "before": "Ne5",
   "q": "Black's bishop went to e7. How do you go on?",
   "options": [
    {
     "san": "Ne5",
     "t": "Ne5, bringing the knight",
     "why": "Right. The knight hits f7, and after ...Nxe5 Rxe7 wins the bishop (engine: about +0.2)."
    },
    {
     "san": "Rxe7",
     "t": "Rxe7, taking the bishop",
     "why": "...Nxe7 and you gave a rook for a bishop."
    },
    {
     "san": "Bd2",
     "t": "Bd2, attacking the queen",
     "why": "...Qd5 and Black's queen is safe, and the game is level."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "The game is about level, but Black's king is a bit exposed. You are a pawn up: keep your king safe while his pieces are active.",
   "q": "What is Black's problem in this line?",
   "options": [
    "His king is a bit exposed",
    "He has no queen",
    "He has no pawns"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-al-nf6-nc3",
  "name": "Sicilian Alapin: 2...Nf6 3.e5 Nd5 4.d4 cxd4 5.cxd4 d6 6.Nf3 Nc6: 11.Nc3",
  "requires": [
   "w-al-nf6"
  ],
  "moves": "e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 cxd4 d6 Nf3 Nc6 Bc4 Nb6 Bb5 dxe5 Nxe5 Bd7 Nxd7 Qxd7 Nc3 e6 O-O Rd8 Be3 Be7 Qb3",
  "from": 19,
  "why": {
   "Nc3": "Develop. Your last knight comes out and you are ready to castle.",
   "O-O": "Castle. Your king is safe, and Black's is still in the centre.",
   "Be3": "Develop and guard d4. The d4 pawn is the base of your centre.",
   "Qb3": "Hit the b6 knight. It is defended, but Black has to be careful."
  },
  "quiz": {
   "before": "Nc3",
   "q": "Your knight and Black's bishop traded on d7. How do you develop?",
   "options": [
    {
     "san": "Nc3",
     "t": "Nc3, developing the last knight",
     "why": "Right. Now you can castle and play Be3 with a fine position (engine: about +0.1)."
    },
    {
     "san": "Qe2",
     "t": "Qe2, bringing the queen out",
     "why": "...Rc8 and ...e6: Black develops easily. The queen move gains nothing (engine: about equal)."
    },
    {
     "san": "Bxc6",
     "t": "Bxc6, trading the bishop",
     "why": "...Qxc6 and Black has traded your good bishop without a problem (engine: about equal)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "A fair position for you: a safe king, active pieces and a d-pawn that is the base of your centre. Castle, put the rooks on c1 and d1, and watch for ...e5 by Black.",
   "q": "What is your pawn structure called?",
   "options": [
    "An isolated d-pawn",
    "A pawn chain",
    "A passed pawn"
   ],
   "answer": 0
  },
  "group": "Against the Sicilian (1...c5)"
 },
 {
  "id": "w-al-nf6-e6",
  "name": "Sicilian Alapin: 2...Nf6 3.e5 Nd5 4.d4 e6 5.Nf3",
  "requires": [
   "w-al-nf6"
  ],
  "moves": "e4 c5 c3 Nf6 e5 Nd5 d4 e6 Nf3 cxd4 cxd4 d6 Bc4 Be7 O-O O-O Re1",
  "from": 7,
  "why": {
   "Nf3": "Develop and guard d4 and e5.",
   "cxd4": "Take back with the pawn. You keep a big centre.",
   "Bc4": "Hit the d5 knight.",
   "O-O": "Castle. Your king is safe.",
   "Re1": "Rook behind the e5 pawn. It holds the pawn while Black's pieces fight for it."
  },
  "quiz": {
   "before": "Nf3",
   "q": "Black played ...e6 instead of ...cxd4. How do you go on?",
   "options": [
    {
     "san": "Nf3",
     "t": "Nf3, developing",
     "why": "Right. d4 and e5 are both guarded and you keep your big centre (engine: about +0.4)."
    },
    {
     "san": "Qb3",
     "t": "Qb3, hitting the knight",
     "why": "The knight on d5 is guarded by the e6 pawn, so the queen hits nothing. ...Qc7 and ...Nc6 follow and Black is slightly better (engine: Black about +0.3)."
    },
    {
     "san": "Bb5",
     "t": "Bb5, pinning the d7 pawn",
     "why": "The pin on d7 wins nothing. ...Qa5 hits the bishop and Black is slightly better (engine: Black about +0.4)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have the centre. Keep e5 and d4 guarded, play Nc3, and use the space. If Black plays ...f6, take on f6 and open the e-file.",
   "q": "What does Re1 do here?",
   "options": [
    "It backs up the e5 pawn",
    "It attacks the king at once",
    "It guards the d1 square"
   ],
   "answer": 0
  },
  "group": "Against the Sicilian (1...c5)"
 },
 {
  "id": "w-al-nf6-bg4",
  "name": "Sicilian Alapin: 2...Nf6 3.e5 Nd5 4.d4 cxd4 5.cxd4 d6 6.Nf3 Bg4",
  "requires": [
   "w-al-nf6"
  ],
  "moves": "e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 cxd4 d6 Nf3 Bg4 Qb3 Qc7 Bb5+ Bd7 Nc3 Nxc3 exd6 exd6",
  "from": 11,
  "why": {
   "Qb3": "Hit the d5 knight and the b7 pawn at once.",
   "Bb5+": "Check. Black has to block, and ...Bd7 is the usual answer.",
   "Nc3": "Hit the knight on d5: Black has to trade or move it.",
   "exd6": "Hit the queen on c7 with the pawn, and open the e-file."
  },
  "quiz": {
   "before": "Qb3",
   "q": "Black pinned your knight with 6...Bg4. What is best?",
   "options": [
    {
     "san": "Qb3",
     "t": "Qb3, hitting d5 and b7",
     "why": "Right. The queen hits two things, and Black must lose time to answer."
    },
    {
     "san": "Be2",
     "t": "Be2, breaking the pin",
     "why": "...e6 and ...dxe5: Black untangles and the pressure is gone (engine: about +0.1)."
    },
    {
     "san": "Nbd2",
     "t": "Nbd2, guarding the knight",
     "why": "...e6 and Black gets out of the pin. The edge is gone (engine: about equal)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Qb3 hits d5 and b7, so Black has to react to your threats. Take on d6 when it comes with tempo, castle and put the rooks on e1 and d1.",
   "q": "Why is the queen on b3 good here?",
   "options": [
    "It hits both d5 and b7",
    "It guards the king",
    "It blocks the b-file"
   ],
   "answer": 0
  },
  "group": "Against the Sicilian (1...c5)"
 },
 {
  "id": "w-al-nc6-qa5",
  "name": "Sicilian Alapin: 2...Nc6 3.d4 d5 4.exd5 Qxd5 5.Nf3 Bg4 6.Be2 cxd4 7.cxd4 e6 8.Nc3 Qa5",
  "requires": [
   "w-al-nc6"
  ],
  "moves": "e4 c5 c3 Nc6 d4 d5 exd5 Qxd5 Nf3 Bg4 Be2 cxd4 cxd4 e6 Nc3 Qa5 O-O Nf6 h3 Bxf3 Bxf3 Rd8 Be3",
  "from": 15,
  "why": {
   "O-O": "Castle. Your king is safe and your rook joins the game.",
   "h3": "Ask the bishop to decide. If it takes, you get the bishop pair.",
   "Bxf3": "Take back with the bishop. It is active and you have two bishops.",
   "Be3": "Develop and guard d4."
  },
  "quiz": {
   "before": "h3",
   "q": "Black's bishop is hitting your knight. How do you ask it?",
   "options": [
    {
     "san": "h3",
     "t": "h3, asking the bishop",
     "why": "Right. After ...Bxf3 Bxf3 you have the bishop pair and an easy game."
    },
    {
     "san": "Bd3",
     "t": "Bd3, developing the bishop",
     "why": "...Nxd4 and ...Bxf3: you lose the d4 pawn."
    },
    {
     "san": "Qd2",
     "t": "Qd2, unpinning the knight",
     "why": "...Bb4 and your queen is in the way of your own pieces (engine: Black about +0.3)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are safe and, after the trade, you have two bishops. Aim for d5 and Rc1. If the d4 pawn comes under attack, defend with Be3 and Rc1.",
   "q": "What do you get after ...Bxf3 Bxf3?",
   "options": [
    "The bishop pair",
    "An extra pawn",
    "Nothing"
   ],
   "answer": 0
  },
  "group": "Against the Sicilian (1...c5)"
 },
 {
  "id": "w-al-d5-qd6",
  "name": "Sicilian Alapin: 2...d5 3.exd5 Qxd5 4.d4: 10...Qd6",
  "requires": [
   "w-al-d5"
  ],
  "moves": "e4 c5 c3 d5 exd5 Qxd5 d4 Nf6 Nf3 Bg4 Be2 e6 O-O Nc6 Be3 cxd4 cxd4 Be7 Nc3 Qd6 h3 Bf5 Qb3 O-O Rfd1 Qb4 Qxb4",
  "from": 19,
  "why": {
   "h3": "Ask the bishop to decide.",
   "Qb3": "Hit the b7 pawn and be ready to meet ...Qb4 with a queen trade.",
   "Rfd1": "Put the rook behind the d-pawn. It supports d5.",
   "Qxb4": "Trade queens. The position is level and your pieces are active."
  },
  "quiz": {
   "before": "Qb3",
   "q": "Black's queen sits on d6. What is a good move?",
   "options": [
    {
     "san": "Qb3",
     "t": "Qb3, hitting b7",
     "why": "Right. The queen hits b7, and you can answer ...Qb4 with a queen trade (engine: about equal)."
    },
    {
     "san": "Bf4",
     "t": "Bf4, hitting the queen",
     "why": "...Qxf4 and you lose a bishop."
    },
    {
     "san": "d5",
     "t": "d5, pushing the pawn",
     "why": "...Nxd5 Nxd5 exd5 and the trades help Black. Your isolated pawn is gone, but you are slightly worse (engine: Black about +0.3)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "An equal endgame with an isolated pawn. Use your active pieces: put the rooks on c1 and d1, keep the knights, and avoid a total trade of pieces.",
   "q": "What should you avoid with an isolated pawn?",
   "options": [
    "Trading all the pieces",
    "Putting the rooks on open files",
    "Using e5 for your knight"
   ],
   "answer": 0
  },
  "group": "Against the Sicilian (1...c5)"
 },
 {
  "id": "w-al-d6-nb8",
  "name": "Sicilian Alapin: 2...d6 3.d4 Nf6 4.Bd3 cxd4 5.cxd4 Nc6 6.Ne2 e5 7.d5 Nb8",
  "requires": [
   "w-al-d6"
  ],
  "moves": "e4 c5 c3 d6 d4 Nf6 Bd3 cxd4 cxd4 Nc6 Ne2 e5 d5 Nb8 O-O Nbd7 b4 a5 Ba3 Nb8 bxa5",
  "from": 13,
  "why": {
   "O-O": "Castle. Your king is safe, and the centre is closed.",
   "b4": "Gain space on the queenside. Black's pieces are cramped.",
   "Ba3": "Support the b4 pawn. The bishop aims at d6 once the pawns come off.",
   "bxa5": "Take the pawn. Black can take it back, but you stay better (engine: about +1.2)."
  },
  "quiz": {
   "before": "b4",
   "q": "Black's knights are cramped. How do you add to it?",
   "options": [
    {
     "san": "b4",
     "t": "b4, gaining space",
     "why": "Right. You gain space on the queenside, and ...a5 is met by Ba3 (engine: about +1.0)."
    },
    {
     "san": "f4",
     "t": "f4, hitting e5",
     "why": "...Ng4 and Black's knight lands on a good square. You have weakened e4 and your knight on e2 is out of play (engine: about equal)."
    },
    {
     "san": "Qb3",
     "t": "Qb3, hitting b7",
     "why": "...Nc5 and the knight trades your good bishop. The queen hit nothing (engine: about +0.3, against +1.0 for b4)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have a big space edge: Black's pieces are cramped. Keep it that way: b4, a4 and Ba3 aiming at the d6 pawn. If he takes back 11...Qxa5, play Qc1 or Qc2 and then Qb2: the b7 pawn is weak, and you stay clearly better.",
   "q": "Why is Black cramped?",
   "options": [
    "Your d5 pawn takes e6 and c6 away from the knights",
    "He has no pawns",
    "He is a piece down"
   ],
   "answer": 0
  },
  "group": "Against the Sicilian (1...c5)"
 },
 {
  "id": "w-al-d6-ne7",
  "name": "Sicilian Alapin: 2...d6 3.d4 Nf6 4.Bd3 cxd4 5.cxd4 Nc6 6.Ne2 e5 7.d5 Ne7",
  "requires": [
   "w-al-d6"
  ],
  "moves": "e4 c5 c3 d6 d4 Nf6 Bd3 cxd4 cxd4 Nc6 Ne2 e5 d5 Ne7 a4 Ng6 h4 Be7 g3 O-O Nec3",
  "from": 13,
  "why": {
   "a4": "Stop ...b5 and gain space on the queenside.",
   "h4": "Threaten h5 against the g6 knight. ...Nxh4? loses a knight to Rxh4.",
   "g3": "Keep the f4 and h4 squares safe from the knight.",
   "Nec3": "Bring the knight to the centre. Everything is guarded."
  },
  "quiz": {
   "before": "h4",
   "q": "Black's knight sits on g6. How do you hit it?",
   "options": [
    {
     "san": "h4",
     "t": "h4, threatening the knight",
     "why": "Right. If the knight takes on h4, Rxh4 wins it, and if it stays, h5 kicks it (engine: about +1.4)."
    },
    {
     "san": "f4",
     "t": "f4, hitting e5",
     "why": "...exf4 Nxf4 Ne5 and Black's knight takes a great square on e5 (engine: about equal)."
    },
    {
     "san": "Bg5",
     "t": "Bg5, pinning the knight",
     "why": "...Be7 and the bishop has to go back. You lost time (engine: about +0.4, against +1.4 for h4)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are better: more space and a safe king. Keep an eye on ...Nh4 and ...e4 by Black, put a knight on c3 and play f3 when you need to.",
   "q": "Why is h4 a good move here?",
   "options": [
    "It threatens h5 against the knight on g6",
    "It protects the king",
    "It opens the h-file"
   ],
   "answer": 0
  },
  "group": "Against the Sicilian (1...c5)"
 },
 {
  "id": "w-al-g6-f6",
  "name": "Sicilian Alapin: 2...g6 3.d4 cxd4 4.cxd4 d5 5.e5 Bg7 6.Nc3 Nc6 7.Bb5 f6",
  "requires": [
   "w-al-g6"
  ],
  "moves": "e4 c5 c3 g6 d4 cxd4 cxd4 d5 e5 Bg7 Nc3 Nc6 Bb5 f6 Nf3 Bg4 O-O fxe5 dxe5 e6 h3",
  "from": 13,
  "why": {
   "Nf3": "Develop and guard e5.",
   "O-O": "Castle. The king is safe before the centre opens.",
   "dxe5": "Take back with the pawn. Your pawn on e5 cramps Black.",
   "h3": "Ask the g4 bishop. If it takes, you get the pair."
  },
  "quiz": {
   "before": "Nf3",
   "q": "Black hits your e5 pawn with ...f6. How do you hold it?",
   "options": [
    {
     "san": "Nf3",
     "t": "Nf3, guarding e5",
     "why": "Right. The pawn is guarded twice and you keep a space edge."
    },
    {
     "san": "exf6",
     "t": "exf6, taking the pawn",
     "why": "...Nxf6 and Black's pieces come out with ease. You have lost your space edge (engine: about equal)."
    },
    {
     "san": "f4",
     "t": "f4, guarding e5 with a pawn",
     "why": "...Nh6 and Black develops easily. The f4 pawn weakens your king and you lose your edge (engine: about equal)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have more space and your pieces are ready. Castle, play Re1 and keep the e5 pawn alive. If Black takes ...fxe5, take back with dxe5. If he takes 11...Bxf3, take back with the queen: 12.Qxf3, and you have two bishops.",
   "q": "What do you do if Black takes ...fxe5?",
   "options": [
    "Take back with the d-pawn",
    "Take back with the knight",
    "Ignore it"
   ],
   "answer": 0
  },
  "group": "Against the Sicilian (1...c5)"
 },
 {
  "id": "w-al-g6-bg7-e6",
  "name": "Sicilian Alapin: 2...g6 3.d4 Bg7 4.Nf3 cxd4 5.cxd4 d5 6.e5 Bg4 7.Bb5+ Nd7 8.Nbd2 e6",
  "requires": [
   "w-al-g6-bg7"
  ],
  "moves": "e4 c5 c3 g6 d4 Bg7 Nf3 cxd4 cxd4 d5 e5 Bg4 Bb5+ Nd7 Nbd2 e6 O-O a6 Ba4 Ne7 h3 Bf5 Re1",
  "from": 15,
  "why": {
   "O-O": "Castle. Your king is safe, and the centre is closed.",
   "Ba4": "Keep the bishop: do not give it up for the knight.",
   "h3": "Hit the g4 bishop. It has to move or take.",
   "Re1": "Rook behind e5. Your big centre is safe."
  },
  "quiz": {
   "before": "Ba4",
   "q": "Black hit your bishop with ...a6. Where does it go?",
   "options": [
    {
     "san": "Ba4",
     "t": "Ba4, keeping the bishop",
     "why": "Right. The bishop keeps pinning the d7 knight, and the centre stays strong."
    },
    {
     "san": "Bxd7+",
     "t": "Bxd7+, trading bishop for knight",
     "why": "...Qxd7 and you gave away your good bishop for a knight. Black is fine (engine: about +0.4, against +0.9 for Ba4)."
    },
    {
     "san": "Bxa6",
     "t": "Bxa6, taking the pawn",
     "why": "...bxa6 and you lose a bishop for a pawn."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have a big centre and Black's pieces are passive. Castle, play h3 and Re1, and keep d4 and e5 guarded. Black's break is ...f6; be ready to answer it with exf6.",
   "q": "What is Black's best break against your centre?",
   "options": [
    "...f6",
    "...b5",
    "...h5"
   ],
   "answer": 0
  },
  "group": "Against the Sicilian (1...c5)"
 },
 {
  "id": "w-al-nc6-g6-bg7",
  "name": "Sicilian Alapin: 2...Nc6 3.d4 cxd4 4.cxd4 g6? 5.d5! Nb8 6.Qd4 Nf6 7.e5 Ng8 8.Nf3 Bg7",
  "requires": [
   "w-al-nc6-g6"
  ],
  "moves": "e4 c5 c3 Nc6 d4 cxd4 cxd4 g6 d5 Nb8 Qd4 Nf6 e5 Ng8 Nf3 Bg7 Qa4 Kf8 Be2 d6 exd6 Qxd6 O-O",
  "from": 15,
  "why": {
   "Qa4": "Pin the d7 pawn to the king. Black's best is ...Kf8, which loses castling.",
   "Be2": "Develop and get ready to castle.",
   "exd6": "Open the e-file against the king, and Black's pieces are far from it.",
   "O-O": "Castle. You are better developed and Black's king has no safe home."
  },
  "quiz": {
   "before": "Qa4",
   "q": "Black finally played ...Bg7. How do you keep your lead?",
   "options": [
    {
     "san": "Qa4",
     "t": "Qa4, pinning the d7 pawn",
     "why": "Right. The d7 pawn is pinned, and Black's best answer, ...Kf8, loses castling (engine: about +2)."
    },
    {
     "san": "Qd3",
     "t": "Qd3, retreating",
     "why": "...d6 and Black is back in the game. You missed Qa4 (engine: about +0.7, against +2.1 for Qa4)."
    },
    {
     "san": "Bc4",
     "t": "Bc4, developing",
     "why": "...d6 and Black breaks up your e5 pawn (engine: about +0.5)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are far ahead in development and Black's king is stuck in the centre. Castle, bring the rooks to e1 and d1, and open the e-file with e5 or exd6.",
   "q": "Why does Qa4 do so much?",
   "options": [
    "It pins the d7 pawn and takes away castling",
    "It wins a piece",
    "It attacks the g7 bishop"
   ],
   "answer": 0
  },
  "group": "Against the Sicilian (1...c5)"
 },
 {
  "id": "w-fr-cxd4",
  "name": "French Advance: 5...cxd4 6.cxd4",
  "requires": [
   "w-fr-adv"
  ],
  "moves": "e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 cxd4 cxd4 Nge7 Nc3 Nf5 h4 Qb6 Na4 Bb4+ Bd2 Bxd2+ Qxd2",
  "from": 9,
  "why": {
   "cxd4": "Take back with the pawn. You keep the d4-e5 chain.",
   "Nc3": "Develop and hit the d5 pawn.",
   "h4": "Get ready for g4, which chases the f5 knight.",
   "Na4": "Hit the queen and keep an eye on b6.",
   "Bd2": "Block the check and develop.",
   "Qxd2": "Take back with the queen. After 11.Kxd2? Qb4+ is check and hits the knight on a4: 12.Kc1 Nfxd4 wins your d4 pawn with an attack on your king (engine: Black about +4.6), and 12.Nc3 Qxb2+ wins your rook."
  },
  "quiz": {
   "before": "h4",
   "q": "Black's knight went to f5. How do you go on?",
   "options": [
    {
     "san": "h4",
     "t": "h4, getting ready for g4",
     "why": "Right. The pawn on h4 prepares g4, which chases the f5 knight (engine: about +0.5)."
    },
    {
     "san": "Bd3",
     "t": "Bd3, developing",
     "why": "...Nfxd4 and Black wins a pawn: d4 was hit twice (engine: Black about +0.5)."
    },
    {
     "san": "Qb3",
     "t": "Qb3, hitting b7",
     "why": "...Nfxd4 Nxd4 Nxd4 Qa4+ Nc6 and Black has won a pawn."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have space and a strong centre. Keep d4 guarded: Bd3, Be3 or Bd2, O-O. Black will try ...Qb6 and ...Bb4+; answer with Bd2 or Kf1 and never lose d4. After 11...Qb4 trade queens: 12.Qxb4 Nxb4 13.Kd2, and the ending is level, with your extra space.",
   "q": "What is the main target for Black?",
   "options": [
    "Your d4 pawn",
    "Your h-pawn",
    "Your king"
   ],
   "answer": 0
  },
  "group": "Against the French (1...e6)"
 },
 {
  "id": "w-fr-nh6",
  "name": "French Advance: 5...Nh6 6.Bxh6",
  "requires": [
   "w-fr-adv"
  ],
  "moves": "e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Nh6 Bxh6 gxh6 Bb5 Qb6 Qe2 Bg7 O-O O-O",
  "from": 9,
  "why": {
   "Bxh6": "Take the knight. Black has to wreck his own pawns.",
   "Bb5": "Pin the c6 knight, which attacks d4.",
   "Qe2": "Guard the bishop and get ready to castle.",
   "O-O": "Castle. Your king is safe, and Black's pawns are broken."
  },
  "quiz": {
   "before": "Bxh6",
   "q": "Black's knight went to the rim with 5...Nh6. How do you punish it?",
   "options": [
    {
     "san": "Bxh6",
     "t": "Bxh6, taking the knight",
     "why": "Right. After ...gxh6 Black has doubled pawns and a draughty king."
    },
    {
     "san": "dxc5",
     "t": "dxc5, taking the pawn",
     "why": "...Bxc5 and Black gets the pawn back (engine: about equal)."
    },
    {
     "san": "Qb3",
     "t": "Qb3, hitting b7",
     "why": "...Nf5 and ...cxd4: the knight escapes the rim. Black is slightly better (engine: Black about +0.6)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Black's pawns are doubled and his king is weak. Play Bb5, Qe2, O-O use your better pawns and keep d4 guarded.",
   "q": "What did Black get from ...Nh6?",
   "options": [
    "Doubled pawns and a weak king",
    "A strong knight",
    "An open file"
   ],
   "answer": 0
  },
  "group": "Against the French (1...e6)"
 },
 {
  "id": "w-fr-nf3bd7",
  "name": "French Advance: 5...Bd7 6.Be2",
  "requires": [
   "w-fr-adv"
  ],
  "moves": "e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Bd7 Be2 Nge7 O-O Nf5 dxc5 Bxc5 Bd3 O-O",
  "from": 9,
  "why": {
   "Be2": "Simple development. You will castle next.",
   "O-O": "Castle before opening the centre.",
   "dxc5": "Trade the d4 pawn for Black's c5 pawn. Black's bishop gets out, but your e5 pawn stays strong.",
   "Bd3": "Hit the f5 knight and trade it off if it stays."
  },
  "quiz": {
   "before": "Be2",
   "q": "Black played the quiet 5...Bd7. How do you develop?",
   "options": [
    {
     "san": "Be2",
     "t": "Be2, developing",
     "why": "Right. You castle next, and the centre is safe."
    },
    {
     "san": "Bb5",
     "t": "Bb5, attacking the knight",
     "why": "...Nxe5 Nxe5 Bxb5 and Black wins a pawn (engine: Black about +1.6)."
    },
    {
     "san": "Na3",
     "t": "Na3, going to c2",
     "why": "...f6 and Black attacks e5 while you lose time (engine: about equal)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "A quiet game where you have more space. Castle and play dxc5 or Re1, and keep the pawn on e5 safe. If Black takes ...cxd4, take back with cxd4.",
   "q": "What is your plan here?",
   "options": [
    "Castle, then trade on c5 or hold the centre",
    "Attack the king at once",
    "Win the d5 pawn"
   ],
   "answer": 0
  },
  "group": "Against the French (1...e6)"
 },
 {
  "id": "w-fr-c4-ne7",
  "name": "French Advance: 6...c4 7.Nbd2 Na5 8.Be2 Bd7 9.O-O Ne7",
  "requires": [
   "w-fr-c4"
  ],
  "moves": "e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 c4 Nbd2 Na5 Be2 Bd7 O-O Ne7 a4 h6 h3 a6 Re1 Nec6 Bf1",
  "from": 17,
  "why": {
   "a4": "Stop ...b5.",
   "h3": "Stop ...Bg4 and ...Ng4.",
   "Re1": "Rook behind the e5 pawn. It supports e5.",
   "Bf1": "The bishop hits the c4 pawn and watches b5 while staying safe."
  },
  "quiz": {
   "before": "a4",
   "q": "Black's pawn on c4 is a thorn. How do you keep your queenside safe?",
   "options": [
    {
     "san": "a4",
     "t": "a4, stopping ...b5",
     "why": "Right. ...b5 is stopped and Black's play on the queenside is slowed down (engine: about +0.2)."
    },
    {
     "san": "b4",
     "t": "b4, hitting the knight",
     "why": "...cxb3 e.p. and your queenside is open. Black is better (engine: Black about +1.0)."
    },
    {
     "san": "Ne1",
     "t": "Ne1, retreating",
     "why": "...O-O-O and Black gets time to attack. Your knight is passive (engine: about equal, against +0.2 for a4)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have space on the kingside, Black has space on the queenside. Keep the c4 pawn blocked and play f4 and Ng5 against his king. With a4 played, ...b5 is hard for Black.",
   "q": "Where do you attack?",
   "options": [
    "On the kingside",
    "On the queenside",
    "In the centre only"
   ],
   "answer": 0
  },
  "group": "Against the French (1...e6)"
 },
 {
  "id": "w-fr-bd7-nc4",
  "name": "French Advance: 6...Bd7 7.b4 cxd4 8.cxd4 Rc8 9.Bb2 Na5 10.Nbd2 Nc4",
  "requires": [
   "w-fr-bd7"
  ],
  "moves": "e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 Bd7 b4 cxd4 cxd4 Rc8 Bb2 Na5 Nbd2 Nc4 Nxc4 dxc4 Rc1 Qa6 d5 exd5 Qxd5",
  "from": 19,
  "why": {
   "Nxc4": "Trade the strong knight. You remove Black's best piece.",
   "Rc1": "Put the rook on the half-open file, facing the c4 pawn.",
   "d5": "Open the centre while Black's pieces are not in play.",
   "Qxd5": "Take the pawn. Black's king is still in the middle."
  },
  "quiz": {
   "before": "Nxc4",
   "q": "Black's knight went to c4. How do you deal with it?",
   "options": [
    {
     "san": "Nxc4",
     "t": "Nxc4, taking the knight",
     "why": "Right. After ...dxc4 your rook comes to c1 and the d-file opens."
    },
    {
     "san": "Bd3",
     "t": "Bd3, hitting the knight",
     "why": "...Nxb2 and your queen and bishop are both attacked. You lose material (engine: Black about +8)."
    },
    {
     "san": "Rc1",
     "t": "Rc1, attacking the knight",
     "why": "...Nxb2 and Black wins your bishop: the knight attacks your queen (engine: Black about +3.6)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Black's c4 pawn is weak and his king is in the middle. Play Rc1, d5 and open lines. Black's queen has few squares on the queenside.",
   "q": "What do you do on the c-file?",
   "options": [
    "Put a rook on c1 against the c4 pawn",
    "Close it",
    "Trade all the rooks"
   ],
   "answer": 0
  },
  "group": "Against the French (1...e6)"
 },
 {
  "id": "w-ck-adv-dxc4",
  "name": "Caro-Kann Advance: 8.c4 dxc4",
  "requires": [
   "w-ck-adv"
  ],
  "moves": "e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 Be3 Nd7 O-O Ne7 c4 dxc4 Na3 c3 Nb5 Nd5 Nxc3 Nxc3 bxc3",
  "from": 15,
  "why": {
   "Na3": "Get the knight to the c4 pawn before Black can support it.",
   "Nb5": "Hit the c3 pawn and eye d6 and c7.",
   "Nxc3": "Take the pawn. You have won the c-pawn back with a good position.",
   "bxc3": "Take back with the b-pawn. The b-file opens."
  },
  "quiz": {
   "before": "Na3",
   "q": "Black took on c4. How do you win the pawn back?",
   "options": [
    {
     "san": "Na3",
     "t": "Na3, hitting the c4 pawn",
     "why": "Right. The pawn is attacked twice and Black cannot hold it."
    },
    {
     "san": "Qa4",
     "t": "Qa4, pinning the knight",
     "why": "...Nd5 and the bishop on e3 is hit. You lose time (engine: Black about +0.4)."
    },
    {
     "san": "Nbd2",
     "t": "Nbd2, hitting the c4 pawn",
     "why": "...c3 and bxc3 Nd5: Black gets counterplay."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have the open lines and active pieces. The game is balanced, a little better for you. Use the b-file and the c-file.",
   "q": "How do you win back the c4 pawn?",
   "options": [
    "Attack it with the knight from a3",
    "Defend it with f4 and wait",
    "You do not"
   ],
   "answer": 0
  },
  "group": "Against the Caro-Kann (1...c6)"
 },
 {
  "id": "w-ck-nd7-ng6",
  "name": "Caro-Kann Advance: 5...Nd7 6.O-O Ne7 7.Nbd2 h6 8.Nb3 Ng6",
  "requires": [
   "w-ck-nd7"
  ],
  "moves": "e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 Nd7 O-O Ne7 Nbd2 h6 Nb3 Ng6 a4 a5 Ne1 Ne7 c3 Bh7 f4",
  "from": 15,
  "why": {
   "a4": "Stop ...b5 and gain space.",
   "Ne1": "Bring the knight to d3 and keep the f-pawn free.",
   "c3": "Support d4.",
   "f4": "Get your kingside pawns moving: f4-f5 comes."
  },
  "quiz": {
   "before": "a4",
   "q": "Black's knight went to g6. What is your plan?",
   "options": [
    {
     "san": "a4",
     "t": "a4, taking space",
     "why": "Right. You stop ...b5 and keep a small edge (engine: about +0.7)."
    },
    {
     "san": "h4",
     "t": "h4, chasing the knight",
     "why": "...Nxh4 Nxh4 Qxh4 and Black wins a pawn."
    },
    {
     "san": "g3",
     "t": "g3, preparing f4",
     "why": "...Bh3 hits the rook on f1. It is slow and your king is weaker (engine: about +0.4, against +0.8 for a4)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have space and a safe king. Keep d4 guarded with c3, bring the knight to d3, and push f4 and f5 when ready.",
   "q": "What is your main pawn break?",
   "options": [
    "f4-f5",
    "b4-b5",
    "h4-h5"
   ],
   "answer": 0
  },
  "group": "Against the Caro-Kann (1...c6)"
 },
 {
  "id": "w-ck-h5",
  "name": "Caro-Kann Advance: 4...h5 (instead of 4...e6)",
  "requires": [
   "w-ck-adv"
  ],
  "moves": "e4 c6 d4 d5 e5 Bf5 Nf3 h5 Be2 e6 O-O Be7 a4 Nd7 c3 Nh6",
  "from": 7,
  "why": {
   "Be2": "Simple and sound. The bishop is ready to castle.",
   "O-O": "Castle. Black's h-pawn move did not help him develop.",
   "a4": "Stop ...b5 and take space on the queenside.",
   "c3": "Support d4 and keep a big centre."
  },
  "quiz": {
   "fine": ["c4"],
   "before": "Be2",
   "q": "Black's ...h5 stops you from kicking his bishop. How do you develop?",
   "options": [
    {
     "san": "Be2",
     "t": "Be2, developing",
     "why": "Right. Everything is guarded, and Black's h-pawn is not helping him."
    },
    {
     "san": "Qd2",
     "t": "Qd2, developing the queen",
     "why": "...e6 and Black is fine, and your queen blocks your own bishop (engine: about equal)."
    },
    {
     "san": "c4",
     "t": "c4, hitting d5",
     "why": "Also playable (engine: about +0.6, the same as Be2), but ...e6 and ...dxc4 loosen your centre. We play Be2 because it keeps everything guarded."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have the space and a safe king. Play c3 and Nbd2 and keep d4 and e5 guarded. The h5 pawn gives Black no real attack, but watch for ...Bg4 pins.",
   "q": "What does ...h5 do for Black?",
   "options": [
    "It stops g4 from kicking his bishop",
    "It attacks your king",
    "It develops a piece"
   ],
   "answer": 0
  },
  "group": "Against the Caro-Kann (1...c6)"
 },
 {
  "id": "w-ck-qb6",
  "name": "Caro-Kann Advance: 4...Qb6",
  "requires": [
   "w-ck-adv"
  ],
  "moves": "e4 c6 d4 d5 e5 Bf5 Nf3 Qb6 a4 e6 a5 Qc7 c3 Be7 b4 f6",
  "from": 7,
  "why": {
   "a4": "Take space and make the queen decide: a5 comes next.",
   "a5": "Hit the queen. It has to leave b6, and c7 is a safe square.",
   "c3": "Support d4 and prepare b4.",
   "b4": "Gain space on the queenside. Black's pieces are cramped."
  },
  "quiz": {
   "before": "a4",
   "q": "Black's queen eyes your b2 pawn with 4...Qb6. How do you answer?",
   "options": [
    {
     "san": "a4",
     "t": "a4, getting ready for a5",
     "why": "Right. The queen is short of squares: a5 comes next, and the queen has to run."
    },
    {
     "san": "Bg5",
     "t": "Bg5, hitting the e7 square",
     "why": "...Qxb2 and you lose a pawn. Your bishop did nothing (engine: Black about +3)."
    },
    {
     "san": "Qd2",
     "t": "Qd2, protecting b2",
     "why": "b2 was already guarded by your c1 bishop, and the queen on d2 blocks it. ...e6 and ...c5 come next (engine: about +0.3, against +1.0 for a4)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Black's queen has been pushed back and your pawns are racing on the queenside. Keep d4 guarded with c3, castle, and watch for ...f6 breaking the e5 pawn.",
   "q": "What does a5 do?",
   "options": [
    "It chases the queen back",
    "It wins a pawn",
    "It protects the bishop"
   ],
   "answer": 0
  },
  "group": "Against the Caro-Kann (1...c6)"
 },
 {
  "id": "w-ck-e6ne7",
  "name": "Caro-Kann Advance: 4...e6 5.Be2 Ne7 6.O-O",
  "requires": [
   "w-ck-adv"
  ],
  "moves": "e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 Ne7 O-O Ng6 Be3 Nd7 Ne1 Ne7 Nd2 Bg6 c3 Nf5",
  "from": 9,
  "why": {
   "O-O": "Castle. Everything is guarded.",
   "Be3": "Guard d4 and develop.",
   "Ne1": "Make room for the f-pawn and the other knight.",
   "Nd2": "Bring the other knight in and guard the e4 square.",
   "c3": "Support d4 and keep the centre."
  },
  "quiz": {
   "before": "Be3",
   "q": "Black's knight went to g6. What is the best development?",
   "options": [
    {
     "san": "Be3",
     "t": "Be3, guarding d4",
     "why": "Right. The bishop does two jobs and keeps the centre safe."
    },
    {
     "san": "h4",
     "t": "h4, chasing the knight",
     "why": "...Nxh4 Nxh4 Qxh4 and Black wins a pawn."
    },
    {
     "san": "Bd3",
     "t": "Bd3, trading bishops",
     "why": "...Bxd3 cxd3 and Black trades off his light-squared bishop, which helps him (engine: about equal, against +0.7 for Be3)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have more space. Keep d4 and e5 safe, and play f4 and g4 when ready. Black's knights will try to take on e5 or h4.",
   "q": "What is the key square for Black's knight?",
   "options": [
    "f5, hitting d4",
    "a6",
    "h3"
   ],
   "answer": 0
  },
  "group": "Against the Caro-Kann (1...c6)"
 },
 {
  "id": "w-sc-nf6-exd5",
  "name": "Scandinavian: 2...Nf6 3.d4 Nxd5 4.Nf3 Bg4: 9.d5 exd5",
  "requires": [
   "w-sc-nf6"
  ],
  "moves": "e4 d5 exd5 Nf6 d4 Nxd5 Nf3 Bg4 Be2 e6 O-O Nc6 c4 Nb6 Nc3 Be7 d5 exd5 cxd5 Bxf3 Bxf3 Ne5 Be4 O-O Qc2",
  "from": 17,
  "why": {
   "cxd5": "Take with the pawn. The c-file opens and your d5 pawn takes space.",
   "Bxf3": "Take back with the bishop. Black's bishop is gone and you have the pair.",
   "Be4": "Put the bishop on a great diagonal, aiming at the h7 pawn.",
   "Qc2": "Develop with a threat: Bxh7+ ideas and the c-file."
  },
  "quiz": {
   "before": "Bxf3",
   "q": "Black took on f3 with the bishop. What do you play?",
   "options": [
    {
     "san": "Bxf3",
     "t": "Bxf3, taking back with the bishop",
     "why": "Right. You keep the bishop pair and your pawns stay healthy."
    },
    {
     "san": "gxf3",
     "t": "gxf3, taking back with the pawn",
     "why": "Your pawns are doubled and your king is more open (engine: about +0.1, against +0.7 for Bxf3)."
    },
    {
     "san": "Bd3",
     "t": "Bd3, moving the bishop",
     "why": "...Bxd1 and you lose your queen for a bishop."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have the bishop pair and more space. Black's pieces are not well coordinated. Play Qc2, Rd1 and Bf4, and watch Black's knight on e5.",
   "q": "Why take back with the bishop and not the queen?",
   "options": [
    "Ne5 would hit the queen",
    "It saves a move",
    "It wins a pawn"
   ],
   "answer": 0
  },
  "group": "Against the Scandinavian (1...d5)"
 },
 {
  "id": "w-sc-nf6-g6",
  "name": "Scandinavian: 2...Nf6 3.d4 Nxd5 4.Nf3 g6",
  "requires": [
   "w-sc-nf6"
  ],
  "moves": "e4 d5 exd5 Nf6 d4 Nxd5 Nf3 g6 c4 Nb6 Nc3 Bg7 Be2 O-O h3 Nc6",
  "from": 7,
  "why": {
   "c4": "Kick the d5 knight and take space.",
   "Nc3": "Develop and guard d5 and e4.",
   "Be2": "Simple development. You castle next.",
   "h3": "Stop ...Bg4 and keep the knight safe."
  },
  "quiz": {
   "before": "c4",
   "q": "Black's knight on d5 is in the centre. How do you chase it?",
   "options": [
    {
     "san": "c4",
     "t": "c4, hitting the knight",
     "why": "Right. The knight has to go to b6 and you have a big centre."
    },
    {
     "san": "Bc4",
     "t": "Bc4, hitting the knight",
     "why": "...Bg7 and ...O-O: the bishop did not help, and Black is ready to hit d4 (engine: about +0.6, against +1.0 for c4)."
    },
    {
     "san": "Nc3",
     "t": "Nc3, trading knights",
     "why": "...Nxc3 bxc3 and your pawns are damaged (engine: about equal)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have more space in the centre. Castle, play Be3 or Bf4, and keep d4 strong. Black will play ...c5 or ...Nc6 to hit it.",
   "q": "What should you watch for?",
   "options": [
    "Black hitting d4 with ...c5 or ...Nc6",
    "A mate on g2",
    "Black's queen on a5"
   ],
   "answer": 0
  },
  "group": "Against the Scandinavian (1...d5)"
 },
 {
  "id": "w-sc-nf6-c6",
  "name": "Scandinavian: 2...Nf6 3.d4 Nxd5 4.Nf3 c6",
  "requires": [
   "w-sc-nf6"
  ],
  "moves": "e4 d5 exd5 Nf6 d4 Nxd5 Nf3 c6 c4 Nf6 Nc3 Bg4 Be2 e6 h3 Bxf3 Bxf3",
  "from": 7,
  "why": {
   "c4": "Kick the knight and take the centre.",
   "Nc3": "Develop and hit d5.",
   "Be2": "Break the pin and get ready to castle.",
   "h3": "Ask the bishop.",
   "Bxf3": "Take back with the bishop and keep the pair."
  },
  "quiz": {
   "before": "c4",
   "q": "Black protected the knight with ...c6. How do you go on?",
   "options": [
    {
     "san": "c4",
     "t": "c4, hitting the knight",
     "why": "Right. The knight has to move and you take a big centre."
    },
    {
     "san": "Bc4",
     "t": "Bc4, hitting the knight",
     "why": "...Bg4 and ...e6: the bishop gains nothing and Black is comfortable (engine: about +0.4)."
    },
    {
     "san": "Be2",
     "t": "Be2, developing",
     "why": "...Nf6 and ...Bf5: Black develops with ease and you have missed c4 (engine: about +0.7, against +0.9)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have more space and the bishop pair. Castle and play Qb3 or Qc2 and Bf4, and watch for ...Bb4 pins.",
   "q": "What do you get after Bxf3?",
   "options": [
    "The bishop pair",
    "An extra pawn",
    "An attack"
   ],
   "answer": 0
  },
  "group": "Against the Scandinavian (1...d5)"
 },
 {
  "id": "w-sc-qa5-bb4",
  "name": "Scandinavian: 2...Qxd5 3.Nc3 Qa5 4.d4 Nf6 5.Nf3 Bf5 6.Bd2 c6 7.Bc4 e6 8.Qe2 Bb4",
  "requires": [
   "w-sc-qa5"
  ],
  "moves": "e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 Bf5 Bd2 c6 Bc4 e6 Qe2 Bb4 a3 Nbd7 O-O-O Bxc3 Bxc3 Qc7 Ne5",
  "from": 15,
  "why": {
   "a3": "Ask the bishop. If it takes, you get the pair.",
   "O-O-O": "Castle long and bring the rook to the d-file.",
   "Bxc3": "Take back with the bishop. Your queenside is safe.",
   "Ne5": "The knight lands on e5 and hits the d7 knight and the f7 pawn."
  },
  "quiz": {
   "before": "a3",
   "q": "Black hit your knight with 8...Bb4. How do you ask it?",
   "options": [
    {
     "san": "a3",
     "t": "a3, asking the bishop",
     "why": "Right. After ...Bxc3 Bxc3 you have two bishops and the e5 square."
    },
    {
     "san": "Bd3",
     "t": "Bd3, moving the bishop",
     "why": "...Bxd3 Qxd3 O-O and Black has traded off his light-squared bishop. It is level."
    },
    {
     "san": "Qe3",
     "t": "Qe3, unpinning the knight",
     "why": "...Bxc2 and Black wins a pawn (engine: Black about +0.6)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have two bishops and more space. Your king goes long and you push on the kingside with Ne5. Take care of the a3 pawn. If he takes 12...Nxe5, take back with the pawn: 13.dxe5 hits the knight on f6, and after ...Nd5 your bishop goes to d4.",
   "q": "What is the idea of a3?",
   "options": [
    "To ask the bishop and win the pair",
    "To castle short",
    "To protect b2"
   ],
   "answer": 0
  },
  "group": "Against the Scandinavian (1...d5)"
 },
 {
  "id": "w-sc-qd6-nc6",
  "name": "Scandinavian: 2...Qxd5 3.Nc3 Qd6 4.d4 Nf6 5.Nf3 a6 6.g3 Bg4 7.h3 Bxf3 8.Qxf3 Nc6",
  "requires": [
   "w-sc-qd6"
  ],
  "moves": "e4 d5 exd5 Qxd5 Nc3 Qd6 d4 Nf6 Nf3 a6 g3 Bg4 h3 Bxf3 Qxf3 Nc6 Be3 e6 Bg2 Be7 O-O-O O-O-O a3",
  "from": 15,
  "why": {
   "Be3": "Guard d4 and develop. Black's knight has hit d4, but your bishop holds it.",
   "Bg2": "Develop with the bishop on its best diagonal.",
   "O-O-O": "Castle long. The rook comes to the d-file.",
   "a3": "Stop ...Nb4 and keep the pieces safe."
  },
  "quiz": {
   "before": "Be3",
   "q": "Black's knight hits your d4 pawn. How do you hold it?",
   "options": [
    {
     "san": "Be3",
     "t": "Be3, guarding d4",
     "why": "Right. d4 is guarded, and you keep the bishop pair and your lead."
    },
    {
     "san": "Bg2",
     "t": "Bg2, developing",
     "why": "...Qxd4 takes the pawn, and you only get a little compensation (engine: about +0.4, against +1.4 for Be3)."
    },
    {
     "san": "d5",
     "t": "d5, hitting the knight",
     "why": "...Nd4 hits the queen, and ...Qe5+ is next. The knight on d4 is strong (engine: about equal)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are better in development and you have the bishop pair. Castle long and play Rd1, Bf4 and Ne4 to hit the queen. Black's queen is exposed.",
   "q": "What is your edge?",
   "options": [
    "The bishop pair and more space",
    "An extra pawn",
    "A mating attack"
   ],
   "answer": 0
  },
  "group": "Against the Scandinavian (1...d5)"
 },
 {
  "id": "w-sc-qd8-nbd7",
  "name": "Scandinavian: 2...Qxd5 3.Nc3 Qd8 4.d4 Nf6 5.Nf3 Bg4 6.h3 Bxf3 7.Qxf3 c6 8.Be3 e6 9.Bd3 Nbd7",
  "requires": [
   "w-sc-qd8"
  ],
  "moves": "e4 d5 exd5 Qxd5 Nc3 Qd8 d4 Nf6 Nf3 Bg4 h3 Bxf3 Qxf3 c6 Be3 e6 Bd3 Nbd7 O-O-O Bb4 Ne2 Nd5 Kb1 Nxe3 fxe3",
  "from": 17,
  "why": {
   "O-O-O": "Castle long. Your rook comes to the d-file.",
   "Ne2": "Step out of the bishop's attack and bring the knight to the centre.",
   "Kb1": "Move the king off the c-file before the knights jump.",
   "fxe3": "Take back with the pawn. The f-file opens and your centre is big."
  },
  "quiz": {
   "before": "O-O-O",
   "q": "Black's pieces are coming out slowly. How do you use your lead?",
   "options": [
    {
     "san": "O-O-O",
     "t": "O-O-O, castling long",
     "why": "Right. The rook comes to d1 and you have all your pieces out."
    },
    {
     "san": "d5",
     "t": "d5, pushing the pawn",
     "why": "...cxd5 and Black wins a pawn. Your centre is not ready."
    },
    {
     "san": "Bg5",
     "t": "Bg5, pinning the knight",
     "why": "...Be7 and Black unpins easily. Your bishop has left e3, where it guarded d4 (engine: about +0.2, against +0.7 for O-O-O)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are ahead in development and Black's pieces are cramped. Castle long, bring the rooks to the centre, and play e5 or d5 when it wins space.",
   "q": "Where does your king go?",
   "options": [
    "Long, with O-O-O",
    "Short",
    "It stays in the centre"
   ],
   "answer": 0
  },
  "group": "Against the Scandinavian (1...d5)"
 },
 {
  "id": "w-petrov-nd7",
  "name": "Petrov: 3.Nxe5 d6 4.Nf3 Nxe4 5.Nc3 Nxc3 6.dxc3 Be7 7.Be3 O-O 8.Qd2 Nd7",
  "requires": [
   "w-petrov"
  ],
  "moves": "e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 Nc3 Nxc3 dxc3 Be7 Be3 O-O Qd2 Nd7 O-O-O c6 h4 d5 Bd3 Nc5 Ng5",
  "from": 15,
  "why": {
   "O-O-O": "Castle long. You will attack on the kingside with the h-pawn.",
   "h4": "Start the pawn storm. It gains space and hits g5.",
   "Bd3": "Develop and aim at h7.",
   "Ng5": "Go for h7 and f7. Black has to be careful."
  },
  "quiz": {
   "before": "O-O-O",
   "q": "Black's knight went to d7. How do you play for a win?",
   "options": [
    {
     "san": "O-O-O",
     "t": "O-O-O, castling long",
     "why": "Right. Your king is safe, and your h-pawn can come forward."
    },
    {
     "san": "h4",
     "t": "h4, starting the attack",
     "why": "...Nf6 and ...Re8 hit your king in the centre. It is equal now (engine: about equal)."
    },
    {
     "san": "Bxa7",
     "t": "Bxa7, taking the pawn",
     "why": "...Rxa7 and you lose a bishop for a pawn."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have an easy plan: attack on the kingside with h4-h5 and Ng5, with your king on the queenside. Black plays on the queenside with ...c5 and ...b5.",
   "q": "Where does the king go in this line?",
   "options": [
    "Long, with O-O-O",
    "Short",
    "To e2"
   ],
   "answer": 0
  },
  "group": "Other replies to 1...e5"
 },
 {
  "id": "w-phil-nc6",
  "name": "Philidor: 3.d4 exd4 4.Nxd4 Nf6 5.Nc3 Be7 6.Bf4 O-O 7.Qd2 Nc6",
  "requires": [
   "w-phil"
  ],
  "moves": "e4 e5 Nf3 d6 d4 exd4 Nxd4 Nf6 Nc3 Be7 Bf4 O-O Qd2 Nc6 O-O-O Nxd4 Qxd4 a6 e5 dxe5 Qxe5",
  "from": 13,
  "why": {
   "O-O-O": "Castle long. Your queen and rook line up in the centre.",
   "Qxd4": "Take back with the queen. The centre is yours.",
   "e5": "Strike at once: e5 hits the d6 pawn and the f6 knight.",
   "Qxe5": "Take back on e5. Your pieces are more active (engine: about +0.5)."
  },
  "quiz": {
   "before": "O-O-O",
   "q": "Black's knight hit your d4 knight. How do you go on?",
   "options": [
    {
     "san": "O-O-O",
     "t": "O-O-O, castling long",
     "why": "Right. After ...Nxd4 Qxd4 you have a strong queen in the centre."
    },
    {
     "san": "Nxc6",
     "t": "Nxc6, trading",
     "why": "...bxc6 and Black gets the half-open b-file and a solid centre (engine: about +0.2, against +0.6 for O-O-O)."
    },
    {
     "san": "Ndb5",
     "t": "Ndb5, hitting c7",
     "why": "...a6 kicks the knight back and Black gains time and space (engine: Black about +0.6)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are a bit more active: castle long, take on d4 with the queen, and open the centre with e5. Black's king has to watch the diagonal.",
   "q": "What is the key move here?",
   "options": [
    "e5, opening the position",
    "h3, a waiting move",
    "a3, a waiting move"
   ],
   "answer": 0
  },
  "group": "Other replies to 1...e5"
 }
// END-NEW
,
// the Max Lange gaps (2026-12-24): 5...Be7, 5...d5, 6...Ne4 and 6...Ng8
 {
  "id": "w-ml-ne4",
  "name": "Max Lange: 6...Ne4 7.Qe2",
  "requires": [
   "w-ml5-fxg7"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5 Ne4 Qe2 d5 exd6 O-O Qxe4 Bxd6 Bg5",
  "from": 11,
  "why": {
   "Qe2": "Attack the knight with your queen. It has no good square to run to.",
   "exd6": "Take en passant. The d5 pawn was holding his knight.",
   "Qxe4": "Take the knight. You are a piece up.",
   "Bg5": "Develop and hit his queen."
  },
  "quiz": {
   "before": "Qe2",
   "q": "His knight jumped to e4. How do you punish it?",
   "options": [
    {
     "san": "Qe2",
     "t": "Qe2, hitting the knight",
     "why": "Right. The knight has nowhere good to go, and you are winning a piece (engine: about +6)."
    },
    {
     "san": "Re1",
     "t": "Re1, hitting it with the rook",
     "why": "Still strong, but it lets him grab the f2 pawn and the game gets messy. The queen is simpler and stronger."
    },
    {
     "san": "Nbd2",
     "t": "Nbd2, offering a trade",
     "why": "...Nxd2 and he trades his problem knight away."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are a knight up: develop, trade pieces and keep your king safe. If 7...Nxf2, just take with the queen. If 8...f5, Bg5 hits his queen.",
   "q": "What do you do with an extra knight?",
   "options": [
    "Trade pieces",
    "Sacrifice it back",
    "Stop developing"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml-ng8",
  "name": "Max Lange: 6...Ng8 7.Ng5",
  "requires": [
   "w-ml5-fxg7"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5 Ng8 Ng5 Nh6 Re1 Be7 Qh5 O-O Nxh7 Kxh7 Bd3+ Kh8 Bxh6 g6 Qh3",
  "from": 11,
  "why": {
   "Ng5": "His knight went all the way home. Aim your knight and bishop at the f7 pawn.",
   "Re1": "Guard your e5 pawn, so your knight and queen are free to attack.",
   "Qh5": "Bring in the queen. It hits the f7 pawn and the knight on h6.",
   "Nxh7": "Break open the king. This sacrifice works because of the check that follows.",
   "Bd3+": "Check along the diagonal. After the king moves, the knight on h6 falls.",
   "Bxh6": "Take the knight. You have your piece back.",
   "Qh3": "Step back on the h-file. Your queen still protects your bishop."
  },
  "quiz": {
   "before": "Nxh7",
   "q": "Black has castled. How do you break through?",
   "options": [
    {
     "san": "Nxh7",
     "t": "Nxh7, a sacrifice",
     "why": "Right. After ...Kxh7, Bd3 is check and you win the knight on h6 (engine: about +5)."
    },
    {
     "san": "Bd3",
     "t": "Bd3, lining up on h7",
     "why": "...d6 and he starts to fight back. You are still better, but much less."
    },
    {
     "san": "Nxf7",
     "t": "Nxf7, forking",
     "why": "...Nxf7 takes it back and you do not get enough for your knight."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "His king is bare and your bishop hits the rook on f8. Bring the b1 knight in. If 7...d5, play exd6. If 7...Nxe5, play Re1.",
   "q": "What should you keep on the board?",
   "options": [
    "The queens",
    "Nothing, trade everything",
    "Only the pawns"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml-be7",
  "name": "Two Knights: 5...Be7 6.Nxd4",
  "requires": [
   "w-tk-d4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Be7 Nxd4 Nxd4 Qxd4 O-O Nc3 d6 Bf4 Be6 Rad1 Bxc4 Qxc4",
  "from": 9,
  "why": {
   "Nxd4": "Take the d4 pawn back. Material is level and your knight stands in the centre.",
   "Qxd4": "Take back with the queen. With his knight gone from c6, nothing attacks it here.",
   "Nc3": "Develop the knight and guard e4.",
   "Bf4": "Develop the bishop and hit the d6 pawn.",
   "Rad1": "Bring the rook to the d-file, behind your queen and facing the d6 pawn.",
   "Qxc4": "Take back with the queen. You have more space and your rooks are ready."
  },
  "quiz": {
   "before": "Nxd4",
   "q": "Black played 5...Be7 and keeps quiet. What do you do?",
   "options": [
    {
     "san": "Nxd4",
     "t": "Nxd4, taking the pawn back",
     "why": "Right. Material is level, your knight is in the centre and your pieces come out easily (engine: about +0.4)."
    },
    {
     "san": "e5",
     "t": "e5, chasing the knight",
     "why": "...Ne4 and the knight is well placed there. Your edge is gone."
    },
    {
     "san": "c3",
     "t": "c3, offering a second pawn",
     "why": "...Nxe4 takes your e4 pawn and you do not get enough for it."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have more space and he has to defend d6. Put your rooks on d1 and e1 and keep e4 safe. If 9...c5, step back with Qd3: no black pawn guards d5 then. If 7...d6 before castling, play Nc3 and Bf4 just the same.",
   "q": "Where do your rooks belong here?",
   "options": [
    "On d1 and e1",
    "On a1 and h1",
    "Traded off at once"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml-be7-oo",
  "name": "Two Knights: 5...Be7 6.Nxd4 O-O 7.Nc3",
  "requires": [
   "w-ml-be7"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Be7 Nxd4 O-O Nc3 Ne5 Bb3 d6 Bf4 Bg4 f3 Bd7 a4",
  "from": 11,
  "why": {
   "Nc3": "Develop the knight and guard e4.",
   "Bb3": "Step back, so that his knight cannot trade your good bishop.",
   "Bf4": "Develop the bishop and hit the knight on e5.",
   "f3": "Hit the bishop on g4 and make the e4 pawn solid.",
   "a4": "Take space on the queenside. The a2 square is now free for your bishop."
  },
  "quiz": {
   "before": "Nc3",
   "q": "Black castled with 6...O-O. What is your next move?",
   "options": [
    {
     "san": "Nc3",
     "t": "Nc3, developing and guarding e4",
     "why": "Right. Simple and strong: your pawn is safe and you keep more space."
    },
    {
     "san": "e5",
     "t": "e5, chasing the knight",
     "why": "...Nxe5 just takes your pawn, and he has an easy game."
    },
    {
     "san": "Nxc6",
     "t": "Nxc6, trading knights",
     "why": "...dxc6 and his pieces come out freely. Your edge is nearly gone."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have more space. Play Re1 and keep your pieces on the board. If 7...Nxd4, take with the queen: it is the same position as after 6...Nxd4. If 7...d6, play Bf4.",
   "q": "Who has more space here?",
   "options": [
    "White",
    "Black",
    "Nobody"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml-d5",
  "name": "Two Knights: 5...d5 6.exd5 Nxd5 7.Ng5",
  "requires": [
   "w-tk-d4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O d5 exd5 Nxd5 Ng5 Be7 Nxf7 Kxf7 Qf3+ Bf6 Bxd5+ Be6 Bxe6+ Kxe6 Nd2",
  "from": 9,
  "why": {
   "exd5": "Take the pawn. His centre opens while his king is still on e8.",
   "Ng5": "Your knight goes after the f7 pawn.",
   "Nxf7": "Sacrifice the knight and pull his king into the open.",
   "Qf3+": "A check that also attacks the knight on d5.",
   "Bxd5+": "Take the knight back with check.",
   "Bxe6+": "Trade the bishops with check and keep his king in the middle.",
   "Nd2": "Bring out your last knight. It is heading for e4."
  },
  "quiz": {
   "before": "Nxf7",
   "q": "Black played 7...Be7 against your knight. What is the point of your attack?",
   "options": [
    {
     "san": "Nxf7",
     "t": "Nxf7, sacrificing",
     "why": "Right. You get the piece back with a check on f3, and his king is stuck in the middle (engine: about +3)."
    },
    {
     "san": "Nf3",
     "t": "Nf3, going back",
     "why": "...Bg4 pins your knight, and he keeps an extra pawn. The chance is gone."
    },
    {
     "san": "Ne4",
     "t": "Ne4, a calm square",
     "why": "...Nb6 hits your bishop, and he is simply a pawn up."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Material is level but his king stands on e6. Play Ne4 and bring the rooks to the middle. If 7...h6, check with Re1 first. If 9...Ke6, check with Re1 too.",
   "q": "Why are you much better here?",
   "options": [
    "His king is in the open",
    "You are a rook up",
    "He has no pawns"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml-be7-nxe4",
  "name": "Two Knights: 5...Be7 6.Nxd4 Nxe4 7.Nf5",
  "requires": [
   "w-ml-be7"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Be7 Nxd4 Nxe4 Nf5 Bf6 Qd5 O-O Qxe4 d5 Bxd5 Bxf5 Qxf5 Ne7 Bxf7+ Rxf7 Qe4",
  "from": 11,
  "why": {
   "Nf5": "Jump at the bishop on e7 and the g7 pawn. This is much stronger than Re1.",
   "Qd5": "Attack the knight on e4 and keep your own knight on f5.",
   "Qxe4": "Win the knight back.",
   "Bxd5": "Take the pawn. Your bishop now aims at f7 and the c6 knight.",
   "Qxf5": "Take back with the queen.",
   "Bxf7+": "Your bishop is attacked twice. Give it for the f7 pawn, with check.",
   "Qe4": "Move the queen to safety. Material is now a pawn in your favour."
  },
  "quiz": {
   "before": "Nf5",
   "q": "Black took your e4 pawn with 6...Nxe4. What is the strongest answer?",
   "options": [
    {
     "san": "Nf5",
     "t": "Nf5, hitting e7 and g7",
     "why": "Right. He has to deal with that first, and you win the knight on e4 back."
    },
    {
     "san": "Re1",
     "t": "Re1, pinning the knight",
     "why": "...d5 and the knight is well defended. You stay a pawn down with little for it."
    },
    {
     "san": "Nxc6",
     "t": "Nxc6, trading knights",
     "why": "...bxc6 and you are just a pawn down."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are a pawn up: develop Nc3 and trade pieces. If 7...O-O, Qg4 threatens mate on g7 and hits the knight. If 7...d5, take on g7 with check first.",
   "q": "What do you want now that you are a pawn up?",
   "options": [
    "Trade pieces calmly",
    "Sacrifice another piece",
    "Keep the king in the centre"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml-be7-c5",
  "name": "Two Knights: 5...Be7 6.Nxd4, 8...c5",
  "requires": [
   "w-ml-be7"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Be7 Nxd4 Nxd4 Qxd4 O-O Nc3 c5 Qd3 d6 Bf4 Be6 Rad1 Bxc4 Qxc4",
  "from": 15,
  "why": {
   "Qd3": "Step back to d3. His pawn has gone past d5, and now no black pawn guards that square.",
   "Bf4": "Develop the bishop and aim at the d6 pawn.",
   "Rad1": "Rook to the d-file. His d6 pawn has no pawn left to protect it.",
   "Qxc4": "Take back with the queen. It stays active and your rooks keep their good files."
  },
  "quiz": {
   "before": "Qd3",
   "q": "Black pushed 8...c5 at your queen. Where does it go?",
   "options": [
    {
     "san": "Qd3",
     "t": "Qd3, keeping an eye on the d-file",
     "why": "Right. From d3 the queen watches d5 and d6, and your rook can come to d1."
    },
    {
     "san": "Qxc5",
     "t": "Qxc5, taking the pawn",
     "why": "...Bxc5 wins your queen: the e7 bishop was guarding that pawn."
    },
    {
     "san": "Qe5",
     "t": "Qe5, towards the centre",
     "why": "...d6 hits your queen at once, so you lose a move."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "His d6 pawn is weak and no black pawn guards d5. Bring your other rook to e1 and look for Nd5.",
   "q": "Which square is weak in his camp?",
   "options": [
    "d5",
    "a2",
    "g1"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml-be7-b6",
  "name": "Two Knights: 5...Be7 6.Nxd4, 8...b6",
  "requires": [
   "w-ml-be7"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Be7 Nxd4 Nxd4 Qxd4 O-O Nc3 b6 e5 Ne8 Bf4 d6 Qe4 Rb8 Rad1",
  "from": 15,
  "why": {
   "e5": "Push at once. The knight on f6 is attacked and has to go back.",
   "Bf4": "Develop the bishop and hold your pawn on e5.",
   "Qe4": "Your queen goes to e4 and now attacks the rook on a8.",
   "Rad1": "Bring a rook to the d-file, facing his d6 pawn. Your other rook can go to e1 next."
  },
  "quiz": {
   "before": "e5",
   "q": "Black played 8...b6, to put his bishop on b7. What now?",
   "options": [
    {
     "san": "e5",
     "t": "e5, chasing the knight",
     "why": "Right. The knight has to go all the way back to e8, and your pieces take over (engine: about +2)."
    },
    {
     "san": "Bf4",
     "t": "Bf4, developing",
     "why": "A good move, but it gives him time for ...d6. The push was much stronger."
    },
    {
     "san": "Bg5",
     "t": "Bg5, pinning the knight",
     "why": "...d6 and Black gets organised. You missed the push."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "He is squeezed: his knight sits on e8 in the way of his rooks. Keep the pawn on e5 and bring your other rook to e1.",
   "q": "What makes his position hard?",
   "options": [
    "His knight is stuck on e8",
    "He has no queen",
    "His king is in the centre"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml-d5-be6",
  "name": "Two Knights: 5...d5 6.exd5 Nxd5 7.Ng5 Be6",
  "requires": [
   "w-ml-d5"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O d5 exd5 Nxd5 Ng5 Be6 Re1 Qd7 Nxf7 Qxf7 Bxd5 Nd8 Qxd4",
  "from": 13,
  "why": {
   "Re1": "Pin: the bishop on e6 stands between your rook and his king.",
   "Nxf7": "Now take the f7 pawn.",
   "Bxd5": "Win the knight back. The pinned bishop cannot take.",
   "Qxd4": "Take the d4 pawn. You are a pawn up and the pin is still there."
  },
  "quiz": {
   "before": "Re1",
   "q": "Black defended with 7...Be6. How do you use it?",
   "options": [
    {
     "san": "Re1",
     "t": "Re1, pinning the bishop",
     "why": "Right. The bishop cannot move, so f7 and d5 are both in trouble."
    },
    {
     "san": "Nxf7",
     "t": "Nxf7 at once",
     "why": "...Bxf7 takes the knight back. You gave a whole knight for one pawn."
    },
    {
     "san": "Nxe6",
     "t": "Nxe6, trading",
     "why": "...fxe6. You are still a bit better, but the pin was worth much more."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are a pawn up and the bishop on e6 is pinned. Develop with Nc3 and Bg5. Do not hurry: his king is still in the middle.",
   "q": "Which black piece is pinned?",
   "options": [
    "The bishop on e6",
    "The knight on d8",
    "The queen"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml-be7-c6",
  "name": "Two Knights: 5...Be7 6.Nxd4, 8...c6",
  "requires": [
   "w-ml-be7"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Be7 Nxd4 Nxd4 Qxd4 O-O Nc3 c6 Bf4 d6 Rad1",
  "from": 15,
  "why": {
   "Bf4": "Develop the bishop. If he plays ...d6, your bishop and queen both look at that pawn.",
   "Rad1": "His d6 pawn is now a target. Bring a rook to face it."
  },
  "quiz": {
   "before": "Rad1",
   "q": "Black played 9...d6. How do you go on?",
   "options": [
    {
     "san": "Rad1",
     "t": "Rad1, a rook behind the queen",
     "why": "Right. Queen, rook and bishop all look at the d6 pawn and he has to defend it."
    },
    {
     "san": "e5",
     "t": "e5, breaking through at once",
     "why": "...d5 and your bishop has to move. Your edge is gone."
    },
    {
     "san": "Qd2",
     "t": "Qd2, stepping back",
     "why": "There is no need: nothing is attacking your queen."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Keep the pressure on d6 and bring the other rook to e1. If 9...b5 instead, go back with Bd3: the game is about level there.",
   "q": "What is the target in his position?",
   "options": [
    "The d6 pawn",
    "The a7 pawn",
    "The f8 rook"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-h6",
  "group": "Other replies to 1...e5",
  "name": "3...h6: 4.d4",
  "requires": [
   "w-trunk"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 h6 d4 exd4 Nxd4 Nf6 Nc3 Bb4 Nxc6 bxc6 O-O",
  "from": 5,
  "why": {
   "d4": "...h6 brings no piece out, so open the centre at once.",
   "Nxd4": "Take back. Your knight stands in the centre and you are ahead in development.",
   "Nc3": "Develop and guard e4, which the knight on f6 attacks.",
   "Nxc6": "Your c3 knight is pinned. Trade on c6 first, and Black gets doubled c-pawns.",
   "O-O": "Castle: the pin on your knight is gone, so it guards e4 again."
  },
  "quiz": {
   "before": "d4",
   "q": "Black played 3...h6, a slow move. How do you use it?",
   "mark": [
    "h6",
    "d4"
   ],
   "options": [
    {
     "san": "d4",
     "t": "d4, opening the centre",
     "why": "Right. Black spent a move, so open the centre while you are ahead."
    },
    {
     "san": "Ng5",
     "t": "Ng5, going for f7",
     "why": "4...hxg5 wins your knight: the pawn on h6 guards g5."
    },
    {
     "san": "Bxf7+",
     "t": "Bxf7+, a sacrifice",
     "why": "4...Kxf7 wins your bishop, and after 5.Ng5+ hxg5 the knight goes too."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are ahead in development, and Black's c-pawns are doubled. Bring a rook to e1 and your dark bishop to f4, and look for the push e4-e5.",
   "q": "What is wrong with 3...h6?",
   "options": [
    "It spends a move without bringing a piece out",
    "It loses a pawn at once",
    "It stops Black from castling"
   ],
   "answer": 0
  }
 },
 {
  "id": "w-h6-nxd4",
  "group": "Other replies to 1...e5",
  "name": "3...h6: 5...Nxd4",
  "requires": [
   "w-h6"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 h6 d4 exd4 Nxd4 Nxd4 Qxd4 d6 Nc3 Nf6 Bf4 Be7 O-O-O",
  "from": 9,
  "why": {
   "Qxd4": "Take the knight back with your queen. Black has not brought a single piece out.",
   "Nc3": "Develop and guard e4 before the knight comes to f6.",
   "Bf4": "Bring out your dark bishop. Use f4: the pawn on h6 guards g5.",
   "O-O-O": "Castle long: your rook comes to d1 at once, behind your queen."
  },
  "quiz": {
   "before": "Bf4",
   "q": "Where does your dark bishop go?",
   "mark": [
    "c1",
    "h6"
   ],
   "options": [
    {
     "san": "Bf4",
     "t": "Bf4, out and safe",
     "why": "Right. The bishop is in the game, and now you can castle long."
    },
    {
     "san": "Bg5",
     "t": "Bg5, pinning the knight",
     "why": "8...hxg5 wins your bishop: the pawn on h6 guards g5."
    },
    {
     "san": "Bxh6",
     "t": "Bxh6, taking the pawn",
     "why": "8...Rxh6 wins your bishop for only a pawn."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Your pieces are out and your rook stands behind your queen. If Black castles next, push e4-e5 to open the d-file.",
   "q": "Why is your rook well placed on d1?",
   "options": [
    "It stands behind your queen on the d-file",
    "It attacks the king at once",
    "It guards the pawn on f2"
   ],
   "answer": 0
  }
 },
  {"id":"w-fr-qb6","name":"French Advance: 4...Qb6 5.Nf3 Nc6 6.a3","requires":["w-fr-adv"],"moves":"e4 e6 d4 d5 e5 c5 c3 Qb6 Nf3 Nc6 a3","from":8,"why":{"Nf3":"Develop and guard d4.","a3":"Prepare b4, and stop ...Bb4+ and ...Nb4."},"quiz":{"before":"Nf3","q":"Black played 4...Qb6, hitting b2. What do you play?","mark":["b6","b2","d4"],"options":[{"san":"Nf3","t":"Nf3, developing","why":"Right. d4 gets one more guard, and ...Nc6 will lead back to the main line."},{"san":"Be3","t":"Be3, protecting d4","why":"...Qxb2 simply takes the pawn."},{"san":"dxc5","t":"dxc5, taking the pawn","why":"...Bxc5 takes back, his bishop aims at f2 and your d4 pawn is gone."}],"answer":0},"plan":{"text":"Next b4, gaining space. But if ...a5 comes first, play Bd3 instead, and if ...c4 comes first, play Nbd2 instead.","q":"He plays ...c4. What do you play?","options":["Nbd2, waiting with b4","b4 at once","Bxc4, taking the pawn"],"answer":0},"group":"Against the French (1...e6)"},
  {"id":"w-e6-d6","name":"1...e6 2.d4 d6","requires":["w-fr-adv"],"moves":"e4 e6 d4 d6 Nc3 Nf6 Be3","from":3,"why":{"Nc3":"Develop and guard e4.","Be3":"The same set-up as against the Pirc."},"quiz":{"before":"Nc3","q":"Black played 2...d6 instead of ...d5. What do you play?","mark":["d6","e4"],"options":[{"san":"Nc3","t":"Nc3, developing","why":"Right. You keep the big centre and go into your Pirc set-up."},{"san":"Bh6","t":"Bh6, attacking","why":"...Nxh6 takes your bishop."},{"san":"e5","t":"e5, pushing","why":"...dxe5 and the queens come off: your king has to take back and cannot castle."}],"answer":0},"plan":{"text":"Next bring the queen to d2 and castle long, as against the Pirc.","q":"What does Qd2 prepare?","options":["Castling long","Castling short","A trade of queens"],"answer":0},"group":"Against the Pirc and Modern"},
  {"id":"w-sc-qe6","name":"Scandinavian: 3.Nc3 Qe6+","requires":["w-sc-qa5"],"moves":"e4 d5 exd5 Qxd5 Nc3 Qe6+ Be2 Qg6 Nf3","from":6,"why":{"Be2":"Block the check with a developing move and keep the queens on.","Nf3":"Develop and let g2 go: if ...Qxg2, Rg1 chases the queen and you get a big lead in development."},"quiz":{"before":"Be2","q":"Black gave check with 3...Qe6+. How do you block?","mark":["e6","e1"],"options":[{"san":"Be2","t":"Be2, developing","why":"Right. You develop and the queens stay on, so his queen stays a target."},{"san":"Qe2","t":"Qe2, offering a trade","why":"It offers a queen trade and gives most of your lead away."},{"san":"Nce2","t":"Nce2, stepping back","why":"The knight blocks your own bishop and your lead is gone."}],"answer":0},"plan":{"text":"If ...Qxg2, play Rg1, then Rg3 when she goes to h3. Against other moves, play d4.","q":"Black takes on g2. What now?","options":["Rg1, chasing the queen","d4, taking the centre","Ng1, going back"],"answer":0},"group":"Against the Scandinavian (1...d5)"},
  {"id":"w-ck-c5","group":"Against the Caro-Kann (1...c6)","name":"Caro-Kann Advance: 3...c5 4.Nf3 Nc6 5.dxc5","requires":["w-ck-adv"],"moves":"e4 c6 d4 d5 e5 c5 Nf3 Nc6 dxc5","from":5,"why":{"Nf3":"Develop and guard d4 and e5.","dxc5":"Take the pawn: Black has to spend time winning it back."},"quiz":{"before":"dxc5","q":"Black played 4...Nc6, hitting d4. What do you play?","mark":["c6","d4"],"options":[{"san":"dxc5","t":"dxc5, taking the pawn","why":"Right. You are a pawn up for now, and Black has to work to get it back."},{"san":"e6","t":"e6, pushing on","why":"...fxe6 simply takes the pawn."},{"san":"Bh6","t":"Bh6, attacking","why":"...Nxh6 takes your bishop."}],"answer":0},"plan":{"text":"If 4...Bg4, take on c5 as well. If 4...cxd4, take back with the knight. After 5...e6, play Be3.","q":"He plays 4...Bg4. Your move?","options":["dxc5, taking the pawn","e6, pushing on","Bh6, attacking"],"answer":0}},
  {"id":"w-sc-c6","group":"Against the Scandinavian (1...d5)","name":"Scandinavian: 4.d4 c6 5.Nf3 Nf6 6.Bc4","requires":["w-sc-qa5"],"moves":"e4 d5 exd5 Qxd5 Nc3 Qa5 d4 c6 Nf3 Nf6 Bc4 Bf5 Bd2 e6 Qe2","from":7,"why":{"Nf3":"Develop.","Bc4":"Develop the bishop on its best diagonal.","Bd2":"Break the pin on c3: Black's queen on a5 lines up with your king.","Qe2":"Guard the c4 bishop. Next you can castle long, and Nd5 or Ne5 ideas appear."},"quiz":{"before":"Nf3","q":"Black played 4...c6, giving the queen a way back. What do you play?","mark":["g1","f3"],"options":[{"san":"Nf3","t":"Nf3, developing","why":"Right. Then Bc4 and Bd2, the same set-up as against 4...Nf6."},{"san":"b4","t":"b4, hitting the queen","why":"...Qxb4 takes the pawn."},{"san":"Bh6","t":"Bh6, attacking","why":"...Nxh6 takes your bishop."}],"answer":0},"plan":{"text":"If 5...Bg4, hit the bishop with h3. Otherwise Bc4, Bd2 and Qe2, then castle long.","q":"He plays 5...Bg4. Your move?","options":["h3, hitting the bishop","b4, hitting the queen","Bh6, attacking"],"answer":0}},
  {"id":"w-petrov-qe7","group":"Other replies to 1...e5","name":"Petrov: 3...Qe7 4.d4 d6 5.Nf3 Nxe4 6.Be2","requires":["w-petrov"],"moves":"e4 e5 Nf3 Nf6 Nxe5 Qe7 d4 d6 Nf3 Nxe4 Be2","from":5,"why":{"d4":"Guard the knight on e5 and take the centre.","Nf3":"Step back now that ...d6 hits your knight.","Be2":"Block the e-file with a developing move, so a knight jump cannot discover a check."},"quiz":{"before":"d4","q":"Black played 3...Qe7, hitting your knight down the e-file. What do you play?","mark":["e7","e5"],"options":[{"san":"d4","t":"d4, guarding the knight","why":"Right. The knight has a guard and you take the centre."},{"san":"Nc4","t":"Nc4, stepping back","why":"...Qxe4+ takes your pawn with check."},{"san":"Nd3","t":"Nd3, stepping back","why":"...Qxe4+ takes your pawn with check."}],"answer":0},"plan":{"text":"If 4...Nxe4 comes at once, play Bd3. If 5...Qxe4+ comes later, block with Be2.","q":"He checks with 5...Qxe4+. Your move?","options":["Be2, blocking with the bishop","Kd2, stepping aside","Qe2, offering a queen trade"],"answer":0}},
];
// learning order: the Max Lange first, then the French and Sicilian
export const WORDER = ["w-trunk","w-hung","w-h6","w-h6-nxd4","w-tk-d4","w-tk-d6","w-tk-d6-nxd4","w-tk-nxe4-d5","w-tk-nxe4-d6","w-ml-nxe4","w-ml-qg6","w-ml-qa5","w-ml-qa5-be7","w-ml-qc4","w-ml-qd7","w-ml5-fxg7","w-ml5-be7","w-ml5-be7-bg4","w-ml5-f6","w-ml5-f6-kg6","w-ml5-qd5","w-ml5-ne7","w-ml-ng4","w-ml-ng4-oo","w-ml-ng4-be7","w-ml-ng4-nf6","w-ml-ne4","w-ml-ng8","w-ml-be7","w-ml-be7-oo","w-ml-d5","w-ml-be7-nxe4","w-ml-be7-c5","w-ml-be7-b6","w-ml-d5-be6","w-ml-be7-c6","w-bc5-ml","w-fr-adv","w-fr-qb6","w-e6-d6","w-fr-cxd4","w-fr-nh6","w-fr-nf3bd7","w-al-d5","w-al-d5-qd6","w-ml-qh5","w-ml-qh5-be7","w-ml-qd8","w-bc5-bxd4","w-bc5-bxd4-h6","w-fr-c4","w-fr-c4-ne7","w-fr-bd7","w-fr-bd7-nc4","w-fr-c5","w-al-nf6","w-al-nf6-nc3","w-al-nf6-e6","w-al-nf6-bg4","w-al-nc6","w-al-nc6-qa5","w-al-d6","w-al-d6-nb8","w-al-d6-ne7","w-al-e6","w-al-g6","w-al-g6-f6","w-al-nc6-g6","w-al-nc6-g6-bg7","w-al-g6-bg7","w-al-g6-bg7-e6","w-al-g6-d5"];
