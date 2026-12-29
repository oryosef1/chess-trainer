// Black repertoire against 1.d4, 1.c4, 1.Nf3 and the rest: built on the Slav, so the ideas match the Caro-Kann.
// Same shape as PIECES in caro.js, plus group. Every move, quiz option and line end checked with Stockfish.
export const DPIECES = [
 {
  "id": "d-trunk",
  "group": "The start",
  "name": "The start: 1.d4 d5",
  "requires": [],
  "moves": "d4 d5",
  "from": 0,
  "why": {
   "d5": "Take your share of the centre and stop e4. Later your pawns come to c6 and e6, like in the Caro-Kann."
  },
  "quiz": {
   "before": "d5",
   "q": "White opened with 1.d4. Which move takes a share of the centre and stops e2-e4?",
   "mark": [
    "e4",
    "d5"
   ],
   "options": [
    {
     "san": "d5",
     "t": "d5, a pawn in the centre",
     "why": "Right. Your d5 pawn stops e4 and claims the centre. This is the base of everything that follows."
    },
    {
     "san": "e5",
     "t": "e5, a pawn for quick play",
     "why": "This gambit just loses a pawn: after dxe5 you have nothing for it."
    },
    {
     "san": "g5",
     "t": "g5, attacking on the wing",
     "why": "This does nothing for the centre and weakens your king. White takes it with Bxg5."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Against 2.c4 you play 2...c6 (the Slav). Against the London (2.Bf4) you play ...Nf6 and ...c5. Against quiet moves you bring the bishop out to f5 or g4 before ...e6, just like in the Caro-Kann.",
   "q": "Why play ...c6 rather than ...e6 to defend d5?",
   "options": [
    "So the c8 bishop can still come out to f5 or g4",
    "To attack White's king",
    "To prepare ...c5 next move"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-slav",
  "group": "Against 2.c4: the Slav",
  "name": "The Slav: 2.c4 c6 3.Nf3 Nf6",
  "requires": [
   "d-trunk"
  ],
  "moves": "d4 d5 c4 c6 Nf3 Nf6",
  "from": 2,
  "why": {
   "c6": "Defend d5 with a pawn, like in the Caro-Kann. Unlike ...e6, it keeps the road open for your c8 bishop.",
   "Nf6": "Develop and control e4. Now ...dxc4 is a real threat, because ...b5 could follow to keep the pawn."
  },
  "quiz": {
   "before": "c6",
   "q": "White attacks your d5 pawn with c4. Which move defends it and keeps your c8 bishop free?",
   "mark": [
    "d5",
    "c4"
   ],
   "options": [
    {
     "san": "c6",
     "t": "c6, defending with a pawn",
     "why": "Right. The pawn defends d5 and your c8 bishop can still come out to f5 later."
    },
    {
     "san": "Bf5",
     "t": "Bf5, developing first",
     "why": "After cxd5 your d5 pawn is gone, and Qb3 hits b7 too. White is better."
    },
    {
     "san": "e5",
     "t": "e5, hitting back in the centre",
     "why": "This gambit gives a pawn: after dxe5 d4 White keeps the pawn and stands better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Next White plays 4.Nc3 (the main line), 4.e3 (the Slow Slav), or 4.Qc2 or 4.g3. Your plan never changes: get the c8 bishop out to f5 or g4, then ...e6, ...Nbd7 and castle.",
   "q": "In the Slav, when does your light-squared bishop come out?",
   "options": [
    "Before ...e6, so it isn't locked in",
    "After ...e6 and ...b6, on b7",
    "Never: it stays to defend b7"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-slav-main",
  "group": "Against 2.c4: the Slav",
  "name": "Main Slav: 4.Nc3 dxc4 5.a4 Bf5",
  "requires": [
   "d-slav"
  ],
  "moves": "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4 O-O O-O",
  "from": 6,
  "why": {
   "dxc4": "Take the pawn. White must spend moves to win it back, and you use them to develop.",
   "Bf5": "a4 stopped ...b5, so you can't keep the pawn. Instead get the bishop out before ...e6.",
   "e6": "Open the diagonal for the f8 bishop and guard d5. Your pawns are now like a good Caro-Kann.",
   "Bb4": "Pin the c3 knight. It holds back e3-e4, the push White wants.",
   "O-O": "Your king is safe. Next ...Nbd7 and ...Qe7, then ...e5 or ...c5 to free your game."
  },
  "quiz": {
   "before": "Bf5",
   "q": "White played a4 to stop ...b5. You can't hold the c4 pawn. What now?",
   "mark": [
    "c4",
    "b5",
    "f5"
   ],
   "options": [
    {
     "san": "Bf5",
     "t": "Bf5, developing the bishop",
     "why": "Right. The bishop gets out before ...e6, and White still has to spend a move winning back c4."
    },
    {
     "san": "b5",
     "t": "b5, holding the pawn anyway",
     "why": "After axb5 cxb5 Nxb5 your queenside falls apart and White is clearly better."
    },
    {
     "san": "Na6",
     "t": "Na6, heading for b4",
     "why": "Too slow: e4 takes the whole centre, and your c8 bishop is still at home."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "White has more centre, you have easy development. Play ...Nbd7, ...Qe7, then ...e5 or ...c5 to free your game. If White pushes e4, trade pieces on e4.",
   "q": "Which pawn push does White want in this position?",
   "options": [
    "e3-e4, in the centre",
    "b2-b4, on the queenside",
    "g2-g4, at your king"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-slav-geller",
  "group": "Against 2.c4: the Slav",
  "name": "Slav: 5.e4 b5 (White gives a pawn)",
  "requires": [
   "d-slav-main"
  ],
  "moves": "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 e4 b5 e5 Nd5",
  "from": 8,
  "why": {
   "b5": "White gave up the c4 pawn for the centre. Hold it with ...b5: you are a pawn up.",
   "Nd5": "A great square in the middle. No white pawn can attack it there."
  },
  "quiz": {
   "before": "b5",
   "q": "White played e4 and left your c4 pawn alone. How do you keep it?",
   "mark": [
    "c4",
    "b5"
   ],
   "options": [
    {
     "san": "b5",
     "t": "b5, protecting c4 with a pawn",
     "why": "Right. Now the c4 pawn is safe and you are a pawn up. White has the centre in return."
    },
    {
     "san": "Bg4",
     "t": "Bg4, pinning the knight",
     "why": "White just takes Bxc4 and has a big centre for free."
    },
    {
     "san": "Nxe4",
     "t": "Nxe4, grabbing a second pawn",
     "why": "Nxe4 Nxe4 just loses a piece for a pawn."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are a pawn up. Play ...e6, ...Bb7 and ...c5 to break White's centre. The c4 pawn is safe as long as ...b5 protects it.",
   "q": "Why is d5 a good square for your knight here?",
   "options": [
    "No white pawn can attack it",
    "It attacks White's king",
    "It protects your c4 pawn"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-slav-e3",
  "group": "Against 2.c4: the Slav",
  "name": "Slav: 5.e3 b5 (keep the pawn)",
  "requires": [
   "d-slav-main"
  ],
  "moves": "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 e3 b5 a4 b4 Na2 e6",
  "from": 8,
  "why": {
   "b5": "With e3 White is slow, so you can hold the extra pawn with ...b5.",
   "b4": "Push the attacked pawn forward, with an attack on the knight.",
   "e6": "Open the f8 bishop. Next ...Bb7 or ...Ba6, and ...c5."
  },
  "quiz": {
   "before": "b5",
   "q": "White played the slow e3. Your extra pawn on c4 is attacked by the f1 bishop. What do you do?",
   "mark": [
    "c4",
    "b5"
   ],
   "options": [
    {
     "san": "b5",
     "t": "b5, keeping the pawn",
     "why": "Right. With e3 White is too slow to punish this, and you stay a pawn up."
    },
    {
     "san": "Qa5",
     "t": "Qa5, the queen out",
     "why": "It doesn't really hold c4: Bxc4 wins the pawn back at once and White is better."
    },
    {
     "san": "Nd5",
     "t": "Nd5, centralising",
     "why": "After Bxc4 White has his pawn back and your knight just gets kicked."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "White will win the pawn back with Bxc4, so do not count on it. Your b4 pawn cramps the knight on a2. Play ...Bb7, ...Nbd7 and ...c5, and keep your queenside pawns solid.",
   "q": "What is your plan after ...e6?",
   "options": [
    "...Bb7, ...Nbd7 and ...c5",
    "...h5 and ...g5",
    "...Qb6 and ...Qxb2"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-slow",
  "group": "Against 2.c4: the Slav",
  "name": "Slow Slav: 4.e3 Bf5",
  "requires": [
   "d-slav"
  ],
  "moves": "d4 d5 c4 c6 Nf3 Nf6 e3 Bf5 Nc3 e6 Nh4 Bg6 Nxg6 hxg6",
  "from": 6,
  "why": {
   "Bf5": "e3 locked in White's own c1 bishop. Get yours out before you play ...e6.",
   "e6": "Now ...e6: the bishop is already outside the pawn chain.",
   "Bg6": "Step away from the knight. If White takes, you get the h-file.",
   "hxg6": "Take back towards the centre. The half-open h-file helps your rook later."
  },
  "quiz": {
   "before": "Bf5",
   "q": "White played e3, shutting in his own c1 bishop. What about yours?",
   "mark": [
    "c8",
    "f5"
   ],
   "options": [
    {
     "san": "Bf5",
     "t": "Bf5, out before ...e6",
     "why": "Right. The bishop is active on f5, and after ...e6 your pawns are solid."
    },
    {
     "san": "dxc4",
     "t": "dxc4, grabbing the pawn",
     "why": "After Bxc4 White wins it back with a free developing move, and your c8 bishop is still at home."
    },
    {
     "san": "b5",
     "t": "b5, grabbing space",
     "why": "This loosens your queenside: after cxd5 cxd5 Bxb5+ you just lose a pawn."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have the half-open h-file and two solid pawns on d5 and e6. Play ...Nbd7, ...Bd6 and castle (often short, sometimes long). Your rook may use the h-file.",
   "q": "What did you get for your bishop?",
   "options": [
    "The half-open h-file and a solid position",
    "An extra pawn",
    "A passed pawn on the queenside"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-slav-qc2",
  "group": "Against 2.c4: the Slav",
  "name": "Slav: 4.Qc2 dxc4 5.Qxc4 Bf5",
  "requires": [
   "d-slav"
  ],
  "moves": "d4 d5 c4 c6 Nf3 Nf6 Qc2 dxc4 Qxc4 Bf5",
  "from": 6,
  "why": {
   "dxc4": "Take the pawn: the queen has to spend another move taking it back.",
   "Bf5": "Develop the bishop outside the pawn chain, before ...e6."
  },
  "quiz": {
   "before": "Bf5",
   "q": "White's queen took back on c4. Which move develops and keeps your plan?",
   "mark": [
    "f5",
    "c8"
   ],
   "options": [
    {
     "san": "Bf5",
     "t": "Bf5, the bishop out",
     "why": "Right. The bishop is out, ...e6 comes next, and the queen on c4 is a target."
    },
    {
     "san": "c5",
     "t": "c5, hitting the centre",
     "why": "After dxc5 or d5 your pawns are loose, and the queen on c4 is well placed against them."
    },
    {
     "san": "e5",
     "t": "e5, striking in the centre",
     "why": "Too early: after dxe5 or Nxe5 you lose a pawn."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Play ...e6, ...Nbd7 and ...Be7, then castle. Kick the queen with ...Nbd7-b6 or ...Be6 when it helps you develop.",
   "q": "What is wrong with White moving the queen early?",
   "options": [
    "You can develop while you chase it",
    "It weakens White's king",
    "It blocks White's knights"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-slav-g3",
  "group": "Against 2.c4: the Slav",
  "name": "Slav: 4.g3 dxc4 5.Bg2 b5",
  "requires": [
   "d-slav"
  ],
  "moves": "d4 d5 c4 c6 Nf3 Nf6 g3 dxc4 Bg2 b5",
  "from": 6,
  "why": {
   "dxc4": "White's bishop goes to g2, not to c4, so the pawn is hard for him to win back.",
   "b5": "Keep the pawn. Next ...Bb7 blocks the g2 bishop's diagonal."
  },
  "quiz": {
   "before": "b5",
   "q": "You took on c4. White's bishop is on g2, on the long diagonal. How do you keep the extra pawn?",
   "mark": [
    "c4",
    "b5"
   ],
   "options": [
    {
     "san": "b5",
     "t": "b5, protecting c4",
     "why": "Right. You keep the pawn; next ...Bb7 shuts the g2 bishop out."
    },
    {
     "san": "Qb6",
     "t": "Qb6, hitting b2",
     "why": "The queen is exposed: White develops with Na3 or Nbd2 and wins c4 back with a better game."
    },
    {
     "san": "e5",
     "t": "e5, attacking the centre",
     "why": "After dxe5 or Nxe5 you lose a pawn."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Play ...Bb7 and ...e6, then ...Nbd7 and ...c5. White will try a4 to break your queenside: answer with ...b4 or ...a6.",
   "q": "Why is ...Bb7 useful here?",
   "options": [
    "It blocks the g2 bishop's long diagonal",
    "It attacks White's queen",
    "It defends your king"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-slav-nc3",
  "group": "Against 2.c4: the Slav",
  "name": "Slav: 3.Nc3 Nf6 4.e3 a6",
  "requires": [
   "d-slav"
  ],
  "moves": "d4 d5 c4 c6 Nc3 Nf6 e3 a6 Nf3 b5 b3 Bg4",
  "from": 4,
  "why": {
   "Nf6": "Develop and control e4.",
   "a6": "Prepare ...b5. After e3 White's bishop is shut in, so you can grab queenside space.",
   "b5": "Now two of your pawns attack c4. White has to defend it.",
   "Bg4": "The bishop comes out before ...e6 and pins the f3 knight."
  },
  "quiz": {
   "before": "a6",
   "q": "White played e3, shutting in his c1 bishop. What prepares ...b5 on the queenside?",
   "mark": [
    "a6",
    "b5"
   ],
   "options": [
    {
     "san": "a6",
     "t": "a6, preparing ...b5",
     "why": "Right. Now ...b5 is supported, and ...dxc4 with ...b5 is a real threat."
    },
    {
     "san": "b5",
     "t": "b5 at once",
     "why": "Without ...a6 the pawn is loose: after cxb5 cxb5 Bxb5+ you just lose a pawn."
    },
    {
     "san": "Qb6",
     "t": "Qb6, hitting b2",
     "why": "After c5 your queen is kicked and White gains space with tempo."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Play ...e6, ...Nbd7 and ...Bd6. If White plays c5, aim for ...e5 to break the centre.",
   "q": "What is the point of ...a6?",
   "options": [
    "It prepares ...b5",
    "It stops Bb5 forever",
    "It makes room for the king"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-slav-exch",
  "group": "Against 2.c4: the Slav",
  "name": "Exchange Slav: 3.cxd5 cxd5",
  "requires": [
   "d-slav"
  ],
  "moves": "d4 d5 c4 c6 cxd5 cxd5 Nc3 Nf6 Bf4 Nc6 e3 Bf5",
  "from": 4,
  "why": {
   "cxd5": "Take back with the pawn. The position is symmetrical and very solid.",
   "Nf6": "Develop and defend d5.",
   "Nc6": "Develop and put pressure on d4.",
   "Bf5": "Copy White: your bishop is as active as his."
  },
  "quiz": {
   "before": "Bf5",
   "q": "Everything is symmetrical. Which move develops your last minor piece actively?",
   "mark": [
    "f5",
    "c8"
   ],
   "options": [
    {
     "san": "Bf5",
     "t": "Bf5, mirroring White",
     "why": "Right. Your bishop is as active as White's, and ...e6 comes next."
    },
    {
     "san": "Qb6",
     "t": "Qb6, hitting b2",
     "why": "White answers Qb3 or Nb5 with a pull; your queen just wastes time."
    },
    {
     "san": "e5",
     "t": "e5, breaking at once",
     "why": "After dxe5 you have an isolated d5 pawn and no compensation."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Play ...e6, ...Be7 (or ...Bd6) and castle. The game is very equal: the side that uses the open c-file better usually wins.",
   "q": "Which file matters most in the Exchange Slav?",
   "options": [
    "The open c-file",
    "The h-file",
    "The a-file"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-london",
  "group": "Against the London",
  "name": "London: 2.Bf4 Nf6 3.e3 c5",
  "requires": [
   "d-trunk"
  ],
  "moves": "d4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6 Bg3 O-O Bd3 b6",
  "from": 2,
  "why": {
   "Nf6": "Develop and watch e4.",
   "c5": "Hit d4 at once. White's bishop has left the queenside, so b2 is less protected.",
   "Nc6": "More pressure on d4.",
   "e6": "Open the diagonal for your f8 bishop.",
   "Bd6": "Offer a trade of White's best piece, the London bishop.",
   "O-O": "King safe first.",
   "b6": "Prepare ...Bb7. After ...e6 that is the best diagonal for your c8 bishop."
  },
  "quiz": {
   "before": "c5",
   "q": "White played the London: Bf4 and e3. Which move hits his centre straight away?",
   "mark": [
    "d4",
    "c5"
   ],
   "options": [
    {
     "san": "c5",
     "t": "c5, hitting d4",
     "why": "Right. You attack d4 at once, and ...Nc6 and ...Qb6 can add pressure."
    },
    {
     "san": "Nh5",
     "t": "Nh5, chasing the bishop",
     "why": "Nh5?? just loses the knight: after e3 the queen on d1 sees h5, and Qxh5 takes it."
    },
    {
     "san": "e5",
     "t": "e5, attacking the bishop",
     "why": "This just gives a pawn: after dxe5 the knight has to move and White keeps the pawn."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Next ...Bb7, ...Qc7 and ...Rc8. If White plays Ne5, trade it or challenge it with ...Nd7. The breaks are ...c4 (space) or ...cxd4 and ...e5.",
   "q": "Why does Black play ...Bd6 against the London?",
   "options": [
    "To trade off White's strong f4 bishop",
    "To attack h2 at once",
    "To defend d5"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-london-nf3",
  "group": "Against the London",
  "name": "London: 4.Nf3 Nc6 5.Nbd2 cxd4",
  "requires": [
   "d-london"
  ],
  "moves": "d4 d5 Bf4 Nf6 e3 c5 Nf3 Nc6 Nbd2 cxd4 exd4 Bf5",
  "from": 6,
  "why": {
   "Nc6": "More pressure on d4.",
   "cxd4": "Trade on d4. After exd4 the c-file is half open for you and the c8 bishop can go to f5.",
   "Bf5": "The bishop goes to its best square. b7 is safe: White's c-pawn blocks his queen's way to b3."
  },
  "quiz": {
   "before": "Bf5",
   "q": "The pawns are traded. Your c8 bishop is still at home. What do you play?",
   "mark": [
    "c8",
    "f5"
   ],
   "options": [
    {
     "san": "Bf5",
     "t": "Bf5, the same diagonal as his bishop",
     "why": "Right. The bishop is active, and ...e6 comes next."
    },
    {
     "san": "e5",
     "t": "e5, hitting the bishop",
     "why": "After dxe5 or Bxe5 you just lose a pawn."
    },
    {
     "san": "Ne4",
     "t": "Ne4, jumping in",
     "why": "After Nxe4 dxe4 Ng5 your e4 pawn is a target that you must defend."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Play ...e6, ...Bd6 to trade bishops, then castle and ...Rc8 on the half-open c-file. If White plays Bb5, ...Qb6 or ...a6 asks him what he wants.",
   "q": "Which file opened for you after ...cxd4?",
   "options": [
    "The c-file",
    "The h-file",
    "The e-file"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-london-nc3",
  "group": "Against the London",
  "name": "London: 4.Nc3 cxd4 5.exd4 a6",
  "requires": [
   "d-london"
  ],
  "moves": "d4 d5 Bf4 Nf6 e3 c5 Nc3 cxd4 exd4 a6 Nf3 Nc6",
  "from": 6,
  "why": {
   "cxd4": "Take on d4: the c3 knight blocks White's c-pawn, so he can't take back with it.",
   "a6": "Stop Nb5, which would jump to c7 or d6.",
   "Nc6": "Develop and hit d4 again. Next ...Bg4 or ...Bf5."
  },
  "quiz": {
   "before": "a6",
   "q": "White's knight wants to jump to b5, then c7 or d6. How do you stop it?",
   "mark": [
    "b5",
    "c7"
   ],
   "options": [
    {
     "san": "a6",
     "t": "a6, covering b5",
     "why": "Right. One small pawn move and the knight never gets to b5."
    },
    {
     "san": "Nc6",
     "t": "Nc6, developing",
     "why": "Natural, but Nb5 hits c7 and d6 at once and you have to defend."
    },
    {
     "san": "e6",
     "t": "e6, solid",
     "why": "Then Nb5 comes anyway: the knight hits c7 and d6 and you have to give ground."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Play ...Bg4 or ...Bf5, then ...e6 and ...Bd6. White's d4 pawn is the target: blockade it and pile up on it.",
   "q": "What is White's weakness here?",
   "options": [
    "The d4 pawn, which needs defending",
    "His king",
    "His a-pawn"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-nf3",
  "group": "Against quiet systems",
  "name": "2.Nf3 Nf6",
  "requires": [
   "d-trunk"
  ],
  "moves": "d4 d5 Nf3 Nf6",
  "from": 2,
  "why": {
   "Nf6": "Develop and control e4. Against 3.c4 you play ...c6 (the Slav); against 3.Bf4, ...c5 (the London plan)."
  },
  "quiz": {
   "before": "Nf6",
   "q": "White played 2.Nf3. Which move develops and controls e4?",
   "mark": [
    "e4",
    "f6"
   ],
   "options": [
    {
     "san": "Nf6",
     "t": "Nf6, the natural move",
     "why": "Right. The knight controls e4, and you can choose your setup after White's next move."
    },
    {
     "san": "f5",
     "t": "f5, a Stonewall at once",
     "why": "This weakens e5 and your king. White answers g3, Bg2 and Ne5 with a pull."
    },
    {
     "san": "e5",
     "t": "e5, a gambit",
     "why": "After dxe5 you are simply a pawn down."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Against 3.c4: 3...c6, the Slav. Against 3.Bf4: 3...c5 and ...Nc6. Against 3.e3 (the Colle): 3...Bf5.",
   "q": "Against 3.e3, where does your c8 bishop go?",
   "options": [
    "f5, before ...e6",
    "b7, after ...b6",
    "It stays at home"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-colle",
  "group": "Against quiet systems",
  "name": "Colle: 3.e3 Bf5",
  "requires": [
   "d-nf3"
  ],
  "moves": "d4 d5 Nf3 Nf6 e3 Bf5 Bd3 e6 Bxf5 exf5 Qd3 Qc8",
  "from": 4,
  "why": {
   "Bf5": "e3 locks in White's c1 bishop. Get yours out first.",
   "e6": "Guard d5 and open the f8 bishop. If Bxf5, you take back with the pawn.",
   "exf5": "The f5 pawn controls e4, and the e-file is half open for your rook.",
   "Qc8": "Defend f5 and b7 with one move."
  },
  "quiz": {
   "before": "Qc8",
   "q": "White's queen attacks f5 and can go to b5 or b3 to hit b7. How do you hold both?",
   "mark": [
    "f5",
    "b7"
   ],
   "options": [
    {
     "san": "Qc8",
     "t": "Qc8, guarding both",
     "why": "Right. The queen protects f5 and b7 together. Next ...c6, ...Bd6 and castle."
    },
    {
     "san": "g6",
     "t": "g6, defending f5",
     "why": "Then Qb5+ is check and also hits b7, so you lose a pawn. White is better."
    },
    {
     "san": "b6",
     "t": "b6, so b7 can't be taken",
     "why": "But f5 is left alone: Qxf5 wins a clean pawn."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Play ...c6, ...Bd6, ...Nbd7 and castle. Your f5 pawn stops e4, so White's Colle plan is blunted. A knight on e4 is often strong.",
   "q": "What does your f5 pawn do?",
   "options": [
    "It stops White's e3-e4 push",
    "It attacks White's king",
    "It is a passed pawn"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-colle-c4",
  "group": "Against quiet systems",
  "name": "Colle with 4.c4: e6 and c6",
  "requires": [
   "d-colle"
  ],
  "moves": "d4 d5 Nf3 Nf6 e3 Bf5 c4 e6 Nc3 c6 Nh4 Bg6",
  "from": 6,
  "why": {
   "e6": "Guard d5. The bishop is already outside.",
   "c6": "Now a Slow Slav position: solid pawns on c6, d5 and e6.",
   "Bg6": "Step away from the knight. If he takes, you get the h-file."
  },
  "quiz": {
   "before": "Bg6",
   "q": "The knight on h4 attacks your bishop. What do you play?",
   "mark": [
    "f5",
    "h4"
   ],
   "options": [
    {
     "san": "Bg6",
     "t": "Bg6, staying on the diagonal",
     "why": "Right. If Nxg6 hxg6 you get the half-open h-file, as in the Slow Slav."
    },
    {
     "san": "Qb6",
     "t": "Qb6, hitting b2",
     "why": "Nxf5 exf5, and c5 kicks your queen: White gains time and the bishop pair."
    },
    {
     "san": "Bd6",
     "t": "Bd6, ignoring it",
     "why": "Nxf5 exf5 gives White the bishop pair and damages your pawns."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Same as the Slow Slav: ...Nbd7, ...Bd6 and castle. Use the h-file if White takes on g6.",
   "q": "If Nxg6 hxg6, which file opens for you?",
   "options": [
    "The h-file",
    "The e-file",
    "The c-file"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-stonewall",
  "group": "Against quiet systems",
  "name": "2.e3: White's Stonewall",
  "requires": [
   "d-trunk"
  ],
  "moves": "d4 d5 e3 Nf6 Bd3 c5 c3 Nc6 f4 Bg4 Nf3 e6",
  "from": 2,
  "why": {
   "Nf6": "Develop and control e4.",
   "c5": "Hit d4 right away.",
   "Nc6": "More pressure on d4.",
   "Bg4": "Bishop out before ...e6. When the knight comes to f3 it is pinned and can't easily jump to e5.",
   "e6": "Open the f8 bishop. Next ...Bd6 and castle."
  },
  "quiz": {
   "before": "Bg4",
   "q": "White built the Stonewall: c3, d4, e3, f4. Your c8 bishop is still at home. What do you play?",
   "mark": [
    "g4",
    "c8"
   ],
   "options": [
    {
     "san": "Bg4",
     "t": "Bg4, outside the pawn chain",
     "why": "Right. The bishop gets out before ...e6. When the knight comes to f3, it is pinned and can't easily jump to e5."
    },
    {
     "san": "e6",
     "t": "e6 first",
     "why": "Then the c8 bishop is locked in behind your own pawns."
    },
    {
     "san": "Ne4",
     "t": "Ne4, jumping in at once",
     "why": "After Bxe4 dxe4 White plays d5, hits your knight and goes after the e4 pawn. You lose your good start."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "White's weakness is e4 and his dark squares. Play ...Bd6, castle, then ...Ne4 or ...Qc7. Trade your bishop for the knight on f3 if White wants to put it on e5.",
   "q": "Which square is weak in White's Stonewall?",
   "options": [
    "e4",
    "h2",
    "a3"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-bdg",
  "group": "Against quiet systems",
  "name": "Blackmar-Diemer: 2.e4 dxe4",
  "requires": [
   "d-trunk"
  ],
  "moves": "d4 d5 e4 dxe4 Nc3 Nf6 f3 exf3 Nxf3 g6 Bc4 Bg7 O-O O-O",
  "from": 2,
  "why": {
   "dxe4": "Take the pawn. White gambits it for quick development.",
   "Nf6": "Develop and protect the e4 pawn.",
   "exf3": "Take again: after Nxf3 you are a clean pawn up.",
   "g6": "Bishop to g7, on the long diagonal. Your king will be safe behind it.",
   "Bg7": "Develop the bishop. It backs up the knight and your king.",
   "O-O": "King safe. Now you are a pawn up with a solid position."
  },
  "quiz": {
   "before": "exf3",
   "q": "White offers a second pawn with f3. What do you do?",
   "mark": [
    "e4",
    "f3"
   ],
   "options": [
    {
     "san": "exf3",
     "t": "exf3, take it",
     "why": "Right. Taking is safe: you are a pawn up, and ...g6 and ...Bg7 keep your king safe."
    },
    {
     "san": "e3",
     "t": "e3, keeping the pawn alive",
     "why": "The pawn on e3 just drops: Bxe3 and White has a strong centre for free."
    },
    {
     "san": "e5",
     "t": "e5, hitting back",
     "why": "After dxe5 the queens come off and your e4 pawn falls: White is better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are a pawn up. Play ...Nc6 or ...c5 to attack d4, and trade pieces. White hopes for an attack on f7: keep your king tucked behind g7.",
   "q": "What should you do when a pawn up?",
   "options": [
    "Trade pieces and keep the position safe",
    "Attack at all costs",
    "Give the pawn back at once"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-jobava",
  "group": "Against quiet systems",
  "name": "Jobava London: 2.Nc3 Nf6 3.Bf4 e6",
  "requires": [
   "d-trunk"
  ],
  "moves": "d4 d5 Nc3 Nf6 Bf4 e6 Nb5 Na6 e3 c6 Nc3 Be7",
  "from": 2,
  "why": {
   "Nf6": "Develop and control e4.",
   "e6": "Solid: guard d5 and open the f8 bishop.",
   "Na6": "Cover c7 from the Nb5 jump.",
   "c6": "Kick the knight back.",
   "Be7": "Develop and castle next. Your knight goes from a6 to c7 later."
  },
  "quiz": {
   "before": "Na6",
   "q": "White's knight on b5 threatens Nxc7+. How do you cover c7?",
   "mark": [
    "c7",
    "b5"
   ],
   "options": [
    {
     "san": "Na6",
     "t": "Na6, guarding c7",
     "why": "Right. The knight guards c7, and ...c6 kicks White's knight next."
    },
    {
     "san": "e5",
     "t": "e5, counterattacking",
     "why": "After dxe5 you lose a pawn, and c7 is still weak."
    },
    {
     "san": "c5",
     "t": "c5, counterattacking",
     "why": "Nc7+ forks your king and rook, and ...Qxc7 Bxc7 costs your queen."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Castle, then ...Nc7 and ...c5 or ...b6. White's knight has wasted moves: you are fine.",
   "q": "Why is Na6 not a bad square here?",
   "options": [
    "It can come back to c7 later",
    "It attacks White's king",
    "It wins a pawn"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-veresov",
  "group": "Against quiet systems",
  "name": "Veresov: 2.Nc3 Nf6 3.Bg5 Nbd7",
  "requires": [
   "d-jobava"
  ],
  "moves": "d4 d5 Nc3 Nf6 Bg5 Nbd7 Nf3 h6 Bh4 e6",
  "from": 4,
  "why": {
   "Nbd7": "Defend the f6 knight, so Bxf6 doesn't damage your pawns.",
   "h6": "Ask the bishop what it wants.",
   "e6": "Solid: next ...Be7 and castle."
  },
  "quiz": {
   "before": "Nbd7",
   "q": "White attacks your knight with Bg5. How do you keep your pawns healthy if he takes on f6?",
   "mark": [
    "f6",
    "g5"
   ],
   "options": [
    {
     "san": "Nbd7",
     "t": "Nbd7, so you take back with a knight",
     "why": "Right. After Bxf6 Nxf6 your pawns stay healthy."
    },
    {
     "san": "Ne4",
     "t": "Ne4, jumping out",
     "why": "After Nxe4 dxe4 your e4 pawn becomes a target (e3, Qc2, f3), and White is a bit better."
    },
    {
     "san": "e5",
     "t": "e5, a gambit",
     "why": "After dxe5 your f6 knight is attacked and White wins at least a pawn."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Play ...Be7, castle, then ...c5 or ...b6 and ...Bb7. White's knight on c3 blocks his own c-pawn.",
   "q": "What does the c3 knight block?",
   "options": [
    "White's c-pawn",
    "Your bishop",
    "White's queen"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-c4",
  "group": "Against 1.c4",
  "name": "1.c4 c6 2.Nf3 d5",
  "requires": [
   "d-trunk"
  ],
  "moves": "c4 c6 Nf3 d5 e3 Nf6 Nc3 e6",
  "from": 0,
  "why": {
   "c6": "Prepare ...d5, the same setup as the Slav and the Caro-Kann.",
   "d5": "Take the centre.",
   "Nf6": "Develop and guard d5.",
   "e6": "Solid: a Semi-Slav setup. Next ...Nbd7 and ...Bd6."
  },
  "quiz": {
   "before": "d5",
   "q": "You played 1...c6. Which move takes the centre now?",
   "mark": [
    "d5"
   ],
   "options": [
    {
     "san": "d5",
     "t": "d5, the centre",
     "why": "Right. Your pawns on c6 and d5 give a solid Slav-type centre."
    },
    {
     "san": "g5",
     "t": "g5, on the wing",
     "why": "This weakens your king and does nothing: White simply develops."
    },
    {
     "san": "Qa5",
     "t": "Qa5, the queen out",
     "why": "The queen comes out too early and gets chased."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "If White plays d4, it is a Slav, which you know. If not, play ...Nbd7, ...Bd6 and castle, then ...e5. Your bishop can also go to g4 if White plays b3.",
   "q": "What happens if White plays d4 later?",
   "options": [
    "It becomes a Slav, which you know",
    "You must change your plan completely",
    "You win a pawn"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-c4-e4",
  "group": "Against 1.c4",
  "name": "1.c4 c6 2.e4 d5",
  "requires": [
   "d-c4"
  ],
  "moves": "c4 c6 e4 d5 exd5 cxd5 cxd5 Nf6 Nc3 Nxd5",
  "from": 2,
  "why": {
   "d5": "Strike at once, like a Caro-Kann.",
   "cxd5": "Take back with the pawn.",
   "Nf6": "Develop first. You take back on d5 next move.",
   "Nxd5": "Win back your pawn. Your knight is in the centre."
  },
  "quiz": {
   "before": "Nf6",
   "q": "White took on d5 twice. How do you win your pawn back?",
   "mark": [
    "d5"
   ],
   "options": [
    {
     "san": "Nf6",
     "t": "Nf6, develop and take later",
     "why": "Right. The d5 pawn can't be held; you take it back with the knight next move."
    },
    {
     "san": "Bf5",
     "t": "Bf5, developing",
     "why": "After Bb5+ or Nc3 you can't win d5 back: you are a pawn down."
    },
    {
     "san": "e5",
     "t": "e5, a big centre",
     "why": "White keeps the extra d5 pawn with Nc3 and Bb5+."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Taking with the queen at once lets Nc3 chase it, so the knight takes instead. Play ...Nc6, ...e6 or ...g6, and develop. White's d-pawn may become isolated.",
   "q": "What did you avoid by not taking with the queen?",
   "options": [
    "Losing time when the queen is chased",
    "Losing a pawn",
    "A checkmate"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-c4-nc3",
  "group": "Against 1.c4",
  "name": "1.c4 c6 2.Nc3 d5",
  "requires": [
   "d-c4"
  ],
  "moves": "c4 c6 Nc3 d5 cxd5 cxd5 d4 Nf6 Bf4 Nc6",
  "from": 2,
  "why": {
   "d5": "Take the centre.",
   "cxd5": "Take back with the pawn: an Exchange Slav.",
   "Nf6": "Develop and guard d5.",
   "Nc6": "Develop and press on d4. Next ...Bf5 and ...e6."
  },
  "quiz": {
   "before": "Nc6",
   "q": "It is an Exchange Slav. Which move develops and presses on d4?",
   "mark": [
    "d4",
    "c6"
   ],
   "options": [
    {
     "san": "Nc6",
     "t": "Nc6, developing",
     "why": "Right. Next ...Bf5 and ...e6: easy equality."
    },
    {
     "san": "Bg4",
     "t": "Bg4, pinning",
     "why": "Nothing is pinned yet: f3 hits your bishop, and Qb3 goes after b7."
    },
    {
     "san": "e5",
     "t": "e5, hitting the bishop",
     "why": "After dxe5 or Bxe5 you lose a pawn."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Play ...Bf5, ...e6, ...Be7 or ...Bd6, and castle. Fight for the open c-file.",
   "q": "Which file is open in this structure?",
   "options": [
    "The c-file",
    "The e-file",
    "The h-file"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-c4-b3",
  "group": "Against 1.c4",
  "name": "1.c4 c6 2.Nf3 d5 3.b3 Bg4",
  "requires": [
   "d-c4"
  ],
  "moves": "c4 c6 Nf3 d5 b3 Bg4 Bb2 e6",
  "from": 4,
  "why": {
   "Bg4": "Bishop out before ...e6, attacking the f3 knight.",
   "e6": "Solid centre. Next ...Nd7, ...Ngf6 and ...Bd6."
  },
  "quiz": {
   "before": "Bg4",
   "q": "White plays quietly with b3. Your c8 bishop is still at home. What do you play?",
   "mark": [
    "c8",
    "g4"
   ],
   "options": [
    {
     "san": "Bg4",
     "t": "Bg4, out and attacking",
     "why": "Right. Bishop outside the pawn chain, then ...e6."
    },
    {
     "san": "e5",
     "t": "e5, a big centre",
     "why": "The e5 pawn is loose: Nxe5 wins it."
    },
    {
     "san": "g5",
     "t": "g5, on the wing",
     "why": "This weakens your king and does nothing for the centre."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Play ...Nd7, ...Ngf6, ...Bd6 and castle. A solid, comfortable setup.",
   "q": "Why bring the bishop out before ...e6?",
   "options": [
    "After ...e6 it would be locked in",
    "To win a pawn",
    "To defend the king"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-reti",
  "group": "Against 1.Nf3 and others",
  "name": "1.Nf3 d5 2.g3",
  "requires": [
   "d-trunk"
  ],
  "moves": "Nf3 d5 g3 Nf6 Bg2 c6 O-O Bg4 d3 Nbd7 Nbd2 e5",
  "from": 0,
  "why": {
   "d5": "Take the centre.",
   "Nf6": "Develop.",
   "c6": "Blunt the g2 bishop and protect d5.",
   "Bg4": "Bishop out, attacking the knight.",
   "Nbd7": "Develop and support ...e5.",
   "e5": "Grab the whole centre: pawns on c6, d5 and e5."
  },
  "quiz": {
   "before": "c6",
   "q": "White's bishop on g2 aims along the long diagonal at your queenside. How do you blunt it?",
   "mark": [
    "b7",
    "g2"
   ],
   "options": [
    {
     "san": "c6",
     "t": "c6, a wall on the diagonal",
     "why": "Right. The c6 pawn blocks the bishop and protects d5."
    },
    {
     "san": "d4",
     "t": "d4, grabbing space",
     "why": "The pawn is over-extended: c3 or e3 attacks it and it becomes a target."
    },
    {
     "san": "e5",
     "t": "e5, a big centre",
     "why": "Not yet: Nxe5 just wins the pawn."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have the big centre. Play ...Bd6 and castle. White will try e4 or c4 to attack it: keep your pawns protected.",
   "q": "Who has more centre after ...e5?",
   "options": [
    "You",
    "White",
    "Equal"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-reti-c4",
  "group": "Against 1.Nf3 and others",
  "name": "1.Nf3 d5 2.c4 c6",
  "requires": [
   "d-reti"
  ],
  "moves": "Nf3 d5 c4 c6 e3 Nf6 Nc3 e6 b3 Nbd7",
  "from": 2,
  "why": {
   "c6": "Protect d5 with a pawn, as in the Slav.",
   "Nf6": "Develop.",
   "e6": "Solid centre.",
   "Nbd7": "Develop, then ...Bd6 and castle."
  },
  "quiz": {
   "before": "Nbd7",
   "q": "Which move gets ready for ...e5 later?",
   "mark": [
    "b8",
    "d7"
   ],
   "options": [
    {
     "san": "Nbd7",
     "t": "Nbd7, the knight",
     "why": "Right. Next ...Bd6, castle and ...e5."
    },
    {
     "san": "b5",
     "t": "b5, grabbing space",
     "why": "cxb5 cxb5 Nxb5: you just lose a pawn."
    },
    {
     "san": "e5",
     "t": "e5 at once",
     "why": "Not ready: Nxe5 wins a pawn."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Play ...Bd6, castle, then ...e5. A Semi-Slav setup: solid and easy.",
   "q": "Which pawn push frees your game here?",
   "options": [
    "...e5",
    "...h5",
    "...a5"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-bird",
  "group": "Against 1.Nf3 and others",
  "name": "Bird: 1.f4 d5",
  "requires": [
   "d-trunk"
  ],
  "moves": "f4 d5 Nf3 Nf6 e3 g6 Be2 Bg7 O-O O-O",
  "from": 0,
  "why": {
   "d5": "Take the centre.",
   "Nf6": "Develop.",
   "g6": "Fianchetto: the g7 bishop goes to the long diagonal.",
   "Bg7": "The bishop on the long diagonal.",
   "O-O": "King safe. Next ...c5 and ...Nc6."
  },
  "quiz": {
   "before": "g6",
   "q": "White played 1.f4. Which move prepares a strong home for your dark-squared bishop?",
   "mark": [
    "g7",
    "e5"
   ],
   "options": [
    {
     "san": "g6",
     "t": "g6, a bishop to g7",
     "why": "Right. The bishop goes to g7 on the long diagonal. With ...d5 and ...Nf6 you control e4, the square 1.f4 weakened."
    },
    {
     "san": "e5",
     "t": "e5, a gambit",
     "why": "fxe5 and you are simply a pawn down."
    },
    {
     "san": "b5",
     "t": "b5, grabbing space",
     "why": "The pawn is loose: a4 or Bxb5 attacks it."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Play ...c5 and ...Nc6, then ...d4 or ...b6. Your g7 bishop is strong on the long diagonal.",
   "q": "What did 1.f4 weaken?",
   "options": [
    "The e4 square and the diagonal to his king",
    "Your king",
    "White's queenside"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-larsen",
  "group": "Against 1.Nf3 and others",
  "name": "Larsen: 1.b3 e5",
  "requires": [
   "d-trunk"
  ],
  "moves": "b3 e5 Bb2 Nc6 e3 d5 Bb5 Bd6",
  "from": 0,
  "why": {
   "e5": "Take the centre and block the b2 bishop's diagonal.",
   "Nc6": "Protect e5.",
   "d5": "Two pawns in the centre.",
   "Bd6": "Protect e5 again. Next ...Nge7 or ...f6."
  },
  "quiz": {
   "before": "e5",
   "q": "White's bishop goes to b2 to hit the long diagonal. Which move blocks it at once?",
   "mark": [
    "e5"
   ],
   "options": [
    {
     "san": "e5",
     "t": "e5, in its way",
     "why": "Right. Your e5 pawn blocks the b2 bishop and takes the centre."
    },
    {
     "san": "b5",
     "t": "b5, copying",
     "why": "A loose pawn: e4 and Bxb5 or a4 hit it."
    },
    {
     "san": "g5",
     "t": "g5, on the wing",
     "why": "This weakens your king and does nothing for the centre."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have the centre. Play ...Nge7, castle, and ...f6 if needed to hold e5.",
   "q": "What does your e5 pawn block?",
   "options": [
    "The b2 bishop",
    "The f1 bishop",
    "The queen"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-e3",
  "group": "Against 1.Nf3 and others",
  "name": "1.e3 d5",
  "requires": [
   "d-trunk"
  ],
  "moves": "e3 d5 d4 Nf6",
  "from": 0,
  "why": {
   "d5": "Take the centre. If White plays d4 next, it is a Colle or Stonewall, which you know.",
   "Nf6": "Develop. Next ...c5 or ...Bf5, as against 2.e3."
  },
  "quiz": {
   "before": "d5",
   "q": "White opened quietly with 1.e3. Which move takes the centre?",
   "mark": [
    "d5"
   ],
   "options": [
    {
     "san": "d5",
     "t": "d5, the centre",
     "why": "Right. Same setup as always: a pawn on d5, then ...Nf6 and the bishop out."
    },
    {
     "san": "b5",
     "t": "b5, grabbing space",
     "why": "The pawn is loose: Bxb5 just takes it."
    },
    {
     "san": "g5",
     "t": "g5, on the wing",
     "why": "This weakens your king and does nothing for the centre."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "If White plays d4, it becomes the 2.e3 system: ...c5, ...Nc6, ...Bg4. If he plays b3 or g3, develop with ...Nf6, ...Bf5 or ...Bg4, and ...e6.",
   "q": "What do you do if White plays d4 next?",
   "options": [
    "Use your plan against 2.e3",
    "Start a new plan",
    "Play ...e5 at once"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-g3",
  "group": "Against 1.Nf3 and others",
  "name": "1.g3 d5",
  "requires": [
   "d-reti"
  ],
  "moves": "g3 d5 Bg2 Nf6 Nf3 c6 O-O Bg4",
  "from": 0,
  "why": {
   "d5": "Take the centre.",
   "Nf6": "Develop.",
   "c6": "Blunt the g2 bishop and protect d5.",
   "Bg4": "Bishop out, attacking the knight. Same as against 1.Nf3."
  },
  "quiz": {
   "before": "Nf6",
   "q": "White's bishop is on g2. Which move develops and keeps your centre solid?",
   "mark": [
    "f6",
    "d5"
   ],
   "options": [
    {
     "san": "Nf6",
     "t": "Nf6, developing",
     "why": "Right. Then ...c6 and ...Bg4, the same setup as against 1.Nf3."
    },
    {
     "san": "d4",
     "t": "d4, grabbing space",
     "why": "The pawn is over-extended: e3 or c3 hits it."
    },
    {
     "san": "g5",
     "t": "g5, on the wing",
     "why": "This weakens your king and does nothing for the centre."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Same as against 1.Nf3: ...c6, ...Bg4, ...Nbd7 and ...e5 for the big centre.",
   "q": "Which setup do you use against 1.g3?",
   "options": [
    "The same as against 1.Nf3",
    "A kingside attack",
    "...b5 and ...Bb7"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-nf3-c4",
  "group": "Against quiet systems",
  "name": "2.Nf3 Nf6 3.c4: back to the Slav",
  "requires": [
   "d-nf3"
  ],
  "moves": "d4 d5 Nf3 Nf6 c4 c6",
  "from": 4,
  "why": {
   "c6": "Protect d5 with a pawn. This is a Slav position, only reached in another order."
  },
  "quiz": {
   "before": "c6",
   "q": "White played 3.c4 and attacks d5. How do you hold it?",
   "mark": [
    "d5",
    "c4"
   ],
   "options": [
    {
     "san": "c6",
     "t": "...c6, the Slav",
     "why": "Right. d5 is protected by a pawn, and your c8 bishop can still come to f5 or g4. Same as your Slav lines."
    },
    {
     "san": "Bf5",
     "t": "...Bf5 first",
     "why": "After cxd5 Nxd5 Qb3! White attacks b7 and d5 together. White is better."
    },
    {
     "san": "Nc6",
     "t": "...Nc6, developing",
     "why": "After cxd5 Nxd5 e4 your knights get kicked around. White is clearly better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "This is the Slav. Against 4.Nc3, play 4...dxc4 like in your Slav main line. Against 4.e3, play 4...Bf5.",
   "q": "Which opening is this now?",
   "options": [
    "The Slav",
    "The London",
    "The Catalan"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-nf3-bf4",
  "group": "Against quiet systems",
  "name": "2.Nf3 Nf6 3.Bf4: the London again",
  "requires": [
   "d-nf3"
  ],
  "moves": "d4 d5 Nf3 Nf6 Bf4 c5 e3 Nc6 Nbd2 cxd4 exd4 Bf5",
  "from": 4,
  "why": {
   "c5": "Hit d4 at once, the same plan as against the London.",
   "Nc6": "Add a second attacker on d4.",
   "cxd4": "Take. If White takes back with the e-pawn, his f4 bishop has less support.",
   "Bf5": "Your bishop gets out before ...e6. It is as active as White's bishop."
  },
  "quiz": {
   "before": "Bf5",
   "q": "The centre is open and your c8 bishop is still at home. What is the best square for it?",
   "mark": [
    "c8",
    "f5"
   ],
   "options": [
    {
     "san": "Bf5",
     "t": "...Bf5, outside the pawns",
     "why": "Right. The bishop is active, then ...e6 closes the door behind it. Equal."
    },
    {
     "san": "Ne4",
     "t": "...Ne4, jumping in",
     "why": "After Nxe4 dxe4 your e4 pawn is weak and White gets the better game."
    },
    {
     "san": "e5",
     "t": "...e5, a pawn break",
     "why": "After dxe5 you have just lost a pawn."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Same plan as in your London lines: ...e6, ...Bd6 to trade White's good bishop, and castle. Later ...Qb6 can hit b2.",
   "q": "Why do you play ...c5 against the London?",
   "options": [
    "To attack d4",
    "To open the h-file",
    "To trap the bishop"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-nf3-g3",
  "group": "Against quiet systems",
  "name": "2.Nf3 Nf6 3.g3",
  "requires": [
   "d-nf3"
  ],
  "moves": "d4 d5 Nf3 Nf6 g3 c6 Bg2 Bf5 O-O e6 c4 Be7",
  "from": 4,
  "why": {
   "c6": "A solid Slav setup. It blunts the g2 bishop on the long diagonal.",
   "Bf5": "Get the bishop out before ...e6, as in all your Slav lines.",
   "e6": "Free your f8 bishop. Your pawns on c6, d5 and e6 make a strong wall.",
   "Be7": "Develop and get ready to castle. Equal."
  },
  "quiz": {
   "before": "Bf5",
   "q": "White's bishop is on g2. Your c8 bishop is still at home. What do you play?",
   "mark": [
    "c8",
    "g2"
   ],
   "options": [
    {
     "san": "Bf5",
     "t": "...Bf5, active",
     "why": "Right. The bishop is outside your pawns before ...e6. If Nh4 hits it, go back to e6 or g6."
    },
    {
     "san": "Na6",
     "t": "...Na6, odd development",
     "why": "After c4 the knight on a6 does little, and you have no good plan."
    },
    {
     "san": "e5",
     "t": "...e5, at once",
     "why": "After dxe5 you have lost a pawn for nothing."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Castle, then ...Nbd7 and ...h6 to keep your bishop. If White plays Nh4, move the bishop to e4 or g6. This is a quiet, equal game.",
   "q": "If White plays Nh4 against your f5 bishop, what do you do?",
   "options": [
    "Move the bishop (e4 or g6)",
    "Leave it to be taken",
    "Play ...g5"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-nf3-bg5",
  "group": "Against quiet systems",
  "name": "2.Nf3 Nf6 3.Bg5 (the Torre)",
  "requires": [
   "d-nf3"
  ],
  "moves": "d4 d5 Nf3 Nf6 Bg5 e6 e3 c5 c3 Qb6 Qb3 Nc6 Nbd2 Bd7",
  "from": 4,
  "why": {
   "e6": "Hold d5 and free your bishop. A pin on f6 is not dangerous now.",
   "c5": "Hit d4: your main plan against all these slow systems.",
   "Qb6": "White's bishop left c1, so b2 is weak. The queen hits b2 and backs up ...cxd4.",
   "Nc6": "Another attacker on d4.",
   "Bd7": "Develop and free c8 for the rook. Next ...Rc8 or ...cxd4 and ...Bd6."
  },
  "quiz": {
   "before": "Qb6",
   "q": "White's dark bishop is on g5, not on c1. Which move uses that?",
   "mark": [
    "b2",
    "g5"
   ],
   "options": [
    {
     "san": "Qb6",
     "t": "...Qb6, hitting b2",
     "why": "Right. With the bishop gone from c1, b2 needs help. Equal, with easy play."
    },
    {
     "san": "Qa5",
     "t": "...Qa5, hitting c3",
     "why": "After Nbd2 the queen does little on a5, and b2 is safe. White is a little better."
    },
    {
     "san": "Ne4",
     "t": "...Ne4, attacking the bishop",
     "why": "Look at your queen on d8: after Bxd8 you lose it."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Pressure on d4 and b2: ...Qb6, ...Nc6, ...Bd7, ...Rc8. If White trades on f6, take back with the g-pawn. The game stays equal.",
   "q": "Why is b2 weak in the Torre?",
   "options": [
    "The c1 bishop left",
    "White castled long",
    "The knight is on d2"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-slav-main-qe2",
  "group": "Against 2.c4: the Slav",
  "name": "Main Slav: 9.Qe2",
  "requires": [
   "d-slav-main"
  ],
  "moves": "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4 O-O O-O Qe2 Bg6 Ne5 Nbd7 Nxg6 hxg6 Rd1 Qe7",
  "from": 16,
  "why": {
   "Bg6": "Step back before e4 hits the bishop. On g6 it is safe.",
   "Nbd7": "Challenge the knight that attacks your bishop. If it takes on g6, you take back with the h-pawn.",
   "hxg6": "Take back with the h-pawn. Your centre pawns stay where they are.",
   "Qe7": "Join the game: the queen backs up the ...e5 and ...c5 breaks and your rooks are connected."
  },
  "quiz": {
   "before": "Nbd7",
   "q": "White's knight on e5 attacks your bishop on g6. Which move deals with it best?",
   "mark": [
    "e5",
    "g6"
   ],
   "options": [
    {
     "san": "Nbd7",
     "t": "Nbd7, challenging the knight",
     "why": "Right. If Nxg6, hxg6 is fine for you. If Nxd7, Nxd7 and a pair is traded. Equal."
    },
    {
     "san": "Bxc3",
     "t": "Bxc3, trading the bishop",
     "why": "You give up your good bishop for a knight, and White gets a free game. White is clearly better."
    },
    {
     "san": "Nd5",
     "t": "Nd5, a knight to the centre",
     "why": "This ignores the knight on e5 and gives White a free hand in the centre. White is clearly better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "White traded his knight for your bishop and you keep a solid, equal game. Your breaks are ...c5 and ...e5. Watch a5: it cramps your queenside, so meet it with ...Rfd8 and ...c5.",
   "q": "Which break frees your game here?",
   "options": [
    "...c5 or ...e5",
    "...f5",
    "...g5"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-slav-main-nh4",
  "group": "Against 2.c4: the Slav",
  "name": "Main Slav: 9.Nh4",
  "requires": [
   "d-slav-main"
  ],
  "moves": "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4 O-O O-O Nh4 Nbd7 Nxf5 exf5 Qc2 g6",
  "from": 16,
  "why": {
   "Nbd7": "Develop and get ready for ...Bg6. If the knight takes on f5, your e-pawn takes back.",
   "exf5": "Take back with the e-pawn. The pawn on f5 stops e4 and the e-file is half open for you.",
   "g6": "Protect the f5 pawn and give your king some air."
  },
  "quiz": {
   "before": "Nbd7",
   "q": "White's knight on h4 attacks your bishop on f5. Which move is best?",
   "mark": [
    "h4",
    "f5"
   ],
   "options": [
    {
     "san": "Nbd7",
     "t": "Nbd7, developing",
     "why": "Right. If Nxf5, exf5 gives you a solid pawn on f5. Equal."
    },
    {
     "san": "Ne4",
     "t": "Ne4, a knight to the centre",
     "why": "This leaves White a free hand in the centre and your bishop in trouble. White is clearly better."
    },
    {
     "san": "Qa5",
     "t": "Qa5, hitting the c3 knight",
     "why": "The queen goes off to the side: White trades on f5 and you have gained nothing. White is a little better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Your pawn on f5 stops e4 and the position is equal. Play ...Nb6 to kick the bishop, then ...Qe7 and ...Rfe8. If White plays f3 and e4, take on e4 with the f-pawn.",
   "q": "What does your pawn on f5 do?",
   "options": [
    "It stops White playing e4",
    "It attacks White's king",
    "It blocks your own rook"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-slav-ne5",
  "group": "Against 2.c4: the Slav",
  "name": "Main Slav: 6.Ne5",
  "requires": [
   "d-slav-main"
  ],
  "moves": "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 Ne5 Nbd7 Nxc4 Qc7 g3 e5 dxe5 Nxe5 Bf4 Nfd7",
  "from": 10,
  "why": {
   "Nbd7": "Challenge the knight at once. If Nxd7, you take back with the knight.",
   "Qc7": "Get ready for ...e5, the break that frees your game.",
   "e5": "Strike in the centre before White plays e4.",
   "Nxe5": "Take back. The knight on e5 is well placed.",
   "Nfd7": "Add a defender to e5 so the bishop on f4 cannot win the knight."
  },
  "quiz": {
   "before": "Nbd7",
   "q": "White's knight on e5 attacks c6 and f7 and takes the centre. Which move is best?",
   "mark": [
    "e5",
    "d7"
   ],
   "options": [
    {
     "san": "Nbd7",
     "t": "Nbd7, challenging the knight",
     "why": "Right. The knight on e5 must go: if it takes on d7, you take back and keep developing. Equal."
    },
    {
     "san": "Nfd7",
     "t": "Nfd7, hitting the knight",
     "why": "This puts the knight on a poor square and leaves White's pieces a free hand. White is clearly better."
    },
    {
     "san": "Qa5",
     "t": "Qa5, hitting the c3 knight",
     "why": "This wastes time and White grabs the centre. White is clearly better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "White has a little more space, but your pieces are active and your knight on e5 is well guarded. Play ...Be7, castle and put a rook on d8. Trade pieces when you can.",
   "q": "Why is ...e5 a good break here?",
   "options": [
    "It opens lines for your pieces and trades White's centre pawn",
    "It attacks White's king",
    "It wins a pawn at once"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-slav-e3-bb7",
  "group": "Against 2.c4: the Slav",
  "name": "Slav with 5.e3: 8.Bxc4",
  "requires": [
   "d-slav-e3"
  ],
  "moves": "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 e3 b5 a4 b4 Na2 e6 Bxc4 Bb7 O-O Nbd7 Bd2 a5 Nc1 c5",
  "from": 14,
  "why": {
   "Bb7": "Develop the bishop on the long diagonal. It will hit f3 and the centre once ...c5 opens it.",
   "Nbd7": "Bring out the last knight. It also supports ...c5 and ...e5.",
   "a5": "Your b4 pawn is now protected for good, and the knight on a2 stays offside.",
   "c5": "The central break. Your pieces are active, so open the game."
  },
  "quiz": {
   "before": "Bb7",
   "q": "White won the pawn back with Bxc4. Which move is best?",
   "mark": [
    "c8",
    "b7"
   ],
   "options": [
    {
     "san": "Bb7",
     "t": "Bb7, on the long diagonal",
     "why": "Right. The bishop is ready for the long diagonal once ...c5 opens it. Equal."
    },
    {
     "san": "Ba6",
     "t": "Ba6, hitting the c4 bishop",
     "why": "White simply trades and your bishop leaves the long diagonal. White is a little better."
    },
    {
     "san": "Qd5",
     "t": "Qd5, hitting the c4 bishop",
     "why": "Look at your queen: after Nb4 or Bxd5 you lose it. White wins material."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "White lost time moving his queen's knight to a2 and back to c1, and you have space on the queenside. Play ...Be7, castle and keep your pawns on a5 and b4 solid. White will try Nb3 or e4 to challenge them.",
   "q": "Why is the pawn on b4 useful?",
   "options": [
    "It takes a3 and c3 away from White's pieces",
    "It attacks White's king",
    "It protects your king"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-slav-geller2",
  "group": "Against 2.c4: the Slav",
  "name": "Geller Gambit: 7.a4",
  "requires": [
   "d-slav-geller"
  ],
  "moves": "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 e4 b5 e5 Nd5 a4 e6 axb5 Nxc3 bxc3 cxb5 Ng5 Bb7",
  "from": 12,
  "why": {
   "e6": "Support the knight on d5 and open the way for your f8 bishop.",
   "Nxc3": "Trade off White's best piece. After bxc3 his pawn on c3 is weak and his queenside is torn.",
   "cxb5": "Take back with the c-pawn. You keep the extra pawn on b5.",
   "Bb7": "The bishop looks at the long diagonal and the e4 square."
  },
  "quiz": {
   "before": "Nxc3",
   "q": "White took on b5. Which move keeps your extra pawn and your good position?",
   "mark": [
    "d5",
    "c3"
   ],
   "options": [
    {
     "san": "Nxc3",
     "t": "Nxc3, trading knights",
     "why": "Right. After bxc3 cxb5 you are a clean pawn up. Black is clearly better."
    },
    {
     "san": "cxb5",
     "t": "cxb5, taking the pawn",
     "why": "After Nxb5 White wins the pawn back and your extra pawn is gone. White is a little better."
    },
    {
     "san": "Nb4",
     "t": "Nb4, a knight jump",
     "why": "The knight leaves the centre and White wins your c4 pawn back. White is clearly better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are a pawn up and White's pieces are aiming at h7 and f7. Meet Qh5 or Qg4 with ...g6 or ...h6, then ...Be7 and ...Bd5 to trade White's active pieces.",
   "q": "What do you do against Qh5?",
   "options": [
    "Play ...g6 and ...Be7",
    "Castle short",
    "Push the b-pawn"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-slow-bd2",
  "group": "Against 2.c4: the Slav",
  "name": "Slow Slav: after Nxg6 hxg6",
  "requires": [
   "d-slow"
  ],
  "moves": "d4 d5 c4 c6 Nf3 Nf6 e3 Bf5 Nc3 e6 Nh4 Bg6 Nxg6 hxg6 Bd2 Nbd7 cxd5 cxd5 Bd3 a6",
  "from": 14,
  "why": {
   "Nbd7": "Develop the last knight. Next ...Bd6 or ...Be7.",
   "cxd5": "Take back with the c-pawn. The c-file is open for your rook.",
   "a6": "Stop Nb5 and get ready for ...b5."
  },
  "quiz": {
   "before": "Nbd7",
   "q": "The h-file is half open for you. What is the best way to keep developing?",
   "mark": [
    "b8",
    "d7"
   ],
   "options": [
    {
     "san": "Nbd7",
     "t": "Nbd7, developing",
     "why": "Right. A calm move, and the position is equal."
    },
    {
     "san": "Ne4",
     "t": "Ne4, a knight jump",
     "why": "After Nxe4 dxe4 you have not gained anything and the pawn on e4 is weak. White is better."
    },
    {
     "san": "b5",
     "t": "b5, grabbing space",
     "why": "This weakens your queenside: after cxb5 White wins a pawn. White is clearly better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "The position is equal. Play ...Be7, ...Rc8 and ...Nb6, and keep your king flexible. If White plays g4, answer with ...g5.",
   "q": "What do you play against g4?",
   "options": [
    "...g5",
    "...h5",
    "...Ng4"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-slow-bd3",
  "group": "Against 2.c4: the Slav",
  "name": "Slow Slav: 6.Bd3",
  "requires": [
   "d-slow"
  ],
  "moves": "d4 d5 c4 c6 Nf3 Nf6 e3 Bf5 Nc3 e6 Bd3 Bg6 O-O Nbd7 h3 Be7 Bxg6 hxg6 Qd3 O-O",
  "from": 10,
  "why": {
   "Bg6": "Step back and offer a trade of White's good bishop.",
   "Nbd7": "Develop and cover e5.",
   "Be7": "Get ready to castle.",
   "hxg6": "Take back with the h-pawn. Your centre stays solid.",
   "O-O": "King safe. Next ...Re8 and ...c5 or ...e5."
  },
  "quiz": {
   "before": "Bg6",
   "q": "White's bishop on d3 faces your bishop on f5. What is your best move?",
   "mark": [
    "d3",
    "f5"
   ],
   "options": [
    {
     "san": "Bg6",
     "t": "Bg6, stepping back",
     "why": "Right. If White trades, you take back with the h-pawn and are fine. Equal."
    },
    {
     "san": "Bd6",
     "t": "Bd6, developing",
     "why": "This lets White take on f5 with Bxf5, and your pawns get worse. White is better."
    },
    {
     "san": "Nh5",
     "t": "Nh5, a knight jump",
     "why": "The knight goes to the edge, away from the centre. White is clearly better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Your structure is solid and the game is equal. Aim for ...c5 or ...e5. If White plays e4, take on e4 and trade pieces.",
   "q": "What do you do if White plays e4?",
   "options": [
    "Take on e4 and trade pieces",
    "Ignore it",
    "Push ...d4"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-slav-exch-nf3",
  "group": "Against 2.c4: the Slav",
  "name": "Exchange Slav: 7.Nf3",
  "requires": [
   "d-slav-exch"
  ],
  "moves": "d4 d5 c4 c6 cxd5 cxd5 Nc3 Nf6 Bf4 Nc6 e3 Bf5 Nf3 e6 Qb3 Bb4 Ne5 Bxc3+ bxc3 O-O",
  "from": 12,
  "why": {
   "e6": "Free your f8 bishop and guard d5.",
   "Bb4": "Pin the knight on c3 so White cannot easily use it.",
   "Bxc3+": "Take the knight: bxc3 leaves White's c3 pawn weak.",
   "O-O": "King safe first. Your pawns on d5 and e6 are solid."
  },
  "quiz": {
   "before": "Bb4",
   "q": "White's queen on b3 attacks your d5 and b7 pawns. Which move is best?",
   "mark": [
    "f8",
    "b4"
   ],
   "options": [
    {
     "san": "Bb4",
     "t": "Bb4, pinning the knight",
     "why": "Right. The knight on c3 guards d5, and the pin wins you time. Equal."
    },
    {
     "san": "Na5",
     "t": "Na5, hitting the queen",
     "why": "The knight leaves the centre and White's pieces take the best squares. White is clearly better."
    },
    {
     "san": "Qd7",
     "t": "Qd7, defending",
     "why": "The queen gets in the way of your own pieces and White plays Ne5. White is clearly better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "White has two bishops, but his pawn on c3 is weak and you have a healthy position. If White takes on c6, retake with the b-pawn and play ...c5. Aim at c3 with ...Rc8 and ...Ne4.",
   "q": "Why is the pawn on c3 a target?",
   "options": [
    "It has no pawn behind it to guard it",
    "It is a passed pawn",
    "It blocks the queen"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-slav-exch-qb3",
  "group": "Against 2.c4: the Slav",
  "name": "Exchange Slav: 7.Qb3",
  "requires": [
   "d-slav-exch"
  ],
  "moves": "d4 d5 c4 c6 cxd5 cxd5 Nc3 Nf6 Bf4 Nc6 e3 Bf5 Qb3 Na5 Qa4+ Bd7 Qc2 e6",
  "from": 12,
  "why": {
   "Na5": "Hit the queen and guard b7 by chasing the queen away.",
   "Bd7": "Block the check. The knight on f6 guards the bishop.",
   "e6": "Close the centre and open your f8 bishop."
  },
  "quiz": {
   "before": "Na5",
   "q": "White's queen on b3 hits your b7 pawn. Which move is best?",
   "mark": [
    "a5",
    "b3"
   ],
   "options": [
    {
     "san": "Na5",
     "t": "Na5, hitting the queen",
     "why": "Right. The queen must move and you have gained time. Equal."
    },
    {
     "san": "Nb4",
     "t": "Nb4, hitting c2",
     "why": "The knight is lost to Qxb4. White wins a piece."
    },
    {
     "san": "b6",
     "t": "b6, defending",
     "why": "This weakens the knight on c6 and the long diagonal. White is clearly better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "The knight on a5 looks offside but it eyes b3 and c4. Play ...Bb4, ...Rc8 and ...O-O. Equal.",
   "q": "Why can the queen not stay on b3?",
   "options": [
    "The knight on a5 attacks it",
    "The bishop on f5 attacks it",
    "The pawn on d5 attacks it"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-london-qb3",
  "group": "Against the London",
  "name": "London: 6.Qb3",
  "requires": [
   "d-london"
  ],
  "moves": "d4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Qb3 c4 Qc2 g6 Be2 Bg7 Nd2 O-O h3 b5",
  "from": 8,
  "why": {
   "c4": "Chase the queen and gain space.",
   "g6": "A fianchetto: the bishop goes to g7, on the long diagonal.",
   "Bg7": "Develop with the long diagonal in mind.",
   "O-O": "King safe. White's pieces have no targets.",
   "b5": "Start your queenside play, with ...b4 next."
  },
  "quiz": {
   "before": "c4",
   "q": "White's queen on b3 hits b7 and d5. How do you answer?",
   "mark": [
    "c5",
    "c4"
   ],
   "options": [
    {
     "san": "c4",
     "t": "c4, hitting the queen",
     "why": "Right. The queen has to run and you gain space. Black is a little better."
    },
    {
     "san": "Bf5",
     "t": "Bf5, developing",
     "why": "Qxb7 wins a pawn at once. White is clearly better."
    },
    {
     "san": "Nb4",
     "t": "Nb4, hitting c2",
     "why": "Look at your knight: cxb4 wins it."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You have more space on the queenside. Push ...b5-b4 and use ...Nh5 to trade White's bishop if it helps.",
   "q": "What does ...c4 do?",
   "options": [
    "Gains space and hits the queen",
    "Wins a pawn",
    "Defends d5"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-london-nf3-bb5",
  "group": "Against the London",
  "name": "London with Nf3: 7.c3 and Bb5",
  "requires": [
   "d-london-nf3"
  ],
  "moves": "d4 d5 Bf4 Nf6 e3 c5 Nf3 Nc6 Nbd2 cxd4 exd4 Bf5 c3 e6 Bb5 Bd6 Bxd6 Qxd6 O-O O-O",
  "from": 12,
  "why": {
   "e6": "Guard d5 and open the f8 bishop.",
   "Bd6": "Offer a trade of White's best bishop.",
   "Qxd6": "Take back with the queen. It looks at White's kingside.",
   "O-O": "King safe. Next ...Rfc8."
  },
  "quiz": {
   "before": "e6",
   "q": "White just defended d4 with c3. What is your best move?",
   "mark": [
    "e7",
    "e6"
   ],
   "options": [
    {
     "san": "e6",
     "t": "e6, guarding d5",
     "why": "Right. Now the f8 bishop is free and the centre is solid. Equal."
    },
    {
     "san": "e5",
     "t": "e5, hitting d4",
     "why": "This opens the centre while your king is still in the middle. White is clearly better."
    },
    {
     "san": "Bg4",
     "t": "Bg4, pinning the knight",
     "why": "This wastes time and White gets a free game. White is a little better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "The dark bishops are traded. Put your rooks on the c-file with ...Rfc8 and ...Rac8. White's knight may try Nb3-c5 or Ne5, and you can answer with ...Nxe5.",
   "q": "Which squares do your rooks want?",
   "options": [
    "The c-file",
    "The h-file",
    "The a-file"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-colle-nc3",
  "group": "Against quiet systems",
  "name": "Colle: 7.Nc3",
  "requires": [
   "d-colle"
  ],
  "moves": "d4 d5 Nf3 Nf6 e3 Bf5 Bd3 e6 Bxf5 exf5 Qd3 Qc8 Nc3 Bd6 a4 O-O b3 Re8 Ne2 c6",
  "from": 12,
  "why": {
   "Bd6": "Develop the bishop and get ready to castle.",
   "O-O": "King safe. The pawn on f5 stays protected.",
   "Re8": "Put the rook on the half-open e-file. It hits e3.",
   "c6": "Solid: guard d5 and free the queen."
  },
  "quiz": {
   "before": "Bd6",
   "q": "White just played Nc3, hitting d5. Which move develops best?",
   "mark": [
    "f8",
    "d6"
   ],
   "options": [
    {
     "san": "Bd6",
     "t": "Bd6, developing",
     "why": "Right. The bishop is active and you can castle next. Equal."
    },
    {
     "san": "Ne4",
     "t": "Ne4, a knight jump",
     "why": "The knight leaves d5 without a guard: Nxd5 wins a pawn. White is clearly better."
    },
    {
     "san": "Nbd7",
     "t": "Nbd7, developing",
     "why": "This blocks your queen, so the f5 pawn hangs: Qxf5 wins a pawn. White is clearly better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Your pawn on f5 stops e4, and the game is equal. Use the e-file with ...Re8 and look for ...Ne4 when it is safe.",
   "q": "What does your pawn on f5 stop?",
   "options": [
    "e3-e4",
    "c2-c4",
    "d4-d5"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-slav-g3-e6",
  "group": "Against 2.c4: the Slav",
  "name": "Slav with g3: 6.O-O",
  "requires": [
   "d-slav-g3"
  ],
  "moves": "d4 d5 c4 c6 Nf3 Nf6 g3 dxc4 Bg2 b5 O-O e6 a4 Bb7 Ne5 a6",
  "from": 10,
  "why": {
   "e6": "Guard d5 and open the f8 bishop.",
   "Bb7": "Block the long diagonal of White's bishop.",
   "a6": "Hold b5 and meet axb5 with ...axb5."
  },
  "quiz": {
   "before": "e6",
   "q": "White castled and threatens a4 against your b5 pawn. Which move is best?",
   "mark": [
    "e7",
    "e6"
   ],
   "options": [
    {
     "san": "e6",
     "t": "e6, guarding d5",
     "why": "Right. It frees your bishop and holds the centre. Equal."
    },
    {
     "san": "Bg4",
     "t": "Bg4, attacking the knight",
     "why": "This wastes time and White plays Ne5 hitting it. White is clearly better."
    },
    {
     "san": "Be6",
     "t": "Be6, guarding d5",
     "why": "The bishop blocks the e-pawn, and after a4 b4 Nbd2 you lose the c4 pawn. White is clearly better."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "If White plays b3, take on b3 and aim at the long diagonal with ...c5. You are solid and the game is equal.",
   "q": "What does your bishop on b7 do?",
   "options": [
    "It blocks White's bishop on g2",
    "It attacks the king",
    "It guards the pawn on h7"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-slav-bg5",
  "group": "Against 2.c4: the Slav",
  "name": "3.Nc3 Nf6 4.Bg5 Ne4",
  "requires": [
   "d-slav-nc3"
  ],
  "moves": "d4 d5 c4 c6 Nc3 Nf6 Bg5 Ne4 Nxe4 dxe4 e3 Qa5+ Qd2 Qxg5",
  "from": 6,
  "why": {
   "Ne4": "Hit the bishop and the c3 knight at once.",
   "dxe4": "Take back with the pawn. On e4 it takes d3 and f3 away from White's pieces.",
   "Qa5+": "Check from a5: along the fifth rank your queen also sees the bishop on g5.",
   "Qxg5": "Take the bishop. You are a piece ahead."
  },
  "quiz": {
   "before": "Qa5+",
   "q": "White played 6.e3 and his bishop is still on g5. What do you see?",
   "mark": [
    "a5",
    "e1",
    "g5"
   ],
   "options": [
    {
     "san": "Qa5+",
     "t": "Qa5+, check and attack",
     "why": "Right. The queen gives check and attacks the bishop at the same time."
    },
    {
     "san": "h6",
     "t": "h6, asking the bishop",
     "why": "The bishop just steps back to h4, and the chance is gone."
    },
    {
     "san": "Bf5",
     "t": "Bf5, developing",
     "why": "A normal move, but it gives White time to save the bishop."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "You are a piece up, so there is no hurry. If h4 attacks your queen, step back to f6 or g6. Develop the rest of your pieces, castle and trade.",
   "q": "Why does ...Qa5+ win a piece?",
   "options": [
    "It gives check and attacks the g5 bishop at once",
    "It attacks the white queen on d1",
    "It threatens mate"
   ],
   "answer": 0
  }
 },
 {
  "id": "d-slav-3e3",
  "group": "Against 2.c4: the Slav",
  "name": "3.e3 Bf5",
  "requires": [
   "d-slav"
  ],
  "moves": "d4 d5 c4 c6 e3 Bf5 Nc3 e6 Nf3 Nf6",
  "from": 4,
  "why": {
   "Bf5": "e3 shut White's own c1 bishop in. Get yours out before you play ...e6.",
   "e6": "Now ...e6: your bishop is already outside the pawn chain, and d5 has support.",
   "Nf6": "Develop and control e4. This is the same position as after 3.Nf3 Nf6 4.e3 Bf5 5.Nc3 e6."
  },
  "quiz": {
   "before": "Bf5",
   "q": "White played 3.e3, shutting in his c1 bishop. What do you do with yours?",
   "mark": [
    "c8",
    "f5"
   ],
   "options": [
    {
     "san": "Bf5",
     "t": "Bf5, out before ...e6",
     "why": "Right. The bishop is active, and after ...e6 your pawns are solid."
    },
    {
     "san": "Bg4",
     "t": "Bg4, towards the queen",
     "why": "4.Qxg4 wins the bishop: the queen sees g4 from d1."
    },
    {
     "san": "b5",
     "t": "b5, grabbing space",
     "why": "The b5 pawn has no good defender: after 4.cxd5 cxd5 5.Bxb5+ you are a pawn down."
    }
   ],
   "answer": 0
  },
  "plan": {
   "text": "Play ...Nbd7, ...Be7 or ...Bd6 and castle. If Qb3 hits b7, ...Qb6 or ...Qc7 guards it. If Nh4 goes after your bishop, step back to g6 and take back with the h-pawn.",
   "q": "Why does the bishop come out before ...e6?",
   "options": [
    "After ...e6 it would be shut in behind your pawns",
    "It wins a pawn",
    "It gives check"
   ],
   "answer": 0
  }
 },
  {"id":"d-london-nf3-c3","group":"Against the London","name":"London: 4.Nf3 Nc6 5.c3","requires":["d-london-nf3"],"moves":"d4 d5 Bf4 Nf6 e3 c5 Nf3 Nc6 c3 e6 Nbd2 Bd6","from":8,"why":{"e6":"Open the diagonal for your f8 bishop.","Bd6":"Offer a trade of White's best piece, the London bishop."},"quiz":{"before":"e6","q":"White held d4 with 5.c3. What do you play?","mark":["f8","d4"],"options":[{"san":"e6","t":"e6, opening your bishop","why":"Right. After ...Bd6 you are in your London line."},{"san":"e5","t":"e5, hitting the bishop","why":"6.Bxe5 wins a pawn."},{"san":"g5","t":"g5, chasing the bishop","why":"6.Bxg5 takes the pawn."}],"answer":0},"plan":{"text":"This is your London line: if Bg3, castle and play ...b6.","q":"White plays Bg3. Your move?","options":["Castle, then ...b6","...g5, chasing the bishop","...e5, hitting d4"],"answer":0}},
  {"id":"d-nf3-nc3","group":"Against quiet systems","name":"2.Nf3 Nf6 3.Nc3 Bf5 4.Bf4 e6","requires":["d-nf3"],"moves":"d4 d5 Nf3 Nf6 Nc3 Bf5 Bf4 e6","from":4,"why":{"Bf5":"Get your c8 bishop out before ...e6 shuts it in.","e6":"Support d5 and open the way for your dark bishop."},"quiz":{"before":"Bf5","q":"White played 3.Nc3. What do you play?","mark":["c8","f5"],"options":[{"san":"Bf5","t":"...Bf5, developing the bishop","why":"Right. The bishop is out, and ...e6 comes next."},{"san":"e5","t":"...e5, hitting the centre","why":"4.Nxe5 takes the pawn."},{"san":"g5","t":"...g5, grabbing space","why":"4.Bxg5 takes the pawn."}],"answer":0},"plan":{"text":"Next ...Bd6 and castle. If 5.Nb5 comes, guard c7 with ...Na6. If 4.Bg5 or 4.e3 comes instead, play ...e6 as well.","q":"He plays 4.Bg5. Your move?","options":["...e6, supporting d5","...e5, hitting d4","...g5, chasing the bishop"],"answer":0}},
];
export const DORDER = ["d-trunk","d-london","d-london-qb3","d-slav","d-slav-main","d-slav-main-qe2","d-slav-main-nh4","d-slav-ne5","d-slow","d-slow-bd2","d-slow-bd3","d-nf3","d-nf3-bg5","d-nf3-nc3","d-nf3-g3","d-nf3-bf4","d-nf3-c4","d-london-nf3","d-london-nf3-c3","d-london-nf3-bb5","d-c4","d-reti","d-colle","d-colle-nc3","d-stonewall","d-e3","d-g3","d-london-nc3","d-slav-exch","d-slav-exch-nf3","d-slav-exch-qb3","d-slav-nc3","d-slav-bg5","d-slav-3e3","d-slav-qc2","d-slav-g3","d-slav-g3-e6","d-slav-geller","d-slav-geller2","d-slav-e3","d-slav-e3-bb7","d-bdg","d-jobava","d-veresov","d-colle-c4","d-c4-e4","d-c4-nc3","d-c4-b3","d-reti-c4","d-bird","d-larsen"];
