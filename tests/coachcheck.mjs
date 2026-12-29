// A second reader of the coach's words (js/coachwords.js): it takes a position, a move, both engine lines and the sentences printed, reads every
// sentence back and proves it on the board, or says what is wrong with it. Its own code on purpose: nothing here is imported from js/, only the
// rules of chess. A sentence it cannot read is a failure. Used by tests/coachcheck.test.mjs, and by hand over thousands of positions.
import { Chess } from '../lib/chess.js';

const V = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }, LETTER = { pawn: 'p', knight: 'n', bishop: 'b', rook: 'r', queen: 'q', king: 'k' };
const foe = s => (s === 'w' ? 'b' : 'w'), file = q => q.charCodeAt(0) - 97, rank = (q, s) => (s === 'w' ? +q[1] : 9 - +q[1]);
const make = (c, u) => { try { return c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); } catch { return null; } };
const men = c => { const out = []; for (const row of c.board()) for (const p of row) if (p) out.push(p); return out; };
const balance = (c, s) => men(c).reduce((n, p) => n + (p.color === s ? V[p.type] : -V[p.type]), 0);
const passTurn = fen => { const f = fen.split(' '); f[1] = foe(f[1]); f[3] = '-'; try { const c = new Chess(f.join(' ')); const k = men(c).find(p => p.type === 'k' && p.color === foe(f[1])); return c.attackers(k.square, f[1]).length ? null : f.join(' '); } catch { return null; } };
const toMove = (fen, s) => (fen.split(' ')[1] === s ? fen : passTurn(fen));

// the best the side to move can do with captures and new queens, or by stopping: how much it wins from here
function calm(c, low, high, depth) {
  const stand = balance(c, c.turn()); if (stand >= high || depth > 7) return stand;
  let best = stand; low = Math.max(low, best);
  for (const m of c._moves({ legal: true }).filter(m => m.captured || m.promotion === 'q').sort((a, b) => (V[b.captured] || 0) - (V[a.captured] || 0) || V[a.piece] - V[b.piece])) {
    c._makeMove(m); const v = -calm(c, -high, -low, depth + 1); c._undoMove();
    if (v > best) best = v; low = Math.max(low, best); if (low >= high) break;
  }
  return best;
}
// what side `s` wins by capturing on `sq` if it is to move, both sides free to stop
function takeOn(fen, sq, s) {
  let f = toMove(fen, s); if (!f) { f = fen.split(' '); f[1] = s; f[3] = '-'; f = f.join(' '); } // (after a check: as if it had been dealt with elsewhere)
  const go = c => { let best = 0; for (const m of c._moves({ legal: true })) { const q = 'abcdefgh'[m.to & 15] + (8 - (m.to >> 4)); if (q !== sq || !m.captured) continue; c._makeMove(m); const v = V[m.captured] - go(c); c._undoMove(); best = Math.max(best, v); } return best; };
  return go(new Chess(f));
}
const mateIn1 = (fen, s) => { const f = toMove(fen, s); return !!f && new Chess(f).moves().some(m => m.endsWith('#')); };

const WINDOW = 14;
function walk(fen, moves) { const c = new Chess(fen), out = [{ fen }]; for (let i = 0; i < Math.min(moves.length, WINDOW + 4); i++) { const m = make(c, moves[i]); if (!m || (i >= WINDOW && !m.captured)) break; out.push({ fen: c.fen(), ...m, san: m.san }); } return out; }
// what the other side takes with the move just past the window
function retaken(z, who, u) { const m = u && z.turn() !== who ? make(new Chess(z.fen()), u) : null; return m && m.captured ? takeOn(z.fen(), m.to, foe(who)) : 0; }
// the most the other side can win, now to move, by taking a piece of `who` that captured in the line and has stood there since
const hanging = (line, z, who) => Math.max(0, ...line.map((m, i) => (m.captured && m.color === who && !line.slice(i + 1).some(n => n.from === m.to || n.to === m.to) ? takeOn(z.fen(), m.to, foe(who)) : 0)));
// a line with no quiet end: the most `me` can be down over its last two places, captures played out
const floor = (line, me) => { const from = balance(new Chess(line[0].fen), me); return Math.max(...line.slice(Math.max(1, line.length - 2)).flatMap(x => { const c = new Chess(x.fen), v = calm(c, -99, 99, 0); return [from - (c.turn() === me ? v : -v)]; })); };
// the last quiet place of a line, near its end, and what `me` has lost there: { k, net, lost: {p..q}, won: {p..q}, queened }. No such place: one
// where `who`, whom the line is good for, is to move, the other side has nothing to take back, and the rest of the line takes nothing back either.
function account(line, me, who, all) {
  // at the very end what `who` has there, with what he can still take if he is to move, and what he took with a piece that now stands to be taken. A larger count on the way was taken back.
  const z = new Chess(line.at(-1).fen), end = (z.turn() === who ? calm(z, -99, 99, 0) : balance(z, who)) - retaken(z, who, all[line.length - 1]), loose = z.turn() === who ? 0 : hanging(line, z, who), from = balance(new Chess(line[0].fen), who);
  // the line stops on a capture that is no recapture, and nobody has shown the answer to it: a piece taken so leaves no count, a pawn is not counted
  const e = line.at(-1), prior = line.slice(1, -1).filter(m => m.to === e.to || m.from === e.to).at(-1), open = !all[line.length - 1] && e.captured && e.color === who && !(prior && prior.captured && prior.to === e.to);
  if (open && V[e.captured] >= 3) return null;
  for (const strict of [true, false]) for (let k = line.length - 1; k >= Math.max(1, line.length - 5); k--) {
    const c = new Chess(line[k].fen); if (c.isCheck()) continue;
    if (!strict) {
      const f = passTurn(line[k].fen), left = balance(c, who);
      if (c.turn() !== who || !f || calm(new Chess(f), -99, 99, 0) > -left) continue;
      if (line.slice(k + 1).some(x => balance(new Chess(x.fen), who) < left)) continue;
    }
    if (strict && [line[k].fen, passTurn(line[k].fen)].some(f => f && calm(new Chess(f), -99, 99, 0) - balance(new Chess(f), f.split(' ')[1]) >= 1)) continue; // (a capture that wins something is left, for either side)
    if (open && k === line.length - 1) continue;
    if (men(c).some(p => p.type === 'p' && (strict || p.color !== who) && rank(p.square, p.color) === 7 && (q => !c.get(q) && !c.attackers(q, foe(p.color)).length)(p.square[0] + (p.color === 'w' ? 8 : 1)))) continue;
    const has = balance(c, who) - from; if (has > 0 && (has > end - from || (loose && has > balance(z, who) - from - loose && !(loose < 2 && has >= 3)))) continue; // (a pawn he may still lose does not undo a piece)
    const a = men(new Chess(line[0].fen)), b = men(c), n = (l, t, s) => l.filter(p => p.type === t && p.color === s).length, lost = {}, won = {};
    for (const t of 'pnbrq') { lost[t] = n(a, t, me) - n(b, t, me); won[t] = n(a, t, foe(me)) - n(b, t, foe(me)); }
    return { k, lost, won, net: [...'pnbrq'].reduce((s, t) => s + V[t] * (lost[t] - won[t]), 0), queened: line.slice(1, k + 1).some(m => m.promotion) };
  }
  return null;
}
// "a rook and two pawns for a queen", "a piece", "the exchange (a rook for a knight)", "material worth 3 pawns", "a queen's worth of material"
const COUNT = { a: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };
function readList(s) {
  const k = { p: 0, m: 0, r: 0, q: 0 };
  for (const part of s.split(/, | and /)) { const m = /^(a|two|three|four) (pawn|knight|bishop|rook|queen|piece)s?$/.exec(part); if (!m) return null; k[m[2] === 'piece' || m[2] === 'knight' || m[2] === 'bishop' ? 'm' : LETTER[m[2]]] += COUNT[m[1]]; }
  return k;
}
// does `words` say what the account holds? (lost, won: seen from the side that loses it) -> '' or what is wrong
function amountWrong(words, acc) {
  if (!acc) return 'an amount is named, but the line has no quiet end';
  const net = acc.net, L = acc.lost, W = acc.won;
  if (net < 1) return `an amount is named, but the line comes out at ${net}`;
  let m = /^material worth (a|\d+) pawns?$/.exec(words);
  if (m) { const n = COUNT[m[1]] || +m[1]; return n === net ? '' : `says ${n} pawns, the board says ${net}`; }
  if (acc.queened) return 'pieces are named in a line with a new queen';
  if (/^a queen's worth of material$/.test(words)) return net >= 9 ? '' : `the board says ${net} pawns`;
  if (/^a rook's worth of material$/.test(words)) return net >= 5 && net < 9 ? '' : `the board says ${net} pawns`;
  m = /^the exchange \((a rook) for (a knight|a bishop)\)$/.exec(words);
  const [x, y] = m ? [m[1], m[2]] : words.split(' for '), a = readList(x), b = y ? readList(y) : { p: 0, m: 0, r: 0, q: 0 };
  if (!a || !b) return `cannot read the amount "${words}"`;
  const lost = { p: L.p, m: L.n + L.b, r: L.r, q: L.q }, won = { p: W.p, m: W.n + W.b, r: W.r, q: W.q };
  for (const t of 'pmrq') { const c = lost[t] - won[t]; if (a[t] - b[t] !== c || (a[t] && b[t])) return `"${words}", but the board shows ${JSON.stringify(lost)} for ${JSON.stringify(won)}`; }
  return '';
}

const SAN = '((?:O-O(?:-O)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?)[+#]?)', SQ = '([a-h][1-8])', MAN = '(pawn|knight|bishop|rook|queen|king)';
const STAND = '(winning|clearly better|a bit better|about equal|a bit worse|clearly worse|losing)', ORDER = ['winning', 'clearly better', 'a bit better', 'about equal', 'a bit worse', 'clearly worse', 'losing'];
const GAIN = 'wins him (.+)';
const cp = (l, me) => (me === 'w' ? 1 : -1) * (l.t === 'm' ? Math.sign(l.v) * 10000 : l.v);
const word = (l, me) => { const v = cp(l, me); return ORDER[v >= 300 ? 0 : v >= 150 ? 1 : v >= 50 ? 2 : v > -50 ? 3 : v > -150 ? 4 : v > -300 ? 5 : 6]; };

// facts that a board either has or has not against `me`
const pawns = (c, s) => men(c).filter(p => p.type === 'p' && p.color === s).map(p => p.square);
const FACT = {
  doubled: (c, me, a, b) => a[0] === b[0] && a !== b && pawns(c, me).includes(a) && pawns(c, me).includes(b),
  isolated: (c, me, a) => pawns(c, me).includes(a) && !pawns(c, me).some(q => Math.abs(file(q) - file(a)) === 1),
  passed: (c, me, a) => pawns(c, foe(me)).includes(a) && !pawns(c, me).some(q => Math.abs(file(q) - file(a)) <= 1 && rank(q, foe(me)) > rank(a, foe(me))),
  outpost: (c, me, a) => { const n = c.get(a); return !!n && n.type === 'n' && n.color !== me && pawns(c, foe(me)).some(q => Math.abs(file(q) - file(a)) === 1 && rank(q, me) === rank(a, me) + 1) && !pawns(c, me).some(q => Math.abs(file(q) - file(a)) === 1 && rank(q, me) < rank(a, me)); },
  seventh: (c, me, a) => { const r = c.get(a); return !!r && r.type === 'r' && r.color !== me && rank(a, me) === 2; },
  cover: (c, me, a) => { const k = men(c).find(p => p.type === 'k' && p.color === me).square; return rank(k, me) === 1 && Math.abs(file(k) - file(a)) <= 1 && !pawns(c, me).some(q => q[0] === a[0]) && men(c).some(p => p.type === 'q' && p.color !== me); },
  pair: (c, me) => { const two = s => new Set(men(c).filter(p => p.type === 'b' && p.color === s).map(p => (file(p.square) + +p.square[1]) % 2)).size; return two(foe(me)) === 2 && men(c).filter(p => p.type === 'b' && p.color === me).length < 2; },
};
const canCastle = (fen, s) => (s === 'w' ? /[KQ]/ : /[kq]/).test(fen.split(' ')[2]);

// kind: 'why' (the retry is open) or 'better' (the move is kept). -> { wrong: [what is false or misleads], silent: a reason was there and is not said }
export function check({ fen, uci, me, mine, reply, kind, lines }) {
  const wrong = [], no = s => { wrong.push(s); }, him = foe(me), bad = walk(fen, [uci, ...(reply.pv || [])]), good = walk(fen, mine.pv);
  const start = new Chess(fen), after = new Chess(bad[1].fen), played = bad[1].san, best = good[1].san, y = bad[2] || {};
  const L = account(bad, me, him, [uci, ...(reply.pv || [])]), G = account(good, me, me, mine.pv), drop = (cp(mine, me) - cp(reply, me)) / 100, swing = L ? L.net - (G ? G.net : floor(good, me)) : null;
  const gone = l => l.findIndex((m, i) => i && m.color === him && m.promotion === 'q');
  const at = (k, l = bad) => new Chess(l[k].fen), mine1 = (c, man, sq) => { const p = c.get(sq); return !!p && p.color === me && p.type === LETTER[man]; }, his1 = (c, man, sq) => { const p = c.get(sq); return !!p && p.color === him && p.type === LETTER[man]; };
  // the piece of mine on `sq` after my move is taken there by one of his next moves (his first three), not moved or swapped before
  const falls = (sq, from = 2, l = bad) => { for (let k = from; k < l.length && k < from + 6; k++) { if (l[k].color === him && l[k].to === sq && l[k].captured) return k; if (l[k].from === sq || (l[k].to === sq && k > from)) return 0; } return 0; };
  const isReply = s => (s === y.san ? '' : no(`his best answer is ${y.san}, not ${s}`));
  const isPlayed = s => (s === played ? '' : no(`the move played is ${played}, not ${s}`));
  const lossOk = words => { const w = amountWrong(words, L); if (w) no(w); else if (swing === null || swing < 1) no(`the better line loses as much (${swing})`); else if (drop < 0.4) no(`the evaluation does not move (${drop})`); };
  const gainOk = words => { const g = G && { k: G.k, lost: G.won, won: G.lost, net: -G.net, queened: G.queened }, w = amountWrong(words, g); if (w) no(w); else if (swing === null || swing < 1) no('the move played wins as much'); else if (drop < 0.4) no(`the evaluation does not move (${drop})`); else if (g.net < 3 && balance(new Chess(good[g.k].fen), me) - cp(mine, me) / 100 > 1.25) no('the evaluation of the better line does not have it'); };
  const shared = sq => { if (good.some((x, i) => x.color === him && x.captured && V[x.captured] >= V[y.captured] && x.to === sq && !(good[i - 1].captured && good[i - 1].to === sq))) no(`${sq} falls in the better line too`); };
  // with no count beside it: he wins something there, more than the move took, and not after the better move
  const hangs = sq => {
    if (L && takeOn(after.fen(), sq, him) >= L.net - 1) major++; else minor++;
    if (takeOn(after.fen(), sq, him) < 1) no(`nothing is won on ${sq}`);
    if (lines.some(l => /^He captures it/.test(l))) return;
    const w = takeOn(after.fen(), sq, him), c = new Chess(good[1].fen), p = c.get(sq);
    if (bad[1].captured && V[bad[1].captured] >= w) no('he only takes back'); if (p && p.color === me && takeOn(c.fen(), sq, him) >= 1) no('so it is after the better move'); if (swing !== null && swing < (w >= 2 ? 0 : 1) && !(w >= 2 && drop >= w)) no(`the line comes out level (${swing})`);
  };
  let minor = 0, major = 0; // sentences that name a small point, and sentences that name what is lost
  const fact = (name, now, ...sq) => {
    minor++;
    const F = FACT[name], end = bad.length - 1;
    if (F(start, me, ...sq)) return no(`${name}: it was so before the move`);
    if (!F(at(end), me, ...sq)) return no(`${name}: not so at the end of the line`);
    const first = bad.findIndex((x, i) => i && F(at(i), me, ...sq));
    if (now ? first !== 1 : first < 2) no(`${name}: it comes at half-move ${first}`);
    if (good.some((x, i) => i && F(at(i, good), me, ...sq))) no(`${name}: the better line has it too`);
    if (L && L.net >= 1 && swing >= 1) no(`${name}: a small point, while the line loses ${L.net}`);
  };
  const attack = (s, man, sq, both) => {
    isReply(s); const c = at(2);
    if (!mine1(c, man, sq)) return no(`no ${man} of mine on ${sq}`);
    if (takeOn(c.fen(), y.to, me) >= 1) no(`${s} can simply be taken`);
    if (!both && V[y.captured] >= 3 && !(bad[1].captured && V[bad[1].captured] >= V[y.captured]) && !lines.some(l => /^The line/.test(l))) no(`${s} takes a piece: that is the point of it`);
    if (!c.attackers(sq, him).includes(y.to)) no(`${s} does not attack ${sq}`);
    if (mine1(after, man, sq) && after.attackers(sq, him).includes(y.from)) no(`${sq} was attacked by that piece already`);
    if (takeOn(c.fen(), sq, him) < 1) no(`nothing to win on ${sq}`);
    if (takeOn(after.fen(), sq, him) >= 1) no(`${sq} could be won before ${s}`);
  };
  const forks = (k, s, type, m1, q1, m2, q2) => {
    const x = bad[k]; if (!x || x.san !== s) return no(`${s} is not his move there`);
    const c = at(k); if (!mine1(c, m1, q1) || !mine1(c, m2, q2)) return no('a piece named in the fork is not there');
    if (type !== ({ n: 'knight fork', p: 'pawn fork' }[x.piece] || 'double attack')) no(`a ${x.piece} does not make a ${type}`);
    for (const q of [q1, q2]) if (!c.attackers(q, him).includes(x.to)) no(`${s} does not hit ${q}`);
    for (const [m, q] of [[m1, q1], [m2, q2]]) if (m !== 'king' && !falls(q, k + 2) && takeOn(c.fen(), q, him) < 1) no(`the ${m} on ${q} is defended`);
    if (takeOn(c.fen(), x.to, me) >= 1) no('the forking piece can be taken');
    if (falls(q1, k + 2) || falls(q2, k + 2)) return major++;
    minor++; // (both get away in the line: then it must be able to win either of them as it stands)
    if (k !== 2 || [q1, q2].some(q => takeOn(c.fen(), q, him) < 1)) no('neither forked piece is taken in the line');
  };
  // the quiet reasons: his line has a quiet end and so has the best one, no real material is lost in his, and the thing is nowhere in the best line
  const lastly = name => { minor++; if (!L) no(`${name}: his line has no quiet end`); if (!G) no(`${name}: the best line has no quiet end`); if (swing !== null && swing >= 1) no(`${name}: a small point, while the line loses ${swing}`); };
  const free = (c, s) => pawns(c, s).filter(p => !pawns(c, foe(s)).some(q => Math.abs(file(q) - file(p)) <= 1 && rank(q, s) > rank(p, s))), far = (c, s) => Math.max(1, ...free(c, s).map(p => rank(p, s)));
  // his pieces (no pawns) that the piece just moved to `to` hits and could win, and did not look at from where it came
  const hitBy = (before, m) => { const c = new Chess(m.after || m.fen); if (c.isCheck() || m.captured || takeOn(c.fen(), m.to, him) >= 1) return []; return men(c).filter(p => p.color === him && 'nbrq'.includes(p.type) && c.attackers(p.square, me).includes(m.to) && !before.attackers(p.square, me).includes(m.from) && takeOn(c.fen(), p.square, me) >= 1).map(p => p.square); };
  // the first half-move from which I am ahead of the start for good: after every full exchange of blows (a move and the next one) up to the quiet end
  const profitFrom = () => { const last = G ? G.k : good.length - 1, up = i => balance(at(i, good), me) - balance(start, me); let from = 0; for (let i = 1; i <= last; i++) { const j = Math.min(i + 1, last), v = good[i].color === me ? Math.min(up(i), up(j)) : good[i].captured ? Math.max(up(i), up(j)) : up(i); if (v < 1) from = i + 1; } return from; };
  // ---- the cause of a bad move. His answer, played with him to move instead of me: -> the board after it, or null
  const earlier = () => { const f = passTurn(fen); if (!f) return null; const c = new Chess(f), m = make(c, reply.pv[0]); return m ? { c, m } : null; };
  // and after the better move, on a board of its own
  const instead = () => { const c = new Chess(good[1].fen), m = y.san && make(c, reply.pv[0]); return m ? { c, m } : null; };
  // whether his answer still wins after the better move: not paid back on that square, nor by any capture of mine elsewhere
  const stillWins = () => { const g = instead(); if (!g) return false; const c = g.c; if (V[g.m.captured] || 0 ? V[g.m.captured] - takeOn(c.fen(), g.m.to, me) < 1 : takeOn(c.fen(), g.m.to, me) >= 1) return false; // (in check there is no stopping: every way out is tried)
    const v = c.isCheck() ? Math.max(-99, ...c.moves().map(u => { c.move(u); const r = -calm(c, -99, 99, 0); c.undo(); return r; })) : calm(c, -99, 99, 0); return v < balance(at(1, good), me); };
  // a man that falls in his line counts as what is lost, anything else as a small point
  const weigh = (sq, worth) => { if (L && (falls(sq, 2) || worth >= Math.max(1, L.net - 1))) major++; else minor++; };
  const wasHere = (s, sq) => { isReply(s); if (swing !== null && swing < 1 && !lines.some(l => /fork|double attack/.test(l))) no(`the line comes out level (${swing})`); const b = earlier(); if (!b) return no('he could not play it before the move'); if (!y.captured) return no(`${s} takes nothing`); if (sq !== y.to) return;
    const man = start.get(sq); if (!man || man.color !== me || man.type !== y.captured || uci.slice(2, 4) === sq) no('it was not there to take'); if (takeOn(passTurn(fen), sq, him) < 1 || takeOn(after.fen(), sq, him) < 1) no('it won nothing there before, or wins nothing now'); if (stillWins()) no('it wins after the better move too'); shared(sq); };
  // "he could already play s, attacking my man on sq": true before my move, true now, not true after the better one
  const wasThreat = (s, man, sq) => { isReply(s); const b = earlier(); if (!b) return no('he could not play it before the move'); const c = at(2);
    for (const [when, d] of [['before your move', b.c], ['now', c]]) { if (!mine1(d, man, sq)) return no(`no ${man} on ${sq} ${when}`); if (!d.attackers(sq, him).includes(y.to)) no(`${s} does not attack ${sq} ${when}`); if (takeOn(d.fen(), sq, him) < 1) no(`nothing to win on ${sq} ${when}`); if (takeOn(d.fen(), y.to, me) >= 1) no(`${s} can simply be taken ${when}`); }
    if (start.attackers(sq, him).includes(y.from) && takeOn(fen, sq, him) >= 1) no(`${sq} was under attack already`);
    const g = instead(); if (g && takeOn(g.c.fen(), y.to, me) < 1) { const moved = good[1].from === sq ? good[1].to : sq; if (mine1(g.c, man, moved) && g.c.attackers(moved, him).includes(y.to) && takeOn(g.c.fen(), moved, him) >= 1) no('it does the same after the better move'); } };
  // "my man on g cannot take back: it is pinned": it looks at the square, it may not move there, and without it my king would be in that piece's sight
  const stuck = (man, g, sq, p, by) => { isReply(y.san); const c = at(2);
    if (!y.captured || (sq && sq !== y.to)) return no('he takes nothing there'); if (!mine1(c, man, g) || !his1(c, p, by)) return no('a piece is not there'); if (c.isCheck()) no('it is check: the point is another');
    if (!c.attackers(y.to, me).includes(g)) no(`${g} does not look at ${y.to}`); if (c.moves({ verbose: true }).some(m => m.to === y.to)) no(`I can take back on ${y.to}`);
    const d = new Chess(c.fen()), king = men(d).find(q => q.type === 'k' && q.color === me).square; d.remove(g); if (!d.attackers(king, him).includes(by)) no(`${g} is not pinned by ${by}`);
    if (takeOn(after.fen(), y.to, him) < 1) no(`nothing is won on ${y.to}`); if (stillWins()) no('it wins after the better move too'); weigh(y.to, V[y.captured]); };
  // "your move helped him": his answer can not simply be taken, and it is check or newly hits a man it can win
  const gains = (x, s, man, sq) => { isPlayed(x); isReply(s); const c = at(2); if (takeOn(c.fen(), y.to, me) >= 1) no(`${s} can simply be taken`);
    if (!sq) { if (!c.isCheck()) no('it is no check'); major++; return; }
    if (!mine1(c, man, sq)) return no(`no ${man} on ${sq}`); if (!c.attackers(sq, him).includes(y.to) || takeOn(c.fen(), sq, him) < 1) no(`${s} does not threaten ${sq}`);
    // ("now it attacks" is false of a man the piece attacked before it moved, also when only its guard has gone since)
    if (after.attackers(sq, him).includes(y.from)) no(`${sq} was attacked by that piece already`);
    if (c.moves({ verbose: true }).some(m => m.from === sq && m.captured && V[m.captured] >= V[m.piece])) no(`the ${man} on ${sq} can take something as big`); weigh(sq, V[LETTER[man]]); };
  const evenTrade = () => { if (!bad[1].captured || V[bad[1].captured] !== V[bad[1].piece]) no('no even trade'); if (!y.captured || y.to !== bad[1].to) no('he does not take back there'); };
  // ---- what my piece was doing before it left. `heldOn`: the square of the man named as guarded (the second square of the first sentence)
  const heldOn = () => (/(?:was guarding|off from) your \w+ on ([a-h][1-8])/.exec(lines.join(' ')) || [])[1];
  // the squares strictly between two on one line (none when they are on no line)
  const path = (f, t) => { const df = file(t) - file(f), dr = +t[1] - +f[1], n = Math.max(Math.abs(df), Math.abs(dr)); return df && dr && Math.abs(df) !== Math.abs(dr) ? [] : Array.from({ length: n - 1 }, (_, i) => 'abcdefgh'[file(f) + Math.sign(df) * (i + 1)] + (+f[1] + Math.sign(dr) * (i + 1))); };
  const left = (man, a) => { if (a !== uci.slice(0, 2) || !mine1(start, man, a)) no(`my move does not take a ${man} from ${a}`); };
  // whether he ends the line's first six half-moves after his answer a pawn or more up on where it began
  const gains6 = () => { const u = bad.slice(3, 9).slice(-2).map((z, i) => balance(new Chess(z.fen), him) - balance(start, him)); return u.length === 2 && Math.min(...u) >= 1; };
  const guarded = (man, g, held, sq) => { left(man, g); major++; const t = uci.slice(2, 4);
    if (!mine1(start, held, sq) || sq === g || sq === t) return no(`no ${held} of mine stays on ${sq}`);
    if (!start.attackers(sq, me).includes(g) || after.attackers(sq, me).includes(t)) no(`${g} did not stop guarding ${sq}`);
    lostThere(held, sq); };
  // "my man on t shuts my piece on g off from sq": it lands between them, and the one on g looked there before and does not now
  const shuts = (man, t, long, g, sq) => { if (t !== uci.slice(2, 4) || !mine1(after, man, t)) no(`my move does not put a ${man} on ${t}`);
    if (g === uci.slice(0, 2) || g === t || !mine1(start, long, g) || !mine1(after, long, g) || !['bishop', 'rook', 'queen'].includes(long)) return no(`no ${long} of mine stays on ${g}`);
    if (!path(g, sq).includes(t)) no(`${t} is not between ${g} and ${sq}`);
    if (!start.attackers(sq, me).includes(g) || after.attackers(sq, me).includes(g)) no(`${g} was not shut off from ${sq}`);
    if (y.captured && 'brq'.includes(y.piece) && path(y.from, y.to).includes(uci.slice(0, 2))) no(`${y.san} was opened by the move leaving ${uci.slice(0, 2)}: that is the cause`);
    const k = men(after).find(p => p.type === 'k' && p.color === me).square, z = bad[4];
    if ('brq'.includes(y.piece) && at(2).isCheck() && z && z.captured && path(y.to, z.to).includes(k)) no(`${y.san} is a skewer: that is the cause`); };
  const shutGuard = (man, t, long, g, held, sq) => { major++; shuts(man, t, long, g, sq); if (!mine1(start, held, sq) || sq === uci.slice(0, 2) || sq === t) return no(`no ${held} of mine stays on ${sq}`); lostThere(held, sq); };
  const shutSquare = (man, t, long, g, sq) => { major++; shuts(man, t, long, g, sq); if (y.to !== sq || y.captured) return no(`he does not move to ${sq}`);
    const b = earlier(); if (!b) return no('he could not play it before the move'); if (!b.c.moves({ verbose: true }).some(m => m.from === g && m.to === sq) || takeOn(b.c.fen(), sq, me) < 1) no(`before the move the ${long} could not take there and gain`); };
  // the man that was guarded or covered before is won now: not before, not after the better move, and he takes it by his second move
  const lostThere = (held, sq) => { if (takeOn(after.fen(), sq, him) < 1) no(`nothing is won on ${sq} now`); const was = passTurn(fen); if (was && takeOn(was, sq, him) >= 1) no(`${sq} could be won before`);
    if (takeOn(good[1].fen, sq, him) >= 1) no('so it can after the better move');
    const k = [2, 4].find(k => bad[k] && bad[k].color === him && bad[k].captured && bad[k].to === sq); if (!k) return no(`he does not take it by his second move`);
    const back = bad[k + 1]; if (back && back.captured && back.to === sq && V[bad[k].piece] >= V[bad[k].captured]) no(`the man on ${sq} is only traded`);
    if (bad.slice(2, k).some(z => z.from === sq || z.to === sq)) no('something else happened on that square first'); if (!gains6()) no('he does not end up ahead'); };
  const stood = (man, a, his, f) => { left(man, a); major++; if (!his1(start, his, f) || y.from !== f || !'qrbp'.includes(y.piece)) return no(`${y.san} is no move of a ${his} from ${f}`);
    const df = file(y.to) - file(f), dr = +y.to[1] - +f[1], n = Math.max(Math.abs(df), Math.abs(dr)), path = Array.from({ length: n - 1 }, (_, i) => 'abcdefgh'[file(f) + Math.sign(df) * (i + 1)] + (+f[1] + Math.sign(dr) * (i + 1)));
    if ((df && dr && Math.abs(df) !== Math.abs(dr)) || !path.includes(a)) no(`${a} is not in its way`);
    const was = passTurn(fen); if (!was || make(new Chess(was), reply.pv[0])) no('he could play it before'); };
  // ---- a missed chance. The move played loses nothing: he can win nothing at once, and in his line my count is never down after a move of mine
  // (a capture that is followed by the loss of something else is not level: what is in hand after his recapture stays in hand)
  const level = () => { const from = balance(start, me), l = bad.slice(0, 9), hand = balance(at(bad[1] && bad[1].captured && bad[1].to === uci.slice(2, 4) ? 2 : 1), me);
    if (uci.slice(2, 4) && start.get(uci.slice(2, 4)) && l.some((x, i) => i >= 2 && i % 2 === 0 && balance(at(i + 1), me) < hand)) return false; return -calm(new Chess(after.fen()), -99, 99, 0) >= from && l.every((x, i) => i % 2 === 0 || balance(at(i), me) >= from) && balance(at(l.length - 1), me) >= from && !(L && L.net >= 1 && swing >= 1); };
  // the best line wins it soon: up by my third move at the latest, and up from there on
  const soon = () => { const from = balance(start, me), g = good.slice(1, 9).map((x, i) => balance(at(i + 1, good), me) - from), k = g.findIndex((_, i) => g.slice(i).every(v => v >= 1)); return k >= 0 && k <= 4; };
  const caught = l => { const at0 = new Map(men(start).map(p => [p.square, p.square])), got = [];
    for (const x of l.slice(1, 9)) { if (x.captured) { const q = x.flags.includes('e') ? x.to[0] + x.from[1] : x.to; if (x.color === me) got.push({ id: at0.get(q), v: V[x.captured] }); at0.delete(q); } at0.set(x.to, at0.get(x.from)); at0.delete(x.from); }
    if (l !== good || !got.length) return new Set(got.map(g => g.id));
    return new Set([got[0].id, got.slice(0, 3).sort((a, b) => b.v - a.v)[0].id]); };
  const choice = () => { if (new Set(start.moves({ verbose: true }).filter(m => m.captured || /[+#]/.test(m.san)).map(m => m.from + m.to)).size - (start.moves({ verbose: true }).some(m => m.from + m.to === uci.slice(0, 4) && (m.captured || /[+#]/.test(m.san))) ? 1 : 0) < 2) no('only one capture or check is there: it gives the better move away'); };
  const missed = () => { major++; const m = good[1], free = m.captured && takeOn(fen, m.to, me) >= V[m.captured] ? V[m.captured] : 0, won = Math.max(G ? -G.net : 0, free);
    if (won < 1) no('nothing is won in the best line'); if (!soon()) no('the win does not come by my third move'); if (!level()) no(`${played} does lose material`);
    if (drop > won + 1.5) no(`a win of ${won} does not explain a loss of ${drop}`);
    const has = balance(at(Math.min(bad.length, 9) - 1), me) - balance(start, me); if (has >= 1 && has >= won - 1) no(`the move played gets as much (${has})`);
    const also = [...caught(good)].filter(q => caught(bad).has(q)); if (also.length) no(`the line after ${played} takes the man on ${also.join(' and ')} too: it was not missed`); if (m.captured && m.to === uci.slice(2, 4)) no('the move played takes it too'); if (mine.t === 'm' || reply.t === 'm') no('there is a mate about'); };
  // a skewer: his line piece hits mine on `a` with the lesser one on `b` behind it; the front one moves and the other falls
  const skewer = (s, s2, front, a, back, b) => { isPlayed(s); isReply(s2); major++; const c = at(2);
    if (!'qrb'.includes(y.piece) || !mine1(c, front, a) || !mine1(c, back, b)) return no('a piece of the skewer is not there');
    if (back === 'pawn' || !(front === 'king' || V[LETTER[front]] > V[LETTER[back]])) no('no skewer: the piece in front is not the bigger one');
    if (!path(y.to, b).includes(a) || path(y.to, b).some(q => q !== a && c.get(q)) || !c.attackers(a, him).includes(y.to)) no(`${a} and ${b} are not on one line from ${y.to}`);
    if (y.piece === 'r' ? y.to[0] !== a[0] && y.to[1] !== a[1] : y.piece === 'b' && (y.to[0] === a[0] || y.to[1] === a[1])) no('it does not move that way');
    if (takeOn(c.fen(), y.to, me) >= 1) no(`${s2} can simply be taken`); if (!bad[3] || bad[3].from !== a) no('the piece in front does not move away');
    const z = bad[4]; if (!z || z.from !== y.to || z.to !== b || z.captured !== LETTER[back]) no('the one behind does not fall');
    if (!L || L.net < 1) no('and the line wins him nothing');
    const g = instead(); if (g && path(g.m.to, b).includes(a) && mine1(g.c, front, a) && mine1(g.c, back, b) && g.c.attackers(a, him).includes(g.m.to) && takeOn(g.c.fen(), g.m.to, me) < 1) no('it is a skewer after the better move too'); };
  // his answer through the square my piece left: he may stand there, and it brings him something
  // ("now he can": not said of an answer he plays against the better move too, taking as much)
  const comesToo = () => { const z = good[2]; if (z && z.from === y.from && z.to === y.to && (V[z.captured] || 0) >= (V[y.captured] || 0)) no(`he plays ${y.san} against the better move too`); };
  const opening = () => { comesToo(); if (!lines.some(l => /standing in the way/.test(l))) no('what opened?'); if (y.to === uci.slice(2, 4)) no('it lands on my move'); const c = at(2), back = takeOn(c.fen(), y.to, me) >= 1;
    if (back && !(c.isCheck() && y.captured && V[y.captured] >= V[y.piece])) no(`${y.san} can simply be taken`);
    if (back && y.piece === 'q' && y.captured === 'q' && !gains6()) no('an even queen trade');
    if (!gains6() && !c.isCheck() && !men(c).some(p => p.color === me && c.attackers(p.square, him).includes(y.to) && takeOn(c.fen(), p.square, him) >= 1)) no('it brings him nothing'); };
  const threatens = (man, sq) => { const c = at(2); if (!mine1(c, man, sq)) return no(`no ${man} on ${sq}`); if (!c.attackers(sq, him).includes(y.to) || takeOn(c.fen(), sq, him) < 1) no(`${y.san} does not threaten ${sq}`);
    if (after.attackers(sq, him).includes(y.from) && takeOn(after.fen(), sq, him) >= 1) no(`${sq} could be won before ${y.san}`); };
  const watched = (man, a, sq) => { left(man, a); major++; if (y.to !== sq || y.captured) return no(`he does not move to ${sq}`); if (!start.attackers(sq, me).includes(a) || after.attackers(sq, me).includes(uci.slice(2, 4))) no(`${a} did not stop guarding ${sq}`);
    const b = earlier(); if (!b) return no('he could not play it before the move'); if (!b.c.moves({ verbose: true }).some(m => m.from === a && m.to === sq) || takeOn(b.c.fen(), sq, me) < 1) no(`before the move the ${man} could not take there and gain`); };
  const landing = s => { isReply(s); comesToo(); if (!lines.some(l => /was guarding [a-h]|off from [a-h]/.test(l))) no('safe since when?'); if (takeOn(at(2).fen(), y.to, me) >= 1) no(`${s} can simply be taken`); };
  const blocked = () => { if (!after.isCheck() || y.captured || y.piece === 'k') no('no check is blocked'); };
  const chased = man => { const s = uci.slice(0, 2), t = uci.slice(2, 4); if (man === 'pawn' || !his1(after, man, y.from) || y.captured) return no(`no ${man} of his is chased`);
    if (!after.attackers(y.from, me).includes(t) || start.attackers(y.from, me).includes(s)) no('the move does not start the attack'); const now = passTurn(bad[1].fen), was = passTurn(fen);
    if (!now || takeOn(now, y.from, me) < 1) no(`the ${man} could not be won`); if (was && takeOn(was, y.from, me) >= 1) no(`the ${man} could be won before`); };
  const T = [
    [`^${SAN} is an even trade, but he takes back with ${SAN}, and now his ${MAN} attacks your ${MAN} on ${SQ}\\.$`, (x, s, p, man, sq) => { evenTrade(); if (!his1(at(2), p, y.to)) no(`no ${p} of his there`); gains(x, s, man, sq); }],
    [`^${SAN} is an even trade, but he takes back with check: ${SAN}\\.$`, (x, s) => { evenTrade(); gains(x, s); }],
    [`^${SAN} is an even trade, but he takes back with ${SAN}\\.$`, (x, s) => { evenTrade(); isPlayed(x); isReply(s); }],
    [`^${SAN} is check, but he blocks it with ${SAN}, and that attacks your ${MAN} on ${SQ}\\.$`, (x, s, man, sq) => { blocked(); gains(x, s, man, sq); }],
    [`^${SAN} is check, but he blocks it with ${SAN}\\.$`, (x, s) => { blocked(); isPlayed(x); isReply(s); }],
    [`^${SAN} attacks his ${MAN}, but it moves with gain: ${SAN} attacks your ${MAN} on ${SQ}\\.$`, (x, p, s, man, sq) => { chased(p); gains(x, s, man, sq); }],
    [`^${SAN} attacks his ${MAN}, but it moves with gain: ${SAN} is check\\.$`, (x, p, s) => { chased(p); gains(x, s); }],
    [`^${SAN} attacks his ${MAN}, but it moves with gain: ${SAN}\\.$`, (x, p, s) => { chased(p); isPlayed(x); isReply(s); }],
    [`^Your ${MAN} on ${SQ} was guarding your ${MAN} on ${SQ}\\.$`, (man, g, held, sq) => guarded(man, g, held, sq)],
    [`^Your ${MAN} on ${SQ} shuts your ${MAN} on ${SQ} off from your ${MAN} on ${SQ}\\.$`, (man, t, long, g, held, sq) => shutGuard(man, t, long, g, held, sq)],
    [`^Your ${MAN} on ${SQ} shuts your ${MAN} on ${SQ} off from ${SQ}\\.$`, (man, t, long, g, sq) => shutSquare(man, t, long, g, sq)],
    [`^After ${SAN}, ${SAN} is a skewer: it hits your ${MAN} on ${SQ}, and your ${MAN} on ${SQ} is behind it\\.$`, (...a) => skewer(...a)],
    [`^${SAN} loses no material, but there was something to win here: look at the captures and checks first\\.$`, s => { isPlayed(s); if (kind !== 'why') no('a hint after the retry'); if (!good[1].captured && !/\+/.test(best)) no('the best move is no capture and no check'); choice(); missed(); }],
    [`^${SAN} loses no material, but there was something to win here\\.$`, s => { isPlayed(s); if (kind !== 'why') no('a hint after the retry'); missed(); }],
    [`^${SAN} loses no material, but there was something to win here, and it starts with a quiet move\\.$`, s => { isPlayed(s); if (kind !== 'why') no('a hint after the retry'); if (good[1].captured || /[+#]/.test(best)) no('the best move is a capture or a check'); missed(); }],
    [`^You missed ${SAN}: it wins (.+)\\.$`, (s, w) => { isBest(s); missed(); const g = G && { k: G.k, lost: G.won, won: G.lost, net: -G.net, queened: G.queened }, bad1 = amountWrong(w, g); if (bad1) no(bad1); }],
    [`^You missed ${SAN}: it takes his ${MAN}\\.$`, (s, man) => { isBest(s); missed(); if (good[1].captured !== LETTER[man] || takeOn(fen, good[1].to, me) < V[LETTER[man]]) no('it does not simply take it'); }],
    [`^${SAN} itself loses no material\\.$`, s => { isPlayed(s); if (!lines.some(l => /^You missed/.test(l))) no('beside what?'); if (!level()) no(`${s} does lose material`); }],
    [`^Now ${SAN} takes it\\.$`, s => { isReply(s); if (!y.captured || y.to !== heldOn()) no('that is not the man it takes'); }],
    [`^Now ${SAN} wins (.+)\\.$`, (s, w) => { isReply(s); if (!y.captured || y.to !== heldOn()) no('that is not the man it takes'); lossOk(w); }],
    [`^Now he can take it: ${SAN} first, then ${SAN}\\.$`, (s, t) => { isReply(s); const z = bad[4]; if (!z || z.san !== t || !z.captured || z.to !== heldOn()) no('it does not take it then'); else if (!after.moves({ verbose: true }).some(m => m.from === z.from && m.to === z.to)) no('he cannot take it yet'); }],
    [`^Your ${MAN} on ${SQ} was standing in the way of his ${MAN} on ${SQ}\\.$`, (man, a, his, f) => stood(man, a, his, f)],
    [`^Now he can play ${SAN}\\.$`, s => { isReply(s); opening(); }],
    [`^Now he can play ${SAN}, taking your ${MAN}\\.$`, (s, p) => { isReply(s); opening(); if (y.captured !== LETTER[p]) no(`he takes no ${p}`); }],
    [`^Now he can play ${SAN}, taking your ${MAN} and attacking your ${MAN} on ${SQ}\\.$`, (s, p, man, sq) => { isReply(s); opening(); if (y.captured !== LETTER[p]) no(`he takes no ${p}`); threatens(man, sq); }],
    [`^Now he can play ${SAN}, and it attacks your ${MAN} on ${SQ}\\.$`, (s, man, sq) => { isReply(s); opening(); threatens(man, sq); }],
    [`^Now he can play ${SAN}, and the line wins him (.+)\\.$`, (s, w) => { isReply(s); if (lines.some(l => /was guarding [a-h]|off from [a-h]/.test(l))) landing(s); else opening(); lossOk(w); }],
    [`^Your ${MAN} on ${SQ} was guarding ${SQ}\\.$`, (man, a, sq) => watched(man, a, sq)],
    [`^Now ${SAN} is safe for him, with check\\.$`, s => { landing(s); if (!at(2).isCheck()) no('it is no check'); }],
    [`^Now ${SAN} is safe for him, and it attacks your ${MAN} on ${SQ}\\.$`, (s, man, sq) => { landing(s); threatens(man, sq); }],
    [`^${SAN} was already possible before your move\\.$`, s => { wasHere(s, y.to); weigh(y.to, V[y.captured]); }],
    [`^He could already play ${SAN} before your move, attacking your ${MAN} on ${SQ}\\.$`, (s, man, sq) => { wasThreat(s, man, sq); weigh(sq, V[LETTER[man]]); }],
    [`^He could already play ${SAN} before your move, and ${SAN} does nothing about it\\.$`, (s, t) => { isReply(s); isPlayed(t); const b = earlier(); if (!b) return no('he could not play it before the move');
      const c = at(2), hit = men(c).filter(q => q.color === me && q.type !== 'k' && c.attackers(q.square, him).includes(y.to) && takeOn(c.fen(), q.square, him) >= 1);
      const old = hit.filter(q => { const n = b.c.get(q.square); return n && n.color === me && n.type === q.type && b.c.attackers(q.square, him).includes(y.to); });
      if (!old.length) return no('it did not do this before the move'); weigh(old[0].square, Math.max(...old.map(q => V[q.type]))); }],
    [`^It is a (knight fork|pawn fork|double attack): it hits your ${MAN} on ${SQ} and ${MAN} on ${SQ}\\.$`, (f, m1, q1, m2, q2) => { const was = lines.some(l => /already (play|possible)/.test(l)); if (!was && !lines.some(l => /takes back with|moves with gain|blocks it with/.test(l))) no('it hangs in the air'); forks(2, y.san, f, m1, q1, m2, q2);
      const b = was && earlier(); if (b) for (const q of [q1, q2]) if (!b.c.attackers(q, him).includes(y.to)) no(`${q} was not in the fork before your move`); }],
    [`^${SAN} does nothing about it\\.$`, s => { isPlayed(s); if (!lines.some(l => /already/.test(l))) no('about what?'); }],
    [`^He answers ${SAN}\\.$`, s => { isReply(s); if (!lines.some(l => /cannot take back/.test(l))) no('and what of it is not said'); }],
    [`^Your ${MAN} on ${SQ} cannot take back: it is pinned to your king by his ${MAN} on ${SQ}\\.$`, (man, g, p, by) => stuck(man, g, null, p, by)],
    [`^Your ${MAN} on ${SQ} cannot take back on ${SQ}: it is pinned to your king by his ${MAN} on ${SQ}\\.$`, (man, g, sq, p, by) => stuck(man, g, sq, p, by)],
    [`^${SAN} is stalemate: the game is drawn\\.$`, s => { isPlayed(s); if (!after.isStalemate()) no('no stalemate'); major++; }],
    [`^After ${SAN} neither side can mate: the game is drawn\\.$`, s => { isPlayed(s); if (!after.isInsufficientMaterial()) no('there is enough to mate'); major++; }],
    [`^${SAN} allows (checkmate|a back-rank mate): ${SAN}\\.$`, (s, w, m) => { isPlayed(s); major++; const c = at(1); let r = null; try { r = c.move(m); } catch { /* not legal */ } if (!r || !c.isCheckmate()) return no(`${m} is not mate`); const k = men(c).find(p => p.type === 'k' && p.color === me).square; if (w !== 'checkmate' && (rank(k, me) !== 1 || !'rq'.includes(r.promotion || r.piece) || rank(r.to, me) !== 1)) no('not a back-rank mate'); }],
    [`^${SAN} allows mate in (\\d+): ${SAN} starts it\\.$`, (s, n, m) => { isPlayed(s); isReply(m); major++; if (reply.t !== 'm' || cp(reply, me) > 0 || Math.abs(reply.v) !== +n) no('the engine has no such mate'); if (mine.t === 'm' && cp(mine, me) < 0) no('he had a mate anyway'); }],
    [`^${SAN} misses a (checkmate in one|forced mate)\\.$`, (s, w) => { isPlayed(s); major++; if (mine.t !== 'm' || cp(mine, me) < 0 || (w[0] === 'c' && Math.abs(mine.v) !== 1)) no('there was no such mate'); if (reply.t === 'm' && cp(reply, me) > 0) no('the mate is still there'); }],
    [`^He answers ${SAN}, and his pawn becomes a queen\\.$`, s => { isReply(s); queens(2); }],
    [`^After ${SAN}, he answers ${SAN}, and his pawn becomes a queen\\.$`, (s, t) => { isPlayed(s); isReply(t); queens(2); }],
    [`^After ${SAN}, he gets a new queen: ${SAN}, then ${SAN}\\.$`, (s, t, u) => { isPlayed(s); isReply(t); if (!bad[4] || bad[4].san !== u) no(`${u} does not follow`); queens(4); }],
    [`^In the line after ${SAN}, his pawn gets through and becomes a queen: ${SAN}\\.$`, (s, u) => { isPlayed(s); const k = gone(bad); if (k < 0 || bad[k].san !== u) no(`${u} is not there`); queens(k); }],
    [`^There was something to win here: look at the captures and checks first\\.$`, () => { major++; if (kind !== 'why') no('a hint after the retry'); if (!good[1].captured && !/\+/.test(best)) no('the best move is no capture and no check'); choice(); const m = good[1], simply = m.captured && drop >= 1 && uci.slice(2, 4) !== m.to && takeOn(fen, m.to, me) >= V[m.captured] && balance(at(good.length - 1, good), me) - balance(start, me) >= 1; if (!simply && (!G || -G.net < 1 || swing < 1)) no(`nothing is won in the best line (${G && -G.net}, ${swing})`); if (L && L.net >= 1 && swing >= 1 && lines.length === 1 && drop >= 0.4 && Math.abs(L.net) <= drop + 2) no(`the line also loses ${L.net}, unsaid`); }],
    ['^There was something to win here\\.$', () => { major++; if (kind !== 'why') no('a hint after the retry'); if (!G || -G.net < 1 || swing < 1) { const m = good[1]; if (!m.captured || takeOn(fen, m.to, me) < V[m.captured]) no('nothing is won in the best line'); } }],
    ['^There was something to win here, and it starts with a quiet move, not with a capture or a check\\.$', () => { major++; if (kind !== 'why') no('a hint after the retry'); if (good[1].captured || /[+#]/.test(best)) no('the best move is a capture or a check'); if (bad[1].captured && good.some((x, i) => i && x.color === me && x.to === bad[1].to && x.captured === bad[1].captured)) no('the move played takes the same piece'); const won = G ? -G.net : 0; if (won < 1 || swing === null || swing < 1) no(`nothing is won in the best line (${won}, ${swing})`); if (won < 3 && drop > won + 2.5) no(`a win of ${won} does not explain a loss of ${drop}`); if (won < 3 && G && balance(at(G.k, good), me) - cp(mine, me) / 100 > 1.25) no('the evaluation of the best line does not have it'); if (L && L.net >= 1 && L.net > won) no(`the line loses more (${L.net})`); if (cp(reply, me) <= -50) no('he stands worse after the move: what it allows is the point'); const late = profitFrom(); if (late > 8) no(`the win comes at half-move ${late}`); }],
    ['^There was something to win here, and no capture or check starts it: look for a move that attacks one of his pieces\\.$', () => { T.find(t => /quiet move, not with/.test(t[0]))[1](); if (!hitBy(start, good[1]).length) no('the best move attacks no piece'); if (start.moves({ verbose: true }).filter(m => hitBy(start, m).length).length < 2) no('only one move fits: it gives the better move away'); }],
    ['^There was a move here that gains time: it attacks one of his pieces, and he has to spend a move on it\\.$', () => { minor++; if (kind !== 'why') no('a hint after the retry'); const z = good[2] || {}, t = hitBy(start, good[1]); if (!t.includes(z.from) || z.captured || /[+#]/.test(z.san)) return no('his next move is not a piece that gets away'); if (good.slice(3).some(m => m.color === him && m.to === z.from)) no('the piece goes back there'); if (hitBy(start, bad[1]).length) no('the move played attacks a piece too'); if (good[1].piece === 'k') no('a king that attacks'); if (bad.some((b, i) => i > 1 && b.color === me && b.to === good[1].to && b.piece === good[1].piece)) no('the same move comes later in his line'); if (start.moves({ verbose: true }).filter(m => hitBy(start, m).length).length < 2) no('only one move fits: it gives the better move away'); }],
    [`^In the line after ${SAN}, your king comes under fire: he gives check with ${SAN} and (then|later) with ${SAN}\\.$`, (s, a, w, b) => { isPlayed(s); minor++; const n = Math.min(bad.length, good.length), c = l => l.map((m, i) => i).filter(i => i && i < n && l[i].color === him && at(i, l).isCheck()), k = c(bad); if (drop < 2) no(`the checks cost him only ${drop}`); if (k.length < 2 || bad[k[0]].san !== a || bad[k[1]].san !== b) return no('those are not his checks'); if ((w === 'then') !== (k[1] === k[0] + 2)) no('then or later'); if (c(good).length) no('he checks in the best line too'); if (k.slice(0, 2).some(i => bad[i + 1] && bad[i + 1].to === bad[i].to)) no('the piece that checks is taken'); if (k.slice(0, 2).some(i => { const j = Math.min(i + 1, bad.length - 1); return !men(at(j)).some(p => p.type === 'q' && p.color === him); })) no('his queen is gone: no attack'); if (swing !== null && swing >= 1) no('the line loses material'); }],
    [`^In the line after ${SAN}, his passed pawn gets as far as ${SQ}\\.$`, (s, sq) => { isPlayed(s); lastly('passed pawn'); const e = at(bad.length - 1); if (!free(e, him).includes(sq)) return no('no passed pawn there'); if (rank(sq, him) < 6 || start.get(sq)?.type === 'p' && start.get(sq).color === him) no('it is not far, or was there before'); if (takeOn(e.fen(), sq, me) >= 1) no('it can be taken'); if (good.some((x, i) => i && far(at(i, good), him) > rank(sq, him) - 2)) no('one gets nearly as far in the best line'); if (good.some((x, i) => { const p = i && at(i, good).get(sq); return p && p.type === 'p' && p.color === him; })) no('a pawn of his gets there in the best line too'); }],
    ['^There was a chance here to get a passed pawn going: in the best line it reaches your (sixth|seventh) rank\\.$', w => { lastly('my passed pawn'); if (kind !== 'why') no('a hint after the retry'); const r = { sixth: 6, seventh: 7 }[w], e = at(good.length - 1, good); if (far(e, me) !== r) no(`it reaches ${far(e, me)}`); if (!free(e, me).some(p => rank(p, me) === r && takeOn(e.fen(), p, him) < 1)) no('it can be taken there'); if (bad.some((x, i) => i && far(at(i), me) > r - 2)) no('one gets nearly as far after the move played'); if (good[1].piece === 'p' && free(start, me).includes(good[1].from) && free(start, me).length < 2) no('it gives the better move away'); }],
    [`^The line ${GAIN}\\.$`, w => { major++; lossOk(w); }],
    [`^After ${SAN}, his line ${GAIN}\\.$`, (s, w) => { isPlayed(s); major++; lossOk(w); }],
    [`^His best answer is ${SAN}, and the line that follows ${GAIN}\\.$`, (s, w) => { isReply(s); major++; lossOk(w); }],
    [`^He captures it with ${SAN}, and the line ${GAIN}\\.$`, (s, w) => { isReply(s); major++; const p = / on ([a-h][1-8]) /.exec(lines[0] || ''), sq = heldOn() || (p && p[1]); if (!sq || !y.captured || y.to !== sq) no('that is not the piece he takes'); lossOk(w); }],
    [`^After ${SAN}, your ${MAN} on ${SQ} can be taken\\.$`, (s, man, sq) => { isPlayed(s); if (!mine1(after, man, sq)) no(`no ${man} on ${sq}`); if (y.to !== sq || !y.captured) no(`${y.san} does not take it`); if (sq === bad[1].to && V[bad[1].captured] >= V[y.captured]) no('he only takes back'); hangs(sq); if (kind === 'why' && lines.length < 2) no('and what comes of it is not said'); shared(sq); }],
    [`^Your ${MAN} on ${SQ} was already under attack, and ${SAN} didn't deal with it\\.$`, (man, sq, s) => { isPlayed(s); if (!mine1(start, man, sq) || !mine1(after, man, sq) || uci.slice(2, 4) === sq) no(`no ${man} on ${sq}`); if (takeOn(fen, sq, him) < 1) no('it was not under attack'); if (y.to !== sq || !y.captured) no(`${y.san} does not take it`); hangs(sq); shared(sq); }],
    [`^After ${SAN}, ${SAN} is a (knight fork|pawn fork|double attack): it hits your ${MAN} on ${SQ} and ${MAN} on ${SQ}\\.$`, (s, f, ...r) => { isPlayed(s); forks(2, f, ...r); }],
    [`^In the line after ${SAN}, ${SAN} is a (knight fork|pawn fork|double attack): it hits your ${MAN} on ${SQ} and ${MAN} on ${SQ}\\.$`, (s, f, ...r) => { isPlayed(s); forks(bad.findIndex((x, i) => i > 2 && x.san === f && x.color === him), f, ...r); }],
    [`^After ${SAN}, ${SAN} (traps|pins) your ${MAN} on ${SQ}( to your king)?\\.$`, (s, t, v, man, sq, k) => { isPlayed(s); isReply(t); major++; const c = at(2); if (!mine1(c, man, sq)) return no(`no ${man} on ${sq}`);
      const sold = v === 'traps' && bad[4] && bad[3].from === sq && bad[3].captured && bad[4].captured && bad[4].to === bad[3].to; if (!sold && !falls(sq, 4)) no('it does not fall in the line'); if (v === 'pins') return pinned(c, sq, 'king');
      for (const m of c.moves({ verbose: true })) if (m.from === sq) { const d = new Chess(m.after); if (!d.isCheckmate() && takeOn(m.after, m.to, him) < 1 && !m.captured) no(`it can go to ${m.to}`); } }],
    [`^He answers ${SAN}, pinning your ${MAN} on ${SQ} to your ${MAN}\\.$`, (s, man, sq, b) => { isReply(s); major++; const c = at(2); if (!mine1(c, man, sq)) return no(`no ${man} on ${sq}`); pinned(c, sq, b); if (!falls(sq, 4)) no('the pinned piece does not fall in the line'); }],
    [`^(?:After ${SAN}, he|He) answers ${SAN}( with check)?, and moving that piece uncovers an attack by his ${MAN} on ${SQ} against your ${MAN} on ${SQ}: a discovered attack\\.$`, (p, s, ch, b, from, man, sq) => { if (p) isPlayed(p); isReply(s); major++; const c = at(2); if (!!ch !== c.isCheck()) no('check'); if (!his1(c, b, from) || !mine1(c, man, sq)) return no('a piece is not there'); if (!c.attackers(sq, him).includes(from) || after.attackers(sq, him).includes(from)) no('nothing is uncovered'); if (man === 'queen' && !lines.some(l => /^The line/.test(l))) { major--; minor++; { const d = new Chess(good[1].fen); if (make(d, reply.pv[0]) && mine1(d, man, sq) && d.attackers(sq, him).includes(from)) no('so it is after the better move'); } if (takeOn(bad[2].fen, y.to, me) >= 1 || takeOn(bad[2].fen, sq, him) < 3 || c.isCheck()) no('the queen is not really hit'); } else if (!falls(sq, 4)) no('it does not fall in the line'); }],
    [`^(?:After ${SAN}, he|He) answers ${SAN}, threatening mate\\.$`, (p, s) => { if (p) isPlayed(p); isReply(s); major++; /* (never a small point: what the line loses is the price of stopping it) */ if (at(2).isCheck() || !mateIn1(bad[2].fen, him)) no('no mate is threatened'); if (takeOn(bad[2].fen, y.to, me) >= 1) no(`${s} can simply be taken`); }],
    [`^(?:After ${SAN}, he|He) answers ${SAN}, attacking your ${MAN} on ${SQ}\\.$`, (p, s, man, sq) => { if (p) isPlayed(p); minor++; attack(s, man, sq); }],
    [`^(?:After ${SAN}, he|He) answers ${SAN}, taking your ${MAN} on ${SQ} and attacking your ${MAN} on ${SQ}\\.$`, (p, s, took, from, man, sq) => { if (p) isPlayed(p); if (y.to !== from || y.captured !== LETTER[took]) no('he takes something else'); if (bad[1].captured && V[bad[1].captured] >= V[y.captured]) no('he only takes back'); if (L && V[y.captured] >= L.net - 1) major++; else minor++; attack(s, man, sq, true); }],
    [`^(?:After ${SAN}, he|He) answers ${SAN}, taking your ${MAN} on ${SQ}\\.$`, (p, s, man, sq) => { if (p) isPlayed(p); isReply(s); if (y.to !== sq || y.captured !== LETTER[man]) no('he takes something else'); if (takeOn(after.fen(), sq, him) < V[LETTER[man]]) no('he gives something back for it'); if (bad[1].captured && V[bad[1].captured] >= V[y.captured]) no('he only takes back'); if (swing !== null && (swing < 0 || L.net < 1)) no(`the line gives it back (${swing})`); shared(sq); if (L && V[y.captured] >= L.net - 1) major++; else minor++; }],
    [`^He answers ${SAN}, and (then|later) ${SAN} takes your ${MAN} on ${SQ}\\.$`, (s, w, t, man, sq) => { isReply(s); major++; const k = bad.findIndex((x, i) => (w === 'then' ? i === 4 : i > 4) && x.san === t && x.color === him); if (k < 4 || (w === 'then') !== (k === 4)) return no(`${t} comes at ${k}`); const q = bad[k].flags.includes('e') ? bad[k].to[0] + bad[k].from[1] : bad[k].to; if (q !== sq || bad[k].captured !== LETTER[man]) no(`${t} takes something else`); const u = bad[k + 1]; if (u && u.captured && u.to === bad[k].to && V[u.captured] >= V[bad[k].captured]) no(`${t} is half of a trade`); const p = bad[k - 1]; if (p && p.captured && p.to === bad[k].to && V[p.captured] >= V[bad[k].captured]) no(`${t} only takes back`);
      if (!L || (L.lost[LETTER[man]] - L.won[LETTER[man]] < 1 && !('nb'.includes(LETTER[man]) && L.lost.n + L.lost.b > L.won.n + L.won.b))) no(`the ${man} is only traded`); }],
    [`^After ${SAN} you can no longer castle\\.$`, s => { isPlayed(s); minor++; if (!canCastle(fen, me) || canCastle(bad[1].fen, me) || /O-O/.test(played)) no('castling'); if (!good.some(x => x.color === me && /O-O/.test(x.san)) && !canCastle(good.at(-1).fen, me)) no('the better move gives it up too'); }],
    [`^In the line after ${SAN}, you lose the right to castle\\.$`, s => { isPlayed(s); minor++; if (!canCastle(fen, me) || !canCastle(bad[1].fen, me) || canCastle(bad.at(-1).fen, me) || bad.some(x => x.color === me && /O-O/.test(x.san))) no('castling'); if (!good.some(x => x.color === me && /O-O/.test(x.san)) && !canCastle(good.at(-1).fen, me)) no('the better line gives it up too'); }],
    ...[['doubled', `your pawns are doubled, on ${SQ} and ${SQ}`], ['isolated', `your pawn on ${SQ} is left with no pawn beside it to protect it`], ['passed', `he gets a passed pawn on ${SQ}`],
      ['outpost', `his knight stands on ${SQ}, and none of your pawns can chase it away`], ['seventh', `his rook gets to your second rank, on ${SQ}`], ['cover', `your king has lost the pawn from ${SQ} that covered it`],
      ['pair', 'he has both bishops and you do not']].map(([n, w]) => [`^(After|In the line after) ${SAN}, ${w}\\.$`, (lead, s, ...sq) => { isPlayed(s); fact(n, lead === 'After', ...sq); }]),
    // (the bare verdict says that no single reason shows, so nothing may stand beside it; after a sentence about the move it keeps the old words)
    [`^(?:His best answer is ${SAN}, and after it you are|I found no single clear reason\\. Best for him is ${SAN}: you are) ${STAND}(?:, instead of ${STAND})?\\.$`, (s, t, a, b) => { isReply(s || t); alone(t); stand(a, b); }],
    [`^(?:His best answer is ${SAN}; you are|I found no single clear reason\\. Best for him is ${SAN}: you are) still ${STAND}, (but by less than before|and now by more)\\.$`, (s, t, a, w) => { isReply(s || t); alone(t); stand(a); if (word(mine, me) !== a) no('the word was another one before'); if ((w[0] === 'b') !== (ORDER.indexOf(a) < 3) || a === 'about equal') no('less or more'); }],
    [`^That leaves you ${STAND}, instead of ${STAND}\\.$`, (a, b) => stand(a, b)],
    // the better move, once the move made is kept
    [`^${SAN} is checkmate\\.$`, s => { isBest(s); major++; if (!at(1, good).isCheckmate()) no('it is not mate'); }],
    [`^With ${SAN} you have a forced mate in (\\d+)\\.$`, (s, n) => { isBest(s); major++; if (mine.t !== 'm' || cp(mine, me) < 0 || Math.abs(mine.v) !== +n) no('no such mate'); if (reply.t === 'm' && cp(reply, me) > 0) no('the move played mates too'); }],
    [`^${SAN} takes his ${MAN}\\.$`, (s, man) => { isBest(s); if (good[1].captured !== LETTER[man]) no(`it takes ${good[1].captured}`); if (uci.slice(2, 4) === good[1].to) no('the move played takes it too');
      if (!(G && -G.net >= 1 && swing >= 1) && !(takeOn(fen, good[1].to, me) >= V[LETTER[man]] && balance(at(good.length - 1, good), me) - balance(start, me) >= 1)) no('it does not win it'); }],
    [`^It takes away his idea: ${SAN} is no longer possible\\.$`, s => { isReply(s); major++; if (kind !== 'better') no('said of the better move while the retry is open'); if (!y.captured && !/\+/.test(s)) no('no capture and no check'); if (/\+/.test(best)) no('a check: he has no time for it now'); if (!passTurn(fen) || !new Chess(passTurn(fen)).moves({ verbose: true }).some(m => m.from === y.from && m.to === y.to)) no('he did not have it before the move'); if (at(1, good).moves().some(m => m.replace(/[+#]/, '') === s.replace(/[+#]/, ''))) no('it is still possible'); if (!((L && L.net >= 3 && swing >= 3) || (reply.t === 'm' && cp(reply, me) < 0))) no('it was not what the move lost by'); }],
    [`^${SAN} gives your king an escape square\\.$`, s => { isBest(s); // (a square off its back rank, free and not covered by him: none before, one now; and the move played was punished along that rank)
      const ahead = c => { const k = men(c).find(p => p.type === 'k' && p.color === me).square, r = +k[1] + (me === 'w' ? 1 : -1); return rank(k, me) !== 1 ? -1 : [-1, 0, 1].map(d => file(k) + d).filter(f => f >= 0 && f < 8).map(f => 'abcdefgh'[f] + r).filter(q => !(c.get(q) && c.get(q).color === me) && !c.attackers(q, him).length).length; };
      if (ahead(start) !== 0 || ahead(at(1, good)) < 1) no('the king had a square, or has none now'); if (ahead(after) > 0) no('so it has after the move played'); }],
    [`^${SAN} takes his ${MAN} with check\\.$`, (s, man) => { isBest(s); if (good[1].captured !== LETTER[man] || !/\+/.test(best)) no('it does not'); if (!G || -G.net < 1 || swing === null || swing < 1) no('and nothing is won by it'); if (uci.slice(2, 4) === good[1].to) no('the move played takes it too'); }],
    [`^${SAN} wins (.+)\\.$`, (s, w) => { isBest(s); gainOk(w); }],
    [`^${SAN} keeps your ${MAN} on ${SQ} (safe|defended)\\.$`, (s, man, sq) => { isBest(s); const c = at(1, good); if (!mine1(start, man, sq) || !mine1(c, man, sq)) return no(`no ${man} on ${sq}`); if (takeOn(c.fen(), sq, him) >= 1) no('it can still be won'); if (c.isCheck()) no('it is a check: safe for a move only'); if (falls(sq, 2, good) && G && G.net >= 1) no('it falls in the better line'); if (mine1(after, man, sq) && takeOn(after.fen(), sq, him) < 1) no('it is safe after the move played too'); }],
    [`^${SAN} moves your ${MAN} out of danger\\.$`, (s, man) => { isBest(s); const f = good[1].from; if (!mine1(start, man, f)) return no(`it moves another piece`); if (takeOn(fen, f, him) < 1) no('it was in no danger'); if (takeOn(good[1].fen, good[1].to, him) >= 1) no('it can be taken where it goes'); }],
    [`^${SAN} attacks his ${MAN} on ${SQ}\\.$`, (s, man, sq) => { isBest(s); const c = at(1, good); if (!his1(c, man, sq)) return no(`no ${man} of his on ${sq}`); if (!c.attackers(sq, me).includes(good[1].to) || start.attackers(sq, me).includes(good[1].from)) no('it is not a new attack'); if (takeOn(c.fen(), sq, me) < 1) no('nothing to win there'); if (his1(after, man, sq) && after.attackers(sq, me).includes(uci.slice(2, 4))) no('the move played attacks it too'); }],
    [`^${SAN} (traps|pins) his ${MAN} on ${SQ}( to his king)?\\.$`, (s, v, man, sq) => { isBest(s); if (!his1(at(1, good), man, sq)) no(`no ${man} of his on ${sq}`); if (takeOn(good[1].fen, sq, me) < 1) no('nothing to win there'); }],
    [`^${SAN} threatens mate\\.$`, s => { isBest(s); if (!mateIn1(good[1].fen, me) || mateIn1(bad[1].fen, me)) no('the threat'); }],
    [`^${SAN} trades ${MAN}s\\.$`, (s, man) => { isBest(s); if (good[1].piece !== LETTER[man] || good[1].captured !== LETTER[man] || !good[2] || good[2].to !== good[1].to || good[2].captured !== LETTER[man]) no('no such trade'); }],
    [`^${SAN} trades your (knight|bishop) for his (knight|bishop)\\.$`, (s, a, b) => { isBest(s); if (a === b || good[1].piece !== LETTER[a] || good[1].captured !== LETTER[b] || !good[2] || good[2].to !== good[1].to) no('no such trade'); }],
    [`^${SAN} takes your king out of the centre\\.$`, s => { isBest(s); if (!/O-O/.test(best) || /O-O/.test(played)) no('no castle'); }],
    [`^${SAN} brings out your ${MAN}\\.$`, (s, man) => { isBest(s); const m = good[1]; if (m.piece !== LETTER[man] || rank(m.from, me) !== 1 || rank(m.to, me) < 2 || ('nb'.includes(bad[1].piece) && rank(uci, me) === 1 && rank(uci.slice(2), me) > 1)) no('nothing is brought out, or by both'); }],
    [`^${SAN} brings your king towards the centre\\.$`, s => { isBest(s); const d = q => Math.max(Math.abs(file(q) - 3.5), Math.abs(+q[1] - 4.5)); if (good[1].piece !== 'k' || d(good[1].to) >= d(good[1].from)) no('it does not'); }],
    [`^${SAN} pushes your passed pawn\\.$`, s => { isBest(s); if (good[1].piece !== 'p' || pawns(at(1, good), him).some(q => Math.abs(file(q) - file(good[1].to)) <= 1 && rank(q, me) > rank(good[1].to, me))) no('no passed pawn'); }],
    [`^${SAN} adds a defender to your ${MAN} on ${SQ}\\.$`, (s, man, sq) => { isBest(s); const c = at(1, good); if (!mine1(c, man, sq)) return no(`no ${man} on ${sq}`); if (!c.attackers(sq, him).length) no('nobody attacks it'); if (c.attackers(sq, me).length <= start.attackers(sq, me).length) no('no more defenders than before'); }],
    [`^${SAN} puts your rook on (an open file|the seventh rank)\\.$`, (s, w) => { isBest(s); const c = at(1, good), t = good[1].to; if (good[1].piece !== 'r' || (w[0] === 'a' ? men(c).some(p => p.type === 'p' && p.square[0] === t[0]) : rank(t, me) !== 7)) no('it does not'); }],
    [`^${SAN} misses a chance to (castle|threaten mate)\\.$`, (s, w) => { isPlayed(s); minor++; if (w === 'castle' ? !/O-O/.test(best) || /O-O/.test(played) : !mateIn1(good[1].fen, me) || mateIn1(bad[1].fen, me)) no('there was none'); }],
    [`^With ${SAN} you are ${STAND}; after ${SAN} you are ${STAND}\\.$`, (s, a, t, b) => { isBest(s); isPlayed(t); if (word(mine, me) !== a) no(`${word(mine, me)} with the better move`); if (word(reply, me) !== b) no(`${word(reply, me)} after the move played`); if (ORDER.indexOf(a) >= ORDER.indexOf(b)) no('not worse'); }],
    [`^Both moves leave you ${STAND}; ${SAN} is (a little )?more accurate\\.$`, (a, s) => { isBest(s); if (word(mine, me) !== a || word(reply, me) !== a) no('the words differ'); }],
  ];
  function alone(bare) { if (bare && lines.length > 1) no('it says there is no reason, beside one'); }
  function isBest(s) { if (s !== best) no(`the better move is ${best}, not ${s}`); if (kind === 'why') no('the better move is named while the retry is open'); }
  function stand(a, b) { if (word(reply, me) !== a) no(`you are ${word(reply, me)}, not ${a}`); if (b && (word(mine, me) !== b || ORDER.indexOf(b) >= ORDER.indexOf(a))) no(`you were ${word(mine, me)}, not ${b}`); }
  function queens(k) { major++; if (!bad[k] || bad[k].promotion !== 'q' || bad[k].color !== him) return no('no pawn of his queens there'); if (gone(good) > 0 && gone(good) < k + 4) no('it queens as soon in the better line'); if (L && G && L.k >= k && swing < 1) no('and it costs nothing'); }
  function pinned(c, sq, behind) { // take the piece away: his moved piece then looks at the one behind
    const d = new Chess(c.fen()), t = men(d).filter(p => p.color === me && p.type === LETTER[behind]).map(p => p.square); d.remove(sq);
    if (!t.some(q => d.attackers(q, him).includes(y.to) && !c.attackers(q, him).includes(y.to))) no(`${sq} is not pinned to the ${behind}`);
  }

  for (const l of lines) {
    const hit = T.map(([re, fn]) => [new RegExp(re).exec(l), fn]).find(x => x[0]), n = wrong.length;
    if (!hit) no('cannot read this sentence'); else hit[1](...hit[0].slice(1));
    for (let i = n; i < wrong.length; i++) wrong[i] = `"${l}": ${wrong[i]}`;
    // (his own words must never give the better move away while he may still try again)
    if (kind === 'why' && best !== played && l.replace(/ on [a-h][1-8]| from [a-h][1-8]| and [a-h][1-8](?=\.)/g, '').replace(/[+#]/g, '').split(/[^\w=-]+/).includes(best.replace(/[+#]/g, '')) && best !== y.san && !bad.slice(2).some(x => x.san === best)) no(`"${l}": it names the better move`);
  }
  // (the kept box says what the better move does, and a job left takes two sentences: what was there, and what he does now)
  const paired = kind === 'better' && lines.some(l => /^Your \w+ on [a-h][1-8] (was (guarding|standing in the way)|shuts your)/.test(l));
  if (lines.length > (paired ? 3 : 2)) no('more than two sentences');
  // the whole text: a small point alone while the move loses real material, or lets a pawn queen, points the wrong way
  const real = swing !== null && swing >= 1.5 && L.net >= 1 && drop >= Math.min(swing - 2, 4), q = gone(bad), through = q > 0 && gone(good) < 0 && (swing === null || swing >= 1);
  if (kind === 'why' && lines.length && !major && minor && (real || through)) no(`a small point is named, and not ${through ? 'the pawn that queens' : `the ${L.net} pawns the line loses`}`);
  const owed = swing !== null && swing >= 1 && L.net >= 1 && drop >= 0.6 && !(L.net === 1 && drop > 2); // (a pawn that is less than half of the cost is not the reason, and may go unsaid)
  return { wrong, silent: kind === 'why' && !major && (real || through || owed) };
}
