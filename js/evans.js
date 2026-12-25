// The Evans Gambit, a White opening to try (1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.b4). Same shape as js/white.js. Its first six plies are the
// repertoire's own (the Italian), so they make no cards here (skip 6 in TREES, js/app.js). Lines are ordered by what is played on Lichess
// around 1400-1800 (data/explorer). Every move, quiz option and line end checked with Stockfish 22 ply (tests/fixtures/evans-check.json).

// what the start page says before he starts it (js/openui.js gambitStartHtml)
export const EABOUT = {
  line: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.b4',
  about: [
    'You offer the b4 pawn to win time. If Black takes it, c3 and d4 give you a big centre and fast development.',
    'With best play it is about equal. It is not a trick that wins, but Black has to know what he is doing.',
    'If Black gives the pawn back, keep developing faster than he does. A typical attack: queen to b3 and bishop to a3, aiming at f7 and keeping his king in the middle.',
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
    plan: { text: 'If 7...dxc3, play 8.Qb3 and aim at f7. If 7...Nge7, 7...d6, 7...Nf6 or 7...Bxc3, each has its own line. You are behind in pawns and ahead in time: use the time now.',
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
    id: 'ev-nxb4', name: '4...Nxb4: 5.c3 and 6.d4', group: 'Declined, and 4...Nxb4',
    requires: ['ev-bc5'], from: 7, moves: `${B} Nxb4 c3 Nc6 d4 exd4 O-O`,
    why: {
      c3: 'Send the knight back and get d4 ready.',
      d4: 'Take the centre with a hit on the c5 bishop.',
      'O-O': 'Castle. This is the position of the 5...Bc5 line.',
    },
    quiz: { before: 'c3', q: 'His knight took on b4. What do you play?', mark: ['b4'], answer: 0, options: [
      O('c3', 'c3, attacking the knight', 'Right. The knight goes back and you have d4 next, with gain of time.'),
      O('d4', 'd4 at once', '...exd4, and your c3 comes too late to hit the knight and keep the centre.'),
      O('Nxe5', 'Nxe5, taking a pawn', '...Qf6 hits your knight and f2 at once, and you lose material.'),
    ] },
    plan: { text: 'This is the same position as in the 5...Bc5 line, so the same ideas work: if he takes on c3, you have Bxf7+ again.',
      q: 'Which other line does this reach?', options: ['The 5...Bc5 line of this gambit', 'The Two Knights', 'The Ruy Lopez'], answer: 0 },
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
    id: 'ev-bc5-ke8', name: '9.Qd5+ Ke8: 10.Qxc5', group: 'Accepted: 5...Bc5',
    requires: ['ev-bc5-dxc3'], from: 17, moves: `${C} Bc5 d4 exd4 O-O dxc3 Bxf7+ Kxf7 Qd5+ Ke8 Qxc5 d6 Qxc3`,
    why: {
      Qxc5: 'His king went back to e8, so take the bishop.',
      Qxc3: 'Take the last pawn. You are one pawn down, but he cannot castle any more.',
    },
    quiz: { before: 'Qxc5', q: 'This time his king went back to e8. What do you do?', mark: ['c5', 'd5'], answer: 0, options: [
      O('Qxc5', 'Qxc5, taking the bishop', 'Right. You have your piece back, and his king has lost the right to castle.'),
      O('Nxc3', 'Nxc3, developing first', 'Too slow: ...d6 guards the bishop and you stay a piece down.'),
      O('Bg5', 'Bg5, attacking the queen', '...Be7 blocks and takes the bishop out of reach, and you stay a piece down.'),
    ] },
    plan: { text: 'His king stays in the middle: bring the b1 knight out and a rook to the e-file. If he had played 10...Qf6 instead of ...d6, take on c3 with the knight, not the queen.',
      q: 'What is wrong with his king?', options: ['It can never castle', 'It is in check', 'It has no pawns at all'], answer: 0 },
  },
  {
    id: 'ev-bb6-d3', name: '5...a6 6.c3 Nf6: 7.d3', group: 'Declined, and 4...Nxb4',
    requires: ['ev-bb6'], from: 11, moves: `${B} Bb6 a4 a6 c3 Nf6 d3 d6 O-O O-O Nbd2`,
    why: {
      d3: 'Guard e4. There is no hurry: your space on the queenside stays.',
      'O-O': 'Castle and put your king somewhere safe.',
      Nbd2: 'The knight starts its way to f1 and then g3 or e3.',
    },
    quiz: { before: 'd3', q: 'His knight came to f6 and attacks e4. What do you play?', mark: ['e4'], answer: 0, options: [
      O('d3', 'd3, guarding e4', 'Right. A calm game where your extra space counts.'),
      O('Ba3', 'Ba3, stopping him castling', '...Nxe4 takes your pawn, and Black is clearly better.'),
      O('Ng5', 'Ng5, going after f7', '...O-O covers f7, and your knight has nothing to do on g5.'),
    ] },
    plan: { text: 'No pawns have gone, and you have more room. Play Re1 and h3, then bring the d2 knight to f1. Against 6...d6, play d3 the same way.',
      q: 'Where is the d2 knight going?', options: ['To f1 and on to the king side', 'To b3 and a5', 'Back to b1'], answer: 0 },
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
    requires: ['ev-ba5'], from: 13, moves: `${C} Ba5 d4 exd4 O-O Nf6 Ba3 d6 e5 Ne4 exd6 cxd6 Qc2`,
    why: {
      Ba3: 'Stop him castling: the bishop covers the squares next to his king.',
      e5: 'Hit the f6 knight and open lines. Castling does not save him: after ...O-O you take the knight.',
      exd6: 'Open the e-file while his king is still on it.',
      Qc2: 'Attack the knight on e4. Nothing of his protects it.',
    },
    quiz: { before: 'Ba3', q: 'His knight attacks e4 and he wants to castle. What do you play?', mark: ['f8', 'a3'], answer: 0, options: [
      O('Ba3', 'Ba3, stopping him castling', 'Right. His king stays in the middle, and that matters more than the e4 pawn.'),
      O('e5', 'e5, chasing the knight', '...d5 attacks your bishop and his pieces come out (engine: Black about +0.8).'),
      O('Qc2', 'Qc2, guarding e4', 'He castles and keeps his pawns (engine: Black about +1.1).'),
    ] },
    plan: { text: 'His king is still in the middle, so bring the rook to e1. If 11...Ng5, take it with your knight and then check with Re1. If 11...d5, take the d4 pawn with your knight. You are two pawns down, so keep attacking.',
      q: 'Why Ba3?', options: ['It stops him castling', 'It wins the knight', 'It guards e4'], answer: 0 },
  },
  {
    id: 'ev-bc5-kf8', name: '8...Kf8: 9.Bxg8', group: 'Accepted: 5...Bc5',
    requires: ['ev-bc5-dxc3'], from: 15, moves: `${C} Bc5 d4 exd4 O-O dxc3 Bxf7+ Kf8 Bxg8 Rxg8 Ng5 Rh8 e5`,
    why: {
      Bxg8: 'Take the knight. His rook has to leave the corner to take back.',
      Ng5: 'The knight eyes h7 and e6. His rook goes back to h8.',
      e5: 'Take d6 and f6 away from his pieces.',
    },
    quiz: { before: 'Bxg8', q: 'He did not take the bishop: ...Kf8. What is strongest?', mark: ['g8', 'f7'], answer: 0, options: [
      O('Bxg8', 'Bxg8, taking the knight', 'Right. After ...Rxg8, Ng5 comes with threats and his king stays in the open.'),
      O('Nxc3', 'Nxc3, taking the pawn back', 'Still good, but Bxg8 first is much stronger.'),
      O('Bb3', 'Bb3, keeping the bishop', 'Still good, but you let the g8 knight help him. Bxg8 is much stronger.'),
    ] },
    plan: { text: 'You are two pawns down, but his rook is stuck on h8 and his king has no shelter. If 11...Nd4, just take on c3 with the knight and keep attacking.',
      q: 'What do you have for the pawns?', options: ['His king is in the open and his rook is stuck', 'An extra rook', 'A pawn about to queen'], answer: 0 },
  },
  {
    id: 'ev-bc5-d6', name: '7...d6: 8.cxd4 and 9.Nc3', group: 'Accepted: 5...Bc5',
    requires: ['ev-bc5'], from: 13, moves: `${C} Bc5 d4 exd4 O-O d6 cxd4 Bb6 Nc3 Bg4 Bb5 Bd7 d5 Ne5 Nxe5 dxe5 Ba3`,
    why: {
      cxd4: 'Take back. You get two pawns side by side in the centre.',
      Nc3: 'Develop, guard e4 and get ready for d5.',
      Bb5: 'Pin the c6 knight, so it stops hitting your d4 pawn.',
      d5: 'Hit the knight and take space.',
      Nxe5: 'Trade the knight. His pawn comes to e5 and frees the a3 to f8 road.',
      Ba3: 'The bishop looks at f8. He has to block it before he can castle short.',
    },
    quiz: { before: 'Nc3', q: 'This is the main position of the 7...d6 defence. What do you play?', mark: ['c3', 'd4', 'e4'], answer: 0, options: [
      O('Nc3', 'Nc3, developing behind the centre', 'Right. The knight guards e4, and d5 or Bg5 can come next.'),
      O('Qb3', 'Qb3, aiming at f7', '...Na5 hits your queen and your bishop at once.'),
      O('Ng5', 'Ng5, going after f7', '...Nh6 covers f7, and your knight has to come back.'),
    ] },
    plan: { text: 'You are a pawn down with more space and freer pieces. Bring a rook to c1 and let the d5 pawn cramp him. If 9...Nf6, push e5; if 9...Na5, step back with Bd3.',
      q: 'What does the bishop on a3 look at?', options: ['The f8 square', 'The a8 rook', 'The h6 square'], answer: 0 },
  },
  {
    id: 'ev-bc5-nge7', name: '7...Nge7: 8.cxd4 and 9.Ng5', group: 'Accepted: 5...Bc5',
    requires: ['ev-bc5'], from: 13, moves: `${C} Bc5 d4 exd4 O-O Nge7 cxd4 Bb6 Ng5 d5 exd5 Na5 d6 Nxc4 Qa4+ c6 Qxc4`,
    why: {
      cxd4: 'Take back with the pawn: it hits his bishop, and your centre is big.',
      Ng5: 'His knight on e7 no longer covers g5. Hit f7 before he castles.',
      exd5: 'Take the pawn. It will not stay on d5: next it goes on to d6.',
      d6: 'Hit the e7 knight and open the line from your bishop to f7.',
      'Qa4+': 'Check first: the queen also attacks the knight on c4.',
      Qxc4: 'Take the knight back. Material is level.',
    },
    quiz: { before: 'Ng5', q: 'His knight is on e7, so nothing covers g5. What do you play?', mark: ['g5', 'f7'], answer: 0, options: [
      O('Ng5', 'Ng5, two pieces on f7', 'Right. He has to block with ...d5 or castle into trouble.'),
      O('e5', 'e5, gaining space', '...d5 hits your bishop, and Black is comfortable.'),
      O('h3', 'h3, a quiet move', 'He castles and his king is safe. You have little for the pawn.'),
    ] },
    plan: { text: 'Material is level and your queen is active. If 13...Nd5, Re1+ brings the rook in with check. If he had castled at move 9, Qh5 threatens mate on h7.',
      q: 'What does d6 do?', options: ['Hits the e7 knight and opens your bishop', 'Wins the b6 bishop', 'Guards your king'], answer: 0 },
    trap: { start: `${C} Bc5 d4 exd4 O-O Nge7 cxd4 Bb6 Ng5`, moves: 'O-O Qh5 h6 Nxf7 Rxf7 Bxf7+ Kh7', text: 'If he castles here, Qh5 threatens mate on h7. After ...h6, take on f7 with the knight and then the rook with the bishop: you come out with a rook and a pawn for a knight (engine: more than +4).' },
  },
  {
    id: 'ev-ba5-d6-qe7', name: '8...Qe7: 9.cxd4', group: 'Accepted: 5...Ba5',
    requires: ['ev-ba5-d6'], from: 15, moves: `${C} Ba5 d4 exd4 O-O d6 Qb3 Qe7 cxd4 Bb6 Nc3`,
    why: {
      cxd4: 'f7 is guarded for now, so take back and have two pawns in the centre.',
      Nc3: 'Develop and get ready to jump to d5.',
    },
    quiz: { before: 'cxd4', q: 'He covered f7 with ...Qe7. What do you play?', mark: ['d4', 'c3'], answer: 0, options: [
      O('cxd4', 'cxd4, taking back', 'Right. Your centre is big again and Nc3 comes next.'),
      O('Re1', 'Re1, bringing the rook', '...Nh6 covers f7 and his king gets ready to leave.'),
      O('Bg5', 'Bg5, attacking the queen', '...Nf6 steps in front of the queen, and your bishop has gained nothing.'),
    ] },
    plan: { text: 'You have two centre pawns against one and easier development. If 10...Na5, give check with Qa4+ before anything else. Against 8...Qf6 or 8...Qd7, take on d4 with the pawn too.',
      q: 'What does your centre look like now?', options: ['Two pawns against one', 'One pawn against two', 'No centre pawns at all'], answer: 0 },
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
      O('Ne5', 'Ne5, bringing the knight forward', '...Nxe5 dxe5 Be6, and he castles soon.'),
      O('Re1+', 'Re1+, checking him', '...Be6 blocks the check, and next he castles.'),
    ] },
    plan: { text: 'You are one pawn down, but he cannot castle short. After ...Be6, Bb5 pins the c6 knight. Keep the bishop on a3, use the e-file with Re1 and do not hurry to trade pieces while his king is stuck.',
      q: 'What does the bishop on a3 do?', options: ['Stops him castling short', 'Guards your king', 'Attacks his queen'], answer: 0 },
  },
  {
    id: 'ev-ba5-nge7-oo', name: '8...O-O: 9.d5', group: 'Accepted: 5...Ba5',
    requires: ['ev-ba5-nge7'], from: 15, moves: `${C} Ba5 d4 exd4 O-O Nge7 cxd4 O-O d5 Nb8 d6 cxd6 Ba3`,
    why: {
      d5: 'Push with a hit on the c6 knight.',
      d6: 'Give up one more pawn to jam his position: after ...cxd6 the d7 pawn keeps the c8 bishop at home.',
      Ba3: 'Aim at the d6 pawn and the rook behind it.',
    },
    quiz: { before: 'd5', q: 'He castled instead of striking with ...d5. What do you play?', mark: ['d5', 'c6'], answer: 0, options: [
      O('d5', 'd5, hitting the knight', 'Right. The knight has to leave and his position gets cramped.'),
      O('Ba3', 'Ba3, pinning the knight', '...d6 and your bishop has little to hit.'),
      O('Bg5', 'Bg5, pinning the e7 knight', '...h6 chases the bishop and Black is better.'),
    ] },
    plan: { text: 'You are two pawns down, but his queen side is asleep and his d-pawns are doubled. If 9...Ne5, take it with the f3 knight. If 8...d6 instead of castling, Ng5 goes after f7.',
      q: 'Which of his pieces is stuck behind the d7 pawn?', options: ['The c8 bishop', 'The f8 rook', 'The queen'], answer: 0 },
  },
  {
    id: 'ev-bb6-a5', name: '5...a5: 6.b5', group: 'Declined, and 4...Nxb4',
    requires: ['ev-bb6'], from: 9, moves: `${B} Bb6 a4 a5 b5 Nd4 Nxd4 Bxd4 c3 Bb6 d4`,
    why: {
      b5: 'Push past: the c6 knight has to leave.',
      Nxd4: 'Trade the knight that came to the centre.',
      c3: 'Hit the bishop and get d4 in.',
      d4: 'Take the centre and hit the e5 pawn.',
    },
    quiz: { before: 'b5', q: 'He made room with ...a5. What do you play?', mark: ['a5', 'b4'], answer: 0, options: [
      O('b5', 'b5, chasing the knight', 'Right. You gain space and the knight has to move away.'),
      O('bxa5', 'bxa5, taking the pawn', '...Nxa5 hits your bishop, and your space is gone.'),
      O('c3', 'c3, guarding b4', '...axb4 opens your queen side and Black is better.'),
    ] },
    plan: { text: 'You have the centre and more space, with no pawns lost. If 9...Qh4, Qf3 guards f2. If 6...Nb4, castle first and hit the knight with c3 later; if the knight goes to e7 or a7 instead, Nxe5 wins a pawn.',
      q: 'What did b5 do?', options: ['Chased the knight and gained space', 'Won the b6 bishop', 'Gave check'], answer: 0 },
  },
  {
    id: 'ev-ba5-qf6', name: '8...Qf6: 9.Bg5', group: 'Accepted: 5...Ba5',
    requires: ['ev-ba5-dxc3'], from: 15, moves: `${C} Ba5 d4 exd4 O-O dxc3 Qb3 Qf6 Bg5 Qg6 Nxc3 Bxc3 Qxc3`,
    why: {
      Bg5: 'Develop with a hit on the queen.',
      Nxc3: 'Now the knight can take the pawn.',
      Qxc3: 'Take back. From c3 the queen attacks the g7 pawn.',
    },
    quiz: { before: 'Bg5', q: 'His queen went to f6, guarding f7 and c3. What do you play?', mark: ['f6', 'g5'], answer: 0, options: [
      O('Bg5', 'Bg5, hitting the queen', 'Right. The queen has to move away from guarding c3.'),
      O('Nxc3', 'Nxc3, taking the pawn', '...Qxc3 wins the knight: the queen guards that square too.'),
      O('h3', 'h3, a waiting move', '...Nge7 and he brings his pieces out with two extra pawns.'),
    ] },
    plan: { text: 'You are two pawns down for a big lead in development. If 11...Nf6, push e5 and the knight has to move. Keep the queens on and put rooks in the middle.',
      q: 'What do you get for the pawns?', options: ['A big lead in development', 'An extra piece', 'A passed pawn'], answer: 0 },
  },
  {
    id: 'ev-bd6', name: '5...Bd6: 6.d4 and castle', group: 'Accepted: other retreats',
    requires: ['ev-trunk'], from: 9, moves: `${C} Bd6 d4 exd4 O-O`,
    why: {
      d4: 'Open the centre. His bishop on d6 stands in front of his own d7 pawn.',
      'O-O': 'Castle first. Which centre move comes next depends on how he answers.',
    },
    quiz: { fine: ['cxd4'], before: 'O-O', q: 'He took on d4. What is best?', mark: ['d6', 'e5'], answer: 0, options: [
      O('O-O', 'O-O, developing first', 'Right. His pieces are tangled, so speed matters more than the pawn.'),
      O('cxd4', 'cxd4, taking the pawn back', 'Good too, but ...Bb4+ lets his bishop out with check.'),
      O('Qb3', 'Qb3, aiming at f7', 'Too early: ...Qe7 and ...Na5 hit back at your queen and bishop.'),
    ] },
    plan: { text: 'His bishop stands in front of his own d7 pawn, so his c8 bishop is stuck for now. If 7...Nf6 or 7...d3, push e5. If 7...Nge7, do not push e5, because ...Bxe5 wins the pawn: play 8.Ng5 and go after f7. If 7...Be7, play 8.Qb3 at once. If 6...Nf6 instead of taking, just castle.',
      q: 'What is wrong with his bishop on d6?', options: ['It blocks his d7 pawn', 'It can never move again', 'It is pinned to his king'], answer: 0 },
  },
  {
    id: 'ev-be7-d6', name: '5...Be7 6.d4 d6: 7.Qb3', group: 'Accepted: other retreats',
    requires: ['ev-be7'], from: 11, moves: `${C} Be7 d4 d6 Qb3 Na5 Bxf7+ Kf8 Qa4 Kxf7 Qxa5`,
    why: {
      Qb3: 'The same queen move: aim at f7 before he can castle.',
      'Bxf7+': 'His knight attacks your queen, so strike first. Your queen guards f7, so his king cannot take.',
      Qa4: 'Attack the knight on a5. If he takes your bishop, you take his knight.',
      Qxa5: 'Win the knight back. Material is level and he cannot castle any more.',
    },
    quiz: { before: 'Qb3', q: 'He held e5 with ...d6. What is strongest?', mark: ['f7', 'b3'], answer: 0, options: [
      O('Qb3', 'Qb3, aiming at f7', 'Right. Queen and bishop both look at f7, and he has no good way to cover it.'),
      O('d5', 'd5, chasing the knight', '...Na5 hits your bishop, and his knight gets a good game.'),
      O('dxe5', 'dxe5, opening the game', '...Nh6 covers f7. About equal, so your pawn has bought little.'),
    ] },
    plan: { text: 'Material is level and his king is stuck on f7: castle and keep the queens on. If 7...Be6, push d5 and it attacks the knight and the bishop together.',
      q: 'Who is better here?', options: ['You, his king cannot castle', 'Black, he has an extra piece', 'Black, your king is stuck'], answer: 0 },
  },
  {
    id: 'ev-ba5-bxc3', name: '7...Bxc3: 8.Nxc3', group: 'Accepted: 5...Ba5',
    requires: ['ev-ba5'], from: 13, moves: `${C} Ba5 d4 exd4 O-O Bxc3 Nxc3 dxc3 Qb3 Qe7 Ba3 Qf6 e5 Qg6 Qxc3`,
    why: {
      Nxc3: 'Take back with the knight. You give up more pawns and get every piece out.',
      Qb3: 'Aim at f7 with the queen behind the bishop.',
      Ba3: 'Hit the queen. The bishop then looks at f8.',
      e5: 'Hit the queen again and take d6 and f6 away.',
      Qxc3: 'Now take the pawn. Your pieces are far ahead.',
    },
    quiz: { before: 'Nxc3', q: 'He took on c3 with the bishop. What do you play?', mark: ['c3'], answer: 0, options: [
      O('Nxc3', 'Nxc3, developing', 'Right. A knight comes out, and if ...dxc3 your queen goes to b3 with a big attack.'),
      O('Qb3', 'Qb3, aiming at f7 first', '...Bxa1 takes your rook. You get something back, but much less than with Nxc3.'),
      O('Ng5', 'Ng5, going after f7', '...Nh6 covers f7 and the attack stalls.'),
    ] },
    plan: { text: 'You are two pawns down and winning on development. While the a3 bishop sees f8 he cannot castle short: bring rooks to e1 and d1. If 9...Qf6, push e5 at once.',
      q: 'Why is this so good for you?', options: ['Your pieces are all out and his are not', 'You are two pawns up', 'His queen is trapped'], answer: 0 },
  },
  {
    id: 'ev-bc5-nf6', name: '7...Nf6: 8.cxd4 and 9.e5', group: 'Accepted: 5...Bc5',
    requires: ['ev-bc5'], from: 13, moves: `${C} Bc5 d4 exd4 O-O Nf6 cxd4 Bb6 e5 Ng8 d5`,
    why: {
      cxd4: 'Take back with the pawn: it hits his bishop, and your centre is big.',
      e5: 'Chase the f6 knight before he castles.',
      d5: 'Now the other knight has to move too.',
    },
    quiz: { before: 'e5', q: 'His bishop is on b6 and his knight on f6. What do you play?', mark: ['e5', 'f6'], answer: 0, options: [
      O('e5', 'e5, chasing the knight', 'Right. The knight has to leave, and d5 comes next against the other one.'),
      O('Nc3', 'Nc3, developing', 'Good, but it lets him castle. e5 is much stronger.'),
      O('Ng5', 'Ng5, going after f7', '...O-O, and your knight has little to do on g5.'),
    ] },
    plan: { text: 'Your pawns are chasing both of his knights. If 10...Na5, Bd3 saves your bishop and you stay far ahead; then Nc3 and Re1. If 9...Ne4, Qe2 attacks the knight; if 9...Ng4, h3 chases it.',
      q: 'Why is e5 so strong?', options: ['It pushes his knight back and gains space', 'It wins his bishop at once', 'It trades the queens'], answer: 0 },
    trap: { start: `${C} Bc5 d4 exd4 O-O Nf6 cxd4 Bb6 e5`, moves: 'd5 exf6 dxc4 Re1+ Kf8 Ba3+ Kg8 d5', text: 'If he counters with ...d5, do not save your bishop: take the knight with exf6. Re1+ and Ba3+ drive his king to g8, then d5 hits the c6 knight. You are winning (engine: more than +5).' },
  },
  {
    id: 'ev-bc5-nf6-bb4', name: '8...Bb4: 9.e5', group: 'Accepted: 5...Bc5',
    requires: ['ev-bc5-nf6'], from: 15, moves: `${C} Bc5 d4 exd4 O-O Nf6 cxd4 Bb4 e5 d5 exf6 dxc4 fxg7 Rg8 d5`,
    why: {
      e5: 'Push at once with a hit on the f6 knight.',
      exf6: 'Take the knight and let the bishop go.',
      fxg7: 'Take one more: the pawn hits his rook.',
      d5: 'Hit the c6 knight while his pieces are loose.',
    },
    quiz: { before: 'e5', q: 'His bishop gave ground to b4. What is strongest?', mark: ['e5', 'f6'], answer: 0, options: [
      O('e5', 'e5, hitting the knight', 'Right. It is far the strongest, even though he can strike at your bishop with ...d5.'),
      O('Nc3', 'Nc3, developing', '...Bxc3 takes the knight and hits your rook on a1.'),
      O('Bg5', 'Bg5, pinning the knight', '...h6 and ...g5 break the pin, and you have only a small edge.'),
    ] },
    plan: { text: 'You are winning: material is level and he cannot castle short. If 12...Rxg7, take the knight with dxc6. If 9...Ne4, Qe2 attacks it.',
      q: 'What happened to his king side?', options: ['It was broken and he cannot castle short', 'Nothing', 'He won a rook'], answer: 0 },
  },
  {
    id: 'ev-be7-d5', name: '7...d5: 8.Bxd5', group: 'Accepted: other retreats',
    requires: ['ev-be7'], from: 13, moves: `${C} Be7 d4 exd4 Qb3 d5 Bxd5 Nf6 Bxf7+ Kf8 O-O Na5 Qa4 Kxf7 Qxa5`,
    why: {
      Bxd5: 'Take with the bishop, so f7 stays under fire.',
      'Bxf7+': 'His knight hits your bishop, so take on f7 with check. Your queen guards f7, so his king cannot take yet. Later you give the bishop back and win a knight for it.',
      'O-O': 'Castle before the next step: your king will be safe and his will not.',
      Qa4: 'Attack the knight on a5 and get your queen out of its way.',
      Qxa5: 'Win the piece back. Material is level.',
    },
    quiz: { before: 'Bxd5', q: 'He blocked your bishop with ...d5. What do you play?', mark: ['d5', 'f7'], answer: 0, options: [
      O('Bxd5', 'Bxd5, with the bishop', 'Right. Queen and bishop still aim at f7.'),
      O('exd5', 'exd5, with the pawn', '...Na5 hits your queen and bishop, and the attack is over.'),
      O('Bb5', 'Bb5, pinning the knight', '...a6 and Black wins the fight in the centre.'),
    ] },
    plan: { text: 'Material is level and his king can no longer castle: bring the rook to e1 and develop. If 8...Nh6, take that knight with the c1 bishop.',
      q: 'Whose king is safer?', options: ['Yours, you have castled', 'His', 'Both are in check'], answer: 0 },
  },
  {
    id: 'ev-bc5-nf6-be7', name: '8...Be7: 9.e5', group: 'Accepted: 5...Bc5',
    requires: ['ev-bc5-nf6'], from: 15, moves: `${C} Bc5 d4 exd4 O-O Nf6 cxd4 Be7 e5 Ng8 d5 Na5 Bd3`,
    why: {
      e5: 'Chase the f6 knight out with the pawn.',
      d5: 'Now chase the other one.',
      Bd3: 'Keep the bishop, aiming at h7.',
    },
    quiz: { before: 'd5', q: 'His knight went home to g8. What comes next?', mark: ['d5', 'c6'], answer: 0, options: [
      O('d5', 'd5, hitting the other knight', 'Right. Both his knights get pushed to bad squares.'),
      O('h3', 'h3, a quiet move', '...d5 lets him block the centre, and much of your edge goes.'),
      O('Nc3', 'Nc3, developing', 'Strong too, but d5 first takes the most space.'),
    ] },
    plan: { text: 'Your two centre pawns take away his squares. Play Re1 and Nc3 before attacking. If 9...Ne4 instead of retreating, push d5 anyway.',
      q: 'What do your pawns do?', options: ['Keep his pieces at home', 'Block your own bishops for good', 'Give check'], answer: 0 },
  },
  {
    id: 'ev-bb6-nxb4', name: '5...Nxb4: 6.a5', group: 'Declined, and 4...Nxb4',
    requires: ['ev-bb6'], from: 9, moves: `${B} Bb6 a4 Nxb4 a5 Bc5 c3 Nc6 O-O d6 d4 exd4 cxd4`,
    why: {
      a5: 'Hit the bishop first. It has to move before the knight can be dealt with.',
      c3: 'Now send the knight back.',
      'O-O': 'Castle before you open the centre. His king is still in the middle.',
      d4: 'Trap the bishop: your pawns cover b6 and b4, and his own pawn stands on d6.',
      cxd4: 'Take back and hit the bishop again. He cannot get out of this without losing material.',
    },
    quiz: { before: 'a5', q: 'He grabbed b4 after all. What is strongest?', mark: ['b6', 'b4'], answer: 0, options: [
      O('a5', 'a5, hitting the bishop', 'Right. The bishop has to move, and then c3 sends the knight back.'),
      O('d4', 'd4, hitting the bishop with the pawn', '...exd4, and your attack is much slower.'),
      O('Bb2', 'Bb2, developing', '...a5 stops your pawn and he holds on to more.'),
    ] },
    plan: { text: 'In this line his bishop on c5 has no safe square, so 9.d4 wins material. If 8...Nf6, 8...Be7 or 8...Bd6, play 9.d4 all the same.',
      q: 'After 8...d6 9.d4, where can the bishop on c5 go safely?', options: ['Nowhere', 'To b6', 'To b4'], answer: 0 },
  },
  {
    id: 'ev-ba5-6d6', name: '5...Ba5 6.d4 d6: 7.Qb3', group: 'Accepted: 5...Ba5',
    requires: ['ev-ba5'], from: 11, moves: `${C} Ba5 d4 d6 Qb3 Qe7 d5 Nd4 Nxd4 exd4 O-O`,
    why: {
      Qb3: 'Aim at f7 before he has finished developing.',
      d5: 'Take space and ask the c6 knight to move.',
      Nxd4: 'His knight hits your queen, so trade it.',
      'O-O': 'Castle. Your king is safe and the c3 pawn can take on d4 later.',
    },
    quiz: { before: 'Qb3', q: 'He held e5 with ...d6 and did not take. What do you play?', mark: ['f7', 'b3'], answer: 0, options: [
      O('Qb3', 'Qb3, aiming at f7', 'Right. He has to cover f7, and your centre keeps its choices.'),
      O('dxe5', 'dxe5, opening the game', '...Bg4 pins your knight and Black is better.'),
      O('Ng5', 'Ng5, going after f7', '...Nh6 covers f7, and your knight has nothing to do on g5.'),
    ] },
    plan: { text: 'This is his most solid setup and the game is about level: you have space for your pawn. Play Bb2 and Nd2 and go after the d4 pawn. If 7...Qd7, just castle; if 7...Qf6, push d5 and you win material.',
      q: 'What do you have for the pawn?', options: ['Space and easy development', 'A piece', 'A mating attack already'], answer: 0 },
  },
  {
    id: 'ev-be7-na5', name: '6...Na5: 7.Bd3', group: 'Accepted: other retreats',
    requires: ['ev-be7'], from: 11, moves: `${C} Be7 d4 Na5 Bd3 exd4 cxd4 d5 exd5`,
    why: {
      Bd3: 'Keep the bishop. It guards e4 and the knight on a5 is now far from the game.',
      cxd4: 'Take back and keep the centre.',
      exd5: 'Take, and keep the material level.',
    },
    quiz: { before: 'Bd3', q: 'His knight attacks your bishop. What do you play?', mark: ['a5', 'c4'], answer: 0, options: [
      O('Bd3', 'Bd3, keeping the bishop', 'Right. The bishop stays useful and your e4 pawn is guarded.'),
      O('Bxf7+', 'Bxf7+, taking on f7 with check', 'After ...Kxf7 and Nxe5+ you have two pawns for a bishop, and that is not enough.'),
      O('Qa4', 'Qa4, moving the queen up', '...Nxc4 takes your bishop, and after Qxc4 he is still a pawn up.'),
    ] },
    plan: { text: 'Material is level: castle and bring out the b1 knight. If 9...Qxd5, Nc3 hits the queen; if 9...Nf6, Qa4+ gives check and attacks the a5 knight.',
      q: 'Where is Black behind?', options: ['His knight sits on the edge at a5', 'He is a rook down', 'His queen is trapped'], answer: 0 },
  },
  {
    id: 'ev-bd6-main', name: '5...Bd6 7...Be7: 8.Qb3', group: 'Accepted: other retreats',
    requires: ['ev-bd6'], from: 13, moves: `${C} Bd6 d4 exd4 O-O Be7 Qb3 Na5 Bxf7+ Kf8 Qa4 Kxf7 Qxa5`,
    why: {
      Qb3: 'His bishop has left d6, so go back to the usual plan and aim at f7.',
      'Bxf7+': 'His knight hits your queen, so strike first.',
      Qa4: 'Attack the knight on a5.',
      Qxa5: 'Win the knight back. His king is on f7 and cannot castle.',
    },
    quiz: { before: 'Bxf7+', q: 'His knight attacks your queen and bishop. What do you play?', mark: ['f7', 'a5'], answer: 0, options: [
      O('Bxf7+', 'Bxf7+, with check first', 'Right. After ...Kf8 the queen goes to a4 and you get the knight.'),
      O('Qc2', 'Qc2, saving the queen', '...Nxc4 takes your bishop for nothing.'),
      O('Qa4', 'Qa4, hitting the knight', '...Nxc4 first, and after Qxc4 your best attacking piece is gone and he keeps the extra pawns.'),
    ] },
    plan: { text: 'You are one pawn down and his king has lost castling. Develop with the queen still on the board and go after the d4 pawn.',
      q: 'What do you have for the pawn?', options: ['His king is stuck in the open', 'An extra piece', 'A queen against a rook'], answer: 0 },
  },
];

export const EORDER = EPIECES.map(P => P.id);
