// The second reader (tests/coachcheck.mjs) over the coach's words: every sentence printed for the kept positions is proved on the board, and the
// reader itself is held to a list of sentences known to be false, each on a position where an earlier version of the words, or a near miss, said it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { coachWhy, coachBetter } = await import('../js/coachwords.js');
const { check } = await import('./coachcheck.mjs');
const { BOXES } = await import('./coach-fixture.mjs');
const { CAUSES, causeArgs } = await import('./cause-fixture.mjs');
const causeRead = (k, kind, lines) => { const x = causeArgs(k); return check({ ...x, fen: x.fenBefore, kind, lines }); };
const read = (k, kind, lines) => check({ ...BOXES[k], fen: BOXES[k].fenBefore, kind, lines });

test('every sentence of the kept positions is proved', () => {
  for (const [k, x] of Object.entries(BOXES)) for (const [kind, lines] of [['why', coachWhy(x).lines], ['better', coachBetter(x)]])
    assert.deepEqual(read(k, kind, lines).wrong, [], `${k} ${kind}`);
});

const FALSE = [
  // [position, box, the sentences, what must be found]
  ['R7', 'why', ['exd5 loses no material, but there was something to win here: look at the captures and checks first.'], /does lose material/], // (the knight it takes is paid back with a bishop)
  ['P1', 'why', ['After Rdg5, your bishop on d6 can be taken.', 'He captures it with Qxe6+, and the line wins him a bishop for a pawn.'], /does not take it/],
  ['P1', 'why', ["Your bishop on e6 was already under attack, and Rdg5 didn't deal with it.", 'He captures it with Qxe6+, and the line wins him a rook.'], /but the board shows/],
  ['P2', 'why', ['After Bxc3, his line wins him a queen for a rook.'], /but the board shows/],
  ['P4', 'why', ['Nxe4 wins a bishop and a pawn.'], /while the retry is open/],
  ['P4', 'why', ['After Qh5+, his line wins him a pawn.', 'There was a pawn to win.'], /cannot read/],
  ['P5', 'why', ['His best answer is Be7; you are still losing, and now by more.'], /his best answer is Bf5/],
  ['P5', 'why', ['His best answer is Bf5, and after it you are losing, instead of about equal.'], /you were losing/],
  ['P7', 'why', ['In the line after Bxf3, your pawns are doubled, on a7 and a6.'], /doubled/],
  ['P5', 'why', ['I found no single clear reason. Best for him is Be7: you are still losing, and now by more.'], /his best answer is Bf5/],
  ['P5', 'why', ['His best answer is Bf5; you are still losing, and now by more.', 'I found no single clear reason. Best for him is Bf5: you are still losing, and now by more.'], /no reason, beside one/],
  ['P8', 'better', ['Bg7 keeps your rook on a8 safe.'], /keeps your rook on a8/],
  ['R2', 'why', ['The line wins him a queen.'], /but the board shows/],
  ['R7', 'why', ['After exd5, Qxd5+ is a double attack: it hits your knight on c5 and king on d7.'], /is not there/],
  ['R8', 'why', ['After Kg8, Nxc7+ is a pawn fork: it hits your rook on e8 and rook on a8.'], /does not make a pawn fork/],
  ['R4b', 'why', ['The line wins him two pawns.'], /pieces are named in a line with a new queen|but the board shows|no quiet end/],
  ['S1', 'why', ['The line wins him eight pawns.'], /cannot read the amount|no quiet end|but the board shows/],
  ['S2', 'why', ['He answers Qa3, and later Qxd1 takes your queen on d1.', 'The line wins him a queen for a pawn.'], /only traded/], // (his queen is taken back)
  ['K6', 'why', ['After c6 you can no longer castle.'], /castl|the move played is/],
  ['N58', 'why', ['The line wins him three pawns.'], /but the board shows/], // (the line stops on a capture whose answer is not shown)
  ['N6', 'why', ['After Bc5, your knight on c2 can be taken.'], /nothing is won on c2/], // (a bishop guards it: that is only a trade)
  ['N26', 'why', ['After Kd7 you can no longer castle.'], /castl/], // (the best line walks the king to d7 too)
  ['N5', 'better', ['Qd2 wins a pawn.'], /comes out at 0/], // (he takes one back)
  ['N16', 'why', ['The line wins him a rook.'], /but the board shows/],
  ['N34', 'better', ['Rxd2+ takes his bishop with check.'], /it does not/],
  ['N40', 'better', ['Rd1 gives your king an escape square.'], /the better move is g3/],
  ['N45', 'better', ['It takes away his idea: Bxd5 is no longer possible.'], /still possible/],
  ['K6', 'why', ['He answers Qg6, and later Rxd3 takes your bishop on d3.'], /Rxd3/], // (half of a trade)
  ['T5', 'why', ['He answers Re8+, and then Qxe8+ takes your rook on e8.', 'The line wins him a rook.'], /only takes back/], // (the rook he wins is the one on d5)
  ['T42', 'why', ['He answers Be6, and later fxg6 takes your pawn on g6.', 'The line wins him a pawn.'], /only takes back/], // (the pawn he wins is the one on b3)
  // the quiet reasons
  ['U3', 'why', ['There was something to win here, and it starts with a quiet move, not with a capture or a check.'], /nothing is won in the best line/],
  ['U1', 'better', ['There was something to win here, and it starts with a quiet move, not with a capture or a check.'], /a hint after the retry/],
  ['U9', 'why', ['There was something to win here, and no capture or check starts it: look for a move that attacks one of his pieces.'], /attacks no piece/],
  ['U2', 'why', ['There was a move here that gains time: it attacks one of his pieces, and he has to spend a move on it.'], /./], // (only g5 attacks a piece: it would give the move away)
  ['U4', 'why', ['In the line after Qa4, your king comes under fire: he gives check with Qf6+ and later with Qh4+.'], /then or later/],
  ['U8', 'why', ['There was something to win here, and it starts with a quiet move, not with a capture or a check.'], /./], // (after the move he is lost: what it allows is the point)
  ['U6', 'why', ['In the line after Kd6, your king comes under fire: he gives check with Rxh7 and then with h5.'], /not his checks/],
  ['U6', 'why', ['In the line after Kd6, his passed pawn gets as far as h6.'], /no passed pawn there/],
  ['U7', 'why', ['There was a chance here to get a passed pawn going: in the best line it reaches your seventh rank.'], /it reaches 6/],
  ['U8', 'why', ['In the line after f5, the queens come off while he is ahead in material: with fewer pieces left, that counts for more.'], /./], // (dropped: true, and not the reason)
  ['K7', 'why', ['The line wins him two knights for a rook.'], /./], // (the line stops in the middle)
];
test('a false or unreadable sentence is found', () => {
  for (const [k, kind, lines, what] of FALSE) assert.match(read(k, kind, lines).wrong.join('\n'), what, `${k}: ${lines.join(' ')}`);
});

test('a quiet reason that is true and not the point is found', () => {
  const as = (k, { mine, reply }, line) => { const { fenBefore: fen, uci, me, mine: m, reply: r } = BOXES[k]; return check({ fen, uci, me, mine: { ...m, ...mine }, reply: { ...r, ...reply }, kind: 'why', lines: [line] }).wrong.join(); };
  const WIN = 'There was something to win here, and it starts with a quiet move, not with a capture or a check.', FIRE = 'In the line after Qa4, your king comes under fire: he gives check with Qf6+ and then with Qh4+.';
  assert.equal(as('U2', {}, WIN), ''); assert.equal(as('U4', {}, FIRE), '');
  assert.match(as('U2', { reply: { v: 60 } }, WIN), /stands worse after the move/);
  assert.match(as('U2', { mine: { pv: 'g8h8 h4g3 h8g8 g3h4 g7g5 h4g3 g5g4 g3h4 g4f3 g2f3 d6e7 h1g1'.split(' ') } }, WIN), /the win comes at half-move/);
  assert.match(as('U4', { reply: { v: 420 } }, FIRE), /the checks cost him only/);
});

test('every sentence of the cause examples is proved', () => {
  for (const k of Object.keys(CAUSES)) { const x = causeArgs(k); for (const [kind, lines] of [['why', coachWhy(x).lines], ['better', coachBetter(x)]]) assert.deepEqual(causeRead(k, kind, lines).wrong, [], `${k} ${kind}`); }
});

const FALSE_CAUSES = [
  // shut off: a piece that is not in the way, a square he does not go to, a man that did not stand there
  ['block1', ['Your knight on d7 shuts your queen on b6 off from e6.', 'Now Ne6 is safe for him, and it attacks your pawn on g7.'], /d7 is not between b6 and e6/],
  ['block1', ['Your knight on d7 shuts your bishop on c8 off from f5.', 'Now Ne6 is safe for him, and it attacks your pawn on g7.'], /he does not move to f5/],
  ['block2', ['Your knight on d7 shuts your queen on d8 off from your knight on d6.', 'Now Qxd6 wins a pawn.'], /no knight of mine stays on d6/],
  // a skewer: the smaller piece in front, a piece that is not behind
  ['skewer1', ['After Kg4, Qg2+ is a skewer: it hits your queen on g8, and your king on g4 is behind it.'], /no skewer|not on one line/],
  ['skewer1', ['After Kg4, Qg2+ is a skewer: it hits your king on g4, and your rook on g8 is behind it.'], /a piece of the skewer is not there/],
  // a missed chance: the wrong way to look, the wrong amount, and a move that does lose material
  ['already1', ['Be7 loses no material, but there was something to win here, and it starts with a quiet move.'], /a capture or a check/],
  ['already1', ['You missed Qxa2: it takes his pawn.'], /named while the retry is open/],
  ['guard1', ['Qxd6 loses no material, but there was something to win here: look at the captures and checks first.'], /does lose material/],
  // "now it attacks" of a man that piece attacked before it moved
  ['attackedBefore', ['Nxe2+ is an even trade, but he takes back with Qxe2, and now his queen attacks your knight on c2.'], /was attacked by that piece already/],
  // "now he can" of an answer he plays against the better move too; the man taken, named wrong
  ['openedAnyway', ['Your queen on f4 was standing in the way of his bishop on g5.', 'Now he can play Bxd2.'], /against the better move too/],
  ['openedTakes', ['Your knight on f3 was standing in the way of his queen on g4.', 'Now he can play Qxe2, taking your rook.'], /he takes no rook/],
  // already: what was not there before, or is stopped by nothing
  ['alreadyNot', ['He could already play Rxb7 before your move, attacking your knight on c6.'], /does not attack|nothing to win/],
  ['already1', ['He could already play c4 before your move, attacking your bishop on e7.'], /no bishop on e7 before your move/],
  ['already1', ['c4 was already possible before your move.'], /takes nothing/],
  ['already1', ['Be7 does nothing about it.'], /about what/],
  ['already2', ['It is a knight fork: it hits your rook on d8 and queen on e7.'], /in the air/],
  // pinned: a man that is free, or one that is not the pinner
  ['pinnedNot', ['He answers fxe5.', 'Your pawn on d6 cannot take back: it is pinned to your king by his rook on d1.'], /a piece is not there|not pinned|does not look|I can take back/],
  ['pinned1', ['He answers Qxg6.', 'Your pawn on h7 cannot take back: it is pinned to your king by his bishop on c4.'], /I can take back|not pinned|does not look|not there/],
  ['pinned2', ['He answers Bxa6.'], /is not said/],
  // helped: a trade that is not even, a threat that costs nothing or is not there, a check that is not there
  ['tradeNot', ['Rxf6 is an even trade, but he takes back with gxf6, and now his pawn attacks your bishop on g5.'], /no even trade/],
  ['tradeEqual', ['Bxc3 is an even trade, but he takes back with Qxc3, and now his queen attacks your queen on a5.'], /can take something as big/],
  ['chase1', ['d5 attacks his knight, but it moves with gain: Na5 attacks your rook on e1.'], /does not threaten/],
  ['chase1', ['d5 attacks his bishop, but it moves with gain: Na5 attacks your queen on b3.'], /no bishop of his/],
  ['trade1', ['Nxd5 is check, but he blocks it with cxd5.'], /no check is blocked/],
  // left a job: a man or a square it did not guard, a line it was not in, a price that is not the line's
  ['guard1', ['Your queen on d3 was guarding your knight on c3.'], /nothing is won on c3/],
  ['guard1', ['Your queen on d3 was guarding your bishop on c4.', 'Now he can take it: O-O first, then Nxc4.'], /does not take it then/],
  ['guard2', ['Your pawn on f7 was guarding your pawn on e6.', 'Now Qxe6+ wins a rook.'], /a rook/],
  ['square1', ['Your pawn on f2 was guarding e3.'], /does not move to e3/],
  ['square2', ['Your queen on d3 was guarding c4.', 'Now Qc4 is safe for him, with check.'], /no check/],
  ['opened1', ['Your bishop on d3 was standing in the way of his rook on f3.'], /no move of a rook from f3/],
  ['opened1', ['Now he can play Rxd7+.'], /what opened/],
  ['openedNot', ['Your knight on f3 was standing in the way of his bishop on g4.', 'Now he can play Bxe2.'], /can simply be taken/],
  // the castle: a step that gives nothing up; a pawn that does not queen there
  ['castle2', ['After Bg7 you can no longer castle.'], /castling/],
  ['runner', ['He answers Nb3+, and his pawn becomes a queen.'], /no pawn of his queens there/],
  // the second look: the win that was missed is small beside the loss, or comes all the same; the hint that leaves one move
  ['missSmall', ['Qe4+ loses no material, but there was something to win here: look at the captures and checks first.'], /does not explain a loss/],
  ['missLater', ['Rh2+ loses no material, but there was something to win here: look at the captures and checks first.'], /it was not missed/],
  ['missNow', ['Bxa8 loses no material, but there was something to win here, and it starts with a quiet move.'], /it was not missed|gets as much/],
  ['oneLook', ['Qc7 loses no material, but there was something to win here: look at the captures and checks first.'], /gives the better move away/],
  // a line shut off where the reason is another
  ['shutOpened', ['Your knight on d1 shuts your rook on f1 off from your rook on a1.', 'Now Bxa1 wins a rook.'], /opened by the move/],
  ['shutSkewer', ['Your king on e5 shuts your rook on h5 off from a5.', 'Now he can play Ra5+, and the line wins him a rook.'], /it is a skewer|is a skewer/],
  ['shutTraded', ['Your king on g1 shuts your rook on h1 off from your queen on f1.', 'He captures it with Qxf1+, and the line wins him a rook.'], /only traded/],
];
test('a false cause is found', () => {
  for (const [k, lines, what] of FALSE_CAUSES) assert.match(causeRead(k, 'why', lines).wrong.join('\n'), what, `${k}: ${lines.join(' ')}`);
});

test('three sentences are too many', () => assert.match(read('P5', 'why', Array(3).fill('His best answer is Bf5; you are still losing, and now by more.')).wrong.join(), /more than two/));

test('a true small point while the line loses real material misleads', () => {
  const lone = coachWhy(BOXES.P6).lines.slice(0, 1); // the attack on the queen, without the queen and the rook that go
  assert.match(read('P6', 'why', lone).wrong.join(), /a small point is named/);
});

test('a loss that is there and not said is reported', () => assert.equal(read('P6', 'why', ['His best answer is Nf3, and after it you are losing.']).silent, true));
