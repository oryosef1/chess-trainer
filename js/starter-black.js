// The starter repertoire for Black, for a player of about 800 to 1400 (docs/specs/2026-12-22-starter-repertoire.md): 1...e5 into the Two Knights,
// the Berlin Defence against the Ruy Lopez, a solid answer to the Scotch and the King's Gambit, and the Queen's Gambit Declined and a London-proof
// set-up against 1.d4. Two trees (the app keeps one slot per tree): SB_E4 against 1.e4 and SB_D against 1.d4 and the rest.
// Every move, wrong quiz option and line end is checked with Stockfish (tools/check.py js/starter-black.js SB_E4PIECES b --sf --depth 18 --ends).
import { piece as P } from './starter-make.js';

const G_TK = 'The Two Knights Defence (3.Bc4 Nf6)', G_RUY = 'Against the Ruy Lopez (3.Bb5)', G_SCO = 'Against the Scotch (3.d4)', G_OTH = 'Against other second moves',
  G_QGD = 'The Queen\'s Gambit Declined (2.c4)', G_LDN = 'Against the London System (2.Nf3 and 3.Bf4)', G_E3 = 'Against 1.e3', G_NC3 = 'Against 1.Nc3';
const T = 'e4 e5 Nf3 Nc6 Bc4 Nf6';

export const SB_E4PIECES = [
  P({
    id: 'sb-trunk', group: G_TK, name: 'The start: 1...e5 2...Nc6 3...Nf6', moves: T, from: 0,
    why: {
      e5: 'Take your share of the centre and open lines for your queen and your bishop.',
      Nc6: 'Develop a knight and defend the e5 pawn.',
      Nf6: 'Develop the other knight and attack the pawn on e4.',
    },
    quiz: {
      before: 'e5', q: 'White played 1.e4. Which reply fights for the centre and helps your pieces out?', mark: ['e4', 'e5'],
      ok: ['...e5, taking the centre', 'Right. Your pawn takes space, and your queen and bishop get lines.'],
      bad: [['f5', '...f5, attacking e4', 'It weakens your own king: Qh5+ comes at once and the pawn is not safe.'],
        ['a5', '...a5, a waiting move', 'It does nothing about the centre. White plays d4 and takes the space.']],
    },
    plan: {
      text: 'Develop your knights, bring your bishop out and castle. Against 4.Ng5 you play ...d5, against 4.d3 you play ...Bc5, against 4.d4 you answer in the centre, and against 4.Nc3 you take on e4. Each has its own piece.',
      q: 'What does 3...Nf6 do?', a: ['It develops a piece and attacks e4', 'It attacks f2', 'It defends the pawn on e5'],
    },
  }),
  P({
    id: 'sb-ng5', group: G_TK, name: 'Two Knights: 4.Ng5 d5 5.exd5 Na5 (Fried Liver danger)', req: ['sb-trunk'],
    moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Be2 h6 Nf3 e4 Ne5 Bd6', from: 6,
    why: {
      d5: 'Strike back in the centre. It blocks the bishop\'s line to f7 and attacks e4.',
      Na5: 'Attack the bishop. Do not take back on d5 with the knight: that is the Fried Liver.',
      c6: 'Block the check and attack the bishop.',
      bxc6: 'Take back with the pawn. It attacks the bishop on b5, and the half-open b-file is yours.',
      h6: 'Kick the knight away from g5. It has no good square to stay.',
      e4: 'Win time: the pawn attacks the knight on f3.',
      Bd6: 'Develop and attack the knight on e5. You are a pawn down, but your pieces come out faster.',
    },
    quiz: {
      before: 'Na5', q: 'White took on d5 and your knight on f6 can take back. But is it safe?', mark: ['d5', 'f7', 'g5'],
      ok: ['...Na5, hitting the bishop', 'Right. You attack the bishop. White keeps an extra pawn, but you get fast development and a safe king.'],
      bad: [['Nxd5', '...Nxd5, taking the pawn back', 'The Fried Liver: Nxf7! Kxf7 Qf3+ Ke6 and your king is in the open, in the middle of White\'s pieces.'],
        ['Nd4', '...Nd4, a counter-attack', 'c3 attacks the knight, and the game gets very sharp. You need to know a lot of theory here.']],
    },
    plan: {
      text: 'You are a pawn down, but White loses time with his pieces and yours come out fast. Play ...h6 to kick the knight, ...e4 to gain time and ...Bd6 to develop. The typical mistake is to take on d5 with the knight on move 5.',
      q: 'What is the Fried Liver?', a: ['A queen and knight attack on f7 after ...Nxd5', 'A trap for White', 'A bishop trade on b5'],
    },
    trap: {
      start: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5', moves: 'Nxd5 Nxf7 Kxf7 Qf3+ Ke6 Nc3 Ncb4 O-O',
      text: 'The Fried Liver: if you take back with 5...Nxd5?, White plays Nxf7!. After ...Kxf7 Qf3+ your king walks to e6 and White\'s pieces swarm around it. Play 5...Na5 instead.',
    },
  }),
  P({
    id: 'sb-d3', group: G_TK, name: 'Two Knights: 4.d3 Bc5 5.c3 d6 6.O-O O-O', req: ['sb-trunk'],
    moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 c3 d6 O-O O-O Re1 a6 Bb3 Ba7 Nbd2 Re8 h3 h6', from: 6,
    why: {
      Bc5: 'Develop the bishop to its best square, where it aims at f2.',
      d6: 'Support e5 and open the way for your bishop on c8.',
      'O-O': 'Castle. Your king is safe.',
      a6: 'Make room for the bishop on a7 and stop Bb5.',
      Ba7: 'Keep the bishop on the diagonal, out of the way of d4.',
      Re8: 'Put the rook behind the e-pawn.',
      h6: 'Stop Bg5 and keep your position solid.',
    },
    quiz: {
      before: 'Bc5', q: 'White played the quiet 4.d3. How do you develop?', mark: ['c5', 'f2'],
      ok: ['...Bc5, aiming at f2', 'Right. The bishop is active and safe, and you will castle next.'],
      bad: [['Nxe4', '...Nxe4, taking the pawn', 'dxe4 and White has simply won a knight for a pawn.'],
        ['Ng4', '...Ng4, attacking f2', 'h3 kicks the knight away, and the f7 pawn is weak. You lose time and get nothing.']],
    },
    plan: {
      text: 'You play ...Bc5, ...d6, ...O-O, ...a6 and ...Ba7, then ...Re8 and ...h6. Nothing is attacked, so do not rush. The typical mistake is to push ...d5 too early, before you are castled.',
      q: 'Why is ...d6 a good move here?', a: ['It supports e5 and frees the bishop', 'It attacks the bishop', 'It wins a pawn'],
    },
  }),
  P({
    id: 'sb-d4', group: G_TK, name: 'Two Knights: 4.d4 exd4 5.e5 d5 6.Bb5 Ne4', req: ['sb-trunk'],
    moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 e5 d5 Bb5 Ne4 Nxd4 Bd7 Bxc6 bxc6 O-O Be7 f3 Nc5 Be3 O-O', from: 6,
    why: {
      exd4: 'Take the pawn. White gets it back later, and you use the time to hit his centre.',
      d5: 'Hit the bishop, defend the knight and gain space.',
      Ne4: 'Put the knight on its active square in the centre. It is safe for now.',
      Bd7: 'Develop the bishop and get ready to trade on c6.',
      bxc6: 'Take back with the pawn. Your structure is fine and you have the bishop pair.',
      Be7: 'Develop and get ready to castle.',
      Nc5: 'Move the knight out of the attack on e4 and aim it at the centre.',
      'O-O': 'Castle. Your king is safe.',
    },
    quiz: {
      before: 'd5', q: 'White pushed e5, attacking your knight. How do you answer?', mark: ['e5', 'f6', 'c4'],
      ok: ['...d5, hitting the bishop', 'Right. The pawn hits c4, supports the knight and takes the centre. The knight then goes to e4.'],
      bad: [['Ng8', '...Ng8, running home', 'It is passive. White castles and you have lost two moves and your development.'],
        ['Nd5', '...Nd5, jumping in the centre', 'Bxd5 and the knight is gone: you lose a piece for nothing.']],
    },
    plan: {
      text: 'Material is equal, and you have both bishops and a strong pawn on d5. Castle, and keep your pieces active. The typical mistake is not to move your knight when f3 attacks it.',
      q: 'What did you get when White took on c6?', a: ['The bishop pair', 'An extra piece', 'An attack on the king'],
    },
  }),
  P({
    id: 'sb-nc3', group: G_TK, name: 'Two Knights: 4.Nc3 Nxe4 5.Nxe4 d5', req: ['sb-trunk'],
    moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Nc3 Nxe4 Nxe4 d5 Bd3 dxe4 Bxe4 Bd6 O-O O-O', from: 6,
    why: {
      Nxe4: 'Take the pawn. You win it back at once with ...d5.',
      d5: 'Fork the bishop and the knight: one of them falls.',
      dxe4: 'Take the knight. You are a piece up for the moment, and White takes it back.',
      Bd6: 'Develop and defend e5.',
      'O-O': 'Castle. Your king is safe and the position is equal.',
    },
    quiz: {
      before: 'Nxe4', q: 'White developed with 4.Nc3. Your knight can take the pawn on e4. Is it safe?', mark: ['e4', 'c3', 'c4'],
      ok: ['...Nxe4, then ...d5', 'Right. After Nxe4 d5 the pawn forks the bishop and the knight and you win back the piece.'],
      bad: [['Nd4', '...Nd4, jumping into the centre', 'Nxe5 and White has won a pawn: your knight left it without a guard.'],
        ['d6', '...d6, protecting e5', 'Ng5! attacks f7 at once, and you have to give up a pawn to stop it.']],
    },
    plan: {
      text: 'You get a calm, equal position. Castle, develop your bishop and play ...Bg4 or ...Re8. The typical mistake is to forget that after Nxe4 d5 White\'s best answer is Bd3: take on e4, then castle.',
      q: 'What is the point of ...d5 after ...Nxe4?', a: ['It forks the bishop and the knight', 'It attacks the queen', 'It guards e5'],
    },
  }),
  P({
    id: 'sb-berlin', group: G_RUY, name: 'Berlin Defence: 3.Bb5 Nf6 4.O-O Nxe4', req: ['sb-trunk'],
    moves: 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8 Nc3 Ke8 h3 h5', from: 4,
    why: {
      Nf6: 'Attack the pawn on e4. The Berlin is a solid, low-theory answer to the Ruy Lopez.',
      Nxe4: 'Take the pawn. White has no good way to win it back at once.',
      Nd6: 'Attack the bishop and keep the knight safe.',
      dxc6: 'Take back with the pawn: it opens the diagonal for your bishop.',
      Nf5: 'Move the knight out of the attack of the e5 pawn. It stands well on f5.',
      Kxd8: 'Take back with the king. Queens are off and your king is safe.',
      Ke8: 'Step off the open d-file. The king is safer on e8.',
      h5: 'Take space on the kingside and stop g4, which would chase your knight.',
    },
    quiz: {
      before: 'Nxe4', q: 'White castled and left the e4 pawn guarded only once. What do you do?', mark: ['e4', 'f6'],
      ok: ['...Nxe4, taking the pawn', 'Right. The pawn is yours, and if d4 comes you play ...Nd6 and ...dxc6.'],
      bad: [['Bc5', '...Bc5, developing', 'Nxe5, and after ...Nxe5 d4 hits both the bishop and the knight: White gets the piece back and is a little better.'],
        ['d6', '...d6, protecting e5', 'Fine, but White gets a free game with d4. The Berlin is more active.']],
    },
    plan: {
      text: 'You trade queens early and get a safe, easy game. Your king goes to e8, your bishops come out and your pawn structure is a little worse but you have the bishop pair. The typical mistake is to rush ...Bg4 and ...f6 and open lines for White.',
      q: 'What is the idea of the Berlin?', a: ['A safe, easy game with the queens off', 'A quick attack on the king', 'Winning a pawn'],
    },
  }),
  P({
    id: 'sb-scotch', group: G_SCO, name: 'Scotch: 3.d4 exd4 4.Nxd4 Nf6 5.Nc3 Bb4', req: ['sb-trunk'],
    moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nc3 Bb4 Nxc6 bxc6 Bd3 d5 exd5 cxd5 O-O O-O Bg5 c6', from: 4,
    why: {
      exd4: 'Take the pawn. White will get it back by Nxd4.',
      Nf6: 'Develop with an attack on the pawn on e4.',
      Bb4: 'Pin the knight on c3: the e4 pawn loses its defender.',
      bxc6: 'Take back with the pawn: it opens the b-file and keeps your structure healthy.',
      d5: 'Strike in the centre. Your pieces come to life.',
      cxd5: 'Take back with the pawn: now you have a pawn centre.',
      'O-O': 'Castle. Your king is safe.',
      c6: 'Support d5 with a pawn. Your centre is solid now.',
    },
    quiz: {
      fine: ['Bc5'], before: 'Nf6', q: 'White took on d4. Which developing move hits e4?', mark: ['e4', 'f6'],
      ok: ['...Nf6, attacking e4', 'Right. You develop with a threat, and ...Bb4 follows.'],
      bad: [['Qh4', '...Qh4, attacking e4', 'Nb5 and White attacks c7 and the queen is out too early.'],
        ['Bc5', '...Bc5, developing', 'A good move too, but it attacks d4, not e4.']],
    },
    plan: {
      text: 'You are solid: castle, play ...d5 and develop your bishops. Black\'s structure with c6 and d5 is healthy. The typical mistake is to trade pieces with ...Nxd4 and leave your own development behind.',
      q: 'What does ...Bb4 do against the knight on c3?', a: ['Pins it, so e4 is less guarded', 'Wins it', 'Attacks the queen'],
    },
  }),
  P({
    id: 'sb-scotch-nxc6', group: G_SCO, name: 'Scotch: 5.Nxc6 bxc6 6.e5 Qe7 7.Qe2 Nd5', req: ['sb-scotch'],
    moves: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5 c4 Ba6 b3 g6', from: 8,
    why: {
      bxc6: 'Take back with the pawn: it opens the b-file and the bishop gets the diagonal.',
      Qe7: 'Attack the pawn on e5. White has to defend it with his queen.',
      Nd5: 'Move the knight out of the attack and put it in the centre.',
      Ba6: 'Pin the c4 pawn against the queen, so it cannot take your knight.',
      g6: 'Prepare ...Bg7, which attacks the pawn on e5 again.',
    },
    quiz: {
      before: 'Qe7', q: 'White pushed e5, attacking the knight. Which move saves it and hits e5?', mark: ['e5', 'f6'],
      ok: ['...Qe7, attacking e5', 'Right. The queen attacks e5. White defends with Qe2, and then your knight goes to d5.'],
      bad: [['Nd5', '...Nd5, jumping out of the attack', 'c4 or Qf3 and White wins time, and the e5 pawn cramps you.'],
        ['Ng4', '...Ng4, attacking e5', 'Qxg4 simply takes the knight: nothing defends it.']],
    },
    plan: {
      text: 'Your pieces are active, and White\'s king is still in the centre. Play ...g6, ...Bg7 and castle. White\'s e5 pawn can become weak. The typical mistake is to rush ...g5: it weakens your own king.',
      q: 'What do you aim at with ...Qe7?', a: ['The pawn on e5', 'The king', 'The pawn on b2'],
    },
  }),
  P({
    id: 'sb-kg', group: G_OTH, name: 'King\'s Gambit: 2.f4 exf4 3.Nf3 d5', req: ['sb-trunk'],
    moves: 'e4 e5 f4 exf4 Nf3 d5 exd5 Nf6 Bb5+ c6 dxc6 Nxc6 d4 Bd6 O-O O-O', from: 2,
    why: {
      exf4: 'Take the pawn. You can give it back later, for the centre.',
      d5: 'Strike in the centre at once. It gives back the pawn, but you take the centre.',
      Nf6: 'Develop and attack the pawn on d5.',
      c6: 'Block the check and open the way for your knight to take on c6.',
      Nxc6: 'Take back with the knight. You have an equal position and a safe king.',
      Bd6: 'Develop and aim at the kingside.',
      'O-O': 'Castle. Your king is safe.',
    },
    quiz: {
      before: 'd5', q: 'White offered a gambit. You took the pawn on f4. White develops with 3.Nf3. What is a safe plan?', mark: ['d5', 'e4'],
      ok: ['...d5, striking in the centre', 'Right. It gives the pawn back, but you take the centre, and you will not be attacked.'],
      bad: [['Qf6', '...Qf6, developing the queen', 'Nc3 and then Nd5 attacks your queen, so White develops and gains time.'],
        ['Bd6', '...Bd6, guarding the pawn', 'd4 and White takes the centre. Your bishop is in the way of ...d5.']],
    },
    plan: {
      text: 'You give back the pawn, but you have a good position and a safe king. Develop your pieces and castle. The typical mistake is to try to hold the pawn with ...g5, which needs a lot of theory.',
      q: 'Why give the pawn back with ...d5?', a: ['To take the centre and stay safe', 'To attack the king', 'To win material'],
    },
  }),
  P({
    id: 'sb-bishop', group: G_OTH, name: 'Bishop\'s Opening: 2.Bc4 Nf6 3.d3 c6', req: ['sb-trunk'],
    moves: 'e4 e5 Bc4 Nf6 d3 c6 Nf3 d5 Bb3 Bd6 Nc3 O-O O-O dxe4 dxe4 Qc7', from: 2,
    why: {
      Nf6: 'Develop and attack e4. It also stops Qh5 ideas.',
      c6: 'Prepare ...d5. A solid, safe plan.',
      d5: 'Take the centre. You have a good position.',
      Bd6: 'Develop and defend the pawn on e5.',
      'O-O': 'Castle. Your king is safe.',
      dxe4: 'Take on e4 before White does. Your pieces are better placed, and the pawn trade frees your game.',
      Qc7: 'Develop the queen: it guards e5 again and makes room for a rook on d8.',
    },
    quiz: {
      before: 'c6', q: 'White played 3.d3. You want to take the centre. What is the right preparation?', mark: ['d5', 'c6'],
      ok: ['...c6, getting ready for ...d5', 'Right. The pawn protects d5, so you can play it without losing a pawn.'],
      bad: [['d5', '...d5, at once', 'exd5 Nxd5 and then Nf3 attacks e5: you have to defend, and White develops easily.'],
        ['Bc5', '...Bc5, developing', 'Safe but you are a move behind in the centre.']],
    },
    plan: {
      text: 'You play ...c6, ...d5 and ...Bd6, and castle. You have a good centre. The typical mistake is to take on e4 with the knight too early: keep the centre.',
      q: 'What is the idea of ...c6?', a: ['To support the ...d5 break', 'To protect the king', 'To attack the bishop'],
    },
  }),
  P({
    id: 'sb-scholar', group: G_OTH, name: 'Scholar\'s Mate: 2.Qh5 Nc6 3.Bc4 g6', req: ['sb-trunk'],
    moves: 'e4 e5 Qh5 Nc6 Bc4 g6 Qf3 Nf6 Nc3 Nd4 Qd1 c6 d3 Bg7 Bg5 b5', from: 2,
    why: {
      Nc6: 'Develop and defend the e5 pawn, which the queen attacks.',
      g6: 'Attack the queen and cover the f7 square with a pawn move. A very good answer.',
      Nf6: 'Develop and attack the pawn on e4. The queen can no longer take f7.',
      Nd4: 'Put the knight in the centre and attack the queen again. White has lost a lot of time with the queen.',
      c6: 'Keep White\'s knight out of b5 and d5, and prepare ...b5.',
      Bg7: 'Develop the bishop, and defend f6 and the long diagonal.',
      b5: 'Attack the bishop on c4. It has to move, and you gain space on the queenside.',
    },
    quiz: {
      before: 'g6', q: 'White\'s queen and bishop attack f7. You must stop mate and attack the queen. Which move?', mark: ['f7', 'h5', 'c4'],
      ok: ['...g6, hitting the queen', 'Right. The queen has to move and you develop with tempo.'],
      bad: [['Nf6', '...Nf6??, developing', 'Qxf7 is checkmate. The knight blocks nothing.'],
        ['Qe7', '...Qe7, guarding f7', 'Safe, but the queen is in the way of your pieces. ...g6 gains time instead.']],
    },
    plan: {
      text: '...Nf6 shut the queen out, then ...Nd4 sent it back to d1, and ...b5 now hits the bishop on c4. The typical mistake is to forget the threat on f7: mate on f7 is the whole idea of Scholar\'s mate.',
      q: 'What does White threaten after 3.Bc4?', a: ['Qxf7 checkmate', 'Bxf7+', 'Qxe5'],
    },
    trap: {
      start: 'e4 e5 Qh5 Nc6 Bc4', moves: 'Nf6 Qxf7#',
      text: 'Scholar\'s mate: the queen on h5 and the bishop on c4 both attack f7. If you play 3...Nf6??, Qxf7 is checkmate. Block it with 3...g6 (or 3...Qe7), and you are fine.',
    },
  }),
];

export const SB_E4ORDER = SB_E4PIECES.map(p => p.id);

export const SB_DPIECES = [
  P({
    id: 'sbd-qgd', group: G_QGD, name: 'Queen\'s Gambit Declined: 2.c4 e6 3.Nc3 Nf6 4.Bg5 Be7', moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6 cxd5 Nxd5', from: 0,
    why: {
      d5: 'Take your share of the centre and stop e4.',
      e6: 'Support d5. The pawn on d5 is solid, and you decline the gambit.',
      Nf6: 'Develop and add a guard to d5.',
      Be7: 'Break the pin on the knight and get ready to castle.',
      'O-O': 'Castle. Your king is safe.',
      h6: 'Ask the bishop what it wants: take on f6 or retreat to h4.',
      b6: 'Prepare ...Bb7. This is the Tartakower, a solid and easy set-up.',
      Nxd5: 'Take back with the knight. You free your position.',
    },
    quiz: {
      before: 'e6', q: 'White played 2.c4, attacking d5. Which move keeps your centre?', mark: ['d5', 'c4'],
      ok: ['...e6, supporting d5', 'Right. The pawn on d5 is guarded and your pieces will come out behind it.'],
      bad: [['Nf6', '...Nf6, developing', 'cxd5 Nxd5 e4 and White gets a big centre.'],
        ['Bf5', '...Bf5, developing the bishop', 'cxd5 and you cannot take back well: White wins a pawn or the centre.']],
    },
    plan: {
      text: 'Your plan is solid: ...e6, ...Nf6, ...Be7, ...O-O and ...b6 with ...Bb7. Then free your game with ...c5 or ...dxc4. The typical mistake is to leave the bishop on c8 locked in behind the pawn on e6.',
      q: 'What is the problem piece in the Queen\'s Gambit Declined?', a: ['The bishop on c8', 'The queen', 'The knight on g8'],
    },
  }),
  P({
    id: 'sbd-qgd-tart', group: G_QGD, name: 'QGD Tartakower: 8.cxd5 Nxd5 9.Bxe7 Qxe7', req: ['sbd-qgd'],
    moves: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6 cxd5 Nxd5 Bxe7 Qxe7 Nxd5 exd5 Rc1 Be6', from: 16,
    why: {
      Qxe7: 'Take back with the queen. A trade of bishops helps you, because you have less space.',
      exd5: 'Take back with the pawn. Now your bishop on c8 has a diagonal, and you have a solid pawn centre.',
      Be6: 'Develop the bishop with a good diagonal. Your position is solid and safe.',
    },
    quiz: {
      before: 'Qxe7', q: 'White took your bishop on e7. What do you play?', mark: ['e7', 'd8'],
      ok: ['...Qxe7, with the queen', 'Right. The queen takes back and your pieces stay together. Then Nxd5 exd5 gives you an easy game.'],
      bad: [['Nxc3', '...Nxc3, an in-between move', 'Bxd8 and White takes your queen. You cannot ignore the bishop on e7.'],
        ['Bb7', '...Bb7, developing', 'Bxd8 and White takes your queen for nothing.']],
    },
    plan: {
      text: 'Trade pieces: you have less space, so every trade helps you. Put the bishop on e6, rooks on d8 and c8 and play ...c5 when you are ready. The typical mistake is to leave all your pieces cramped.',
      q: 'Why trade pieces when you have less space?', a: ['Fewer pieces means less crowding', 'To win material', 'To checkmate'],
    },
  }),
  P({
    id: 'sbd-qgd-exch', group: G_QGD, name: 'QGD Exchange: 3.cxd5 exd5 4.Nc3 Nf6 5.Bg5', req: ['sbd-qgd'],
    moves: 'd4 d5 c4 e6 cxd5 exd5 Nc3 Nf6 Bg5 Be7 e3 O-O Bd3 Nbd7 Nge2 Re8 O-O c6', from: 4,
    why: {
      exd5: 'Take back with the pawn. Your centre stays solid and your bishop on c8 is free.',
      Nf6: 'Develop and guard d5.',
      Be7: 'Break the pin and get ready to castle.',
      'O-O': 'Castle. Your king is safe.',
      Nbd7: 'Develop the knight. It guards f6 and e5.',
      Re8: 'Put the rook on the half-open e-file, where it helps to control e4.',
      c6: 'Solidify the pawn on d5. You are very solid.',
    },
    quiz: {
      before: 'exd5', q: 'White took on d5. What do you play?', mark: ['d5', 'e6'],
      ok: ['...exd5, with the pawn', 'Right. Your bishop on c8 is free and you control e4.'],
      bad: [['Qxd5', '...Qxd5, with the queen', 'Nc3 hits the queen and White gains time.'],
        ['Nf6', '...Nf6, ignoring it', 'dxe6 and White wins a pawn.']],
    },
    plan: {
      text: 'White often plans a minority attack with b4 and b5. You can play ...Nf6, ...Be7, ...O-O, and then ...Re8 and ...Nf8-g6. The typical mistake is to forget the e4 square: if White gets e4, he wins the centre.',
      q: 'Which square is key in this structure?', a: ['e4', 'a4', 'h4'],
    },
  }),
  P({
    id: 'sbd-qgd-nf3', group: G_QGD, name: 'QGD: 3.Nf3 Nf6 4.Nc3 Be7 5.Bg5', req: ['sbd-qgd'],
    moves: 'd4 d5 c4 e6 Nf3 Nf6 Nc3 Be7 Bg5 O-O e3 h6 Bh4 b6 Bd3 Bb7', from: 4,
    why: {
      Nf6: 'Develop and add a guard to d5.',
      Be7: 'Get ready to castle and break the pin.',
      'O-O': 'Castle. Your king is safe.',
      h6: 'Ask the bishop: take on f6 or retreat.',
      b6: 'Prepare ...Bb7. The set-up is the same as against 3.Nc3.',
      Bb7: 'Develop the bishop on the long diagonal. Your position is solid.',
    },
    quiz: {
      before: 'Nf6', q: 'White played 3.Nf3 instead of 3.Nc3. Which move develops and guards d5?', mark: ['d5', 'f6'],
      ok: ['...Nf6, developing and guarding d5', 'Right. The knight comes out and guards d5. Then ...Be7 and ...O-O follow.'],
      bad: [['Nc6', '...Nc6, developing', 'It blocks your c-pawn, which you will want to push to c5 later.'],
        ['Bd6', '...Bd6, developing', 'c5 chases the bishop away and White gains space. ...Nf6 is better.']],
    },
    plan: {
      text: 'It is the same plan as against 3.Nc3: ...Be7, ...O-O, ...h6 and ...b6. The position is solid and you have no weaknesses. The typical mistake is to take on c4 with ...dxc4 and then try to keep the pawn.',
      q: 'What is the idea of ...b6 and ...Bb7?', a: ['To use the long diagonal', 'To attack the king', 'To trade queens'],
    },
  }),
];
export const SB_DORDER = ['sbd-qgd', 'sbd-qgd-tart', 'sbd-qgd-exch', 'sbd-qgd-nf3'];

// Against the London System: the same solid set-up (...Nf6, ...c5, ...Nc6, ...Bf5) against 2.Nf3 and 3.Bf4. Part of the 1.d4 tree.
SB_DPIECES.push(
  P({
    id: 'sbd-ldn', group: G_LDN, name: 'London-proof: 2.Nf3 Nf6 3.Bf4 c5 4.e3 Nc6 5.Nbd2', req: ['sbd-qgd'],
    moves: 'd4 d5 Nf3 Nf6 Bf4 c5 e3 Nc6 Nbd2 cxd4 exd4 Bf5 c3 e6 Bb5 Bd6 Bxd6 Qxd6', from: 2,
    why: {
      Nf6: 'Develop and control e4 and d5.',
      c5: 'Attack the centre at once. The London bishop on f4 does not hit anything, so you can strike.',
      Nc6: 'Develop and attack d4 again.',
      cxd4: 'Trade your c-pawn. You open the c-file for your rook.',
      Bf5: 'Develop the bishop outside the pawn chain, before ...e6 locks it in.',
      e6: 'Support d5 and open the way for your bishop on f8.',
      Bd6: 'Offer a bishop trade. Your position is solid and you have no weaknesses.',
      Qxd6: 'Take back with the queen. Nothing is weak, and you can castle next.',
    },
    quiz: {
      before: 'c5', q: 'White played the London bishop to f4 and is not threatening much. How do you take advantage?', mark: ['c5', 'd4'],
      ok: ['...c5, striking at the centre', 'Right. White\'s centre has no pawn support at c3, and you open the game for your pieces.'],
      bad: [['c6', '...c6, a quiet move', 'Solid, but passive: White plays e3 and Nbd2 and you have no active plan.'],
        ['Bg4', '...Bg4, attacking the knight', 'Ne5 and White takes the bishop pair or gets an attack.']],
    },
    plan: {
      text: 'Hit the centre with ...c5 and ...Nc6, get your bishop out with ...Bf5, then castle. White\'s plan is slow, so you can equalise easily. The typical mistake is to lock your bishop in with ...e6 before ...Bf5.',
      q: 'Why is ...c5 a good move against the London?', a: ['White\'s centre has little support', 'It attacks the king', 'It wins a pawn'],
    },
  }),
  P({
    id: 'sbd-ldn-c3', group: G_LDN, name: 'London-proof: 5.c3 e6 6.Nbd2 Bd6', req: ['sbd-ldn'],
    moves: 'd4 d5 Nf3 Nf6 Bf4 c5 e3 Nc6 c3 e6 Nbd2 Bd6 Bg3 O-O Bd3 Qe7', from: 8,
    why: {
      e6: 'Support d5 and open the way for the bishop on f8.',
      Bd6: 'Offer a bishop trade, or force the bishop away.',
      'O-O': 'Castle. Your king is safe.',
      Qe7: 'Get ready for ...e5 and keep the position flexible.',
    },
    quiz: {
      before: 'e6', q: 'White played the quiet c3. How do you set up your pieces?', mark: ['e6', 'd5'],
      ok: ['...e6, supporting d5', 'Right. The pawn on d5 is solid, and your bishop on f8 has the diagonal.'],
      bad: [['e5', '...e5, striking at once', 'dxe5 and you lose a pawn: your pieces are not out yet, so the break comes too early.'],
        ['Bf5', '...Bf5, developing', 'dxc5 takes your pawn on c5 and White is better.']],
    },
    plan: {
      text: 'You play ...e6, ...Bd6, ...O-O and then ...Qe7 and ...e5 when ready. If White trades with Bxd6, take back with the queen and play ...e5. The typical mistake is to rush ...e5 before your pieces are out.',
      q: 'What is your plan in the middlegame?', a: ['...e5, opening the centre', 'Push your h-pawn', 'Trade queens'],
    },
  }),
);
SB_DORDER.push('sbd-ldn', 'sbd-ldn-c3');

// The quiet 1.e3 and 1.Nc3, two common first moves the lines above do not answer (1.c4, 1.Nf3 and rarer ones have no line; 1.g3 and 1.d3 are met with ...d5 in the plan of 1.e3).
SB_DPIECES.push(
  P({
    id: 'sbd-e3', group: G_E3, name: '1.e3: your pawn to d5, then ...c5', req: ['sbd-ldn'],
    moves: 'e3 d5 d4 Nf6 Nf3 e6 Bd3 c5 c3 Nc6 O-O Bd6', from: 0,
    why: {
      d5: 'White moved only one square forward, so take your share of the centre.',
      Nf6: 'Develop and control e4.',
      e6: 'Guard d5 and open the way for your bishop on f8.',
      c5: 'Attack the pawn on d4 from the side.',
      Nc6: 'Develop and attack d4 once more.',
      Bd6: 'Bring out your bishop. Now you can castle.',
    },
    quiz: {
      before: 'c5', q: 'Your pawns on d5 and e6 stand well. Which pawn move do you play next?', mark: ['d4', 'c5'],
      ok: ['...c5, attacking d4', 'Right. You get more room, and your knight can come to c6 behind the pawn.'],
      bad: [['b5', '...b5, pushing on the side', 'Bxb5+ takes the pawn with check.'],
        ['e5', '...e5, pushing in the middle', 'dxe5 wins a pawn.']],
    },
    plan: {
      text: 'This is your set-up from the Queen\'s Gambit, but your bishop goes to d6, because no white bishop pins your knight from g5. Next castle. If White plays g3 or d3 on move 1, start with ...d5 too. The typical mistake is to push ...e5 before your pieces guard it.',
      q: 'White moved his pawn to e3. What do you do first?', a: ['Put a pawn on d5', 'Push ...h5', 'Bring the queen out'],
    },
  }),
);
SB_DPIECES.push(
  P({
    id: 'sbd-nc3', group: G_NC3, name: '1.Nc3: your pawn to d5, then ...c5', req: ['sbd-ldn'],
    moves: 'Nc3 d5 d4 Nf6 Nf3 e6 Bg5 Be7 e3 O-O Bd3 c5', from: 0,
    why: {
      d5: 'Take your share of the centre. White has no pawn there yet.',
      Nf6: 'Develop and control e4.',
      e6: 'Guard d5 and open the way for your bishop on f8.',
      Be7: 'Break the pin on the knight and get ready to castle.',
      'O-O': 'Castle. Your king is safe.',
      c5: 'Attack the pawn on d4 from the side.',
    },
    quiz: {
      before: 'c5', q: 'You are castled. Which pawn push attacks White\'s centre?', mark: ['d4', 'c5'],
      ok: ['...c5, attacking d4', 'Right. White\'s pawn on d4 has to answer, and your knight can come to c6 behind your pawn.'],
      bad: [['e5', '...e5, pushing in the middle', 'dxe5 wins a pawn and attacks your knight.'],
        ['b5', '...b5, pushing on the side', 'White takes it for nothing: Bxb5.']],
    },
    plan: {
      text: 'This is your set-up from the Queen\'s Gambit. White\'s knight on c3 stands in front of his own c-pawn, so he cannot push it at your centre. Next bring your knight from b8 to c6. If White takes on c5, take back with your bishop. If White plays 2.e4, push ...d4: it attacks the knight, and then your e-pawn goes to e5. The typical mistake is to bring that knight to c6 before ...c5: then your own c-pawn cannot move.',
      q: 'White starts with 1.Nc3. What do you do first?', a: ['Put a pawn on d5', 'Push ...h5', 'Bring the queen out'],
    },
  }),
);
SB_DORDER.push('sbd-e3', 'sbd-nc3');
