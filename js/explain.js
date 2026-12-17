// Turns checked facts into short sentences. Every sentence states a computed fact.
import { Chess } from '../lib/chess.js';
import { PIECE_NAME, creditOf, goodMoves, fensOf, uciToSan, pvToSan, pvLoss, pvGain, tacticOf, attacksFrom, seeGain, winFor } from './core.js';
import { swapOf } from './see.js';
import { verify } from './swap.js';
import { T as ST, swapReview, swapExplain } from './swaptext.js';
import { looseOf, looseFree } from './conv.js';
import { T as CT } from './convtext.js';

// How a position stands for `me`, in words.
function stands(line, me, fen) {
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
// Plain-words reasons in an endgame: what his reply does, and what kind of move the better one was (without naming it).
const FILES = 'abcdefgh';
const centreDist = sq => Math.max(Math.abs(FILES.indexOf(sq[0]) - 3.5), Math.abs(+sq[1] - 4.5));
function kingSq(c, col) { for (const row of c.board()) for (const p of row) if (p && p.type === 'k' && p.color === col) return p.square; return null; }
function endgameWhy(fenBefore, fenAfter, reply, bestPv, me, isEnd) {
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
      else if (p && p.type === 'r' && onlyRooks && isEnd) out.push('His rook becomes active. In rook endings an active rook is often worth a pawn.');
    }
    if (bestPv && bestPv[0]) {
      const c = new Chess(fenBefore), bp = c.get(bestPv[0].slice(0, 2));
      const mv = c.move({ from: bestPv[0].slice(0, 2), to: bestPv[0].slice(2, 4), promotion: bestPv[0][4] || 'q' });
      const kind = mv.captured ? 'a capture' : c.inCheck() ? 'a check' : bp.type === 'p' ? 'a pawn move' : bp.type === 'k' ? 'a king move' : `a ${({ r: 'rook', q: 'queen', b: 'bishop', n: 'knight' })[bp.type]} move`;
      out.push(`The better move was ${kind}. Before you move, look at what each pawn push, check and capture does.`);
    }
    void him;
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
// One sentence on what his first answer does.
function answerLine(fenAfter, reply, me) {
  if (!reply) return '';
  const c = new Chess(fenAfter);
  const target = c.get(reply.slice(2, 4));
  let mv = null;
  try { mv = c.move({ from: reply.slice(0, 2), to: reply.slice(2, 4), promotion: reply[4] || 'q' }); } catch (e) { return ''; }
  if (c.isCheckmate()) return `He answers ${mv.san}, checkmate.`;
  const disc = discovered(fenAfter, c, mv, me);
  if (disc) return `He answers ${mv.san}${c.inCheck() ? ' with check' : ''}, and moving that piece uncovers an attack by his ${disc.by} on ${disc.from} against your ${disc.target} on ${disc.sq}: a discovered attack.${disc.extra}`;
  if (mv.captured && target) return `He answers ${mv.san}, taking your ${PIECE_NAME[target.type]} on ${mv.to}${c.inCheck() ? ' with check' : ''}.`;
  if (c.inCheck()) return `He answers ${mv.san} with check.`;
  const hitSq = attacksFrom(c, mv.to).find(sq => { const p = c.get(sq); return p && p.color === me && (p.type === 'q' || p.type === 'r'); });
  if (hitSq) return `He answers ${mv.san}, attacking your ${PIECE_NAME[c.get(hitSq).type]} on ${hitSq}.`;
  return `His best answer is ${mv.san}.`;
}


// Tell the refutation move by move, up to the point where he has won the material:
// "Nd4 attacks your queen on e2, you have to move it: Qe3, then Qg4, then Nf3+ gives check and also hits your bishop on d2 ..."
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
export function narrate(fen, pv, me, maxPlies = 16, credit = 0) {
  const out = { lines: [], loss: 0, at: -1, end: -1, storyLen: 0 };
  if (!pv || !pv.length) return out;
  const him = me === 'w' ? 'b' : 'w';
  const pl = pvLoss(fen, pv, me, maxPlies, credit);
  out.loss = pl.loss; out.at = pl.at;
  const end = pl.loss >= 1 && pl.at >= 0 ? Math.min(pl.at, maxPlies - 1) : Math.min(pv.length, 4) - 1;
  const c = new Chess(fen), parts = []; let lastHit = [], lastTo = '';
  for (let i = 0; i <= end && i < pv.length; i++) {
    const from = pv[i].slice(0, 2), to = pv[i].slice(2, 4);
    const inCheck = c.inCheck(), wasHit = i % 2 === 1 && lastHit.includes(from);
    let mv; try { mv = c.move({ from, to, promotion: pv[i][4] || 'q' }); } catch (e) { break; }
    out.end = i;
    if (i % 2 === 0) {
      if (c.isCheckmate()) { parts.push(`${mv.san} is checkmate.`); break; }
      const bits = [];
      if (mv.captured) bits.push(`takes your ${PIECE_NAME[mv.captured]}`);
      const hit = attacksFrom(c, to).map(sq => ({ sq, p: c.get(sq) }))
        .filter(x => x.p && x.p.color === me && x.p.type !== 'k' && x.p.type !== 'p' && (VAL[x.p.type] > VAL[mv.piece] || !c.isAttacked(x.sq, me)));
      lastHit = hit.map(x => x.sq); lastTo = to;
      const names = hit.map(x => `${PIECE_NAME[x.p.type]} on ${x.sq}`).join(' and your ');
      if (c.inCheck() && hit.length) bits.push(`gives check and also hits your ${names}`);
      else if (c.inCheck()) bits.push('gives check');
      else if (hit.length) bits.push(`attacks your ${names}`);
      parts.push(bits.length ? `${mv.san} ${bits.join(' and ')}.` : `Then ${mv.san}.`);
      // the key blow: a check that also hits something, a double attack, or a piece taken. The rest is collecting.
      if ((c.inCheck() && hit.length) || hit.length >= 2 || (mv.captured && VAL[mv.captured] >= 3)) break;
    } else {
      parts.push(inCheck ? `You must answer the check: ${mv.san}.` : mv.captured && to === lastTo ? `You take it: ${mv.san}.` : wasHit && !mv.captured ? `You have to move it: ${mv.san}.` : `You play ${mv.san}.`);
    }
  }
  if (!parts.length) return out;
  // one short sentence per step (not one long sentence): each step is a fixed shape, so each can be translated once
  out.lines.push('Here is what happens:', ...parts);
  out.storyLen = 1 + parts.length;
  const amount = n => n >= 9 ? 'a queen\'s worth of material' : n >= 5 ? 'a rook\'s worth of material' : n >= 3 ? 'a piece' : n >= 2 ? 'two pawns' : n >= 1 ? 'a pawn' : '';
  if (pl.loss >= 1) { out.lines.push(`In the end he wins ${amount(pl.loss)}.`); out.storyLen++; } // part of the story: dropped with it
  return out;
}

// The lines of an explanation without the ones that name the better move (so a hint doesn't give it away).
// The story of the refutation is kept whole or dropped whole. Pass every move that must stay hidden.
export function lessBest(x, ...sans) {
  sans = sans.filter(Boolean);
  const names = l => sans.some(s => l.includes(s));
  const story = x.storyAt != null ? x.lines.slice(x.storyAt, x.storyAt + x.storyLen) : [];
  const dropStory = story.some(names);
  return x.lines.filter((l, i) => !names(l) && !(dropStory && i >= x.storyAt && i < x.storyAt + x.storyLen));
}

const pushStory = (out, N) => { out.storyAt = out.lines.length; out.storyLen = N.storyLen; out.lines.push(...N.lines); };
const mmss = s => { s = Math.round(s); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export function explain(g, e) {
  const fens = fensOf(g), me = g.color;
  const before = g.ev[e.ply], after = g.ev[e.ply + 1];
  const fenBefore = fens[e.ply], fenAfter = fens[e.ply + 1];
  const bestSan = uciToSan(fenBefore, e.best);
  const out = { headline: '', lines: [], bestSan, punish: [], better: [], clock: '' };
  out.headline = `You played ${e.san}. Better was ${bestSan}.`;
  const reply = after && after.l.length ? after.l[0].pv : [];
  out.punish = pvToSan(fenAfter, reply, 6);
  out.better = pvToSan(fenBefore, before.l[0].pv, 6);
  const replySan = out.punish[0];
  const credit = creditOf(fenBefore, e.uci || g.uci[e.ply]);
  const loss = reply.length ? pvLoss(fenAfter, reply, me, 6, credit).loss : 0;
  const amount = n => n >= 9 ? 'a queen\'s worth of material' : n >= 5 ? 'a rook\'s worth of material' : n >= 3 ? 'a piece' : n >= 2 ? 'two pawns' : n >= 1 ? 'a pawn' : '';
  const lossWords = amount(loss);

  // Finishing a won game: his last move was a mistake and left a piece loose: that is the first line, whatever the kind of the event
  let looseLine = false;
  if (e.oppJustBlundered && e.ply > 0 && g.uci[e.ply - 1]) {
    const lo = looseOf(fenBefore, g.uci[e.ply - 1], e.best);
    // only when the capture is the best move or an accepted one: else the line would point away from the answer
    const acc = new Set([e.best, ...goodMoves(before, me)].filter(Boolean).map(u => u.slice(0, 4)));
    if (lo && acc.has(lo.uci.slice(0, 4))) { out.lines.push((looseFree(lo) ? CT.looseLine : CT.looseLineHalf)(lo.piece, lo.square, lo.san, lo.net)); out.punD = true; looseLine = true; }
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
  if (kind === 'hung' || kind === 'ignored') {
    const t = tacticOf(fenAfter, reply[0], me);
    const name = t.captured ? PIECE_NAME[t.captured] : 'piece';
    if (e.kind === 'ignored' && e.ply > 0) {
      out.lines.push(`Your ${name} on ${t.square} was already under attack, and ${e.san} didn't deal with it.`);
    } else {
      out.lines.push(`After ${e.san}, your ${name} on ${t.square} can be taken.`);
    }
    const got = { p: 1, n: 3, b: 3, r: 5, q: 9 }[t.captured] || 0;
    if (lossWords && got - loss >= 2) out.lines.push(`He captures it with ${replySan}. You win some of it back, but at the end of the line you are ${lossWords} down.`);
    else out.lines.push(`He captures it with ${replySan}${lossWords ? `, and the line wins him ${lossWords}` : ''}.`);
  } else if (kind === 'tactic') {
    const t = tacticOf(fenAfter, reply[0], me);
    if (t.type === 'mate' || t.type === 'back-rank mate' || e.tactic === 'mating attack') {
      out.lines.push(t.type === 'back-rank mate'
        ? `${e.san} allows a back-rank mate: ${replySan}.`
        : `${e.san} lets him attack your king: ${out.punish.slice(0, 4).join(' ')}.`);
    } else if (t.type === 'knight fork' || t.type === 'pawn fork' || t.type === 'double attack') {
      const names = t.targets.map(x => `${PIECE_NAME[x.p.type]} on ${x.sq}`).join(' and ');
      out.lines.push(`After ${e.san}, ${replySan} is a ${t.type === 'double attack' ? 'double attack' : t.type}: it hits your ${names}.`);
      if (lossWords) out.lines.push(`The line wins him ${lossWords}.`);
    } else if (t.type === 'discovered attack') {
      out.lines.push(`After ${e.san}, ${replySan} is a discovered check, and he wins ${lossWords || 'material'} with the follow-up.`);
    } else if (t.type === 'check that wins material') {
      out.lines.push(`After ${e.san}, ${replySan} comes with check, and the follow-up ${lossWords ? `wins him ${lossWords}` : 'leaves you worse'}.`);
    } else {
      const N = narrate(fenAfter, reply, me, 16, credit);
      if (N.loss >= 1) pushStory(out, N);
      else {
        const ans = answerLine(fenAfter, reply[0], me);
        if (ans && !ans.startsWith('His best answer')) out.lines.push(ans);
        out.lines.push(`After ${e.san}, the line ${out.punish.slice(0, 4).join(' ')} leaves you worse.`);
      }
    }
  } else if (e.kind === 'missed') {
    const gain = pvGain(fenBefore, before.l[0].pv, me).gain;
    const gainWords = amount(gain);
    if (e.oppJustBlundered && e.ply > 0) { if (!looseLine) out.lines.push(`His last move, ${g.san[e.ply - 1]}, was a mistake, and ${bestSan} punishes it.`); }
    else out.lines.push(`${bestSan} was there for you.`);
    out.lines.push(gainWords ? `The line ${pvToSan(fenBefore, before.l[0].pv, 8).join(' ')} wins ${gainWords}.` : `After the line ${out.better.slice(0, 4).join(' ')} you are ${stands(before.l[0], me, fenBefore)}.`);
  } else if (e.kind === 'slip' || e.kind === 'endgame') {
    { const w0 = stands(before.l[0], me, fenBefore), w1 = stands(after && after.l[0], me, fenAfter);
      out.lines.push(w0 === w1 ? `${e.kind === 'endgame' ? 'In this endgame you were' : 'You were'} ${w0}. After ${e.san} you still are, but by much less.` : `${e.kind === 'endgame' ? 'In this endgame you were' : 'You were'} ${w0}. After ${e.san} you are ${w1}.`); }
    const N = narrate(fenAfter, reply, me, 16, credit);
    if (N.loss >= 1) pushStory(out, N);
    else {
      const ans = answerLine(fenAfter, reply[0], me); if (ans) out.lines.push(ans);
      for (const l of endgameWhy(fenBefore, fenAfter, reply, before.l[0].pv, me, e.kind === 'endgame')) out.lines.push(l);
    }
    const v = before.l[0].t === 'm' ? ((before.l[0].v > 0) === (me === 'w') ? 999 : -999) : (me === 'w' ? before.l[0].v : -before.l[0].v);
    out.lines.push(`${bestSan} ${v >= 100 ? 'kept the advantage' : v > -100 ? 'kept the balance' : 'held on best'}: ${out.better.slice(0, 6).join(' ')}.`);
  } else {
    const N = narrate(fenAfter, reply, me, 16, credit);
    if (N.loss >= 1) { pushStory(out, N); if (N.at > 2) out.lines.push('This one is beyond what you can be expected to see, so it is not counted against you.'); return finishOut(); }
    const ans = answerLine(fenAfter, reply[0], me); if (ans) out.lines.push(ans);
    const pl = reply.length ? pvLoss(fenAfter, reply, me, 6, credit) : { loss: 0, at: -1 };
    if (pl.loss >= 1 && pl.at >= 0 && pl.at <= 2) out.lines.push(`He answers ${replySan}, and the line ${out.punish.slice(0, 6).join(' ')} ${lossWords ? `wins him ${lossWords}` : 'leaves you worse'}.`);
    else out.lines.push(`The problem only shows a few moves later: ${out.punish.slice(0, 5).join(' ')}.`);
    if (!(pl.loss >= 1 && pl.at >= 0 && pl.at <= 2)) out.lines.push('This one is beyond what you can be expected to see, so it is not counted against you.');
  }
  return finishOut();
  function finishOut() {
    // a tactic that is a capture with a long swap (3 or more captures) the stored lines confirm: add the swap
    if (e.kind === 'tactic' && swapS && swapS.seq.length >= 3 && swapS.stopAt >= 2 && swapS.net < 0 && verify(g, e.ply, swapS) === 'ok') {
      const R = swapReview(swapS, { kind: 'miscount', san: e.san }, me, { fen: fenBefore });
      out.lines.push(...R.lines.slice(0, 4), ST.finds); out.swap = true;
    }
    if (looseLine) out.lines.push(CT.finds);
    if (e.spent != null && e.clk != null) out.clock = `You spent ${Math.round(e.spent)} s on ${e.san}, with ${mmss(e.clk)} left on your clock.`;
    return out;
  }
}

// Why the better move works: what it does, what it threatens, whether it stops his idea, and where it leads.
export function explainBetter({ fenBefore, best, betterLine, betterEval, me, afterBadLine, punishFirst, punishSan, fenAfterBad = null }) {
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
    if (p && p.color === them && p.type !== 'k' && seeGain(fenAfterBest, sq) >= 2 && !was.has(sq)) hits.push(`${PIECE_NAME[p.type]} on ${sq}`);
  }
  if (hits.length) did.push(`attacks his ${hits.join(' and ')}`);
  // pins: a line piece that hits one of his pieces with his king or queen behind it
  const dirs = { b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] };
  dirs.q = [...dirs.b, ...dirs.r];
  if (dirs[mv.piece]) for (const [df, dr] of dirs[mv.piece]) {
    let f = mv.to.charCodeAt(0) - 97 + df, r = +mv.to[1] - 1 + dr, first = null;
    while (f >= 0 && f < 8 && r >= 0 && r < 8) {
      const sq = String.fromCharCode(97 + f) + (r + 1), p = c.get(sq);
      if (p) {
        if (!first) { if (p.color !== them || p.type === 'k') break; first = { sq, p }; }
        else { // pinned to the king or queen: only if the pinned piece cannot just take the pinner (it may, along the pin line)
          if (p.color === them && (p.type === 'k' || (p.type === 'q' && mv.piece !== 'q')) && !c.moves({ verbose: true }).some(m => m.from === first.sq && m.to === mv.to)) did.push(`pins his ${PIECE_NAME[first.p.type]} on ${first.sq} to his ${PIECE_NAME[p.type]}`);
          break;
        }
      }
      f += df; r += dr;
    }
  }
  if (did.length) out.push(`${mv.san} ${did.join(' and ')}.`);
  // 2. does it stop the idea that punished the other move?
  // only a forcing reply (capture or check) counts as "his idea"
  let forcing = false;
  if (punishFirst && fenAfterBad) {
    const t = new Chess(fenAfterBad);
    try { const m = t.move({ from: punishFirst.slice(0, 2), to: punishFirst.slice(2, 4), promotion: punishFirst[4] || 'q' }); forcing = !!(m.captured || t.inCheck()); } catch (e) { forcing = false; }
  }
  if (punishFirst && forcing) {
    const d = new Chess(fenAfterBest);
    const target = d.get(punishFirst.slice(2, 4));
    let legal = null;
    try { legal = d.move({ from: punishFirst.slice(0, 2), to: punishFirst.slice(2, 4), promotion: punishFirst[4] || 'q' }); } catch (e) { legal = null; }
    if (!legal) out.push(`It takes away his idea: ${punishSan || 'his strong reply'} is no longer possible.`);
    else if (legal.captured && target && target.color === me && seeGain(fenAfterBest, punishFirst.slice(2, 4)) < 1) out.push(`Your ${PIECE_NAME[target.type]} on ${legal.to} is now safe: taking it no longer wins anything.`);
  }
  // 3. where it leads
  const line = pvToSan(fenBefore, betterLine, 6);
  const good = stands(betterEval, me, fenAfterBest);
  const bad = afterBadLine ? stands(afterBadLine, me, fenAfterBest) : (fenAfterBad ? stands(null, me, fenAfterBad) : '');
  const word = t => t.split(' (')[0];
  let cmp = '';
  // the same word both ways ("losing, instead of losing") said nothing (Or, 2026-12-16): give the size, in pawns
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
export { answerLine as _answerLine };
