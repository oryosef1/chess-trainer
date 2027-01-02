// Turns checked facts into short sentences. Every sentence states a computed fact.
import { Chess } from '../lib/chess.js';
import { PIECE_NAME, takenOf, nullMoveFen, goodMoves, fensOf, sameMove, uciToSan, pvToSan, pvLoss, pvGain, tacticOf, attacksFrom, seeGain, winFor, visibleLoss, captureNet, cpDropOf, cpFor, classifyGame } from './core.js';
import { tradeOf, heldTrade, settledTrade, surer, lower, wonWords, lineWords, inLine, endWords, isEven, amountWords, worthWords } from './trade.js';
import { threatLine, threatFact, afterBestToo, betterFact, betterWas, missedFact, winsSurely, shapeLine, trapsMine, pinnedAlready } from './facts.js';
import { shownLater, costLine, bestWins } from './reason.js';
import { swapOf } from './see.js';
import { verify } from './swap.js';
import { T as ST, swapReview, swapExplain } from './swaptext.js';
import { looseOf, looseFree } from './conv.js';
import { T as CT } from './convtext.js';
import { reviewReason } from './coachwords.js'; // (it imports from here too: neither file uses the other while loading)

// How a position stands for `me`, in words (absolute bands: what "better" and "worse" mean everywhere in the coach).
export function stands(line, me, fen) {
  if (!line) {
    const c = new Chess(fen);
    if (c.isStalemate()) return 'in stalemate (a draw)';
    if (c.isCheckmate()) return 'checkmated';
    if (c.isDraw()) return 'in a drawn position';
    return 'unclear';
  }
  if (line.t === 'm') { const mine = (line.v > 0) === (me === 'w'); return mine ? `winning, with a forced mate in ${Math.abs(line.v)}` : `getting mated in ${Math.abs(line.v)}`; }
  const v = (me === 'w' ? line.v : -line.v) / 100;
  return v >= 3 ? 'winning' : v >= 1.5 ? 'clearly better' : v >= 0.5 ? 'a bit better' : v > -0.5 ? 'about equal' : v > -1.5 ? 'a bit worse' : v > -3 ? 'clearly worse' : 'losing';
}
const isUp = s => /^(winning|clearly better|a bit better)/.test(s), isDown = s => /^(a bit worse|clearly worse|losing|getting mated)/.test(s);
const pawnsOf = (l, me) => (l && l.t !== 'm' ? Math.abs((me === 'w' ? l.v : -l.v) / 100).toFixed(1) : null);
// How the position after his best answer compares with the one the best move kept, in the absolute bands (never a bare "worse" while you
// are still winning): "still winning, but 4.4 up instead of 7.8", "only clearly better, instead of winning", "losing, instead of about equal".
export function worseWords(bestLine, afterLine, me, fenBefore, fenAfter) {
  const a = stands(afterLine, me, fenAfter), b = stands(bestLine, me, fenBefore);
  if (a !== b) return `${isUp(a) ? 'only ' : ''}${a}, instead of ${b}`;
  const pa = pawnsOf(afterLine, me), pb = pawnsOf(bestLine, me);
  if (pa != null && pb != null && pa !== pb && (isUp(a) || isDown(a))) return isUp(a) ? `still ${a}, but ${pa} up instead of ${pb}` : `${a}, ${pa} down instead of ${pb}`;
  return isUp(a) ? `still ${a}` : a;
}

// Plain-words reasons in an endgame: what his reply does, when the board shows it.
const FILES = 'abcdefgh';
const centreDist = sq => Math.max(Math.abs(FILES.indexOf(sq[0]) - 3.5), Math.abs(+sq[1] - 4.5));
const relOf = (sq, col) => (col === 'w' ? +sq[1] : 9 - +sq[1]);
function kingSq(c, col) { for (const row of c.board()) for (const p of row) if (p && p.type === 'k' && p.color === col) return p.square; return null; }
export function endgameWhy(fenBefore, fenAfter, reply, bestPv, me, isEnd) { // (the better move is not used: "The better move was a rook move" said nothing)
  const out = [];
  try {
    const him = me === 'w' ? 'b' : 'w';
    if (reply && reply[0]) {
      const c = new Chess(fenAfter), from = reply[0].slice(0, 2), to = reply[0].slice(2, 4), p = c.get(from);
      // only claims the code can see: what kind of move it is, never why it works
      const onlyRooks = !c.board().flat().some(q => q && 'qbn'.includes(q.type));
      const c2 = new Chess(fenAfter); let rm = null; try { rm = c2.move({ from, to, promotion: 'q' }); } catch (e) { rm = null; }
      if (p && p.type === 'k' && isEnd && centreDist(to) < centreDist(from)) out.push('His king walks towards the centre. In an endgame an active king is worth a lot.');
      else if (p && p.type === 'p' && rm && !rm.captured && (him === 'w' ? +to[1] >= 5 : +to[1] <= 4)) out.push(`His pawn moves forward${c2.inCheck() ? ' with check' : ''}, deep into your half.`);
      else if (p && p.type === 'r' && onlyRooks && isEnd && relOf(from, him) <= 4 && relOf(to, him) >= 5) out.push('His rook becomes active. In rook endings an active rook is often worth a pawn.');
    }
  } catch (err) { /* no extra words */ }
  return out;
}

// A discovered attack: after his move, one of his other line pieces newly attacks your queen, rook or king.
function discovered(fenBefore, cAfter, mv, me) {
  const cBefore = new Chess(fenBefore);
  const mineSquares = [];
  for (const row of cAfter.board()) for (const p of row) if (p && p.color === me && (p.type === 'q' || p.type === 'r' || p.type === 'k')) mineSquares.push(p);
  for (const row of cAfter.board()) for (const p of row) {
    if (!p || p.color === me || p.square === mv.to || !['b', 'r', 'q'].includes(p.type)) continue;
    const now = attacksFrom(cAfter, p.square), was = attacksFrom(cBefore, p.square);
    for (const t of mineSquares) if (now.includes(t.square) && !was.includes(t.square) && t.type !== 'k') {
      const extra = cAfter.inCheck() ? ' It comes with check, so you must answer the check first.' : '';
      return { by: PIECE_NAME[p.type], from: p.square, target: PIECE_NAME[t.type], sq: t.square, extra };
    }
  }
  return null;
}
// His capture on its own is a fair trade (you take back on that square) and the next move of the line takes another piece: that piece is
// what the move really loses. -> { name, sq, trade ("Qxc5 Bxc5"), next ("Rxe4"), name2, sq2 } or null.
function tradeThenLoss(fenAfter, reply, me) {
  if (!reply || reply.length < 3) return null;
  const c = new Chess(fenAfter), step = u => { try { return c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { return null; } };
  const m0 = step(reply[0]); if (!m0 || !m0.captured) return null;
  const m1 = step(reply[1]); if (!m1 || !m1.captured || m1.to !== m0.to || VAL[m1.captured] < VAL[m0.captured]) return null; // you take back as much as he took
  const m2 = step(reply[2]); if (!m2 || !m2.captured || m2.color === me) return null;
  return { name: PIECE_NAME[m0.captured], sq: m0.to, trade: `${m0.san} ${m1.san}`, next: m2.san, name2: PIECE_NAME[m2.captured], sq2: m2.to };
}
// The move that leads from `fenBefore` to `fenAfter` (verbose), or null.
function moveBetween(fenBefore, fenAfter) {
  if (!fenBefore || !fenAfter) return null;
  const key = f => f.split(' ').slice(0, 2).join(' '), want = key(fenAfter), c = new Chess(fenBefore);
  for (const m of c.moves({ verbose: true })) { c.move({ from: m.from, to: m.to, promotion: m.promotion }); const k = key(c.fen()); c.undo(); if (k === want) return m; }
  return null;
}

// One sentence on what his first answer does. `pv`, `credit`: the line it starts and the piece my move took: "taking your bishop" is said only
// when the line, once the captures are over, leaves me with less (a recapture or a trade is no loss).
function answerLine(fenAfter, reply, me, pv = [reply], credit = '') {
  if (!reply) return '';
  const c = new Chess(fenAfter);
  const target = c.get(reply.slice(2, 4));
  let mv = null;
  try { mv = c.move({ from: reply.slice(0, 2), to: reply.slice(2, 4), promotion: reply[4] || 'q' }); } catch (e) { return ''; }
  if (c.isCheckmate()) return `He answers ${mv.san}, checkmate.`;
  const disc = discovered(fenAfter, c, mv, me);
  if (disc) return `He answers ${mv.san}${c.inCheck() ? ' with check' : ''}, and moving that piece uncovers an attack by his ${disc.by} on ${disc.from} against your ${disc.target} on ${disc.sq}: a discovered attack.${disc.extra}`;
  const trap = trapsMine(fenAfter, reply, credit);
  if (trap) return trap.pinned ? `He answers ${mv.san}, pinning your ${PIECE_NAME[trap.piece]} on ${trap.square} to your king.` : `He answers ${mv.san}, trapping your ${PIECE_NAME[trap.piece]} on ${trap.square}.`;
  if (mv.captured && target && heldTrade(fenAfter, pv, me, 6, credit).net >= 1 && winsSurely(fenAfter, reply, 1 + (VAL[credit] || 0))) return `He answers ${mv.san}, taking your ${PIECE_NAME[target.type]} on ${mv.to}${c.inCheck() ? ' with check' : ''}.`;
  // (taken for good: I cannot take back, or it is worth more than the piece that takes it)
  const keeps = mv.captured && (VAL[mv.captured] > VAL[mv.piece] || !c.moves({ verbose: true }).some(m => m.to === mv.to));
  const taking = keeps && target && VAL[mv.captured] > (VAL[credit] || 0) ? `He answers ${mv.san}, taking your ${PIECE_NAME[target.type]} on ${mv.to}` : '';
  // (with check, a man taken is named even where you could take back, unless the line does take it back at once for no loss: an even trade is
  // not "taking your knight")
  const evened = mv.captured && VAL[mv.captured] <= VAL[mv.piece] && !!pv[1] && pv[1].slice(2, 4) === mv.to;
  if (c.inCheck()) return taking || (mv.captured && target && mv.captured !== 'p' && !evened && VAL[mv.captured] > (VAL[credit] || 0)) ? `He answers ${mv.san}, taking your ${PIECE_NAME[target.type]} on ${mv.to} with check.` : `He answers ${mv.san} with check.`;
  // a mate threat, or a piece it newly hits and can win; a queen offered for a queen, or a defended rook, is not a reason
  const threat = threatLine(fenAfter, reply, me);
  // (a man it takes for good is said as well; one I take back at once is no loss, and the attack is the answer)
  if (taking && / attacking your /.test(threat)) return `${taking} and attacking your ${threat.split(' attacking your ')[1]}`;
  return threat || `His best answer is ${mv.san}.`;
}


// Tell the refutation move by move, up to the point where he has won the material:
// "Nd4 attacks your queen on e2, you have to move it: Qe3, then Qg4, then Nf3+ gives check and also hits your bishop on d2 ..."
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
// My next move `u` takes back on `sq` the piece of his that just captured there, and that piece is worth at least `v` (what he took).
function retakes(c, u, sq, v) {
  if (!u || u.slice(2, 4) !== sq) return false;
  const p = c.get(sq); if (!p || VAL[p.type] < v) return false;
  try { new Chess(c.fen()).move({ from: u.slice(0, 2), to: sq, promotion: u[4] || 'q' }); return true; } catch (e) { return false; }
}
// `credit`: the piece (p, n, b, r, q) my own move just took before `fen` ('' for none), so a capture and its retake are told as the trade they are.
export function narrate(fen, pv, me, maxPlies = 16, credit = '') {
  const out = { lines: [], loss: 0, at: -1, end: -1, storyLen: 0 };
  if (!pv || !pv.length) return out;
  const him = me === 'w' ? 'b' : 'w';
  const pl = pvLoss(fen, pv, me, maxPlies, VAL[credit] || 0);
  // `at1`: the first ply from which he stays a pawn or more up, so a story of one pawn goes on to where it falls (it stopped after 4 plies,
  // before the capture, and still said "In the end he wins a pawn": the 2026-12-17 audit)
  const at1 = pl.at >= 0 ? pl.at : pl.loss >= 1 ? pvLoss(fen, pv, me, maxPlies, VAL[credit] || 0, 1).at : -1;
  // and only what is still lost once the captures are over, where the story stops and four moves on (a count cut inside a swap said more)
  const upTo = Math.min(maxPlies, Math.max(6, at1 + 1)), held = (upTo < maxPlies ? heldTrade : settledTrade)(fen, pv, me, upTo, credit);
  out.loss = Math.max(0, Math.min(pl.loss, held.net)); out.at = pl.at; out.at1 = at1;
  const end = pl.loss >= 1 && at1 >= 0 ? Math.min(at1, maxPlies - 1) : Math.min(pv.length, 4, maxPlies) - 1;
  const c = new Chess(fen), parts = []; let lastHit = [], lastTo = '', open = '';
  for (let i = 0; i <= end && i < pv.length; i++) {
    const from = pv[i].slice(0, 2), to = pv[i].slice(2, 4);
    const inCheck = c.inCheck(), wasHit = i % 2 === 1 && lastHit.includes(from), was = attacksFrom(c, from); // (before the move)
    let mv; try { mv = c.move({ from, to, promotion: pv[i][4] || 'q' }); } catch (e) { break; }
    out.end = i;
    if (i % 2 === 0) {
      if (c.isCheckmate()) { parts.push(`${mv.san} is checkmate.`); break; }
      const bits = [];
      if (mv.captured) bits.push(`takes your ${PIECE_NAME[mv.captured]}`);
      const hit = attacksFrom(c, to).map(sq => ({ sq, p: c.get(sq) }))
        .filter(x => x.p && x.p.color === me && x.p.type !== 'k' && x.p.type !== 'p' && (VAL[x.p.type] > VAL[mv.piece] || !c.isAttacked(x.sq, me)));
      const fresh = hit.some(x => !was.includes(x.sq)); // (what it attacked from where it stood is not what this move does)
      lastHit = fresh || c.inCheck() ? hit.map(x => x.sq) : []; lastTo = to;
      const names = hit.map(x => `${PIECE_NAME[x.p.type]} on ${x.sq}`).join(' and your ');
      if (mv.promotion) bits.push(`makes a ${PIECE_NAME[mv.promotion]}`); // (the point of the line, never told as a bare check)
      if (c.inCheck() && hit.length) bits.push(`gives check and also hits your ${names}`);
      else if (c.inCheck()) bits.push('gives check');
      else if (fresh) bits.push(`attacks your ${names}`);
      parts.push(bits.length ? `${mv.san} ${bits.join(' and ')}.` : i === 0 ? `He plays ${mv.san}.` : `Then ${mv.san}.`);
      open = mv.captured ? to : '';
      // the key blow: a check that also hits something, a double attack, or a piece taken. The rest is collecting.
      // His first move taking back no more than my move took (Bxc3 dxc3 after my capture of a knight) only completes a fair trade: not the blow.
      const fairRetake = i === 0 && credit && mv.captured && VAL[mv.captured] <= (VAL[credit] || 0);
      // Nor a capture I take back at once, on that square, with his piece worth what he took (e5eded9b 31.Qc5+ Qxc5 32.Bxc5 Rxe4): a trade.
      // The story goes on to the piece that really falls, so it names what was taken and how the line ends.
      const traded = mv.captured && VAL[mv.captured] >= 3 && retakes(c, pv[i + 1], to, VAL[mv.captured]);
      if ((c.inCheck() && hit.length) || hit.length >= 2 || (mv.captured && VAL[mv.captured] >= 3 && !fairRetake && !traded)) break;
    } else {
      parts.push(inCheck ? `You must answer the check: ${mv.san}.` : mv.captured && to === lastTo ? `You take it: ${mv.san}.` : wasHit && !mv.captured ? `You have to move it: ${mv.san}.` : `You play ${mv.san}.`);
    }
  }
  if (!parts.length) return out;
  // one short sentence per step (not one long sentence): each step is a fixed shape, so each can be translated once
  out.lines.push('Here is what happens:', ...parts);
  out.storyLen = 1 + parts.length;
  // A piece his last told move took, that the line leaves standing although I can take it back (it castles instead): counted with that done,
  // or the story said "he wins a bishop and a pawn" of a pawn.
  // (not where the line takes something else first: a recapture that only waits is counted by the line itself)
  const next = pv[out.end + 1] || '', waits = next && !c.get(next.slice(2, 4));
  const mineBack = open && (!next || waits) ? c.moves({ verbose: true }).filter(m => m.to === open).sort((a, b) => VAL[a.piece] - VAL[b.piece])[0] : null;
  const seen = mineBack ? [...pv.slice(0, out.end + 1), mineBack.from + mineBack.to + (mineBack.promotion || '')] : null, back = seen && tradeOf(fen, seen, me, seen.length, credit);
  const counted = back && lower(out.loss, back.net) ? back : null;
  if (counted) out.loss = Math.max(0, counted.net);
  // the closing words name the trade ("you get only a pawn for your bishop"), never a bare net count; part of the story: dropped with it
  if (out.loss >= 1) {
    const t = counted || surer(tradeOf(fen, pv, me, maxPlies, credit), held);
    const named = t.promo || inLine(t, fen, counted ? seen : pv, me, credit);
    out.words = named && wonWords(t) || 'material'; // (the closing sentence's amount alone, for whoever says the point without the story)
    out.lines.push(named && endWords(t, !!credit) || 'In the end he wins material.'); out.storyLen++;
  }
  return out;
}

// The centipawns of a winning chance (the inverse of core.js winW, within +-1000). visibleLoss, cpFor and cpDropOf live in core.js (classifyGame
// uses them too) and are exported from here as before.
export { visibleLoss, cpDropOf };
const cpOfWin = w => { const x = Math.max(-0.95, Math.min(0.95, (w - 50) / 50)); return Math.max(-1000, Math.min(1000, Math.log((1 + x) / (1 - x)) / 0.00368208)); };
// When the line gives some of a visible loss back (visibleLoss: final under loss): what he gives back, and where the whole line ends
// (95d2ff79 23...Reb8 Bxb8 b5 Bd6 Bf7 Rxf7 Kxf7: "Later he gives back the exchange (a rook for a bishop). At the end of the line he has won a
// piece."). Every branch that tells a visible loss adds them, so the end result is never left at the first capture's amount. [] otherwise.
export function giveBackLines(v) {
  if (!v || !(v.final < v.loss) || !v.back) return [];
  const back = wonWords(v.back); if (!back) return [];
  const w = wonWords(v.full);
  return [`Later he gives back ${back}.`, w ? `At the end of the line he has won ${w}.` : v.full.net <= -1 ? 'At the end of the line you are ahead in material.' : 'At the end of the line the material is even.'];
}
// The story of the refutation (narrate), told to the end of the visible capture sequence when that is where the loss is
// (visibleLoss: a line that gives the material back later), else over 16 plies. `vis` set when the sequence told it.
export function tellLoss(fen, pv, me, credit, cpDrop) {
  const N = narrate(fen, pv, me, 16, credit), v = visibleLoss(fen, pv, me, credit, cpDrop, N.loss);
  return v && !wonBack(fen, pv, me, credit) ? { ...narrate(fen, pv, me, v.plies, credit), vis: v } : N;
}
// The line ends with my capture that nothing can take back, and by then I am not down: it was won back (1.e4 c6 2.d4 c5 3.dxc5 Qa5+ ... Bxc5),
// so nothing is told as lost. (visibleLoss leaves a capture on the last move out, as one inside an exchange.)
function wonBack(fen, pv, me, credit) {
  const c = new Chess(fen); let m = null;
  for (const u of pv.slice(0, 16)) { try { m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { return false; } }
  return !!m && m.color === me && !!m.captured && !c.moves({ verbose: true }).some(x => x.to === m.to) && pvLoss(fen, pv, me, 16, VAL[credit] || 0).loss < 1;
}

// The lines of an explanation without the ones that name the better move (so a hint doesn't give it away).
// The story of the refutation is kept whole or dropped whole. Pass every move that must stay hidden.
export function lessBest(x, ...sans) {
  sans = sans.filter(Boolean);
  const names = l => sans.some(s => l.includes(s));
  if (x.hidden) return x.hidden.filter(l => !names(l)); // (the retry box's words, which never name the better move)
  const story = x.storyAt != null ? x.lines.slice(x.storyAt, x.storyAt + x.storyLen) : [];
  const dropStory = story.some(names);
  return x.lines.filter((l, i) => !names(l) && !(dropStory && i >= x.storyAt && i < x.storyAt + x.storyLen));
}

// The steps of the refutation's story after his first answer: read alone, one names a piece or a square of a position nobody sees. Whoever
// picks one sentence out of explain()'s lines leaves these out.
export const laterSteps = x => new Set(x && x.storyAt != null ? x.lines.slice(x.storyAt + 2, x.storyAt + x.storyLen).filter(l => !/^In the end /.test(l)) : []);
const pushStory = (out, N) => { out.storyAt = out.lines.length; out.storyLen = N.storyLen; out.lines.push(...N.lines); };
const mmss = s => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// Mate goes before every other description. -> { allows } (the move lets him mate: said only when it was not already forced before it),
// { misses, n } (a forced mate was there and the move lets it go), or null. `best`, `reply`: the first lines of the position before and after.
// A mate of 4 moves or more is no use to him when the move is fine (`bad`: false) or simply leaves a piece to be taken: then that is told instead.
export function mateWords({ fenBefore, fenAfter, uci, me, best, reply, bad = true }) {
  const c = new Chess(fenAfter); if (c.isCheckmate()) return null; // (a stalemate can still be a mate missed)
  const mates = (l, col) => !!l && l.t === 'm' && l.v !== 0 && (l.v > 0) === (col === 'w'), him = me === 'w' ? 'b' : 'w';
  const san = uciToSan(fenBefore, uci), now = c.isGameOver() ? null : c.moves().find(m => m.endsWith('#')); // (a mate in one is read off the board)
  if (now) {
    const t = tacticOf(fenAfter, reply && reply.pv && uciToSan(fenAfter, reply.pv[0]) === now ? reply.pv[0] : uciOf(c, now), me);
    return { allows: t.type === 'back-rank mate' ? `${san} allows a back-rank mate: ${now}.` : `${san} allows checkmate: ${now}.` };
  }
  const far = n => n >= 4 && (!bad || (!!reply && !!reply.pv && !!reply.pv[0] && captureNet(fenAfter, reply.pv[0]) >= 2));
  if (mates(reply, him) && !mates(best, him) && reply.pv && reply.pv[0] && !far(Math.abs(reply.v))) return { allows: `${san} allows mate in ${Math.abs(reply.v)}: ${uciToSan(fenAfter, reply.pv[0])} starts it.` };
  if (mates(best, me) && !mates(reply, me) && best.pv && best.pv[0] && best.pv[0] !== uci && !far(Math.abs(best.v))) {
    const n = Math.abs(best.v);
    return { misses: n === 1 ? `${san} misses checkmate: ${uciToSan(fenBefore, best.pv[0])}.` : `${san} misses a forced mate in ${n}.`, n };
  }
  return null;
}
function uciOf(c, san) { const m = c.move(san); c.undo(); return m.from + m.to + (m.promotion || ''); }

export const BEYOND = 'This one is beyond what you can be expected to see, so it is not counted against you.'; // (a play-out does not count such a move: js/spar.js verdict)
// What his reply line wins from `me` after my move (the move itself took `credit`): the one count behind the full explanation and the short
// takeaway (js/keyrev.js punishOf), so that they never name two amounts. -> { vis, trade, loss (pawns), words ('' when nothing) }
export function replyCount(fenAfter, reply, me, credit, cpDrop) {
  const loss6 = reply.length ? pvLoss(fenAfter, reply, me, 6, VAL[credit] || 0).loss : 0;
  const vis = wonBack(fenAfter, reply, me, credit) ? null : visibleLoss(fenAfter, reply, me, credit, cpDrop, loss6); // a loss he sees after the captures, given back later in the line
  let loss = vis ? vis.loss : loss6;
  let trade = vis ? vis.trade : reply.length ? tradeOf(fenAfter, reply, me, 6, credit) : null;
  if (loss >= 1 && trade) { // never more than what is still lost once the captures are over
    const held = vis ? settledTrade(fenAfter, reply, me, vis.plies, credit) : heldTrade(fenAfter, reply, me, 6, credit);
    if (lower(loss, held.net)) { trade = held; loss = Math.max(0, held.net); }
  }
  return { vis, trade, loss, words: loss >= 1 ? lineWords(trade, fenAfter, reply, me, credit) || 'material' : '' };
}
// What a bad move allows, in one sentence the stored line proves: "Qf3 allows Nxe6, and he wins a knight.", or, where his first answer only
// starts it, "After Qf3, his line starting with Rd2 wins him a pawn." The amount is the one the story under More ends on. '' unless the material
// falls within eight half-moves of the line and is still gone two and four half-moves further on, the evaluation agrees that much is lost, and
// the best line neither loses it as well nor is answered the same way.
export function allowsLine(fenBefore, uci, best, reply, me) {
  if (!best || !best.pv || !best.pv[0] || !reply || !reply.pv || !reply.pv.length || best.pv[0] === uci || best.pv[1] === reply.pv[0] || best.t === 'm' || reply.t === 'm') return '';
  const c = new Chess(fenBefore);
  let mine; try { mine = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); } catch (e) { return ''; }
  const fenAfter = c.fen(), d = new Chess(fenAfter), u = reply.pv[0];
  let y; try { y = d.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { return ''; }
  const credit = takenOf(fenBefore, uci), cpDrop = cpDropOf(best, reply, me), N = tellLoss(fenAfter, reply.pv, me, credit, cpDrop);
  const at = N.vis ? 0 : N.at1 ?? N.at;
  // (and where it falls by the material and three pawns more, the material is not what is wrong)
  if (N.loss < 1 || !N.words || /^material/.test(N.words) || at < 0 || at > 7 || cpDrop < Math.max(60, 50 * Math.min(N.loss, 4)) || cpDrop > 100 * (N.loss + 3)) return '';
  const plies = Math.max(7, at + 3), net = (pv, n) => settledTrade(fenBefore, pv, me, n).net;
  if ([plies, plies + 2, plies + 4].some(n => net([uci, ...reply.pv], n) - net(best.pv, n) < 1)) return '';
  const atOnce = at <= 2 && (!!y.captured || d.inCheck() || !!threatFact(fenAfter, u, me));
  return atOnce ? `${mine.san} allows ${y.san}, and he wins ${N.words}.` : `After ${mine.san}, his line starting with ${y.san} wins him ${N.words}.`;
}
// Does a sentence of the coach say what is wrong (what is taken, hit, trapped, lost), not only that the move is worse or which one was better?
const CAUSE = /^Take the .*, not with |\btakes (your|his)\b|\btaking your\b|\bwins\b|\bloses\b|did not stop it|didn't deal|\bmate\b|checkmate|can be taken|captures it|\btraps|\bpin|\bfork|skewer|double attack|discovered|cannot take back|\battack(s|ing) (your|his)\b|guarding|standing in the way|under attack|\bloose\b|\ballows\b|\bqueen(s|ing)\b|new queen/;
// ("Better was X: it attacks his pawn" tells what the other move does: only a win, a mate or a trap there says what was wrong)
export const namesCause = l => { const s = [].concat(l).join(' '); return (/^Better was /.test(s) ? /\bwins\b|\btakes his\b|mate|\btraps|\bpins/ : CAUSE).test(s); };
// A mate in one or two that the move lets him give: said whatever else there is to say about the move. '' otherwise.
export function allowedMate(fenBefore, uci, best, reply, me) {
  const c = new Chess(fenBefore);
  try { c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); } catch (e) { return ''; }
  const one = !c.isGameOver() && c.moves().some(m => m.endsWith('#'));
  const two = !!reply && reply.t === 'm' && Math.abs(reply.v) === 2 && (reply.v > 0) === (me !== 'w');
  const m = (one || two) && mateWords({ fenBefore, fenAfter: c.fen(), uci, me, best, reply });
  return (m && m.allows) || '';
}
// What a Miss missed, as the words for what the best line wins ("a bishop for a pawn"), or ''. Only where the better move takes or gives check,
// the move made takes nothing and the gain is there after the third half-move (a later gain rests on replies the stored line guessed badly). Then
// proved: missedText's proof, or the count of the best line once its captures are over (after 6 and after 8 half-moves, the smaller), more than
// the played line gets, with the evaluation agreeing.
export function missedGain(fen, uci, best, reply, me, prev = '') {
  if (!best || !best.pv || !best.pv.length || !reply || !reply.pv || !reply.pv.length || best.pv[0] === uci || best.t === 'm' || reply.t === 'm') return '';
  const c = new Chess(fen), b = new Chess(fen), u = best.pv[0];
  let mine, top;
  try { mine = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); top = b.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { return ''; }
  // (and the better move must leave me clearly ahead: below that a deeper search often finds no gain at all)
  if (mine.captured || !(top.captured || b.inCheck()) || cpFor(best, me) < 160) return '';
  const him = me === 'w' ? 'b' : 'w', count = (pv, n) => settledTrade(fen, pv, him, n, prev); // (what he is down is what I get)
  const early = tradeOf(fen, best.pv, him, 3, prev).net; // (what I am up on the board after my move, his answer and my next)
  const sure = / misses a move that wins (.+)\.$/.exec(missedText(fen, uci, mine.san, me, reply, best, prev));
  if (sure) return early >= lineGain(fen, best.pv, me, true, prev).net ? sure[1] : '';
  const t = [count(best.pv, 6), count(best.pv, 8)].sort((a, b) => a.net - b.net)[0];
  // (and the evaluation must have dropped by all of it: a pawn for each pawn, three at most)
  if (t.net < 1 || early < t.net || t.promo || t.net - count([uci, ...reply.pv], 6).net < 1 || cpFor(best, me) - cpFor(reply, me) < 100 * Math.min(t.net, 3)) return '';
  const words = lineWords(t, fen, best.pv, him, prev);
  return !words || /^material/.test(words) ? '' : words;
}
// The story ("Here is what happens: ...") on the face of the coach, in two sentences: his first move and how it ends. Both can be read on the
// board shown (a later blow names squares of a position nobody sees yet). The whole story stays under "More".
function storyFace(story) {
  const steps = story.slice(1), end = /^In the end /.test(steps[steps.length - 1]) ? steps.pop() : '';
  return [steps[0], end].filter(Boolean);
}
// The face of the coach: [the sentence, the line under it], and for a Miss a third, what the move allows, which goes under "More". `one`: the
// sentence chosen from the coach's lines, `told`: "Best was X." where it may be said, `allows`: allowsLine's, `mate`: allowedMate's, `gain`:
// missedGain's. A mate comes before everything. On a Miss the missed gain comes first. Else, where `one` names no cause, what the move allows
// takes its place. `secret`: a retry is open, so the better move is not named.
export function coachFace({ one, told = '', best = '', san = '', allows = '', secret = false, mate = '', miss = false, gain = '' }) {
  const short = Array.isArray(one) ? storyFace(one) : one, under = t => (t && t !== short ? t : '');
  if (mate) return [mate, told && told !== mate ? told : ''];
  if (miss) {
    const head = gain ? (secret ? `${san} misses a move that wins ${gain}.` : `Better was ${best}: it wins ${gain}.`) : short;
    return [head, gain ? '' : under(told), ...(allows ? [allows] : [])];
  }
  if (!allows || namesCause(short)) return [short, under(told)];
  return [allows, told || (!secret && best && [].concat(one).join(' ').includes(`Better was ${best}`) ? short : '')];
}
// `ownOnly`: the review without the coach's reason, for a caller that only asks whether the move counts (js/spar.js, once a move)
export function explain(g, e, ownOnly = false) {
  const x = explainWhy(g, e, ownOnly), after = g.ev[e.ply + 1], reply = after && after.l.length && after.l[0].pv[0];
  const there = !ownOnly && reply ? afterBestToo(fensOf(g)[e.ply], g.ev[e.ply].l[0].pv, reply, g.color) : null;
  if (!there) return x;
  // (he has that attack after the best move too: it is not why this move is bad)
  const drop = l => { const m = /^He answers \S+, attacking your (\w+) on /.exec(l); return !!m && (!!there.mate || PIECE_NAME[there.piece] === m[1]); }, cut = x.storyAt != null ? x.lines.slice(0, x.storyAt).filter(drop).length : 0;
  if (!x.lines.some(l => !drop(l) && namesCause(l))) return x; // (and it stays where nothing else says what is wrong)
  return { ...x, lines: x.lines.filter(l => !drop(l)), ...(x.storyAt != null ? { storyAt: x.storyAt - cut } : {}) };
}
function explainWhy(g, e, ownOnly) {
  const own = explainOwn(g, e);
  if (ownOnly || own.mate || own.swap) return own; // (mateWords is the coach's too; a swap counted out is the reason, at more length)
  const before = g.ev[e.ply], after = g.ev[e.ply + 1];
  const why = reviewReason({ fenBefore: fensOf(g)[e.ply], uci: e.uci || g.uci[e.ply], me: g.color, mine: before.l[0], reply: after && after.l[0] });
  return why && (why.cause || !saysWhy(own)) ? coachFirst(own, why, own.bestSan) : own;
}
// The review's lines that only say how much worse the position got: the coach's reason takes their place.
const VERDICT = /^(After \S+ you are |You were |With \S+ you are |His best answer is \S+\.$|Both moves |I found no single )/;
// Beside those: where the better move goes, a lesson for next time, and that the move is not counted. None says why this move was bad.
const ASIDE = /^(This one is beyond |Better was |\S+ kept the |\S+ held on best)/;
// Does the review give a reason itself? Any other line, or a story of his line that ends in a count.
function saysWhy(x) {
  const story = x.storyAt != null ? x.lines.slice(x.storyAt, x.storyAt + x.storyLen) : [];
  return /^In the end /.test(story[story.length - 1] || '') || x.lines.some((l, i) => !(i >= x.storyAt && i < x.storyAt + x.storyLen) && !VERDICT.test(l) && !ASIDE.test(l));
}
// The coach's reason and price, in its words, and nothing told twice: the review's own reasons, story and counts drop (two of them gave two
// prices for one move), and so does the lesson. Left: that the move is not counted, and where the better move goes if the coach never names it.
function coachFirst(own, why, best) {
  const said = why.lines.join(' '), named = said.includes(best);
  // (what it cost in material stays where the coach's reason names none, and so does what the move let slip)
  const priced = /\bwins (him )?(a|an|two|three|four|the) |\btakes it\b|\btaking your /.test(said) || own.lines.some(l => /^Later he gives back /.test(l));
  const more = own.lines.filter(l => l === BEYOND || (!priced && /^In the end (he wins|you get only) /.test(l)) || /^His last move, \S+, was a mistake\.$/.test(l)
    || (!named && (/^Better was |^His last move, .* punishes it\.$/.test(l) || (!/ instead of /.test(said) && /^\S+ (kept the |held on best|was the best answer)/.test(l)))));
  const { storyAt, storyLen, ...rest } = own, out = { ...rest, lines: [...why.lines, ...more] };
  if (why.hidden) out.hidden = why.hidden;
  return out;
}
function explainOwn(g, e) {
  const fens = fensOf(g), me = g.color;
  const before = g.ev[e.ply], after = g.ev[e.ply + 1];
  const fenBefore = fens[e.ply], fenAfter = fens[e.ply + 1];
  const bestSan = uciToSan(fenBefore, e.best);
  const out = { headline: '', lines: [], bestSan, punish: [], better: [], clock: '' };
  out.headline = `You played ${e.san}. Better was ${bestSan}.`;
  const prev = e.ply > 0 ? takenOf(fens[e.ply - 1], g.uci[e.ply - 1]) : ''; // what he took just before: taking it back is not winning it
  const reply = after && after.l.length ? after.l[0].pv : [];
  out.punish = pvToSan(fenAfter, reply, 6);
  out.better = pvToSan(fenBefore, before.l[0].pv, 6);
  const replySan = out.punish[0];
  const credit = takenOf(fenBefore, e.uci || g.uci[e.ply]); // the piece my move took: his retake of it is a trade, not a loss
  // the drop in the evaluation his move caused (centipawns for him), which confirms a loss he can see at once (visibleLoss)
  const cpDrop = cpDropOf(before.l[0], after && after.l[0], me);
  const { vis, trade, loss, words: lossWords } = replyCount(fenAfter, reply, me, credit, cpDrop);
  const clean = !lossWords || lossWords === amountWords(loss); // a clean win, told by its value words ("a piece")
  const worse = () => worseWords(before.l[0], after && after.l[0], me, fenBefore, fenAfter);
  // after a story told to the end of the capture sequence: what he gives back later, and where the engine's whole line leaves him
  let gbDone = false;
  const laterLine = v => { gbDone = true; return [...giveBackLines(v), `After ${e.san}, the line ${out.punish.slice(0, 6).join(' ')} leaves you ${worse()}.`]; };

  const mate = mateWords({ fenBefore, fenAfter, uci: e.uci || g.uci[e.ply], me, best: before.l[0], reply: after && after.l[0] });
  if (mate) { // nothing else is worth a word beside a mate
    out.lines.push(mate.allows || mate.misses);
    out.mate = true;
    if (e.spent != null && e.clk != null) out.clock = `You spent ${Math.round(e.spent)} s on ${e.san}, with ${mmss(e.clk)} left on your clock.`;
    return out;
  }

  // Finishing a won game: his last move was a mistake and left a piece loose: that is the first line, whatever the kind of the event
  let looseLine = false;
  if (e.oppJustBlundered && e.ply > 0 && g.uci[e.ply - 1]) {
    const lo = looseOf(fenBefore, g.uci[e.ply - 1], e.best);
    // only when the capture is the best move or an accepted one: else the line would point away from the answer
    const acc = [e.best, ...goodMoves(before, me)].filter(Boolean);
    // (where I did take there, with another man, "left loose" would say I did not see it)
    const took = !!lo && (e.uci || g.uci[e.ply]).slice(2, 4) === lo.uci.slice(2, 4);
    if (lo && acc.some(a => sameMove(a, lo.uci))) { out.lines.push(took ? `Take the ${PIECE_NAME[lo.piece]} on ${lo.square} with ${lo.san}, not with ${e.san}.` : (looseFree(lo) ? CT.looseLine : CT.looseLineHalf)(lo.piece, lo.square, lo.san, lo.net)); out.punD = true; looseLine = true; }
  }
  // Count the swap (docs/specs/2026-12-16-safe-captures.md): his own capture and the retake. A miscount or an even trade says the swap, never "hung a piece".
  let kind = e.kind, swapS = null;
  if (kind === 'miscount' || kind === 'trade' || (kind === 'tactic' && /x/.test(e.san))) { try { swapS = swapOf(fenBefore, e.uci || g.uci[e.ply]); } catch (err) { swapS = null; } }
  if (kind === 'miscount' || kind === 'trade') {
    if (swapS && (kind === 'miscount' ? swapS.net < 0 : swapS.net === 0)) { // the count says what the headline says (else it is told like any tactic)
      const w = (l, i) => (l && l.length ? Math.round(winFor(l[0], me)) : null), R = swapReview(swapS, e, me, { fen: fenBefore, wb: w(before.l), wa: w(after && after.l) });
      out.headline = R.head; out.lines.push(...R.lines, ...swapExplain(swapS, me, { fen: fenBefore }), ST.finds); out.swap = true;
      return finishOut();
    }
    kind = 'tactic'; // a capture with check cannot be counted as a swap: tell it like any other tactic
  }
  // his reply leaves a piece of mine no way out, and the line agrees that it costs: that is the first line, whatever the kind
  const trap = lossWords && !looseLine ? trapsMine(fenAfter, reply[0], credit) : null;
  if (trap) {
    out.lines.push(trap.pinned ? `After ${e.san}, ${replySan} pins your ${PIECE_NAME[trap.piece]} on ${trap.square} to your king.` : `After ${e.san}, ${replySan} traps your ${PIECE_NAME[trap.piece]} on ${trap.square}.`);
    out.lines.push(`The line wins him ${lossWords}.`);
  } else if (kind === 'hung' || kind === 'ignored') {
    const t = tacticOf(fenAfter, reply[0], me);
    const name = t.captured ? PIECE_NAME[t.captured] : 'piece';
    const tr = t.captured && lossWords ? tradeThenLoss(fenAfter, reply, me) : null;
    if (tr) { // his capture is only a trade (you take back): what falls is the next piece, so name that one (a defended queen is not "hung")
      out.lines.push(`After ${e.san}, he can take your ${tr.name} on ${tr.sq}, but you take back: ${tr.trade}.`);
      out.lines.push(`Then ${tr.next} takes your ${tr.name2} on ${tr.sq2}, and the line wins him ${lossWords}.`);
      return finishOut();
    }
    if (e.kind === 'ignored' && e.ply > 0) {
      out.lines.push(`Your ${name} on ${t.square} was already under attack, and ${e.san} didn't deal with it.`);
    } else {
      out.lines.push(`After ${e.san}, your ${name} on ${t.square} can be taken.`);
    }
    const got = { p: 1, n: 3, b: 3, r: 5, q: 9 }[t.captured] || 0;
    if (lossWords && got - loss >= 2) out.lines.push(clean ? `He captures it with ${replySan}. You win some of it back, but at the end of the line you are ${lossWords} down.` : `He captures it with ${replySan}. You win some of it back, but the line wins him ${lossWords}.`);
    else out.lines.push(`He captures it with ${replySan}${lossWords ? `, and the line wins him ${lossWords}` : ''}.`);
  } else if (kind === 'tactic') {
    const t = tacticOf(fenAfter, reply[0], me);
    if ((t.type === 'knight fork' || t.type === 'pawn fork' || t.type === 'double attack') && winsSurely(fenAfter, reply[0], 1)) { // (a fork that wins nothing on the board is not named one)
      const names = t.targets.map(x => `${PIECE_NAME[x.p.type]} on ${x.sq}`).join(' and ');
      out.lines.push(`After ${e.san}, ${replySan} is a ${t.type === 'double attack' ? 'double attack' : t.type}: it hits your ${names}.`);
      if (lossWords) out.lines.push(`The line wins him ${lossWords}.`);
    } else if (t.type === 'discovered attack' && lossWords) {
      out.lines.push(`After ${e.san}, ${replySan} is a discovered check, and he wins ${lossWords} with the follow-up.`);
    } else if (t.type === 'check that wins material') {
      out.lines.push(`After ${e.san}, ${replySan} comes with check, and the follow-up ${lossWords ? `wins him ${lossWords}` : `leaves you ${worse()}`}.`);
    } else {
      const N = tellLoss(fenAfter, reply, me, credit, cpDrop);
      if (N.loss >= 1) { pushStory(out, N); if (N.vis) out.lines.push(...laterLine(N.vis)); }
      else {
        const ans = answerLine(fenAfter, reply[0], me, reply, credit);
        if (ans && !ans.startsWith('His best answer')) out.lines.push(ans);
        out.lines.push(`After ${e.san}, the line ${out.punish.slice(0, 4).join(' ')} leaves you ${worse()}.`);
      }
    }
  } else if (e.kind === 'missed') {
    const gain = pvGain(fenBefore, before.l[0].pv, me).gain;
    const him = me === 'w' ? 'b' : 'w', got = gain >= 1 ? surer(tradeOf(fenBefore, before.l[0].pv, him, 8, prev), heldTrade(fenBefore, before.l[0].pv, him, 6, prev)) : null;
    const gainWords = got && got.net >= 1 ? lineWords(got, fenBefore, before.l[0].pv, him, prev) : '';
    // still worse after the best move: it does not "punish" anything, it limits the damage (absolute bands, never a contradiction)
    const kept = stands(before.l[0], me, fenBefore), lost = stands(after && after.l[0], me, fenAfter);
    const what = e.oppJustBlundered && e.ply > 0 ? 'answer' : 'move';
    const limits = !gainWords && isDown(kept) ? (kept === lost ? `${bestSan} was the best ${what}, but you stay ${kept}.` : `${bestSan} was the best ${what}: it leaves you ${kept} instead of ${lost}.`) : '';
    if (e.oppJustBlundered && e.ply > 0) { if (!looseLine) out.lines.push(limits ? `His last move, ${g.san[e.ply - 1]}, was a mistake.` : `His last move, ${g.san[e.ply - 1]}, was a mistake, and ${bestSan} punishes it.`); if (limits && !looseLine) out.lines.push(limits); }
    else out.lines.push(limits || betterWas(bestSan, betterFact(fenBefore, e.best, e.uci || g.uci[e.ply], reply)) || `${bestSan} was there for you.`);
    out.lines.push(gainWords ? `The line ${pvToSan(fenBefore, before.l[0].pv, 8).join(' ')} wins ${gainWords}.` : `After the line ${out.better.slice(0, 4).join(' ')} you are ${stands(before.l[0], me, fenBefore)}.`);
  } else if (e.kind === 'slip' || e.kind === 'endgame') {
    const w0 = stands(before.l[0], me, fenBefore), w1 = stands(after && after.l[0], me, fenAfter);
    // the same band both times: the size in pawns says how much less ("you still are, but by much less" was said while losing, too)
    const where = w0 === w1 ? `After ${e.san}, the line ${out.punish.slice(0, 4).join(' ')} leaves you ${worse()}.` : `${e.kind === 'endgame' ? 'In this endgame you were' : 'You were'} ${w0}. After ${e.san} you are ${w1}.`;
    const N = tellLoss(fenAfter, reply, me, credit, cpDrop); // (the line below already says where the move leaves him: only what he gives back)
    // something the board shows goes first: what his answer does, else what the better move does
    let shown = '';
    if (N.loss < 1) { const a = answerLine(fenAfter, reply[0], me, reply, credit); shown = (tellsWhy(a) && a) || betterWas(bestSan, betterFact(fenBefore, e.best, e.uci || g.uci[e.ply], reply)); if (shown) out.lines.push(shown); }
    out.lines.push(where);
    if (N.loss >= 1) { pushStory(out, N); if (N.vis) { gbDone = true; out.lines.push(...giveBackLines(N.vis)); } }
    else {
      const ans = answerLine(fenAfter, reply[0], me, reply, credit); if (ans && ans !== shown) out.lines.push(ans);
      for (const l of endgameWhy(fenBefore, fenAfter, reply, before.l[0].pv, me, e.kind === 'endgame')) out.lines.push(l);
    }
    const v = before.l[0].t === 'm' ? ((before.l[0].v > 0) === (me === 'w') ? 999 : -999) : (me === 'w' ? before.l[0].v : -before.l[0].v);
    out.lines.push(`${bestSan} ${v >= 100 ? 'kept the advantage' : v > -100 ? 'kept the balance' : 'held on best'}: ${out.better.slice(0, 6).join(' ')}.`);
  } else {
    // a loss he can see at once (the end of the capture sequence) is told and counted, even when the line gives it back later; "beyond what
    // you can see" is only for a loss that really comes later in the line
    const N = tellLoss(fenAfter, reply, me, credit, cpDrop);
    // (a story whose first loss he sees at once, confirmed by the evaluation, is not "beyond" either, even when the line wins more later)
    if (N.loss >= 1) { pushStory(out, N); if (N.vis) out.lines.push(...laterLine(N.vis)); else if (N.at > 2 && !visibleLoss(fenAfter, reply, me, credit, cpDrop, 0, { more: true, floor: 1 })) out.lines.push(BEYOND); return finishOut(); }
    const ans = answerLine(fenAfter, reply[0], me, reply, credit), mine = e.uci || g.uci[e.ply], fact = tellsWhy(ans) ? '' : betterFact(fenBefore, e.best, mine, reply);
    if (fact) out.lines.push(betterWas(bestSan, fact));
    if (tellsWhy(ans)) out.lines.push(ans); // (a bare "His best answer is X." says nothing)
    const pl = loss < 1 ? { loss: 0, at: -1 } : vis ? { loss: vis.loss, at: 0 } : reply.length ? pvLoss(fenAfter, reply, me, 6, VAL[credit] || 0) : { loss: 0, at: -1 };
    const atOnce = pl.loss >= 1 && pl.at >= 0 && pl.at <= 2;
    if (atOnce) out.lines.push(`He answers ${replySan}, and the line ${out.punish.slice(0, 6).join(' ')} ${lossWords ? `wins him ${lossWords}` : `leaves you ${worse()}`}.`);
    else {
      // a row of moves only when something shows at its end; else what the best move would have done, if proved, or the evaluation
      const seen = shownLater(fenAfter, reply, me, credit);
      if (seen) out.lines.push(`The problem only shows a few moves later: ${pvToSan(fenAfter, seen, seen.length).join(' ')}.`);
      else {
        const top = before.l && before.l[0], line = after && after.l && after.l[0];
        const missed = fact || !line ? '' : missedText(fenBefore, mine, e.san, me, line, top, prev) || bestWins(fenBefore, mine, e.san, me, line, top, prev) || missedFact(fenBefore, mine, e.best, e.san);
        const said = missed || costLine(e.san, bestSan, top, line, me, worse());
        if (said) out.lines.push(said);
      }
      out.lines.push(BEYOND);
    }
  }
  return finishOut();
  function finishOut() {
    // a visible loss told in words of its own (lossWords) that the line partly gives back: the end result too
    if (vis && !gbDone && lossWords && out.lines.some(l => l.includes(lossWords))) out.lines.push(...giveBackLines(vis));
    // a tactic that is a capture with a long swap (3 or more captures) the stored lines confirm: add the swap
    if (e.kind === 'tactic' && swapS && swapS.seq.length >= 3 && swapS.stopAt >= 2 && swapS.net < 0 && verify(g, e.ply, swapS) === 'ok') {
      const R = swapReview(swapS, { kind: 'miscount', san: e.san }, me, { fen: fenBefore });
      out.lines.push(...R.lines.slice(0, 4), ST.finds); out.swap = true;
    }
    const pin = pinLeft(fenBefore, e.uci || g.uci[e.ply], fenAfter, reply[0]);
    if (pin) out.lines.push(`Your ${PIECE_NAME[pin.piece]} on ${pin.from} was pinning his ${PIECE_NAME[pin.his]} on ${pin.sq} to his king.`, `After ${e.san} the pin is gone, so he can play ${pin.reply}.`);
    if (looseLine) out.lines.push(CT.finds);
    if (e.spent != null && e.clk != null) out.clock = `You spent ${Math.round(e.spent)} s on ${e.san}, with ${mmss(e.clk)} left on your clock.`;
    return out;
  }
}

// His answer was impossible before my move: my piece pinned the piece that plays it to his king, and it left. { piece, from, his, sq, reply } or null.
export function pinLeft(fenBefore, uci, fenAfter, reply) {
  if (!reply) return null;
  try {
    const c = new Chess(fenBefore.replace(/ ([wb]) (\S+) (\S+) /, (m, t) => ` ${t === 'w' ? 'b' : 'w'} - - `)), A = uci.slice(0, 2), S = reply.slice(0, 2), T = reply.slice(2, 4);
    const mine = c.get(A), his = c.get(S); if (!mine || !his || his.type === 'k' || !'brq'.includes(mine.type) || c.inCheck()) return null;
    if (T === A) return null; // (it takes my piece where it stood: that was possible before)
    c.remove(S); c.remove(T); c.put(his, T); if (!c.inCheck()) return null; // (it could move there before too)
    c.remove(A); if (c.inCheck()) return null; // (another piece pins it, not the one that moved)
    return { piece: mine.type, from: A, his: his.type, sq: S, reply: uciToSan(fenAfter, reply) };
  } catch (err) { return null; }
}

// Why the better move works: what it does, what it threatens, whether it stops his idea, and where it leads.
// `played`: the move played instead (uci; found from fenAfterBad when not given).
export function explainBetter({ fenBefore, best, betterLine, betterEval, me, afterBadLine, punishFirst, punishSan, fenAfterBad = null, played = null }) {
  const out = [];
  const c = new Chess(fenBefore);
  let mv = null;
  try { mv = c.move({ from: best.slice(0, 2), to: best.slice(2, 4), promotion: best[4] || 'q' }); } catch (e) { return out; }
  const them = me === 'w' ? 'b' : 'w';
  const fenAfterBest = c.fen();
  // 1. what the move itself does
  if (c.isCheckmate()) { out.push(`${mv.san} is checkmate.`); return out; }
  const did = [];
  if (mv.captured) did.push(`takes his ${PIECE_NAME[mv.captured]}`);
  if (c.inCheck()) did.push('gives check');
  // pieces of his now attacked by the moved piece that can be won
  const hits = [];
  const was = new Set(attacksFrom(new Chess(fenBefore), mv.from)); // what the piece already attacked before it moved is no news ("Rc4 attacks his knight on b4" from d4)
  for (const sq of attacksFrom(c, mv.to)) {
    const p = c.get(sq);
    if (p && p.color === them && p.type !== 'k' && seeGain(fenAfterBest, sq) >= 2 && !was.has(sq) && seeGain(fenBefore, sq) < 2) hits.push(`${PIECE_NAME[p.type]} on ${sq}`);
  }
  // pins: a line piece that hits one of his pieces with his king or queen behind it
  const dirs = { b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] };
  dirs.q = [...dirs.b, ...dirs.r];
  const pins = [], pinned = new Set();
  if (dirs[mv.piece]) for (const [df, dr] of dirs[mv.piece]) {
    let f = mv.to.charCodeAt(0) - 97 + df, r = +mv.to[1] - 1 + dr, first = null;
    while (f >= 0 && f < 8 && r >= 0 && r < 8) {
      const sq = String.fromCharCode(97 + f) + (r + 1), p = c.get(sq);
      if (p) {
        if (!first) { if (p.color !== them || p.type === 'k') break; first = { sq, p }; }
        else { // pinned to the king or queen: only if the pinned piece cannot just take the pinner (it may, along the pin line)
          if (p.color === them && (p.type === 'k' || (p.type === 'q' && mv.piece !== 'q')) && !c.moves({ verbose: true }).some(m => m.from === first.sq && m.to === mv.to) && !pinnedAlready(new Chess(fenBefore), first.sq, sq, me)) { pins.push(`pins his ${PIECE_NAME[first.p.type]} on ${first.sq} to his ${PIECE_NAME[p.type]}`); pinned.add(first.sq); }
          break;
        }
      }
      f += df; r += dr;
    }
  }
  // (a piece it pins is not named a second time as attacked)
  const free = hits.filter(h => !pinned.has(h.slice(-2)));
  if (free.length) did.push(`attacks his ${free.join(' and ')}`);
  did.push(...pins);
  const other = played ? { from: played.slice(0, 2), to: played.slice(2, 4), promotion: played[4] } : moveBetween(fenBefore, fenAfterBad);
  if (did.length) out.push(`${mv.san} ${did.join(' and ')}.`);
  else { const fact = betterFact(fenBefore, best, other && other.from + other.to + (other.promotion || ''), afterBadLine && afterBadLine.pv); if (fact) out.push(fact); }
  // 2. does it stop the idea that punished the other move?
  // only a forcing reply (capture or check) counts as "his idea". Not his idea: taking back on the square your move just went to (his
  // recapture, or the capture of the piece you just moved there): any other move "stops" it, and calling it his idea teaches the wrong thing.
  // Nor when the better move gives check: any reply he has is "no longer possible" for one move, which says nothing.
  let forcing = false, hitSq = null;
  const pm = other;
  if (punishFirst && fenAfterBad) {
    const t = new Chess(fenAfterBad);
    try { const m = t.move({ from: punishFirst.slice(0, 2), to: punishFirst.slice(2, 4), promotion: punishFirst[4] || 'q' }); forcing = !!(m.captured || t.inCheck()); if (m.captured) hitSq = m.flags.includes('e') ? m.to[0] + m.from[1] : m.to; } catch (e) { forcing = false; }
  }
  const onPlayed = !!(pm && hitSq && hitSq === pm.to) || c.inCheck(); // en passant takes the pawn beside its square
  if (punishFirst && forcing) {
    const d = new Chess(fenAfterBest);
    const target = d.get(punishFirst.slice(2, 4));
    let legal = null;
    try { legal = d.move({ from: punishFirst.slice(0, 2), to: punishFirst.slice(2, 4), promotion: punishFirst[4] || 'q' }); } catch (e) { legal = null; }
    if (!legal) {
      // his idea only when he had it before your move (a threat you could have stopped); else your move made it
      let had = false;
      try { const nf = nullMoveFen(fenBefore), n = nf && new Chess(nf), m = n && n.move({ from: punishFirst.slice(0, 2), to: punishFirst.slice(2, 4), promotion: punishFirst[4] || 'q' }); had = !!(m && (m.captured || n.inCheck())); } catch (e) { had = false; }
      if (!onPlayed) out.push(had || !punishSan ? `It takes away his idea: ${punishSan || 'his strong reply'} is no longer possible.` : `Your move allowed ${punishSan}. ${mv.san} does not.`);
    }
    // "now safe" only when taking it did win something after the move made
    else if (legal.captured && target && target.color === me && seeGain(fenAfterBest, punishFirst.slice(2, 4)) < 1 && seeGain(fenAfterBad, punishFirst.slice(2, 4)) >= 1
      && seeGain(fenBefore, mv.to === legal.to ? mv.from : legal.to) >= 1) out.push(`Your ${PIECE_NAME[target.type]} on ${legal.to} is now safe: taking it no longer wins anything.`);
  }
  // 3. where it leads
  const line = pvToSan(fenBefore, betterLine, 6);
  const good = stands(betterEval, me, fenAfterBest);
  const bad = afterBadLine ? stands(afterBadLine, me, fenAfterBest) : (fenAfterBad ? stands(null, me, fenAfterBad) : '');
  const word = t => t.split(' (')[0];
  let cmp = '';
  // the same word both ways ("losing, instead of losing") said nothing (decided 2026-12-16): give the size, in pawns
  const pawns = l => l && l.t !== 'm' ? Math.abs((me === 'w' ? l.v : -l.v) / 100) : null;
  const BANDS_UP = ['winning', 'clearly better', 'a bit better'], BANDS_DOWN = ['a bit worse', 'clearly worse', 'losing'];
  const pg = pawns(betterEval), pb = pawns(afterBadLine);
  if (bad && word(good) === word(bad) && good.includes('(') && bad.includes('(')) cmp = `${word(good)} (${good.split('(')[1].replace(')', '')} instead of ${bad.split('(')[1].replace(')', '')} after your move)`;
  else if (bad && good === bad && pg != null && pb != null && (BANDS_UP.includes(good) || BANDS_DOWN.includes(good)) && pg.toFixed(1) !== pb.toFixed(1))
    cmp = `${good} either way, but ${pg.toFixed(1)} ${BANDS_UP.includes(good) ? 'up' : 'down'} instead of ${pb.toFixed(1)} after your move`;
  else if (bad && good === bad) cmp = `${good} either way`;
  else cmp = `${good}${bad ? `, instead of ${bad} after your move` : ''}`;
  out.push(`The line ${line.join(' ')} leaves you ${cmp}.`);
  return out;
}
export { answerLine as _answerLine, missedText as _missedText };

// Words for an evaluation, from White's point of view (lines are stored in White's view).
export function evalWords(line) {
  if (!line) return '';
  if (line.t === 'm') return `${line.v > 0 ? 'White' : 'Black'} mates in ${Math.abs(line.v)}`;
  const v = line.v / 100, a = Math.abs(v), side = v > 0 ? 'White' : 'Black';
  const n = `${v > 0 ? '+' : ''}${v.toFixed(1)}`;
  return a < 0.5 ? `About equal (${n})` : a < 1.5 ? `Slightly better for ${side} (${n})` : a < 3 ? `Better for ${side} (${n})` : `Winning for ${side} (${n})`;
}

// Why a move he just played is worse than the best one, from two searches: `mine` (the position before it: { b, l }) and `reply` (the first line
// of the position after it). -> { why: the reasons, pv: the line that shows them, better: why the best move is better, bestSan }
export function moveWhy({ before, after, uci, san, mine, reply, me }) {
  const best = mine.l[0].pv[0], bestSan = uciToSan(before, best), lines = reply.pv || [], isBest = best === uci;
  const mini = { startFen: before, color: me, san: [san], uci: [uci], clk: [], tc: '0', ev: [mine, { b: lines[0], l: [reply] }] };
  const ev = isBest ? null : classifyGame(mini).events[0], t = ev ? explain(mini, ev) : null;
  let why = t ? t.lines.filter(l => !/not counted/.test(l)) : [];
  if (!why.length && lines.length) why = [[`After ${san}, his best answer is ${uciToSan(after, lines[0])}, and your position gets worse:`, `${evalWords(reply)}.`]];
  const nx = narrate(after, lines, me, 16, takenOf(before, uci)), pv = lines.slice(0, nx.loss >= 1 && nx.end >= 0 ? Math.min(12, Math.max(4, nx.end + 2)) : 4);
  const better = isBest ? [] : explainBetter({ fenBefore: before, best, betterLine: mine.l[0].pv, betterEval: mine.l[0], me, afterBadLine: reply, punishFirst: pv[0], punishSan: pv[0] ? uciToSan(after, pv[0]) : '', fenAfterBad: after });
  return { why, pv, better, bestSan, later: laterSteps(t), hidden: (t && t.hidden) || null };
}

// What is wrong with a move, in a sentence, if it is clearly bad (app.js whyNotMove: the lessons, the threat lesson, model games, the best-move
// drill). `line`: the engine's best line for him after the move. The piece the move took counts (his retake of it is a trade, not a loss), and a
// trade is named ("he wins a knight for a pawn"); an even trade says so. '' when the move is fine or only slightly worse.
// `best`: the engine's best line before the move. When his answer wins nothing, the reason is often what the move missed: a mate, or material
// (missedText). `plain: false`: '' instead of "clearly weaker ...", for a caller that has more reasons to try.
// What `me` is up along a line from `fen`, once it is settled: after his answer at move 3 and at move 4 (a capture he takes back wins nothing).
// `prev`: the piece he took with the move just before `fen` ('' for none): taking it back wins nothing.
function lineGain(fen, pv, me, sure = false, prev = '') {
  const him = me === 'w' ? 'b' : 'w', n = Math.min(8, pv.length) & ~1;
  const ts = (n > 6 ? [6, n] : [n]).filter(k => k > 0).map(k => tradeOf(fen, pv, him, k, prev)); // (`mine` in tradeOf: what the side it is asked for loses, here him)
  const low = ts.sort((a, b) => a.net - b.net)[0] || { net: 0 };
  return sure && low.net >= 1 ? surer(low, heldTrade(fen, pv, him, 6, prev)) : low; // (`sure`: a count that will be said)
}
// "Bd2 misses a move that wins a rook." / "Bd2 misses a forced mate in 3." -> '' when the best line wins nothing certain, or the played one wins too
function missedText(fen, uci, san, me, line, best, prev = '') {
  if (!best || !best.pv || !best.pv.length || best.pv[0] === uci) return '';
  const mates = l => l.t === 'm' && (l.v > 0) === (me === 'w');
  if (mates(best)) return mates(line) ? '' : `${san} misses a forced mate in ${Math.abs(best.v)}.`;
  if (best.t === 'm') return '';
  const t = lineGain(fen, best.pv, me, true, prev), own = lineGain(fen, [uci, ...line.pv], me);
  const had = new Chess(fen).get(uci.slice(2, 4)); // (what the move itself takes: a best move that wins no more than that is not "missed")
  // (a capture he does not take back at once, with a best move that wins no more than it took: what "missed" would mean is not sure)
  if (t.net < 1 || (had && t.net <= VAL[had.type] && line.pv[0].slice(2, 4) !== uci.slice(2, 4)) || own.net >= 1 || cpFor(best, me) - cpFor(line, me) < 60 * Math.min(5, t.net)) return '';
  if (!winsSurely(fen, best.pv[0], t.net + (VAL[prev] || 0), best.pv)) return '';
  if (t.promo && t.his.q < 0) return `${san} misses a way to get a new queen.`;
  return `${san} misses a move that wins ${lineWords(t, fen, best.pv, me === 'w' ? 'b' : 'w', prev)}.`;
}
// Is this line of explain() a reason on its own? It must point at the board ("an active king is worth a lot" says nothing about his move) and
// say what happens: a bare move ("His best answer is h6.", "Then f6.") or a row of moves ("The problem only shows a few moves later: ...") does not.
export const tellsWhy = s => /\b[a-h][1-8]\b|O-O/.test(s) && !/^(His best answer is|I found no single|The problem only shows|Then|He plays|You play|After \S+ you are) /.test(s);
// what his line wins off me: the loss (pawns) and how it is named
function replyCost(after, line, me, taken, bestW) {
  const loss6 = pvLoss(after, line.pv, me, 6, VAL[taken] || 0).loss;
  // a loss he sees at the end of the captures counts even when the line gives it back later (visibleLoss); without the best line's
  // chances the position before is taken as level
  const vis = visibleLoss(after, line.pv, me, taken, (bestW != null ? cpOfWin(bestW) : 0) - cpFor(line, me), loss6);
  const plain6 = vis ? vis.trade : tradeOf(after, line.pv, me, 6, taken);
  const held = vis ? settledTrade(after, line.pv, me, vis.plies, taken) : heldTrade(after, line.pv, me, 6, taken);
  return { vis, plain6, held, t: surer(plain6, held), loss: Math.min(vis ? vis.loss : loss6, Math.max(0, held.net)) };
}
// `quick`: the line is a short search made on the spot (the screens of a wrong move): what it says is won must also be proved on the board
export function whyNotText({ fen, uci, me, line, bestW = null, best = null, force = false, plain = true, quick = false, prev = '' }) {
  const c = new Chess(fen); let m;
  try { m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); } catch (e) { return ''; }
  if (c.isGameOver() || !line || !line.pv || !line.pv.length) return '';
  const after = c.fen(), w = winFor(line, me), rs = uciToSan(after, line.pv[0]), taken = m.captured || '';
  const own = replyCost(after, line, me, taken, bestW), { vis, plain6, held, t } = own;
  // (a search that short often sees a win that is not there: said only when he wins it whatever I answer. When not all of it is sure,
  // the largest part of it that is: a cost that is certain is not left unsaid)
  let loss = own.loss;
  while (quick && loss >= 1 && !winsSurely(after, line.pv[0], loss + (VAL[taken] || 0), line.pv)) loss--;
  // "a rook for a knight" names what goes each way, and the proof only holds the count: named only when it is his capture for mine
  let words = (loss === own.loss && lineWords(t, after, line.pv, me, taken)) || 'material'; // (only part of it is certain: nothing is named)
  if (quick && / for |^the exchange/.test(words)) {
    const his = PIECE_NAME[(c.get(line.pv[0].slice(2, 4)) || {}).type], mine = PIECE_NAME[taken];
    if (words !== `a ${his} for a ${mine}` && words !== `the exchange (a ${his} for a ${mine})`) words = worthWords(loss);
  }
  const bad = w < 45 || (bestW != null && bestW - w >= 10);
  if (line.t === 'm' && w < 50) return `${m.san}? He has ${rs}, and it leads to mate.`;
  const trap = own.loss >= 1 && bad ? trapsMine(after, line.pv[0], taken) : null;
  if (trap) return trap.pinned ? `${m.san}? He answers ${rs}, pinning your ${PIECE_NAME[trap.piece]} on ${trap.square} to your king.` : `${m.san}? He answers ${rs}, trapping your ${PIECE_NAME[trap.piece]} on ${trap.square}.`;
  if (loss >= 1 && bad) return `${m.san}? He answers ${rs} and wins ${words}.${vis && vis.final < vis.loss ? ' He gives some of it back later.' : ''}`;
  const missed = force || (bestW != null && bestW - w >= 10) ? missedText(fen, uci, m.san, me, line, best, prev) : '';
  if (missed) return missed;
  // (even only when he takes straight back: with a check or another move in between the count often does not stay even)
  if (taken && line.pv[0].slice(2, 4) === uci.slice(2, 4) && isEven(plain6) && held.net === 0 && bad) return bestW != null && bestW - w >= 10
    ? `${m.san} is an even trade after ${rs}, but your chances fall from ${Math.round(bestW)}% to ${Math.round(w)}%.`
    : `${m.san} is an even trade after ${rs}, but it leaves you ${stands(line, me, after)}.`;
  if (!plain) return '';
  if (bestW != null && bestW - w >= 15) return `${m.san} is clearly weaker: he answers ${rs} and your position gets worse.`;
  if (force) return `${m.san} is not the best: he answers ${rs}${bestW != null && Math.round(bestW) > Math.round(w) ? `, and your chances fall from ${Math.round(bestW)}% to ${Math.round(w)}%` : ''}.`; // always one line, with the engine's reply (no "fall" that is a rise)
  return '';
}

const wordsIn = s => String(s).split(/\s+/).filter(w => /[A-Za-z\u0590-\u05ff]/.test(w)).length;
// Why the wrong move he just played is wrong, as one sentence (never naming the better move): what his reply costs (whyNotText), else the
// first of moveWhy's reasons that points at the board, else his reply and what it does to your chances (app.js whyWrong).
// `after`: the position after the move; `reply`: the first line searched there; `mine`: the search of the position before it, or null.
export function wrongWhy({ before, uci, me, san, after, reply, mine }) {
  const best = mine && mine.l && mine.l[0], say = (force, plain) => whyNotText({ fen: before, uci, me, line: reply, bestW: best ? winFor(best, me) : null, best, force, plain, quick: true });
  let one = say(false, false);
  if (!one && best && best.pv && best.pv.length && best.pv[0] !== uci) {
    const W = moveWhy({ before, after, uci, san, mine, reply, me }), had = new Chess(before).get(uci.slice(2, 4));
    // ("can be taken" is a reason only when taking it really costs: the same proof as for "he wins")
    const holds = s => !/ can be taken\.$/.test(s) || winsSurely(after, reply.pv[0], 1 + (had ? VAL[had.type] : 0));
    one = (W.hidden || W.why).find(s => typeof s === 'string' && !W.later.has(s) && tellsWhy(s) && holds(s) && wordsIn(s) <= 17 && !s.includes(W.bestSan)) || // (a reason in two halves has no Hebrew once joined)
      missedFact(before, uci, best.pv[0], san);
  }
  return one || (reply && reply.pv && reply.pv[0] && (threatLine(after, reply.pv[0], me) || shapeLine(after, reply.pv[0], me))) || say(true, true);
}
