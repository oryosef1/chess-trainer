// The opening texts against the board: every `why`, quiz, plan and trap text of every opening line, with the position it talks about.
//   node tools/check_opening_texts.mjs                         material claims and named moves (no engine)
//   node tools/check_opening_texts.mjs --engine CACHE.jsonl    Stockfish on the positions the texts judge (1 thread, kept in CACHE)
//                                      [--depth 18]
//   node tools/check_opening_texts.mjs --sheet DIR CACHE.jsonl one readable file per tree: each text, its pieces and the engine's lines
// The mechanical pass only finds candidates for a person to read. The material part is also a unit test (tests/opening-texts.test.mjs).
import { Chess } from '../lib/chess.js';
import { quizPly } from '../js/truth.js';
import { PIECES } from '../js/caro.js';
import { WPIECES, WORDER } from '../js/white.js';
import { DPIECES } from '../js/dtree.js';
import { DRPIECES, BINI_DRPIECES } from '../js/dragon.js';
import { NPIECES } from '../js/najdorf.js';
import { SW_PIECES } from '../js/starter-white.js';
import { SB_E4PIECES, SB_DPIECES } from '../js/starter-black.js';
import { SQ_PIECES } from '../js/starter-qg.js';
import { SS_PIECES } from '../js/starter-sic.js';
import { SK_PIECES } from '../js/starter-kid.js';
import { EPIECES } from '../js/evans.js';
import { VPIECES } from '../js/vienna.js';
import { binifyRep } from '../js/rep_bini.js';

const bini = binifyRep({ WPIECES, WORDER });
// (the Grünfeld tree of js/grunfeld.js is the second profile's D tree under other ids, so it is not listed twice)
export const TREES = [
  ['caro', 'b', PIECES], ['white', 'w', WPIECES], ['slav', 'b', DPIECES], ['dragon', 'b', DRPIECES], ['bini-dragon', 'b', BINI_DRPIECES],
  ['sicilian', 'w', NPIECES], ['starter-white', 'w', SW_PIECES], ['starter-e4', 'b', SB_E4PIECES], ['starter-d4', 'b', SB_DPIECES],
  ['starter-qg', 'w', SQ_PIECES], ['starter-sic', 'b', SS_PIECES], ['starter-kid', 'b', SK_PIECES],
  ['evans', 'w', EPIECES], ['vienna', 'w', VPIECES], ['bini-scandi', 'b', bini.caro.P], ['bini-white', 'w', bini.white.P], ['bini-grunfeld', 'b', bini.d.P],
];

const play = (c, san) => { try { return c.move(san); } catch (e) { return null; } };
const after = (fen, sans) => { const c = new Chess(fen || undefined); for (const s of sans) if (!play(c, s)) return null; return c.fen(); };
const lineFen = moves => after(null, moves);

// Every text of a line, with the position it is about. -> { id, field, text, fen, side, path }
export function textsOf(P, side) {
  const out = [], moves = P.moves.split(' '), mine = side === 'w' ? 0 : 1;
  const add = (field, text, path, extra = {}) => { const fen = text && lineFen(path); if (fen) out.push({ id: P.id, field, text, fen, side, path, ...extra }); };
  for (const [san, text] of Object.entries(P.why || {})) {
    let i = -1;
    for (let j = P.from; j < moves.length; j++) if (j % 2 === mine && moves[j] === san) { i = j; break; }
    if (i < 0) i = moves.findIndex((m, j) => j % 2 === mine && m === san);
    if (i >= 0) add('why.' + san, text, moves.slice(0, i + 1), { move: san });
  }
  const q = P.quiz;
  if (q) {
    const k = quizPly(moves, P.from, mine, q);
    if (k >= 0) {
      const path = moves.slice(0, k);
      add('quiz.q', q.q, path);
      q.options.forEach((o, n) => {
        const san = typeof o === 'object' ? o.san : o, p = [...path, san], right = n === q.answer;
        if (o.t) add(`quiz.${san}.t`, o.t, p, { move: san, right });
        if (o.why) add(`quiz.${san}.why`, o.why, p, { move: san, right });
      });
    }
  }
  if (P.plan) {
    add('plan.text', P.plan.text, moves);
    add('plan.q', P.plan.q, moves);
    (P.plan.options || []).forEach((t, n) => add('plan.opt' + n, t, moves, { right: n === P.plan.answer }));
  }
  if (P.trap) {
    const path = [...P.trap.start.split(' '), ...P.trap.moves.split(' ')];
    add('trap.text', P.trap.text, path, { start: P.trap.start.split(' ').length });
  }
  return out;
}
// every distinct (text, position) once, under the first tree that has it
export function allTexts(trees = TREES) {
  const seen = new Set(), out = [];
  for (const [tree, side, P] of trees) for (const piece of P) for (const t of textsOf(piece, side)) {
    const k = t.text + '|' + t.fen + '|' + side;
    if (seen.has(k)) continue;
    seen.add(k); out.push({ tree, ...t });
  }
  return out;
}

/* ---- material ---- */
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
// White's material minus Black's, in pawns
export const material = fen => [...fen.split(' ')[0]].reduce((s, ch) => VAL[ch.toLowerCase()] === undefined ? s : s + (ch === ch.toUpperCase() ? 1 : -1) * VAL[ch.toLowerCase()], 0);
// the same after the captures either side would still make (stand pat or take), White's view
function settle(c, alpha, beta, depth) {
  const sign = c.turn() === 'w' ? 1 : -1, stand = sign * material(c.fen());
  let best = stand;
  if (best >= beta || depth <= 0) return best;
  if (best > alpha) alpha = best;
  const takes = c.moves({ verbose: true }).filter(m => m.captured).sort((a, b) => VAL[b.captured] - VAL[b.piece] / 10 - (VAL[a.captured] - VAL[a.piece] / 10));
  for (const m of takes) {
    c.move(m);
    const v = -settle(c, -beta, -alpha, depth - 1);
    c.undo();
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best;
}
export function settled(fen) { const c = new Chess(fen); return (c.turn() === 'w' ? 1 : -1) * settle(c, -99, 99, 8); }

/* ---- the moves a sentence names ---- */
const SAN = /(O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?|[a-h]x[a-h][1-8](?:=[QRBN])?|[a-h][1-8](?:=[QRBN])?)[+#]?/g;
// runs of moves written one after another ("After ...Nxe5 Rxe5", "7.Bxf7+ Kxf7 8.Ng5+"); a square named as a place ("the d5 pawn") is not a move
export function runs(text) {
  const out = [];
  let run = [], end = -1;
  for (const m of text.matchAll(SAN)) {
    const s = m[0], i = m.index, before = text.slice(0, i), rest = text.slice(i + s.length);
    if (/[A-Za-z0-9-]$/.test(before) && !/\d\.$/.test(before)) continue;
    if (/^[a-h][1-8]$/.test(s) && (/\b(the|on|his|your|to|from|at|a|an|its|of|and) $/i.test(before) || /^[- ](pawns?|square|squares|file|knight|bishop|rook|queen|king)\b/.test(rest))) continue;
    const gap = end < 0 ? null : text.slice(end, i);
    if (gap !== null && !/^[\s,]*(and |then )?(\d+\.(\.\.)?\s*|\.\.\.)?$/.test(gap)) { if (run.length) out.push(run); run = []; }
    run.push(s); end = i + s.length;
  }
  if (run.length) out.push(run);
  return out;
}
const flipped = fen => { const f = fen.split(' '); f[1] = f[1] === 'w' ? 'b' : 'w'; f[3] = '-'; return f.join(' '); };
// the positions a run of moves goes through from `fen`; a move of the side not to move is allowed (the text left the other move out)
export function follow(fen, run) {
  const out = [];
  let cur = fen;
  for (const san of run) {
    let c = new Chess(cur), m = play(c, san);
    // (never out of a check: the other side would take the king)
    if (!m && !new Chess(cur).inCheck()) { try { c = new Chess(flipped(cur)); m = play(c, san); } catch (e) { m = null; } }
    if (!m) break;
    cur = c.fen(); out.push(cur);
  }
  return out;
}

/* ---- material claims ---- */
const NUM = { a: 1, one: 1, an: 1, two: 2, three: 3 };
export const sentences = t => t.split(/(?<=[.!?])\s+(?=[A-Z.(\d]|[a-h]x|[a-h][1-8])/);
// -> [{ who: 'w'|'b'|null, n, kind: 'up'|'down'|'level'|'extra', words }]
export function claims(sentence, side) {
  const out = [], other = side === 'w' ? 'b' : 'w';
  // whose: the nearest subject before the words
  const whoAt = i => {
    const all = [...sentence.slice(0, i).matchAll(/\b(White|Black|he|you|your|his)\b/gi)];
    if (!all.length) return null;
    const w = all[all.length - 1][1].toLowerCase();
    return w === 'white' ? 'w' : w === 'black' ? 'b' : w === 'he' || w === 'his' ? other : side;
  };
  for (const m of sentence.matchAll(/\b(a|one|two|three)(?: clean| healthy| full| whole)? pawns? (up|down|ahead|behind)\b/gi)) out.push({ who: whoAt(m.index) || side, n: NUM[m[1].toLowerCase()], kind: /up|ahead/i.test(m[2]) ? 'up' : 'down', words: m[0] });
  for (const m of sentence.matchAll(/\bpawn (up|down)\b/gi)) if (!/(a|one|two|three|clean|healthy|full|whole) $/i.test(sentence.slice(0, m.index))) out.push({ who: whoAt(m.index) || side, n: 1, kind: m[1].toLowerCase(), words: m[0] });
  for (const m of sentence.matchAll(/\b(material (is|stays) (level|equal)|level material|equal material|the pawns are level|pawns are (level|equal))\b/gi)) out.push({ who: side, n: 0, kind: 'level', words: m[0] });
  for (const m of sentence.matchAll(/\b((his|your|the|an) (\w+ )?extra pawns?)\b/gi)) if (!/\b(no|not|gave back|give back)\s+$/i.test(sentence.slice(0, m.index))) out.push({ who: /^(his|your)/i.test(m[1]) ? (/^your/i.test(m[1]) ? side : side === 'w' ? 'b' : 'w') : null, n: 1, kind: 'extra', words: m[0] });
  return out;
}
// A claim holds when the balance is the claimed one in the text's position, or after moves the text names (as they stand, or once the
// captures there are played out). "A pawn up" allows the exact count only; "level" allows nothing else.
export function checkClaim(t, c, fens) {
  const want = c.kind === 'level' ? 0 : c.kind === 'down' ? -c.n : c.n, sign = c.who === 'b' ? -1 : 1;
  const seen = [];
  // "the extra pawn" without saying whose: one side or the other has it
  for (const f of fens) for (const v of [material(f), settled(f)]) { const d = sign * v; seen.push(d); if (c.kind === 'extra' ? (c.who ? d >= 1 : Math.abs(d) >= 1) : d === want) return null; }
  return { want, got: [...new Set(seen)] };
}
export function materialProblems(texts) {
  const out = [];
  for (const t of texts) {
    if (/^plan\.(opt|q)/.test(t.field)) continue; // a question, or a wrong answer on purpose
    const fens = [t.fen], rs = runs(t.text);
    // each run from the text's position, and the runs one after another ("Nd4 hits it: after ...d5 Nxb5")
    for (const r of rs) fens.push(...follow(t.fen, r));
    if (rs.length > 1) fens.push(...follow(t.fen, rs.flat()));
    for (const s of sentences(t.text)) for (const c of claims(s, t.side)) {
      const bad = checkClaim(t, c, fens);
      if (bad) out.push({ ...t, sentence: s, words: c.words, who: c.who, ...bad });
    }
  }
  return out;
}
// moves a text names that cannot be played from its position, in any order it could mean (candidates only)
export function moveProblems(texts) {
  const out = [];
  for (const t of texts) {
    // the text's position, a few moves back, and where the other named moves lead
    const rs = runs(t.text), befores = [t.fen];
    for (let n = 1; n <= Math.min(6, t.path.length); n++) befores.push(lineFen(t.path.slice(0, -n)));
    for (const r of rs) befores.push(...follow(t.fen, r));
    for (const r of rs) {
      if (!r.some(m => /^[KQRBNO]|x/.test(m))) continue; // a bare square is more often a place than a move
      if (befores.some(f => follow(f, r).length === r.length)) continue;
      out.push({ ...t, run: r.join(' ') });
    }
  }
  return out;
}

// "can never castle", "has lost the right to castle": some side the sentence could mean has no right left, here or after a named move.
// "Castle short" being stopped for now, and "can't castle easily", are other claims.
const NOCASTLE = /\b(can never castle|can(not|'t) castle any ?more|still cannot castle|lost the right to castle|loses (the right to )?castl(e|ing))\b/i;
export function castlingProblems(texts) {
  const out = [];
  for (const t of texts) {
    if (/^plan\.(opt|q)/.test(t.field)) continue;
    for (const s of sentences(t.text)) {
      if (!NOCASTLE.test(s)) continue;
      const rs = runs(t.text), fens = [t.fen];
      for (const r of rs) fens.push(...follow(t.fen, r));
      if (rs.length > 1) fens.push(...follow(t.fen, rs.flat()));
      // in check the answer is forced on him: "his king has to take, so it can't castle any more"
      const here = new Chess(t.fen);
      if (here.inCheck()) fens.push(...here.moves({ verbose: true }).map(m => m.after));
      // "If Black takes on e4": a move in words, so look two captures ahead as well
      let front = [t.fen];
      for (let d = 0; d < 3 && !/\b(never|still|any ?more)\b/i.test(s); d++) {
        front = front.flatMap(f => new Chess(f).moves({ verbose: true }).filter(m => m.captured).map(m => m.after));
        fens.push(...front);
      }
      if (!fens.some(f => { const r = f.split(' ')[2]; return !/[KQ]/.test(r) || !/[kq]/.test(r); })) out.push({ ...t, sentence: s });
    }
  }
  return out;
}

/* ---- what stands where: castling, pieces on squares, pieces at home, pawn and bishop structure ---- */
// A sentence in the present tense about the board is tested where it is asked: its own position (a plan: the end of the line;
// a question: the position asked about; a trap: every position of the trap), and where the moves it names lead.
// A sentence about what comes next ("will", "make room for", "if", "before you castle") is not such a claim.
const PIECE_OF = { pawn: 'p', knight: 'n', bishop: 'b', rook: 'r', queen: 'q', king: 'k' };
const LATER = /\b(if|when|once|until|while|before|whether|after|unless|will|would|can|could|to|want|wants|put|bring|get|place|room for|square for|diagonal for|then|took|trade|retakes|take away)\b/i;
const HOME = { wk: ['e1'], bk: ['e8'], wq: ['d1'], bq: ['d8'], wr: ['a1', 'h1'], br: ['a8', 'h8'], wb: ['c1', 'f1'], bb: ['c8', 'f8'], wn: ['b1', 'g1'], bn: ['b8', 'g8'] };
const ownerOf = (word, side) => /^(your|you)$/i.test(word || '') ? side : /^(his|he)$/i.test(word || '') ? (side === 'w' ? 'b' : 'w') : /^white/i.test(word || '') ? 'w' : /^black/i.test(word || '') ? 'b' : null;
const menOf = (c, type, color) => c.board().flat().filter(p => p && p.type === type && (!color || p.color === color));
const CASTLED = /\b(you|white|black|black's king|white's king|both sides|he)\b((?: (?:have|has|are|is|had))?)( not)?(?: already| both)? castled\b( not)?( long| short| on the (?:queen|king)side)?|\b(yours|his), you have castled\b/gi;
const PLACED = /\b(your|his|White's|Black's|the) (?:(?:black|white|own|c\d|dark|light|other|centre|dark-squared|light-squared|passed|extra|second|dark|light) )*(pawn|knight|bishop|rook|queen|king)(s?) (?:(?:stands?|sits?|is|are) (?:still |already |now )?|still )?on (?:the )?([a-h][1-8])\b(?![-–])(?:(?: and| or) ([a-h][1-8])\b)?/gi;
const ATHOME = /\b(your|his|White's|Black's) (?:(?:([a-h][18])|c8|light|dark|light-squared|dark-squared) )?(queen|king|bishop|knight|rook)(?: (?:on ([a-h][18])))?(?: and (?:rook|bishop|knight|queen) on [a-h][18])? (?:is|are) still (?:at home|on its first square)/gi;
const BOTHGUARD = /\b(your|his|White's|Black's|the) (queen|rook|knight|bishop|king|pawn)(?: on [a-h][1-8])? and (?:your |his |the )?(queen|rook|knight|bishop|king|pawn)(?: on [a-h][1-8])? (?:both )?guard ([a-h][1-8])\b/gi;
const PAIR = /\b(you|white|black|he)\b (?:still )?(?:have|has|keeps?|holds?|hold) (?:the bishop pair|(?:your |his |the )?two bishops)\b/gi;
const DOUBLED = /\b(you|white|black|he)\b (?:have|has) (?:a )?(doubled|isolated)\b|\b(your|his|white's|black's) (?:[a-h]\d )?pawns? (?:are|is) (?:now )?(doubled|isolated)\b/gi;
const structure = (c, color, what) => {
  const files = menOfFiles(c, color);
  return what === 'doubled' ? files.some((f, i) => files.indexOf(f) !== i) : files.some(f => !files.includes(f - 1) && !files.includes(f + 1));
};
const menOfFiles = (c, color) => c.board().flatMap(row => row.flatMap((p, f) => p && p.type === 'p' && p.color === color ? [f] : []));

export function boardProblems(texts) {
  const out = [];
  out.read = 0;
  for (const t of texts) {
    // a wrong answer to the plan question is false on purpose
    if (/^plan\.opt/.test(t.field) && !t.right) continue;
    const own = t.field === 'trap.text' ? t.path.slice(t.start - 1).map((_, i) => lineFen(t.path.slice(0, t.start + i))) : [t.fen];
    let around = null;
    const fensFor = () => {
      if (around) return around;
      around = own.slice();
      const rs = runs(t.text), c = new Chess(), hist = [c.fen()];
      for (const m of t.path) { c.move(m); hist.push(c.fen()); }
      for (const r of rs) for (const h of [...own, ...hist]) around.push(...follow(h, r));
      // "10.Bxc6, take back with ...bxc6": the moves named later, one after the other
      for (let i = 0; i + 1 < rs.length; i++) for (const h of own) around.push(...follow(h, rs.slice(i).flat()));
      // "Castle short; the rook on f1 ..."
      if (/\bCastle\b/.test(t.text)) for (const f of own) around.push(...follow(f, ['O-O']));
      return around;
    };
    // castling is a fact of the game played, not of the squares: the moves of the line (and of the moves the text names)
    const castledIn = color => t.path.some((m, i) => m.startsWith('O-O') && (i % 2 ? 'b' : 'w') === color)
      || runs(t.text).some(r => r.some(m => m.startsWith('O-O')));
    for (const s of sentences(t.text)) {
      const bad = (kind, words) => out.push({ ...t, sentence: s, kind, words });
      const later = i => LATER.test(s.slice(0, i).split(/[,;:()]/).pop());
      for (const m of s.matchAll(CASTLED)) {
        if (later(m.index)) continue;
        out.read++;
        const who = m[1] || 'you', neg = !!(m[3] || m[4]);
        const colors = /both/i.test(who) ? ['w', 'b'] : [ownerOf(who.replace(/'s king/i, ''), t.side) || t.side];
        // a move written O-O by the other side does not answer for this one
        const done = col => t.path.some((mv, i) => mv.startsWith('O-O') && (i % 2 ? 'b' : 'w') === col && (!m[5] || /side|long|short/.test(m[5]) && (/long|queen/.test(m[5]) === (mv.replace(/[+#]/, '') === 'O-O-O'))));
        const named = runs(t.text).some(r => r.some(x => x.startsWith('O-O')));
        if (colors.some(col => done(col) === neg) && !(named && !neg)) bad('castled', m[0]);
      }
      for (const m of s.matchAll(PLACED)) {
        const [words, art, piece, many, sq, sq2] = m;
        const rest = s.slice(m.index + words.length).split(/[,;:()]/)[0];
        if (later(m.index) || /\b(will|would|can|could|is gone)\b/i.test(rest)) continue;
        out.read++;
        const col = ownerOf(art, t.side), squares = many && sq2 ? [sq, sq2] : [sq];
        // "the queen on d8 was its last defender": how it was, anywhere in the line
        const past = /^\s*(was|were|had)\b/i.test(rest), c0 = new Chess(), hist = past ? [c0.fen(), ...t.path.map(x => { c0.move(x); return c0.fen(); })] : [];
        if (![...fensFor(), ...hist].some(f => { const c = new Chess(f); return squares.every(q => { const p = c.get(q); return p && p.type === PIECE_OF[piece.toLowerCase()] && (!col || p.color === col); }); })) bad('placed', words);
      }
      for (const m of s.matchAll(ATHOME)) {
        if (later(m.index)) continue;
        out.read++;
        const col = ownerOf(m[1], t.side), type = PIECE_OF[m[3].toLowerCase()], sq = m[4] || m[2] || (/\bc8\b/.test(m[0]) ? 'c8' : null);
        const squares = sq ? [sq] : HOME[col + type];
        if (!own.some(f => { const c = new Chess(f); return squares.some(q => { const p = c.get(q); return p && p.type === type && p.color === col; }); })) bad('home', m[0]);
      }
      for (const m of s.matchAll(BOTHGUARD)) {
        if (later(m.index)) continue;
        out.read++;
        const col = ownerOf(m[1], t.side), sq = m[4];
        if (!fensFor().some(f => { const c = new Chess(f); return [m[2], m[3]].every(n => (col ? [col] : ['w', 'b']).some(k => c.attackers(sq, k).some(a => c.get(a).type === PIECE_OF[n.toLowerCase()]))); })) bad('guard', m[0]);
      }
      for (const m of s.matchAll(PAIR)) {
        if (later(m.index)) continue;
        out.read++;
        const col = ownerOf(m[1], t.side);
        if (!fensFor().some(f => menOf(new Chess(f), 'b', col).length === 2)) bad('pair', m[0]);
      }
      for (const m of s.matchAll(DOUBLED)) {
        if (later(m.index)) continue;
        out.read++;
        const col = ownerOf((m[1] || m[3]).replace(/'s$/i, ''), t.side) || ownerOf(m[3], t.side), what = (m[2] || m[4]).toLowerCase();
        if (!fensFor().some(f => structure(new Chess(f), col, what))) bad('pawns', m[0]);
      }
    }
  }
  return out;
}

export const where = t => `${t.tree} ${t.id} ${t.field} [${t.path.join(' ')}]`;

/* ---- engine ---- */
async function engineRun(fens, cacheFile, depth) {
  const fs = await import('node:fs'), { spawn } = await import('node:child_process');
  const have = new Set();
  if (fs.existsSync(cacheFile)) for (const ln of fs.readFileSync(cacheFile, 'utf8').split('\n')) { try { const r = JSON.parse(ln); if (r.depth >= depth) have.add(r.fen); } catch (e) { /* a line cut by a killed run */ } }
  const todo = fens.filter(f => !have.has(f));
  console.log(`${fens.length} positions, ${todo.length} to search at depth ${depth}`);
  const sf = spawn('nice', ['-n', '15', '/opt/homebrew/bin/stockfish']);
  let buf = '', done = null, last = null;
  sf.stdout.on('data', d => {
    buf += d;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const l = buf.slice(0, i); buf = buf.slice(i + 1);
      const m = l.match(/^info depth (\d+) .*?score (cp|mate) (-?\d+)(?! (lower|upper)bound).*? pv (.*)$/);
      if (m) last = { d: +m[1], [m[2]]: +m[3], pv: m[5].split(' ').slice(0, 10) };
      if (l.startsWith('bestmove') && done) { const f = done; done = null; f(); }
    }
  });
  sf.stdin.write('uci\nsetoption name Threads value 1\nsetoption name Hash value 256\n');
  let n = 0;
  for (const fen of todo) {
    const c = new Chess(fen);
    let rec;
    if (c.isCheckmate()) rec = { fen, depth: 99, mate: 0, pv: [] };
    else if (c.isGameOver()) rec = { fen, depth: 99, cp: 0, pv: [] };
    else {
      last = null;
      await new Promise(res => { done = res; sf.stdin.write(`position fen ${fen}\ngo depth ${depth} movetime 20000\n`); });
      rec = { fen, depth, reached: last && last.d, ...(last && 'mate' in last ? { mate: last.mate } : { cp: last && last.cp }), pv: last ? last.pv : [] };
    }
    fs.appendFileSync(cacheFile, JSON.stringify(rec) + '\n');
    if (++n % 100 === 0) console.log(`${n}/${todo.length}`);
  }
  sf.stdin.write('quit\n');
  console.log('done');
}

/* ---- what the engine is asked, and the review sheets ---- */
// quiz options first (an option called wrong that is as good), then the positions of the judging texts, then the rest
// in order of need: quiz options and printed numbers first, then other judging sentences; texts that judge nothing are not searched
export function positionsFor(texts) {
  const a = [], b = [];
  const JUDGE = /\b(wins?|winning|loses?|lost|better|worse|equal|level|good|fine|strong|safe|mate|engine|advantage|nothing|trapped?|drops?|free|blunder|mistake)\b/i;
  for (const t of texts) {
    const option = /^quiz\.[^.]+\.(t|why)$/.test(t.field), number = /engine|about [+-]?\d/i.test(t.text);
    if (option || number) a.push(t.fen);
    else if (JUDGE.test(t.text) && !t.field.startsWith('plan.opt')) b.push(t.fen);
    if (JUDGE.test(t.text)) for (const r of runs(t.text)) { const f = follow(t.fen, r); if (f.length === r.length) b.push(f[f.length - 1]); }
  }
  return [...new Set([...a, ...b])];
}

const pieceList = fen => {
  const c = new Chess(fen), side = col => {
    const l = c.board().flat().filter(p => p && p.color === col);
    const big = 'KQRBN'.split('').flatMap(T => l.filter(p => p.type === T.toLowerCase()).map(p => T + p.square));
    return big.join(' ') + ' ' + l.filter(p => p.type === 'p').map(p => p.square).sort().join(' ');
  };
  return `W: ${side('w')} | B: ${side('b')}`;
};
const sanLine = (fen, pv) => { const c = new Chess(fen), out = []; for (const u of pv || []) { try { out.push(c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }).san); } catch (e) { break; } } return out.join(' '); };
export function evalWords(rec, fen) {
  if (!rec) return '?';
  const s = fen.split(' ')[1] === 'w' ? 1 : -1;
  const v = 'mate' in rec ? (rec.mate === 0 ? (s > 0 ? 'Black has mated' : 'White has mated') : `#${s * rec.mate}`) : (s * rec.cp / 100 >= 0 ? '+' : '') + (s * rec.cp / 100).toFixed(1);
  return v + (rec.pv.length ? ` (${sanLine(fen, rec.pv.slice(0, 7))})` : '');
}
const numbered = path => path.map((m, i) => (i % 2 ? '' : `${i / 2 + 1}.`) + m).join(' ');

async function sheets(dir, cacheFile) {
  const fs = await import('node:fs');
  const cache = new Map();
  for (const ln of fs.readFileSync(cacheFile, 'utf8').split('\n')) { try { const r = JSON.parse(ln); cache.set(r.fen, r); } catch (e) { /* cut line */ } }
  fs.mkdirSync(dir, { recursive: true });
  const texts = allTexts(), flags = new Map();
  const flag = (t, s) => { const k = t.tree + t.id + t.field; flags.set(k, [...(flags.get(k) || []), s]); };
  for (const p of materialProblems(texts)) flag(p, `MATERIAL? "${p.words}" wants ${p.want}, board ${p.got.join('/')}`);
  for (const p of moveProblems(texts)) flag(p, `MOVE? ${p.run}`);
  const seenText = new Set();
  for (const [tree] of TREES) {
    const mine = texts.filter(t => t.tree === tree);
    let out = '', lastId = '', lastFen = '';
    for (const t of mine) {
      if (t.id !== lastId) { lastId = t.id; lastFen = ''; const P = TREES.find(x => x[0] === tree)[2].find(x => x.id === t.id); out += `\n=== ${t.id} (${tree}, you are ${t.side === 'w' ? 'White' : 'Black'}) ${numbered(P.moves.split(' '))}\n`; }
      if (seenText.has(t.text + t.fen)) continue;
      seenText.add(t.text + t.fen);
      if (t.fen !== lastFen) {
        lastFen = t.fen;
        out += `-- after ${t.path.length > 0 ? numbered(t.path) : 'start'}\n   ${pieceList(t.fen)} ; ${t.fen.split(' ')[1] === 'w' ? 'White' : 'Black'} to move ; material ${material(t.fen) > 0 ? '+' : ''}${material(t.fen)} ; SF ${evalWords(cache.get(t.fen), t.fen)}\n`;
      }
      const f = flags.get(t.tree + t.id + t.field);
      out += `   ${t.field}${t.right ? '*' : ''}: ${t.text}${f ? '   <<' + f.join('; ') + '>>' : ''}\n`;
      // the positions after the moves the text names
      for (const r of runs(t.text)) {
        const fs2 = follow(t.fen, r), end = fs2[fs2.length - 1];
        if (r.length && fs2.length === r.length && cache.has(end)) out += `      [after ${r.join(' ')}: material ${material(end)}, SF ${evalWords(cache.get(end), end)}]\n`;
      }
    }
    fs.writeFileSync(`${dir}/${tree}.txt`, out);
    console.log(tree, out.length);
  }
}

/* ---- who attacks and guards what ---- */
// "Attack the knight on c6", "it looks at d4", "your queen guards e4", "nothing guards that pawn", "only the king guards f7", "guards it twice":
// true on the board, with no piece in between (a bishop and a queen of one side behind each other count as one line). Only clauses that name
// their square, or say "that pawn" of the move itself, are read; a clause about what can or will happen is not. -> [{ ...text, sentence, words }]
const PIECE = { pawn: 'p', knight: 'n', bishop: 'b', rook: 'r', queen: 'q', king: 'k' };
const AIM = /\b(attack(?:s|ing)?|looks? at|looking at|hit(?:s|ting)?|guard(?:s|ing)?|defend(?:s|ing)?|cover(?:s|ing)?|aims? at|aiming at|supports?|supporting|points? at)\b(?! of\b)/gi;
const NOTYET = /\b(can|could|will|would|to|not|never|cannot|may|must|if|when|once|until|next|wants?|nothing|no|stop)\b/i;
const SUBJECT = /\b(?:the|your|his|its|this|that|White's|Black's|a|one)\s+(?:(?:black|white|own|last|other|new|centre)\s+)*(pawn|knight|bishop|rook|queen|king)\b(?:\s+(?:on|from)\s+([a-h][1-8]))?/gi;
const CLAUSE = /[.,:;?!](?=\s|$)|\b(?:so|but|while|with|when|if|because|before|after|that|which|and (?!(?:the |your |his |White's |Black's )?(?:(?:pawn|knight|bishop|rook|queen|king)s? on )?[a-h][1-8]))\b/i;
const NOGUARD = /\b(nothing|no (?:(?:white|black) )?(?:pawn|piece)s?(?: of yours)?)(?: (?:but|except) the (pawn|knight|bishop|rook|queen|king))?(?: [a-z]+)? (?:guards?|defends?|protects?)\b([^.,:;!?]*)/gi;
const onBoard = (c, type) => c.board().flat().filter(p => p && (!type || p.type === type)).map(p => p.square);
// the square's attackers of one colour, a slider behind a slider of its own side on the same line included
function reach(c, square, color) {
  const direct = c.attackers(square, color), out = new Set(direct);
  for (const a of direct) {
    const p = c.get(a);
    if (!'bqr'.includes(p.type)) continue;
    c.remove(a);
    for (const b of c.attackers(square, color)) if ('bqr'.includes(c.get(b).type)) out.add(b);
    c.put(p, a);
  }
  return [...out];
}
export function aimProblems(texts) {
  const out = [];
  out.read = 0;
  for (const t of texts) {
    if (/^plan\.(opt|q)|^quiz\.q/.test(t.field)) continue;
    // the positions the text is about: its own (a trap: every one of the trap), and where the moves it names lead
    const fens = t.field === 'trap.text' ? t.path.slice(t.start - 1).map((_, i) => lineFen(t.path.slice(0, t.start + i))) : [t.fen];
    const rs = runs(t.text), here = fens.length;
    for (const f of fens.slice()) { for (const r of rs) fens.push(...follow(f, r)); if (rs.length > 1) fens.push(...follow(f, rs.flat())); }
    const before = t.path.length ? new Chess(lineFen(t.path.slice(0, -1))) : null, last = before && t.move ? play(before, t.path[t.path.length - 1]) : null;
    before?.undo();
    // a man that began to see the square with this move: the one that moved, or the one whose line it opened
    const fresh = (c, q) => !last ? onBoard(c) : [last.to, ...reach(c, q, last.color).filter(a => !reach(before, q, last.color).includes(a))];
    const add = (sentence, words, targets) => out.push({ ...t, sentence, words: words.trim(), targets });
    for (const written of sentences(t.text)) {
      const s = written.replace(/([a-h][1-8][+#]?)[!?]+(?= )/g, '$1'); // "...Qg5! attacks"
      for (const m of s.matchAll(AIM)) {
        const cut = [...s.slice(0, m.index).matchAll(/[.,:;?!](?=\s)|\b(?:that|which|because)\b/g)].pop();
        const head = s.slice(cut ? cut.index + cut[0].length : 0, m.index), rel = cut && /\w/.test(cut[0]) && cut[0] !== 'because';
        let tail = s.slice(m.index + m[0].length);
        const e = tail.match(CLAUSE); if (e) tail = tail.slice(0, e.index);
        const targets = /^ (?:a|the) guards? of\b/.test(tail) ? [] : [...tail.matchAll(/\b[a-h][1-8]\b/g)].map(x => x[0]);
        if (!targets.length || NOTYET.test(head)) continue;
        out.read++;
        const doer = /^\W*(?:(?:Now|Then|Here|and|so|From there|From here)\b\W*)*(?:only |both )?(?:the|your|his|its|this|that|a|one|two|you|it|she|he|White|Black)\b/i.test(head) || rel;
        const subj = doer && [...head.matchAll(SUBJECT)].pop(), named = [...head.matchAll(SAN)].pop();
        const count = /\btwice\b/.test(tail) ? 2 : 1;
        const holds = f => {
          const c = new Chess(f);
          return targets.every(q => {
            let men;
            if (subj && subj[2]) men = [subj[2]];
            else if (subj) men = onBoard(c, PIECE[subj[1].toLowerCase()]);
            else if (named && !doer) men = [bare(named[0]).slice(-2), ...fresh(c, q)]; // "...Qxg2 wins a pawn and attacks h1"
            else if (rel || (doer && !/^\W*(?:Now |Then )?it\b/i.test(head))) men = onBoard(c);
            else men = fresh(c, q);
            const got = men.filter(a => { const p = c.get(a); return p && reach(c, q, p.color).includes(a); });
            if (count > 1) return ['w', 'b'].some(k => reach(c, q, k).length >= count);
            // "only the king guards f7": nobody else of that side does
            if (/\bonly (?:the|your|his|Black's|White's|a)\b/i.test(head)) return got.some(a => reach(c, q, c.get(a).color).length === 1);
            return got.length > 0;
          });
        };
        if (!fens.some(holds)) add(s, m[0] + tail, targets);
      }
      for (const m of [...s.matchAll(NOGUARD), ...s.matchAll(/\b()()(?:is not|isn't) (?:protected|guarded)\b()/gi)]) {
        const who = m[1] || '', square = (m[3] || '').match(/\b[a-h][1-8]\b/) || s.slice(0, m.index).match(/\b[a-h][1-8]\b(?=[^a-h]*$)/);
        const q = square ? square[0] : last && last.to;
        if (!q || /\bany ?more\b/.test(s) && !last) continue;
        out.read++;
        const holds = f => {
          const c = new Chess(f), man = c.get(q), color = /white/i.test(who) ? 'w' : /black/i.test(who) ? 'b' : man ? man.color : t.side;
          return c.attackers(q, color).every(a => { const ty = c.get(a).type; return (m[2] && ty === PIECE[m[2].toLowerCase()]) || (/pawn/i.test(who) && ty !== 'p'); });
        };
        if (!fens.slice(0, here).some(holds)) add(s, m[0], []);
      }
    }
  }
  return out;
}
// a proof position for a clause about later moves: the man on that square sees every square the clause names
export const aimSeen = (p, fen, from) => {
  const c = new Chess(fen), man = c.get(from);
  return !!man && p.targets.length > 0 && p.targets.every(q => reach(c, q, man.color).includes(from));
};

/* ---- check and mate ---- */
// A move written with + or #, and a quiz option that says it is a check, must be one on the board.
const MARKED = /(O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?|(?:[a-h]x)?[a-h][1-8](?:=[QRBN])?)([+#])/g;
const bare = san => san.replace(/[+#]+$/, '');
const gives = (fen, san, mate) => { const c = new Chess(fen); return !!play(c, bare(san)) && (mate ? c.isCheckmate() : c.inCheck()); };
// words about the move itself: an option that says "check", a line move whose reason opens with one
const SAYS_CHECK = { option: /\bcheck(ing)?\b/i, why: /^(check\b|mate\.|give check\b|(take|trade)\b[^.]*\bwith check\b)/i };
export function markProblems(texts) {
  const out = [];
  for (const t of texts) {
    const bad = mark => out.push({ ...t, mark });
    const why = t.field.startsWith('why.'), option = /^quiz\..*\.t$/.test(t.field);
    const own = (why || /^quiz\./.test(t.field)) && t.move ? bare(t.move) : null;
    const itself = () => gives(lineFen(t.path.slice(0, -1)), t.move, false);
    if (option && (/[+#]$/.test(t.move) || SAYS_CHECK.option.test(t.text)) && !itself()) bad('the option ' + t.move);
    else if (why && SAYS_CHECK.why.test(t.text) && !itself()) bad('the move ' + t.move);
    // a written mark: the move itself, or one the sentence's own moves lead to from here or a few plies back
    let near = null;
    for (const m of t.text.matchAll(MARKED)) {
      const [mark, san, sign] = m, mate = sign === '#';
      if (san === own) { if (!gives(lineFen(t.path.slice(0, -1)), san, mate)) bad(mark); continue; }
      near ||= Array.from({ length: Math.min(6, t.path.length) + 1 }, (_, k) => lineFen(t.path.slice(0, t.path.length - k)));
      const before = [...t.text.slice(0, m.index).matchAll(SAN)].map(x => x[0]);
      const found = near.some(fen => Array.from({ length: before.length + 1 }, (_, a) => before.slice(a)).some(run => {
        const fens = follow(fen, run);
        if (fens.length !== run.length) return false;
        const at = run.length ? fens[fens.length - 1] : fen;
        // (the other side's move, the one between left out)
        return gives(at, san, mate) || (!new Chess(at).inCheck() && gives(flipped(at), san, mate));
      }));
      if (!found) bad(mark);
    }
  }
  return out;
}
// the same for the line names, against their own moves
export function nameMarkProblems(trees = TREES) {
  const out = [];
  for (const [tree, , pieces] of trees) for (const P of pieces) for (const [mark, san, sign] of (P.name || '').matchAll(MARKED)) {
    const lines = [P.moves.split(' '), ...(P.trap ? [[...P.trap.start.split(' '), ...P.trap.moves.split(' ')]] : [])];
    const real = lines.some(l => l.some((s, i) => bare(s) === san && gives(lineFen(l.slice(0, i)), s, sign === '#')));
    if (!real) out.push({ tree, id: P.id, field: 'name', mark, text: P.name });
  }
  return out;
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const args = process.argv.slice(2), at = k => args.indexOf(k);
  if (at('--sheet') >= 0) await sheets(args[at('--sheet') + 1], args[at('--sheet') + 2]);
  else if (at('--engine') >= 0) await engineRun(positionsFor(allTexts()), args[at('--engine') + 1], at('--depth') >= 0 ? +args[at('--depth') + 1] : 18);
  else {
    const texts = allTexts(), m = materialProblems(texts), v = moveProblems(texts);
    console.log(`${texts.length} texts, ${positionsFor(texts).length} positions`);
    console.log(`\n== material claims the board does not show: ${m.length}`);
    for (const p of m) console.log(`${where(p)}\n   "${p.sentence}" -> wants ${p.want}, board ${p.got.join('/')}`);
    for (const p of castlingProblems(texts)) console.log(`CASTLING ${where(p)}\n   "${p.sentence}"`);
    const b = boardProblems(texts);
    console.log(`\n== board claims: ${b.read} read, ${b.length} false`);
    for (const p of b) console.log(`BOARD ${p.kind} ${where(p)}\n   "${p.sentence}"`);
    for (const p of [...markProblems(texts), ...nameMarkProblems()]) console.log(`CHECK ${p.tree} ${p.id} ${p.field} ${p.mark}\n   "${p.text}"`);
    console.log(`\n== named moves that cannot be played from here (candidates): ${v.length}`);
    for (const p of v) console.log(`${where(p)}\n   ${p.run} :: ${p.text}`);
  }
}
