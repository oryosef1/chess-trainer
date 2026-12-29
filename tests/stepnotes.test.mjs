// The notes under a line stepped through (js/stepnotes.js): each kind on a position that has it, then every note and closing line over more
// than a thousand lines read again by an independent second reader (tests/stepcheck.mjs), and Hebrew for each of them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { stepNotes, closeLine, settled, demoEnd } = await import('../js/stepnotes.js');
const { HE } = await import('../js/i18n-he.js');
const { mask } = await import('../js/i18n.js');
const { keepsPlaceholders } = await import('./he-ph.mjs');
const { checkNote, checkClose } = await import('./stepcheck.mjs');

const said = new Set(); // every note and closing line the tests saw, for the Hebrew test
const notes = (fen, moves, me, from) => { const out = stepNotes(fen, moves.split(' '), me, from); out.forEach(s => s && said.add(s)); return out; };
const close = (fen, moves, me, standing) => { const s = closeLine(fen, moves.split(' '), me, standing); if (s) said.add(s); return s; };

test('each kind of note, and whose piece it is', () => {
  const take = '4k3/8/8/3r4/8/8/8/3RK3 w - - 0 1';
  assert.deepEqual(notes(take, 'd1d5', 'w'), ['You take his rook.']);
  assert.deepEqual(notes(take, 'd1d5', 'b'), ['He takes your rook.']);
  assert.deepEqual(notes('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 'a1a8', 'w'), ['Checkmate.']);
  assert.deepEqual(notes('4k3/8/8/1r3q2/8/8/2N5/4K3 w - - 0 1', 'c2d4', 'b'), ['He forks your queen and rook.']);
  assert.deepEqual(notes('4k3/8/8/1r3r2/8/8/2N5/4K3 w - - 0 1', 'c2d4', 'b'), ['He forks your two rooks.']);
  assert.deepEqual(notes('4k3/8/4p3/3n4/8/8/4P3/4K3 w - - 0 1', 'e2e4', 'b'), ['He attacks your knight on d5.']);
  assert.deepEqual(notes('4k3/8/8/4p3/3N4/8/8/4K3 w - - 0 1', 'd4f3', 'w'), ['You attack his pawn on e5.']);
  assert.deepEqual(notes('8/P6k/8/8/8/8/8/4K3 w - - 0 1', 'a7a8q', 'b'), ['He gets a new queen.']);
  assert.deepEqual(notes('r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', 'd5c7', 'b'), ['He checks and attacks your rook.']);
  assert.deepEqual(notes('3qk3/8/8/8/8/3N4/8/3RK3 w - - 0 1', 'd3b4', 'b'), ['He uncovers an attack on your queen.']);
  assert.deepEqual(notes('4k3/8/8/8/8/8/8/R3K3 w - - 0 1', 'a1a8', 'b'), ['He gives check.']);
});

test('a rook that looks at a defended rook attacks nothing', () => {
  assert.deepEqual(notes('4k3/3r4/3r4/8/8/8/8/R3K3 w - - 0 1', 'a1d1', 'w'), ['']);
});

test('a first recapture is told as one when the line began before the first note', () => {
  const fen = '3rk3/8/8/3r4/8/8/8/3RK3 w - - 0 1';
  assert.deepEqual(notes(fen, 'd1d5 d8d5', 'w', 1), ['He takes back.']);
  assert.deepEqual(notes('3rk3/8/8/3p4/8/8/8/3RK3 w - - 0 1', 'd1d5 d8d5', 'w'), ['You take his pawn.', 'He takes your rook.']);
});

test('the closing line: what is gone, or how he stands, and nothing while a capture hangs', () => {
  const take = '4k3/8/8/3r4/8/8/8/3RK3 w - - 0 1';
  assert.equal(close(take, 'd1d5', 'b', 'losing'), 'You are a rook down.');
  assert.equal(close(take, 'd1d5', 'w', 'winning'), 'You are winning here.');
  assert.equal(close('3rk3/8/8/3p4/8/8/8/3RK3 w - - 0 1', 'd1d5 d8d5', 'w', 'losing'), 'You have lost a rook for a pawn.');
  assert.equal(close('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 'a1a8', 'b'), 'You are checkmated.');
  assert.equal(close('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 'a1a8', 'w'), 'He is checkmated.');
  assert.equal(close('8/P6k/8/8/8/8/8/4K3 w - - 0 1', 'a7a8q', 'b', 'losing'), 'You are losing here.'); // (nothing of yours was lost)
  assert.equal(close('4k3/8/8/3r4/8/8/8/3QK3 w - - 0 1', 'e1e2', 'w', 'winning'), ''); // (your queen can be taken at once)
  assert.equal(settled('4k3/8/8/3r4/8/8/8/3QK3 b - - 0 1'), false);
});

test('under a box that names a price, or says it found no reason, the line closes with how you stand', () => {
  const fen = '3rk3/8/8/3p4/8/8/8/3RK3 w - - 0 1', under = box => closeLine(fen, ['d1d5', 'd8d5'], 'w', 'losing', box);
  for (const box of [['His best answer is Rxd5.', 'The line wins him a rook for a pawn.'], ['I found no single clear reason. Best for him is Rxd5: you are losing.'], ['Now Rxd5 wins the exchange.']])
    assert.equal(under(box), 'You are losing here.', box.join(' '));
  assert.equal(under(['He answers Rxd5, taking your rook on d5.']), 'You have lost a rook for a pawn.'); // (no price above: the line's is said)
  assert.equal(closeLine('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', ['a1a8'], 'b', '', ['The line wins him a pawn.']), 'You are checkmated.');
  assert.equal(HE['You are checkmated.'], 'קיבלת מט.');
  assert.equal(HE['He is checkmated.'], 'הוא קיבל מט.');
});

test('a line is shown on until nothing hangs', () => {
  const fen = '3rk3/8/8/3p4/8/8/8/3RK3 w - - 0 1';
  assert.equal(demoEnd(fen, ['d1d5', 'd8d5', 'e1e2'], 1), 2);
  assert.equal(demoEnd(fen, ['e1e2', 'e8e7'], 6), 2);
  // (a capture that is defended looks settled, and is still half a trade: on to the man that takes back)
  assert.equal(demoEnd('3rk3/8/8/3p3R/8/8/8/3RK3 w - - 0 1', ['d1d5', 'd8d5', 'h5d5', 'e8e7'], 1), 3);
});

// more than a thousand real lines: the solutions of the puzzle file, and seeded lines that capture and check whenever they can (so that hanging
// and pinned pieces, uncovered attacks and promotions come up often). Fixed data and seed: the same lines every run.
function lines() {
  const rows = JSON.parse(readFileSync(new URL('../data/puzzles.json', import.meta.url))), out = [];
  for (let i = 0; i < rows.length; i += 30) out.push([rows[i][1], rows[i][2].split(' ')]);
  let seed = 12345;
  const rnd = n => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
  for (let i = 0; i < 400; i++) {
    const [, fen, ucis] = rows[(i * 67 + 11) % rows.length], c = new Chess(fen), moves = [];
    const first = ucis.split(' ')[0];
    c.move({ from: first.slice(0, 2), to: first.slice(2, 4), promotion: first[4] || 'q' });
    const start = c.fen();
    for (let k = 0; k < 8 && !c.isGameOver(); k++) {
      const all = c.moves({ verbose: true }), loud = all.filter(m => m.captured || m.promotion || m.san.includes('+'));
      const pool = loud.length && rnd(3) ? loud : all, m = pool[rnd(pool.length)];
      c.move(m); moves.push(m.from + m.to + (m.promotion || ''));
    }
    out.push([start, moves]);
  }
  return out;
}

test('over a thousand lines no note and no closing line is false', () => {
  const all = lines(), wrong = [], kinds = new Set();
  let n = 0, closed = 0;
  assert.ok(all.length >= 1000, `${all.length} lines`);
  all.forEach(([start, moves], i) => {
    const me = i % 2 ? 'w' : 'b', out = stepNotes(start, moves, me), c = new Chess(start);
    assert.equal(out.length, moves.length);
    let prevTo = '';
    moves.forEach((u, k) => {
      const fen = c.fen();
      c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
      const note = out[k];
      if (note) {
        n++; said.add(note); kinds.add(note.replace(/ on [a-h][1-8]/, '').replace(/king|queen|rook|bishop|knight|pawn/g, 'X'));
        assert.ok(note.split(' ').length <= 8, note);
        const why = checkNote(note, fen, u, me, prevTo);
        if (why) wrong.push(`${fen} ${u} "${note}": ${why}`);
      }
      prevTo = u.slice(2, 4);
    });
    const end = demoEnd(start, moves, 6), shown = moves.slice(0, end), last = closeLine(start, shown, me, 'about equal');
    if (last) {
      closed++; said.add(last);
      const why = checkClose(last, start, shown, me, 'about equal');
      if (why) wrong.push(`${start} ${shown.join(' ')} "${last}": ${why}`);
    }
  });
  assert.deepEqual(wrong.slice(0, 10), [], `${wrong.length} false`);
  assert.ok(n > 3000 && closed > 700, `${n} notes, ${closed} closing lines`);
  for (const k of ['Checkmate.', 'He takes your X.', 'You take back.', 'He attacks your X.', 'You give check.', 'He moves his X out of danger.'])
    assert.ok(kinds.has(k), `no "${k}" among ${[...kinds].join(' | ')}`);
});

test('every note and closing line has its Hebrew', () => {
  for (const [S, s, whose] of [['He', 's', 'your'], ['You', '', 'his']]) {
    for (const t of [`${S} take${s} ${whose} rook and get${s} a queen.`, `${S} take${s} back with check.`, `${S} take${s} back and attack${s} ${whose} queen.`,
      `${S} take${s} ${whose} pawn with check.`, `${S} get${s} a new knight, with check.`, `${S} fork${s} ${whose} two bishops.`]) said.add(t);
  }
  for (const t of ['End of the line.', 'You have a forced mate.', 'He has a forced mate.', 'You are two pawns down.', 'You have lost the exchange (a rook for a knight).',
    'You are a bishop and a pawn down.', 'You have lost material worth 2 pawns.']) said.add(t);
  const missing = [...said].filter(s => !HE[mask(s).t]);
  assert.deepEqual(missing, []);
  for (const s of said) assert.ok(keepsPlaceholders(mask(s).t, HE[mask(s).t]), `${s} -> ${HE[mask(s).t]}`);
});
