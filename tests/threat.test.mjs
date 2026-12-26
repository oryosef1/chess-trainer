// His threats (docs/specs/2026-12-18-his-threats.md), acceptance tests 1 to 6. Expected values are typed here by hand: the fixture
// (tools/make_threat_fixture.py) only stores Stockfish 19's lines (depth 20) of each position, and the seed files their 1M-node searches.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { classifyGame, CLSV, threatOf, quietOf, spotKey, winFor, fensOf, captureNet, nullMoveFen } from '../js/core.js';
import { blunderItem } from '../js/bc.js';
import { threatPlies, ownerOf, thrItem, thrItemAt, thrPool, thrPick, thrId, parryKind, lastMoveRole, thrQueue, refMoves, tierOf, threatAt, step2Of, temptOf, thrSearchGame, threatCarried, smallerThreat, stopClaim, thrFacts, THR_DAY, THR_PLAN } from '../js/threat.js';
import { FIX_KEY } from '../js/roast.js';
import { kindCounts } from '../js/stats.js';
import { plan } from '../js/plan.js';

const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const BACKUP = process.env.CT_BACKUP && existsSync(process.env.CT_BACKUP) ? process.env.CT_BACKUP : null;
const F = read('./fixtures/threats.json');
const SEED = read('../data/games-seed.json'), SEED_B = read('../data/games-seed-bi-p.json');
const game = p => SEED.find(g => g.id.startsWith(p));
const wbOf = x => winFor(x.real[0], x.fen.split(' ')[1]);
const thr = (name, wb = null) => { const x = F[name]; return threatOf(x.fen, x.lines, x.fen.split(' ')[1], wb == null ? wbOf(x) : wb); };

/* ---------- 1. threatOf on hand-checked positions ---------- */
test('1. the three positions of his games', () => {
  // The-Sample, Nov 29: 26...Rhc8 threatened ...Rxc1# (he played 27.Rxb7 after 6 seconds)
  const g1 = game('79fd2d56'), a = threatOf(fensOf(g1)[52], F.sample.lines, 'w', winFor(g1.ev[52].l[0], 'w'));
  assert.equal(a.real, true); assert.equal(a.move, 'c8c1'); assert.equal(a.type, 'back-rank mate'); assert.equal(a.mate, true);
  // sampler0905, Dec 3: 5.dxc3 threatened Bxf7+ and Qxd8
  const g2 = game('c1727cba'), b = threatOf(fensOf(g2)[9], F.sampler.lines, 'b', winFor(g2.ev[9].l[0], 'b'));
  assert.equal(b.real, true); assert.equal(b.move, 'c4f7'); assert.equal(b.type, 'check that wins material'); assert.equal(b.at, 3);
  // 1bd14e60 ply 25: the top move of the null move is O-O, never a threat. (At depth 20 its line wins nothing in 6 plies, so the first rule that fails is
  // the material rule; the castling rule itself is checked on the constructed position below.)
  const g3 = game('1bd14e60'), c = threatOf(fensOf(g3)[25], F.castle.lines, 'w', winFor(g3.ev[25].l[0], 'w'));
  assert.equal(c.real, false); assert.equal(c.move, 'e1g1'); assert.equal(c.why, 'none');
});
test('1. constructed positions: four capture threats, two forks, two mates, two quiet threats, castling, two checks', () => {
  const want = {
    'cap-bishop': ['b4c3', 'capture'], 'cap-knight': ['b3a1', 'capture'], 'cap-pawn': ['c5d4', 'capture'], 'cap-queen': ['c3d1', 'capture'],
    'fork-knight': ['d4e2', 'knight fork'], 'fork-pawn': ['d5d4', 'pawn fork'], 'mate-queen': ['h3h2', 'mate'], 'mate-back': ['e8e1', 'back-rank mate'],
    'quiet-near': ['c7c5', 'quiet'],
  };
  for (const [name, [move, type]] of Object.entries(want)) {
    const t = thr(name);
    assert.equal(t.real, true, name); assert.equal(t.move, move, name); assert.equal(t.type, type, name); assert.ok(t.accepted.includes(move), name);
  }
  assert.equal(thr('mate-queen').mate, true); assert.equal(thr('mate-back').mate, true);
  // ...b1=Q wins material but takes nothing the promoted piece attacks: quiet-far
  const qf = thr('quiet-far'); assert.equal(qf.real, false); assert.equal(qf.why, 'quiet-far'); assert.equal(qf.move, 'b2b1q');
  // ...O-O-O+ and ...Rxh8 wins a bishop, but a threat never starts with castling
  const ca = thr('castle-check'); assert.equal(ca.real, false); assert.equal(ca.why, 'castle'); assert.equal(ca.move, 'e8c8');
  // in check: no null move, no threat
  assert.equal(threatOf(F['check-rook'].fen, F['check-rook'].lines, 'w', 50), null);
  assert.equal(threatOf(F['check-knight'].fen, F['check-knight'].lines, 'w', 50), null);
});
test('1. three no-threat positions: two temptations that lose for him, one even trade', () => {
  for (const name of ['none-queen', 'none-bishop', 'none-even']) {
    const x = F[name]; assert.equal(quietOf(x.fen, x.lines, x.fen.split(' ')[1], wbOf(x)), true, name); assert.equal(thr(name).real, false, name);
  }
  // the temptations: Qxd4 (cxd4 takes the queen), Bxh2+ (the king takes the bishop), and in his game d09264a7 Nxf5 (exf5: a knight for a bishop)
  assert.deepEqual(temptOf(F['none-queen'].nm), { uci: 'd8d4', net: -8, v: 1 });
  assert.deepEqual(temptOf(F['none-bishop'].nm), { uci: 'd6h2', net: -2, v: 1 });
  assert.deepEqual(temptOf(F['none-even'].nm), { uci: 'g3f5', net: 0, v: 3 });
  assert.equal(captureNet(F['none-even'].nm, 'g3f5'), 0);
});
test('1. the rules give the why of the first that fails, and the band from 5 to 10 is never a no-threat', () => {
  // the knight fork position: passing costs him a lot; with his win chance at the top line's own, passing costs nothing: no threat
  const x = F['fork-knight'], top = winFor(x.lines[0], 'w');
  assert.equal(threatOf(x.fen, x.lines, 'w', top + 2).why, 'none');
  assert.equal(quietOf(x.fen, x.lines, 'w', top + 2), false); // the line still wins a rook: not a no-threat position either
  const q = F['none-queen'], qw = winFor(q.lines[0], 'w');
  assert.equal(quietOf(q.fen, q.lines, 'w', qw + 7), false); // passing would cost 7: in the band, never asked
  assert.equal(quietOf(q.fen, q.lines, 'w', qw + 3), true);
});

/* ---------- 2. classifyGame CLSV 5 ---------- */
const evAt = (g, ply) => classifyGame(g).events.find(e => e.ply === ply);
test('2. CLSV 5: the two threats of his games are missed', () => {
  assert.ok(CLSV >= 5, 'thr and prep came with CLSV 5; CLSV 6 (a loss he sees at once counts, 2026-12-17) keeps them');
  assert.equal(evAt(game('79fd2d56'), 52).thr, 'missed');
  assert.equal(evAt(game('c1727cba'), 9).thr, 'missed');
});
test('2. the ignored events with no threat before his move are none', () => {
  for (const [p, ply] of [['9d0d4e09', 71], ['612d3aef', 12], ['13b118d7', 19], ['4509e211', 55], ['c8d52439', 35], ['313a638e', 41], ['313a638e', 57]]) {
    const e = evAt(game(p), ply); assert.equal(e.kind, 'ignored', p + ' ' + ply); assert.equal(e.thr, 'none', p + ' ' + ply);
  }
});
test('2. backup game phr8le7 ply 42 (an ignored event, no threat)', { skip: !BACKUP && 'CT_BACKUP not set' }, () => {
  const g = read(BACKUP).games.find(x => x.id === 'phr8le7');
  g.thr = { v: 1, p: { 42: { nm: F.phr8le7.lines } } };
  const e = evAt(g, 42); assert.equal(e.kind, 'ignored'); assert.equal(e.thr, 'none');
});
test('2. both seed files carry the current clsv (5 or later) and thr; thr changes no sev, ply, drop or kind', () => {
  for (const g of [...SEED, ...SEED_B]) {
    assert.equal(g.clsv, CLSV, g.id); assert.ok(g.thr && g.thr.p && Array.isArray(g.thr.k), 'no thr ' + g.id);
    const bare = { ...g }; delete bare.thr; delete bare._fens;
    const a = classifyGame(g).events.map(e => [e.ply, e.sev, e.drop, e.kind]), b = classifyGame(bare).events.map(e => [e.ply, e.sev, e.drop, e.kind]);
    assert.deepEqual(a, b, g.id);
  }
  for (const g of SEED.filter((_, i) => i % 11 === 0)) assert.deepEqual(g.cls, classifyGame(g), 'stale seed ' + g.id);
});
test('2. backup game phr8le7: sev, ply, drop and kind are the same with and without thr', { skip: !BACKUP && 'CT_BACKUP not set' }, () => {
  const g = read(BACKUP).games.find(x => x.id === 'phr8le7'), a = classifyGame(g).events, b = classifyGame({ ...g, thr: { v: 1, p: { 42: { nm: F.phr8le7.lines } } } }).events;
  assert.deepEqual(a.map(e => [e.ply, e.sev, e.drop, e.kind]), b.map(e => [e.ply, e.sev, e.drop, e.kind]));
  assert.ok(a.length >= 1);
});
test('2. the stored document of a game keeps thr (gameDoc spreads the game)', () => {
  // app.js: gameDoc = g => ({ ...asStored(g), cls, clsv, lab, labv, ... }): the spread, so a game with thr is stored with it
  const src = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(src, /const gameDoc = g => \(\{ \.\.\.asStored\(g\), cls: S\.cls\[g\.id\]/);
  const g = game('79fd2d56'), doc = { ...g, cls: classifyGame(g) };
  assert.deepEqual(doc.thr, g.thr);
});
test('2. prep: the event needs his last move', () => {
  // somewhere in the owner's games: prep events exist, all on material or mate events
  const ev = SEED.flatMap(g => g.cls.events);
  assert.ok(ev.filter(e => e.prep).length >= 20);
  for (const e of ev.filter(x => x.prep)) assert.ok(['hung', 'ignored', 'tactic', 'miscount', 'trade'].includes(e.kind), e.kind);
});

/* ---------- 3. spotKey ---------- */
test('3. a tactic event that is a missed threat counts under ignored only (weak spots, villains, the roast)', () => {
  const e = { kind: 'tactic', thr: 'missed', sev: 'blunder', oppJustBlundered: false };
  assert.equal(spotKey(e), 'ignored'); assert.equal(FIX_KEY(e), 'ignored');
  assert.equal(spotKey({ kind: 'tactic', thr: 'none' }), 'tactic'); assert.equal(spotKey({ kind: 'tactic' }), 'tactic');
  assert.equal(FIX_KEY({ kind: 'missed', oppJustBlundered: true }), 'punish'); assert.equal(FIX_KEY({ kind: 'trade' }), 'miscount');
  // Changed 2026-12-19 (docs/specs/2026-12-19-one-truth.md D1): the weak spots and the villains count in js/stats.js (kindOf = counted, then FIX_KEY,
  // which is built on spotKey); app.js reads those counts and keeps spotKey only in focusList. The same event counts under ignored there too.
  const src = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), sx = readFileSync(new URL('../js/stats.js', import.meta.url), 'utf8');
  assert.match(sx, /export const FIX_KEY = e => \{ const k = spotKey\(e\)/); assert.match(sx, /export const kindOf = e => \(counted\(e\) \? FIX_KEY\(e\) : null\)/);
  assert.match(sx, /const k = kindOf\(e\); if \(!k \|\| !by\[k\]\) continue;/); // villains
  assert.match(src, /SX\.kindCounts\(gs, S\.cls\)/); assert.match(src, /SX\.kindOf\(x\.e\) === 'tactic'/); assert.match(src, /spotKey\(e\) !== kind/);
  assert.deepEqual(kindCounts([{ id: 'x' }], { x: { events: [e, { kind: 'tactic', thr: 'none', sev: 'blunder' }, { kind: 'tactic', sev: 'mistake' }] } }), { ignored: 1, tactic: 1 });
});

/* ---------- 4. js/threat.js on fixture games ---------- */
test('4. threatPlies: every event ply not in check, at most 6 threat and 3 no-threat candidates, the same list twice', () => {
  for (const g of SEED.slice(0, 30)) {
    const ev = classifyGame(g).events, a = threatPlies(g, ev), b = threatPlies(g, ev), fens = fensOf(g);
    assert.deepEqual(a, b);
    for (const e of ev) assert.equal(a.includes(e.ply), !new Chess(fens[e.ply]).inCheck(), g.id + ' ' + e.ply);
    assert.ok(a.filter(p => !ev.some(e => e.ply === p)).length <= 9, g.id);
    assert.deepEqual(a, g.thr.k, 'the seed searched the same list ' + g.id);
  }
});
test('4. ownerOf follows the five rules', () => {
  const g = game('79fd2d56'), ev = classifyGame(g).events, e52 = ev.find(e => e.ply === 52), none = () => false;
  // 1. a deck item keeps its moment
  assert.equal(ownerOf(g, e52, id => id === `bc-${g.id}-52`), 'bc');
  assert.equal(ownerOf(g, e52, id => id === `r-${g.id}-52`), 'ref');
  // 2. drill D first when it serves the moment
  assert.equal(ownerOf(g, { ...e52, oppJustBlundered: true }, none, { punServes: () => true }), 'pun');
  // 3. a missed threat is His threats'
  assert.equal(e52.thr, 'missed'); assert.equal(ownerOf(g, e52, none, { punServes: () => false }), 'thr');
  // 4. a blunder drill A can ask, else a counted visible blunder for Missed positions
  const bl = SEED.flatMap(x => classifyGame(x).events.map(e => ({ g: x, e }))).find(({ e }) => e.sev === 'blunder' && e.kind === 'hung' && e.thr !== 'missed' && !e.oppJustBlundered);
  assert.equal(ownerOf(bl.g, bl.e, none, { punServes: () => false }), 'bc');
  const sl = SEED.flatMap(x => classifyGame(x).events.map(e => ({ g: x, e }))).find(({ g: x, e }) => e.sev === 'blunder' && e.kind !== 'deep' && e.visible && !e.oppJustBlundered && e.thr !== 'missed' && !blunderItem(x, e));
  assert.ok(sl, 'a counted visible blunder drill A cannot ask'); assert.equal(ownerOf(sl.g, sl.e, none, { punServes: () => false }), 'pos');
  // 5. a good move of his
  assert.equal(ownerOf(g, { ply: 40 }, none), 'thr');
});
test('4. items: the recapture is dropped, no step 2 on a missed kind or after his blunder, thrPick falls back to the nearest', () => {
  const all = SEED.flatMap(g => { const ev = classifyGame(g).events; return Object.keys(g.thr.p).map(p => ({ g, ply: +p, e: ev.find(x => x.ply === +p) })); });
  let recap = 0, missedKind = 0;
  for (const { g, ply, e } of all) {
    const it = thrItem(g, ply, e), T = threatAt(g, ply); if (!T || !T.real || ply < 8) continue;
    const last = g.uci[ply - 1], best = (g.thr.p[ply].r || g.ev[ply].l)[0].pv[0];
    if (g.san[ply - 1].includes('x') && best.slice(2, 4) === last.slice(2, 4)) { recap++; assert.equal(it, null, 'recapture ' + g.id + ' ' + ply); }
    if (it && e && (e.kind === 'missed' || e.oppJustBlundered)) { missedKind++; assert.equal(it.step2, false, g.id + ' ' + ply); assert.equal(step2Of(g, ply, e), false); }
  }
  assert.ok(recap >= 5, 'recaptures seen ' + recap); assert.ok(missedKind >= 1, 'missed-kind items seen ' + missedKind);
  const pool = [{ id: 'a', rating: 1250 }, { id: 'b', rating: 1450 }, { id: 'c', rating: 1650 }, { id: 'd', rating: 1500 }];
  assert.deepEqual(thrPick(pool, 2300, 2).map(x => x.id), ['c', 'd']);
  assert.deepEqual(thrPick(pool, 1250, 1, () => 0.99).map(x => x.id), ['a']);
  assert.equal(thrPick(pool, 1450, 4).length, 4);
});
test('4. tiers, the sentence pickers', () => {
  // The-Sample: a mate threat is tier 3; sampler: Bxf7+ after his capture dxc3: a check that wins material, tier 2
  assert.equal(tierOf(game('79fd2d56'), 52, threatAt(game('79fd2d56'), 52)), 3);
  assert.equal(tierOf(game('c1727cba'), 9, threatAt(game('c1727cba'), 9)), 2);
  // parryKind: his bishop on b4 attacks the knight on c3 (the line is typed here: ...Bxc3, then Kf1)
  const pf = '6k1/5ppp/8/8/1b6/P1N5/5PPP/3R2K1 w - - 0 1', PT = threatOf(pf, [{ t: 'c', v: -200, pv: ['b4c3', 'g1f1'] }], 'w', 70);
  assert.equal(parryKind(pf, PT, 'c3e4'), 'move');   // the knight moves out of the attack
  assert.equal(parryKind(pf, PT, 'd1d3'), 'guard');  // the rook guards it
  assert.equal(parryKind(pf, PT, 'a3b4'), 'take');   // the pawn takes the bishop
  assert.equal(parryKind(pf, PT, 'd1d8'), 'hit');    // a check: he must answer it first
  assert.equal(parryKind(pf, PT, 'h2h3'), 'stop');
  const back = F['mate-back'], TB = thr('mate-back');
  assert.equal(parryKind(back.fen, TB, 'g2g3'), 'stop');  // luft: it stops the back-rank mate
  assert.equal(parryKind(back.fen, TB, 'c3e2'), 'block'); // the knight stands on the e-file
  assert.equal(parryKind(back.fen, TB, 'c5e7'), 'block');
  // the last move: The-Sample's ...Rhc8 brought the rook to c8: "from there it hits your rook on c1"
  const g = game('79fd2d56'), R = lastMoveRole(fensOf(g)[51], g.uci[51], threatAt(g, 52));
  assert.deepEqual(R, { role: 'moved', piece: 'r', sq: 'c8', target: 'r', tsq: 'c1' });
});

/* ---------- 5. real data ---------- */
test('5. the owner\'s seed games: missed threats 25 to 50, threat items 330 to 600, no-threat items 150 to 400, every answer legal', () => {
  const ev = SEED.flatMap(g => g.cls.events), missed = ev.filter(e => e.thr === 'missed').length;
  const P = thrPool(SEED, g => g.cls.events);
  console.log(`# missed ${missed}, threat items ${P.threats.length} (${P.threats.filter(x => x.step2).length} step 2), no-threat items ${P.nones.length}`);
  assert.ok(missed >= 25 && missed <= 50, 'missed ' + missed);
  assert.ok(P.threats.length >= 330 && P.threats.length <= 600, 'threat items ' + P.threats.length);
  assert.ok(P.nones.length >= 150 && P.nones.length <= 400, 'no-threat items ' + P.nones.length);
  for (const it of [...P.threats, ...P.nones]) {
    const g = SEED.find(x => x.id === it.gameId), T = threatAt(g, it.ply), c = new Chess(T.nm);
    for (const u of it.kind === 'threat' ? T.accepted : [it.tempt]) assert.ok(c.moves({ verbose: true }).some(m => m.from + m.to === u.slice(0, 4)), it.id + ' ' + u);
  }
});

/* ---------- 6. the load and the migration ---------- */
test('6. at most 10 a day: 30 due gives 10 and no new item; 4 due gives 4 due and 4 new', () => {
  assert.deepEqual(thrQueue({ due: 30, poolNew: 300 }), { due: 10, new: 0 });
  assert.deepEqual(thrQueue({ due: 4, poolNew: 300 }), { due: 4, new: 4 });
  assert.deepEqual(thrQueue({ due: 4, poolNew: 300, doneToday: 8, newToday: 0 }), { due: 2, new: 0 });
  assert.deepEqual(thrQueue({ due: 0, poolNew: 2 }), { due: 0, new: 2 });
  // the day plan with those queues: the Calculation block holds 10 due and no new row; then 4 and 4
  const q30 = thrQueue({ due: 30, poolNew: 300 }), P1 = plan({ hours: 5, queues: { calc: [{ id: 'thr', kind: 'thr', n: q30.due }, { id: 'thrnew', kind: 'thr', n: q30.new }] } });
  const c1 = P1.blocks.find(b => b.id === 'calc').entries; assert.equal(c1.find(e => e.id === 'thr').planned, 10); assert.equal(c1.find(e => e.id === 'thrnew').planned, 0);
  const q4 = thrQueue({ due: 4, poolNew: 300 }), P2 = plan({ hours: 5, queues: { calc: [{ id: 'thr', kind: 'thr', n: q4.due }, { id: 'thrnew', kind: 'thr', n: q4.new }] } });
  const c2 = P2.blocks.find(b => b.id === 'calc').entries; assert.equal(c2.find(e => e.id === 'thr').planned, 4); assert.equal(c2.find(e => e.id === 'thrnew').planned, 4);
});
test("6. Today's plan asks 6 a day, a session he starts himself stays 10", () => {
  assert.deepEqual(thrQueue({ due: 30, poolNew: 300, day: THR_PLAN }), { due: 6, new: 0 });
  assert.deepEqual(thrQueue({ due: 2, poolNew: 300, day: THR_PLAN }), { due: 2, new: 4 });
  assert.deepEqual(thrQueue({ due: 30, poolNew: 300, doneToday: 6, day: THR_PLAN }), { due: 0, new: 0 });
  assert.equal(THR_PLAN, 6); assert.equal(THR_DAY, 10);
});
test('6. refMig moves a ref item to its owner with its step and due', () => {
  const bl = SEED.flatMap(x => x.cls.events.map(e => ({ g: x, e }))).find(({ e }) => e.sev === 'blunder' && e.kind === 'hung' && e.visible && e.thr !== 'missed' && !e.oppJustBlundered);
  const g = bl.g, e = bl.e;
  const ref = { id: `r-${g.id}-${e.ply}`, kind: 'ref', gameId: g.id, ply: e.ply, due: '2026-12-20', step: 2, reps: 3, lapses: 1, last: 1765000000000 };
  const lost = { id: 'r-nogame-5', kind: 'ref', gameId: 'nogame', ply: 5, due: '2026-12-20', step: 0, reps: 1, lapses: 0 };
  const free = [...g.san.keys()].find(p => !g.cls.events.some(x => x.ply === p)); // (a ply with no event: as if a newer classification dropped it)
  const noEvent = { id: `r-${g.id}-${free}`, kind: 'ref', gameId: g.id, ply: free, due: '2026-12-21', step: 1, reps: 1, lapses: 0 };
  const moves = refMoves([ref, lost, noEvent, { id: 'x', kind: 'bc' }], id => SEED.find(x => x.id === id), x => x.cls.events, () => false, { punServes: () => false });
  assert.equal(moves.length, 3);
  assert.equal(moves[0].act, 'move');
  assert.deepEqual(moves[0].to, { id: `bc-${g.id}-${e.ply}`, kind: 'bc', gameId: g.id, ply: e.ply, due: '2026-12-20', step: 2, reps: 3, lapses: 1, last: 1765000000000 });
  assert.equal(moves[1].act, 'drop');   // its game is gone: nothing can ask it
  assert.equal(moves[2].act, 'keep');   // no event any more: kept as it is, never lost
  // an id that is in the deck already keeps its own schedule: the ref item is kept too
  assert.equal(refMoves([ref], id => SEED.find(x => x.id === id), x => x.cls.events, id => id === `bc-${g.id}-${e.ply}`, { punServes: () => false })[0].act, 'keep');
});
test('6. the search of a game never blocks on a position with no line: it is recorded empty and the game is done', async () => {
  // White to move; after his pass Black has no legal move (stalemate): no search at all, recorded with no lines
  const stale = { id: 'stale', startFen: 'k7/2Q5/8/8/8/8/8/K7 w - - 0 1', color: 'w', san: ['Kb1'], uci: ['a1b2'], ev: [], thr: { v: 1, k: [0], p: {} } };
  let calls = 0; const r0 = await thrSearchGame(stale, [], () => { calls++; return { l: [] }; });
  assert.deepEqual(r0, { changed: true, done: true }); assert.equal(calls, 0); assert.deepEqual(stale.thr.p[0].nm, []); assert.equal(stale.thr.done, 1);
  // a search that answers no line is recorded empty too; a search that throws ends the pass (not done), and the next pass goes on from there
  const g = JSON.parse(JSON.stringify(game('79fd2d56'))), k = g.thr.k.slice(0, 3); g.thr = { v: 1, k, p: {} };
  const ok = { l: [{ t: 'c', v: 0, pv: ['a2a3', 'a7a6', 'b2b3', 'b7b6', 'c2c3', 'c7c6', 'd2d3', 'd7d6'] }] };
  const r1 = await thrSearchGame(g, g.cls.events, () => { throw new Error('engine gone'); });
  assert.deepEqual(r1, { changed: false, done: false }); assert.ok(!g.thr.done); assert.equal(Object.values(g.thr.p).filter(p => Array.isArray(p.nm)).length, 0);
  let n = 0; const r2 = await thrSearchGame(g, g.cls.events, () => (n++ === 1 ? { b: null, l: [] } : ok));
  assert.equal(r2.done, true); assert.equal(g.thr.done, 1); assert.deepEqual(g.thr.p[k[1]].nm, []); assert.ok(k.every(p => Array.isArray(g.thr.p[p].nm)));
  assert.ok(g.thr.p[k[0]].nm[0].pv.length <= 6, 'lines are kept to 6 plies');
});
test('6. thrItemAt rebuilds a stored item, and thrId names it', () => {
  const g = game('79fd2d56'), it = thrItemAt(g, classifyGame(g).events, 52);
  assert.equal(it.id, thrId(g.id, 52)); assert.equal(it.kind, 'threat'); assert.equal(it.src, 'missed'); assert.equal(it.move, 'c8c1');
});

test('a knight that moves to a square where it is simply taken has not moved out of the attack', () => {
  const pf = '6k1/5ppp/8/3p4/1b6/P1N5/5PPP/3R2K1 w - - 0 1', PT = threatOf(pf, [{ t: 'c', v: -200, pv: ['b4c3', 'g1f1'] }], 'w', 70);
  assert.equal(parryKind(pf, PT, 'c3e4'), 'stop');   // d5 takes it there
  assert.equal(parryKind(pf, PT, 'c3b5'), 'move');
});

test('after my move: the threat is carried out only when he really wins by it (an even trade is not a loss)', () => {
  const c = new Chess(); for (const m of ['e4', 'd5', 'exd5', 'Qxd5', 'Qf3']) c.move(m);
  const fen = c.fen(), T = { move: 'f3d5', mate: false, pv: ['f3d5', 'b8c6'], nm: nullMoveFen(fen) };
  // 3...Be6 4.Qxd5 Bxd5: the queens come off (the old threat line, replayed as it stands, reads it as a lost queen)
  assert.equal(threatCarried(fen, T, 'c8e6', ['c8e6', 'f3d5', 'e6d5']), null);
  assert.equal(threatCarried(fen, T, 'h7h6', ['h7h6', 'f3d5', 'c7c6']), 'f3d5'); // the queen is still there to be taken
  // a counterattack answers it: after c4 the knight's capture of the bishop costs him the queen
  const k = '4k3/8/8/3q2B1/4n3/8/2P5/4K3 w - - 0 1', K = { move: 'e4g5', mate: false, pv: ['e4g5'], nm: nullMoveFen(k) };
  assert.equal(threatCarried(k, K, 'c2c4'), null);
  assert.equal(threatCarried(k, K, 'e1e2'), 'e4g5');
  // a fork that is a check: it takes nothing at once, his reply and the line show it
  const f = 'r3k3/7p/8/1N6/8/8/8/4K3 b - - 0 1', F = { move: 'b5c7', mate: false, pv: ['b5c7', 'e8d7', 'c7a8'], nm: nullMoveFen(f) };
  assert.equal(threatCarried(f, F, 'h7h6', ['h7h6', 'b5c7', 'e8d7', 'c7a8']), 'b5c7');
  assert.equal(threatCarried(f, F, 'e8d7', ['e8d7', 'b5c3', 'a8e8']), null);
});

test('"a smaller threat" is only said of a move that wins something', () => {
  // him (White) to move again: h3 changes nothing, Bxf7 wins a pawn, Re8 mates
  const nm = '6k1/5ppp/8/8/2B5/8/5PPP/4R1K1 w - - 0 1';
  assert.equal(smallerThreat(nm, 'h2h3', { t: 'c', v: 300, pv: ['h7h6', 'g1f1', 'g8f8'] }, 'b'), false);
  assert.equal(smallerThreat(nm, 'c4f7', { t: 'c', v: 400, pv: ['g8f8', 'f7b3'] }, 'b'), true);
  assert.equal(smallerThreat(nm, 'e1e7', { t: 'm', v: 3, pv: ['h7h6'] }, 'b'), true);
});

test('a smaller threat that needs two checks before the piece falls is still a threat', () => {
  // Rb5+ Kd6 Rb6+ Kd7 Rgxe6: the bishop is won on his third move, each of his moves a check or a capture
  const nm = 'r5r1/PR4p1/4b1R1/3k1p1p/3p1P2/3K2P1/2P4P/8 w - - 0 1';
  assert.equal(smallerThreat(nm, 'b7b5', { t: 'c', v: 443, pv: ['d5d6', 'b5b6', 'd6d7', 'g6e6', 'a8a7'] }, 'b'), true);
  // a pawn won on his third move after two quiet ones is not
  const q = '6k1/1p6/8/8/8/8/8/R5K1 w - - 0 1';
  assert.equal(smallerThreat(q, 'a1a2', { t: 'c', v: 300, pv: ['g8f8', 'a2b2', 'f8g8', 'b2b7'] }, 'b'), false);
});

test('a move that drops material, the king or the game never "deals with" the threat', () => {
  // he threatens Bxb7; Qh3 is simply taken (gxh3), so Bxb7 is not what comes next
  const fen = 'rn2kb1r/ppp1pppp/4qn2/8/3P4/5B2/PPP2PPP/RNBQ1RK1 b kq - 0 7', T = { move: 'f3b7', mate: false, pv: ['f3b7'], nm: nullMoveFen(fen) };
  const claim = (uci, pv, w, best = 30) => stopClaim(fen, T, uci, { t: 'c', v: 0, pv }, w, best).kind;
  assert.equal(claim('e6h3', ['g2h3', 'b8c6', 'c2c3', 'e8c8'], 2), 'material');
  assert.equal(claim('c7c6', ['f1e1', 'e6d7', 'c2c4'], 33), 'dealt');
  assert.equal(claim('b8c6', ['f3c6', 'b7c6'], 25), 'dealt');   // his capture is taken back: nothing is lost
  assert.equal(claim('a7a6', ['f3b7', 'c7c6', 'b7a8'], 10), 'carried');
  assert.equal(claim('c7c6', ['f1e1', 'e6d7'], 10, 40), 'lost');
  assert.equal(stopClaim(fen, T, 'c7c6', { t: 'm', v: 2, pv: ['f1e1'] }, 0, 30).kind, 'mate');
});
