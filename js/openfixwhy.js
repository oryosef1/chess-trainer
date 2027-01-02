// Why the move they keep playing is wrong, and why the right one is better, for the opening fixer's lesson
// (docs/specs/2027-01-02-opening-fixer.md). The board plays the moves; each step has one short sentence that names pieces and never moves, with
// an arrow or a marked square. A sentence is either what is on the board, or proved against every reply (a win, a trapped piece, a safe move), or
// says in so many words that it is about these moves only. The slower proofs are the review's own (js/facts.js, js/coachwords.js). Pure: no DOM,
// no engine.
import { Chess } from '../lib/chess.js';
import { coachWhy } from './coachwords.js';
import { stands } from './explain.js';
import { winsSurely, trapped, threatensMate } from './facts.js';
import { closeLine, settled } from './stepnotes.js';
import { tradeOf } from './trade.js';
import { seeGain, attacksFrom, nullMoveFen, VAL, PIECE_NAME } from './core.js';
import { lineOf } from './openfix.js';

export const ANSWER_MIN = 2, ANSWER_MAX = 5; // moves of the answer that are stepped through
export const ANSWER_LONG = 7; // when the fifth leaves a trade half made
const HINT = /^There was (a (move|chance) here|something to win here)|there was something to win here/;
const play = (c, u) => { try { return c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { return null; } };
const BANDS = ['winning', 'clearly better', 'a bit better', 'about equal', 'a bit worse', 'clearly worse', 'losing', 'getting mated'];
const bandOf = s => BANDS.findIndex(b => s.startsWith(b));
const fenAfter = (fen, ucis) => { const c = new Chess(fen); for (const u of ucis) if (!play(c, u)) break; return c.fen(); };
const other = col => (col === 'w' ? 'b' : 'w');
const pieces = c => c.board().flat().filter(Boolean);
const name = p => PIECE_NAME[p];

export const STANDING = {
  missed: 'Nothing is lost in these moves, but there was something to win.',
  gone: 'Nothing is lost in these moves, but your advantage is gone.',
  less: 'Nothing is lost in these moves, but much of your advantage is gone.',
  theirs: 'Nothing is lost in these moves, but your opponent comes out better.',
  more: 'Nothing is lost in these moves, but your opponent gets further ahead.',
  falls: 'After these moves your opponent has the better game.',
  smaller: 'After these moves much of your advantage is gone.',
  lost: 'After these moves your advantage is gone.',
};
// one rule at the end, of the kind of mistake it was; none where none was proved
export const RULES = {
  hung: 'Before you move, ask what can take it.',
  guard: 'Before a piece moves, check what it is guarding.',
  trapped: 'Before a piece goes deep, look for its way back.',
  double: 'Watch for one move that attacks two pieces.',
  mate: 'Check your king first.',
};
export const SAY = {
  mate: 'That is checkmate.',
  back: mine => (mine ? 'You take back.' : 'Your opponent takes back.'),
  takes: (mine, piece, check) => (mine ? (check ? `You take a ${piece} with check.` : `You take a ${piece}.`) : check ? `Your opponent takes your ${piece} with check.` : `Your opponent takes your ${piece}.`),
  castles: mine => (mine ? 'You castle.' : 'Your opponent castles.'),
  check: mine => (mine ? 'You give check.' : 'Your king is in check.'),
  both: (a, b) => (a === b ? `Two of your ${a}s are attacked.` : `Your ${a} and your ${b} are both attacked.`),
  attacked: piece => `Your ${piece} is attacked.`,
  threat: 'Your opponent threatens mate.',
  escape: 'You get out of check.',
  away: piece => `You move your ${piece} away.`,
  out: (mine, piece) => (mine ? `You bring out a ${piece}.` : `Your opponent brings out a ${piece}.`),
  pushes: mine => (mine ? 'You push a pawn.' : 'Your opponent pushes a pawn.'),
  moves: (mine, piece) => (mine ? `You move your ${piece}.` : `Your opponent moves the ${piece}.`),
  hung: piece => `Here your ${piece} can be taken.`,
  guard: (piece, man) => `Your ${piece} was guarding the ${man} on the marked square.`,
  blocks: (piece, back) => `Now your ${piece} blocks your ${back}.`,
  trapped: piece => `Now your ${piece} has no safe square.`,
};
export const FACT_SAY = {
  castle: 'Your king can no longer castle.',
  outpost: "Your opponent's knight stays there: no pawn of yours can chase it.",
  cover: 'Your king has lost a pawn that covered it.',
  seventh: "Your opponent's rook is on your second rank now.",
  passed: 'Your opponent now has a passed pawn.',
  doubled: 'Your pawns are now doubled.',
  isolated: 'One of your pawns has no pawn beside it now.',
  pair: 'Your opponent has both bishops, and you do not.',
};
export const RIGHT = {
  stops: 'This stops what you just saw.',
  keeps: piece => `This keeps your ${piece}.`,
  back: 'This takes back.',
  takes: piece => `This takes a ${piece}.`,
  check: 'This gives check.',
  castle: 'This gets your king out of the middle.',
  attacks: piece => `This attacks your opponent's ${piece}.`,
  guards: piece => `This guards your ${piece}.`,
  out: piece => `This brings out your ${piece}.`,
  centre: 'This puts a pawn in the middle.',
};

// what can be won of `col`'s, were it the other side's turn in `fen` (col to move). `fen` with `col` not to move: as it stands
const winnable = (fen, col) => {
  const his = new Chess(fen).turn() === col ? nullMoveFen(fen) : fen;
  return his ? pieces(new Chess(his)).filter(p => p.color === col && p.type !== 'k' && seeGain(his, p.square) >= 1).map(p => p.square) : [];
};
// what a move does, as the board shows it: one sentence with its arrow and marked squares. `prev`: the move before it
function does(fen, move, prev, me) {
  const c = new Chess(fen), m = play(c, move), out = (say, arrows = [], marks = []) => ({ say, arrows, marks });
  const mine = m.color === me;
  if (c.isCheckmate()) return { ...out(SAY.mate), rule: mine ? '' : 'mate' };
  if (/[kq]/.test(m.flags)) return out(SAY.castles(mine));
  if (m.captured) return out(prev && prev.captured && prev.to === m.to ? SAY.back(mine) : SAY.takes(mine, name(m.captured), c.inCheck()), [], [m.to]);
  if (c.inCheck()) {
    const king = pieces(c).find(p => p.type === 'k' && p.color === c.turn()).square;
    const also = !mine && attacksFrom(c, m.to).map(sq => c.get(sq) && { ...c.get(sq), square: sq }).filter(p => p && p.color === me && p.type !== 'k' && (VAL[p.type] > VAL[m.piece] || !c.attackers(p.square, me).length))
      .sort((a, b) => VAL[b.type] - VAL[a.type])[0];
    return also ? { ...out(SAY.both('king', name(also.type)), [[m.to + king, 'bad'], [m.to + also.square, 'bad']], [king, also.square]), rule: 'double' }
      : out(SAY.check(mine), [[m.to + king, mine ? 'good' : 'bad']], [king]);
  }
  if (!mine) {
    const was = new Set(winnable(fen, me)), now = winnable(c.fen(), me).filter(sq => !was.has(sq)).sort((a, b) => VAL[c.get(b).type] - VAL[c.get(a).type]);
    const arrows = list => list.flatMap(sq => c.attackers(sq, m.color).slice(0, 1).map(from => [from + sq, 'bad']));
    // (two pawns are no lesson about a double attack)
    if (now.length > 1) return { ...out(SAY.both(name(c.get(now[0]).type), name(c.get(now[1]).type)), arrows(now.slice(0, 2)), now.slice(0, 2)), rule: c.get(now[0]).type === 'p' ? '' : 'double' };
    if (threatensMate(c.fen())) return { ...out(SAY.threat), rule: 'mate' };
    if (now.length) return out(SAY.attacked(name(c.get(now[0]).type)), arrows(now), now);
  } else {
    if (new Chess(fen).inCheck()) return out(SAY.escape);
    if (winnable(fen, me).includes(m.from) && !winnable(c.fen(), me).includes(m.to)) return out(SAY.away(name(m.piece)));
  }
  if (m.piece === 'p') return out(SAY.pushes(mine));
  return out('nb'.includes(m.piece) && m.from[1] === (m.color === 'w' ? '1' : '8') ? SAY.out(mine, name(m.piece)) : SAY.moves(mine, name(m.piece)));
}

// the reason the wrong move itself shows, once the line has cost material: the piece can be taken where it stands, it was guarding what falls,
// or it now blocks the one that was. -> a step, or null
function atOnce(f, moves, done) {
  const before = new Chess(f.fen), after = new Chess(f.fen), me = f.color, x = play(after, moves[0]);
  for (let k = 1; k < done.length; k += 2) {
    const m = done[k];
    if (!m.captured) continue;
    if (k === 1 && m.to === x.to) {
      return seeGain(after.fen(), x.to) >= 1 ? { say: SAY.hung(name(x.promotion || x.piece)), arrows: [[m.from + m.to, 'bad']], marks: [x.to], rule: 'hung' } : null;
    }
    const sq = m.to, man = before.get(sq);
    if (sq === x.from || sq === x.to || !man || man.color !== me || man.type !== m.captured || done.slice(1, k).some(z => z.from === sq || z.to === sq)) continue;
    const had = before.attackers(sq, me), has = after.attackers(sq, me);
    if (had.includes(x.from) && !has.includes(x.to)) return { say: SAY.guard(name(x.piece), name(man.type)), arrows: [[x.from + sq, 'warn']], marks: [sq], rule: 'guard' };
    const shut = had.find(g => g !== x.from && g !== x.to && !has.includes(g) && 'brq'.includes(before.get(g).type));
    if (shut) return { say: SAY.blocks(name(x.piece), name(before.get(shut).type)), arrows: [[shut + sq, 'warn']], marks: [x.to, sq], rule: 'guard' };
  }
  return null;
}

// a lasting harm the review names for this line (js/coachwords.js), if the board at the end of the shown moves has it -> { say, marks } or null
const FACTS = [
  ['castle', /can no longer castle|lose the right to castle/], ['outpost', /knight stands on ([a-h][1-8])/], ['cover', /pawn from ([a-h][1-8]) that covered/],
  ['seventh', /rook gets to your second rank, on ([a-h][1-8])/], ['passed', /passed pawn on ([a-h][1-8])/], ['doubled', /doubled, on ([a-h][1-8]) and ([a-h][1-8])/],
  ['isolated', /pawn on ([a-h][1-8]) is left with no pawn/], ['pair', /both bishops/],
];
function lasting(lines, fen, me) {
  const c = new Chess(fen), him = other(me), is = (sq, type, col) => c.get(sq)?.type === type && c.get(sq).color === col;
  const holds = {
    castle: () => !(fen.split(' ')[2] || '').split('').some(x => x !== '-' && (x === x.toUpperCase()) === (me === 'w')),
    outpost: ([a]) => is(a, 'n', him), cover: ([a]) => !is(a, 'p', me), seventh: ([a]) => is(a, 'r', him), passed: ([a]) => is(a, 'p', him),
    doubled: ([a, b]) => is(a, 'p', me) && is(b, 'p', me),
    isolated: ([a]) => is(a, 'p', me) && !pieces(c).some(p => p.type === 'p' && p.color === me && Math.abs(p.square.charCodeAt(0) - a.charCodeAt(0)) === 1),
    pair: () => pieces(c).filter(p => p.type === 'b' && p.color === him).length === 2 && pieces(c).filter(p => p.type === 'b' && p.color === me).length < 2,
  };
  for (const line of lines) {
    for (const [kind, re] of FACTS) {
      const m = line.match(re);
      if (m && holds[kind](m.slice(1))) return { say: FACT_SAY[kind], arrows: [], marks: kind === 'cover' ? [] : m.slice(1) };
    }
  }
  return null;
}

// how the game stands after the shown moves, in plain words, against how it stood with the right move
function standing(f, mine, reply, moves, hinted) {
  const net = tradeOf(f.fen, moves, f.color, moves.length).net, after = fenAfter(f.fen, moves), equal = BANDS.indexOf('about equal');
  const was = bandOf(stands(mine, f.color, f.fen)), now = bandOf(stands(reply, f.color, after));
  if (net) return now < equal ? STANDING.smaller : now === equal && was < equal ? STANDING.lost : STANDING.falls;
  if (hinted) return STANDING.missed;
  if (now < equal) return STANDING.less;
  if (now === equal) return was < equal ? STANDING.gone : STANDING.falls;
  return was > equal ? STANDING.more : STANDING.theirs;
}

// how many moves of the answer to step through: as many as the reason needs, ending where no trade is half made
function length(start, pv, want) {
  const ok = n => settled(fenAfter(start, pv.slice(0, n))), n = Math.max(ANSWER_MIN, Math.min(ANSWER_MAX, want, pv.length));
  for (let k = n; k <= Math.min(ANSWER_LONG, pv.length); k++) if (ok(k)) return k;
  for (let k = n - 1; k >= ANSWER_MIN; k--) if (ok(k)) return k;
  return n;
}

// what the shown moves cost, said only when it is proved against every reply to the first answer (js/facts.js winsSurely): mate, or material
function cost(f, moves, reply) {
  const end = new Chess(fenAfter(f.fen, moves));
  if (end.isCheckmate() && end.turn() === f.color) return SAY.mate;
  const net = tradeOf(f.fen, moves, f.color, moves.length).net;
  if (net < 1) return '';
  const c = new Chess(f.fen), x = play(c, moves[0]);
  // (winsSurely counts from the answer on: what the wrong move itself took is to be won back as well)
  return winsSurely(c.fen(), moves[1], net + (x.captured ? VAL[x.captured] : 0), reply) ? closeLine(f.fen, moves, f.color) : '';
}

// the wrong move `uci` from the fault's position: -> { moves: [the move, then the answer that punishes it], steps: [{ say, arrows, marks } for
// each move], proved, rule } or null when the check kept no line for it. `proved`: a reason is named; else the last step says how the game stands
export function whyWrong(f, rec, uci) {
  const his = lineOf(rec, f.color, uci), right = lineOf(rec, f.color, f.right.uci);
  if (!his || !right || !his.reply.pv.length) return null;
  const c = new Chess(f.fen); if (!play(c, uci)) return null;
  const why = coachWhy({ fenBefore: f.fen, uci, me: f.color, mine: right.mine, reply: his.reply }), pv = his.reply.pv;
  const trap = trapped(c.fen(), pv[0]);
  const moves = [uci, ...pv.slice(0, length(c.fen(), pv, Math.max(why.plies, trap ? 5 : 4)))];
  const at = new Chess(f.fen), done = [], fens = [f.fen], steps = [];
  for (const u of moves) {
    const m = play(at, u);
    if (!m) return null;
    steps.push(does(fens[fens.length - 1], u, done[done.length - 1], f.color));
    done.push(m); fens.push(at.fen());
  }
  const price = cost(f, moves, pv);
  const first = price && atOnce(f, moves, done);
  if (first) steps[0] = first;
  if (trap && price) steps[1] = { say: SAY.trapped(name(trap.piece)), arrows: [[done[1].to + trap.square, 'bad']].filter(([a]) => a.slice(0, 2) !== a.slice(2)), marks: [trap.square], rule: 'trapped' };
  const end = !price && lasting(why.lines, at.fen(), f.color);
  const proved = !!price || !!end || steps.some(s => s.rule === 'mate');
  // (an attack on two of theirs that cost nothing in the end is no mistake to learn from)
  if (!price) for (const s of steps) if (s.rule === 'double') s.rule = '';
  const last = steps.length - 1;
  steps[last] = price ? { say: price, arrows: [], marks: price === SAY.mate ? steps[last].marks : [], rule: price === SAY.mate ? 'mate' : steps[last].rule }
    : end || { say: standing(f, right.mine, his.reply, moves, why.lines.some(l => HINT.test(l))), arrows: [], marks: [] };
  const rule = price === SAY.mate ? 'mate' : ['trapped', 'guard', 'hung', 'double', 'mate'].find(k => steps.some(s => s.rule === k));
  return { moves, steps: steps.map(({ say, arrows, marks }) => ({ say, arrows, marks })), proved, rule: rule ? RULES[rule] : '' };
}

// no reply of theirs surely wins material after the right move, beyond what it took itself
function safe(fen, uci) {
  const c = new Chess(fen), m = play(c, uci), after = c.fen(), need = 1 + (m.captured ? VAL[m.captured] : 0);
  return c.moves({ verbose: true }).every(r => !winsSurely(after, r.from + r.to + (r.promotion || ''), need));
}
// the right move stops the very answer that punishes the wrong one: a capture or a check that cannot be made after it, or that then takes
// nothing; a quiet answer only when it cannot be made at all. Not the taking of the piece the wrong move put there (any other move "stops"
// that), and not when the right move gives check (for one move anything stops). And no other reply may win anything either
function stops(f, wrong, answer) {
  const bad = new Chess(f.fen), w = play(bad, wrong), a = w && play(bad, answer);
  const good = new Chess(f.fen), r = play(good, f.right.uci);
  if (!a || !r || good.inCheck() || (a.captured && a.to === w.to)) return false;
  const forcing = !!a.captured || bad.inCheck(), then = play(good, answer);
  if (then && (!forcing || (then.captured ? !(a.captured && seeGain(good.fen(), then.to) > VAL[then.captured]) : good.inCheck()))) return false;
  return safe(f.fen, f.right.uci);
}
const ORDER = ['q', 'r', 'b', 'n', 'p'];
// the piece the wrong move's line takes for good is still there after the right move, and no reply can win it -> its name or ''
function keeps(f, right, his) {
  const pv = his.reply.pv, bad = his.mine.pv.slice(0, 1 + length(fenAfter(f.fen, [his.mine.pv[0]]), pv, ANSWER_MAX)), good = right.mine.pv.slice(0, bad.length + 1);
  if (tradeOf(f.fen, bad, f.color, bad.length).net <= 0 || tradeOf(f.fen, good, f.color, good.length).net > 0) return '';
  const taken = moves => { const c = new Chess(f.fen); return moves.map(u => play(c, u)).filter(m => m && m.captured && m.color !== f.color).map(m => m.captured); };
  const also = taken(good), worst = taken(bad).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b))[0];
  return worst && !also.includes(worst) && safe(f.fen, f.right.uci) ? name(worst) : '';
}
// what the right move does, as the board shows it
function good(f) {
  const c = new Chess(f.fen), me = f.color, m = play(c, f.right.uci), out = (say, arrows = [], marks = []) => ({ say, arrows, marks });
  if (/[kq]/.test(m.flags)) return out(RIGHT.castle);
  if (m.captured) return out(RIGHT.takes(name(m.captured)), [], [m.to]);
  if (c.inCheck()) return out(RIGHT.check);
  const his = winnable(c.fen(), other(me)), had = new Set(winnable(f.fen, other(me)));
  const hit = attacksFrom(c, m.to).filter(sq => his.includes(sq) && !had.has(sq)).sort((a, b) => VAL[c.get(b).type] - VAL[c.get(a).type])[0];
  if (hit) return out(RIGHT.attacks(name(c.get(hit).type)), [[m.to + hit, 'good']], [hit]);
  const now = winnable(c.fen(), me);
  const guarded = winnable(f.fen, me).filter(sq => sq !== m.from && !now.includes(sq) && c.attackers(sq, me).includes(m.to))[0];
  if (guarded) return out(RIGHT.guards(name(c.get(guarded).type)), [[m.to + guarded, 'good']], [guarded]);
  if ('nb'.includes(m.piece) && m.from[1] === (me === 'w' ? '1' : '8')) return out(RIGHT.out(name(m.piece)), [], [m.to]);
  if (m.piece === 'p' && /^[de][45]$/.test(m.to)) return out(RIGHT.centre, [], [m.to]);
  return out('');
}
const NOTATION = /\b(?:O-O(?:-O)?|[KQRBN]?[a-h]?x?[a-h][1-8])\b/, ABOUT = /pawn|knight|bishop|rook|queen|king|castl|cent(?:re|er)/i;

// one sentence why the right move is better, best of all tied to the wrong one (`wrong`: its uci, or null). `authored`: the words their line has
// for it. -> { say ('' when nothing can be said), arrows, marks }
export function whyRight(f, rec, wrong, authored = '') {
  const right = lineOf(rec, f.color, f.right.uci), his = wrong && lineOf(rec, f.color, wrong), answer = his && his.reply.pv[0];
  const out = say => ({ say, arrows: [], marks: [] });
  if (answer && stops(f, wrong, answer)) return out(RIGHT.stops);
  const kept = his && right && answer ? keeps(f, right, his) : '';
  if (kept) return out(RIGHT.keeps(kept));
  // (their line's own words, where the first sentence is about something on the board and names no move, square or "he")
  const own = (authored.match(/^[^.!?]+[.!?]/) || [authored])[0].trim();
  if (own.split(/\s+/).length >= 3 && ABOUT.test(own) && !NOTATION.test(own) && !/\b(?:he|his|him)\b/i.test(own)) return out(own);
  return good(f);
}
