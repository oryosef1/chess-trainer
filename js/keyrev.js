// The new game review (docs/specs/2026-12-22-ui-plan.md, step 3): which moments are worth learning from, what counts as answered, and the
// sentences about them. Pure: no DOM, no store (the engine is given, to gradeKey). Every sentence is proved from the board (chess.js), the
// stored engine lines and the helpers the board screen already uses; when nothing more can be proved it says the plain fact (what the better
// move keeps), or less.
// Sentences are English templates; js/i18n-he-keyrev.js holds the Hebrew of every one of them (tests/keyrev.test.mjs).
import { Chess } from '../lib/chess.js';
import { fensOf, winFor, takenOf, material, goodMoves, resultScore, seeGain, tacticOf, cpDropOf, PIECE_NAME, VAL } from './core.js';
import { tradeOf, settledTrade, settle, wonWords, inLine } from './trade.js';
import { stands, replyCount, tellLoss } from './explain.js';
import { winsSurely, namedAlways, threatLine, shapeLine } from './facts.js';
import { gradeTry, gradeMove, sameMove, goodEnough, doubtful, confirmRight, TOL } from './retry.js';
import { keyOrder, mistakePlies, graphPoints, LOST_W, alreadyLost } from './review.js';
import { moveSay, concrete } from './bscreen.js';

export const MOMENTS = 3;
export const MATE_SAY = 5; // the longest forced mate a sentence names
export const WIN_AT = 75, WIN_GONE = 60; // a clear missed win: he was winning (75%+) and is not (under 60%) after his move
const FLOOR = 14; // a stored value grades a move at this depth or deeper (js/engine.js retryDepth of the full engine)
const LONG = 5; // a line this long can show by itself what is won, or that nothing is

const lineAt = (g, p) => g.ev && g.ev[p] && g.ev[p].l && g.ev[p].l[0] && g.ev[p].l[0].pv && g.ev[p].l[0].pv.length ? g.ev[p].l[0] : null;
export const moveNo = (fens, ply) => +fens[ply].split(' ')[5] || Math.floor(ply / 2) + 1;
const sanOf = (fen, uci) => { try { return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san; } catch (e) { return ''; } };

/* ---------- the moments ---------- */
// The move he played is within the Retry's rule (5 win % of the best): by the stored lines of its position, or by what the position after it
// is worth. There is nothing better to ask for there.
const asGood = (g, ply) => goodMoves(g.ev[ply], g.color).includes(g.uci[ply])
  || !!lineAt(g, ply + 1) && winFor(g.ev[ply].l[0], g.color) - winFor(g.ev[ply + 1].l[0], g.color) <= TOL;
// Up to 3 of his own mistakes, the biggest result changes first (js/review.js keyOrder), shown in move order. Left out: a moment in a game
// already lost (under 30% before his move), a position with no engine line or where his move is within the rule, and a second
// moment on the same missed move a few plies on. A clear missed win is always one of them.
export function momentPlies(g, labels) {
  const all = keyOrder(g, labels, Infinity).top.filter(e => lineAt(g, e.ply) && !alreadyLost(e.wb) && !asGood(g, e.ply));
  const same = (a, b) => Math.abs(a.ply - b.ply) <= 4 && lineAt(g, a.ply).pv[0] === lineAt(g, b.ply).pv[0];
  const pick = [];
  for (const e of all) if (pick.length < MOMENTS && !pick.some(p => same(p, e))) pick.push(e);
  const missedWin = e => e.wb >= WIN_AT && e.wa < WIN_GONE;
  if (!pick.some(missedWin)) {
    const w = all.find(e => missedWin(e) && !pick.some(p => same(p, e)));
    if (w) { if (pick.length < MOMENTS) pick.push(w); else pick[MOMENTS - 1] = w; }
  }
  return pick.map(e => e.ply).sort((a, b) => a - b);
}

/* ---------- moments while the deeper check still runs ---------- */
// The quick first pass calls some moves mistakes that a deeper search takes back, so a moment is shown only once the positions its label rests
// on are checked: the one he moved in, the one after it, and the one before (a miss in a lost game is left out). `pend`: the positions the
// check has not searched yet (null: it is over). A checked position is not searched again, so no later round takes a shown moment back or
// changes its answer.
const restsOn = p => [p, p + 1, p - 1]; // (in the order the question needs them)
export const checkedMoments = (g, labels, pend) => momentPlies(g, labels).filter(p => !unchecked(p, pend));
// the ones to ask now: in move order, up to the first still waiting for the check (so move 20 is never shown as the first of three)
export const sureMoments = (g, labels, pend) => { const all = momentPlies(g, labels), k = all.findIndex(p => unchecked(p, pend)); return k < 0 ? all : all.slice(0, k); };
export const unchecked = (p, pend) => !!pend && restsOn(p).some(i => pend.has(i));
// whether there is still something to ask for at this move (momentPlies without its limit of three): false once the deeper check clears it
export const isMoment = (g, labels, ply) => keyOrder(g, labels, Infinity).top.some(e => e.ply === ply && lineAt(g, e.ply) && !alreadyLost(e.wb) && !asGood(g, e.ply));
// The position of `left` the check should search next so that the first question comes soonest: the moments' own, in move order (null: any).
export function checkNext(g, labels, left) {
  for (const p of momentPlies(g, labels)) for (const i of restsOn(p)) if (left.includes(i)) return i;
  return null;
}

/* ---------- what is answered ---------- */
// rev.kp: the key moments he has answered (plies); rev.km: every moment of this game was answered (or it has none): reviewed, and it stays so
// when a later look at the game picks other moments. `plies`: the moments picked for the run on screen. -> { plies, answered, next, done }
export function keyState(plies, rev) {
  const kp = new Set((rev && rev.kp) || []), answered = plies.filter(p => kp.has(p)).length;
  const next = plies.findIndex(p => !kp.has(p));
  return { plies, answered, next: next < 0 ? null : next, done: !!(rev && rev.km) || (!!plies.length && answered === plies.length) };
}
// The moment to show after moment `i` (null: the end). A first run: the next one not answered, after i or else before it. A second run
// (`again`: everything was answered when it started): the next in move order.
export function nextMoment(plies, rev, i, again = false) {
  if (again) return i + 1 < plies.length ? i + 1 : null;
  const kp = new Set((rev && rev.kp) || []), open = plies.map((p, k) => k).filter(k => k !== i && !kp.has(plies[k]));
  return open.find(k => k > i) ?? open[0] ?? null;
}
// One moment answered. Writes rev.kp, rev.seen (what the earlier review counted) and rev.km, and rev.right when he found it (right: the move
// he played there was accepted, with no hint): that mistake is not asked again as unfixed (Fix my mistakes). true when something changed.
export function markAnswered(rev, plies, ply, right = false) {
  let changed = false;
  for (const k of ['kp', 'seen', ...(right ? ['right'] : [])]) if (!(rev[k] || []).includes(ply)) { rev[k] = [...(rev[k] || []), ply]; changed = true; }
  if (!rev.km && plies.every(p => rev.kp.includes(p))) { rev.km = true; changed = true; }
  return changed;
}
// His try at a moment, graded as the full game's Retry grades one (js/retry.js). Without the engine: the move he played in the game is never
// the answer (the moment is here because it was a mistake); a mate and the stored best move (the one shown as the answer) are; another move
// only when the stored lines of it and of the best are both searched to `floor`. -> { right: true | false | null (the engine must say), own,
// end: 'mate' | 'draw' | null, after: the line after his move when a search gave one }
export function gradeStored(g, ply, fen, uci, floor = FLOOR) {
  const ev = g.ev[ply], end = endOf(fen, uci);
  if (sameMove(uci, g.uci[ply])) return { right: false, own: true, end, after: null };
  if (end === 'mate' || sameMove(uci, ev.l[0].pv[0])) return { right: true, end, after: null };
  const r = gradeTry({ uci, me: g.color, lines: ev.l, end, floor });
  return better(g, ply, uci, { right: r.right, end, after: r.after, tried: r.tried, best: r.best });
}
// not within the rule of the best, but good enough (retry.js goodEnough: it repairs the mistake, or keeps the result): right, and `better` says
// a stronger move is there to name
function better(g, ply, uci, r) {
  if (r.right !== false || !goodEnough(r, { uci, played: g.uci[ply], me: g.color, lines: g.ev[ply].l, next: nextLine(g, ply) })) return r;
  return { ...r, right: true, better: true };
}
export const nextLine = (g, ply) => (g.ev[ply + 1] && g.ev[ply + 1].l && g.ev[ply + 1].l[0]) || null;
// an answer of gradeStored that needs no engine at all (a narrow yes is looked at once more: retry.js confirmRight)
export const settled = (g, ply, uci, r) => r.right === false || (r.right === true && (r.end === 'mate' || !doubtful(r, { uci, lines: g.ev[ply].l })));
// The whole grading: what gradeStored cannot say goes to the engine (retry.js gradeMove: his move and the stored best in one search).
// opts: { search, depth, floor, movetime, total, start }. A failed or late search: right null ("couldn't check"), never wrong.
export async function gradeKey(g, ply, fen, uci, opts) {
  const s = gradeStored(g, ply, fen, uci, opts.floor);
  let out = s;
  if (s.right == null) {
    const r = await gradeMove({ fen, uci, me: g.color, lines: g.ev[ply].l, end: s.end, ...opts });
    out = better(g, ply, uci, { right: r.right, end: s.end, after: r.after, tried: r.tried, best: r.best, error: r.error });
  }
  if (settled(g, ply, uci, out)) return out;
  return confirmRight(out, { fen, search: opts.search, end: s.end, uci, played: g.uci[ply], me: g.color, lines: g.ev[ply].l, next: nextLine(g, ply) });
}
// right without asking the engine
export const accepted = (g, ply, fen, uci, floor = FLOOR) => gradeStored(g, ply, fen, uci, floor).right === true;
function endOf(fen, uci) {
  try { const c = new Chess(fen); c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); return c.isCheckmate() ? 'mate' : c.isDraw() ? 'draw' : null; } catch (e) { return null; }
}

/* ---------- material along a line ---------- */
// What the side to move at `fen` wins along `pv`: looked at after each of the other side's replies (never in the middle of an exchange), from
// the first such point where it is ahead, the SMALLEST gain to the end of the line. So a pawn taken now is one pawn, even when the stored line
// later happens to pick up another, and what is given back is not won. What first shows up after the third reply is not the move's doing.
// `credit`: the piece letter the other side took with the move just before (not won twice). `open`: a reply that is itself a capture leaves the
// exchange open there, and it is played out: without that a pawn won four moves ago reads as nothing because the line happens to stop between
// his capture and my recapture (used only by missedWin).
// -> { n: points won, words, at: the plies they are counted after } ({ n: 0 } when nothing is won). `words` name the pieces that are captured
// ('a rook' | 'two pawns' | 'a knight for a pawn' | 'a rook for a bishop' | ...), 'material' while a capture that changes them is still open,
// '' when they cannot be named.
export function winsAlong(fen, pv, credit = '', open = false) {
  const side = fen.split(' ')[1], other = side === 'w' ? 'b' : 'w', c = new Chess(fen);
  let n = 0, mate = false;
  const took = [];
  for (const u of (pv || []).slice(0, 10)) {
    try { took.push(!!c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }).captured); } catch (e) { break; }
    n++; if (c.isCheckmate()) { mate = true; break; }
  }
  // the pieces counted after `i` plies can be named: playing out what is still on the board leaves the same pieces gone, or the last ply took
  // nothing (no exchange is cut in half) and the side ahead can only get more
  const done = (x, i) => { const s = settledTrade(fen, pv, other, i, credit); return piecesKey(x) === piecesKey(s) || !took[i - 1] && s.net >= x.net; };
  let t = null, at = 0;
  for (let k = 2; k <= n + 1; k += 2) {
    if (k > n && !(mate && n % 2)) break; // (a mate ends the line after his own move: that position is settled too)
    const i = Math.min(k, n), x = (open && took[i - 1] ? settledTrade : tradeOf)(fen, pv, other, i, credit);
    if (t ? x.net < t.net || x.net === t.net && !done(t, at) && done(x, i) : x.net >= 1 && k <= 6) { t = x; at = i; }
  }
  if (!t || t.net < 1) return { n: 0, words: '' };
  const words = wonPhrase(t);
  return { n: t.net, words: words && (!done(t, at) || open && !inLine(t, fen, pv, other, credit)) ? 'material' : words, at };
}
const piecesKey = t => JSON.stringify(settle(t));
// the pieces themselves (js/trade.js wonWords), never a value put as a name ("two pawns" for a knight for a pawn): '' when they are too mixed
// to name, or a promotion on the way
function wonPhrase(t) {
  const w = t.promo ? '' : wonWords(t);
  if (w.includes('worth')) return '';
  if (w === 'a piece') return `a ${PIECE_NAME[settle(t).m.n ? 'n' : 'b']}`;
  return w.replace(/^the exchange \((.*)\)$/, '$1');
}
// phrases of one side's pieces (a trade joins two of them with " for "): what tests and the Hebrew go by
export const WON_PHRASES = ['a queen', 'a rook', 'a bishop', 'a knight', 'a pawn', 'two pawns', 'material'];

/* ---------- what a line proves ---------- */
// The position at the end of `pv` (the plies winsAlong looks at).
function endFen(fen, pv) {
  const c = new Chess(fen);
  for (const u of (pv || []).slice(0, 10)) { try { c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { break; } }
  return c.fen();
}
// Is there a capture that wins material for the side to move at `fen`?
function canWin(fen) {
  const c = new Chess(fen);
  return c.moves({ verbose: true }).some(m => m.captured && seeGain(fen, m.to) >= 1);
}
// What the side to move at `fen` wins along `pv`, only when it is proved: by playing every answer out, or by a long line that ends with
// nothing left to take back. A stored line can be two plies, which shows nothing. -> { n, words } or null
export function provenWin(fen, pv, credit = '') {
  const w = winsAlong(fen, pv, credit);
  if (!w.n || !w.words) return null;
  if (winsSurely(fen, pv[0], w.n + (VAL[credit] || 0), pv)) return w;
  if (pv.length < LONG) return null;
  const end = endFen(fen, pv);
  return end.split(' ')[1] !== fen.split(' ')[1] && canWin(end) ? null : w;
}
// May it be said that the side to move at `fen` wins nothing along `pv`? Only from a long line that ends with nothing of his left to take.
export function winsNothing(fen, pv, credit = '') {
  if (!pv || pv.length < LONG || winsAlong(fen, pv, credit).n) return false;
  const end = endFen(fen, pv);
  return !(end.split(' ')[1] === fen.split(' ')[1] && canWin(end));
}

// What his answer wins, for the short sentence: provenWin's count, the first gain the line shows, held against what the full explanation
// counts on the same line (js/explain.js: its count and its story). Where that is bigger (a pawn taken with check, the queen next) it is
// said instead when the board proves it, and no amount is named when it does not: "a pawn" never stands beside "a queen".
// -> { n, words, at } or null
function replyWin(after, line, me, credit, best) {
  const won = provenWin(after, line.pv, credit);
  if (!won) return null;
  const drop = best ? cpDropOf(best, line, me) : 0, all = replyCount(after, line.pv, me, credit, drop);
  const most = Math.max(all.loss, tellLoss(after, line.pv, me, credit, drop).loss);
  if (most <= won.n) return won;
  let at = won.at;
  while (at < Math.min(10, line.pv.length) && tradeOf(after, line.pv, me, at, credit).net < most) at++;
  const words = most === all.loss && all.words !== 'material' ? wonPhrase(all.trade) : ''; // (the pieces by name, never "a piece")
  const sure = words && winsSurely(after, line.pv[0], most + (VAL[credit] || 0), line.pv) && namedAlways(after, line.pv[0], words, most, credit, '', line.pv);
  return { n: most, words: sure ? words : 'material', at };
}

// What his answer to the move he played does, as far as the board and the stored line prove it. -> null (no line after it), or
// { kind: 'mate' | 'fork' | 'defender' | 'wins' | 'threat' | '' (nothing proved), reply (uci), say: the reason ('' when none), cap: the
//   sentence under his answer on the board, n, words: what he wins, plies: how many moves of his line show it }
export function punishOf(g, ply) {
  const fens = fensOf(g), fen = fens[ply], after = fens[ply + 1], me = g.color, him = me === 'w' ? 'b' : 'w', played = g.san[ply];
  const line = g.ev[ply + 1] && g.ev[ply + 1].l && g.ev[ply + 1].l[0], u = line && line.pv && line.pv[0];
  if (!u) return null;
  const c = new Chess(after); let mv;
  try { mv = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch (e) { return null; }
  const rs = mv.san, out = (kind, say, cap, extra) => ({ kind, reply: u, say, cap, n: 0, words: '', plies: 1, ...extra });
  if (c.isCheckmate()) return out('mate', `${rs} is checkmate.`, `${rs} is checkmate.`);
  const credit = takenOf(fen, g.uci[ply]), won = replyWin(after, line, me, credit, g.ev[ply] && g.ev[ply].l && g.ev[ply].l[0]);
  if (won) {
    // the moves that show it: through the last capture of the first stretch that already holds the pieces the words name
    const goal = piecesKey(tradeOf(after, line.pv, me, won.at, credit));
    let k = 2; while (k < won.at && piecesKey(tradeOf(after, line.pv, me, k, credit)) !== goal) k += 2;
    k = Math.min(k, won.at);
    const d = new Chess(after); let plies = 1;
    for (let i = 0; i < Math.min(k, line.pv.length); i++) { let m; try { m = d.move({ from: line.pv[i].slice(0, 2), to: line.pv[i].slice(2, 4), promotion: line.pv[i][4] || 'q' }); } catch (e) { break; } if (m.captured) plies = i + 1; }
    const extra = { n: won.n, words: won.words, plies }, next = line.pv[2] && line.pv[2].slice(2, 4); // (what he takes after my answer)
    const t = tacticOf(after, u, me);
    if (t.targets && next && t.targets.some(x => x.sq === next)) {
      const [a, b] = t.targets.map(x => x.p.type).sort((x, y) => (y === 'k' ? 99 : VAL[y]) - (x === 'k' ? 99 : VAL[x])).map(x => PIECE_NAME[x]);
      const two = `your ${a} and ${b}`;
      return out('fork', `After ${played}, ${rs} forks ${two}.`, `${rs} forks ${two}.`, { ...extra, plies: Math.max(3, plies) });
    }
    const start = new Chess(after), p = next && start.get(next);
    if (mv.captured && p && p.color === me && p.type !== 'p' && p.type !== 'k' && next !== mv.to) {
      const guards = start.attackers(next, me);
      if (guards.length === 1 && guards[0] === mv.to) {
        const who = PIECE_NAME[p.type];
        return out('defender', `After ${played}, ${rs} takes the only defender of your ${who}.`, `${rs} takes the only defender of your ${who}.`, { ...extra, plies: Math.max(3, plies) });
      }
    }
    return out('wins', `After ${played} he wins ${won.words}.`, `${rs} wins ${won.words}.`, extra);
  }
  const th = threatLine(after, u, me) || shapeLine(after, u, me);
  if (th) return out('threat', `After ${played} h${th.slice(1)}`, th);
  const band = bandOfLine(line, me, after);
  return out('', '', band ? `Now you are ${band}.` : '');
}

/* ---------- where he stands ---------- */
export const BANDS = ['winning', 'clearly better', 'a bit better', 'about equal', 'a bit worse', 'clearly worse', 'losing'];
// the band of the position after `p` plies, from his side ('' when it is not analysed)
export function bandAt(g, fens, p) {
  const l = g.ev[p] && g.ev[p].l && g.ev[p].l[0];
  if (l) return bandOfLine(l, g.color, fens[p]);
  const c = new Chess(fens[p]);
  return c.isCheckmate() ? (c.turn() === g.color ? 'losing' : 'winning') : c.isGameOver() ? 'about equal' : '';
}
function bandOfLine(line, me, fen) {
  const s = stands(line, me, fen);
  return s.startsWith('winning') ? 'winning' : s.startsWith('getting mated') ? 'losing' : BANDS.includes(s) ? s : '';
}

/* ---------- the start: the result and what decided it ---------- */
export function resultWord(g) { const s = resultScore(g.result); return s === 1 ? 'You won' : s === 0 ? 'You lost' : 'A draw'; }
const onTime = g => /time/i.test(g.term || '') || g.result === 'timeout';
const resigned = g => /resign/i.test(g.term || '') || g.result === 'resigned';
// One sentence about what decided the game. `labels` from labelGame.
// `plies`: the moments of the game (momentPlies). A sentence that says the game turned, or names his biggest slip, names one of them.
export function startSay(g, labels, plies = momentPlies(g, labels)) {
  const score = resultScore(g.result), me = g.color, fens = fensOf(g), N = g.san.length;
  const pts = graphPoints(g).map(x => me === 'w' ? x : 100 - x), end = pts[N];
  const own = labels.filter(e => e.color === me && e.label);
  const after = i => pts.slice(i + 1);
  const no = i => moveNo(fens, i);
  if (!own.length) return '';
  const biggest = own.reduce((a, e) => e.loss > a.loss ? e : a);
  const stop = i => !plies.length || plies.includes(i);
  const slip = () => stop(biggest.ply) ? `Your biggest slip came on move ${no(biggest.ply)}.` : 'The key moments show what decided it.';
  if (score === 0) {
    if (onTime(g) && end >= 70) return 'You ran out of time in a winning position.';
    if (onTime(g) && end >= 40) return 'You ran out of time in a position that was not lost.';
    if (resigned(g) && end >= 40) return 'You resigned in a position that was not lost.';
    // the turn: the biggest of his slips that started with the game still open and after which he never got back to level
    const turns = own.filter(e => e.loss >= 10 && pts[e.ply] >= LOST_W && Math.max(...after(e.ply)) < 45).sort((a, b) => b.loss - a.loss || a.ply - b.ply);
    for (const { ply: i } of turns) {
      const a = bandAt(g, fens, i), b = bandAt(g, fens, i + 1);
      if (a && b && BANDS.indexOf(a) < BANDS.indexOf(b)) { if (stop(i)) return `The game turned on move ${no(i)}: from ${a} to ${b}.`; break; }
    }
    if (biggest.loss < 10) return 'No single move lost it: the position slipped bit by bit.';
    return slip();
  }
  if (score === 1) {
    if (onTime(g) && end <= 35) return 'He ran out of time while you were worse.';
    if (Math.min(...pts) <= 20) return 'You came back from a losing position.';
    // the first move after which he was winning to the end
    let from = -1;
    for (let i = N; i >= 0 && pts[i] >= 70; i--) from = i;
    const named = () => !plies.length || plies.some(p => no(p) === no(from - 1));
    if (from > 0 && (Math.min(...pts) >= 35 || !named())) return `From move ${no(from - 1)} on you were winning.`;
    if (from > 0) return `The game turned on move ${no(from - 1)}: from then on you were winning.`;
    if (end > 30 && end < 70) return 'The position was still open when it ended.';
  } else {
    const best = Math.max(...pts), worst = Math.min(...pts);
    if (best >= 80) return `You had a winning position on move ${no(Math.min(pts.indexOf(best), N - 1))}, and it ended level.`;
    if (worst <= 20) return 'You saved a losing position.';
    if (best <= 70 && worst >= 30) return 'The game stayed close from start to finish.';
    return 'Both sides had chances.';
  }
  if (biggest.loss >= 10) return slip();
  return 'The key moments show what decided it.';
}
// Why there is no moment to go through ('' when there is one).
export function noneSay(g, labels, plies) {
  if (plies.length) return '';
  return mistakePlies(g, labels).length ? 'The mistakes came when the game was already lost.' : 'No real mistakes in this game.';
}

// The start screen's two sentences. With nothing to go through, a sentence about a slip or about the key moments is left out beside
// "No real mistakes": it would say the opposite.
export function startLines(g, labels, plies) {
  const none = noneSay(g, labels, plies);
  let say = startSay(g, labels, plies);
  if (!plies.length && /slip|key moments/.test(say) && (none.startsWith('No real') || say.startsWith('The key'))) say = '';
  return { say, none };
}

/* ---------- a moment: the reason, after he has answered ---------- */
// The facts about move `uci` (the accepted move he found, or the engine's) against the move he played at `ply`. `searched`: the line of `uci`
// from the search that accepted it, when the stored lines do not hold it.
// -> { kind, m (SAN), played (SAN), n?, words?, say }
export function reason(g, ply, uci, searched = null) {
  const fens = fensOf(g), fen = fens[ply], fenAfter = fens[ply + 1], me = g.color;
  const ev = g.ev[ply], line = searched || ev.l.find(l => l.pv[0] === uci) || null;
  const reply = g.ev[ply + 1] && g.ev[ply + 1].l && g.ev[ply + 1].l[0];
  const m = sanOf(fen, uci), played = g.san[ply], base = { m, played };
  const done = (kind, say, extra = {}) => ({ kind, ...base, ...extra, say });
  const mine = l => l && l.t === 'm' && l.v !== 0 ? ((me === 'w') === (l.v > 0) ? Math.abs(l.v) : -Math.abs(l.v)) : 0; // +N: he mates in N, -N: he is mated
  const c = new Chess(fen); c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  if (c.isCheckmate()) return done('mate', `${m} is checkmate.`, { n: 1 });
  if (new Chess(fenAfter).isStalemate()) return done('stalemate', `${played} was stalemate; ${m} keeps the game going.`);
  // a long mate is nothing he can learn from: the later sentences speak then
  if (mine(line) > 1 && mine(line) <= MATE_SAY) return done('mate', `${m} starts a forced mate in ${mine(line)}.`, { n: mine(line) });
  const against = -mine(reply);
  if (against > 0 && against <= MATE_SAY && line && !(mine(line) < 0)) return done('allowed', against === 1 ? `${played} allows mate in one; ${m} does not.` : `${played} allows a forced mate in ${against}; ${m} does not.`, { n: against });
  if (line) {
    const credit = ply ? takenOf(fens[ply - 1], g.uci[ply - 1]) : '';
    const won = provenWin(fen, line.pv, credit);
    if (won && winFor(line, me) >= 45) {
      const got = reply ? winsAlong(fen, [g.uci[ply], ...reply.pv], credit).n : 0; // what the move he played wins too
      const gap = reply ? winFor(line, me) - winFor(reply, me) : 0;
      // a small gain is not the reason for a big gap: then another sentence says it
      if (won.n - got >= 1 && (won.n >= 3 || gap < 30)) {
        const back = balance(fen, me) < 0 && !won.words.includes(' for '); // he was behind: he gets material back
        return done(back ? 'back' : 'wins', back ? `${m} wins back ${won.words}.` : `${m} wins ${won.words}.`, { words: won.words });
      }
    }
  }
  // what his answer does to the move that was played, unless the better move gives the same away
  const pun = punishOf(g, ply);
  if (pun && pun.n) {
    const rest = line ? line.pv.slice(1) : [], mine = takenOf(fen, uci);
    if (!line || winsAlong(afterOf(fen, uci), rest, mine).n < pun.n) {
      if (pun.kind !== 'wins') return done(pun.kind, pun.say, { words: pun.words });
      // "after the better move he does not" needs a line long enough to show it
      const both = `After ${played} he wins ${pun.words}; after ${m} he does not.`; // (said only while it stays a short sentence)
      return done('loses', line && both.split(' ').length <= 16 && winsNothing(afterOf(fen, uci), rest, mine) ? both : pun.say, { words: pun.words });
    }
  }
  // nothing of mine is taken after the move he played, and it wins nothing: what the move cost is the material the better one wins. That is the
  // reason, before anything about what he threatens.
  const missed = line && !(pun && pun.n) && missedWin(g, ply, uci, line);
  if (missed) return done(missed.back ? 'back' : 'wins', missed.back ? `${m} wins back ${missed.words}.` : `${m} wins ${missed.words}.`, { words: missed.words });
  const s = moveSay(fen, uci, true, g.uci[ply]);
  // (that it gives check, alone, is no reason)
  if (s && s !== `${m} gives check.` && concrete(s) && /attacks|pins|check|safe|no longer|idea/.test(s) && s.split(/\s+/).length <= 16) return done('move', s);
  if (pun && pun.kind === 'threat') return done('threat', pun.say);
  if (line && reply) {
    const a = bandOfLine(line, me, fen), b = bandOfLine(reply, me, fenAfter);
    if (a && b && BANDS.indexOf(a) < BANDS.indexOf(b)) {
      // (nobody is "kept" in a worse position: below equal the sentence says where the better move leaves him)
      const worse = BANDS.indexOf(a) > BANDS.indexOf('about equal');
      return done('bands', worse ? `With ${m} you are ${a}; after ${played} you were ${b}.` : `${m} keeps you ${a}; after ${played} you were ${b}.`, { a, b });
    }
    if (line.t !== 'm' && reply.t !== 'm') {
      const d = Math.round((winSign(me) * (line.v - reply.v)) / 50) / 2;
      if (d >= 1) return done('pawns', d === 1 ? `${m} was about a pawn better than ${played}.` : `${m} was about ${d} pawns better than ${played}.`, { d });
    }
  }
  return done('plain', `${m} was stronger than ${played}.`);
}

// The better move's win, read with the open exchange played out (winsAlong `open`). Said only when the board proves it against every answer
// (winsSurely, not merely a long line) and the move he played wins nothing at all. -> { words, back } or null
function missedWin(g, ply, uci, line) {
  const fens = fensOf(g), fen = fens[ply], me = g.color, reply = g.ev[ply + 1] && g.ev[ply + 1].l && g.ev[ply + 1].l[0];
  if (!reply || winFor(line, me) < 45) return null;
  const credit = ply ? takenOf(fens[ply - 1], g.uci[ply - 1]) : '';
  const won = winsAlong(fen, line.pv, credit, true);
  // (a line that stops right after the capture shows no answer to it: the count with the captures played out proves too little on its own)
  if (!won.n || !won.words || line.pv.length < won.at + 2 || (won.n < 3 && winFor(line, me) - winFor(reply, me) >= 30)) return null;
  if (!winsSurely(fen, line.pv[0], won.n + (VAL[credit] || 0), line.pv) || winsAlong(fen, [g.uci[ply], ...reply.pv], '', true).n) return null;
  return { words: won.words, back: balance(fen, me) < 0 && !won.words.includes(' for ') };
}

// The answer's one sentence names the better move first ("After e5 he answers dxe5" alone never said what to play instead).
export function betterSay({ kind, m, say }) {
  if (kind === 'plain') return `Better was ${m}.`;
  return `Better was ${m}: ${say.startsWith(m + ' ') ? `it${say.slice(m.length)}` : say.replace(/^(After|With) /, w => w.toLowerCase())}`;
}
// the caption under the better move while it is on the board: about that move
export const captionSay = ({ m, say }) => (say.startsWith(m + ' ') ? say : `Better was ${m}.`);
const balance = (fen, me) => { const c = new Chess(fen); return material(c, me) - material(c, me === 'w' ? 'b' : 'w'); };
const winSign = me => me === 'w' ? 1 : -1;
const afterOf = (fen, uci) => { const c = new Chess(fen); c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); return c.fen(); };

/* ---------- the end: one thing to remember ---------- */
// The biggest of the moments (the largest drop).
export const biggestOf = (labels, plies) => plies.reduce((a, p) => a == null || labels[p].loss > labels[a].loss ? p : a, null);
// seconds he spent on move `ply` (null when the clocks do not say)
export function spentOn(g, ply) {
  const t = /^(\d+)(?:\+(\d+))?$/.exec(String(g.tc || ''));
  if (!t || !g.clk || g.clk[ply] == null) return null;
  const before = ply >= 2 ? g.clk[ply - 2] : +t[1], s = Math.round(before + +(t[2] || 0) - g.clk[ply]);
  return before == null || s < 0 ? null : { spent: s, had: before };
}
// A reason that only says which move was better, or where each left him: not something to remember.
export const VERDICTS = ['bands', 'pawns', 'plain'];
// The lesson of the slip at `p`, always a general one he can take to the next game, chosen by what kind of slip it was; `ex`: the fact of this
// board under it ('' when the lesson already names the move). -> { say, ex }
function rememberAt(g, p) {
  const fens = fensOf(g), no = moveNo(fens, p), r = reason(g, p, g.ev[p].l[0].pv[0]), { m, played } = r;
  // advice about checks only when the mating move is one
  const checks = san => /[+#]/.test(san), one = (say, ex = '') => ({ say, ex });
  // under a lesson, never where each move left him (VERDICTS): what the better move does, or only its name
  const fact = () => {
    if (!VERDICTS.includes(r.kind)) return r.say;
    const s = moveSay(fens[p], g.ev[p].l[0].pv[0], true, g.uci[p]);
    return s && concrete(s) && s.split(/\s+/).length <= 16 ? s : `Better was ${m}.`;
  };
  if (r.kind === 'mate') return checks(m) ? one(`Look at every check first: on move ${no}, ${m} would have led to mate.`) : one('Before you move, look for a forced mate.', r.say);
  if (r.kind === 'stalemate') return one(`When you are winning, check that he still has a move: ${played} was stalemate.`);
  if (r.kind === 'allowed') return checks(sanOf(fens[p + 1], g.ev[p + 1].l[0].pv[0])) ? one(`Before you move, look at his checks: ${played} allowed a mate.`) : one('Before you move, ask what he threatens.', r.say);
  if (r.kind === 'wins') return one(`Look at captures and threats first: on move ${no}, ${m} would have won ${r.words}.`);
  if (r.kind === 'back') return one(`Look at captures and threats first: on move ${no}, ${m} would have won back ${r.words}.`);
  if (r.kind === 'loses') return one(`Before you move, ask what he can take: ${played} gave him ${r.words}.`);
  if (r.kind === 'threat') return one('Before you move, ask what he threatens.', r.say);
  if (r.kind === 'move') return one(/attacks|pins/.test(r.say) ? 'Look at captures and threats first.' : /gives check/.test(r.say) ? 'Look at every check first.' : 'Before you move, ask what he threatens.', r.say);
  const t = spentOn(g, p);
  if (t && t.spent >= 2 && t.spent <= 10 && t.had >= 60) return one(`You spent ${t.spent} seconds on move ${no}. Next time, check his replies.`, fact());
  return one('Before you move, check what he can answer.', fact());
}
// The one thing to remember: from his biggest slip, the moment the start of the review names. -> { ply, say, ex }, or null without a moment
export function rememberPick(g, labels, plies) {
  const ply = biggestOf(labels, plies);
  return ply == null ? null : { ply, ...rememberAt(g, ply) };
}
export const rememberSay = (g, labels, plies) => rememberPick(g, labels, plies)?.say || '';
