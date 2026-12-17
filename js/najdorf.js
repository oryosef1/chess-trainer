// Prep for one game (Or, 2026-12-18): White against a Sicilian Najdorf player, met head-on with the English Attack (6.Be3, f3, Qd2, O-O-O, g4).
// Or's White repertoire keeps 2.c3 against the Sicilian (js/white.js); this tree is a prep tree next to it (TREES.najdorf in js/app.js, slot 'prep').
// Same shape as PIECES in js/caro.js, plus group and an optional trap. Every taught move, quiz option and line end checked with Stockfish at depth 22:
//   ~/chess-trainer-tools/.venv/bin/python tools/check.py js/najdorf.js NPIECES w --sf --depth 22 --ends
// Hebrew: js/i18n-he-najdorf.js.
const line = (...parts) => parts.join(' ');
const at = s => s.split(' ').length; // the index of the next move after the line s

// the trunk: 1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3 a6 6.Be3
const OPEN = 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3';
const T6 = line(OPEN, 'a6 Be3');
const E8 = line(T6, 'e5 Nb3 Be6 f3');                       // 6...e5 7.Nb3 Be6 8.f3
const E10 = line(E8, 'Be7 Qd2 O-O O-O-O');                  // ... 10.O-O-O
const X8 = line(T6, 'e6 f3 b5 g4');                         // 6...e6 7.f3 b5 8.g4
const G10 = line(T6, 'Ng4 Bg5 h6 Bh4 g5 Bg3 Bg7 h3');       // 6...Ng4 ... 10.h3

export const NPIECES = [
  {
    id: 'nj-trunk', group: 'The start: the Open Sicilian', name: 'The start: 2.Nf3 d6 3.d4, then 6.Be3', requires: [],
    moves: T6, from: 0,
    why: {
      e4: 'Take space in the centre and open lines for your queen and your f1 bishop.',
      Nf3: 'Develop and get ready for d4. Against this player you play the Open Sicilian, not your usual 2.c3: you meet his Najdorf head-on.',
      d4: 'Open the centre. After ...cxd4 you take back with the knight and you have more space and faster development.',
      Nxd4: 'Take back with the knight. It stands well in the centre, and your queen stays at home, safe from ...Nc6.',
      Nc3: 'Guard the e4 pawn with a developing move. The knight also watches d5, the key square in every Najdorf.',
      Be3: 'The English Attack. The bishop guards d4. Next come f3, Qd2 and long castling, then the g-pawn runs at his king.',
    },
    quiz: { before: 'Nc3', q: 'His knight on f6 attacks your e4 pawn. How do you guard it?', mark: ['f6', 'e4'],
      options: [
        { san: 'Nc3', t: 'Nc3, developing', why: 'Right. The knight guards e4, develops and watches d5. This is the main line of the Open Sicilian.' },
        { san: 'Bd3', t: 'Bd3, with the bishop', why: 'It guards e4, but the bishop is passive on d3 and blocks your queen on the d-file. Nc3 develops a piece and also watches d5 (engine: about equal after Bd3).' },
        { san: 'Bc4', t: 'Bc4, aiming at f7', why: 'It does not guard e4: ...Nxe4 just takes the pawn, and you only get it back with tricks (engine: about equal, a messy game).' },
      ], answer: 0 },
    plan: { text: 'The English Attack: f3, Qd2, castle long, then g4 and g5 to chase his f6 knight and storm his king. His main answers are 6...e5 (7.Nb3), 6...e6 (7.f3) and 6...Ng4 (7.Bg5); each has its own pieces. Against 5...e6 play 6.Be3 a6 7.f3: that is this tree\'s 6...e6 line.',
      q: 'What is the plan of the English Attack?', options: ['f3, Qd2, castle long, then g4 and g5', 'Castle short and push the queenside pawns', 'Trade queens as early as you can'], answer: 0 },
  },

  /* ---- 6...e5 ---- */
  {
    id: 'nj-e5', group: 'Against 6...e5', name: 'Main line: 6...e5 7.Nb3 Be6 8.f3 Be7 9.Qd2 O-O 10.O-O-O', requires: ['nj-trunk'],
    moves: E10, from: at(T6),
    why: {
      Nb3: 'The knight is attacked. On b3 it is safe, it watches c5 and d4, and it keeps out of the way of your f-pawn.',
      f3: 'Guard e4 and stop ...Ng4, which would hit your e3 bishop. It also gets g4 ready.',
      Qd2: 'Connect the queen with the e3 bishop and get ready to castle long.',
      'O-O-O': 'Castle long. Your king is safe on the queenside, your rook faces his d6 pawn, and your g-pawn is free to storm his king.',
    },
    quiz: { before: 'Nb3', q: 'His ...e5 attacks your knight on d4. What do you do?', mark: ['e5', 'd4'],
      options: [
        { san: 'Nb3', t: 'Nb3, a safe square', why: 'Right. The knight is safe on b3 and you keep the English Attack plan: f3, Qd2, castle long.' },
        { san: 'f3', t: 'f3, the English Attack move at once', why: '...exd4 just wins your knight: it was attacked. Move it first (engine: Black about +3.5).' },
        { san: 'Nf5', t: 'Nf5, into his position', why: '...d5! hits your centre, and the f5 knight has no pawn to back it up (engine: Black about +0.6).' },
      ], answer: 0 },
    plan: { text: 'The main line. Next: 10...Nbd7 11.g4 and the pawn storm (next piece). Against ...h5, which stops g4, jump in with Nd5. The two storms race: yours at his king, his ...b5-b4 at yours. Push your pawns first; do not stop to defend.',
      q: 'Why does f3 come before Qd2 here?', options: ['It stops ...Ng4 hitting your e3 bishop, and guards e4', 'It gets ready to castle short', 'It attacks his queen'], answer: 0 },
  },
  {
    id: 'nj-e5-g4', group: 'Against 6...e5', name: 'The storm: 11.g4 b5 12.g5 Nh5 13.Nd5', requires: ['nj-e5'],
    moves: line(E10, 'Nbd7 g4 b5 g5 Nh5 Nd5 Bxd5 exd5'), from: at(E10),
    why: {
      g4: 'Start the storm. g5 next chases his f6 knight, the piece that guards his king.',
      g5: 'Chase the knight. Its good square d7 is taken by his other knight, so it has to go to the edge, to h5.',
      Nd5: 'Jump into d5, the hole his ...e5 left. He has to take it, or you take on e7 and his dark squares are weak.',
      exd5: 'Take back with the pawn. His good bishop is gone and your d5 pawn cramps him. Your b3 knight can go to a5 and c6.',
    },
    quiz: { before: 'g4', q: 'Both sides have castled on opposite sides. What is your plan now?', mark: ['g2', 'f6'],
      options: [
        { san: 'g4', t: 'g4, the pawn storm', why: 'Right. g5 comes next and chases his f6 knight away from his king (engine: about +0.3).' },
        { san: 'Nd5', t: 'Nd5 at once', why: 'Too early: ...Nxd5 exd5 Bf5 and his bishop escapes with gain of time. Keep Nd5 for after g4 and g5 (engine: about equal).' },
        { san: 'Bd3', t: 'Bd3, developing', why: 'Slow. ...b5 and ...Nc4 hit your queen and bishop, and his attack comes first (engine: Black about +0.4).' },
      ], answer: 0 },
    plan: { text: 'His knight on h5 is out of play. He often plays ...f6 to free it: take with gxf6 when it opens the g-file for your rooks, and bring the b3 knight to a5. If he answers 12.g5 with 12...b4 instead, step back with 13.Ne2 and play f4 and f5 next.',
      q: 'Where does your b3 knight go after exd5?', options: ['To a5, and on to c6', 'Back to d4', 'To c1'], answer: 0 },
  },
  {
    id: 'nj-e5-h5', group: 'Against 6...e5', name: 'Against 8...h5: 9.Qd2 Nbd7 10.Nd5', requires: ['nj-e5'],
    moves: line(E8, 'h5 Qd2 Nbd7 Nd5 Bxd5 exd5 g6 O-O-O'), from: at(E8),
    why: {
      Qd2: 'Develop and get ready to castle long, as always.',
      Nd5: 'His ...h5 stopped g4, so use the other plan: jump into d5. The knight is too strong to leave there.',
      exd5: 'Take back with the pawn. His light bishop is gone and your d5 pawn cramps him.',
      'O-O-O': 'Castle long. Your king is safe, your rook backs up the d5 pawn, and your queen and bishop aim at his kingside.',
    },
    quiz: { before: 'Nd5', q: 'He played ...h5 to stop your g4. What now?', mark: ['h5', 'd5'],
      options: [
        { san: 'Nd5', t: 'Nd5, into the hole', why: 'Right. d5 is the hole his ...e5 left. He takes, you take back with the pawn, and his position is cramped (engine: about +0.35).' },
        { san: 'g4', t: 'g4 anyway', why: '...hxg4 and the h-file opens for his rook, not yours. Your pawn storm is gone before it starts.' },
        { san: 'h3', t: 'h3, getting g4 ready', why: 'Slow. ...Be7 and ...b5 come first, and g4 still opens the h-file for his rook, not yours (engine: about equal).' },
      ], answer: 0 },
    plan: { text: 'He will try ...Nb6 to win your d5 pawn. Answer 13.Kb1: if he takes it with ...Nbxd5, play Bg5 and then Bd3 or Bc4, and your pieces are faster than his (engine: about +0.3). Against 9...Be7 and ...h5 a move later, the same idea works: Nd5.',
      q: 'Why does Nd5 work against ...h5?', options: ['...h5 stopped g4, and d5 is the hole his ...e5 left', 'It wins a pawn', 'It traps his queen'], answer: 0 },
  },

  /* ---- 6...e6 ---- */
  {
    id: 'nj-e6', group: 'Against 6...e6', name: 'Main line: 6...e6 7.f3 b5 8.g4', requires: ['nj-trunk'],
    moves: X8, from: at(T6),
    why: {
      f3: 'Guard e4 and get ready for g4. The same set-up as against ...e5: f3, Qd2, castle long.',
      g4: 'The English Attack: the g-pawn runs at his f6 knight. If the knight moves, his king loses its best guard.',
    },
    quiz: { before: 'f3', q: 'He played 6...e6. Your plan is g4 and g5 against his f6 knight. What comes first?', mark: ['f2', 'e4'],
      options: [
        { san: 'f3', t: 'f3, guarding e4', why: 'Right. e4 is safe, ...Ng4 is stopped, and g4 is ready (engine: about +0.4).' },
        { san: 'Nf5', t: 'Nf5, a knight sacrifice', why: '...exf5 and you have given a piece for nothing yet. The knight sacrifices on f5 come later, when his king is in the centre and your pieces are out.' },
        { san: 'Bd3', t: 'Bd3, developing', why: 'The bishop blocks your queen and does not help the attack. ...b5 and ...Bb7 hit e4 and he is fine.' },
      ], answer: 0 },
    plan: { text: 'He has three main answers: 8...h6 (stops g5 for a while), 8...Nfd7 (the knight leaves before g5 comes) and 8...b4 (his own storm). Each has its own piece. Your plan stays the same: Qd2, castle long, then h4 and g5.',
      q: 'What does g4 want?', options: ['g5, chasing his f6 knight from his king', 'To castle short', 'To trade queens'], answer: 0 },
  },
  {
    id: 'nj-e6-h6', group: 'Against 6...e6', name: 'Against 8...h6: 9.Qd2 b4 10.Na4', requires: ['nj-e6'],
    moves: line(X8, 'h6 Qd2 b4 Na4 Nbd7 O-O-O Ne5 Qxb4'), from: at(X8),
    why: {
      Qd2: 'Develop and get ready to castle long. With ...h6 he stopped g5 for now: h4 will bring it back later.',
      Na4: 'The knight is attacked. On a4 it is safe, and your queen now hits the b4 pawn.',
      'O-O-O': 'Castle long. His b-pawn is alone and far ahead, so your king is safe, and b4 is still hanging.',
      Qxb4: 'Take the pawn. He gets some play for it, but you are a pawn up and your knight comes back to c3 next (engine: about equal).',
    },
    quiz: { before: 'Na4', q: 'His ...b4 attacks your c3 knight. Where does it go?', mark: ['b4', 'c3'],
      options: [
        { san: 'Na4', t: 'Na4, to the side', why: 'Right. The knight is safe on a4 and your queen now attacks b4.' },
        { san: 'O-O-O', t: 'O-O-O, castling first', why: '...bxc3 just takes your knight: it was attacked. Move it first (engine: Black about +3.5).' },
        { san: 'Nd5', t: 'Nd5, into the centre', why: '...exd5 and the knight is gone for a pawn. There is no attack yet to pay for it (engine: Black about +2.7).' },
      ], answer: 0 },
    plan: { text: 'After 12.Qxb4 he plays ...Bd7 and ...Qc7 or ...d5. Bring the a4 knight back with Nc3, keep the extra pawn, and push h4 and g5 when you can. If he plays 9...Nbd7 instead of ...b4, castle long and then h4.',
      q: 'Why does the knight go to a4?', options: ['It is safe there, and your queen then attacks b4', 'It attacks his king', 'It guards e4'], answer: 0 },
  },
  {
    id: 'nj-e6-nfd7', group: 'Against 6...e6', name: 'Against 8...Nfd7: 9.Qd2 Nb6 10.O-O-O', requires: ['nj-e6'],
    moves: line(X8, 'Nfd7 Qd2 Nb6 O-O-O N8d7 a3'), from: at(X8),
    why: {
      Qd2: 'Develop and get ready to castle long. His knight left f6, so his kingside has one defender less.',
      'O-O-O': 'Castle long. Your rook comes to d1 and your g- and h-pawns are free to run.',
      a3: 'Stop ...b4, so your c3 knight stays where it guards e4 and d5. Then h4 and g5.',
    },
    quiz: { before: 'a3', q: 'His pawn wants to come to b4 and chase your c3 knight. What do you do?', mark: ['b5', 'c3'],
      options: [
        { san: 'a3', t: 'a3, stopping ...b4', why: 'Right. Now ...b4 opens nothing, your knight stays on c3, and you can go on with h4 and g5 (engine: about +0.7).' },
        { san: 'Bd3', t: 'Bd3, developing', why: '...b4 chases your knight and ...Nc5 hits the bishop: his attack comes first.' },
        { san: 'Kb1', t: 'Kb1, a safe square', why: 'Good later, but ...b4 at once makes your knight move and ...d5 opens the centre (engine: less for you than a3).' },
      ], answer: 0 },
    plan: { text: 'His knights went back to d7 and b6, so his kingside has few defenders. Push h4 and g5 (or f4 and f5), and put a rook on g1 if the g-file opens. Your king is safe behind a3.',
      q: 'Why play a3?', options: ['To stop ...b4 chasing your c3 knight', 'To castle short', 'To attack his queen'], answer: 0 },
  },
  {
    id: 'nj-e6-b4', group: 'Against 6...e6', name: 'Against 8...b4: 9.Nce2 e5 10.Nf5', requires: ['nj-e6'],
    moves: line(X8, 'b4 Nce2 e5 Nf5'), from: at(X8),
    why: {
      Nce2: 'The knight steps away from ...b4 and heads for g3, near your king and his.',
      Nf5: 'His ...e5 attacks your d4 knight. On f5 it is a strong attacker: it hits d6 and g7, and ...Bxf5 gxf5 opens your g-file.',
    },
    quiz: { before: 'Nf5', q: 'His ...e5 attacks your d4 knight. Where does it go?', mark: ['e5', 'd4', 'f5'],
      options: [
        { san: 'Nf5', t: 'Nf5, forward', why: 'Right. The knight is strong on f5. If he takes it with ...Bxf5, gxf5 opens the g-file for your rooks (engine: about +0.2).' },
        { san: 'Nb3', t: 'Nb3, back', why: 'Safe, but passive: ...h6 and ...d5 and he has the centre (engine: about equal).' },
        { san: 'Qd2', t: 'Qd2, castling next', why: '...exd4 just takes your knight: it was attacked. Move it first (engine: Black about +0.9).' },
      ], answer: 0 },
    plan: { text: 'If he chases the knight with ...g6, go back with Nfg3: both knights then guard e4 and watch f5 and h5. Then Qd2, castle long and h4 and g5. Against ...d5, take on d5 and keep your pieces active.',
      q: 'What happens if he takes your f5 knight with ...Bxf5?', options: ['gxf5 opens the g-file for your rooks', 'You lose a piece', 'His king is safe'], answer: 0 },
  },

  /* ---- 6...Ng4 ---- */
  {
    id: 'nj-ng4', group: 'Against 6...Ng4', name: 'Main line: 6...Ng4 7.Bg5 h6 8.Bh4 g5 9.Bg3 Bg7 10.h3', requires: ['nj-trunk'],
    moves: G10, from: at(T6),
    why: {
      Bg5: 'Keep the bishop. On e3 the knight would take it; on g5 it is safe and he has to push pawns to chase it.',
      Bh4: 'Stay on the diagonal. Going back to c1 or d2 would waste the moves you have.',
      Bg3: 'The bishop is safe on g3. His pawns on g5 and h6 now stand out, and his king will not be safe on the kingside.',
      h3: 'Ask the knight where it is going. It has to go back, to e5 or f6, and you play f3 or Qf3 next.',
    },
    quiz: { before: 'Bg5', q: 'His knight jumped to g4 and attacks your e3 bishop. What do you do?', mark: ['g4', 'e3'],
      options: [
        { san: 'Bg5', t: 'Bg5, keeping the bishop', why: 'Right. The bishop is safe on g5, and to chase it he has to push ...h6 and ...g5, which weakens his kingside (engine: about +0.3).' },
        { san: 'Qd2', t: 'Qd2, developing', why: '...Nxe3 Qxe3 and he has the two bishops for free (engine: Black about +0.2).' },
        { san: 'Qf3', t: 'Qf3, hitting the knight', why: 'The knight just takes: ...Nxe3 Qxe3, and your good bishop is gone (engine: Black about +0.2).' },
      ], answer: 0 },
    plan: { text: 'He chased your bishop with ...h6 and ...g5, so his kingside is full of holes. Against 10...Ne5 play 11.f3 and 12.Bf2 (next piece); against 10...Nf6 play 11.Qf3. Then castle long, and h4 against his g5 pawn.',
      q: 'Why is ...g5 a weakness for him?', options: ['His kingside pawns are loose and his king has no safe home there', 'It wins your bishop', 'It guards his king'], answer: 0 },
  },
  {
    id: 'nj-ng4-ne5', group: 'Against 6...Ng4', name: 'Against 10...Ne5: 11.f3 Nbc6 12.Bf2', requires: ['nj-ng4'],
    moves: line(G10, 'Ne5 f3 Nbc6 Bf2'), from: at(G10),
    why: {
      f3: 'Guard e4 and take the g4 square from his knight. Your king goes long later.',
      Bf2: 'Put the bishop where it guards d4. Only now is Qd2 safe (see the trap below).',
    },
    quiz: { before: 'Bf2', q: 'His knights on e5 and c6 both look at your d4 knight. What do you play?', mark: ['e5', 'c6', 'd4'],
      options: [
        { san: 'Bf2', t: 'Bf2, guarding d4', why: 'Right. Now ...Nxd4 is met by Bxd4, and Qd2 and long castling come next (engine: about +0.15).' },
        { san: 'Qd2', t: 'Qd2, castling next', why: '...Nxd4! and Qxd4 runs into ...Nxf3+, a fork of your king and queen (engine: Black about +6).' },
        { san: 'Nxc6', t: 'Nxc6, trading', why: '...bxc6 helps him: his pawns cover d5, the b-file opens for his rook and his e5 knight is strong (engine: Black about +0.6).' },
      ], answer: 0 },
    plan: { text: 'Next: Qd2 and castle long, then h4 to open the h-file against his loose g5 pawn. If he trades on d4 with ...Nxd4, take back with the bishop: Bxd4.',
      q: 'Why does the bishop go to f2 before Qd2?', options: ['To guard d4, so ...Nxd4 and ...Nxf3+ do not work', 'To castle short', 'To attack his king'], answer: 0 },
    trap: { start: line(G10, 'Ne5 f3 Nbc6'), moves: 'Qd2 Nxd4 Qxd4 Nxf3+',
      text: 'Never 12.Qd2? here. 12...Nxd4! and if you take back with the queen, ...Nxf3+ forks your king and queen (engine: Black about +6). Bf2 first, so the bishop takes back on d4.' },
  },
  {
    id: 'nj-ng4-nf6', group: 'Against 6...Ng4', name: 'Against 10...Nf6: 11.Qf3', requires: ['nj-ng4'],
    moves: line(G10, 'Nf6 Qf3 Qc7 O-O-O'), from: at(G10),
    why: {
      Qf3: 'Guard e4 with the queen and get ready to castle long. h3 took the g4 square away from his pieces.',
      'O-O-O': 'Castle long. Your rook comes to d1 and your king is safe; his king has no good home with his pawns on g5 and h6.',
    },
    quiz: { before: 'Qf3', q: 'His knight went back to f6 and attacks e4 again. How do you guard it?', mark: ['f6', 'e4'],
      options: [
        { san: 'Qf3', t: 'Qf3, with the queen', why: 'Right. The queen guards e4 and long castling comes next (engine: about +0.4).' },
        { san: 'Bh2', t: 'Bh2, tucking the bishop away', why: 'It wastes a move: the bishop was already safe on g3. Qf3 guards e4 and gets you ready to castle (engine: about equal after Bh2).' },
        { san: 'Nf5', t: 'Nf5, a jump forward', why: '...Bxf5 exf5 and your e-pawn has left the centre. The knight was worth more than his bishop here (engine: Black about +0.15).' },
      ], answer: 0 },
    plan: { text: 'Castle long, then Be2 and h4 against his g5 pawn. If he plays ...Nc6, you can trade on c6 or go back to b3. His king has no safe place.',
      q: 'Where does your king go?', options: ['To the queenside: castle long', 'Castle short', 'It stays in the centre'], answer: 0 },
  },
];

export const NORDER = NPIECES.map(P => P.id);

// The games this prep was made for: Or with White, 1.e4 c5 2.Nf3 d6 3.d4, and Black's 5th move ...a6 (the Najdorf, by any move order).
export const najdorfGame = g => !!g && g.color === 'w' && Array.isArray(g.san) && g.san[0] === 'e4' && g.san[1] === 'c5' && g.san[2] === 'Nf3' && g.san[3] === 'd6' && g.san[4] === 'd4' && g.san[9] === 'a6';
