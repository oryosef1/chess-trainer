// The Sicilian for Black, for a player of about 400 to 1200 (docs/specs/2026-12-28-more-openings.md): the Accelerated Dragon set-up (...c5, ...Nc6,
// ...g6, ...Bg7, ...Nf6 and castle), with an answer to each early bishop or queen move that players meet at this level. The first six lines are
// short: together they answer White's usual second moves. The longer lines come after them. One tree. Every move, wrong quiz option and line end
// is checked with Stockfish (tools/check.py js/starter-sic.js SS_PIECES b --sf --depth 18 --ends). A chess word is explained where it comes first in SS_ORDER.
import { piece as P } from './starter-make.js';

const G_SET = 'Start here: the first moves', G_EARLY = 'White brings out a bishop or the queen early, longer', G_D4 = 'White opens the centre with d4, longer', G_QUIET = 'White plays another quiet move';
const T = 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nc3 Bg7 Be3 Nf6';

export const SS_PIECES = [
  P({
    id: 'ss-trunk', group: G_SET, name: 'The start: 1...c5 and your set-up', moves: T + ' Be2 O-O', from: 0,
    why: {
      c5: 'Fight for the d4 square from the side. This is the Sicilian Defence.',
      Nc6: 'Develop a knight (bring it into the game) and look at d4 once more.',
      cxd4: 'Trade your side pawn for a centre pawn. That is a good deal for you.',
      g6: 'Make room for your bishop on g7. A bishop on g7, behind a pawn on g6, is called a fianchetto.',
      Bg7: 'Put the bishop on the long diagonal, from h8 to a1. It attacks the knight on d4. Play this before ...Nf6.',
      Nf6: 'Develop the last knight and attack e4. Now you can castle.',
      'O-O': 'Castle. Your king is safe.',
    },
    quiz: {
      before: 'cxd4', q: 'White pushed d4. What do you do?', mark: ['d4', 'c5'],
      ok: ['...cxd4, taking the pawn', 'Right. You give a side pawn for a centre pawn, and your rook gets the c-file later.'],
      bad: [['b6', '...b6, guarding c5', 'White pushes d5 and chases your knight. White has much more space in the centre.'],
        ['e5', '...e5, attacking d4 again', 'White takes with dxe5 or pushes d5, and your centre falls apart: c5 and e5 are both weak.']],
    },
    plan: {
      text: 'This is your set-up in most games: a pawn on g6, a bishop on g7, knights on c6 and f6, and then you castle. Your pawn break is ...d5. A pawn break is a pawn push that opens the centre for your pieces. When the moves you know end, do three things in this order: castle if you have not done it yet, put a rook on the c-file, and look every move whether ...d5 works. If it does not, play ...d6 and bring out the bishop from c8. One rule about the order: when White plays an early Bc4 or brings out his queen, look at f7 first. The typical mistake is to attack before you have castled.',
      q: 'Which pawn break do you look for in this set-up?', a: ['...d5, in the centre', '...h5, in front of your king', '...a5, on the side'],
    },
  }),
  P({
    id: 'ss-bc4', group: G_SET, name: '2.Bc4 (or 2.Nf3 Nc6 3.Bc4): close the bishop\'s line with ...e6', req: ['ss-trunk'],
    moves: 'e4 c5 Bc4 Nc6 Nf3 g6 O-O Bg7 c3 e6 d3 Nge7', from: 2,
    why: {
      Nc6: 'Develop. This is your second move against almost everything.',
      g6: 'The same set-up. Your bishop goes to g7.',
      Bg7: 'The bishop looks at d4, where White wants a pawn.',
      e6: 'Close the bishop\'s line to f7 and prepare ...d5. When White has a bishop on c4, this move is your answer.',
      Nge7: 'Develop the last knight. It helps ...d5 and leaves the line of the bishop on g7 open.',
    },
    quiz: {
      before: 'e6', q: 'White\'s bishop on c4 looks at f7, and White wants to play d4. What do you play?', mark: ['c4', 'f7'],
      ok: ['...e6, closing the diagonal', 'Right. The bishop now looks at a wall, and ...d5 will chase it.'],
      bad: [['d5', '...d5, attacking the bishop at once', 'Too early: nothing but the queen guards d5. White takes the pawn and is a pawn up.'],
        ['b5', '...b5, attacking the bishop', 'Nothing guards b5. White simply takes the pawn.']],
    },
    plan: {
      text: 'Next castle and push ...d5: it attacks the bishop on c4. If White plays Be3 or d4 first, push ...d5 at once. In this set-up the knight goes to e7 and not to f6. If White brings the queen to f3 or h5 on move 3, play ...e6 at once: that stops the mate on f7. The typical mistake is to let the bishop look at f7 and to forget about it.',
      q: 'White plays an early Bc4. Which two pawn moves answer it?', a: ['...e6 and then ...d5', '...f6 and then ...g5', '...a5 and then ...h5'],
    },
  }),
  P({
    id: 'ss-nc3', group: G_SET, name: '2.Nc3 and 3.Nf3: the same set-up', req: ['ss-trunk'],
    moves: 'e4 c5 Nc3 Nc6 Nf3 g6 d4 cxd4 Nxd4 Bg7 Nxc6 bxc6', from: 2,
    why: {
      Nc6: 'The same second move as always.',
      g6: 'The same set-up. The bishop goes to g7.',
      cxd4: 'Trade the side pawn for a centre pawn, as always.',
      Bg7: 'The bishop attacks the knight on d4. You are back in the first line.',
      bxc6: 'Take back towards the centre. You get the b-file for your rook, and the pawn on c6 guards d5.',
    },
    quiz: {
      before: 'cxd4', q: 'White pushed d4 and attacks c5. What do you do?', mark: ['c5', 'd4'],
      ok: ['...cxd4, taking the pawn', 'Right. It is the same trade as in the first line.'],
      bad: [['Nxd4', '...Nxd4, taking with the knight', 'After Nxd4 cxd4 the queen takes on d4. She stands in the centre and attacks your rook on h8.'],
        ['e6', '...e6, guarding c5', 'White pushes d5 and chases your knight. Your pieces have little space.']],
    },
    plan: {
      text: 'White only changed the order of his moves. Next come ...Nf6 and castling. If White plays Bc4 instead of d4, answer with ...e6, as after 2.Bc4. If White plays Bb5, go on with ...g6 and ...Bg7. The typical mistake is to look for something new because the first move looked different: your set-up stays the same.',
      q: 'Your bishop stands on g7. What comes next?', a: ['...Nf6, and then you castle', '...h5 and ...h4', '...a6 and ...a5'],
    },
  }),
  P({
    id: 'ss-d4', group: G_SET, name: '2.d4 cxd4 3.Qxd4: win time against the queen', req: ['ss-trunk'],
    moves: 'e4 c5 d4 cxd4 Qxd4 Nc6 Qd1 g6 Nc3 Bg7', from: 3,
    why: {
      cxd4: 'Take. A side pawn for a centre pawn is a good deal for you.',
      Nc6: 'Develop and attack the queen. White has to move her again.',
      g6: 'Your set-up. Now it is safe: the queen has left d4.',
      Bg7: 'The bishop gets the long diagonal, and no white pawn stands on d4 to block it.',
    },
    quiz: {
      before: 'Nc6', q: 'White\'s queen came to d4. What do you play?', mark: ['d4'],
      ok: ['...Nc6, attacking the queen', 'Right. You develop a piece, and White loses a move.'],
      bad: [['g6', '...g6, the normal move', 'The queen looks at your rook on h8: Qxh8 wins it. First chase the queen.'],
        ['e5', '...e5, attacking the queen with a pawn', 'Nothing guards that pawn: Qxe5+ takes it with check.']],
    },
    plan: {
      text: 'You won time, and your set-up is almost ready: play ...Nf6 and castle. If the queen goes to c3, she still looks at your rook on h8: then play ...Nf6 before ...g6. If White plays 3.c3 and gives a pawn, take it: the line about that comes later. The typical mistake is to play ...g6 while the queen still stands on d4.',
      q: 'When the queen is on d4, what do you do before ...g6?', a: ['Chase her away with ...Nc6', 'Push a pawn with ...h5', 'Bring your own queen to a5'],
    },
  }),
  P({
    id: 'ss-qh5', group: G_SET, name: '2.Qh5: the early queen', req: ['ss-trunk'],
    moves: 'e4 c5 Qh5 e6 Bc4 Nc6 Nf3 Nf6', from: 2,
    why: {
      e6: 'Guard c5 with the bishop on f8 and close the line from c4 to f7. Do not play ...g6 yet: the queen would take c5.',
      Nc6: 'Develop and stop White\'s knight or queen from going to e5.',
      Nf6: 'Attack the queen. You win a tempo: you develop, and White has to spend a move on her.',
    },
    quiz: {
      before: 'e6', q: 'The queen on h5 attacks your pawn on c5. How do you guard it?', mark: ['c5', 'h5'],
      ok: ['...e6, opening the line of the bishop', 'Right. The bishop on f8 guards c5 now, and Bc4 will not threaten mate on f7.'],
      bad: [['g6', '...g6, attacking the queen', 'The queen takes on c5, and you are a pawn down.'],
        ['e5', '...e5, opening the bishop too', 'It guards c5, but nothing guards the pawn on e5: Qxe5+ takes it with check.']],
    },
    plan: {
      text: 'The queen has to move again. Next push ...d5, which attacks the bishop on c4, then play ...Be7 and castle. In this line your bishop goes to e7 and not to g7. Remember the order against an early queen: guard first, and then develop with an attack on her. The typical mistake is to attack the queen at once with ...g6.',
      q: 'What do you do first when the queen comes out early?', a: ['Look what she attacks, and guard it', 'Bring out your own queen', 'Push the pawns that guard your king'],
    },
    trap: {
      start: 'e4 c5 Qh5', moves: 'g6 Qxc5',
      text: 'Your own mistake to avoid: 2...g6 attacks the queen, but she takes on c5 and you have lost a pawn. After 1.e4 c5 2.Qh5 play ...e6 first.',
    },
  }),
  P({
    id: 'ss-qf3', group: G_SET, name: '2.Qf3 and 3.Bc4: stop the quick mate', req: ['ss-trunk'],
    moves: 'e4 c5 Qf3 Nc6 Bc4 e6 c3 Nf6 d3 d5', from: 2,
    why: {
      Nc6: 'Develop. The knight can jump to d4 or e5 and attack the queen.',
      e6: 'White wants Qxf7 mate. Close the bishop\'s line, and there is no mate any more.',
      Nf6: 'Develop and block the queen\'s way to f7.',
      d5: 'The pawn break. It attacks the bishop on c4.',
    },
    quiz: {
      before: 'e6', q: 'White threatens mate on f7. How do you stop it?', mark: ['c4', 'f3', 'f7'],
      ok: ['...e6, closing the bishop\'s line', 'Right. The mate is gone, and ...d5 comes soon.'],
      bad: [['g6', '...g6, preparing ...Bg7', 'It does not stop anything: Qxf7 is mate.'],
        ['d6', '...d6, opening the line of the other bishop', 'It does not stop Qxf7+. It is not mate now, but you lose a pawn and your king has to walk.']],
    },
    plan: {
      text: 'You stopped the mate and you hit the bishop. After exd5 take back with the e-pawn, and it attacks the bishop again. Then bring out your other pieces and castle. The typical mistake is to play your normal ...g6 before you look at f7.',
      q: 'What do you check when White has a queen on f3 or h5 and a bishop on c4?', a: ['The mate on f7', 'The pawn on a7', 'The knight on b8'],
    },
  }),
  P({
    id: 'ss-qh5nf3', group: G_EARLY, name: '2.Qh5 and 3.Nf3: stop the mate with ...g6', req: ['ss-qh5'],
    moves: 'e4 c5 Qh5 e6 Nf3 Nc6 Ng5 g6 Qg4 h6 Nf3 Nf6', from: 5,
    why: {
      Nc6: 'Develop and guard e5. Watch White\'s knight: from g5 it would help the queen against f7.',
      g6: 'Stop the mate and attack the queen. Now this push is safe, because White\'s own knight stands between the queen and c5.',
      h6: 'Chase the knight away.',
      Nf6: 'Attack the queen. You develop, and she has to move again.',
    },
    quiz: {
      before: 'g6', q: 'White\'s knight came to g5. The knight and the queen both attack f7. What do you play?', mark: ['g5', 'f7'],
      ok: ['...g6, closing the queen\'s way to f7', 'Right. The queen cannot reach f7 through the pawn, and she is attacked too.'],
      bad: [['Nf6', '...Nf6, attacking the queen with the knight', 'Qxf7# is mate at once.'],
        ['h6', '...h6, attacking the knight', 'Too late for that: Qxf7# is mate.']],
    },
    plan: {
      text: 'White moved the queen and the knight again and again, and your pieces are coming out. Next push ...d5 and finish developing. If the queen goes to h4 on move 5, play ...Be7, which attacks White\'s knight. If White plays 4.Ne5, take that knight with ...Nxe5. If White plays 4.Bc4, play ...Nf6, as in the short line. The typical mistake is to forget that a queen and a knight can both aim at f7.',
      q: 'White\'s queen and knight aim at f7. What do you check first?', a: ['Whether f7 is attacked twice', 'Whether you can push ...a5', 'Whether your rook can move'],
    },
    trap: {
      start: 'e4 c5 Qh5 e6 Nf3 Nc6 Ng5', moves: 'Nf6 Qxf7#',
      text: 'Your own mistake to avoid: 4...Nf6 attacks the queen but leaves f7 to her. Qxf7# is mate. Play 4...g6 first.',
    },
  }),
  P({
    id: 'ss-c4', group: G_QUIET, name: '2.c4: put your own pawn on e5', req: ['ss-trunk'],
    moves: 'e4 c5 c4 Nc6 Nf3 e5 Nc3 d6 d3 g6 Be2 Bg7 O-O Nge7', from: 3,
    why: {
      Nc6: 'The same second move as always.',
      e5: 'Put your own pawn in the middle. Now d4 is a good square for your knight.',
      d6: 'Guard e5 and open the way for your bishop on c8.',
      g6: 'Make room for your bishop on g7.',
      Bg7: 'The bishop goes to g7 and guards your pawn on e5.',
      Nge7: 'Develop the knight to e7. Your bishop keeps its guard on e5, and now you can castle.',
    },
    quiz: {
      before: 'e5', q: 'White put a second pawn in the middle with c4. How do you go on?', mark: ['c4', 'd4'],
      ok: ['...e5, holding the middle', 'Right. White\'s pawns on c4 and e4 can never attack d4, so that square is yours.'],
      bad: [['d5', '...d5, attacking both pawns', 'White takes with cxd5, and that pawn attacks your knight. You are a pawn down.'],
        ['b5', '...b5, attacking the pawn on c4', 'White takes it with cxb5. You lose a pawn.']],
    },
    plan: {
      text: 'Your pawn on e5 holds the middle, and White\'s pawns on c4 and e4 can never attack d4. Next castle, and then bring a knight to d4. If White plays d4, take it with ...cxd4. If White plays 3.Nc3 or 3.d3 instead of Nf3, play ...e5 too. The typical mistake is to push ...d5 while White still has more guards on that square than you have attackers.',
      q: 'White has pawns on c4 and e4. Which square can they never attack?', a: ['d4', 'd5', 'f5'],
    },
  }),
  P({
    id: 'ss-ng5', group: G_EARLY, name: '2.Bc4 and 4.Ng5: the early attack on f7', req: ['ss-bc4'],
    moves: 'e4 c5 Bc4 Nc6 Nf3 g6 Ng5 e6 d3 Nge7 O-O Bg7 Nc3 h6 Nf3 d5 exd5 exd5 Bb3 O-O', from: 7,
    why: {
      e6: 'Close the bishop\'s line to f7. This also opens the line of your queen to the knight on g5.',
      Nge7: 'Develop the knight. It helps you to push ...d5.',
      Bg7: 'Put the bishop on its square and get ready to castle.',
      h6: 'Chase the knight away. It moved twice and has to move again.',
      d5: 'The pawn break wins time: it attacks the bishop on c4.',
      exd5: 'Take back with the pawn. It attacks the bishop again.',
      'O-O': 'Castle. White\'s attack is over, and you have more space in the centre.',
    },
    quiz: {
      before: 'e6', q: 'The knight on g5 and the bishop on c4 both attack f7. What do you do?', mark: ['c4', 'f7', 'g5'],
      ok: ['...e6, closing the bishop\'s line', 'Right. Now only the knight attacks f7, and your king guards it.'],
      bad: [['f6', '...f6, attacking the knight', 'Bf7 is mate. Never open that diagonal when the bishop and the knight both look at f7.'],
        ['e5', '...e5, opening the line of the queen', 'The way to f7 stays open. Nxf7 comes, and the knight attacks your queen and your rook.']],
    },
    plan: {
      text: 'You are castled, your pawn on d5 took space, and White lost time with the knight. Bring out the bishop from c8, and bring a rook to e8. Do not be afraid of an early attack on f7: ...e6 stops it. The typical mistake is to panic and to move the king.',
      q: 'What did White\'s early attack on f7 give him?', a: ['Nothing: he lost time and you took the centre', 'An extra pawn', 'An open line to your king'],
    },
    trap: {
      start: 'e4 c5 Bc4 Nc6 Nf3 g6 Ng5 e6', moves: 'Qf3 Qxg5',
      text: 'If White now plays 5.Qf3 to attack f7 again, he forgets the knight: ...e6 opened the line of your queen, and ...Qxg5 wins it for nothing. If White then takes on f7 with check, your king takes the queen: the pawn on e6 blocks his bishop.',
    },
  }),
  P({
    id: 'ss-bc4d4', group: G_EARLY, name: '2.Bc4, longer: White plays d4, you play ...d5', req: ['ss-bc4'],
    moves: 'e4 c5 Bc4 Nc6 Nf3 g6 O-O Bg7 c3 e6 d4 cxd4 cxd4 d5 exd5 exd5 Bb3 Nge7', from: 11,
    why: {
      cxd4: 'Trade the side pawn for a centre pawn, as always.',
      d5: 'The pawn break. It attacks the bishop on c4 and wins time.',
      exd5: 'Take back. The line of your bishop on c8 is open now.',
      Nge7: 'Develop the last knight. It guards d5 and leaves the line of the bishop on g7 open. Next you castle.',
    },
    quiz: {
      before: 'd5', q: 'The pawn on e6 is ready. Which move chases the bishop?', mark: ['c4', 'd5', 'e6'],
      ok: ['...d5, attacking the bishop', 'Right. Now the pawn on e6 guards d5, so the push works.'],
      bad: [['b5', '...b5, attacking the bishop', 'Nothing guards that pawn: White\'s bishop takes it.'],
        ['Nxd4', '...Nxd4, taking the pawn', 'White\'s knight takes yours, and the queen guards it. You lose a knight for a pawn.']],
    },
    plan: {
      text: 'Your pawn on d5 is guarded, and the bishop on b3 looks at it and cannot go on. Castle, bring the bishop from c8 to g4 or f5, and attack the pawn on d4 with your pieces. If White pushes e5 instead of taking on d5, your pawn takes the bishop. The typical mistake is to be afraid of White\'s two centre pawns: ...d5 stops them.',
      q: 'Which white pawn do your pieces attack in the next moves?', a: ['The d4 pawn', 'The h2 pawn', 'The a2 pawn'],
    },
  }),
  P({
    id: 'ss-nc3bc4', group: G_EARLY, name: '2.Nc3 and 3.Bc4: the pawn fork ...d5 and ...d4', req: ['ss-bc4', 'ss-nc3'],
    moves: 'e4 c5 Nc3 Nc6 Bc4 g6 d3 Bg7 Nf3 e6 O-O Nge7 Be3 d5 exd5 exd5 Bb3 d4', from: 5,
    why: {
      g6: 'The same set-up. The bishop goes to g7.',
      Bg7: 'The bishop now looks at the knight on c3 through the open diagonal.',
      e6: 'White has a bishop on c4, so close its line to f7 and prepare ...d5.',
      Nge7: 'Develop, guard d5 and get ready to castle.',
      d5: 'Attack the bishop on c4. A bigger threat hides behind it: ...d4.',
      exd5: 'Take back with the pawn. It attacks the bishop again.',
      d4: 'A fork: one pawn attacks the knight on c3 and the bishop on e3. You win a piece for a pawn.',
    },
    quiz: {
      before: 'd5', q: 'White put a bishop on e3. It attacks c5, but which pawn move wins a piece in a few moves?', mark: ['c3', 'c4', 'e3'],
      ok: ['...d5, attacking the bishop on c4', 'Right. That bishop has to move, and then ...d4 forks the knight and the other bishop.'],
      bad: [['f5', '...f5, attacking e4', 'It does nothing for c5: Bxc5 takes the pawn, and the squares around your king are weaker.'],
        ['b5', '...b5, attacking the bishop', 'White\'s knight or bishop takes the pawn on b5.']],
    },
    plan: {
      text: 'Your pawn on d4 attacks two pieces. White can save one and take a pawn, but you win the other one. Then castle and trade pieces. If he plays Ng5 and attacks f7, castle first: both pieces are still attacked. If White does not play Be3, castle and push ...d5 all the same. If White plays Bg5, ask the bishop with ...h6: when it goes back to e3, the same fork works.',
      q: 'What does your pawn on d4 do?', a: ['It attacks a knight and a bishop together', 'It guards the pawn on c5', 'It stops White from castling'],
    },
  }),
  P({
    id: 'ss-qf3d5', group: G_EARLY, name: '2.Qf3, longer: chase the queen and castle', req: ['ss-qf3'],
    moves: 'e4 c5 Qf3 Nc6 Bc4 e6 c3 Nf6 d3 d5 exd5 exd5 Bb3 Bg4 Qe3+ Be7', from: 11,
    why: {
      exd5: 'Take back and attack the bishop again.',
      Bg4: 'Attack the queen. White has to move her a second time.',
      Be7: 'Block the check. Now you can castle.',
    },
    quiz: {
      before: 'Bg4', q: 'White\'s queen stands on f3. How do you win time?', mark: ['f3', 'g4'],
      ok: ['...Bg4, attacking the queen', 'Right. The knight on f6 guards your bishop, and the queen has to move.'],
      bad: [['Nd4', '...Nd4, attacking the queen with a knight', 'The pawn on c3 takes your knight.'],
        ['c4', '...c4, attacking the bishop', 'White takes the pawn with dxc4, and after ...dxc4 the bishop takes the second one.']],
    },
    plan: {
      text: 'You have a pawn on d5, two knights and two bishops in the game. White has only the queen and one bishop. Castle and bring a rook to e8, opposite the queen on e3. If the queen goes to f4 or g3 instead, attack her again with ...Bd6. If White plays h3, first move the bishop back to h5. The typical mistake is to play slowly now: use your lead before White castles.',
      q: 'What do you do next?', a: ['Castle, and then bring a rook to e8', 'Trade the bishop on g4 for a pawn', 'Push pawns with ...g5 and ...h5'],
    },
  }),
  P({
    id: 'ss-qh5d5', group: G_EARLY, name: '2.Qh5, longer: ...d5 and castle', req: ['ss-qh5'],
    moves: 'e4 c5 Qh5 e6 Bc4 Nc6 Nf3 Nf6 Qh4 d5 exd5 exd5 Bb5 Be7 O-O O-O', from: 9,
    why: {
      d5: 'The pawn break. It attacks the bishop on c4.',
      exd5: 'Take back. Your bishop on c8 gets an open line.',
      Be7: 'Get ready to castle. The bishop also stands between your king and the open e-file.',
      'O-O': 'Castle. You have a pawn in the centre, and White\'s queen stands badly on h4.',
    },
    quiz: {
      before: 'd5', q: 'The queen went to h4. Which move takes the centre with an attack?', mark: ['c4', 'd5', 'h4'],
      ok: ['...d5, attacking the bishop', 'Right. The pawn on e6 guards d5, and the bishop has to move.'],
      bad: [['b5', '...b5, attacking the bishop', 'Nothing guards that pawn: White\'s bishop takes it.'],
        ['Ne5', '...Ne5, attacking the bishop', 'Nothing guards that square: White\'s knight takes your knight.']],
    },
    plan: {
      text: 'You are ahead: the pawn on d5 holds the centre, and White moved the queen twice. Next bring the bishop from c8 to f5 or g4, and a rook to e8. Look every move whether your knight on f6 can jump away and let the bishop on e7 attack the queen on h4. The typical mistake is to trade queens too quickly: White\'s queen has few good squares.',
      q: 'Your knight leaves f6. What happens to the queen on h4?', a: ['The bishop on e7 attacks her', 'She is pinned', 'Nothing changes'],
    },
  }),
  P({
    id: 'ss-qxd4', group: G_D4, name: '2.d4 and 3.Qxd4, longer: the bishop goes to b7', req: ['ss-d4'],
    moves: 'e4 c5 d4 cxd4 Qxd4 Nc6 Qd1 g6 Nc3 Bg7 Nf3 Nf6 Bc4 O-O O-O d6 h3 b6', from: 11,
    why: {
      Nf6: 'Develop and attack e4.',
      'O-O': 'Castle. Your king is safe, and your rook guards f7.',
      d6: 'Stop White from pushing e5, and open the way for your bishop on c8.',
      b6: 'Make a square for the bishop on b7. It will look at e4 when your knight leaves c6.',
    },
    quiz: {
      before: 'd6', q: 'White castled. What is your next quiet move?', mark: ['c8', 'd6', 'e5'],
      ok: ['...d6, guarding e5', 'Right. White cannot push e5 now, and your bishop on c8 gets a way out.'],
      bad: [['Nxe4', '...Nxe4, the fork trick', 'After Nxe4 d5 the bishop takes on d5, and the queen on d1 guards it. You are a whole knight down.'],
        ['b5', '...b5, attacking the bishop', 'Nothing guards that pawn: White\'s bishop or knight takes it.']],
    },
    plan: {
      text: 'You have your whole set-up, and White\'s d-pawn is gone. Play ...Bb7 and bring a rook to c8. The c-file is half-open: your own c-pawn is gone, so your rook looks down it at White\'s pawn on c2. The typical mistake is to push pawns in front of your king: your play is on the c-file.',
      q: 'Where does your rook belong in this position?', a: ['On the half-open c-file', 'On the h-file', 'On the a-file, where it is now'],
    },
  }),
  P({
    id: 'ss-morra', group: G_D4, name: '2.d4 cxd4 3.c3: the gambit, take the pawn', req: ['ss-d4'],
    moves: 'e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 g6 Bc4 Bg7 O-O d6 Qb3 Na5 Bb5+ Bd7', from: 5,
    why: {
      dxc3: 'Take the pawn. White gives it to develop fast. An offer like this is called a gambit.',
      Nc6: 'Develop, as always.',
      g6: 'The same set-up works here too.',
      Bg7: 'Put the bishop on its square. The king wants to castle soon.',
      d6: 'Stop the push e5.',
      Na5: 'A fork: the knight attacks the queen on b3 and the bishop on c4.',
      Bd7: 'Block the check and develop. You are still a pawn up.',
    },
    quiz: {
      before: 'Na5', q: 'The queen and the bishop both attack f7. What is the best answer?', mark: ['b3', 'c4', 'f7'],
      ok: ['...Na5, attacking the queen and the bishop', 'Right. White has to look after two pieces at once.'],
      bad: [['e6', '...e6, closing the bishop\'s line', 'Often good, but here the pawn on d6 gets weak: a rook comes to d1 and a bishop to f4, and both attack it.'],
        ['Ne5', '...Ne5, attacking the bishop', 'White takes your knight with his. After you take back, Bxf7+ wins a pawn, and your king cannot castle any more.']],
    },
    plan: {
      text: 'You are a pawn up, and White has faster pieces. If White takes on d7, take back with the queen. Then play ...Nf6, castle, and trade pieces. If White plays 9.Bxf7+, answer ...Kf8, not ...Kd7: your knight still attacks the queen and your king attacks the bishop. The typical mistake is to grab a second pawn.',
      q: 'You are a pawn up. What helps you?', a: ['Castle and trade pieces', 'Take one more pawn with the queen', 'Push the pawns that guard your king'],
    },
  }),
  P({
    id: 'ss-nxc6', group: G_D4, name: 'Open centre: 5.Nxc6 bxc6', req: ['ss-trunk'],
    moves: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nxc6 bxc6 Nc3 Bg7 Bc4 Nf6 O-O O-O Re1 d6 h3 Nd7', from: 9,
    why: {
      bxc6: 'Take back towards the centre. You get the b-file for your rook, and the pawn on c6 guards d5.',
      Bg7: 'The same set-up. The bishop looks at the knight on c3.',
      Nf6: 'Develop and attack e4.',
      'O-O': 'Castle. Your king is safe.',
      d6: 'Stop White from pushing e5.',
      Nd7: 'Open the long diagonal for your bishop. The knight can go to e5 or c5.',
    },
    quiz: {
      before: 'bxc6', q: 'White took your knight on c6. What do you do?', mark: ['c6', 'd8'],
      ok: ['...bxc6, taking back with the b-pawn', 'Right. You take towards the centre, and your queen is safe.'],
      bad: [['Bg7', '...Bg7, developing first', 'The knight on c6 attacks your queen. White simply takes her.'],
        ['Qb6', '...Qb6, moving the queen away', 'White\'s knight steps back to safety, and you are a whole knight down.']],
    },
    plan: {
      text: 'You have a strong bishop on g7 and more pawns near the centre. Bring a rook to b8, where it attacks the pawn on b2, and bring the knight from d7 to e5 or c5. The typical mistake is to take back on c6 with the d-pawn: White trades queens, and your king cannot castle any more.',
      q: 'Where does your rook on a8 go?', a: ['To b8, on the half-open b-file', 'To a6, in front of the pawns', 'It stays, and the king goes to h8'],
    },
    trap: {
      start: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 Nxc6 bxc6 Nc3 Bg7 Bc4 Nf6', moves: 'e5 Ng4 Qxg4 d5',
      text: 'If White chases your knight with 8.e5, do not go back: play ...Ng4. The knight attacks e5: after 9.O-O or 9.Bf4 take the pawn with ...Nxe5. If White answers Qxg4, ...d5 attacks the queen with your bishop and White\'s bishop with your pawn, and you win a piece back.',
    },
  }),
  P({
    id: 'ss-bc4main', group: G_D4, name: 'Open centre: 7.Bc4 O-O 8.O-O and the fork trick ...Nxe4', req: ['ss-trunk'],
    moves: T + ' Bc4 O-O O-O Nxe4 Nxc6 bxc6 Nxe4 d5 Bd3 dxe4 Bxe4 Be6', from: 13,
    why: {
      'O-O': 'Castle first. The bishop on c4 looks at f7, and your rook guards it now.',
      Nxe4: 'The fork trick. You give the knight for a moment, and your pawn goes to d5 and attacks two pieces.',
      bxc6: 'Take the knight. Your other knight is still attacked, but you win a piece back next.',
      d5: 'The fork: one pawn attacks the bishop on c4 and the knight on e4.',
      dxe4: 'Take the knight. White takes the pawn back with his bishop, and then the material is equal.',
      Be6: 'Develop. The bishop looks at a2, and your queen and rooks get open lines.',
    },
    quiz: {
      before: 'Nxe4', q: 'White castled. Only the knight on c3 guards the e4 pawn. What works now?', mark: ['c4', 'd5', 'e4'],
      ok: ['...Nxe4, the fork trick', 'Right. After Nxe4 comes ...d5, a fork, and you get the piece back.'],
      bad: [['e5', '...e5, attacking the knight', 'It leaves weak squares on d6 and d5: no pawn of yours can guard them. White\'s knight jumps to b5 and looks at d6.'],
        ['b5', '...b5, attacking the bishop', 'White takes the pawn, and you have nothing for it.']],
    },
    plan: {
      text: 'The centre is open and all your pieces have lines. White can take the pawn with Bxc6: then play ...Rb8, and your rook and your bishops attack White\'s pawns. The trick can work when White has played Bc4 and only a knight guards e4. First check that the bishop cannot simply take on d5. The typical mistake is to play it after White has played f3: then a pawn guards e4.',
      q: 'What makes the fork trick work?', a: ['The push ...d5 attacks a bishop and a knight', 'The knight on e4 gives check', 'White\'s king cannot castle'],
    },
  }),
  P({
    id: 'ss-f3', group: G_D4, name: 'Open centre: 7.f3 O-O 8.Qd2 d5!', req: ['ss-trunk'],
    moves: T + ' f3 O-O Qd2 d5 exd5 Nxd5 Nxd5 Qxd5 Nxc6 Qxc6 O-O-O Bf5', from: 13,
    why: {
      'O-O': 'Castle. White wants to castle on the other side and attack your king.',
      d5: 'The pawn break in one move. White has not castled yet, so open the centre now.',
      Nxd5: 'Take the pawn back.',
      Qxd5: 'Take back with the queen. No white knight is left on c3 to chase her.',
      Qxc6: 'Take the knight. The material is equal, and your bishops have open lines.',
      Bf5: 'Attack c2, right beside White\'s king. The queen and the bishop work together.',
    },
    quiz: {
      before: 'd5', q: 'White has not castled yet and prepares an attack. What is the best answer?', mark: ['d5', 'e1'],
      ok: ['...d5, opening the centre', 'Right. When the enemy king is still in the middle, open the centre.'],
      bad: [['Nxe4', '...Nxe4, the fork trick', 'It works only when White has a bishop on c4 and no pawn on f3. Here fxe4 just wins a knight.'],
        ['Nh5', '...Nh5, putting the knight on the edge', 'White castles and pushes g4: the knight on the edge has to run back.']],
    },
    plan: {
      text: 'Your queen and your bishop look at c2, and your bishop on g7 looks at b2. Both squares are next to White\'s king. Bring your rooks to c8 and d8. If White guards with c3, go on in the same way. The typical mistake is to wait with ...d5 until White has castled and pushes his pawns at your king.',
      q: 'Where do your pieces attack?', a: ['The squares c2 and b2, beside White\'s king', 'The pawn on h2', 'The pawn on g2'],
    },
  }),
  P({
    id: 'ss-bb5', group: G_QUIET, name: '2.Nf3 Nc6 3.Bb5: let White take, you get two bishops', req: ['ss-trunk'],
    moves: 'e4 c5 Nf3 Nc6 Bb5 g6 Bxc6 bxc6 O-O Bg7 d3 d6 c3 Nf6 Re1 O-O h3 e5', from: 5,
    why: {
      g6: 'Do not fear the trade on c6. Go on with your set-up.',
      bxc6: 'Take back towards the centre. You have two bishops now, and White has only one.',
      Bg7: 'The bishop gets its diagonal.',
      d6: 'Guard c5 and e5 and open the way for the bishop on c8.',
      Nf6: 'Develop and attack e4.',
      'O-O': 'Castle. Your king is safe.',
      e5: 'Take space and make it hard for White to push d4.',
    },
    quiz: {
      before: 'bxc6', q: 'White took your knight on c6. What do you do?', mark: ['c6'],
      ok: ['...bxc6, taking back with the b-pawn', 'Right. You take towards the centre, and you have two bishops.'],
      bad: [['Bg7', '...Bg7, developing first', 'White\'s bishop goes back, and you are a whole knight down.'],
        ['Qb6', '...Qb6, attacking the bishop', 'The bishop simply goes back. Take it now, while it stands there.']],
    },
    plan: {
      text: 'You have doubled pawns, two pawns on the same file, on c5 and c6. They are not weak here: they guard the squares b4, d4, b5 and d5. Bring a rook to e8, play ...h6, and keep your two bishops. If White does not take on c6, go on with ...Bg7, ...Nf6 and castling. The typical mistake is to be afraid of doubled pawns and to move the knight away from c6.',
      q: 'What did you get for your doubled pawns?', a: ['Two bishops and more pawns near the centre', 'An extra pawn', 'An open h-file'],
    },
  }),
  P({
    id: 'ss-c3', group: G_QUIET, name: '2.c3: answer with ...d5 at once', req: ['ss-trunk'],
    moves: 'e4 c5 c3 d5 exd5 Qxd5 d4 Nc6 Nf3 Nf6 Be2 e6 O-O cxd4 cxd4 Be7 Nc3 Qd6', from: 3,
    why: {
      d5: 'White wants d4 with two centre pawns. Break the centre first.',
      Qxd5: 'Take back. White cannot chase your queen with Nc3: his own pawn stands on c3.',
      Nc6: 'Develop and attack d4 once more.',
      Nf6: 'Develop. In this line you do not play ...g6: you attack d4 with quick pieces.',
      e6: 'Open the way for the bishop on f8 and guard your queen on d5.',
      cxd4: 'Now trade. White takes back with the c-pawn.',
      Be7: 'Develop and get ready to castle.',
      Qd6: 'The knight attacks your queen, so step back. From d6 she looks at d4.',
    },
    quiz: {
      before: 'Nc6', q: 'White pushed d4. How do you go on?', mark: ['d4', 'd5'],
      ok: ['...Nc6, attacking d4', 'Right. You develop, and your knight and queen both look at d4.'],
      bad: [['Bg4', '...Bg4, attacking the queen', 'Nothing guards that square: White\'s queen takes the bishop.'],
        ['c4', '...c4, taking space', 'You stop attacking d4. White\'s centre is safe now, and he attacks your pawn on c4 with b3.']],
    },
    plan: {
      text: 'White\'s d4 pawn is an isolated pawn: no white pawn stands on the files beside it, so only pieces can guard it. Castle, play ...b6 and ...Bb7, and bring a rook to d8 against it. If Nb5 attacks your queen, go back to d8 with her. If White pushes 3.e5, play ...Nc6 and ...Bf5, and only then ...e6. If White plays 2.Nf3 Nc6 3.c3, answer with ...d5 too. The typical mistake is to go on with ...g6 against everything: here ...d5 is quicker.',
      q: 'What is an isolated pawn?', a: ['A pawn with no friendly pawn on the files beside it', 'A pawn that has not moved yet', 'A pawn that stands next to the king'],
    },
  }),
  P({
    id: 'ss-d3', group: G_QUIET, name: '2.d3: the quiet set-up', req: ['ss-trunk'],
    moves: 'e4 c5 d3 Nc6 Nf3 g6 Be2 Bg7 O-O Nf6 Nc3 O-O Be3 d6 h3 e5', from: 3,
    why: {
      Nc6: 'The same second move as always.',
      g6: 'The same set-up against every quiet move.',
      Bg7: 'The bishop has a free line: White has no pawn on d4.',
      Nf6: 'White\'s bishop does not look at f7, so the knight goes to its normal square.',
      'O-O': 'Castle. Your king is safe.',
      d6: 'Guard c5, which the bishop on e3 attacks, and open the way for the bishop on c8.',
      e5: 'Take your share of the centre and stop White from pushing d4.',
    },
    quiz: {
      before: 'd6', q: 'White\'s bishop came to e3. What does it attack, and what do you do?', mark: ['c5', 'e3'],
      ok: ['...d6, guarding c5', 'Right. Look what a new piece attacks, and guard it.'],
      bad: [['e5', '...e5, taking the centre', 'You forgot the pawn on c5: White\'s bishop takes it and attacks your rook on f8.'],
        ['Ng4', '...Ng4, attacking the bishop', 'The bishop leaves with a pawn: Bxc5.']],
    },
    plan: {
      text: 'You have a good share of the centre. Next bring the bishop from c8 to e6, and guard the pawn on c5 with ...b6. Then prepare the push ...d5 or ...f5. Against 2.c4, or against g3 and Bg2, build the same set-up. The typical mistake is to forget the c5 pawn when a bishop comes to e3.',
      q: 'Which pawn must you guard when White\'s bishop comes to e3?', a: ['The c5 pawn', 'The h7 pawn', 'The b7 pawn'],
    },
  }),
  P({
    id: 'ss-f4', group: G_QUIET, name: '2.f4: ...e6, ...Nge7 and ...d5', req: ['ss-trunk'],
    moves: 'e4 c5 f4 Nc6 Nf3 g6 Bc4 Bg7 O-O e6 d3 Nge7 Nc3 d5 Bb3 O-O', from: 3,
    why: {
      Nc6: 'The same second move as always.',
      g6: 'The same set-up. It also stops White\'s push f5 for a while.',
      Bg7: 'Put the bishop on the long diagonal.',
      e6: 'White has a bishop on c4: close its line to f7.',
      Nge7: 'Develop. The knight helps ...d5 and guards f5.',
      d5: 'The pawn break. It attacks the bishop on c4.',
      'O-O': 'Castle. White\'s attack in front of your king has not started, and you have the centre.',
    },
    quiz: {
      before: 'e6', q: 'White has a pawn on f4 and a bishop on c4. What is your answer?', mark: ['c4', 'f4', 'f7'],
      ok: ['...e6, closing the bishop\'s line', 'Right. It guards f5 too, and it prepares ...d5.'],
      bad: [['e5', '...e5, attacking f4', 'It opens the f-file for White: after fxe5 Nxe5 Nxe5 Bxe5 he takes on f7 with check.'],
        ['b5', '...b5, attacking the bishop', 'Nothing guards that pawn: White\'s bishop takes it.']],
    },
    plan: {
      text: 'You are castled and you have a pawn on d5. If White takes on d5, take back with the pawn or the knight. If White pushes e5, your knight on e7 goes to f5. Then play ...b6 and bring out the bishop from c8. The typical mistake is to answer f4 with ...e5: it only opens White\'s lines.',
      q: 'White pushes e5. Which square does your knight on e7 get?', a: ['f5', 'g8', 'c8'],
    },
  }),
];

export const SS_ORDER = SS_PIECES.map(p => p.id);
