// Accelerated Dragon tree (Black): the second answer to 1.e4. Same shape as PIECES in caro.js, plus group and an optional trap.
// Every taught move, quiz option, trap and line end was checked with Stockfish 19 at depth 22 (tools/check.py js/dragon.js DRPIECES b --sf --depth 22).
export const DRPIECES = [
 {
  "id": "ad-start",
  "name": "The start: 1.e4 c5",
  "requires": [],
  "moves": "e4 c5",
  "from": 0,
  "why": {
   "c5": "Take a share of the centre from the side. The c-pawn fights for d4, and later it opens the c-file for your rooks."
  },
  "quiz": {
   "before": "c5",
   "q": "White played 1.e4. You want a fighting answer that takes space on the side and does not let White build a big centre. What is your move?",
   "mark": [
    "d4"
   ],
   "options": [
    {
     "san": "Nf6",
     "t": "...Nf6, Alekhine",
     "why": "This lets White build a big centre. After 2.e5 Nd5 3.d4 d6 4.c4 Nb6 5.f4 he has space and you are chasing his pawns."
    },
    {
     "san": "c5",
     "t": "...c5, the Sicilian",
     "why": "Right. The pawn on c5 fights for d4 from the side, so White cannot build a big centre for free, and you get an unbalanced game with winning chances."
    },
    {
     "san": "b6",
     "t": "...b6, Owen's Defence",
     "why": "This gives White the centre for free. After 2.d4 e6 3.Nf3 d5 4.Bd3 dxe4 5.Bxe4 c6 6.Ne5 he is better developed."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "White has many second moves. 2.Nf3 is by far the most common, and most of this tree starts there. 2.c3, 2.Nc3, 2.d4, 2.Bc4, 2.f4, 2.b3 and 2.b4 have their own pieces at the end.",
   "q": "What does 1...c5 fight for?",
   "options": [
    "The d4 square",
    "The f4 square",
    "The h1 square"
   ],
   "answer": 0
  },
  "group": "The start: 1.e4 c5 2.Nf3 Nc6"
 },
 {
  "id": "ad-nf3",
  "name": "Developing: 2.Nf3 Nc6",
  "requires": [
   "ad-start"
  ],
  "moves": "e4 c5 Nf3 Nc6",
  "from": 2,
  "why": {
   "Nc6": "A knight comes out and watches d4. If White opens with d4, you take and hit the knight that takes back."
  },
  "quiz": {
   "before": "Nc6",
   "q": "White played 2.Nf3, ready to push d4. Which developing move helps you fight for d4?",
   "mark": [
    "d4",
    "c6"
   ],
   "options": [
    {
     "san": "Nc6",
     "t": "...Nc6",
     "why": "Right. The knight develops and eyes d4 at once, so a later d4 by White costs him time."
    },
    {
     "san": "d5",
     "t": "...d5",
     "why": "This is too early. After 3.exd5 Qxd5 4.Nc3 your queen is chased and White gets ahead in development. If you play 3...Nf6 4.Bb5+ Bd7 5.Bxd7+ Qxd7 6.c4 he keeps an extra pawn."
    },
    {
     "san": "Qb6",
     "t": "...Qb6",
     "why": "This loses time with the queen. After 3.Nc3 Nc6 4.Bb5 e6 5.Bxc6 Qxc6 6.d4 White's pieces are all active and he is better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "White now chooses a third move. 3.d4 is the main line and leads to the Accelerated Dragon. 3.Bb5, 3.c3, 3.Nc3 and 3.Bc4 are the other moves you will meet.",
   "q": "Why is 2...Nc6 a good move here?",
   "options": [
    "It attacks the e4 pawn",
    "It develops a piece and watches d4",
    "It protects your king"
   ],
   "answer": 1
  },
  "group": "The start: 1.e4 c5 2.Nf3 Nc6"
 },
 {
  "id": "ad-trunk",
  "name": "The Accelerated Dragon: 3.d4 cxd4 4.Nxd4 g6",
  "requires": [
   "ad-nf3"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6",
  "from": 4,
  "why": {
   "cxd4": "Take the pawn. You trade your wing pawn for White's centre pawn, and the c-file is yours.",
   "g6": "The Accelerated Dragon. The bishop goes to g7 and looks down the long diagonal. You skip ...d6, so ...d5 is open to you in one move later."
  },
  "quiz": {
   "before": "g6",
   "q": "White took back on d4, and your knight on c6 attacks his knight. Which move starts the Accelerated Dragon?",
   "mark": [
    "g7",
    "d4"
   ],
   "options": [
    {
     "san": "Nxd4",
     "t": "...Nxd4, trade knights",
     "why": "You give White an easy game. After 5.Qxd4 e6 6.Nc3 a6 7.Bf4 he is ahead in development and has more space."
    },
    {
     "san": "d5",
     "t": "...d5, hit the centre",
     "why": "You are not ready for this. After 5.exd5 Qxd5 6.Be3 e6 7.Nc3 Bb4 8.Qg4 White is ahead in development while your king is still in the middle."
    },
    {
     "san": "g6",
     "t": "...g6, to play ...Bg7",
     "why": "Right. The bishop on g7 will look along the long diagonal, and you stay flexible with ...d6 or ...d5 later."
    }
   ],
   "answer": 2
  },
  "plan": {
   "text": "White now has many fifth moves. 5.Nc3 is the main line (it leads to Be3 and the Yugoslav ideas). 5.c4 is the Maroczy Bind. 5.Nxc6, 5.Be2 and 5.Be3 are the others.",
   "q": "What will your bishop do from g7?",
   "options": [
    "It looks down the long diagonal at White's queenside",
    "It guards your king from the f8 square",
    "It attacks the e4 pawn at once"
   ],
   "answer": 0
  },
  "group": "The start: 1.e4 c5 2.Nf3 Nc6"
 },
 {
  "id": "ad-nc3",
  "name": "Main line: 5.Nc3 Bg7 6.Be3 Nf6",
  "requires": [
   "ad-trunk"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6",
  "from": 8,
  "why": {
   "Bg7": "The dragon bishop on its best diagonal. It eyes the d4 knight and the b2 pawn, and it keeps White's queen off the long diagonal.",
   "Nf6": "Hit e4 and get a piece out. The knight on c3 now has to keep guarding e4."
  },
  "quiz": {
   "before": "Bg7",
   "q": "White defended his knight with 5.Nc3. What is your move?",
   "mark": [
    "g7",
    "f8"
   ],
   "options": [
    {
     "san": "Bg7",
     "t": "...Bg7",
     "why": "Right. The bishop covers the long diagonal, so White's queen cannot hit your rook on h8 down it."
    },
    {
     "san": "d5",
     "t": "...d5",
     "why": "This loses material. 6.exd5 attacks your knight, and after 6...Nxd4 7.Qxd4 the queen hits your rook on h8 down the long diagonal."
    },
    {
     "san": "e5",
     "t": "...e5",
     "why": "This weakens d5 and d6. After 6.Ndb5 a6 7.Nd6+ Bxd6 8.Qxd6 his queen sits on d6 and your king is stuck in the middle."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "White now has four ideas: 7.Bc4 (the bishop aims at f7), 7.f3 (the Yugoslav, a queen on d2 and a pawn storm), 7.Be2 (quiet) and 7.Nb3 (the knight steps back). Each has its own piece.",
   "q": "You are Black. What is the point of ...Nf6?",
   "options": [
    "It attacks the e4 pawn",
    "It attacks the d4 knight",
    "It prepares to castle queenside"
   ],
   "answer": 0
  },
  "group": "Main line: 5.Nc3 Bg7 6.Be3 Nf6"
 },
 {
  "id": "ad-bb3",
  "name": "Main line: 7.Bc4 O-O 8.Bb3 a5",
  "requires": [
   "ad-nc3"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Bc4 O-O Bb3 a5",
  "from": 12,
  "why": {
   "O-O": "King safe first. The bishop on c4 stares at f7, so do not leave your king in the middle.",
   "a5": "The Accelerated way. The pawn runs on to a4 and chases the bishop on b3, and with your d-pawn still at home, ...d5 stays open to you in one move."
  },
  "quiz": {
   "before": "O-O",
   "q": "White played 7.Bc4, aiming at f7. What do you play?",
   "mark": [
    "c4",
    "f7"
   ],
   "options": [
    {
     "san": "Nxe4",
     "t": "...Nxe4, winning a pawn",
     "why": "This loses material. 8.Nxe4 d5 9.Bb5 pins your knight, and after 9...dxe4 10.Nxc6 bxc6 11.Bxc6+ the rook on a8 falls."
    },
    {
     "san": "O-O",
     "t": "...O-O",
     "why": "Right. Your king is safe, your rook is ready, and the bishop on c4 has nothing to hit."
    },
    {
     "san": "Nxd4",
     "t": "...Nxd4, trade knights",
     "why": "You have not castled yet. After 8.Bxd4 White's pieces are all active, his bishop eyes your f6 knight, and with Qe2 and O-O-O he attacks first."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "White has four main tries. Against 9.f3, hit the centre with ...d5 at once (next piece). Against 9.a4, 9.a3 or 9.O-O, the trick ...Ng4! works: if Qxg4, then ...Nxd4 wins the piece back and hits the bishop on b3. Against 9.Qd2?, ...a4! wins the pawn on e4.",
   "q": "Why do you play ...a5 here?",
   "options": [
    "To chase the bishop on b3 with ...a4",
    "To castle queenside",
    "To open the h-file for your rook"
   ],
   "answer": 0
  },
  "trap": {
   "start": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Bc4",
   "moves": "Nxe4 Nxe4 d5 Bb5 dxe4 Nxc6 bxc6 Bxc6+",
   "text": "The pawn on e4 looks free after 7...Nxe4?, but 8.Nxe4 d5 9.Bb5 pins your knight. After 9...dxe4 10.Nxc6 bxc6 11.Bxc6+ White takes your rook next."
  },
  "group": "Main line: 5.Nc3 Bg7 6.Be3 Nf6"
 },
 {
  "id": "ad-bb3-f3",
  "name": "Main line: 8...a5 9.f3 d5 10.exd5 Nb4",
  "requires": [
   "ad-bb3"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Bc4 O-O Bb3 a5 f3 d5 exd5 Nb4 Nde2 a4 Nxa4 Nfxd5 Bf2 b5",
  "from": 16,
  "why": {
   "d5": "White played f3 for a Yugoslav attack, so hit the centre before it starts. You skipped ...d6, so the break takes one move.",
   "Nb4": "Do not take back yet. The knight hits the pawn on d5 and eyes the c2 square, and your queen joins in on the half-open d-file.",
   "a4": "Chase the bishop again. If he takes with Nxa4 you are a pawn down for a while, but your pieces become very active.",
   "Nfxd5": "Take back on d5. The knight in the centre hits his bishop on e3 and watches b4 and c3.",
   "b5": "Hit the knight on a4. He has to trade or step back, and the open lines on the queenside are yours."
  },
  "quiz": {
   "before": "d5",
   "q": "White played 9.f3. He wants Qd2, O-O-O and a pawn storm. What do you play?",
   "mark": [
    "d5",
    "e4"
   ],
   "options": [
    {
     "san": "d6",
     "t": "...d6, the slow Dragon",
     "why": "This is the slow Dragon. After 10.Ndb5 Nd7 11.Qe2 Nc5 12.Bd5 his knight sits on b5 and he is better. Your ...a5 left that square weak."
    },
    {
     "san": "d5",
     "t": "...d5",
     "why": "Right. You hit the centre before his attack starts. This is why you skipped ...d6."
    },
    {
     "san": "a4",
     "t": "...a4, chase the bishop",
     "why": "This is too early. After 10.Bxa4 Na5 11.Qe2 d5 12.e5 Nd7 13.f4 you have lost a pawn for nothing."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "You are a pawn down for a moment, but your pieces are very active. After 14.Nb6 Nxb6 15.Qxd8 Rxd8 16.Bxb6 Re8 you win a pawn back on the queenside, and the game is equal. If he plays 10.Bxd5 instead, see the next piece.",
   "q": "What does 13...b5 attack?",
   "options": [
    "The knight on a4",
    "The bishop on f2",
    "The pawn on f3"
   ],
   "answer": 0
  },
  "group": "Main line: 5.Nc3 Bg7 6.Be3 Nf6"
 },
 {
  "id": "ad-bb3-bxd5",
  "name": "Main line: 9.f3 d5 10.Bxd5 Nxd5 11.exd5 Nb4",
  "requires": [
   "ad-bb3-f3"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Bc4 O-O Bb3 a5 f3 d5 Bxd5 Nxd5 exd5 Nb4 Nde2 e6 Qd2 exd5 O-O Bf5",
  "from": 18,
  "why": {
   "Nxd5": "Take back with the knight. White gave up his good bishop for it.",
   "Nb4": "Hit the pawn on d5 again. The knight also eyes c2, and your bishop on g7 looks at b2.",
   "e6": "Hit the pawn a third time. It cannot be held, and when it falls your bishops have open lines.",
   "exd5": "Take the pawn back. Material is level and your pieces are more active than his.",
   "Bf5": "Develop with a threat. The bishop eyes c2, and your rooks come to c8 and e8 next."
  },
  "quiz": {
   "before": "Nb4",
   "q": "White took on d5 with the bishop and then with the pawn. He is a pawn up for now. What do you play?",
   "mark": [
    "b4",
    "d5"
   ],
   "options": [
    {
     "san": "Nxd4",
     "t": "...Nxd4, trade knights",
     "why": "This helps White. After 12.Bxd4 e5 13.Bc5 Re8 14.O-O the pawn on d5 stays, and he is a clean pawn up."
    },
    {
     "san": "Ne5",
     "t": "...Ne5",
     "why": "This does not win the pawn back. After 12.Qe2 e6 13.dxe6 Bxe6 14.Nxe6 fxe6 your pawns are weak and he is better."
    },
    {
     "san": "Nb4",
     "t": "...Nb4",
     "why": "Right. The knight hits d5, ...e6 comes next, and the pawn cannot be held."
    }
   ],
   "answer": 2
  },
  "plan": {
   "text": "You win the pawn back and the game is equal. If he takes back with 11.Nxd5 instead, play 11...f5!: it hits e4, and the f-file opens for your rook.",
   "q": "After 10.Bxd5 Nxd5 11.Nxd5, what is your answer?",
   "options": [
    "...f5, hitting e4",
    "...Nxd4, trading knights",
    "...Ra6, the rook lift"
   ],
   "answer": 0
  },
  "group": "Main line: 5.Nc3 Bg7 6.Be3 Nf6"
 },
 {
  "id": "ad-bc4-qd2",
  "name": "Main line: 7.Bc4 O-O 8.Qd2 Ng4",
  "requires": [
   "ad-bb3"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Bc4 O-O Qd2 Ng4 Nxc6 dxc6 Qxd8 Rxd8 Bf4 b5 Be2 Be6",
  "from": 15,
  "why": {
   "Ng4": "Hit the bishop on e3. White has to move it or give up the Yugoslav attack, and you lose no time.",
   "dxc6": "Open the d-file so that the queens come off. His attack needs his queen.",
   "Rxd8": "Take back with the rook. The queens are gone and your king is safe.",
   "b5": "Kick the bishop on c4 away and take space on the queenside.",
   "Be6": "Develop the last piece. The bishop on e6 hits a2 and the c4 square."
  },
  "quiz": {
   "before": "Ng4",
   "q": "White played 8.Qd2 and plans to castle long and attack. What do you play?",
   "mark": [
    "g4",
    "e3"
   ],
   "options": [
    {
     "san": "Ng4",
     "t": "...Ng4",
     "why": "Right. You hit his bishop at once, and 9.Nxc6 dxc6 10.Qxd8 Rxd8 leaves you with an easy game."
    },
    {
     "san": "d6",
     "t": "...d6",
     "why": "This is too slow. After 9.f3 Nxd4 10.Bxd4 Be6 11.Bb3 Qd7 12.O-O-O White starts his attack and is better."
    },
    {
     "san": "Nxd4",
     "t": "...Nxd4",
     "why": "This helps White. After 9.Bxd4 d6 10.O-O-O Be6 11.Bxe6 fxe6 12.Kb1 his attack is ready."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "If White trades queens you are comfortable and can play ...b5, ...Be6 and ...Ne5. If he plays 9.Bg5, take on d4: 9...Nxd4! 10.O-O-O h6 wins material. Keep this idea: when the queens come off, the Yugoslav attack is over.",
   "q": "Why are queen trades good for you here?",
   "options": [
    "His attack needs the queen",
    "You win a pawn",
    "It stops you from castling"
   ],
   "answer": 0
  },
  "group": "Main line: 5.Nc3 Bg7 6.Be3 Nf6"
 },
 {
  "id": "ad-bb3-oo",
  "name": "Main line: 8...a5 9.O-O Ng4",
  "requires": [
   "ad-bb3"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Bc4 O-O Bb3 a5 O-O Ng4 Qxg4 Nxd4 Qh4 e6 Qxd8 Rxd8 Rfd1 Nxb3 axb3 d5",
  "from": 16,
  "why": {
   "Ng4": "The same trick as against 9.a4. If his queen takes the knight, ...Nxd4 wins the piece back.",
   "Nxd4": "Take the piece back. The knight hits the bishop on b3.",
   "e6": "Open the diagonal from d8 to h4. Your queen now faces his, and his attack needs the queen.",
   "Rxd8": "Take back with the rook. The queens are off and your rook is already on the d-file.",
   "Nxb3": "Take his light bishop. You keep both of your bishops against his one.",
   "d5": "The Accelerated break, now with the queens off. Your bishops get open lines."
  },
  "quiz": {
   "before": "Nxd4",
   "q": "White took your knight with 10.Qxg4. What now?",
   "mark": [
    "d4",
    "g4"
   ],
   "options": [
    {
     "san": "Bxd4",
     "t": "...Bxd4",
     "why": "This gives away your dragon bishop. After 11.Qg3 and f4 White is more active and he is better."
    },
    {
     "san": "d5",
     "t": "...d5, hit the centre",
     "why": "This loses a piece. After 11.Qd1 Bxd4 12.Bxd4 dxe4 13.Be3 you never get it back."
    },
    {
     "san": "Nxd4",
     "t": "...Nxd4",
     "why": "Right. You win the piece back at once, and the knight hits the bishop on b3."
    }
   ],
   "answer": 2
  },
  "plan": {
   "text": "The queens are off and you have two bishops against his one. The game is about equal, and your bishops will be strong in the ending. If he plays 11.Qd1 instead, take the bishop with 11...Nxb3. If 11.Bxd4 Bxd4, your bishop on d4 is a monster. If he plays 10.Nxc6, see the next piece.",
   "q": "Why is 11...e6 good here?",
   "options": [
    "Your queen faces his, so the queens come off",
    "It wins a pawn",
    "It attacks his king"
   ],
   "answer": 0
  },
  "group": "Main line: 5.Nc3 Bg7 6.Be3 Nf6"
 },
 {
  "id": "ad-bb3-oo-nxc6",
  "name": "Main line: 9.O-O Ng4 10.Nxc6 dxc6",
  "requires": [
   "ad-bb3-oo"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Bc4 O-O Bb3 a5 O-O Ng4 Nxc6 dxc6 Qxd8 Rxd8 Bb6 Re8",
  "from": 18,
  "why": {
   "dxc6": "Take back with the d-pawn. Your queen now hits his on the open d-file, and your knight still hits the bishop on e3.",
   "Rxd8": "Take back with the rook. The queens are off and your rook owns the d-file.",
   "Re8": "The bishop on b6 hits your rook. Step to e8, where the rook still guards the pawn on e7."
  },
  "quiz": {
   "before": "dxc6",
   "q": "White took your knight on c6 with 10.Nxc6. What do you play?",
   "mark": [
    "c6",
    "g4"
   ],
   "options": [
    {
     "san": "bxc6",
     "t": "...bxc6",
     "why": "This loses a piece. After 11.Qxg4 your knight on g4 is gone, and nothing takes back."
    },
    {
     "san": "dxc6",
     "t": "...dxc6",
     "why": "Right. The queens come off at once, and your knight on g4 still hits his bishop."
    },
    {
     "san": "Qc7",
     "t": "...Qc7",
     "why": "This loses a lot. After 11.Nxe7+ Kh8 12.Qxg4 he has taken both your knights."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "The queens are off and the game is equal. Bring the knight back with ...Ne5 or ...Nf6, and if he plays a4, the rook lift ...Ra6 chases his bishop. Against 9.a4 Ng4 10.Nxc6 the answer is different: 10...Nxe3.",
   "q": "Why is 10...dxc6 good here?",
   "options": [
    "The queens come off and your knight still hits e3",
    "It wins a piece",
    "It opens the h-file for your rook"
   ],
   "answer": 0
  },
  "group": "Main line: 5.Nc3 Bg7 6.Be3 Nf6"
 },
 {
  "id": "ad-bb3-a4",
  "name": "Main line: 8...a5 9.a4 Ng4",
  "requires": [
   "ad-bb3"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Bc4 O-O Bb3 a5 a4 Ng4 Qxg4 Nxd4 Bxd4 Bxd4",
  "from": 16,
  "why": {
   "Ng4": "A trick. His queen can take the knight, but then ...Nxd4 wins the piece back at once. If he does not take, you trade off his dark bishop.",
   "Nxd4": "Take the piece back. The knight on d4 hits the bishop on b3.",
   "Bxd4": "Take back with the bishop. It is a monster on d4, and White has no dark bishop left to fight it."
  },
  "quiz": {
   "before": "Ng4",
   "q": "White stopped your pawn with 9.a4. What is your best move?",
   "mark": [
    "g4",
    "e3"
   ],
   "options": [
    {
     "san": "Ng4",
     "t": "...Ng4",
     "why": "Right. 10.Qxg4 Nxd4 wins the piece back at once, and your dark bishop becomes the best piece on the board."
    },
    {
     "san": "d6",
     "t": "...d6, the slow Dragon",
     "why": "This is the slow Dragon. After 10.Ndb5 Nd7 11.Qe2 Nc5 12.Bc4 his knight sits on b5 and he is better."
    },
    {
     "san": "Nxd4",
     "t": "...Nxd4, trade knights",
     "why": "This helps White. After 10.Bxd4 his bishop fights yours on the long diagonal, and he is better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Material is level. Your bishop on d4 rules the dark squares. Put a rook on c8 and bring your light bishop out. If he plays 10.Nxc6, take his bishop first with 10...Nxe3: after 11.Nxd8 Nxd1 the queens are gone, and after 11.Nxe7+ Qxe7 12.fxe3 Qh4+ you are fine. Against 9.a3 the same ...Ng4! works.",
   "q": "What makes your bishop on d4 so strong?",
   "options": [
    "White has no dark bishop left",
    "It attacks his king",
    "It guards your pawn on a5"
   ],
   "answer": 0
  },
  "group": "Main line: 5.Nc3 Bg7 6.Be3 Nf6"
 },
 {
  "id": "ad-bb3-qd2",
  "name": "Main line: 8...a5 9.Qd2 a4",
  "requires": [
   "ad-bb3"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Bc4 O-O Bb3 a5 Qd2 a4 Bc4 Nxe4 Nxe4 d5 Nxc6 bxc6",
  "from": 16,
  "why": {
   "a4": "Chase the bishop. Once it leaves b3, the pawn on e4 is guarded only by the knight on c3.",
   "Nxe4": "Take the pawn. If 11.Nxe4, the fork ...d5 wins the piece back.",
   "d5": "The fork trick: the pawn hits the bishop on c4 and the knight on e4 at once.",
   "bxc6": "Take back. Your pawn on d5 still hits his bishop and his knight, so you win one of them and stay a pawn up."
  },
  "quiz": {
   "before": "a4",
   "q": "White played 9.Qd2 and wants to castle long. Your pawn is on a5. What do you play?",
   "mark": [
    "a4",
    "b3"
   ],
   "options": [
    {
     "san": "Ng4",
     "t": "...Ng4",
     "why": "This lets him keep his centre. After 10.Ndb5 Nxe3 11.Qxe3 he is a little better."
    },
    {
     "san": "a4",
     "t": "...a4",
     "why": "Right. The bishop is chased, and then ...Nxe4 and the fork ...d5 win a pawn."
    },
    {
     "san": "d6",
     "t": "...d6, the slow Dragon",
     "why": "This is the slow Dragon. After 10.f3 he has the Yugoslav set-up he wanted, and he is better."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "You are a pawn up with a strong centre. If he takes with 10.Nxa4 or 10.Bxa4 instead, 10...Nxe4 is strong too. Against an early Qd2, always ask: can ...a4 chase the bishop?",
   "q": "What does the fork ...d5 attack?",
   "options": [
    "The bishop on c4 and the knight on e4",
    "The queen and the king",
    "The rook on a1"
   ],
   "answer": 0
  },
  "group": "Main line: 5.Nc3 Bg7 6.Be3 Nf6"
 },
 {
  "id": "ad-f3",
  "name": "Yugoslav: 7.f3 O-O 8.Qd2 d5",
  "requires": [
   "ad-nc3"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 f3 O-O Qd2 d5 O-O-O dxe4 Nxc6 Qxd2+ Bxd2 bxc6 Nxe4",
  "from": 12,
  "why": {
   "O-O": "Castle at once. Your king is safe and your rook is ready for the centre.",
   "d5": "This is the point of the Accelerated Dragon: you hit the centre before White's attack starts. In the normal Dragon this break takes a lot more preparation.",
   "dxe4": "Take the pawn. The centre opens while your king is safe, and the queens come off next.",
   "Qxd2+": "Trade queens before the attack starts. The queen is what makes a Yugoslav attack dangerous, so swapping it is good for you.",
   "bxc6": "Take back towards the centre. The b-file is half open for your rook."
  },
  "quiz": {
   "before": "d5",
   "q": "White played 8.Qd2, and he wants to castle long and storm your king. What is your answer?",
   "mark": [
    "d5",
    "d2"
   ],
   "options": [
    {
     "san": "d5",
     "t": "...d5",
     "why": "Right. You hit the centre at once, before the attack starts. This is the big gain of the Accelerated move order."
    },
    {
     "san": "d6",
     "t": "...d6",
     "why": "This is the slow Dragon. After 9.g4! White starts his pawn storm at once: 9...h5 10.h3 d5 11.g5 Ne8 12.Nxd5 and he is better."
    },
    {
     "san": "Nxd4",
     "t": "...Nxd4",
     "why": "This helps White. After 9.Bxd4 d6 10.O-O-O Be6 11.Kb1 his bishop stays strong on d4 and his pawn attack is ready."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "White can also try 9.exd5 (see the next piece, it is good for you) or 8.Bc4, answered by ...Qb6. After the queens come off the position is equal and your king is safe.",
   "q": "Why does ...d5 work so well here?",
   "options": [
    "It hits the centre before White's attack is ready",
    "It attacks the queen on d2",
    "It wins a pawn by force"
   ],
   "answer": 0
  },
  "trap": {
   "start": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 f3 O-O Qd2",
   "moves": "Ng4 fxg4",
   "text": "8...Ng4? attacks the bishop on e3, but the f3 pawn simply takes the knight. Never move a knight to a square that an enemy pawn controls."
  },
  "group": "Main line: 5.Nc3 Bg7 6.Be3 Nf6"
 },
 {
  "id": "ad-f3-exd5",
  "name": "Yugoslav: 9.exd5 Nxd5 10.Nxd5 Qxd5",
  "requires": [
   "ad-f3"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 f3 O-O Qd2 d5 exd5 Nxd5 Nxd5 Qxd5 Nxc6 Qxc6 c3 Be6 Be2 Rfd8",
  "from": 17,
  "why": {
   "Nxd5": "Take the pawn with the knight. His centre pawn is gone and your pieces are active.",
   "Qxd5": "Take back with the queen. It is safe in the centre, and it hits the knight on d4.",
   "Qxc6": "Take the knight back. Material is level.",
   "Be6": "Develop with ease. You are ahead in development and his king has not castled yet.",
   "Rfd8": "Put the rook on the open d-file, where his queen sits."
  },
  "quiz": {
   "before": "Nxd5",
   "q": "White took the pawn with 9.exd5. How do you take back?",
   "mark": [
    "d5",
    "c3"
   ],
   "options": [
    {
     "san": "Nxd5",
     "t": "...Nxd5",
     "why": "Right. The knight takes back, and the trades after Nxd5 Qxd5 are good for you."
    },
    {
     "san": "Qxd5",
     "t": "...Qxd5",
     "why": "This loses the queen: 10.Nxd5 Nxd5 11.Nxc6 and you have given a queen for a knight."
    },
    {
     "san": "Nxd4",
     "t": "...Nxd4",
     "why": "This helps White. After 10.Bxd4 a6 11.Bc4 b5 12.Bb3 a5 13.a4 he is clearly better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "White gave up his centre and his king is still in the middle. You are a little better. If he plays 10.Nxc6 bxc6 11.Nxd5 cxd5 12.c3 Qa5, you are also better. Remember: against 8.Qd2 the break ...d5 works.",
   "q": "Why is this line good for Black?",
   "options": [
    "His king is still in the middle",
    "You won a pawn",
    "He cannot castle"
   ],
   "answer": 0
  },
  "group": "Main line: 5.Nc3 Bg7 6.Be3 Nf6"
 },
 {
  "id": "ad-f3-oo",
  "name": "Yugoslav: 12.Nxe4 Nxe4 13.fxe4 Bg4",
  "requires": [
   "ad-f3"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 f3 O-O Qd2 d5 O-O-O dxe4 Nxc6 Qxd2+ Bxd2 bxc6 Nxe4 Nxe4 fxe4 Bg4 Re1 Be6",
  "from": 23,
  "why": {
   "Nxe4": "Trade the strong knight. After fxe4 White has an isolated pawn on e4.",
   "Bg4": "Hit the rook on d1 and make White decide at once.",
   "Be6": "Step back and hit a2. The pawn on e4 is a target and your bishop is well placed."
  },
  "quiz": {
   "before": "Nxe4",
   "q": "White took back on e4 with his knight. What now?",
   "mark": [
    "e4",
    "f6"
   ],
   "options": [
    {
     "san": "Nxe4",
     "t": "...Nxe4",
     "why": "Right. After 13.fxe4 his pawns are weaker than yours and you are fully equal."
    },
    {
     "san": "Rb8",
     "t": "...Rb8",
     "why": "This is too slow. After 13.Nc5 Nd7 14.Nb3 Nb6 15.c3 White keeps a small plus."
    },
    {
     "san": "Nd5",
     "t": "...Nd5",
     "why": "This lets him play 13.Bc4 a5 14.a4 Bf5 15.Rhe1 and his pieces are better placed."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "The position is equal. White has an isolated e-pawn and you have the weak pawn on c6. Put your rooks on b8 and d8 and play ...a5. Do not rush: it is a long game.",
   "q": "How does the engine judge this position?",
   "options": [
    "About equal",
    "White is winning",
    "Black is winning"
   ],
   "answer": 0
  },
  "group": "Main line: 5.Nc3 Bg7 6.Be3 Nf6"
 },
 {
  "id": "ad-f3-bc4",
  "name": "Yugoslav: 8.Bc4 Qb6",
  "requires": [
   "ad-f3"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 f3 O-O Bc4 Qb6 Bb3 Nxe4 Nd5 Qa5+ c3 Nc5 Nxc6 dxc6 Nxe7+ Kh8 Nxc8 Raxc8",
  "from": 15,
  "why": {
   "Qb6": "Hit the knight on d4. If it moves away, you take the bishop on e3 with check.",
   "Nxe4": "Grab the pawn. If he takes back with 10.fxe4?, you play ...Nxd4 11.Bxd4 Bxd4 and you are a clean pawn up with a strong bishop on d4.",
   "Qa5+": "Check with the queen and win a tempo, then bring the knight back to a good square.",
   "Nc5": "Bring the knight back to safety, where it hits the bishop on b3. You are a pawn up for now, but White's strongest answer wins it back: 12.Nxc6 and 13.Nxe7+.",
   "dxc6": "Take back with the d-pawn: it opens the d-file for your rooks. Your c6 pawn now hits his knight on d5, so it has to move, and 13.Nxe7+ wins back the pawn you took on e4.",
   "Kh8": "The only square. Next his knight takes your bishop on c8.",
   "Raxc8": "Take back with the a-rook, so the f8 rook keeps guarding f7 against the bishop on b3. Material is level again: you gave back the extra pawn, and your rooks get the open d- and e-files while his king is still in the middle."
  },
  "quiz": {
   "before": "Qb6",
   "q": "White played 8.Bc4 and the bishop eyes f7. What do you play?",
   "mark": [
    "b6",
    "d4"
   ],
   "options": [
    {
     "san": "Qb6",
     "t": "...Qb6",
     "why": "Right. The queen hits the knight on d4, and White cannot move it with 9.Nb3 because of ...Qxe3+."
    },
    {
     "san": "Nxe4",
     "t": "...Nxe4",
     "why": "This loses a piece. After 9.fxe4 Qb6 10.Nd5 Qd8 11.Bb3 e6 12.Nc3 you have given up a knight for a pawn."
    },
    {
     "san": "Nxd4",
     "t": "...Nxd4",
     "why": "This helps White. After 9.Bxd4 d6 10.Qd3 Bh6 11.Bxf6 exf6 12.Rd1 he is a little better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "12.Nxc6 dxc6 13.Nxe7+ is White's most testing answer: you give back the pawn you won on e4, and you get open files and active rooks for it. Stockfish calls it equal. White must castle now: after 15.Qc2? Nxb3 16.Qxb3 Rce8 his king is caught in the middle. Then bring your rooks to d8 and e8. His other moves at move 12 leave you a pawn up: 12.Bc2 Nd3+ 13.Qxd3 Qxd5, 12.Bc4 e6 (hitting the knight on d5) and 12.Kf2 Re8. If White plays 9.Nb3?, you win a piece with ...Qxe3+.",
   "q": "After 12.Nxc6 dxc6 13.Nxe7+ White has won back his pawn. What do you get for it?",
   "options": [
    "Open files for your rooks while his king is still in the middle",
    "A won endgame",
    "Nothing: you are just worse"
   ],
   "answer": 0
  },
  "trap": {
   "start": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 f3 O-O Bc4 Qb6",
   "moves": "Nb3 Qxe3+ Qe2 Qxe2+ Bxe2",
   "text": "After 8.Bc4 Qb6, 9.Nb3? drops the bishop on e3: 9...Qxe3+ 10.Qe2 Qxe2+ and you are a piece up."
  },
  "group": "Main line: 5.Nc3 Bg7 6.Be3 Nf6"
 },
 {
  "id": "ad-be2-d5",
  "name": "Main line: 7.Be2 O-O 8.O-O d5",
  "requires": [
   "ad-nc3"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Be2 O-O O-O d5 exd5 Nxd5 Nxd5 Nxd4 Bxd4 Qxd5 Bxg7 Qxd1 Rfxd1 Kxg7",
  "from": 12,
  "why": {
   "O-O": "Castle. The same plan every time: bishop out, king safe.",
   "d5": "White plays quietly, so open the centre at once. You skipped ...d6, so the break takes one move.",
   "Nxd5": "Take back with the knight. It sits well in the middle.",
   "Nxd4": "Trade knights first. If 11.Bxd4, your queen takes back on d5.",
   "Qxd5": "Take the knight back. The dark bishops face each other on the long diagonal.",
   "Qxd1": "Take his queen first! If you take the bishop, his queen takes yours on d5.",
   "Kxg7": "Take the bishop back. Everything is level, and the ending is equal."
  },
  "quiz": {
   "before": "d5",
   "q": "Both sides have castled and played quietly. What is your next move?",
   "mark": [
    "d5",
    "e4"
   ],
   "options": [
    {
     "san": "d5",
     "t": "...d5",
     "why": "Right. You open the centre in one move, because you skipped ...d6. The pieces come off and the game is equal."
    },
    {
     "san": "Nxe4",
     "t": "...Nxe4",
     "why": "This loses a piece. 9.Nxe4 d5 10.Nc3 e5 11.Nxc6 bxc6 12.Bc5 and the fork you hoped for never comes."
    },
    {
     "san": "Ng4",
     "t": "...Ng4",
     "why": "This loses a piece. 9.Bxg4 wins your knight, and if you play 9...d5 10.Bxc8 Rxc8 you are simply a piece down."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "This line is very forcing: the pieces come off and the ending is level. If White plays 9.Nxc6 instead, see the next piece. Against 9.Nxd5 or 9.Bf3, take on e4 with the knight.",
   "q": "Why does ...d5 take only one move here?",
   "options": [
    "You skipped ...d6",
    "White has no queen",
    "Your king is in the middle"
   ],
   "answer": 0
  },
  "trap": {
   "start": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Be2 O-O O-O",
   "moves": "Ng4 Bxg4",
   "text": "8...Ng4? looks active, but 9.Bxg4 wins a knight, and nothing of yours can take back on g4. You are a piece down."
  },
  "group": "Main line: 5.Nc3 Bg7 6.Be3 Nf6"
 },
 {
  "id": "ad-be2-nxc6",
  "name": "Main line: 8.O-O d5 9.Nxc6 bxc6 10.e5",
  "requires": [
   "ad-be2-d5"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Be2 O-O O-O d5 Nxc6 bxc6 e5 Ne8 f4 f6 exf6 Bxf6 Qd2 Bf5",
  "from": 16,
  "why": {
   "bxc6": "Take back towards the centre. The pawn on c6 guards d5, and the b-file opens for your rook.",
   "Ne8": "The knight steps back for now. It comes to d6 later, and your f-pawn is free to hit e5.",
   "f6": "Hit the pawn on e5 at once and open the f-file for your rook.",
   "Bxf6": "Take back with the bishop. It still looks down the long diagonal, and the knight on e8 can come to d6.",
   "Bf5": "Develop with a purpose. The bishop takes the light squares, and the knight comes to d6 next."
  },
  "quiz": {
   "before": "Ne8",
   "q": "White chased your knight with 10.e5. Where does it go?",
   "mark": [
    "e5",
    "f6"
   ],
   "options": [
    {
     "san": "Ng4",
     "t": "...Ng4",
     "why": "This loses a piece. After 11.Bxg4 Bxg4 12.Qxg4 you are a piece down."
    },
    {
     "san": "Nh5",
     "t": "...Nh5",
     "why": "This spoils your pawns. After 11.Bxh5 gxh5 12.Qxh5 you lose a pawn and your king is open."
    },
    {
     "san": "Ne8",
     "t": "...Ne8",
     "why": "Right. The knight is safe on e8, and ...f6 comes next to break up his centre."
    }
   ],
   "answer": 2
  },
  "plan": {
   "text": "The game is level. Bring the knight to d6, put a rook on b8 against b2 and use the half-open f-file. His pawn on f4 leaves the e4 square weak, and your pawn on d5 controls it.",
   "q": "Which weak points do your pieces aim at?",
   "options": [
    "The pawn on b2 and the e4 square",
    "The pawn on h2",
    "His king on g1"
   ],
   "answer": 0
  },
  "group": "Main line: 5.Nc3 Bg7 6.Be3 Nf6"
 },
 {
  "id": "ad-be2-qd2",
  "name": "Main line: 7.Be2 O-O 8.Qd2 d5",
  "requires": [
   "ad-be2-d5"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Be2 O-O Qd2 d5 exd5 Nxd5 Nxc6 bxc6 Nxd5 Qxd5 Qxd5 cxd5",
  "from": 15,
  "why": {
   "d5": "Hit the centre at once. White has no time to start a Yugoslav attack.",
   "Nxd5": "Take back with the knight. It sits well in the middle.",
   "bxc6": "Take back towards the centre. The b-file is half open for your rook.",
   "Qxd5": "Take the knight back. The queens come off, and his king and queen have no attack.",
   "cxd5": "Take the queen back. Material is level, and you can play ...Be6 and ...Rfb8."
  },
  "quiz": {
   "before": "d5",
   "q": "White put his queen on d2 and plans to castle long. What is the best answer?",
   "mark": [
    "d5",
    "d2"
   ],
   "options": [
    {
     "san": "d5",
     "t": "...d5",
     "why": "Right. The centre opens before his attack starts, and you reach a solid ending."
    },
    {
     "san": "d6",
     "t": "...d6",
     "why": "This is too slow. After 9.O-O-O d5 10.exd5 Nxd5 11.Nxc6 bxc6 12.Bd4 e5 White is a little better."
    },
    {
     "san": "Qa5",
     "t": "...Qa5",
     "why": "This loses time. After 9.Nb3 Qc7 10.O-O-O d6 11.h4 h5 12.f3 his attack is faster than yours."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You get an easy, level game. Play ...Be6, ...Rfb8 and hit b2. If White plays 9.O-O-O, take the pawn: 9...dxe4 10.Nxc6 Qxd2+ 11.Rxd2 bxc6 12.Bc4 Bf5 and you are comfortable.",
   "q": "What is the idea of ...d5 here?",
   "options": [
    "Open the centre before his attack",
    "Win a pawn by force",
    "Trap the queen"
   ],
   "answer": 0
  },
  "group": "Main line: 5.Nc3 Bg7 6.Be3 Nf6"
 },
 {
  "id": "ad-ross",
  "name": "Rossolimo: 3.Bb5 g6 4.Bxc6 bxc6",
  "requires": [
   "ad-nf3"
  ],
  "moves": "e4 c5 Nf3 Nc6 Bb5 g6 Bxc6 bxc6 O-O Bg7 Re1 Qc7 d3 d6",
  "from": 4,
  "why": {
   "g6": "The same plan as the Accelerated Dragon: bishop to g7 and a solid game.",
   "bxc6": "Take towards the centre. White gave up his bishop, so you have the bishop pair.",
   "Bg7": "The bishop to the long diagonal. It also holds back White's e5 push.",
   "Qc7": "Guard c6 and e5. The queen is safe here.",
   "d6": "Take control of e5 and open your bishop."
  },
  "quiz": {
   "before": "g6",
   "q": "White attacks your knight with 3.Bb5. How do you answer?",
   "mark": [
    "g6",
    "g7"
   ],
   "options": [
    {
     "san": "g6",
     "t": "...g6",
     "why": "Right. You play your dragon setup. If White takes on c6 you take back with the pawn and get the bishop pair and a solid centre."
    },
    {
     "san": "a6",
     "t": "...a6",
     "why": "This loses time. After 4.Bxc6 bxc6 5.O-O d6 6.Re1 e6 7.d3 White is ahead in development and your pawns are worse."
    },
    {
     "san": "f5",
     "t": "...f5",
     "why": "This weakens your king. After 4.exf5 Nh6 5.d4 Nxf5 6.d5 Qa5+ 7.Nc3 your knight on c6 is attacked and White is clearly better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Your pawns on c6, c5 and d6 cover the centre and you hold the bishop pair. Play ...Nf6, ...O-O and ...e5.",
   "q": "What do you get for letting White take on c6?",
   "options": [
    "The bishop pair",
    "An open h-file",
    "A free pawn"
   ],
   "answer": 0
  },
  "group": "Other third moves: Rossolimo, 3.c3, 3.Nc3, 3.Bc4"
 },
 {
  "id": "ad-ross-2",
  "name": "Rossolimo: 7.d3 d6 8.h3 e5",
  "requires": [
   "ad-ross"
  ],
  "moves": "e4 c5 Nf3 Nc6 Bb5 g6 Bxc6 bxc6 O-O Bg7 Re1 Qc7 d3 d6 h3 e5 c3 Ne7 a3 O-O",
  "from": 15,
  "why": {
   "e5": "Take the centre. Your pawns on c6, c5, d6 and e5 hold the squares, and the bishop on g7 has a future.",
   "Ne7": "A flexible knight. It can go to g6, f5 or d5, and it supports ...d5.",
   "O-O": "Castle. Your king is safe."
  },
  "quiz": {
   "before": "e5",
   "q": "White plays slowly with 8.h3. What is your best answer?",
   "mark": [
    "e5",
    "d4"
   ],
   "options": [
    {
     "san": "e5",
     "t": "...e5",
     "why": "Right. You take the centre, and the bishop pair is yours."
    },
    {
     "san": "Nf6",
     "t": "...Nf6",
     "why": "This lets him play 9.e5 dxe5 10.Nxe5 Nd5 11.Qe2 a5 12.a4 and he has the centre."
    },
    {
     "san": "f5",
     "t": "...f5",
     "why": "This weakens your king. After 9.e5 dxe5 10.Nbd2 Ba6 11.Nb3 Qd6 12.Bd2 he is much better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have the bishop pair and a solid centre. Play ...Be6, ...Rfd8 and ...a5, then ...d5 at the right time. Be careful of b4: answer it with ...cxb4.",
   "q": "What does the bishop pair give you?",
   "options": [
    "A long-term edge in an open game",
    "A free pawn",
    "A better king"
   ],
   "answer": 0
  },
  "group": "Other third moves: Rossolimo, 3.c3, 3.Nc3, 3.Bc4"
 },
 {
  "id": "ad-nb3-a5",
  "name": "Main line: 7.Nb3 O-O 8.Qd2 a5",
  "requires": [
   "ad-nc3"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Nb3 O-O Qd2 a5 a4 d5 O-O-O Nxe4 Nxe4 dxe4 Qxd8 Rxd8",
  "from": 12,
  "why": {
   "O-O": "Castle. White's knight went back, so he has not started an attack yet.",
   "a5": "The knight on b3 is a target. Next comes ...a4 to chase it again, and if he stops the pawn with a4, the b4 square becomes yours.",
   "d5": "His a4 cost him a move, so hit the centre now. You skipped ...d6, so the break takes one move.",
   "Nxe4": "Take the pawn. If 11.Nxe4, your d-pawn takes back.",
   "dxe4": "Take back. The d-file is open and the queens face each other.",
   "Rxd8": "Take back with the rook. The queens are off, and your rook faces his on the d-file."
  },
  "quiz": {
   "before": "d5",
   "q": "White stopped your pawn with 9.a4. What do you play?",
   "mark": [
    "d5",
    "e4"
   ],
   "options": [
    {
     "san": "d6",
     "t": "...d6, the slow Dragon",
     "why": "This is the slow Dragon. After 10.f3 d5 11.exd5 Nb4 12.O-O-O you have spent two moves on the d-pawn, and White is better."
    },
    {
     "san": "Nb4",
     "t": "...Nb4",
     "why": "This is too early. After 10.O-O-O d5 11.f3 his centre holds and your knight on b4 does little."
    },
    {
     "san": "d5",
     "t": "...d5",
     "why": "Right. You hit the centre before he can castle long and attack."
    }
   ],
   "answer": 2
  },
  "plan": {
   "text": "The queens are off and the game is equal. If 13.Rxd8+ Nxd8, bring your bishop out with ...Bd7 and ...Bc6, and your bishop on g7 eyes b2. If he takes with 10.exd5 instead, see the next piece. Against 9.f3 or 9.O-O-O, push ...a4! at once.",
   "q": "What does ...a5 aim at?",
   "options": [
    "The knight on b3, with ...a4",
    "The bishop on e3",
    "His king"
   ],
   "answer": 0
  },
  "trap": {
   "start": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Nb3 O-O Qd2",
   "moves": "Qa5 Nxa5",
   "text": "8...Qa5?? looks active, but 9.Nxa5 simply wins the queen for a knight. Look at what attacks a square before you put the queen there."
  },
  "group": "Main line: 5.Nc3 Bg7 6.Be3 Nf6"
 },
 {
  "id": "ad-nb3-exd5",
  "name": "Main line: 9.a4 d5 10.exd5 Nb4",
  "requires": [
   "ad-nb3-a5"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Nb3 O-O Qd2 a5 a4 d5 exd5 Nb4 Bc4 Qc7 Bb5 Bf5 O-O Bxc2",
  "from": 18,
  "why": {
   "Nb4": "Do not take back yet. The knight jumps into the hole on b4 that a4 left, and it hits d5 and c2.",
   "Qc7": "Hit the bishop on c4 and the pawn on c2 at once. White has no time to keep his extra pawn.",
   "Bf5": "Pile up on c2. Your knight, bishop and queen all hit it.",
   "Bxc2": "Win the pawn back. Material is level and your pieces are very active."
  },
  "quiz": {
   "before": "Nb4",
   "q": "White took on d5 with the pawn. How do you get it back?",
   "mark": [
    "b4",
    "d5"
   ],
   "options": [
    {
     "san": "Nb4",
     "t": "...Nb4",
     "why": "Right. The knight hits d5 and c2, and his a4 gave you the b4 square."
    },
    {
     "san": "Nxd5",
     "t": "...Nxd5",
     "why": "This loses a piece. After 11.Nxd5 your queen cannot take back, because 11...Qxd5 12.Qxd5 drops it."
    },
    {
     "san": "Na7",
     "t": "...Na7",
     "why": "This is too slow. After 11.O-O-O Bd7 12.Nc5 White keeps his extra pawn."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Material is level and you have the easier game. If he plays 11.Bb5 instead, play 11...Bf5 too. Against 11.Be2, take back with 11...Nfxd5.",
   "q": "Which square did 9.a4 give your knight?",
   "options": [
    "b4",
    "d4",
    "e5"
   ],
   "answer": 0
  },
  "group": "Main line: 5.Nc3 Bg7 6.Be3 Nf6"
 },
 {
  "id": "ad-nb3-f3",
  "name": "Main line: 8...a5 9.f3 a4",
  "requires": [
   "ad-nb3-a5"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Nb3 O-O Qd2 a5 f3 a4 Nd4 d5 O-O-O a3 b3 Nxd4 Bxd4 dxe4",
  "from": 16,
  "why": {
   "a4": "Chase the knight at once. It has to leave b3, and you gain time for ...d5.",
   "d5": "Now hit the centre, while his king is still in the middle.",
   "a3": "Push on. After b3 the squares around his king are weak, and your bishop on g7 aims at them.",
   "Nxd4": "Trade knights, so his bishop has to take back on d4.",
   "dxe4": "Take the pawn. The centre opens and your pieces point at his king."
  },
  "quiz": {
   "before": "a4",
   "q": "White played 9.f3 and wants to castle long. What do you play?",
   "mark": [
    "a4",
    "b3"
   ],
   "options": [
    {
     "san": "d6",
     "t": "...d6, the slow Dragon",
     "why": "This is the slow Dragon. After 10.a4 d5 11.exd5 Nb4 12.O-O-O you have spent two moves on the d-pawn, and White is better."
    },
    {
     "san": "a4",
     "t": "...a4",
     "why": "Right. The knight is chased again, and his set-up falls apart."
    },
    {
     "san": "d5",
     "t": "...d5",
     "why": "This is one move too early. After 10.exd5 Nb4 11.Rd1 e6 12.Bc5 his bishop hits your rook on f8 and he is better."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "His knight has been chased twice and your attack comes first. Against 9.O-O-O the same ...a4! works: after 10.Nd4 a3 11.b3 the squares around his king are weak.",
   "q": "Why is ...a4 so strong?",
   "options": [
    "It makes White's knight move again",
    "It wins the rook on a1",
    "It guards your king"
   ],
   "answer": 0
  },
  "group": "Main line: 5.Nc3 Bg7 6.Be3 Nf6"
 },
 {
  "id": "ad-ross-oo",
  "name": "Rossolimo: 4.O-O Bg7 5.Re1 Nf6 6.c3 O-O 7.d4 d5",
  "requires": [
   "ad-ross"
  ],
  "moves": "e4 c5 Nf3 Nc6 Bb5 g6 O-O Bg7 Re1 Nf6 c3 O-O d4 d5",
  "from": 4,
  "why": {
   "g6": "The same plan as always.",
   "Bg7": "The bishop to its long diagonal.",
   "Nf6": "Attack e4 and develop. White's Re1 supports e4, but you are fine.",
   "O-O": "Castle. Now ...d5 is possible at any time.",
   "d5": "When White builds the centre with d4, hit it with ...d5. Your pieces are ready."
  },
  "quiz": {
   "before": "d5",
   "q": "White played 7.d4 and has a big centre. How do you hit it?",
   "mark": [
    "d5",
    "d4"
   ],
   "options": [
    {
     "san": "Nxe4",
     "t": "...Nxe4",
     "why": "This loses a piece. After 8.Rxe4 d5 9.Re1 you got only a pawn for your knight."
    },
    {
     "san": "e6",
     "t": "...e6",
     "why": "This is too slow. After 8.e5 Nd5 9.Bxc6 dxc6 10.dxc5 f6 11.Nbd2 White is a pawn up and has a big centre."
    },
    {
     "san": "d5",
     "t": "...d5",
     "why": "Right. You strike at the centre before White can support it with d5 or e5. Your pieces are ready."
    }
   ],
   "answer": 2
  },
  "plan": {
   "text": "If White pushes e5, your knight goes to e4 and you trade. If he takes 8.Bxc6, take back with ...bxc6 and keep a good centre. If he plays 6.e5 you answer ...Nd5.",
   "q": "What do you do when White builds a big centre?",
   "options": [
    "Hit it with ...d5",
    "Run away with the king",
    "Ignore it"
   ],
   "answer": 0
  },
  "group": "Other third moves: Rossolimo, 3.c3, 3.Nc3, 3.Bc4"
 },
 {
  "id": "ad-ross-oo-2",
  "name": "Rossolimo: 7.d4 d5 8.e5 Ne4",
  "requires": [
   "ad-ross-oo"
  ],
  "moves": "e4 c5 Nf3 Nc6 Bb5 g6 O-O Bg7 Re1 Nf6 c3 O-O d4 d5 e5 Ne4 Be3 Qb6 Qe2 cxd4 cxd4 Bd7",
  "from": 15,
  "why": {
   "Ne4": "The knight jumps to a strong square, where nothing of White's attacks it.",
   "Qb6": "Hit the pawn on b2 and get ready for ...cxd4. White has to watch both.",
   "cxd4": "Open the c-file and take the pawn. Now the queen hits d4 and b2.",
   "Bd7": "Develop the bishop and guard the knight on c6. ...a6 and ...f5 come next."
  },
  "quiz": {
   "before": "Ne4",
   "q": "White pushed 8.e5, hitting your knight. Where does it go?",
   "mark": [
    "e4",
    "f6"
   ],
   "options": [
    {
     "san": "Ne4",
     "t": "...Ne4",
     "why": "Right. The knight is safe on e4 and eyes d2 and f2. White's centre is under fire."
    },
    {
     "san": "Nfd7",
     "t": "...Nfd7",
     "why": "This is too passive. After 9.h3 a6 10.Bf1 b5 11.Na3 cxd4 12.cxd4 Nb6 White has a free game."
    },
    {
     "san": "Ne8",
     "t": "...Ne8",
     "why": "This is far too passive. After 9.Bxc6 bxc6 10.dxc5 Nc7 11.b4 Ne6 White is clearly better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have hit his centre, and the game is equal. Play ...a6, ...f5 and ...Rac8. If he takes on c6, retake with the bishop and keep the c-file.",
   "q": "Where does the knight go after e5?",
   "options": [
    "To e4",
    "To e8",
    "To h5"
   ],
   "answer": 0
  },
  "group": "Other third moves: Rossolimo, 3.c3, 3.Nc3, 3.Bc4"
 },
 {
  "id": "ad-ross-e5",
  "name": "Rossolimo: 6.e5 Nd5 7.Bxc6 dxc6",
  "requires": [
   "ad-ross-oo"
  ],
  "moves": "e4 c5 Nf3 Nc6 Bb5 g6 O-O Bg7 Re1 Nf6 e5 Nd5 Bxc6 dxc6 d3 O-O a4 a5 h3 b6",
  "from": 11,
  "why": {
   "Nd5": "The knight lands in the centre. White's e5 pawn is now a target for ...d6.",
   "dxc6": "Take back with the d-pawn. Your bishop on c8 gets free and the pawn on c6 guards d5.",
   "O-O": "Castle. Your king is safe, and White's e5 pawn is a target for ...f6 later.",
   "a5": "Take space on the queenside and stop White from playing a5 himself.",
   "b6": "Open the diagonal for the bishop on b7 or a6, and keep the structure solid."
  },
  "quiz": {
   "before": "Nd5",
   "q": "White pushed 6.e5, hitting your knight. Where does it go?",
   "mark": [
    "d5",
    "f6"
   ],
   "options": [
    {
     "san": "Nd5",
     "t": "...Nd5",
     "why": "Right. The knight lands on a good square in the centre, and White's e5 pawn is a target."
    },
    {
     "san": "Ng4",
     "t": "...Ng4",
     "why": "This is too risky. After 7.Bxc6 dxc6 8.h3 Nh6 9.d3 O-O 10.a4 Be6 White has the better of it."
    },
    {
     "san": "Ng8",
     "t": "...Ng8",
     "why": "This loses time. After 7.c3 a6 8.Bxc6 dxc6 9.h3 White has gained time and your knight has no good square."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "After 7.Bxc6 take with the d-pawn. White has the e5 pawn, you have the bishop pair and a solid camp. Play ...O-O, ...a5 and ...b6, then ...Be6 or ...Ba6. The game is level.",
   "q": "After 6.e5 Nd5 7.Bxc6, how do you take back?",
   "options": [
    "With the d-pawn",
    "With the b-pawn",
    "You do not take back"
   ],
   "answer": 0
  },
  "group": "Other third moves: Rossolimo, 3.c3, 3.Nc3, 3.Bc4"
 },
 {
  "id": "ad-maroczy",
  "name": "Maroczy Bind: 5.c4 Bg7 6.Be3 Nf6 7.Nc3",
  "requires": [
   "ad-trunk"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 c4 Bg7 Be3 Nf6 Nc3 O-O Be2 d6 O-O Nxd4 Bxd4 Bd7",
  "from": 8,
  "why": {
   "Bg7": "Same plan as always: bishop to g7.",
   "Nf6": "Hit e4 and get a piece out.",
   "O-O": "Castle. The bind gives White space, but your king is safe.",
   "d6": "Solid. It makes room for the bishop on c8.",
   "Nxd4": "When you have less space, trade pieces. Trade the knight now.",
   "Bd7": "Free c8 for the rook and prepare ...Qa5 and ...Rac8."
  },
  "quiz": {
   "before": "Bg7",
   "q": "White played 5.c4, the Maroczy Bind: two pawns on c4 and e4 take d5 away. What is your plan?",
   "mark": [
    "c4",
    "d5"
   ],
   "options": [
    {
     "san": "Bg7",
     "t": "...Bg7",
     "why": "Right. Be patient: you develop, castle and trade pieces, and slowly the bind loosens."
    },
    {
     "san": "d5",
     "t": "...d5",
     "why": "This loses material. After 6.cxd5 Nxd4 7.Qxd4 Nf6 8.Bb5+ Bd7 9.Bxd7+ White is clearly better. The bind exists to stop exactly this."
    },
    {
     "san": "e5",
     "t": "...e5",
     "why": "This puts a hole on d5 and kicks White's knight to a good square. After 6.Nc2 Bc5 7.Nc3 a5 8.Be3 d6 9.Bxc5 dxc5 you have a hole on d5 and White is better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Trade pieces, hold d6, and aim for ...a6, ...Rc8 and ...Qa5. Black is a little cramped, but the position is solid and the bind slowly loosens when you trade.",
   "q": "What should you do when you have less space?",
   "options": [
    "Trade pieces",
    "Push every pawn",
    "Attack the king at once"
   ],
   "answer": 0
  },
  "trap": {
   "start": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 c4 Bg7 Be3 Nf6 Nc3 Nxd4 Bxd4",
   "moves": "Nxe4 Nxe4 Bxd4 Qxd4",
   "text": "7...Nxd4 8.Bxd4 Nxe4? 9.Nxe4 Bxd4 10.Qxd4 leaves you a piece down for a pawn."
  },
  "group": "Main line: other fifth and sixth moves"
 },
 {
  "id": "ad-maroczy-2",
  "name": "Maroczy Bind: 11.Qc2 Bc6 12.Rad1 Rc8",
  "requires": [
   "ad-maroczy"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 c4 Bg7 Be3 Nf6 Nc3 O-O Be2 d6 O-O Nxd4 Bxd4 Bd7 Qc2 Bc6 Rad1 Rc8 h3 a6 b4 Qc7",
  "from": 21,
  "why": {
   "Bc6": "The bishop hits e4 and strengthens the long diagonal. It is a good square even in a bind.",
   "Rc8": "Put the rook on the half-open c-file, where the queen will join it.",
   "a6": "A useful waiting move. It prepares ...b5 and stops Nb5.",
   "Qc7": "Join the rook on the c-file and get ready for ...b5."
  },
  "quiz": {
   "before": "Bc6",
   "q": "In a bind you have less space. Which move is best?",
   "mark": [
    "c6",
    "e4"
   ],
   "options": [
    {
     "san": "Bc6",
     "t": "...Bc6",
     "why": "Right. The bishop hits e4 and keeps your position solid."
    },
    {
     "san": "b5",
     "t": "...b5",
     "why": "This loses a pawn. After 12.cxb5 Qa5 13.Rfd1 Be6 14.h3 Nd7 15.Bxg7 Kxg7 16.Rd4 he is a pawn up."
    },
    {
     "san": "e5",
     "t": "...e5",
     "why": "This weakens d5. After 12.Be3 Ng4 13.Bxg4 Bxg4 14.Qd3 Qd7 15.b3 you have a bad bishop and no play."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are a little cramped but very solid. Put your queen on c7, rooks on c8 and d8, and play ...a6 and ...b6. Only play ...b5 when you can see that it works: White's bind punishes loose breaks.",
   "q": "What do you do when White holds the bind?",
   "options": [
    "Stay solid and wait for your break",
    "Push every pawn",
    "Trade queens at once"
   ],
   "answer": 0
  },
  "group": "Main line: other fifth and sixth moves"
 },
 {
  "id": "ad-maroczy-nc2",
  "name": "Maroczy Bind: 6.Nc2 d6 7.Be2 Nf6 8.Nc3",
  "requires": [
   "ad-maroczy"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 c4 Bg7 Nc2 d6 Be2 Nf6 Nc3 O-O O-O Nd7 Bd2 a5 Na3 Nc5",
  "from": 11,
  "why": {
   "d6": "Solid. It guards e5 and opens the bishop on c8.",
   "Nf6": "Hit e4 and get ready to castle.",
   "O-O": "Castle. Your king is safe and the dragon bishop is ready.",
   "Nd7": "Bring the knight to c5, where it hits e4. This is the main way to fight the bind.",
   "a5": "Stop b2-b4 and take space on the queenside.",
   "Nc5": "A great square for the knight. It hits e4 and is hard to move away."
  },
  "quiz": {
   "before": "Nd7",
   "q": "White castled and holds the bind. How do you free your game?",
   "mark": [
    "d7",
    "c5"
   ],
   "options": [
    {
     "san": "Nd7",
     "t": "...Nd7",
     "why": "Right. The knight goes to c5 and hits e4, and your bishop gets the long diagonal."
    },
    {
     "san": "Nxe4",
     "t": "...Nxe4",
     "why": "This loses a piece. After 10.Nxe4 f5 11.Nc3 f4 12.Re1 Bf5 13.Nd5 White is far ahead."
    },
    {
     "san": "a5",
     "t": "...a5",
     "why": "This loses time. After 10.Be3 Nd7 11.Qd2 Nc5 12.f3 a4 13.Rac1 White is a little better and ready for the kingside."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "With the knight on c5 you hit e4, and you are equal. Next play ...Be6 or ...Bd7 and ...Rc8.",
   "q": "Where does your knight go to fight the bind?",
   "options": [
    "To c5",
    "To h5",
    "To a6"
   ],
   "answer": 0
  },
  "group": "Main line: other fifth and sixth moves"
 },
 {
  "id": "ad-6nxc6",
  "name": "Sixth move: 6.Nxc6 bxc6 7.Bc4",
  "requires": [
   "ad-trunk"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Nxc6 bxc6 Bc4 Nf6 O-O O-O",
  "from": 8,
  "why": {
   "Bg7": "The long diagonal first.",
   "bxc6": "Take towards the centre. You get a half-open b-file and a strong pawn on c6.",
   "Nf6": "Hit e4 and develop.",
   "O-O": "Castle. The pawn on c6 guards d5."
  },
  "quiz": {
   "before": "bxc6",
   "q": "White traded on c6. How do you take back?",
   "mark": [
    "c6",
    "b7"
   ],
   "options": [
    {
     "san": "bxc6",
     "t": "...bxc6",
     "why": "Right. The b-pawn takes towards the centre, and your d-pawn stays home to guard your queen and king."
    },
    {
     "san": "dxc6",
     "t": "...dxc6",
     "why": "This lets him trade queens. After 7.Qxd8+ Kxd8 8.Bc4 Ke8 9.a4 you have lost the right to castle and White is better."
    },
    {
     "san": "Bxc3+",
     "t": "...Bxc3+",
     "why": "You give up your best bishop. After 7.bxc3 bxc6 8.Qd4 Nf6 9.e5 Nd5 10.Bd3 White has a big centre and the better game."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You play ...d6 and ...Qc7, then ...Rb8 on the half-open b-file: the pawn on b2 is a target. Your centre is solid and your bishop on g7 is strong.",
   "q": "What do you get for the doubled c-pawns?",
   "options": [
    "A passed pawn",
    "A half-open b-file and a strong centre",
    "Nothing at all"
   ],
   "answer": 1
  },
  "group": "Main line: other fifth and sixth moves"
 },
 {
  "id": "ad-6nxc6-bg5",
  "name": "Sixth move: 6.Nxc6 bxc6 7.Be3 Nf6 8.Bc4 e6 9.Bg5 h6",
  "requires": [
   "ad-6nxc6"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Nxc6 bxc6 Be3 Nf6 Bc4 e6 Bg5 h6 Be3 d5 Bb3 O-O O-O Qc7",
  "from": 12,
  "why": {
   "Nf6": "Hit e4 and develop.",
   "e6": "Block the bishop on c4 and keep your centre solid.",
   "h6": "Make the bishop decide before you play ...d5. Your knight on f6 is pinned to your queen, and White's e5 would win it.",
   "d5": "Now the break is safe: the bishop has left g5, so the pin is gone.",
   "O-O": "Castle. Your king is safe and your bishop on g7 watches the long diagonal.",
   "Qc7": "Bring the queen to the c7-h2 diagonal. Your pawns on c6 and d5 hold the centre."
  },
  "quiz": {
   "before": "h6",
   "q": "White played 9.Bg5, and the bishop pins your knight on f6 to your queen. Which move is safe?",
   "mark": [
    "g5",
    "d8"
   ],
   "options": [
    {
     "san": "d5",
     "t": "...d5",
     "why": "This loses a piece. After 10.e5 h6 11.exf6 Bf8 12.Be3 dxc4 13.Qf3 the knight is gone and White is a piece up."
    },
    {
     "san": "O-O",
     "t": "...O-O",
     "why": "This loses a piece too. After 10.e5 Rb8 11.Bb3 Bb7 12.exf6 Bxf6 13.Bxf6 Qxf6 White has won a knight for a pawn."
    },
    {
     "san": "h6",
     "t": "...h6",
     "why": "Right. The pawn asks the bishop to decide. After 10.Be3 d5 11.Bb3 O-O you are fine, and after 10.Bh4 g5 11.Bg3 the pin is over."
    }
   ],
   "answer": 2
  },
  "plan": {
   "text": "Play ...h6 first, then ...d5, ...O-O and ...Qc7. Before you push ...d5 or move the knight, look for e4-e5: while the bishop on g5 pins the knight on f6 to your queen, the knight cannot move and White wins it. If White plays 10.Bh4, answer 10...g5 11.Bg3 and then ...d5. The other safe move is 9...Qa5, but ...h6 is simpler.",
   "q": "Say a bishop on g5 pins your knight on f6 to your queen. What do you check before you play ...d5?",
   "options": [
    "That White cannot play e5",
    "That your bishop is on g7",
    "That you can castle"
   ],
   "answer": 0
  },
  "trap": {
   "start": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Nxc6 bxc6 Be3 Nf6 Bc4 e6 Bg5",
   "moves": "d5 e5 h6 exf6 Bf8 Be3 dxc4 Qf3",
   "text": "After 6.Nxc6 bxc6 7.Be3 Nf6 8.Bc4 e6 9.Bg5, do not play 9...d5? yet. The bishop on g5 pins the knight on f6 to the queen, so 10.e5! wins a piece: the knight cannot move, and 11.exf6 takes it. The move is 9...h6! (10.Be3 d5 is then safe). Remember: when a bishop on g5 pins your knight on f6, check e4-e5 before ...d5."
  },
  "group": "Main line: other fifth and sixth moves"
 },
 {
  "id": "ad-6nb3",
  "name": "Sixth move: 6.Nb3 d6 7.f4",
  "requires": [
   "ad-trunk"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Nb3 d6 f4 Nf6 Bd3 O-O",
  "from": 8,
  "why": {
   "Bg7": "Your bishop belongs on the long diagonal.",
   "d6": "Safe. It guards e5, so White's f4 plan has little bite.",
   "Nf6": "Hit e4 as soon as you can, and get ready to castle.",
   "O-O": "King safe. Next ...b5 or ...a5 gains space on the queenside."
  },
  "quiz": {
   "before": "Nf6",
   "q": "White played 7.f4 and wants to push e5. How do you meet it?",
   "mark": [
    "f6",
    "e5"
   ],
   "options": [
    {
     "san": "e5",
     "t": "...e5",
     "why": "This weakens d5. After 8.Nb5 Nd4 9.N5xd4 exd4 10.Bd3 you have a weak pawn on d4 and White is better."
    },
    {
     "san": "Nf6",
     "t": "...Nf6",
     "why": "Right. The knight hits e4, and if White pushes e5 you take with ...dxe5 and win a pawn."
    },
    {
     "san": "e6",
     "t": "...e6",
     "why": "This is too slow. After 8.Nb5 d5 9.e5 Bf8 10.Be3 a6 11.N5d4 Nxd4 12.Nxd4 White has a big centre and more space."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "You castle and play ...b5 and ...a5. White has a big centre but your pieces are on good squares, and the knight on b3 is out of play.",
   "q": "What did White's 6.Nb3 give up?",
   "options": [
    "The right to castle",
    "The knight leaves the centre",
    "A pawn"
   ],
   "answer": 1
  },
  "trap": {
   "start": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Nb3 d6 f4 Nf6",
   "moves": "e5 dxe5 Qxd8+ Nxd8 fxe5 Ng4 h3 Nxe5",
   "text": "If White pushes 8.e5?, take: ...dxe5 and after the queens come off, ...Ng4 hits the e5 pawn and you win it."
  },
  "group": "Main line: other fifth and sixth moves"
 },
 {
  "id": "ad-c3",
  "name": "3.c3 d5 4.exd5 Qxd5 5.d4 Nf6",
  "requires": [
   "ad-nf3"
  ],
  "moves": "e4 c5 Nf3 Nc6 c3 d5 exd5 Qxd5 d4 Nf6 Be2 cxd4 cxd4 e6",
  "from": 4,
  "why": {
   "d5": "Hit the centre. With a pawn on c3, White has no knight move to c3 to chase your queen after exd5 Qxd5.",
   "Qxd5": "Take with the queen. It is safe in the middle and you have no pawn problems.",
   "Nf6": "Develop and get ready to castle.",
   "cxd4": "Open the position and take a central pawn.",
   "e6": "Open the way for your bishop on f8 and finish your development."
  },
  "quiz": {
   "before": "d5",
   "q": "White played 3.c3 to build a centre with d4. How do you stop him?",
   "mark": [
    "d5",
    "d4"
   ],
   "options": [
    {
     "san": "g6",
     "t": "...g6",
     "why": "This is too slow. After 4.d4 d5 5.exd5 Qxd5 6.Be3 Nf6 7.dxc5 White is a little better."
    },
    {
     "san": "d5",
     "t": "...d5",
     "why": "Right. You hit the centre first. If he takes, your queen takes back and White's centre plan is over."
    },
    {
     "san": "Qb6",
     "t": "...Qb6",
     "why": "The queen comes out too early. After 4.d4 cxd4 5.cxd4 e6 6.Nc3 d5 7.exd5 White has a big lead in development."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "You have easy development: ...Bd6 or ...Be7, and you can castle quickly. White's pawn on d4 can be a target.",
   "q": "What is White's weakness after cxd4 cxd4?",
   "options": [
    "The isolated pawn on d4",
    "His king",
    "His a2 pawn"
   ],
   "answer": 0
  },
  "group": "Other third moves: Rossolimo, 3.c3, 3.Nc3, 3.Bc4"
 },
 {
  "id": "ad-f4",
  "name": "Grand Prix: 2.f4 Nc6 3.Nf3 g6 4.Bc4 Bg7",
  "requires": [
   "ad-start"
  ],
  "moves": "e4 c5 f4 Nc6 Nf3 g6 Bc4 Bg7 d3 e6 O-O Nge7 c3 O-O a4 d5 Ba2 d4",
  "from": 2,
  "why": {
   "Nc6": "Develop and watch d4. This is your set-up against every second move you do not know.",
   "g6": "The Dragon move again. White's f4 pawn has left his king a little bare, and your bishop will use the long diagonal.",
   "Bg7": "Same plan as always.",
   "e6": "Take f7 away from the bishop on c4, and get ready for ...d5.",
   "Nge7": "Develop without blocking the bishop on g7. The knight can go to f5 later.",
   "O-O": "Castle. White has no quick attack on your king, so the short side is safe.",
   "d5": "The central break. Hit the pawn on e4 and the bishop at once, while his pieces are not ready.",
   "d4": "Gain space and hit c3. His bishop on a2 is shut out by your pawn on e6."
  },
  "quiz": {
   "before": "Nc6",
   "q": "White played 2.f4, the Grand Prix Attack. You want one set-up that works against all his plans. What is your second move?",
   "mark": [
    "f4",
    "e4"
   ],
   "options": [
    {
     "san": "f5",
     "t": "...f5",
     "why": "This loses a pawn. After 3.exf5 Nf6 4.g4 g6 5.d3 d6 6.Bg2 White is a pawn up and his centre is safe."
    },
    {
     "san": "Nc6",
     "t": "...Nc6",
     "why": "Right. The knight watches d4 and e5, and you can follow with ...g6 and ...Bg7 whatever White does."
    },
    {
     "san": "Qb6",
     "t": "...Qb6",
     "why": "The queen comes out too early. After 3.Bc4 e6 4.Nf3 Nf6 5.Qe2 a6 6.Bb3 White has all his pieces out and your queen has done nothing."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "Your plan against the Grand Prix is the same every time. Play ...Nc6, ...g6 and ...Bg7, then ...e6 and ...Nge7, castle short and break with ...d5: White's f4 pawn has weakened his own king, so the central break works well. Do not castle long into a pawn storm, and answer an early h4-h5 with ...d5 at once. Do not be afraid of Bb5: take back on c6 with the b-pawn and keep your two bishops. If he plays e5 after ...d4, play ...a6. (2...d5 is also good, but 2...Nc6 keeps your Dragon set-up.)",
   "q": "What is your central break against the Grand Prix?",
   "options": [
    "...d5",
    "...f5",
    "...b5"
   ],
   "answer": 0
  },
  "group": "Grand Prix Attack: 2.f4 Nc6 3.Nf3 g6"
 },
 {
  "id": "ad-f4-c3",
  "name": "Grand Prix: 4.c3 Bg7 5.d4 d5",
  "requires": [
   "ad-f4"
  ],
  "moves": "e4 c5 f4 Nc6 Nf3 g6 c3 Bg7 d4 d5 e5 cxd4 cxd4 Nh6 Be2 Bg4 Be3 Nf5",
  "from": 6,
  "why": {
   "Bg7": "Same plan as always.",
   "d5": "Hit the centre at once. His pawns on e4 and d4 are not ready, and f4 has left e5 weak.",
   "cxd4": "Open the c-file and take away his pawn on d4.",
   "Nh6": "Your bishop on g7 is blocked by e5, so the knight goes round to f5 to hit d4.",
   "Bg4": "Attack the knight on f3 and add pressure to d4.",
   "Nf5": "A great square: the knight hits d4 and e3, and White cannot easily chase it."
  },
  "quiz": {
   "before": "d5",
   "q": "White played 4.c3 and then 5.d4, building a big centre. How do you hit it?",
   "mark": [
    "d4",
    "e4"
   ],
   "options": [
    {
     "san": "d6",
     "t": "...d6",
     "why": "This is too slow. After 6.d5 Na5 7.Bd3 Rb8 8.O-O b5 9.Qe1 Nf6 White has space and your knight is on the edge."
    },
    {
     "san": "a6",
     "t": "...a6",
     "why": "This is too slow. After 6.d5 Na5 7.Bd3 Nf6 8.O-O d6 9.Qe1 White has space and your knight is on the edge."
    },
    {
     "san": "d5",
     "t": "...d5",
     "why": "Right. You hit the centre before it is ready. If he takes, you take back with the queen, and if he pushes e5 you hit d4."
    }
   ],
   "answer": 2
  },
  "plan": {
   "text": "After 4.c3 do not wait. When White builds the centre with d4, hit it with ...d5. If he pushes e5, take on d4 and bring the knight round: ...Nh6-f5, and ...Bg4 as well, because your bishop on g7 is shut in. If he takes 6.exd5, take back with the queen: ...Qxd5. If he plays 5.h4 instead of 5.d4, go to the next piece.",
   "q": "How do you meet 5.d4 after 4.c3?",
   "options": [
    "With ...d5",
    "With ...d6",
    "With ...O-O"
   ],
   "answer": 0
  },
  "group": "Grand Prix Attack: 2.f4 Nc6 3.Nf3 g6"
 },
 {
  "id": "ad-f4-h4",
  "name": "Grand Prix: 4.c3 Bg7 5.h4 d5, the h-pawn rush",
  "requires": [
   "ad-f4-c3"
  ],
  "moves": "e4 c5 f4 Nc6 Nf3 g6 c3 Bg7 h4 d5 exd5 Qxd5 h5 Bg4 Qb3 Qxb3 axb3 Bxh5",
  "from": 8,
  "why": {
   "d5": "Answer a flank rush with a blow in the centre. His king is still in the middle, and ...d5 hits e4 at once.",
   "Qxd5": "Take back with the queen. It is well placed here.",
   "Bg4": "Pin the knight on f3 and take aim at h5. If he takes on g6, you take back and trade rooks.",
   "Qxb3": "Trade queens. His attack loses its sting.",
   "Bxh5": "Take the pawn. You are a pawn up with the better game."
  },
  "quiz": {
   "before": "d5",
   "q": "White played 5.h4 and wants h5. What do you play?",
   "mark": [
    "h4",
    "d5"
   ],
   "options": [
    {
     "san": "d6",
     "t": "...d6",
     "why": "Playable but slow: after 6.d4 cxd4 7.cxd4 Nf6 8.Nc3 O-O 9.Be3 his centre holds and his h-pawn is ready. The break ...d5 is much stronger."
    },
    {
     "san": "a6",
     "t": "...a6",
     "why": "This is too slow. After 6.h5 d5 7.d3 Nf6 8.h6 Bf8 9.Nbd2 your bishop is shut in on f8."
    },
    {
     "san": "d5",
     "t": "...d5",
     "why": "Right. The centre blow is the answer to a flank rush. Whatever he takes, you stand better."
    }
   ],
   "answer": 2
  },
  "plan": {
   "text": "Do not let the h-pawn frighten you. Answer a flank rush with a blow in the centre: 5...d5. If he takes, take back with the queen and play ...Bg4; if he pushes e5, play ...Nh6 and ...Nf5; if he plays 6.h5, take on e4: ...dxe4. Keep your king where it is safe: do not castle long into his pawn storm.",
   "q": "How do you meet an early h4-h5?",
   "options": [
    "With a blow in the centre: ...d5",
    "By castling long",
    "By moving the king to f8"
   ],
   "answer": 0
  },
  "trap": {
   "start": "e4 c5 f4 Nc6 Nf3 g6 c3 Bg7 h4 d6 h5 Nf6 hxg6 fxg6 Bc4 Nxe4 d3 Ng3 Rh2 Bg4 Kf2 Nf5 Qb3 d5 Bxd5 Qd7 Ng5",
   "moves": "O-O-O Be6 Ncd4 cxd4 Nxd4 Bxd7+ Rxd7",
   "text": "Against 5.h4, 5...d5! is much stronger than 5...d6 (Stockfish: about +1.7 for Black against +0.5). If you do play 5...d6, there is a trap later: after 14.Ng5, castling long with 14...O-O-O?? loses the queen to 15.Be6!. The move is 14...Na5!, which hits the queen on b3 and keeps the game roughly level. Rule: when his bishop and knight both point at e6 and f7, check his forcing moves before you castle."
  },
  "group": "Grand Prix Attack: 2.f4 Nc6 3.Nf3 g6"
 },
 {
  "id": "ad-f4-bb5",
  "name": "Grand Prix: 4.Bb5 Bg7 5.Bxc6 bxc6",
  "requires": [
   "ad-f4"
  ],
  "moves": "e4 c5 f4 Nc6 Nf3 g6 Bb5 Bg7 Bxc6 bxc6 d3 Nf6 Nc3 d6 O-O O-O",
  "from": 6,
  "why": {
   "Bg7": "Same plan. Bxc6 is not a problem: if he takes, you take back and keep the two bishops.",
   "bxc6": "Take back towards the centre. The pawns on c5 and c6 hold d4 and d5, and the b-file is half-open for your rook.",
   "Nf6": "Develop and hit e4.",
   "d6": "Support e5 and open the way for your bishop on c8.",
   "O-O": "Castle. Your king is safe, and you can start ...Rb8 and ...c4 later."
  },
  "quiz": {
   "before": "Bg7",
   "q": "White played 4.Bb5, attacking your knight. What do you do?",
   "mark": [
    "b5",
    "c6"
   ],
   "options": [
    {
     "san": "e5",
     "t": "...e5",
     "why": "This loses a pawn. After 5.fxe5 Bg7 6.Bxc6 dxc6 7.O-O h6 8.d3 White is a pawn up."
    },
    {
     "san": "f5",
     "t": "...f5",
     "why": "This weakens your king. After 5.Bxc6 dxc6 6.e5 Be6 7.d3 c4 8.Nc3 White has space and an easy game."
    },
    {
     "san": "Bg7",
     "t": "...Bg7",
     "why": "Right. If he takes on c6 you take back with the pawn and you have the two bishops. You do not need to fear Bxc6."
    }
   ],
   "answer": 2
  },
  "plan": {
   "text": "Do not mind the doubled pawns. You get the two bishops and a half-open b-file, and the pawns on c5 and c6 hold d4 and d5. Play ...Nf6, ...d6 and castle, then ...Rb8 and ...c4 or ...a5. White is a little better in the books, but his position has no target.",
   "q": "What do you get for the doubled pawns after Bxc6 bxc6?",
   "options": [
    "The two bishops and the open b-file",
    "A quick attack on his king",
    "Nothing"
   ],
   "answer": 0
  },
  "group": "Grand Prix Attack: 2.f4 Nc6 3.Nf3 g6"
 },
 {
  "id": "ad-f4-d4",
  "name": "Grand Prix: 4.d4 cxd4 5.Nxd4 Bg7",
  "requires": [
   "ad-f4"
  ],
  "moves": "e4 c5 f4 Nc6 Nf3 g6 d4 cxd4 Nxd4 Bg7 Nb3 Nf6 Nc3 d6 Be2 O-O",
  "from": 6,
  "why": {
   "cxd4": "Take the pawn. White has given up his centre for nothing.",
   "Bg7": "The Accelerated Dragon set-up, with an extra f4 for White.",
   "Nf6": "Develop and hit e4.",
   "d6": "Support e5 and open the way for your bishop on c8.",
   "O-O": "Castle. Your king is safe, and you can play ...Qb6 or ...e5 later."
  },
  "quiz": {
   "before": "cxd4",
   "q": "White played 4.d4 and offers a trade in the centre. What do you do?",
   "mark": [
    "d4",
    "c5"
   ],
   "options": [
    {
     "san": "d6",
     "t": "...d6",
     "why": "This loses a pawn. After 5.d5 Nd4 6.Nxd4 cxd4 7.Qxd4 Nf6 8.Bb5+ White is a pawn up."
    },
    {
     "san": "cxd4",
     "t": "...cxd4",
     "why": "Right. You take, play ...Bg7 and you are in your own Accelerated Dragon."
    },
    {
     "san": "e6",
     "t": "...e6",
     "why": "This is too passive. After 5.d5 exd5 6.exd5 Nd4 7.Nxd4 cxd4 8.Qxd4 White is a pawn up."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "If he plays 4.d4, take: ...cxd4 and ...Bg7. It is your Accelerated Dragon with a loose f4 pawn. Play ...Nf6, ...d6 and castle. If he takes on c6 with Nxc6, take back with the b-pawn and put your rook on b8.",
   "q": "What do you play against 4.d4?",
   "options": [
    "...cxd4 and ...Bg7",
    "...d6",
    "...e6"
   ],
   "answer": 0
  },
  "group": "Grand Prix Attack: 2.f4 Nc6 3.Nf3 g6"
 },
 {
  "id": "ad-alapin",
  "name": "Alapin: 2.c3 d5 3.exd5 Qxd5 4.d4 Nf6",
  "requires": [
   "ad-start"
  ],
  "moves": "e4 c5 c3 d5 exd5 Qxd5 d4 Nf6 Nf3 Bg4 Be2 e6 O-O Nc6",
  "from": 2,
  "why": {
   "d5": "Hit the centre at once. If White takes, your queen takes back and his centre plan is over.",
   "Qxd5": "Take back with the queen. It is safe here, because White's knight on b1 has no good square to chase it.",
   "Nf6": "Develop and get ready to castle.",
   "Bg4": "Pin the knight on f3 and develop. This is your most active bishop.",
   "e6": "Open the road for the bishop on f8 and keep your pawn on c5 safe.",
   "Nc6": "Add pressure to d4. You will trade on d4 and have an easy game."
  },
  "quiz": {
   "before": "d5",
   "q": "White played 2.c3 to build a big centre with d4. How do you stop it?",
   "mark": [
    "d5",
    "d4"
   ],
   "options": [
    {
     "san": "d5",
     "t": "...d5",
     "why": "Right. You hit the centre first. If he takes, your queen takes back and he has lost his centre plan."
    },
    {
     "san": "Qb6",
     "t": "...Qb6",
     "why": "The queen hits b2, but 3.d4 e6 4.d5 Nf6 5.Na3 d6 6.Ne2 and White has more space while your queen has done nothing."
    },
    {
     "san": "g6",
     "t": "...g6",
     "why": "This is the usual Dragon move, but here it lets White build the centre for free after 3.d4. Hit the centre first: 2...d5."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "After 2.c3 play 2...d5, not 2...g6: you hit the centre before it exists. Take back on d5 with the queen, play ...Nf6, ...Bg4 and ...e6, trade on d4 and castle short. After 3.exd5 Qxd5 4.d4 Nf6 the game is level. If he plays 3.e5, play ...Nc6 and ...Bf5. If he plays 4.Nf3 or 6.dxc5, see the next pieces.",
   "q": "What is the point of 2...d5?",
   "options": [
    "Attack the king",
    "Hit the centre before White builds it",
    "Win the e4 pawn"
   ],
   "answer": 1
  },
  "trap": {
   "start": "e4 c5 c3 g6 d4",
   "moves": "c4 Bxc4 Bg7 Nf3 e6 O-O Nf6 e5 Ne4 Re1",
   "text": "After 2.c3 g6 3.d4, the push 3...c4? loses the pawn at once to 4.Bxc4, and White has a big centre and a free development (Stockfish: about +3.5). After 2.c3 play 2...d5 at once. If you do reach 2...g6 3.d4, play 3...d5 or 3...cxd4, never 3...c4."
  },
  "group": "Alapin: 2.c3 d5"
 },
 {
  "id": "ad-alapin-2",
  "name": "Alapin: 8.Be3 cxd4 9.cxd4 Be7",
  "requires": [
   "ad-alapin"
  ],
  "moves": "e4 c5 c3 d5 exd5 Qxd5 d4 Nf6 Nf3 Bg4 Be2 e6 O-O Nc6 Be3 cxd4 cxd4 Be7 Nc3 Qd6 h3 Bh5 Qb3 O-O",
  "from": 15,
  "why": {
   "cxd4": "Open the c-file and take the pawn. White has an isolated d-pawn.",
   "Be7": "Get ready to castle. Do not take on f3 yet.",
   "Qd6": "Step off the knight's attack and hit d4. The queen is well placed here.",
   "Bh5": "Keep the pressure on the knight on f3. Do not trade yet.",
   "O-O": "Castle. Your king is safe, and White has an isolated pawn to worry about."
  },
  "quiz": {
   "before": "Be7",
   "q": "White took back on d4 with the pawn. How do you continue?",
   "mark": [
    "e7",
    "d4"
   ],
   "options": [
    {
     "san": "Be7",
     "t": "...Be7",
     "why": "Right. You get ready to castle and keep the pressure on the knight."
    },
    {
     "san": "Bxf3",
     "t": "...Bxf3",
     "why": "This is too early. After 10.Bxf3 Qd7 11.Nc3 Rd8 12.Qe2 Be7 13.Rad1 White has the bishop pair and a big centre."
    },
    {
     "san": "Nxd4",
     "t": "...Nxd4",
     "why": "This loses a piece. After 10.Bxd4 Qd7 11.Nc3 Bxf3 12.Bxf3 Rc8 13.Be5 you are far behind."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "White has an isolated pawn on d4. Put your rooks on c8 and d8, and play ...Rac8 and ...Rfd8, and trade pieces with ...Nd5. The position is equal and you have a clear target.",
   "q": "What is the target in this line?",
   "options": [
    "The pawn on d4",
    "The pawn on a2",
    "The king on g1"
   ],
   "answer": 0
  },
  "group": "Alapin: 2.c3 d5",
  "trap": {
   "start": "e4 c5 c3 d5 exd5 Qxd5 d4 Nf6 Nf3 Bg4 Be2 e6 O-O Nc6 Be3",
   "moves": "Nxd4 cxd4 cxd4 Qa4+ Nd7 Bxd4",
   "text": "8...Nxd4? 9.cxd4 cxd4 10.Qa4+ is check, and after 10...Nd7 your knight is pinned to your king. After 11.Bxd4 your pieces cannot all be saved and you lose a piece or more."
  }
 },
 {
  "id": "ad-alapin-e5",
  "name": "Alapin: 2.c3 d5 3.e5 Nc6 4.d4 Bf5",
  "requires": [
   "ad-alapin"
  ],
  "moves": "e4 c5 c3 d5 e5 Nc6 d4 Bf5 Nf3 e6 Be2 Nge7 O-O cxd4 cxd4 Be4",
  "from": 5,
  "why": {
   "Nc6": "Develop and hit d4. White's e5 pawn is now a target.",
   "Bf5": "The bishop gets outside the pawn chain before ...e6 shuts it in.",
   "e6": "Solid. It supports the pawn on d5 and prepares ...Nge7.",
   "Nge7": "The knight goes to f5 or g6 and does not block the bishop.",
   "cxd4": "Take the pawn. After cxd4 the c-file is yours.",
   "Be4": "A fine square for the bishop. It hits the knight on f3 and ties White down."
  },
  "quiz": {
   "before": "Bf5",
   "q": "White played 3.e5. The pawn chain is closed. Your c8 bishop is still at home. What do you play?",
   "mark": [
    "f5",
    "g4"
   ],
   "options": [
    {
     "san": "Bf5",
     "t": "...Bf5",
     "why": "Right. You free the bishop before ...e6. White has no good way to attack it."
    },
    {
     "san": "Bg4",
     "t": "...Bg4",
     "why": "This loses a piece for nothing. After 5.Qxg4 cxd4 6.cxd4 Qb6 7.Bd3 Black has no compensation."
    },
    {
     "san": "Qb6",
     "t": "...Qb6",
     "why": "This loses a pawn. After 5.dxc5 Qxc5 6.b4 Qb6 7.Qxd5 you are a pawn down."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You get an easy game and the same pawn structure as in the French Defence. Play ...Nge7, ...Nf5 and ...cxd4. White's e5 pawn is a target. Do not rush with ...f6.",
   "q": "Why do you put the bishop outside the chain first?",
   "options": [
    "It would be locked in by ...e6",
    "To hit the king",
    "To trade queens"
   ],
   "answer": 0
  },
  "group": "Alapin: 2.c3 d5"
 },
 {
  "id": "ad-alapin-nf3",
  "name": "Alapin: 4.Nf3 Nf6 5.d4 Bg4",
  "requires": [
   "ad-alapin"
  ],
  "moves": "e4 c5 c3 d5 exd5 Qxd5 Nf3 Nf6 d4 Bg4 Be2 e6 O-O Nc6 h3 Bh5 Be3 cxd4 cxd4 Be7",
  "from": 6,
  "why": {
   "Nf6": "Develop and hit e4, as in the main line. Your queen is safe.",
   "Bg4": "Pin the knight on f3. This is your most active bishop.",
   "e6": "Open the way for the bishop on f8 and protect d5.",
   "Nc6": "Add pressure to d4.",
   "Bh5": "Keep the pressure. Do not trade on f3 yet.",
   "cxd4": "Open the c-file and take the pawn. White has an isolated d-pawn.",
   "Be7": "Get ready to castle. Do not take on f3 yet."
  },
  "quiz": {
   "before": "Nf6",
   "q": "White played 4.Nf3 instead of 4.d4. What do you play?",
   "mark": [
    "f3",
    "d5"
   ],
   "options": [
    {
     "san": "Qd6",
     "t": "...Qd6",
     "why": "The queen is exposed here. After 5.Na3 e6 6.g3 Nf6 7.d4 Nc6 8.Bg2 White develops with gain of time."
    },
    {
     "san": "Qf5",
     "t": "...Qf5",
     "why": "The queen runs into tempo moves. After 5.Na3 a6 6.Nc4 Nc6 7.d4 cxd4 8.Bd3 White is far ahead in development."
    },
    {
     "san": "Nf6",
     "t": "...Nf6",
     "why": "Right. The knight develops and hits e4, and after 5.d4 Bg4 you are in the main line."
    }
   ],
   "answer": 2
  },
  "plan": {
   "text": "Same game, different move order. Develop with ...Nf6 and ...Bg4, then ...e6 and ...Nc6. If he plays h3, retreat the bishop to h5 and keep the pressure on the knight. After the trade on d4, White has an isolated pawn: put your pieces on c8 and d8 and keep the pressure on the knight.",
   "q": "What do you do with the bishop after h3?",
   "options": [
    "Retreat it to h5 and keep the pressure on the knight",
    "Take on f3 at once",
    "Retreat it to c8"
   ],
   "answer": 0
  },
  "group": "Alapin: 2.c3 d5"
 },
 {
  "id": "ad-alapin-dxc5",
  "name": "Alapin: 6.dxc5 Qxc5",
  "requires": [
   "ad-alapin"
  ],
  "moves": "e4 c5 c3 d5 exd5 Qxd5 d4 Nf6 Nf3 Bg4 dxc5 Qxc5 Be2 e6 O-O Be7",
  "from": 10,
  "why": {
   "Qxc5": "Take the pawn back with the queen. It is safe on c5, and it hits c3.",
   "e6": "Open the way for the bishop on f8 and guard d5.",
   "Be7": "Get ready to castle."
  },
  "quiz": {
   "before": "Qxc5",
   "q": "White took on c5. How do you win the pawn back?",
   "mark": [
    "c5",
    "d5"
   ],
   "options": [
    {
     "san": "Nbd7",
     "t": "...Nbd7",
     "why": "This does not win the pawn back. After 7.Qxd5 Nxd5 8.Bc4 e6 9.b4 a5 10.O-O White keeps his extra pawn."
    },
    {
     "san": "e6",
     "t": "...e6",
     "why": "This loses time and the pawn. After 7.Bb5+ Nc6 8.Qxd5 exd5 9.b4 Bxf3 10.gxf3 White is a pawn up with a safe king."
    },
    {
     "san": "Qxc5",
     "t": "...Qxc5",
     "why": "Right. You win the pawn back at once and your pieces are active."
    }
   ],
   "answer": 2
  },
  "plan": {
   "text": "After dxc5 take back with the queen. Then play ...e6 and ...Be7 and castle. If he checks with Qa4+, block with ...Nbd7. Your pieces are active and the position is level.",
   "q": "How do you answer dxc5?",
   "options": [
    "Take back with ...Qxc5",
    "Play ...e5",
    "Play ...Nc6"
   ],
   "answer": 0
  },
  "group": "Alapin: 2.c3 d5"
 },
 {
  "id": "ad-closed",
  "name": "Closed Sicilian: 2.Nc3 Nc6 3.g3 g6",
  "requires": [
   "ad-start"
  ],
  "moves": "e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 d3 d6 f4 e6 Nf3 Nge7",
  "from": 2,
  "why": {
   "Nc6": "Develop and watch d4.",
   "g6": "The Dragon set-up again. Your bishop will go to g7 and meet White's bishop from g2.",
   "Bg7": "Same plan as always.",
   "d6": "Take away e5 from White's pieces.",
   "e6": "Take d5 away from White's knight and make room for the other knight.",
   "Nge7": "Develop without blocking the bishop on g7. Next you castle."
  },
  "quiz": {
   "before": "g6",
   "q": "White played 3.g3 and will put a bishop on g2. What setup do you choose?",
   "mark": [
    "g6",
    "g7"
   ],
   "options": [
    {
     "san": "d5",
     "t": "...d5",
     "why": "This loses a pawn. After 4.Nxd5 Nf6 5.Bg2 Nxd5 6.exd5 Nb4 7.Nf3 White has won a pawn and has a good game."
    },
    {
     "san": "Qb6",
     "t": "...Qb6",
     "why": "The queen comes out too early. After 4.Bg2 e6 5.f4 d6 6.Nf3 Nf6 7.d3 White is a little better and your queen did nothing."
    },
    {
     "san": "g6",
     "t": "...g6",
     "why": "Right. Your bishop meets his on the long diagonal, and the position stays level."
    }
   ],
   "answer": 2
  },
  "plan": {
   "text": "The plan against the Closed Sicilian is the Dragon set-up with ...e6 and ...Nge7: castle, then push the queenside pawns with ...Rb8 and ...b5. White's king is on the kingside, so your pawn storm is faster than his. Do not hurry ...f5 or ...d5: played too early they lose a pawn to Bxc5 or exf5. If White plays 3.f4 instead of 3.g3, see the Grand Prix piece below.",
   "q": "Against the Closed Sicilian, which move makes it hard for White's knight to use d5?",
   "options": [
    "...e6",
    "...h6",
    "...a6"
   ],
   "answer": 0
  },
  "group": "Closed Sicilian: 2.Nc3 Nc6 3.g3 or 3.f4"
 },
 {
  "id": "ad-gp",
  "name": "Grand Prix: 2.Nc3 Nc6 3.f4 g6 4.Nf3 Bg7",
  "requires": [
   "ad-start"
  ],
  "moves": "e4 c5 Nc3 Nc6 f4 g6 Nf3 Bg7 Bc4 e6 f5 Nge7",
  "from": 2,
  "why": {
   "Nc6": "Develop and watch d4.",
   "g6": "Same setup. White's f4 pawn is not a danger to your bishop.",
   "Bg7": "Same plan.",
   "e6": "Stop the bishop on c4 from hitting f7, and keep White's pieces out of d5.",
   "Nge7": "Develop and cover g6 and f5."
  },
  "quiz": {
   "before": "g6",
   "q": "White played 3.f4, the Grand Prix Attack. What setup do you choose?",
   "mark": [
    "f4",
    "g7"
   ],
   "options": [
    {
     "san": "e5",
     "t": "...e5",
     "why": "This opens the centre while White is ahead in development. After 4.fxe5 Nge7 5.Nf3 Ng6 6.Bc4 Ncxe5 7.Nxe5 he keeps the better game."
    },
    {
     "san": "g6",
     "t": "...g6",
     "why": "Right. White's f4 pawn has left his king weak, and your bishop will hit the long diagonal and e5."
    },
    {
     "san": "d5",
     "t": "...d5",
     "why": "This loses a pawn. After 4.Nxd5 Nf6 5.Nc3 e5 6.fxe5 Ng4 7.Nf3 White is a pawn up and better."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "If White takes 7.fxe6, take back with the f-pawn: ...fxe6. Then castle and play ...d5. If he plays 6.d3, play ...Nge7 and ...d5.",
   "q": "What does ...e6 do?",
   "options": [
    "Wins a pawn",
    "Takes away f7 from the bishop and d5 from the knight",
    "Attacks the queen"
   ],
   "answer": 1
  },
  "group": "Closed Sicilian: 2.Nc3 Nc6 3.g3 or 3.f4"
 },
 {
  "id": "ad-closed-oo",
  "name": "Closed Sicilian: 8.O-O O-O 9.Be3 Rb8",
  "requires": [
   "ad-closed"
  ],
  "moves": "e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 d3 d6 f4 e6 Nf3 Nge7 O-O O-O Be3 Rb8 a4 a6 Bf2 b5 axb5 axb5",
  "from": 14,
  "why": {
   "O-O": "Castle. Your king is safe, and White has no quick way to open the g-file.",
   "Rb8": "The rook goes behind the b-pawn. You will push ...b5 to open the queenside, where his king is not.",
   "a6": "Get ready for ...b5 and keep his knight away from b5.",
   "b5": "The pawn storm. Your pawns go forward faster than his, and his knight on c3 loses its best squares.",
   "axb5": "Take back with the a-pawn. The a-file is open for your rook, and his pawn on a4 is gone."
  },
  "quiz": {
   "before": "Rb8",
   "q": "You are castled and White played 9.Be3. What is your plan?",
   "mark": [
    "b8",
    "b5"
   ],
   "options": [
    {
     "san": "f5",
     "t": "...f5",
     "why": "This is too early. After 10.Bf2 Nd4 11.Nxd4 cxd4 12.Nb5 Qb6 13.a4 White has the better game and a strong knight on b5."
    },
    {
     "san": "Rb8",
     "t": "...Rb8",
     "why": "Right. The rook supports ...b5, and your queenside pawns can go forward while he plays on the other wing."
    },
    {
     "san": "d5",
     "t": "...d5",
     "why": "This loses a pawn. After 10.Bxc5 b6 11.Bxe7 Nxe7 12.e5 d4 13.Ne4 White is a pawn up and better."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "Play ...Rb8, ...a6 and ...b5. White has his pieces on the kingside, so your pawn storm on the other wing is faster. Keep ...f5 and ...d5 for later: played now they run into Bxc5.",
   "q": "What is your plan on the queenside?",
   "options": [
    "...Rb8 and ...b5",
    "...f5 at once",
    "...Qa5 and ...Qa3"
   ],
   "answer": 0
  },
  "group": "Closed Sicilian: 2.Nc3 Nc6 3.g3 or 3.f4"
 },
 {
  "id": "ad-closed-nge2",
  "name": "Closed Sicilian: 6.Nge2 e6 7.O-O Nge7",
  "requires": [
   "ad-closed"
  ],
  "moves": "e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 d3 d6 Nge2 e6 O-O Nge7 Be3 O-O Qd2 Rb8 Bh6 Bxh6 Qxh6 b5",
  "from": 10,
  "why": {
   "e6": "Take d5 away from his knights and make room for the other knight.",
   "Nge7": "Develop without blocking the bishop on g7.",
   "O-O": "Castle. Your king is safe.",
   "Rb8": "Get ready for ...b5. White is not ready for ...f5 or ...d5 either, so the quiet plan is best.",
   "Bxh6": "Take his bishop, or he takes yours and his queen jumps in.",
   "b5": "The pawn storm. His king is on the same side as his queen, so your attack comes first."
  },
  "quiz": {
   "before": "Rb8",
   "q": "White played 9.Qd2, aiming for Bh6. What do you play?",
   "mark": [
    "b8",
    "b5"
   ],
   "options": [
    {
     "san": "f5",
     "t": "...f5",
     "why": "This is too early. After 10.d4 cxd4 11.Nxd4 fxe4 12.Nxe4 d5 13.Ng5 White has the better game."
    },
    {
     "san": "d5",
     "t": "...d5",
     "why": "This loses a pawn. After 10.Bxc5 d4 11.Nb5 b6 12.Bxe7 Qxe7 13.e5 White is a pawn up."
    },
    {
     "san": "Rb8",
     "t": "...Rb8",
     "why": "Right. The rook gets ready for ...b5 and White has nothing quick."
    }
   ],
   "answer": 2
  },
  "plan": {
   "text": "When White plays Nge2 and no f4, keep the same plan: ...e6, ...Nge7, castle, ...Rb8 and ...b5. Do not hurry ...f5: it needs more pieces behind it. If he plays Bh6, take it with ...Bxh6.",
   "q": "What do you do against Bh6?",
   "options": [
    "Take it: ...Bxh6",
    "Move the bishop to h8",
    "Play ...f6"
   ],
   "answer": 0
  },
  "group": "Closed Sicilian: 2.Nc3 Nc6 3.g3 or 3.f4"
 },
 {
  "id": "ad-d3",
  "name": "King's Indian Attack: 2.d3 Nc6 3.Nf3 g6 4.g3 Bg7",
  "requires": [
   "ad-start"
  ],
  "moves": "e4 c5 d3 Nc6 Nf3 g6 g3 Bg7 Bg2 d6 O-O e5 c4 Nge7 Nc3 O-O Rb1 Bg4 h3 Be6",
  "from": 2,
  "why": {
   "Nc6": "Develop and watch d4, as against everything.",
   "g6": "The Dragon move again.",
   "Bg7": "Same plan as always. White has built a Dragon of his own, so you meet his bishop with yours.",
   "d6": "Take e5 and get ready to take the centre.",
   "e5": "Take the centre. White has not played d4, so the pawn on e5 is safe and gives you space.",
   "Nge7": "Develop without blocking your bishop on g7.",
   "O-O": "Castle. Your king is safe.",
   "Bg4": "Pin the knight on f3 and ask White what he wants.",
   "Be6": "Hit the pawn on c4 and keep your bishop out of the way."
  },
  "quiz": {
   "before": "Nc6",
   "q": "White played 2.d3 and plans g3, Bg2 and Nf3. What is your second move?",
   "mark": [
    "d3",
    "c6"
   ],
   "options": [
    {
     "san": "d5",
     "t": "...d5",
     "why": "This is too early. After 3.exd5 Qxd5 4.Nc3 Qd8 5.g3 Nf6 6.Bg2 White is ahead in development."
    },
    {
     "san": "Nc6",
     "t": "...Nc6",
     "why": "Right. The knight watches d4 and e5, and you are ready for ...g6, ...Bg7 and ...e5."
    },
    {
     "san": "b6",
     "t": "...b6",
     "why": "This is too slow. After 3.Nf3 Bb7 4.Be2 Nc6 5.O-O Nf6 6.Re1 White has the better development."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "Against the King's Indian Attack (d3, g3, Bg2, Nf3 and castling) you have a free hand. Play ...Nc6, ...g6, ...Bg7 and ...d6, then take the centre with ...e5 and ...Nge7, castle, and play ...Be6 or ...Rb8 with ...b5 on the queenside. Do not play ...d5 early: his pieces are ready for it. If he plays f4 instead, see the next piece.",
   "q": "Which pawn takes the centre against the King's Indian Attack?",
   "options": [
    "...e5",
    "...d5 at once",
    "...f5"
   ],
   "answer": 0
  },
  "group": "King's Indian Attack: 2.d3"
 },
 {
  "id": "ad-d3-f4",
  "name": "King's Indian Attack: 3.g3 g6 4.Bg2 Bg7 5.f4 d6",
  "requires": [
   "ad-d3"
  ],
  "moves": "e4 c5 d3 Nc6 g3 g6 Bg2 Bg7 f4 d6 Nf3 e6 O-O Nge7 c3 O-O",
  "from": 4,
  "why": {
   "g6": "The Dragon move again.",
   "Bg7": "Same plan as always.",
   "d6": "Take e5 and keep your pawns flexible.",
   "e6": "Make room for the knight on e7 and take d5 away from his pieces.",
   "Nge7": "Develop without blocking the bishop on g7.",
   "O-O": "Castle. Your king is safe, and you can start ...b5 on the queenside."
  },
  "quiz": {
   "before": "e6",
   "q": "White developed with 6.Nf3. What is your set-up?",
   "mark": [
    "e6",
    "e7"
   ],
   "options": [
    {
     "san": "Bg4",
     "t": "...Bg4",
     "why": "This gives up your bishop for nothing. After 7.h3 Bxf3 8.Qxf3 e6 9.c3 Nge7 10.O-O White has the two bishops."
    },
    {
     "san": "f5",
     "t": "...f5",
     "why": "This is too early. After 7.O-O Nf6 8.Nbd2 O-O 9.c3 Kh8 10.Qe2 White has the better pawns and more space."
    },
    {
     "san": "e6",
     "t": "...e6",
     "why": "Right. The pawn makes room for the knight on e7, takes d5 away from his pieces and keeps your bishop on g7 open."
    }
   ],
   "answer": 2
  },
  "plan": {
   "text": "If White plays f4, keep the same set-up: ...d6, ...e6, ...Nge7 and castle. Then play ...b5 and ...Rb8 on the queenside, as in the Closed Sicilian. Do not play ...f5: after exf5 he has the better pawns.",
   "q": "What do you do against 5.f4?",
   "options": [
    "Play ...d6 and go on with ...e6 and ...Nge7",
    "Play ...f5",
    "Play ...e5 at once"
   ],
   "answer": 0
  },
  "group": "King's Indian Attack: 2.d3"
 },
 {
  "id": "ad-morra",
  "name": "Smith-Morra: 2.d4 cxd4 3.c3 dxc3",
  "requires": [
   "ad-start"
  ],
  "moves": "e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 d6",
  "from": 2,
  "why": {
   "cxd4": "Take the centre pawn. White has no good way to stop it.",
   "dxc3": "Take the gambit pawn. You are a pawn up and you give it back only when you can.",
   "Nc6": "Develop and watch d4.",
   "d6": "Guard e5 and open the diagonal for your bishop on c8."
  },
  "quiz": {
   "before": "dxc3",
   "q": "White offered a pawn with 3.c3. What is your reply?",
   "mark": [
    "c3",
    "d4"
   ],
   "options": [
    {
     "san": "dxc3",
     "t": "...dxc3",
     "why": "Right. White's gambit is not good enough, so take the pawn and play carefully."
    },
    {
     "san": "d3",
     "t": "...d3",
     "why": "This gives the pawn back at once. 4.Bxd3 and White has a lead in development with nothing paid for it."
    },
    {
     "san": "d6",
     "t": "...d6",
     "why": "This lets White build a big centre. After 4.cxd4 d5 5.exd5 Nf6 6.Bb5+ Nbd7 7.Nc3 g6 8.Nf3 you are behind in development."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Play ...e6, ...Nf6, ...Be7 and castle. Your extra pawn is real, so trade pieces and White's compensation fades.",
   "q": "Why should you take the pawn?",
   "options": [
    "White's gambit is not good enough",
    "Because it is free",
    "Because White must resign"
   ],
   "answer": 0
  },
  "trap": {
   "start": "e4 c5 d4 cxd4 c3 e5 Nf3 Nc6 Bc4 Be7 O-O Nf6 Re1",
   "moves": "h6 cxd4 exd4 Nxd4",
   "text": "Take care after 3.c3 e5 4.Nf3 Nc6 5.Bc4 Be7 6.O-O Nf6 7.Re1: 7...h6? lets White play 8.cxd4 exd4 9.Nxd4, the pawn is back and White has the better game. The move is 7...dxc3! After 8.Nxc3 O-O Black is a pawn up and fine. Best of all, take the pawn at once with 3...dxc3."
  },
  "group": "Smith-Morra Gambit: 2.d4 cxd4 3.c3 dxc3"
 },
 {
  "id": "ad-5nxc6",
  "name": "Fifth move: 5.Nxc6 bxc6",
  "requires": [
   "ad-trunk"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nxc6 bxc6 Bc4 Bg7 O-O d6 Nc3 Nf6",
  "from": 8,
  "why": {
   "bxc6": "Take towards the centre. It also opens the b-file for your rook.",
   "Bg7": "The bishop to the long diagonal, and it aims at b2.",
   "d6": "Guard e5 and give the c8 bishop room.",
   "Nf6": "Hit e4 and finish your development."
  },
  "quiz": {
   "before": "Bg7",
   "q": "White developed his bishop with 6.Bc4. What is your next move?",
   "mark": [
    "c4",
    "g7"
   ],
   "options": [
    {
     "san": "d5",
     "t": "...d5",
     "why": "This loses two pawns. After 7.exd5 Nf6 8.dxc6 Qb6 9.Qd3 White is two pawns up and his bishop on c4 stares at f7."
    },
    {
     "san": "e5",
     "t": "...e5",
     "why": "This weakens d5 and f5. After 7.Nc3 Nf6 8.Qd3 Qe7 9.Bg5 h6 10.Bh4 White has the better pieces and a hole on d5 to use."
    },
    {
     "san": "Bg7",
     "t": "...Bg7",
     "why": "Right. The bishop covers the long diagonal and hits b2, and you are ready for ...d6 and ...Nf6."
    }
   ],
   "answer": 2
  },
  "plan": {
   "text": "You have a solid centre and a half-open b-file. Castle, play ...Rb8, and put pressure on b2. Watch out for e5: it is met by ...dxe5.",
   "q": "Which file do you want for your rook?",
   "options": [
    "The b-file",
    "The a-file",
    "The h-file"
   ],
   "answer": 0
  },
  "group": "Main line: other fifth and sixth moves"
 },
 {
  "id": "ad-be2q",
  "name": "Quiet fifth moves: 5.Be2 and 5.Be3",
  "requires": [
   "ad-trunk"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Be2 Bg7 Be3 Nf6 Nc3 O-O",
  "from": 8,
  "why": {
   "Bg7": "The same bishop move works against everything.",
   "Nf6": "Hit e4, develop, and get ready to castle.",
   "O-O": "Castle. Now you have the same position as in the 7.Be2 line."
  },
  "quiz": {
   "before": "Bg7",
   "q": "White played the quiet 5.Be2. What is your plan?",
   "mark": [
    "g7",
    "e2"
   ],
   "options": [
    {
     "san": "Qa5",
     "t": "...Qa5",
     "why": "This loses time. After 6.Bd2 Qd8 7.Be3 you have lost two moves and White is better."
    },
    {
     "san": "Bg7",
     "t": "...Bg7",
     "why": "Right. White did nothing against it, so you simply develop. The long diagonal is yours."
    },
    {
     "san": "Nxd4",
     "t": "...Nxd4",
     "why": "This helps White. After 6.Qxd4 Nf6 7.e5 Nh5 8.Nc3 your knight is stuck on the edge and he has a big lead."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "5.Be3 Bg7 6.Nc3 Nf6 is the main line again. 5.Be3 Bg7 6.c4 is the Maroczy Bind: play ...Nf6 and ...O-O as in that piece. Do not hurry with ...d5 until you are castled.",
   "q": "Against a quiet move, what is the plan?",
   "options": [
    "Develop and castle",
    "Attack at once",
    "Push the h-pawn"
   ],
   "answer": 0
  },
  "group": "Main line: other fifth and sixth moves"
 },
 {
  "id": "ad-6nde2",
  "name": "Sixth move: 6.Nde2 d6",
  "requires": [
   "ad-trunk"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Nde2 d6 f3 Nf6 Be3 O-O",
  "from": 8,
  "why": {
   "Bg7": "The long diagonal again.",
   "d6": "Guard e5 and prepare to develop. White's knight on e2 is passive, so there is no hurry.",
   "Nf6": "Hit e4 and get a piece out.",
   "O-O": "Castle. Now you can play ...Qa5 or ...d5 as you like."
  },
  "quiz": {
   "before": "d6",
   "q": "White stepped back with 6.Nde2. How do you continue?",
   "mark": [
    "d6",
    "e5"
   ],
   "options": [
    {
     "san": "d6",
     "t": "...d6",
     "why": "Right. It is solid and keeps all your options: ...Nf6, ...O-O, and ...d5 later."
    },
    {
     "san": "Nb4",
     "t": "...Nb4",
     "why": "The knight goes offside. After 7.Be3 Nf6 8.f3 d6 9.Qd2 h5 10.O-O-O it stands badly and White starts his attack."
    },
    {
     "san": "d5",
     "t": "...d5",
     "why": "This loses a pawn. After 7.exd5 your knight has no good square (7...Na5 8.Ng3 Bd7 9.Be2 Nf6 10.h4) and White is better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "The plan: ...Qa5, ...Rd8 and ...Be6, or ...d5 at the right moment. White's knight on e2 is passive and his centre is less flexible.",
   "q": "Why is 6.Nde2 a quiet move?",
   "options": [
    "It wins a pawn",
    "The knight leaves the active d4 square",
    "It attacks f7"
   ],
   "answer": 1
  },
  "group": "Main line: other fifth and sixth moves"
 },
 {
  "id": "ad-3nc3",
  "name": "3.Nc3 g6 4.Bb5 Bg7 5.O-O Nd4",
  "requires": [
   "ad-nf3"
  ],
  "moves": "e4 c5 Nf3 Nc6 Nc3 g6 Bb5 Bg7 O-O Nd4 Nxd4 cxd4 Ne2 a6 Ba4",
  "from": 4,
  "why": {
   "g6": "The Dragon move again. If White plays 4.d4 you take and play ...Bg7: you have the Accelerated Dragon.",
   "Bg7": "Same bishop, same plan.",
   "Nd4": "Hit the knight on f3. If White trades, you get a cramping pawn on d4.",
   "cxd4": "Take back. The pawn on d4 takes space and the c-file is yours.",
   "a6": "Ask the bishop a question: it has to go somewhere."
  },
  "quiz": {
   "before": "g6",
   "q": "White played 3.Nc3. If he follows with d4 you want the Accelerated Dragon. What do you play?",
   "mark": [
    "g7",
    "g6"
   ],
   "options": [
    {
     "san": "g6",
     "t": "...g6",
     "why": "Right. If 4.d4 cxd4 5.Nxd4 Bg7 you are in the main line. If White plays something else, you just develop."
    },
    {
     "san": "d5",
     "t": "...d5",
     "why": "This loses a pawn. After 4.exd5 Nd4 5.Nxd4 cxd4 6.Nb5 Nf6 7.d6 White is a pawn up with a strong pawn on d6."
    },
    {
     "san": "f5",
     "t": "...f5",
     "why": "This loses a pawn and weakens your king. After 4.exf5 d5 5.d4 Bxf5 6.dxc5 d4 7.Ne2 e5 8.Ng3 White is a pawn up."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "If White plays 4.d4 cxd4 5.Nxd4 you have the main line (5.Nc3 Bg7). After 4.Bb5 or 4.Bc4, just develop with ...Bg7 and ...Nf6.",
   "q": "What happens if White plays d4 here?",
   "options": [
    "You take and reach the Accelerated Dragon",
    "You lose a pawn",
    "You are checkmated"
   ],
   "answer": 0
  },
  "group": "Other third moves: Rossolimo, 3.c3, 3.Nc3, 3.Bc4"
 },
 {
  "id": "ad-3bc4",
  "name": "3.Bc4 e6 4.O-O d5",
  "requires": [
   "ad-nf3"
  ],
  "moves": "e4 c5 Nf3 Nc6 Bc4 e6 O-O d5 exd5 exd5 Bb5 Bd6",
  "from": 4,
  "why": {
   "e6": "Take f7 away from the bishop and prepare ...d5, which hits the bishop at once.",
   "d5": "Hit the bishop and the centre. This is the point of ...e6.",
   "exd5": "Take back with the pawn. Your pawns on c5 and d5 control the centre.",
   "Bd6": "Develop. The bishop watches the kingside and you will castle next."
  },
  "quiz": {
   "before": "e6",
   "fine": [
    "g6"
   ],
   "q": "White played 3.Bc4 and eyes f7. What do you do?",
   "mark": [
    "c4",
    "f7"
   ],
   "options": [
    {
     "san": "e6",
     "t": "...e6",
     "why": "Right. The pawn covers f7 and also prepares ...d5, which hits the bishop at once."
    },
    {
     "san": "g6",
     "t": "...g6",
     "why": "Also playable, but ...e6 is more exact. After 4.c3 e6 5.O-O Bg7 6.d4 cxd4 7.Nxd4 the game is close to level, and White's bishop on c4 stays active."
    },
    {
     "san": "d5",
     "t": "...d5",
     "why": "You lose a pawn. After 4.exd5 Nd4 5.c3 Nxf3+ 6.Qxf3 Nf6 7.O-O White has an extra pawn and the better game."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You trade pieces and play ...Nf6 and ...O-O. White's bishop is the only piece with a plan, so trade it if you can. The position is level.",
   "q": "Which pawn move attacked the bishop while it was on c4?",
   "options": [
    "...d5",
    "...h6",
    "...a6"
   ],
   "answer": 0
  },
  "group": "Other third moves: Rossolimo, 3.c3, 3.Nc3, 3.Bc4"
 },
 {
  "id": "ad-morra2",
  "name": "Smith-Morra: 6.Bc4 e6 7.O-O Nf6",
  "requires": [
   "ad-morra"
  ],
  "moves": "e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 d6 Bc4 e6 O-O Nf6 Qe2 Be7",
  "from": 10,
  "why": {
   "e6": "Block the c4 bishop. Never play ...g6 here: e5 comes with a big attack.",
   "Nf6": "Develop and hit e4.",
   "Be7": "Get ready to castle. Your king is safe, and you are a pawn up."
  },
  "quiz": {
   "before": "e6",
   "q": "White developed with 6.Bc4. How do you keep your extra pawn safe?",
   "mark": [
    "e6",
    "f7"
   ],
   "options": [
    {
     "san": "Nb4",
     "t": "...Nb4",
     "why": "This loses a piece. After 7.Qb3 e6 8.Qxb4 a6 9.Qa4+ Bd7 10.Qd1 White is up a knight."
    },
    {
     "san": "e6",
     "t": "...e6",
     "why": "Right. The pawn blocks the bishop, and you can develop at ease."
    },
    {
     "san": "Bg4",
     "t": "...Bg4",
     "why": "This loses your extra pawn and your king's safety: 7.Bxf7+ Kxf7 8.Ng5+ Ke8 9.Qxg4 and you have lost the right to castle too."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "Castle, trade pieces and give back the pawn only if you must. Do not play ...g6 in this line: White has e5 with a big attack.",
   "q": "Why do you play ...e6 before ...g6?",
   "options": [
    "It blocks the c4 bishop",
    "It attacks e4",
    "It wins a pawn"
   ],
   "answer": 0
  },
  "trap": {
   "start": "e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 d6 Bc4 Nf6 O-O",
   "moves": "g6 e5 dxe5 Qxd8+ Kxd8 Ng5",
   "text": "If you play the Dragon move ...g6 here, e5 hits and White wins material: after ...dxe5 Qxd8+ Kxd8 Ng5 threatens Bxf7 and the king is stuck."
  },
  "group": "Smith-Morra Gambit: 2.d4 cxd4 3.c3 dxc3"
 },
 {
  "id": "ad-morra-4bc4",
  "name": "Smith-Morra: 4.Bc4 e6",
  "requires": [
   "ad-morra"
  ],
  "moves": "e4 c5 d4 cxd4 c3 dxc3 Bc4 e6 Nxc3 Nc6 Nf3 d6 O-O Nf6",
  "from": 6,
  "why": {
   "e6": "Block the bishop at once. White usually takes back on c3, and you are in the main line.",
   "Nc6": "Develop and watch d4, as in the main line.",
   "d6": "Guard e5 and open the diagonal for your bishop on c8. The game is the same as 4.Nxc3 Nc6 5.Nf3 d6 6.Bc4 e6.",
   "Nf6": "Develop and hit e4. Your king is safe and you are still a pawn up."
  },
  "quiz": {
   "before": "e6",
   "q": "White developed with 4.Bc4 instead of taking back on c3. Which move keeps your pawn safe and brings you back to the main line?",
   "mark": [
    "c4",
    "f7"
   ],
   "options": [
    {
     "san": "Nf6",
     "t": "...Nf6",
     "why": "This lets White hit with e5. After 5.Nxc3 e6 6.Nf3 d6 7.e5 dxe5 8.Qxd8+ Kxd8 you have lost the right to castle."
    },
    {
     "san": "e6",
     "t": "...e6",
     "why": "Right. The pawn blocks the bishop, and 5.Nxc3 Nc6 6.Nf3 d6 is the main line again."
    },
    {
     "san": "Qb6",
     "t": "...Qb6",
     "why": "The queen comes out too early. After 5.Nxc3 e6 6.Nf3 Be7 7.O-O d6 8.Be3 Qd8 White is ahead in development."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "Play ...e6, ...Nc6, ...d6 and ...Nf6: the game goes back to the main line. Taking a second pawn with 4...cxb2 5.Bxb2 also works, but it opens your king to his bishops, so keep it simple.",
   "q": "Why is ...e6 the right reply to 4.Bc4?",
   "options": [
    "It blocks the bishop and keeps the main line",
    "It attacks the bishop",
    "It wins a second pawn"
   ],
   "answer": 0
  },
  "group": "Smith-Morra Gambit: 2.d4 cxd4 3.c3 dxc3"
 },
 {
  "id": "ad-morra-bf4",
  "name": "Smith-Morra: 6.Bf4 e5 7.Be3 Nf6",
  "requires": [
   "ad-morra"
  ],
  "moves": "e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 d6 Bf4 e5 Be3 Nf6 Bc4 Be7 O-O O-O Rc1 h6",
  "from": 10,
  "why": {
   "e5": "Hit the bishop and take the centre. It has to move, and you keep your extra pawn.",
   "Nf6": "Develop and hit e4.",
   "Be7": "Get ready to castle.",
   "O-O": "Castle. Your king is safe and you are a pawn up.",
   "h6": "A useful waiting move. It stops Bg5 and gives your king room."
  },
  "quiz": {
   "before": "e5",
   "q": "White played 6.Bf4, so his bishop is out before you have castled. How do you meet it?",
   "mark": [
    "f4",
    "e5"
   ],
   "options": [
    {
     "san": "Nf6",
     "t": "...Nf6",
     "why": "This is playable but passive. After 7.Bc4 e6 8.Qe2 a6 9.Rd1 Nh5 10.Be3 White has developed with threats and your extra pawn means little."
    },
    {
     "san": "e6",
     "t": "...e6",
     "why": "This is too passive. After 7.e5 d5 8.Bd3 Nge7 9.h4 d4 10.Nb5 White attacks and your pawn is not worth much."
    },
    {
     "san": "e5",
     "t": "...e5",
     "why": "Right. The pawn hits the bishop and takes the centre, so White loses time and you keep the pawn."
    }
   ],
   "answer": 2
  },
  "plan": {
   "text": "Play ...Be6 and ...Rc8, and trade his bishop on c4 when you can. White has pieces out but no direct attack, so keep your pawn and stay calm.",
   "q": "What does 6...e5 do?",
   "options": [
    "It hits the bishop and takes the centre",
    "It protects the knight",
    "It opens the h-file"
   ],
   "answer": 0
  },
  "group": "Smith-Morra Gambit: 2.d4 cxd4 3.c3 dxc3"
 },
 {
  "id": "ad-morra-bg5",
  "name": "Smith-Morra: 6.Bg5 h6 7.Be3 Nf6",
  "requires": [
   "ad-morra"
  ],
  "moves": "e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 d6 Bg5 h6 Be3 Nf6 h3 e6 Rc1 Be7 Bd3 O-O",
  "from": 10,
  "why": {
   "h6": "Make the bishop decide. If it goes back, you have gained time, and the diagonal to your queen stops being a worry.",
   "Nf6": "Develop and hit e4.",
   "e6": "Open the way for your bishop and get ready to castle.",
   "Be7": "Get ready to castle.",
   "O-O": "Castle. Your king is safe and you are a pawn up."
  },
  "quiz": {
   "before": "h6",
   "q": "White played 6.Bg5. The bishop looks at your queen once your e-pawn moves. What do you play?",
   "mark": [
    "g5",
    "d8"
   ],
   "options": [
    {
     "san": "g6",
     "t": "...g6",
     "why": "This is the usual Dragon move, and here it is too slow. After 7.Bc4 Bg7 8.Qb3 Nh6 9.Bxh6 Bxh6 10.Bxf7+ Kf8 White wins your pawn back and attacks."
    },
    {
     "san": "h6",
     "t": "...h6",
     "why": "Right. The pawn asks the bishop to decide, and you can develop with ...Nf6 and ...e6 safely."
    },
    {
     "san": "e6",
     "t": "...e6",
     "why": "This hangs your queen. After 7.Bxd8 Kxd8 8.Ng5 you have lost your queen for a bishop."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "Castle short, then play ...Bd7, ...Ne5 and ...Rc8. If he plays 7.Bh4, answer 7...g5 8.Bg3 Nf6. Never move your e-pawn while the bishop is on g5 and your queen is on d8.",
   "q": "Why must you not play ...e6 or ...e5 at once against 6.Bg5?",
   "options": [
    "The bishop takes your queen",
    "It loses the pawn on d6",
    "It blocks your own bishop"
   ],
   "answer": 0
  },
  "group": "Smith-Morra Gambit: 2.d4 cxd4 3.c3 dxc3"
 },
 {
  "id": "ad-morra-bb5",
  "name": "Smith-Morra: 6.Bb5 Bd7 7.O-O Nf6",
  "requires": [
   "ad-morra"
  ],
  "moves": "e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 d6 Bb5 Bd7 O-O Nf6 Qe2 e5 Bg5 a6 Ba4 Be7",
  "from": 10,
  "why": {
   "Bd7": "Break the pin. If he takes on c6, you take back with the bishop and your position is healthy.",
   "Nf6": "Develop and hit e4.",
   "e5": "Take the centre and keep the pawn on d6 safe. The bishop on d7 supports it.",
   "a6": "Make the bishop decide. It must take on c6 or go back, and you keep your extra pawn.",
   "Be7": "Get ready to castle."
  },
  "quiz": {
   "before": "Bd7",
   "q": "White played 6.Bb5, pinning your knight to your king. How do you break the pin?",
   "mark": [
    "b5",
    "c6"
   ],
   "options": [
    {
     "san": "Bg4",
     "t": "...Bg4",
     "why": "This gives White time and the two bishops. After 7.Qb3 Bxf3 8.gxf3 e6 9.Ba4 Qc8 10.Be3 a6 he has good play for the pawn."
    },
    {
     "san": "Bd7",
     "t": "...Bd7",
     "why": "Right. The bishop breaks the pin and covers c6, so you are ready to castle and keep your pawn."
    },
    {
     "san": "Qb6",
     "t": "...Qb6",
     "why": "The queen leaves the centre too early. After 7.e5 Bg4 8.Nd5 Qd8 9.Qa4 Bd7 10.exd6 exd6 White is much better."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "Play ...e5, ...a6 and ...Be7, and castle. If White takes on c6, take back with the bishop. Keep your pawn and trade pieces.",
   "q": "What does ...Bd7 do against 6.Bb5?",
   "options": [
    "It breaks the pin and covers c6",
    "It wins the bishop",
    "It attacks the queen"
   ],
   "answer": 0
  },
  "group": "Smith-Morra Gambit: 2.d4 cxd4 3.c3 dxc3"
 },
 {
  "id": "ad-morra-rd1",
  "name": "Smith-Morra: 9.Rd1 e5 10.Bg5",
  "requires": [
   "ad-morra2"
  ],
  "moves": "e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 d6 Bc4 e6 O-O Nf6 Qe2 Be7 Rd1 e5 Bg5 O-O h3 Be6",
  "from": 16,
  "why": {
   "e5": "Take the centre before White plays e5 himself. Do not castle yet: after 10.e5 he gets a strong attack.",
   "O-O": "Castle. Your king is safe and the extra pawn is still yours.",
   "Be6": "Develop your last piece and offer the trade of his dangerous bishop."
  },
  "quiz": {
   "before": "e5",
   "q": "White played 9.Rd1, ready for e5 and Nb5. What do you play?",
   "mark": [
    "e5",
    "d6"
   ],
   "options": [
    {
     "san": "O-O",
     "t": "...O-O",
     "why": "Castling lets White push e5. After 10.e5 Ne8 11.exd6 Bxd6 12.Nb5 Qe7 13.Bg5 f6 he has a strong attack."
    },
    {
     "san": "Qc7",
     "t": "...Qc7",
     "why": "This walks into a knight jump. After 10.Nb5 Qb8 11.Bf4 e5 12.Bg5 O-O 13.Bxf6 Bxf6 he is better."
    },
    {
     "san": "e5",
     "t": "...e5",
     "why": "Right. The pawn takes the centre, so e5 is no longer a threat and the knight cannot jump in."
    }
   ],
   "answer": 2
  },
  "plan": {
   "text": "Castle, play ...Be6 and trade his bishops, then bring a rook to c8. Your pawns on d6 and e5 hold the centre and the extra pawn stays with you.",
   "q": "Why not castle at once on move 9?",
   "options": [
    "White plays e5 with a big attack",
    "Castling is not legal",
    "It loses the bishop"
   ],
   "answer": 0
  },
  "group": "Smith-Morra Gambit: 2.d4 cxd4 3.c3 dxc3"
 },
 {
  "id": "ad-2bc4",
  "name": "2.Bc4 e6 3.Nf3 d5",
  "requires": [
   "ad-start"
  ],
  "moves": "e4 c5 Bc4 e6 Nf3 d5 exd5 exd5 Bb5+ Bd7",
  "from": 2,
  "why": {
   "e6": "Take f7 away from the bishop and prepare ...d5, which hits the bishop at once.",
   "d5": "Hit the bishop and the centre. This is the point of ...e6.",
   "exd5": "Take back with the pawn. Your pawns on c5 and d5 control the centre.",
   "Bd7": "Block the check and offer a trade. White's bishop is his best piece, so trade it."
  },
  "quiz": {
   "before": "e6",
   "q": "White played 2.Bc4. How do you stop the bishop from hitting f7 and get a good centre?",
   "mark": [
    "c4",
    "f7"
   ],
   "options": [
    {
     "san": "e6",
     "t": "...e6",
     "why": "Right. The pawn covers f7 and prepares ...d5, which hits the bishop."
    },
    {
     "san": "g6",
     "t": "...g6",
     "why": "Too slow here. After 3.c3 e6 4.Nf3 Bg7 5.d4 cxd4 6.Bb3 White gets a big centre and the bishop stays active."
    },
    {
     "san": "b5",
     "t": "...b5",
     "why": "A gambit that does not work. After 3.Bxb5 e6 4.c4 Ne7 5.Ne2 Ng6 6.O-O you are a pawn down for nothing."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "After 6.Bxd7+ Qxd7 you play ...Nc6 and ...Nf6, and castle. The position is level and your pieces are active. If White plays 5.Bb3, play ...Nf6 and ...Nc6. If White checks with 6.Qe2+ instead, block with ...Be7, then play ...Nf6 and castle soon: the bishop on e7 is pinned.",
   "q": "Why is ...d5 strong against 2.Bc4?",
   "options": [
    "It attacks the bishop and the centre at once",
    "It wins a piece by force",
    "It stops White from castling"
   ],
   "answer": 0
  },
  "group": "Other second moves: 2.Bc4, 2.b3, 2.b4, 2.c4"
 },
 {
  "id": "ad-2b3",
  "name": "2.b3 Nc6 3.Bb2 e5",
  "requires": [
   "ad-start"
  ],
  "moves": "e4 c5 b3 Nc6 Bb2 e5 Bc4 Nf6 Nf3 Bd6",
  "from": 2,
  "why": {
   "Nc6": "Develop and watch d4.",
   "e5": "Block the long diagonal! The bishop on b2 now bites on a pawn, not on your rook.",
   "Nf6": "Hit e4 and develop.",
   "Bd6": "Develop and prepare to castle."
  },
  "quiz": {
   "before": "e5",
   "q": "White played 3.Bb2, aiming along the long diagonal. What do you play?",
   "mark": [
    "b2",
    "h8"
   ],
   "options": [
    {
     "san": "g6",
     "t": "...g6",
     "why": "This move loses a rook: 4.Bxh8 takes it, because g7 is empty."
    },
    {
     "san": "e5",
     "t": "...e5",
     "why": "Right. The pawn closes the long diagonal, and you take the centre."
    },
    {
     "san": "d5",
     "t": "...d5",
     "why": "This is too early. After 4.exd5 Qxd5 5.Nc3 Qe5+ 6.Be2 Bg4 7.f4 your queen is chased and White develops with tempo."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "You play ...Nf6, ...Bd6 and castle. Never play ...g6 here without looking at the long diagonal.",
   "q": "What is the danger of ...g6 here?",
   "options": [
    "The bishop takes the rook on h8",
    "The queen is trapped",
    "Nothing"
   ],
   "answer": 0
  },
  "trap": {
   "start": "e4 c5 b3 Nc6 Bb2",
   "moves": "g6 Bxh8",
   "text": "After 3.Bb2 the long diagonal points at h8. If you play the Dragon move 3...g6?, 4.Bxh8 wins your rook."
  },
  "group": "Other second moves: 2.Bc4, 2.b3, 2.b4, 2.c4"
 },
 {
  "id": "ad-2b4",
  "name": "2.b4 cxb4 3.a3 d5",
  "requires": [
   "ad-start"
  ],
  "moves": "e4 c5 b4 cxb4 a3 d5 exd5 Qxd5 Nf3 e6 d4 Nf6 Be2 Nc6",
  "from": 2,
  "why": {
   "cxb4": "Take the gambit pawn. White has only a lead in development to show for it.",
   "d5": "Hit the centre. You take the lead in the fight for the centre.",
   "Qxd5": "Take back. The queen is safe in the middle.",
   "e6": "Develop the bishop and cover d5.",
   "Nf6": "Develop a piece.",
   "Nc6": "Add pressure to d4."
  },
  "quiz": {
   "before": "cxb4",
   "q": "White offered a wing pawn with 2.b4. What do you do?",
   "mark": [
    "b4",
    "c5"
   ],
   "options": [
    {
     "san": "cxb4",
     "t": "...cxb4",
     "why": "Right. The pawn is yours, and the gambit is not good enough for White."
    },
    {
     "san": "Nf6",
     "t": "...Nf6",
     "why": "This lets White keep his centre. After 3.e5 Nd5 4.bxc5 d6 5.Bb5+ Nc6 6.Nf3 Bg4 7.cxd6 he has the better game."
    },
    {
     "san": "e6",
     "t": "...e6",
     "why": "This gives White a free centre. After 3.bxc5 Bxc5 4.d4 Bb6 5.c3 Ne7 6.Nf3 he has the centre and the better game."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are a pawn up and White has only some lead in development to show for it. Castle, play ...Be7 and give the pawn back if you need to.",
   "q": "What is the idea of 3...d5?",
   "options": [
    "Fight for the centre while White is undeveloped",
    "Win a piece",
    "Trap the queen"
   ],
   "answer": 0
  },
  "group": "Other second moves: 2.Bc4, 2.b3, 2.b4, 2.c4"
 },
 {
  "id": "ad-5nxc6-e5",
  "group": "Main line: other fifth and sixth moves",
  "name": "5.Nxc6: 9.e5",
  "requires": [
   "ad-5nxc6"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nxc6 bxc6 Bc4 Bg7 O-O d6 Nc3 Nf6 e5 dxe5 Qxd8+ Kxd8 Re1 Bf5 Rxe5 Nd5",
  "from": 16,
  "why": {
   "dxe5": "Take the pawn. The queens will come off and the game is about equal.",
   "Kxd8": "Take the queen back with your king: it is the only way out of the check. With the queens gone, your king can stay in the middle.",
   "Bf5": "Develop first and do not cling to the e5 pawn. When White takes it back, your knight has a strong answer.",
   "Nd5": "Open your g7 bishop: it now attacks the rook on e5. The knight also attacks the c3 knight."
  },
  "quiz": {
   "before": "dxe5",
   "q": "White pushed 9.e5 at your knight on f6. What do you do?",
   "mark": [
    "e5",
    "f6"
   ],
   "options": [
    {
     "san": "dxe5",
     "t": "...dxe5, taking the pawn",
     "why": "Right. If 10.Qxd8+ Kxd8 the queens come off and your bishops stay active."
    },
    {
     "san": "Nd7",
     "t": "...Nd7, stepping back",
     "why": "After 10.exd6 your centre is broken up and White is clearly better."
    },
    {
     "san": "Nh5",
     "t": "...Nh5, to the edge",
     "why": "10.g4 traps the knight: it has no safe square, and you lose a piece."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "The queens are off and the game is about equal. Keep your bishops active, support the knight on d5 with ...e6 and bring your rooks out. If his knight or bishop takes on d5 at move 13, take his rook on e5: ...Bxe5. Remember one thing: if White plays 11.Bxf7, answer ...e6 and his bishop has no safe square.",
   "q": "What do you play if White takes on f7 at move 11?",
   "options": [
    "...e6, and the bishop is trapped",
    "...Kc7, running away",
    "...Rf8, offering the pawn"
   ],
   "answer": 0
  }
 },
 {
  "id": "ad-5be3-c3",
  "group": "Main line: other fifth and sixth moves",
  "name": "5.Be3 Bg7 6.c3",
  "requires": [
   "ad-trunk"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Be3 Bg7 c3 Nf6 Bd3 O-O",
  "from": 8,
  "why": {
   "Bg7": "The same move as against 5.Nc3: the bishop aims at d4. If 6.Nc3, play ...Nf6 and you are in the main line.",
   "Nf6": "Develop and hit e4. White's pawn on c3 takes that square away from his own knight.",
   "O-O": "White guards e4 with his bishop. Castle now, and next hit the centre with ...d5."
  },
  "quiz": {
   "before": "Nf6",
   "q": "White played 6.c3 to hold up his centre. What do you play?",
   "mark": [
    "c3",
    "e4"
   ],
   "options": [
    {
     "san": "Nf6",
     "t": "...Nf6, hitting e4",
     "why": "Right. You develop with an attack, and White's knight cannot use c3 to defend."
    },
    {
     "san": "e5",
     "t": "...e5, hitting the knight",
     "why": "7.Nb5 jumps towards the hole on d6, and White is much better."
    },
    {
     "san": "d5",
     "t": "...d5, at once",
     "why": "7.Bb5 pins your knight on c6 before your pieces are out, and White is a little better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Castle and then play ...d5: it hits e4 and frees your game. If White takes your knight on c6, take back with the b-pawn, which also supports ...d5.",
   "q": "What is your break against this set-up?",
   "options": [
    "...d5, hitting e4",
    "...h5, attacking his king",
    "...a5, pushing on the edge"
   ],
   "answer": 0
  }
 },
 {
  "id": "ad-qxd4",
  "group": "Open centre: 2.d4 cxd4 3.Qxd4",
  "name": "2.d4 cxd4 3.Qxd4",
  "requires": [
   "ad-start"
  ],
  "moves": "e4 c5 d4 cxd4 Qxd4 Nc6 Qd1 g6 Nf3 Bg7 Nc3 Nf6",
  "from": 2,
  "why": {
   "cxd4": "Take the pawn. If the queen takes back, your knight comes out and hits her.",
   "Nc6": "Develop and hit the queen at once: White has to move her again.",
   "g6": "Your Dragon set-up: the bishop is going to g7.",
   "Bg7": "The bishop takes the long diagonal.",
   "Nf6": "Develop and hit e4. Next you castle."
  },
  "quiz": {
   "before": "Nc6",
   "q": "White took back on d4 with the queen. What is your move?",
   "mark": [
    "d4",
    "b8"
   ],
   "options": [
    {
     "san": "Nc6",
     "t": "...Nc6, hitting the queen",
     "why": "Right. The knight develops with an attack, so you get a move for free."
    },
    {
     "san": "e5",
     "t": "...e5, hitting the queen",
     "why": "4.Qxe5+ just takes the pawn, with check."
    },
    {
     "san": "Qb6",
     "t": "...Qb6, offering a trade",
     "why": "4.Qxb6 axb6 leaves you with doubled pawns and nothing to show for it. White is clearly better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Castle and play ...d6. The c-file is half-open for your rooks. White traded his d-pawn for your c-pawn: your d-pawn and e-pawn face only his e-pawn in the centre.",
   "q": "What did you gain from the trade on d4?",
   "options": [
    "Two centre pawns against one, and the half-open c-file",
    "A piece",
    "White can no longer castle"
   ],
   "answer": 0
  }
 },
 {
  "id": "ad-2bc4-nc3",
  "group": "Other second moves: 2.Bc4, 2.b3, 2.b4, 2.c4",
  "name": "2.Bc4 e6 3.Nc3",
  "requires": [
   "ad-2bc4"
  ],
  "moves": "e4 c5 Bc4 e6 Nc3 Nc6 Nf3 Nf6 d3 d5 exd5 exd5 Bb5 Bd6",
  "from": 4,
  "why": {
   "Nc6": "Develop a knight towards the centre. The ...d5 break comes a little later.",
   "Nf6": "Hit e4 and add a defender to d5 before you push there.",
   "d5": "Now the break: the pawn hits the bishop on c4 and opens the centre.",
   "exd5": "Take back with the pawn. Your pawns on c5 and d5 hold the centre.",
   "Bd6": "Develop and get ready to castle. The bishop is active on d6."
  },
  "quiz": {
   "before": "d5",
   "q": "White played 5.d3. Both your knights are out. What is your break?",
   "mark": [
    "c4",
    "d5"
   ],
   "options": [
    {
     "san": "d5",
     "t": "...d5, hitting the bishop",
     "why": "Right. The pawn hits the bishop on c4, and you get your share of the centre."
    },
    {
     "san": "b5",
     "t": "...b5, hitting the bishop",
     "why": "6.Bxb5 just takes a free pawn."
    },
    {
     "san": "e5",
     "t": "...e5, taking space",
     "why": "6.Ng5 attacks f7 together with the c4 bishop, and you are in trouble."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Castle as soon as you can. If White checks with 8.Qe2+, block with ...Be6. If he drops the bishop to b3 at move 7, ...Be7 and castle is enough. Your pawns on c5 and d5 give you space.",
   "q": "What do you do about a check on e2?",
   "options": [
    "Block it with ...Be6",
    "Move the king and give up castling",
    "Block it with ...Ne4"
   ],
   "answer": 0
  }
 },
 {
  "id": "ad-3nc3-d4",
  "name": "3.Nc3 g6 4.d4 cxd4 5.Nxd4 Bg7",
  "requires": [
   "ad-3nc3"
  ],
  "moves": "e4 c5 Nf3 Nc6 Nc3 g6 d4 cxd4 Nxd4 Bg7",
  "from": 6,
  "why": {
   "cxd4": "Take: this brings you into your Dragon.",
   "Bg7": "The bishop takes its long diagonal and hits the knight on d4."
  },
  "quiz": {
   "before": "cxd4",
   "q": "White played 4.d4. What do you play?",
   "mark": [
    "c5",
    "d4"
   ],
   "options": [
    {
     "san": "cxd4",
     "t": "...cxd4, taking in the centre",
     "why": "Right. The knight takes back, and ...Bg7 gives you your Dragon."
    },
    {
     "san": "Bg7",
     "t": "...Bg7, developing first",
     "why": "5.d5 chases your knight and takes a lot of space."
    },
    {
     "san": "Nf6",
     "t": "...Nf6, hitting e4",
     "why": "5.d5 Na5 6.e5 drives your knight back."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are in your Dragon with 5.Nc3: against 6.Be3 play ...Nf6.",
   "q": "White plays 6.Be3. Your move?",
   "options": [
    "...Nf6, as in your Dragon",
    "...b5, grabbing space",
    "...e5, hitting the knight"
   ],
   "answer": 0
  },
  "group": "Other third moves: Rossolimo, 3.c3, 3.Nc3, 3.Bc4"
 },
 {
  "id": "ad-3bc4-d4",
  "name": "3.Bc4 e6 4.d4 d5",
  "requires": [
   "ad-3bc4"
  ],
  "moves": "e4 c5 Nf3 Nc6 Bc4 e6 d4 d5 exd5 exd5 Bb5 Bd6",
  "from": 6,
  "why": {
   "d5": "Hit the bishop and take the centre at once.",
   "exd5": "Take back with the e-pawn: your c8 bishop gets a free diagonal.",
   "Bd6": "Develop the bishop to an active square and get ready to castle."
  },
  "quiz": {
   "before": "d5",
   "q": "White played 4.d4. What do you play?",
   "mark": [
    "c4",
    "d5"
   ],
   "options": [
    {
     "san": "d5",
     "t": "...d5, hitting the bishop",
     "why": "Right. You take the centre while the bishop has to move or trade."
    },
    {
     "san": "b5",
     "t": "...b5, chasing the bishop",
     "why": "5.Bxb5 takes the pawn."
    },
    {
     "san": "Qa5+",
     "t": "...Qa5+, giving check",
     "why": "5.Bd2 blocks and attacks your queen."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Next ...Nge7 and castle, but if Be3 comes first, push ...c4 instead. If he takes on c5, your bishop takes back.",
   "q": "He takes on c5. What takes back?",
   "options": [
    "...Bxc5, taking back",
    "...Nf6, developing first",
    "...d4, pushing past"
   ],
   "answer": 0
  },
  "group": "Other third moves: Rossolimo, 3.c3, 3.Nc3, 3.Bc4"
 },
 {
  "id": "ad-2c4",
  "name": "2.c4 Nc6 3.Nc3 g6",
  "requires": [
   "ad-start"
  ],
  "moves": "e4 c5 c4 Nc6 Nc3 g6 Nf3 Bg7",
  "from": 2,
  "why": {
   "Nc6": "Develop and watch the d4 square.",
   "g6": "The Dragon move: the bishop goes to g7.",
   "Bg7": "The bishop takes its long diagonal."
  },
  "quiz": {
   "before": "Nc6",
   "q": "White played 2.c4. What do you play?",
   "mark": [
    "c4",
    "d4"
   ],
   "options": [
    {
     "san": "Nc6",
     "t": "...Nc6, developing",
     "why": "Right. Then ...g6 and ...Bg7, your Dragon set-up."
    },
    {
     "san": "d5",
     "t": "...d5, hitting the centre",
     "why": "3.cxd5 wins a pawn: if your queen takes back, exd5 takes her."
    },
    {
     "san": "b5",
     "t": "...b5, hitting c4",
     "why": "3.cxb5 takes the pawn."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "If 5.d4, take with ...cxd4. If the f3 knight takes back, ...Bxd4 wins it: Qxd4 meets ...Nxd4.",
   "q": "He plays 5.d4. Your move?",
   "options": [
    "...cxd4, opening the centre",
    "...e5, blocking the centre",
    "...b5, hitting c4"
   ],
   "answer": 0
  },
  "group": "Other second moves: 2.Bc4, 2.b3, 2.b4, 2.c4"
 },
 {
  "id": "ad-2bc4-d3",
  "name": "2.Bc4 e6 3.d3 d5",
  "requires": [
   "ad-2bc4"
  ],
  "moves": "e4 c5 Bc4 e6 d3 d5 exd5 exd5 Bb3 Nf6",
  "from": 4,
  "why": {
   "d5": "Hit the bishop and take the centre at once.",
   "exd5": "Take back with the e-pawn: your c8 bishop gets a free diagonal.",
   "Nf6": "Develop and guard d5."
  },
  "quiz": {
   "before": "d5",
   "q": "White played 3.d3. What do you play?",
   "mark": [
    "c4",
    "d5"
   ],
   "options": [
    {
     "san": "d5",
     "t": "...d5, hitting the bishop",
     "why": "Right. The same push as against 3.Nf3."
    },
    {
     "san": "b5",
     "t": "...b5, chasing the bishop",
     "why": "4.Bxb5 takes the pawn."
    },
    {
     "san": "Qg5",
     "t": "...Qg5, hitting g2",
     "why": "4.Bxg5 takes your queen."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Next ...Nc6, ...Be7 and castle. If he pins with Bg5, ...Be7 unpins.",
   "q": "He pins your knight with 6.Bg5. What does ...Be7 do?",
   "options": [
    "It unpins your knight",
    "It attacks the bishop on b3",
    "It attacks the pawn on d3"
   ],
   "answer": 0
  },
  "group": "Other second moves: 2.Bc4, 2.b3, 2.b4, 2.c4"
 },
 {
  "id": "ad-3bc4-d3",
  "name": "3.Bc4 e6 4.d3 d5",
  "requires": [
   "ad-3bc4"
  ],
  "moves": "e4 c5 Nf3 Nc6 Bc4 e6 d3 d5 exd5 exd5 Bb3 Nf6",
  "from": 6,
  "why": {
   "d5": "Hit the bishop and take the centre at once.",
   "exd5": "Take back with the e-pawn: your c8 bishop gets a free diagonal.",
   "Nf6": "Develop and guard d5."
  },
  "quiz": {
   "before": "d5",
   "q": "White played 4.d3. What do you play?",
   "mark": [
    "c4",
    "d5"
   ],
   "options": [
    {
     "san": "d5",
     "t": "...d5, hitting the bishop",
     "why": "Right. You take the centre at once."
    },
    {
     "san": "b5",
     "t": "...b5, chasing the bishop",
     "why": "5.Bxb5 takes the pawn."
    },
    {
     "san": "g5",
     "t": "...g5, taking space",
     "why": "5.Bxg5 takes the pawn: if the queen takes back, Nxg5 takes her."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Next ...Be7 and castle. If he pins with Bg5, ...Be7 unpins.",
   "q": "He pins your knight with 7.Bg5. What does ...Be7 do?",
   "options": [
    "It unpins your knight",
    "It attacks the bishop on b3",
    "It attacks the pawn on d3"
   ],
   "answer": 0
  },
  "group": "Other third moves: Rossolimo, 3.c3, 3.Nc3, 3.Bc4"
 },
 {
  "id": "ad-3nc3-bc4",
  "name": "3.Nc3 g6 4.Bc4 Bg7",
  "requires": [
   "ad-3nc3"
  ],
  "moves": "e4 c5 Nf3 Nc6 Nc3 g6 Bc4 Bg7 d3 Nf6 O-O O-O",
  "from": 6,
  "why": {
   "Bg7": "The bishop takes its long diagonal.",
   "Nf6": "Develop and hit e4.",
   "O-O": "Castle: your king is safe behind the bishop."
  },
  "quiz": {
   "before": "Bg7",
   "q": "White played 4.Bc4. What do you play?",
   "mark": [
    "c4",
    "f7"
   ],
   "options": [
    {
     "san": "Bg7",
     "t": "...Bg7, developing",
     "why": "Right. Then ...Nf6 and castle."
    },
    {
     "san": "b5",
     "t": "...b5, chasing the bishop",
     "why": "5.Bxb5 takes the pawn."
    },
    {
     "san": "d5",
     "t": "...d5, hitting the bishop",
     "why": "5.Bxd5 wins a pawn: if your queen takes back, Nxd5 takes her."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "If 7.Ng5 comes, play ...e6. If 7.e5 hits your knight, jump to g4.",
   "q": "He plays 7.Ng5, aiming at f7. What does ...e6 do?",
   "options": [
    "It closes the bishop's diagonal to f7",
    "It attacks the knight on g5",
    "It attacks the pawn on d3"
   ],
   "answer": 0
  },
  "group": "Other third moves: Rossolimo, 3.c3, 3.Nc3, 3.Bc4"
 },
 {
  "id": "ad-qd2-d5",
  "name": "Main line: 7.Qd2 O-O 8.O-O-O d5",
  "requires": [
   "ad-nc3"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Qd2 O-O O-O-O d5 exd5 Nxd5",
  "from": 12,
  "why": {
   "O-O": "Castle first: your king gets safe and ...d5 comes next.",
   "d5": "Hit the centre at once, before the attack on your king gets going.",
   "Nxd5": "Take back with the knight: now your bishop on g7 hits the knight on d4."
  },
  "quiz": {
   "before": "d5",
   "q": "White castled long. What do you play?",
   "mark": [
    "c1",
    "d5"
   ],
   "options": [
    {
     "san": "d5",
     "t": "...d5, hitting the centre",
     "why": "Right. Your king is safe and your pieces are out, so open the game."
    },
    {
     "san": "Nxe4",
     "t": "...Nxe4, taking a pawn",
     "why": "9.Nxe4 takes your knight, and you get back less than you gave."
    },
    {
     "san": "b5",
     "t": "...b5, starting an attack",
     "why": "9.Ndxb5 takes the pawn."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "If he plays Nxc6, take back with ...bxc6. If he then wins the d5 pawn, play ...Qc7, and answer Qxa8 with ...Bf5. If 9.f3, take on e4 with ...dxe4.",
   "q": "He takes on c6 after ...d5. What do you play?",
   "options": [
    "...bxc6, taking back",
    "...dxe4, taking a pawn",
    "...d4, pushing past"
   ],
   "answer": 0
  },
  "group": "Main line: 5.Nc3 Bg7 6.Be3 Nf6"
 },
 {
  "id": "ad-c3-e5",
  "name": "3.c3 d5 4.e5 Bf5 5.d4 e6",
  "requires": [
   "ad-c3"
  ],
  "moves": "e4 c5 Nf3 Nc6 c3 d5 e5 Bf5 d4 e6",
  "from": 6,
  "why": {
   "Bf5": "Get your c8 bishop out before ...e6 shuts it in.",
   "e6": "Support d5: your bishop is already outside the pawns."
  },
  "quiz": {
   "before": "Bf5",
   "q": "White pushed 4.e5. What do you play?",
   "mark": [
    "c8",
    "e5"
   ],
   "options": [
    {
     "san": "Bf5",
     "t": "...Bf5, developing the bishop",
     "why": "Right. Then ...e6, and the bishop is outside your pawns."
    },
    {
     "san": "Nf6",
     "t": "...Nf6, developing the knight",
     "why": "The e5 pawn takes your knight."
    },
    {
     "san": "Nxe5",
     "t": "...Nxe5, taking the pawn",
     "why": "5.Nxe5 takes your knight."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Next ...Nge7, and take on d4 when it suits you. If 5.Bb5, play ...e6 as well.",
   "q": "He plays 5.Bb5 instead. Your move?",
   "options": [
    "...e6, supporting d5",
    "...Nf6, developing",
    "...g5, grabbing space"
   ],
   "answer": 0
  },
  "group": "Other third moves: Rossolimo, 3.c3, 3.Nc3, 3.Bc4"
 },
 {
  "id": "ad-3bc4-c3",
  "name": "3.Bc4 e6 4.c3 d5",
  "requires": [
   "ad-3bc4"
  ],
  "moves": "e4 c5 Nf3 Nc6 Bc4 e6 c3 d5 exd5 exd5 Bb5 Bd6",
  "from": 6,
  "why": {
   "d5": "Hit the bishop and take the centre at once.",
   "exd5": "Take back with the e-pawn: your c8 bishop gets a free diagonal.",
   "Bd6": "Develop the bishop to an active square and get ready to castle."
  },
  "quiz": {
   "before": "d5",
   "q": "White played 4.c3. What do you play?",
   "mark": [
    "c4",
    "d5"
   ],
   "options": [
    {
     "san": "d5",
     "t": "...d5, hitting the bishop",
     "why": "Right. You take the centre while the bishop has to move or trade."
    },
    {
     "san": "Ne5",
     "t": "...Ne5, hitting the bishop",
     "why": "5.Nxe5 takes your knight."
    },
    {
     "san": "Nb4",
     "t": "...Nb4, jumping in",
     "why": "5.cxb4 takes your knight."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Next ...Nge7 and castle. If 6.Bb3 instead of 6.Bb5, play ...Nf6.",
   "q": "He drops the bishop back with 6.Bb3. Your move?",
   "options": [
    "...Nf6, developing",
    "...Ne5, jumping forward",
    "...Nb4, jumping in"
   ],
   "answer": 0
  },
  "group": "Other third moves: Rossolimo, 3.c3, 3.Nc3, 3.Bc4"
 },
 {
  "id": "ad-ross-c3",
  "name": "Rossolimo: 4.O-O Bg7 5.c3 Nf6 6.e5 Nd5",
  "requires": [
   "ad-ross-oo"
  ],
  "moves": "e4 c5 Nf3 Nc6 Bb5 g6 O-O Bg7 c3 Nf6 e5 Nd5",
  "from": 8,
  "why": {
   "Nf6": "Develop and hit e4.",
   "Nd5": "Your knight jumps to a strong central square."
  },
  "quiz": {
   "before": "Nf6",
   "q": "White played 5.c3, getting d4 ready. What do you play?",
   "mark": [
    "e4",
    "d4"
   ],
   "options": [
    {
     "san": "Nf6",
     "t": "...Nf6, hitting e4",
     "why": "Right. If 6.Re1, castle and you are in the 5.Re1 line."
    },
    {
     "san": "Nb4",
     "t": "...Nb4, jumping in",
     "why": "6.cxb4 takes your knight."
    },
    {
     "san": "Nd4",
     "t": "...Nd4, jumping in",
     "why": "6.cxd4 takes your knight."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "If 6.Re1 instead, just castle. If 6.e5 Nd5 7.d4, take with ...cxd4.",
   "q": "He plays 7.d4 after ...Nd5. Your move?",
   "options": [
    "...cxd4, opening the c-file",
    "...Nxc3, taking a pawn",
    "...Nxe5, taking a pawn"
   ],
   "answer": 0
  },
  "group": "Other third moves: Rossolimo, 3.c3, 3.Nc3, 3.Bc4"
 },
 {
  "id": "ad-morra-nf3",
  "name": "Smith-Morra: 2.Nf3 Nc6 3.d4 cxd4 4.c3 dxc3",
  "requires": [
   "ad-morra",
   "ad-trunk"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 c3 dxc3 Nxc3 d6",
  "from": 6,
  "why": {
   "dxc3": "Take the gambit pawn. This is the Smith-Morra in another move order.",
   "d6": "Guard e5 and open the diagonal for your bishop on c8."
  },
  "quiz": {
   "before": "dxc3",
   "q": "White played 4.c3 instead of taking back on d4. What do you play?",
   "mark": [
    "c3",
    "d4"
   ],
   "options": [
    {
     "san": "dxc3",
     "t": "...dxc3, taking the pawn",
     "why": "Right. You are a pawn up, and after 5.Nxc3 d6 you are in your Smith-Morra line."
    },
    {
     "san": "d3",
     "t": "...d3, pushing past",
     "why": "5.Bxd3 takes the pawn and develops his bishop."
    },
    {
     "san": "Nb4",
     "t": "...Nb4, jumping in",
     "why": "5.cxb4 takes your knight."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "From here play as in the Smith-Morra lines. If 5.Bc4 instead of 5.Nxc3, play ...e6.",
   "q": "He plays 5.Bc4 instead. Your move?",
   "options": [
    "...e6, blocking the bishop",
    "...Ne5, hitting the bishop",
    "...g5, grabbing space"
   ],
   "answer": 0
  },
  "group": "Smith-Morra Gambit: 2.d4 cxd4 3.c3 dxc3"
 }
];

// The order to learn them: the lines club players meet most often first.
export const DRORDER = [
 "ad-start",
 "ad-nf3",
 "ad-trunk",
 "ad-nc3",
 "ad-bb3",
 "ad-bb3-f3",
 "ad-bb3-bxd5",
 "ad-bc4-qd2",
 "ad-bb3-oo",
 "ad-bb3-oo-nxc6",
 "ad-bb3-a4",
 "ad-bb3-qd2",
 "ad-f3",
 "ad-qd2-d5",
 "ad-f3-exd5",
 "ad-f3-oo",
 "ad-f3-bc4",
 "ad-be2-d5",
 "ad-be2-nxc6",
 "ad-be2-qd2",
 "ad-ross",
 "ad-ross-2",
 "ad-nb3-a5",
 "ad-nb3-exd5",
 "ad-nb3-f3",
 "ad-alapin",
 "ad-alapin-2",
 "ad-alapin-e5",
 "ad-alapin-nf3",
 "ad-alapin-dxc5",
 "ad-closed",
 "ad-closed-oo",
 "ad-closed-nge2",
 "ad-ross-oo",
 "ad-ross-c3",
 "ad-ross-oo-2",
 "ad-ross-e5",
 "ad-maroczy",
 "ad-maroczy-2",
 "ad-maroczy-nc2",
 "ad-6nxc6",
 "ad-6nxc6-bg5",
 "ad-6nb3",
 "ad-gp",
 "ad-f4",
 "ad-f4-c3",
 "ad-f4-h4",
 "ad-f4-bb5",
 "ad-f4-d4",
 "ad-c3",
 "ad-c3-e5",
 "ad-morra",
 "ad-qxd4",
 "ad-morra-4bc4",
 "ad-morra-nf3",
 "ad-5nxc6",
 "ad-5nxc6-e5",
 "ad-be2q",
 "ad-5be3-c3",
 "ad-6nde2",
 "ad-3nc3",
 "ad-3nc3-d4",
 "ad-3nc3-bc4",
 "ad-3bc4",
 "ad-3bc4-d4",
 "ad-3bc4-d3",
 "ad-3bc4-c3",
 "ad-morra2",
 "ad-morra-rd1",
 "ad-morra-bf4",
 "ad-morra-bg5",
 "ad-morra-bb5",
 "ad-d3",
 "ad-d3-f4",
 "ad-2bc4",
 "ad-2bc4-nc3",
 "ad-2c4",
 "ad-2bc4-d3",
 "ad-2b3",
 "ad-2b4"
];

// ---- The same tree through the 2...g6 move order (the second repertoire) ----
// The main order is 2...Nc6 and 4...g6. The other order is 2...g6 (the Hyper-Accelerated order), then 4...Bg7 and 5...Nc6.
// After 1.e4 c5 2.Nf3 g6 3.d4 cxd4 4.Nxd4 Bg7 5.X Nc6 the position is the one after 2...Nc6 3.d4 cxd4 4.Nxd4 g6 5.X Bg7 (X = 5.Nc3,
// 5.c4 or 5.Be2), so every main piece that goes on from there belongs to both, shown through this order: same id, same moves from move 6 on
// and the same cards (a card is a position and a move: js/cards.js). Where the main piece teaches 5...Bg7, this one teaches 5...Nc6
// (BINI_FIFTH: its reason, and its quiz and plan where the main ones are about 5...Bg7). The 5.Nxc6 piece cannot happen after 4...Bg7.
// The extra pieces (BINI_DR) replace the 2...Nc6 and 4...g6 pieces and add White's tries against this order (4.Qxd4, 3.c3, 3.Nc3, 3.Bc4,
// 3.c4, and 5.Be3 and 5.Nb3 after 4...Bg7). The pieces reachable only through 2...Nc6 (the Rossolimo 3.Bb5, 3.c3 d5, 3.Nc3 g6,
// 3.Bc4 e6) are left out. DRPIECES and DRORDER never change: binisDragon builds new objects for that repertoire only (js/app.js applyRep).
const OR_ORDER = 'e4 c5 Nf3 Nc6', OR_TRUNK = 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6', HIS_TRUNK = 'e4 c5 Nf3 g6 d4 cxd4 Nxd4 Bg7';
const OR_START = 'The start: 1.e4 c5 2.Nf3 Nc6', HIS_START = 'The start: 1.e4 c5 2.Nf3 g6';
const HIS_ID = { 'ad-nf3': 'adg-nf3', 'ad-trunk': 'adg-trunk' }; // main piece -> the piece that takes its place in the 2...g6 order
const startsWith = (moves, line) => moves === line || moves.startsWith(line + ' ');
// "... 4...g6 5.X Bg7 rest" -> "... 4...Bg7 5.X Nc6 rest" (the same position after move 5); null when the 2...g6 order cannot reach it
const viaHis = moves => {
  if (!startsWith(moves, OR_TRUNK)) return moves;
  const m = moves.split(' ');
  return m[9] === 'Bg7' && !m[8].includes('x') ? [HIS_TRUNK, m[8], 'Nc6', ...m.slice(10)].join(' ') : null;
};
// the 2...g6 order's pieces from the main ones (P) and the extra ones (own): a pure function, it changes neither list
export function binisDragon(P = DRPIECES, own = BINI_DR, fifth = BINI_FIFTH) {
  const byId = new Map(own.map(x => [x.id, x])), mine = new Set(Object.values(HIS_ID));
  let rest = own.filter(x => !mine.has(x.id)); // the extra tries go where the 2...Nc6 tries were
  const out = [];
  for (const x of P) {
    if (HIS_ID[x.id]) { out.push(byId.get(HIS_ID[x.id])); continue; }
    if (startsWith(x.moves, OR_TRUNK)) {
      const moves = viaHis(x.moves);
      if (!moves) continue; // 5.Nxc6: not after 4...Bg7
      const X = x.moves.split(' ')[8], re = s => s.replace(`5.${X} Bg7`, `5.${X} Nc6`); // "Main line: 5.Nc3 Bg7 6.Be3 Nf6" -> "5.Nc3 Nc6"
      const y = { ...x, moves, requires: x.requires.map(r => HIS_ID[r] || r), name: re(x.name), group: re(x.group) };
      if (x.trap) { y.trap = { ...x.trap, start: viaHis(x.trap.start) }; if (!y.trap.start) throw new Error(`binisDragon: ${x.id}: its trap is not in his order`); }
      if (x.from < 10) { // the main piece teaches 5...Bg7: this order teaches 5...Nc6 there
        const f = fifth[x.id];
        if (x.from !== 8 || !f || x.why.Nc6 || (x.quiz.before === 'Bg7' && !f.quiz)) throw new Error(`binisDragon: ${x.id} needs its 5...Nc6 in BINI_FIFTH`);
        const { Bg7, ...why } = x.why; void Bg7;
        y.why = { Nc6: f.Nc6, ...why };
        if (f.quiz) y.quiz = f.quiz;
        if (f.plan) y.plan = f.plan;
      }
      out.push(y);
    } else if (startsWith(x.moves, OR_ORDER)) { // only through 2...Nc6: left out
      if (rest) { out.push(...rest); rest = null; }
    } else out.push(x.group === OR_START ? { ...x, group: HIS_START } : x);
  }
  if (rest) out.push(...rest);
  return out;
}
// The learning order: the main one, with the extra pieces in place of the start and the 2...Nc6 tries (4.Qxd4 right after the trunk: it is the try this order invites)
export function binisOrder(order = DRORDER, P = binisDragon()) {
  const have = new Set(P.map(x => x.id)), out = [], put = id => { if (have.has(id) && !out.includes(id)) out.push(id); };
  for (const id of order) {
    put(HIS_ID[id] || id);
    if (HIS_ID[id] === 'adg-trunk') BINI_DR_FIRST.forEach(put);
    if (!have.has(id) && !HIS_ID[id]) BINI_DR.forEach(x => put(x.id));
  }
  P.forEach(x => put(x.id));
  return out;
}

// The extra pieces of the 2...g6 order, in learning order: 2...g6, 4...Bg7, White's tries against his order, and 5.Be3 and 5.Nb3 after 4...Bg7.
// Checked like the rest of the tree: tools/check.py js/dragon.js BINI_DRPIECES b --sf --depth 22 --only <these ids and the BINI_FIFTH ids>.
export const BINI_DR = [
 {
  "id": "adg-nf3",
  "name": "Developing: 2.Nf3 g6",
  "requires": [
   "ad-start"
  ],
  "moves": "e4 c5 Nf3 g6",
  "from": 2,
  "why": {
   "g6": "Your move order: the bishop's diagonal first, the knight later. After 3.d4 cxd4 4.Nxd4 Bg7 and ...Nc6 you are in the Accelerated Dragon, and the 3.Bb5 lines of 2...Nc6 never come."
  },
  "quiz": {
   "before": "g6",
   "q": "White played 2.Nf3, ready for 3.d4. You want the bishop on g7 before the knight goes to c6. Which move?",
   "mark": [
    "g7",
    "d4"
   ],
   "options": [
    {
     "san": "d5",
     "t": "...d5",
     "why": "This is too early. After 3.exd5 Qxd5 4.Nc3 your queen is chased and White gets ahead in development. If you play 3...Nf6 4.Bb5+ Bd7 5.Bxd7+ Qxd7 6.c4 he keeps an extra pawn."
    },
    {
     "san": "g6",
     "t": "...g6, the Hyper-Accelerated Dragon",
     "why": "Right. The bishop is ready for g7, and with no knight on c6, White has no Rossolimo: 3.Bb5 hits nothing."
    },
    {
     "san": "Qb6",
     "t": "...Qb6",
     "why": "This loses time with the queen. After 3.Nc3 Nc6 4.Bb5 e6 5.Bxc6 Qxc6 6.d4 White's pieces are all active and he is better."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "White has five main answers, each with its own piece: 3.d4 (after 3...cxd4 4.Nxd4 you play 4...Bg7; 4.Qxd4 is the try your move order allows), 3.c3, 3.Nc3, 3.Bc4 and 3.c4.",
   "q": "Which try does 2...g6 allow that 2...Nc6 does not?",
   "options": [
    "3.d4 cxd4 4.Qxd4, with the queen eyeing h8",
    "3.Bb5, the Rossolimo",
    "3.c3 and 4.d4"
   ],
   "answer": 0
  },
  "group": "The start: 1.e4 c5 2.Nf3 g6"
 },
 {
  "id": "adg-trunk",
  "name": "The Accelerated Dragon: 3.d4 cxd4 4.Nxd4 Bg7",
  "requires": [
   "adg-nf3"
  ],
  "moves": "e4 c5 Nf3 g6 d4 cxd4 Nxd4 Bg7",
  "from": 4,
  "why": {
   "cxd4": "Take the pawn. You trade your wing pawn for White's centre pawn, and the c-file is yours.",
   "Bg7": "Your move order again: the bishop first. Next ...Nc6 hits the knight on d4 twice, and against almost every fifth move that brings you into the Accelerated Dragon."
  },
  "quiz": {
   "before": "Bg7",
   "q": "White took back on d4 with the knight. Which move keeps your move order, the bishop first?",
   "mark": [
    "g7",
    "d4"
   ],
   "options": [
    {
     "san": "e5",
     "t": "...e5, hit the knight with a pawn",
     "why": "This shuts in your own bishop and leaves a weak d6 pawn. After 5.Nb3 d6 6.Nc3 Be6 7.Be3 Nf6 8.Qd2 Be7 your bishop stands on e7 behind its own pawns, and d5 is a hole."
    },
    {
     "san": "d5",
     "t": "...d5, hit the centre",
     "why": "Too early. After 5.exd5 Qxd5 6.Be3 Nf6 7.Nc3 your queen is chased and White is well ahead in development."
    },
    {
     "san": "Bg7",
     "t": "...Bg7",
     "why": "Right. The bishop takes the long diagonal at once, and ...Nc6 next hits d4 twice."
    }
   ],
   "answer": 2
  },
  "plan": {
   "text": "Against almost every fifth move you play ...Nc6 next, and you are in the Accelerated Dragon. 5.Nc3 Nc6 is the main line, 5.c4 Nc6 is the Maroczy Bind, and 5.Be2, 5.Be3 and 5.Nb3 have their own pieces. Against 5.Bc4 or 5.c3 play ...Nc6 too.",
   "q": "What do you play after 4...Bg7 against almost every fifth move?",
   "options": [
    "...Nc6, hitting d4 twice",
    "...d6, as in the Dragon",
    "...e5, chasing the knight"
   ],
   "answer": 0
  },
  "group": "The start: 1.e4 c5 2.Nf3 g6"
 },
 {
  "id": "adg-qxd4",
  "name": "4.Qxd4 Nf6 5.e5 Nc6 6.Qa4 Nd5 7.Qe4",
  "requires": [
   "adg-trunk"
  ],
  "moves": "e4 c5 Nf3 g6 d4 cxd4 Qxd4 Nf6 e5 Nc6 Qa4 Nd5 Qe4 Nb6 Nc3 d6 exd6 Bf5 Qh4 Qxd6",
  "from": 6,
  "why": {
   "Nf6": "Close the long diagonal. With your g-pawn on g6, the queen on d4 looks straight at your rook on h8.",
   "Nc6": "Hit the queen first and save the knight after: the queen has to move, and then your knight goes to d5.",
   "Nd5": "The knight jumps to the centre, where no pawn can chase it.",
   "Nb6": "The queen hits your knight. Step back to b6: from there it eyes a4 and c4, and ...d6 can hit e5 next.",
   "d6": "Hit the pawn that cramps you. If it takes, ...Bf5 comes with a hit on the queen.",
   "Bf5": "Develop with a hit on the queen. Not 9...Qxd6? 10.Nb5!, which hits your queen and c7. The pawn on d6 can wait.",
   "Qxd6": "Take the pawn back. Material is level, your pieces are out, and four of White's ten moves were queen moves. If 11.Nb5, then 11...Qb4+."
  },
  "quiz": {
   "before": "Nf6",
   "q": "White took back with the queen: 4.Qxd4. Your g-pawn is on g6. What does the queen look at, and what do you play?",
   "mark": [
    "d4",
    "h8"
   ],
   "options": [
    {
     "san": "Bg7",
     "t": "...Bg7, the dragon bishop",
     "why": "This drops a piece. Nothing guards the bishop on g7: 5.Qxg7 takes it, and the rook on h8 falls next."
    },
    {
     "san": "Nf6",
     "t": "...Nf6",
     "why": "Right. The knight blocks the diagonal and develops, and next ...Nc6 hits the queen."
    },
    {
     "san": "f6",
     "t": "...f6",
     "why": "This blocks the diagonal with a pawn and weakens your king. After 5.Bf4 Nc6 6.Qd2 e5 7.Be3 your light squares are full of holes and White is clearly better."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "White's queen has moved four times, so develop with ...Bg7, castle and use the c-file. Against 7.Nc3? take on c3 and hit e5 (its own piece). Against 7.Bc4? play 7...Nb6: after 8.Qb3 Nxc4 9.Qxc4 you have the two bishops. Against 7.Qb3 the knight goes on to c7 or b6.",
   "q": "Why must you answer 4.Qxd4 with ...Nf6?",
   "options": [
    "After 4.Qxd4 the queen hits your rook on h8",
    "To stop 5.e5",
    "To castle next move"
   ],
   "answer": 0
  },
  "group": "Against 4.Qxd4: 4...Nf6"
 },
 {
  "id": "adg-c3",
  "name": "3.c3 d5 4.exd5 Qxd5 5.d4 cxd4 6.cxd4 Nf6",
  "requires": [
   "adg-nf3"
  ],
  "moves": "e4 c5 Nf3 g6 c3 d5 exd5 Qxd5 d4 cxd4 cxd4 Nf6 Nc3 Qd6 Bc4 Bg7 O-O O-O",
  "from": 4,
  "why": {
   "d5": "Hit the centre before White's d4 comes. His c3 pawn took the c3 square from his knight, so your queen will be safe in the middle.",
   "Qxd5": "Take back with the queen: no knight on c3 can chase it yet.",
   "cxd4": "Take, so White is left with an isolated pawn on d4.",
   "Nf6": "Develop. The knight guards d5 and your king's side.",
   "Qd6": "The knight on c3 hits your queen. Step back to d6, where it still looks at d4.",
   "Bg7": "Develop and get ready to castle: the bishop on c4 eyes f7, so your king leaves the centre now.",
   "O-O": "Castle. Next ...Nc6, ...Bg4 and ...Rd8, all at d4."
  },
  "quiz": {
   "before": "Bg7",
   "q": "White played 8.Bc4, aiming at f7. What do you play?",
   "mark": [
    "c4",
    "f7"
   ],
   "options": [
    {
     "san": "Be6",
     "t": "...Be6, block the bishop",
     "why": "This runs into 9.d5. After 9...Bd7 10.O-O Bg7 11.Qb3 you have lost time and White is much better."
    },
    {
     "san": "a6",
     "t": "...a6",
     "why": "This allows 9.Ng5!, with two pieces at f7. After 9...e6 10.O-O White is much better."
    },
    {
     "san": "Bg7",
     "t": "...Bg7",
     "why": "Right. Develop and castle next: once your king has left e8, the bishop on c4 hits nothing."
    }
   ],
   "answer": 2
  },
  "plan": {
   "text": "White has an isolated pawn on d4. Block it and press on it with ...Nc6, ...Bg4 and ...Rd8, and trade pieces. Against 4.e5 see the next piece; against 4.Bb5+ play 4...Bd7.",
   "q": "What is White's weakness here?",
   "options": [
    "The isolated pawn on d4",
    "His king",
    "The pawn on b2"
   ],
   "answer": 0
  },
  "group": "Other third moves: 3.c3, 3.Nc3, 3.Bc4, 3.c4"
 },
 {
  "id": "adg-nc3",
  "name": "3.Nc3 Bg7 4.d4 cxd4 5.Nxd4 Nc6",
  "requires": [
   "adg-nf3"
  ],
  "moves": "e4 c5 Nf3 g6 Nc3 Bg7 d4 cxd4 Nxd4 Nc6",
  "from": 4,
  "why": {
   "Bg7": "The bishop out at once. If White plays d4, his knight lands on the bishop's diagonal.",
   "cxd4": "Take the pawn. You trade your wing pawn for White's centre pawn, and the c-file is yours.",
   "Nc6": "Hit the knight a second time: the knight on c6 and the bishop on g7 both attack d4. This is the main line of the Accelerated Dragon, the same position as after 2...Nc6 3.d4 cxd4 4.Nxd4 g6 5.Nc3 Bg7."
  },
  "quiz": {
   "before": "Bg7",
   "q": "White played 3.Nc3. Which move keeps your plan?",
   "mark": [
    "g7",
    "d4"
   ],
   "options": [
    {
     "san": "d6",
     "t": "...d6",
     "why": "This lets the queen in. After 4.d4 cxd4 5.Qxd4 Nf6 6.e5 Nc6 7.Bb5 dxe5 8.Qxd8+ Kxd8 your king has lost the right to castle."
    },
    {
     "san": "Bg7",
     "t": "...Bg7",
     "why": "Right. The bishop is on the long diagonal before White plays d4."
    },
    {
     "san": "e6",
     "t": "...e6",
     "why": "This leaves the dark squares bare. After 4.d4 a6 5.Be3 cxd4 6.Qxd4 f6 your king's squares are full of holes and White is clearly better."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "You are in the main line. White's knight on d4 is hit twice, so he has to do something about it: 6.Be3, 6.Nxc6, 6.Nb3 and 6.Nde2 all have their own pieces. Against 4.Bc4 see the next piece.",
   "q": "Why is the knight on d4 in trouble after 5...Nc6?",
   "options": [
    "The knight on c6 and the bishop on g7 both hit it",
    "It is pinned",
    "It has no squares"
   ],
   "answer": 0
  },
  "group": "Other third moves: 3.c3, 3.Nc3, 3.Bc4, 3.c4"
 },
 {
  "id": "adg-bc4",
  "name": "3.Bc4 Bg7 4.c3 e6 5.d4 cxd4 6.cxd4 d5",
  "requires": [
   "adg-nf3"
  ],
  "moves": "e4 c5 Nf3 g6 Bc4 Bg7 c3 e6 d4 cxd4 cxd4 d5 exd5 exd5 Bb5+ Bd7 Bxd7+ Qxd7",
  "from": 4,
  "why": {
   "Bg7": "Bishop out first. The bishop on c4 aims at f7, so you will shut it out with ...e6.",
   "e6": "Shut the bishop on c4 out and get ready for ...d5.",
   "cxd4": "Take, so the centre opens before White is castled.",
   "d5": "Hit the bishop on c4 and the pawn on e4 together.",
   "exd5": "Take back. Both sides have an isolated d-pawn, and your bishop on g7 hits d4.",
   "Bd7": "Block the check with the bishop and offer a trade.",
   "Qxd7": "Take back with the queen: the knight on b8 still goes to c6. Next ...Ne7 and ...O-O, and d4 is your target."
  },
  "quiz": {
   "before": "e6",
   "q": "White played 4.c3, getting ready for d4. What do you play?",
   "mark": [
    "c4",
    "f7",
    "e6"
   ],
   "options": [
    {
     "san": "Nc6",
     "t": "...Nc6",
     "why": "This lets White build the full centre. After 5.d4 cxd4 6.cxd4 Nf6 7.d5 your knight is chased away."
    },
    {
     "san": "Nf6",
     "t": "...Nf6",
     "why": "This walks into 5.e5. After 5...Ng4 6.d4 d5 7.Bb5+ Bd7 8.Bxd7+ Qxd7 9.h3 Nh6 your knight is offside."
    },
    {
     "san": "e6",
     "t": "...e6",
     "why": "Right. The bishop on c4 bites on e6, and ...d5 comes next with a hit on it."
    }
   ],
   "answer": 2
  },
  "plan": {
   "text": "Both sides have an isolated d-pawn, and your bishop on g7 already hits White's. Play ...Ne7, ...O-O and ...Nbc6, all aiming at d4. Against 4.O-O or 4.Nc3, play ...Nc6 with the same ...e6 and ...d5 plan.",
   "q": "What does ...e6 do against 3.Bc4?",
   "options": [
    "It shuts it out and backs up ...d5",
    "It attacks it",
    "It prepares ...e5"
   ],
   "answer": 0
  },
  "group": "Other third moves: 3.c3, 3.Nc3, 3.Bc4, 3.c4"
 },
 {
  "id": "adg-c4",
  "name": "3.c4 Bg7 4.d4 cxd4 5.Nxd4 Nc6",
  "requires": [
   "adg-nf3"
  ],
  "moves": "e4 c5 Nf3 g6 c4 Bg7 d4 cxd4 Nxd4 Nc6",
  "from": 4,
  "why": {
   "Bg7": "The bishop first. With c4 played, d4 is White's weak spot, and the bishop looks at it.",
   "cxd4": "Take the pawn. You trade your wing pawn for White's centre pawn, and the c-file is yours.",
   "Nc6": "Hit the knight a second time: the knight on c6 and the bishop on g7 both attack d4. This is the Maroczy Bind of the Accelerated Dragon."
  },
  "quiz": {
   "before": "Bg7",
   "q": "White played 3.c4, a Maroczy set-up at once: d5 is taken away. What do you play?",
   "mark": [
    "c4",
    "d5"
   ],
   "options": [
    {
     "san": "d5",
     "t": "...d5",
     "why": "This loses a pawn. After 4.cxd5 Nf6 5.Nc3 Bg7 6.Bc4 O-O 7.O-O e6 8.dxe6 Bxe6 White is a clean pawn up."
    },
    {
     "san": "Bg7",
     "t": "...Bg7",
     "why": "Right. Develop and aim at d4. The bind is safe for you when you trade pieces."
    },
    {
     "san": "e5",
     "t": "...e5",
     "why": "This drops a pawn: 4.Nxe5 Bg7 5.Nf3 Nc6 and you have only some play for it."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "After 5...Nc6 White must look after his knight on d4: 6.Be3 is the main line, 6.Nc2 the other. 6.Nc3?? loses a piece to 6...Nxd4. Against 4.Nc3 see the next piece.",
   "q": "After 5...Nc6, why can White not play 6.Nc3?",
   "options": [
    "6...Nxd4 wins a piece: the bishop on g7 hits d4 too",
    "It blocks his c-pawn",
    "6...Qa5 pins it"
   ],
   "answer": 0
  },
  "trap": {
   "start": "e4 c5 Nf3 g6 c4 Bg7 d4 cxd4 Nxd4 Nc6",
   "moves": "Nc3 Nxd4 Qxd4 Bxd4",
   "text": "6.Nc3?? loses a piece: the knight on d4 is hit twice, by the knight on c6 and the bishop on g7. After 6...Nxd4, 7.Qxd4 Bxd4 costs White his queen too."
  },
  "group": "Other third moves: 3.c3, 3.Nc3, 3.Bc4, 3.c4"
 },
 {
  "id": "adg-5be3",
  "name": "Fifth move: 5.Be3 Nc6 6.Nc3 Nf6",
  "requires": [
   "adg-trunk"
  ],
  "moves": "e4 c5 Nf3 g6 d4 cxd4 Nxd4 Bg7 Be3 Nc6 Nc3 Nf6",
  "from": 8,
  "why": {
   "Nc6": "Develop with a second hit on d4. After 6.Nc3 Nf6 you are in the main line, and after 6.c4 Nf6 in the Maroczy Bind.",
   "Nf6": "Hit e4 and get a piece out. The knight on c3 now has to keep guarding e4."
  },
  "quiz": {
   "before": "Nc6",
   "q": "White played 5.Be3. What do you play?",
   "mark": [
    "c6",
    "d4"
   ],
   "options": [
    {
     "san": "Qb6",
     "t": "...Qb6",
     "why": "The queen walks into 6.Nb5: after 6...Qc6 7.N1c3 a6 8.Nd4 Qd6 9.f4 she has been chased around and White is far ahead."
    },
    {
     "san": "d5",
     "t": "...d5",
     "why": "This gives a pawn for little. After 6.exd5 Nf6 7.Nc3 Nbd7 8.a4 White keeps it and is better."
    },
    {
     "san": "Nc6",
     "t": "...Nc6",
     "why": "Right. Develop with a second hit on d4: the main lines come back after 6.Nc3 or 6.c4."
    }
   ],
   "answer": 2
  },
  "plan": {
   "text": "After 6.Nc3 Nf6 you have the main line (5.Nc3 Nc6 6.Be3 Nf6) by another order; after 6.c4 Nf6, the Maroczy Bind. 5...Nf6 is good too: after 6.Nc3 Nc6 the main line comes back as well.",
   "q": "Where does 5...Nc6 6.Nc3 Nf6 lead?",
   "options": [
    "The main line, 5.Nc3 Nc6 6.Be3 Nf6",
    "The Maroczy Bind",
    "A Dragon with ...d6"
   ],
   "answer": 0
  },
  "group": "Main line: other fifth and sixth moves"
 },
 {
  "id": "adg-5nb3",
  "name": "Fifth move: 5.Nb3 Nc6 6.Nc3 d6",
  "requires": [
   "adg-trunk"
  ],
  "moves": "e4 c5 Nf3 g6 d4 cxd4 Nxd4 Bg7 Nb3 Nc6 Nc3 d6",
  "from": 8,
  "why": {
   "Nc6": "Develop. The knight on b3 has left the centre, so you take your time.",
   "d6": "Safe. It guards e5, so White's f4 plan has little bite."
  },
  "quiz": {
   "before": "Nc6",
   "q": "White stepped back with 5.Nb3. What do you play?",
   "mark": [
    "b3",
    "c6"
   ],
   "options": [
    {
     "san": "Bxb2",
     "t": "...Bxb2, take a pawn",
     "why": "This loses a piece: 6.Bxb2 and the bishop is gone."
    },
    {
     "san": "Nc6",
     "t": "...Nc6",
     "why": "Right. Develop: White's knight has left the centre, so there is no hurry."
    },
    {
     "san": "d5",
     "t": "...d5",
     "why": "This loses a pawn. After 6.Qxd5 Qxd5 7.exd5 Bf5 8.Na3 Nf6 9.c4 White keeps it."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "This is the 6.Nb3 line by another order: after 7.f4 play 7...Nf6, as in that piece. You castle and play ...a5 or ...b5, while the knight on b3 is out of play.",
   "q": "What did White's 5.Nb3 give up?",
   "options": [
    "The right to castle",
    "The knight leaves the centre",
    "A pawn"
   ],
   "answer": 1
  },
  "group": "Main line: other fifth and sixth moves"
 },
 {
  "id": "adg-qxd4-nc3",
  "name": "4.Qxd4: 7.Nc3 Nxc3 8.bxc3 Bg7 9.Bf4 Qc7",
  "requires": [
   "adg-qxd4"
  ],
  "moves": "e4 c5 Nf3 g6 d4 cxd4 Qxd4 Nf6 e5 Nc6 Qa4 Nd5 Nc3 Nxc3 bxc3 Bg7 Bf4 Qc7 O-O-O Nxe5",
  "from": 12,
  "why": {
   "Nxc3": "Take the knight. White's c-pawns are doubled, and only the knight on f3 guards e5.",
   "Bg7": "Now the dragon bishop hits e5 together with the knight on c6.",
   "Qc7": "Hit e5 a third time. The bishop on f4 and the knight on f3 guard it only twice, so the pawn falls.",
   "Nxe5": "Take it. You are a clean pawn up, and White's c-pawns are weak."
  },
  "quiz": {
   "before": "Qc7",
   "q": "White played 9.Bf4 to hold the e5 pawn. Count the attackers and the defenders. What do you play?",
   "mark": [
    "e5",
    "f4"
   ],
   "options": [
    {
     "san": "O-O",
     "t": "...O-O, castle first",
     "why": "Natural, but it gives White the move he needs. After 10.Bb5 Qc7 11.Bxc6 Qxc6 12.Qxc6 dxc6 the queens are off and the e5 pawn is still White's."
    },
    {
     "san": "d6",
     "t": "...d6, hit e5 with a pawn",
     "why": "It opens the game while White is ready. After 10.O-O-O O-O 11.Bc4 Bf5 12.exd6 his pieces are active, and you have less than after ...Qc7."
    },
    {
     "san": "Qc7",
     "t": "...Qc7",
     "why": "Right. The e5 pawn is attacked three times and defended twice: it falls."
    }
   ],
   "answer": 2
  },
  "plan": {
   "text": "You are a pawn up with the better pawns. Castle, put a rook on the c-file and press on c3. If White plays 9.Bd3, 9.Bc4 or 9.Bb5 instead of 9.Bf4, take on e5 at once: 9...Nxe5.",
   "q": "What tells you whether you can win the e5 pawn?",
   "options": [
    "Its attackers and defenders, counted",
    "Whether White has castled",
    "Whether the queens are still on"
   ],
   "answer": 0
  },
  "group": "Against 4.Qxd4: 4...Nf6"
 },
 {
  "id": "adg-qxd4-5nc3",
  "name": "4.Qxd4 Nf6 5.Nc3 Nc6 6.Qa4 d6",
  "requires": [
   "adg-qxd4"
  ],
  "moves": "e4 c5 Nf3 g6 d4 cxd4 Qxd4 Nf6 Nc3 Nc6 Qa4 d6 e5 dxe5 Nxe5 Bd7 Nxd7 Nxd7",
  "from": 8,
  "why": {
   "Nc6": "Develop with a hit on the queen.",
   "d6": "Cover e5: if the pawn comes there, you take it. It also frees the bishop on c8.",
   "dxe5": "Take the pawn. Material stays level, and the d-file opens for your queen.",
   "Bd7": "The knight on e5 and the queen on a4 both hit c6. Guard it with the bishop.",
   "Nxd7": "Take back with the knight. Next ...Bg7 and ...O-O, and the knight can jump to b6 or e5."
  },
  "quiz": {
   "before": "d6",
   "q": "White's queen stepped to a4. He wants to push e5 and chase your knight. What do you play?",
   "mark": [
    "e5",
    "f6"
   ],
   "options": [
    {
     "san": "Bg7",
     "t": "...Bg7",
     "why": "Natural, but it lets the pawn come. After 7.e5 Ng8 8.Bf4 f6 9.O-O-O your knight is back home and White is far ahead in development."
    },
    {
     "san": "a6",
     "t": "...a6",
     "why": "Too slow. After 7.e5 Nh5 8.Be3 Rb8 9.O-O-O your knight is stuck on the edge and White's pieces are all out."
    },
    {
     "san": "d6",
     "t": "...d6",
     "why": "Right. The e5 square is covered, so 7.e5 dxe5 opens the game for your pieces."
    }
   ],
   "answer": 2
  },
  "plan": {
   "text": "A calm, level game. Play ...Bg7, castle, and put your rooks on the c- and d-files. If White pins with 7.Bb5 instead, 7...Bd7 and you are fine.",
   "q": "What is the point of 6...d6?",
   "options": [
    "It stops e5 from chasing your knight away",
    "It prepares ...O-O-O",
    "It wins the e4 pawn"
   ],
   "answer": 0
  },
  "group": "Against 4.Qxd4: 4...Nf6"
 },
 {
  "id": "adg-c3-e5",
  "name": "3.c3 d5 4.e5 Bg4 5.d4 Nc6 6.Bb5",
  "requires": [
   "adg-c3"
  ],
  "moves": "e4 c5 Nf3 g6 c3 d5 e5 Bg4 d4 Nc6 Bb5 cxd4 Bxc6+ bxc6 cxd4 Bxf3 Qxf3 e6",
  "from": 6,
  "why": {
   "Bg4": "Develop the light bishop before ...e6 shuts it in, and hit the knight that guards d4 and e5.",
   "Nc6": "Hit d4 again.",
   "cxd4": "Take first: the c-file opens for your rook.",
   "bxc6": "Take back towards the centre. The pawn on c6 guards d5.",
   "Bxf3": "Trade the knight that guards d4.",
   "e6": "A French centre, but your light bishop is already traded for a knight. Next ...Nh6 and ...Nf5, at d4."
  },
  "quiz": {
   "before": "Bg4",
   "q": "White pushed 4.e5 past your d5 pawn. What do you play?",
   "mark": [
    "e5",
    "c8"
   ],
   "options": [
    {
     "san": "e6",
     "t": "...e6",
     "why": "This shuts in your light bishop. After 5.d4 Nc6 6.Bd3 you have a French with a bad bishop and nothing to show for it."
    },
    {
     "san": "Bg4",
     "t": "...Bg4",
     "why": "Right. The bishop gets out before ...e6, and it hits the knight that guards d4 and e5."
    },
    {
     "san": "Nh6",
     "t": "...Nh6",
     "why": "Natural, but slow. After 5.d4 Bg7 6.Bf4 O-O 7.Qd2 White's bishop and queen aim at your knight, and your light bishop is still at home."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "Play ...Nh6 and ...Nf5, ...Qb6 and ...Be7 or ...Bg7, all against d4, and castle. Against 5.Bb5+ play 5...Nc6: it is the same plan.",
   "q": "What do you attack in this centre?",
   "options": [
    "The pawn on d4",
    "White's king",
    "The pawn on b2"
   ],
   "answer": 0
  },
  "group": "Other third moves: 3.c3, 3.Nc3, 3.Bc4, 3.c4"
 },
 {
  "id": "adg-nc3-bc4",
  "name": "3.Nc3 Bg7 4.Bc4 Nc6 5.O-O d6 6.d3 e6",
  "requires": [
   "adg-nc3"
  ],
  "moves": "e4 c5 Nf3 g6 Nc3 Bg7 Bc4 Nc6 O-O d6 d3 e6 Ne2 Nge7 c3 d5 Bb3 O-O",
  "from": 6,
  "why": {
   "Nc6": "Develop and watch d4 and e5.",
   "d6": "Take e5 away and get ready for ...e6.",
   "e6": "Shut the bishop on c4 out: f7 is safe and d5 is covered.",
   "Nge7": "Behind the e6 pawn the knight does not block the bishop on g7, and it backs up ...d5.",
   "d5": "The break. Your pieces are ready, and the centre opens on your terms.",
   "O-O": "Castle. The pawn on d5 is well guarded, so the bishop on b3 has nothing to hit."
  },
  "quiz": {
   "before": "Nc6",
   "q": "White played 4.Bc4, aiming at f7. What do you play?",
   "mark": [
    "c4",
    "f7"
   ],
   "options": [
    {
     "san": "Nf6",
     "t": "...Nf6",
     "why": "This walks into 5.e5 Ng4 6.Bxf7+! Kxf7 7.Ng5+ Kg8 8.Qxg4: White wins a pawn and your king is stuck."
    },
    {
     "san": "Nc6",
     "t": "...Nc6",
     "why": "Right. The knight develops and watches d4. Then ...d6 and ...e6 take the sting out of the bishop."
    },
    {
     "san": "e6",
     "t": "...e6",
     "why": "This invites 5.d4 cxd4 6.Nxd4: an open game in which d6 is weak and White is quicker."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "A slow game. Your e6 pawn shuts out White's bishop, you have castled and ...d5 is in. If White closes the centre, play ...a6, ...Rb8 and ...b5. 3.Bc4 Bg7 4.Nc3 Nc6 comes here too. If White takes 10.exd5, take back with the knight: ...Nxd5 stands well in the centre.",
   "q": "Why does ...e6 suit you here?",
   "options": [
    "It shuts out White's light bishop and backs up ...d5",
    "It opens the a3-f8 diagonal",
    "It prepares ...e5"
   ],
   "answer": 0
  },
  "group": "Other third moves: 3.c3, 3.Nc3, 3.Bc4, 3.c4"
 },
 {
  "id": "adg-c4-nc3",
  "name": "3.c4 Bg7 4.Nc3 Nc6 5.d3 d6",
  "requires": [
   "adg-c4"
  ],
  "moves": "e4 c5 Nf3 g6 c4 Bg7 Nc3 Nc6 d3 d6 Be2 e6 Be3 Nd4 O-O Ne7 Qd2 O-O",
  "from": 6,
  "why": {
   "Nc6": "Develop and add a second attacker on d4. Now 5.d4? cxd4 6.Nxd4?? Nxd4 wins a piece.",
   "d6": "Solid: it covers e5 and frees the bishop on c8.",
   "e6": "Keep White's knight out of d5.",
   "Nd4": "The hole White left on d4. No pawn can chase your knight there.",
   "Ne7": "Develop behind the e6 pawn, ready to castle.",
   "O-O": "Castle. Next ...b6 and ...Bb7, or ...f5."
  },
  "quiz": {
   "before": "Nd4",
   "q": "White played d3 and Be3, a slow set-up. Which square did he give you?",
   "mark": [
    "d4"
   ],
   "options": [
    {
     "san": "Nge7",
     "t": "...Nge7",
     "why": "Too slow. After 8.d4 the hole is gone: 8...Qb6 9.Na4 Qa5+ 10.Bd2 and White has the centre."
    },
    {
     "san": "Nd4",
     "t": "...Nd4",
     "why": "Right. The knight sits on d4, where no pawn can chase it, and White's set-up has a hole in the middle."
    },
    {
     "san": "Nf6",
     "t": "...Nf6",
     "why": "This lets White open the centre on his terms. After 8.d4 Ng4 9.Bg5 f6 10.Bh4 he has the centre, and you had to weaken your king with ...f6."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "Keep the knight on d4 and play ...b6, ...Bb7 and ...f5, or ...Rb8 and ...b5. If White takes on d4, take back with the c-pawn: the c-file opens for your rooks.",
   "q": "Why is d4 such a good square for your knight here?",
   "options": [
    "No white pawn can chase it away",
    "It attacks White's king",
    "It guards your king"
   ],
   "answer": 0
  },
  "trap": {
   "start": "e4 c5 Nf3 g6 c4 Bg7 Nc3 Nc6",
   "moves": "d4 cxd4 Nxd4 Nxd4 Qxd4 Bxd4",
   "text": "5.d4? cxd4 6.Nxd4?? walks into 6...Nxd4. The knight on d4 is hit twice and guarded once, and 7.Qxd4 Bxd4 costs White his queen too."
  },
  "group": "Other third moves: 3.c3, 3.Nc3, 3.Bc4, 3.c4"
 }
];
// 5...Nc6 in the main pieces that teach 5...Bg7 (the same position one move later): its reason, and its quiz and plan where the main ones are about 5...Bg7
export const BINI_FIFTH = {
 "ad-nc3": {
  "Nc6": "Hit the knight a second time: the knight on c6 and the bishop on g7 both attack d4. This is the main line of the Accelerated Dragon, the same position as after 2...Nc6 3.d4 cxd4 4.Nxd4 g6 5.Nc3 Bg7.",
  "quiz": {
   "before": "Nc6",
   "q": "White played 5.Nc3. What is your move?",
   "mark": [
    "c6",
    "d4"
   ],
   "options": [
    {
     "san": "Nf6",
     "t": "...Nf6",
     "why": "This runs into 6.e5: after 6...Ng8 7.Bf4 Nc6 8.Nxc6 bxc6 your knight is back home and White is far ahead."
    },
    {
     "san": "Nc6",
     "t": "...Nc6",
     "why": "Right. The knight on d4 is hit twice, and you are in the main line of the Accelerated Dragon."
    },
    {
     "san": "d6",
     "t": "...d6",
     "why": "This turns it into a Dragon where ...d5 costs you a move. After 6.Be3 Nf6 7.f3 O-O 8.Bc4 Bd7 9.Qd2 White's Yugoslav attack is ready."
    }
   ],
   "answer": 1
  }
 },
 "ad-6nxc6": {
  "Nc6": "Hit the knight a second time: the knight on c6 and the bishop on g7 both attack d4. This is the main line of the Accelerated Dragon, the same position as after 2...Nc6 3.d4 cxd4 4.Nxd4 g6 5.Nc3 Bg7."
 },
 "ad-6nb3": {
  "Nc6": "Hit the knight a second time: the knight on c6 and the bishop on g7 both attack d4. This is the main line of the Accelerated Dragon, the same position as after 2...Nc6 3.d4 cxd4 4.Nxd4 g6 5.Nc3 Bg7."
 },
 "ad-6nde2": {
  "Nc6": "Hit the knight a second time: the knight on c6 and the bishop on g7 both attack d4. This is the main line of the Accelerated Dragon, the same position as after 2...Nc6 3.d4 cxd4 4.Nxd4 g6 5.Nc3 Bg7."
 },
 "ad-maroczy": {
  "Nc6": "Hit the knight a second time: the knight on c6 and the bishop on g7 both attack d4. This is the Maroczy Bind of the Accelerated Dragon.",
  "quiz": {
   "before": "Nc6",
   "q": "White played 5.c4, the Maroczy Bind: two pawns on c4 and e4 take d5 away. What is your plan?",
   "mark": [
    "c4",
    "d5"
   ],
   "options": [
    {
     "san": "Nc6",
     "t": "...Nc6",
     "why": "Right. The knight on d4 is hit twice. Develop, trade pieces, and the bind slowly loosens."
    },
    {
     "san": "Bxd4",
     "t": "...Bxd4",
     "why": "This gives away your best piece. After 6.Qxd4 the queen hits h8, and after 6...Nf6 7.Qd3 Nc6 8.Be2 the dark squares around your king have no defender."
    },
    {
     "san": "d5",
     "t": "...d5",
     "why": "This loses a pawn. After 6.exd5 Nh6 7.Nc3 White keeps it and is better."
    }
   ],
   "answer": 0
  }
 },
 "ad-be2q": {
  "Nc6": "Hit the knight a second time: the knight on c6 and the bishop on g7 both attack d4, so White has to spend a move on it.",
  "quiz": {
   "before": "Nc6",
   "q": "White played the quiet 5.Be2. What is your plan?",
   "mark": [
    "c6",
    "d4"
   ],
   "options": [
    {
     "san": "Qa5+",
     "t": "...Qa5+",
     "why": "The queen comes out too early. After 6.Nc3 Nc6 7.Be3 d6 8.Qd2 White develops with gain of time and is better."
    },
    {
     "san": "Nc6",
     "t": "...Nc6",
     "why": "Right. The knight on d4 is hit twice, so White has to spend a move on it, and you develop as in the main line."
    },
    {
     "san": "d5",
     "t": "...d5",
     "why": "This opens the game too early. After 6.exd5 Qxd5 7.Nb5 Qxd1+ 8.Bxd1 Kd8 your king has lost the right to castle."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "5.Be3 has its own piece: 5...Nc6 6.Nc3 Nf6 is the main line again, and 6.c4 Nf6 is the Maroczy Bind. Do not hurry with ...d5 until you are castled.",
   "q": "Against a quiet move, what is the plan?",
   "options": [
    "Develop and castle",
    "Attack at once",
    "Push the h-pawn"
   ],
   "answer": 0
  }
 },
 "ad-5be3-c3": {
  "Nc6": "Hit the knight a second time: the knight on c6 and the bishop on g7 both attack d4. If 6.Nc3, ...Nf6 takes you into the main line."
 }
};
const BINI_DR_FIRST = ['adg-qxd4'];
export const BINI_DRPIECES = binisDragon(DRPIECES);
export const BINI_DRORDER = binisOrder(DRORDER, BINI_DRPIECES);
