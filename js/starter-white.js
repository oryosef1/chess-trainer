// The starter repertoire for White: 1.e4, for a player of about 800 to 1400 (docs/specs/2026-12-22-starter-repertoire.md). Simple, principled, little theory:
// the Italian Game (c3 and d4, or the calm d3), the Petrov and the Philidor, the Alapin against the Sicilian, the Advance against the French and
// the Caro-Kann, and the main line against the Scandinavian. Every move, wrong quiz option and line end is checked with Stockfish
// (tools/check.py js/starter-white.js SW_PIECES w --sf --depth 18 --ends). Same shape as WPIECES in js/white.js.
import { piece as P } from './starter-make.js';

const G_IT = 'The Italian Game: 3.Bc4', G_E5 = 'Other replies to 1...e5', G_SIC = 'Against the Sicilian (1...c5)', G_FR = 'Against the French (1...e6)',
  G_CK = 'Against the Caro-Kann (1...c6)', G_SC = 'Against the Scandinavian (1...d5)';
const T = 'e4 e5 Nf3 Nc6 Bc4';

export const SW_PIECES = [
  P({
    id: 'sw-trunk', group: G_IT, name: 'The start: 1.e4 e5 2.Nf3 Nc6 3.Bc4', moves: T, from: 0,
    why: {
      e4: 'Take space in the centre and open lines for your queen and your bishop.',
      Nf3: 'Develop a knight and attack the e5 pawn at once.',
      Bc4: 'Put the bishop on its best diagonal. It aims at f7, the weakest square in Black\'s camp.',
    },
    quiz: {
      before: 'Nf3', q: 'Black answered 1...e5. Which move develops a piece and attacks the e5 pawn?', mark: ['e5'],
      ok: ['Nf3, attacking e5 with the knight', 'Right. The knight comes out with a threat, so Black has to use his move to defend e5.'],
      bad: [['Qh5', 'Qh5, attacking e5 and f7', 'The queen comes out too early. After ...Nc6 Black attacks it with a developing move and you lose time.'],
        ['f4', 'f4, the King\'s Gambit', 'It is sharp and it weakens your own king. It needs a lot of theory, and the starter repertoire keeps things simple.']],
    },
    plan: {
      text: 'Develop your pieces, castle, and play c3 and d4 to take the centre. Black\'s third move decides the line: 3...Bc5, 3...Nf6, 3...d6 and 3...Nd4 each have a piece next.',
      q: 'Why does the bishop go to c4?', a: ['It aims at f7, which only the king defends', 'It attacks Black\'s queen', 'It protects the pawn on e4'],
    },
  }),
  P({
    id: 'sw-gp', group: G_IT, name: 'Giuoco Piano: 3...Bc5 4.c3 Nf6 5.d4', req: ['sw-trunk'],
    moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Bxd2+ Nbxd2 d5', from: 5,
    why: {
      c3: 'Prepare d4. With a pawn on c3 you can take back on d4 with a pawn and keep a big centre.',
      d4: 'Strike in the centre while Black\'s king is still in the middle.',
      cxd4: 'Take back with the c-pawn, so your pawns stay on d4 and e4.',
      Bd2: 'Block the check with the bishop. You trade it off next and keep a healthy position.',
      Nbxd2: 'Take back with the knight. It develops a piece and guards e4, and your other knight guards d4.',
    },
    quiz: {
      before: 'c3', q: 'Black\'s bishop is on c5, aiming at f2. You want to play d4. What is the first step?', mark: ['c3', 'd4'],
      ok: ['c3, getting ready for d4', 'Right. With c3 you can play d4, and after ...exd4 take back with a pawn and keep a strong centre.'],
      bad: [['Ng5', 'Ng5, attacking f7', 'The knight on g5 is not protected: ...Qxg5 simply wins it.'],
        ['Nxe5', 'Nxe5, taking the pawn', '...Nxe5, and now Black\'s knight attacks your bishop. If you play d4, ...Nxc4 takes the bishop and you are a piece down.']],
    },
    plan: {
      text: 'Your plan is the big centre: c3, then d4. After 6...Bb4+ you block with 7.Bd2 and trade bishops. If Black takes on e4 instead (7...Nxe4) or plays 4...d6, each has its own piece.',
      q: 'After ...exd4, how do you take back?', a: ['With the c-pawn (cxd4), keeping a pawn centre', 'With the knight (Nxd4)', 'With the queen (Qxd4)'],
    },
  }),
  P({
    id: 'sw-gp-bd2', group: G_IT, name: 'Giuoco Piano: 7.Bd2 Bxd2+ 8.Nbxd2 d5 9.exd5', req: ['sw-gp'],
    moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Bxd2+ Nbxd2 d5 exd5 Nxd5 Qb3 Nce7 O-O O-O Rfe1', from: 15,
    why: {
      exd5: 'Take the pawn and open the e-file. Black will want it back.',
      Qb3: 'Attack the knight on d5 and the b7 pawn together.',
      'O-O': 'Castle. Your king is safe and the rook can go to e1.',
      Rfe1: 'Put the rook on the open e-file, against the knight on e7 and the king.',
    },
    quiz: {
      before: 'Qb3', q: 'Black recaptured on d5 with the knight. Which move attacks that knight and b7 at the same time?', mark: ['d5', 'b7', 'b3'],
      ok: ['Qb3, hitting d5 and b7', 'Right. Black must keep both guarded, and he gets no time for ...Nxd4 or ...Bg4.'],
      bad: [['Bb3', 'Bb3, retreating the bishop', '...Qe7+ comes with a check, and you cannot castle without a loss of time. Your bishop on c4 was fine.'],
        ['Bxd5', 'Bxd5, taking the knight', '...Qxd5 and Black\'s queen stands well in the centre, where it attacks d4. You have given up your good bishop for nothing.']],
    },
    plan: {
      text: 'The position is level and healthy. Castle, put your rooks on the e-file and d1, and watch your d4 pawn: it is the base of your centre. The typical mistake is to grab a pawn and leave d4 loose.',
      q: 'Which pawn is the base of your centre here?', a: ['d4', 'e4', 'b2'],
    },
  }),
  P({
    id: 'sw-gp-nxe4', group: G_IT, name: 'Giuoco Piano: 7.Bd2 Nxe4 8.Bxb4 Nxb4 9.Bxf7+', req: ['sw-gp'],
    moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Nxe4 Bxb4 Nxb4 Bxf7+ Kxf7 Qb3+ d5 Ne5+ Kf6 f3', from: 13,
    why: {
      Bxb4: 'Take the bishop that gave check. Black\'s knight on e4 has no support.',
      'Bxf7+': 'Take the pawn with check. Black\'s king has to take, and then it is out in the open.',
      'Qb3+': 'Check, and the queen also hits the knight on b4.',
      'Ne5+': 'Another check. The knight jumps into the centre and Black\'s king has to move again.',
      f3: 'Attack the knight on e4 and keep your pieces together. Black\'s king is exposed.',
    },
    quiz: {
      before: 'Bxb4', q: 'Black took the e4 pawn instead of trading bishops. What now?', mark: ['b4', 'e4', 'd2'],
      ok: ['Bxb4, winning the bishop first', 'Right. After ...Nxb4 you have Bxf7+ and Qb3+ and Black\'s king is exposed.'],
      bad: [['Qe2', 'Qe2, pinning the knight', '...d5! hits your bishop and Black keeps the extra pawn and the better position.'],
        ['Nc3', 'Nc3, attacking the knight', '...Nxd2 Qxd2 Bxc3 Qxc3 and Black trades everything and keeps the extra pawn.']],
    },
    plan: {
      text: 'Black\'s king has come out to f7 and f6 and has lost its pawn cover. Keep making threats (Qb3+, Ne5+, f3) and bring your rooks to e1 and c1. The typical mistake is to relax: keep the checks coming.',
      q: 'Why is Black\'s king in danger after the checks?', a: ['It is in the open, with no pawns around it', 'It has castled long', 'It is protected by the queen'],
    },
  }),
  P({
    id: 'sw-gp-d6', group: G_IT, name: 'Giuoco Piano: 4...d6 5.d4 exd4 6.cxd4 Bb6', req: ['sw-gp'],
    moves: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 d6 d4 exd4 cxd4 Bb6 Nc3 Nf6 h3 O-O O-O', from: 7,
    why: {
      d4: 'The same plan: take the centre with a pawn.',
      cxd4: 'Take back with the c-pawn and keep your pawn centre.',
      Nc3: 'Develop and guard e4. Your pawn centre is strong.',
      h3: 'Stop ...Bg4, which would pin your knight, and make a hole for your king.',
      'O-O': 'Castle. You have a big centre and a safe king.',
    },
    quiz: {
      before: 'Nc3', q: 'Black\'s bishop went back to b6. How do you build on your big centre?', mark: ['d4', 'e4', 'c3'],
      ok: ['Nc3, developing and guarding e4', 'Right. Your pieces come out and the pawn centre stays safe.'],
      bad: [['e5', 'e5, pushing the pawn', '...dxe5 dxe5 Qxd1+ trades queens and your centre has gone.'],
        ['Bxf7+', 'Bxf7+, checking the king', '...Kxf7 and you have given a bishop for one pawn. Black\'s king gets away safely.']],
    },
    plan: {
      text: 'You have the bigger centre. Castle, play h3, then Re1 and Bg5 or Bb3 and e5 when it is ready. If Black takes ...Nxe4, answer Nxe4 d5 and Bxd5. The typical mistake is to push e5 too early and lose the pawn.',
      q: 'What do you do with a big pawn centre?', a: ['Develop, castle, and push only when you are ready', 'Push all the pawns at once', 'Trade them off'],
    },
  }),
  P({
    id: 'sw-it-d6', group: G_IT, name: 'Italian: 3...d6 4.Nc3 Bg4 5.h3 Bh5 6.Nxe5 (Legal\'s mate)', req: ['sw-trunk'],
    moves: 'e4 e5 Nf3 Nc6 Bc4 d6 Nc3 Bg4 h3 Bh5 Nxe5 Nxe5 Qxh5 Nxc4 Qb5+ c6 Qxc4', from: 5,
    why: {
      Nc3: 'Develop and guard e4. Now watch d5 too: this knight can jump there.',
      h3: 'Ask the bishop a question: take on f3 or go back. If it goes to h5, a trick appears.',
      Nxe5: 'A real tactic. If ...Bxd1, Bxf7+ Ke7 Nd5 is mate. If ...Nxe5, Qxh5 wins the bishop back and you are a pawn up.',
      Qxh5: 'Take the bishop. Now the queen and the bishop both hit f7.',
      'Qb5+': 'Check, and the queen also attacks the knight on c4: a fork.',
      Qxc4: 'Win the knight. You are a clean pawn up.',
    },
    quiz: {
      before: 'Nxe5', q: 'Black\'s bishop went back to h5. Your knight on f3 is pinned. Is there a tactic?', mark: ['e5', 'h5', 'f7'],
      ok: ['Nxe5!, giving up the queen', 'Right. ...Bxd1 runs into Bxf7+ Ke7 Nd5 mate, and ...Nxe5 Qxh5 leaves you a pawn up.'],
      bad: [['Be2', 'Be2, breaking the pin', 'Safe, but you miss a chance to win a pawn with a big advantage.'],
        ['d3', 'd3, protecting e4', 'Solid, but ...Nf6 and Black is fine. The tactic Nxe5 was much better.']],
    },
    plan: {
      text: 'You are a pawn up with a good position. Castle, play d3 and develop. Trade pieces when you can: one extra pawn is enough to win the endgame. Remember the pattern: queen sacrifice, then two bishop and knight checks.',
      q: 'In Legal\'s trap, why can White give up the queen?', a: ['Bxf7+ and Nd5 give mate first', 'The queen was attacked anyway', 'Black has no rooks'],
    },
    trap: {
      start: 'e4 e5 Nf3 Nc6 Bc4 d6 Nc3 Bg4 h3 Bh5 Nxe5', moves: 'Bxd1 Bxf7+ Ke7 Nd5#',
      text: 'Legal\'s mate: if Black grabs the queen with ...Bxd1?, Bxf7+ Ke7 Nd5 is mate. Your two knights and your bishop do all the work.',
    },
  }),
  P({
    id: 'sw-it-nd4', group: G_IT, name: 'Italian: 3...Nd4 4.Nxd4 exd4 5.O-O (Blackburne trap)', req: ['sw-trunk'],
    moves: 'e4 e5 Nf3 Nc6 Bc4 Nd4 Nxd4 exd4 O-O Nf6 Re1 d6 c3 dxc3 Nxc3 Be7 d4 O-O', from: 5,
    why: {
      Nxd4: 'Take the knight. Do not grab the pawn on e5: that is the trap.',
      'O-O': 'Castle. Black\'s d4 pawn is weak and your lead in development is big.',
      Re1: 'Put the rook on the e-file. Black\'s king is still there.',
      c3: 'Open the position and attack the pawn on d4.',
      Nxc3: 'Take back with a developing move.',
      d4: 'Take the centre. You are clearly ahead in development.',
    },
    quiz: {
      before: 'Nxd4', q: 'Black played ...Nd4, a trap. Which capture is right?', mark: ['d4', 'e5'],
      ok: ['Nxd4, trading knights', 'Right. After ...exd4 you castle and Black\'s d4 pawn is a target.'],
      bad: [['Nxe5', 'Nxe5, grabbing the pawn', '...Qg5! attacks e5 and g2. After 5.Nxf7?? Qxg2 you are lost, and after 5.Bxf7+ Kd8 Black wins a piece for two pawns.'],
        ['Bxf7+', 'Bxf7+, taking a pawn with check', '...Kxf7 Nxd4 exd4 and you have given a bishop for a pawn.']],
    },
    plan: {
      text: 'Castle, play Re1 and c3, and open the centre. Black\'s knight trade left him behind in development. The typical mistake: grabbing the e5 pawn with the knight. ...Qg5 then attacks e5 and g2, and Black is better.',
      q: 'What happens if you play Nxe5 instead of Nxd4?', a: ['...Qg5! attacks e5 and g2', 'Nothing, you win a pawn', 'Black must resign'],
    },
    trap: {
      start: 'e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5', moves: 'Qg5 Nxf7 Qxg2 Rf1 Qxe4+ Be2 Nf3#',
      text: 'The Blackburne Shilling: if you grab 4.Nxe5? Black plays ...Qg5!. After 5.Nxf7?? Qxg2 6.Rf1 Qxe4+ 7.Be2 Nf3 is mate. Take 4.Nxd4 instead.',
    },
  }),
  P({
    id: 'sw-tk-d3', group: G_IT, name: 'Two Knights: 3...Nf6 4.d3 Bc5 5.c3 d6 6.O-O', req: ['sw-trunk'],
    moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 c3 d6 O-O O-O Re1 a6 Bb3 Ba7 Nbd2', from: 5,
    why: {
      d3: 'A calm move: it guards e4, opens your bishop and avoids all the sharp theory.',
      c3: 'Prepare d4 and give your bishop the b3 square.',
      'O-O': 'Castle. Your king is safe and your plan is clear.',
      Re1: 'Support e4 with the rook. Now d4 is a threat.',
      Bb3: 'Keep the bishop on the diagonal, before ...b5 or ...Na5 attacks it.',
      Nbd2: 'Bring the last knight out, towards f1 and g3 or c4.',
    },
    quiz: {
      before: 'd3', q: 'Black played 3...Nf6, attacking e4. You want a calm, solid game. What is the move?', mark: ['e4', 'd3'],
      ok: ['d3, guarding e4 and keeping it simple', 'Right. The pawn on e4 is safe, your bishop stays on c4 and you can build your position slowly.'],
      bad: [['O-O', 'O-O, castling at once', '...Nxe4 and the pawn is gone. After Re1 d5 Black has an easy game and you have lost your small edge.'],
        ['Nc3', 'Nc3, developing', '...Nxe4 Nxe4 d5 and Black gets an easy, equal game. d3 keeps e4 safe and keeps it simple.']],
    },
    plan: {
      text: 'Castle, play Re1, c3 and Nbd2 and then a slow plan: Nf1-g3, or d4 when Black is not ready. There is no hurry. The typical mistake is to attack too soon and leave e4 loose.',
      q: 'What is the idea of 4.d3?', a: ['A calm, safe move that guards e4', 'To win a pawn at once', 'To trade queens'],
    },
  }),
  P({
    id: 'sw-tk-d5', group: G_IT, name: 'Two Knights: 4.d3 d5 5.exd5 Nxd5 6.O-O Be7 7.Re1', req: ['sw-tk-d3'],
    moves: 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 d5 exd5 Nxd5 O-O Be7 Re1 O-O Nxe5 Nxe5 Rxe5 Nb6 Bb3', from: 7,
    why: {
      exd5: 'Take the pawn. Black has to recapture with the knight.',
      'O-O': 'Castle first. Black\'s e5 pawn is the next target.',
      Re1: 'Aim the rook at e5, which is now attacked twice.',
      Nxe5: 'Take the pawn: it is attacked by the knight and the rook and defended only once.',
      Rxe5: 'Take the knight back with the rook. You are a pawn up.',
      Bb3: 'Save the bishop from the attack and keep it on the diagonal.',
    },
    quiz: {
      before: 'Nxe5', q: 'Black castled and left the e5 pawn guarded once, and you attack it twice. What do you play?', mark: ['e5', 'e1', 'f3'],
      ok: ['Nxe5, winning a pawn', 'Right. After ...Nxe5 Rxe5 you are a pawn up, and the knight on d5 still hangs a little.'],
      bad: [['Bxd5', 'Bxd5, trading the bishop', 'Equal. You let a free pawn go.'],
        ['c3', 'c3, building the centre', 'Black plays ...f6 or ...Bf6 and e5 is safe. You missed the chance.']],
    },
    plan: {
      text: 'Count attackers and defenders on e5: two against one wins a pawn. Then keep it simple: trade pieces, and keep your king safe. The typical mistake is to stop counting and not take on e5.',
      q: 'Why does Nxe5 work here?', a: ['The pawn is attacked twice and defended once', 'The pawn is pinned', 'The pawn is not defended at all'],
    },
  }),
  P({
    id: 'sw-petrov', group: G_E5, name: 'Petrov: 2...Nf6 3.Nxe5 d6 4.Nf3 Nxe4 5.d4 d5 6.Bd3', req: ['sw-trunk'],
    moves: 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Nc6 O-O Be7 c4 Nb4', from: 3,
    why: {
      Nxe5: 'Take the pawn. Black should not take on e4 at once, because of Qe2.',
      Nf3: 'Retreat. Black\'s ...d6 attacked your knight, and the knight is safe here.',
      d4: 'Take the centre. Black\'s knight on e4 is far from home.',
      Bd3: 'Develop with a threat to the knight on e4 and keep the position simple.',
      'O-O': 'Castle. Your king is safe, and Black\'s knight on e4 has little support.',
      c4: 'Attack the d5 pawn, which holds up Black\'s knight on e4.',
    },
    quiz: {
      before: 'Nxe5', q: 'Black answered 2...Nf6, the Petrov. Which move is best?', mark: ['e5', 'f6'],
      ok: ['Nxe5, taking the pawn', 'Right. The knight takes e5, and Black cannot simply recapture: ...Nxe4 runs into Qe2.'],
      bad: [['Nc3', 'Nc3, developing', 'Safe, but ...Nc6 defends e5 and the game is equal. The pawn on e5 was free to take.'],
        ['Qe2', 'Qe2, guarding e4', 'Black defends e5 with ...Nc6, and your queen blocks your own bishop on f1.']],
    },
    plan: {
      text: 'After the knight retreats to f3, Black takes on e4. You play d4, Bd3 and castle. The position is calm and equal, and you have the first move. The typical mistake is to try to keep the extra pawn: the knight has to go back to f3.',
      q: 'After 3.Nxe5, what do you play against 3...d6?', a: ['Nf3, retreating the knight', 'Nxf7, a sacrifice', 'd4, protecting the knight'],
    },
  }),
  P({
    id: 'sw-petrov-nc6', group: G_E5, name: 'Petrov: 6...Nc6 7.O-O Be7 8.c4 Nb4 9.Be2', req: ['sw-petrov'],
    moves: 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Nc6 O-O Be7 c4 Nb4 Be2 O-O Nc3 Bf5 a3', from: 15,
    why: {
      Be2: 'Retreat the bishop: the knight on b4 attacked it, and you want to keep it.',
      Nc3: 'Attack the knight on e4 and bring a new piece into the game.',
      a3: 'Kick the knight on b4. It has to leave a good square.',
    },
    quiz: {
      before: 'Nc3', q: 'You have castled, and so has Black. Which move develops a piece and attacks the knight on e4?', mark: ['e4', 'c3'],
      ok: ['Nc3, attacking the knight on e4', 'Right. The knight on e4 is attacked, and ...Nxc3 bxc3 gives you a strong pawn centre.'],
      bad: [['Bg5', 'Bg5, developing the bishop', 'The bishop on g5 is not protected: ...Nxg5 simply wins it.'],
        ['Re1', 'Re1, a quiet developing move', '...Bf5 and the knight on e4 is safe. Nc3 is the way to attack it.']],
    },
    plan: {
      text: 'You have more space. Keep pressure on d5, develop with Nc3 and attack the knight on e4. After a3 Black takes ...Nxc3 and you recapture bxc3: you have a strong pawn centre. Typical mistake: pushing c4 and then leaving the c4 pawn without support.',
      q: 'What is your trump in this position?', a: ['More space in the centre', 'More pieces', 'A passed pawn'],
    },
  }),
  P({
    id: 'sw-petrov-nxe4', group: G_E5, name: 'Petrov: 3...Nxe4? 4.Qe2 (the queen trap)', req: ['sw-petrov'],
    moves: 'e4 e5 Nf3 Nf6 Nxe5 Nxe4 Qe2 Qe7 Qxe4 d6 d4 dxe5 dxe5 Nc6 Bb5 Bd7 Nc3', from: 5,
    why: {
      Qe2: 'Attack the knight on e4 and threaten Nc6+ with a discovered check.',
      Qxe4: 'Take the knight. Your own knight on e5 is now pinned and will fall, but you stay a pawn up.',
      d4: 'Defend the knight on e5. Black will take it, and you take back with this pawn.',
      dxe5: 'Take back with the pawn: it keeps the queen on the e-file and you stay a pawn up.',
      Bb5: 'Pin the knight on c6. It cannot move without exposing the king.',
      Nc3: 'Develop the last knight. You are a pawn up and ahead in development.',
    },
    quiz: {
      before: 'Qe2', q: 'Black took the e4 pawn at once. What is your best move?', mark: ['e4', 'e5', 'e2'],
      ok: ['Qe2, attacking the knight', 'Right. The knight on e4 is attacked, and ...Nf6?? loses the queen to Nc6+.'],
      bad: [['Nc3', 'Nc3, attacking the knight', '...Qe7! attacks your knight on e5 and guards his own, and the game is only equal.'],
        ['d4', 'd4, protecting the knight', '...d6 and the knight on e5 has to go back to f3. Black is fine.']],
    },
    plan: {
      text: 'You are a pawn up, so trade pieces and keep your king safe. Black\'s typical mistake is 4...Nf6??: Nc6+ is a discovered check and the queen goes.',
      q: 'After 4.Qe2, what wins the queen if Black plays 4...Nf6?', a: ['Nc6+, a discovered check', 'Qxe5', 'Nxf7'],
    },
    trap: {
      start: 'e4 e5 Nf3 Nf6 Nxe5 Nxe4 Qe2', moves: 'Nf6 Nc6+ Be7 Nxd8',
      text: 'The Petrov trap: after 3...Nxe4? 4.Qe2, if Black plays 4...Nf6?? then 5.Nc6+ is a discovered check and wins his queen (5...Be7 6.Nxd8).',
    },
  }),
  P({
    id: 'sw-phil', group: G_E5, name: 'Philidor: 2...d6 3.d4 Nf6 4.Nc3 Nbd7 5.Bc4', req: ['sw-trunk'],
    moves: 'e4 e5 Nf3 d6 d4 Nf6 Nc3 Nbd7 Bc4 Be7 O-O O-O a4 c6 Re1 a5 h3', from: 3,
    why: {
      d4: 'Strike in the centre. Black\'s pawn on e5 has to be dealt with.',
      Nc3: 'Develop and guard e4. Black\'s ...Nf6 attacked it.',
      Bc4: 'Put the bishop on the strongest diagonal, against f7.',
      'O-O': 'Castle: your king is safe and your rook comes to e1.',
      a4: 'Stop ...b5 and keep Black cramped.',
      Re1: 'Support the pawn on e4 and the centre.',
      h3: 'Make room for your king and stop ...Bg4.',
    },
    quiz: {
      before: 'd4', q: 'Black played 2...d6, the Philidor, which defends e5 with a pawn. How do you fight for the centre?', mark: ['d4', 'e5'],
      ok: ['d4, challenging the centre', 'Right. Black has to make a decision about the e5 pawn now, and you have more space.'],
      bad: [['Bc4', 'Bc4, aiming at f7', 'Black plays ...Be6 and trades your bishop, or ...Nf6 and you have lost time. The centre first.'],
        ['d3', 'd3, a quiet move', 'Too slow. Black gets a free game with ...Nf6 and ...Be7.']],
    },
    plan: {
      text: 'You have more space. Castle, play a4 and Re1, and keep e4 well protected. If Black plays ...exd4, take back with the queen or the knight. Do not rush e5: only push it when your pieces are ready. The typical mistake: swapping the centre pawns and then losing the pawn on e4.',
      q: 'What is the aim of a4 in the Philidor?', a: ['To stop ...b5 and keep Black cramped', 'To attack the king', 'To trade the rook'],
    },
  }),
  P({
    id: 'sw-phil-exd4', group: G_E5, name: 'Philidor: 3...exd4 4.Nxd4 Nf6 5.Nc3 Be7 6.Be2', req: ['sw-phil'],
    moves: 'e4 e5 Nf3 d6 d4 exd4 Nxd4 Nf6 Nc3 Be7 Be2 O-O O-O Re8 f4 Bf8 Bf3 c6 Re1', from: 5,
    why: {
      Nxd4: 'Take back with the knight. It stands well in the centre.',
      Nc3: 'Develop and guard e4.',
      Be2: 'Develop, ready to castle.',
      'O-O': 'Castle. Your king is safe.',
      f4: 'Make a big pawn centre and gain space.',
      Bf3: 'Support e4, and aim at the long diagonal.',
      Re1: 'Support e4 and prepare to push the centre.',
    },
    quiz: {
      before: 'Nxd4', q: 'Black took on d4. What do you play?', mark: ['d4', 'f3'],
      ok: ['Nxd4, with the knight', 'Right. Your knight lands on a great central square and you keep your pawn structure.'],
      bad: [['Qxd4', 'Qxd4, with the queen', '...Nc6 attacks the queen and Black gets a free move for development.'],
        ['Bc4', 'Bc4, ignoring the pawn', 'You leave Black\'s pawn on d4. ...Nf6 attacks e4 and he has an easy game.']],
    },
    plan: {
      text: 'You have a bit more space. Castle, play f4 or Bf3 and Re1, and keep e4 safe. The typical mistake is to push e5 too early: ...dxe5 and Black wins a pawn.',
      q: 'After 3...exd4 how should you take back?', a: ['With the knight (Nxd4)', 'With the queen', 'With the bishop'],
    },
  }),
  P({
    id: 'sw-al-d5', group: G_SIC, name: 'Alapin: 2.c3 d5 3.exd5 Qxd5 4.d4 Nf6 5.Nf3', req: ['sw-trunk'],
    moves: 'e4 c5 c3 d5 exd5 Qxd5 d4 Nf6 Nf3 Bg4 Be2 e6 O-O Nc6 Be3 cxd4 cxd4 Be7 Nc3 Qd6 h3', from: 1,
    why: {
      c3: 'The Alapin: a quiet move that prepares d4 and avoids all the sharp Sicilian theory.',
      exd5: 'Take the pawn. Black usually takes back with the queen.',
      d4: 'Take the centre and attack the pawn on c5.',
      Nf3: 'Develop and guard the pawn on d4.',
      Be2: 'Develop and unpin the knight on f3.',
      'O-O': 'Castle. Your king is safe.',
      Be3: 'Develop the last bishop and guard d4.',
      cxd4: 'Take back with the pawn: you keep your pawn on d4 and a healthy structure.',
      Nc3: 'Attack the queen with a developing move.',
      h3: 'Ask the bishop on g4 what it wants to do.',
    },
    quiz: {
      before: 'd4', q: 'Black took on d5 with the queen. How do you fight for the centre?', mark: ['d4', 'c5'],
      ok: ['d4, taking the centre', 'Right. It attacks c5 and gives your pieces free squares.'],
      bad: [['Be2', 'Be2, getting ready to castle', '...Qxg2 wins a pawn and attacks the rook on h1. The g2 pawn needs care.'],
        ['Qa4+', 'Qa4+, a check', '...Nc6 or ...Bd7 and Black develops with tempo, while your queen has left the game.']],
    },
    plan: {
      text: 'Play d4, develop your pieces, castle, and take back on d4 with the c-pawn, which gives you a pawn centre. Attack Black\'s queen with Nc3 when you can. The typical mistake is to push d5 or e5 too early.',
      q: 'What do you do against 2...d5 in the Alapin?', a: ['Take on d5, then play d4', 'Push e5', 'Ignore it'],
    },
  }),
  P({
    id: 'sw-al-nf6', group: G_SIC, name: 'Alapin: 2...Nf6 3.e5 Nd5 4.d4 cxd4 5.Nf3', req: ['sw-al-d5'],
    moves: 'e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 Nc6 cxd4 d6 Bc4 Nb6 Bb5 dxe5 Nxe5 Bd7', from: 3,
    why: {
      e5: 'Chase the knight away from f6 and take space.',
      d4: 'Take the centre, and the pawn on c5 must decide.',
      Nf3: 'Develop and guard the pawn on e5. You will take back on d4 next.',
      cxd4: 'Take back and keep a pawn centre.',
      Bc4: 'Attack the knight on d5 and aim at f7.',
      Bb5: 'Pin the knight on c6 against the king and keep the initiative.',
      Nxe5: 'Take the pawn with the knight, which also attacks c6 and f7.',
    },
    quiz: {
      before: 'e5', q: 'Black attacked your e4 pawn with 2...Nf6. What do you do?', mark: ['e4', 'f6', 'e5'],
      ok: ['e5, chasing the knight', 'Right. The knight has to move, and you gain space.'],
      bad: [['Nf3', 'Nf3, developing', '...Nxe4 and Black has won a pawn: the knight on f3 does not guard e4.'],
        ['d4', 'd4, taking the centre', '...Nxe4 and Black has won a pawn: d4 does not guard e4, and ...cxd4 comes next.']],
    },
    plan: {
      text: 'You have a space advantage: e5 and d4. Develop, take back on d4 with the c-pawn and keep the pawns connected. The typical mistake is to push e5 and then lose the pawn: keep it guarded.',
      q: 'What does 3.e5 do?', a: ['Gains space and chases the knight', 'Wins a pawn', 'Opens the c-file'],
    },
  }),
  P({
    id: 'sw-fr', group: G_FR, name: 'French Advance: 3.e5 c5 4.c3 Nc6 5.Nf3 Qb6 6.a3', req: ['sw-trunk'],
    moves: 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 c4 Nbd2 Na5 Be2 Bd7 O-O', from: 1,
    why: {
      d4: 'Take the full centre. The French gives you space for free.',
      e5: 'The Advance: gain space and take the f6 square away from Black\'s knight.',
      c3: 'Support d4 with a pawn, so ...cxd4 is met by cxd4.',
      Nf3: 'Defend d4 and e5.',
      a3: 'Prepare b4, and stop ...Bb4+ and ...Nb4.',
      Nbd2: 'Bring the knight into the game. It guards e4 and b3.',
      Be2: 'Develop and get ready to castle.',
      'O-O': 'Castle. Your king is safe, and you have more space.',
    },
    quiz: {
      before: 'a3', q: 'Black\'s queen on b6 hits b2 and d4. Which move is best?', mark: ['b6', 'b2', 'd4'],
      ok: ['a3, preparing b4', 'Right. b4 will gain space on the queenside, and Black\'s pieces lose the b4 square.'],
      bad: [['Be3', 'Be3, protecting d4', '...Qxb2 wins a pawn and your queenside is a mess.'],
        ['dxc5', 'dxc5, taking the pawn', '...Bxc5 and Black\'s bishop is active while your e5 pawn has lost its support.']],
    },
    plan: {
      text: 'Your plan: b4 if Black allows it, then Be2 and castle. Black attacks d4 with ...Qb6, ...Nc6 and ...Nge7-f5. Keep d4 protected. The pawn chain d4-e5 gives you space and chances on the kingside.',
      q: 'Which pawn is the base of your chain?', a: ['d4', 'e5', 'a3'],
    },
  }),
  P({
    id: 'sw-fr-bd7', group: G_FR, name: 'French Advance: 5...Bd7 6.Be2 Nge7 7.Na3', req: ['sw-fr'],
    moves: 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Bd7 Be2 Nge7 Na3 cxd4 cxd4 Nf5 Nc2 Be7 O-O O-O Bd3', from: 9,
    why: {
      Be2: 'Develop. The bishop stays flexible.',
      Na3: 'Bring the knight to c2, where it supports d4.',
      cxd4: 'Take back with the c-pawn and keep a pawn centre.',
      Nc2: 'Guard d4 and e3. The knight is safe here.',
      'O-O': 'Castle. Your king is safe.',
      Bd3: 'Attack the knight on f5 and keep the bishop active.',
    },
    quiz: {
      before: 'Na3', q: 'Black is putting pressure on d4. Which move helps you hold it?', mark: ['b1', 'a3', 'c2', 'd4'],
      ok: ['Na3, heading for c2', 'Right. The knight reaches c2, where it guards d4 and e3 and is out of the way.'],
      bad: [['b4', 'b4, grabbing space', '...cxb4 cxb4 Nxb4 and Black has simply won a pawn.'],
        ['Be3', 'Be3, guarding d4', 'The bishop is in the way of your knight and ...Nf5 attacks it with tempo.']],
    },
    plan: {
      text: 'Keep the d4 pawn protected, castle, and trade Black\'s good knight on f5 with Bd3. The typical mistake is to leave d4 attacked once too often.',
      q: 'Why does the knight go to c2?', a: ['It guards d4', 'It attacks the king', 'It blocks the bishop'],
    },
  }),
  P({
    id: 'sw-ck', group: G_CK, name: 'Caro-Kann Advance: 3.e5 Bf5 4.Nf3 e6 5.Be2', req: ['sw-trunk'],
    moves: 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 Ne7 O-O Nd7 c4 h6 Nc3 dxc4 Bxc4 Ng6', from: 1,
    why: {
      d4: 'Take the full centre. The Caro-Kann is a solid defence, so build your own space.',
      e5: 'The Advance: take space and cramp Black\'s pieces.',
      Nf3: 'Develop, and guard d4 and e5.',
      Be2: 'Develop and get ready to castle.',
      'O-O': 'Castle. Your king is safe.',
      c4: 'Attack the d5 pawn and open the centre while you are ahead in development.',
      Nc3: 'Develop with a threat on d5.',
      Bxc4: 'Take back with the bishop. It is active there and aims at e6.',
    },
    quiz: {
      before: 'e5', q: 'Black played 2...d5 against your pawn on e4. Which move keeps your space?', mark: ['e4', 'd5', 'e5'],
      ok: ['e5, the Advance', 'Right. You keep your space and Black\'s bishop has to decide where to go.'],
      bad: [['exd5', 'exd5, the Exchange', '...cxd5 and the position is symmetrical and dull: you give up your space.'],
        ['Nc3', 'Nc3, defending e4', '...dxe4 Nxe4 and Black\'s pieces are all free. The Advance is more testing.']],
    },
    plan: {
      text: 'You have a space advantage. Develop with Nf3, Be2 and castle, then open the position with c4 and Nc3. The typical mistake is to play h4 or g4 too early and weaken your own king.',
      q: 'What is the main idea of the Advance?', a: ['Take space and cramp Black', 'Win a pawn', 'Trade queens'],
    },
  }),
  P({
    id: 'sw-sc', group: G_SC, name: 'Scandinavian: 2...Qxd5 3.Nc3 Qa5 4.d4', req: ['sw-trunk'],
    moves: 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 Bf5 Bd2 c6 Bc4 e6 Qe2 Bb4 O-O-O', from: 1,
    why: {
      exd5: 'Take the pawn. If Black takes back with the queen at once, it comes out early.',
      Nc3: 'Develop with a gain of time against the queen.',
      d4: 'Take the centre.',
      Nf3: 'Develop.',
      Bd2: 'Develop, and unpin the knight on c3: the queen on a5 lines up with your king.',
      Bc4: 'Develop the bishop on its best diagonal.',
      Qe2: 'Guard the bishop on c4 and get ready to castle long.',
      'O-O-O': 'Castle long. Your king is safe, and the rook joins the game on the d-file.',
    },
    quiz: {
      before: 'Nc3', q: 'Black took back on d5 with the queen. How do you use that?', mark: ['d5', 'b1'],
      ok: ['Nc3, hitting the queen', 'Right. You develop and gain time. The queen has to move again.'],
      bad: [['Be2', 'Be2, getting ready to castle', '...Qxg2 and Black wins a pawn: the g2 pawn was guarded only by the bishop, and h1 is attacked too.'],
        ['Qf3', 'Qf3, offering a queen trade', 'Your queen takes the best square of your own knight, and ...Nf6 gives Black an easy game.']],
    },
    plan: {
      text: 'Castle (often long) and look for Nd5 or Ne5, hitting Black\'s queen and f7. Black\'s queen is a target for a long time. The typical mistake is to leave g2 hanging when the queen comes back to d5.',
      q: 'Why is Bd2 useful here?', a: ['It breaks the pin of the queen on your knight', 'It attacks the queen', 'It protects f2'],
    },
  }),
  P({
    id: 'sw-sc-nf6', group: G_SC, name: 'Scandinavian: 2...Nf6 3.d4 Nxd5 4.c4 Nb6', req: ['sw-sc'],
    moves: 'e4 d5 exd5 Nf6 d4 Nxd5 c4 Nb6 Nf3 g6 Nc3 Bg7 Be3 O-O Be2 Nc6 h3', from: 3,
    why: {
      d4: 'Take the centre. Black\'s knight takes back on d5, and you get a good game with more space.',
      c4: 'Attack the knight on d5 and take more space.',
      Nf3: 'Develop and guard d4.',
      Nc3: 'Develop and add a guard to d5 and e4.',
      Be3: 'Develop the bishop and guard d4.',
      Be2: 'Develop and get ready to castle.',
      h3: 'Stop ...Bg4 and make a safe square for your bishop.',
    },
    quiz: {
      before: 'd4', q: 'Black played 2...Nf6 and wants the pawn back. You are a pawn up for a moment. How do you play?', mark: ['d4', 'd5'],
      ok: ['d4, taking the centre', 'Right. Black has to win the pawn back with ...Nxd5, and then c4 kicks the knight again.'],
      bad: [['Nc3', 'Nc3, developing', '...Nxd5 and Black has an easy game. d4 is the more useful move.'],
        ['c4', 'c4, defending the pawn', 'It holds the pawn for a moment, but ...e6 or ...c6 gives Black a comfortable game, and you have no centre. d4 is more useful.']],
    },
    plan: {
      text: 'You have more space: d4 and c4. Develop with Nf3, Nc3, Be2 and castle. The typical mistake is to push d5 too early: it opens the diagonal of Black\'s bishop on g7.',
      q: 'Why can you play c4?', a: ['It attacks the knight and gains space', 'It wins a pawn', 'It protects the king'],
    },
  }),
];

// the order the pieces are learned in: the Italian first, then the other answers to 1...e5, then the other first moves
export const SW_ORDER = SW_PIECES.map(p => p.id);
