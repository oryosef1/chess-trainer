// The King's Indian set-up for Black against 1.d4, 1.c4 and 1.Nf3, for a player of about 400 to 1200 (docs/specs/2026-12-28-more-openings.md):
// ...Nf6, ...g6, ...Bg7, castle, ...d6, and then ...c5 or ...e5. The first six lines are short: together they answer White's usual second moves.
// The longer lines come after them. One tree. Every move, wrong quiz option and line end is checked with Stockfish (tools/check.py js/starter-kid.js
// SK_PIECES b --sf --depth 18 --ends; the limit for a line end is -0.8, the spec says why). A chess word is explained where it comes first in SK_ORDER.
import { piece as P } from './starter-make.js';

const G_SET = 'Start here: the first moves', G_E4 = 'White has pawns on d4 and e4', G_E3 = 'White plays quietly with e3 or c3', G_C4 = 'White plays c4 too', G_OTH = 'White does not play 1.d4';

export const SK_PIECES = [
  P({
    id: 'sk-trunk', group: G_SET, name: 'The start: 1...Nf6 and your set-up', moves: 'd4 Nf6 Nf3 g6 e3 Bg7 Be2 O-O O-O d6', from: 0,
    why: {
      Nf6: 'Develop a knight (bring it into the game) and stop White from pushing e4 for free.',
      g6: 'Make room for your bishop on g7. A bishop on g7, behind a pawn on g6, is called a fianchetto.',
      Bg7: 'Put the bishop on the long diagonal, from h8 to a1. It looks at the centre and will guard your king.',
      'O-O': 'Castle. Your king is safe behind the bishop.',
      d6: 'Guard e5, so that White cannot easily chase your knight with a pawn. It also opens the way for your bishop on c8.',
    },
    quiz: {
      before: 'g6', q: 'You want your bishop on g7. Which move starts your set-up?', mark: ['f8', 'g7'],
      ok: ['...g6, making room for the bishop', 'Right. Next come ...Bg7 and castling, almost whatever White does.'],
      bad: [['g5', '...g5, making room and taking space', 'Too far: White\'s bishop or knight takes the pawn on g5 for nothing.'],
        ['Ng4', '...Ng4, going forward with the knight', 'White plays h3 and your knight has to go home. You lost time, and White gets the centre.']],
    },
    plan: {
      text: 'This is your set-up in almost every game: a knight on f6, pawns on g6 and d6, a bishop on g7, and a castled king. Then you hit White\'s centre with a pawn break, a pawn push that opens the centre for your pieces. Look at White\'s e-pawn to choose it. If it stands on e3, play ...c5. If it stands on e4, you usually play ...e5. One rule about the order: when White gets a pawn to e4, play ...d6 at once. When the moves you know end, castle, play your pawn break, and bring out the pieces that are still at home. The typical mistake is to build the set-up and then wait.',
      q: 'White has a pawn on d4 and a pawn on e3. Which pawn break do you play?', a: ['...c5', '...h5', '...g5'],
    },
  }),
  P({
    id: 'sk-bf4', group: G_SET, name: 'The London: 2.Bf4', req: ['sk-trunk'],
    moves: 'd4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Bd3 d6 O-O c5', from: 2,
    why: {
      g6: 'The same set-up. White\'s bishop on f4 does not change anything.',
      Bg7: 'Put the bishop on the long diagonal.',
      'O-O': 'Castle. Your king is safe.',
      d6: 'Guard e5. Later your own pawn wants to go there and attack the bishop on f4.',
      c5: 'White\'s pawn stands on e3, so this is your pawn break. It attacks the pawn on d4.',
    },
    quiz: {
      before: 'd6', q: 'You are castled. White\'s bishop on f4 looks at e5. What comes next?', mark: ['e5', 'f4'],
      ok: ['...d6, guarding e5', 'Right. First ...d6, and the pawn breaks come after it.'],
      bad: [['e5', '...e5, attacking the bishop at once', 'Too early: nothing guards that pawn. White takes it and attacks your knight.'],
        ['g5', '...g5, attacking the bishop with a pawn', 'White\'s bishop simply takes the pawn, and the pawns in front of your king are open.']],
    },
    plan: {
      text: 'Your set-up is ready and you attack d4. Next play ...Nc6, trade pawns on d4, and then push ...e5: that push attacks the bishop on f4. If White plays Nc3 and e4 with a bishop on f4, play ...d6 at once and castle. If White takes with dxc5, take back with ...dxc5. The typical mistake is to leave out ...c5 and ...e5 and to have no plan.',
      q: 'What is your plan against the bishop on f4?', a: ['...c5 and ...Nc6, and then ...e5', '...h5 and ...h4 before castling', '...a5 and ...a4'],
    },
  }),
  P({
    id: 'sk-e3', group: G_SET, name: 'The quiet move 2.e3', req: ['sk-trunk'],
    moves: 'd4 Nf6 e3 g6 Bd3 Bg7 Nf3 O-O O-O d6 Nbd2 c5', from: 2,
    why: {
      g6: 'The same set-up against every quiet move.',
      Bg7: 'Put the bishop on the long diagonal.',
      'O-O': 'Castle. Your king is safe.',
      d6: 'Guard e5 and open the way for the bishop on c8.',
      c5: 'White\'s pawn stands on e3, so play this pawn break.',
    },
    quiz: {
      before: 'd6', q: 'You are castled. How do you go on?', mark: ['d7', 'e5'],
      ok: ['...d6, guarding e5', 'Right. Now White\'s pieces cannot use e5, and your bishop on c8 has a way out.'],
      bad: [['e5', '...e5, hitting the centre at once', 'Too early: the knight on f3 takes the pawn. First you need ...d6.'],
        ['b5', '...b5, taking space on the side', 'Nothing guards that pawn: White\'s bishop on d3 takes it.']],
    },
    plan: {
      text: 'You have your set-up and you attack the pawn on d4. Next play ...Nc6, trade pawns on d4, and push ...e5. If White takes with dxc5, take back with ...dxc5. If White plays c4, Nc3 or b3 here, do not change anything: castle, ...d6, ...c5. The typical mistake is to move the knight from f6 again and again before the other pieces are out.',
      q: 'Which three moves come next, in this order?', a: ['...Nc6, ...cxd4 and ...e5', '...Ng4, ...Nh6 and ...Ng4', '...a5, ...a4 and ...a3'],
    },
  }),
  P({
    id: 'sk-e4', group: G_SET, name: '2.e4: White gives a pawn, take it', req: ['sk-trunk'],
    moves: 'd4 Nf6 e4 Nxe4 f3 Nf6 Nc3 d5 Bd3 g6 Nge2 Bg7', from: 2,
    why: {
      Nxe4: 'Take the pawn. Nothing guards it.',
      Nf6: 'Go back. The knight did its work, and you are a pawn up.',
      d5: 'Take the centre. In the other lines this pawn goes to d6. Here it may go two squares, because White has no pawn on e4 any more.',
      g6: 'Go on with your set-up.',
      Bg7: 'Put the bishop on the long diagonal. Next you castle.',
    },
    quiz: {
      before: 'Nf6', q: 'White attacks your knight with f3. What do you do?', mark: ['e4', 'f3'],
      ok: ['...Nf6, going back', 'Right. You keep the pawn, and your knight stands on its best square.'],
      bad: [['d5', '...d5, guarding the knight', 'A pawn attacks the knight, so a guard does not help: White takes with fxe4, and you get only two pawns for your knight.'],
        ['Ng3', '...Ng3, attacking the rook', 'The pawn on h2 takes the knight.']],
    },
    plan: {
      text: 'You are a pawn up. Castle, then play ...c5 to attack the pawn on d4, and trade pieces when you can: with fewer pieces your extra pawn counts more. If White answers 2...Nxe4 with 3.Bd3 or 3.Nf3, play ...d5: it guards your knight. The typical mistake is to go back with ...Nd6 or ...Ng5: from f6 the knight does most.',
      q: 'You are a pawn up. What do you do after castling?', a: ['Attack d4 with ...c5 and trade pieces', 'Push ...g5 in front of your king', 'Give the pawn back'],
    },
  }),
  P({
    id: 'sk-nc3', group: G_SET, name: '2.Nc3 and 3.e4: play ...d6 at once', req: ['sk-trunk'],
    moves: 'd4 Nf6 Nc3 g6 e4 d6 Nf3 Bg7 Be2 O-O O-O e5', from: 2,
    why: {
      g6: 'The same set-up. White may take the centre: you attack it later.',
      d6: 'White has a pawn on e4 and wants to push e5. Guard e5 first, before ...Bg7.',
      Bg7: 'Now e5 is guarded, so the bishop can go to its square.',
      'O-O': 'Castle. Your king is safe.',
      e5: 'White has a pawn on e4, so this is your pawn break. It attacks the pawn on d4.',
    },
    quiz: {
      before: 'd6', q: 'White has pawns on d4 and e4 and wants to push e5. What do you play?', mark: ['e4', 'e5', 'f6'],
      ok: ['...d6, guarding e5', 'Right. Now your knight stays on f6, and ...Bg7 comes next.'],
      bad: [['Bg7', '...Bg7, the bishop first', 'White pushes e5 and your knight has to go home to g8. White has the whole centre.'],
        ['e5', '...e5, the push at once', 'Nothing guards that pawn: White takes it with dxe5 and attacks your knight.']],
    },
    plan: {
      text: 'You hit the centre with ...e5. Do not be afraid of dxe5: you take back, and if White then trades queens and takes your e-pawn with the knight, you take his pawn with ...Nxe4 and nothing is lost. If White closes the centre with d5, bring your knight from b8 through d7 to c5. The typical mistake is the wrong order: with a white pawn on e4, ...d6 comes before ...Bg7.',
      q: 'White puts a pawn on e4 on move 3. What is your next move?', a: ['...d6', '...Bg7', '...h6'],
    },
    trap: {
      start: 'd4 Nf6 Nc3 g6 e4', moves: 'Bg7 e5 Ng8',
      text: 'Your own mistake to avoid: 3...Bg7 lets White push e5. If the knight jumps to g4 or h5, White wins it with the queen or with g4. So it has to go home, and White has the whole centre. Play 3...d6 at once.',
    },
  }),
  P({
    id: 'sk-c4', group: G_SET, name: '2.c4: let White build, then castle', req: ['sk-trunk'],
    moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O', from: 2,
    why: {
      g6: 'The same set-up. White takes a lot of space, and you will attack it later.',
      Bg7: 'White has no pawn on e4 yet, so there is time for the bishop.',
      d6: 'Now White has a pawn on e4: guard e5 at once.',
      'O-O': 'Castle. Your king is safe, and your next move is ...e5.',
    },
    quiz: {
      before: 'd6', q: 'White played e4 and wants to push e5. What do you play?', mark: ['e4', 'e5', 'f6'],
      ok: ['...d6, guarding e5', 'Right. Your knight can stay on f6, and you castle next.'],
      bad: [['e5', '...e5, stopping the pawn', 'Nothing guards your pawn yet: White takes it with dxe5 and attacks your knight.'],
        ['d5', '...d5, hitting the centre', 'White takes with cxd5, and you have lost a pawn: two white pawns and a knight guard that square.']],
    },
    plan: {
      text: 'White has pawns on c4, d4 and e4, and you have not lost anything: your set-up is ready. Next push ...e5 and attack the pawn on d4. If White plays Bg5, chase the bishop first: ...h6, and after Bh4 play ...g5 and ...Nh5. If White\'s bishop goes to d3 first, play ...Bg4 before ...e5. If White never plays e4, use ...c5 as in the quiet lines. The typical mistake is to be afraid of the big centre and to wait: you must hit it.',
      q: 'White has the big centre. What is your next push?', a: ['...e5', '...a5', '...g5'],
    },
  }),
  P({
    id: 'sk-1e3', group: G_OTH, name: 'Against 1.e3: you play the same moves', req: ['sk-trunk'],
    moves: 'e3 Nf6 d4 g6 Nf3 Bg7 Bd3 O-O O-O d6', from: 0,
    why: {
      Nf6: 'The same first move.',
      g6: 'The same set-up. White\'s quiet first move changes nothing.',
      Bg7: 'Put the bishop on the long diagonal.',
      'O-O': 'Castle. Your king is safe.',
      d6: 'Guard e5 and open the way for the bishop on c8.',
    },
    quiz: {
      before: 'g6', q: 'White started with 1.e3 and then played d4. What do you play?', mark: ['f8', 'g7'],
      ok: ['...g6, as in your other games', 'Right. White moved quietly, so your set-up stays the same.'],
      bad: [['g5', '...g5, taking space at once', 'The pawn leaves your king\'s side weak, and White can attack it with h4.'],
        ['Ng4', '...Ng4, going forward with the knight', 'White\'s queen simply takes it.']],
    },
    plan: {
      text: 'You have reached the position of the line with 2.e3, by another order. Next play ...Nc6 or ...c5, and fight for the centre. If White plays b3, Nf3 or a queen move on move 2 instead of d4, still play ...g6, ...Bg7, castle and ...d6. The typical mistake is to think that a new first move needs a new plan.',
      q: 'White started with 1.e3. What changes for you?', a: ['Nothing: you build the same set-up', 'You push ...g5 at once', 'You bring your queen out first'],
    },
  }),
  P({
    id: 'sk-nf3nc3', group: G_SET, name: '2.Nf3 and 3.Nc3: play ...d6 first', req: ['sk-trunk'],
    moves: 'd4 Nf6 Nf3 g6 Nc3 d6 e4 Bg7 Be2 O-O', from: 5,
    why: {
      d6: 'White can push e4 next. Guard e5 before your bishop comes out.',
      Bg7: 'Now e5 is guarded, so the bishop can go to its square.',
      'O-O': 'Castle. Your king is safe.',
    },
    quiz: {
      before: 'd6', q: 'White brought the second knight to c3 and wants to play e4. What do you play?', mark: ['c3', 'e4'],
      ok: ['...d6, guarding e5 first', 'Right. When White is ready for e4, this pawn move comes before the bishop.'],
      bad: [['e5', '...e5, taking the centre yourself', 'White takes it with dxe5 and attacks your knight.'],
        ['Ng4', '...Ng4, going forward with the knight', 'Too early: White takes the centre with e4, and your knight does nothing there.']],
    },
    plan: {
      text: 'You have reached the line with 2.Nc3, by another order. Next push ...e5 and attack the pawn on d4. But if White first brings a bishop to g5 or f4, or the queen to d3, push ...c5 instead: ...e5 loses material there. If White plays Bg5 or Bf4 instead of e4, play ...Bg7 and castle. The typical mistake is to leave out ...d6 when a knight on c3 is ready to help e4.',
      q: 'White has a knight on c3 and a pawn on e4. Which pawn break do you play next?', a: ['...e5', '...a5', '...g5'],
    },
  }),
  P({
    id: 'sk-bf4nc3', group: G_SET, name: 'The London with 3.Nc3: play ...d6 first', req: ['sk-bf4'],
    moves: 'd4 Nf6 Bf4 g6 Nc3 d6 e4 Bg7 Nf3 O-O', from: 5,
    why: {
      d6: 'White wants to play e4 and then e5. Guard e5 first.',
      Bg7: 'Now e5 is guarded, so the bishop can go to its square.',
      'O-O': 'Castle. Your king is safe.',
    },
    quiz: {
      before: 'd6', q: 'White\'s knight went to c3, so e4 comes next. What do you play?', mark: ['c3', 'e4'],
      ok: ['...d6, guarding e5 first', 'Right. Your knight can stay on f6 when the pawn comes to e4.'],
      bad: [['e5', '...e5, taking the centre yourself', 'White takes it with dxe5 and attacks your knight.'],
        ['Ng4', '...Ng4, going forward with the knight', 'Too early: White takes the centre with e4, and your knight does nothing there.']],
    },
    plan: {
      text: 'Your set-up is ready. Next push ...c5 and attack the pawn on d4. If White pushes e5 at your knight, jump with it to h5: there it attacks the bishop on f4. If White plays e3 instead of e4, go on with ...Bg7 and castle. The typical mistake is to move the knight back home when White pushes e5.',
      q: 'White pushes e5 and attacks your knight on f6. Where does it go?', a: ['To h5, where it attacks the bishop', 'Back to g8, its first square', 'To e4, where a white knight takes it'],
    },
  }),
  P({
    id: 'sk-c4nf3', group: G_C4, name: '2.c4 and 3.Nf3: the same line by another order', req: ['sk-c4'],
    moves: 'd4 Nf6 c4 g6 Nf3 Bg7 Nc3 d6 e4 O-O', from: 5,
    why: {
      Bg7: 'White cannot get a pawn to e5 yet, so the bishop comes first.',
      d6: 'White is ready for e4. Guard e5 before that pawn can go on.',
      'O-O': 'Castle. Your king is safe, and your next move is ...e5.',
    },
    quiz: {
      before: 'd6', q: 'White now has pawns on c4 and d4 and knights on c3 and f3. What do you play?', mark: ['e4', 'e5'],
      ok: ['...d6, guarding e5 first', 'Right. After e4 your knight can stay where it is.'],
      bad: [['e5', '...e5, hitting the centre at once', 'White takes it with dxe5 and attacks your knight.'],
        ['Ne4', '...Ne4, jumping into the centre', 'White\'s knight on c3 takes it, and you have lost a knight.']],
    },
    plan: {
      text: 'You have reached the line with 3.Nc3. Next push ...e5 and attack the pawn on d4. But if White brings the bishop to g5 first, chase it with ...h6. If White plays e3 or g3 instead of Nc3, castle and then play ...d6. The typical mistake is to push ...e5 before ...d6.',
      q: 'White has a pawn on e4 and you are castled. What is your next push?', a: ['...e5', '...h5', '...b5'],
    },
  }),
  P({
    id: 'sk-1g3', group: G_OTH, name: 'Against 1.g3: the same set-up', req: ['sk-trunk'],
    moves: 'g3 Nf6 Bg2 g6 Nf3 Bg7 O-O O-O d3 d6', from: 0,
    why: {
      Nf6: 'The same first move.',
      g6: 'The same set-up. White has a fianchetto too.',
      Bg7: 'Put the bishop on the long diagonal.',
      'O-O': 'Castle. Your king is safe.',
      d6: 'Guard e5 and open the way for the bishop on c8.',
    },
    quiz: {
      before: 'd6', q: 'You are castled and White played d3. What do you play?', mark: ['d7', 'e5'],
      ok: ['...d6, preparing ...e5', 'Right. With this pawn in place you can push ...e5 next.'],
      bad: [['Ne4', '...Ne4, jumping into the centre', 'White\'s pawn on d3 takes it, and you have lost a knight.'],
        ['g5', '...g5, taking space near your king', 'White\'s bishop from c1 takes the pawn for nothing.']],
    },
    plan: {
      text: 'You have your set-up against a quiet White. Next push ...e5 and bring the knight from b8 to c6. If White plays d4 early, you are in the lines after 1.d4. If White moves the pawn from d3 to d4 now, bring your bishop to f5 first. The typical mistake is to copy White and to wait: take the centre while White leaves it to you.',
      q: 'White plays quietly on the side. What do you do in the centre?', a: ['Push ...e5 and take your share', 'Push ...a5 and ...a4', 'Move the knight back to g8'],
    },
  }),
  P({
    id: 'sk-1f4', group: G_OTH, name: 'Against 1.f4: the same set-up and ...c5', req: ['sk-trunk'],
    moves: 'f4 Nf6 Nf3 g6 e3 Bg7 Be2 O-O O-O c5', from: 0,
    why: {
      Nf6: 'The same first move.',
      g6: 'The same set-up against every quiet move.',
      Bg7: 'Put the bishop on the long diagonal.',
      'O-O': 'Castle. Your king is safe.',
      c5: 'White\'s f-pawn and knight watch e5, so take space on this side, with an eye on d4.',
    },
    quiz: {
      before: 'c5', q: 'You are castled. White\'s pawn on f4 and knight on f3 watch e5. Which push works?', mark: ['e5', 'f4'],
      ok: ['...c5, taking space on the side', 'Right. It looks at d4, and nothing can take it.'],
      bad: [['e5', '...e5, the push in the middle', 'White takes it with fxe5 and attacks your knight.'],
        ['g5', '...g5, attacking the pawn on f4', 'White takes with fxg5 and attacks your knight, and your king is open.']],
    },
    plan: {
      text: 'Your king is safe and you hold your share. Next bring the knight from b8 to c6 and play ...d6. If White plays d4, keep your pawn on c5 and look for the right moment to trade it. The typical mistake is to push ...e5 while White still has more attackers on that square than you have guards.',
      q: 'White started with 1.f4. Which square does that pawn watch?', a: ['e5', 'd5', 'c5'],
    },
  }),
  P({
    id: 'sk-1nc3', group: G_OTH, name: 'Against 1.Nc3: when e4 comes, play ...d6 first', req: ['sk-nc3'],
    moves: 'Nc3 Nf6 e4 d6 d4 g6 Nf3 Bg7 Be2 O-O', from: 0,
    why: {
      Nf6: 'The same first move.',
      d6: 'White has a pawn on e4 and wants to push e5. Guard e5 first.',
      g6: 'Now make room for your bishop on g7.',
      Bg7: 'Put the bishop on the long diagonal.',
      'O-O': 'Castle. Your king is safe.',
    },
    quiz: {
      before: 'd6', q: 'White played 1.Nc3 and 2.e4. What do you play?', mark: ['e4', 'e5', 'f6'],
      ok: ['...d6, guarding e5', 'Right. Your knight can stay on f6, and ...g6 comes next.'],
      bad: [['g6', '...g6, the second move of this set-up', 'White pushes e5 at once, and your knight has to run from the centre.'],
        ['Nxe4', '...Nxe4, taking the pawn', 'White\'s knight takes your knight. You got only a pawn for it.']],
    },
    plan: {
      text: 'You have reached the line with 2.Nc3, by another order. Next push ...e5 and attack the pawn on d4. But if White first brings a bishop to g5 or f4, or the queen to d3, push ...c5 instead: ...e5 loses material there. If White plays 2.Nf3 instead of e4, play ...g6, and when e4 comes, ...d6 at once. The typical mistake is to play ...g6 while White can answer with e5.',
      q: 'White has an early pawn on e4. Which move comes before ...g6?', a: ['...d6', '...a6', '...h6'],
    },
  }),
  P({
    id: 'sk-1d3', group: G_OTH, name: 'Against 1.d3: the same set-up', req: ['sk-trunk'],
    moves: 'd3 Nf6 e4 d6 Nc3 g6 Nf3 Bg7 Be2 O-O', from: 0,
    why: {
      Nf6: 'The same first move.',
      d6: 'White has a pawn on e4 and could push on to e5. Guard e5 first.',
      g6: 'Now make room for your bishop on g7.',
      Bg7: 'Put the bishop on the long diagonal.',
      'O-O': 'Castle. Your king is safe.',
    },
    quiz: {
      before: 'd6', q: 'White played 1.d3 and 2.e4. What do you play?', mark: ['e4', 'e5'],
      ok: ['...d6, guarding e5', 'Right. A safe move: your knight can stay on f6.'],
      bad: [['Nxe4', '...Nxe4, taking the pawn', 'White\'s pawn on d3 takes your knight.'],
        ['Ng4', '...Ng4, going forward with the knight', 'White\'s queen simply takes it.']],
    },
    plan: {
      text: 'You have your set-up against a quiet White. Next push ...e5 or ...c5 and bring the knight from b8 to c6. If White does not push e4, play ...g6, ...Bg7, castle and then ...d6. The typical mistake is to build the set-up and then wait.',
      q: 'Your set-up is ready and White plays quietly. What comes next?', a: ['A pawn break: ...e5 or ...c5', 'The knight goes back to g8', 'Your king walks to the centre'],
    },
  }),
  P({
    id: 'sk-london', group: G_E3, name: 'The London, longer: ...cxd4 and ...e5 win time', req: ['sk-bf4'],
    moves: 'd4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Bd3 d6 O-O c5 c3 Nc6 Nbd2 cxd4 exd4 e5 dxe5 dxe5 Bg3 Qxd3', from: 12,
    why: {
      Nc6: 'Develop and attack d4 once more.',
      cxd4: 'Trade first. White takes back, and then you can push ...e5.',
      e5: 'The second push. It attacks the bishop on f4, and the d-file can open for your queen.',
      dxe5: 'Take back. Your pawn attacks the bishop on f4, and your queen attacks the bishop on d3.',
      Qxd3: 'Take the bishop. White saved one bishop and lost the other.',
    },
    quiz: {
      before: 'e5', q: 'White\'s bishop stands on f4 and your pawn on d6. How do you win time?', mark: ['f4', 'd6', 'd4'],
      ok: ['...e5, attacking the bishop', 'Right. The pawn attacks the bishop, and White has to answer.'],
      bad: [['Nxd4', '...Nxd4, taking the pawn', 'The knight on f3 and the pawn on c3 guard that pawn. White takes your knight.'],
        ['d5', '...d5, going on with the other pawn', 'This gives up your best push. Now the square e5 belongs to White\'s pieces.']],
    },
    plan: {
      text: 'You are a bishop up: develop, trade pieces and win. The mistake was dxe5, because it opened the d-file, and your queen looked at White\'s other bishop. If White moves the bishop from f4 away first, your pawn on e5 still takes space, and you go on with ...Bg4 or ...Re8. If White plays an early h3, his bishop can hide on h2: play ...c5 and ...Nc6 in the same way. The typical mistake is to forget the push ...e5: without it White\'s bishop stands well on f4.',
      q: 'Why did White lose a bishop?', a: ['Your pawn attacked one bishop and your queen the other', 'His king was in check', 'His queen was trapped'],
    },
  }),
  P({
    id: 'sk-e5', group: G_E4, name: 'White pushes e5 early: 5.e5 dxe5 6.dxe5 Qxd1+', req: ['sk-nc3'],
    moves: 'd4 Nf6 Nc3 g6 e4 d6 Nf3 Bg7 e5 dxe5 dxe5 Qxd1+ Nxd1 Nd5 Bc4 Nb6 Bb3 Nc6 Bf4 Bg4', from: 8,
    why: {
      dxe5: 'White pushes anyway. Take the pawn first. Your knight is attacked only after White takes back.',
      'Qxd1+': 'Trade queens with check. After that your knight has time to move.',
      Nd5: 'Go to the centre. The knight is safe here, and White\'s pawn on e5 is far from home.',
      Nb6: 'Step away and attack the bishop on c4.',
      Nc6: 'Develop and attack the pawn on e5.',
      Bg4: 'Develop and attack the knight that guards e5.',
    },
    quiz: {
      before: 'dxe5', q: 'White pushed e5 and attacks your knight. What do you do?', mark: ['e5', 'f6'],
      ok: ['...dxe5, taking the pawn', 'Right. After dxe5 you trade queens with check, and then your knight has a good square.'],
      bad: [['Nd5', '...Nd5, moving the knight to the centre', 'The knight on c3 takes it.'],
        ['O-O', '...O-O, castling', 'White takes your knight on f6, and you get only a pawn for it.']],
    },
    plan: {
      text: 'Two of your pieces attack the pawn on e5, the bishop on g7 and the knight on c6, and the bishop on g4 attacks one of its guards. Take on f3 when it wins the pawn, and castle. If White takes back on d1 with the king, play ...Ng4: it attacks e5 and f2 together. If he answers Nd5, play ...Kd8 to guard c7. If the knight on f3 moves away, take the knight on d1 with your bishop. If White pushes e6, take that pawn with the bishop. If White takes on e5 with the knight on move 6, castle and then play ...c5.',
      q: 'Which white pawn are your pieces attacking?', a: ['The pawn on e5', 'The pawn on a2', 'The pawn on h2'],
    },
  }),
  P({
    id: 'sk-bc4', group: G_E4, name: 'White plays Bc4: the fork trick ...Nxe4', req: ['sk-nc3'],
    moves: 'd4 Nf6 Nc3 g6 e4 d6 Nf3 Bg7 Bc4 O-O O-O Nxe4 Nxe4 d5 Bd3 dxe4 Bxe4 Nd7 c3 c5', from: 8,
    why: {
      'O-O': 'Castle. The rook guards f7, where White\'s bishop looks.',
      Nxe4: 'The fork trick. A fork is one move that attacks two pieces. You give the knight for a moment, and ...d5 wins a piece back.',
      d5: 'The fork: one pawn attacks the bishop on c4 and the knight on e4.',
      dxe4: 'Take the knight. You have the piece back, and White\'s strong pawn on e4 is gone.',
      Nd7: 'Develop. From here the knight can go to f6 and attack the bishop.',
      c5: 'The pawn break. You trade off White\'s last pawn in the centre.',
    },
    quiz: {
      before: 'Nxe4', q: 'White has a bishop on c4 and only the knight on c3 guards e4. What works now?', mark: ['c4', 'd5', 'e4'],
      ok: ['...Nxe4, the fork trick', 'Right. After Nxe4 comes ...d5, and you win the piece back.'],
      bad: [['e5', '...e5, the pawn break', 'With a bishop on c4 it loses a pawn: dxe5 dxe5, White trades queens, and then the knight takes on e5.'],
        ['d5', '...d5, attacking the bishop at once', 'White takes the pawn with exd5 and is a pawn up. The trick works only after your knight has taken on e4.']],
    },
    plan: {
      text: 'You attack White\'s last centre pawn. Trade pawns on d4, bring the knight to f6 or c5, and bring out the bishop from c8. If White answers ...Nxe4 with Bxf7+, take back with the rook. White then takes your knight, the pieces are even, and you have both bishops. The typical mistake is to see Bc4 and to forget about ...Nxe4.',
      q: 'When does the fork trick work?', a: ['When White has played Bc4 and only a knight guards e4', 'When White has no knights left', 'When your queen stands on b6'],
    },
  }),
  P({
    id: 'sk-bd3', group: G_E4, name: 'White plays Bd3: first ...Bg4 and ...Nc6, then ...e5', req: ['sk-nc3'],
    moves: 'd4 Nf6 Nc3 g6 e4 d6 Nf3 Bg7 Bd3 O-O O-O Bg4 Be3 Nc6 h3 Bxf3 Qxf3 Nd7 Ne2 e5', from: 8,
    why: {
      'O-O': 'Castle. Your king is safe.',
      Bg4: 'White\'s bishop on d3 stands between his queen and the pawn on d4. So attack the knight that guards d4.',
      Nc6: 'Develop and attack d4.',
      Bxf3: 'Take a guard of d4 away.',
      Nd7: 'Open the line of your bishop on g7. Now two of your pieces attack d4.',
      e5: 'Your pawn break. A third attacker looks at d4.',
    },
    quiz: {
      before: 'Bg4', q: 'White\'s bishop on d3 guards e4. Which move works against the centre and loses nothing?', mark: ['d3', 'd4', 'f3'],
      ok: ['...Bg4, attacking a guard of d4', 'Right. Next comes ...Nc6, and White has to work to hold d4.'],
      bad: [['e5', '...e5, the pawn break', 'Too early here: after dxe5 dxe5 White\'s knight takes on e5 and wins a pawn. You cannot win the pawn on e4 back: White guards it twice.'],
        ['b5', '...b5, taking space', 'White\'s bishop or knight takes the pawn for nothing.']],
    },
    plan: {
      text: 'Your knight, your bishop and your pawn all attack d4. If White pushes d5, jump to b4 with your knight and trade it for the bishop on d3. After that your plan is ...f5. If he plays something else, take with ...exd4. After c3 and cxd4 play ...Nde5: if White takes that knight, take back with the other one, and it attacks the queen and the bishop. The typical mistake is to push ...e5 on move 6, before ...Bg4 and ...Nc6.',
      q: 'White has a bishop on d3. What do you play before ...e5?', a: ['...Bg4 and ...Nc6', '...a6 and ...h6', '...Nh5 and ...Nf4'],
    },
  }),
  P({
    id: 'sk-bg5', group: G_E4, name: 'White plays Bg5 and Bc4: hunt the bishop', req: ['sk-bc4'],
    moves: 'd4 Nf6 Nc3 g6 e4 d6 Nf3 Bg7 Bg5 O-O Bc4 h6 Bh4 Nxe4 Nxe4 d5 Bd3 dxe4 Bxe4 g5 Bg3 f5 Bd3 f4', from: 8,
    why: {
      'O-O': 'Castle. Your king is safe.',
      h6: 'Ask the bishop to decide: take the knight or go back.',
      Nxe4: 'The fork trick again: White\'s bishop stands on c4.',
      d5: 'The fork: one pawn attacks the bishop and the knight.',
      dxe4: 'Take the knight. You have the piece back.',
      g5: 'Chase the bishop. It has only one square, g3.',
      f5: 'Attack the other bishop. The next push traps the first one.',
      f4: 'The bishop on g3 has no square left. You win it.',
    },
    quiz: {
      before: 'g5', q: 'White\'s bishop stands on h4, at the edge of the board. How do you use that?', mark: ['h4', 'e4'],
      ok: ['...g5, chasing the bishop', 'Right. It can only go to g3, and then ...f5 and ...f4 trap it there.'],
      bad: [['Bg4', '...Bg4, attacking the knight', 'Your bishop leaves b7 without a guard: White\'s bishop takes on b7 and then your rook.'],
        ['Bxd4', '...Bxd4, taking the pawn', 'The knight on f3 and the queen guard that pawn. White takes your bishop.']],
    },
    plan: {
      text: 'The bishop on g3 is trapped. If White checks with Bc4+, move your king to h8: his bishop is still caught. If his knight then takes on g5, do not take it: Qh5+ would lead to mate. Play ...Qxd4. If White takes your knight with Bxf6 earlier, take back with the bishop. The typical mistake is to push ...g5 in every game: here it works because it traps a bishop.',
      q: 'Why may you push the pawns in front of your king here?', a: ['They trap a bishop', 'The king never needs pawns', 'White has no queen'],
    },
  }),
  P({
    id: 'sk-f3', group: G_E4, name: 'White plays 2.f3 and 3.e4, and castles queenside', req: ['sk-nc3'],
    moves: 'd4 Nf6 f3 g6 e4 d6 Be3 Bg7 Nc3 O-O Qd2 e5 d5 c6 O-O-O cxd5 exd5 Nbd7', from: 2,
    why: {
      g6: 'The same set-up. White wants e4, and you let him have it.',
      d6: 'White has a pawn on e4, so guard e5 at once.',
      Bg7: 'Put the bishop on the long diagonal.',
      'O-O': 'Castle, and be ready to play in the centre.',
      e5: 'White has a pawn on e4, so this is your pawn break.',
      c6: 'Attack the pawn on d5 and get ready to open the c-file.',
      cxd5: 'Open the c-file. White\'s king stands on it.',
      Nbd7: 'Develop. This knight can go to b6 or c5, near White\'s king.',
    },
    quiz: {
      before: 'e5', q: 'White\'s pawns stand on d4, e4 and f3, and White wants to attack your king. What do you do?', mark: ['d4', 'e4', 'f3'],
      ok: ['...e5, hitting the centre', 'Right. Answer an attack on the side with play in the centre.'],
      bad: [['Nxe4', '...Nxe4, the fork trick', 'It does not work here: a pawn on f3 guards e4, and White has no bishop on c4. You lose a knight for a pawn.'],
        ['b5', '...b5, starting an attack', 'Nothing guards that pawn: White\'s bishop or knight takes it.']],
    },
    plan: {
      text: 'White castled on the queenside (the side where the queen starts), and you castled on the other side. So both players attack. Your play is on White\'s side: ...a6, then ...b5, and a rook to c8. White will push g4 and h4 at your king, so do not lose time. If White takes on c6 earlier, take back with the knight. The typical mistake is to wait quietly while White\'s pawns come.',
      q: 'The kings are on opposite sides. Which pawns do you push?', a: ['The a-pawn and the b-pawn, at White\'s king', 'The pawns in front of your own king', 'No pawns, you wait'],
    },
  }),
  P({
    id: 'sk-e3e5', group: G_E3, name: '2.e3, longer: ...Nc6, ...cxd4 and ...e5', req: ['sk-e3'],
    moves: 'd4 Nf6 e3 g6 Bd3 Bg7 Nf3 O-O O-O d6 Nbd2 c5 c3 Nc6 h3 cxd4 exd4 e5', from: 12,
    why: {
      Nc6: 'Develop and attack d4 once more.',
      cxd4: 'Trade first. White takes back, and his pawn leaves e3.',
      e5: 'The second push. You have a pawn in the centre too, and your bishop on c8 is free.',
    },
    quiz: {
      before: 'cxd4', q: 'You want to push ...e5. What do you do first?', mark: ['c5', 'd4', 'e5'],
      ok: ['...cxd4, trading pawns', 'Right. Trade first, then push ...e5.'],
      bad: [['Nxd4', '...Nxd4, taking with the knight', 'A knight and two pawns guard d4. White takes your knight.'],
        ['Bxh3', '...Bxh3, taking a pawn', 'The pawn on g2 takes your bishop.']],
    },
    plan: {
      text: 'You have a pawn on e5 against a pawn on d4, and all your pieces can come out. If White takes with dxe5, take back with the pawn. If White pushes d5, take that pawn with the knight: nothing guards it. Then play ...Re8 and ...h6, and bring out the bishop from c8. The typical mistake is to stop after ...c5: the second push ...e5 frees your game.',
      q: 'What is the second push of this plan?', a: ['...e5', '...b5', '...g5'],
    },
  }),
  P({
    id: 'sk-c3', group: G_E3, name: '2.c3 and 3.Bg5: ask the bishop with ...h6', req: ['sk-e3'],
    moves: 'd4 Nf6 c3 g6 Bg5 Bg7 Nf3 O-O e3 d6 Bd3 c5 O-O Nc6 Nbd2 h6 Bh4 cxd4 exd4 e5', from: 2,
    why: {
      g6: 'The same set-up.',
      Bg7: 'Put the bishop on the long diagonal. It guards the knight on f6 too.',
      'O-O': 'Castle. Your king is safe.',
      d6: 'Guard e5 and open the way for the bishop on c8.',
      c5: 'White\'s pawn stands on e3, so play this pawn break.',
      Nc6: 'Develop and attack d4 once more.',
      h6: 'Ask the bishop to decide: take the knight or go back.',
      cxd4: 'Trade first, as always in this set-up.',
      e5: 'The second push. You have your full share of the centre.',
    },
    quiz: {
      before: 'Nc6', q: 'You played ...c5. What comes before the second push ...e5?', mark: ['c6', 'e5'],
      ok: ['...Nc6, developing and guarding e5', 'Right. With the knight on c6 the push ...e5 has a second guard.'],
      bad: [['e5', '...e5, the push at once', 'Too early: after dxe5 dxe5 White\'s knight takes on e5 and wins a pawn.'],
        ['c4', '...c4, attacking the bishop', 'White\'s bishop takes the pawn on c4 for nothing.']],
    },
    plan: {
      text: 'You have your set-up and both pawn pushes. If White takes on e5, take back with the pawn. If White takes the knight with Bxf6, take back with the bishop. Then play ...Re8 and bring out the bishop from c8. The knight on f6 is pinned while the bishop stands on h4: if the knight moves, the bishop takes your queen. The typical mistake is to chase that bishop with ...g5 too early and to open your own king.',
      q: 'White\'s bishop comes to g5. How do you ask it to decide?', a: ['With ...h6', 'With ...Kh8', 'With ...a6'],
    },
  }),
  P({
    id: 'sk-c4d5', group: G_C4, name: 'The main line: White closes the centre with 7.d5', req: ['sk-c4'],
    moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 d5 a5 O-O Na6 h3 Nc5', from: 10,
    why: {
      e5: 'Your pawn break against a pawn on e4.',
      a5: 'Stop White from pushing b4. Your knight wants the square c5.',
      Na6: 'Go to c5 through a6. The other knight keeps its square on f6.',
      Nc5: 'A strong square: the knight attacks e4, and White cannot push b4 to chase it for now.',
    },
    quiz: {
      before: 'a5', q: 'White closed the centre. You want a knight on c5. What do you play first?', mark: ['b4', 'c5'],
      ok: ['...a5, stopping b4', 'Right. Now White cannot chase your knight from c5 so easily.'],
      bad: [['b5', '...b5, attacking c4', 'White takes the pawn with cxb5, and you have nothing for it.'],
        ['Nxe4', '...Nxe4, taking the pawn', 'The knight on c3 guards e4 and takes yours. The fork trick does not work here, because a white pawn stands on d5.']],
    },
    plan: {
      text: 'The pawns show where you should play. Your pawns on d6 and e5 aim at White\'s king, so your plan is there: move the knight from f6 away, to d7 or h5, and push ...f5. White plays on the other side. The typical mistake is to push ...f5 while your own knight still stands in the way on f6.',
      q: 'Which push do you prepare, after the knight leaves f6?', a: ['...f5', '...b6', '...h6'],
    },
  }),
  P({
    id: 'sk-c4x', group: G_C4, name: 'White takes on e5 and trades queens: 9.Nxe5 Nxe4!', req: ['sk-c4d5'],
    moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 dxe5 dxe5 Qxd8 Rxd8 Nxe5 Nxe4 Nxe4 Bxe5', from: 12,
    why: {
      dxe5: 'Take back.',
      Rxd8: 'Take back with the rook. It stands on the open d-file.',
      Nxe4: 'Now you take a pawn too. This opens the line of your bishop on g7, which attacks the knight on e5.',
      Bxe5: 'Take the knight. You have the pawn back, and your bishop looks at b2.',
    },
    quiz: {
      before: 'Nxe4', q: 'White took your pawn on e5. How do you win it back?', mark: ['e5', 'e4', 'g7'],
      ok: ['...Nxe4, opening the bishop\'s line', 'Right. If White takes your knight, your bishop takes the knight on e5.'],
      bad: [['Nc6', '...Nc6, attacking the knight', 'White takes on c6 and stays a pawn up.'],
        ['Rd4', '...Rd4, attacking c4 and e4', 'White\'s knight goes back to f3 and attacks your rook. White keeps the extra pawn.']],
    },
    plan: {
      text: 'Both sides have the same number of pawns, and there are no queens. Your bishop on e5 is active, and it attacks b2. Bring your rook to e8, where it guards the bishop. If White plays Bg5, do it at once, because he attacks the rook on d8. Then bring out the other pieces, and your king can walk to the centre. The typical mistake is to be afraid of dxe5: remember ...Nxe4, and you lose nothing.',
      q: 'Which white pawn does your bishop attack now?', a: ['The pawn on b2', 'The pawn on a2', 'The pawn on g2'],
    },
  }),
  P({
    id: 'sk-c4bd3', group: G_C4, name: 'White plays c4 and Bd3: ...Bg4, ...Nc6 and ...e5', req: ['sk-c4'],
    moves: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Bd3 Bg4 O-O Nc6 Be3 e5 d5 Nd4', from: 10,
    why: {
      Bg4: 'White\'s bishop on d3 blocks his queen, so d4 is weak. Attack the knight that guards it.',
      Nc6: 'Develop and attack d4.',
      e5: 'Your pawn break, now with a knight behind it.',
      Nd4: 'Jump into the centre. The pawn on e5 guards the knight there.',
    },
    quiz: {
      before: 'e5', q: 'Your bishop and your knight are ready. Which push comes now?', mark: ['d4', 'e5'],
      ok: ['...e5, attacking d4', 'Right. If White pushes d5, your knight has the square d4.'],
      bad: [['d5', '...d5, attacking c4 and e4', 'White takes, and your knights get chased: cxd5 attacks the knight on c6 too.'],
        ['Nxe4', '...Nxe4, taking the pawn', 'White guards e4 twice and simply takes your knight.']],
    },
    plan: {
      text: 'Your knight on d4 stands in the middle of White\'s position. Together with the bishop on g4 it attacks the knight on f3. If White takes with Bxd4, take back with the pawn: ...exd4 attacks the knight on c3. Later move the knight from f6 and push ...f5. The typical mistake is to take on e4 with the knight: White guards that pawn twice.',
      q: 'White takes your knight on d4 with the bishop. How do you answer?', a: ['...exd4, attacking the knight on c3', 'Put the king in the corner, on h8', 'Give the bishop on g4 for a pawn'],
    },
  }),
  P({
    id: 'sk-eng', group: G_OTH, name: 'Against 1.c4: the same set-up and ...f5', req: ['sk-nc3'],
    moves: 'c4 Nf6 Nc3 g6 e4 d6 Nf3 Bg7 Be2 O-O O-O e5 d3 Nc6 h3 Nd7 Be3 f5', from: 0,
    why: {
      Nf6: 'The same first move. Your set-up works against 1.c4 too.',
      g6: 'Make room for the bishop on g7.',
      d6: 'White has a pawn on e4, so guard e5 at once.',
      Bg7: 'Put the bishop on the long diagonal.',
      'O-O': 'Castle. Your king is safe.',
      e5: 'White has a pawn on e4, so this is your pawn push.',
      Nc6: 'Develop. White left d4 without a pawn, and your knight looks at it.',
      Nd7: 'Make way for your f-pawn. The knight can come back to f6 or go to c5 later.',
      f5: 'The pawn break. You attack e4 and get space near White\'s king.',
    },
    quiz: {
      before: 'Nd7', q: 'You want to push ...f5. What comes first?', mark: ['f6', 'f5'],
      ok: ['...Nd7, moving the knight out of the way', 'Right. The f-pawn can go now, and the knight can come to c5.'],
      bad: [['d5', '...d5, the other pawn', 'White takes it with cxd5 and attacks your knight on c6. You lose a pawn.'],
        ['Nxe4', '...Nxe4, taking the pawn', 'White guards e4 twice and takes your knight.']],
    },
    plan: {
      text: 'You play in front of White\'s king: bring the knight to f6 or c5, and push ...f4 when it attacks the bishop on e3. If White plays Bg5, that bishop attacks your queen: play ...Nf6. If White plays d4 later, you are back in the lines after 1.d4. The typical mistake is to push ...f4 and then to attack with only two pieces: bring the others first.',
      q: 'Where do you attack in this position?', a: ['In front of White\'s king, with the f-pawn', 'On the a-file', 'Nowhere, you trade queens'],
    },
  }),
  P({
    id: 'sk-nf3', group: G_OTH, name: 'Against 1.Nf3 and g3: ...e5 and ...Nc6', req: ['sk-trunk'],
    moves: 'Nf3 Nf6 g3 g6 Bg2 Bg7 O-O O-O d3 d6 Nbd2 e5 e4 Nc6 c3 a5', from: 0,
    why: {
      Nf6: 'The same first move.',
      g6: 'The same set-up. White has a fianchetto too.',
      Bg7: 'Put the bishop on the long diagonal.',
      'O-O': 'Castle. Your king is safe.',
      d6: 'Guard e5 and open the way for the bishop on c8.',
      e5: 'White has no pawn on d4, so take the centre.',
      Nc6: 'Develop and guard e5.',
      a5: 'Take space and stop White from pushing b4.',
    },
    quiz: {
      before: 'Nc6', q: 'White played e4 against your pawn on e5. What do you do?', mark: ['e4', 'e5'],
      ok: ['...Nc6, developing and guarding e5', 'Right. All your pieces come out before you attack anything.'],
      bad: [['d5', '...d5, attacking e4', 'It leaves e5 without a guard: White\'s knight takes the pawn.'],
        ['Nxe4', '...Nxe4, taking the pawn', 'White guards e4 with a pawn and a knight, and takes yours.']],
    },
    plan: {
      text: 'You have the same share of the centre as White. Next play ...Re8 and ...h6, bring the bishop from c8 to e6, and look for the push ...d5 when enough pieces guard that square. If White plays d4 instead, you are in the lines after 1.d4. The typical mistake is to push ...d5 before you have counted the guards of e5.',
      q: 'What must you count before you push ...d5?', a: ['The guards of d5 and e5', 'The pawns on the a-file', 'The moves of White\'s king'],
    },
  }),
];

export const SK_ORDER = SK_PIECES.map(p => p.id);
