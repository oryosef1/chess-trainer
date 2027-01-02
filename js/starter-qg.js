// The Queen's Gambit for White, for a player of about 400 to 1200 (docs/specs/2026-12-28-more-openings.md): 1.d4 and 2.c4 with one set-up
// against almost everything (Nc3, Nf3, e3, the bishop to d3 or c4, castle, then e3-e4). The first six lines are short: together they
// answer Black's usual first moves. The longer lines come after them. One tree. Every move, wrong quiz option and line end is
// checked with Stockfish (tools/check.py js/starter-qg.js SQ_PIECES w --sf --depth 18 --ends). A chess word is explained where it comes first in SQ_ORDER.
import { piece as P } from './starter-make.js';

const G_SET = 'Start here: the first moves', G_D5 = 'After 1...d5 2.c4, longer', G_OTH = 'When Black does not play 1...d5, longer';

export const SQ_PIECES = [
  P({
    id: 'sq-trunk', group: G_SET, name: 'The start: 1.d4 d5 2.c4 and your set-up', moves: 'd4 d5 c4 e6 Nc3 Nf6 Nf3 Be7 e3 O-O Bd3', from: 0,
    why: {
      d4: 'Take space in the centre. Your queen already guards this pawn.',
      c4: 'Attack the d5 pawn from the side. A gambit offers a pawn, but this one is safe: if Black takes it, you win it back.',
      Nc3: 'Develop a knight (bring it into the game) and attack d5 once more.',
      Nf3: 'Develop the other knight. It guards d4 and brings you closer to castling.',
      e3: 'Guard c4 and d4, and open the way for your bishop on f1.',
      Bd3: 'Develop the bishop. Now you can castle, and the bishop helps you to push e4 later.',
    },
    quiz: {
      before: 'c4', q: 'Black played 1...d5. Which move attacks that pawn without losing one?', mark: ['d5'],
      ok: ['c4, attacking d5 from the side', 'Right. If Black takes on c4, his pawn leaves the centre and you win it back with e3 and Bxc4.'],
      bad: [['e4', 'e4, attacking d5 with the other pawn', 'Nothing guards the pawn on e4. Black takes it and you are a pawn down.'],
        ['b4', 'b4, taking space on the side', 'It does nothing to d5. After ...e6 the bishop on f8 attacks your pawn on b4, and you must spend time to guard it.']],
    },
    plan: {
      text: 'This is your set-up in most games: pawns on d4, c4 and e3, knights on c3 and f3, a bishop on d3, and then you castle. Next you want to push the pawn from e3 to e4. A push like this, which opens the centre for your pieces, is called a pawn break. When the moves you know end, do three things in this order: castle, guard e4 with Qe2 or Qc2, and push e4. The typical mistake is to push e4 before you have castled.',
      q: 'The moves you know have ended. What is your plan?', a: ['Prepare the pawn break e4', 'Push the pawns that guard your king', 'Trade queens as fast as you can'],
    },
  }),
  P({
    id: 'sq-take', group: G_SET, name: 'Black takes: 1...d5 2.c4 dxc4 3.e3', req: ['sq-trunk'],
    moves: 'd4 d5 c4 dxc4 e3 Nf6 Bxc4 e6 Nf3', from: 4,
    why: {
      e3: 'Open the line of your bishop on f1. It now attacks the pawn on c4.',
      Bxc4: 'Take the pawn back. Your bishop is already on a good square.',
      Nf3: 'Develop the knight and guard d4. Next you castle.',
    },
    quiz: {
      before: 'e3', q: 'Black took your pawn on c4. How do you win it back?', mark: ['c4', 'f1'],
      ok: ['e3, opening the line of the bishop', 'Right. Bxc4 comes next, and your bishop lands on a good square.'],
      bad: [['b3', 'b3, attacking the pawn', '...cxb3, and after you take back on b3 you are still a pawn down.'],
        ['Bf4', 'Bf4, developing the other bishop', 'It does nothing about the pawn on c4. Black plays ...Nf6 and is still a pawn up.']],
    },
    plan: {
      text: 'You have the pawn back, and your bishop is already in the game. Castle, play Nc3 and push e4. If Black checks with ...Bb4+, block with Nc3. If Black plays 3...e5 or 3...Nc6, take on c4 all the same. If Black guards the pawn with 3...Be6, do not take it yet: play Nc3 and Nf3, and then push e4. If Black guards the pawn with 3...b5, play a4 at once: the line about that comes later. The typical mistake is to chase that pawn with the queen or with b3: e3 is enough.',
      q: 'Which move wins the c4 pawn back in the simplest way?', a: ['e3, and then the bishop takes', 'b3, and then the pawn takes', 'a4, and then the rook helps'],
    },
  }),
  P({
    id: 'sq-ind', group: G_SET, name: 'Black plays 1...Nf6 and ...g6: take the whole centre', req: ['sq-trunk'],
    moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3', from: 2,
    why: {
      c4: 'The same second move. Black did not play ...d5, so you may build a big centre.',
      Nc3: 'Develop and prepare e4.',
      e4: 'Black has no pawn on d5, so push e4 at once. You do not need e3 first.',
      Nf3: 'Develop and guard d4. Next come Be2 and castling.',
    },
    quiz: {
      before: 'Nf3', q: 'Your three pawns stand in the centre. What do you do now?', mark: ['c4', 'd4', 'e4'],
      ok: ['Nf3, developing a piece', 'Right. The pawns are strong while your pieces stand behind them.'],
      bad: [['e5', 'e5, attacking the knight', 'Too early. After ...dxe5 dxe5 Black trades queens, and then his knight steps back and his bishop attacks your pawn on e5 too.'],
        ['c5', 'c5, going forward on the side', 'After ...dxc5 dxc5 Black trades queens with check. If your knight takes back you lose e4, and if your king takes back you cannot castle.']],
    },
    plan: {
      text: 'You have three pawns in the centre, on c4, d4 and e4. Play Be2 and castle. If Black attacks d4 with ...e5 and ...Nc6, push d5. After 1...Nf6 2.c4 Black can also play 2...d5: then take with cxd5. After 2...e6 play Nc3, the same as against 1...e6. The typical mistake is to push the centre pawns further before your king is safe.',
      q: 'When may you push e4 without e3 first?', a: ['When Black has not played ...d5', 'When Black has castled', 'Never in this opening'],
    },
  }),
  P({
    id: 'sq-bb4', group: G_SET, name: 'Black plays 1...e6 and pins: 2.c4 Nf6 3.Nc3 Bb4 4.e3', req: ['sq-trunk'],
    moves: 'd4 e6 c4 Nf6 Nc3 Bb4 e3 O-O Bd3', from: 2,
    why: {
      c4: 'The same second move. If Black plays 2...d5, you are back in the first line.',
      Nc3: 'Develop and prepare e4.',
      e3: 'Go on with your set-up. The bishop on b4 pins your knight. A pinned piece cannot move, because something more valuable stands behind it: here it is your king.',
      Bd3: 'Develop the bishop and guard e4. Next come Nf3 and castling.',
    },
    quiz: {
      before: 'e3', q: 'The bishop on b4 pins your knight on c3 to your king. What do you play?', mark: ['b4', 'c3', 'e1'],
      ok: ['e3, going on with your set-up', 'Right. The pin does not hurt you, and your bishop on f1 can come out.'],
      bad: [['e4', 'e4, taking the centre', 'The knight on c3 is pinned, so it does not guard e4: ...Nxe4 wins a pawn.'],
        ['b3', 'b3, guarding c4', 'Now no pawn guards your knight on c3: ...Bxc3+ wins it.']],
    },
    plan: {
      text: 'Play Nf3 and castle: then the knight on c3 is not pinned to your king any more. If Black takes with ...Bxc3+, take back with the b-pawn: that pawn then guards d4. If Black plays ...d5, you have your normal set-up. The typical mistake is to push e4 while the c3 knight is still pinned.',
      q: 'Black takes your knight on c3 with the bishop. How do you take back?', a: ['With the pawn from b2', 'You do not take back', 'With the king'],
    },
  }),
  P({
    id: 'sq-gift', group: G_SET, name: 'Black gives a pawn: 1...e5 2.dxe5 Nc6 3.Nf3', req: ['sq-trunk'],
    moves: 'd4 e5 dxe5 Nc6 Nf3 Qe7 Nc3', from: 2,
    why: {
      dxe5: 'Take the pawn. Nothing guarded it.',
      Nf3: 'Develop and guard the pawn on e5.',
      Nc3: 'Develop. Let Black take the pawn back: you win a lot of time.',
    },
    quiz: {
      before: 'Nf3', q: 'Black\'s knight attacks your pawn on e5. How do you guard it?', mark: ['c6', 'e5'],
      ok: ['Nf3, developing a knight', 'Right. You guard the pawn and bring out a piece in one move.'],
      bad: [['Qd5', 'Qd5, with the queen', 'The queen comes out too early: ...Nge7 attacks her, and Black develops while you move her again.'],
        ['e3', 'e3, a quiet move', 'It does not guard e5: ...Nxe5, and your extra pawn is gone.']],
    },
    plan: {
      text: 'Bring out your pieces and castle. If Black takes with ...Nxe5, push e4: you have more pieces in the game. If Black plays 2...d6 or 2...f6, play Nf3 too and develop. The typical mistake is to guard the pawn on e5 at any price: see the trap card.',
      q: 'Black wins the pawn on e5 back. What did you get?', a: ['More pieces in the game than Black', 'An extra rook', 'A mate in two moves'],
    },
    trap: {
      start: 'd4 e5 dxe5 Nc6 Nf3 Qe7 Bf4 Qb4+ Bd2 Qxb2', moves: 'Bc3 Bb4 Qd2 Bxc3 Qxc3 Qc1#',
      text: 'Your own mistake to avoid: after 4.Bf4 Qb4+ 5.Bd2 Qxb2, never play 6.Bc3. ...Bb4 pins that bishop, and if you go on with Qd2 and Qxc3, ...Qc1 is mate. If you ever get here, 6.Nc3 is the right move.',
    },
  }),
  P({
    id: 'sq-past', group: G_SET, name: 'Black attacks d4: 1...c5 2.d5', req: ['sq-trunk'],
    moves: 'd4 c5 d5 Nf6 c4 g6 Nc3 Bg7 e4', from: 2,
    why: {
      d5: 'Push past the pawn. Your pawn on d5 takes space and stops ...Nc6.',
      c4: 'Guard the pawn on d5.',
      Nc3: 'Develop, guard d5 again and prepare e4.',
      e4: 'Build a wall of pawns on c4, d5 and e4.',
    },
    quiz: {
      before: 'd5', q: 'Black attacks your pawn on d4 with ...c5. What is your best answer?', mark: ['c5', 'd4'],
      ok: ['d5, pushing past', 'Right. You take space, and the knight on b8 loses the square c6.'],
      bad: [['c4', 'c4, as always', '...cxd4 Qxd4 Nc6, and Black attacks your queen and wins time.'],
        ['Be3', 'Be3, guarding d4', '...cxd4 Bxd4 Nc6, and Black attacks your bishop and wins time.']],
    },
    plan: {
      text: 'You have much more space. Play Nf3 and Be2, castle, and later you can push e5. If ...Qa5 pins your knight on c3, play Bd2 first. If Black offers a pawn with 3...b5, take it with cxb5, and after ...a6 play e3. After 2...e5 play Nc3 and e4. After 2...d6 or 2...e6 play c4 and Nc3.',
      q: 'Black hits d4 with ...c5. Which two pawn moves do you play first?', a: ['d5, and then c4', 'c4, and then b3', 'e3, and then h3'],
    },
  }),
  P({
    id: 'sq-1nc6', group: G_SET, name: '1...Nc6: bring out your knight, then push c4', req: ['sq-trunk'],
    moves: 'd4 Nc6 Nf3 d5 c4 e6 Nc3 Nf6 e3 Bb4 Bd3 O-O O-O', from: 1,
    why: {
      Nf3: 'Develop and guard d4, which Black\'s knight attacks.',
      c4: 'Attack the pawn on d5 from the side, as you always do.',
      Nc3: 'Develop and attack d5 once more.',
      e3: 'Guard d4 and open the way for your bishop on f1.',
      Bd3: 'Bring out the bishop. Now you can castle.',
      'O-O': 'Castle. Your king is safe.',
    },
    quiz: {
      before: 'c4', q: 'Black played 2...d5, with a knight on c6. What do you do?', mark: ['d5', 'c2'],
      ok: ['c4, attacking d5', 'Right. Black cannot support d5 with ...c6, because his knight stands there.'],
      bad: [['e4', 'e4, taking the centre at once', 'Black takes with ...dxe4, and that pawn attacks your knight too. You end up a pawn down.'],
        ['b4', 'b4, taking space on the side', 'Nothing guards that pawn, and Black\'s knight takes it: ...Nxb4.']],
    },
    plan: {
      text: 'Your pieces are out and your king is safe. Black\'s knight stands in front of his own c-pawn, so he cannot push ...c5 while it stays there. Next play a3, so that the bishop on b4 has to choose. If it takes your knight, take back with the b-pawn. If Black takes on c4, take back with your bishop. If Black plays 2...Nf6, 2...e6 or 2...d6, play 3.c4 too. If he pushes 2...e5, take it with dxe5. If he takes at once with 3...dxc4, play 4.e3: you are in the line with Qb3. The typical mistake is to push e4 before it is safe.',
      q: 'Black\'s knight stands on c6. Which of his pawns cannot move while it stays there?', a: ['His c-pawn', 'His e-pawn', 'His h-pawn'],
    },
  }),
  P({
    id: 'sq-b5', group: G_D5, name: 'Black guards the pawn: 3.e3 b5 4.a4 c6 (win a rook or a knight)', req: ['sq-take'],
    moves: 'd4 d5 c4 dxc4 e3 b5 a4 c6 axb5 cxb5 Qf3 Nc6 Qxc6+ Bd7 Qa6', from: 6,
    why: {
      a4: 'Attack the pawn on b5, which holds the pawn on c4. Black cannot keep both safely.',
      axb5: 'Open the long diagonal from f3 to a8.',
      Qf3: 'Attack the rook on a8. No pawn on c6 or b7 is in the way.',
      'Qxc6+': 'Take the knight that stepped in front of the rook. It is check too.',
      Qa6: 'Move the queen away from the bishop on d7. You are a knight up for one pawn.',
    },
    quiz: {
      before: 'Qf3', q: 'The c-pawn left c6. What is loose on the long diagonal?', mark: ['a8', 'f3'],
      ok: ['Qf3, attacking the rook on a8', 'Right. Black cannot save everything: he loses the rook or a piece.'],
      bad: [['b3', 'b3, attacking c4 again', 'It is not bad for you, but the rook on a8 was hanging. ...e6 comes, and Black\'s bishop can go to b7.'],
        ['Rxa7', 'Rxa7, taking a pawn', '...Rxa7, and you gave a rook for a pawn.']],
    },
    plan: {
      text: 'You have an extra knight. Now develop as always: Nf3, Be2 and castle. Trade pieces when you can. If Black plays 4...bxa4, take back with Qxa4+. If Black answers Qf3 with ...Qc7, simply take the rook on a8. The typical mistake is to take on b5 and then play quietly: look at the diagonal to a8 first.',
      q: 'You have an extra knight. What now?', a: ['Develop, castle and trade pieces', 'Attack with the queen alone', 'Give the knight back for two pawns'],
    },
    trap: {
      start: 'd4 d5 c4 dxc4 e3 b5 a4', moves: 'a6 axb5 axb5 Rxa8',
      text: 'Black often guards b5 with 4...a6. Then axb5 axb5 opens the a-file, and Rxa8 wins a rook. If Black does not take back on b5, take on a6 too.',
    },
  }),
  P({
    id: 'sq-b5bd7', group: G_D5, name: 'Black guards with a bishop: 4.a4 Bd7 5.axb5 Bxb5 6.Nc3', req: ['sq-b5'],
    moves: 'd4 d5 c4 dxc4 e3 b5 a4 Bd7 axb5 Bxb5 Nc3 c6 b3 cxb3 Nxb5 cxb5 Bxb5+ Nd7 Qxb3', from: 8,
    why: {
      axb5: 'Take. Black has to take back with the bishop.',
      Nc3: 'Develop and attack the bishop on b5.',
      b3: 'Attack the pawn on c4. If it takes on b3, the line of your bishop on f1 is open.',
      Nxb5: 'Take the bishop. Black takes your knight back.',
      'Bxb5+': 'Take back with check. Your bishop comes out at full speed.',
      Qxb3: 'Take the pawn back. Material is equal, but your pieces are in the game and Black\'s king is stuck in the middle.',
    },
    quiz: {
      before: 'b3', q: 'Black holds c4 with the bishop on b5, and the bishop with the pawn on c6. How do you break this up?', mark: ['b5', 'c4', 'c6'],
      ok: ['b3, hitting the pawn on c4', 'Right. If it takes, your bishop on f1 joins the attack on b5. If it does not, you take on c4.'],
      bad: [['Bxc4', 'Bxc4, taking the pawn now', 'The bishop on b5 guards c4: ...Bxc4 and you have lost a bishop for a pawn.'],
        ['Qf3', 'Qf3, hoping to win the rook on a8 again', 'This time the pawn on c6 blocks the way to a8. Black plays ...Nd7 and keeps his extra pawn.']],
    },
    plan: {
      text: 'Your bishop on b5 pins the knight on d7: it cannot move, because the king stands behind it. Your rook on a1 also attacks the pawn on a7. If Black attacks the bishop with ...a6, take on d7 with check. Next play Nf3 and castle. If Black guards the pawn with 4...Ba6, answer in the same way: axb5 and Nc3. The typical mistake is to take on c4 while the bishop on b5 still guards it.',
      q: 'What do you do next?', a: ['Play Nf3 and castle', 'Give the bishop for the knight and rest', 'Move the queen again to look for a check'],
    },
    trap: {
      start: 'd4 d5 c4 dxc4 e3 b5 a4 Bd7 axb5 Bxb5 Nc3', moves: 'a6 Nxb5 axb5 Rxa8',
      text: 'If Black guards the bishop with 6...a6, take it: Nxb5. If the pawn on a6 takes back, the a-file is open and Rxa8 wins a rook too.',
    },
  }),
  P({
    id: 'sq-dxc', group: G_D5, name: 'Black takes, longer: castle and push e4', req: ['sq-take'],
    moves: 'd4 d5 c4 dxc4 e3 Nf6 Bxc4 e6 Nf3 Nc6 O-O Bd6 Nc3 O-O e4 e5 d5', from: 10,
    why: {
      'O-O': 'Castle. Your king is safe, so you can open the centre soon.',
      Nc3: 'Develop the other knight. It guards e4, the square your pawn wants.',
      e4: 'The pawn break. Your next push is e5, a fork: one pawn attacks the bishop on d6 and the knight on f6 together.',
      d5: 'Take space and attack the knight on c6. It has to move.',
    },
    quiz: {
      before: 'e4', q: 'You have castled and your knight stands on c3. What is your next step?', mark: ['e4', 'd6', 'f6'],
      ok: ['e4, the pawn break', 'Right. You take the centre, and the next push e5 would attack two pieces.'],
      bad: [['Ne5', 'Ne5, jumping forward', '...Nxe5 dxe5 Bxe5, and you have lost a pawn.'],
        ['Bxe6', 'Bxe6, taking a pawn', '...fxe6, or ...Bxe6, and you gave a bishop for one pawn.']],
    },
    plan: {
      text: 'You have more space: pawns on d5 and e4 against one pawn on e5. If the knight goes to a5, it attacks your bishop on c4: first move the bishop to d3. Otherwise play h3 to stop ...Bg4, and then Re1 and Be3. If Black does not play ...e5, push your own pawn from e4 to e5. The typical mistake is to jump to e5 with the knight too early: it only loses a pawn.',
      q: 'The knight goes from c6 to e7. What now?', a: ['Play h3, then Re1 and Be3', 'Give the bishop on c4 for the pawn on f7', 'Push the pawns that guard your king'],
    },
  }),
  P({
    id: 'sq-nc6', group: G_D5, name: 'Black develops: 2...Nc6 3.Nf3 dxc4 4.e3 Bg4 and Qb3', req: ['sq-take'],
    moves: 'd4 d5 c4 Nc6 Nf3 dxc4 e3 Bg4 Bxc4 Nf6 Qb3 e6 Qxb7 Na5 Bb5+ c6 Bxc6+ Nxc6 Qxc6+ Nd7 Nbd2', from: 4,
    why: {
      Nf3: 'Develop and guard d4. Black\'s knight on c6 attacks that pawn.',
      e3: 'The same answer as always: open the bishop\'s line and win the pawn back.',
      Bxc4: 'Take the pawn. The bishop also looks at f7.',
      Qb3: 'Attack two weak pawns at once: b7, which Black\'s bishop has left, and f7.',
      Qxb7: 'Take the pawn. Your queen also attacks the knight on c6.',
      'Bb5+': 'Check first. The queen on b7 was attacked, but Black has no time to take it.',
      'Bxc6+': 'Take with check again, so your queen stays safe. Black takes back with the knight.',
      'Qxc6+': 'Take the knight. You gave a bishop for a knight and two pawns.',
      Nbd2: 'Develop. This knight guards the one on f3, so your pawns stay healthy.',
    },
    quiz: {
      before: 'Qb3', q: 'Black\'s bishop left c8 for g4. Which pawns are weak now?', mark: ['b7', 'f7'],
      ok: ['Qb3, attacking b7 and f7', 'Right. One move, two targets. Black cannot guard both well.'],
      bad: [['Ne5', 'Ne5, attacking the bishop on g4', 'Your knight was pinned: it stood in front of your queen. Here ...Nxe5 is enough: if you take back, ...Bxd1 wins your queen.'],
        ['Bxf7+', 'Bxf7+, checking the king', '...Kxf7, and you gave a bishop for one pawn. The attack ends there.']],
    },
    plan: {
      text: 'You are two pawns up. If Black attacks your queen, first move her back to a4. Then castle and bring out your bishop from c1. When Black\'s bishop leaves c8 early, look at b7: it has no guard. If Black plays 5...Bxf3, take back with the queen: she attacks f7 together with your bishop. If Black starts with 1...Nc6, play 2.Nf3, and after 2...d5 3.c4 you are in this line.',
      q: 'You are two pawns up. What is your next step?', a: ['Castle, then bring out the bishop from c1', 'Push the pawns that guard your king', 'Give the queen for the knight on d7'],
    },
    trap: {
      start: 'd4 d5 c4 Nc6 Nf3 dxc4 e3 Bg4 Bxc4 Nf6 Qb3', moves: 'Bxf3 Bxf7+ Kd7 Qe6#',
      text: 'If Black grabs the knight with 6...Bxf3, do not take back. Bxf7+ is check, the king has only d7, and Qe6 is mate.',
    },
  }),
  P({
    id: 'sq-nf6', group: G_D5, name: 'Black guards with the knight: 2...Nf6 3.cxd5 Nxd5 4.Nf3', req: ['sq-trunk'],
    moves: 'd4 d5 c4 Nf6 cxd5 Nxd5 Nf3 Nc6 e4 Nf6 Nc3 Bg4 d5 Ne5 Nxe5 Bxd1 Bb5+ c6 dxc6 a6 c7+ axb5 cxd8=Q+', from: 4,
    why: {
      cxd5: 'Take. Black has no pawn to take back with, so you get the centre.',
      Nf3: 'Guard d4 first. Black\'s next move could be ...e5.',
      e4: 'Push the knight away and take the centre with two pawns.',
      Nc3: 'Develop and guard e4.',
      d5: 'Attack the knight on c6. It has no good square.',
      Nxe5: 'Take the knight, even though your queen on d1 is attacked. A check comes next.',
      'Bb5+': 'Check. Black has to block it, and you will win your queen back.',
      dxc6: 'Take the pawn. Now you can push it to c7, with check from the bishop behind it.',
      'c7+': 'The pawn attacks the queen on d8, and your bishop on b5 gives check. Black cannot answer both.',
      'cxd8=Q+': 'Take the queen. After Black takes back, your knight takes the bishop on d1.',
    },
    quiz: {
      before: 'd5', q: 'Black pinned your knight on f3 and attacks d4. What do you do?', mark: ['c6', 'd4', 'g4'],
      ok: ['d5, attacking the knight on c6', 'Right. The pawn leaves the attack and hits the knight at the same time.'],
      bad: [['h3', 'h3, chasing the bishop', '...Bxf3 removes the guard of d4, and then Black takes your pawn on d4.'],
        ['Be2', 'Be2, breaking the pin', '...Bxf3 Bxf3 Qxd4, and you have lost the centre pawn.']],
    },
    plan: {
      text: 'You gave the queen for a moment and won it back. When Black takes on d8, take the bishop on d1 with your knight: you are a knight ahead. If Black plays 7...Bxf3, take back with the pawn: your d5 pawn still attacks the knight. The same position comes from 1...Nf6 2.c4 d5. The typical mistake is to forget the d4 pawn when Black attacks it twice.',
      q: 'Black takes back on d8. What do you do then?', a: ['Take the bishop on d1 with the knight', 'Move the knight away from e5', 'Push the pawn on a2'],
    },
  }),
  P({
    id: 'sq-qgd', group: G_D5, name: 'Black defends: 2...e6, and he strikes with ...c5', req: ['sq-trunk'],
    moves: 'd4 d5 c4 e6 Nc3 Nf6 Nf3 Be7 e3 O-O Bd3 c5 O-O cxd4 exd4 dxc4 Bxc4 Nc6 Re1 a6 a3', from: 12,
    why: {
      'O-O': 'Castle first. Your pawn on d4 is guarded well enough.',
      exd4: 'Take back with the pawn. The way is open for your bishop on c1.',
      Bxc4: 'Take the pawn back. The bishop looks at e6.',
      Re1: 'Put the rook on the e-file, where you have no pawn in its way. It guards e4 and e5.',
      a3: 'Stop ...Nb4, and make a safe place on a2 for your bishop if ...b5 comes.',
    },
    quiz: {
      before: 'O-O', q: 'Black attacks your centre with ...c5. What comes first?', mark: ['c5', 'd4', 'e1'],
      ok: ['O-O, castling', 'Right. Nothing is in danger, so make your king safe before the centre opens.'],
      bad: [['e4', 'e4, the pawn break at once', 'Too early: after ...dxe4 and ...cxd4 the centre opens, and your king still stands in the middle.'],
        ['b4', 'b4, attacking c5', '...cxb4 takes the pawn and attacks your knight on c3.']],
    },
    plan: {
      text: 'Your pawn on d4 is an isolated pawn: you have no pawns on the c-file and the e-file to guard it. That is fine now, because your pieces are active. If ...Na5 attacks your bishop, first move it back to a2. Otherwise bring the bishop from c1 to g5 or f4, and look for the push d5 or the jump Ne5. If Black does not play ...c5, use the plan from the start: castle, then e4. The typical mistake is to trade many pieces: with few pieces left, the pawn on d4 is only weak.',
      q: 'What is an isolated pawn?', a: ['A pawn with no friendly pawn on the files beside it', 'A pawn that has not moved yet', 'A pawn that is pinned'],
    },
  }),
  P({
    id: 'sq-slav', group: G_D5, name: 'Black guards with ...c6: 3.Nc3 Nf6 4.e3 Bf5', req: ['sq-trunk'],
    moves: 'd4 d5 c4 c6 Nc3 Nf6 e3 Bf5 Nf3 e6 Bd3 Bxd3 Qxd3 Bd6 O-O O-O e4 dxe4 Nxe4', from: 4,
    why: {
      Nc3: 'The same set-up. Attack d5 once more.',
      e3: 'Guard c4 and open the way for your bishop.',
      Nf3: 'Develop the other knight and get ready to castle.',
      Bd3: 'Offer a trade. Black\'s bishop on f5 is his most active piece.',
      Qxd3: 'Take back. The queen on d3 helps you to push e4.',
      'O-O': 'Castle before you open the centre.',
      e4: 'The pawn break. The knight and the queen guard this square.',
      Nxe4: 'Take back with the knight. It attacks the bishop on d6.',
    },
    quiz: {
      before: 'e4', q: 'You have castled, and your queen and knight both guard e4. What now?', mark: ['e4', 'd3', 'c3'],
      ok: ['e4, the pawn break', 'Right. You prepared it: castle first, guard e4, then push.'],
      bad: [['Ng5', 'Ng5, going for h7', '...Bxh2+ is a trick: after Kxh2 Ng4+ and ...Qxg5 Black has won a pawn, and your king is open.'],
        ['b4', 'b4, taking space', 'The bishop on d6 takes it: ...Bxb4, and you are a pawn down.']],
    },
    plan: {
      text: 'You have a pawn on d4, a knight on e4 and more space. If Black trades knights, take back with the queen. Then bring out the bishop from c1, and bring your rooks to d1 and e1. If Black plays 4...e6 or 4...Bg4, use the same set-up. The typical mistake is to jump out with a knight before the centre is ready.',
      q: 'The centre is open now. What is left to do?', a: ['Bring out the bishop from c1 and the rooks', 'Push the pawns that guard your king', 'Move the queen to the edge of the board'],
    },
    trap: {
      start: 'd4 d5 c4 c6 Nc3 Bf5', moves: 'cxd5 cxd5 Qb3 Qb6 Nxd5 Qxb3 axb3',
      text: 'If Black brings the bishop out one move too early, with 3...Bf5, take on d5 and play Qb3: it attacks b7 and d5. If Black answers ...Nc6, do not take b7 yet, because ...Nxd4 comes: play Nf3 first. After ...Qb6 Nxd5 you win a pawn, and Nc7+ is coming, a fork of the king and the rook.',
    },
  }),
  P({
    id: 'sq-kid', group: G_OTH, name: 'Black plays ...g6, longer: close the centre with d5', req: ['sq-ind'],
    moves: 'd4 g6 c4 Bg7 Nc3 d6 e4 Nf6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7 b4 Nd7 Be3', from: 2,
    why: {
      c4: 'Take space. Against 1...g6 you play the same moves as against 1...Nf6.',
      Nc3: 'Develop and prepare e4.',
      e4: 'Black has no pawn on d5, so push e4 at once.',
      Nf3: 'Develop and guard d4.',
      Be2: 'Develop and get ready to castle.',
      'O-O': 'Castle. Your king is safe.',
      d5: 'Attack the knight on c6 and close the centre. You keep more space.',
      b4: 'Take space on the queenside (the side where the queen starts). You are stronger there. The next step is c5.',
      Be3: 'Develop the last bishop. It helps you to push c5.',
    },
    quiz: {
      before: 'd5', q: 'Black attacks d4 with a pawn and a knight. What do you do?', mark: ['d4', 'c6', 'e5'],
      ok: ['d5, attacking the knight', 'Right. You leave the attack and win time, because the knight has to move.'],
      bad: [['h3', 'h3, a quiet move', '...exd4 Nxd4 Nxe4 wins a pawn: if you take that knight, ...Nxd4 takes yours.'],
        ['Nxe5', 'Nxe5, taking the pawn', '...dxe5 takes your knight, and two pawns are not enough for it.']],
    },
    plan: {
      text: 'You have pawns on c4, d5 and e4, and more space. Play on the queenside: push c5, and take on d6 to open the c-file for your rook. Black plays on the other side with ...f5. The typical mistake is to attack in front of your own king: your play is on the other side.',
      q: 'Where do you play in this position?', a: ['On the queenside, with the push c5', 'In front of your own king', 'Nowhere, you wait'],
    },
  }),
  P({
    id: 'sq-e6', group: G_OTH, name: 'Black pins, longer: castle and ask with a3', req: ['sq-bb4'],
    moves: 'd4 e6 c4 Nf6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O Nc6 a3 Bxc3 bxc3 dxc4 Bxc4', from: 10,
    why: {
      Nf3: 'Develop the last knight.',
      'O-O': 'Castle. After this the knight on c3 is not pinned to your king any more.',
      a3: 'Ask the bishop on b4 to decide: take the knight or go back.',
      bxc3: 'Take back towards the centre. This pawn guards d4.',
      Bxc4: 'Win the pawn back. You have both bishops, and Black has only one.',
    },
    quiz: {
      before: 'a3', q: 'You have castled. What do you do about the bishop on b4?', mark: ['b4', 'c3'],
      ok: ['a3, asking it to decide', 'Right. If it takes your knight, you get a strong pawn on c3 and you have both bishops.'],
      bad: [['Qb3', 'Qb3, attacking the bishop', '...dxc4 Bxc4 Na5, and the knight attacks your queen and your bishop together.'],
        ['b3', 'b3, guarding c4', 'Now no pawn guards your knight on c3: ...Bxc3 wins it.']],
    },
    plan: {
      text: 'You have both bishops, and your pawns on c3, d4 and e3 hold the centre. Play Qc2, move the bishop back to d3 when it is attacked, and prepare e4. The same position comes from 1...d5 2.c4 e6 when Black plays 4...Bb4. The typical mistake is to trade one of your bishops for a knight without a reason.',
      q: 'What are you preparing here?', a: ['The pawn break e4', 'The push g4, in front of your king', 'A trade of both your bishops'],
    },
  }),
  P({
    id: 'sq-c5', group: G_OTH, name: 'Black plays 1...c5, longer: castle and use your space', req: ['sq-past'],
    moves: 'd4 c5 d5 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e6 O-O exd5 cxd5', from: 10,
    why: {
      Nf3: 'Develop and get ready to castle.',
      Be2: 'Develop the bishop. Now you can castle.',
      'O-O': 'Castle. Your king is safe and you have more space.',
      cxd5: 'Take back with the c-pawn. Now you have more pawns in the centre than Black.',
    },
    quiz: {
      before: 'Nf3', q: 'Your pawns stand on c4, d5 and e4. What do you do now?', mark: ['c4', 'd5', 'e4'],
      ok: ['Nf3, developing', 'Right. Bring out your pieces first. The push e5 comes later.'],
      bad: [['e5', 'e5, attacking the knight', 'Too early: ...dxe5 takes the pawn, and you have nothing for it.'],
        ['b4', 'b4, attacking c5', '...cxb4 takes the pawn and attacks your knight on c3.']],
    },
    plan: {
      text: 'You have pawns on d5 and e4 and more space, so Black\'s pieces have little room. Play Nd2 and then Nc4: from there the knight attacks d6. If Black prepares ...b5 with ...a6, play a4. Later you can push e5. When you have more space, do not hurry to trade pieces. The typical mistake is to push e5 before you have castled.',
      q: 'Where does your knight on f3 want to go?', a: ['Through d2 to c4', 'To g5, then home', 'To h4 to trade a bishop'],
    },
  }),
  P({
    id: 'sq-englund', group: G_OTH, name: 'Black takes the gift back: 4...Nxe5 5.e4', req: ['sq-gift'],
    moves: 'd4 e5 dxe5 Nc6 Nf3 Qe7 Nc3 Nxe5 e4 Nxf3+ Qxf3 d6 Bf4 Nf6 h3 Bd7 O-O-O', from: 8,
    why: {
      e4: 'Take the centre and open the line of your bishop on f1.',
      Qxf3: 'Take back with the queen. Your pawns stay healthy.',
      Bf4: 'Develop the bishop. It looks at the pawn on d6.',
      h3: 'Stop ...Bg4. That move would attack your queen.',
      'O-O-O': 'Castle on the queenside. The rook comes to the d-file in one move.',
    },
    quiz: {
      before: 'h3', q: 'You want to castle queenside. What do you have to stop first?', mark: ['g4', 'f3', 'd1'],
      ok: ['h3, stopping ...Bg4', 'Right. One quiet move, and then you castle safely.'],
      bad: [['O-O-O', 'O-O-O, castling at once', '...Bg4 attacks your queen, and behind it stands the rook on d1. You lose the rook for the bishop.'],
        ['Nd5', 'Nd5, attacking the queen', '...Nxd5, and your pawn on e4 cannot take back: the queen on e7 pins it to your king.']],
    },
    plan: {
      text: 'You are far ahead: your queen, a knight, a bishop and a rook are in the game, and Black\'s queen on e7 blocks his own bishop. Next play Be2 and bring the rook from h1 to e1. Do not hurry with Nd5: your knight guards e4. Against 2...d6 or 2...f6 also play Nf3 and develop. The typical mistake is to hold on to e5 at any price: here you gave the pawn back and won time.',
      q: 'You gave the pawn back. What did you get for it?', a: ['More pieces in the game than Black', 'An extra rook', 'A mate in two moves'],
    },
  }),
  P({
    id: 'sq-albin', group: G_D5, name: 'Black hits back: 2...e5 3.dxe5 d4 4.Nf3', req: ['sq-trunk'],
    moves: 'd4 d5 c4 e5 dxe5 d4 Nf3 Nc6 g3 Bg4 Bg2 Qd7 O-O O-O-O Nbd2', from: 4,
    why: {
      dxe5: 'Take the pawn. Black does not win it back easily.',
      Nf3: 'Attack the pawn on d4 and guard e5. Do not play e3 here: see the trap card.',
      g3: 'The pawn on d4 makes e3 bad, so this bishop goes to g2 instead.',
      Bg2: 'Put the bishop on the long diagonal. When your knight leaves f3, the bishop looks towards b7, on the side where Black wants to castle.',
      'O-O': 'Castle. Your king is safe and Black\'s attack is slow.',
      Nbd2: 'Develop. From here the knight can go to b3 and attack d4.',
    },
    quiz: {
      before: 'Nf3', q: 'Black\'s pawn went to d4. How do you go on?', mark: ['d4', 'e5'],
      ok: ['Nf3, attacking d4 and guarding e5', 'Right. You develop, and Black is still a pawn down.'],
      bad: [['e3', 'e3, attacking the pawn on d4', 'The trap: ...Bb4+ Bd2 dxe3, and taking the bishop loses. See the trap card.'],
        ['b4', 'b4, taking space', '...Bxb4+ takes the pawn with check.']],
    },
    plan: {
      text: 'You are a pawn up. Black castled on the queenside, and your bishop on g2 points there once the knight on f3 moves. Attack that king: play Qa4, then push b4. If Black pushes ...d3, first take it with exd3. The typical mistake is to play e3 too early, because the pawn on d4 is stronger than it looks.',
      q: 'Why does your bishop go to g2 in this line?', a: ['The pawn on d4 makes e3 dangerous', 'It guards the pawn on c4', 'It attacks the pawn on d4'],
    },
    trap: {
      start: 'd4 d5 c4 e5 dxe5 d4 e3 Bb4+ Bd2 dxe3', moves: 'Bxb4 exf2+ Ke2 fxg1=N+ Rxg1 Bg4+',
      text: 'Your own mistake to avoid: 4.e3? Bb4+ 5.Bd2 dxe3. If you take the bishop, ...exf2+ comes, and after Ke2 the pawn takes on g1 and becomes a knight with check. Then ...Bg4+ wins your queen. If it happens to you, take on e3 with the f-pawn.',
    },
  }),
  P({
    id: 'sq-d6-be3', group: G_OTH, name: 'Black plays 1...d6 2.c4 e5 3.d5', req: ['sq-trunk'],
    moves: 'd4 d6 c4 e5 d5 Nf6 Nc3 Be7 e4 O-O Nf3 Nbd7 Be2 Nc5 Qc2 a5 Be3 Na6 h3', from: 2,
    why: {
      c4: 'Take space, as always.',
      d5: 'Push past the pawn. The centre is closed and you have more space.',
      Nc3: 'Develop and prepare e4.',
      e4: 'Take the whole centre. Your pawns stand on c4, d5 and e4.',
      Nf3: 'Develop and attack the pawn on e5.',
      Be2: 'Develop and get ready to castle.',
      Qc2: 'Guard the pawn on e4: the knight on c5 and the knight on f6 both attack it.',
      Be3: 'Develop, and attack the knight on c5.',
      h3: 'Keep Black\'s knight and bishop off g4.',
    },
    quiz: {
      before: 'd5', q: 'Black plays ...e5 and attacks your pawn on d4. What do you do?', mark: ['d4', 'e5'],
      ok: ['d5, closing the centre', 'Right. You keep your space, and Black\'s pieces have less room.'],
      bad: [['c5', 'c5, attacking d6', '...exd4 Qxd4 dxc5, and Black has won a pawn.'],
        ['f4', 'f4, attacking e5', 'It weakens your own king. After ...exd4 Qxd4 Nc6 Black attacks your queen and wins time.']],
    },
    plan: {
      text: 'You have pawns on c4, d5 and e4, and Black\'s knight has gone back to a6. Next play a3, so that it cannot come to b4. Your play is on the queenside: later b4 and c5. But if Black\'s knight jumps to b4 first, move the queen to b1, and then a3 sends the knight back. The typical mistake is to forget the e4 pawn: if a knight comes back to c5, count the guards of e4.',
      q: 'Which pawn must you watch in this position?', a: ['The pawn on e4', 'The pawn on a2', 'The pawn on h2'],
    },
  }),
  P({
    id: 'sq-dutch', group: G_OTH, name: 'Black plays 1...f5 2.c4 Nf6 3.Nc3 e6', req: ['sq-trunk'],
    moves: 'd4 f5 c4 Nf6 Nc3 e6 Nf3 Be7 e3 O-O Bd3 d6 O-O Nc6 e4 fxe4 Nxe4', from: 2,
    why: {
      c4: 'Take space. Your set-up works here too.',
      Nc3: 'Develop. The knight fights for e4.',
      Nf3: 'Develop and guard d4.',
      e3: 'Guard d4 and open the way for your bishop.',
      Bd3: 'Aim at e4 and at the pawn on f5.',
      'O-O': 'Castle before you open the centre.',
      e4: 'The pawn break. The knight and the bishop guard e4.',
      Nxe4: 'Take back. Your pieces have open lines, and the pawn on e6 is weak.',
    },
    quiz: {
      before: 'e4', q: 'You have castled, and your knight and bishop guard e4. What now?', mark: ['e4', 'f5'],
      ok: ['e4, the pawn break', 'Right. The centre opens when your king is already safe.'],
      bad: [['g4', 'g4, attacking f5', '...fxg4 takes the pawn and attacks your knight, and your own king is open.'],
        ['c5', 'c5, attacking d6', '...dxc5 dxc5 Bxc5, and you are a pawn down.']],
    },
    plan: {
      text: 'You have pawns on c4 and d4 and a knight on e4. No black pawn can guard the pawn on e6, so bring a rook to e1 and attack it. If Black plays ...d5 as well as ...f5, you cannot push e4 easily: then jump to e5 with your knight. The typical mistake is to push g4 and open your own king.',
      q: 'Which pawn of Black\'s is your target now?', a: ['The pawn on e6', 'The pawn on a7', 'The pawn on g7'],
    },
  }),
];

export const SQ_ORDER = SQ_PIECES.map(p => p.id);
