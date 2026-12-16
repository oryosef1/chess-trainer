// Accelerated Dragon tree for Or (Black): the second answer to 1.e4. Same shape as PIECES in caro.js, plus group and an optional trap.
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
   "q": "What does the bishop on g7 do?",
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
  "id": "ad-bc4",
  "name": "Main line: 7.Bc4 O-O 8.Bb3 d6",
  "requires": [
   "ad-nc3"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Bc4 O-O Bb3 d6",
  "from": 12,
  "why": {
   "O-O": "King safe first. The bishop on c4 stares at f7, so do not leave your king in the middle.",
   "d6": "Guard e5, so White cannot push e5 with tempo, and give your bishop on c8 room."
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
     "why": "You have not castled yet. After 8.Bxd4 d6 9.Qe2 O-O 10.O-O-O White's pieces are all active, his bishop eyes your f6 knight, and he attacks first."
    }
   ],
   "answer": 1
  },
  "plan": {
   "text": "White has two main ideas: 9.f3 (answer ...Bd7, see the next piece) and 9.Qd2 (answer ...Ng4 to trade his dark bishop). Once that bishop is gone, his attack loses its sting. If he plays 8.Qd2 or 8.f3 at move eight, there are pieces for those too.",
   "q": "Which white piece do you want to trade in this line?",
   "options": [
    "The dark bishop on e3",
    "The knight on c3",
    "The king"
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
  "id": "ad-bc4-f3",
  "name": "Main line: 9.f3 Bd7 10.Qd2 Rc8 11.O-O-O",
  "requires": [
   "ad-bc4"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Bc4 O-O Bb3 d6 f3 Bd7 Qd2 Rc8 O-O-O Nxd4 Bxd4 b5",
  "from": 16,
  "why": {
   "Bd7": "Develop the bishop, free c8 for your rook and guard the knight on c6.",
   "Rc8": "Put the rook on the c-file now. White will castle long, and his king will face it.",
   "Nxd4": "White castled long, so attack at once. Take his knight, and his bishop has to take back into your long diagonal.",
   "b5": "Start your own attack. Next comes ...b4, which kicks the knight on c3 and opens lines towards his king."
  },
  "quiz": {
   "before": "Nxd4",
   "q": "White has castled long and wants to push his h-pawn. How do you fight for the initiative?",
   "mark": [
    "d4",
    "c6"
   ],
   "options": [
    {
     "san": "Nxd4",
     "t": "...Nxd4",
     "why": "Right. You trade off his best knight, and after Bxd4 your bishop on g7 stares at his bishop. Then ...b5 comes with speed."
    },
    {
     "san": "h5",
     "t": "...h5",
     "why": "This is too slow. After 12.Kb1 a6 13.h4 Ne5 14.g4 hxg4 15.h5 his pawns are faster than yours."
    },
    {
     "san": "Ne5",
     "t": "...Ne5",
     "why": "This is too slow too. After 12.Kb1 a6 13.h4 h5 14.g4 hxg4 15.h5 Nxh5 his attack comes first."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "After 12.Bxd4 play ...b5. If White trades with 13.Nd5 Nxd5 14.Bxg7 Kxg7 15.exd5, push ...a5. If he plays 13.Kb1, play ...b4 or ...a5. Your queenside attack is as fast as his.",
   "q": "Which pawn do you push to start your attack in this line?",
   "options": [
    "The b-pawn",
    "The h-pawn",
    "The f-pawn"
   ],
   "answer": 0
  },
  "group": "Main line: 5.Nc3 Bg7 6.Be3 Nf6"
 },
 {
  "id": "ad-bc4-h4",
  "name": "Main line: 9.f3 Bd7 10.h4 h5 11.Qd2",
  "requires": [
   "ad-bc4-f3"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Bc4 O-O Bb3 d6 f3 Bd7 h4 h5 Qd2 Rc8 O-O-O Ne5 Bh6 Qa5 Kb1 Nc4",
  "from": 19,
  "why": {
   "h5": "Stop his h-pawn right here. If it reaches h5 your king is in real danger.",
   "Rc8": "Put the rook on the c-file before his king gets there.",
   "Ne5": "A strong knight in the centre. It watches c4 and f3, and White cannot easily chase it away.",
   "Qa5": "Leave the bishop on h6 alone. Hit the knight on c3 and the pawn on a2 instead, and keep your dragon bishop.",
   "Nc4": "Attack the queen on d2. The knight also eyes b2, and you get time for your own attack."
  },
  "quiz": {
   "before": "Ne5",
   "q": "White has castled long and his h-pawn is stopped. What is your best move?",
   "mark": [
    "e5",
    "d4"
   ],
   "options": [
    {
     "san": "Ne5",
     "t": "...Ne5",
     "why": "Right. The knight sits on a great square, and White has no good way to take it."
    },
    {
     "san": "Qa5",
     "t": "...Qa5",
     "why": "This is too early. After 13.Kb1 Rfd8 14.Qf2 Ne5 15.Nd5 White gets the better of it."
    },
    {
     "san": "Nxd4",
     "t": "...Nxd4",
     "why": "This helps White. After 13.Bxd4 b5 14.e5 dxe5 15.Bxe5 b4 16.Nd5 his pieces are very active."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "If White plays Bh6, keep your bishop: play ...Qa5 and then ...Nc4, to trade your knight for his light bishop. You may take on h6, but then you must play ...Rxc3 and never ...Nc4?, because g4! hxg4 e5 wins for him.",
   "q": "White puts his bishop on h6. What is the best answer here?",
   "options": [
    "Keep your bishop and play ...Qa5",
    "Take it and then play ...Nc4",
    "Run away with the king"
   ],
   "answer": 0
  },
  "trap": {
   "start": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Bc4 O-O Bb3 d6 f3 Bd7 h4 h5 Qd2 Rc8 O-O-O Ne5 Bh6",
   "moves": "Bxh6 Qxh6 Nc4 g4 hxg4 e5",
   "text": "After 13.Bh6, taking with 13...Bxh6 14.Qxh6 can be played (14...Rxc3 is the move), but 14...Nc4? runs into 15.g4! hxg4 16.e5 and White wins."
  },
  "group": "Main line: 5.Nc3 Bg7 6.Be3 Nf6"
 },
 {
  "id": "ad-bc4-qd2",
  "name": "Main line: 7.Bc4 O-O 8.Qd2 Ng4",
  "requires": [
   "ad-bc4"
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
  "id": "ad-bc4-h3",
  "name": "Main line: 7.Bc4 O-O 8.Bb3 d6 9.h3 Na5",
  "requires": [
   "ad-bc4"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Bc4 O-O Bb3 d6 h3 Na5 O-O a6 f4 Qc7",
  "from": 17,
  "why": {
   "Na5": "Hit the bishop on b3. If he trades, his best attacking bishop is gone.",
   "a6": "Prepare ...b5. The pawn also stops Nb5.",
   "Qc7": "Get ready for ...b5 and ...Rac8. The queen is safe here and eyes the c-file."
  },
  "quiz": {
   "before": "Na5",
   "q": "White played a quiet 9.h3. What is a good plan?",
   "mark": [
    "a5",
    "b3"
   ],
   "options": [
    {
     "san": "Na5",
     "t": "...Na5",
     "why": "Right. The knight hits the bishop, and ...a6 and ...b5 follow."
    },
    {
     "san": "Nxe4",
     "t": "...Nxe4",
     "why": "This loses a piece. 10.Nxe4 d5 11.Nc3 e5 12.Nxc6 bxc6 13.Bc5 and the pawn does not pay for it."
    },
    {
     "san": "Nxd4",
     "t": "...Nxd4",
     "why": "This helps White. After 10.Bxd4 Bd7 11.a4 Bc6 12.f3 a6 13.a5 White has more space."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "White plays slowly, so you play ...b5 and ...Rac8 and your queenside attack runs first. Watch for his f4 and e5 ideas.",
   "q": "White plays slowly with h3. What should you do?",
   "options": [
    "Start your queenside plan",
    "Run with the king",
    "Trade all the pieces"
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
   "Qxc6": "Take the knight back. Material is level, and his king is stuck in the middle.",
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
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 f3 O-O Bc4 Qb6 Bb3 Nxe4 Nd5 Qa5+ c3 Nc5",
  "from": 15,
  "why": {
   "Qb6": "Hit the knight on d4. If it moves away, you take the bishop on e3 with check.",
   "Nxe4": "Grab the pawn. If he takes back with 10.fxe4?, you play ...Nxd4 11.Bxd4 Bxd4 and you are a clean pawn up with a strong bishop on d4.",
   "Qa5+": "Check with the queen and win a tempo, then bring the knight back to a good square.",
   "Nc5": "Hit the bishop on b3. The knight is safe and you are fully equal."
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
   "text": "After 9.Bb3 Nxe4 10.Nd5 Qa5+ 11.c3 Nc5, the pieces come off: 12.Nxc6 bxc6 13.Nxe7+ Kh8 14.Nxc8 Rfxc8. Material is level and the game is equal. If White plays 9.Nb3?, you win a piece.",
   "q": "What happens if White plays 9.Nb3?",
   "options": [
    "You win a piece with ...Qxe3+",
    "You lose the queen",
    "Nothing special"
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
  "id": "ad-be2",
  "name": "Main line: 7.Be2 O-O 8.O-O d6",
  "requires": [
   "ad-nc3"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Be2 O-O O-O d6 Qd2 Bd7",
  "from": 12,
  "why": {
   "O-O": "Castle. The same plan every time: bishop out, king safe.",
   "d6": "Guard e5 and give your bishop on c8 room.",
   "Bd7": "Free c8 for your rook and get ready for ...Nxd4 and ...Qa5. It also guards the c6 knight."
  },
  "quiz": {
   "before": "d6",
   "q": "Both sides have castled and played quietly. What is your next move?",
   "mark": [
    "d6",
    "e5"
   ],
   "options": [
    {
     "san": "d6",
     "t": "...d6",
     "why": "Right. It is solid, it covers e5, and it frees your bishop on c8."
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
   "text": "You trade knights on d4, put the queen on a5 or c7 and a rook on c8. Your bishop on g7 and the c-file are your assets. Do not hurry to push e5.",
   "q": "Where do your rooks go in this line?",
   "options": [
    "They stay at home",
    "The c-file",
    "The h-file"
   ],
   "answer": 1
  },
  "trap": {
   "start": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Be2 O-O O-O",
   "moves": "Ng4 Bxg4",
   "text": "8...Ng4? looks active, but 9.Bxg4 wins a knight, and nothing of yours can take back on g4. You are a piece down."
  },
  "group": "Main line: 5.Nc3 Bg7 6.Be3 Nf6"
 },
 {
  "id": "ad-be2-d4",
  "name": "Main line: 7.Be2 O-O 8.O-O d6 9.Qd2 Bd7 10.Rfd1",
  "requires": [
   "ad-be2"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Be2 O-O O-O d6 Qd2 Bd7 Rfd1 Nxd4 Bxd4 Bc6 Bf3 Nd7 Bxg7 Kxg7",
  "from": 19,
  "why": {
   "Nxd4": "Trade his best knight. His bishop has to take back, and you can fight for the long diagonal.",
   "Bc6": "Hit the e4 pawn and strengthen the long diagonal with your two bishops.",
   "Nd7": "Unblock the dragon bishop and offer to trade the dark bishops.",
   "Kxg7": "Take back. You traded his best bishop, and you are solid and comfortable."
  },
  "quiz": {
   "before": "Bc6",
   "q": "White took back on d4 with the bishop. What is your plan?",
   "mark": [
    "c6",
    "e4"
   ],
   "options": [
    {
     "san": "Bc6",
     "t": "...Bc6",
     "why": "Right. The bishop hits e4 and your pieces work together."
    },
    {
     "san": "Nxe4",
     "t": "...Nxe4",
     "why": "This loses a piece. 12.Nxe4 Bxd4 13.Qxd4 Qb6 14.Qxb6 axb6 and White is a piece up."
    },
    {
     "san": "e5",
     "t": "...e5",
     "why": "This weakens d5 and d6. After 12.Be3 Be6 13.f3 a6 14.a4 Re8 15.Qxd6 you lose the d6 pawn."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are solid and a little behind in space. Plan: ...Rc8, ...a5 and ...Qb6. If he puts a knight on d5, take it with ...Bxd5, then play ...Rc8. The game stays level.",
   "q": "What do you do if a white knight lands on d5?",
   "options": [
    "Take it with the bishop",
    "Ignore it",
    "Run with the king"
   ],
   "answer": 0
  },
  "group": "Main line: 5.Nc3 Bg7 6.Be3 Nf6"
 },
 {
  "id": "ad-be2-qd2",
  "name": "Main line: 7.Be2 O-O 8.Qd2 d5",
  "requires": [
   "ad-be2"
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
  "id": "ad-nb3",
  "name": "Main line: 7.Nb3 O-O 8.Qd2 d6",
  "requires": [
   "ad-nc3"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Nb3 O-O Qd2 d6 f3 Be6",
  "from": 12,
  "why": {
   "O-O": "Castle. White's knight went back, so he has not started an attack yet.",
   "d6": "A solid move. It makes room for the bishop on c8 and covers e5.",
   "Be6": "The bishop hits the knight on b3. White's knight must watch it, and you are ready for ...Qc7 and ...Rfc8."
  },
  "quiz": {
   "before": "d6",
   "q": "White's knight went back to b3 and his queen came to d2. What is your plan?",
   "mark": [
    "d6",
    "c8"
   ],
   "options": [
    {
     "san": "d6",
     "t": "...d6",
     "why": "Right. It is safe and flexible. Your bishop on c8 comes out next, and you keep all your plans."
    },
    {
     "san": "d5",
     "t": "...d5",
     "why": "This is too early here. After 9.exd5 Nb4 10.Rd1 Bf5 11.Nd4 your knight is stuck on b4 and White is better."
    },
    {
     "san": "Nxe4",
     "t": "...Nxe4",
     "why": "This loses a piece. After 9.Nxe4 d5 10.Ng3 h5 11.Bb5 h4 12.Ne2 h3 13.O-O-O White has won a knight for a pawn."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "White will castle long and push g4 and h4. You answer with ...Qc7, ...Rfc8 and ...Ne5, and you attack on the c-file. Both sides race, so count the moves.",
   "q": "Which plan beats a pawn storm?",
   "options": [
    "Trading all the pieces",
    "Counterplay on the open c-file",
    "Hiding in the corner"
   ],
   "answer": 1
  },
  "trap": {
   "start": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Nb3 O-O Qd2",
   "moves": "Qa5 Nxa5",
   "text": "8...Qa5?? looks active, but 9.Nxa5 simply wins the queen for a knight. Look at what attacks a square before you put the queen there."
  },
  "group": "Main line: 5.Nc3 Bg7 6.Be3 Nf6"
 },
 {
  "id": "ad-nb3-oo",
  "name": "Main line: 7.Nb3 O-O 8.Qd2 d6 9.f3 Be6 10.O-O-O",
  "requires": [
   "ad-nb3"
  ],
  "moves": "e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6 Nb3 O-O Qd2 d6 f3 Be6 O-O-O Qc7 g4 Rfc8 Kb1 Ne5",
  "from": 19,
  "why": {
   "Qc7": "Put the queen on the c-file. Your rook joins it next, and the queen also eyes the knight on c3.",
   "Rfc8": "Put the rook on the c-file, next to his king. Your attack is on the way.",
   "Ne5": "A strong knight in the centre. It hits g4 and c4."
  },
  "quiz": {
   "before": "Rfc8",
   "q": "White pushed 11.g4 and wants to storm your king. What do you do?",
   "mark": [
    "c8",
    "g4"
   ],
   "options": [
    {
     "san": "Rfc8",
     "t": "...Rfc8",
     "why": "Right. You aim at his king and start your own attack. Both sides race."
    },
    {
     "san": "Bxg4",
     "t": "...Bxg4",
     "why": "This gives a bishop for two pawns. After 12.fxg4 Nxg4 13.Nd5 Qd8 14.Bg5 you are in big trouble."
    },
    {
     "san": "h5",
     "t": "...h5",
     "why": "This opens your own king. After 12.gxh5 Nxh5 13.Rg1 Bxc3 14.bxc3 Rfd8 15.Rg5 White is better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Both sides attack. Yours is ...b5 and ...Nc4, and his is g5 and h4. Count the moves and stay one step ahead.",
   "q": "Which rook move aims at White's king in this line?",
   "options": [
    "...Rfc8",
    "...Rae8",
    "...Rh8"
   ],
   "answer": 0
  },
  "group": "Main line: 5.Nc3 Bg7 6.Be3 Nf6"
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
     "san": "d6",
     "t": "...d6",
     "why": "Too slow. After 3.d4 Nf6 4.Bd3 cxd4 5.cxd4 e5 6.Nf3 White has a big centre and more space."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Trade on d4 with ...cxd4 and then ...Be7 and castle. White's pawn on d4 can become a target. If he plays 3.e5, play ...Nc6 and ...Bf5. See the next pieces.",
   "q": "What is the point of 2...d5?",
   "options": [
    "Attack the king",
    "Hit the centre before White builds it",
    "Win the e4 pawn"
   ],
   "answer": 1
  },
  "trap": {
   "start": "e4 c5 c3 d5 exd5 Qxd5 d4 Nf6 Nf3 Bg4 Be2 e6 O-O Nc6 Be3",
   "moves": "Nxd4 cxd4 cxd4 Qa4+ Nd7 Bxd4",
   "text": "8...Nxd4? 9.cxd4 cxd4 10.Qa4+ is check, and after 10...Nd7 your knight is pinned to your king. After 11.Bxd4 your pieces cannot all be saved and you lose a piece or more."
  },
  "group": "Anti-Sicilians: second moves other than 2.Nf3"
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
   "Bh5": "Keep the pin on the knight on f3. Do not trade yet.",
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
     "why": "Right. You get ready to castle and keep the pin on the knight."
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
  "group": "Anti-Sicilians: second moves other than 2.Nf3"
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
   "q": "White played 3.e5. The pawn chain is closed. Where does your c8 bishop go?",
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
  "group": "Anti-Sicilians: second moves other than 2.Nf3"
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
   "g6": "The Dragon bishop again. White's bishop on g2 meets yours on g7.",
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
   "text": "Castle, then play ...Rb8 and ...b5. You have the same pawn plan as the Dragon. If White plays f4 and Nf3, let him: you play ...O-O and ...Rb8.",
   "q": "Against the Closed Sicilian, which move makes it hard for White's knight to use d5?",
   "options": [
    "...e6",
    "...h6",
    "...a6"
   ],
   "answer": 0
  },
  "group": "Anti-Sicilians: second moves other than 2.Nf3"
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
   "text": "If White pushes e5, your knight goes to e4 and you trade. If he takes on c6 you take back with the pawn and keep a good centre. If he plays 6.e5 you answer ...Nd5.",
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
   "Rc8": "Put the rook on the open c-file, where the queen will join it.",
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
   "text": "If White takes on e6, take back with the f-pawn: ...fxe6. Then castle and play ...d5. If he plays 6.d3, play ...Nge7 and ...d5.",
   "q": "What does ...e6 do?",
   "options": [
    "Wins a pawn",
    "Takes away f7 from the bishop and d5 from the knight",
    "Attacks the queen"
   ],
   "answer": 1
  },
  "group": "Anti-Sicilians: second moves other than 2.Nf3"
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
  "group": "Anti-Sicilians: second moves other than 2.Nf3"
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
   "text": "Your usual plan: ...Qa5, ...Rd8 and ...Be6, or ...d5 at the right moment. White's knight on e2 is passive and his centre is less flexible.",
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
     "why": "Your usual move is not as good here. After 4.c3 e6 5.O-O Bg7 6.d4 cxd4 7.Nxd4 White has a big centre and the bishop on c4 stays active."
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
   "q": "Which pawn move hits the bishop on c4?",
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
  "group": "Anti-Sicilians: second moves other than 2.Nf3"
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
   "text": "After 6.Bxd7+ Qxd7 you play ...Nc6 and ...Nf6, and castle. The position is level and your pieces are active. If White plays 5.Bb3, play ...Nf6 and ...Nc6.",
   "q": "Why is ...d5 strong against the bishop on c4?",
   "options": [
    "It attacks the bishop and the centre at once",
    "It wins a piece by force",
    "It stops White from castling"
   ],
   "answer": 0
  },
  "group": "Anti-Sicilians: second moves other than 2.Nf3"
 },
 {
  "id": "ad-2f4",
  "name": "2.f4 d5 3.exd5 Nf6",
  "requires": [
   "ad-start"
  ],
  "moves": "e4 c5 f4 d5 exd5 Nf6 Nf3 Nxd5 Nc3 e6",
  "from": 2,
  "why": {
   "d5": "Hit the centre. White's f4 weakens his king, so ...d5 is very strong.",
   "Nf6": "Hit the pawn on d5 and get a piece out. You take it back next move.",
   "Nxd5": "The knight sits on a great square in the middle.",
   "e6": "Open the way for your bishop on f8 and finish your development."
  },
  "quiz": {
   "before": "d5",
   "q": "White played 2.f4. How do you take the centre?",
   "mark": [
    "d5",
    "e4"
   ],
   "options": [
    {
     "san": "e5",
     "t": "...e5",
     "why": "This gives White an easy game. After 3.Nf3 exf4 4.d4 cxd4 5.Bxf4 Nc6 6.Bc4 he is ahead in development."
    },
    {
     "san": "Qb6",
     "t": "...Qb6",
     "why": "The queen comes out too early. After 3.b3 e6 4.c4 Qc7 5.g3 b5 6.cxb5 White gets space and your queen has done nothing."
    },
    {
     "san": "d5",
     "t": "...d5",
     "why": "Right. White's f4 weakens his own king, so you hit the centre at once."
    }
   ],
   "answer": 2
  },
  "plan": {
   "text": "Develop with ...Be7 and castle. White's f4 has weakened his king: the e1-h4 diagonal is open. The game is level.",
   "q": "Why is 2.f4 not so strong?",
   "options": [
    "It weakens White's own king",
    "It loses a pawn",
    "It blocks the queen"
   ],
   "answer": 0
  },
  "group": "Anti-Sicilians: second moves other than 2.Nf3"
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
     "why": "Your usual move loses a rook: 4.Bxh8 takes it, because g7 is empty."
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
   "text": "After 3.Bb2 the long diagonal points at h8. If you play your usual 3...g6?, 4.Bxh8 wins your rook."
  },
  "group": "Anti-Sicilians: second moves other than 2.Nf3"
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
  "group": "Anti-Sicilians: second moves other than 2.Nf3"
 }
];

// The order to learn them: the lines club players meet most often first.
export const DRORDER = [
 "ad-start",
 "ad-nf3",
 "ad-trunk",
 "ad-nc3",
 "ad-bc4",
 "ad-bc4-f3",
 "ad-bc4-h4",
 "ad-bc4-qd2",
 "ad-bc4-h3",
 "ad-f3",
 "ad-f3-exd5",
 "ad-f3-oo",
 "ad-f3-bc4",
 "ad-be2",
 "ad-be2-d4",
 "ad-be2-qd2",
 "ad-ross",
 "ad-ross-2",
 "ad-nb3",
 "ad-nb3-oo",
 "ad-alapin",
 "ad-alapin-2",
 "ad-alapin-e5",
 "ad-closed",
 "ad-ross-oo",
 "ad-ross-oo-2",
 "ad-ross-e5",
 "ad-maroczy",
 "ad-maroczy-2",
 "ad-maroczy-nc2",
 "ad-6nxc6",
 "ad-6nb3",
 "ad-gp",
 "ad-c3",
 "ad-morra",
 "ad-5nxc6",
 "ad-be2q",
 "ad-6nde2",
 "ad-3nc3",
 "ad-3bc4",
 "ad-morra2",
 "ad-2bc4",
 "ad-2f4",
 "ad-2b3",
 "ad-2b4"
];
