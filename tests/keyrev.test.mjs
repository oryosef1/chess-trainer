// The new game review (js/keyrev.js): which moments are picked, what counts as answered, and that every sentence is true on its board and has
// Hebrew. The sentences run over the analysed seed games, plus the private backup with CT_BACKUP (read only, nothing of it is printed on success).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { Chess } = await import('../lib/chess.js');
const { fensOf, winFor, material, resultScore, goodMoves, seeGain } = await import('../js/core.js');
const { winsSurely } = await import('../js/facts.js');
const { makeBook, labelGame, mistakePlies, reviewState, keyOrder, graphPoints, LOST_W } = await import('../js/review.js');
const K = await import('../js/keyrev.js');
const { explain } = await import('../js/explain.js');
const { repairs, closer } = await import('../js/retry.js');
const { mask, unmaskHe, queenFix, hasHebrew } = await import('../js/i18n.js');
const { HE } = await import('../js/i18n-he.js');

const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const BACKUP = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
const book = makeBook({ openings: read('../data/openings.json') });
const byId = new Map();
for (const g of [...(BACKUP ? JSON.parse(readFileSync(BACKUP, 'utf8')).games : []), ...read('../data/games-seed.json')]) if (!byId.has(g.id)) byId.set(g.id, g);
const games = [...byId.values()].filter(g => g.ev && g.ev.length > g.san.length);
// (labelled once, for every test)
let ALL = null;
const all = () => ALL || (ALL = games.map(g => { const L = labelGame(g, { book }); return { g, L, plies: K.momentPlies(g, L), fens: fensOf(g) }; }));
const uci = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
const after = (fen, u) => { const c = new Chess(fen); c.move(uci(u)); return c.fen(); };
const where = (x, p) => `game ${x.g.id} ply ${p}`;

/* ---------- picking ---------- */
test('moments: up to 3 of his own mistakes, in move order, none in a game already lost, a clear missed win always in', () => {
  assert.ok(all().length >= 20, 'analysed games to run over');
  let missed = 0;
  for (const x of all()) {
    const { g, L, plies } = x, lineOf = p => g.ev[p] && g.ev[p].l && g.ev[p].l[0];
    assert.ok(plies.length <= K.MOMENTS, g.id);
    assert.deepEqual(plies, [...plies].sort((a, b) => a - b), g.id);
    for (const p of plies) {
      assert.equal(L[p].color, g.color, where(x, p));
      assert.ok(L[p].wb >= LOST_W, `${where(x, p)}: the game was already lost`);
      assert.ok(lineOf(p), `${where(x, p)}: no engine line`);
      assert.ok(!goodMoves(g.ev[p], g.color).includes(g.uci[p]), `${where(x, p)}: the move he played is as good as the best`);
    }
    const askable = e => lineOf(e.ply) && !goodMoves(g.ev[e.ply], g.color).includes(g.uci[e.ply]);
    const wins = keyOrder(g, L, Infinity).top.filter(e => e.wb >= K.WIN_AT && e.wa < K.WIN_GONE && askable(e));
    if (wins.length) { missed++; assert.ok(wins.some(e => plies.includes(e.ply)), `${g.id}: a missed win is not among the moments`); }
    if (!plies.length) assert.ok(!keyOrder(g, L, Infinity).top.some(e => e.wb >= LOST_W && askable(e)), g.id);
  }
  assert.ok(missed > 0, 'some games have a clear missed win');
});

test('moments: a missed win replaces the smallest of three bigger drops; the same missed move is asked once', () => {
  // made-up labels on a real position: the picker reads only the labels and the first engine line
  const x = all().find(v => v.g.color === 'w' && v.g.san.length > 40), g = x.g, ply = k => 2 * k;
  const lines = new Map([[ply(3), 'a2a3'], [ply(6), 'b2b3'], [ply(9), 'c2c3'], [ply(12), 'd2d3'], [ply(13), 'd2d3']]);
  const fake = { ...g, ev: g.ev.map((e, i) => (lines.has(i) ? { l: [{ t: 'c', v: 0, pv: [lines.get(i)] }] } : null)) };
  const L = fake.san.map((s, i) => ({ ply: i, color: i % 2 ? 'b' : 'w', label: 'good', loss: 0, wb: 50, wa: 50 }));
  const bad = (i, wb, wa) => { L[i] = { ...L[i], label: 'blunder', wb, wa, loss: wb - wa }; };
  bad(ply(3), 70, 20); bad(ply(6), 72, 28); bad(ply(9), 74, 32); bad(ply(12), 80, 55);
  assert.deepEqual(K.momentPlies(fake, L), [ply(3), ply(6), ply(12)]);
  bad(ply(13), 79, 50);
  assert.deepEqual(K.momentPlies(fake, L).filter(p => p >= ply(12)), [ply(13)], 'one of the two positions with the same better move');
});

/* ---------- while the deeper check runs ---------- */
test('moments while the check runs: only one whose own positions are checked, and those are searched first, in move order', () => {
  let seen = 0;
  for (const { g, L, plies } of all()) {
    const rests = p => [p - 1, p, p + 1];
    assert.deepEqual(K.sureMoments(g, L, null), plies, g.id);
    assert.deepEqual(K.sureMoments(g, L, new Set()), plies, g.id);
    for (const p of plies) for (const i of rests(p)) assert.ok(!K.sureMoments(g, L, new Set([i])).includes(p), `${g.id} ${p}: shown while ${i} is not checked`);
    if (!plies.length) { assert.equal(K.checkNext(g, L, [0, 1, 2]), null, g.id); continue; }
    seen++;
    // every position flagged at once: the first moment is sure after at most 3 searches
    const left = g.san.map((_, i) => i), pend = new Set(left);
    let n = 0;
    while (!K.sureMoments(g, L, pend).length) { const i = K.checkNext(g, L, left); left.splice(left.indexOf(i), 1); pend.delete(i); n++; }
    assert.ok(n <= 3 && K.sureMoments(g, L, pend)[0] === plies[0], `${g.id}: ${n} searches`);
  }
  assert.ok(seen >= 10);
});

test('moments are asked in move order: a later one waits while an earlier one is not checked, and a stalled check still has the checked ones', () => {
  let seen = 0;
  for (const { g, L, plies } of all()) {
    if (plies.length < 2 || plies[1] - plies[0] <= 2) continue;
    seen++;
    const pend = new Set([plies[0]]);
    assert.deepEqual(K.sureMoments(g, L, pend), [], g.id);
    assert.ok(K.checkedMoments(g, L, pend).includes(plies[1]) && !K.checkedMoments(g, L, pend).includes(plies[0]), g.id);
    assert.ok(K.unchecked(plies[0], pend) && !K.unchecked(plies[1], pend), g.id);
    for (const p of plies) assert.ok(K.isMoment(g, L, p), `${g.id} ${p}`);
  }
  assert.ok(seen >= 3);
});

/* ---------- answered, and reviewed ---------- */
test('state: answering all the moments reviews the game; it stays reviewed; old reviews still count', () => {
  const rev = { id: 'x', gameId: 'x' }, plies = [10, 20, 30];
  assert.deepEqual(K.keyState(plies, rev), { plies, answered: 0, next: 0, done: false });
  assert.equal(K.markAnswered(rev, plies, 10), true);
  assert.equal(K.keyState(plies, rev).next, 1);
  assert.equal(K.markAnswered(rev, plies, 10), false, 'nothing changes the second time');
  assert.equal(K.nextMoment(plies, rev, 0), 1);
  K.markAnswered(rev, plies, 30);
  assert.equal(K.keyState(plies, rev).done, false);
  assert.equal(K.nextMoment(plies, rev, 2), 1, 'left halfway and answered the last one first');
  K.markAnswered(rev, plies, 20);
  assert.equal(rev.km, true);
  assert.deepEqual(rev.seen, [10, 30, 20], 'what the earlier review counted is kept up to date');
  assert.equal(K.keyState(plies, rev).done, true);
  assert.equal(K.keyState([12, 40], rev).done, true, 'a later look picks other moments: still reviewed');
  assert.equal(K.nextMoment(plies, rev, 0, true), 1);
  assert.equal(K.nextMoment(plies, rev, 2, true), null);
  assert.equal(K.nextMoment(plies, rev, 2), null);
});

test('a moment answered right is kept apart from one only answered (rev.right: the mistakes not to ask again as unfixed)', () => {
  const rev = { id: 'x' }, plies = [10, 20];
  K.markAnswered(rev, plies, 10, false);
  assert.deepEqual(rev.right || [], []);
  assert.equal(K.markAnswered(rev, plies, 20, true), true);
  assert.deepEqual(rev.right, [20]);
  assert.equal(K.markAnswered(rev, plies, 20, true), false);
  assert.equal(K.markAnswered(rev, plies, 10, true), true, 'got right on a later look');
  assert.deepEqual(rev.right, [20, 10]);
});

test('state: reviewState (the Today gate) takes the new rev.km and both old kinds of review', () => {
  for (const x of all()) {
    const need = mistakePlies(x.g, x.L);
    const old = need.length ? { seen: need } : { sum: true };
    assert.equal(reviewState(x.g, x.L, old).done, true, `${x.g.id}: an old review stays reviewed`);
    assert.equal(reviewState(x.g, x.L, { km: true }).done, true, x.g.id);
    assert.equal(reviewState(x.g, x.L, {}).done, false, x.g.id);
    assert.equal(reviewState(x.g, x.L, null).done, false, x.g.id);
  }
});

test('accepted: the stored lines close to the best, and any mate', () => {
  for (const x of all()) for (const p of x.plies) {
    const fen = x.fens[p];
    assert.ok(K.accepted(x.g, p, fen, x.g.ev[p].l[0].pv[0]), where(x, p));
    assert.ok(!K.accepted(x.g, p, fen, x.g.uci[p]), `${where(x, p)}: the move he played is not an answer`);
    for (const l of x.g.ev[p].l) if (K.accepted(x.g, p, fen, l.pv[0]) && !new Chess(after(fen, l.pv[0])).isCheckmate()) {
      // within 5 of the best; or a repair of the mistake (retry.js): under 10 from the best; or clearly better than the game's move with the
      // result of the best kept: a winning position still winning (70 % or more), a level one under 10 from the best
      const top = winFor(x.g.ev[p].l[0], x.g.color), his = winFor(l, x.g.color), loss = top - his;
      const r = { right: false, tried: his, best: top }, judged = { uci: l.pv[0], played: x.g.uci[p], me: x.g.color, lines: x.g.ev[p].l, next: K.nextLine(x.g, p) };
      assert.ok(loss <= 5 || loss < 10 && repairs(r, judged) || (top >= 70 ? his >= 70 : loss < 10 && his > 30) && closer(r, judged), where(x, p));
    }
  }
});

/* ---------- the words are true ---------- */
const VALUE = { 'a queen': 8, 'a rook': 4, 'a bishop': 2, 'a knight': 2, 'a pawn': 1, 'two pawns': 2, material: 1 };
// what a phrase is worth at least: its pieces, and for a trade ("a knight for a pawn") what was won less what was given
const sideValue = s => s.split(/, | and /).reduce((n, x) => n + (VALUE[x] ?? NaN), 0);
const valueOf = w => { const [a, b] = w.split(' for '); return Math.max(1, sideValue(a) - (b ? sideValue(b) : 0)); };
// every phrase is made of one side's pieces (js/keyrev.js WON_PHRASES, and two or three of them)
const known = w => w.split(' for ').every(s => s.split(/, | and /).every(x => K.WON_PHRASES.includes(x) || /^(two|three|four) (pawns|knights|bishops|rooks)$/.test(x)));

// the gains of `side` after each of the other side's replies, from the first one where it is ahead
// (`open`: after a reply that is itself a capture, the best capture still on the board is counted: the line stops inside an exchange)
const gains = (fen, moves, side, open = false, owed = 0) => { // (`owed`: what was taken from `side` by the move just before `fen`)
  const c = new Chess(fen), other = side === 'w' ? 'b' : 'w', bal = () => material(c, side) - material(c, other), start = bal(), out = [];
  let n = 0;
  for (const u of moves.slice(0, 10)) {
    let m; try { m = c.move(uci(u)); } catch (e) { break; }
    if (++n % 2 === 0 || c.isCheckmate()) out.push(bal() - start - owed + (open && m.captured ? Math.max(0, ...c.moves({ verbose: true }).filter(x => x.captured).map(x => seeGain(c.fen(), x.to))) : 0));
  }
  const i = out.findIndex(v => v > 0);
  return i < 0 ? [] : out.slice(i);
};

test('wins: the smallest gain from the first settled point on, not what the line happens to pick up later', () => {
  // 1.e4 c5 2.Nf3 e5: Nxe5 wins one pawn; the second one of this line is Black's to give away later
  const c = new Chess(); for (const m of ['e4', 'c5', 'Nf3', 'e5']) c.move(m);
  const pv = ['f3e5', 'g8f6', 'f1c4', 'd7d5', 'e4d5', 'f8d6'];
  assert.equal(gains(c.fen(), pv, 'w').at(-1), 2, 'the line does end two pawns up');
  assert.deepEqual(K.winsAlong(c.fen(), pv), { n: 1, words: 'a pawn', at: 2 });
  // a pawn taken and given back is not won; two taken at once are two
  assert.deepEqual(K.winsAlong(c.fen(), ['f3e5', 'g8f6', 'e5f7', 'e8f7', 'b1c3', 'd7d6']), { n: 0, words: '' });
  assert.deepEqual(K.winsAlong('4k3/8/8/3p4/8/2pp4/1PP5/3QK3 w - - 0 1', ['b2c3', 'e8e7']), { n: 1, words: 'a pawn', at: 2 });
  // and one that only falls on the fourth move of the line is not the first move's doing
  const wait = ['d1d2', 'e8e7', 'd2d1', 'e7e8'], quiet = '4k3/8/8/3p4/8/8/8/3QK3 w - - 0 1';
  assert.equal(K.winsAlong(quiet, [...wait, 'd1d5', 'e8e7']).words, 'a pawn');
  assert.equal(K.winsAlong(quiet, [...wait, 'd1d2', 'e8e7', 'd2d5', 'e7e8']).words, '');
});

test('material is named by the pieces captured, never by what they are worth', () => {
  const won = (fen, pv) => K.winsAlong(fen, pv).words;
  // a knight taken for a pawn is said as that, not as "two pawns"
  assert.equal(won('4k3/8/4p3/3n4/4P3/8/8/4K3 w - - 0 1', ['e4d5', 'e6d5', 'e1e2', 'e8e7']), 'a knight for a pawn');
  assert.equal(won('4k3/8/4p3/3r4/8/1B6/8/4K3 w - - 0 1', ['b3d5', 'e6d5', 'e1e2', 'e8e7']), 'a rook for a bishop');
  assert.equal(won('4k3/8/8/3n4/4P3/8/8/4K3 w - - 0 1', ['e4d5', 'e8e7']), 'a knight');
  assert.equal(won('4k3/8/8/3b4/4P3/8/8/4K3 w - - 0 1', ['e4d5', 'e8e7']), 'a bishop');
});

test('mates: none longer than 5 is named, and only a check gets the advice about checks', () => {
  // made-up lines on a bare board: a quiet first move, a long mate, a check
  const fen = '6k1/5ppp/8/8/8/8/5PPP/R2Q2K1 w - - 0 1';
  const game = (best, mate, played = 'h2h3', reply = { t: 'c', v: 0, pv: ['g8f8'] }) => ({ id: 'x', color: 'w', startFen: fen, san: [new Chess(fen).move(uci(played)).san], uci: [played],
    ev: [{ l: [{ t: 'm', v: mate, pv: [best] }] }, { l: [reply] }] });
  const L = [{ ply: 0, color: 'w', loss: 40 }];
  const open = '6k1/5pp1/7p/8/8/8/5PPP/R2Q2K1 w - - 0 1'; // (with a flight square Qd8+ is a check and not yet mate)
  const quiet = game('a1b1', 3), check = { ...game('d1d8', 2), startFen: open }, long = game('a1b1', 9);
  assert.equal(K.reason(quiet, 0, 'a1b1').kind, 'mate');
  assert.deepEqual(K.rememberPick(quiet, L, [0]), { ply: 0, say: 'Before you move, look for a forced mate.', ex: 'Rb1 starts a forced mate in 3.' });
  assert.match(K.rememberSay(check, L, [0]), /^Look at every check first: on move 1, Qd8\+ would have led to mate\.$/);
  assert.equal(K.reason(long, 0, 'a1b1').kind === 'mate', false);
  assert.doesNotMatch(K.reason(long, 0, 'a1b1').say, /mate/);
  assert.doesNotMatch(K.rememberSay(long, L, [0]), /every check|his checks|mate/);
  // and against him: a long mate allowed is not named; a quiet mating reply gets the fact, not "look at his checks"
  const allow = mate => ({ ...game('a1b1', 0, 'h2h3', { t: 'm', v: -mate, pv: ['g8f8'] }), ev: [{ l: [{ t: 'c', v: 0, pv: ['a1b1'] }] }, { l: [{ t: 'm', v: -mate, pv: ['g8f8'] }] }] });
  assert.deepEqual(K.rememberPick(allow(3), L, [0]), { ply: 0, say: 'Before you move, ask what he threatens.', ex: 'h3 allows a forced mate in 3; Rb1 does not.' });
  assert.notEqual(K.reason(allow(13), 0, 'a1b1').kind, 'allowed');
  assert.doesNotMatch(K.rememberSay(allow(13), L, [0]), /every check|his checks|mate/);
});

// every sentence about a moment, for the engine's move and for every other move that would be accepted
function* reasons() {
  for (const x of all()) for (const p of x.plies) for (const l of x.g.ev[p].l) {
    const u = l.pv[0];
    if (K.accepted(x.g, p, x.fens[p], u)) yield { x, p, u, r: K.reason(x.g, p, u) };
  }
}

test('reasons: every sentence is true on its board', () => {
  const kinds = {};
  for (const { x, p, u, r } of reasons()) {
    const { g, fens } = x, fen = fens[p], at = where(x, p), me = g.color, mv = new Chess(fen).move(uci(u));
    kinds[r.kind] = (kinds[r.kind] || 0) + 1;
    assert.equal(r.m, mv.san, at);
    assert.equal(r.played, g.san[p], at);
    // a sentence about what his answer does names the move of the game; the others name the better move
    const punishes = ['fork', 'defender', 'threat'].includes(r.kind) || r.kind === 'loses' && !r.say.includes(r.m);
    assert.ok(r.say.includes(punishes ? r.played : r.m) && /\.$/.test(r.say) && !/undefined|null|NaN/.test(r.say), `${at}: ${r.say}`);
    assert.ok(r.say.split(/\s+/).length <= 16, `${at}: too long: ${r.say}`);
    // the answer names the better move first; the caption under that move is about it
    const answer = K.betterSay(r);
    assert.ok(answer.startsWith(`Better was ${r.m}`) && /^Better was \S+(\.|: .+\.)$/.test(answer) && answer.split(/\s+/).length <= 19, `${at}: ${answer}`);
    assert.ok(K.captionSay(r).includes(r.m) && !K.captionSay(r).startsWith('After '), `${at}: ${K.captionSay(r)}`);
    const line = g.ev[p].l.find(l => l.pv[0] === u), reply = g.ev[p + 1] && g.ev[p + 1].l && g.ev[p + 1].l[0];
    const mateFor = l => l && l.t === 'm' && l.v !== 0 ? ((me === 'w') === (l.v > 0) ? Math.abs(l.v) : -Math.abs(l.v)) : 0;
    if (r.kind === 'mate') {
      if (r.n === 1) assert.ok(new Chess(after(fen, u)).isCheckmate(), at);
      else {
        assert.equal(mateFor(line), r.n, at);
        const c = new Chess(fen); for (const m of line.pv) c.move(uci(m));
        if (line.pv.length >= r.n * 2 - 1) assert.ok(c.isCheckmate(), `${at}: the stored mate does not end in mate`);
      }
    } else if (r.kind === 'stalemate') {
      assert.ok(new Chess(fens[p + 1]).isStalemate(), at);
      assert.ok(!new Chess(after(fen, u)).isStalemate(), at);
    } else if (r.kind === 'allowed') {
      assert.equal(-mateFor(reply), r.n, at);
      assert.ok(mateFor(line) >= 0, `${at}: the better move is mated too`);
    } else if (r.kind === 'wins' || r.kind === 'back') {
      assert.ok(known(r.words), `${at}: ${r.words}`);
      // a line that stops inside an exchange is read with it played out, and then the win must hold against every answer too
      const v = valueOf(r.words);
      assert.ok(Math.min(...gains(fen, line.pv, me)) >= v || Math.min(...gains(fen, line.pv, me, true)) >= v && winsSurely(fen, u, v, line.pv), `${at}: ${r.say}`);
      const c = new Chess(fen), behind = material(c, me) < material(c, me === 'w' ? 'b' : 'w');
      assert.equal(r.kind === 'back', behind && !r.words.includes(' for '), at); // ("wins back a knight for a pawn" is not said)
    } else if (r.kind === 'loses') {
      assert.ok(known(r.words), `${at}: ${r.words}`);
      // (a trade counts the piece my move of the game took: "he wins a queen for a knight" after I took a knight)
      const took = r.words.includes(' for ') ? { p: 1, n: 3, b: 3, r: 5, q: 9 }[new Chess(fen).move(uci(g.uci[p])).captured] || 0 : 0;
      // the line's own count, or (a bigger win further on in it, as the full explanation tells it) every answer played out on the board
      const gave = { p: 1, n: 3, b: 3, r: 5, q: 9 }[new Chess(fen).move(uci(g.uci[p])).captured] || 0;
      assert.ok(Math.min(...gains(fens[p + 1], reply.pv, me === 'w' ? 'b' : 'w', false, took)) >= valueOf(r.words) || winsSurely(fens[p + 1], reply.pv[0], valueOf(r.words) + gave, reply.pv), `${at}: ${r.say}`);
      if (/does not/.test(r.say)) assert.ok(line.pv.length >= 5, `${at}: "he does not" from a line of ${line.pv.length}: ${r.say}`);
    } else if (['fork', 'defender', 'threat'].includes(r.kind)) {
      const c = new Chess(fens[p + 1]), his = c.move(uci(reply.pv[0]));
      assert.ok(r.say.includes(his.san), `${at}: ${r.say}`);
    } else if (r.kind === 'bands') {
      assert.ok(K.BANDS.indexOf(r.a) < K.BANDS.indexOf(r.b), `${at}: ${r.say}`);
      assert.equal(r.say.startsWith('With '), K.BANDS.indexOf(r.a) > K.BANDS.indexOf('about equal'), `${at}: ${r.say}`); // "keeps you" only for equal and better
      assert.equal(r.b, K.bandAt(g, fens, p + 1), at);
    } else if (r.kind === 'pawns') {
      const d = (me === 'w' ? 1 : -1) * (line.v - reply.v) / 100;
      assert.ok(Math.abs(d - r.d) <= 0.25 + 1e-9, `${at}: ${r.say} (${d})`);
    } else assert.ok(['move', 'plain'].includes(r.kind), r.kind);
  }
  assert.ok(kinds.move && kinds.bands && kinds.loses && kinds.wins, JSON.stringify(kinds));
});

test('the start: the result, and a sentence that fits the game', () => {
  for (const x of all()) {
    const { g, L, fens, plies } = x, score = resultScore(g.result), { say, none } = K.startLines(g, L, plies);
    assert.equal(K.resultWord(g), score === 1 ? 'You won' : score === 0 ? 'You lost' : 'A draw');
    assert.equal(!!none, !plies.length, g.id);
    if (none.startsWith('No real')) assert.equal(mistakePlies(g, L).length, 0, g.id);
    if (!say) continue;
    assert.ok(/\.$/.test(say) && say.split(/\s+/).length <= 16, `${g.id}: ${say}`);
    const pts = graphPoints(g).map(v => (g.color === 'w' ? v : 100 - v)), end = pts[pts.length - 1];
    const m = /move (\d+)/.exec(say);
    if (m) assert.ok(+m[1] >= 1 && +m[1] <= K.moveNo(fens, g.san.length), `${g.id}: ${say}`);
    if (/^You /.test(say) && /ran out of time/.test(say)) assert.ok(score === 0 && end >= 40, g.id);
    if (/^He ran out of time/.test(say)) assert.ok(score === 1 && end <= 35, g.id);
    if (/resigned/.test(say)) assert.ok(score === 0 && end >= 40, g.id);
    if (/came back from a losing|saved a losing/.test(say)) assert.ok(Math.min(...pts) <= 20 && score > 0, `${g.id}: ${say}`);
    const turn = /turned on move (\d+): from (.+) to (.+)\.$/.exec(say);
    if (turn) assert.ok(K.BANDS.includes(turn[2]) && K.BANDS.includes(turn[3]) && turn[2] !== turn[3], `${g.id}: ${say}`);
    if (/on you were winning|then on you were winning/.test(say)) assert.ok(score === 1 && end >= 70, g.id);
  }
});

const LESSON = /^(Look at captures and threats first[.:]|Look at every check first[.:]|Before you move, (ask what he threatens\.|look for a forced mate\.|check what he can answer\.|look at his checks:|ask what he can take:)|When you are winning, check that|You spent \d+ seconds)/;
test('the end: a lesson from the biggest slip, always a general one, the fact of that board under it', () => {
  let ends = 0, examples = 0;
  for (const x of all()) {
    const { g, L, plies, fens } = x, pick = K.rememberPick(g, L, plies);
    if (!plies.length) { assert.equal(pick, null); continue; }
    ends++;
    const p = pick.ply, r = K.reason(g, p, g.ev[p].l[0].pv[0]);
    assert.equal(p, K.biggestOf(L, plies), g.id);
    assert.ok(plies.every(q => L[q].loss <= L[p].loss), g.id);
    assert.match(pick.say, LESSON, where(x, p));
    assert.equal(K.rememberSay(g, L, plies), pick.say);
    // under it only what is true of this board: the reason the moment's own screen gives, and nothing when the lesson already names the move
    if (K.VERDICTS.includes(r.kind)) { // never where each move left him: what the better move does, or only its name
      assert.ok(pick.ex.includes(r.m), `${where(x, p)}: ${pick.ex}`);
      assert.doesNotMatch(pick.ex, /keeps you (winning|clearly|a bit|about)|you were|you are (winning|clearly|a bit|about)|was about|stronger than/, where(x, p));
      examples++;
    } else if (pick.ex) { examples++; assert.equal(pick.ex, r.say, where(x, p)); } else assert.ok(pick.say.includes(r.m) || pick.say.includes(r.played), `${where(x, p)}: ${pick.say}`);
    const m = /move (\d+)/.exec(pick.say);
    if (m) assert.equal(+m[1], K.moveNo(fens, p), `${where(x, p)}: ${pick.say}`);
    const t = /spent (\d+) seconds/.exec(pick.say);
    if (t) assert.equal(+t[1], K.spentOn(g, p).spent, where(x, p));
  }
  assert.ok(ends > 0 && examples > 0);
});

/* ---------- a try the stored lines do not settle, graded as Retry grades it ---------- */
// White can take on d5, push e5, or leave the e-pawn; he played Rh2 and lost it
const PAWN = '4k3/8/8/3p4/4P3/8/8/4K2R w - - 0 1';
const line = (v, dp, ...pv) => ({ t: 'c', v, dp, pv });
const pawnGame = (best, reply = line(-150, 18, 'd5e4', 'e1d2')) => ({ id: 'x', color: 'w', startFen: PAWN, san: ['Rh2'], uci: ['h1h2'], ev: [{ l: best }, { l: [reply] }] });
// an engine that says these lines for the moves it is asked about
const engine = vals => async (fen, o) => ({ l: (o.only || Object.keys(vals)).map(u => line(vals[u], o.depth, u, 'e8e7')).sort((a, b) => b.v - a.v) });
const OPTS = { depth: 14, floor: 12, movetime: 200, total: 1000 };

test('grading: a good move the stored lines do not hold is right, a worse one is not, and the move of the game never', async () => {
  const g = pawnGame([line(120, 18, 'e4d5', 'e8d7')]);
  assert.equal(K.accepted(g, 0, PAWN, 'e4e5'), false, 'not without the engine');
  const good = await K.gradeKey(g, 0, PAWN, 'e4e5', { ...OPTS, search: engine({ e4d5: 120, e4e5: 110 }) });
  assert.equal(good.right, true);
  assert.equal(good.after.pv[0], 'e8e7', 'the line after his move comes with it');
  assert.equal((await K.gradeKey(g, 0, PAWN, 'e1d1', { ...OPTS, search: engine({ e4d5: 120, e1d1: -200 }) })).right, false);
  const own = await K.gradeKey(g, 0, PAWN, 'h1h2', { ...OPTS, search: engine({ e4d5: 120, h1h2: 120 }) });
  assert.deepEqual([own.right, own.own], [false, true]);
});

test('grading: a shallow stored value neither refuses nor accepts a move', async () => {
  const g = pawnGame([line(120, 18, 'e4d5', 'e8d7'), line(-300, 6, 'e4e5', 'e8e7'), line(115, 6, 'e1d1', 'd5e4')]);
  assert.equal(K.gradeStored(g, 0, PAWN, 'e4e5').right, null);
  assert.equal(K.gradeStored(g, 0, PAWN, 'e1d1').right, null);
  assert.equal(K.accepted(g, 0, PAWN, 'e4d5'), true, 'the stored best is the answer shown');
  assert.equal((await K.gradeKey(g, 0, PAWN, 'e4e5', { ...OPTS, search: engine({ e4d5: 120, e4e5: 118 }) })).right, true);
});

test('grading: a search that fails, comes back shallow or comes too late is "not known", never wrong', async () => {
  const g = pawnGame([line(120, 18, 'e4d5', 'e8d7')]);
  for (const [name, search] of [['fails', async () => { throw new Error('gone'); }], ['cancelled', async () => ({ b: null, l: [] })],
    ['shallow', async (f, o) => ({ l: o.only.map(u => line(0, 5, u)) })], ['late', () => new Promise(() => {})]]) {
    const r = await K.gradeKey(g, 0, PAWN, 'e4e5', { ...OPTS, total: name === 'late' ? 120 : 1000, search });
    assert.equal(r.right, null, name);
  }
});

test('grading: a move that repairs the mistake is right and marked so (the best is named), stored or searched', async () => {
  const g = pawnGame([line(450, 18, 'e4d5', 'e8d7'), line(330, 18, 'e4e5', 'e8e7'), line(-80, 18, 'h1h2', 'd5e4')], line(-80, 18, 'd5e4'));
  const stored = K.gradeStored(g, 0, PAWN, 'e4e5');
  assert.deepEqual([stored.right, stored.better], [true, true]);
  assert.equal(K.accepted(g, 0, PAWN, 'e4e5'), true);
  assert.equal(K.gradeStored(g, 0, PAWN, 'e4d5').better, undefined, 'the best move itself names nothing');
  const searched = await K.gradeKey(g, 0, PAWN, 'e1d1', { ...OPTS, search: engine({ e4d5: 450, e1d1: 300 }) });
  assert.deepEqual([searched.right, searched.better], [true, true]);
  assert.equal((await K.gradeKey(g, 0, PAWN, 'e1d1', { ...OPTS, search: engine({ e4d5: 450, e1d1: 150 }) })).right, false);
});

test('picking: a move that is within the rule by what the position after it is worth is not a moment', () => {
  const g = pawnGame([line(120, 18, 'e4d5', 'e8d7')], line(100, 18, 'd5e4'));
  const L = [{ ply: 0, color: 'w', label: 'mistake', loss: 12, wb: 61, wa: 49 }];
  assert.deepEqual(K.momentPlies(g, L), []);
  assert.deepEqual(K.momentPlies(pawnGame([line(120, 18, 'e4d5', 'e8d7')]), L), [0]);
});

test('reasons: "he does not" is never said from a line too short to show it', () => {
  // (the pawn he takes must stay taken: the f5 and g6 pawns guard it. Without them the rook picks it up, and "he wins a pawn" is false)
  const KEPT = '4k3/8/6p1/3p1p2/4P3/8/8/4K2R w - - 0 1';
  const short = { ...pawnGame([line(120, 18, 'e4d5', 'e8d7'), line(110, 18, 'e4e5', 'e8e7')]), startFen: KEPT };
  assert.equal(K.reason(short, 0, 'e4e5').say, 'After Rh2 he wins a pawn.');
  assert.notEqual(K.reason({ ...short, startFen: PAWN }, 0, 'e4e5').say, 'After Rh2 he wins a pawn.');
  const long = { ...pawnGame([line(120, 18, 'e4d5', 'e8d7'), line(110, 18, 'e4e5', 'e8e7', 'h1h3', 'e7e6', 'h3e3', 'e6e7')]), startFen: KEPT };
  assert.equal(K.reason(long, 0, 'e4e5').say, 'After Rh2 he wins a pawn; after e5 he does not.');
  // and a 2-ply reply proves a win only when every answer is played out: here the pawn is taken back
  const held = pawnGame([line(120, 18, 'e4d5', 'e8d7')], line(-150, 18, 'd5e4', 'e1d2'));
  held.startFen = '4k3/8/8/3p4/4P3/8/8/4R1K1 w - - 0 1';
  Object.assign(held, { san: ['Kf2'], uci: ['g1f2'] });
  assert.equal(K.punishOf(held, 0).n, 0);
});

test('his answer to the move of the game: a fork is named, with the moves that show it', () => {
  const g = { id: 'f', color: 'w', startFen: '4k3/8/8/8/3n4/Q7/7P/4K3 w - - 0 1', san: ['h3'], uci: ['h2h3'],
    ev: [{ l: [line(600, 18, 'a3e3', 'e8d7')] }, { l: [line(-900, 18, 'd4c2', 'e1d2', 'c2a3', 'd2c3')] }] };
  const p = K.punishOf(g, 0);
  assert.deepEqual([p.kind, p.say, p.cap, p.plies], ['fork', 'After h3, Nc2+ forks your king and queen.', 'Nc2+ forks your king and queen.', 3]);
  assert.equal(K.reason(g, 0, 'a3e3').say, p.say);
});

test('the start: a move it names is one of the moments', () => {
  let named = 0;
  for (const x of all()) {
    const { g, L, plies, fens } = x, say = K.startSay(g, L, plies), m = /(?:turned|slip came) on move (\d+)/.exec(say);
    if (m && plies.length) assert.ok(plies.some(p => K.moveNo(fens, p) === +m[1]), `${g.id}: ${say} (moments: ${plies.map(p => K.moveNo(fens, p))})`);
    // moments somewhere else: the sentence does not point at a move he will not be shown
    const all2 = /(?:turned|slip came) on move (\d+)/.exec(K.startSay(g, L, []));
    if (!all2) continue;
    named++;
    const other = L.find(e => e.color === g.color && K.moveNo(fens, e.ply) !== +all2[1] && K.moveNo(fens, e.ply) !== +all2[1] - 1);
    if (other) assert.doesNotMatch(K.startSay(g, L, [other.ply]), new RegExp(`(?:turned|slip came) on move ${all2[1]}\\b`), g.id);
  }
  assert.ok(named > 0);
});

/* ---------- Hebrew ---------- */
const he = s => { const { t, keep } = mask(s); return HE[t] ? unmaskHe(queenFix(HE[t], keep), keep) : null; };
test('every sentence the review can say has Hebrew', () => {
  const said = new Set(['Find a better move than Nf3.', 'Move 12', 'Full game', 'Review again', 'Remember this', 'You won', 'You lost', 'A draw', 'Start review', 'Continue', 'Done', 'Next',
    'Hint', 'Show me', 'Try again', 'Right', 'Not this', 'Answer', 'Checking…', 'Game review', '1 of 3', 'In the game: Nf3', 'What happened after Nf3', 'The marked piece moves. It counts as a miss.',
    'That is the move you played.', 'There is a better move.', 'Better move', 'In the game you played Nf3.', "Couldn't check that move. Try again.", 'Previous move', 'Next move', 'Back to the answer']);
  for (const x of all()) {
    const { say, none } = K.startLines(x.g, x.L, x.plies);
    const last = K.rememberPick(x.g, x.L, x.plies);
    for (const s of [say, none, last && last.say, last && last.ex]) if (s) said.add(s);
  }
  for (const { r } of reasons()) for (const s of [r.say, K.betterSay(r), K.captionSay(r)]) said.add(s);
  for (const x of all()) for (const q of x.plies) { const p = K.punishOf(x.g, q); if (p && p.cap) said.add(p.cap); if (p && p.say) said.add(p.say); }
  for (const b of K.BANDS) said.add(`Now you are ${b}.`);
  for (const s of ['After g5, Nf3 forks your king and rook.', 'Nf3 forks your king and rook.', 'After g5, Nf3 takes the only defender of your bishop.', 'Nf3 takes the only defender of your bishop.',
    'After g5 he answers Nf3, threatening mate.', 'After g5 he answers Nf3, attacking your knight on e7.', 'After g5 he answers Nf3, pinning your knight on e7 to your queen.',
    'After g5 he answers Nf3, and his pawn is one step from queening.']) said.add(s);
  const phrases = [...K.WON_PHRASES, 'a knight for a pawn', 'a rook for a bishop', 'a rook and a pawn', 'a bishop and two pawns', 'two knights'];
  for (const w of phrases) said.add(`After h3 he wins ${w}.`);
  // the variants the games at hand may not reach
  for (const a of K.BANDS) for (const b of K.BANDS) if (a !== b) { said.add(`The game turned on move 9: from ${a} to ${b}.`); said.add(`Nf3 keeps you ${a}; after h3 you were ${b}.`); said.add(`With Nf3 you are ${a}; after h3 you were ${b}.`); }
  for (const w of phrases) for (const s of [`Nf3 wins ${w}.`, `Nf3 wins back ${w}.`, `After h3 he wins ${w}; after Nf3 he does not.`, `Look at captures and threats first: on move 9, Nf3 would have won ${w}.`,
    `Look at captures and threats first: on move 9, Nf3 would have won back ${w}.`, `Before you move, ask what he can take: h3 gave him ${w}.`]) said.add(s);
  for (const s of ['Qh7# is checkmate.', 'h3 was stalemate; Nf3 keeps the game going.', 'Nf3 starts a forced mate in 4.', 'h3 allows mate in one; Nf3 does not.', 'h3 allows a forced mate in 3; Nf3 does not.',
    'Nf3 was about a pawn better than h3.', 'Nf3 was about 1.5 pawns better than h3.', 'Nf3 was stronger than h3.', 'Look at every check first: on move 9, Qh7# would have led to mate.',
    'When you are winning, check that he still has a move: h3 was stalemate.', 'Before you move, look at his checks: h3 allowed a mate.', 'You spent 4 seconds on move 9. Next time, check his replies.',
    'Look at captures and threats first.', 'Look at every check first.', 'Before you move, ask what he threatens.', 'Before you move, look for a forced mate.', 'Before you move, check what he can answer.']) said.add(s);
  // the answer's form, for every kind of reason
  for (const s of ['Better was Nf3.', 'Better was Nf3: it is checkmate.', 'Better was Nf3: it starts a forced mate in 4.', 'Better was Nf3: h3 was stalemate; Nf3 keeps the game going.',
    'Better was Nf3: h3 allows mate in one; Nf3 does not.', 'Better was Nf3: it wins a pawn.', 'Better was Nf3: it wins back a rook.', 'Better was Nf3: after h3 he wins a pawn; after Nf3 he does not.',
    'Better was Nf3: after h3 he answers Bxe4, threatening mate.', 'Better was Nf3: with Nf3 you are clearly worse; after h3 you were losing.', 'Better was Nf3: it keeps you about equal; after h3 you were losing.',
    'Better was Nf3: it was about a pawn better than h3.']) said.add(s);
  const missing = [...said].filter(s => !hasHebrew(s));
  assert.deepEqual([...new Set(missing.map(s => mask(s).t))].slice(0, 30), []);
  for (const s of said) {
    const out = he(s); if (out == null) continue; // (a word of the word list, not a sentence)
    const bare = out.replace(/⁦[^⁩]*⁩/g, '');
    assert.doesNotMatch(bare, /[A-Za-z]{2}|⟦/, `${mask(s).t} -> ${out}`);
  }
});

test('queenFix: the queen\'s own predicate turns feminine; a word about a place, or after a new subject "זה", does not', () => {
  const q = s => queenFix(s, ['queen', 'd2']);
  assert.equal(q('ה⟦0⟧ שלך מותקף.'), 'ה⟦0⟧ שלך מותקפת.');
  assert.equal(q('תשים את ה⟦0⟧ במקום שבו היא שומר על ⟦1⟧.'), 'תשים את ה⟦0⟧ במקום שבו היא שומרת על ⟦1⟧.');
  for (const s of ['תזיז את ה⟦0⟧ למקום בטוח.', 'ל⟦0⟧ שלו אין מקום בטוח.', 'עם ה⟦0⟧ זה פשוט וחזק יותר.']) assert.equal(q(s), s);
});

test('a sentence names the pinned piece once, and a check alone is no reason', async () => {
  const { moveSay } = await import('../js/bscreen.js');
  assert.equal(moveSay('4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1', 'f1b5', true), 'Bb5 pins his knight on c6 to his king.');
  const check = { id: 'check-only', color: 'w', san: ['a3'], uci: ['a2a3'], startFen: '1k6/8/8/8/8/8/P7/R3K3 w - - 0 1', ev: [{ b: 'a1b1', l: [{ t: 'c', v: 500, pv: ['a1b1'], dp: 16 }] }, { b: null, l: [] }] };
  const r = K.reason(check, 0, 'a1b1');
  assert.equal(r.m, 'Rb1+');
  assert.equal(r.kind, 'plain', r.say);
});

test('a pawn the better move wins is named even when the stored line stops between his capture and my recapture', () => {
  // axb5 wins a pawn; the line ends on ...Bxf5 with exf5 still to come. b3 takes nothing and loses nothing: his Ne7 is not why it was worse
  const fen = 'r1b4r/3q1kb1/p2p1pn1/1p1PpNpp/P1p1P3/2P2P1P/1PQ3PN/R1B1R1K1 w - - 1 21';
  const l = (v, pv) => ({ t: 'c', v, pv: pv.split(' '), dp: 17 });
  const g = { id: 'm', color: 'w', startFen: fen, san: ['b3'], uci: ['b2b3'], clk: [], tc: '900+10',
    ev: [{ b: 'a4b5', l: [l(312, 'a4b5 g6f4 c1f4 g5f4 b5a6 d7c7 g1h1 c8f5')] }, { b: 'g6e7', l: [l(137, 'g6e7 f5e3 c4b3 c2b3 b5a4 a1a4 d7a7 c1a3')] }] };
  assert.equal(K.reason(g, 0, 'a4b5').say, 'axb5 wins a pawn.');
  assert.equal(K.rememberPick(g, { 0: { ply: 0, loss: 12 } }, [0]).say, 'Look at captures and threats first: on move 21, axb5 would have won a pawn.');
});

test('his answer is counted as the full explanation counts it: a pawn taken with check and the queen next is not "a pawn"', () => {
  // made up: the queen on d6 is already attacked by the c5 pawn; h6 ignores that, and Qxf7+ takes a pawn with check first
  const start = '4k3/5p1p/3q4/2P5/2Q5/1B6/8/4K3 b - - 0 1', pv = ['c4f7', 'e8d8', 'c5d6', 'd8c8'];
  const g = { id: 'two', color: 'b', startFen: start, san: ['h6'], uci: ['h7h6'], clk: [], tc: '0',
    ev: [{ l: [{ t: 'c', v: 0, pv: ['d6e5'] }] }, { l: [{ t: 'c', v: 1000, pv }] }] };
  const p = K.punishOf(g, 0), full = explain(g, { ply: 0, san: 'h6', uci: 'h7h6', best: 'd6e5', kind: 'tactic', clk: null }).lines.flat().join(' ');
  assert.equal(p.words, 'a queen and a pawn');
  assert.ok(full.includes(p.words), full);
});
