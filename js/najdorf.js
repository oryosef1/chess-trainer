// The Open Sicilian, the White answer to 1...c5 (2026-12-22; it takes the place of 2.c3, which is parked: js/app.js applyRep).
// One set-up wherever it works: Be3, f3, Qd2, long castling, g4. The tree is TREES.najdorf in js/app.js (the key stayed, so saved cards stay).
// Same shape as PIECES in js/caro.js, plus group and an optional trap. Lines of one group sit together, in the order they are shown.
// Checked with Stockfish at depth 22: tools/check.py (moves, quiz, line ends) and tools/check_open_sicilian.py (what the texts say).
//   ~/chess-trainer-tools/.venv/bin/python tools/check.py js/najdorf.js NPIECES w --sf --depth 22 --ends
//   ~/chess-trainer-tools/.venv/bin/python tools/check_open_sicilian.py
// Hebrew: js/i18n-he-najdorf.js.
const line = (...parts) => parts.join(' ');
const at = s => s.split(' ').length; // the index of the next move after the line s

// 2...Nc6 and 2...e6 after 3.d4 cxd4 4.Nxd4
const SI = 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4';
const SE = 'e4 c5 Nf3 e6 d4 cxd4 Nxd4';
// the Accelerated Dragon
const ACC7 = line(SI, 'g6 Nc3 Bg7 Be3 Nf6 Bc4');
const ACC_B = line(ACC7, 'O-O Bb3');
const ACC = line(ACC_B, 'd6 f3');
const ACC_G = line(SI, 'g6 Nc3 Bg7 Be3 Nf6 f3 O-O g4 d5');     // the move order with ...g6 and ...d5
// the Najdorf: 1.e4 c5 2.Nf3 d6 3.d4 cxd4 4.Nxd4 Nf6 5.Nc3 a6 6.Be3
const OPEN = 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3';
const DRAGON = line(OPEN, 'g6 Be3 Bg7 f3 O-O Qd2 Nc6 O-O-O');
const T6 = line(OPEN, 'a6 Be3');
const E8 = line(T6, 'e5 Nb3 Be6 f3');                       // 6...e5 7.Nb3 Be6 8.f3
const E10 = line(E8, 'Be7 Qd2 O-O O-O-O');                  // ... 10.O-O-O
const X8 = line(T6, 'e6 f3 b5 g4');                         // 6...e6 7.f3 b5 8.g4
const G10 = line(T6, 'Ng4 Bg5 h6 Bh4 g5 Bg3 Bg7 h3');       // 6...Ng4 ... 10.h3

export const NPIECES = [
  /* ---- the Dragon and ...g6 ---- */
  {
    id: 'nj-acc', group: 'Dragon and Accelerated Dragon', name: 'Against 4...g6: the Accelerated Dragon', requires: [],
    moves: ACC, from: 0,
    why: {
      e4: 'Take space in the centre and open lines for your queen and your f1 bishop.',
      Nf3: 'Develop and get ready for d4. This is the Open Sicilian: you take back on d4 with a piece and get more room.',
      d4: 'Open the centre. After ...cxd4 you take back with the knight and you have more space.',
      Nxd4: 'Take back with the knight. It stands well in the centre, and your queen stays at home.',
      Nc3: 'Guard the e4 pawn with a developing move. The knight also watches d5.',
      Be3: 'Develop and give your d4 knight a second guard: his knight and his g7 bishop both aim at it.',
      Bc4: 'Aim at f7 and watch d5, the square his freeing move ...d5 needs.',
      Bb3: 'Step back now. With the bishop on c4, ...Nxe4 and then ...d5 would fork two of your pieces. On b3 it is safe and still aims at f7.',
      f3: 'Guard e4 and take the g4 square from his knight, so your e3 bishop stays. Now Qd2 and long castling come.',
    },
    quiz: { fine: ['f3'], before: 'Bc4', q: 'He plays ...g6 and ...Bg7 with his knight on c6. Your light bishop is still at home. What do you play?', mark: ['f7', 'd5'],
      options: [
        { san: 'Bc4', t: 'Bc4, watching d5', why: 'Right. The bishop aims at f7 and makes ...d5 hard for him (engine: about +0.3).' },
        { san: 'f3', t: 'f3, the usual set-up at once', why: 'Not yet: ...O-O and then ...d5 open the centre at once and he is equal (engine: about equal). Bc4 watches d5 first.' },
        { san: 'Nxc6', t: 'Nxc6, trading', why: '...bxc6 gives his rook the b-file, and his c6 pawn helps him play ...d5 (engine: about equal).' },
      ], answer: 0 },
    plan: { text: 'Then Qd2 and long castling. Your attack is h4 and h5 against his king, with Bh6 to trade his g7 bishop. After 8...d6 the line with 9...Bd7 goes on from here. Against 8...a5 there is a line of its own.',
      q: 'What do you do about his g7 bishop?', options: ['Qd2 and Bh6, to trade it', 'Leave it and push f4 and e5 at once', 'Castle short and push the queenside pawns'], answer: 0 },
    trap: { start: line(ACC_G, 'e5 Nd7 f4 f6'), moves: 'Ne6 Qa5 Nxf8',
      text: 'After 7.f3 O-O 8.g4 d5, 9.g5 keeps the pawn storm going; 9.e5 is too early (engine: Black about +1.6 after ...Nd7). If 10.f4 f6? comes next, 11.Ne6! is far stronger than 11.e6: it forks his queen, rook and bishop (engine: about +5). Also know that 8.g4 itself allows 8...Qb6! (engine: Black about +1.1), so this line starts with 7.Bc4.' },
  },
  {
    id: 'nj-acc-d6', group: 'Dragon and Accelerated Dragon', name: 'Main line: 8...d6 9.f3 Bd7 10.Qd2 Rc8 11.O-O-O', requires: ['nj-acc'],
    moves: line(ACC, 'Bd7 Qd2 Rc8 O-O-O Ne5 Kb1'), from: at(ACC),
    why: {
      Qd2: 'The queen lines up behind your e3 bishop. Bh6 can now trade his g7 bishop, and long castling is ready.',
      'O-O-O': 'Castle long. Your king leaves the centre and your rook comes to the d-file, which has no pawn of yours on it.',
      Kb1: 'A safety move: your king steps off the c-file, where his rook looks and his knight is heading.',
    },
    quiz: { before: 'Kb1', q: 'His rook is on c8 and his knight came to e5. What do you play?', mark: ['c8', 'e5', 'c1'],
      options: [
        { san: 'Kb1', t: 'Kb1, stepping off the c-file', why: 'Right. Your king is safer on b1 and the attack comes next (engine: about +0.75).' },
        { san: 'g4', t: 'g4, attacking at once', why: '...b5! and his pawns reach you first, with ...b4 next (engine: Black about +1.2).' },
        { san: 'Bh6', t: 'Bh6, trading his bishop', why: '...Bxh6 Qxh6 and then ...Rxc3!: he gives a rook for your knight, breaks your queenside pawns and is fine (engine: about equal).' },
      ], answer: 0 },
    plan: { text: 'Next h4 and h5 to open his king. If he plays ...Nc4, take it, Bxc4 Rxc4, then g4 (engine: about +1.3). If he trades on d4 with 10...Nxd4, take back with the bishop, and answer ...b5 with a4.',
      q: 'Your king is safe on b1. How do you attack?', options: ['h4 and h5, to open the h-file', 'Trade the queens at once', 'Bring the king back to the centre'], answer: 0 },
  },
  {
    id: 'nj-acc-a5', group: 'Dragon and Accelerated Dragon', name: 'Against 8...a5: 9.f3 d5 10.exd5', requires: ['nj-acc'],
    moves: line(ACC_B, 'a5 f3 d5 exd5 Nb4 Nde2'), from: at(ACC_B),
    why: {
      f3: 'Guard e4. Now if ...a4 comes, your bishop can simply take the pawn.',
      exd5: 'Take the pawn. He has to spend moves to win it back.',
      Nde2: 'The knight steps back before the g7 bishop can hit it, and it guards your c3 knight.',
    },
    quiz: { before: 'f3', q: 'He plays 8...a5 and wants ...a4 against your bishop. What do you play?', mark: ['a4', 'b3', 'e4'],
      options: [
        { san: 'f3', t: 'f3, guarding e4 first', why: 'Right. e4 is safe (engine: about equal), and if ...a4 comes you can take it with Bxa4.' },
        { san: 'Qd2', t: 'Qd2, castling next', why: '...a4! and after Nxa4 ...Nxe4 his knight hits your queen: he is clearly better (engine: Black about +1).' },
        { san: 'Ndb5', t: 'Ndb5, a knight jump', why: '...a4 comes anyway, and your knight on b5 does little (engine: about equal).' },
      ], answer: 0 },
    plan: { text: 'If 11...a4, take it: 12.Nxa4 Nfxd5 13.Bf2, about equal with your pieces developed. If 11...e6, play 12.Bd4, then Qd2 and castle long (engine: about +0.5).',
      q: 'What can you do if he pushes ...a4 after 9.f3?', options: ['Take it with the bishop', 'Nothing: the bishop is trapped', 'Castle short'], answer: 0 },
    trap: { start: line(ACC_B, 'a5'), moves: 'Qd2 a4 Nxa4 Nxe4',
      text: 'Do not play 9.Qd2 here: 9...a4! and after 10.Nxa4 Nxe4 his knight hits your queen (engine: Black about +1). Play 9.f3 first.' },
  },
  {
    id: 'nj-acc-qa5', group: 'Dragon and Accelerated Dragon', name: 'Against 7...Qa5: 8.O-O d6 9.h3', requires: ['nj-acc'],
    moves: line(ACC7, 'Qa5 O-O d6 h3'), from: at(ACC7),
    why: {
      'O-O': 'Castle short this time. His queen on a5 pins your c3 knight, and castling takes your king out of the pin.',
      h3: 'Stop ...Ng4, which would hit your e3 bishop.',
    },
    quiz: { before: 'O-O', q: 'His queen on a5 pins your c3 knight. What do you play?', mark: ['a5', 'c3', 'e1'],
      options: [
        { san: 'O-O', t: 'O-O, out of the pin', why: 'Right. The pin is gone and your knight guards e4 again (engine: about +0.4). If he takes anyway, 8...Nxe4?? 9.Nxe4 wins a knight.' },
        { san: 'Qd2', t: 'Qd2, the usual set-up', why: '...Nxe4! wins a pawn, because your c3 knight is pinned (engine: Black about +0.8).' },
        { san: 'f3', t: 'f3, guarding e4', why: 'Sharp and not needed: ...Qb4 hits your bishop and b2, and the natural 9.Bb3 runs into ...Nxe4!.' },
      ], answer: 0 },
    plan: { text: 'Then Re1, and after ...Bd7 step back with Nb3, which hits his queen. His queen has to move again, and your centre stays safe.',
      q: 'Why do you castle short here?', options: ['It ends the pin, so your c3 knight guards e4 again', 'It attacks his queen', 'It wins a pawn'], answer: 0 },
  },
  {
    id: 'nj-acc-g6', group: 'Dragon and Accelerated Dragon', name: 'The 2...g6 order: 3.d4 cxd4 4.Nxd4', requires: ['nj-acc'],
    moves: 'e4 c5 Nf3 g6 d4 cxd4 Nxd4 Bg7 Nc3 Nc6 Be3 Nf6 Bc4', from: 3,
    why: {
      d4: 'Open the centre, as against ...Nc6. After ...cxd4 you take back with a piece.',
      Nxd4: 'Take back with the knight, so your pieces can go to the same squares as against 2...Nc6.',
      Nc3: 'Guard the e4 pawn with a developing move. When he plays ...Nc6 and ...Nf6, you are in your main line.',
      Be3: 'Develop and give your d4 knight a second guard: his knight and his g7 bishop both aim at it.',
      Bc4: 'Aim at f7 and watch d5, the square his freeing move ...d5 needs.',
    },
    quiz: { before: 'Nxd4', q: 'He played 2...g6 and took on d4. What do you play?', mark: ['d4'],
      options: [
        { san: 'Nxd4', t: 'Nxd4, with the knight', why: 'Right. You reach the same set-up as against 2...Nc6 (engine: about +0.5).' },
        { san: 'Qxd4', t: 'Qxd4, with the queen', why: 'Playable (engine: about +0.4). But ...Nc6 then hits your queen, and it is a different set-up to learn.' },
        { san: 'c3', t: 'c3, offering a pawn', why: 'After ...dxc3 Nxc3 you are a pawn down and only have quick development for it (engine: about equal).' },
      ], answer: 0 },
    plan: { text: 'After 5...Nc6 6.Be3 Nf6 7.Bc4 this is the same position as in your main line, so the lines there are yours from here.',
      q: 'What do you want to reach?', options: ['The same set-up as against 2...Nc6', 'An early queen trade', 'A closed centre'], answer: 0 },
  },
  {
    id: 'nj-dragon', group: 'Dragon and Accelerated Dragon', name: 'Against 5...g6: the Dragon', requires: ['nj-trunk'],
    moves: line(OPEN, 'g6 Be3 Bg7 f3 O-O Qd2 Nc6 O-O-O'), from: at(OPEN),
    why: {
      Be3: 'The Yugoslav Attack: the same set-up as against the Najdorf. Be3, f3, Qd2, castle long.',
      f3: 'Guard e4 and stop ...Ng4, which would hit your e3 bishop.',
      Qd2: 'Get ready for Bh6, to trade his strong g7 bishop, and for long castling.',
      'O-O-O': 'Castle long. Then g4 and h4 against his king, and Bh6.',
    },
    quiz: { before: 'O-O-O', q: 'Both sides have developed. What do you play?', mark: ['e1', 'c1'],
      options: [
        { san: 'O-O-O', t: 'O-O-O, castle long', why: 'Right. Your king is safe and the attack with g4, h4 and Bh6 can start (engine: about +0.55).' },
        { san: 'Nd5', t: 'Nd5, into the centre', why: '...Nxd5 exd5 and the trades help him: your attack loses its pieces (engine: about equal).' },
        { san: 'Be2', t: 'Be2, ready to castle short', why: 'Too slow: ...d5 frees his game at once (engine: about equal).' },
      ], answer: 0 },
    plan: { text: 'If 9...d5, take: 10.exd5 Nxd5 11.Nxc6 bxc6 12.Bd4 (engine: about +0.5). Otherwise push g4 first and then h4 at his king, with Bh6 to trade his g7 bishop.',
      q: 'Why do you play Bh6 against the Dragon?', options: ['To trade his g7 bishop, the best defender of his king', 'To win a pawn', 'To castle short'], answer: 0 },
    trap: { start: line(OPEN, 'g6 Be3'), moves: 'Ng4 Bb5+ Nc6 Nxc6 bxc6 Bxc6+',
      text: 'If he jumps 6...Ng4 here, 7.Bb5+! wins: after ...Nc6 Nxc6 bxc6 Bxc6+ your bishop takes his rook on a8 next (engine: about +5).' },
  },
  {
    id: 'nj-dragon-d5', group: 'Dragon and Accelerated Dragon', name: 'Against 9...d5: 10.exd5 Nxd5 11.Nxc6 12.Bd4', requires: ['nj-dragon'],
    moves: line(DRAGON, 'd5 exd5 Nxd5 Nxc6 bxc6 Bd4 e5 Bc5'), from: at(DRAGON),
    why: {
      exd5: 'Take the pawn. The centre opens, and your king is already out of the way.',
      Nxc6: 'Trade on c6 first. He takes back with the b-pawn, and his a7 pawn is left alone.',
      Bd4: 'The bishop takes the middle of the board and looks at his g7 bishop, the best guard of his king.',
      Bc5: 'Step to c5: from here the bishop hits his rook on f8 and stays active.',
    },
    quiz: { before: 'Bc5', q: 'His ...e5 attacks your bishop on d4. Where does it go?', mark: ['e5', 'd4'],
      options: [
        { san: 'Bc5', t: 'Bc5, hitting the rook', why: 'Right. The bishop attacks his rook on f8, and your pieces stay active (engine: about +0.7).' },
        { san: 'Bf2', t: 'Bf2, back to safety', why: 'Safe, but the bishop does little from f2 and he is fine (engine: about equal).' },
        { san: 'Bg1', t: 'Bg1, out of the way', why: 'Too far back: ...Be6 and his pieces take over (engine: Black about +0.8).' },
      ], answer: 0 },
    plan: { text: 'If he leaves the rook there with 13...Be6, do not take it: 14.Bxf8 Qxf8 and his two bishops are worth much more (engine: Black about +1). Play 14.Ne4 and then h4. If he trades with 12...Bxd4 instead, take back with the queen; Na4 comes next (engine: about +0.55).',
      q: 'What do you do after 13...Be6?', options: ['Ne4, then h4 at his king', 'Bring your king to the centre', 'Push your queenside pawns'], answer: 0 },
  },

  /* ---- the Najdorf ---- */
  {
    id: 'nj-trunk', group: 'Najdorf: the start', name: 'The start: 2.Nf3 d6 3.d4, then 6.Be3', requires: [],
    moves: T6, from: 0,
    why: {
      e4: 'Take space in the centre and open lines for your queen and your f1 bishop.',
      Nf3: 'Develop and get ready for d4. This is the Open Sicilian: you take back on d4 with a piece and get more room.',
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
    plan: { text: 'The English Attack: f3, Qd2, castle long, then g4 and g5 to chase his f6 knight and storm his king. His main answers are 6...e5 (7.Nb3), 6...e6 (7.f3) and 6...Ng4 (7.Bg5); each has its own lines. Against 5...e6 play 6.Be3 a6 7.f3: that is the 6...e6 line.',
      q: 'What is the plan of the English Attack?', options: ['f3, Qd2, castle long, then g4 and g5', 'Castle short and push the queenside pawns', 'Trade queens as early as you can'], answer: 0 },
  },
  {
    id: 'nj-e5', group: 'Najdorf: 6...e5', name: 'Main line: 6...e5 7.Nb3 Be6 8.f3 Be7 9.Qd2 O-O 10.O-O-O', requires: ['nj-trunk'],
    moves: E10, from: at(T6),
    why: {
      Nb3: 'The knight is attacked. On b3 it is safe, it watches c5 and d4, and it keeps out of the way of your f-pawn.',
      f3: 'Guard e4 and stop ...Ng4, which would hit your e3 bishop. It also gets g4 ready.',
      Qd2: 'Connect the queen with the e3 bishop and get ready to castle long.',
      'O-O-O': 'Castle long. Your king is safe on the queenside, your rook backs your queen up on the d-file, and your g-pawn is free to storm his king.',
    },
    quiz: { before: 'Nb3', q: 'His ...e5 attacks your knight on d4. What do you do?', mark: ['e5', 'd4'],
      options: [
        { san: 'Nb3', t: 'Nb3, a safe square', why: 'Right. The knight is safe on b3 and you keep the English Attack plan: f3, Qd2, castle long.' },
        { san: 'f3', t: 'f3, the English Attack move at once', why: '...exd4 just wins your knight: it was attacked. Move it first (engine: Black about +4).' },
        { san: 'Nf5', t: 'Nf5, into his position', why: '...d5 hits your centre, and ...d4 next chases your c3 knight (engine: Black about +0.5).' },
      ], answer: 0 },
    plan: { text: 'The main line. Next: 10...Nbd7 11.g4 and the pawn storm (the next line). Against an early ...h5, which stops g4, jump in with Nd5: there is a line for that. The two storms race: yours at his king, his ...b5-b4 at yours. Push your pawns without delay.',
      q: 'Why does f3 come before Qd2 here?', options: ['It stops ...Ng4 hitting your e3 bishop, and guards e4', 'It gets ready to castle short', 'It attacks his queen'], answer: 0 },
  },
  {
    id: 'nj-e5-g4', group: 'Najdorf: 6...e5', name: 'The storm: 11.g4 b5 12.g5 Nh5 13.Nd5', requires: ['nj-e5'],
    moves: line(E10, 'Nbd7 g4 b5 g5 Nh5 Nd5 Bxd5 exd5'), from: at(E10),
    why: {
      g4: 'Start the storm. g5 next chases his f6 knight, the piece that guards his king.',
      g5: 'Chase the knight. Its good square d7 is taken by his other knight, so it goes to the edge, to h5, or back to e8.',
      Nd5: 'Jump into d5, the hole his ...e5 left. He has to take it, or you take on e7 and his dark squares are weak.',
      exd5: 'Take back with the pawn. His good bishop is gone and your d5 pawn cramps him. Your b3 knight can go to a5 and c6.',
    },
    quiz: { before: 'g4', q: 'Both sides have castled on opposite sides. What is your plan now?', mark: ['g2', 'f6'],
      options: [
        { san: 'g4', t: 'g4, the pawn storm', why: 'Right. g5 comes next and chases his f6 knight away from his king (engine: about +0.2).' },
        { san: 'Nd5', t: 'Nd5 at once', why: 'Too early: ...Nxd5 exd5 Bf5 and his bishop gets out, aiming at c2. Keep Nd5 for after g4 and g5 (engine: about equal).' },
        { san: 'Bd3', t: 'Bd3, developing', why: 'Slow. ...b5 and ...Nb6 come, and his attack gets there first (engine: Black about +0.5).' },
      ], answer: 0 },
    plan: { text: 'His knight on h5 is out of play. He may play ...f6 to free it: take with gxf6 when it opens the g-file for your rooks, and bring the b3 knight to a5. If he answers 12.g5 with 12...b4 instead, step back with 13.Ne2 and play f4 and f5 next.',
      q: 'Where does your b3 knight go after exd5?', options: ['To a5, and on to c6', 'Back to d4', 'To c1'], answer: 0 },
  },
  {
    id: 'nj-e5-h5', group: 'Najdorf: 6...e5', name: 'Against 8...h5: 9.Qd2 Nbd7 10.Nd5', requires: ['nj-e5'],
    moves: line(E8, 'h5 Qd2 Nbd7 Nd5 Bxd5 exd5 g6 O-O-O'), from: at(E8),
    why: {
      Qd2: 'Develop and get ready to castle long, as always.',
      Nd5: 'His ...h5 stopped g4, so use the other plan: jump into d5. The knight is too strong to leave there.',
      exd5: 'Take back with the pawn. His light bishop is gone and your d5 pawn cramps him.',
      'O-O-O': 'Castle long. Your king is safe, your rook backs up the d5 pawn, and your queen and bishop aim at his kingside.',
    },
    quiz: { before: 'Nd5', q: 'He played ...h5 to stop your g4. What now?', mark: ['h5', 'd5'],
      options: [
        { san: 'Nd5', t: 'Nd5, into the hole', why: 'Right. d5 is the hole his ...e5 left. He takes, you take back with the pawn, and his position is cramped (engine: about +0.3).' },
        { san: 'g4', t: 'g4 anyway', why: '...hxg4 wins a pawn and the h-file opens for his rook, not yours (engine: Black about +2).' },
        { san: 'h3', t: 'h3, getting g4 ready', why: 'Slow. ...Be7 comes, and ...h4 next holds your kingside pawns back (engine: about equal).' },
      ], answer: 0 },
    plan: { text: 'He may play ...Nb6 to win your d5 pawn. Answer 13.Kb1: if he takes it with ...Nbxd5, play Bg5 and then Bd3 or Bc4, and your pieces are faster than his (engine: about +0.3).',
      q: 'Why does Nd5 work against ...h5?', options: ['...h5 stopped g4, and d5 is the hole his ...e5 left', 'It wins a pawn', 'It traps his queen'], answer: 0 },
  },
  {
    id: 'nj-e6', group: 'Najdorf: 6...e6', name: 'Main line: 6...e6 7.f3 b5 8.g4', requires: ['nj-trunk'],
    moves: X8, from: at(T6),
    why: {
      f3: 'Guard e4 and get ready for g4. The same set-up as against ...e5: f3, Qd2, castle long.',
      g4: 'The English Attack: the g-pawn runs at his f6 knight. If the knight moves, his king loses its best guard.',
    },
    quiz: { before: 'f3', q: 'He played 6...e6. Your plan is g4 and g5 against his f6 knight. What comes first?', mark: ['f2', 'e4'],
      options: [
        { san: 'f3', t: 'f3, guarding e4', why: 'Right. e4 is safe, ...Ng4 is stopped, and g4 is ready (engine: about +0.4).' },
        { san: 'Nf5', t: 'Nf5, a knight sacrifice', why: '...exf5 and you are a piece down with nothing for it (engine: Black about +5.5). A knight jump to f5 needs your pieces out first.' },
        { san: 'Bd3', t: 'Bd3, developing', why: 'The bishop does not help the attack. ...b5 and ...Bb7 aim at e4 and he is fine (engine: about equal).' },
      ], answer: 0 },
    plan: { text: 'He has three main answers: 8...h6 (stops g5 for a while), 8...Nfd7 (the knight leaves before g5 comes) and 8...b4 (his own storm). Each has its own line. Your plan stays the same: Qd2, castle long, then h4 and g5.',
      q: 'What does g4 want?', options: ['g5, chasing his f6 knight from his king', 'To castle short', 'To trade queens'], answer: 0 },
  },
  {
    id: 'nj-e6-h6', group: 'Najdorf: 6...e6', name: 'Against 8...h6: 9.Qd2 b4 10.Na4', requires: ['nj-e6'],
    moves: line(X8, 'h6 Qd2 b4 Na4 Nbd7 O-O-O Ne5 Qxb4'), from: at(X8),
    why: {
      Qd2: 'Develop and get ready to castle long. With ...h6 he stopped g5 for now: h4 will bring it back later.',
      Na4: 'The knight is attacked. On a4 it is safe, and your queen now hits the b4 pawn.',
      'O-O-O': 'Castle long. Your king leaves the centre, and his pawn on b4 is still undefended.',
      Qxb4: 'Take the pawn. He gets some play for it, but you are a pawn up and your knight comes back to c3 next (engine: about equal).',
    },
    quiz: { before: 'Na4', q: 'His ...b4 attacks your c3 knight. What do you play?', mark: ['b4', 'c3'],
      options: [
        { san: 'Na4', t: 'Na4, to the side', why: 'Right. The knight is safe on a4 and your queen now attacks b4.' },
        { san: 'O-O-O', t: 'O-O-O, castling first', why: '...bxc3 just takes your knight: it was attacked. Move it first (engine: Black about +4).' },
        { san: 'Nd5', t: 'Nd5, into the centre', why: '...exd5 exd5 Nxd5 and you are a piece down. There is no attack to pay for it (engine: Black about +4).' },
      ], answer: 0 },
    plan: { text: 'After 12.Qxb4 he may play ...Bd7 and ...Qc7. Bring the a4 knight back with Nc3, keep the extra pawn, and push h4 and g5 when you can. If he plays 9...Nbd7 instead of ...b4, castle long and then h4.',
      q: 'Why does the knight go to a4?', options: ['It is safe there, and your queen then attacks b4', 'It attacks his king', 'It guards e4'], answer: 0 },
  },
  {
    id: 'nj-e6-nfd7', group: 'Najdorf: 6...e6', name: 'Against 8...Nfd7: 9.Qd2 Nb6 10.O-O-O', requires: ['nj-e6'],
    moves: line(X8, 'Nfd7 Qd2 Nb6 O-O-O N8d7 a3'), from: at(X8),
    why: {
      Qd2: 'Develop and get ready to castle long. His knight left f6, so his kingside has one defender less.',
      'O-O-O': 'Castle long. Your rook comes to d1 and your g- and h-pawns are free to run.',
      a3: 'Stop ...b4, so your c3 knight stays where it guards e4 and d5. Then h4 and g5.',
    },
    quiz: { before: 'a3', q: 'His pawn wants to come to b4 and chase your c3 knight. What do you do?', mark: ['b5', 'c3'],
      options: [
        { san: 'a3', t: 'a3, stopping ...b4', why: 'Right. If ...b4 comes now, you can take it, your knight stays on c3, and you go on with h4 and g5 (engine: about +0.7).' },
        { san: 'Bd3', t: 'Bd3, developing', why: 'Slow: ...Ne5 hits your bishop and you lose time for your own attack (engine: about +0.3).' },
        { san: 'Kb1', t: 'Kb1, a safe square', why: 'Good later, but ...b4 hits your c3 knight at once, before your attack is ready (engine: about equal).' },
      ], answer: 0 },
    plan: { text: 'His knights went back to d7 and b6, so his kingside has few defenders. Push h4 and g5 (or f4 and f5), and put a rook on g1 if the g-file opens. Thanks to a3, you can take on b4 if he pushes there.',
      q: 'Why play a3?', options: ['To stop ...b4 chasing your c3 knight', 'To castle short', 'To attack his queen'], answer: 0 },
  },
  {
    id: 'nj-e6-b4', group: 'Najdorf: 6...e6', name: 'Against 8...b4: 9.Nce2 e5 10.Nf5', requires: ['nj-e6'],
    moves: line(X8, 'b4 Nce2 e5 Nf5'), from: at(X8),
    why: {
      Nce2: 'The knight steps away from ...b4 and can go on to g3.',
      Nf5: 'His ...e5 attacks your d4 knight. On f5 it is a strong attacker: it hits d6 and g7, and ...Bxf5 gxf5 opens your g-file.',
    },
    quiz: { before: 'Nf5', q: 'His ...e5 attacks your d4 knight. What do you play?', mark: ['e5', 'd4', 'f5'],
      options: [
        { san: 'Nf5', t: 'Nf5, forward', why: 'Right. The knight is strong on f5. If he takes it with ...Bxf5, gxf5 opens the g-file for your rooks (engine: about equal, with play for you).' },
        { san: 'Nb3', t: 'Nb3, back', why: 'Playable (engine: about equal), but passive: ...h6 and ...d5 come and he gets the centre.' },
        { san: 'Qd2', t: 'Qd2, castling next', why: '...exd4 takes your knight, and you get only a pawn for it. Move it first (engine: Black about +1).' },
      ], answer: 0 },
    plan: { text: 'If he chases the knight with ...g6, go back with Nfg3: from g3 it guards e4 and watches f5 and h5. Then Qd2, castle long and h4 and g5. If he plays ...d5, do not take: push g5, and his f6 knight has to move (engine: about +0.5).',
      q: 'What happens if he takes your f5 knight with ...Bxf5?', options: ['gxf5 opens the g-file for your rooks', 'You lose a piece', 'His king is safe'], answer: 0 },
  },
  {
    id: 'nj-ng4', group: 'Najdorf: 6...Ng4', name: 'Main line: 6...Ng4 7.Bg5 h6 8.Bh4 g5 9.Bg3 Bg7 10.h3', requires: ['nj-trunk'],
    moves: G10, from: at(T6),
    why: {
      Bg5: 'Keep the bishop. On e3 the knight would take it; on g5 it is safe and he has to push pawns to chase it.',
      Bh4: 'Step back and keep the bishop. To chase it further he has to push ...g5, which loosens his kingside.',
      Bg3: 'The bishop is safe on g3. His pawns on g5 and h6 now stand out, and his king will not be safe on the kingside.',
      h3: 'Ask the knight where it is going. It goes back, to e5 or f6, and you play f3 or Qf3 next.',
    },
    quiz: { before: 'Bg5', q: 'His knight jumped to g4 and attacks your e3 bishop. What do you do?', mark: ['g4', 'e3'],
      options: [
        { san: 'Bg5', t: 'Bg5, keeping the bishop', why: 'Right. The bishop is safe on g5, and to chase it he has to push ...h6 and ...g5, which weakens his kingside (engine: about +0.3).' },
        { san: 'Qd2', t: 'Qd2, developing', why: '...Nxe3 Qxe3 and he has the two bishops for free (engine: about equal).' },
        { san: 'Qf3', t: 'Qf3, hitting the knight', why: 'The knight just takes: ...Nxe3 Qxe3, and your good bishop is gone (engine: about equal).' },
      ], answer: 0 },
    plan: { text: 'He chased your bishop with ...h6 and ...g5, so his kingside is full of holes. Against 10...Ne5 play 11.f3 and 12.Bf2 (the next line); against 10...Nf6 play 11.Qf3. Then castle long, and h4 against his g5 pawn.',
      q: 'Why is ...g5 a weakness for him?', options: ['His kingside pawns are loose and his king has no safe home there', 'It wins your bishop', 'It guards his king'], answer: 0 },
  },
  {
    id: 'nj-ng4-ne5', group: 'Najdorf: 6...Ng4', name: 'Against 10...Ne5: 11.f3 Nbc6 12.Bf2', requires: ['nj-ng4'],
    moves: line(G10, 'Ne5 f3 Nbc6 Bf2'), from: at(G10),
    why: {
      f3: 'Guard e4 and take the g4 square from his knight. Your king goes long later.',
      Bf2: 'Put the bishop where it guards d4. Only now is Qd2 safe (see the trap below).',
    },
    quiz: { before: 'Bf2', q: 'His knights on e5 and c6 both look at your d4 knight. What do you play?', mark: ['e5', 'c6', 'd4'],
      options: [
        { san: 'Bf2', t: 'Bf2, guarding d4', why: 'Right. Now ...Nxd4 is met by Bxd4, and Qd2 and long castling come next (engine: about equal).' },
        { san: 'Qd2', t: 'Qd2, castling next', why: '...Nxd4! and Qxd4 runs into ...Nxf3+, a fork of your king and queen (engine: Black about +6).' },
        { san: 'Nxc6', t: 'Nxc6, trading', why: '...bxc6 helps him: his c6 pawn covers d5, his rook gets the b-file and his e5 knight is strong (engine: Black about +0.6).' },
      ], answer: 0 },
    plan: { text: 'Next: Qd2 and castle long, then h4 to open the h-file against his loose g5 pawn. If he trades on d4 with ...Nxd4, take back with the bishop: Bxd4.',
      q: 'Why does the bishop go to f2 before Qd2?', options: ['To guard d4, so ...Nxd4 and ...Nxf3+ do not work', 'To castle short', 'To attack his king'], answer: 0 },
    trap: { start: line(G10, 'Ne5 f3 Nbc6'), moves: 'Qd2 Nxd4 Qxd4 Nxf3+',
      text: 'Never 12.Qd2? here. 12...Nxd4! and if you take back with the queen, ...Nxf3+ forks your king and queen (engine: Black about +6). Bf2 first, so the bishop takes back on d4.' },
  },
  {
    id: 'nj-ng4-nf6', group: 'Najdorf: 6...Ng4', name: 'Against 10...Nf6: 11.Qf3', requires: ['nj-ng4'],
    moves: line(G10, 'Nf6 Qf3 Qc7 O-O-O'), from: at(G10),
    why: {
      Qf3: 'Guard e4 with the queen and get ready to castle long. h3 took the g4 square away from his pieces.',
      'O-O-O': 'Castle long. Your rook comes to d1 and your king is safe; his king has no good home with his pawns on g5 and h6.',
    },
    quiz: { before: 'Qf3', q: 'His knight went back to f6 and attacks e4 again. How do you guard it?', mark: ['f6', 'e4'],
      options: [
        { san: 'Qf3', t: 'Qf3, with the queen', why: 'Right. The queen guards e4 and long castling comes next (engine: about +0.3).' },
        { san: 'Bh2', t: 'Bh2, tucking the bishop away', why: 'It wastes a move: the bishop was already safe on g3. Qf3 guards e4 and gets you ready to castle (engine: about equal after Bh2).' },
        { san: 'Nf5', t: 'Nf5, a jump forward', why: '...Bxf5 exf5 and your e-pawn has left the centre. The knight was worth more than his bishop here (engine: Black about +0.3).' },
      ], answer: 0 },
    plan: { text: 'Castle long, then Be2 and h4 against his g5 pawn. If he plays ...Nc6, you can trade on c6 or go back to b3. His king has no safe place.',
      q: 'Where does your king go?', options: ['To the queenside: castle long', 'Castle short', 'It stays in the centre'], answer: 0 },
  },
  {
    id: 'nj-b5', group: 'Najdorf: other 6th moves', name: 'Against 6...b5: 7.Nd5', requires: ['nj-trunk'],
    moves: line(T6, 'b5 Nd5 e6 Nxf6+ Qxf6 a4 bxa4 Rxa4'), from: at(T6),
    why: {
      Nd5: 'His ...b5 left b6 without a pawn to guard it: Nb6 next would fork his rook and his bishop. He has to spend a move on it.',
      'Nxf6+': 'Take his only developed piece, with check. If he takes back with the queen, it comes out early, and ...gxf6 breaks his kingside pawns.',
      a4: 'Hit the b5 pawn: this breaks up his early ...b5.',
      Rxa4: 'Take back with the rook: it is active on the 4th rank, and his a6 pawn is weak.',
    },
    quiz: { before: 'Nd5', q: 'He played 6...b5 before developing. Which jump punishes it?', mark: ['b5', 'b6', 'd5'],
      options: [
        { san: 'Nd5', t: 'Nd5, threatening Nb6', why: 'Right. Nb6 would fork his rook on a8 and his bishop on c8, so he has to deal with it (engine: about +1).' },
        { san: 'Qd2', t: 'Qd2, the usual set-up', why: 'Too slow here: ...Bb7 and ...Nbd7 guard b6 and c6, and the chance is gone (engine: about +0.2).' },
        { san: 'Bd3', t: 'Bd3, guarding e4', why: 'Passive: ...e6 and ...Bb7 follow, and the chance is gone (engine: about equal).' },
      ], answer: 0 },
    plan: { text: 'Next push b4, develop your f1 bishop and castle. If ...Bd7 hits your rook first, step back to a2. His a-pawn is weak and his queen came out too early (engine: about +1).',
      q: 'What did his early ...b5 weaken?', options: ['The b6 and c6 squares, and his a-pawn', 'His king', 'Nothing'], answer: 0 },
    trap: { start: line(T6, 'b5 Nd5'), moves: 'Nbd7 Nc6',
      text: 'After 7.Nd5, ...Nbd7? loses the queen: 8.Nc6! attacks it, and every square it can go to is covered by your knights (engine: about +7).' },
  },
  {
    id: 'nj-nbd7', group: 'Najdorf: other 6th moves', name: 'Against 6...Nbd7: 7.g4', requires: ['nj-trunk'],
    moves: line(T6, 'Nbd7 g4 h6 f3 b5 Qd2'), from: at(T6),
    why: {
      g4: 'His knight on d7 shuts in his light bishop, so start the storm at once: g5 comes next.',
      f3: 'Guard e4 and the g4 pawn. The same English Attack set-up as in the main lines.',
      Qd2: 'Develop and get ready to castle long. Then h4 and g5.',
    },
    quiz: { before: 'g4', q: 'He played 6...Nbd7. Which move starts your attack at once?', mark: ['g2', 'f6'],
      options: [
        { san: 'g4', t: 'g4, the pawn storm', why: 'Right. g5 comes next and chases his f6 knight (engine: about +0.5).' },
        { san: 'a3', t: 'a3, a quiet move', why: 'Playable (engine: about +0.3), but slower: ...Nc5 and ...e5 and his pieces are out before your storm starts.' },
        { san: 'f4', t: 'f4, a big centre', why: 'Playable (engine: about +0.5), but ...g6 and ...Bg7 give his bishop a long diagonal, and it is another set-up to learn.' },
      ], answer: 0 },
    plan: { text: 'Castle long, then h4 and g5. If he plays ...e6 and ...Bb7, it is the 6...e6 set-up: the same plan. If he plays ...e5, your d4 knight goes to b3 or f5.',
      q: 'What comes after Qd2?', options: ['Castle long, then h4 and g5', 'Castle short', 'Trade queens'], answer: 0 },
  },
  {
    id: 'nj-qb6', group: 'Najdorf: other 6th moves', name: 'Against 6...Qb6: 7.Nb3', requires: ['nj-trunk'],
    moves: line(T6, 'Qb6 Nb3 Qc7 f3'), from: at(T6),
    why: {
      Nb3: 'The knight steps away, and now your e3 bishop attacks his queen on b6. It has to move again.',
      f3: 'Back to the English Attack set-up: guard e4, then Qd2, castle long and g4.',
    },
    quiz: { before: 'Nb3', q: 'His queen hits b2 and your d4 knight. What do you play?', mark: ['b6', 'b2', 'd4'],
      options: [
        { san: 'Nb3', t: 'Nb3, with tempo', why: 'Right. The knight steps aside and your e3 bishop now attacks his queen (engine: about +0.75).' },
        { san: 'Nde2', t: 'Nde2, back', why: 'Passive: the knight blocks your f1 bishop and your queen, and his queen stays active (engine: about +0.3).' },
        { san: 'Qc1', t: 'Qc1, guarding b2', why: 'Passive: the queen does little on c1. Nb3 shuts the b-file in front of b2 and gains time (engine: about +0.4).' },
      ], answer: 0 },
    plan: { text: 'Qd2, castle long and g4, as in the main lines. His queen has already moved twice, so you are ahead in development.',
      q: 'Why does 7.Nb3 come with tempo?', options: ['It lets your e3 bishop hit his queen', 'It attacks his king', 'It wins a pawn'], answer: 0 },
    trap: { start: line(T6, 'Qb6 Nb3'), moves: 'e6 Bxb6',
      text: 'After 7.Nb3, ...e6?? loses the queen for a bishop: your e3 bishop sees b6 through d4 and c5. Bxb6.' },
  },

  /* ---- 2...e6 ---- */
  {
    id: 'nj-2e6', group: '2...e6 systems', name: 'The Taimanov: 2...e6 3.d4 and 4...Nc6', requires: ['nj-trunk'],
    moves: 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6 Nc3 Qc7 Be3 a6 Qd2', from: 3,
    why: {
      d4: 'Open the centre, as against ...d6. After ...cxd4 you take back with the knight.',
      Nxd4: 'Take back with the knight: it stands well in the centre.',
      Nc3: 'Develop and guard e4. The knight also watches d5 and b5.',
      Be3: 'The English Attack set-up again: Be3, Qd2 and castle long.',
      Qd2: 'Get ready to castle long. Then f3 and g4, as in the main lines.',
    },
    quiz: { before: 'd4', q: 'He played 2...e6. How do you open the game?', mark: ['d2', 'c5'],
      options: [
        { san: 'd4', t: 'd4, the Open Sicilian', why: 'Right. After ...cxd4 Nxd4 you have the same space and the same plan as against the Najdorf (engine: about +0.4).' },
        { san: 'h3', t: 'h3, a waiting move', why: 'Slow: he just develops with ...Nc6, and your chance to get more space is gone (engine: about equal).' },
        { san: 'g3', t: 'g3, a quiet set-up', why: 'Playable, but it is a quieter, different plan to learn, with little for you (engine: about equal). Keep to the Open Sicilian.' },
      ], answer: 0 },
    plan: { text: 'Castle long next, then f3 and g4. The other fourth moves, 4...Nf6 and 4...a6, have lines of their own. Against 4...Bc5 step back with 5.Nb3.',
      q: 'Which set-up do you use against 2...e6?', options: ['Be3, Qd2 and castle long, the same as against the Najdorf', 'Castle short and play f4', 'Bd3 and c4'], answer: 0 },
  },
  {
    id: 'nj-kan', group: '2...e6 systems', name: 'The Kan: 4...a6 5.Nc3 Qc7 6.Bd3', requires: ['nj-2e6'],
    moves: line(SE, 'a6 Nc3 Qc7 Bd3 Nf6 Qe2 d6 f4'), from: at(SE),
    why: {
      Nc3: 'Develop and guard e4. The knight also watches d5.',
      Bd3: 'Here the bishop goes to d3: it guards e4, and it will aim at his kingside when the e-pawn moves.',
      Qe2: 'A second guard for e4, and your queen also covers the d3 bishop.',
      f4: 'Take space on the kingside and get e5 ready.',
    },
    quiz: { before: 'Bd3', q: 'He plays the Kan: ...a6 and ...Qc7. Which bishop move do you play?', mark: ['e4', 'c4'],
      options: [
        { san: 'Bd3', t: 'Bd3, guarding e4', why: 'Right. e4 is safe and your bishop has a good post (engine: about +0.5).' },
        { san: 'Be3', t: 'Be3, the usual set-up', why: 'Not here: ...Nf6 with ...b5 or ...Bb4 gives him an easy game (engine: about equal). Bd3 guards e4 first.' },
        { san: 'Bc4', t: 'Bc4, aiming at f7', why: '...Qxc4 just takes it: the c-file is open for his queen (engine: Black about +6).' },
      ], answer: 0 },
    plan: { text: 'Then castle and finish with Be3 or Bd2. If he answers 8.f4 with ...e5, step back with Nf3. The order 2...a6 3.d4 cxd4 4.Nxd4 e6 5.Nc3 Qc7 comes to the same position.',
      q: 'What does your bishop do on d3?', options: ['It guards e4, and aims at h7 once e4 moves on', 'It attacks his queen', 'It guards b2'], answer: 0 },
  },
  {
    id: 'nj-bb4', group: '2...e6 systems', name: 'Against 4...Nf6 5.Nc3 Bb4: 6.e5', requires: ['nj-2e6'],
    moves: line(SE, 'Nf6 Nc3 Bb4 e5 Nd5 Qg4 Kf8 Bd3'), from: at(SE),
    why: {
      Nc3: 'Guard e4 with a developing move.',
      e5: 'His bishop pins your c3 knight, so the knight cannot help e4. Push the pawn forward: it hits his f6 knight.',
      Qg4: 'The queen jumps to g4 and hits g7. He has to give something up to guard it.',
      Bd3: 'Develop and aim at h7. He cannot castle any more, so your attack has time.',
    },
    quiz: { before: 'e5', q: 'His bishop on b4 pins your c3 knight, and his f6 knight hits e4. What do you play?', mark: ['b4', 'c3', 'e4'],
      options: [
        { san: 'e5', t: 'e5, hitting the knight', why: 'Right. Your pawn gets away and attacks his knight at the same time (engine: about +0.8).' },
        { san: 'Bd3', t: 'Bd3, guarding e4', why: 'It guards e4, but ...d6 and castling give him an easy game (engine: about equal).' },
        { san: 'f3', t: 'f3, guarding e4 with a pawn', why: 'He just castles, and your c3 knight is still pinned (engine: about equal).' },
      ], answer: 0 },
    plan: { text: 'His king has to stay in the middle. Next castle short. If he takes on c3, take back with the b-pawn, then Nb5 and c4 go after his d5 knight. If 8...Nc6, trade first: 9.Nxc6 (engine: about +1.7).',
      q: 'What did Qg4 cost him?', options: ['His right to castle: he had to move his king', 'His queen', 'One of his rooks'], answer: 0 },
    trap: { start: line(SE, 'Nf6 Nc3 Bb4 e5 Nd5 Qg4'), moves: 'O-O Bh6 g6 Nb5',
      text: 'If he castles with 7...O-O, 8.Bh6! threatens mate on g7. After 8...g6 your bishop attacks his rook on f8, and 9.Nb5 brings more pieces in (engine: about +1.9).' },
  },
  {
    id: 'nj-4kn', group: '2...e6 systems', name: 'Against 4...Nf6 5.Nc3 Nc6: 6.Nxc6 bxc6 7.e5', requires: ['nj-2e6'],
    moves: line(SE, 'Nf6 Nc3 Nc6 Nxc6 bxc6 e5 Nd5 Ne4 Qc7 f4'), from: at(SE),
    why: {
      Nc3: 'Guard e4 with a developing move.',
      Nxc6: 'Trade on c6 first, so that e5 comes with tempo against his f6 knight.',
      e5: 'Hit the f6 knight. It has to move.',
      Ne4: 'Your knight steps away from the trade and looks at d6, a square his pawns cannot guard any more.',
      f4: 'Hold the e5 pawn, so it goes on cramping him.',
    },
    quiz: { before: 'Nxc6', q: 'He has knights on c6 and f6. What do you play?', mark: ['c6', 'f6'],
      options: [
        { san: 'Nxc6', t: 'Nxc6, then e5', why: 'Right. After ...bxc6, e5 comes with tempo (engine: about +0.4).' },
        { san: 'Ndb5', t: 'Ndb5, aiming at d6', why: 'Playable (engine: about +0.3), but it is another set-up to learn.' },
        { san: 'Be3', t: 'Be3, the usual set-up', why: '...Bb4 pins your c3 knight and he gets good play against e4 (engine: about equal).' },
      ], answer: 0 },
    plan: { text: 'Next c4 to push his d5 knight back, then Be3 and get your king out of the centre. Your e5 pawn takes d6 and f6 away from his pieces.',
      q: 'What does your pawn on e5 do?', options: ['It takes d6 and f6 away from his pieces', 'It guards your king', 'It attacks his queen'], answer: 0 },
  },
  {
    id: 'nj-schev', group: '2...e6 systems', name: 'The Scheveningen: 4...Nf6 5.Nc3 d6 6.Be3', requires: ['nj-2e6'],
    moves: line(SE, 'Nf6 Nc3 d6 Be3 a6 f3'), from: at(SE),
    why: {
      Nc3: 'Guard e4 with a developing move.',
      Be3: 'The English Attack set-up again: Be3, f3, Qd2 and long castling.',
      f3: 'Guard e4 and get ready for g4. The same set-up as against ...e5: f3, Qd2, castle long.',
    },
    quiz: { fine: ['g4'], before: 'Be3', q: 'He has pawns on d6 and e6. Which set-up do you take?', mark: ['d6', 'e6'],
      options: [
        { san: 'Be3', t: 'Be3, the English Attack', why: 'Right. It is the same set-up as against ...e5 (engine: about +0.4).' },
        { san: 'g4', t: 'g4 at once', why: 'Also good: this is the sharp Keres Attack (engine: about +0.7). It is playable, but it is a new set-up to learn.' },
        { san: 'Bb5+', t: 'Bb5+, a check', why: 'He blocks with ...Nbd7 or ...Bd7 and your bishop has to move again or trade, so the check gets you nothing (engine: about equal).' },
      ], answer: 0 },
    plan: { text: 'After 6...a6 7.f3 this is the same position as your Najdorf 6...e6 line: 7...b5 8.g4, and the lines there are yours from here.',
      q: 'Which line does this become?', options: ['Your Najdorf 6...e6 line', 'The Dragon', 'The Kan'], answer: 0 },
  },

  /* ---- 2...Nc6 without ...g6 ---- */
  {
    id: 'nj-svesh', group: 'Sveshnikov and Classical', name: 'The Sveshnikov: 5...e5 6.Ndb5 d6 7.Nd5', requires: ['nj-acc'],
    moves: line(SI, 'Nf6 Nc3 e5 Ndb5 d6 Nd5 Nxd5 exd5 Ne7 c4 Ng6 Qa4'), from: at(SI),
    why: {
      Nc3: 'Guard e4 with a developing move.',
      Ndb5: 'Go forward, not back: the knight aims at d6, a square his ...e5 left weak.',
      Nd5: 'Jump into d5, the other hole. The knight is too strong to leave there.',
      exd5: 'Take back with the pawn. Now you have three pawns against two on the queenside.',
      c4: 'Support the d5 pawn and start your queenside pawns.',
      Qa4: 'Guard your b5 knight with the queen. After ...Bd7 the queen steps to b4 and looks at d6.',
    },
    quiz: { before: 'Ndb5', q: 'He plays ...e5 and hits your d4 knight. Where does it go?', mark: ['e5', 'd4', 'd6'],
      options: [
        { san: 'Ndb5', t: 'Ndb5, aiming at d6', why: 'Right. d6 is weak and your knight heads there (engine: about +0.3).' },
        { san: 'Nf3', t: 'Nf3, back home', why: 'Safe, but ...Bb4 comes and he has an easy game (engine: about equal).' },
        { san: 'Nf5', t: 'Nf5, a jump forward', why: '...d5 hits your centre at once and he is fine (engine: about equal).' },
      ], answer: 0 },
    plan: { text: 'After 10...Bd7 play Qb4, and then h4 to chase his g6 knight. Your extra pawns on the queenside are your long-term weapon. If he plays 8...Nb8 instead of ...Ne7, answer 9.a4.',
      q: 'Where is your play in this position?', options: ['On the queenside, where you have more pawns', 'On the h-file', 'In an endgame at once'], answer: 0 },
  },
  {
    id: 'nj-kalash', group: 'Sveshnikov and Classical', name: 'Against 4...e5: 5.Nb5 d6 6.N1c3', requires: ['nj-acc'],
    moves: line(SI, 'e5 Nb5 d6 N1c3 a6 Na3 b5 Nd5'), from: at(SI),
    why: {
      Nb5: 'Go forward to b5: the knight aims at d6, a square his ...e5 left weak.',
      N1c3: 'Develop your other knight and head for d5.',
      Na3: 'The pawn attacks your knight. From a3 it can come back later: c4 first, then Nc2.',
      Nd5: 'Into the hole. His c-pawn is gone and his e-pawn has moved past d5, so he has no pawn left to chase it away.',
    },
    quiz: { before: 'Nb5', q: 'He plays 4...e5 and hits your d4 knight. Where does it go?', mark: ['e5', 'd4', 'd6'],
      options: [
        { san: 'Nb5', t: 'Nb5, aiming at d6', why: 'Right. The knight goes at the weak d6 square (engine: about +0.5).' },
        { san: 'Nxc6', t: 'Nxc6, trading', why: 'Playable (engine: about equal). But ...bxc6 gives him a strong centre.' },
        { san: 'Nb3', t: 'Nb3, back', why: 'Playable (engine: about equal). But nothing presses on d6 from b3.' },
      ], answer: 0 },
    plan: { text: 'Next c4 to hit his queenside pawns; if ...b4 comes, your a3 knight goes to c2. Then Be2 and castle. The knight on d5 is your best piece.',
      q: 'Which square is your knight\'s home?', options: ['d5', 'a3', 'f3'], answer: 0 },
  },
  {
    id: 'nj-nd6', group: 'Sveshnikov and Classical', name: 'Against 5...a6: 6.Nd6+', requires: ['nj-kalash'],
    moves: line(SI, 'e5 Nb5 a6 Nd6+ Bxd6 Qxd6 Qf6 Qd1'), from: at(SI) + 2,
    why: {
      'Nd6+': 'Check on d6. The best he has is to take the knight with his bishop, and then you have both bishops.',
      Qxd6: 'Take back with the queen. From d6 it watches f8, so he cannot castle short.',
      Qd1: 'He offers a queen trade. Step back home instead: you keep your queen and two bishops, and d6 stays weak.',
    },
    quiz: { before: 'Nd6+', q: 'He played 5...a6 and attacks your b5 knight. What do you do?', mark: ['b5', 'd6'],
      options: [
        { san: 'Nd6+', t: 'Nd6+, a check', why: 'Right. He has to give up his dark bishop for it (engine: about +0.6).' },
        { san: 'N5c3', t: 'N5c3, back', why: 'Safe, but ...Bc5 and his pieces stand well (engine: about equal).' },
        { san: 'N5a3', t: 'N5a3, to the edge', why: '...Nf6 and ...b5 come, ...b4 would fork your knights, and one of them goes home to b1 (engine: Black about +0.5).' },
      ], answer: 0 },
    plan: { text: 'You have both bishops and he gave up his dark one. Play Nc3, then Be3 and castle long, and put pressure on d6.',
      q: 'What did you get for your knight?', options: ['His dark bishop, so you have the two bishops', 'An extra rook', 'An extra pawn'], answer: 0 },
  },
  {
    id: 'nj-classical', group: 'Sveshnikov and Classical', name: 'The Classical: 5...d6 6.Bg5 e6 7.Qd2', requires: ['nj-acc'],
    moves: line(SI, 'Nf6 Nc3 d6 Bg5 e6 Qd2 a6 O-O-O'), from: at(SI),
    why: {
      Nc3: 'Guard e4 with a developing move.',
      Bg5: 'Against this set-up the bishop does more on g5 than on e3: it attacks his f6 knight, and after ...e6 it pins it.',
      Qd2: 'The queen backs up your g5 bishop and you get ready to castle long.',
      'O-O-O': 'Castle long. Your rook comes to the d-file, behind your queen.',
    },
    quiz: { before: 'Bg5', q: 'He plays ...Nc6, ...Nf6 and ...d6. Which bishop move do you play?', mark: ['g5', 'f6'],
      options: [
        { san: 'Bg5', t: 'Bg5, hitting the knight', why: 'Right. This is the Richter-Rauzer (engine: about +0.4).' },
        { san: 'Be3', t: 'Be3, as against the Najdorf', why: '...Ng4 comes at once and your bishop has to give way or be traded (engine: about equal).' },
        { san: 'Bc4', t: 'Bc4, the other bishop', why: 'Playable (engine: about +0.3), but it is another set-up to learn.' },
      ], answer: 0 },
    plan: { text: 'Next f4 and Nf3, then Bxf6 when it makes him take with the g-pawn. If he trades at once with 4...Nxd4 instead, take back with your queen (engine: about +1).',
      q: 'Where does your king go?', options: ['To the queenside: castle long', 'Castle short', 'It stays in the centre'], answer: 0 },
  },

  /* ---- rare moves ---- */
  {
    id: 'nj-d5', group: 'Rare moves', name: 'Against 2...d5: 3.exd5 Qxd5 4.Nc3', requires: ['nj-trunk'],
    moves: 'e4 c5 Nf3 d5 exd5 Qxd5 Nc3 Qd8 d4', from: 3,
    why: {
      exd5: 'Take the pawn. If he takes back with the queen, she comes out early.',
      Nc3: 'Develop with tempo: your knight attacks his queen.',
      d4: 'Open the centre now. His queen has moved twice and nothing else of his is out.',
    },
    quiz: { before: 'Nc3', q: 'His queen took back on d5. What do you play?', mark: ['d5'],
      options: [
        { san: 'Nc3', t: 'Nc3, hitting the queen', why: 'Right. You develop and he has to spend a move on his queen (engine: about +1.5).' },
        { san: 'd4', t: 'd4, the centre at once', why: '...cxd4 Nxd4 e5 and he can trade the queens, so your lead gets much smaller (engine: about +0.6).' },
        { san: 'c4', t: 'c4, hitting the queen', why: 'It hits the queen, but it leaves a hole on d4 (engine: about equal).' },
      ], answer: 0 },
    plan: { text: 'Next develop with Bf4. If he plays ...e6, check with Bb5+. If he takes on d4, take back with the queen, then castle long (engine: about +2). If he checks with 4...Qe6+, block with 5.Be2.',
      q: 'Why is your game easy here?', options: ['His queen has moved twice and you are ahead in development', 'He has lost a piece', 'His king has moved'], answer: 0 },
    trap: { start: 'e4 c5 Nf3 d5 exd5 Qxd5 Nc3', moves: 'Qe6+ Be2 g6 d4',
      text: 'If he checks with 4...Qe6+, 5.Be2! and d4 next opens the centre while his queen stands in the way of his own pieces (engine: about +2).' },
  },
  {
    id: 'nj-2nf6', group: 'Rare moves', name: 'Against 2...Nf6: 3.e5', requires: ['nj-trunk'],
    moves: 'e4 c5 Nf3 Nf6 e5 Nd5 Nc3 e6 Ne4', from: 3,
    why: {
      e5: 'Chase the knight with your pawn.',
      Nc3: 'Hit the knight on d5.',
      Ne4: 'Keep your knight: from e4 it looks at c5 and d6.',
    },
    quiz: { before: 'e5', q: 'He played 2...Nf6 and attacks e4. What do you play?', mark: ['f6', 'e4'],
      options: [
        { san: 'e5', t: 'e5, chasing the knight', why: 'Right. The pawn takes space and the knight has to move (engine: about +0.5).' },
        { san: 'Nc3', t: 'Nc3, guarding e4', why: 'Playable (engine: about +0.3), but e5 gets more.' },
        { san: 'Bd3', t: 'Bd3, with the bishop', why: 'The bishop stands in front of your d-pawn (engine: about equal).' },
      ], answer: 0 },
    plan: { text: 'If he plays 5...f5 to chase your knight, go back with 6.Nc3. Against 5...Nc6 or 5...Qc7, push 6.c4 and hit his d5 knight. If 4...d6, nothing guards the knight on d5: take it with 5.Nxd5. If he takes 4...Nxc3, take back with the d-pawn, 5.dxc3, and your pieces come out fast (engine: about +1).',
      q: 'How do you take back after 4...Nxc3?', options: ['With the d-pawn, to open your pieces', 'With the b-pawn', 'You do not take back'], answer: 0 },
  },
  {
    id: 'nj-2e5', group: 'Rare moves', name: 'Against 2...e5: 3.Nxe5', requires: ['nj-trunk'],
    moves: 'e4 c5 Nf3 e5 Nxe5 Nc6 Nxc6 dxc6 d3', from: 3,
    why: {
      Nxe5: 'Take the pawn: nothing of his guards e5.',
      Nxc6: 'Trade knights and stay a pawn up.',
      d3: 'Guard e4 and open the way for your c1 bishop.',
    },
    quiz: { before: 'Nxe5', q: 'He played 2...e5. What did he leave behind?', mark: ['e5'],
      options: [
        { san: 'Nxe5', t: 'Nxe5, taking it', why: 'Right. The pawn is free (engine: about +2).' },
        { san: 'c3', t: 'c3, getting d4 ready', why: 'It leaves a free pawn on the board (engine: about +0.3).' },
        { san: 'Bc4', t: 'Bc4, aiming at f7', why: 'A natural move, but the e5 pawn was free (engine: about +0.3).' },
      ], answer: 0 },
    plan: { text: 'You are a pawn up with an easy game. Play Nc3, Be3 and Qd2. Stop ...Ng4 with h3 before you castle long, and trade pieces when you can.',
      q: 'What do you aim for, a pawn up?', options: ['Develop, castle and trade pieces', 'Attack with your queen alone', 'Give the pawn back'], answer: 0 },
  },
  {
    id: 'nj-3nf6', group: 'Rare moves', name: 'Against 3...Nf6: 4.Nc3', requires: ['nj-trunk'],
    moves: 'e4 c5 Nf3 d6 d4 Nf6 Nc3 cxd4 Nxd4', from: 5,
    why: {
      Nc3: 'Guard e4 with a developing move. After ...cxd4 you take back with the knight and you are in the main line.',
      Nxd4: 'Take back with the knight: this is the same position as after 4.Nxd4 Nf6 5.Nc3. Against 5...a6, play 6.Be3.',
    },
    quiz: { before: 'Nc3', q: 'He played 3...Nf6 before taking on d4. His knight hits e4. What do you play?', mark: ['f6', 'e4'],
      options: [
        { san: 'Nc3', t: 'Nc3, developing', why: 'Right. e4 is guarded, and after ...cxd4 Nxd4 you are back in the main line (engine: about +0.25).' },
        { san: 'c3', t: 'c3, the Alapin idea', why: 'It does not guard e4: ...Nxe4 just takes the pawn (engine: Black about +0.25).' },
        { san: 'Nbd2', t: 'Nbd2, guarding e4', why: 'It guards e4, but the knight blocks your c1 bishop and your queen (engine: about equal). Nc3 is the developing move.' },
      ], answer: 0 },
    plan: { text: 'You are back in the main line: after 5...a6, 6.Be3 and the English Attack. If he plays 5...Nc6 it is your Classical line with 6.Bg5, and 5...g6 is your Dragon line.',
      q: 'Where does this move order lead?', options: ['Back to the main line after ...cxd4 Nxd4', 'To a new opening', 'To an endgame'], answer: 0 },
  },
  {
    id: 'nj-4e5', group: 'Rare moves', name: 'Against 4...e5: 5.Nf3', requires: ['nj-trunk'],
    moves: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 e5 Nf3 Nf6 Bd3', from: 7,
    why: {
      Nf3: 'The knight is attacked. Back on f3 it hits his e5 pawn and keeps an eye on d4 and g5.',
      Bd3: 'Guard e4 and get ready to castle. Then c4 and Nc3: his ...e5 left a hole on d5.',
    },
    quiz: { before: 'Nf3', q: 'He played 4...e5 at once and attacks your d4 knight. Where does it go?', mark: ['e5', 'd4'],
      options: [
        { san: 'Nf3', t: 'Nf3, hitting e5', why: 'Right. The knight is safe and hits e5. Then Bd3, castle, c4 and Nc3 (engine: about +0.5).' },
        { san: 'Nb3', t: 'Nb3, as against 6...e5', why: 'Playable, but from b3 the knight does much less here: his pieces come out easily (engine: about +0.25).' },
      ], answer: 0 },
    plan: { text: 'Castle, then c4 and Nc3 to own the d5 square. His d6 pawn is weak and his dark bishop is passive. If he checks with ...Qa5+, block with c3 or Nc3.',
      q: 'Which square did his early ...e5 give you?', options: ['d5', 'e4', 'h7'], answer: 0 },
  },
  {"id":"nj-d6","group":"Sveshnikov and Classical","name":"The Classical: 4...d6 5.Nc3 Nf6 6.Bg5","requires":["nj-acc"],"moves":"e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 d6 Nc3 Nf6 Bg5","from":7,"why":{"Nc3":"Guard e4 with a developing move.","Bg5":"Against this set-up the bishop does more on g5 than on e3: it attacks his f6 knight, and after ...e6 it pins it."},"quiz":{"before":"Nc3","q":"He played 4...d6 and left ...Nf6 for later. What do you play?","mark":["e4","d6"],"options":[{"san":"Nc3","t":"Nc3, guarding e4","why":"Right. After ...Nf6 you are in your line with Bg5."},{"san":"Qg4","t":"Qg4, attacking g7","why":"...Bxg4 takes your queen."},{"san":"e5","t":"e5, pushing","why":"...Nxe5 takes the pawn."}],"answer":0},"plan":{"text":"If 6...e6, answer 7.Qd2 and castle long, as in your line against 5...d6.","q":"He plays 6...e6. Your move?","options":["Qd2, then castle long","Qg4, attacking","Nf5, jumping in"],"answer":0}},
];

export const NORDER = NPIECES.map(P => P.id);
