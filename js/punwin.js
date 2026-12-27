// "Punish his mistake": a winning move is never refused, and a right answer is told what it does. Pure: no DOM, no store (the engine is given,
// to judgeWin). Used by js/conv.js (which moments are questions) and the drill's screen (js/app.js punAsk).
// The rule: a move outside the accepted set (js/conv.js judgeMove) still counts when he stays clearly winning after it (CLEAR_WIN or more) AND
// it mates or really wins material on the board; or when he still wins (WON_AT or more) and a longer line ends with REAL material or more won.
// And a move that still wins and is within NEAR of the best is right whatever it wins: it is never called wrong.
// The move he played in the game is judged like any other.
import { Chess } from '../lib/chess.js';
import { fensOf, winFor, takenOf } from './core.js';
import { settledTrade, settle, wonWords, ORDER } from './trade.js';
import { winsSurely, extendLine, namedAlways } from './facts.js';
import { gradeMove, sameMove, WON_AT, TOL, MARGIN } from './retry.js';
import { memo } from './memo.js';

export const CLEAR_WIN = 80;
export const NEAR = TOL + MARGIN;
const near = (top, win) => win >= WON_AT && top - win <= NEAR; // still winning, and about as good as the best
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const SHOWS = 5;   // the win has to be there after his third move: what only comes later is not this move's doing
const SURE = 5;    // a line this long can show by itself what is won; a shorter one is proved by playing every answer (js/facts.js winsSurely)

const move = (c, u) => { try { return c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { return null; } };
const played = (fen, pv, max = 10) => { const c = new Chess(fen), line = []; for (const u of (pv || []).slice(0, max)) { if (!move(c, u)) break; line.push(u); } return line; };
export const matesNow = (fen, uci) => { const c = new Chess(fen); return !!move(c, uci) && c.isCheckmate(); };
const sanOf = (fen, uci) => { const m = move(new Chess(fen), uci); return m ? m.san : uci; };

// What the side to move at `fen` really wins along `pv`: the captures played out, after his third move and at the end of the line, the smaller
// of the two. `credit`: the piece the opponent took with the move just before (taking it back wins nothing). -> { n, trade, line } or null
export function realGain(fen, pv, credit = '') {
  const line = played(fen, pv); if (!line.length) return null;
  const him = fen.split(' ')[1] === 'w' ? 'b' : 'w';
  const soon = settledTrade(fen, line, him, Math.min(SHOWS, line.length), credit), end = settledTrade(fen, line, him, line.length, credit);
  const t = end.net < soon.net ? end : soon;
  if (t.net < 1) return null;
  if (line.length < SURE && !winsSurely(fen, line[0], t.net + (VAL[credit] || 0), line)) return null;
  return { n: t.net, trade: t, line };
}

// Does `uci` pass the rule's two tests? value: the engine's line value after it ({ t, v }), or win: his win chance after it; pv: the line from
// `fen`, its first move uci.
export function winsClearly(fen, uci, { win, mate = false, pv, credit = '' }) {
  if (matesNow(fen, uci)) return true;
  if (!(win >= CLEAR_WIN)) return false;
  return mate || !!realGain(fen, pv && pv.length ? pv : [uci], credit);
}

// What stands won at the end of a longer line, the captures played out: a win that only comes after his third move. -> { gain (pawns), words }
function endGain(fen, pv, credit = '') {
  const line = played(fen, pv, 30);
  const t = line.length < SURE ? null : settledTrade(fen, line, fen.split(' ')[1] === 'w' ? 'b' : 'w', line.length, credit);
  return { gain: t ? t.net : 0, words: t ? wonWords(t) : '' };
}

const creditAt = (g, fens, ply) => (ply > 0 ? takenOf(fens[ply - 1], g.uci[ply - 1]) : '') || '';
export const creditFor = (g, ply) => creditAt(g, fensOf(g), ply);
const own = memo((fen, uci, reply, t, v, me, credit) => {
  const value = t ? { t, v } : null, win = value ? winFor(value, me) : 0;
  return winsClearly(fen, uci, { win, mate: !!value && value.t === 'm', pv: [uci, ...(reply ? reply.split(' ') : [])], credit });
});
// Would the move he played in the game pass the rule itself? Then there is nothing to ask at this moment. From the stored line after it, and only
// on what that line shows (not the longer search judgeWin makes): a stored line is too thin to take a question away by.
export function mineWinsToo(g, ply) {
  const fens = fensOf(g), a = g.ev[ply + 1] && g.ev[ply + 1].l && g.ev[ply + 1].l[0];
  return own(fens[ply], g.uci[ply], a && a.pv ? a.pv.join(' ') : '', a ? a.t : '', a ? a.v : 0, g.color, creditAt(g, fens, ply));
}

// Is it worth asking the engine about a move the stored lines do not accept? Not when even the best move of the position is not clearly
// winning, or the lines already say this one no longer wins.
export function mayWin(rec, fen, uci) {
  if (matesNow(fen, uci)) return true;
  const l = rec.lines.find(x => sameMove(x.uci, uci));
  // (the record's lines are the engine's best ones: a move it does not hold is no better than the last of them)
  if (!(rec.top >= CLEAR_WIN)) return rec.top >= WON_AT && near(rec.top, l ? l.win : Math.min(...rec.lines.map(x => x.win)));
  return !l || l.win >= WON_AT;
}
// The rule on a move the player tried. -> { ok, win, gap, pv, gain, words } ; gap: how much his chance is below the best move's, pv: a line from
// `fen` for the sentence about it, gain and words: what it wins along that line (pawns; js/trade.js wonWords). A stored move whose win is proved on the board needs no search. Else a quick search of it and the best move together, as
// the review's Retry grades (js/retry.js gradeMove); ok false when the rule fails; unchecked: the engine could not say (the screen asks again).
export async function judgeWin({ rec, fen, uci, me, credit = '', search, ...depth }) {
  const no = { ok: false, win: null, gap: null, pv: null };
  if (!mayWin(rec, fen, uci)) return no;
  if (matesNow(fen, uci)) return { ok: true, win: 100, gap: 0, pv: [uci] };
  const gained = pv => { const g = realGain(fen, pv, credit); return { gain: g ? g.n : 0, words: g ? wonWords(g.trade) : '' }; };
  const listed = rec.lines.find(x => sameMove(x.uci, uci));
  if (listed && (near(rec.top, listed.win) || winsClearly(fen, uci, { win: listed.win, pv: [uci], credit }))) return { ok: true, win: listed.win, gap: rec.top - listed.win, pv: [uci], ...gained([uci]) };
  const gr = await gradeMove({ fen, uci, me, lines: rec.lines.map(l => ({ pv: l.pv && l.pv.length ? l.pv : [l.uci] })), search, ...depth });
  if (gr.right == null) return { ...no, unchecked: true }; // (not a wrong move: nobody looked)
  if (!gr.after) return no;
  const win = listed ? listed.win : gr.tried, pv = [uci, ...(gr.after.pv || [])]; // (a listed move's stored value was searched far deeper)
  const gap = listed ? rec.top - listed.win : gr.best - gr.tried;
  if (win >= WON_AT && gap <= NEAR) return { ok: true, win, gap, pv, ...gained(pv) };
  if (winsClearly(fen, uci, { win, mate: gr.after.t === 'm' && win >= CLEAR_WIN, pv, credit })) return { ok: true, win, gap, pv, ...gained(pv) };
  if (!(win >= WON_AT)) return { ok: false, win, gap, pv };
  // still winning with nothing won yet on the board: the line is searched on from its end before the move is called wrong
  let failed = false;
  const long = await extendLine(fen, pv, async f => { try { return await search(f, { nodes: 200000 }); } catch (e) { failed = true; throw e; } }, 16);
  const end = endGain(fen, long, credit);
  if (end.gain < REAL && failed) return { ...no, unchecked: true };
  return { ok: end.gain >= REAL, win, gap, pv: long, ...end };
}

// What is won, when it can be named: { piece, square } for one piece taken for nothing, else { words }. null when nothing is proved.
const WORDS = new Set(['a queen', 'a rook', 'a piece', 'a pawn', 'two pawns', 'the exchange', 'a rook\'s worth of material', 'a queen\'s worth of material']);
export function wonFact(fen, pv, credit = '') {
  const g = realGain(fen, pv, credit); if (!g || g.trade.promo) return null;
  const { m, h } = settle(g.trade), count = s => Object.values(s).reduce((a, n) => a + n, 0);
  if (count(m) === 1 && !count(h)) {
    // follow his pieces from where they stand now to the capture: the sentence names the square the piece is on in this position
    const want = Object.keys(m).find(k => m[k]), c = new Chess(fen), me = c.turn(), from = {};
    let took = false;
    for (let i = 0; i < Math.min(SHOWS, g.line.length); i++) {
      const u = g.line[i], mv = move(c, u);
      if (mv.color !== me) { if (mv.captured) break; from[mv.to] = from[mv.from] || mv.from; delete from[mv.from]; continue; }
      if (!mv.captured) continue;
      took = mv.captured === want && !mv.flags.includes('e') ? from[mv.to] || mv.to : false;
      break;
    }
    const p = took && new Chess(fen).get(took);
    if (p && p.type === want && p.color !== me) return { piece: want, square: took };
  }
  const words = wonWords(g.trade).replace(/^the exchange \(.*\)$/, 'the exchange');
  return WORDS.has(words) ? { words } : null;
}

// Is the stored best move a real punishment, one a player would call so? The evaluation jumping is not enough: it has to mate (now, or the
// engine's forced mate of at most MATE_IN moves), or win REAL points of material or more, net (the exchange, never a single pawn): counted by
// realGain, or proved against every answer (js/facts.js winsSurely), the piece he just took credited both ways. And the line has to show it:
// within SHOWN plies the material is on the board and is not given back (an exchange still under way there is then shown to its end). Which
// moments are questions of the drill is this function (js/conv.js punishItem). `pv`: the line from `fen` (uci, space-separated), its first move the answer; `t`, `v`: its stored value.
// -> null, or { mate: true, pv } | { mate: false, gain (pawns), pv } ; pv: the line cut at the move that shows it
export const REAL = 2;
export const MATE_IN = 3;
const SHOWN = 7;
export const realPunish = memo((fen, pv, t, v, credit = '') => {
  const all = String(pv || '').split(' ').filter(Boolean), line = played(fen, all); if (!line.length) return null;
  const me = fen.split(' ')[1], him = me === 'w' ? 'b' : 'w';
  if (matesNow(fen, line[0])) return { mate: true, pv: [line[0]] };
  if (t === 'm' && winFor({ t, v: +v }, me) > 50 && Math.abs(+v) <= MATE_IN) return { mate: true, pv: line.slice(0, 2 * MATE_IN - 1) };
  // First the line itself (cheap: most moments never get there): the first move from which the win is on the board (not only to come) and is
  // still there at the end of the line.
  const c = new Chess(fen), takes = [], net = [];
  const settled = i => (net[i] ??= settledTrade(fen, line, him, i + 1, credit).net);
  const bal = () => c.board().reduce((a, row) => a + row.reduce((b, p) => b + (p ? (p.color === me ? 1 : -1) * VAL[p.type] : 0), 0), 0), start = bal();
  const plain = line.map(u => { const m = move(c, u); takes.push(!!m.captured); return bal() - start - (VAL[credit] || 0); });
  const cut = need => {
    if (!plain.slice(0, SHOWN).some(x => x >= need) || settled(line.length - 1) < need) return null;
    for (let i = 0; i < Math.min(SHOWN, line.length); i++) if (plain[i] >= need && settled(i) >= need && settled(line.length - 1) >= settled(i)) {
      // an exchange under way is shown to its end: where it can, the line does not stop with the next move taking back
      let end = i; while (end < line.length && (plain[end] < need || takes[end + 1] || settled(end) < need || settled(end) > settled(line.length - 1))) end++;
      if (end === line.length) end = i;
      return { mate: false, gain: settled(end), pv: line.slice(0, end + 1) };
    }
    return null;
  };
  const least = cut(REAL); if (!least) return null;
  // then the gate (the dear part when the answers have to be played out): won within his third move, or proved against every answer
  const g = realGain(fen, line, credit);
  if (!(g && g.n >= REAL) && !winsSurely(fen, line[0], REAL + (VAL[credit] || 0), line)) return null;
  return (g && g.n > REAL && cut(g.n)) || least;
}, { id: 'realPunish' });   // (kept across starts: Today asks it of every moment of every game)
// What a proof of realPunish wins, in words: { words } and, when it is one piece and he takes nothing back along the line, { piece, square }.
// null for a mate. `words` names a trade (js/trade.js wonWords): a piece that is taken back is never called free.
export function provenWin(fen, proof, credit = '') {
  if (!proof || proof.mate) return null;
  // a count or a piece is named only when it stands against every answer (js/facts.js winsSurely); the line alone is one defence
  if (!winsSurely(fen, proof.pv[0], proof.gain + (VAL[credit] || 0), proof.pv)) return { words: 'material' };
  const him = fen.split(' ')[1] === 'w' ? 'b' : 'w', t = settledTrade(fen, proof.pv, him, proof.pv.length, credit);
  const words = wonWords(t).replace(/^the exchange \(.*\)$/, 'the exchange');
  const one = ORDER.every(k => !t.his[k]) ? wonFact(fen, proof.pv, credit) : null;
  const piece = one && one.piece && VAL[one.piece] === proof.gain ? { piece: one.piece, square: one.square } : null;
  if (/material/.test(words)) return { words, ...piece }; // (told by its size alone, which is proved)
  // which pieces go may be his choice: name only what every answer of this size loses (js/facts.js namedAlways)
  const always = sq => namedAlways(fen, proof.pv[0], words, t.net, credit, sq, proof.pv);
  if (piece && always(piece.square)) return { words, ...piece };
  return { words: always('') ? words : 'material' };
}
// What a move that passed without being the best wins itself, only when every answer gives that much up (a line is one defence): the proof, or null
export function ownProof(fen, pv, credit = '') {
  const p = realPunish(fen, pv.join(' '), '', 0, credit);
  return p && (p.mate || winsSurely(fen, p.pv[0], p.gain + (VAL[credit] || 0), p.pv)) ? p : null;
}
// The sentences of a proof (T: js/convtext.js T): `right` after a right answer, `answer` after a miss
export function proofSays(T, fen, proof, credit = '') {
  const u = proof.pv[0], san = sanOf(fen, u);
  if (proof.mate) return matesNow(fen, u) ? { right: T.isMate(san), answer: T.answerMate(san) } : { right: T.forcesMate(san), answer: T.answerForces(san) };
  const w = provenWin(fen, proof, credit);
  return w.piece ? { right: T.winsPiece(san, w.piece, w.square), answer: T.answerPiece(san, w.piece, w.square) }
    : { right: T.winsWhat(san, w.words), answer: T.answerWins(san, w.words) };
}
