// The Evans Gambit, a White opening to try (1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.b4). Same shape as js/white.js. Its first six plies are the
// repertoire's own (the Italian), so they make no cards here (skip 6 in TREES, js/app.js). Lines are ordered by what is played on Lichess
// around 1400-1800 (data/explorer). Every move, quiz option and line end checked with Stockfish 22 ply (tests/fixtures/evans-check.json).

// what the start page says before he starts it (js/openui.js gambitStartHtml)
export const EABOUT = {
  line: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.b4',
  about: [
    'You offer the b4 pawn to win time. If Black takes it, c3 and d4 give you a big centre and fast development.',
    'With best play it is about equal. It is not a trick that wins, but Black has to know what he is doing.',
    'If Black gives the pawn back, keep your pieces ahead of his. A typical attack: queen to b3 and bishop to a3, aiming at f7 and keeping his king in the middle.',
  ],
};

const O = (san, t, why) => ({ san, t, why });
const B = 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4';
const C = `${B} Bxb4 c3`; // the accepted start

export const EPIECES = [
  {
    id: 'ev-trunk', name: 'The start: 4.b4 and 5.c3', group: 'The start: 4.b4',
    requires: [], from: 6, moves: C,
    why: {
      b4: 'Offer the pawn to pull his bishop off c5. You win the time for c3 and d4.',
      c3: 'Hit the bishop so it has to move again, and get d4 ready.',
    },
    quiz: { before: 'b4', q: 'Black answered 3.Bc4 with ...Bc5. What is the Evans move?', mark: ['b4', 'c5'], answer: 0, options: [
      O('b4', 'b4, offering a pawn to the bishop', 'Right. If ...Bxb4, then c3 hits the bishop and d4 comes next, so you get the centre with gain of time.'),
      O('d4', 'd4, opening the centre at once', 'Playable, but that is not the Evans: b4 first wins you a move.'),
      O('Bxf7+', 'Bxf7+, taking on f7 with check', 'After ...Kxf7 you have given a bishop for one pawn and nothing follows it up.'),
    ] },
    plan: { text: 'His bishop has to go: to a5, c5, e7 or d6. Next comes d4, against every one of them. He can also take with the knight (4...Nxb4) or refuse with 4...Bb6. Each answer has its own line.',
      q: 'Why do you offer the b4 pawn?', options: ['To win time for c3 and d4', 'To win the e5 pawn at once', 'To trade the queens'], answer: 0 },
  },
  {
    id: 'ev-bc5', name: '5...Bc5: 6.d4 and castle', group: 'Accepted: 5...Bc5',
    requires: ['ev-trunk'], from: 9, moves: `${C} Bc5 d4 exd4 O-O`,
    why: {
      d4: 'Hit the bishop and the e5 pawn at once.',
      'O-O': 'Castle first. If he grabs on c3, a tactic on f7 is waiting.',
    },
    quiz: { before: 'd4', q: 'His bishop went back to c5. Which move gains time again?', mark: ['c5', 'd4', 'e5'], answer: 0, options: [
      O('d4', 'd4, hitting the bishop', 'Right. It attacks the bishop and the e5 pawn together: if the bishop only steps back, e5 falls.'),
      O('Ng5', 'Ng5, going after f7', 'The attack on f7 is too early: ...Nh6 covers it, and your knight has no friends there.'),
      O('d3', 'd3, a quiet move', 'It lets him settle: ...d6 and his pawn on e5 holds the centre. You have given a pawn for little.'),
    ] },
    plan: { text: 'If 7...dxc3, there is 8.Bxf7+. If he plays ...d6, ...Nf6 or ...Nge7, take back with cxd4: the pawn hits his bishop and your centre is big. If 6...Bb6 instead of taking, Nxe5 gets the pawn back.',
      q: 'He answers 7.O-O with ...Nf6. What do you do?', options: ['cxd4, hitting the bishop', 'Re1 and wait', 'Bxf7+ at once'], answer: 0 },
  },
  {
    id: 'ev-ba5', name: '5...Ba5: 6.d4 and castle', group: 'Accepted: 5...Ba5',
    requires: ['ev-trunk'], from: 9, moves: `${C} Ba5 d4 exd4 O-O`,
    why: {
      d4: 'Open the centre while his king is still in the middle.',
      'O-O': 'Castle before you take anything back. His extra pawns cost him time.',
    },
    quiz: { before: 'O-O', q: 'Black took on d4. What is the best move now?', mark: ['d4', 'c3', 'e1'], answer: 0, options: [
      O('O-O', 'O-O, developing first', 'Right. Your king is safe, the rook comes to the middle, and the c3 pawn can wait.'),
      O('Nxd4', 'Nxd4, taking the pawn back', 'You slow down to win one pawn: ...Nge7 develops, and Black is clearly better (engine: Black about +1.2).'),
      O('Ba3', 'Ba3, stopping him castling', 'He simply takes on c3 first, and you do not have enough for the pawns (engine: Black about +1.4).'),
    ] },
    plan: { text: 'If 7...dxc3, play 8.Qb3 and aim at f7. If 7...Nge7, 7...d6 or 7...Nf6, each has its own line. You are behind in pawns and ahead in time: use the time now.',
      q: 'What do you get for the pawns?', options: ['Faster development and pressure on his king', 'A pawn on the seventh rank', 'An extra piece'], answer: 0 },
  },
  {
    id: 'ev-bb6', name: 'Declined: 4...Bb6, 5.a4', group: 'Declined, and 4...Nxb4',
    requires: ['ev-trunk'], from: 7, moves: `${B} Bb6 a4 a6 c3`,
    why: {
      a4: 'Gain space and threaten a5, which would hit the bishop on b6.',
      c3: 'Get d4 ready. Your b4 pawn stays and gives you room on the queenside.',
    },
    quiz: { before: 'a4', q: 'He refused the pawn with ...Bb6. What is best?', mark: ['b6', 'a5'], answer: 0, options: [
      O('a4', 'a4, threatening a5', 'Right. He has to make room for the bishop, usually with ...a6, and you gain space.'),
      O('b5', 'b5, chasing the knight', '...Na5 and now his knight attacks your bishop on c4.'),
      O('Bxf7+', 'Bxf7+, taking on f7 with check', 'After ...Kxf7 you have given a bishop for one pawn and nothing follows it up.'),
    ] },
    plan: { text: 'If 5...a5, play 6.b5 and the c6 knight must move. After 5...a6 6.c3, play d3, castle, and bring the other knight to d2. The game is slower here, and you have more space.',
      q: 'What does a4 threaten?', options: ['a5, hitting the bishop', 'Checkmate on f7', 'To win the e5 pawn'], answer: 0 },
    trap: { start: `${B} Bb6 a4`, moves: 'Nxb4 a5 Bc5 c3 Nc6', text: 'If he grabs the pawn with ...Nxb4, a5 hits the bishop. After ...Bc5, c3 sends the knight back and d4 comes next with gain of time. You are clearly better (engine: about +2).' },
  },
  {
    id: 'ev-be7', name: '5...Be7: 7.Qb3', group: 'Accepted: other retreats',
    requires: ['ev-trunk'], from: 9, moves: `${C} Be7 d4 exd4 Qb3 Na5 Bxf7+ Kf8 Qa4 Kxf7 Qxa5`,
    why: {
      d4: 'Open the centre: the same plan against every retreat.',
      Qb3: 'Aim at f7 with the queen behind the bishop, before you take back on d4.',
      'Bxf7+': 'His knight attacks your queen, so strike first. Your queen guards f7, so his king cannot take.',
      Qa4: 'Attack the knight on a5. If he takes your bishop, you take his knight.',
      Qxa5: 'Win the knight back. His king is in the open and cannot castle.',
    },
    quiz: { before: 'Qb3', q: 'He took on d4. Before you take back, what is stronger?', mark: ['f7', 'b3'], answer: 0, options: [
      O('Qb3', 'Qb3, aiming at f7', 'Right. Queen and bishop both look at f7, and Black has to give something up to hold it.'),
      O('cxd4', 'cxd4, taking the pawn back', 'It lets him breathe: ...Nf6 and ...Na5 come, and you have little for your pawn.'),
      O('O-O', 'O-O, castling first', '...Nf6 attacks your e4 pawn and you fall behind (engine: Black about +0.7).'),
    ] },
    plan: { text: 'If 7...d5, take it with Bxd5. If 6...d6, play the same Qb3. After 10.Qxa5 you are one pawn down, but his king is on f7 with no home: castle and keep your queen on the board.',
      q: 'Where do the queen and bishop aim?', options: ['At f7', 'At h7', 'At a7'], answer: 0 },
  },
  {
    id: 'ev-bc5-dxc3', name: '7...dxc3: 8.Bxf7+', group: 'Accepted: 5...Bc5',
    requires: ['ev-bc5'], from: 13, moves: `${C} Bc5 d4 exd4 O-O dxc3 Bxf7+ Kxf7 Qd5+ Kf8 Qxc5+ d6 Qxc3`,
    why: {
      'Bxf7+': 'Pull his king out. After ...Kxf7 you win the c5 bishop back.',
      'Qd5+': 'Give check and attack the c5 bishop at the same time.',
      'Qxc5+': 'Take the bishop, with check again.',
      Qxc3: 'Take the last pawn. You are one pawn down, but his king can never castle.',
    },
    quiz: { before: 'Bxf7+', q: 'He took on c3. What is the strongest move?', mark: ['f7', 'c5'], answer: 0, options: [
      O('Bxf7+', 'Bxf7+, with a queen fork behind it', 'Right. After ...Kxf7, Qd5+ hits the king and the c5 bishop, so you get the piece back.'),
      O('Nxc3', 'Nxc3, taking the pawn back', 'It is playable, but ...d6 and his pieces come out with no trouble.'),
      O('Qb3', 'Qb3, aiming at f7', 'A good move, but here he can defend f7. Bxf7+ is stronger.'),
    ] },
    plan: { text: 'His best answer to the check on c5 is ...d6; anything else is worse for him. After 11.Qxc3 put the c1 bishop and both rooks in the middle, against his king.',
      q: 'Why does Bxf7+ work?', options: ['The queen then forks his king and the c5 bishop', 'It wins his queen', 'It is checkmate'], answer: 0 },
  },
  {
    id: 'ev-ba5-dxc3', name: '7...dxc3: 8.Qb3', group: 'Accepted: 5...Ba5',
    requires: ['ev-ba5'], from: 13, moves: `${C} Ba5 d4 exd4 O-O dxc3 Qb3 Qe7 Nxc3 Bxc3 Qxc3`,
    why: {
      Qb3: 'Put the queen behind the bishop against f7, and attack the c3 pawn.',
      Nxc3: 'Take the pawn back with a new piece. You are far ahead in development.',
      Qxc3: 'Take back. From c3 the queen attacks the g7 pawn.',
    },
    quiz: { before: 'Qb3', q: 'He has a pawn on c3. What is strongest?', mark: ['f7', 'c3'], answer: 0, options: [
      O('Qb3', 'Qb3, aiming at f7', 'Right. He has to defend f7 at once, and the c3 pawn will fall too.'),
      O('e5', 'e5, pushing on', 'The push has no pieces behind it yet: ...Nge7 and Black is better.'),
      O('h3', 'h3, a waiting move', 'Too slow. ...Nf6 comes out and he keeps his extra pawns.'),
    ] },
    plan: { text: 'He usually guards f7 with ...Qe7. You are two pawns down with much better pieces: bring the c1 bishop to a3 and the rooks to the middle. If 8...Qf6, play 9.Bg5.',
      q: 'What do you get for the pawns?', options: ['Faster development and pressure on his king', 'An extra piece', 'A passed pawn'], answer: 0 },
    trap: { start: `${C} Ba5 d4 exd4 O-O dxc3 Qb3 Qe7 Nxc3`, moves: 'Nf6 Nd5 Nxd5 exd5', text: 'If he plays ...Nf6 here, Nd5 jumps in and hits the queen. After ...Nxd5 exd5 your pawn attacks the c6 knight and you are winning (engine: more than +4).' },
  },
  {
    id: 'ev-ba5-nge7', name: '7...Nge7: 8.cxd4', group: 'Accepted: 5...Ba5',
    requires: ['ev-ba5'], from: 13, moves: `${C} Ba5 d4 exd4 O-O Nge7 cxd4 d5 exd5 Nxd5 Ba3`,
    why: {
      cxd4: 'Take back and keep two pawns side by side in the centre.',
      exd5: 'Take, and open the e-file towards his king.',
      Ba3: 'The bishop on a3 watches f8, so his king cannot castle short.',
    },
    quiz: { before: 'Ba3', q: 'His knight took on d5. How do you keep his king in the middle?', mark: ['f8', 'a3'], answer: 0, options: [
      O('Ba3', 'Ba3, covering f8', 'Right. He cannot castle through a square your bishop attacks.'),
      O('Bg5', 'Bg5, attacking the queen', '...Qd6, and he castles next.'),
      O('Qb3', 'Qb3, attacking the d5 knight', '...Be6 holds the knight, and he castles soon.'),
    ] },
    plan: { text: 'You are one pawn down, but he cannot castle short. After ...Be6, Bb5 pins the c6 knight. Keep the bishop on a3, use the e-file with Re1 and do not hurry to trade pieces while his king is stuck.',
      q: 'What does the bishop on a3 do?', options: ['Stops him castling short', 'Guards your king', 'Attacks his queen'], answer: 0 },
  },
  {
    id: 'ev-ba5-d6', name: '7...d6: 8.Qb3', group: 'Accepted: 5...Ba5',
    requires: ['ev-ba5'], from: 13, moves: `${C} Ba5 d4 exd4 O-O d6 Qb3`,
    why: {
      Qb3: 'Queen and bishop both aim at f7. He has to stop and defend it.',
    },
    quiz: { before: 'Qb3', q: 'He played ...d6 and wants to develop. What is the most dangerous move?', mark: ['f7'], answer: 0, options: [
      O('Qb3', 'Qb3, aiming at f7', 'Right. The threat on f7 comes first, and your centre follows.'),
      O('Ng5', 'Ng5, attacking f7', '...Nh6 covers f7 and your attack stops.'),
      O('Bg5', 'Bg5, attacking the queen', '...Nf6, and soon ...h6 and ...g5 chase your bishop. Black is better.'),
    ] },
    plan: { text: 'He has to guard f7, usually with ...Qe7, ...Qd7 or ...Qf6. If ...Be6, play Bxe6 fxe6 and then Nxd4, getting a pawn back. Then cxd4 or e5 opens the centre while his king waits.',
      q: 'Which square do the queen and bishop aim at?', options: ['f7', 'h7', 'd4'], answer: 0 },
  },
  {
    id: 'ev-ba5-nf6', name: '7...Nf6: 8.Ba3', group: 'Accepted: 5...Ba5',
    requires: ['ev-ba5'], from: 13, moves: `${C} Ba5 d4 exd4 O-O Nf6 Ba3 d6 e5`,
    why: {
      Ba3: 'Stop him castling: the bishop covers the squares next to his king.',
      e5: 'Open lines while his king is stuck, and hit the f6 knight.',
    },
    quiz: { before: 'Ba3', q: 'His knight attacks e4 and he wants to castle. What do you play?', mark: ['f8', 'a3'], answer: 0, options: [
      O('Ba3', 'Ba3, stopping him castling', 'Right. His king stays in the middle, and that matters more than the e4 pawn.'),
      O('e5', 'e5, chasing the knight', '...d5 attacks your bishop and his pieces come out (engine: Black about +0.8).'),
      O('Qc2', 'Qc2, guarding e4', 'He castles and keeps his pawns (engine: Black about +1.1).'),
    ] },
    plan: { text: 'His king is stuck for now, so open the game. If ...Ne4, take on d6 and then Qe2 attacks the knight. Bring the rook to e1 and do not trade queens unless it wins material back.',
      q: 'Why Ba3?', options: ['It stops him castling', 'It wins the knight', 'It guards e4'], answer: 0 },
  },
  {
    id: 'ev-nxb4', name: '4...Nxb4: 5.c3 and 6.d4', group: 'Declined, and 4...Nxb4',
    requires: ['ev-bc5'], from: 7, moves: `${B} Nxb4 c3 Nc6 d4`,
    why: {
      c3: 'Send the knight back and get d4 ready.',
      d4: 'Take the centre with a hit on the c5 bishop.',
    },
    quiz: { before: 'c3', q: 'His knight took on b4. What do you play?', mark: ['b4'], answer: 0, options: [
      O('c3', 'c3, attacking the knight', 'Right. The knight goes back and you have d4 next, with gain of time.'),
      O('d4', 'd4 at once', '...exd4, and your c3 comes too late to hit the knight and keep the centre.'),
      O('Nxe5', 'Nxe5, taking a pawn', '...Qf6 hits your knight and f2 at once, and you lose material.'),
    ] },
    plan: { text: 'After 6...exd4 this is the same position as in the 5...Bc5 line: castle with 7.O-O, and if he takes on c3, you have Bxf7+ again.',
      q: 'Which other line does this reach?', options: ['The 5...Bc5 line of this gambit', 'The Two Knights', 'The Ruy Lopez'], answer: 0 },
  },
  {
    id: 'ev-bd6', name: '5...Bd6: 6.d4 and castle', group: 'Accepted: other retreats',
    requires: ['ev-trunk'], from: 9, moves: `${C} Bd6 d4 exd4 O-O`,
    why: {
      d4: 'Open the centre. His bishop on d6 stands in front of his own d7 pawn.',
      'O-O': 'Castle. Next you take back or push e5 at the d6 bishop.',
    },
    quiz: { before: 'O-O', q: 'He took on d4. What is best?', mark: ['d6', 'e5'], answer: 0, options: [
      O('O-O', 'O-O, developing first', 'Right. His pieces are tangled, so speed matters more than the pawn.'),
      O('cxd4', 'cxd4, taking the pawn back', 'Good too, but ...Bb4+ lets his bishop out with check.'),
      O('Qb3', 'Qb3, aiming at f7', 'Too early: ...Qe7 and ...Na5 hit back at your queen and bishop.'),
    ] },
    plan: { text: 'His d7 pawn is blocked, so his c8 bishop is stuck at home. Push e5 to move the d6 bishop away, then Qb3 aims at f7. If 7...Be7, play 8.Qb3 at once.',
      q: 'What is wrong with his bishop on d6?', options: ['It blocks his d7 pawn', 'It can never move again', 'It is pinned to his king'], answer: 0 },
  },
];

export const EORDER = EPIECES.map(P => P.id);
