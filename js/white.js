// White repertoire after 1.e4 for Or. Same shape as PIECES in caro.js, plus group and an optional trap.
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
   "d4": "Open the centre while Black's king is still on e8. Your pieces are out; his are not.",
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
     "why": "Black answers ...Nxe4. Your centre pawn is gone and you have no attack for it. Black is a bit better."
    },
    {
     "san": "c3",
     "t": "c3, offering another pawn",
     "why": "Black just takes e4 with ...Nxe4. Now he is a pawn up, and your pieces are not faster than his."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Black has two main answers: 5...Nxe4 (you play Re1) and 5...Bc5 (you play e5: the Max Lange Attack). Each has its own pieces.",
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
  "name": "Max Lange: 5...Nxe4 6.Re1 d5 7.Bxd5",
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
   "q": "Black hit your bishop with ...d5. In your game you played Nxd4 here and lost. What is the right move?",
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
     "why": "That was your game. ...Nxd4 Qxd4 Be6: the d5 pawn protects the e4 knight, your bishop is still attacked, and Black is clearly better."
    },
    {
     "san": "Bb5",
     "t": "Bb5, pinning the c6 knight",
     "why": "Black plays ...Bb4 or ...Bc5 and keeps his extra pawn. The d5 pawn holds e4 and your bishop on b5 does nothing."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Black's queen must move. The main tries are 8...Qa5, 8...Qh5, 8...Qd8, 8...Qd7 and 8...Qc4. Against each you win the e4 knight back or attack it again; each has its own piece.",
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
  "name": "Max Lange: 8...Qa5 9.Nxe4 Be6 10.Neg5",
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
     "why": "It attacks nothing important. Black plays ...h6 or ...Bb4 and keeps his extra pawn; the engine prefers Black."
    },
    {
     "san": "Nxd4",
     "t": "Nxd4, taking the pawn back now",
     "why": "...Nxd4 takes your knight, and Qxd4 fails to ...Qxe1+: the queen on a5 sees your rook on e1. You end up a piece down."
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
  "name": "Max Lange: 8...Qd7 9.Nxe4 Be7 10.Bg5",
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
   "q": "Black castled. In your game you played Qd2 here and lost. What is the clean move?",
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
     "why": "That was your game. ...f6 hits the bishop and ...g5 follows: your bishop and knight get pushed around and Black wins material (engine: Black almost +3)."
    },
    {
     "san": "h3",
     "t": "h3, making room for the king",
     "why": "Too slow: ...Bxg5 Nfxg5 and Black stays a pawn up with an easy game."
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
  "name": "Max Lange: 8...Qc4 9.Nd2",
  "requires": [
   "w-ml-nxe4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Nxe4 Re1 d5 Bxd5 Qxd5 Nc3 Qc4 Nd2 Qb4 Nd5 Qa5 c4",
  "from": 15,
  "why": {
   "Nd2": "Attack the pinned e4 knight again. Nothing can defend it: the d4 pawn blocks the queen's path.",
   "Nd5": "Hit the queen and threaten Nxc7+, forking king and rook.",
   "c4": "Protect the d5 knight with a pawn. The e4 knight is still pinned and attacked."
  },
  "quiz": {
   "before": "Nd2",
   "q": "Black's queen went to c4. In your game you played Rxe4+. Is there something better?",
   "mark": [
    "e4",
    "c4",
    "d2"
   ],
   "options": [
    {
     "san": "Nd2",
     "t": "Nd2, attacking e4 again",
     "why": "Right. The pinned knight on e4 is attacked twice and nothing defends it: the d4 pawn blocks the queen. Black can't save it (engine: White +0.8)."
    },
    {
     "san": "Rxe4+",
     "t": "Rxe4+ at once",
     "why": "This is what you played. After ...Be6 Black is fine: he keeps the d4 pawn and his pieces come out easily (engine: Black about +1)."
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
   "text": "Keep the pin on e4. Nb3 can hit the queen again. If Black gives his queen for your rook with ...Qxe1+, take back with the queen: you are better (engine: White +0.8).",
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
  "name": "Max Lange: 8...Qh5 9.Nxe4 Be6 10.Bg5",
  "requires": [
   "w-ml-nxe4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Nxe4 Re1 d5 Bxd5 Qxd5 Nc3 Qh5 Nxe4 Be6 Bg5 Bd6 Nxd6+ cxd6 Bf4",
  "from": 15,
  "why": {
   "Nxe4": "Take the knight back while it is pinned.",
   "Bg5": "Develop with a purpose: the bishop covers d8, so castling long is not easy for Black.",
   "Nxd6+": "Take the bishop with check. You get the two bishops and Black gets doubled d-pawns.",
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
     "why": "Black trades queens with ...Qxd1 and then castles long. Without queens your attack is gone and Black's pieces are more active."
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
   "text": "You have two bishops and Black has doubled, isolated d-pawns. Bring your queen and rooks to the d- and e-files (Qd2, Rad1) and win the weak pawns later.",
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
  "id": "w-ml-qd8",
  "name": "Max Lange: 8...Qd8 9.Rxe4+",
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
   "Nxd1": "Take back the queen. The endgame is equal, and Black has weak pawns on c6 and c7."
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
     "why": "You get the knight, but after ...Be7 Black is solid and still a pawn up (d4)."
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
  "id": "w-ml-bc5",
  "name": "Max Lange: 5...Bc5 6.e5",
  "requires": [
   "w-tk-d4"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5 d5 exf6 dxc4 Re1+ Be6 Ng5",
  "from": 9,
  "why": {
   "e5": "Attack the f6 knight. This is the Max Lange Attack: you open lines against Black's king while his pieces are loose.",
   "exf6": "Take the knight. Black takes your bishop, but his kingside opens up.",
   "Re1+": "Check on the open e-file. Black has to block with ...Be6 or move his king.",
   "Ng5": "Attack the e6 bishop and the f7 square. Black's position is full of loose pieces."
  },
  "quiz": {
   "before": "e5",
   "q": "Black protected d4 with ...Bc5. You want to attack. Which move is strongest?",
   "mark": [
    "f6",
    "d4",
    "e4"
   ],
   "options": [
    {
     "san": "e5",
     "t": "e5, attacking the f6 knight",
     "why": "Right. This is the Max Lange Attack. After ...d5 exf6 dxc4 Re1+ the e-file opens against his king."
    },
    {
     "san": "c3",
     "t": "c3, attacking d4",
     "why": "...Nxe4 grabs your centre pawn, and after cxd4 d5 Black has an easy game."
    },
    {
     "san": "Re1",
     "t": "Re1, protecting e4",
     "why": "Too slow. ...O-O and Black's king is safe while he stays a pawn up."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Black's main move is 9...Qd5 (next piece). If 9...Qxf6?, Nxe6 fxe6 Qh5+ wins the c5 bishop. If 8...Kf8 instead of 8...Be6, Bg5 gxf6 Bh6+ Kg8 leaves Black's king and h8 rook stuck; the calm Nbd2 is also good.",
   "q": "What does Ng5 attack?",
   "options": [
    "The e6 bishop and the f7 square",
    "The d4 pawn",
    "The b7 pawn"
   ],
   "answer": 0
  },
  "trap": {
   "start": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5 d5 exf6 dxc4 Re1+ Be6 Ng5",
   "moves": "Qxf6 Nxe6 fxe6 Qh5+ Qf7 Qxc5",
   "text": "If Black grabs your f6 pawn with ...Qxf6, Nxe6 fxe6 Qh5+ attacks the king and the c5 bishop at once: you win a piece."
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml-qd5",
  "name": "Max Lange: 9...Qd5 10.Nc3",
  "requires": [
   "w-ml-bc5"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5 d5 exf6 dxc4 Re1+ Be6 Ng5 Qd5 Nc3 Qf5 Nce4 O-O-O g4",
  "from": 17,
  "why": {
   "Nc3": "Hit the queen again. If ...dxc3?, Qxd5 wins the queen: the e6 bishop is pinned on the e-file and can't take back.",
   "Nce4": "Bring the second knight to the attack. From e4 it hits the c5 bishop and protects your f6 pawn.",
   "g4": "Chase the queen off the f-file. Black has few good squares, and you keep your f6 pawn."
  },
  "quiz": {
   "before": "Nc3",
   "q": "Black's queen came to d5, attacking your g5 knight. What do you do?",
   "mark": [
    "d5",
    "g5",
    "e6"
   ],
   "options": [
    {
     "san": "Nc3",
     "t": "Nc3, hitting the queen",
     "why": "Right. It develops with gain of time. ...dxc3 is impossible because Qxd5 wins the queen (the e6 bishop is pinned)."
    },
    {
     "san": "Nxe6",
     "t": "Nxe6, taking the bishop",
     "why": "After ...fxe6 you have traded your best attacking piece, and Black's queen and centre pawns are strong (engine: Black about +1)."
    },
    {
     "san": "fxg7",
     "t": "fxg7, taking a pawn",
     "why": "...Rg8 and the g7 pawn falls soon, while the queen on d5 still attacks your g5 knight. You lose time (engine: Black +0.8)."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "This is deep theory and the engine says it is about equal. Black's king has no safe home and your f6 pawn is a thorn. After 12...Qe5, the engine likes Nf3 (hitting the queen again) or Nxe6 fxe6 fxg7.",
   "q": "After 10.Nc3, why can't Black take the knight with ...dxc3?",
   "options": [
    "Qxd5 wins the queen, because the e6 bishop is pinned",
    "The knight is protected by the b-pawn",
    "It only wins a pawn"
   ],
   "answer": 0
  },
  "group": "The start, and the Max Lange (3...Nf6)"
 },
 {
  "id": "w-ml-ng4",
  "name": "Max Lange: 6...Ng4 7.Bf4",
  "requires": [
   "w-ml-bc5"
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
   "q": "Black's knight jumped to g4, attacking e5. Twice in your games you played Bxf7+ here. What is best?",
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
     "why": "...Ngxe5 Nxe5 Nxe5 and Black is simply two pawns up."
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
   "Nxd4": "Win your pawn back. Material is equal and Black's e4 knight is loose.",
   "Bxc6": "Trade on c6 to give Black weak, doubled c-pawns.",
   "f3": "Kick the e4 knight. It has no good square, and Black's pieces are tangled."
  },
  "quiz": {
   "before": "Bb5",
   "q": "Black played ...d5, attacking your bishop. Where should the bishop go?",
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
     "why": "...dxc4 and Black has two bishops and the d4 pawn; with his bishop on b4 the Max Lange idea does not work well. About equal."
    },
    {
     "san": "Bd3",
     "t": "Bd3, keeping the bishop",
     "why": "...Ne4 and the knight is strong in the centre. The bishop on d3 blocks your queen and Black is comfortable."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Black's c-pawns are weak. Play c3, Nd2 and f4, and go after the c6 and c7 pawns later.",
   "q": "Why is f3 strong here?",
   "options": [
    "It kicks the e4 knight, which has no safe square",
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
     "why": "Right. The queen attacks e4, c5 and f7 together. Black can't hold everything and loses a piece (engine: White +5)."
    },
    {
     "san": "O-O",
     "t": "O-O, castling first",
     "why": "That was your game. It is fine, but ...d6 or ...O-O and Black holds everything. You missed winning a piece."
    },
    {
     "san": "Qe2",
     "t": "Qe2, hitting the knight",
     "why": "...d5 protects the knight and Black is fine. Qd5 was much stronger."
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
   "q": "Black's knight took back on d5. In your game you played dxe5 here. What is simplest and strongest?",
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
     "why": "...Qxd5 and Black's queen is great in the centre. You gave up your best bishop for nothing."
    },
    {
     "san": "Nc3",
     "t": "Nc3, challenging the knight",
     "why": "...Nxc3 bxc3 and your pawns are damaged. Black is fine."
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
  "moves": "e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d4 exd4 e5 d5 exf6 dxc4 Re1+",
  "from": 5,
  "why": {
   "O-O": "Castle first. Your king is safe and the rook can come to e1.",
   "d4": "Strike in the centre at once. If ...exd4, e5 gives you the Max Lange Attack.",
   "e5": "Kick the f6 knight: the Max Lange.",
   "exf6": "Take the knight. The e-file opens towards Black's king.",
   "Re1+": "Check on the e-file. This is exactly the same position as in your Two Knights line."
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
     "why": "...Nxe5 and you are a piece down. The d4 fork does not work: the c5 bishop takes d4, and the knight can take your c4 bishop."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "After 8.Re1+ Be6 9.Ng5, play your Max Lange pieces. Black's other answers: 5...Bxd4 (next piece). Watch for mistakes: 5...Nxe4? 6.dxc5 wins a piece, and 5...Nxd4? 6.Nxe5 is good for you.",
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
   "f4": "Open the f-file against f6 and f7. This is what you gave the pawn for.",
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
     "why": "Too slow: ...Be6 and Black trades your strong c4 bishop. He keeps the extra pawn."
    },
    {
     "san": "c3",
     "t": "c3, kicking the knight",
     "why": "...Ne6 hits your bishop on g5 and Black is comfortable a pawn up (engine: Black +0.7)."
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
     "why": "d4 is covered by the c6 knight and the c5 bishop. ...Nxd4 and you have lost a pawn."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have the bigger centre. Play Re1 and Be3, and push d5 or e5 when it gains space or wins a piece. If ...Na5, keep your bishop with Bd3 or Bb5.",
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
   "q": "Black's bishop went back to h5. In your game you played Be2. Is there a tactic?",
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
     "why": "That was your game. It is safe, but you missed winning a pawn with a great position."
    },
    {
     "san": "d3",
     "t": "d3, protecting e4",
     "why": "Solid, but ...Na5 or ...Nf6 and Black is fine. The tactic Nxe5 was much better."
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
     "why": "Right. You trade off the strong knight and Black's d4 pawn becomes a target (engine: White +1.2)."
    },
    {
     "san": "Nxe5",
     "t": "Nxe5, taking the free pawn",
     "why": "It's a trap: ...Qg5! attacks your e5 knight and g2 at once. You lose material and your king gets attacked."
    },
    {
     "san": "Bxf7+",
     "t": "Bxf7+ Kxf7 Nxe5+",
     "why": "You get two pawns for your bishop and the king just walks back. A bishop is worth more than two pawns here."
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
     "why": "Fine but slow. Black gets ...Nf6, ...Be7 and ...O-O with a solid position. d4 gives you much more."
    },
    {
     "san": "c3",
     "t": "c3, preparing d4",
     "why": "Too slow. After ...Nf6 Black hits e4 at once and you have lost time."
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
     "why": "Safe, but ...Bc5 and Black develops. You let him off the hook."
    },
    {
     "san": "Qg3",
     "t": "Qg3, hitting e5 and g7",
     "why": "...Nxe4 and Black takes your centre pawn. You win e5 back, but your big chance is gone."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Take the pawn that is safe to grab (usually b7 with Qxb7), keep developing (Nc3, Bg5, O-O) and don't rush.",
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
     "why": "Right. The knight has to move, and then Bg5 and exd6 leave you better (engine: White +0.7)."
    },
    {
     "san": "exd6",
     "t": "exd6",
     "why": "...Bxd6 and Black develops with a good game. Qd5 asks harder questions."
    },
    {
     "san": "Bd3",
     "t": "Bd3, hitting the knight",
     "why": "...Nc5 and Black is fine. The bishop does less on d3 than the queen does on d5."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "After ...Be7 exd6, you get the better pawns and a lead in development. Castle long or short and use the open d-file.",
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
   "q": "Black played ...d6, attacking your knight on e5. Where does it go?",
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
     "why": "Kxf7 and you have two pawns for a knight. Black's king is fine and he is better."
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
     "why": "...Nf6 defends everything. You have lost your advantage."
    },
    {
     "san": "d4",
     "t": "d4, taking the centre",
     "why": "...d5 and Black's knight on e4 is strong. Qe2 punishes him much harder."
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
     "why": "Right. The bishop covers g4 and protects your king. You stay a healthy pawn up (engine: White +1.9)."
    },
    {
     "san": "Bg5",
     "t": "Bg5, attacking the queen",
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
     "why": "Right. Lines open while Black's queen is misplaced and his other pieces are at home (engine: White about +2.7)."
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
   "exd5": "Take. Black's queen has to come out early and can be chased later.",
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
     "why": "It leaves g2 without a guard: ...Qxg2 wins a pawn and attacks your rook."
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
   "e5": "Kick the knight. It has to move again.",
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
     "why": "e4 is left unprotected: ...Nxe4. Bxf7+ Kxf7 Qh5+ wins the knight back, but Black ends up better."
    },
    {
     "san": "Qe2",
     "t": "Qe2, protecting e4",
     "why": "The queen blocks your f1 bishop. After ...e5 Black is comfortable and you have lost time."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have an isolated d-pawn but active pieces. Castle, put the rooks on c1 and e1, and use the e5 square.",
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
     "why": "...Bxf3 Qxf3 Qxf3 gxf3 cxd4: the queens are off, your pawns are broken and d4 is lost."
    },
    {
     "san": "Bd3",
     "t": "Bd3, developing",
     "why": "...Bxf3 gxf3: your kingside pawns are wrecked, and d4 is still under fire."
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
     "why": "After ...Nf6 and ...e6 the bishop bites on a solid pawn wall, and you forgot your plan."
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
   "d4": "Take the centre at once.",
   "e5": "Gain space. This is now a French Advance, your own line.",
   "Nf3": "Defend d4 and e5.",
   "a3": "Prepare b4 and stop ...Bb4+ and ...Nb4."
  },
  "quiz": {
   "before": "e5",
   "q": "Black played ...d5 against your d4-e4 centre. What is best?",
   "mark": [
    "d5",
    "e4"
   ],
   "options": [
    {
     "san": "e5",
     "t": "e5, gaining space",
     "why": "Right. Now it is a French Advance with c3 already played: you know these plans."
    },
    {
     "san": "Nd2",
     "t": "Nd2, protecting e4",
     "why": "...dxe4 Nxe4 cxd4 and your centre is gone. Black is fine."
    },
    {
     "san": "Bd3",
     "t": "Bd3, protecting e4",
     "why": "...dxe4 Bxe4 and Black has freed his game. e5 keeps a lot more space."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Play it like your French Advance: b4, Bd3, O-O, and keep the d4-e5 chain.",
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
     "why": "The b2 pawn was only guarded by the c1 bishop: ...Qxb2 grabs it, and your queenside is a mess."
    },
    {
     "san": "dxc5",
     "t": "dxc5, taking the pawn",
     "why": "...Bxc5 and Black's bishop is active while your e5 pawn has lost its support."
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
   "Nf3": "Develop and defend d4 and e5.",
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
     "why": "...Qb6! hits b2 and d4 together, and the bishop has to go back to c1."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Keep d4 strong with Be3, Nbd2 and c3 or c4. If Black takes on d4, take back with the knight and use the d4 square. You know the Black side of this line from your Caro-Kann: use it to guess his plans.",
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
   "exd5": "Take. Black has to bring his queen out early.",
   "Nc3": "Develop with a gain of time against the queen.",
   "d4": "Take the centre.",
   "Nf3": "Develop.",
   "Bd2": "Break the pin on c3: Black's queen on a5 lines up with your king.",
   "Bc4": "Develop the bishop on its best diagonal.",
   "Qe2": "Connect your rooks. Next you can castle, and Nd5 or Ne5 ideas appear."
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
   "g3": "Fianchetto. The bishop on g2 hits b7, and Bf4 can hit the queen on d6.",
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
     "why": "Passive. Black develops with ...Nc6 and ...Bg4 easily."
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
     "why": "Right. If ...Bxf3, you get the two bishops; if ...Bh5, g4 can win space later (engine: White +1.1)."
    },
    {
     "san": "Be2",
     "t": "Be2",
     "why": "Fine, but passive. You let Black keep his nice bishop."
    },
    {
     "san": "Be3",
     "t": "Be3",
     "why": "Fine, but slower. h3 first asks the question while it is cheap."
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
   "d4": "Take the centre. You don't need to hold on to the d5 pawn.",
   "Nf3": "Develop.",
   "Be2": "Break the pin.",
   "O-O": "Castle.",
   "c4": "Kick the knight from d5 and take more space.",
   "Nc3": "Develop and support d5.",
   "d5": "Push! It attacks the c6 knight and opens lines while Black's king is in the centre."
  },
  "quiz": {
   "before": "d5",
   "q": "Black is about to castle. Look at d5, c6 and the c4 pawn. What is strongest?",
   "mark": [
    "d5",
    "c6",
    "c4"
   ],
   "options": [
    {
     "san": "d5",
     "t": "d5, attacking the knight",
     "why": "Right. The knight on c6 must move and the centre opens while Black's king is still on e8 (engine: White +0.7)."
    },
    {
     "san": "Be3",
     "t": "Be3, protecting d4",
     "why": "...Bxf3 Bxf3 Nxc4: you lose the c4 pawn and have to spend time winning it back."
    },
    {
     "san": "h3",
     "t": "h3, asking the bishop",
     "why": "...Bxf3 Bxf3 Nxc4 again takes your c4 pawn, and you lose time getting it back."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Play against Black's king in the centre: open lines with d5 and use your space.",
   "q": "Why was Be3 bad here?",
   "options": [
    "After ...Bxf3 Bxf3 the c4 pawn is unprotected",
    "It loses the bishop",
    "It blocks the e-file"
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
   "q": "Black castled short. Where does your king go?",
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
     "why": "...Ng4 hits your e3 bishop and you lose time or the bishop. Black is fine."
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
   "f3": "Protect e4 and keep ...Ng4 or ...Bb7 hits on e4 under control.",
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
   "Nc3": "Develop and protect d5 and e4.",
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
     "why": "Passive: ...dxe5 Nxe5 Bg7 and Black is fine."
    },
    {
     "san": "Bxf7+",
     "t": "Bxf7+, sacrificing",
     "why": "Kxf7 and you have one pawn for a bishop. Black's king is safe enough."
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
   "Qe2": "Get ready to castle. Black's king on c8 has no pawn cover."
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
     "why": "Playable, but it gives Black the d5 square for his pieces. Bd3 is clearly better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Castle and use your space. Against ...b6 and ...a6 lines, a big centre is all you need.",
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
   "Bb5+": "Check first. Black has to block on d7, and a piece there gets in the way of his other pieces.",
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
   "d5": "Kick the knight. It has no good square: if ...Ne5, then f4 traps it, because every square it can go to is covered.",
   "Qd4": "Hit the h8 rook. Black hasn't played ...Bg7 yet, so the long diagonal is open.",
   "e5": "Kick the knight again.",
   "Nf3": "Develop. Both Black knights are back home, and you are far ahead in development."
  },
  "quiz": {
   "before": "d5",
   "q": "Black played 4...g6 before ...Bg7 and ...d5. How do you punish it?",
   "mark": [
    "c6",
    "d4"
   ],
   "options": [
    {
     "san": "d5",
     "t": "d5, kicking the knight",
     "why": "Right. The knight has no good square, and Qd4 hitting h8 comes next."
    },
    {
     "san": "Nf3",
     "t": "Nf3, developing",
     "why": "Good, but slower. After ...Bg7 the long diagonal is covered, and the chance to hit h8 is gone."
    },
    {
     "san": "Bc4",
     "t": "Bc4, developing",
     "why": "After ...Bg7 the long diagonal is covered, and the chance to punish ...g6 is gone."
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
   "q": "Black took on d4. How do you take back?",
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
     "why": "After ...dxe5 you are just a pawn down."
    },
    {
     "san": "Ng5",
     "t": "Ng5, going for f7",
     "why": "f7 is well defended. After ...O-O you have lost time and the d4 pawn."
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
     "why": "Good, but Black gets time to save the knight with ...d5 or ...f5. Take the piece first."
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
   "Bg5": "Develop with a threat: the bishop attacks the queen. Black must block with ...Be7.",
   "Bxe7": "Trade, so Black's queen comes to e7, on the same file as your rook. Now the e4 knight is pinned.",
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
     "why": "Too slow. Black plays ...Bb4 or ...d5 and holds everything. About equal."
    },
    {
     "san": "Nxd4",
     "t": "Nxd4, winning the pawn back",
     "why": "After ...Nxd4 Qxd4 Nf6 Black's king gets away. Much less than after Bg5."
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
   "q": "Black's queen went to d6. Who defends the knight on e4 now?",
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
     "why": "Good, but slower: after ...Qd7 the knight is still alive. Take it first."
    },
    {
     "san": "Nb5",
     "t": "Nb5, attacking the queen and c7",
     "why": "After ...Qd8 Black keeps his knight a little longer. Just take it."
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
   "w-ml-bc5"
  ],
  "moves": "e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5 Nxe5 Nxe5 O-O c3",
  "from": 11,
  "why": {
   "Nxe5": "Black's knight took a defended pawn. Take the knight: you win a piece for a pawn.",
   "c3": "Open lines while Black has nothing. After ...dxc3 Nxc3 all your pieces come out fast."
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
     "why": "Right. A whole piece for one pawn."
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
   "text": "You are a piece up. Develop everything, keep your king safe, and trade pieces.",
   "q": "What did Black get for the knight?",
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
     "why": "After ...Qxg5 the queen just takes the knight."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "A slow game: Re1, Nf1, Ng3, and later d4 or a4-a5 against the c5 bishop. If the bishop stays on h5, Ng3 or g4 can trap or trade it.",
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
   "q": "Queens are off. Which black pawn is now not defended?",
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
     "why": "Too passive. You blocked your f1 bishop's other diagonal and did not gain time."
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
     "why": "After ...Qxd1+ queens are off and Black is fine. Much less than Nf3."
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
 }
];
// learning order: the Max Lange first (where he loses most), then the French and Sicilian
export const WORDER = ["w-trunk", "w-tk-d4", "w-ml-nxe4", "w-ml-qa5", "w-ml-qc4", "w-ml-qd7", "w-ml-bc5", "w-ml-ng4", "w-bc5-ml", "w-fr-adv", "w-al-d5", "w-ml-qh5", "w-ml-qd8", "w-ml-qd5", "w-bc5-bxd4", "w-fr-c4", "w-fr-bd7", "w-fr-c5", "w-al-nf6", "w-al-nc6", "w-al-d6", "w-al-e6", "w-al-g6", "w-al-nc6-g6", "w-al-g6-bg7", "w-al-g6-d5"];
