// The coach's two-sentence words (js/coachwords.js): each fact on a position that has it and on a near miss that does not, the two boxes on
// positions with their engine lines (tests/coach-fixture.mjs), and Hebrew for every sentence. That every sentence is true: tests/coachcheck.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { positionFact, coachWhy, coachBetter, HINT, QUIET_WIN, QUIET_HIT, TEMPO } = await import('../js/coachwords.js');
const { HE } = await import('../js/i18n-he.js');
const { HE_COACH } = await import('../js/i18n-he-coach.js');
const { mask } = await import('../js/i18n.js');
const { keepsPlaceholders } = await import('./he-ph.mjs');
const { BOXES } = await import('./coach-fixture.mjs');
const { causeArgs } = await import('./cause-fixture.mjs');
const { cause } = await import('../js/cause.js');

const L = (...pv) => ({ pv });
const said = []; // every sentence the tests saw, for the Hebrew test
const keep = s => { [].concat(s).filter(Boolean).forEach(x => said.push(x)); return s; };
const fact = (fenBefore, uci, reply, best) => keep(positionFact({ fenBefore, uci, me: 'w', reply: L(...reply), best: L(...best) }));
const boxes = x => ({ why: keep(coachWhy(x).lines).join(' '), better: keep(coachBetter(x)).join(' ') });
const box = Object.fromEntries(Object.entries(BOXES).map(([k, x]) => [k, boxes(x)]));

test('castling lost: said when the better move keeps it, not when both give it up', () => {
  const fen = '3qk3/8/8/8/8/8/PPP2PPP/3QK2R w K - 0 10';
  assert.equal(fact(fen, 'e1f1', ['d8d7', 'd1d2', 'd7d6', 'd2d3'], ['e1g1', 'd8d7', 'd1d2']), 'After Kf1 you can no longer castle.');
  assert.equal(fact(fen, 'e1f1', ['d8d7', 'd1d2', 'd7d6', 'd2d3'], ['e1e2', 'd8d7', 'd1d2']), '');
});

test('an outpost for his knight, and none when a pawn of yours can still chase it', () => {
  const reply = ['c6d4', 'g1f1', 'g8f8', 'f1e1'], best = ['c3e2', 'g8f8', 'g1f1'];
  assert.equal(fact('6k1/pp3ppp/2n5/2p5/4P3/2N5/PP3PPP/6K1 w - - 0 20', 'a2a3', reply, best),
    'In the line after a3, his knight stands on d4, and none of your pawns can chase it away.');
  assert.equal(fact('6k1/pp3ppp/2n5/2p5/4P3/2N5/PPP2PPP/6K1 w - - 0 20', 'a2a3', reply, best), '');
});

test('the pawn in front of your king gone, only with the queens on', () => {
  const reply = ['h7h6', 'g1h1', 'g8h7', 'h1g1'];
  assert.equal(fact('3q2k1/5ppp/8/8/8/5b2/5PPP/3Q2K1 w - - 0 20', 'g2f3', reply, ['d1f3', 'h7h6', 'g1f1']),
    'After gxf3, your king has lost the pawn from g2 that covered it.');
  assert.doesNotMatch(fact('3r2k1/5ppp/8/8/8/5b2/5PPP/3R2K1 w - - 0 20', 'g2f3', reply, ['d1d8', 'g8h7', 'g1f1']), /covered/);
});

test('an isolated pawn, and not one with a neighbour left', () => {
  const reply = ['e7c5', 'e1e2', 'e8e7', 'e2d3'], best = ['e1e2', 'e8d7', 'e2d3', 'd7c6'];
  assert.equal(fact('4k3/4b3/8/2p5/3P4/4P3/8/4K3 w - - 0 30', 'd4c5', reply, best),
    'After dxc5, your pawn on e3 is left with no pawn beside it to protect it.');
  assert.doesNotMatch(fact('4k3/4b3/8/2p5/3P4/4P3/5P2/4K3 w - - 0 30', 'd4c5', reply, best), /e3 is left/);
});

test('an isolated pawn that only moves to another file is no news, and a passed pawn that only walks on is not a new one', () => {
  const black = (fenBefore, uci, reply, best) => keep(positionFact({ fenBefore, uci, me: 'b', reply: L(...reply), best: L(...best) }));
  assert.doesNotMatch(black('r4b1r/2k3pp/1pn2p2/3Bpb2/8/2P1B3/P1PN1PPP/2KR3R b - - 1 14', 'f8c5', ['e3c5', 'b6c5', 'd2f1', 'h8e8', 'd5f7', 'e8b8', 'f1e3'],
    ['h7h5', 'c1b1', 'h5h4', 'd2c4', 'a8a6', 'f2f4', 'b6b5']), /no pawn beside/);
  assert.doesNotMatch(black('8/3kpp1p/8/3P4/1B6/3rbpP1/P6P/4RK2 b - - 1 30', 'f3f2', ['e1b1', 'd3d5', 'a2a4', 'f7f6', 'f1e2', 'e3a7', 'e2d2'],
    ['e7e5', 'd5e6', 'f7e6', 'e1b1', 'e6e5', 'b4e1', 'e3d4']), /passed/);
});

test('doubled pawns, and not when the better move doubles them too', () => {
  const fen = '4k3/8/8/8/2P5/2n5/1P1P4/2R1K3 w - - 0 30', reply = ['e8d7', 'e1e2', 'd7d6', 'e2e3'];
  assert.equal(fact(fen, 'b2c3', reply, ['c1c3', 'e8d7', 'e1e2']), 'After bxc3, your pawns are doubled, on c3 and c4.');
  assert.equal(fact(fen, 'b2c3', reply, ['d2c3', 'e8d7', 'e1e2']), '');
});

test('the bishop pair given up, only when he has two', () => {
  const reply = ['e7f6', 'e1e2', 'e8e7', 'e2e3'], best = ['g5e3', 'e8d7', 'e1e2', 'd7c7'];
  assert.equal(fact('2b1k3/4bp2/5n2/6B1/8/3B4/8/4K3 w - - 0 20', 'g5f6', reply, best), 'In the line after Bxf6, he has both bishops and you do not.'); // (only once he takes back)
  assert.equal(fact('4k3/4bp2/5n2/6B1/8/3B4/8/4K3 w - - 0 20', 'g5f6', reply, best), '');
});

test('his rook on your second rank, and not when it gets there anyway', () => {
  const fen = '3r2k1/5ppp/8/8/8/8/PP3PPP/3R2K1 w - - 0 25', reply = ['d8d2', 'g1f1', 'g8f8', 'f1g1'];
  assert.equal(fact(fen, 'd1e1', reply, ['g1f1', 'g8f8', 'f1e2']), 'In the line after Re1, his rook gets to your second rank, on d2.');
  assert.equal(fact(fen, 'd1e1', reply, ['d1b1', 'd8d2', 'b1c1', 'g8f8']), '');
});

test('a passed pawn for him, and not with a pawn of yours still in its way', () => {
  const reply = ['d5d4', 'e1d2', 'e8d7', 'd2d3'], best = ['c2c3', 'e8d7', 'e1d2'];
  assert.equal(fact('4k3/8/8/3p4/8/8/2P3PP/4K3 w - - 0 30', 'c2c4', reply, best), 'In the line after c4, he gets a passed pawn on d4.');
  assert.doesNotMatch(fact('4k3/8/8/3p4/8/8/2P1P1PP/4K3 w - - 0 30', 'c2c4', ['d5d4', 'e1f2', 'e8d7', 'f2f3'], ['c2c3', 'e8d7', 'e1f2']), /passed/);
});

test('a gain a dozen moves deep in his line is not claimed', () => {
  const x = { fenBefore: 'r2qkb1r/ppp2ppp/2n1bn2/3pp3/8/1P2P1P1/PBPPNPBP/RN1QK2R b KQkq - 2 6', uci: 'f8e7', me: 'b',
    mine: { t: 'c', v: -105, pv: ['h7h5', 'd2d4', 'e5e4', 'h2h3', 'f8d6', 'd1d2', 'c6e7', 'b2a3'] },
    reply: { t: 'c', v: -28, pv: ['d2d4', 'e5e4', 'a2a3', 'd8d7', 'b1d2', 'e7d6', 'c2c4', 'e6h3', 'g2h3', 'd7h3', 'd1c2', 'c6e7', 'c4d5', 'e8g8', 'e2c3'] } };
  assert.doesNotMatch(keep(coachBetter(x)).join(' '), /wins him/);
  assert.doesNotMatch(keep(coachWhy(x).lines).join(' '), /wins him/);
});

test('the same word for the standing says which way it moved', () => {
  const at = (v, w) => coachWhy({ fenBefore: '4k3/8/8/8/8/8/8/R3K3 w - - 0 1', uci: 'e1d2', me: 'w', mine: { t: 'c', v, pv: ['a1a2', 'e8d7'] }, reply: { t: 'c', v: w, pv: ['e8d7', 'd2e3'] } });
  assert.deepEqual(keep(at(900, 500).lines), ['I found no single clear reason. Best for him is Kd7: you are still winning, but by less than before.']);
  assert.deepEqual(keep(at(-500, -900).lines), ['I found no single clear reason. Best for him is Kd7: you are still losing, and now by more.']);
});

const hung = { fenBefore: '4k3/1b6/8/8/8/8/8/R3K3 w - - 0 1', uci: 'a1a6', me: 'w', mine: { t: 'c', v: 200, pv: ['a1b1', 'e8d7'] }, reply: { t: 'c', v: -300, pv: ['b7a6', 'e1d2'] } };

test('a piece left to be taken: two sentences, never the better move; the better move only once it is kept', () => {
  const why = coachWhy(hung);
  assert.deepEqual(keep(why.lines), ['After Ra6, your rook on a6 can be taken.', 'He captures it with Bxa6, and the line wins him a rook.']);
  assert.ok(why.plies >= 4);
  assert.doesNotMatch(why.lines.join(' '), /Rb1/);
  const better = keep(coachBetter(hung));
  assert.ok(better.length >= 1 && better.length <= 2, better.join(' | '));
  assert.ok(better.includes('After Ra6, his line wins him a rook.'), better.join(' | '));
});

test('nothing to point at: it says so, with his best answer and how you stand', () => {
  const x = { fenBefore: '4k3/pppp4/8/8/8/8/PPPP4/4K3 w - - 0 30', uci: 'a2a3', me: 'w', mine: { t: 'c', v: 0, pv: ['e1e2', 'e8e7'] }, reply: { t: 'c', v: -200, pv: ['e8e7', 'e1e2'] } };
  assert.deepEqual(keep(coachWhy(x).lines), ['I found no single clear reason. Best for him is Ke7: you are clearly worse, instead of about equal.']);
  keep(coachBetter(x));
});

test('a move that stalemates is said so', () => {
  const x = { fenBefore: '7k/8/5Q2/8/8/8/8/K7 w - - 0 60', uci: 'f6f7', me: 'w', mine: { t: 'm', v: 2, pv: ['a1b2'] }, reply: { t: 'c', v: 0, pv: [] } };
  assert.deepEqual(keep(coachWhy(x).lines), ['Qf7 is stalemate: the game is drawn.']);
  const bare = { fenBefore: '4k3/8/8/8/8/8/3r4/2B1K3 w - - 0 1', uci: 'e1d2', me: 'w', mine: { t: 'c', v: 0, pv: ['c1d2'] }, reply: { t: 'c', v: 0, pv: [] } };
  assert.deepEqual(keep(coachWhy(bare).lines), ['After Kxd2 neither side can mate: the game is drawn.']);
});

test('a check alone is no reason for the better move', () => {
  const x = { fenBefore: '4k3/pppp4/8/8/8/8/PPPP4/4K2R w - - 0 30', uci: 'a2a3', me: 'w', mine: { t: 'c', v: 300, pv: ['h1h8', 'e8e7'] }, reply: { t: 'c', v: 0, pv: ['e8e7', 'e1e2'] } };
  assert.doesNotMatch(keep(coachBetter(x)).join(' '), /gives check/);
});

/* ---- positions with the engine lines they were read with ---- */
test('at most two sentences, and the better move is never named while the retry is open', () => {
  for (const [k, x] of Object.entries(BOXES)) {
    const kept = coachBetter(x), paired = /^Your \w+ on [a-h][1-8] was (guarding|standing in the way)/.test(kept[1] || ''); // (a job left takes two)
    assert.ok([1, 2].includes(coachWhy(x).lines.length) && [1, 2, paired ? 3 : 2].includes(kept.length), k);
    assert.ok(coachWhy(x).plies >= 4, k);
  }
  assert.equal(coachWhy(BOXES.P4).lines[0], HINT);
  assert.doesNotMatch(box.P4.why, /Nxe4|wins a/);
  assert.ok(!coachWhy(BOXES.P3).lines.includes(HINT)); // (f5 takes nothing)
});

test('a piece that is simply taken is said before the fork the capture makes', () => {
  assert.equal(box.P1.why, "Your bishop on e6 was already under attack, and Rdg5 didn't deal with it. That leaves you losing, instead of about equal."); // (the line ends with captures still open: no count)
  assert.equal(box.P8.why, 'Your pawn on e5 was standing in the way of his bishop on b2. Now he can play Bxh8, and the line wins him a rook for a pawn.'); // (the rook and why it falls, not the fork after)
  assert.match(box.Q3.why, /^Your bishop on e6 was already under attack/);
  assert.match(box.R2.why, /wins him a queen for a knight\.$/);
  assert.match(box.K5.why, /bishop/);
});

test('what is lost after both moves is not blamed on the move', () => {
  assert.doesNotMatch(box.P2.why + box.P2.better, /queen|taking your bishop/);
  assert.equal(box.P5.why, 'I found no single clear reason. Best for him is Bf5: you are still losing, and now by more.');
  assert.doesNotMatch(box.P3.why + box.P3.better, /misses|wins a pawn/); // (a gain that is gone by the end of the line)
});

test('the larger thing first', () => {
  assert.equal(box.P6.why, 'He answers Nf3, attacking your queen on h4. The line wins him a queen and a rook for a pawn.');
  assert.match(box.Q5.why, /^He answers f6, attacking your bishop on g5\./);
  assert.doesNotMatch(box.K6.why + box.K6.better, /bishop on d3/); // (Rxd3 is half of a trade; Rxe3 wins the piece)
  assert.doesNotMatch(box.K7.why + box.K7.better, /wins him/); // (two knights for a rook, and the line stops there)
});

test('the fresh positions of the independent read', () => {
  assert.match(box.N6.why, /^He answers Bxc2, and later bxc5 takes your bishop on c5\./);
  assert.match(box.N16.why, /^He answers Ng4, and then hxg4 takes your rook on g4\. The line wins him the exchange/);
  assert.match(box.N26.better, /^cxd4 takes his pawn\./);
  assert.match(box.N34.better, /^Rxd2\+ takes his knight with check\./);
  assert.match(box.N40.better, /^g3 gives your king an escape square\./);
  assert.match(box.N45.better, /^It takes away his idea: Rxg2\+ is no longer possible\./);
  assert.match(box.N60.why, /^He answers g4, attacking your bishop on f5\./);
  assert.doesNotMatch(box.N5.better, /^Qd2 wins/); // (he takes a pawn back)
  assert.doesNotMatch(box.N26.why, /castle/); // (the best line gives it up too)
  assert.doesNotMatch(box.N58.why + box.N58.better, /wins him/); // (the line stops in the middle of an exchange)
});

test('a pawn that queens is said as that, never as a count of pawns', () => {
  assert.equal(box.R4b.why, 'He answers f8=Q, and his pawn becomes a queen. That leaves you about equal, instead of clearly better.');
  assert.match(box.K8.why, /his pawn gets through and becomes a queen: b8=Q\./);
  for (const k of ['R4a', 'R4b', 'K8']) assert.doesNotMatch(box[k].why + box[k].better, /worth|\d pawns/);
});

test('a fork and a double attack are named, only when the line carries them out', () => {
  assert.match(box.R7.why, /After exd5, Qxd5\+ is a double attack: it hits your bishop on c5 and king on d7\.$/);
  assert.match(box.R8.why, /^Nxc7\+ was already possible before your move\. It is a knight fork: it hits your rook on e8 and rook on a8\./); // (the cause first)
  assert.match(box.K9.why, /knight fork/);
  assert.doesNotMatch(box.R6.why + box.R6.better, /discovered|double attack|fork/);
});

test('a smaller capture that only comes first is not the point: the queen he can take is', () => {
  const x = { fenBefore: '6k1/p2b1p2/1p2p1p1/3pq2p/8/PPN3P1/2r2PQK/3RR3 b - - 0 1', uci: 'c2c3', me: 'b',
    mine: { t: 'c', v: -716, pv: ['e5c3', 'g3g4'] }, reply: { t: 'c', v: 467, pv: ['e1e5', 'd7b5'] } };
  assert.match(boxes(x).why, /^Your queen on e5 was already under attack, and Rxc3 didn't deal with it\./);
});

test('the hint to look at captures is not given when the move took that very piece', () => {
  // dxe4 and Bxe4 both take the knight
  const x = { fenBefore: 'r2q1rk1/ppp2pp1/2n4p/2b5/3pn1b1/1P1P2P1/P1P1NPBP/R1BQ1RK1 w - - 0 1', uci: 'd3e4', me: 'w',
    mine: { t: 'c', v: -72, pv: ['g2e4', 'g4h3', 'f1e1', 'c6e5', 'e2f4', 'h3g4', 'f2f3', 'g4c8', 'd1e2', 'c7c6'] },
    reply: { t: 'c', v: -187, pv: ['d4d3', 'c2d3', 'c6d4', 'f1e1', 'c5b4', 'c1d2', 'g4e2', 'e1e2', 'd4e2', 'd1e2'] } };
  assert.ok(!coachWhy(x).lines.includes(HINT));
  boxes(x);
});

const SHORT = [{ fenBefore: '4rkr1/pp2q2p/2p2n2/4NQp1/8/7P/PPP2PP1/3RR1K1 b - - 0 20', uci: 'e7g7', me: 'b',
  mine: { t: 'c', v: 601, pv: 'f8g7 e5f3 e7f7 f5g5 f7g6 g5g6 h7g6 g1f1 f6d5 e1e8 g8e8 d1d4 a7a5 a2a3 e8d8 c2c3 g7f6'.split(' ') }, reply: { t: 'c', v: 1074, pv: 'd1d6 f8e7 d6f6 g7f6 e5g4 e7d8 f5f6 d8c8'.split(' ') } },
  { fenBefore: 'r1b1k2r/1pp1bppp/p3n3/8/8/5N1P/qP1B1PP1/2RQR1K1 w kq - 0 16', uci: 'b2b3', me: 'w',
  mine: { t: 'c', v: -501, pv: 'd2c3 e8g8 f3e5 c7c6 b2b3 a2a3 e5c4 a3c5 e1e5 c5a7 e5h5 b7b5 c4e5 a7c7'.split(' ') }, reply: { t: 'c', v: -612, pv: 'a2a3 c1c4 b7b5 c4g4 a3d6 g4g3 e8g8 d2h6 d6d1 h6g7 e6g7'.split(' ') } }];
test('a short line is not counted past its last move: no capture that was never played', () => {
  const [eight, none] = SHORT.map(x => boxes(x));
  assert.doesNotMatch(eight.why + eight.better, /eight pawns/); // (the board at the end of the line is seven ahead, not eight)
  assert.doesNotMatch(none.why + none.better, /wins him|worth|pawns? better/); // (nothing is taken in the whole line)
});

test('the quiet reasons: an idea that was missed is hinted at by its kind, never by the move', () => {
  assert.equal(coachWhy(BOXES.U1).lines[0], QUIET_HIT);
  assert.equal(coachWhy(BOXES.U2).lines[0], QUIET_WIN);
  assert.equal(coachWhy(BOXES.U3).lines[0], TEMPO);
  assert.equal(coachWhy(BOXES.U7).lines[0], 'There was a chance here to get a passed pawn going: in the best line it reaches your sixth rank.');
  for (const k of ['U1', 'U2', 'U3', 'U7']) assert.doesNotMatch(box[k].better, /There was/);
});

test('the quiet reasons: what the line after the move has against you', () => {
  assert.match(box.U4.why, /^In the line after Qa4, your king comes under fire: he gives check with Qf6\+ and then with Qh4\+\./);
  assert.match(box.U5.why, /^In the line after Bb7, your king comes under fire: he gives check with Bxf7\+ and later with Qxg6\+\./);
  assert.match(box.U6.why, /^In the line after Kd6, his passed pawn gets as far as g6\./);
});

test('the quiet reasons: near misses keep the plain sentence', () => {
  const alt = (k, o) => { const x = BOXES[k]; return boxes({ ...x, ...(o.fen ? { fenBefore: o.fen } : {}), mine: { ...x.mine, pv: (o.mine || x.mine.pv.join(' ')).split(' ') }, reply: { ...x.reply, pv: (o.reply || x.reply.pv.join(' ')).split(' ') } }).why; };
  assert.doesNotMatch(alt('U3', { reply: 'f5g6 c6e5 g4e2 g5e3 g1h1 f7g6 f1f7' }), /gains time/); // (the same move one move later)
  assert.doesNotMatch(alt('U4', { mine: 'c2c3 f7f6 h8h7 f6h4 h7g7 h4g3 g7f7 g3c7' }), /under fire/); // (he checks in the best line too)
  assert.doesNotMatch(boxes({ ...BOXES.U4, reply: { ...BOXES.U4.reply, v: 420 } }).why, /under fire/); // (it costs too little for that)
  assert.doesNotMatch(alt('U6', { mine: 'e7f8 a7h7 a5a4 h4h5 g6h5 g5g6 c5d4 f4e4' }), /passed pawn gets/); // (it gets there in the best line too)
  const win = (after, pv) => boxes({ ...BOXES.U2, mine: { ...BOXES.U2.mine, pv: (pv || BOXES.U2.mine.pv.join(' ')).split(' ') }, reply: { ...BOXES.U2.reply, v: after } }).why;
  assert.match(win(-16), /something to win/);
  assert.doesNotMatch(win(60), /something to win/); // (Black stands worse after his move: what it allows is the point, not what it missed)
  assert.doesNotMatch(win(-16, 'g8h8 h4g3 h8g8 g3h4 g7g5 h4g3 g5g4 g3h4 g4f3 g2f3 d6e7 h1g1'), /something to win/); // (it comes after the eighth half-move)
  assert.doesNotMatch(box.U8.why + box.U9.why, /queens come off|never gets out/); // (true, and dropped: not the reason)
});

// four boxes that pointed the wrong way (positions from the games in data/, and made ones)
const why = (fenBefore, uci, mine, reply) => keep(coachWhy({ fenBefore, uci, me: fenBefore.split(' ')[1], mine: { t: 'c', v: mine[0], pv: mine[1].split(' ') }, reply: { t: 'c', v: reply[0], pv: reply[1].split(' ') } }).lines).join(' ');

test('a pawn that is a small part of what the move cost is not named as what he takes', () => {
  const box = why('r1bqr3/pppp3p/1k4p1/2bQB1N1/8/2p5/PPP2PPP/3RR1K1 b - - 0 18', 'c7c6', [261, 'd7d6 b2b4 c5b4 d1b1 a7a5 e5d4 c7c5 e1e8'], [646, 'd5b3 b6a6 b3a4 d8a5 a4a5 a6a5 e5c3 a5a4']);
  assert.equal(box, 'c6 attacks his queen, but it moves with gain: Qb3+ is check. That leaves you losing, instead of clearly worse.'); // (his queen hunts the king: the pawn on c3 is not it)
  assert.doesNotMatch(box, /pawn/);
});

test('an answer that captures and attacks: what it takes is said first', () => {
  const box = why('4k3/1bpp4/1p2prp1/p7/5P2/8/PPP3PP/2KR3R w - - 0 20', 'd1d4', [123, 'h1g1 f6f4 g2g3 f4f2 d1d2 f2f3 h2h4 e6e5'], [6, 'b7g2 h1d1 d7d5 c2c4 g2e4 d1e1 f6f5 c4d5']);
  assert.match(box, /^He answers Bxg2, taking your pawn on g2 and attacking your rook on h1\./);
});

test('no lone pawn beside a capture with check', () => {
  const box = why('r4rk1/ppq1ppbp/2n3P1/1B6/Q2Np1b1/2P1B3/P1P2PP1/3RK2R b K - 0 16', 'g4d1', [-293, 'c6d4 c3d4 h7g6 d1d2 a7a6 b5e2 g4e2 e1e2'], [-169, 'g6f7 f8f7 e1d1 a8d8 d1c1 c6d4 c3d4 g8h8']);
  assert.doesNotMatch(box, /no pawn beside/);
});

test('a passed pawn is a chance only when it starts moving at once', () => {
  const at = mine => why('6k1/6pp/8/8/8/8/P5PP/1N4K1 w - - 0 1', 'b1d2', [50, mine], [-30, 'g8f8 g1f2 f8e7 f2e3 e7d6 e3d4 d6c6 d2f3']);
  assert.match(at('b1c3 g8f8 a2a4 f8e7 a4a5 e7d6 a5a6 d6c6'), /^There was a chance here to get a passed pawn going/);
  assert.doesNotMatch(at('b1c3 g8f8 g1f2 f8e7 a2a4 e7d6 a4a5 d6e6 a5a6'), /passed pawn/); // (it first moves on the fifth half-move)
});

// the cause of a bad move (js/cause.js): the spec's two examples of each family, and the position that must stay silent
const family = k => { const x = causeArgs(k), c = cause(x); return { kind: c && c.kind, why: keep(coachWhy(x).lines), kept: keep(coachBetter(x)) }; };

test('it was already there: the same move did the same before yours, and the box says so', () => {
  const b = family('already2');
  assert.equal(b.kind, 'already');
  assert.deepEqual(b.why, ['He could already play Nc6 before your move, and c5 does nothing about it.', 'It is a knight fork: it hits your rook on d8 and queen on e7.']);
  assert.ok(b.kept.includes(b.why[0]), b.kept.join(' | ')); // (the kept box, the same cause)
  const not = family('alreadyNot');
  assert.equal(not.kind, null); // (what he does now he could not do before)
  assert.doesNotMatch([...not.why, ...not.kept].join(' '), /already/);
});

test('a guard that is pinned: it looks at the square and may not take back', () => {
  const a = family('pinned1'), b = family('pinned2');
  assert.deepEqual([a.kind, b.kind], ['pinned', 'pinned']);
  assert.deepEqual(a.why, ['He answers Qxg6.', 'Your pawn on f7 cannot take back: it is pinned to your king by his bishop on c4.']);
  assert.deepEqual(b.why, ['He answers Bxa6.', 'Your pawn on b7 cannot take back: it is pinned to your king by his rook on b1.']);
  assert.ok(a.kept.includes('Your pawn on f7 cannot take back on g6: it is pinned to your king by his bishop on c4.'), a.kept.join(' | '));
  const not = family('pinnedNot');
  assert.equal(not.kind, null);
  assert.doesNotMatch([...not.why, ...not.kept].join(' '), /pinned to your king/);
});

test('your move helped him: a chase he answers with a gain of time, a check he blocks, an even trade', () => {
  const a = family('chase1'), b = family('chaseBlock');
  assert.deepEqual([a.kind, b.kind], ['chase', 'chase']);
  assert.deepEqual(a.why, ['d5 attacks his knight, but it moves with gain: Na5.', 'It is a knight fork: it hits your bishop on c4 and queen on b3.']);
  assert.ok(a.kept.includes('d5 attacks his knight, but it moves with gain: Na5 attacks your queen on b3.'), a.kept.join(' | ')); // (the kept box, the same cause)
  assert.equal(b.why[0], 'Bb5+ is check, but he blocks it with c6, and that attacks your bishop on b5.');
  const c = family('trade1'), d = family('trade2');
  assert.deepEqual([c.kind, d.kind], ['trade', 'trade']);
  assert.deepEqual(c.why, ['Nxd5 is an even trade, but he takes back with cxd5, and now his pawn attacks your bishop on c4.']);
  assert.equal(d.why[0], 'gxf5 is an even trade, but he takes back with check: Nxf5+.');
  for (const k of ['tradeNot', 'tradeEqual']) { // a rook for a knight is not even; a queen that attacks a queen threatens nothing
    const not = family(k);
    assert.equal(not.kind, null, k);
    assert.doesNotMatch([...not.why, ...not.kept].join(' '), /even trade|with gain/, k);
  }
});

test('a job your piece left: the man it was guarding, the square it was guarding, the line it was blocking', () => {
  const [a, b, c, d, e, f] = ['guard1', 'guard2', 'square1', 'square2', 'opened1', 'openedTakes'].map(family);
  assert.deepEqual([a.kind, b.kind, c.kind, d.kind, e.kind, f.kind], ['guard', 'guard', 'square', 'square', 'opened', 'opened']);
  assert.deepEqual(a.why, ['Your queen on d3 was guarding your bishop on c4.', 'Now Nxc4 wins a bishop for a pawn.']);
  assert.deepEqual(b.why, ['Your pawn on f7 was guarding your pawn on e6.', 'Now Qxe6+ wins two pawns.']);
  assert.deepEqual(c.why, ['Your pawn on f2 was guarding g3.', 'Now Qg3+ is safe for him, with check.']);
  assert.deepEqual(d.why, ['Your queen on d3 was guarding c4.', 'Now Qc4 is safe for him, and it attacks your pawn on e4.']);
  assert.deepEqual(e.why, ['Your bishop on d3 was standing in the way of his rook on d1.', 'Now he can play Rxd7+, taking your rook.']);
  assert.deepEqual(f.why, ['Your knight on f3 was standing in the way of his queen on g4.', 'Now he can play Qxe2, taking your bishop and attacking your rook on f1.']);
  for (const x of [a, b, c, d, e, f]) assert.ok(x.kept.includes(x.why[0]) && x.kept.includes(x.why[1]), x.kept.join(' | ')); // (the kept box, the same cause, the whole thought)
  for (const k of ['guardNot', 'squareNot', 'openedNot']) {
    const not = family(k);
    assert.equal(not.kind, null, k);
    assert.doesNotMatch([...not.why, ...not.kept].join(' '), /was guarding|in the way/, k);
  }
});

test('not the cause: his answer comes after the better move too, or the man was attacked already', () => {
  for (const k of ['openedAnyway', 'squareAnyway', 'guardAnyway', 'attackedBefore']) {
    const not = family(k);
    assert.equal(not.kind, null, k);
    assert.doesNotMatch([...not.why, ...not.kept].join(' '), /was guarding|in the way|attacks your knight on c2/, k);
  }
});

test('a missed win is named only where it is the size of the mistake; then where to look is said, and not the move', () => {
  const a = family('already1'); // (a pawn was there, and the move cost almost five: the pawn is not the story)
  assert.equal(a.kind, 'missed');
  assert.ok(!a.why.concat(a.kept).some(s => /loses no material|You missed/.test(s)), a.why.concat(a.kept).join(' | '));
  const later = family('missed2'); // (the same rook is taken after the move played: it was not missed)
  assert.ok(!later.why.concat(later.kept).some(s => /loses no material|You missed/.test(s)), later.why.concat(later.kept).join(' | '));
  const quiet = family('quietMiss');
  assert.deepEqual(quiet.why, ['Nd5 loses no material, but there was something to win here, and it starts with a quiet move.', 'He answers Nf3, attacking your pawn on e5.']); // (what he does is kept beside the miss)
  assert.equal(quiet.kept[0], 'You missed Bf5: it wins the exchange (a rook for a bishop).');
  assert.equal(family('oneLook').why[0], 'Qc7 loses no material, but there was something to win here.'); // (one capture: "look at captures first" is the move)
  assert.deepEqual(family('missAttack').why, ['Qe4+ loses no material, but there was something to win here: look at the captures and checks first.', 'He answers Bf5, attacking your queen on e4.']);
});

test('a line of your own shut by your move, and a skewer: both pieces named', () => {
  const [a, b, c] = ['block1', 'block2', 'skewer1'].map(family);
  assert.deepEqual([a.kind, b.kind, c.kind], ['square', 'guard', 'skewer']);
  assert.deepEqual(a.why, ['Your knight on d7 shuts your bishop on c8 off from e6.', 'Now Ne6 is safe for him, and it attacks your pawn on g7.']);
  assert.deepEqual(b.why, ['Your knight on d7 shuts your queen on d8 off from your pawn on d6.', 'Now Qxd6 wins a pawn.']);
  assert.deepEqual(c.why, ['After Kg4, Qg2+ is a skewer: it hits your king on g4, and your queen on g8 is behind it.', 'The line wins him a queen.']);
  assert.ok(b.kept.includes(b.why[0]) && b.kept.includes(b.why[1]), b.kept.join(' | '));
  assert.equal(family('skewerNot').kind, null); // (the better move does not get them off the line either)
});

test('a line shut off never takes the place of the better reason', () => {
  const [opened, skewer, traded] = ['shutOpened', 'shutSkewer', 'shutTraded'].map(family);
  assert.deepEqual([opened.kind, skewer.kind, traded.kind], ['opened', 'skewer', null]);
  assert.match(opened.why[0], /was standing in the way of his bishop/);
  assert.match(skewer.why[0], /is a skewer/);
  assert.ok(!traded.why.some(l => /shuts your/.test(l)), traded.why.join(' | ')); // (the queen is only traded)
});

test('where nothing else gives a reason: a pawn that runs through; a lost castle is not offered as one', () => {
  const run = family('runner');
  assert.equal(run.why[0], 'In the line after Re7, his pawn gets through and becomes a queen: d1=Q+.');
  assert.ok(run.kept.includes(run.why[0]), run.kept.join(' | '));
  for (const k of ['castle1', 'castle2', 'castle3', 'castleNot', 'castleTrick']) assert.match(family(k).why[0], /no single clear reason/, k);
});

test('a lone pawn the line takes for good is said, never "no single reason" alone', () => {
  const { why } = family('lostPawn');
  assert.equal(why[1], 'The line wins him a pawn.');
  assert.doesNotMatch(why[0], /no single/);
});

test('every sentence has Hebrew with the same placeholders', () => {
  const bad = Object.entries(HE_COACH).filter(([k, v]) => !keepsPlaceholders(k, v) || !/[א-ת]/.test(v)).map(([k]) => k);
  assert.deepEqual(bad, []);
  const more = [ // the frames no test position reaches
    'After Nf3, he answers Na5, attacking your queen on b3.', 'He answers Rxd3, taking your bishop on d3.', 'He answers Qa8, threatening mate.',
    'After g3, his line wins him two pawns.', 'After Qd7, d5 is a pawn fork: it hits your knight on c6 and bishop on e6.', 'In the line after Nh6, you lose the right to castle.',
    'After Qd2, he gets a new queen: b8=Q, then b1=Q.', 'In the line after Rh2, Qe5+ is a double attack: it hits your rook on h2 and king on c7.',
    'After Nd2, Bb4 traps your queen on c3.', 'After Nd2, Bb4 pins your queen on c3 to your king.',
    'Qd2 misses a checkmate in one.', 'Qd2 misses a forced mate.', 'Qd2 allows mate in 4: Ne6 starts it.', 'With Qh5 you have a forced mate in 3.', 'Qh7+ is checkmate.', 'Qxd7+ trades queens.',
    'Bxc6 trades your bishop for his knight.', 'That leaves you about equal, instead of a bit better.', 'Both moves leave you losing; Bb3 is a little more accurate.',
    'Both moves leave you losing; Bb3 is more accurate.', 'With Na5 you are a bit better; after Kh8 you are about equal.', 'Qd2 was a blunder (−20%). Better was Nc3.',
  ];
  more.push('It is a pawn fork: it hits your knight on c6 and bishop on e6.', 'It is a double attack: it hits your rook on h2 and king on c7.', 'b5 was already possible before your move.', 'Nc5 does nothing about it.');
  more.push('Bb5+ is check, but he blocks it with c6.', 'd5 attacks his knight, but it moves with gain: Na5 is check.', 'd5 attacks his knight, but it moves with gain: Na5 attacks your queen on b3.',
    'Nxd5 is an even trade, but he takes back with cxd5.');
  more.push('He could already play c4 before your move, attacking your queen on d5.', 'Be7 does nothing about it.', 'He could already play c4 before your move, and Be7 does nothing about it.',
    'Now he can play Rxa8, taking your rook.', 'Now he can play Qxe2, taking your bishop and attacking your rook on f1.');
  more.push('Your king on d2 was guarding your bishop on e2.', 'Now Rxe2 takes it.', 'Now he can take it: Nxb2 first, then Qxc3.', 'Now he can play Qxg7, and it attacks your rook on h8.',
    'Now he can play Rxa8, and the line wins him a rook.', 'Now Nxf7 wins a pawn.');
  const missing = [...said, ...more].filter(s => !HE[mask(s).t]);
  assert.deepEqual(missing, []);
});
