// Finishing a won game, Step A (docs/specs/2026-12-16-converting.md): the pure builders of drill D "Punish his mistake" and the "hold" goal.
// No DOM; chess.js, core.js, see.js and bc.js only. An item is one of his moves from a stored game (position and lines are re-read from the game).
// Which answers count is decided by one rule over the six engine lines of the position before his move (data/conv-ok.json, or one live search).
import { Chess } from '../lib/chess.js';
import { fensOf, winFor, cpOf, sameMove } from './core.js';
import { swapOf, capturesOn } from './see.js';
import { replyLabel } from './bc.js';
import { memo } from './memo.js';
import { mineWinsToo, realPunish, realGain, creditFor, matesNow, MATE_IN } from './punwin.js';

export const HOLD_MOVES = 10;            // the hold goal: this many of his moves above the floor
export const X = 5;                      // an answer is accepted within X win-chance points of the best move
export const MIN_WIN = 55;               // ... and at least this (once he is winning)
export const convId = (gameId, ply) => `pun-${gameId}-${ply}`;
const val = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }, ORD = { p: 1, n: 2, b: 3, r: 4, q: 5, k: 6 };
const legal = memo((fen, u) => { try { new Chess(fen).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); return true; } catch (e) { return false; } }, { id: 'convLegal' }); // (kept: js/memo.js)
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/* ---------- the hold goal (pure) ---------- */
// The floor of the hold goal: 8 points below where he started, but never under 52 nor over 75, and never above the start itself.
export const holdFloor = w => Math.min(w, clamp(w - 8, 52, 75));
// Where the hold drill starts in a stored game (his ply, or null). "Hold" asks for a position that is already won and not handed over by the
// opponent's last move: the first of his moves where his chances are HOLD_FROM to HOLD_TO, the second stored line still keeps HOLD_SECOND
// (more than one good move: under it the question would be "find the only move"), and he stood at HOLD_FROM or more on his move before and
// after that move. Stored lines only; cheap.
export const HOLD_FROM = 75, HOLD_TO = 90, HOLD_SECOND = 65;
export function holdStart(g) {
  if (!g.ev) return null;
  const win = i => { const l = g.ev[i] && g.ev[i].l && g.ev[i].l[0]; return l ? winFor(l, g.color) : null; };
  const whiteFirst = !g.startFen || g.startFen.split(' ')[1] !== 'b', mine = (g.color === 'w') === whiteFirst ? 0 : 1;
  for (let i = mine + 2; i < g.san.length; i += 2) {
    const w = win(i); if (w == null || w < HOLD_FROM || w > HOLD_TO) continue;
    const second = g.ev[i].l[1]; if (!second || winFor(second, g.color) < HOLD_SECOND) continue;
    if (win(i - 1) >= HOLD_FROM && win(i - 2) >= HOLD_FROM) return i;
  }
  return null;
}
// The tablebase on one move of a won position (categories from the side to move: his before the move, the opponent's after it):
// true the win is kept, false it is gone, null nothing to say (no answer, or not a tablebase win to begin with). It outranks the engine.
export const holdTB = (before, after) => (before !== 'win' || !after ? null : after === 'loss');
// The engine's own first move is never the mistake: when it lands under the floor the position was worth less than first thought, and the floor comes down to it
export const holdFloorAfter = (floor, w, best) => (best && w < floor ? w : floor);
// One look at the position after his move: w = his win chance after the opponent's best reply search. -> 'continue' | 'pass' | 'fail'
export function holdStep({ startWin, floor, movesDone, w, tb = null }) {
  void startWin;
  if (tb === false || (tb === null && w < floor)) return 'fail';
  return movesDone >= HOLD_MOVES ? 'pass' : 'continue';
}

/* ---------- the loose piece ---------- */
// The piece the opponent just moved (to-square of oppUci) is loose when the side to move in `fen` has a legal capture of it that comes out
// ahead in the exchange (swapOf net 1 or more). In check, or when the swap cannot be valued (promotion, en passant, a capture that gives check): not loose.
// -> { piece, square, uci, net, san } or null. When several captures win: `preferUci` (the best move of the position) if it is one of them, else the one that wins most (the cheapest piece first).
function looseOf0(fen, oppUci, preferUci = null) {
  let c; try { c = new Chess(fen); } catch (e) { return null; }
  if (!oppUci || c.inCheck()) return null;
  const sq = oppUci.slice(2, 4), target = c.get(sq);
  if (!target || target.color === c.turn() || target.type === 'k') return null;
  let best = null;
  for (const m of capturesOn(c, sq)) {
    const u = m.from + m.to + (m.promotion || ''), S = swapOf(fen, u);
    if (!S || S.net < 1) continue;
    // the capture that wins most; ties: the cheapest capturer, then the lower from-square
    const key = [preferUci && u.slice(0, 4) === preferUci.slice(0, 4) ? -99 : -S.net, ORD[m.piece], m.from];
    if (!best || key[0] < best.key[0] || (key[0] === best.key[0] && (key[1] < best.key[1] || (key[1] === best.key[1] && key[2] < best.key[2])))) best = { piece: target.type, square: sq, uci: u, net: S.net, san: m.san, key };
  }
  if (best) delete best.key;
  return best;
}
export const looseOf = memo(looseOf0, { id: 'looseOf' }); // pure in (fen, oppUci, preferUci): kept, as Today asks it for every moment on every visit
// Does drill D serve this punish item? file = data/conv-ok.json ({ cov: Set of game ids it has seen, items }) or null; bad = ids that failed live checks twice;
// rec = the cached record (hasRec: there is one), g = its game. An item of a game the file has seen but did not write was dropped by the verification; any
// other item is checked live, once. A punish item whose record's best move wins nothing real (punShown) is not served.
export function servedByDrill(it, { file = null, bad = [], rec = null, g = null, hasRec = !!rec } = {}) {
  if (bad.includes(it.id)) return false;
  if (rec && g && it.kind === 'punish' && !punShown(g, it.ply, rec)) return false;
  if (rec && g && it.kind === 'control' && recordWinner(g, it.ply, rec.lines)) return false;
  return hasRec || !(file && file.cov && file.cov.has(it.gameId));
}
// does the capture win the piece outright (the exchange nets at least its value)?
export const looseFree = lo => lo.net >= (val[lo.piece] || 99);
// ...and is that all the proof (js/punwin.js realPunish) wins? Then "his last move left it loose" is the whole punishment.
export const looseSaysAll = (lo, proof) => !!lo && !!proof && !proof.mate && same(lo.uci, proof.pv[0]) && looseFree(lo) && val[lo.piece] === proof.gain;
// the legal captures of the piece the opponent just moved: [{ uci, san }]
export function capturesOfMoved(fen, oppUci) {
  let c; try { c = new Chess(fen); } catch (e) { return []; }
  const sq = oppUci.slice(2, 4);
  return capturesOn(c, sq).map(m => ({ uci: m.from + m.to + (m.promotion || ''), san: m.san }));
}

/* ---------- items ---------- */
// What `best` (the answer at `ply`) really wins, by the stored line of the position before his move: js/punwin.js realPunish. null: nothing real.
export function punProof(g, ply, best) {
  const l = g.ev[ply].l[0], pv = l.pv && same(l.pv[0], best) ? l.pv : [best];
  return realPunish(fensOf(g)[ply], pv.join(' '), l.t, l.v, creditFor(g, ply));
}
// The screen shows the record's best move and its line (a deeper search than the stored one, or a live one): that has to win something real too.
export function punShown(g, ply, rec) {
  const top = rec.lines[0], l = g.ev[ply].l[0];
  if (l.pv && same(l.pv[0], top.uci) && !(top.pv && top.pv.length > 1)) return punProof(g, ply, top.uci);
  return realPunish(fensOf(g)[ply], (top.pv && top.pv.length ? top.pv : [top.uci]).join(' '), '', 0, creditFor(g, ply));
}
// A punish item for event `e` of game `g`: the opponent's last move was a mistake and the stored best move really wins something for it (mate, or
// the exchange or more: punProof). null otherwise.
export function punishItem(g, e) {
  if (!e || !e.oppJustBlundered || !(e.ply > 0) || !e.best || !g.ev || !g.ev[e.ply] || !g.ev[e.ply].l.length || !g.ev[e.ply - 1] || !g.ev[e.ply - 1].l.length) return null;
  const fens = fensOf(g), me = g.color;
  if (fens[e.ply].split(' ')[1] !== me || !legal(fens[e.ply], e.best)) return null;
  const opp = g.uci[e.ply - 1], label = replyLabel(fens[e.ply], e.best);
  if (!label) return null;
  if (!same(g.uci[e.ply], e.best) && mineWinsToo(g, e.ply)) return null;   // the move of the game won too (js/punwin.js): nothing to ask
  if (!punProof(g, e.ply, e.best)) return null;                             // the evaluation jumped, but nothing is really won: no question
  const swing = Math.round(winFor(g.ev[e.ply].l[0], me) - winFor(g.ev[e.ply - 1].l[0], me));
  return { id: convId(g.id, e.ply), kind: 'punish', gameId: g.id, ply: e.ply, answer: e.best, opp, oppSan: g.san[e.ply - 1], mine: g.uci[e.ply], san: g.san[e.ply], swing, label, loose: looseOf(fens[e.ply], opp, e.best) };
}

// His moves that may make a control (cheap tests only; controlItem is the exact test): his move at ply 11 or later with three stored lines, the opponent's
// last move no blunder, 15 to 92 percent, and his move lost under 5 points. -> [{ g, ply }]
export function controlCandidates(games, eventsOf) {
  const out = [];
  for (const g of games) {
    if (!g.ev || !g.ev.length || !g.san) continue;
    const skip = new Set((eventsOf(g) || []).filter(e => e.sev).map(e => e.ply)), me = g.color;
    for (let ply = 11; ply < g.san.length; ply++) {
      if (skip.has(ply) || ((ply % 2 === 0) !== (me === 'w') && !g.startFen)) continue;
      const p = g.ev[ply - 1], b = g.ev[ply], a = g.ev[ply + 1];
      if (!p || !b || !a || !p.l.length || b.l.length < 3 || !a.l.length || !b.l[0].pv || !b.l[0].pv.length) continue;
      const wb = winFor(b.l[0], me), wp = winFor(p.l[0], me), wa = winFor(a.l[0], me);
      if (Math.abs(wb - wp) < 5 && wb >= 15 && wb <= 92 && wb - wa < 5) out.push({ g, ply });
    }
  }
  return out;
}
// What kind of control a position is, from the position alone: { tempt: null } plain (nothing to capture of the piece the opponent just moved), { tempt: uci }
// tempting (a legal capture of it exists, is not the stored best, and its swap comes out even or behind), or null (in check; the piece really is loose;
// the capture is the best move; a swap that cannot be valued).
export function controlKind(fen, oppUci, bestUci) {
  let c; try { c = new Chess(fen); } catch (e) { return null; }
  if (c.inCheck()) return null;
  const caps = capturesOfMoved(fen, oppUci);
  if (!caps.length) return { tempt: null };
  if (caps.some(x => same(x.uci, bestUci))) return null;
  let tempt = null;
  for (const x of caps) {
    const S = swapOf(fen, x.uci);
    if (!S) continue;                                  // cannot be valued: not a clean temptation
    if (S.net >= 1) return null;                        // the piece really is loose: this is a punishment, not a control
    if (!tempt || S.net > tempt.net) tempt = { uci: x.uci, net: S.net };
  }
  return tempt ? { tempt: tempt.uci } : null;
}
// "There was nothing to punish" has to be true on the board: no control is a position where a move as good as the best (within X) mates or wins
// CLEAR_GAIN pawns or more (js/punwin.js realPunish), whatever the next move is worth, nor one where one move is CLEAR_CP better than the next
// and wins material (realGain). cp, next: the best and the second line for him, in centipawns; pv: the best line.
export const CLEAR_CP = 150, CLEAR_GAIN = 3;
const winner = (fen, { pv, cp, next, mate, credit }) => mate || (cp - next >= CLEAR_CP && !!realGain(fen, pv, credit));
const bigWin = (fen, pv, t, v, credit) => { const p = realPunish(fen, pv.join(' '), t, v, credit); return !!p && (p.mate || p.gain >= CLEAR_GAIN); };
// ...by the stored lines of the position (at his move)
function storedWinner(g, ply) {
  const [a, b] = g.ev[ply].l, sign = g.color === 'w' ? 1 : -1, cp = l => cpOf(l) * sign, fen = fensOf(g)[ply], credit = creditFor(g, ply), top = winFor(a, g.color);
  return winner(fen, { pv: a.pv, cp: cp(a), next: cp(b), mate: a.t === 'm' && cp(a) > 0, credit })
    || g.ev[ply].l.some(l => winFor(l, g.color) >= top - X && bigWin(fen, l.pv || [], l.t, l.v, credit));
}
// ...by a record's lines, which keep a win chance: turned back into centipawns (the inverse of js/core.js winW)
const cpOfWin = w => { const p = clamp(w, 0.1, 99.9) / 100; return Math.log(p / (1 - p)) / 0.00368208; };
const endsInMate = (fen, pv) => {
  const c = new Chess(fen);
  for (let i = 0; i < pv.length; i++) { try { c.move({ from: pv[i].slice(0, 2), to: pv[i].slice(2, 4), promotion: pv[i][4] || 'q' }); } catch (e) { return false; } if (c.isCheckmate()) return i % 2 === 0; }
  return false;
};
export function recordWinner(g, ply, lines) {
  const [a, b] = lines, fen = fensOf(g)[ply], pvOf = l => (l.pv && l.pv.length ? l.pv : [l.uci]), pv = pvOf(a), credit = creditFor(g, ply);
  return (!!b && winner(fen, { pv, cp: cpOfWin(a.win), next: cpOfWin(b.win), mate: endsInMate(fen, pv), credit }))
    || lines.some(l => l.win >= a.win - X && bigWin(fen, pvOf(l), '', 0, credit));
}

// A control item for his move at `ply`, or null.
export function controlItem(g, ply) {
  if (!g.ev || !g.san || ply < 11 || ply >= g.san.length) return null;
  const p = g.ev[ply - 1], b = g.ev[ply], a = g.ev[ply + 1], me = g.color;
  if (!p || !b || !a || !p.l.length || b.l.length < 3 || !a.l.length || !b.l[0].pv || !b.l[0].pv.length) return null;
  const fens = fensOf(g), fen = fens[ply];
  if (fen.split(' ')[1] !== me) return null;
  const wb = winFor(b.l[0], me), wp = winFor(p.l[0], me), wa = winFor(a.l[0], me);
  if (!(Math.abs(wb - wp) < 5 && wb >= 15 && wb <= 92 && wb - wa < 5)) return null;
  const k = controlKind(fen, g.uci[ply - 1], b.l[0].pv[0]);
  if (!k || storedWinner(g, ply)) return null;
  return { id: convId(g.id, ply), kind: 'control', gameId: g.id, ply, answer: null, opp: g.uci[ply - 1], oppSan: g.san[ply - 1], mine: g.uci[ply], san: g.san[ply], swing: 0, label: null, loose: null, tempt: k.tempt };
}

// The punish items of these games (cheap). eventsOf(g) -> the classified events of g.
export function punishPool(games, eventsOf) {
  const out = [];
  for (const g of games) { if (!g.ev || !g.ev.length) continue; for (const e of eventsOf(g) || []) { const it = punishItem(g, e); if (it) out.push(it); } }
  return out;
}
// Rebuild the item for a stored id (gameId + ply) from the game and its events. null if it no longer qualifies.
export function convItemAt(g, events, ply) {
  const e = (events || []).find(x => x.ply === ply);
  if (e) return e.oppJustBlundered ? punishItem(g, e) : null;
  return controlItem(g, ply);
}
export const idPly = id => +id.slice(id.lastIndexOf('-') + 1);
export const idGame = id => id.slice(4, id.lastIndexOf('-'));

/* ---------- the accepted rule: one rule ---------- */
// lines: [{ uci, win }] the engine's lines for him in the position before his move, best first (win = his win chance, 0-100).
// The accepted set: within X of the best and at least MIN_WIN (the floor only matters once he is winning).
export function acceptedOf(lines, x = X) {
  if (!lines || !lines.length) return [];
  const top = lines[0].win;
  return lines.filter(l => l.win >= top - x - 1e-9 && (top < MIN_WIN || l.win >= MIN_WIN)).map(l => l.uci);
}
const same = sameMove;
// Is `uci` an accepted answer? Judged against the same cached lines, never against a different search: a listed move within X + 2 of the top;
// a move that is not listed is worse than the last line, and an item whose last line is still within X of the top is never written, so it is wrong.
export function judgeMove(lines, uci) {
  if (!lines || !lines.length) return false;
  const top = lines[0].win, l = lines.find(x => same(x.uci, uci));
  if (!l) return false;
  return l.win >= top - (X + 2) - 1e-9 && (top < MIN_WIN || l.win >= MIN_WIN);
}
// Does the record qualify as a question? -> { ok: true } | { ok: false, why }. rec = { top, lines }; legalN = the number of legal moves (controls only).
// Punish: top 60 or more, his own move more than 8 below the top (his move's win from the lines, else `mineWin` = from the stored line after it),
// a 6th line (when six exist) more than X below the top. Control: the tempting capture more than X below the top (listed, or the last line when
// it is not listed), the accepted set at most half of the legal moves.
export function recordOk(it, rec, { legalN = null, mineWin = null, g = null } = {}) {
  const lines = rec && rec.lines;
  if (!lines || !lines.length) return { ok: false, why: 'nolines' };
  const top = lines[0].win, six = lines.length >= 6 ? lines[5] : null;
  if (six && six.win >= top - X - 1e-9) return { ok: false, why: 'toomany' };
  const acc = acceptedOf(lines);
  if (!acc.length) return { ok: false, why: 'noaccept' };
  if (it.kind === 'punish') {
    if (top < 60) return { ok: false, why: 'weak' };
    const m = lines.find(l => same(l.uci, it.mine));
    const w = m ? m.win : mineWin == null ? null : Math.min(mineWin, six ? six.win : mineWin); // not listed: below the last line, and the stored line after his move says how far
    if (w == null) return { ok: false, why: 'nomine' };
    if (top - w <= 8) return { ok: false, why: 'ownmove' };
    return { ok: true };
  }
  if (g && recordWinner(g, it.ply, lines)) return { ok: false, why: 'winner' };
  if (it.tempt) {
    const t = lines.find(l => same(l.uci, it.tempt)), w = t ? t.win : (six ? six.win : null);
    if (w == null) return { ok: false, why: 'notempt' };
    if (top - w <= X || acc.some(u => same(u, it.tempt))) return { ok: false, why: 'temptok' };
  }
  if (legalN != null && acc.length * 2 > legalN) return { ok: false, why: 'half' };
  return { ok: true };
}
// the position that takes the place of one that cannot be used. lists: thunks of candidates, the best kind first; the first one that is ready
// (its record is at hand) wins, else, when a live check is still possible (`live`), the first candidate of all
export function pickSpare(lists, ready, live = true) {
  let first = null;
  for (const list of lists) { const L = list(), it = L.find(ready); if (it) return it; first ||= L[0] || null; }
  return live ? first : null;
}
export const legalCount = fen => { try { return new Chess(fen).moves().length; } catch (e) { return 0; } };

/* ---------- what to say about an item (facts only; the sentences are in js/convtext.js) ---------- */
// rec = the cached lines. -> { bestUci, answerSan?, ... } is built in the app from these numbers; here only the win numbers and the demo line.
export function convNumbers(g, it, rec) {
  const me = g.color, lines = rec.lines, top = lines[0].win;
  const m = lines.find(l => same(l.uci, it.mine));
  let before = top, after;
  if (m) after = m.win;
  else { // not listed: the stored lines say what his move led to
    const sa = g.ev[it.ply + 1] && g.ev[it.ply + 1].l.length ? winFor(g.ev[it.ply + 1].l[0], me) : null;
    before = winFor(g.ev[it.ply].l[0], me); after = sa;
  }
  const t = it.tempt ? lines.find(l => same(l.uci, it.tempt)) : null;
  return { top, before: Math.round(before), after: after == null ? null : Math.round(after), tempt: t ? { win: Math.round(t.win), exact: true } : (it.tempt && lines.length >= 6 ? { win: Math.round(lines[5].win), exact: false } : null) };
}

/* ---------- difficulty and rating ---------- */
// How hard an item is, as a rating: a bigger swing is easier to see; a quiet best move is harder; a control is 1500; a puzzle has its own.
export const convRating = it => it.src === 'pz' ? it.rating : it.kind === 'punish' ? Math.round(1900 - 8 * Math.min(Number.isFinite(it.swing) ? it.swing : 0, 60) + (it.label === 'quiet' ? 100 : 0)) : 1500;

// How many to offer as new: the punishments of the pool (`ids`) not asked yet, with one control, four at most. seen(id): it has a card.
export const punNewLeft = (ids, seen) => { const left = ids.filter(id => !seen(id)).length; return left ? Math.min(4, left + 1) : 0; };

// Pick up to n items: 2 punish : 1 control, the controls half tempting and half plain (one of each in a session of 6); what exists, no padding:
// with few punishments left the controls are fewer too.
// `taken` ids are never picked. pools = { punish: [item], fill?: [item], controlT: [item], controlP: [item] }. `fill` (punishments from puzzles)
// is used only for what `punish` (his own games) does not have.
export function pickConv(pools, n, { rnd = Math.random, taken = new Set() } = {}) {
  const sh = a => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
  const P = [...sh(pools.punish.filter(x => !taken.has(x.id))), ...(pools.fill || []).filter(x => !taken.has(x.id))], T = sh(pools.controlT.filter(x => !taken.has(x.id))), L = sh(pools.controlP.filter(x => !taken.has(x.id)));
  // fewer punishments than a full session holds: a control for every two of them (a session of one punishment is it and one control, of none: none)
  const nc = Math.min(Math.round(n / 3), T.length + L.length, Math.ceil(Math.min(P.length, n - Math.round(n / 3)) / 2)), np = n - nc, wantT = Math.ceil(nc / 2), wantP = nc - wantT;
  let ct = T.slice(0, wantT), cp = L.slice(0, wantP);
  if (ct.length < wantT) cp = L.slice(0, nc - ct.length); else if (cp.length < wantP) ct = T.slice(0, nc - cp.length);
  return sh([...P.slice(0, np), ...ct, ...cp]);
}

/* ---------- punishments from puzzles ---------- */
// His own games give few real punishments, so a session is filled from the bundled puzzles: a puzzle's first move is the mistake, the rest is the
// punishment. data/conv-pz.json (tools/make_punpz.mjs) holds the chosen ones: [puzzle id, fen before the mistake, "mistake reply ...", rating, kind,
// [[uci, win], ...] the engine's lines after the mistake]. A puzzle stands in the drill as a game of one move, so every screen reads it as it reads
// his own: gameId 'pz~<puzzle id>', ply 1, item id 'pun-pz~<puzzle id>-1' (a puzzle id has no '-', so idGame/idPly read it).
export const PZ_PREFIX = 'pz~';
export const PZ_KINDS = ['hanging', 'capture', 'check', 'quiet', 'mate'];
export const isPzGame = gameId => String(gameId).startsWith(PZ_PREFIX);
export const pzGameId = pid => PZ_PREFIX + pid;
export const pzPid = gameId => String(gameId).slice(PZ_PREFIX.length);
export const pzItemId = pid => convId(pzGameId(pid), 1);
// What a row says on the board: { g, color, opp, oppSan, answer, fenAfter, credit, proof (realPunish of the puzzle's own line, or null), kind } or
// null when its moves cannot be played. A line that ends in mate within MATE_IN moves is given to realPunish as a forced mate.
export function pzRead(row) {
  const [pid, fen, moves] = row, line = String(moves).split(' ');
  let c, fenAfter, oppSan, color, credit, first, san;
  try {
    c = new Chess(fen);
    const play = u => c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' });
    const m = play(line[0]); oppSan = m.san; credit = m.captured || ''; fenAfter = c.fen(); color = c.turn();
    first = play(line[1]); san = first.san;
    for (const u of line.slice(2)) play(u);
  } catch (e) { return null; }
  const pv = line.slice(1), n = Math.ceil(pv.length / 2), mate = c.isCheckmate() && pv.length % 2 === 1 && n <= MATE_IN;
  const l = { t: mate ? 'm' : 'c', v: (color === 'w' ? 1 : -1) * (mate ? n : 0), pv };
  const sw = first.captured ? swapOf(fenAfter, pv[0]) : null;
  const kind = mate || matesNow(fenAfter, pv[0]) ? 'mate' : /\+/.test(san) ? 'check' : sw && sw.net >= 2 ? 'hanging' : first.captured ? 'capture' : 'quiet';
  const g = { id: pzGameId(pid), color, startFen: fen, uci: [line[0]], san: [oppSan], ev: [{ l: [{ t: 'c', v: 0, pv: [line[0]] }] }, { l: [l] }] };
  // (worked out only when asked for, the dear part: the same question punShown asks when the answer is shown, so it is asked once)
  return { g, color, opp: line[0], oppSan, answer: pv[0], fenAfter, credit, kind, get proof() { return realPunish(fenAfter, pv.join(' '), l.t, l.v, credit); } };
}
// the drill item of a row, and its record ({ top, lines }: the form of data/conv-ok.json). null for a row that proves nothing. The app passes
// prove: false for the shipped file, every row of which tests/conv.test.mjs proves: proving a session's rows at once would stall a phone.
export function pzItem(row, { prove = true } = {}) {
  const r = pzRead(row); if (!r || (prove && !r.proof)) return null;
  const label = replyLabel(r.fenAfter, r.answer);
  return { id: pzItemId(row[0]), kind: 'punish', src: 'pz', pid: row[0], gameId: r.g.id, ply: 1, rating: row[3], answer: r.answer, opp: r.opp, oppSan: r.oppSan, mine: '', san: '', swing: 0, label, loose: looseOf(r.fenAfter, r.opp, r.answer) };
}
export const pzGame = row => { const r = pzRead(row); return r && r.g; };
export const pzRec = row => ({ top: row[5][0][1], lines: row[5].map(([uci, win]) => ({ uci, win })) });
// Up to n rows near `target` (his puzzle rating), in order of choice: within 150 points, then wider until there are n. Never one of `skip(pid)`.
// The kinds take turns, so a session is not all loose pieces; `have` (kinds already in it) come last in the turn.
export function pzChoose(rows, n, { target = 1500, skip = () => false, rnd = Math.random, have = [] } = {}) {
  const out = [], used = new Set(), count = PZ_KINDS.map(k => have.filter(x => x === k).length);
  if (n <= 0) return out;
  for (const band of [150, 300, 600, Infinity]) {
    const near = rows.filter(r => !used.has(r[0]) && (band === Infinity || Math.abs(r[3] - target) <= band) && !skip(r[0]));
    const byKind = PZ_KINDS.map((k, i) => near.filter(r => r[4] === i));
    while (out.length < n) {
      const open = PZ_KINDS.map((k, i) => i).filter(i => byKind[i].length);
      if (!open.length) break;
      const least = Math.min(...open.map(i => count[i])), turn = open.filter(i => count[i] === least), i = turn[Math.floor(rnd() * turn.length)];
      const [r] = byKind[i].splice(Math.floor(rnd() * byKind[i].length), 1);
      out.push(r); used.add(r[0]); count[i]++;
    }
    if (out.length >= n) break;
  }
  return out;
}

/* ---------- evidence totals (tools and tests) ---------- */
// His games at +3 or better on two of his moves, how they ended, and the opponent's blunders and his missed punishments (as classifyGame counts them).
export function convStats(games, clsOf) {
  let n = 0, won = 0, lost = 0, drawn = 0, oppBlunders = 0, missedPunish = 0;
  for (const g of games) {
    const c = clsOf(g); if (!g.ev || !c) continue;
    oppBlunders += c.oppBlunders || 0; missedPunish += c.missedPunish || 0;
    let k = 0;
    for (let i = 0; i < g.san.length; i++) {
      if (!g.ev[i] || !g.ev[i].l.length || ((i % 2 === 0) !== (g.color === 'w') && !g.startFen)) continue;
      const cp = cpOf(g.ev[i].l[0]) * (g.color === 'w' ? 1 : -1);
      if (cp >= 300) k++;
    }
    if (k >= 2) { n++; if (c.score === 1) won++; else if (c.score === 0) lost++; else drawn++; }
  }
  return { games: n, won, lost, drawn, oppBlunders, missedPunish };
}

// Real rook endings (#rookend): a position marked `off` in data/rookend.json cannot be held by any play (tools/check_rookend.mjs), so it is
// not asked. It keeps its place in the file: S.meta.rookDone saves indices.
export const rookNext = (all, done, after = -1) => all.findIndex((x, i) => i > after && !x.off && !done.has(i));
