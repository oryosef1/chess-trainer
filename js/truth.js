// What the app says about a position must be true on the board (fixes T2-T4, G5, G6 of the 2026-12-17 bug hunt). Pure: chess.js and core.js only.
import { Chess } from '../lib/chess.js';
import { PIECE_NAME, captureNet, pvLoss, winFor, VAL, fensOf } from './core.js';
import { walkPiece, posKey } from './cards.js';

// How a win chance (0..100) is worded.
export const BANDS = ['winning', 'clearly better', 'a bit better', 'about equal', 'a bit worse', 'clearly worse', 'losing'];
export const standWord = w => w >= 75 ? 'winning' : w >= 63 ? 'clearly better' : w >= 54.6 ? 'a bit better' : w > 45.4 ? 'about equal' : w > 37 ? 'a bit worse' : w > 25 ? 'clearly worse' : 'losing';

// The sentence for a move that cost win chance (w0 before, w1 after, for the player). "Throws away your advantage" only when he had one
// and is no longer better after it; still better but a band lower is "gives back part of it"; the same wording says what the numbers say.
export function dropLine(san, w0, w1) {
  const a = standWord(w0), b = standWord(w1), p0 = Math.round(w0), p1 = Math.round(w1);
  if (w0 >= 54.6 && a === b) return `${san}: you are still ${a}, but your winning chances fall from ${p0}% to ${p1}%.`;
  if (w0 >= 54.6 && w1 >= 54.6) return `${san} gives back part of your advantage: you go from ${a} to ${b} (${p0}% to ${p1}%).`; // still better after it
  if (w0 >= 54.6) return `${san} throws away your advantage: you go from ${a} to ${b}.`;
  return a === b ? `${san} makes your position worse: your chances fall from ${p0}% to ${p1}%.` : `${san} makes your position worse: from ${a} to ${b}.`;
}

// The blunder check: what the engine's best line (`top`, for the side to move after my move; `after` is that position) takes from `color`.
// -> { mate: true, sq } | { sq, piece, line } | null. A piece is named only when his first capture of it really wins material (the retake counted).
export function dangerOf(after, top, color) {
  const c = new Chess(after);
  if (top.t === 'm' && winFor(top, color) < 50) { for (const row of c.board()) for (const p of row) if (p && p.type === 'k' && p.color === color) return { mate: true, sq: p.square }; return null; }
  if (pvLoss(after, top.pv, color).loss < 1) return null;
  const sans = [];
  for (const u of top.pv.slice(0, 3)) {
    const fen = c.fen(); let m;
    try { m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch (e) { break; }
    sans.push(m.san);
    if (m.color !== color && m.captured) {
      const p = new Chess(after).get(m.to); // a piece of yours that stands there now (not one that moves there later in the line)
      if (p && p.color === color && captureNet(fen, u) >= 1) return { sq: m.to, piece: PIECE_NAME[p.type] || 'piece', line: sans.slice(), ...(takesMore(fen, u) ? { more: true } : {}) };
      break;
    }
  }
  return null;
}

// Does this capture also go after something as big as what it takes, or bigger, that was not attacked before (a fork, a line opened on a
// piece)? Then what it takes does not say what it does ("Nxf7, winning the pawn" hides the queen and the rook): say "material", or less.
export function takesMore(fen, uci) {
  try {
    const before = new Chess(fen), after = new Chess(fen), me = before.turn(), him = me === 'w' ? 'b' : 'w';
    const m = after.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' });
    if (!m || !m.captured) return false;
    return after.board().some(row => row.some(p => {
      if (!p || p.color !== him || p.type === 'k' || VAL[p.type] < VAL[m.captured] || before.attackers(p.square, me).length) return false;
      const by = after.attackers(p.square, me);
      return by.length > 0 && (!after.attackers(p.square, him).length || by.some(sq => VAL[after.get(sq).type] < VAL[p.type])); // (loose, or worth more than what hits it)
    }));
  } catch (e) { return false; }
}

// "winning the queen on d1" only when the capture really wins all of it (the retake counted), "winning material" when it wins part, '' otherwise. `fen` is the position with the capturer to move.
export function winningWords(fen, uci) {
  try {
    const m = new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' });
    const net = m && m.captured ? captureNet(fen, uci) : 0; // (a rook taken for a knight wins material, not a rook)
    return net >= 1 ? (net >= VAL[m.captured] && !takesMore(fen, uci) ? `, winning the ${PIECE_NAME[m.captured]} on ${m.to}` : ', winning material') : '';
  } catch (e) { return ''; }
}

// "Find his reply" asks for his best answer to my blunder, and its box explains his reply. A missed win is explained from the position before my move
// (what I should have played), so those events are not for this drill (D3).
export const refuteOk = e => e.sev === 'blunder' && !!e.visible && e.kind !== 'missed';

// "Find his reply" and the warm-up ask only where there was still a game: he was not lost already before the move (win chance over 25%), and
// not still winning after it (under 75%).
export const stillAGame = e => e.wb > 25 && e.wa < 75;

// The warm-up's positions: visible blunders of these games not asked yet (`seen`: 'gameId-ply'), where there was still a game; one a game first.
export function warmList(games, eventsOf, seen = new Set()) {
  const had = new Set(), first = [], rest = [];
  for (const g of games) for (const e of eventsOf(g)) {
    if (e.sev !== 'blunder' || e.kind === 'deep' || !e.visible || !stillAGame(e)) continue;
    const key = `${g.id}-${e.ply}`; if (seen.has(key)) continue;
    (had.has(g.id) ? rest : first).push({ g, e, key }); had.add(g.id);
  }
  return [...first, ...rest];
}

// "Find his reply": the line of positions. The missed ones that are back, then the new ones, then the right ones (the longest ago first); one
// answered today is not in it. recordOf(c) -> its deck record or undefined; dayOf(ms) -> the day of an answer, like `today`.
// -> { list, due: how many of them are missed ones that are back }
export function replyLine(cands, recordOf, today, dayOf) {
  const missed = [], fresh = [], right = [];
  for (const c of cands) {
    const r = recordOf(c);
    if (!r) fresh.push(c);
    else if (r.last && dayOf(r.last) === today) continue;
    else if (r.step >= 0) right.push([r.last || 0, c]);
    else if (r.due <= today) missed.push([r.due, c]);
  }
  missed.sort((a, b) => a[0].localeCompare(b[0])); right.sort((a, b) => a[0] - b[0]);
  return { list: [...missed.map(x => x[1]), ...fresh, ...right.map(x => x[1])], due: missed.length };
}

// Was the move played at `ply` of game `g` as good as any (within `margin` win-chance points of the best), by the game's stored analysis?
// null: there is no analysis to judge it by (none before it, or none after it: the game ended there).
export function gameMoveFine(g, ply, margin) {
  const b = g.ev && g.ev[ply], a = g.ev && g.ev[ply + 1];
  if (!b || !b.l || !b.l.length || !a || !a.l || !a.l.length) return null;
  return winFor(b.l[0], g.color) - winFor(a.l[0], g.color) <= margin;
}

// An opening surprise already in the deck: is its game's analysis clear that the move he played there (item.mine, in the position item.fen) was
// fine? Then there is nothing to learn. false also when it cannot be told: no game, no move (a prep's item), no analysis.
export function surpriseFine(item, g, margin) {
  if (!g || !item.mine || item.fen.split(' ')[1] !== g.color) return false;
  const pos = f => f.split(' ').slice(0, 3).join(' '), want = pos(item.fen);
  const ply = fensOf(g).findIndex((f, i) => g.san[i] === item.mine && pos(f) === want);
  return ply >= 0 && gameMoveFine(g, ply, margin) === true;
}

// Where the quiz of a line is asked: before the first of MY moves (the side's parity) from the first new move on (`from`: the line's own, not the
// teaching start of a locked line) that is the answer, and where every option is a legal move (each tried on its own board). (OP-2)
// -> the index into `moves`, or -1.
export function quizPly(moves, from, mine, quiz) {
  const fresh = n => { const c = new Chess(); for (let j = 0; j < n; j++) c.move(moves[j]); return c; };
  const legal = (n, o) => { try { return !!fresh(n).move(typeof o === 'object' ? o.san : o); } catch (e) { return false; } };
  if (!quiz) return -1; // (a line of his own has none)
  let first = -1;
  for (let i = Math.max(0, from); i < moves.length; i++) {
    if (i % 2 !== mine || moves[i] !== quiz.before) continue;
    if (first < 0) first = i;
    if (quiz.options.every(o => legal(i, o))) return i;
  }
  return first;
}

// A move that answers this very position in another opening of mine: a gambit next to my White lines (2.Nc3 or 4.b4 where those play 2.Nf3 or 4.O-O),
// or my White lines while a gambit is asked, or my other first move (1.d4 next to 1.e4). It is no miss. -> the other tree, or null. One of the
// two must be a gambit (`gambit: true`) or the second White opening (`alt: true`).
export function otherOpening(trees, T, fen, san) {
  const key = posKey(fen);
  for (const U of trees) {
    if (U === T || U.key === T.key || U.side !== T.side || !(T.gambit || U.gambit || T.alt || U.alt)) continue;
    for (const P of U.P) {
      const i = walkPiece(P).pos.indexOf(key);
      if (i >= 0 && P.moves.split(' ')[i] === san) return U;
    }
  }
  return null;
}

// The squares a question may mark before it is answered: those it names itself. (The rest of its marks give the answer away;
// they are shown with it.)
export const askMarks = Q => (Q.mark || []).filter(sq => new RegExp(`\\b${sq}\\b`).test(Q.q));

// Another line of the tree that plays `san` for me from this very position (a move order the board cannot show), or null. (OP-4)
const fenKey = fen => fen.split(' ').slice(0, 4).join(' ');
export function otherLineWith(pieces, P0, fen, san, mine) {
  const key = fenKey(fen);
  for (const Q of pieces) {
    if (Q === P0 || Q.id === P0.id) continue;
    const c = new Chess(), moves = Q.moves.split(' ');
    for (let i = 0; i < moves.length; i++) {
      if (i % 2 === mine && moves[i] === san && fenKey(c.fen()) === key) return Q;
      try { c.move(moves[i]); } catch (e) { break; }
    }
  }
  return null;
}

// "What is he threatening?" in a game against the coach: what he would do if he could move now. `nf` is the position with him to move, `line` the
// engine's best line there, `drop` what it costs `color` in win chance, `now` what the board itself shows (atOnce of js/weakbot.js).
// -> { threat: { uci, san, sq, piece, more } | { uci, san, sq, mate } | null (nothing there) } | { skip: true } (something is there, but no one clear
// piece to tap). A piece he can take is a threat also in a game that is decided already: `null` only when the board has nothing. The coach asks
// only when there is a threat.
export function directThreat({ nf, line, color, drop, now, king, low = false }) {
  const play = u => { try { return new Chess(nf).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] ? 'q' : undefined }); } catch (e) { return null; } };
  const take = u => { const q = u.slice(0, 4) + (u[4] ? 'q' : ''), m = play(q); return { uci: q, san: m.san, sq: m.to, piece: m.captured, more: takesMore(nf, q) }; }; // (a pawn that takes on the last rank becomes a queen)
  if (now.mate) return { threat: { uci: now.mate.from + now.mate.to + (now.mate.promotion || ''), san: now.mate.san, sq: king, mate: true } };
  const u = line.pv[0], mv = play(u), net = mv && mv.captured ? captureNet(nf, u) : 0;
  if (mv && line.t === 'm' && winFor(line, color) < 50 && drop >= 12) { const m = new Chess(nf).move({ from: mv.from, to: mv.to, promotion: u[4] }); return { threat: { uci: u, san: m.san, sq: king, mate: true } }; }
  if (net >= 2 || (net >= 1 && drop >= 12)) return { threat: take(u) }; // only a capture that really wins (a trade is no threat)
  if (low && now.takes.length) return { threat: take(now.takes[0].uci) };
  return now.takes.length || net >= 1 || drop >= 12 ? { skip: true } : { threat: null };
}
