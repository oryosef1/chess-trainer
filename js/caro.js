// Caro-Kann tree for Or (Black). Each piece adds a few moves to a piece it builds on.
// moves: the whole line from move 1 (SAN). from: index of the first move this piece teaches.
// why: one reason for each Black move this piece teaches.
// quiz: asked before a move, answerable from the board: candidate moves (shown as arrows), each with its explanation; options[answer] is the taught move.
// plan: asked at the end.
export const PIECES = [
  {
    id: 'trunk', name: 'The start: 1...c6 and 2...d5', requires: [],
    moves: 'e4 c6 d4 d5', from: 0,
    why: {
      c6: 'Prepares ...d5. If White later takes on d5, you take back with the c-pawn and keep a pawn in the centre.',
      d5: 'Attack e4 straight away. White must now decide: push e5, defend with a knight, or exchange on d5.',
    },
    quiz: {"before": "c6", "q": "White played 1.e4. In the Caro-Kann you will challenge e4 with ...d5. What should you play first, and why?", "mark": ["e4"], "options": [{"san": "c6", "t": "...c6, so that if White takes on d5 you take back with a pawn", "why": "Right. After ...d5 and exd5, you answer ...cxd5 and still have a pawn in the centre."}, {"san": "d5", "t": "...d5 at once", "why": "That's the Scandinavian. After exd5 you have to take back with the queen, and Nc3 chases it with tempo."}, {"san": "Nf6", "t": "...Nf6, attacking e4 with the knight", "why": "That is the Alekhine Defence: White chases the knight with e5 and gains space. In the Caro-Kann you hit e4 with pawns, which can't be chased."}], "answer": 0},
    plan: { text: 'White has three main answers: 3.e5 (the Advance), 3.Nc3 or 3.Nd2 (the main line), and 3.exd5 (the Exchange). Each has its own piece next.', q: 'After 1.e4 c6 2.d4 d5, what is Black threatening?', options: ['To take on e4 and win a pawn', 'To play ...Qa5+', 'Nothing yet'], answer: 0 },
  },
  {
    id: 'adv1', name: 'Advance: 3.e5 Bf5', requires: ['trunk'],
    moves: 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5', from: 4,
    why: {
      Bf5: 'Get the light bishop out before ...e6. In the Caro-Kann this bishop is the piece that most easily gets locked in.',
      e6: 'Now ...e6 is fine, because the bishop is already outside the pawn chain. It also frees your other bishop.',
      c5: 'Hit d4, the base of White\'s pawn chain d4-e5. This is the main pawn break in the Advance.',
    },
    quiz: {"before": "Bf5", "q": "White pushed 3.e5 and closed the centre. Look at your bishop on c8 and your pawn on d5. Which plan is best?", "mark": ["c8", "d5"], "options": [{"san": "Bf5", "t": "...Bf5 now, then ...e6", "why": "Right. Once ...e6 is played, the pawns on e6 and d5 block the c8 bishop. So it comes out first, then ...e6 follows."}, {"san": "e6", "t": "...e6 now, bishop later", "why": "After ...e6 the bishop on c8 is shut in behind the e6 and d5 pawns. It has no good square left: that is the classic problem piece."}, {"san": "f6", "t": "...f6, attacking e5 at once", "why": "...f6 weakens your king and the e6 square before you have developed. You attack his pawn chain later, with ...c5 against d4."}], "answer": 0},
    plan: { text: 'Attack d4 with ...c5, ...Nc6 and ...Qb6. The e5 pawn takes f6 away from your g8 knight, so it often goes to e7 and then f5.', q: 'Which white pawn do you attack in the Advance?', options: ['d4, the base of the chain', 'e5, the head of the chain', 'h2'], answer: 0 },
  },
  {
    id: 'adv2', name: 'Advance: pressure on d4', requires: ['adv1'],
    moves: 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 O-O Nc6 c3 cxd4 cxd4 Nge7', from: 10,
    why: {
      Nc6: 'Add a second attacker on d4.',
      cxd4: 'Open the c-file for your rook and leave d4 as a target.',
      Nge7: 'The knight goes to e7 because e5 covers f6. From e7 it can jump to f5 and hit d4 again.',
    },
    quiz: {"before": "Nge7", "q": "Your knight on g8 wants to come out. Look at the f6 square and White's pawn on e5. Where should the knight go?", "mark": ["g8", "f6", "e5"], "options": [{"san": "Nge7", "t": "...Ne7, heading for f5", "why": "Right. f6 is covered by the e5 pawn, so the knight goes via e7 to f5. From f5 it attacks d4, the base of White's chain."}, {"san": "Nh6", "t": "...Nh6, heading for f5", "why": "It aims at f5 too, but White can take it with Bxh6 and wreck your kingside pawns. e7 is the safe road."}, {"san": "Nf6", "t": "...Nf6, the normal square", "why": "The e5 pawn attacks f6: exf6 wins your knight for a pawn."}], "answer": 0},
    plan: { text: 'Pile up on d4: Nf5, Qb6, a rook to c8 on the open c-file. If d4 falls, you are winning a pawn.', q: 'What is the target of all these moves?', options: ['The d4 pawn', 'White\'s king', 'The b2 pawn'], answer: 0 },
  },
  {
    id: 'adv-h4', name: 'Advance: 4.h4 h5', requires: ['adv1'],
    moves: 'e4 c6 d4 d5 e5 Bf5 h4 h5 c4 e6 Nc3 Ne7', from: 6,
    why: {
      h5: 'Stop h4-h5 and g4, which would chase your bishop and could trap it.',
      e6: 'The bishop is already out, so ...e6 is safe. It supports d5 against c4.',
      Ne7: 'Again e7, since e5 covers f6. The knight can go to f5 or g6 later.',
    },
    quiz: {"before": "h5", "q": "White played 4.h4. His idea is h5 and g4 to chase your bishop on f5. What do you do?", "mark": ["f5", "h4"], "options": [{"san": "h5", "t": "...h5, stopping the h-pawn", "why": "Right. With your pawn on h5, White can't push h4-h5, and g4 can be met by taking on g4. Your bishop stays safe."}, {"san": "e6", "t": "...e6, just keep developing", "why": "Then g4 and h5 come with tempo. With your own pawns on e6 and h7, the bishop can run out of squares and get trapped."}, {"san": "Bg4", "t": "...Bg4, attacking the queen", "why": "Nothing defends g4, and his queen on d1 sees it: Qxg4 just wins your bishop."}], "answer": 0},
    plan: { text: 'Keep the bishop safe, play ...e6 and ...Ne7, and strike at d4 with ...c5 when you can.', q: 'Why is ...h5 safe even though it moves a pawn near your king?', options: ['Your king usually castles queenside or stays in the centre for a while, and h5 stops White\'s attack', 'Pawns never matter for king safety', 'It attacks the queen'], answer: 0 },
  },
  {
    id: 'adv-nc3', name: 'Advance: 4.Nc3 and 5.g4', requires: ['adv1'],
    moves: 'e4 c6 d4 d5 e5 Bf5 Nc3 e6 g4 Bg6 Nge2 c5', from: 6,
    why: {
      e6: 'Solid: it supports d5 and frees your dark bishop.',
      Bg6: 'Step back but stay on the good diagonal. g6 is safe.',
      c5: 'Hit d4 at once: White has used time on pawn moves, so open the position.',
    },
    quiz: {"before": "c5", "q": "White played g4 and Nge2: his pieces are busy on the kingside and he hasn't castled. What now?", "mark": ["g4", "e2", "d4"], "options": [{"san": "c5", "t": "...c5, hitting his centre right away", "why": "Right. An attack on the wing is best met in the centre. ...c5 hits d4 while his pieces are still busy elsewhere."}, {"san": "f6", "t": "...f6, attacking e5", "why": "...f6 weakens e6 and your own king while your pieces are still at home. The usual attack on his chain is ...c5 against d4."}, {"san": "Nd7", "t": "...Nd7 and wait", "why": "Waiting lets White continue with h4-h5 and Nf4 against your bishop, while you have created nothing."}], "answer": 0},
    plan: { text: 'Against early g4 ideas, answer in the centre with ...c5 and ...Nc6. A flank attack is best met in the centre.', q: 'What is the classic answer to an attack on the wing?', options: ['A counterattack in the centre', 'Moving your king to that wing', 'Trading queens at any cost'], answer: 0 },
  },
  {
    id: 'main1', name: 'Main line: 3.Nc3 dxe4', requires: ['trunk'],
    moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6', from: 4,
    why: {
      dxe4: 'Take on e4. You give up the centre pawn, but your pieces get free squares fast.',
      Bf5: 'Develop the bishop and attack the knight on e4 at the same time.',
      Bg6: 'Keep the bishop on the good diagonal; on g6 it is safe.',
    },
    quiz: {"before": "Bf5", "q": "His knight came to e4 and your bishop on c8 is still at home. Which move develops with a threat?", "mark": ["e4", "c8"], "options": [{"san": "Bf5", "t": "...Bf5, attacking the knight", "why": "Right. The bishop comes out before ...e6 can lock it in, and it hits the e4 knight, so White must spend a move on it."}, {"san": "e6", "t": "...e6, solid", "why": "That shuts your c8 bishop in behind e6, which is exactly the problem the Caro-Kann tries to avoid."}, {"san": "Qd5", "t": "...Qd5, attacking the knight", "why": "The queen in the middle of the board gets chased: Nc3 hits it and White gains time."}], "answer": 0},
    plan: { text: 'Finish development: ...Nd7, ...Ngf6, ...e6, then castle. The position is solid and hard to break.', q: 'Where should your light bishop be before you play ...e6?', options: ['Outside the pawn chain, on f5 or g6', 'On c8', 'On e7'], answer: 0 },
  },
  {
    id: 'main2', name: 'Main line: 6.h4 h6', requires: ['main1'],
    moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3 e6', from: 10,
    why: {
      h6: 'Make the h7 square for your bishop, so h5 does not trap it.',
      Nd7: 'Control e5 so his knight cannot jump there, and prepare ...Ngf6.',
      Bh7: 'Retreat to h7, the square ...h6 made for it.',
      Bxd3: 'Trade bishops. Your problem bishop is gone and White\'s good one too.',
      e6: 'Free your dark bishop and get ready to castle.',
    },
    quiz: {"before": "h6", "q": "White plays h4: next he wants h5 to push your bishop off g6. Look at h7. How do you prepare?", "mark": ["g6", "h4", "h7"], "options": [{"san": "h6", "t": "...h6, so the bishop can drop back to h7", "why": "Right. After h5 the bishop goes to h7, where it is safe and still looks at the queenside."}, {"san": "e6", "t": "...e6, keep developing", "why": "Then h5 hits the bishop and h7 is blocked by your own pawn. It has to go to f5, where his g3 knight takes it, and you end up clearly worse."}, {"san": "h5", "t": "...h5, stopping the pawn", "why": "Possible, but it gives White the g5 square for his pieces for good. ...h6 is the main and safest move."}], "answer": 0},
    plan: { text: 'Next come ...Ngf6, ...Qc7 and often castling queenside, then ...c5 to hit d4.', q: 'Which pawn break do you usually look for later?', options: ['...c5, hitting d4', '...f5', '...b5'], answer: 0 },
  },
  {
    id: 'main-nd2', name: 'Main line: 3.Nd2', requires: ['main1'],
    moves: 'e4 c6 d4 d5 Nd2 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6', from: 4,
    why: {
      dxe4: 'Same idea as against 3.Nc3: take on e4 and develop freely.',
      Bf5: 'Develop with an attack on the e4 knight.',
      Bg6: 'Stay on the good diagonal.',
      h6: 'Make h7 for the bishop before h5 comes.',
    },
    quiz: {"before": "dxe4", "q": "White played 3.Nd2 instead of 3.Nc3. Does your plan change?", "mark": ["d2", "e4"], "options": [{"san": "dxe4", "t": "No: ...dxe4, then ...Bf5, same as against 3.Nc3", "why": "Right. You take on e4, he takes back with the knight, and ...Bf5 comes with tempo, just like the main line."}, {"san": "e6", "t": "Yes: switch to ...e6", "why": "That locks your c8 bishop in. The whole point of the Caro-Kann is getting that bishop out first."}, {"san": "Bg4", "t": "Yes: ...Bg4, attacking the queen", "why": "Nothing defends g4, and his queen on d1 sees it: Qxg4 just wins your bishop."}], "answer": 0},
    plan: { text: 'Treat 3.Nd2 like 3.Nc3: take on e4, bishop to f5, keep it safe with ...h6 and ...Bh7.', q: 'What does ...h6 prepare?', options: ['A retreat square on h7 for the bishop', 'Castling kingside', '...g5 to attack'], answer: 0 },
  },
  {
    id: 'exch', name: 'Exchange: 3.exd5 cxd5 4.Bd3', requires: ['trunk'],
    moves: 'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Qc7 Nf3 Bg4', from: 4,
    why: {
      cxd5: 'Take back with the c-pawn: this is why you played ...c6. The centre stays balanced.',
      Nc6: 'Develop and put pressure on d4.',
      Qc7: 'Control the b8-h2 diagonal so White\'s dark bishop cannot come to f4 easily.',
      Bg4: 'Pin the f3 knight and get the light bishop out before ...e6.',
    },
    quiz: {"before": "Qc7", "q": "White's bishops want the b8-h2 diagonal: Bf4 is his natural next move. Which move stops it?", "mark": ["d3", "c1", "h2"], "options": [{"san": "Qc7", "t": "...Qc7", "why": "Right. Your queen on c7 looks down the diagonal to f4 and h2. Now Bf4 would just lose the bishop to ...Qxf4."}, {"san": "Bf5", "t": "...Bf5, offering a bishop trade", "why": "Nothing defends f5, so Bxf5 simply wins your bishop."}, {"san": "e6", "t": "...e6", "why": "Solid, but it shuts your c8 bishop in and lets Bf4 come in for free."}], "answer": 0},
    plan: { text: 'Continue with ...e6, ...Bd6 and ...Nge7 or ...Nf6. Later push ...b5-b4 to attack c3: the "minority attack".', q: 'What is the minority attack?', options: ['Pushing ...b5-b4 to attack White\'s c3 pawn', 'Attacking the king with pawns', 'Trading all the minor pieces'], answer: 0 },
  },
  {
    id: 'panov', name: 'Panov: 4.c4', requires: ['exch'],
    moves: 'e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 e6 Nf3 Be7', from: 6,
    why: {
      Nf6: 'Develop and add a defender to d5.',
      e6: 'Support d5 with a pawn and open your dark bishop.',
      Be7: 'Simple development, ready to castle.',
    },
    quiz: {"before": "e6", "q": "White's c4 pawn and c3 knight both attack your d5 pawn. How do you hold it?", "mark": ["c4", "c3", "d5"], "options": [{"san": "e6", "t": "...e6, defending with a pawn", "why": "Right. A pawn on e6 protects d5 for good, and your f8 bishop can come out to e7 or b4."}, {"san": "dxc4", "t": "...dxc4, taking the pawn", "why": "Then Bxc4 takes back with a free developing move, and White gets a big lead in development."}, {"san": "Be6", "t": "...Be6, defending with the bishop", "why": "The bishop is a clumsy defender there, and it would rather be free. A pawn does this job better."}], "answer": 0},
    plan: { text: 'White often gets an isolated d-pawn after cxd5 and ...Nxd5. Blockade it with a piece on d5 and trade pieces: the endgame favours you.', q: 'How do you play against an isolated d-pawn?', options: ['Blockade the square in front of it and trade pieces', 'Attack it with your queen at once', 'Let it advance'], answer: 0 },
  },
  {
    id: 'two-knights', name: 'Two Knights: 2.Nc3 and 3.Nf3', requires: ['trunk'],
    moves: 'e4 c6 Nc3 d5 Nf3 Bg4 h3 Bxf3 Qxf3 e6', from: 2,
    why: {
      d5: 'Same idea as always: challenge e4.',
      Bg4: 'Pin the knight that defends e4.',
      Bxf3: 'Give the bishop for the knight. White gets the bishop pair, you get a solid, easy position.',
      e6: 'Build the solid c6-d5-e6 chain and free your dark bishop.',
    },
    quiz: {"before": "Bg4", "q": "White's knight on f3 protects e4. How can you add pressure on e4?", "mark": ["f3", "e4", "d1"], "options": [{"san": "Bg4", "t": "...Bg4, pinning the knight", "why": "Right. The knight on f3 can't move without exposing his queen, so it is a weaker defender of e4."}, {"san": "f6", "t": "...f6", "why": "This weakens your king and takes the best square from your g8 knight."}, {"san": "Qb6", "t": "...Qb6", "why": "The queen on b6 does nothing against e4, and it is a target for his pieces."}], "answer": 0},
    plan: { text: 'Develop with ...Nf6, ...Nbd7, ...Bd6 or ...Be7, castle, and look for ...d4 or ...dxe4 at the right moment.', q: 'What did you get for giving up the bishop?', options: ['A solid position and quick development', 'An extra pawn', 'A direct attack on the king'], answer: 0 },
  },
  {
    id: 'fantasy', name: 'Fantasy: 3.f3', requires: ['trunk'],
    moves: 'e4 c6 d4 d5 f3 e6 Nc3 Bb4', from: 4,
    why: {
      e6: 'Keep d5 solid and get ready for ...c5. Against f3, a French-style set-up works well.',
      Bb4: 'Pin the c3 knight, adding pressure on e4.',
    },
    quiz: {"before": "e6", "q": "White propped up e4 with 3.f3. What's a calm, strong answer?", "mark": ["f3", "e4"], "options": [{"san": "e6", "t": "...e6, keeping d5 solid", "why": "Right. d5 stays rock solid, and next ...c5 and ...Bb4 hit his loose centre. f3 also weakened his dark squares."}, {"san": "Bf5", "t": "...Bf5, the usual square", "why": "The e4 pawn attacks f5: exf5 wins the bishop."}, {"san": "dxe4", "t": "...dxe4", "why": "Playable, but after fxe4 he gets two big centre pawns and the open f-file. ...e6 is calmer and keeps your centre solid."}], "answer": 0},
    plan: { text: 'Hit the centre with ...c5 and use the dark squares that f3 has weakened.', q: 'What did 3.f3 weaken?', options: ['The dark squares around White\'s king, like e3 and g3', 'The a-file', 'Nothing'], answer: 0 },
  },
  {
    id: 'side-c4', name: 'Sideline: 2.c4', requires: ['trunk'],
    moves: 'e4 c6 c4 d5 exd5 cxd5 cxd5 Nf6', from: 2,
    why: {
      d5: 'Challenge the centre anyway.',
      cxd5: 'Take back with the pawn, keeping the centre open for your pieces.',
      Nf6: 'Develop and win the d5 pawn back with ...Nxd5.',
    },
    quiz: {"before": "Nf6", "q": "White took on d5, so right now you are a pawn down. How do you win it back?", "mark": ["d5"], "options": [{"san": "Nf6", "t": "...Nf6, then ...Nxd5", "why": "Right. The knight develops and takes the pawn back next move, with a nice central square."}, {"san": "Qxd5", "t": "...Qxd5 at once", "why": "Nc3 attacks the queen and White gains time. Get the pawn back with a piece that wants to develop anyway."}, {"san": "e6", "t": "...e6, opening the bishop", "why": "After dxe6 you are just a pawn down, or your structure is broken. Win the pawn back first."}], "answer": 0},
    plan: { text: 'Win back d5 with your knight, develop quickly, and use your lead in development.', q: 'After ...Nxd5, what do you do next?', options: ['Develop quickly: ...Nc6, ...e6 or ...g6, and castle', 'Push your a-pawn', 'Move the queen around'], answer: 0 },
  },
  {
    id: 'side-d3', name: 'Sideline: 2.d3', requires: ['trunk'],
    moves: 'e4 c6 d3 d5 Nd2 e5', from: 2,
    why: {
      d5: 'Take space in the centre.',
      e5: 'If White plays slowly, take the whole centre with ...e5.',
    },
    quiz: {"before": "e5", "q": "White is playing slowly with d3 and Nd2. What's the most ambitious reply?", "mark": ["d3", "d2"], "options": [{"san": "e5", "t": "...e5, taking a full share of the centre", "why": "Right. Against slow play you grab space. Pawns on d5 and e5 give you the bigger centre."}, {"san": "dxe4", "t": "...dxe4", "why": "dxe4 gives White a comfortable centre and frees his position. No reason to release the tension."}, {"san": "h6", "t": "...h6", "why": "Too slow. It does nothing for the centre or your development."}], "answer": 0},
    plan: { text: 'With pawns on d5 and e5 you have the bigger centre. Develop normally: ...Nf6, ...Bd6, castle.', q: 'Who has more space in the centre after ...e5?', options: ['Black', 'White', 'Equal'], answer: 0 },
  },
  // More lines on top of the core 14, each checked with Stockfish
  {"id": "c-main-nf3", "name": "Main line: 6.Nf3 Nd7", "requires": ["main1"], "moves": "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 Nf3 Nd7 Bd3 Bxd3 Qxd3 e6 O-O Ngf6", "from": 10, "why": {"Nd7": "Stop Ne5, which would hit your g6 bishop. The knight also supports ...Ngf6 later.", "Bxd3": "Trade off White's best attacking piece. Your bishop has done its job.", "e6": "Pawns on c6 and e6: the solid Caro-Kann wall.", "Ngf6": "Develop. Next ...Be7 and castle."}, "quiz": {"before": "Nd7", "q": "White played Nf3. His knight wants to jump to e5 and hit your g6 bishop. What stops it?", "mark": ["e5", "g6"], "options": [{"san": "Nd7", "t": "Nd7, covering e5", "why": "Right. The knight covers e5, so Ne5 can always be taken."}, {"san": "Qd6", "t": "Qd6, the queen out", "why": "The queen is a target: Ne4 or Bd3 and Qe2 gain time against it."}, {"san": "e5", "t": "e5, hitting the centre", "why": "After dxe5 you just lose a pawn, and the queens come off on White's terms."}], "answer": 0}, "plan": {"text": "Play ...Be7 and castle short. Then ...c5 or ...Qc7 and ...Rd8. White has a little more space, you have no weaknesses.", "q": "Why play ...Nd7 before ...Ngf6?", "options": ["To stop Ne5 hitting the g6 bishop", "To attack d4", "To castle long"], "answer": 0}},
  {"id": "c-main-long", "name": "Main line: White castles long", "requires": ["main2"], "moves": "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3 e6 Bd2 Ngf6 O-O-O Be7 Kb1 O-O", "from": 20, "why": {"Ngf6": "Develop and guard the kingside.", "Be7": "Develop, ready to castle.", "O-O": "Castle short, away from White's king. Your counterplay is ...c5 and ...b5 against his king on b1."}, "quiz": {"before": "O-O", "q": "White's king went to the queenside. Where does yours go?", "mark": ["g8", "b1"], "options": [{"san": "O-O", "t": "O-O, the other side", "why": "Right. Kings on opposite sides: now ...c5, ...Qa5 or ...b5 attack his king."}, {"san": "Kf8", "t": "Kf8, staying in the middle", "why": "Your king stays in the centre and your h8 rook stays out of play."}, {"san": "e5", "t": "e5, hitting d4", "why": "After dxe5 you lose material, and the d-file opens towards your king."}], "answer": 0}, "plan": {"text": "Opposite-side castling: a race. Play ...c5, ...Qa5 or ...Qb6, and ...b5 against his king. Watch out for g4-g5: White uses your h6 pawn as a hook to open lines.", "q": "What is your attacking plan here?", "options": ["...c5 and ...b5 against his king", "...g5 and ...f5", "Trade queens at once"], "answer": 0}},
  {"id": "c-nc5", "name": "Main line: 5.Nc5 b6", "requires": ["main1"], "moves": "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Nc5 b6 Nb3 e6", "from": 8, "why": {"b6": "Kick the knight away from c5, where it hit b7 and e6.", "e6": "Solid: next ...Nf6 and ...Bd6."}, "quiz": {"before": "b6", "q": "White's knight on c5 hits b7 and e6. What do you do?", "mark": ["c5", "b7"], "options": [{"san": "b6", "t": "b6, kicking it", "why": "Right. The knight has to go back, and your b7 problem is gone."}, {"san": "Qd5", "t": "Qd5, hitting the knight", "why": "Nxb7: the knight escapes and grabs a pawn."}, {"san": "b5", "t": "b5, holding b7 later", "why": "This loosens c6: a4 or Bd3 hits your queenside."}], "answer": 0}, "plan": {"text": "Play ...Nf6, ...Bd6, ...Nbd7 and castle. Your bishop on f5 is your best piece.", "q": "Why kick the knight with ...b6?", "options": ["It attacked b7 and e6 from c5", "To attack White's king", "To win a pawn"], "answer": 0}},
  {"id": "c-main-ne2", "name": "Main line: 6.N1e2 Nf6 7.Nf4 e5", "requires": ["main1"], "moves": "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 N1e2 Nf6 Nf4 e5", "from": 10, "why": {"Nf6": "Develop.", "e5": "Hit the f4 knight and d4 at once. White's knights are clumsy, so open the centre."}, "quiz": {"before": "e5", "q": "White's knights on f4 and g3 are aimed at your bishop. Which move hits back in the centre?", "mark": ["e5", "f4"], "options": [{"san": "e5", "t": "e5, hitting f4 and d4", "why": "Right. If dxe5 Qa5+ wins the pawn back, and the knight on f4 is attacked."}, {"san": "Nd5", "t": "Nd5, trading knights", "why": "After Nxd5 cxd5 your pawns are weakened and White keeps the better structure."}, {"san": "c5", "t": "c5, hitting d4", "why": "After d5! White gains space, and your pieces are cramped."}], "answer": 0}, "plan": {"text": "After Nxg6 hxg6 you have the h-file. Play ...exd4 or ...Bd6, ...Nbd7 and castle. If dxe5, ...Qa5+ wins the pawn back.", "q": "If White takes on e5, how do you win the pawn back?", "options": ["...Qa5+, checking and taking on e5", "...Nd5", "You don't: it's a gambit"], "answer": 0}},
  {"id": "c-main-nh3", "name": "Main line: 6.Nh3 Nf6 7.Nf4 e5", "requires": ["c-main-ne2"], "moves": "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 Nh3 Nf6 Nf4 e5", "from": 10, "why": {"Nf6": "Develop.", "e5": "The same idea as against N1e2: hit f4 and d4 together."}, "quiz": {"before": "e5", "q": "Same idea as before: the knight on f4 is aimed at g6. Your central strike?", "mark": ["e5"], "options": [{"san": "e5", "t": "e5, the same strike", "why": "Right. Exactly as against N1e2: hit the knight and d4."}, {"san": "e6", "t": "e6, solid", "why": "Too passive: Nxg6 hxg6 and White keeps the bishop pair with a freer game."}, {"san": "c5", "t": "c5, hitting d4", "why": "After d5! White gains space, and your pieces are cramped."}], "answer": 0}, "plan": {"text": "Same as against N1e2: after Nxg6 hxg6 use the h-file; after dxe5, ...Qa5+.", "q": "What do N1e2 and Nh3 have in common?", "options": ["Both knights go to f4 to hit g6", "Both attack your king at once", "Both win a pawn"], "answer": 0}},
  {"id": "c-main-bc4", "name": "Main line: 6.Bc4 e6", "requires": ["main1"], "moves": "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 Bc4 e6 N1e2 Nf6 Nf4 Bd6", "from": 10, "why": {"e6": "Block the bishop's view of f7.", "Nf6": "Develop.", "Bd6": "Challenge the f4 knight: if Nxg6 hxg6, your rook gets the h-file."}, "quiz": {"before": "e6", "q": "White's bishop on c4 aims at f7. What is the calm answer?", "mark": ["f7", "c4"], "options": [{"san": "e6", "t": "e6, closing the diagonal", "why": "Right. The bishop now bites on granite, and your f8 bishop can come out."}, {"san": "b5", "t": "b5, kicking the bishop", "why": "This loosens c6: Bb3 and a4 open your queenside."}, {"san": "e5", "t": "e5, hitting the centre", "why": "After Qe2 (or dxe5) you lose a pawn, and f7 is weak with the bishop on c4."}], "answer": 0}, "plan": {"text": "Play ...Nbd7, ...Qc7 and castle (often long). Your bishop on g6 is safe once ...Bd6 covers f4.", "q": "Which of your pawns did ...e6 protect?", "options": ["f7, from the c4 bishop", "b7", "h7"], "answer": 0}},
  {"id": "c-adv-c3", "name": "Advance: 4.c3 e6 5.Be2 Nd7", "requires": ["adv1"], "moves": "e4 c6 d4 d5 e5 Bf5 c3 e6 Be2 Nd7 Nf3 c5", "from": 6, "why": {"e6": "Your usual setup: bishop outside, pawns on e6 and d5.", "Nd7": "Prepare ...c5, and keep the knight away from the e5 pawn.", "c5": "Strike at the base of the chain. The same plan as in every Advance line."}, "quiz": {"before": "c5", "q": "Your pieces are ready. Which pawn move attacks the base of White's chain?", "mark": ["d4", "c5"], "options": [{"san": "c5", "t": "c5, hitting d4", "why": "Right. d4 is the base of the chain: attack it."}, {"san": "Ngf6", "t": "Ngf6, developing", "why": "exf6 wins the knight: the e5 pawn takes it."}, {"san": "b5", "t": "b5, queenside space", "why": "Too slow: White plays O-O and Nh4 and attacks first."}], "answer": 0}, "plan": {"text": "Play ...Ne7, ...Nc6, ...Qb6 against d4. Later ...f6 hits the head of the chain.", "q": "Which pawn is the base of White's chain?", "options": ["d4", "e5", "c3"], "answer": 0}},
  {"id": "c-adv-bd3", "name": "Advance: 4.Bd3 Bxd3", "requires": ["adv1"], "moves": "e4 c6 d4 d5 e5 Bf5 Bd3 Bxd3 Qxd3 e6 Nf3 c5", "from": 6, "why": {"Bxd3": "Take it. Your pawns stand on light squares, so this was your 'bad' bishop: trading it for White's good one helps you.", "e6": "Solid pawns.", "c5": "Hit the base of the chain at once."}, "quiz": {"before": "Bxd3", "q": "White offers to trade bishops. Take?", "mark": ["f5", "d3"], "options": [{"san": "Bxd3", "t": "Bxd3, trade", "why": "Right. Your pawns are on light squares, so your light bishop is the one that gets blocked. Trading it for White's good bishop is a gain."}, {"san": "e6", "t": "e6, keeping the bishop", "why": "Bxf5 exf5: your pawns are doubled and the light squares are weak."}, {"san": "Be4", "t": "Be4, avoiding the trade", "why": "After Bxe4 dxe4 your e4 pawn is weak, and White wins it."}], "answer": 0}, "plan": {"text": "Play ...Nc6, ...Qb6, ...Nge7-f5 against d4. Your light squares are fine now.", "q": "Why is the trade good for you?", "options": ["You trade your bad bishop for his good one", "You win a pawn", "Your king gets safer"], "answer": 0}},
  {"id": "c-adv-be3", "name": "Advance: 4.Be3 e6", "requires": ["adv1"], "moves": "e4 c6 d4 d5 e5 Bf5 Be3 e6 Nd2 Nd7 Ngf3 Bg6", "from": 6, "why": {"e6": "Solid first. ...c5 can wait until it works.", "Nd7": "Develop and prepare ...c5 or ...Ne7.", "Bg6": "Step back to g6. If Nh4, then Nxg6 hxg6 opens the h-file for your rook."}, "quiz": {"before": "e6", "q": "White played Be3 to support d4. What first?", "mark": ["e6"], "options": [{"san": "e6", "t": "e6, solid", "why": "Right. Your usual setup; ...c5 comes when it works."}, {"san": "c5", "t": "c5 at once", "why": "After dxc5 White keeps the extra pawn: Be3 protects it."}, {"san": "Nf6", "t": "Nf6, developing", "why": "exf6 wins the knight."}], "answer": 0}, "plan": {"text": "Play ...Ne7, ...c5 and ...Nc6 or ...Nf5 to hit the Be3 and d4. Keep the bishop away from Nh4.", "q": "What happens if White takes your bishop with Nh4 and Nxg6?", "options": ["hxg6 opens the h-file for your rook", "You lose a pawn", "Your king is in danger"], "answer": 0}},
  {"id": "c-panov-iqp", "name": "Panov: the isolated pawn", "requires": ["panov"], "moves": "e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 e6 Nf3 Be7 cxd5 Nxd5 Bd3 Nc6 O-O O-O Re1 Nf6", "from": 12, "why": {"Nxd5": "Take back with the knight: White's d4 pawn is now isolated.", "Nc6": "Hit d4.", "O-O": "King safe first: White will try to attack it.", "Nf6": "Defend the kingside and control d5, the square in front of White's isolated pawn."}, "quiz": {"before": "Nxd5", "q": "White took on d5. How do you take back?", "mark": ["d5", "d4"], "options": [{"san": "Nxd5", "t": "Nxd5, with the knight", "why": "Right. Now White's d4 pawn is isolated: a target for the rest of the game."}, {"san": "Qb6", "t": "Qb6, hitting b2", "why": "dxe6 and you have lost a pawn with a weak king."}, {"san": "a6", "t": "a6, a waiting move", "why": "dxe6 Bxe6 leaves you a pawn down."}], "answer": 0}, "plan": {"text": "White's isolated d4 pawn: blockade d5 with a piece, trade pieces, and win the pawn in the endgame. Meanwhile watch your kingside: White will attack.", "q": "What is the plan against the isolated pawn?", "options": ["Blockade d5 and trade pieces", "Attack on the queenside at once", "Push ...e5"], "answer": 0}},
  {"id": "c-bc4", "name": "2.Bc4 d5 3.exd5 cxd5", "requires": ["trunk"], "moves": "e4 c6 Bc4 d5 exd5 cxd5 Bb5+ Bd7 Bxd7+ Qxd7", "from": 2, "why": {"d5": "Hit the bishop and the e4 pawn together.", "cxd5": "Take back with the pawn: you have the centre.", "Bd7": "Block the check and offer a trade.", "Qxd7": "Take back. You have the centre and easy development."}, "quiz": {"before": "Bd7", "q": "White checks with Bb5+. How do you block?", "mark": ["b5", "d7"], "options": [{"san": "Bd7", "t": "Bd7, offering a trade", "why": "Right. Trade off White's active bishop."}, {"san": "Nd7", "t": "Nd7, with the knight", "why": "Playable, but the knight blocks your queen and bishop. ...Bd7 is cleaner."}, {"san": "Qd7", "t": "Qd7, with the queen", "why": "Bxd7+ wins your queen for a bishop."}], "answer": 0}, "plan": {"text": "Play ...Nc6, ...e6 or ...e5, and develop. White has given you the centre.", "q": "Who has the centre after this?", "options": ["You", "White", "Nobody"], "answer": 0}},
  {"id": "c-nf3", "name": "2.Nf3 d5 3.e5 Bg4", "requires": ["trunk"], "moves": "e4 c6 Nf3 d5 e5 Bg4 d4 e6", "from": 2, "why": {"d5": "Take the centre, as always.", "Bg4": "Pin the knight. The bishop comes out before ...e6.", "e6": "Your usual Advance setup, next ...c5."}, "quiz": {"before": "Bg4", "q": "White pushed e5 with his knight on f3. Your c8 bishop?", "mark": ["g4", "f3"], "options": [{"san": "Bg4", "t": "Bg4, pinning the knight", "why": "Right. The bishop comes out and pins the knight."}, {"san": "Nf6", "t": "Nf6, developing", "why": "exf6 wins the knight."}, {"san": "f6", "t": "f6, attacking e5", "why": "This weakens your king: d4 and Bd3 or Nh4 punish it."}], "answer": 0}, "plan": {"text": "Like the Advance: ...e6, ...c5, ...Nc6, ...Qb6. Trade on f3 if the knight is a good defender.", "q": "Which plan do you use here?", "options": ["The Advance plan: ...e6 and ...c5", "A kingside attack", "...f6 at once"], "answer": 0}},
  {"id": "c-nf3-x", "name": "2.Nf3 d5 3.exd5 cxd5", "requires": ["c-nf3"], "moves": "e4 c6 Nf3 d5 exd5 cxd5 d4 Nc6", "from": 4, "why": {"cxd5": "Take back with the pawn: an Exchange Caro-Kann.", "Nc6": "Develop and hit d4. Next ...Bg4 or ...Nf6."}, "quiz": {"before": "Nc6", "q": "An Exchange Caro-Kann. Which developing move hits d4?", "mark": ["d4", "c6"], "options": [{"san": "Nc6", "t": "Nc6, hitting d4", "why": "Right. Next ...Nf6 and ...Bg4."}, {"san": "e5", "t": "e5, a gambit", "why": "dxe5 and you are a pawn down."}, {"san": "b5", "t": "b5", "why": "Bxb5+ wins a pawn."}], "answer": 0}, "plan": {"text": "Play ...Nf6, ...Bg4, ...e6 and ...Bd6. A comfortable, equal game.", "q": "Where does the c8 bishop go?", "options": ["g4 or f5", "b7", "d7"], "answer": 0}},
];
