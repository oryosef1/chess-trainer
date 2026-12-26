// Accuracy formulas scored by objective tests (2026-12-18), not by matching anyone. The games: our stored games (data/games-seed*.json and
// CT_BACKUP, both legacy profiles') and the chess.com games searched by tools/acc_calibrate.mjs (its --cache). Split 70/30 by game: the win% curve
// is fitted on the 70%, every test is measured on the 30% (and on all games for the formulas that fit nothing).
//   node tools/acc_eval.mjs --cache DIR                     the curve fit, then the table: formula x tests 1-4
//   node tools/acc_eval.mjs --cache DIR --fixture 15        also writes tests/fixtures/acc-games.json (held-out games with their evaluations)
//   node tools/acc_eval.mjs --cache DIR --try '{"k":0.0031,"dead":10}'   one more formula (formula()'s parameters) in the table
// Tests: 1 the side with the higher accuracy won (games decided on the board; a tie counts half), and the log-likelihood of the result
// from the accuracy difference (a logistic fitted on the training games); 2 the game 189939130130 (the user Black, lost: Black at most
// about 80, White high); 3 the spread (sd) of one player's own accuracy over his rapid games, and that sd over the gap between winners' and
// losers' mean accuracy (lower is better); 4 the mean absolute difference from chess.com's number (reported only).
import { readFileSync, writeFileSync } from 'node:fs';
import { Chess } from '../lib/chess.js';
import { dataset, sanityGame, fensOfGame, hashOf } from './acc_calibrate.mjs';
import { labelGame, makeBook, accuracy } from '../js/review.js';
import { seeGain, VAL } from '../js/core.js';

const arg = (k, d = null) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const ROOT = new URL('..', import.meta.url).pathname;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const split = id => hashOf(String(id) + ':acc') % 10 < 7 ? 'train' : 'test';

/* ---------- the games, ready for the formulas ---------- */
// cp[0..N] White's view: a line's eval (a mate ±1000, like the app's curve clamp), the end of the game ±Infinity on mate, else 0
const book = makeBook({ openings: JSON.parse(readFileSync(ROOT + 'data/openings.json', 'utf8')) });
function prep(g) {
  const fens = fensOfGame(g), N = g.san.length;
  const cp = g.ev.map((e, i) => e && e.l.length ? (e.l[0].t === 'm' ? (e.l[0].v > 0 ? 1000 : -1000) : e.l[0].v)
    : e === null ? (new Chess(fens[i]).isCheckmate() ? (fens[i].split(' ')[1] === 'w' ? -Infinity : Infinity) : 0) : null);
  const app = { id: g.id, color: g.ucolor || 'w', san: g.san, uci: g.uci, ev: g.ev, startFen: g.startFen, clk: [], tc: g.tc };
  const L = labelGame(app, { book });
  const mover = [], kind = [];
  for (let i = 0; i < N; i++) {
    const fen = fens[i], c = new Chess(fen), mv = c.move(g.san[i]), e = g.ev[i];
    mover.push(fen.split(' ')[1]);
    const best = !!e && !!e.l.length && (g.uci[i] === e.b || g.uci[i] === e.l[0].pv[0]);
    const prevTo = i > 0 && g.san[i - 1].includes('x') ? g.uci[i - 1].slice(2, 4) : null;
    let k = L[i].label === 'book' ? 'book' : L[i].label === 'forced' ? 'forced' : null;
    if (!k && best && mv.captured && prevTo === mv.to) k = 'recapture';
    else if (!k && best && mv.captured && seeGain(fen, mv.to) >= VAL[mv.captured]) k = 'free';
    kind.push(k);
  }
  const wsc = g.result === '1-0' ? 1 : g.result === '0-1' ? 0 : 0.5;
  return { ...g, app, L, N, cp, mover, kind, wsc, elo: ((g.wElo || 1800) + (g.bElo || 1800)) / 2 };
}

/* ---------- the win% curve fitted to our games ---------- */
// P(White scores) = 1 / (1 + e^(-k·cp)), cp clamped to ±1000; fitted by log-likelihood on every analysed position of the training games
// (the result 1, 0.5 or 0 as the target). With bands: one k per band of the players' mean rating.
const BANDS = [[0, 1600], [1600, 1900], [1900, 2150], [2150, 9999]];
const bandOf = elo => BANDS.findIndex(([a, b]) => elo >= a && elo < b);
const pW = (cp, k) => 1 / (1 + Math.exp(-k * clamp(cp, -1000, 1000)));
function ll(pos, k) { let s = 0; for (const [c, y] of pos) { const p = clamp(pW(c, k), 1e-6, 1 - 1e-6); s += y * Math.log(p) + (1 - y) * Math.log(1 - p); } return s / pos.length; }
function fitK(pos) { let best = null; for (let k = 0.0005; k <= 0.006; k += 0.00001) { const v = ll(pos, k); if (!best || v > best.v) best = { k, v }; } return best.k; }
const positions = (gs, f = () => true) => gs.flatMap(G => G.cp.map(c => [c, G.wsc, G]).filter(([c, , G2]) => c != null && Number.isFinite(c) && f(G2))).map(([c, y]) => [c, y]);

/* ---------- the formulas ---------- */
const LICH_K = 0.00368208;
const sd = xs => { const m = xs.reduce((a, b) => a + b, 0) / xs.length; return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length); };
const winOf = (c, k) => c === Infinity ? 100 : c === -Infinity ? 0 : 100 * pW(c, k);
// P: k (a number, or a function of the game), s (the win% a move gives away counts s times in the move curve: a harsher curve), fl (a floor: a move loses at least fl win% for every pawn of evaluation it gives away, the
// evaluation clamped to ±fc, so a move that throws material away counts in a won or lost position too), skip (kinds left out: book, forced, recapture, free; the rest of book/forced count 100),
// agg: 'lich' ((volatility-weighted mean + harmonic mean) / 2), 'lichflat' ((mean + harmonic mean) / 2), 'wmean', 'mean', 'hmean', 'whm' (the
// volatility-weighted harmonic mean), 'wboth' ((weighted mean + weighted harmonic mean) / 2); dead: a move is left out when the mover's win%
// is at or under `dead` before and after it, or at or over 100 - dead (nothing was at stake)
export function formula(G, P) {
  const k = typeof P.k === 'function' ? P.k(G) : P.k || LICH_K, skip = new Set(P.skip || []);
  const wp = G.cp.map(c => c == null ? null : winOf(c, k)), N = G.N, w = clamp(Math.floor(N / 10), 2, 8), wins = [];
  for (let q = 0; q < w - 2; q++) wins.push(wp.slice(0, w));
  for (let i = 0; i + w <= wp.length; i++) wins.push(wp.slice(i, i + w));
  const sum = { w: [0, 0, 0, 0, 0, 0], b: [0, 0, 0, 0, 0, 0] };
  for (let i = 0; i < N; i++) {
    if (wp[i] == null || wp[i + 1] == null || !wins[i] || wins[i].some(x => x == null)) continue;
    if (G.kind[i] && skip.has(G.kind[i])) continue;
    const col = G.mover[i], before = col === 'w' ? wp[i] : 100 - wp[i], after = col === 'w' ? wp[i + 1] : 100 - wp[i + 1];
    if (P.dead && ((before <= P.dead && after <= P.dead) || (before >= 100 - P.dead && after >= 100 - P.dead))) continue;
    let d = Math.max(0, before - after);
    if (P.fl) { const fc = P.fc || 1000, cl = x => clamp(x, -fc, fc), sg = col === 'w' ? 1 : -1; d = Math.max(d, P.fl * Math.max(0, sg * (cl(G.cp[i]) - cl(G.cp[i + 1]))) / 100); }
    const a = G.kind[i] === 'book' || G.kind[i] === 'forced' ? 100 : d <= 0 ? 100 : clamp(103.1668100711649 * Math.exp(-0.04354415386753951 * (P.s || 1) * d) - 3.166924740191411 + 1, 0, 100);
    const wt = clamp(sd(wins[i]), 0.5, 12), s = sum[col];
    s[0] += a * wt; s[1] += wt; s[2] += 1 / Math.max(1, a); s[3]++; s[4] += a; s[5] += wt / Math.max(1, a);
  }
  const side = s => {
    if (!s[3]) return null;
    const wm = s[0] / s[1], hm = s[3] / s[2], mean = s[4] / s[3], whm = s[1] / s[5];
    return P.agg === 'wmean' ? wm : P.agg === 'mean' ? mean : P.agg === 'hmean' ? hm : P.agg === 'lichflat' ? (mean + hm) / 2 : P.agg === 'whm' ? whm : P.agg === 'wboth' ? (wm + whm) / 2 : (wm + hm) / 2;
  };
  return { w: side(sum.w), b: side(sum.b) };
}

/* ---------- the tests ---------- */
// a game decided on the board (not on time, not abandoned)
const onBoard = G => G.wsc !== 0.5 && !/time|abandon/i.test(G.term || '');
// 1b: how well the accuracy difference predicts the result as a probability: P(White won) = 1 / (1 + e^(-beta (accW - accB))), beta fitted on
// the training games' decisive games, the mean log-likelihood on these (higher is better)
function betaOf(res) { let best = null; for (let b = 0.01; b <= 1.5; b += 0.005) { const v = llRes(res, b); if (!best || v > best.v) best = { b, v }; } return best.b; }
function llRes(res, b) { let s = 0; for (const r of res) { const p = clamp(1 / (1 + Math.exp(-b * (r.a.w - r.a.b))), 1e-6, 1 - 1e-6); s += r.G.wsc * Math.log(p) + (1 - r.G.wsc) * Math.log(1 - p); } return s / res.length; }
function tests(gs, f, san, beta = null) {
  const res = gs.map(G => ({ G, a: f(G) }));
  // 1: decisive games (decided on the board), the side with the higher accuracy won
  const dec = res.filter(r => onBoard(r.G) && r.a.w != null && r.a.b != null);
  const t1 = dec.reduce((s, r) => s + (r.a.w === r.a.b ? 0.5 : (r.a.w > r.a.b) === (r.G.wsc === 1) ? 1 : 0), 0) / dec.length;
  const b = beta ?? betaOf(dec), t1b = llRes(dec, b);
  // 3: one player's own accuracy over his rapid games
  const own = u => res.filter(r => r.G.user === u && r.G.ucolor && r.G.tclass === 'rapid').map(r => r.a[r.G.ucolor]).filter(x => x != null);
  const sds = ['oryosef2030', 'bi-p'].map(u => sd(own(u))), sdm = (sds[0] + sds[1]) / 2;
  const win = dec.map(r => r.a[r.G.wsc === 1 ? 'w' : 'b']), lose = dec.map(r => r.a[r.G.wsc === 1 ? 'b' : 'w']);
  const gap = win.reduce((a, b) => a + b, 0) / win.length - lose.reduce((a, b) => a + b, 0) / lose.length;
  // 4: against chess.com
  const cc = res.filter(r => r.G.acc).flatMap(r => ['w', 'b'].filter(c => r.a[c] != null).map(c => r.a[c] - r.G.acc[c]));
  const s2 = san ? f(san) : null, s3 = sanD ? f(sanD) : null;
  return { n: gs.length, ndec: dec.length, t1, t1b, beta: b, sdOr: sds[0], sdBi: sds[1], sdm, gap, ratio: sdm / gap, mae: cc.length ? cc.reduce((s, x) => s + Math.abs(x), 0) / cc.length : null,
    sdAbs: cc.length ? sd(cc.map(Math.abs)) : null,
    bias: cc.length ? cc.reduce((s, x) => s + x, 0) / cc.length : null, ncc: cc.length / 2, san: s2, sanD: s3 };
}

/* ---------- run ---------- */
const t0 = Date.now();
// the sanity game at the games' own node count, and deeper (--sanity-nodes, default 1500000) when a shard has searched it so
const all = dataset().map(prep), san0 = sanityGame(), san = san0 ? prep(san0) : null, sanD0 = sanityGame(+arg('--sanity-nodes', 1500000)), sanD = sanD0 ? prep(sanD0) : null;
const train = all.filter(G => split(G.id) === 'train'), test = all.filter(G => split(G.id) === 'test');
const by = (xs, k) => xs.reduce((m, x) => (m[x[k]] = (m[x[k]] || 0) + 1, m), {});
console.log(`games: ${all.length} ${JSON.stringify(by(all, 'user'))} ${JSON.stringify(by(all, 'evSrc'))}, with chess.com accuracies ${all.filter(G => G.acc).length}; train ${train.length}, test ${test.length}; sanity game ${san ? 'searched' : 'NOT searched yet'} (${Math.round((Date.now() - t0) / 1000)} s)`);
// the app's accuracy() (js/review.js, Lichess's formula) is formula(APP) on every game
const APP = {};
for (const G of [...all, ...(san ? [san] : [])]) { const a = accuracy(G.app, { labels: G.L }), b = formula(G, APP); if (Math.abs((a.w ?? -1) - (b.w ?? -1)) > 1e-9 || Math.abs((a.b ?? -1) - (b.b ?? -1)) > 1e-9) { console.log('MISMATCH with accuracy()', G.id, a, b); process.exit(1); } }

// the curve
const posTr = positions(train), posTe = positions(test), kAll = fitK(posTr);
console.log(`\nwin% curve: Lichess k ${LICH_K}: held-out log-likelihood ${ll(posTe, LICH_K).toFixed(4)}; fitted k ${kAll.toFixed(5)} (${posTr.length} positions): ${ll(posTe, kAll).toFixed(4)}`);
const kBand = BANDS.map((b, i) => { const p = positions(train, G => bandOf(G.elo) === i); return p.length > 2000 ? fitK(p) : kAll; });
const llBand = (() => { let s = 0, n = 0; for (let i = 0; i < BANDS.length; i++) { const p = positions(test, G => bandOf(G.elo) === i); if (p.length) { s += ll(p, kBand[i]) * p.length; n += p.length; } } return s / n; })();
console.log(`by rating band ${JSON.stringify(BANDS.map(b => b[0]))}: k ${kBand.map(k => k.toFixed(5)).join(' ')}, positions ${BANDS.map((b, i) => positions(train, G => bandOf(G.elo) === i).length).join(' ')}; held-out log-likelihood ${llBand.toFixed(4)}`);
for (const [lbl, c] of [['+1', 100], ['+2', 200], ['+3', 300], ['+5', 500], ['+10', 1000]]) console.log(`   ${lbl}: Lichess ${(100 * pW(c, LICH_K)).toFixed(1)}%, fitted ${(100 * pW(c, kAll)).toFixed(1)}%, by band ${kBand.map(k => (100 * pW(c, k)).toFixed(1)).join('/')}`);
const kB = G => kBand[bandOf(G.elo)];

const SKIP = ['book', 'forced', 'recapture'], SKIP2 = [...SKIP, 'free'];
const F = [
  ['Lichess (now) = the app', {}],
  ['(a) fitted curve', { k: kAll }],
  ['(a) fitted curve by rating band', { k: kB }],
  ['(b) book, forced, recaptures out', { skip: SKIP }],
  ['(b) and decided moves out (dead 10%)', { skip: SKIP, dead: 10 }],
  ['(a)+(b) book, forced, recaptures out', { k: kAll, skip: SKIP }],
  ['(a)+(b)+decided moves out (10%)', { k: kAll, skip: SKIP, dead: 10 }],
  ['  same, decided at 5%', { k: kAll, skip: SKIP, dead: 5 }],
  ['  same, decided at 15%', { k: kAll, skip: SKIP, dead: 15 }],
  ['  same, free captures out too', { k: kAll, skip: SKIP2, dead: 10 }],
  ['  same, (c) no volatility weights', { k: kAll, skip: SKIP, dead: 10, agg: 'lichflat' }],
  ['  same, (c) weighted mean only', { k: kAll, skip: SKIP, dead: 10, agg: 'wmean' }],
  ['  same, (c) harmonic mean only', { k: kAll, skip: SKIP, dead: 10, agg: 'hmean' }],
  ['  same, (c) plain mean only', { k: kAll, skip: SKIP, dead: 10, agg: 'mean' }],
  ['(a)+(b) free captures out (no dead)', { k: kAll, skip: SKIP2 }],
  ['(a)+(b), a harsher move curve (loss x1.5)', { k: kAll, skip: SKIP, s: 1.5 }],
  ['(a)+(b), a harsher move curve (loss x2)', { k: kAll, skip: SKIP, s: 2 }],
];
if (arg('--try')) F.push(['--try', JSON.parse(arg('--try'))]);
const pct = x => (100 * x).toFixed(1) + '%', f1 = x => x == null ? '-' : x.toFixed(1), fx = x => x == null ? '-' : (x >= 0 ? '+' : '') + x.toFixed(1);
const row = (name, r, rAll) => console.log(`${name.padEnd(40)} | ${pct(r.t1)} (${r.ndec}) all ${rAll ? pct(rAll.t1) : '-'} LL ${r.t1b.toFixed(3)} | ${r.san ? `W ${f1(r.san.w)} B ${f1(r.san.b)}` : '-'}${r.sanD ? ` (deep W ${f1(r.sanD.w)} B ${f1(r.sanD.b)})` : ''} | sd P1 ${f1(r.sdOr)} P2 ${f1(r.sdBi)}, gap ${f1(r.gap)}, sd/gap ${r.ratio.toFixed(3)} | ${f1(r.mae)} (${fx(r.bias)}, ${r.ncc} games)`);
console.log(`\n${'formula'.padEnd(40)} | 1 higher accuracy won (held-out, n; all games); LL of the result | 2 sanity | 3 spread of one player | 4 MAE vs chess.com (bias)`);
const out = {};
for (const [name, P] of F) {
  const beta = tests(train, G => formula(G, P), null).beta, r = tests(test, G => formula(G, P), san, beta), rAll = tests(all, G => formula(G, P), null);
  out[name] = { r, rAll, P }; row(name, r, rAll);
}
// chess.com's own numbers, on the games that have them
{
  const ccF = G => G.acc ? { w: G.acc.w, b: G.acc.b } : { w: null, b: null };
  const t = test.filter(G => G.acc), a = all.filter(G => G.acc), r = tests(t, ccF, null), rAll = tests(a, ccF, null);
  row('chess.com (its games only)', r, rAll);
  for (const name of ['Lichess (now) = the app', '(a) fitted curve', '(a)+(b)+decided moves out (10%)']) if (out[name]) row(`  ${name}, same games`, tests(t, G => formula(G, out[name].P), san), tests(a, G => formula(G, out[name].P), null));
}
if (arg('--fixture')) {
  // N held-out games with chess.com's numbers (spread by a hash of the id), the sanity game (the deep search when there is one), and what was
  // measured: the app formula's and Lichess's MAE against chess.com on the held-out games, Lichess's numbers for the sanity game
  const n = +arg('--fixture'), pick = [...test].filter(G => G.acc).sort((a, b) => hashOf(a.id) - hashOf(b.id)).slice(0, n);
  const trim = e => e === null ? null : { b: e.b, l: e.l.slice(0, 1).map(l => ({ t: l.t, v: l.v, pv: l.pv.slice(0, 1) })) };
  const keep = G => ({ id: G.id, user: G.user, color: G.ucolor, tc: G.tc, result: G.result, term: G.term || '', wElo: G.wElo, bElo: G.bElo, acc: G.acc, evSrc: G.evSrc, startFen: G.startFen, san: G.san, uci: G.uci, ev: G.ev.map(trim) });
  const S = sanD || san, appR = out['Lichess (now) = the app'].r;
  writeFileSync(ROOT + 'tests/fixtures/acc-games.json', JSON.stringify({ made: 'tools/acc_eval.mjs --fixture ' + n, kFit: +kAll.toFixed(5),
    heldOut: { games: test.length, sides: appR.ncc * 2, app: { mae: +appR.mae.toFixed(2), bias: +appR.bias.toFixed(2), sdAbs: +appR.sdAbs.toFixed(2) } },
    games: pick.map(keep), sanity: S ? { ...keep(S), lichess: formula(S, {}) } : null }));
  console.log('wrote tests/fixtures/acc-games.json:', pick.length, 'games', S ? `+ the sanity game (${S.evSrc})` : '');
}
console.log(`(${Math.round((Date.now() - t0) / 1000)} s)`);
