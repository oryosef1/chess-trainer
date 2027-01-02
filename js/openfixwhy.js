// Why the move they keep playing is wrong, and why the right one is better, for the opening fixer's lesson
// (docs/specs/2027-01-02-opening-fixer.md). The board plays the moves and stops only where there is something to say, in one sentence that names
// pieces and never moves, with an arrow or a marked square. A sentence is either what is on the board, or proved against every reply (a win, a
// trapped piece, a safe move), or says in so many words that it is about these moves only. The slower proofs are js/facts.js's. Pure: no DOM,
// no engine.
import { Chess } from '../lib/chess.js';
import { coachWhy } from './coachwords.js';
import { stands } from './explain.js';
import { winsSurely, trapped, threatensMate } from './facts.js';
import { closeLine, settled } from './stepnotes.js';
import { tradeOf, wonWords } from './trade.js';
import { seeGain, attacksFrom, nullMoveFen, VAL, PIECE_NAME } from './core.js';
import { lineOf, winCp } from './openfix.js';

export const ANSWER_MIN = 2, ANSWER_MAX = 5; // moves of the answer that are stepped through
export const ANSWER_LONG = 7; // when the fifth leaves a trade half made
export const STOPS = 4; // places a lesson's line stops at, the start and the end included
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
  takes: (piece, check) => (check ? `Your opponent takes your ${piece} with check.` : `Your opponent takes your ${piece}.`),
  check: 'Your king is in check.',
  both: (a, b) => (a === b ? `Two of your ${a}s are attacked.` : `Your ${a} and your ${b} are both attacked.`),
  attacked: piece => `Your ${piece} is attacked.`,
  threat: 'Your opponent threatens mate.',
  hung: piece => `Here your ${piece} can be taken.`,
  guard: (piece, man) => `Your ${piece} was guarding the ${man} on the marked square.`,
  blocks: (piece, back) => `Now your ${piece} blocks your ${back}.`,
  trapped: piece => `Now your ${piece} has no safe square.`,
};
// about the move to learn: only what is tied to the punishment, or a gain or a threat that is proved
export const RIGHT = {
  stops: 'This stops what you just saw.',
  keeps: piece => `This keeps your ${piece}.`,
  attacks: piece => `This attacks your opponent's ${piece}.`,
  attacksMate: piece => `This attacks your opponent's ${piece} and threatens mate.`,
  threatens: 'This threatens mate.',
  check: 'This gives check.',
  forces: 'This forces checkmate.',
  wins: words => (/^the exchange/.test(words) ? 'This wins the exchange.' : /^(two pawns|a piece|a (pawn|knight|bishop|rook|queen)( (and|for) a (pawn|knight|bishop|rook|queen))?)$/.test(words) ? `This wins ${words}.` : 'This wins material.'),
  ahead: 'After these moves you have the better game.',
  level: 'After these moves the game is level.',
};

// what can be won of `col`'s, were it the other side's turn in `fen` (col to move). `fen` with `col` not to move: as it stands
const winnable = (fen, col) => {
  const his = new Chess(fen).turn() === col ? nullMoveFen(fen) : fen;
  return his ? pieces(new Chess(his)).filter(p => p.color === col && p.type !== 'k' && seeGain(his, p.square) >= 1).map(p => p.square) : [];
};
// the dearest first
const dearest = (c, list) => [...list].sort((a, b) => VAL[c.get(b).type] - VAL[c.get(a).type]);

// what the k-th move of the shown line has that is worth stopping for (everything else the board only plays): a check, a mate threat, an attack
// on something that then falls or has to run, a piece lost. -> { say, arrows, marks, rank, rule } or null
function worth(fens, done, k, me) {
  const m = done[k];
  if (m.color === me) return null;
  const c = new Chess(fens[k + 1]), out = (rank, say, arrows = [], marks = [], rule = '') => ({ rank, say, arrows, marks, rule });
  if (c.isCheckmate()) return null; // (the end says it)
  const recapture = k > 0 && !!done[k - 1].captured && done[k - 1].to === m.to;
  const was = new Set(winnable(fens[k], me)), next = done[k + 1];
  const hit = dearest(c, c.inCheck() ? [] : winnable(fens[k + 1], me).filter(sq => !was.has(sq)));
  const tells = sq => (next && next.color === me && next.from === sq) || done.some((z, i) => i > k && z.color !== me && !!z.captured && z.to === sq);
  const arrows = list => list.flatMap(sq => c.attackers(sq, m.color).slice(0, 1).map(from => [from + sq, 'bad']));
  if (c.inCheck()) {
    const king = pieces(c).find(p => p.type === 'k' && p.color === me).square;
    const also = dearest(c, attacksFrom(c, m.to).filter(sq => { const p = c.get(sq); return p && p.color === me && p.type !== 'k' && (VAL[p.type] > VAL[m.piece] || !c.attackers(sq, me).length); }))[0];
    if (also) return out(6, SAY.both('king', name(c.get(also).type)), [[m.to + king, 'bad'], [m.to + also, 'bad']], [king, also], 'double');
    if (m.captured && !recapture) return out(5, SAY.takes(name(m.captured), true), [], [m.to]);
    return out(5, SAY.check, [[m.to + king, 'bad']], [king]);
  }
  if (threatensMate(fens[k + 1])) return out(7, SAY.threat, [], [], 'mate');
  if (hit.some(tells)) {
    if (hit.length > 1) return out(6, SAY.both(name(c.get(hit[0]).type), name(c.get(hit[1]).type)), arrows(hit.slice(0, 2)), hit.slice(0, 2), c.get(hit[0]).type === 'p' ? '' : 'double');
    return out(4, SAY.attacked(name(c.get(hit[0]).type)), arrows(hit), hit);
  }
  if (m.captured && !recapture) return out(3, SAY.takes(name(m.captured), false), [], [m.to]);
  return null;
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

// what the shown moves cost, said only when it is proved against every reply to the first answer (js/facts.js winsSurely) and is most of what
// the move gives up: mate, or material. -> the sentence or ''
function cost(f, rec, moves, reply) {
  const end = new Chess(fenAfter(f.fen, moves));
  if (end.isCheckmate() && end.turn() === f.color) return SAY.mate;
  const net = tradeOf(f.fen, moves, f.color, moves.length).net;
  if (net < 1) return '';
  // (a pawn is no reason for a move that gives up far more: the winning chances the material explains must be half of those lost, or more)
  const best = rec.w[f.right.uci], lost = winCp(best) - winCp(rec.w[moves[0]]);
  if (winCp(best) - winCp(best - 100 * net) < lost / 2) return '';
  const c = new Chess(f.fen), x = play(c, moves[0]);
  // (winsSurely counts from the answer on: what the wrong move itself took is to be won back as well)
  return winsSurely(c.fen(), moves[1], net + (x.captured ? VAL[x.captured] : 0), reply) ? closeLine(f.fen, moves, f.color) : '';
}

// the moves of a line from `f`: the positions and the moves as chess.js reads them, or null
function walk(fen, moves) {
  const c = new Chess(fen), done = [], fens = [fen];
  for (const u of moves) { const m = play(c, u); if (!m) return null; done.push(m); fens.push(c.fen()); }
  return { done, fens, end: c };
}
const BARE_STOP = at => ({ at, say: '', arrows: [], marks: [] });

// the wrong move `uci` from the fault's position: -> { moves: [the move, then the answer that punishes it], stops: [{ at (moves played), say,
// arrows, marks }] (the first is before the move: the caller says how often), proved, rule, missed } or null when the check kept no line for
// it. `proved`: the last stop names a reason. `missed`: the move loses nothing, there was only something better: the line is not played
export function whyWrong(f, rec, uci) {
  const his = lineOf(rec, f.color, uci), right = lineOf(rec, f.color, f.right.uci);
  if (!his || !right || !his.reply.pv.length) return null;
  const c = new Chess(f.fen); if (!play(c, uci)) return null;
  const why = coachWhy({ fenBefore: f.fen, uci, me: f.color, mine: right.mine, reply: his.reply }), pv = his.reply.pv;
  const trap = trapped(c.fen(), pv[0]);
  const moves = [uci, ...pv.slice(0, length(c.fen(), pv, trap ? 5 : 4))];
  const line = walk(f.fen, moves);
  if (!line) return null;
  const { done, fens, end } = line, price = cost(f, rec, moves, pv), hinted = why.lines.some(l => HINT.test(l));
  const net = tradeOf(f.fen, moves, f.color, moves.length).net;
  const now = bandOf(stands(his.reply, f.color, end.fen()));
  if (!price && net <= 0 && !end.isCheckmate() && (hinted || now <= BANDS.indexOf('about equal'))) return { moves: [uci], stops: [], proved: false, rule: '', missed: true };
  const found = done.map((m, k) => worth(fens, done, k, f.color));
  const first = price && atOnce(f, moves, done);
  if (first) found[0] = { ...first, rank: 9 };
  if (trap && price) found[1] = { rank: 8, say: SAY.trapped(name(trap.piece)), arrows: [[done[1].to + trap.square, 'bad']].filter(([a]) => a.slice(0, 2) !== a.slice(2)), marks: [trap.square], rule: 'trapped' };
  // (a loss is a stop only where the end names it; an attack on two that cost nothing is no lesson)
  const picked = found.map((s, k) => s && { ...s, at: k + 1 }).filter(s => s && s.at < moves.length && (price || s.rank !== 3))
    .sort((a, b) => b.rank - a.rank || a.at - b.at).slice(0, STOPS - 2).sort((a, b) => a.at - b.at);
  const last = { at: moves.length, say: price || standing(f, right.mine, his.reply, moves, hinted), arrows: [], marks: price === SAY.mate ? [done[done.length - 1].to] : [] };
  const kind = price === SAY.mate ? 'mate' : price ? ['trapped', 'guard', 'hung', 'double', 'mate'].find(k => picked.some(s => s.rule === k)) : '';
  return { moves, stops: [BARE_STOP(0), ...picked.map(({ at, say, arrows, marks }) => ({ at, say, arrows, marks })), last], proved: !!price, rule: kind ? RULES[kind] : '', missed: false };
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
const NOTATION = /\b(?:O-O(?:-O)?|[KQRBN]?[a-h]?x?[a-h][1-8])\b/, ABOUT = /pawn|knight|bishop|rook|queen|king|castl|cent(?:re|er)/i;
// their line's own words, where the first sentence is about something on the board and names no move, square or "he"; else ''
function note(authored) {
  const own = (authored.match(/^[^.!?]+[.!?]/) || [authored])[0].trim();
  return own.split(/\s+/).length >= 3 && ABOUT.test(own) && !NOTATION.test(own) && !/\b(?:he|his|him)\b/i.test(own) ? own : '';
}
// what the right move threatens at once, as the board shows it: a piece it newly attacks and could win, a mate, a check. -> a step or null
function threat(f) {
  const c = new Chess(f.fen), me = f.color, him = other(me), m = play(c, f.right.uci), after = c.fen();
  const out = (say, arrows = [], marks = []) => ({ say, arrows, marks });
  if (c.isCheckmate()) return null;
  if (c.inCheck()) return out(RIGHT.check, [], [pieces(c).find(p => p.type === 'k' && p.color === him).square]);
  const had = new Set(winnable(f.fen, him));
  const hit = dearest(c, attacksFrom(c, m.to).filter(sq => !had.has(sq) && winnable(after, him).includes(sq)))[0];
  const idle = threatensMate(after) ? new Chess(nullMoveFen(after)) : null, mate = idle && idle.moves({ verbose: true }).find(x => x.san.endsWith('#'));
  const arrows = hit ? [[m.to + hit, 'good']] : [];
  // (the man on the mating square is not a second thing)
  if (mate) { const also = hit && hit !== mate.to; return out(also ? RIGHT.attacksMate(name(c.get(hit).type)) : RIGHT.threatens, arrows, also ? [hit, mate.to] : [mate.to]); }
  return hit ? out(RIGHT.attacks(name(c.get(hit).type)), arrows, [hit]) : null;
}

// the line of the right move, told as the wrong one's is: what it threatens at once, and at its end what it wins, proved, or how the game
// stands. -> { moves, stops, wins (a mate or material is proved) } or null when the check kept no line
export function rightLine(f, rec, authored = '') {
  const right = lineOf(rec, f.color, f.right.uci);
  if (!right) return null;
  const c = new Chess(f.fen); if (!play(c, f.right.uci)) return null;
  const pv = right.reply.pv, moves = [f.right.uci, ...pv.slice(0, pv.length ? length(c.fen(), pv, 4) : 0)];
  const line = walk(f.fen, moves);
  if (!line) return null;
  const { end } = line, me = f.color, him = other(me);
  const mate = end.isCheckmate() && end.turn() === him && (rec.mt && rec.mt[f.right.uci]) > 0;
  const t = tradeOf(f.fen, moves, him, moves.length), gain = t.net; // (what they are down is what is won)
  const words = !mate && gain >= 1 && settled(end.fen()) && winsSurely(f.fen, f.right.uci, gain, moves) ? wonWords(t) : '';
  const now = bandOf(stands(right.mine, me, f.fen)), equal = BANDS.indexOf('about equal');
  const close = mate ? RIGHT.forces : words ? RIGHT.wins(words) : now < equal ? RIGHT.ahead : now === equal ? RIGHT.level : '';
  const early = threat(f), opening = early || (note(authored) ? { say: note(authored), arrows: [], marks: [] } : null);
  const stops = [BARE_STOP(0)];
  if (opening) stops.push({ at: 1, ...opening });
  if (moves.length > 1 && (close || stops.length === 1)) stops.push({ at: moves.length, say: close, arrows: [], marks: [] });
  if (stops.length === 1) stops.push({ ...BARE_STOP(1), say: close });
  return { moves, stops, wins: mate || !!words };
}

// one sentence why the right move is better, tied to the wrong one (`wrong`: its uci, or null) or to a proved gain or threat; else their line's
// own words (`authored`). -> { say ('' when there is nothing to say), arrows, marks }
export function whyRight(f, rec, wrong, authored = '') {
  const right = lineOf(rec, f.color, f.right.uci), his = wrong && lineOf(rec, f.color, wrong), answer = his && his.reply.pv[0];
  const out = say => ({ say, arrows: [], marks: [] });
  if (answer && stops(f, wrong, answer)) return out(RIGHT.stops);
  const kept = his && right && answer ? keeps(f, right, his) : '';
  if (kept) return out(RIGHT.keeps(kept));
  const line = rightLine(f, rec);
  if (line && line.wins) return out(line.stops[line.stops.length - 1].say);
  return threat(f) || out(note(authored));
}
