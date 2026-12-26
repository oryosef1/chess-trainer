// The Vienna Gambit, a White opening to try (1.e4 e5 2.Nc3, then f4). Same shape as js/white.js. 1.e4 is the repertoire's own move, so it
// makes no card here (skip 2 in TREES, js/app.js). Where f4 is not the best move (2...Nc6, 2...Bc5) a calmer move is taught. Lines are
// ordered by what is played on Lichess around 1400-1800 (data/explorer). Checked with Stockfish 22 ply (tests/fixtures/vienna-check.json).

// what the start page says before he starts it (js/openui.js gambitStartHtml)
export const VABOUT = {
  line: '1.e4 e5 2.Nc3 and 3.f4',
  about: [
    'The knight comes out first, so your f-pawn stays free. Against 2...Nf6 you play f4 at once.',
    'With best play it is about equal. His best answer to 3.f4 is ...d5.',
    'Against 2...Nc6, f4 at once is not good, and against 2...Bc5 it is weaker, so there you play calmer moves.',
    'A typical attack: castle short, put the rook on the open f-file and aim at f7.',
  ],
};

const O = (san, t, why) => ({ san, t, why });
const S = 'e4 e5 Nc3 Nf6 f4';

export const VPIECES = [
  {
    id: 'vi-trunk', name: 'The start: 2.Nc3 Nf6 3.f4', group: 'The start: 2.Nc3',
    requires: [], from: 2, moves: S,
    why: {
      Nc3: 'Develop, guard e4 and keep the f-pawn free.',
      f4: 'Attack e5 and fight for the centre, with your knight already out.',
    },
    quiz: { before: 'f4', q: 'He played ...Nf6, attacking e4. What is the Vienna move?', mark: ['f4', 'e5'], answer: 0, options: [
      O('f4', 'f4, attacking e5', 'Right. Your knight guards e4, so you can strike at e5 at once.'),
      O('Qh5', 'Qh5, attacking e5', '...Nxh5 just takes your queen.'),
      O('g4', 'g4, pushing on the side', '...d5 hits back in the centre, and your g4 pawn only weakens your own king.'),
    ] },
    plan: { text: 'His best answer is ...d5, hitting back in the centre. ...exf4, ...d6 and ...Nc6 each have their own line. If he takes on f4, e5 chases his knight.',
      q: 'Why does Nf3 wait here?', options: ['So the f-pawn can go to f4', 'So the queen can take on f4', 'Because Nf3 would lose a pawn'], answer: 0 },
  },
  {
    id: 'vi-2nc6', name: '2...Nc6: 3.Bc4, not f4', group: 'His other second moves',
    requires: ['vi-trunk'], from: 3, moves: 'e4 e5 Nc3 Nc6 Bc4 Nf6 d3',
    why: {
      Bc4: 'Aim at f7. Against ...Nc6, f4 at once is not good.',
      d3: 'Guard e4 and open the way for your c1 bishop.',
    },
    quiz: { before: 'Bc4', q: 'He played ...Nc6, not ...Nf6. Is f4 still the move?', mark: ['c4', 'f7'], answer: 0, options: [
      O('Bc4', 'Bc4, developing first', 'Right. f4 can wait until your pieces are out.'),
      O('f4', 'f4, the Vienna push as before', '...exf4 4.Nf3 g5 and he keeps the pawn (engine: Black about +0.5).'),
      O('d4', 'd4, opening the centre', '...Nxd4 takes the pawn, and Qxd4 would lose your queen to ...exd4.'),
    ] },
    plan: { text: 'Against ...Bc5 or ...Bb4, play Nf3 and castle. If ...Na5 goes after your bishop, play Nge2 instead and take back on c4 with the d-pawn.',
      q: 'Why not f4 here?', options: ['...exf4 and ...g5 keep the pawn', 'It loses the queen', 'It is not allowed'], answer: 0 },
  },
  {
    id: 'vi-exf4', name: '3...exf4: 4.e5', group: '3.f4: his other answers',
    requires: ['vi-trunk'], from: 5, moves: `${S} exf4 e5 Ng8 Nf3 d6 d4 dxe5 Qe2`,
    why: {
      e5: 'Chase the knight: your c3 knight covers d5 and e4.',
      Nf3: 'Develop, and stop ...Qh4+.',
      d4: 'Take the centre and open your c1 bishop towards f4.',
      Qe2: 'The e5 pawn is pinned to his king, so you will get it back.',
    },
    quiz: { before: 'e5', q: 'He took on f4. What now?', mark: ['e5', 'f6'], answer: 0, options: [
      O('e5', 'e5, chasing the knight', 'Right. His knight has no good square and usually goes all the way back to g8.'),
      O('Bc4', 'Bc4, developing', '...c6 and ...d5 hit your bishop, and he is comfortable.'),
      O('Nf3', 'Nf3, developing', '...d5 comes and his pieces get out easily.'),
    ] },
    plan: { text: 'After 7...Be7 take back with Qxe5, then Bxf4 and castle long. If 5...Nc6, play d4 too. His pieces are still at home, so play fast.',
      q: 'Why is e5 so strong?', options: ['It drives his knight back', 'It wins his queen', 'It castles'], answer: 0 },
  },
  {
    id: 'vi-d5', name: '3...d5: 4.fxe5 Nxe4 5.Nf3', group: '2...Nf6 3.f4 d5',
    requires: ['vi-trunk'], from: 5, moves: `${S} d5 fxe5 Nxe4 Nf3 Be7 d4`,
    why: {
      fxe5: 'Take on e5. Your f-file opens for the rook later.',
      Nf3: 'Develop and cover h4, so ...Qh4+ only loses the queen.',
      d4: 'Take your share of the centre and support the e5 pawn.',
    },
    quiz: { before: 'Nf3', q: 'His knight is on e4. What is the safe developing move?', mark: ['e4', 'h4'], answer: 0, options: [
      O('Nf3', 'Nf3, covering h4', 'Right. You develop and take away the check on h4 first.'),
      O('Nxe4', 'Nxe4, taking the knight', '...dxe4 and his e4 pawn gets in your way (engine: Black about +0.5).'),
      O('d3', 'd3, attacking the knight', '...Qh4+ comes first, g3 Nxg3, and you are in a wild fight you did not ask for.'),
    ] },
    plan: { text: 'Play Bd3, castle short and use the half-open f-file. Against 5...Bc5 play d4, against 5...Nc6 play Bb5. 5...Bg4 and 5...Nxc3 have their own lines.',
      q: 'Which file opens for your rook?', options: ['The f-file', 'The d-file', 'The c-file'], answer: 0 },
  },
  {
    id: 'vi-d6', name: '3...d6: 4.Nf3 and 5.Bb5', group: '3.f4: his other answers',
    requires: ['vi-trunk'], from: 5, moves: `${S} d6 Nf3 Nc6 Bb5`,
    why: {
      Nf3: 'Develop. The knight and the f-pawn now work together against e5.',
      Bb5: 'Pin the c6 knight to his king.',
    },
    quiz: { before: 'Nf3', q: 'He defends e5 with ...d6. What do you play?', mark: ['f3', 'e5'], answer: 0, options: [
      O('Nf3', 'Nf3, developing', 'Right. Keep the tension: you have more space and nothing to force yet.'),
      O('fxe5', 'fxe5, taking at once', '...dxe5 opens lines for his pieces, and your pressure is gone.'),
      O('Qh5', 'Qh5, attacking e5', '...Nxh5 just takes your queen.'),
    ] },
    plan: { text: 'If 5...exf4, play d4 and then take on f4 with the bishop: the centre is yours. Castle short and use the f-file. If 4...Bg4, there is a separate line.',
      q: 'What does Bb5 do?', options: ['It pins the c6 knight', 'It attacks f7', 'It guards f4'], answer: 0 },
  },
  {
    id: 'vi-2d6', name: '2...d6: 3.d4', group: 'His other second moves',
    requires: ['vi-trunk'], from: 3, moves: 'e4 e5 Nc3 d6 d4 exd4 Qxd4 Nc6 Bb5',
    why: {
      d4: 'He played the slow ...d6, so open the centre at once.',
      Qxd4: 'Take back with the queen.',
      Bb5: 'Pin the knight that attacks your queen.',
    },
    quiz: { before: 'd4', q: 'He played ...d6. What is best?', mark: ['d4', 'e5'], answer: 0, options: [
      O('d4', 'd4, opening the centre', 'Right. His king is slow to get out, so more open lines help you.'),
      O('f4', 'f4, the Vienna push', 'It works less well here: ...exf4, and his d6 pawn stops you from pushing to e5.'),
      O('Qh5', 'Qh5, going after f7', '...Nf6 attacks the queen and develops at the same time.'),
    ] },
    plan: { text: 'If 5...Bd7, take on c6 with the bishop, bring out the g1 knight and the other bishop, and castle long. Your pieces are freer than his.',
      q: 'Why Bb5?', options: ['It pins the knight that hits your queen', 'It attacks f7', 'It guards d4'], answer: 0 },
  },
  {
    id: 'vi-2bc5', name: '2...Bc5: 3.Nf3 and 4.d4', group: 'His other second moves',
    requires: ['vi-trunk'], from: 3, moves: 'e4 e5 Nc3 Bc5 Nf3 d6 d4 exd4 Nxd4',
    why: {
      Nf3: 'Develop first. With his bishop on c5, f4 would keep you from castling.',
      d4: 'Now open the centre and hit the bishop.',
      Nxd4: 'Take back with the knight: it stands well in the middle.',
    },
    quiz: { before: 'Nf3', q: 'He played ...Bc5. What is best?', mark: ['c5', 'g1'], answer: 0, options: [
      O('Nf3', 'Nf3, developing', 'Right. You keep the game simple and d4 is next.'),
      O('f4', 'f4 at once', '...d6, and his bishop on c5 covers g1, so you cannot castle short for now.'),
      O('d3', 'd3, a quiet move', 'Safe, but it is slow and he has an easy game.'),
    ] },
    plan: { text: 'Castle and finish developing; your knight on d4 is strong. If 3...Nc6 instead, there is a trick: Nxe5 Nxe5 and d4.',
      q: 'Why not f4 at once?', options: ['His bishop covers g1, so you cannot castle short', 'It loses the queen', 'It is not allowed'], answer: 0 },
    trap: { start: 'e4 e5 Nc3 Bc5 Nf3 Nc6', moves: 'Nxe5 Nxe5 d4 Bd6 dxe5 Bxe5', text: 'If 3...Nc6, Nxe5 Nxe5 and d4 attacks the bishop and the knight at once. You get your piece back and a good centre.' },
  },
  {
    id: 'vi-nc6', name: '3...Nc6: 4.fxe5 and 5.d4', group: '3.f4: his other answers',
    requires: ['vi-trunk'], from: 5, moves: `${S} Nc6 fxe5 Nxe5 d4`,
    why: {
      fxe5: 'Take the pawn. His knight has to take back, and then you can hit it.',
      d4: 'Kick the knight on e5 and take the whole centre.',
    },
    quiz: { fine: ['Nf3'], before: 'd4', q: 'His knight took on e5. Which move gains time?', mark: ['e5', 'd4'], answer: 0, options: [
      O('d4', 'd4, attacking the knight', 'Right. The knight has to move and your centre grows with it.'),
      O('Nf3', 'Nf3, developing', 'Good too, but he trades knights and gets some air.'),
      O('Bc4', 'Bc4, aiming at f7', '...Nxc4 takes your bishop.'),
    ] },
    plan: { text: 'Whether his knight goes to g6 or c6, push e5 and the f6 knight goes back. Then Nf3, Bd3 or Bc4, and castle short.',
      q: 'What does d4 attack?', options: ['The knight on e5', 'The knight on f6', 'The pawn on f7'], answer: 0 },
  },
  {
    id: 'vi-exf4-qe7', name: '4...Qe7: 5.Qe2', group: '3.f4: his other answers',
    requires: ['vi-exf4'], from: 7, moves: `${S} exf4 e5 Qe7 Qe2 Ng8 d4`,
    why: {
      Qe2: 'Unpin your e5 pawn: now his f6 knight has to move.',
      d4: 'Build the centre. Bxf4 comes next and takes your pawn back.',
    },
    quiz: { before: 'Qe2', q: 'He pins your e5 pawn with ...Qe7. What is best?', mark: ['e5', 'e7'], answer: 0, options: [
      O('Qe2', 'Qe2, unpinning the pawn', 'Right. The pawn can now take on f6, so his knight has to run back.'),
      O('d4', 'd4, supporting e5', 'Good, but much less: ...d6 hits your pinned e5 pawn.'),
      O('Nf3', 'Nf3, developing', '...d6 attacks the pinned pawn and you lose your grip on the game.'),
    ] },
    plan: { text: 'After ...Qd8 or ...d6, play Bxf4 and Nf3, then castle long. His pieces are all at home and you are far ahead.',
      q: 'What is wrong with ...Qe7?', options: ['It blocks his own f8 bishop', 'It loses his queen', 'It lets you castle short at once'], answer: 0 },
  },
  {
    id: 'vi-d5-bg4', name: '5...Bg4: 6.Qe2', group: '2...Nf6 3.f4 d5',
    requires: ['vi-d5'], from: 9, moves: `${S} d5 fxe5 Nxe4 Nf3 Bg4 Qe2 Nxc3 dxc3`,
    why: {
      Qe2: 'Attack the e4 knight with your queen.',
      dxc3: 'Take back with the d-pawn: your c1 bishop gets a clear path.',
    },
    quiz: { before: 'Qe2', q: 'He pins your knight with ...Bg4. What do you do?', mark: ['g4', 'e4'], answer: 0, options: [
      O('Qe2', 'Qe2, attacking e4', 'Right. His knight is attacked, so he has to deal with that first.'),
      O('Be2', 'Be2, breaking the pin', 'Safe, but it leaves his knight on e4 alone, and you have less than with Qe2.'),
      O('h3', 'h3, asking the bishop', '...Bxf3 Qxf3 Qh4+ g3 Nxg3, and you lose material.'),
    ] },
    plan: { text: 'Then Bf4 or Be3 and castle long: the half-open d-file and the e5 pawn cramp him. If ...c5 comes, step back with Qf2 and finish developing.',
      q: 'Why Qe2?', options: ['It attacks the e4 knight', 'It castles', 'It wins the d5 pawn'], answer: 0 },
  },
  {
    id: 'vi-d5-nxc3', name: '5...Nxc3: 6.bxc3', group: '2...Nf6 3.f4 d5',
    requires: ['vi-d5'], from: 9, moves: `${S} d5 fxe5 Nxe4 Nf3 Nxc3 bxc3 Be7 d4`,
    why: {
      bxc3: 'Take towards the centre, so the c-pawn can support d4.',
      d4: 'A big centre: pawns on d4 and e5 give you room.',
    },
    quiz: { fine: ['dxc3'], before: 'bxc3', q: 'He took your knight. What do you play?', mark: ['c3', 'd4'], answer: 0, options: [
      O('bxc3', 'bxc3, towards the centre', 'Right. d4 is next, with a pawn on c3 behind it.'),
      O('dxc3', 'dxc3, opening the d-file', 'Also playable, but then you have no pawn left to push to d4.'),
      O('Qe2', 'Qe2, not taking yet', '...Nxe2 takes your queen.'),
    ] },
    plan: { text: 'Play Bd3 or Be2, castle short and use the half-open f-file. His break is ...c5: answer it calmly, finish developing and keep the centre.',
      q: 'What does the pawn on c3 do?', options: ['It supports d4', 'It attacks his queen', 'It blocks your bishop for good'], answer: 0 },
  },
  {
    id: 'vi-d6-bg4', name: '4...Bg4: 5.Be2', group: '3.f4: his other answers',
    requires: ['vi-d6'], from: 7, moves: `${S} d6 Nf3 Bg4 Be2`,
    why: {
      Be2: 'Break the pin: if he takes on f3, your bishop takes back.',
    },
    quiz: { before: 'Be2', q: 'His ...Bg4 pins your knight. What do you do?', mark: ['g4', 'f3'], answer: 0, options: [
      O('Be2', 'Be2, breaking the pin', 'Right. Your queen is free again and you can castle next.'),
      O('Qe2', 'Qe2, holding e4', 'The queen blocks your own bishop and you fall behind in development.'),
      O('fxe5', 'fxe5, taking the pawn', '...dxe5, and his bishop on g4 still pins your knight.'),
    ] },
    plan: { text: 'Castle short; the rook on f1 waits for the f-file to open. If ...Bxf3, take back with the bishop. d4 comes once your king is safe.',
      q: 'What does Be2 do?', options: ['It breaks the pin', 'It attacks e5', 'It wins a pawn'], answer: 0 },
  },
];

export const VORDER = VPIECES.map(P => P.id);
