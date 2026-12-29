// Games played against every set of lines, by the rules of js/coachteach.js as the coached game uses them (js/app.js coachGame): every turn on
// which all the book's moves are new to him must be taught, whatever move order the game came by.
import test from 'node:test';
import assert from 'node:assert/strict';
import { moveAt, lineDone, playedMoves, allNew, isKnown, lineHere, markable, inOrder, contained } from '../js/coachteach.js';
import { moveKey, knownMoves } from '../js/openfair.js';
import { buildRegistry, learnPiece, learningCard, cardIdAt, posKey } from '../js/cards.js';
import { treeIndex } from '../js/spar.js';
import { Chess } from '../lib/chess.js';
import { SW_PIECES } from '../js/starter-white.js';
import { SS_PIECES } from '../js/starter-sic.js';
import { SB_E4PIECES, SB_DPIECES } from '../js/starter-black.js';
import { SQ_PIECES } from '../js/starter-qg.js';
import { SK_PIECES } from '../js/starter-kid.js';
import { EPIECES } from '../js/evans.js';
import { VPIECES } from '../js/vienna.js';
import { WPIECES } from '../js/white.js';
import { NPIECES } from '../js/najdorf.js';
import { DPIECES } from '../js/dtree.js';
import { PIECES } from '../js/caro.js';
import { DRPIECES } from '../js/dragon.js';

const T = (key, P, side, skip = 0) => ({ key, P, side, skip });
const white = () => T('white', WPIECES, 'w'), evans = () => T('evans', EPIECES, 'w', 6);
const SETS = {
  'starter White': [T('white', SW_PIECES, 'w')],
  'starter White and Evans': [T('white', SW_PIECES, 'w'), evans()],
  'starter White and Queen\'s Gambit': [T('white', SW_PIECES, 'w'), T('qg', SQ_PIECES, 'w')],
  'Queen\'s Gambit': [T('qg', SQ_PIECES, 'w')],
  'White, Open Sicilian and gambits': [white(), T('najdorf', NPIECES, 'w'), evans(), T('vienna', VPIECES, 'w', 2)],
  'starter against 1.e4': [T('caro', SB_E4PIECES, 'b')],
  'starter against 1.d4': [T('d', SB_DPIECES, 'b')],
  'starter Sicilian': [T('dragon', SS_PIECES, 'b')],
  "King's Indian": [T('kid', SK_PIECES, 'b')],
  'Slav and the rest': [T('d', DPIECES, 'b')],
  'Caro-Kann': [T('caro', PIECES, 'b')],
  'Accelerated Dragon': [T('dragon', DRPIECES, 'b')],
};

// one set, `games` games: the engine plays any book reply (so other move orders happen), he plays a move he knows, or any book move.
// prefer: the engine keeps to a line's own order when it can, as in the app
function play(trees, { games = 120, seed = 7, prefer = false } = {}) {
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x80000000;
  const pick = list => list[Math.floor(rnd() * list.length)];
  const all = trees.flatMap(t => t.P), book = { P: all }, index = treeIndex(book), mine = trees[0].side === 'w' ? 0 : 1;
  const regs = new Map(trees.map(t => [t, buildRegistry(t)])), cards = new Map(trees.map(t => [t, {}])), marked = new Set(), queue = new Set();
  const treeOf = P => trees.find(t => t.P.includes(P));
  const known = () => knownMoves(trees.map(t => ({ reg: regs.get(t), cards: cards.get(t), lines: t.P.filter(P => marked.has(P.id)) })), mine);
  const out = { taught: 0, missed: [], lines: 0, passed: 0 };
  for (let g = 0; g < games; g++) {
    const c = new Chess(), sans = [], poss = [];
    let lesson = null, tail = null;
    while (sans.length < 40) {
      const pos = posKey(c.fen()), here = index.get(pos), ply = sans.length;
      let san = null;
      if (ply % 2 === mine) {
        const books = here ? [...here.next] : [];
        if (lesson && !books.includes(moveAt(lesson, pos))) lesson = null;
        if (!books.length) break;
        const k = known(), played = playedMoves(poss, sans, mine), has = key => k.has(key) || played.has(key);
        const allOf = allNew(pos, books, k);
        if (!lesson) lesson = lineHere({ pos, books, lines: all.filter(P => !marked.has(P.id)), known: k, has, mine,
          info: P => ({ skip: treeOf(P).skip, met: queue.has(P.id), open: (P.requires || []).every(r => marked.has(r)), own: here.teach.includes(P), order: treeOf(P).P.indexOf(P) }) });
        if (lesson && !isKnown(pos, moveAt(lesson, pos), k)) {
          san = moveAt(lesson, pos); out.taught++;
          const t = treeOf(lesson), id = cardIdAt(regs.get(t), pos, san);
          if (id && !cards.get(t)[id]) cards.get(t)[id] = learningCard({ today: '2026-12-29', now: 1 });
        } else {
          if (allOf) out.missed.push(`${sans.join(' ')} -> ${books.join('/')}`);
          const sure = books.filter(s => isKnown(pos, s, k));
          san = pick(sure.length && rnd() < 0.8 ? sure : books);
        }
      } else {
        const ahead = lesson || tail, next = ahead ? moveAt(ahead, pos) : null;
        if (next) san = next;
        else if (here && here.next.size) san = pick(prefer ? inOrder(all, sans, [...here.next]) : [...here.next]);
        else break;
      }
      poss.push(pos); c.move(san); sans.push(san);
      if (lesson && lineDone(lesson, posKey(c.fen()), mine)) {
        const t = treeOf(lesson), k = known(), played = playedMoves(poss, sans, mine);
        const done = markable([...contained(t.P, lesson).filter(N => !marked.has(N.id)), lesson], mine, key => k.has(key) || played.has(key), t.skip);
        for (const L of done) { marked.add(L.id); queue.delete(L.id); learnPiece({ reg: regs.get(t), cards: cards.get(t), P: L, today: '2026-12-29', now: 1 }); out.lines++; }
        if (!done.includes(lesson)) { queue.add(lesson.id); out.passed++; }
        tail = lesson; lesson = null;
      }
    }
  }
  return out;
}

for (const [name, trees] of Object.entries(SETS)) {
  test(`${name}: every new book move is taught`, () => {
    for (const prefer of [false, true]) {
      const r = play(trees, { prefer });
      assert.ok(r.taught > 0 && r.lines > 0, `taught ${r.taught}, lines ${r.lines}`);
      assert.deepEqual(r.missed.slice(0, 3), [], `${r.missed.length} of ${r.missed.length + r.taught} new turns not taught`);
    }
  });
}
