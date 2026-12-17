// Every sentence the review, the coach and the analysis board say must be true on the board (the 2026-12-17 bug hunt, "chess truth":
// T1-T7, G5, G6). Real seed positions; each test fails on the old wording.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { classifyGame, fensOf, replyWins, goodMoves, attacksFrom, VAL } from '../js/core.js';
import { explain, explainBetter } from '../js/explain.js';

const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const seed = read('../data/games-seed.json');
const game = id => seed.find(g => g.id.startsWith(id));
const bal = (c, me) => { let s = 0; for (const r of c.board()) for (const q of r) if (q) s += (q.color === me ? 1 : -1) * VAL[q.type]; return s; };

test('T1: a capture whose retake does not lose material is not "hung" (40d049ec 19.Qxd8, a queen trade)', () => {
  const g = game('40d049ec'), e = classifyGame(g).events.find(x => x.san === 'Qxd8');
  assert.ok(e && e.kind !== 'hung' && e.kind !== 'ignored', e && e.kind);
  const x = explain(g, e);
  assert.ok(!x.lines.some(l => /can be taken|wins him|you are .* down|rook's worth|queen's worth/.test(l)), x.lines.join(' | '));
});
test('T1: every "hung" or "ignored" event in the seed games is a reply that really wins material, never my own capture that came out ahead', () => {
  let n = 0;
  for (const g of seed) {
    const fens = fensOf(g);
    for (const e of classifyGame(g).events) if (e.kind === 'hung' || e.kind === 'ignored') {
      const reply = g.ev[e.ply + 1].l[0].pv[0];
      assert.ok(replyWins(fens[e.ply + 1], reply), `${g.id} ply ${e.ply} ${e.san}: his ${reply} wins nothing`); n++;
    }
  }
  assert.ok(n > 10, 'hung events checked: ' + n);
});

test('T5: no mistake is made of the engine\'s own move (7fe30856 7.Nxd4)', () => {
  const g = game('7fe30856');
  assert.ok(!classifyGame(g).events.some(e => e.ply === 12), 'ply 12 is still an event');
  let n = 0;
  for (const s of seed) for (const e of classifyGame(s).events) { assert.notEqual(e.uci, e.best, `${s.id} ply ${e.ply}: "You played ${e.san}. Better was ${e.san}."`); assert.ok(!goodMoves(s.ev[e.ply], s.color).includes(e.uci), `${s.id} ply ${e.ply}`); n++; }
  assert.ok(n > 500);
  // and the sentence itself never repeats the move
  for (const s of seed) for (const e of classifyGame(s).events) { const h = explain(s, e).headline; const m = /^You played (\S+)\. Better was (\S+)\.$/.exec(h); if (m) assert.notEqual(m[1], m[2], h); }
});

// (a clean win of one rook or one queen is named since 2026-12-17: "a rook", "a queen", js/trade.js wonWords)
const AMOUNT = { 'a pawn': 1, 'two pawns': 2, 'a piece': 3, 'a rook\'s worth of material': 5, 'a queen\'s worth of material': 9, 'a rook': 5, 'a queen': 9 };
test('T6: "The line A B C D wins X" shows the moves that win X (d09264a7 and e561904b)', () => {
  let n = 0;
  for (const g of seed) {
    const fens = fensOf(g);
    for (const e of classifyGame(g).events) {
      for (const l of explain(g, e).lines) {
        const m = /^The line (.+) wins (a pawn|two pawns|a piece|a rook's worth of material|a queen's worth of material|a rook|a queen)\.$/.exec(l); if (!m) continue;
        const c = new Chess(fens[e.ply]), start = bal(c, g.color);
        for (const san of m[1].split(' ')) c.move(san);
        assert.ok(bal(c, g.color) - start >= AMOUNT[m[2]], `${g.id} ply ${e.ply}: "${l}" but those moves win ${bal(c, g.color) - start}`); n++;
      }
    }
  }
  assert.ok(n > 30, 'sentences checked: ' + n);
  const g = game('d09264a7'), e = classifyGame(g).events.find(x => x.ply === 82) || null;
  if (e) assert.ok(!explain(g, e).lines.some(l => /^The line Bxg3 Bxg3 Nxg3 Qf2 wins/.test(l)));
});

test('T7: "pins his bishop to his queen" is not said when the bishop just takes the pinner (5abb3bae 11...Bxf3)', () => {
  const fen = 'r2q1rk1/pp3pp1/2n2n1p/8/1b1P2bB/2N2N2/PP2BPPP/R2QK2R b KQ - 3 11';
  const out = explainBetter({ fenBefore: fen, best: 'g4f3', betterLine: ['g4f3'], betterEval: { t: 'c', v: 0, pv: ['g4f3'] }, me: 'b', afterBadLine: null, punishFirst: null, punishSan: '', fenAfterBad: null });
  assert.ok(!out.some(l => /pins his bishop on e2/.test(l)), out.join(' | '));
  // everywhere: a pin is only claimed when the pinned piece cannot take the pinner
  let n = 0;
  for (const g of seed) {
    const fens = fensOf(g);
    for (const e of classifyGame(g).events) {
      const b = g.ev[e.ply], a = g.ev[e.ply + 1];
      const out = explainBetter({ fenBefore: fens[e.ply], best: e.best, betterLine: b.l[0].pv, betterEval: b.l[0], me: g.color, afterBadLine: a && a.l[0], punishFirst: a && a.l[0] ? a.l[0].pv[0] : null, punishSan: '', fenAfterBad: fens[e.ply + 1] });
      for (const l of out) {
        const m = /^(\S+) .*pins his \w+ on ([a-h][1-8]) to his/.exec(l); if (!m) continue;
        const c = new Chess(fens[e.ply]); const mv = c.move(m[1]);
        assert.ok(!c.moves({ verbose: true }).some(x => x.from === m[2] && x.to === mv.to), `${g.id} ply ${e.ply}: ${l}`); n++;
      }
    }
  }
  assert.ok(n > 0, 'no pin sentence in the seeds');
});


test('"X attacks his knight on b4" is said only when the moved piece did not attack it before (explainBetter)', () => {
  let n = 0;
  for (const g of seed) {
    const fens = fensOf(g);
    for (const e of classifyGame(g).events) {
      const b = g.ev[e.ply], a = g.ev[e.ply + 1];
      const out = explainBetter({ fenBefore: fens[e.ply], best: e.best, betterLine: b.l[0].pv, betterEval: b.l[0], me: g.color, afterBadLine: a && a.l[0], punishFirst: a && a.l[0] ? a.l[0].pv[0] : null, punishSan: '', fenAfterBad: fens[e.ply + 1] });
      for (const l of out) {
        const m = /^(\S+) .*attacks his (.+?)(?: and takes| and gives| and pins|\.$)/.exec(l); if (!m) continue;
        const c0 = new Chess(fens[e.ply]), mv = c0.move(m[1]), was = new Set(attacksFrom(new Chess(fens[e.ply]), mv.from));
        for (const x of m[2].split(' and ')) { const sq = x.split(' on ')[1]; if (sq) { assert.ok(!was.has(sq), `${g.id} ply ${e.ply}: ${l}`); n++; } }
      }
    }
  }
  assert.ok(n > 10, 'attack sentences: ' + n);
});
